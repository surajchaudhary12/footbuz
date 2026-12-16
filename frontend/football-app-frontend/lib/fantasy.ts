type Player = {
  id: number, code: number, team: number, element_type: number, web_name: string,
  first_name: string, second_name: string, now_cost: number, form: string,
  points_per_game: string, total_points: number
}
type Bootstrap = {
  teams: { id: number, name: string, short_name: string, code: number }[],
  elements: Player[],
  element_types: { id: number, singular_name: string, singular_name_short: string }[],
  events: { id: number, name: string, deadline_time: string, is_current: boolean }[],
  total_players: number
}

async function fpl(path: string) {
  const res = await fetch('https://fantasy.premierleague.com/api/' + path + '/', {
    signal: AbortSignal.timeout(7000), next: { revalidate: 120 }
  })
  if (!res.ok) throw new Error('Fantasy service unavailable')
  return res.json()
}

const photo = (code: number) =>
  'https://resources.premierleague.com/premierleague25/photos/players/110x140/' + code + '.png'

export async function fantasy(route: string, query: string) {
  if (route === 'fantasy/fixtures') {
    const fixtures: { id: number, team_h: number, team_a: number, finished: boolean, kickoff_time: string }[] = await fpl('fixtures')
    return fixtures.filter(f => !f.finished).map(({id,team_h,team_a,finished,kickoff_time}) =>
      ({id,team_h,team_a,finished,kickoff_time}))
  }
  const week = /^fantasy\/gw\/(\d{1,2})\/live$/.exec(route)
  if (week) return fpl('event/' + week[1] + '/live')
  const detail = /^players\/(playerDetails|playerMatches)\/(\d{1,6})$/.exec(route)
  if (!detail && !['fantasy/summary', 'fantasy/bootstrap', 'players/searchPlayers'].includes(route)) return
  const data: Bootstrap = await fpl('bootstrap-static')
  const { teams, element_types, elements } = data
  if (route === 'fantasy/summary') {
    const gw = data.events.find(e => e.is_current)
    return {
      currentGameweek: gw ? { id: gw.id, name: gw.name, deadline: gw.deadline_time } : null,
      totalPlayers: data.total_players, generatedAt: new Date().toISOString()
    }
  }
  if (route === 'fantasy/bootstrap') return {
    teams, element_types, elements: elements.map(p => ({
      id: p.id, team: p.team, element_type: p.element_type, web_name: p.web_name,
      first_name: p.first_name, second_name: p.second_name, imageUrl: photo(p.code),
      now_cost: p.now_cost, form: p.form, points_per_game: p.points_per_game, total_points: p.total_points
    }))
  }
  const name = (id: number) => teams.find(t => t.id === id)?.name
  const profile = (p: Player) => ({
    player_id: String(p.id), league: "Premier League", name: p.first_name + ' ' + p.second_name, team: name(p.team),
    position: element_types.find(t => t.id === p.element_type)?.singular_name, photo_url: photo(p.code)
  })
  if (!detail) {
    const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const q = normalize(query.trim().slice(0, 80))
    return { players: q ? elements.filter(p => normalize(p.first_name + ' ' + p.second_name + ' ' + p.web_name)
      .includes(q)).slice(0, 40).map(profile) : [] }
  }
  const player = elements.find(p => p.id === Number(detail[2]))
  if (!player) return
  if (detail[1] === 'playerDetails') return { response: profile(player) }
  const { history } = await fpl('element-summary/' + player.id)
  return { matches: history.slice(-10).reverse().map((m: {
    fixture: number, kickoff_time: string, was_home: boolean, opponent_team: number,
    team_h_score: number, team_a_score: number, round: number
  }) => ({
    event_id: m.fixture, date: m.kickoff_time.slice(0, 10), time: m.kickoff_time.slice(11, 16) + ' UTC',
    homeTeam: name(m.was_home ? player.team : m.opponent_team),
    awayTeam: name(m.was_home ? m.opponent_team : player.team),
    homeScore: m.team_h_score, awayScore: m.team_a_score, status: 'Finished',
    league: 'Premier League', season: 'Current · GW ' + m.round
  })) }
}
