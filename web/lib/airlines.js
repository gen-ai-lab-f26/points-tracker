// Which airlines a program or fare is about, for the logo row on each deal card.
// Logos: Simple Icons (CC0) in each brand's own colour, in /public/logos. No logo file: a name tile, never a drawn imitation.
const A = {
  aa: { name: 'American Airlines', logo: 'aa' }, delta: { name: 'Delta', logo: 'delta' }, united: { name: 'United', logo: 'united' },
  jetblue: { name: 'JetBlue', logo: 'jetblue' }, southwest: { name: 'Southwest', logo: 'southwest' },
  ba: { name: 'British Airways', logo: 'ba' }, iberia: { name: 'Iberia', logo: 'iberia' }, qatar: { name: 'Qatar Airways', logo: 'qatar' },
  aerlingus: { name: 'Aer Lingus', logo: 'aerlingus' }, airfrance: { name: 'Air France', logo: 'airfrance' }, klm: { name: 'KLM', logo: 'klm' },
  aircanada: { name: 'Air Canada', logo: 'aircanada' }, virgin: { name: 'Virgin Atlantic', logo: 'virgin' }, emirates: { name: 'Emirates', logo: 'emirates' },
  singapore: { name: 'Singapore Airlines', logo: 'singapore' }, turkish: { name: 'Turkish Airlines', logo: 'turkish' }, ana: { name: 'ANA', logo: 'ana' },
  avianca: { name: 'Avianca', logo: 'avianca' }, jal: { name: 'Japan Airlines', logo: 'jal' },
  alaska: { name: 'Alaska Airlines', logo: 'alaska.png' }, hawaiian: { name: 'Hawaiian Airlines', logo: 'hawaiian.png' }, cathay: { name: 'Cathay Pacific', tile: 'CX' },
  etihad: { name: 'Etihad', logo: 'etihad' }, lufthansa: { name: 'Lufthansa', logo: 'lufthansa' }, qantas: { name: 'Qantas', logo: 'qantas' },
  aeromexico: { name: 'Aeromexico', logo: 'aeromexico' }, copa: { name: 'Copa Airlines', logo: 'copa' },
  marriott: { name: 'Marriott', logo: 'marriott' }, hilton: { name: 'Hilton', logo: 'hilton' },
};
// order matters: a specific program name wins over the shared currency (Qatar Privilege Club is Qatar, plain "Avios" is the group)
const RULES = [
  [/qatar|privilege club/i, ['qatar']], [/british airways|\bba\b|executive club/i, ['ba']], [/iberia/i, ['iberia']], [/aer lingus|aerclub/i, ['aerlingus']],
  [/\bavios\b/i, ['ba', 'iberia', 'qatar']],
  [/atmos/i, ['alaska', 'hawaiian']], [/alaska|mileage plan/i, ['alaska']], [/hawaiian/i, ['hawaiian']],
  [/flying blue/i, ['airfrance', 'klm']], [/air france/i, ['airfrance']], [/\bklm\b/i, ['klm']],
  [/aeroplan|air canada/i, ['aircanada']], [/virgin/i, ['virgin']], [/emirates|skywards/i, ['emirates']],
  [/singapore|krisflyer/i, ['singapore']], [/turkish|miles ?& ?smiles/i, ['turkish']], [/cathay|asia miles/i, ['cathay']],
  [/\bana\b|all nippon/i, ['ana']], [/japan airlines|\bjal\b/i, ['jal']], [/avianca|lifemiles/i, ['avianca']],
  [/american|aadvantage/i, ['aa']], [/delta|skymiles/i, ['delta']], [/united|mileageplus/i, ['united']],
  [/jetblue|trueblue/i, ['jetblue']], [/southwest|rapid rewards/i, ['southwest']],
  [/etihad/i, ['etihad']], [/lufthansa|miles ?& ?more/i, ['lufthansa']], [/qantas/i, ['qantas']],
  [/aeromexico|club premier/i, ['aeromexico']], [/\bcopa\b|connectmiles/i, ['copa']],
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
