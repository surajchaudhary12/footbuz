import { fantasy } from './fantasy'

const base = 'https://site.web.api.espn.com/apis/common/v3/'
type Label = { displayName?: string, abbreviation?: string, id?: string }
type Athlete = {
  statsSummary?: {displayName?: string, statistics?: {name:string,displayName:string,displayValue:string}[]}
  id: string, displayName: string, sport?: string, type?: string, team?: Label & {logos?: {href:string}[]},
  teamRelationships?: Label[], leagueRelationships?: Label[], position?: Label,
  headshot?: {href?: string}, flag?: {alt?: string}, citizenship?: string,
  displayDOB?: string, displayHeight?: string, displayWeight?: string, jersey?: string
}
type Game = {
  id: string, gameDate: string, team: Label, opponent: Label, homeTeamId: string,
  homeTeamScore?: string, awayTeamScore?: string, leagueName?: string
}

async function read(path: string) {
  const res = await fetch(base + path, {signal: AbortSignal.timeout(5000), next: {revalidate: 900}})
  if (!res.ok) throw new Error('Player provider unavailable')
  return res.json()
}

function profile(a: Athlete, league?: Label) {
  const portrait = a.headshot?.href || a.team?.logos?.[0]?.href
  return {
    season: a.statsSummary?.displayName,
    stats: a.statsSummary?.statistics?.map(s => ({key:s.name,label:s.displayName,value:s.displayValue})),
    player_id: 'espn-' + a.id, name: a.displayName,
    photo_url: portrait?.startsWith('https://a.espncdn.com/') ? portrait : undefined,
    team: a.team?.displayName || a.teamRelationships?.[0]?.displayName || '—',
    position: a.position?.displayName || 'Footballer',
    league: league?.displayName || league?.abbreviation || a.leagueRelationships?.[0]?.displayName,
    nationality: a.citizenship || a.flag?.alt, birthday: a.displayDOB,
    height: a.displayHeight, weight: a.displayWeight, jerseyNumber: a.jersey
  }
}

export async function playerSearch(input: string) {
  const query = input.trim().replace(/\s+/g, ' ').slice(0,80)
  if (!query) return {players: []}
  const term = query.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  let failed = false
  try {
    const {items}: {items: Athlete[]} = await read('search?query=' + encodeURIComponent(term) +
      '&limit=20&type=player&sport=soccer')
    const players = items.filter(a => a.sport === 'soccer' && a.type === 'player' &&
      /^\d+$/.test(a.id) && a.displayName).map(a => profile(a))
    if (players.length) return {players}
  } catch { failed = true }
  // Keep Premier League search available when the wider directory has no match.
  const fallback = await fantasy('players/searchPlayers', query)
  if (failed && !fallback?.players?.length) throw new Error('Player directory offline')
  return fallback
}

export async function playerData(route: string, limit: number) {
  const key = /^players\/(playerDetails|playerMatches)\/espn-(\d{1,10})$/.exec(route)
  if (!key) return
  const path = 'sports/soccer/athletes/' + key[2]
  if (key[1] === 'playerDetails') {
    const {athlete, league} = await read(path)
    if (athlete?.id === key[2]) return {response: profile(athlete, league)}
    return
  }
  const {events}: {events?: Record<string, Game>} = await read(path + '/gamelog')
  const matches = Object.values(events || {}).filter(g => g.team && g.opponent && g.gameDate)
    .sort((a,b) => Date.parse(b.gameDate) - Date.parse(a.gameDate))
    .slice(0,Math.min(10,Math.max(1,limit || 5))).map(g => {
      const home = g.team.id === g.homeTeamId
      const team = g.team.displayName || g.team.abbreviation
      const opponent = g.opponent.displayName || g.opponent.abbreviation
      const kickoff = new Date(g.gameDate).toISOString()
      return {
        event_id: g.id, homeTeam: home ? team : opponent, awayTeam: home ? opponent : team,
        date: kickoff.slice(0,10), time: kickoff.slice(11,16) + ' UTC',
        homeScore: g.homeTeamScore ?? null, awayScore: g.awayTeamScore ?? null,
        status: g.homeTeamScore != null ? 'Finished' : 'Scheduled',
        league: g.leagueName, season: kickoff.slice(0,4)
      }
    })
  return {matches}
}
