/**
 * Points Tracker — Google Apps Script backend
 * Lives in the "Points Tracker" Google Sheet owned by aiagentforevan@gmail.com.
 *
 * Does 3 jobs:
 *  1. Database: tabs in this sheet (Profiles, Deals, RouteRequests, AlertsLog, Inbox, Processed)
 *  2. Ingestion: every 5 min, reads new emails, parses deals + route results, sends alerts
 *  3. API: the Vercel site calls this as a web app (doGet / doPost), protected by API_TOKEN
 */

// ---------- CONFIG ----------
const CFG = {
  INSTANT_SCORE: 70,          // score at/above this = instant alert email
  ROUTE_CACHE_HOURS: 24,      // reuse a finished route result this fresh
  SEARCH_WINDOW: 'in:inbox newer_than:2d',
  MUSE_INBOX: 'aiagentforevan@gmail.com',
  DEDUPE_DAYS: 14,            // skip a deal already seen in this many days
};

const TABS = {
  Profiles: ['email', 'name', 'home_airports', 'balances', 'cabin', 'destinations', 'alert_mode', 'created_at', 'updated_at'],
  Deals: ['id', 'received_at', 'type', 'program', 'transfer_from', 'bonus_pct', 'origin', 'destination', 'cabin',
          'points_cost', 'cash_price', 'taxes_fees', 'travel_dates', 'expires', 'source', 'posted_at', 'summary', 'message_id'],
  RouteRequests: ['id', 'created_at', 'email', 'origin', 'destination', 'date', 'cabin', 'status', 'result_at',
                  'result_status', 'program', 'points_cost', 'taxes_fees', 'cash_price', 'flight', 'source_link', 'notes'],
  AlertsLog: ['sent_at', 'email', 'deal_id', 'score'],
  Inbox: ['received_at', 'from', 'subject', 'snippet', 'message_id', 'parsed'],
  Processed: ['message_id'],
};

// City / region -> airport codes + names, used for matching. Add more anytime.
const PLACES = {
  'new york': ['JFK', 'EWR', 'LGA', 'NYC', 'NEW YORK'],
  'tokyo': ['NRT', 'HND', 'TYO', 'TOKYO'],
  'bangkok': ['BKK', 'DMK', 'BANGKOK'],
  'lisbon': ['LIS', 'LISBON'],
  'london': ['LHR', 'LGW', 'LON', 'LONDON'],
  'paris': ['CDG', 'ORY', 'PAR', 'PARIS'],
  'madrid': ['MAD', 'MADRID'],
  'barcelona': ['BCN', 'BARCELONA'],
  'rome': ['FCO', 'ROME'],
  'milan': ['MXP', 'LIN', 'MILAN'],
  'athens': ['ATH', 'ATHENS'],
  'amsterdam': ['AMS', 'AMSTERDAM'],
  'dublin': ['DUB', 'DUBLIN'],
  'seoul': ['ICN', 'GMP', 'SEOUL'],
  'osaka': ['KIX', 'ITM', 'OSAKA'],
  'singapore': ['SIN', 'SINGAPORE'],
  'hong kong': ['HKG', 'HONG KONG'],
  'bali': ['DPS', 'BALI', 'DENPASAR'],
  'mexico city': ['MEX', 'MEXICO CITY'],
  'cancun': ['CUN', 'CANCUN'],
  'japan': ['NRT', 'HND', 'KIX', 'ITM', 'NGO', 'FUK', 'CTS', 'JAPAN', 'TOKYO', 'OSAKA'],
  'europe': ['LHR', 'CDG', 'MAD', 'BCN', 'LIS', 'FCO', 'AMS', 'DUB', 'ATH', 'MXP', 'FRA', 'MUC', 'ZRH', 'CPH',
             'EUROPE', 'LONDON', 'PARIS', 'MADRID', 'LISBON', 'ROME', 'AMSTERDAM', 'DUBLIN', 'MILAN', 'ATHENS', 'BARCELONA', 'SPAIN', 'IRELAND', 'FRANKFURT', 'ISTANBUL'],
  'dubai': ['DXB', 'DUBAI'],
  'abu dhabi': ['AUH', 'ABU DHABI'],
  'panama city': ['PTY', 'PANAMA'],
  'central america': ['PTY', 'SJO', 'LIR', 'GUA', 'SAL', 'TGU', 'MGA', 'BZE', 'CENTRAL AMERICA', 'PANAMA', 'COSTA RICA', 'GUATEMALA', 'BELIZE'],
  'maldives': ['MLE', 'MALDIVES', 'MALE'],
  'india': ['DEL', 'BOM', 'BLR', 'MAA', 'HYD', 'INDIA', 'DELHI', 'MUMBAI'],
  'middle east': ['DOH', 'DXB', 'AUH', 'MIDDLE EAST', 'DOHA', 'DUBAI', 'ABU DHABI'],
  'bogota': ['BOG', 'BOGOTA', 'BOGOTÁ'],
  'colombia': ['BOG', 'MDE', 'CTG', 'CLO', 'COLOMBIA', 'BOGOTA', 'BOGOTÁ', 'MEDELLIN', 'CARTAGENA'],
  'south america': ['BOG', 'LIM', 'GRU', 'EZE', 'SCL', 'MDE', 'CTG', 'UIO', 'SOUTH AMERICA', 'COLOMBIA', 'PERU', 'BRAZIL', 'ARGENTINA', 'CHILE'],
  'caribbean': ['SJU', 'PUJ', 'MBJ', 'NAS', 'AUA', 'STT', 'SXM', 'CARIBBEAN', 'PUERTO RICO', 'JAMAICA', 'BAHAMAS', 'ARUBA'],
  'mexico': ['MEX', 'CUN', 'SJD', 'PVR', 'MEXICO', 'CANCUN'],
  'canada': ['YYZ', 'YVR', 'YUL', 'CANADA', 'TORONTO', 'VANCOUVER', 'MONTREAL'],
  'sydney': ['SYD', 'SYDNEY'],
  'frankfurt': ['FRA', 'FRANKFURT'],
  'spain': ['MAD', 'BCN', 'SPAIN', 'MADRID', 'BARCELONA'],
  'ireland': ['DUB', 'SNN', 'IRELAND', 'DUBLIN'],
  'doha': ['DOH', 'DOHA'],
  'istanbul': ['IST', 'ISTANBUL'],
  'hawaii': ['HNL', 'OGG', 'KOA', 'LIH', 'HAWAII', 'HONOLULU', 'MAUI'],
  'southeast asia': ['BKK', 'SIN', 'KUL', 'SGN', 'HAN', 'MNL', 'DPS', 'CGK', 'BANGKOK', 'SINGAPORE', 'BALI'],
};

const CURRENCIES = {
  amex: ['AMEX', 'AMERICAN EXPRESS', 'MEMBERSHIP REWARDS'],
  chase: ['CHASE', 'ULTIMATE REWARDS'],
  citi: ['CITI', 'THANKYOU', 'THANK YOU'],
  capital_one: ['CAPITAL ONE', 'CAP ONE', 'VENTURE'],
  bilt: ['BILT'],
  rove: ['ROVE'],
  wells_fargo: ['WELLS FARGO', 'AUTOGRAPH'],
  us_bank: ['U.S. BANK', 'US BANK'],
};

