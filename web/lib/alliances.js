// Alliance members, checked Dec 7, 2026 (awardtravelfinder.com alliance pages, pointsplot.com guides).
// Miles in any member's program book flights on every member, so a deal in one program shows the whole alliance.
// Logo file in /logos, or null: those show their name only (no open logo file), never a drawn imitation.
import { airlinesFor } from './airlines';

const M = (name, logo, until) => ({ name, logo, until });
export const ALLIANCES = {
  star: {
    name: 'Star Alliance', logo: 'star-alliance.svg', members: [
      M('Aegean', 'aegean-airlines.svg'), M('Air Canada', 'aircanada.svg'), M('Air China', 'air-china.svg'), M('Air India', 'air-india.svg'),
      M('Air New Zealand', 'air-new-zealand.svg'), M('ANA', 'ana.svg'), M('Asiana', 'asiana.svg', '2026-12-17'), // merges into Korean Air (SkyTeam) Dec 16, 2026
      M('Austrian', 'austrian-airlines.svg'), M('Avianca', 'avianca.svg'), M('Brussels Airlines', 'brussels-airlines.svg'), M('Copa', 'copa.svg'),
      M('Croatia Airlines', null), M('EgyptAir', 'egyptair.svg'), M('Ethiopian', 'ethiopian-airlines.svg'), M('EVA Air', 'eva.svg'),
      M('ITA Airways', 'ita-airways.svg'), M('LOT Polish', 'lot-polish-airlines.svg'), M('Lufthansa', 'lufthansa.svg'), M('Shenzhen Airlines', 'shenzhen-airlines.svg'),
      M('Singapore Airlines', 'singapore.svg'), M('South African Airways', null), M('SWISS', 'swiss.svg'), M('TAP Air Portugal', 'tap-air-portugal.svg'),
      M('Thai Airways', 'thai-airways-international.svg'), M('Turkish Airlines', 'turkish.svg'), M('United', 'united.svg'),
    ],
  },
  oneworld: {
    name: 'oneworld', logo: 'oneworld.svg', members: [
      M('Alaska Airlines', 'alaska.png'), M('American Airlines', 'aa.svg'), M('British Airways', 'ba.svg'), M('Cathay Pacific', 'cathay.svg'),
      M('Fiji Airways', 'fiji-airways.svg'), M('Finnair', 'finnair.svg'), M('Hawaiian Airlines', 'hawaiian.png'), M('Iberia', 'iberia.svg'),
      M('Japan Airlines', 'jal.svg'), M('Malaysia Airlines', 'malaysia-airlines.svg'), M('Oman Air', 'oman-air.svg'), M('Qantas', 'qantas.svg'),
      M('Qatar Airways', 'qatar.svg'), M('Royal Air Maroc', 'royal-air-maroc.svg'), M('Royal Jordanian', null), M('SriLankan Airlines', null),
    ],
  },
  skyteam: {
    name: 'SkyTeam', logo: 'skyteam.svg', members: [
      M('Aerolíneas Argentinas', 'aerolineas-argentinas.svg'), M('Aeroméxico', 'aeromexico.svg'), M('Air Europa', 'air-europa.svg'),
      M('Air France', 'airfrance.svg'), M('China Airlines', 'china-airlines.svg'), M('China Eastern', 'china-eastern-airlines.svg'),
      M('Delta', 'delta.svg'), M('Garuda Indonesia', 'garuda-indonesia.svg'), M('Kenya Airways', 'kenya-airways.svg'), M('KLM', 'klm.svg'),
      M('Korean Air', 'korean.svg'), M('Middle East Airlines', 'middle-east-airlines.svg'), M('Saudia', 'saudia.svg'), M('SAS', 'sas.svg'),
      M('TAROM', 'tarom.svg'), M('Vietnam Airlines', 'vietnam-airlines.svg'), M('Virgin Atlantic', 'virgin.svg'), M('XiamenAir', 'xiamenair.svg'),
    ],
  },
};

// airline key (lib/airlines.js) -> alliance. Not in any alliance: Emirates, Etihad, JetBlue, Southwest, GOL/Smiles, LATAM, Aer Lingus.
const PROGRAM_ALLIANCE = {
  aircanada: 'star', avianca: 'star', united: 'star', turkish: 'star', singapore: 'star', ana: 'star', lufthansa: 'star',
  swiss: 'star', eva: 'star', asiana: 'star', copa: 'star', staralliance: 'star',
  aa: 'oneworld', ba: 'oneworld', iberia: 'oneworld', qatar: 'oneworld', cathay: 'oneworld', jal: 'oneworld',
  qantas: 'oneworld', alaska: 'oneworld', hawaiian: 'oneworld', oneworld: 'oneworld',
  delta: 'skyteam', airfrance: 'skyteam', klm: 'skyteam', virgin: 'skyteam', aeromexico: 'skyteam', korean: 'skyteam', skyteam: 'skyteam',
};

/** { id, name, logo, members[] } for the program a deal is about, or null. The program's own airlines come first. */
export function allianceFor(d, now = new Date()) {
  const al = airlinesFor(d.program || d.summary);
  const hit = al.find(a => PROGRAM_ALLIANCE[a.key]);
  if (!hit) return null;
  const id = PROGRAM_ALLIANCE[hit.key];
  const a = ALLIANCES[id];
  const own = new Set(al.filter(x => PROGRAM_ALLIANCE[x.key] === id).map(x => x.logo && (x.logo.includes('.') ? x.logo : x.logo + '.svg')));
  const members = a.members.filter(m => !m.until || now < new Date(m.until));
  // the program's own airline first, name-only members last so the logo row stays even
  const rank = m => (own.has(m.logo) ? 0 : m.logo ? 1 : 2);
  members.sort((x, y) => rank(x) - rank(y));
  return { id, name: a.name, logo: a.logo, members };
}
