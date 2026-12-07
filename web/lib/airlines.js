// Logos for the airlines, alliances and banks a deal is about. Real marks only, in their own colours:
// airlines and alliances from Soaring Symbols (identification use), banks and hotels from Simple Icons / Iconify,
// Alaska, Hawaiian, Citi, Capital One, Bilt, Synchrony and Navy Federal supplied by the team. No logo file: the name alone, never a drawn imitation.
const L = (name, logo, wide) => ({ name, logo, wide: !!wide });
const A = {
  aa: L('American Airlines', 'aa'), delta: L('Delta', 'delta'), united: L('United', 'united'), jetblue: L('JetBlue', 'jetblue', 1),
  southwest: L('Southwest', 'southwest'), ba: L('British Airways', 'ba'), iberia: L('Iberia', 'iberia'), qatar: L('Qatar Airways', 'qatar'),
  aerlingus: L('Aer Lingus', 'aerlingus'), airfrance: L('Air France', 'airfrance'), klm: L('KLM', 'klm'), aircanada: L('Air Canada', 'aircanada'),
  virgin: L('Virgin Atlantic', 'virgin'), emirates: L('Emirates', 'emirates'), singapore: L('Singapore Airlines', 'singapore'),
  turkish: L('Turkish Airlines', 'turkish'), ana: L('ANA', 'ana', 1), avianca: L('Avianca', 'avianca'), jal: L('Japan Airlines', 'jal'),
  alaska: L('Alaska Airlines', 'alaska.png'), hawaiian: L('Hawaiian Airlines', 'hawaiian.png'), cathay: L('Cathay Pacific', 'cathay'),
  etihad: L('Etihad', 'etihad', 1), lufthansa: L('Lufthansa', 'lufthansa'), qantas: L('Qantas', 'qantas'), aeromexico: L('Aeromexico', 'aeromexico'),
  copa: L('Copa Airlines', 'copa'), gol: L('GOL', 'gol'), latam: L('LATAM', 'latam'), korean: L('Korean Air', 'korean'), eva: L('EVA Air', 'eva'),
  frontier: L('Frontier', 'frontier'), spirit: L('Spirit', 'spirit', 1), westjet: L('WestJet', 'westjet'), asiana: L('Asiana', 'asiana'),
  swiss: L('SWISS', 'swiss'), condor: L('Condor', 'condor'), volaris: L('Volaris', 'volaris'),
  oneworld: L('Oneworld', 'oneworld'), staralliance: L('Star Alliance', 'star-alliance'), skyteam: L('SkyTeam', 'skyteam'),
  marriott: L('Marriott', 'marriott'), hilton: L('Hilton', 'hilton'),
};
// order matters: a specific program name wins over the shared currency (Qatar Privilege Club is Qatar, plain "Avios" is the group)
const RULES = [
  [/qatar|privilege club/i, ['qatar']], [/british airways|\bba\b|executive club/i, ['ba']], [/iberia/i, ['iberia']], [/aer lingus|aerclub/i, ['aerlingus']],
  [/\bavios\b/i, ['ba', 'iberia', 'qatar']],
  [/atmos/i, ['alaska', 'hawaiian']], [/alaska air|alaska airlines|mileage plan|\balaska\b/i, ['alaska']], [/hawaiian/i, ['hawaiian']],
  [/flying blue/i, ['airfrance', 'klm']], [/air france/i, ['airfrance']], [/\bklm\b/i, ['klm']],
  [/aeroplan|air canada/i, ['aircanada']], [/virgin/i, ['virgin']], [/emirates|skywards/i, ['emirates']],
  [/singapore airlines|krisflyer/i, ['singapore']], [/turkish|miles ?& ?smiles/i, ['turkish']], [/cathay|asia miles/i, ['cathay']],
  [/\bana\b|all nippon/i, ['ana']], [/japan airlines|\bjal\b/i, ['jal']], [/avianca|lifemiles/i, ['avianca']],
  [/etihad/i, ['etihad']], [/lufthansa|miles ?& ?more/i, ['lufthansa']], [/qantas/i, ['qantas']],
  [/aeromexico|club premier/i, ['aeromexico']], [/\bcopa\b|connectmiles/i, ['copa']],
  [/^(?!.*miles ?& ?smiles).*(\bsmiles\b|\bgol\b)/i, ['gol']], [/\blatam\b/i, ['latam']], [/korean air|skypass/i, ['korean']], [/\beva air\b/i, ['eva']],
  [/frontier airlines|\bfrontier\b/i, ['frontier']], [/spirit airlines|free spirit/i, ['spirit']], [/westjet/i, ['westjet']],
  [/asiana/i, ['asiana']], [/\bswiss\b/i, ['swiss']], [/\bcondor\b/i, ['condor']], [/volaris/i, ['volaris']],
  [/american airlines|\bamerican\b(?! express)|aadvantage/i, ['aa']], [/\bdelta\b|skymiles/i, ['delta']],
  [/\bunited\b(?! states| kingdom| arab)|mileageplus/i, ['united']],
  [/jetblue|trueblue/i, ['jetblue']], [/southwest|rapid rewards/i, ['southwest']],
  [/oneworld/i, ['oneworld']], [/star alliance/i, ['staralliance']], [/skyteam/i, ['skyteam']],
  [/marriott|bonvoy/i, ['marriott']], [/hilton/i, ['hilton']],
];

