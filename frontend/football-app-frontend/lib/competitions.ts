export const leagues = [
  ['PL', 'eng.1', 'Premier League', 'England', '23'],
  ['PD', 'esp.1', 'La Liga', 'Spain', '15'],
  ['BL1', 'ger.1', 'Bundesliga', 'Germany', '10'],
  ['SA', 'ita.1', 'Serie A', 'Italy', '12'],
  ['FL1', 'fra.1', 'Ligue 1', 'France', '9'],
  ['CL', 'uefa.champions', 'UEFA Champions League', 'Europe', '2'],
  ['EL', 'uefa.europa', 'UEFA Europa League', 'Europe', '2310'],
].map(([code, slug, name, country, id]) => ({
  code, slug, name, area: { name: country }, id,
  type: country === 'Europe' ? 'Cup' : 'League',
  emblem: 'https://a.espncdn.com/i/leaguelogos/soccer/500/' + id + '.png'
}))