// Airline programs: key -> words that identify it in a deal's "program" field
const AIRLINES = {
  aa: ['AADVANTAGE', 'AMERICAN AIRLINES', 'AMERICAN'],
  delta: ['SKYMILES', 'DELTA'],
  united: ['MILEAGEPLUS', 'UNITED'],
  jetblue: ['TRUEBLUE', 'JETBLUE'],
  alaska: ['ATMOS', 'MILEAGE PLAN', 'ALASKA', 'HAWAIIAN'],
  southwest: ['RAPID REWARDS', 'SOUTHWEST'],
  avios: ['AVIOS', 'BRITISH AIRWAYS', 'IBERIA', 'AER LINGUS', 'QATAR', 'PRIVILEGE CLUB'],
  flying_blue: ['FLYING BLUE', 'AIR FRANCE', 'KLM'],
  aeroplan: ['AEROPLAN', 'AIR CANADA'],
  virgin: ['FLYING CLUB', 'VIRGIN ATLANTIC', 'VIRGIN RED'],
  emirates: ['SKYWARDS', 'EMIRATES'],
  singapore: ['KRISFLYER', 'SINGAPORE'],
  turkish: ['MILES&SMILES', 'MILES & SMILES', 'TURKISH'],
  cathay: ['ASIA MILES', 'CATHAY'],
  ana: ['ANA MILEAGE', 'ALL NIPPON', 'ANA'],
  avianca: ['LIFEMILES', 'AVIANCA'],
  etihad: ['ETIHAD'],
  copa: ['CONNECTMILES', 'COPA'],
  gol: ['GOL SMILES', 'SMILES', 'GOL'],
};

// Where people flying FROM THE US actually redeem each program (researched Dec 2026: OMAAT, Upgraded Points,
// NerdWallet, AwardWallet, Points Quest, Pointhound, PointsPlug, AwardLocker). Ordered most common first.
// Places only, no prices. Shown on transfer bonuses as "Popular destinations from the US"; hidden for non-US home airports.
const SWEET_SPOTS = {
  qatar:       ['Doha', 'Maldives', 'India', 'Middle East'],          // Qatar's own flights via Doha (Qsuites)
  ba:          ['London', 'Caribbean'],                               // BA to London; short AA flights from Miami
  iberia:      ['Madrid', 'Spain'],                                   // Iberia's own off-peak business to Madrid
  aerlingus:   ['Dublin', 'Ireland'],                                 // Aer Lingus from East Coast gateways
  avios:       ['London', 'Madrid', 'Dublin', 'Doha'],                // the shared currency: each airline's hub
  virgin:      ['London', 'Europe', 'Tokyo'],                         // Virgin to London; Air France-KLM to Europe; ANA to Japan
  flying_blue: ['Paris', 'Amsterdam', 'Europe'],                      // Air France and KLM, monthly Promo Rewards
  aeroplan:    ['Europe', 'Tokyo', 'South America', 'Canada'],        // Star partners (Lufthansa, SWISS, ANA)
  turkish:     ['Hawaii', 'Istanbul', 'US domestic'],                 // United to Hawaii and nonstop US flights; Turkish to Istanbul
  emirates:    ['Dubai', 'Milan', 'Athens'],                          // Emirates via Dubai, plus JFK–Milan and EWR–Athens
  singapore:   ['Singapore', 'Southeast Asia', 'Frankfurt'],          // Singapore Airlines nonstops and JFK–Frankfurt
  cathay:      ['Hong Kong', 'Bangkok', 'Southeast Asia'],            // Cathay via Hong Kong
  ana:         ['Tokyo', 'Osaka', 'Japan'],                           // ANA's own flights to Japan
  alaska:      ['Hawaii', 'Tokyo', 'Hong Kong', 'Sydney'],            // Hawaiian; JAL, Cathay and Qantas partners
  jetblue:     ['Caribbean', 'London', 'US domestic'],                // Mint transcon and Caribbean
  delta:       ['US domestic', 'Mexico', 'Europe'],
  united:      ['Europe', 'Tokyo', 'Hawaii', 'US domestic'],          // Polaris to Europe; ANA to Japan
  aa:          ['Tokyo', 'Doha', 'India', 'Caribbean'],               // JAL to Japan; Qatar to the Middle East and India
  southwest:   ['US domestic', 'Hawaii', 'Mexico', 'Caribbean'],
  avianca:     ['Bogota', 'Colombia', 'South America', 'Europe'],     // Avianca to Colombia; Star partners to Europe
  etihad:      ['Abu Dhabi', 'Middle East', 'India'],
  copa:        ['Panama City', 'Dubai', 'Central America', 'South America', 'Caribbean'], // Copa via Panama; Emirates business with no surcharges
};

/** Which list to use: a named Avios airline gets its own hub, not the whole group's. */
function spotsKey_(program) {
  const t = String(program || '');
  if (/qatar|privilege club/i.test(t)) return 'qatar';
  if (/aer lingus|aerclub/i.test(t)) return 'aerlingus';
  if (/iberia/i.test(t)) return 'iberia';
  if (/british airways|executive club/i.test(t)) return 'ba';
  if (/etihad/i.test(t)) return 'etihad';
  return airlineOf_(t);
}

// Card currency -> airline transfer ratios (airline miles per 1 card point).
// Source: US Credit Card Guide / AwardClaw / CreditCardChurning charts, Nov 2026. Re-check every few months.
// Avios (BA, Iberia, Aer Lingus, Qatar) is one pool: Avios can be moved between those accounts.
// Avianca LifeMiles added Dec 7, 2026 (Amex, Citi, Capital One, Bilt 1:1; not Chase): awardwallet.com, nerdwallet.com
const CARD_PARTNERS = {
  amex:        { avianca: 1, delta: 1, aeroplan: 1, flying_blue: 1, ana: 1, avios: 1, cathay: 0.8, emirates: 0.8, jetblue: 0.8, singapore: 1, virgin: 1 },
  chase:       { united: 1, jetblue: 1, southwest: 1, avios: 1, flying_blue: 1, aeroplan: 1, virgin: 1, singapore: 1, cathay: 1 },
  citi:        { avianca: 1, copa: 1, aa: 1, flying_blue: 1, cathay: 1, emirates: 0.8, jetblue: 1, avios: 1, singapore: 1, turkish: 1, virgin: 1 },
  capital_one: { avianca: 1, copa: 0.75, aeroplan: 1, flying_blue: 1, avios: 1, cathay: 1, emirates: 0.75, jetblue: 0.6, singapore: 1, turkish: 1, virgin: 1 },
  bilt:        { avianca: 1, alaska: 1, avios: 1, aeroplan: 1, flying_blue: 1, cathay: 1, emirates: 1, jetblue: 1, southwest: 1, turkish: 1, united: 1, virgin: 1 },
};

const CUR_NAME = { amex: 'Amex', chase: 'Chase', citi: 'Citi', capital_one: 'Capital One', bilt: 'Bilt', rove: 'Rove', wells_fargo: 'Wells Fargo', us_bank: 'U.S. Bank' };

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

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('API_TOKEN')) props.setProperty('API_TOKEN', Utilities.getUuid().replace(/-/g, ''));

  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'ingest') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('ingest').timeBased().everyMinutes(5).create();

  Logger.log('Setup done. API_TOKEN (paste into Vercel as GAS_TOKEN): ' + props.getProperty('API_TOKEN'));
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
  // percents are stored as text ('10%) so Sheets can't turn them into 0.1
  sheet_(name).appendRow(TABS[name].map(h => obj[h] === undefined ? '' : (h === 'bonus_pct' && obj[h] !== '') ? "'" + obj[h] : obj[h]));
}

function updateRow_(name, rowNum, obj) {
  const sh = sheet_(name);
  const cur = sh.getRange(rowNum, 1, 1, TABS[name].length).getValues()[0];
  const next = TABS[name].map((h, j) => obj[h] === undefined ? cur[j] : obj[h]);
  sh.getRange(rowNum, 1, 1, next.length).setValues([next]);
}

