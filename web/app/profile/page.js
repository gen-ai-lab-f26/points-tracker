'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, getEmail, setEmail, clearEmail } from '../../lib/client';
import { AIRPORTS, CURRENCIES, AIRLINES, SUGGESTED, blank } from '../../lib/profile';

export default function Profile() {
  const router = useRouter();
  const [email, setE] = useState(null);       // null = checking, '' = signed out
  const [p, setP] = useState(null);
  const [signin, setSignin] = useState('');
  const [status, setStatus] = useState('');
  const [dirty, setDirty] = useState(false);
  const [newPlace, setNewPlace] = useState('');
  const [otherAirports, setOtherAirports] = useState('');

  const load = async e => {
    const r = await api.get({ action: 'getProfile', email: e });
    if (r.profile) {
      setP({ ...blank, ...r.profile });
      setOtherAirports((r.profile.home_airports || []).filter(a => !AIRPORTS.includes(a)).join(', '));
      return true;
    }
    return false;
  };

  useEffect(() => {
    const e = getEmail();
    setE(e);
    if (e) load(e).then(ok => { if (!ok) setP({ ...blank, email: e }); });
  }, []);

  async function doSignin(ev) {
    ev.preventDefault();
    const e = signin.trim().toLowerCase();
    if (!e.includes('@')) return setStatus('Write the email you signed up with, with an @.');
    setStatus('Looking you up…');
    const ok = await load(e);
    if (!ok) return setStatus('No profile with that email yet.');
    setEmail(e); setE(e); setStatus('');
  }

  function signOut() {
    clearEmail();
    router.push('/');
  }

  const set = (k, v) => { setP(x => ({ ...x, [k]: v })); setDirty(true); setStatus(''); };
  const setBal = (k, v) => set('balances', { ...p.balances, [k]: Number(String(v).replace(/[^\d]/g, '')) || 0 });
  const toggleAirport = a => set('home_airports', p.home_airports.includes(a) ? p.home_airports.filter(x => x !== a) : [...p.home_airports, a]);
  const toggleAirline = k => { const b = { ...p.balances }; const key = 'air_' + k; if (key in b) delete b[key]; else b[key] = 0; set('balances', b); };
  const rerank = list => list.map((d, i) => ({ ...d, priority: i + 1 }));
  const addPlace = place => {
    const name = place.trim();
    if (!name || p.destinations.length >= 10 || p.destinations.some(d => d.place.toLowerCase() === name.toLowerCase())) return;
    set('destinations', rerank([...p.destinations, { place: name.toLowerCase(), priority: 0, months: 'any' }]));
    setNewPlace('');
  };
  const move = (i, dir) => { const l = [...p.destinations]; const j = i + dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; set('destinations', rerank(l)); };
  const remove = i => set('destinations', rerank(p.destinations.filter((_, k) => k !== i)));

  async function save() {
    const home = [...p.home_airports.filter(a => AIRPORTS.includes(a)),
      ...otherAirports.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)];
    setStatus('Saving…');
    const r = await api.post({ action: 'saveProfile', profile: { ...p, home_airports: [...new Set(home)] } });
    if (r.error) return setStatus(r.error);
    setDirty(false); setStatus('Saved. Your feed uses these numbers now.');
  }

  if (email === null) return <p className="muted">Loading…</p>;

  if (!email) return (
    <div>
      <h1>Sign in</h1>
      <p className="muted">Use the email you set up your profile with. You stay signed in on this computer.</p>
      <form className="card" onSubmit={doSignin}>
        <label htmlFor="si-email">Email</label>
        <input id="si-email" type="email" autoComplete="email" value={signin} onChange={e => setSignin(e.target.value)} />
        <div className="row" style={{ marginTop: 16 }}>
          <button type="submit">Sign in</button>
          <Link href="/onboarding" className="link-quiet">New here? Set up your profile</Link>
        </div>
        {status && <p className="muted" style={{ marginTop: 12 }}>{status}</p>}
      </form>
    </div>
  );

  if (!p) return <p className="muted">Loading your profile…</p>;

  return (
    <div className="profile">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1>{p.name ? `${p.name}'s profile` : 'Your profile'}</h1>
          <p className="muted">Signed in as {email}</p>
        </div>
        <button type="button" className="ghost" onClick={signOut}>Sign out</button>
      </div>

      <section className="card">
        <h2>Card points</h2>
        <div className="grid2">
          {CURRENCIES.map(([k, label]) => (
            <div key={k}>
              <label htmlFor={'c-' + k}>{label}</label>
              <input id={'c-' + k} inputMode="numeric" value={p.balances[k] ? Number(p.balances[k]).toLocaleString('en-US') : ''} placeholder="0" onChange={e => setBal(k, e.target.value)} />
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Airline miles</h2>
        <p className="muted">Tap the programs you have miles in.</p>
        <div style={{ margin: '12px 0' }}>
          {AIRLINES.map(([k, label]) => <span key={k} className={'chip pick ' + (('air_' + k) in p.balances ? 'on' : '')} onClick={() => toggleAirline(k)}>{label}</span>)}
        </div>
        <div className="grid2">
          {AIRLINES.filter(([k]) => ('air_' + k) in p.balances).map(([k, label]) => (
            <div key={k}>
              <label htmlFor={'a-' + k}>{label}</label>
              <input id={'a-' + k} inputMode="numeric" value={p.balances['air_' + k] ? Number(p.balances['air_' + k]).toLocaleString('en-US') : ''} placeholder="0" onChange={e => setBal('air_' + k, e.target.value)} />
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Home airports</h2>
        <div>{AIRPORTS.map(a => <span key={a} className={'chip pick ' + (p.home_airports.includes(a) ? 'on' : '')} onClick={() => toggleAirport(a)}>{a}</span>)}</div>
        <label htmlFor="other-ap">Other airports (codes, comma separated)</label>
        <input id="other-ap" value={otherAirports} placeholder="e.g. BOS, PHL" onChange={e => { setOtherAirports(e.target.value.toUpperCase()); setDirty(true); }} />
      </section>

      <section className="card">
        <h2>Destinations</h2>
        <p className="muted">Up to 10. Higher on the list counts more. Strong matches get an email.</p>
        <div style={{ margin: '8px 0 12px' }}>
          {SUGGESTED.filter(s => !p.destinations.some(d => d.place === s.toLowerCase())).map(s => <span key={s} className="chip pick" onClick={() => addPlace(s)}>+ {s}</span>)}
        </div>
        <div className="row">
          <input className="grow" value={newPlace} placeholder="City, country, region or airport code" onChange={e => setNewPlace(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPlace(newPlace); } }} />
          <button type="button" onClick={() => addPlace(newPlace)}>Add</button>
        </div>
        {p.destinations.map((d, i) => (
          <div key={d.place} className="row" style={{ marginTop: 10 }}>
            <span className={'score ' + (i < 3 ? 'hot' : 'cold')}>#{i + 1}</span>
            <span className="grow" style={{ textTransform: 'capitalize' }}>{d.place}</span>
            <input style={{ width: 140 }} value={d.months === 'any' ? '' : d.months} placeholder="When? (any)"
              onChange={e => set('destinations', p.destinations.map((x, k) => k === i ? { ...x, months: e.target.value || 'any' } : x))} />
            <button type="button" className="ghost" aria-label={'Move ' + d.place + ' up'} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="ghost" aria-label={'Move ' + d.place + ' down'} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="ghost" aria-label={'Remove ' + d.place} onClick={() => remove(i)}>✕</button>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Preferences</h2>
        <div className="grid2">
          <div>
            <label htmlFor="cabin">Cabin</label>
            <select id="cabin" value={p.cabin} onChange={e => set('cabin', e.target.value)}>
              <option value="economy">Economy</option><option value="business">Business</option><option value="any">Either</option>
            </select>
          </div>
          <div>
            <label htmlFor="alerts">Email alerts</label>
            <select id="alerts" value={p.alert_mode} onChange={e => set('alert_mode', e.target.value)}>
              <option value="instant_top3">Email me strong matches</option>
              <option value="digest">None, I'll check the site</option>
              <option value="none">Pause all alerts</option>
            </select>
          </div>
          <div>
            <label htmlFor="name">First name</label>
            <input id="name" value={p.name || ''} onChange={e => set('name', e.target.value)} />
          </div>
        </div>
      </section>

      <div className="savebar">
        <span className="muted">{status || (dirty ? 'Unsaved changes' : 'All changes saved')}</span>
        <button type="button" onClick={save} disabled={!dirty}>Save changes</button>
      </div>
    </div>
  );
}
