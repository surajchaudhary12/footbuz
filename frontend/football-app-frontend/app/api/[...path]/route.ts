import { NextRequest, NextResponse } from 'next/server'
import { leagues } from '@/lib/competitions'
import { scores, standings } from '@/lib/matchday'
import { playerSearch, playerData } from '@/lib/players'
import { fantasy } from '@/lib/fantasy'

const site = 'https://site.api.espn.com/apis/site/v2/sports/soccer/'
type League = typeof leagues[number]

async function read(url: string, ttl: number) {
  const response = await fetch(url, { next: { revalidate: ttl }, signal: AbortSignal.timeout(5000) })
  if (!response.ok) throw new Error('Feed unavailable: ' + response.status)
  return response.text()
}

async function board(league: League, date = '') {
  const data = await read(site + league.slug + '/scoreboard' + date, 30)
  return JSON.parse(scores(data, league.name, league.code)) as { id: string }[]
}

function reply(data: unknown, ttl = 30) {
  return NextResponse.json(data, { headers: {
    'Cache-Control': 'public, max-age=' + ttl + ', s-maxage=' + ttl + ', stale-while-revalidate=30'
  } })
}

type Article = {
  id: number, headline: string, description: string, images?: { url: string }[],
  links?: { web?: { href: string } }, published: string
}

export async function GET(req: NextRequest, { params }: { params: { path: string[] } }) {
  const [section, id] = params.path
  const route = params.path.join('/')
  const missing = () => NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    if (route === 'leagues') return reply({ leagues, count: leagues.length }, 3600)
    if (route === 'scores') {
      const results = await Promise.allSettled(leagues.map(async league =>
        [league.name, await board(league)] as const))
      const groups: Record<string, { id: string }[]> = {}
      for (const result of results) {
        if (result.status === 'fulfilled') groups[result.value[0]] = result.value[1]
      }
      if (!Object.keys(groups).length) throw new Error('No score feeds')
      const response = reply(groups, 15)
      if (Object.keys(groups).length < leagues.length) response.headers.set('X-Partial', '1')
      return response
    }
    if (section === 'scores' && /^[A-Z0-9]+-\d+$/.test(id)) {
      const [code, event] = id.split('-')
      const league = leagues.find(l => l.code === code)
      if (!league) return missing()
      const match = (await board(league)).find(m => m.id === id)
      if (match) return reply(match)
      const { header } = JSON.parse(await read(site + league.slug + '/summary?event=' + event, 60))
      const archived = JSON.parse(scores(JSON.stringify({ events: [header] }), league.name, code))
      return archived[0]?.id === id ? reply(archived[0]) : missing()
    }
    if (section === 'league') {
      const league = leagues.find(l => l.code === id)
      if (!league) return missing()
      const data = await read('https://site.api.espn.com/apis/v2/sports/soccer/' + league.slug + '/standings', 300)
      const rows = JSON.parse(standings(data))
      return reply({ league, standings: rows, teams: rows.map((row: {team: unknown}) => row.team), topScorers: [] }, 300)
    }
    if (route === 'news/players/news') {
      const articles: Article[] = JSON.parse(await read(site + 'eng.1/news', 300)).articles
      return reply(articles.filter(a => a.links?.web?.href.startsWith('https://www.espn.com/')).map(a => ({
        id: String(a.id), title: a.headline, desc: a.description, content: a.description,
        url: a.links?.web?.href, source: 'ESPN', published: a.published,
        headingImage: a.images?.find(i => i.url.startsWith('https://a.espncdn.com/'))?.url
      })), 300)
    }
    if (route === 'players/searchPlayers') {
      return reply(await playerSearch(req.nextUrl.searchParams.get('q') || ''), 300)
    }
    if (section === 'players' && params.path[2]?.startsWith('espn-')) {
      const data = await playerData(route, Number(req.nextUrl.searchParams.get('limit')))
      return data ? reply(data, 300) : missing()
    }
    if (section === 'fantasy' || section === 'players') {
      const data = await fantasy(route, req.nextUrl.searchParams.get('q') || '')
      if (data) return reply(data, 60)
    }
    return missing()
  } catch (error) {
    console.error('Football feed error', section, error instanceof Error ? error.message : 'Invalid data')
    return NextResponse.json({ error: 'Feed temporarily unavailable' }, { status: 503 })
  }
}
