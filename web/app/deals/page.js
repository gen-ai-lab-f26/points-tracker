'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getEmail } from '../../lib/client';
import { airlinesFor, banksFor, bookingFor } from '../../lib/airlines';
import { allianceFor } from '../../lib/alliances';

// thousands get commas everywhere a points or price figure shows ("35000" -> "35,000"); years and dates are left alone
const commas = v => String(v ?? '').replace(/(?<![\d.,])(\d{4,})(?![\d,])/g, m => Number(m).toLocaleString('en-US'));
const textNums = v => String(v ?? '')
  .replace(/(?<![\d.,])(\d{4,})(?=\s*(?:k\b)?\s*(?:miles|points|pts|avios|smiles|mr|ur)\b)/gi, m => Number(m).toLocaleString('en-US'))
  .replace(/\$(\d{4,})(?![\d,])/g, (_, m) => '$' + Number(m).toLocaleString('en-US'));
// Sheets stores "$5.60" as the number 5.6: put the dollar sign and cents back
const money = v => {
  const t = String(v ?? '').trim();
  if (!t || /[$€£]/.test(t) || /[a-z]/i.test(t)) return t;
  const n = Number(t.replace(/,/g, ''));
  return Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : t;
};
// business or first: flagged so it stands out from the economy deals
const premium = d => {
  if (groupOf(d) !== 'flights') return null; // only flights have a cabin
  const cabin = String(d.cabin || '').match(/\b(business|first)\b/i);
  return cabin || String(d.summary || '').match(/\b(business|first)[\s-]class\b/i);
};
// round trip or one way, read from the price, points, dates and summary ("Not stated" when nobody says)
const tripOf = d => {
  const t = [d.cash_price, d.points_cost, d.travel_dates, d.summary, d.taxes_fees].join(' ').toLowerCase();
  if (/round[\s-]?trip|\breturn\b|\brt\b/.test(t)) return 'Round trip';
  if (/one[\s-]?way|\bow\b/.test(t)) return 'One way';
  return 'Not stated';
};
const stripTrip = v => String(v ?? '').replace(/\s*(round[\s-]?trip|one[\s-]?way)\b/ig, '').trim();
// when the deal reached us: "Added 12 min ago", "Added yesterday", "Added Dec 3"
const addedAgo = v => {
  const t = new Date(v); if (isNaN(t)) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'Added just now';
  if (m < 60) return `Added ${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `Added ${h}h ago`;
  const d = Math.round(h / 24); if (d === 1) return 'Added yesterday';
  if (d < 7) return `Added ${d} days ago`;
  return 'Added ' + t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
// "12,500 AAdvantage miles", "25000", "35k" -> 12500 / 25000 / 35000; null when there is no number
const ptsOf = v => { const m = String(v ?? '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(k)?/i); return m ? Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1)) : null; };
// "50,000 Amex → 55,000 (+10% bonus) + 40,000 Citi → 40,000 = 95,000 LifeMiles" -> rows, then the total
function ValueRows({ value, program }) {
  const [lhs, rhs] = String(value).split(' = ');
  const prog = program || '';
  const rows = lhs.split(' + ').map(part => {
    const m = part.match(/^(.*?)\s+→\s+([\d,]+)(.*)$/);
    return m ? [m[1] + (m[3].replace(prog, '').trim() ? ' ' + m[3].replace(prog, '').trim() : ''), m[2]] : [part.replace(prog, '').trim(), ''];
  });
  return (
    <table className="vrows">
      <tbody>
        {rows.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}
        {rhs && <tr className="vrows__total"><td>Total in {prog || 'miles'}</td><td>{rhs.replace(prog, '').trim()}</td></tr>}
      </tbody>
    </table>
  );
}
const cap = s => (s ? String(s)[0].toUpperCase() + String(s).slice(1) : '');

function badge(score) {
  if (score >= 70) return ['hot', 'Act now'];
  if (score >= 30) return ['warm', 'Relevant'];
  return ['cold', 'FYI'];
}

// Which blocks a deal gets: cash, points, transfer bonus, card offer. Never cash and miles in one line.
function blocks(d) {
  const t = String(d.type || '').toLowerCase();
  const out = [];
  if (/transfer/.test(t)) out.push('bonus');
  else if (/card/.test(t)) out.push('card');
  else {
    if (d.points_cost) out.push('points');
    if (d.cash_price && !/^AF /.test(d.cash_price)) out.push('cash');
  }
  return out;
}

const GROUPS = [
  { id: 'flights', title: 'Flights', note: 'Cash fares and award seats', test: t => /cash|award|fare|flight/.test(t) },
  { id: 'bonuses', title: 'Transfer bonuses', note: 'Extra miles when you move card points', test: t => /transfer/.test(t) },
  { id: 'cards', title: 'Card offers', note: 'Sign-up bonuses on new cards', test: t => /card/.test(t) },
];
function groupOf(d) {
  const t = String(d.type || '').toLowerCase();
  const g = GROUPS.find(g => g.test(t));
  return g ? g.id : 'flights';
}

function sourceLink(src) {
  const url = (String(src || '').match(/https?:\/\/\S+/) || [''])[0];
  const who = String(src || '').replace(/https?:\/\/\S+/, '').replace(/[·\s]+$/, '').trim();
  return { url, who: who || 'Source' };
}

export default function Deals() {
  const [email, setE] = useState(null);
  const [all, setAll] = useState(false);
  const [deals, setDeals] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('flights');
  const [sort, setSort] = useState('relevant');   // relevant | newest
  const [pay, setPay] = useState('all');           // all | cash | miles
  const [cabinF, setCabinF] = useState('all');     // all | economy | premium

  useEffect(() => { setE(getEmail()); }, []);
  useEffect(() => {
    if (email === null) return;
    setDeals(null);
    api.get({ action: 'getDeals', email, all: all ? '1' : '0' })
      .then(r => r.error ? setErr(r.error) : setDeals(r.deals || []))
      .catch(e => setErr(String(e)));
  }, [email, all]);

  if (email === '') return (
    <div className="card">
      <h1>Points deals that fit you</h1>
      <p className="muted">Tell us your cards, points, and dream destinations. We'll surface what you can actually book.</p>
      <p style={{ marginTop: 16 }}><Link href="/onboarding" className="btn">Set up your profile</Link></p>
    </div>
  );

  const renderCard = d => {
        const [cls, label] = badge(d.score);
        const b = blocks(d);
        const src = sourceLink(d.source);
        const p = premium(d); const prem = p ? cap(p[1].toLowerCase()) + ' class' : '';
        const placeReasons = (d.reasons || []).filter(r => /destination|airport/.test(r));
        const pointReasons = (d.reasons || []).filter(r => !/destination|airport/.test(r));
        return (
          <article className={'card deal' + (prem ? ' deal--premium' : '')} key={d.id}>
            <header className="deal__head">
              <div>
                {(() => {
                  const g = groupOf(d);
                  // flights: the program, else the airline named in the post; bonuses and card offers add the bank
                  const al = airlinesFor(d.program || d.summary);
                  const bk = g === 'bonuses' ? banksFor(d.transfer_from) : g === 'cards' ? banksFor(`${d.program} ${d.summary}`) : [];
                  const marks = [...bk.map(x => ({ ...x, bank: true })), ...al];
                  if (!marks.length) return null;
                  return (
                    <div className="airlines" aria-label="Airlines and banks">
                      {marks.map((a, i) => (
                        <span className={'airline' + (a.bank && g === 'bonuses' && i === bk.length - 1 && al.length ? ' airline--from' : '')} key={a.key}>
                          {a.logo && <img className={'airline__logo' + (a.wide ? ' airline__logo--wide' : '')} src={`/logos/${a.logo.includes('.') ? a.logo : a.logo + '.svg'}`} alt="" />}
                          <span className="airline__name">{a.name}</span>
                        </span>
                      ))}
                    </div>);
                })()}
                <p className="deal__type">{cap(d.type) || 'Deal'}{groupOf(d) === 'flights' && tripOf(d) !== 'Not stated' && <span className="deal__trip">{tripOf(d)}</span>}{prem && <span className="deal__cabin">{prem}</span>}</p>
                <h2 className="deal__title">
                  {d.origin || d.destination ? `${d.origin || '?'} → ${d.destination || '?'}` : (d.program || d.summary)}
                </h2>
                {(d.origin || d.destination) && d.program && <p className="muted deal__sub">{d.program}{d.cabin && !prem ? ` · ${cap(d.cabin)}` : ''}</p>}
              </div>
              <div className="deal__meta">
                {email && (() => {
                  const kind = b.includes('bonus') ? 'bonus' : b.includes('card') ? 'card' : b.includes('points') ? 'award' : 'cash';
                  const go = bookingFor(d, kind);
                  return go
                    ? <a className={'score score--link ' + cls} href={go.href} target="_blank" rel="noopener noreferrer" title={go.label} aria-label={`${label}: ${go.label}`}>{label}<span className="score__go" aria-hidden="true">↗</span></a>
                    : <span className={'score ' + cls}>{label}</span>;
                })()}
                {d.received_at && <time className="deal__added" dateTime={new Date(d.received_at).toISOString?.()} title={new Date(d.received_at).toLocaleString()}>{addedAgo(d.received_at)}</time>}
              </div>
            </header>

            <div className="deal__blocks">
              {b.includes('cash') && (
                <section className="deal__block">
                  <p className="deal__label">Cash</p>
                  <p className="deal__big">{textNums(commas(money(stripTrip(d.cash_price))))}</p>
                  {d.travel_dates && <p className="muted">Travel: {d.travel_dates}</p>}
                </section>
              )}
              {b.includes('points') && (
                <section className="deal__block">
                  <p className="deal__label">Points</p>
                  <p className="deal__big">{ptsOf(d.points_cost) ? <>{ptsOf(d.points_cost).toLocaleString('en-US')} <span className="muted deal__unit">{d.program || 'miles'}</span></> : commas(d.points_cost)}</p>
                  {d.taxes_fees && <p className="muted">+ {money(d.taxes_fees)} taxes and fees</p>}
                  {d.travel_dates && !b.includes('cash') && <p className="muted">Travel: {d.travel_dates}</p>}
                  {pointReasons.filter(r => !/can't reach|no us card|don't have|doesn't say which bank/i.test(r)).length > 0 && <p className="muted deal__why">{pointReasons.filter(r => !/can't reach|no us card|don't have|doesn't say which bank/i.test(r)).join(' · ')}</p>}
                  {pointReasons.filter(r => /can't reach|no us card|don't have|doesn't say which bank/i.test(r)).map(r => <p key={r} className="deal__warn">{r}</p>)}
                </section>
              )}
              {b.includes('bonus') && (
                <section className="deal__block">
                  <p className="deal__label">Bonus</p>
                  <p className="deal__big">{d.bonus_pct || '?'} {d.transfer_from ? <span className="muted deal__unit">{cap(d.transfer_from)} → {d.program}</span> : null}</p>
                  {d.expires && <p className="muted">Ends {d.expires}</p>}
                  {d.spots && d.spots.length > 0 && (
                    <div className="spots">
                      <span className="spots__label">Popular destinations from the US</span>
                      {d.spots.slice().sort((a, b) => (a.priority || 99) - (b.priority || 99)).map(x => (
                        <span key={x.place} className={'spot' + (x.priority ? ' spot--mine' : '')} title={x.priority ? `Your #${x.priority} destination` : undefined}>
                          {x.place}{x.priority ? <span className="spot__n">#{x.priority}</span> : null}
                        </span>
                      ))}
                    </div>
                  )}
                  {d.value && <ValueRows value={d.value} program={d.program} />}
                  {pointReasons.filter(r => !/can't reach|no us card|don't have|doesn't say which bank/i.test(r)).length > 0 && <p className="muted deal__why">{pointReasons.filter(r => !/can't reach|no us card|don't have|doesn't say which bank/i.test(r)).join(' · ')}</p>}
                  {pointReasons.filter(r => /can't reach|no us card|don't have|doesn't say which bank/i.test(r)).map(r => <p key={r} className="deal__warn">{r}</p>)}
                </section>
              )}
              {b.includes('card') && (
                <section className="deal__block">
                  <p className="deal__label">Card offer</p>
                  <p className="deal__big">{d.bonus_pct || d.program}</p>
                  {d.cash_price && <p className="muted">{d.cash_price.replace(/^AF /, 'Annual fee ')}</p>}
                </section>
              )}
            </div>

            {(b.includes('bonus') || b.includes('points')) && (() => {
              const al = allianceFor(d);
              if (!al) return null;
              return (
                <section className="alliance" aria-label={`${al.name} airlines`}>
                  <p className="alliance__head">
                    <img className="alliance__mark" src={`/logos/${al.logo}`} alt="" />
                    <span>Book any of these {al.members.length} {al.name} airlines with {d.program || 'these miles'}</span>
                  </p>
                  <ul className="alliance__grid">
                    {al.members.map(m => (
                      <li key={m.name} className={'alliance__m' + (m.logo ? '' : ' alliance__m--text')} data-name={m.logo ? m.name : undefined} tabIndex={m.logo ? 0 : undefined}>
                        {m.logo ? <img src={`/logos/${m.logo}`} alt={m.name} loading="lazy" /> : <span>{m.name}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })()}

            <footer className="deal__foot">
              {placeReasons.length > 0 && <span>{placeReasons.map(cap).join(' · ')}</span>}
              {src.url ? <a href={src.url} target="_blank" rel="noopener">{src.who} ↗</a> : <span>{src.who !== 'Source' ? src.who : ''}</span>}
            </footer>
          </article>
        );
  };

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1>Your deals</h1>
          <p className="muted">Ranked by how useful they are to you.</p>
        </div>
        <label className="toggle"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> Show all deals</label>
      </div>

      {err && <p style={{ color: 'var(--error)' }}>{err}</p>}
      {!deals && !err && <p className="muted">Loading…</p>}
      {deals && deals.length === 0 && <div className="card muted">No matching deals yet. Try "Show all deals", or <Link href="/route" style={{ color: 'var(--accent)' }}>search a route</Link>.</div>}

      {deals && deals.length > 0 && (() => {
        const counts = Object.fromEntries(GROUPS.map(g => [g.id, deals.filter(d => groupOf(d) === g.id).length]));
        const active = counts[tab] ? tab : (GROUPS.find(g => counts[g.id]) || GROUPS[0]).id;
        const g = GROUPS.find(x => x.id === active);
        let list = deals.filter(d => groupOf(d) === active);
        if (active === 'flights') {
          if (pay === 'cash') list = list.filter(d => blocks(d).includes('cash'));
          if (pay === 'miles') list = list.filter(d => blocks(d).includes('points'));
          if (cabinF === 'economy') list = list.filter(d => !premium(d));
          if (cabinF === 'premium') list = list.filter(d => premium(d));
        }
        if (sort === 'newest') list = list.slice().sort((a, b) => new Date(b.received_at) - new Date(a.received_at));
        return (<>
          <div className="deal-tabs" role="tablist" aria-label="Deal types">
            {GROUPS.filter(x => counts[x.id]).map(x => (
              <button key={x.id} type="button" role="tab" aria-selected={x.id === active}
                className={'deal-tab' + (x.id === active ? ' is-on' : '')} onClick={() => setTab(x.id)}>
                {x.title} <span className="deal-tab__n">{counts[x.id]}</span>
              </button>
            ))}
          </div>
          <div className="deal-controls">
            <label className="ctl">Sort
              <select value={sort} onChange={e => setSort(e.target.value)}>
                <option value="relevant">Most relevant</option>
                <option value="newest">Newest</option>
              </select>
            </label>
            {active === 'flights' && <>
              <div className="seg" role="group" aria-label="Pay with">
                {[['all', 'All'], ['cash', 'Cash'], ['miles', 'Miles']].map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={pay === v} className={'seg__b' + (pay === v ? ' is-on' : '')} onClick={() => setPay(v)}>{l}</button>
                ))}
              </div>
              <label className="ctl">Cabin
                <select value={cabinF} onChange={e => setCabinF(e.target.value)}>
                  <option value="all">All cabins</option>
                  <option value="economy">Economy only</option>
                  <option value="premium">Business and first only</option>
                </select>
              </label>
            </>}
          </div>
          <section className="deal-group" role="tabpanel" aria-label={g.title}>
            <p className="muted deal-group__note">{g.note} · {list.length} shown</p>
            {list.length === 0 && <div className="card muted">No deals match these filters.</div>}
            {list.map(renderCard)}
          </section>
        </>);
      })()}
    </div>
  );
}
