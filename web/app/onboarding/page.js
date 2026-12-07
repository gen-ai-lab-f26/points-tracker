'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getEmail, setEmail } from '../../lib/client';

const AIRPORTS = ['JFK', 'EWR', 'LGA'];
const CURRENCIES = [
  ['amex', 'Amex Membership Rewards'],
  ['chase', 'Chase Ultimate Rewards'],
  ['citi', 'Citi ThankYou'],
  ['capital_one', 'Capital One Miles'],
  ['bilt', 'Bilt Rewards'],
];
const AIRLINES = [
  ['aa', 'American AAdvantage'],
  ['delta', 'Delta SkyMiles'],
  ['united', 'United MileagePlus'],
  ['jetblue', 'JetBlue TrueBlue'],
  ['alaska', 'Alaska / Hawaiian Atmos'],
  ['southwest', 'Southwest Rapid Rewards'],
  ['avios', 'Avios (BA, Iberia, Aer Lingus, Qatar)'],
  ['flying_blue', 'Air France-KLM Flying Blue'],
  ['aeroplan', 'Air Canada Aeroplan'],
  ['virgin', 'Virgin Atlantic Flying Club'],
  ['emirates', 'Emirates Skywards'],
  ['singapore', 'Singapore KrisFlyer'],
  ['turkish', 'Turkish Miles&Smiles'],
  ['cathay', 'Cathay Asia Miles'],
  ['ana', 'ANA Mileage Club'],
];
const SUGGESTED = ['Tokyo', 'Bangkok', 'Lisbon', 'London', 'Paris', 'Rome', 'Seoul', 'Japan', 'Europe', 'Southeast Asia'];

