// Runs the deal matcher from apps-script/Code.gs on fixed inputs and checks the results.
// Run from the repo root: node tests/check.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
global.Utilities = { getUuid: () => 'test0000-0000' };
const { parseDeal_, scoreDeal_, parseProfile_ } = new Function(src + '; return { parseDeal_, scoreDeal_, parseProfile_ };')();

const profile = parseProfile_({
  email: 'test@example.com', home_airports: 'JFK,EWR,LGA', cabin: 'economy',
  balances: JSON.stringify({ amex: 20000, citi: 30000, air_avios: 5000 }),
  destinations: JSON.stringify([{ place: 'tokyo', priority: 1 }, { place: 'doha', priority: 2 }, { place: 'rome', priority: 3 }]),
});
const deal = t => parseDeal_(t, 'test', new Date());

const checks = [
  ['Transfer bonus you can use (40% Amex → Iberia)',
    'Type: transfer bonus\nProgram: Iberia Avios\nTransfer from: amex\nBonus %: 40%',
    r => r.score >= 70 && /28,000/.test(r.value)],
  ['Award on a #1 destination from your airport (AA JFK→HND 35k)',
    'Type: award space\nProgram: American AAdvantage\nOrigin: JFK\nDestination: Tokyo (HND)\nPoints cost: 35,000',
    r => r.score >= 70 && /Citi/.test(r.value) && r.reasons.some(x => /5,000 short/.test(x))],
  ['Combines every card that reaches Qatar (70k award)',
    'Type: award space\nProgram: Qatar Privilege Club\nOrigin: JFK\nDestination: Doha\nPoints cost: 70,000',
    r => /55,000/.test(r.value) && r.reasons.some(x => /15,000 short/.test(x))],
  ['Low priority when not a destination you picked (Delta to Paris)',
    'Type: award space\nProgram: Delta SkyMiles\nDestination: Paris\nPoints cost: 30k',
    r => r.score < 70 && r.reasons.some(x => /10,000 short/.test(x))],
  ['Meant to break it: irrelevant deal + look-alike text ("Panama" contains "ANA")',
    'Type: award space\nProgram: Copa ConnectMiles\nOrigin: Miami\nDestination: Panama City\nPoints cost: 20,000',
    r => r.score === 0],
  ['A bonus from a two-word bank counts (15% Capital One → Qatar)',
    'Type: transfer bonus\nProgram: Qatar Privilege Club\nTransfer from: capital_one\nBonus %: 15%',
    r => r.score >= 70 && /182,000/.test(r.value) && r.value.includes('92,000 (+15% bonus)'), { amex: 50000, citi: 40000, capital_one: 80000 }],
  ['Meant to break it: great destination, wrong origin (London → Rome)',
    'Type: cash fare\nOrigin: London\nDestination: Rome\nCash price: £39 round-trip',
    r => r.score === 0],
  ['Sheets turned "10%" into 0.1: still read as a 10% bonus (Amex → LifeMiles)',
    'Type: transfer bonus\nProgram: Avianca LifeMiles\nTransfer from: amex\nBonus %: 10%',
    r => /22,000/.test(r.value) && !/0\.1%/.test(r.value), null, d => { d.bonus_pct = 0.1; return d; }],
  ['Award with high taxes and fees is pushed down, not hidden (AA JFK→HND 35k + $755)',
    'Type: award space\nProgram: American AAdvantage\nOrigin: JFK\nDestination: Tokyo (HND)\nPoints cost: 35,000\nTaxes/fees: $755.00',
    r => r.score > 0 && r.score < 70 && r.reasons.includes('High fees: $755')],
];

let failed = 0;
checks.forEach(([name, input, ok, balances, tweak], i) => {
  const prof = balances ? parseProfile_({ email: 't@example.com', balances: JSON.stringify(balances), destinations: '[]' }) : profile;
  const r = scoreDeal_(tweak ? tweak(deal(input)) : deal(input), prof);
  const pass = ok(r);
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${i + 1}. ${name}\n     score ${r.score} | ${r.value || '-'} | ${r.reasons.join('; ') || '-'}`);
});
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
