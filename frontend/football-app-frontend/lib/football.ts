import { scores } from './matchday'
import { leagues } from './competitions'

const site = 'https://site.api.espn.com/apis/site/v2/sports/soccer/'
const search = 'https://site.web.api.espn.com/apis/common/v3/search?type=team&sport=soccer&limit=18&query='

async function feed(path: string, ttl: number) {
  const response = await fetch(path.startsWith(search) ? path : site + path, {
    next: {revalidate: ttl}, signal: AbortSignal.timeout(7000)
  })
  if (!response.ok) throw new Error('Football provider unavailable')
  return response.json()
}

type Event = {id: string, uid: string, date: string, league?: {name: string, slug: string}, season?: {slug: string}}
type Club = {id: string, displayName: string, logos?: {href: string}[], logo?: string, sport?: string, league?: string}
function club(c: Club) {
  const crest = c.logo || c.logos?.[0]?.href
  return {id: c.id, name: c.displayName, league: c.league,
    crest: crest?.startsWith('https://a.espncdn.com/') ? crest : '/placeholder.svg'}
}

export async function clubs(q: string) {
  const {items}: {items: Club[]} = await feed(search + encodeURIComponent(q), 3600)
  return items.filter(c => c.sport === 'soccer' && /^\d+$/.test(c.id)).map(club)
}

function parse(events: Event[], name: string, code: string) {
  return JSON.parse(scores(JSON.stringify({events}), name, code))
}

export async function schedule(id: string) {
  const path = 'all/teams/' + id + '/schedule'
  const results = await Promise.allSettled([feed(path,600), feed(path + '?fixture=true',600)])
  const available = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : [])
  if (!available.length) throw new Error('Schedule unavailable')
  const games = (i: number) => {
    const result = results[i]
    if (result.status !== 'fulfilled') return []
    const events: Event[] = result.value.events || []
    return events.sort((a,b) => (i ? 1 : -1) * a.date.localeCompare(b.date)).slice(0,8)
      .flatMap(e => {
        const league = leagues.find(l => l.slug === e.league?.slug)
        return parse([e], league?.name || e.league?.name || 'Football',league?.code || 'ALL')
      })
  }
  return {team: club(available[0].team), recent: games(0), upcoming: games(1), partial: available.length !== 2}
}

// ESPN league identifiers are distinct from the badge ids.
const codes: Record<string,string> = {'700':'PL','710':'FL1','720':'BL1','730':'SA','740':'PD','775':'CL','776':'EL'}
export async function calendar(day: string) {
  const {events}: {events: Event[]} = await feed('all/scoreboard?dates=' + day + '&limit=150', 90)
  const byLeague = new Map<string, Event[]>()
  for (const event of events) {
    const id = /~l:(\d+)/.exec(event.uid)?.[1] || 'other'
    if (!byLeague.has(id)) byLeague.set(id,[])
    byLeague.get(id)!.push(event)
  }
  const groups: Record<string,unknown[]> = Object.create(null)
  for (const [id,list] of Array.from(byLeague)) {
    const league = leagues.find(l => l.code === codes[id])
    const name = league?.name || (id === '20296' ? 'UEFA Conference League' : '') || list[0].season?.slug?.replace(/^[\d-]+/,'').replace(/-/g,' ')
      .replace(/\b\w/g, s => s.toUpperCase()) || 'Other competitions'
    groups[name] ||= []
    try {
      groups[name].push(...parse(list,name,league?.code || 'ALL'))
    } catch {
      // Some tournaments publish fixtures before either team has qualified.
      if (!groups[name].length) delete groups[name]
    }
  }
  if (events.length && !Object.keys(groups).length) throw new Error("No fixtures could be read")
  return groups
}

type Play = {clock?: {displayValue?: string}, type?: {text?: string}, text?: string, shortText?: string}
type Person = {starter: boolean, jersey: string, athlete: {id:string,displayName:string}, position?: {abbreviation:string}}
type Roster = {homeAway: string, formation?:string, roster:Person[]}
type Side = {team: {id:string}, statistics: {name:string, displayValue:string}[]}

export async function summary(code: string, id: string) {
  const data = await feed('all/summary?event=' + id, 30)
  const header = data.header
  if (header?.id !== id) return
  const [match] = parse([header], header.league?.abbreviation || header.league?.name || 'Football', code)
  const game = header.competitions[0]
  const roster = (side: string) => {
    const squad = data.rosters?.find((r:Roster) => r.homeAway === side)
    return {formation: squad?.formation, players: (squad?.roster || []).filter((p: Person) => p.athlete)
      .map((p:Person) => ({id:p.athlete.id,name:p.athlete.displayName,number:p.jersey,
        starter:p.starter,position:p.position?.abbreviation}))}
  }
  const stats = (team: string) => {
    const side = data.boxscore?.teams?.find((s:Side) => s.team.id === team)
    return Object.fromEntries((side?.statistics || []).map((s:Side['statistics'][number]) => [s.name,s.displayValue]))
  }
  return {...match, venue:data.gameInfo?.venue?.fullName, clock:game.status?.type?.shortDetail,
    lineups:{home:roster('home'),away:roster('away')},
    stats:{home:stats(match.homeTeam.id),away:stats(match.awayTeam.id)},
    events:(data.keyEvents || []).map((p:Play) => ({
      minute:p.clock?.displayValue, type:p.type?.text, text:p.text || p.shortText
    }))}
}

type Article = {id:number, headline:string, description:string, published:string,
  images?:{url:string}[], links?:{web?:{href:string}}}
export async function stories() {
  const feeds = await Promise.allSettled(['all','eng.1'].map(s => feed(s + '/news?limit=40',600)))
  const articles: Article[] = feeds.flatMap(f => f.status === 'fulfilled' ? f.value.articles : [])
  if (!articles.length) throw new Error('News unavailable')
  return Array.from(new Map(articles.map(a => [a.id,a])).values()).flatMap(a => {
    const url = a.links?.web?.href?.replace(/^http:/,'https:')
    if (!url?.startsWith('https://www.espn.com/')) return []
    return [{id:String(a.id),title:a.headline,desc:a.description,content:a.description,url,
      video:url.includes('/video/'), transfer:/transfer|signing|loan move|rumou?rs|join race/i.test(a.headline),
      source:'ESPN', published:a.published,
      headingImage:a.images?.find(i => i.url.startsWith('https://a.espncdn.com/'))?.url}]
  }).sort((a,b) => b.published.localeCompare(a.published))
}
