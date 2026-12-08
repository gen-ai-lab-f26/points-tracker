'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getEmail } from '../../lib/client';

// Sheets hands back plain numbers: 33000 -> "33,000", 454.2 -> "$454.20"; text like "33,000 miles" is left as written
const fmtPts = v => (typeof v === 'number' || /^\d+$/.test(String(v).trim())) ? Number(v).toLocaleString('en-US') : v;
const fmtUsd = v => { const t = String(v ?? '').trim(); if (!t || /[$€£a-z]/i.test(t)) return t; const n = Number(t.replace(/,/g, '')); return Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : t; };

export default function RouteSearch() {
  const [email, setE] = useState(null);
  const [f, setF] = useState({ origin: 'JFK', destination: '', date: '', cabin: 'economy' });
  const [reqs, setReqs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [options, setOptions] = useState([]);

  const load = e => api.get({ action: 'getRouteRequests', email: e }).then(r => setReqs(r.requests || []));

  useEffect(() => { const e = getEmail(); setE(e); if (e) load(e); }, []);
  useEffect(() => {
    if (!email || !reqs.some(r => r.status === 'pending')) return;
    const t = setInterval(() => load(email), 30000);
    return () => clearInterval(t);
  }, [email, reqs]);

  async function submit(ev) {
    ev.preventDefault(); setBusy(true); setMsg('');
    const r = await api.post({ action: 'createRouteRequest', request: { ...f, email } });
    setBusy(false);
    if (r.error) return setMsg(r.error);
    setOptions(r.options || []);
    setMsg(r.cached ? 'Found a result from the last 24 hours.'
      : r.instant ? `Found in ${(r.ms / 1000).toFixed(1)} seconds. Cached prices from PointsYeah, not live seats: confirm on the airline before you transfer.`
      : "PointsYeah was busy, so an agent is searching AwardTool. Usually under 30 minutes. We'll email you too.");
    load(email);
  }

  if (email === '') return <div className="card">Set up your <Link href="/onboarding" style={{ color: 'var(--accent)' }}>profile</Link> first so we know where to send results.</div>;

  return (
    <div>
      <h1>Search a route</h1>
      <p className="muted">Not in the feed? Search it. Most answers come back in about a second.</p>

      <form className="card" onSubmit={submit}>
        <div className="row">
          <div className="grow"><label>From</label><input value={f.origin} onChange={e => setF({ ...f, origin: e.target.value })} placeholder="JFK" /></div>
          <div className="grow"><label>To</label><input value={f.destination} onChange={e => setF({ ...f, destination: e.target.value })} placeholder="NRT or Tokyo" required /></div>
        </div>
        <div className="row">
          <div className="grow"><label>Date (blank = flexible)</label><input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></div>
          <div className="grow"><label>Cabin</label>
            <select value={f.cabin} onChange={e => setF({ ...f, cabin: e.target.value })}>
              <option value="economy">Economy</option><option value="premium economy">Premium economy</option><option value="business">Business</option><option value="first">First</option>
            </select>
          </div>
        </div>
        <div style={{ marginTop: 16 }}><button disabled={busy}>{busy ? 'Sending…' : 'Search'}</button></div>
        {msg && <p className="muted">{msg}</p>}
      </form>

      {options.length > 0 && <>
        <h2>Top results</h2>
        {options.map((o, i) => (
          <div className="card" key={i}>
            <strong>{o.points} {o.program}</strong>
            <div className="muted" style={{ fontSize: 14 }}>{o.from} → {o.to} · {o.cabin} · {o.stops.replace(/^1 stop\(s\)$/, '1 stop').replace(/stop\(s\)/, 'stops')} · {o.when} · + {o.taxes} taxes</div>
            {o.banks && <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>Transfer from: {String(o.banks).replace(/American Exp(?:ress)?\.? Membership Rewards/g, 'Amex Membership Rewards')}</div>}
            {o.link && <a className="value" href={o.link} target="_blank" rel="noopener">See dates and flights on PointsYeah</a>}
          </div>
        ))}
      </>}

      <h2>Your searches</h2>
      {reqs.length === 0 && <p className="muted">None yet.</p>}
      {reqs.map(r => (
        <div className="card" key={r.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{r.origin} → {r.destination}</strong>
            <span className={'score ' + (r.status === 'done' ? 'hot' : 'warm')}>{r.status === 'done' ? (r.result_status || 'done') : 'searching…'}</span>
          </div>
          <div className="muted" style={{ fontSize: 13 }}>{r.date || 'flexible'} · {r.cabin} · #{r.id}</div>
          {r.status === 'done' && (
            <div className="kv" style={{ marginTop: 10 }}>
              {r.program && <><span className="muted">Program</span><span>{r.program}</span></>}
              {r.points_cost && <><span className="muted">Points</span><span className="value">{fmtPts(r.points_cost)}</span></>}
              {r.taxes_fees && <><span className="muted">Taxes and fees</span><span>{fmtUsd(r.taxes_fees)}</span></>}
              {r.cash_price && <><span className="muted">Cash price</span><span>{fmtUsd(r.cash_price)}</span></>}
              {r.flight && <><span className="muted">Flight</span><span>{r.flight}</span></>}
              {r.notes && <><span className="muted">Notes</span><span>{r.notes}</span></>}
              {r.source_link && <><span className="muted">Link</span><a href={r.source_link} target="_blank" rel="noopener" style={{ color: 'var(--accent)' }}>See dates and flights</a></>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