// ---------- INGESTION ----------
function ingest() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const done = new Set(rows_('Processed').map(r => String(r.message_id)));
    const threads = GmailApp.search(CFG.SEARCH_WINDOW, 0, 100);
    const newDeals = [];
    const cutoff = Date.now() - CFG.DEDUPE_DAYS * 86400000;
    const seen = new Set(rows_('Deals').filter(d => new Date(d.received_at).getTime() > cutoff).map(dealKey_));
    const addDeal = deal => {
      const k = dealKey_(deal);
      if (seen.has(k)) return;           // same deal already in the feed (other source / repost)
      seen.add(k);
      append_('Deals', deal);
      newDeals.push(deal);
    };

    threads.forEach(th => th.getMessages().forEach(msg => {
      const id = msg.getId();
      if (done.has(id)) return;
      const subject = msg.getSubject() || '';
      const body = msg.getPlainBody() || '';

      if (/^\s*\[ROUTE REQUEST/i.test(subject) || /^(🔔|✈️|Route result:)/.test(subject)) {
        // our own outgoing requests / alerts — ignore
      } else if (/\[ROUTE RESULT\s*#?([\w-]+)\]/i.test(subject)) {
        handleRouteResult_(subject.match(/\[ROUTE RESULT\s*#?([\w-]+)\]/i)[1], body);
      } else if (/\[DEAL\]/i.test(subject)) {
        addDeal(parseDeal_(body, id, msg.getDate()));
      } else if (INSTINCT_RE.test(subject)) {
        addDeal(parseInstinct_(subject, body, id, msg.getDate()));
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

    if (newDeals.length) sendAlerts_(newDeals);
  } finally {
    lock.releaseLock();
  }
}

/** "Field: value" lines. A wrapped line continues the field above it; a blank line ends it. */
function parseFields_(body) {
  const f = {}; let last = null;
  String(body || '').split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*([A-Za-z][A-Za-z %\/]{0,30}?)\s*:\s*(.*)$/);
    if (m && !/^https?$/i.test(m[1].trim())) { last = m[1].toLowerCase().trim(); f[last] = m[2].trim(); return; }
    const t = line.trim();
    if (!t) { last = null; return; }
    if (!last) return;
    const prev = f[last] || '';
    const glue = !prev ? '' : (/https?:\/\/\S*$/.test(prev) && !/\s/.test(t) && !/^https?:/.test(t)) ? '' : ' ';
    f[last] = prev + glue + t;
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
    bonus_pct: pct_(clean_(f['bonus %'] || f['bonus'])) || clean_(f['bonus %'] || f['bonus']),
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

// Instinct emails: subject "<Category>: <headline>", body = summary line, bullet key terms, source link.
const INSTINCT_RE = /^\s*(Transfer bonus|Card offer|Flight deal|Award deal)\s*:\s*(.+)$/i;

function parseInstinct_(subject, body, messageId, date) {
  const m = subject.match(INSTINCT_RE);
  const type = m[1].toLowerCase();
  const headline = m[2].trim();
  const lines = body.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const f = parseFields_(lines.map(l => l.replace(/^[-•*]\s*/, '')).join('\n'));
  const get = (...keys) => { for (const k of keys) if (f[k]) return f[k]; return ''; };
  const text = headline + ' ' + body;

  const link = (body.match(/https?:\/\/\S+/) || [''])[0];
  const paras = body.split(/\r?\n\s*\r?\n/).map(p => p.split(/\r?\n/).map(l => l.trim()).join(' ').trim()).filter(Boolean);
  const summary = paras.find(p => !/^[-•*]/.test(p) && !/^https?:/.test(p) && !/:\s*$/.test(p)) || headline;

  let origin = '', destination = '';
  const route = get('route', 'flight', 'flights');
  const rm = (route || headline).match(/([A-Za-z .\/()]+?)\s*(?:→|->|–|—| to )\s*([A-Za-z .\/()]+?)(?:\s+(?:for|from|in|on|\$|,)|$)/);
  if (type !== 'transfer bonus' && type !== 'card offer' && rm) { origin = rm[1].trim(); destination = rm[2].trim(); }

  let program = get('program', 'partner', 'airline');
  if (!program && type === 'transfer bonus') {
    const pm = headline.match(/ to (.+?)(?:\s*\(|,|$)/i);
    program = pm ? pm[1].trim() : '';
  }
  const bonus = pct_(get('bonus %', 'percent', 'bonus')) || pct_(headline) || pct_(summary);
  const cur = currencyOf_(get('transfer from', 'from', 'bank') || headline);
  const pts = get('points', 'miles', 'points cost', 'award price') ||
    ((text.match(/([\d,.]+\s*k?)\s*(?:miles|points|avios)/i) || [])[1] || '');
  const cash = get('price', 'fare', 'cash price') || ((headline.match(/\$\s?[\d,]+/) || [''])[0]);

  return {
    id: 'D' + Utilities.getUuid().slice(0, 8),
    received_at: date,
    type,
    program: type === 'card offer' ? (get('card') || headline) : (type === 'transfer bonus' ? cleanProgram_(program) : program),
    transfer_from: type === 'transfer bonus' ? (cur || '') : '',
    bonus_pct: type === 'transfer bonus' ? bonus : get('bonus'),
    origin, destination,
    cabin: get('cabin', 'class'),
    points_cost: type === 'award deal' ? pts : '',
    cash_price: type === 'flight deal' ? cash : (type === 'card offer' ? get('annual fee') && `AF ${get('annual fee')}` : ''),
    taxes_fees: get('taxes', 'taxes/fees', 'fees'),
    travel_dates: get('dates', 'travel dates', 'travel'),
    expires: get('expires', 'expiry', 'ends', 'deadline', 'end date'),
    source: 'Instinct · ' + link,
    posted_at: '',
    summary: type === 'card offer' && get('spend') ? `${summary} (spend ${get('spend')})` : summary,
    message_id: messageId,
  };
}

/** First real percentage in a text ("10%, Dec 1–16, 2026" -> "10%"); '' when there is none or it is absurd. */
function pct_(v) {
  // Google Sheets turns a typed "10%" into the number 0.1: read it back as 10%
  if (typeof v === 'number') {
    if (v > 0 && v < 1) v = Math.round(v * 10000) / 100;
    return v > 0 && v <= 300 ? v + '%' : '';
  }
  const t = String(v || '');
  const m = t.match(/(?<![\d.])(\d{1,3}(?:\.\d+)?)\s*%/);
  if (m && Number(m[1]) > 0 && Number(m[1]) <= 300) return m[1] + '%';
  const n = t.match(/^\s*(\d{1,3}(?:\.\d+)?)\s*$/);
  return n && Number(n[1]) > 0 && Number(n[1]) <= 300 ? n[1] + '%' : '';
}

/** "Amex MR to Avianca LifeMiles" -> "Avianca LifeMiles" (the program the points land in). */
function cleanProgram_(p) {
  const t = String(p || '').trim();
  const m = t.match(/^.*\bto\s+(.+)$/i);
  return m ? m[1].trim() : t;
}

/** A date cell (Sheets turns "Dec 16" into a Date) back into "Dec 16, 2026". */
function fmtDate_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, 'America/New_York', 'MMM d, yyyy');
  const s = String(v || '');
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) { const d = new Date(s); if (!isNaN(d)) return Utilities.formatDate(d, 'America/New_York', 'MMM d, yyyy'); }
  return s;
}

/** Clean a stored deal for display and scoring (fixes rows saved before the parser fixes). */
function tidyDeal_(d) {
  const tb = /transfer/i.test(d.type);
  return Object.assign({}, d, {
    bonus_pct: tb ? (pct_(d.bonus_pct) || pct_(d.summary)) : d.bonus_pct,
    transfer_from: tb ? (CUR_NAME[currencyOf_(d.transfer_from) || currencyOf_(String(d.summary || '').split(/\bto\b/i)[0])] || d.transfer_from) : d.transfer_from,
    program: tb ? cleanProgram_(d.program) : d.program,
    expires: fmtDate_(d.expires),
    travel_dates: fmtDate_(d.travel_dates),
    posted_at: fmtDate_(d.posted_at),
  });
}

/** Same deal from two sources (or a repost) gets the same key. */
function dealKey_(d) {
  const n = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const t = String(d.type || '').toLowerCase();
  if (/transfer/.test(t)) {
    return ['tb', currencyOf_(d.transfer_from) || n(d.transfer_from), airlineOf_(cleanProgram_(d.program)) || n(cleanProgram_(d.program)), num_(pct_(d.bonus_pct))].join('|');
  }
  if (d.origin && d.destination) {
    return ['rt', n(d.origin).slice(0, 12), n(d.destination).slice(0, 12), num_(d.points_cost) || num_(d.cash_price) || ''].join('|');
  }
  return ['h', t, n(d.summary || d.program).slice(0, 60)].join('|');
}

function handleRouteResult_(reqId, body) {
  const f = parseFields_(body);
  const req = rows_('RouteRequests').find(r => String(r.id) === String(reqId));
  if (!req) return;
  updateRow_('RouteRequests', req._row, {
    status: 'done',
    result_at: new Date(),
    result_status: clean_(f['status']),
    program: clean_(f['program']),
    points_cost: clean_(f['points cost']),
    taxes_fees: clean_(f['taxes/fees'] || f['taxes']),
    cash_price: clean_(f['cash price']),
    flight: clean_(f['flight']),
    source_link: clean_(f['source link'] || f['link']),
    notes: clean_(f['notes']),
  });
  if (req.email) {
    const prof = rows_('Profiles').map(parseProfile_)
      .find(p => String(p.email || '').toLowerCase() === String(req.email).toLowerCase());
    const m = routeEmail_(req, f, prof);
    MailApp.sendEmail(req.email, m.subject, m.text, { htmlBody: m.html, name: 'Points Tracker' });
  }
}

// ---------- MATCHING ----------
function num_(v) {
  if (v === '' || v === null || v === undefined) return null;
  const s = String(v).toLowerCase().replace(/,/g, '');
  const m = s.match(/([\d.]+)\s*(k)?/);
  if (!m) return null;
  return parseFloat(m[1]) * (m[2] ? 1000 : 1);
}

function placeTokens_(place) {
  const p = String(place || '').toLowerCase().trim();
  if (!p) return [];
  return (PLACES[p] || [p.toUpperCase()]).map(s => s.toUpperCase());
}

function placeMatch_(text, place) {
  const t = ' ' + String(text || '').toUpperCase().replace(/[^A-Z ]/g, ' ') + ' ';
  return placeTokens_(place).some(tok => t.indexOf(' ' + tok + ' ') >= 0 || (tok.length > 3 && t.indexOf(tok) >= 0));
}

function currencyOf_(text) {
  const t = String(text || '').toUpperCase().replace(/_/g, ' ');
  return Object.keys(CURRENCIES).find(k => CURRENCIES[k].some(w => t.indexOf(w) >= 0)) || null;
}

function airlineOf_(text) {
  const t = ' ' + String(text || '').toUpperCase() + ' ';
  return Object.keys(AIRLINES).find(k => AIRLINES[k].some(w =>
    w.length <= 3 ? new RegExp('\\b' + w + '\\b').test(t) : t.indexOf(w) >= 0)) || null;
}

function parseProfile_(p) {
  const j = (v, d) => { try { return typeof v === 'string' ? JSON.parse(v || 'null') || d : (v || d); } catch (e) { return d; } };
  return {
    email: p.email, name: p.name,
    home_airports: String(p.home_airports || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean),
    balances: j(p.balances, {}),
    cabin: p.cabin || 'any',
    destinations: j(p.destinations, []),
    alert_mode: p.alert_mode || 'instant_top3',
  };
}

/** The program's popular places, each marked with the traveller's priority when it matches one of their destinations. */
// home airports outside the US: the US lists don't apply (codes we know from PLACES that aren't American)
const US_CODES = ['JFK', 'EWR', 'LGA', 'NYC', 'HNL', 'OGG', 'KOA', 'LIH', 'SJU', 'STT'];
function usOrigin_(prof) {
  const homes = (prof && prof.home_airports) || [];
  if (!homes.length) return true;
  const known = Object.values(PLACES).flat();
  return homes.some(c => US_CODES.includes(c) || !known.includes(c)); // unknown codes are assumed US (most users)
}

function spotsFor_(air, prof) {
  if (!usOrigin_(prof)) return [];
  const dests = (prof && prof.destinations) || [];
  return (SWEET_SPOTS[air] || []).map(place => {
    const hit = dests.slice().sort((a, b) => a.priority - b.priority)
      .find(d => placeMatch_(place, d.place) || placeMatch_(d.place, place));
    return { place, priority: hit ? hit.priority : 0 };
  });
}

/** Does this origin text name one of the traveller's home airports, or the city those airports serve? */
function fromHome_(origin, prof) {
  const homes = prof.home_airports || [];
  if (!homes.length) return true; // no airports set: don't filter
  return homes.some(code => {
    if (placeMatch_(origin, code)) return true;
    // the city the airport serves ("JFK" -> new york), never a region like europe or japan
    const city = Object.keys(PLACES).find(k => !REGIONS.includes(k) && PLACES[k].includes(String(code).toUpperCase()));
    return city ? placeMatch_(origin, city) : false;
  });
}
const REGIONS = ['japan', 'europe', 'southeast asia', 'hawaii', 'middle east', 'south america', 'caribbean', 'mexico', 'canada', 'india', 'colombia', 'spain', 'ireland', 'maldives', 'central america'];

/** Returns { score, reasons[], value } for one deal + one profile. */
function scoreDeal_(deal, prof) {
  let score = 0; const reasons = []; let value = '';

  // destination
  const dests = (prof.destinations || []).slice().sort((a, b) => a.priority - b.priority);
  const hit = dests.find(d => placeMatch_(deal.destination, d.place));
  if (hit) {
    const pts = hit.priority <= 1 ? 50 : hit.priority === 2 ? 40 : hit.priority === 3 ? 30 : 20;
    score += pts; reasons.push(`${hit.place.replace(/\b\w/g, c => c.toUpperCase())} is your #${hit.priority} destination`);
  }

  // origin: a flight from a place you don't fly from is not your deal, however good the destination
  if (deal.origin && !/transfer/i.test(deal.type)) {
    if (!fromHome_(deal.origin, prof)) return { score: 0, reasons: [], value: '' };
    score += 20; reasons.push('leaves from your airport');
  } else if (hit) {
    score += 5;
  }

  // cash fares are judged on place and price only: no points math (the airline named is who flies it, not a program)
  const isCash = /cash/i.test(deal.type) || (!/transfer|award/i.test(deal.type) && !num_(deal.points_cost) && !!deal.cash_price);
  if (isCash) {
    if (deal.cabin && prof.cabin !== 'any' && String(deal.cabin).toLowerCase().indexOf(prof.cabin) >= 0) score += 5;
    return { score, reasons, value: '' };
  }

  // what you can reach in the deal's program: miles you hold + every card that transfers there
  const air = airlineOf_(deal.program);
  const airBal = air ? Number(prof.balances['air_' + air] || 0) : 0;
  const cost = num_(deal.points_cost);
  const bonusCur = currencyOf_(deal.transfer_from);
  const bonus = num_(pct_(deal.bonus_pct)) || 0;
  const isTransferBonus = /transfer/i.test(deal.type);

  let reach = airBal;
  const parts = [];
  if (airBal > 0) parts.push(`${airBal.toLocaleString()} miles you hold`);

  // a transfer bonus is about one bank: if you don't hold it, the deal isn't yours
  if (isTransferBonus) {
    if (!bonusCur) return { score: Math.min(score, 10), reasons: ['The post doesn\'t say which bank this bonus is for'], value: '' };
    if (!Number(prof.balances[bonusCur] || 0)) return { score: 0, reasons: [`This bonus is for ${CUR_NAME[bonusCur]} points, which you don't have`], value: '' };
  }

  // card sources: every card you hold that transfers to the program (the bonus bank gets its bonus)
  const cards = Object.keys(CARD_PARTNERS).filter(c =>
    Number(prof.balances[c] || 0) > 0 && ((air && CARD_PARTNERS[c][air]) || c === bonusCur));
  cards.forEach(c => {
    const bal = Number(prof.balances[c] || 0);
    const ratio = (air && CARD_PARTNERS[c][air]) || 1;
    const b = (c === bonusCur) ? bonus : 0;
    const miles = Math.round(bal * ratio * (1 + b / 100));
    reach += miles;
    const how = [ratio !== 1 ? `${ratio} miles per point` : '', b ? `+${b}% bonus` : ''].filter(Boolean).join(', ');
    parts.push(`${bal.toLocaleString()} ${CUR_NAME[c]} → ${miles.toLocaleString()}${how ? ` (${how})` : ''}`);
  });

  if (isTransferBonus && bonusCur && cards.indexOf(bonusCur) >= 0) {
    score += 70; reasons.push(`You hold ${CUR_NAME[bonusCur]} points`);
  } else if (cards.length) {
    score += 20; reasons.push(`Reachable with ${cards.map(c => CUR_NAME[c]).join(' + ')}`);
  }
  if (airBal > 0) { score += 25; reasons.push(`You hold ${deal.program || air} miles`); }

  if (parts.length) value = parts.length === 1 ? `${parts[0]} ${deal.program || 'miles'}` : `${parts.join(' + ')} = ${reach.toLocaleString()} ${deal.program || 'miles'}`;
  // a transfer bonus into a program that is popular for one of your destinations
  const sk = spotsKey_(deal.program);
  if (isTransferBonus && sk && SWEET_SPOTS[sk]) {
    const mine = spotsFor_(sk, prof).filter(x => x.priority);
    if (mine.length) {
      const best = mine.sort((a, b) => a.priority - b.priority)[0];
      score += best.priority <= 3 ? 20 : 10;
      reasons.push(`Good for ${best.place}, your #${best.priority} destination`);
    }
  }

  if (cost && reach >= cost) { score += 20; reasons.push('Enough to book'); }
  else if (cost && reach > 0) { reasons.push(`${(cost - reach).toLocaleString()} short`); }

  // an award in a program you can't reach: no miles there and none of your cards transfer to it
  if (!isTransferBonus && reach === 0 && (air || deal.program)) {
    const anyCard = air && Object.keys(CARD_PARTNERS).some(c => CARD_PARTNERS[c][air]);
    const name = deal.program || air;
    reasons.push(anyCard
      ? `Can't reach ${name} with your cards`
      : `No US card transfers to ${name}: only usable if you already have these miles`);
    score = Math.min(score, 10);
  }

  // high taxes and fees (often fuel surcharges) make an award poor value: push it down the feed, never hide it
  const fees = num_(deal.taxes_fees);
  if (fees >= 150 && score > 0) {
    score = Math.max(1, score - (fees >= 500 ? 50 : fees >= 300 ? 30 : 15));
    reasons.push(`High fees: ${/[£€¥]/.test(String(deal.taxes_fees)) ? deal.taxes_fees : dollars_(deal.taxes_fees)}`);
  }

  // cabin
  if (deal.cabin && prof.cabin !== 'any' && String(deal.cabin).toLowerCase().indexOf(prof.cabin) >= 0) score += 5;

  return { score, reasons, value };
}

function sendAlerts_(deals) {
  const profiles = rows_('Profiles').map(parseProfile_);
  const sent = new Set(rows_('AlertsLog').map(r => r.email + '|' + r.deal_id));

  profiles.forEach(prof => {
    if (!prof.email || prof.alert_mode === 'none' || prof.alert_mode === 'digest') return;
    deals.map(tidyDeal_).forEach(deal => {
      const key = prof.email + '|' + deal.id;
      if (sent.has(key)) return;
      const s = scoreDeal_(deal, prof);
      if (s.score < CFG.INSTANT_SCORE) return;

      const m = dealEmail_(deal, s, prof);
      MailApp.sendEmail(prof.email, m.subject, m.text, { htmlBody: m.html, name: 'Points Tracker' });
      append_('AlertsLog', { sent_at: new Date(), email: prof.email, deal_id: deal.id, score: s.score });
      sent.add(key);
    });
  });
}

// ---------- EMAIL (HTML alerts and route results) ----------
const SITE = 'https://points-tracker-ivory.vercel.app';
const INK = '#141414', MUTED = '#6b6b6b', LINE = '#e8e5de', GOLD = '#b8862b', PAPER = '#f4f2ed';

function esc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function commas_(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
function dollars_(v) {
  const n = num_(v); if (n == null) return '';
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}
function cap_(s) { return String(s || '').replace(/^\w/, c => c.toUpperCase()); }
function isUrl_(s) { return /^https?:\/\/\S+$/.test(String(s || '').trim()); }

/** "Tue, Jan 12, 2027" from a sheet date or a yyyy-mm-dd string. */
function dayDate_(v) {
  let d = v;
  if (!(d instanceof Date)) {
    const s = String(v || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) d = Utilities.parseDate(s, 'America/New_York', 'yyyy-MM-dd');
    else if (/^\d{4}-\d{2}-\d{2}T/.test(s)) d = new Date(s);
    else return s;
  }
  return isNaN(d) ? String(v || '') : Utilities.formatDate(d, 'America/New_York', 'EEE, MMM d, yyyy');
}

/** Flight legs out of "JetBlue B6418 JFK-BOS dep 12:29 PM arr 1:42 PM; …". */
function legs_(text) {
  const re = /([A-Za-z][A-Za-z .'-]*?)\s+([A-Z0-9]{2}\d{1,4})\s+([A-Z]{3})\s*[-–→>]+\s*([A-Z]{3})\s+dep\s+(\d{1,2}:\d{2}\s*[AP]M)\s+arr\s+(\d{1,2}:\d{2}\s*[AP]M)/g;
  const out = []; let m;
  while ((m = re.exec(String(text || '')))) out.push({ airline: m[1].trim(), flight: m[2], from: m[3], to: m[4], dep: m[5], arr: m[6] });
  return out;
}

/** Miles you can put into a program: miles held + every card that transfers there. */
function reachFor_(program, prof) {
  const air = airlineOf_(program);
  if (!air || !prof) return null;
  const rows = []; let total = 0;
  const held = Number(prof.balances['air_' + air] || 0);
  if (held) { rows.push([`${program} miles you hold`, commas_(held)]); total += held; }
  Object.keys(CARD_PARTNERS).forEach(c => {
    const r = CARD_PARTNERS[c][air]; const bal = Number(prof.balances[c] || 0);
    if (!r || !bal) return;
    const miles = Math.round(bal * r); total += miles;
    rows.push([`${commas_(bal)} ${CUR_NAME[c]}${r !== 1 ? ` (${r} miles per point)` : ''}`, commas_(miles)]);
  });
  const banks = Object.keys(CARD_PARTNERS).filter(c => CARD_PARTNERS[c][air]).map(c => CUR_NAME[c]);
  return { rows, total, banks };
}

/** One email layout for everything: dark header, price tiles, sections, buttons. Inline styles only (Gmail strips <style>). */
function emailHtml_(o) {
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const tiles = (o.tiles || []).filter(Boolean);
  const tileHtml = tiles.length ? `<tr><td style="padding:24px 28px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${
    tiles.map((t, i) => `<td width="${Math.floor(100 / tiles.length)}%" valign="top" style="padding:${i ? '0 0 0 6px' : '0 6px 0 0'}">
      <div style="background:${t.hot ? '#fbf6ea' : PAPER};border:1px solid ${t.hot ? '#ecdcb4' : LINE};border-radius:12px;padding:16px">
        <div style="font-size:12px;color:${MUTED};text-transform:uppercase;letter-spacing:.06em">${esc_(t.label)}</div>
        <div style="font-size:26px;font-weight:700;color:${INK};margin-top:6px;line-height:1.15">${esc_(t.big)}</div>
        ${t.small ? `<div style="font-size:13px;color:${MUTED};margin-top:4px">${esc_(t.small)}</div>` : ''}
      </div></td>`).join('')}</tr></table></td></tr>` : '';
  const secHtml = (o.sections || []).filter(Boolean).map(s => `<tr><td style="padding:20px 28px 0">
      <div style="font-size:12px;color:${MUTED};text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px">${esc_(s.title)}</div>${s.html}</td></tr>`).join('');
  const btnHtml = (o.buttons || []).filter(b => b && isUrl_(b.href)).map((b, i) =>
    `<a href="${esc_(b.href)}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 18px;border-radius:999px;font-size:14px;font-weight:600;text-decoration:none;${
      i ? `color:${INK};border:1px solid #cfcac0` : `color:#fff;background:${INK};border:1px solid ${INK}`}">${esc_(b.text)}</a>`).join('');
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:${PAPER}">
<div style="display:none;max-height:0;overflow:hidden">${esc_(o.preheader || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};font-family:${font}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid ${LINE}">
  <tr><td style="background:${INK};padding:26px 28px">
    <div style="font-size:12px;color:#d9b45f;text-transform:uppercase;letter-spacing:.08em;font-weight:600">${esc_(o.eyebrow)}</div>
    <div style="font-size:28px;font-weight:700;color:#fff;margin-top:8px;line-height:1.2">${esc_(o.title)}</div>
    ${o.subtitle ? `<div style="font-size:14px;color:#b5b5b5;margin-top:6px">${esc_(o.subtitle)}</div>` : ''}
  </td></tr>
  ${tileHtml}${secHtml}
  ${btnHtml ? `<tr><td style="padding:24px 28px 4px">${btnHtml}</td></tr>` : ''}
  ${o.warn ? `<tr><td style="padding:16px 28px 0"><div style="font-size:13px;color:#7a5a12;background:#fbf6ea;border:1px solid #ecdcb4;border-radius:10px;padding:12px 14px">${esc_(o.warn)}</div></td></tr>` : ''}
  <tr><td style="padding:24px 28px 26px;font-size:12px;color:${MUTED}">
    Points Tracker · <a href="${SITE}/profile" style="color:${MUTED}">Change your alerts</a>
  </td></tr>
</table></td></tr></table></body></html>`;
}

/** Key/value rows, e.g. [['Expires', 'Dec 16, 2026']]. Last row bold if total. */
function kvTable_(rows, total) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:${INK}">${
    rows.map((r, i) => {
      const last = total && i === rows.length - 1;
      return `<tr><td style="padding:9px 0;border-top:1px solid ${LINE};${last ? 'font-weight:700' : `color:${MUTED}`}">${esc_(r[0])}</td>
        <td align="right" style="padding:9px 0;border-top:1px solid ${LINE};${last ? 'font-weight:700' : ''}">${esc_(r[1])}</td></tr>`;
    }).join('')}</table>`;
}

/** Itinerary: each leg as "12:29 PM JFK → BOS 1:42 PM", layover between legs. */
function legsHtml_(legs, stopText, total) {
  const rows = legs.map((l, i) => `${i ? `<div style="font-size:12px;color:${MUTED};padding:8px 0 8px 14px;border-left:2px dashed ${LINE};margin-left:6px">${esc_(stopText || 'Connection')}</div>` : ''}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};border-radius:10px"><tr>
      <td style="padding:12px 14px;font-size:15px;color:${INK}"><b>${esc_(l.dep)}</b> &nbsp;${esc_(l.from)} → ${esc_(l.to)}&nbsp; <b>${esc_(l.arr)}</b>
        <div style="font-size:12px;color:${MUTED};margin-top:3px">${esc_(l.airline)} ${esc_(l.flight)}</div></td></tr></table>`).join('');
  return rows + (total ? `<div style="font-size:13px;color:${MUTED};margin-top:10px">Total travel time: ${esc_(total)}</div>` : '');
}

function routeEmail_(req, f, prof) {
  const route = `${req.origin} → ${req.destination}`;
  const day = dayDate_(req.date);
  const cabin = String(req.cabin || f['cabin'] || 'economy').replace(/^\w/, c => c.toUpperCase());
  const program = clean_(f['program']);
  const pts = num_(f['points cost']); const tax = num_(f['taxes/fees'] || f['taxes']); const cash = num_(f['cash price']);
  const link = clean_(f['source link'] || f['link']);
  const flight = clean_(f['flight']);
  const found = !!pts && !/not found|none|no seats|unavailable/i.test(f['status'] || '');

  // notes: pull out "Second option: …" chunks; drop the agent's own "confirm before transferring" line (we add ours)
  let notes = clean_(f['notes']).replace(/\s*Confirm before transferring points\.?/i, '').trim();
  const options = [];
  const parts = notes.split(/\b(?:second|third|fourth|another|other)\s+option:\s*/i);
  if (parts.length > 1) {
    notes = parts.shift().trim();
    parts.forEach(p => {
      const ls = legs_(p);
      const price = ls.length ? p.slice(0, p.search(/[A-Za-z][A-Za-z .'-]*?\s+[A-Z0-9]{2}\d{1,4}\s+[A-Z]{3}\s*[-–→>]/)).replace(/[,;\s]+$/, '') : p;
      const path = ls.length ? `${ls[0].dep} ${[ls[0].from].concat(ls.map(l => l.to)).join(' → ')} ${ls[ls.length - 1].arr}` : '';
      const stops = ls.length > 1 ? `${ls.length - 1} stop${ls.length > 2 ? 's' : ''}` : ls.length ? 'Nonstop' : '';
      options.push([price.replace(/\.$/, '').replace(program, '').trim(), [path, stops].filter(Boolean).join(' · ')]);
    });
  }

  const legs = legs_(flight);
  const stopM = flight.match(/(\d+\s+stops?[^,;]*|nonstop)/i);
  const totalM = flight.match(/total\s+([\d]+\s*hr?s?(?:\s*\d+\s*min)?|\d+\s*min)/i);
  const reach = found ? reachFor_(program, prof) : null;

  const tiles = found ? [
    { label: 'Points', big: `${commas_(pts)}`, small: `${program}${tax != null ? ` + ${dollars_(tax)} taxes` : ''}`, hot: true },
    cash ? { label: 'Or pay cash', big: dollars_(cash), small: pts ? `Points are worth ${(((cash - (tax || 0)) / pts) * 100).toFixed(1)}¢ each here` : '' } : null,
  ] : [];

  let reachHtml = '';
  if (reach) {
    if (reach.rows.length) {
      const short = pts - reach.total;
      reachHtml = kvTable_(reach.rows.concat([[short > 0 ? `Total (${commas_(short)} short)` : 'Total: enough to book', `${commas_(reach.total)} miles`]]), true);
    } else {
      reachHtml = `<div style="font-size:14px;color:${INK}">None of your cards transfer to ${esc_(program)}.${reach.banks.length ? ` It takes points from ${esc_(reach.banks.join(', '))}.` : ''}</div>`;
    }
  }

  const html = emailHtml_({
    preheader: found ? `${commas_(pts)} ${program} points${tax != null ? ' + ' + dollars_(tax) : ''}` : 'No award seats found',
    eyebrow: found ? 'Route search · seats found' : 'Route search · nothing found',
    title: route,
    subtitle: [day, cabin, 'One way'].filter(Boolean).join(' · '),
    tiles,
    sections: [
      found && legs.length ? { title: 'Your flight', html: legsHtml_(legs, stopM && stopM[1].replace(/^\w/, c => c.toUpperCase()), totalM && totalM[1]) }
        : found && flight ? { title: 'Your flight', html: `<div style="font-size:14px;color:${INK}">${esc_(flight)}</div>` } : null,
      reachHtml ? { title: `Your points → ${program}`, html: reachHtml } : null,
      options.length ? { title: 'Other options', html: kvTable_(options.map(o => [o[1] || 'Option', o[0]])) } : null,
      notes ? { title: 'Notes', html: `<div style="font-size:14px;color:${INK}">${esc_(notes)}</div>` } : null,
      !found ? { title: 'What happened', html: `<div style="font-size:14px;color:${INK}">No award seats came back for this date. Try nearby dates or another cabin on the site.</div>` } : null,
    ],
    buttons: [
      found && isUrl_(link) ? { text: 'See it on AwardTool', href: link } : null,
      { text: found ? 'Search another route' : 'Try another search', href: `${SITE}/route` },
    ],
    warn: found ? 'Seats can disappear. Check the seat on the airline\'s site before moving points: transfers can\'t be undone.' : '',
  });

  const subject = found
    ? `✈️ ${route} on ${day.replace(/, \d{4}$/, '')}: ${commas_(pts)} ${program}${tax != null ? ' + ' + dollars_(tax) : ''}`
    : `✈️ ${route} on ${day.replace(/, \d{4}$/, '')}: no award seats found`;
  const text = [subject, '', flight && `Flight: ${flight}`, cash && `Cash price: ${dollars_(cash)}`, notes && `Notes: ${notes}`,
    ...options.map(o => `Other option: ${o[0]} ${o[1]}`), link && `Link: ${link}`, '', 'Check the seat on the airline before moving points.'].filter(x => x !== '' && x != null && x !== false).join('\n');
  return { subject, html, text };
}

function dealEmail_(deal, s, prof) {
  const tb = /transfer/i.test(deal.type);
  const isCash = /cash/i.test(deal.type) || (!num_(deal.points_cost) && !!deal.cash_price && !tb);
  const route = deal.origin && deal.destination ? `${deal.origin} → ${deal.destination}` : deal.destination || '';
  const pts = num_(deal.points_cost);
  const bonus = num_(pct_(deal.bonus_pct));
  const kind = tb ? 'Transfer bonus' : isCash ? 'Cash fare' : 'Award seats';
  const title = tb ? `${bonus ? bonus + '% bonus: ' : ''}${deal.transfer_from ? deal.transfer_from + ' → ' : ''}${deal.program || ''}` : (route || deal.program || 'New deal');

  // "40,000 Citi → 40,000 + 80,000 Capital One → 78,000 (…) = 118,000 Copa" -> rows + total
  let valueHtml = '';
  if (s.value) {
    const prog = deal.program || 'miles';
    const [lhs0, rhs0] = s.value.split(' = ');
    const lhs = rhs0 ? lhs0 : lhs0.replace(new RegExp('\\s*' + prog.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), '');
    const rhs = rhs0 && rhs0.replace(prog, 'miles');
    const rows = lhs.split(' + ').map(p => { const m = p.match(/^(.*?)\s+→\s+([\d,]+)(.*)$/); return m ? [`${m[1]}${m[3].trim() ? ' ' + m[3].trim() : ''}`, m[2]] : [p, '']; });
    if (rhs) rows.push(['Total', rhs]);
    valueHtml = kvTable_(rows, !!rhs);
  }

  const details = [
    deal.travel_dates && ['Travel dates', deal.travel_dates],
    deal.cabin && ['Cabin', cap_(deal.cabin)],
    deal.expires && ['Ends', deal.expires],
  ].filter(Boolean);

  const html = emailHtml_({
    preheader: s.reasons.join(' · '),
    eyebrow: `${kind} · matches your profile`,
    title,
    subtitle: tb ? (deal.expires ? `Ends ${deal.expires}` : '') : [deal.program, cap_(deal.cabin)].filter(Boolean).join(' · '),
    tiles: tb ? [] : [
      pts ? { label: 'Points', big: commas_(pts), small: `${deal.program || ''}${deal.taxes_fees ? ' + ' + (dollars_(deal.taxes_fees) || deal.taxes_fees) + ' taxes' : ''}`, hot: true } : null,
      deal.cash_price ? { label: pts ? 'Or pay cash' : 'Cash fare', big: dollars_(deal.cash_price) || deal.cash_price, small: /round/i.test(String(deal.cash_price) + String(deal.summary || '')) ? 'Round trip' : '' , hot: !pts } : null,
    ],
    sections: [
      s.reasons.length ? { title: 'Why you got this', html: `<div>${s.reasons.map(r => `<span style="display:inline-block;margin:0 6px 6px 0;padding:6px 10px;border-radius:999px;background:${PAPER};border:1px solid ${LINE};font-size:13px;color:${INK}">${esc_(r.replace(/^\w/, c => c.toUpperCase()))}</span>`).join('')}</div>` } : null,
      valueHtml ? { title: `What you can move into ${deal.program || 'this program'}`, html: valueHtml } : null,
      details.length ? { title: 'Details', html: kvTable_(details) } : null,
      deal.summary ? { title: 'The deal', html: `<div style="font-size:14px;line-height:1.5;color:${INK}">${esc_(deal.summary)}</div>` } : null,
    ],
    buttons: [
      isUrl_(deal.source) ? { text: 'Open the deal', href: deal.source } : null,
      { text: 'See your feed', href: `${SITE}/deals` },
    ],
    warn: tb ? 'Transfers can\'t be undone. Find the seat you want before moving points.' : (!isCash ? 'Seats can disappear. Check the seat on the airline\'s site before moving points.' : ''),
  });

  const subject = `🔔 ${tb ? title : `${route || deal.program}${pts ? ` for ${commas_(pts)} ${deal.program || 'miles'}` : deal.cash_price ? ` for ${dollars_(deal.cash_price) || deal.cash_price}` : ''}`}`.trim();
  const text = [subject, '', s.value && `Your value: ${s.value}`, `Why: ${s.reasons.join(', ')}`, deal.summary,
    deal.expires && `Ends: ${deal.expires}`, deal.source && `Source: ${deal.source}`, `Your feed: ${SITE}/deals`].filter(Boolean).join('\n');
  return { subject, html, text };
}

// ---------- API (called by the Vercel site) ----------
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function authed_(token) {
  return token && token === PropertiesService.getScriptProperties().getProperty('API_TOKEN');
}

function doGet(e) {
  const p = e.parameter || {};
  if (!authed_(p.token)) return json_({ error: 'unauthorized' });
  try {
    if (p.action === 'getProfile') return json_({ profile: getProfile_(p.email) });
    if (p.action === 'getDeals') return json_({ deals: getDeals_(p.email, p.all === '1') });
    if (p.action === 'getRouteRequests') return json_({ requests: getRouteRequests_(p.email) });
    return json_({ error: 'unknown action' });
  } catch (err) { return json_({ error: String(err) }); }
}

function doPost(e) {
  const body = JSON.parse((e.postData && e.postData.contents) || '{}');
  if (!authed_(body.token)) return json_({ error: 'unauthorized' });
  try {
    if (body.action === 'saveProfile') return json_({ ok: true, profile: saveProfile_(body.profile) });
    if (body.action === 'createRouteRequest') return json_(createRouteRequest_(body.request));
    if (body.action === 'findCachedRoute') return json_({ request: findCachedRoute_(body.request) });
    if (body.action === 'saveRouteResult') return json_({ request: saveRouteResult_(body.request, body.result) });
    return json_({ error: 'unknown action' });
  } catch (err) { return json_({ error: String(err) }); }
}

function getProfile_(email) {
  const row = rows_('Profiles').find(r => String(r.email).toLowerCase() === String(email || '').toLowerCase());
  return row ? parseProfile_(row) : null;
}

function saveProfile_(p) {
  if (!p || !p.email) throw new Error('email required');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const email = String(p.email).toLowerCase().trim();
    const data = {
      email, name: p.name || '',
      home_airports: (p.home_airports || []).join(','),
      balances: JSON.stringify(p.balances || {}),
      cabin: p.cabin || 'any',
      destinations: JSON.stringify(p.destinations || []),
      alert_mode: p.alert_mode || 'instant_top3',
      updated_at: new Date(),
    };
    const existing = rows_('Profiles').find(r => String(r.email).toLowerCase() === email);
    if (existing) updateRow_('Profiles', existing._row, data);
    else append_('Profiles', Object.assign({ created_at: new Date() }, data));
    return getProfile_(email);
  } finally { lock.releaseLock(); }
}

function getDeals_(email, all) {
  const prof = email ? getProfile_(email) : null;
  // oldest first, so a repost or a second source of the same deal is dropped and the first one kept
  const seen = {};
  const deals = rows_('Deals').map(d => { delete d._row; delete d.message_id; return tidyDeal_(d); })
    .sort((a, b) => new Date(a.received_at) - new Date(b.received_at))
    .filter(d => {
      const k = dealKey_(d); const t = new Date(d.received_at).getTime() || 0;
      if (seen[k] !== undefined && t - seen[k] < CFG.DEDUPE_DAYS * 86400000) return false;
      seen[k] = t; return true;
    });
  const out = deals.map(d => {
    const s = prof ? scoreDeal_(d, prof) : { score: 0, reasons: [], value: '' };
    const sk = /transfer/i.test(d.type) ? spotsKey_(d.program) : null;
    const spots = sk ? spotsFor_(sk, prof) : [];
    return Object.assign(d, { score: s.score, reasons: s.reasons, value: s.value, spots });
  });
  const filtered = (all || !prof) ? out : out.filter(d => d.score > 0);
  return filtered.sort((a, b) => (b.score - a.score) || (new Date(b.received_at) - new Date(a.received_at))).slice(0, 200);
}

function getRouteRequests_(email) {
  return rows_('RouteRequests')
    .filter(r => String(r.email).toLowerCase() === String(email || '').toLowerCase())
    .map(r => { delete r._row; r.date = fmtDate_(r.date); return r; })
    .reverse();
}

/** A finished result for this route/date/cabin from the last ROUTE_CACHE_HOURS, or null. */
function findCachedRoute_(r) {
  const norm = s => String(s || '').toUpperCase().trim();
  const cutoff = Date.now() - CFG.ROUTE_CACHE_HOURS * 3600 * 1000;
  const hit = rows_('RouteRequests').reverse().find(x =>
    x.status === 'done' && norm(x.origin) === norm(r.origin) && norm(x.destination) === norm(r.destination) &&
    fmtDate_(x.date) === fmtDate_(r.date || '') && norm(x.cabin) === norm(r.cabin) &&
    new Date(x.result_at).getTime() > cutoff);
  if (!hit) return null;
  delete hit._row; hit.date = fmtDate_(hit.date); return hit;
}

/** An instant search answered by the website itself (PointsYeah preview): store it as a finished request. */
function saveRouteResult_(r, result) {
  const best = (result.options || [])[0] || {};
  const others = (result.options || []).slice(1).map(o => `${o.points} ${o.program} + ${o.taxes} (${o.from}→${o.to}, ${o.stops}, ${o.when})`).join('; ');
  const req = {
    id: 'R' + Utilities.getUuid().slice(0, 6).toUpperCase(), created_at: new Date(),
    email: String(r.email || '').toLowerCase(), origin: String(r.origin || '').toUpperCase().trim(),
    destination: String(r.destination || '').toUpperCase().trim(), date: r.date || '', cabin: r.cabin || 'economy',
    status: 'done', result_at: new Date(), result_status: 'found',
    program: best.program || '', points_cost: best.points || '', taxes_fees: best.taxes || '',
    flight: best.from ? `${best.from} → ${best.to}, ${best.stops}, ${best.when}` : '',
    source_link: best.link || '', notes: 'PointsYeah cached price, not live seats.' + (others ? ' Also: ' + others : ''),
  };
  append_('RouteRequests', req);
  return req;
}

function createRouteRequest_(r) {
  if (!r || !r.origin || !r.destination) throw new Error('origin and destination required');
  const norm = s => String(s || '').toUpperCase().trim();
  const cutoff = Date.now() - CFG.ROUTE_CACHE_HOURS * 3600 * 1000;

  // cache: same route/date/cabin, finished recently
  const cached = rows_('RouteRequests').find(x =>
    x.status === 'done' && norm(x.origin) === norm(r.origin) && norm(x.destination) === norm(r.destination) &&
    String(x.date) === String(r.date || '') && norm(x.cabin) === norm(r.cabin) &&
    new Date(x.result_at).getTime() > cutoff);
  if (cached) { delete cached._row; return { cached: true, request: cached }; }

  const id = 'R' + Utilities.getUuid().slice(0, 6).toUpperCase();
  const req = {
    id, created_at: new Date(), email: String(r.email || '').toLowerCase(),
    origin: norm(r.origin), destination: norm(r.destination), date: r.date || '',
    cabin: r.cabin || 'economy', status: 'pending',
  };
  append_('RouteRequests', req);

  MailApp.sendEmail(CFG.MUSE_INBOX, `[ROUTE REQUEST #${id}] ${req.origin} → ${req.destination} | ${req.date || 'flexible'} | ${req.cabin}`, [
    `Route request #${id}`,
    `Origin: ${req.origin}`,
    `Destination: ${req.destination}`,
    `Date: ${req.date || 'flexible'}`,
    `Cabin: ${req.cabin}`,
    '',
    `Reply by sending a NEW email to ${CFG.MUSE_INBOX} with subject "[ROUTE RESULT #${id}]" and this body:`,
    'Status: found / none / error',
    'Program:',
    'Points cost:',
    'Taxes/fees:',
    'Cash price:',
    'Flight:',
    'Date:',
    'Cabin:',
    'Source link:',
    'Notes:',
  ].join('\n'));

  return { cached: false, request: req };
}
