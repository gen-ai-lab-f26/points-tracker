'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getEmail } from '../../lib/client';

function badge(score) {
  if (score >= 70) return ['hot', 'Act now'];
  if (score >= 30) return ['warm', 'Relevant'];
  return ['cold', 'FYI'];
}

export default function Deals() {
  const [email, setE] = useState(null);
  const [all, setAll] = useState(false);
  const [deals, setDeals] = useState(null);
  const [err, setErr] = useState('');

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
      <Link href="/onboarding" className="btn">Get started</Link>
    </div>
  );

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Your deals</h1>
          <p className="muted">Ranked by how useful they are to you.</p>
        </div>
        <label className="toggle"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> Show all deals</label>
      </div>

      {err && <p style={{ color: '#ff6b6b' }}>{err}</p>}
      {!deals && !err && <p className="muted">Loading…</p>}
      {deals && deals.length === 0 && <div className="card muted">No matching deals yet. Try "Show all deals", or <Link href="/route" style={{ color: 'var(--accent)' }}>search a route</Link>.</div>}

      {deals && deals.map(d => {
        const [cls, label] = badge(d.score);
        return (
          <div className="card" key={d.id}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong>{d.type ? d.type[0].toUpperCase() + d.type.slice(1) : 'Deal'}{d.program ? ` · ${d.program}` : ''}</strong>
              {email && <span className={'score ' + cls}>{label}</span>}
            </div>
            {(d.origin || d.destination) && <div style={{ marginTop: 4 }}>{d.origin || '?'} → {d.destination || '?'}{d.cabin ? ` · ${d.cabin}` : ''}</div>}
            {d.value && <div className="value" style={{ marginTop: 6 }}>{d.value}</div>}
            {d.summary && <p className="muted" style={{ margin: '8px 0' }}>{d.summary}</p>}
            <div>
              {d.points_cost && <span className="chip">{d.points_cost} pts</span>}
              {d.taxes_fees && <span className="chip">+ {d.taxes_fees} fees</span>}
              {d.cash_price && <span className="chip">{d.cash_price} cash</span>}
              {d.bonus_pct && <span className="chip">{d.bonus_pct} bonus</span>}
              {d.travel_dates && <span className="chip">{d.travel_dates}</span>}
              {d.expires && <span className="chip">expires {d.expires}</span>}
            </div>
            {d.reasons?.length > 0 && <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>Why: {d.reasons.join(' · ')}</div>}
            {d.source && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{d.source}</div>}
          </div>
        );
      })}
    </div>
  );
}