const blank = {
  email: '', name: '', home_airports: ['JFK', 'EWR', 'LGA'], balances: {},
  cabin: 'economy', destinations: [], alert_mode: 'instant_top3',
};

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [p, setP] = useState(blank);
  const [newPlace, setNewPlace] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const e = getEmail();
    if (!e) return;
    api.get({ action: 'getProfile', email: e }).then(r => { if (r.profile) setP({ ...blank, ...r.profile }); });
  }, []);

  const set = (k, v) => setP(x => ({ ...x, [k]: v }));
  const toggleAirport = a => set('home_airports', p.home_airports.includes(a) ? p.home_airports.filter(x => x !== a) : [...p.home_airports, a]);
  const addPlace = place => {
    const name = place.trim();
    if (!name || p.destinations.some(d => d.place.toLowerCase() === name.toLowerCase()) || p.destinations.length >= 10) return;
    set('destinations', [...p.destinations, { place: name.toLowerCase(), priority: p.destinations.length + 1, months: 'any' }]);
    setNewPlace('');
  };
  const reprioritize = list => list.map((d, i) => ({ ...d, priority: i + 1 }));
  const move = (i, dir) => {
    const list = [...p.destinations]; const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set('destinations', reprioritize(list));
  };
  const remove = i => set('destinations', reprioritize(p.destinations.filter((_, k) => k !== i)));

  const steps = ['You', 'Airports', 'Points', 'Destinations', 'Alerts'];
  const canNext = [p.email.includes('@'), p.home_airports.length > 0, true, p.destinations.length > 0, true][step];

  async function save() {
    setSaving(true); setErr('');
    const r = await api.post({ action: 'saveProfile', profile: p });
    setSaving(false);
    if (r.error) return setErr(r.error);
    setEmail(p.email.toLowerCase().trim());
    router.push('/deals');
  }

  return (
    <div>
      <h1>Set up your profile</h1>
      <p className="muted">Takes 2 minutes. We only alert you on deals you can actually use.</p>
      <div className="steps">{steps.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>

      <div className="card">
        {step === 0 && <>
          <h2>Who are you?</h2>
          <label>Email (alerts go here)</label>
          <input value={p.email} onChange={e => set('email', e.target.value)} placeholder="you@email.com" />
          <label>First name</label>
          <input value={p.name} onChange={e => set('name', e.target.value)} />
        </>}

        {step === 1 && <>
          <h2>Home airports</h2>
          <div>{AIRPORTS.map(a => <span key={a} className={'chip pick ' + (p.home_airports.includes(a) ? 'on' : '')} onClick={() => toggleAirport(a)}>{a}</span>)}</div>
          <label>Other airports (comma separated codes)</label>
          <input
            defaultValue={p.home_airports.filter(a => !AIRPORTS.includes(a)).join(', ')}
            onBlur={e => set('home_airports', [...p.home_airports.filter(a => AIRPORTS.includes(a)),
              ...e.target.value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)])}
            placeholder="e.g. BOS, PHL" />
        </>}

        {step === 2 && <>
          <h2>Your points</h2>
          <p className="muted">Rough numbers are fine. Leave blank if you don't have it.</p>
          <h2 style={{ fontSize: 15 }}>Credit card points</h2>
          {CURRENCIES.map(([k, label]) => (
            <div key={k}>
              <label>{label}</label>
              <input type="number" inputMode="numeric" value={p.balances[k] || ''} placeholder="0"
                onChange={e => set('balances', { ...p.balances, [k]: Number(e.target.value) || 0 })} />
            </div>
          ))}
          <h2 style={{ fontSize: 15 }}>Airline miles</h2>
          <p className="muted">Tap the programs you have miles in.</p>
          <div>
            {AIRLINES.map(([k, label]) => {
              const key = 'air_' + k; const on = key in p.balances;
              return <span key={k} className={'chip pick ' + (on ? 'on' : '')} onClick={() => {
                const b = { ...p.balances };
                if (on) delete b[key]; else b[key] = 0;
                set('balances', b);
              }}>{label}</span>;
            })}
          </div>
          {AIRLINES.filter(([k]) => ('air_' + k) in p.balances).map(([k, label]) => (
            <div key={k}>
              <label>{label} balance</label>
              <input type="number" inputMode="numeric" value={p.balances['air_' + k] || ''} placeholder="0"
                onChange={e => set('balances', { ...p.balances, ['air_' + k]: Number(e.target.value) || 0 })} />
            </div>
          ))}
        </>}

        {step === 3 && <>
          <h2>Where do you want to go?</h2>
          <p className="muted">Pick up to 10. Top 3 get instant alerts. Use the arrows to rank.</p>
          <div style={{ margin: '8px 0 12px' }}>
            {SUGGESTED.map(s => <span key={s} className="chip pick" onClick={() => addPlace(s)}>+ {s}</span>)}
          </div>
          <div className="row">
            <input className="grow" value={newPlace} onChange={e => setNewPlace(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addPlace(newPlace)} placeholder="City, country, region, or airport code" />
            <button type="button" onClick={() => addPlace(newPlace)}>Add</button>
          </div>
          {p.destinations.map((d, i) => (
            <div key={d.place} className="row" style={{ marginTop: 10 }}>
              <span className={'score ' + (i < 3 ? 'hot' : 'cold')}>#{d.priority}</span>
              <span className="grow" style={{ textTransform: 'capitalize' }}>{d.place}</span>
              <input style={{ width: 130 }} value={d.months === 'any' ? '' : d.months} placeholder="When? (any)"
                onChange={e => set('destinations', p.destinations.map((x, k) => k === i ? { ...x, months: e.target.value || 'any' } : x))} />
              <button className="ghost" onClick={() => move(i, -1)}>↑</button>
              <button className="ghost" onClick={() => move(i, 1)}>↓</button>
              <button className="ghost" onClick={() => remove(i)}>✕</button>
            </div>
          ))}
          <label>Cabin</label>
          <select value={p.cabin} onChange={e => set('cabin', e.target.value)}>
            <option value="economy">Economy</option>
            <option value="business">Business</option>
            <option value="any">Either</option>
          </select>
        </>}

        {step === 4 && <>
          <h2>How should we alert you?</h2>
          <select value={p.alert_mode} onChange={e => set('alert_mode', e.target.value)}>
            <option value="instant_top3">Instant email for high-value matches, everything else on the site</option>
            <option value="digest">No instant alerts, I'll check the site</option>
            <option value="none">Pause all alerts</option>
          </select>
          {err && <p style={{ color: '#ff6b6b' }}>{err}</p>}
        </>}
      </div>

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        {step < steps.length - 1
          ? <button disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>
          : <button disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save profile'}</button>}
      </div>
    </div>
  );
}