export function airlinesFor(text) {
  const t = String(text || '');
  const out = [];
  for (const [re, keys] of RULES) {
    if (!re.test(t)) continue;
    if (/avios|atmos/.test(re.source) && out.length) continue; // a named airline beats its shared currency
    for (const k of keys) if (!out.includes(k)) out.push(k);
    if (out.length >= 3) break;
  }
  return out.slice(0, 3).map(k => ({ key: k, ...A[k] }));
}

// banks: real colour logos where an open file exists; the rest show their name only
const B = {
  amex: L('Amex', 'amex'), chase: L('Chase', 'chase'), discover: L('Discover', 'discover'), wellsfargo: L('Wells Fargo', 'wellsfargo'),
  barclays: L('Barclays', 'barclays'), bofa: L('Bank of America', 'bofa'),
  citi: L('Citi', 'citi.png', 1), capital_one: L('Capital One', 'capital_one.png'), bilt: L('Bilt', 'bilt.png', 1),
  synchrony: L('Synchrony', 'synchrony.png', 1), navyfederal: L('Navy Federal', 'navyfederal.png', 1), usbank: L('U.S. Bank'), kroger: L('Kroger'),
};
const BANK_RULES = [
  [/\bamex\b|american express|membership rewards/i, 'amex'], [/\bchase\b|ultimate rewards/i, 'chase'], [/\bciti\b|thankyou/i, 'citi'],
  [/capital ?one|capital_one|venture/i, 'capital_one'], [/\bbilt\b/i, 'bilt'], [/discover/i, 'discover'], [/wells fargo/i, 'wellsfargo'],
  [/barclays/i, 'barclays'], [/bank of america/i, 'bofa'], [/synchrony/i, 'synchrony'], [/navy federal/i, 'navyfederal'], [/kroger/i, 'kroger'], [/u\.?s\.? bank/i, 'usbank'],
];
export function banksFor(text) {
  const t = String(text || '');
  const out = [];
  for (const [re, k] of BANK_RULES) if (re.test(t) && !out.includes(k)) out.push(k);
  return out.slice(0, 3).map(k => ({ key: k, ...B[k] }));
}

// Where to book: award flights on the airline's own site, cash fares on Google Flights (route filled in),
// transfer bonuses and card offers on the bank's rewards site. Unknown program: no link.
const AIR_SITE = {
  aa: 'https://www.aa.com', delta: 'https://www.delta.com', united: 'https://www.united.com', jetblue: 'https://www.jetblue.com',
  southwest: 'https://www.southwest.com', ba: 'https://www.britishairways.com', iberia: 'https://www.iberia.com', qatar: 'https://www.qatarairways.com',
  aerlingus: 'https://www.aerlingus.com', airfrance: 'https://www.airfrance.us', klm: 'https://www.klm.us', aircanada: 'https://www.aircanada.com',
  virgin: 'https://www.virginatlantic.com', emirates: 'https://www.emirates.com', singapore: 'https://www.singaporeair.com',
  turkish: 'https://www.turkishairlines.com', ana: 'https://www.ana.co.jp/en/us/', avianca: 'https://www.avianca.com', jal: 'https://www.jal.com',
  alaska: 'https://www.alaskaair.com', hawaiian: 'https://www.hawaiianairlines.com', cathay: 'https://www.cathaypacific.com',
  etihad: 'https://www.etihad.com', lufthansa: 'https://www.lufthansa.com', qantas: 'https://www.qantas.com', aeromexico: 'https://www.aeromexico.com',
  copa: 'https://www.copaair.com', gol: 'https://www.smiles.com.br', latam: 'https://www.latamairlines.com', korean: 'https://www.koreanair.com',
  eva: 'https://www.evaair.com', frontier: 'https://www.flyfrontier.com', spirit: 'https://www.spirit.com', westjet: 'https://www.westjet.com',
  asiana: 'https://flyasiana.com', swiss: 'https://www.swiss.com', condor: 'https://www.condor.com', volaris: 'https://www.volaris.com',
  marriott: 'https://www.marriott.com', hilton: 'https://www.hilton.com',
};
const BANK_SITE = {
  amex: 'https://global.americanexpress.com/rewards', chase: 'https://ultimaterewardspoints.chase.com', citi: 'https://www.thankyou.com',
  capital_one: 'https://myaccounts.capitalone.com', bilt: 'https://www.biltrewards.com', wellsfargo: 'https://www.wellsfargo.com/rewards/',
  barclays: 'https://www.barclaysus.com', bofa: 'https://www.bankofamerica.com', discover: 'https://www.discover.com',
};

/** { href, label } for a deal, or null. kind: 'award' | 'cash' | 'bonus' | 'card'. */
export function bookingFor(d, kind) {
  if (kind === 'bonus' || kind === 'card') {
    const b = banksFor(kind === 'bonus' ? (d.transfer_from || d.summary) : `${d.program} ${d.summary}`).find(x => BANK_SITE[x.key]);
    return b ? { href: BANK_SITE[b.key], label: kind === 'bonus' ? `Transfer at ${b.name}` : `Open ${b.name}` } : null;
  }
  if (kind === 'cash') {
    if (!d.origin || !d.destination) return null;
    const q = `Flights from ${d.origin} to ${d.destination}`.replace(/\s*\([^)]*\)/g, '');
    return { href: `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`, label: 'Book on Google Flights' };
  }
  const a = airlinesFor(d.program || d.summary).find(x => AIR_SITE[x.key]);
  return a ? { href: AIR_SITE[a.key], label: `Book on ${a.name}` } : null;
}
