// ---------- CONFIG ----------
const CFG = {
  SEARCH_WINDOW: 'in:inbox newer_than:2d',
};

const TABS = {
  Deals: ['id', 'received_at', 'type', 'program', 'transfer_from', 'bonus_pct', 'origin', 'destination', 'cabin',
          'points_cost', 'cash_price', 'taxes_fees', 'travel_dates', 'expires', 'source', 'posted_at', 'summary', 'message_id'],
  Inbox: ['received_at', 'from', 'subject', 'snippet', 'message_id', 'parsed'],
  Processed: ['message_id'],
};

// ---------- SETUP (run once) ----------
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const def = ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);

  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'ingest') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('ingest').timeBased().everyMinutes(5).create();
}

// ---------- SHEET HELPERS ----------
function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }

function rows_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const head = values.shift();
  return values.map((r, i) => {
    const o = { _row: i + 2 };
    head.forEach((h, j) => o[h] = r[j]);
    return o;
  });
}

function append_(name, obj) {
  sheet_(name).appendRow(TABS[name].map(h => obj[h] === undefined ? '' : obj[h]));
}

// ---------- INGESTION ----------
function ingest() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const done = new Set(rows_('Processed').map(r => String(r.message_id)));
    const threads = GmailApp.search(CFG.SEARCH_WINDOW, 0, 100);

    threads.forEach(th => th.getMessages().forEach(msg => {
      const id = msg.getId();
      if (done.has(id)) return;
      const subject = msg.getSubject() || '';
      const body = msg.getPlainBody() || '';

      if (/^\s*\[ROUTE REQUEST/i.test(subject) || /^(🔔|Route result:)/.test(subject)) {
        // our own outgoing requests / alerts — ignore
      } else if (/\[DEAL\]/i.test(subject)) {
        const deal = parseDeal_(body, id, msg.getDate());
        append_('Deals', deal);
      } else {
        // newsletters / tool alerts: keep raw for later parsing
        append_('Inbox', {
          received_at: msg.getDate(), from: msg.getFrom(), subject: subject,
          snippet: body.replace(/\s+/g, ' ').slice(0, 500), message_id: id, parsed: 'no',
        });
      }
      append_('Processed', { message_id: id });
      done.add(id);
    }));

  } finally {
    lock.releaseLock();
  }
}

function parseFields_(body) {
  const f = {};
  body.split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*([A-Za-z %\/]+?)\s*:\s*(.*)$/);
    if (m) f[m[1].toLowerCase().trim()] = m[2].trim();
  });
  return f;
}

function clean_(v) { return (!v || /^unknown$/i.test(v)) ? '' : v; }

function parseDeal_(body, messageId, date) {
  const f = parseFields_(body);
  return {
    id: 'D' + Utilities.getUuid().slice(0, 8),
    received_at: date,
    type: clean_(f['type']),
    program: clean_(f['program']),
    transfer_from: clean_(f['transfer from']),
    bonus_pct: clean_(f['bonus %'] || f['bonus']),
    origin: clean_(f['origin']),
    destination: clean_(f['destination']),
    cabin: clean_(f['cabin']),
    points_cost: clean_(f['points cost']),
    cash_price: clean_(f['cash price']),
    taxes_fees: clean_(f['taxes/fees'] || f['taxes']),
    travel_dates: clean_(f['travel dates']),
    expires: clean_(f['expires']),
    source: clean_(f['source']),
    posted_at: clean_(f['posted at']),
    summary: clean_(f['summary']),
    message_id: messageId,
  };
}
