// Shared by setup (/onboarding) and the profile page (/profile).
export const AIRPORTS = ['JFK', 'EWR', 'LGA'];
export const CURRENCIES = [
  ['amex', 'Amex Membership Rewards'],
  ['chase', 'Chase Ultimate Rewards'],
  ['citi', 'Citi ThankYou'],
  ['capital_one', 'Capital One Miles'],
  ['bilt', 'Bilt Rewards'],
];
export const AIRLINES = [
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
export const SUGGESTED = ['Tokyo', 'Bangkok', 'Lisbon', 'London', 'Paris', 'Rome', 'Seoul', 'Japan', 'Europe', 'Southeast Asia'];

export const blank = {
  email: '', name: '', home_airports: ['JFK', 'EWR', 'LGA'], balances: {},
  cabin: 'economy', destinations: [], alert_mode: 'instant_top3',
};
