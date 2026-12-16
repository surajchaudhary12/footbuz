import { NextRequest, NextResponse } from 'next/server'
import { calendar, clubs, schedule, stories, summary } from '@/lib/football'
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
    if (section === 'calendar' && /^\d{8}$/.test(id)) {
      const day = id.slice(0,4) + '-' + id.slice(4,6) + '-' + id.slice(6)
      const ms = Date.parse(day)
      if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== day) return missing()
      return reply(await calendar(id), 60)
    }
    if (route === 'teams') {
      const q = req.nextUrl.searchParams.get('q')?.trim().slice(0,80)
      return reply(q ? await clubs(q) : [], 600)
    }
    if (section === 'teams' && /^\d{1,10}$/.test(id)) return reply(await schedule(id),300)
    if (section === 'scores' && /^[A-Z0-9]+-\d{1,10}$/.test(id)) {
      const [code,event] = id.split('-')
      if (code !== 'ALL' && !leagues.some(l => l.code === code)) return missing()
      const match = await summary(code,event)
      return match ? reply(match,15) : missing()
    }
    if (section === 'league') {
      const league = leagues.find(l => l.code === id)
      if (!league) return missing()
      const data = await read('https://site.api.espn.com/apis/v2/sports/soccer/' + league.slug + '/standings', 300)
      const rows = JSON.parse(standings(data))
      return reply({ league, standings: rows, teams: rows.map((row: {team: unknown}) => row.team), topScorers: [] }, 300)
    }
    if (route === 'news/players/news') return reply(await stories(),300)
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
