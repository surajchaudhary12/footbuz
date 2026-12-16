'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ChevronDown, RefreshCw } from 'lucide-react'
import { API_CONFIG } from '@/utils/constants'
import { leagues } from '@/lib/competitions'

type Team = { id:string, name: string, shortName?: string, crest?: string }
export type Match = {
  id: string | number, status: string, minute?: number, utcDate: string,
  homeTeam: Team, awayTeam: Team, score?: { fullTime?: {home: number | null, away: number | null} }
}
type Groups = Record<string, Match[]>
let snapshot: { groups: Groups, at: number, partial: boolean } | undefined
const live = (m: Match) => ['LIVE','IN_PLAY','PAUSED'].includes(m.status)
const finished = (m: Match) => ['FT','FINISHED','AET','PEN'].includes(m.status)
const date = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

export function Fixture({ match }: {match: Match}) {
  const start = new Date(match.utcDate)
  const playing = live(match)
  const label = match.status === 'PAUSED' ? 'HT' : playing ? (match.minute ? match.minute + '′' : 'Live')
    : finished(match) ? 'FT' : ['SCHEDULED','TIMED'].includes(match.status) ? time.format(start) : match.status
  return <Link prefetch={false} href={'/matches/' + match.id}
    className="flex items-center gap-2 px-2 py-3 hover:bg-emerald-50 focus-visible:bg-emerald-50 sm:px-5">
    <div className="w-16 sm:w-20 shrink-0 text-center text-xs text-slate-500">
      {date.format(start)}
      <div className={'mt-1 text-xs font-bold ' + (playing ? 'text-rose-600' : 'text-slate-800')}>{label}</div>
    </div>
    <div className="min-w-0 flex-1 space-y-2 border-l pl-2 sm:pl-5">
      {(['home','away'] as const).map(side => {
        const team = side === 'home' ? match.homeTeam : match.awayTeam
        return <div key={side} className="flex items-center gap-2.5 text-sm font-semibold">
          <Image width={24} height={24} src={team.crest || '/placeholder.svg'} alt="" className="h-6 w-6 object-contain" />
          <span className="flex-1 break-words">{team.name}</span>
          <b className={'text-base tabular-nums ' + (playing ? 'text-rose-600' : '')}>{match.score?.fullTime?.[side] ?? ''}</b>
        </div>
      })}
    </div>
  </Link>
}

function Competition({ name, matches }: {name: string, matches: Match[]}) {
  const [open, setOpen] = useState(false)
  const league = leagues.find(l => l.name === name)
  const sorted = [...matches].sort((a,b) => Number(live(b)) - Number(live(a)) ||
    Number(finished(a)) - Number(finished(b)) ||
    (finished(a) ? -1 : 1) * a.utcDate.localeCompare(b.utcDate))
  const count = Math.max(3, matches.filter(live).length)
  return <section className="overflow-hidden rounded-xl border border-slate-200">
    <div className="flex items-center gap-3 bg-slate-100 px-4 py-3">
      {league && <Image src={league.emblem} width={28} height={28} alt="" className="h-7 w-7 object-contain dark:rounded-md dark:bg-white dark:p-0.5" />}
      <h3 className="flex-1 text-sm font-bold">{name}</h3>
      {league && <Link href={'/league?code=' + league.code} className="text-xs font-bold text-emerald-800 hover:underline">Table ↗</Link>}
    </div>
    <div className="divide-y divide-slate-100">
      {sorted.slice(0,open ? sorted.length : count).map(m => <Fixture key={m.id} match={m} />)}
    </div>
    {sorted.length > count && <button aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex w-full items-center justify-center gap-2 border-t py-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50">
      {open ? 'Show fewer' : 'Show ' + (sorted.length - count) + ' more matches'}
      <ChevronDown size={15} className={open ? 'rotate-180' : ''} />
    </button>}
  </section>
}

// The provider groups games by US Eastern time. Find every provider day
// intersecting the selected local day, including clock changes at DST boundaries.
async function loadScores(day: string, signal: AbortSignal) {
  const start = new Date(day + 'T00:00:00')
  const end = new Date(start)
  end.setDate(end.getDate()+1)
  const eastern = new Intl.DateTimeFormat('en-CA',{
    timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'
  })
  function providerDay(t:number) {
    const parts = Object.fromEntries(eastern.formatToParts(t).map(p=>[p.type,p.value]))
    return parts.year+parts.month+parts.day
  }
  const providerDates = new Set<string>()
  if (day) {
    for (let t=start.getTime(); t<end.getTime(); t+=3600000) {
      providerDates.add(providerDay(t))
    }
    providerDates.add(providerDay(end.getTime()-1))
  }
  const urls = day ? Array.from(providerDates,d=>'/api/calendar/'+d) : [API_CONFIG.SCORES]
  const feeds = await Promise.allSettled(urls.map(async url=>{
    const response = await fetch(url,{signal})
    if (!response.ok) throw new Error('Unavailable')
    const groups: Groups = await response.json()
    if (!Object.values(groups).every(Array.isArray)) throw new Error('Invalid scores')
    return {groups,partial:response.headers.has('x-partial') || (!!day && Object.values(groups).flat().length>=150)}
  }))
  const valid = feeds.flatMap(f=>f.status==='fulfilled'?[f.value]:[])
  if (!valid.length) throw new Error('No score feeds')
  const groups: Groups = Object.create(null)
  const seen = new Set<Match['id']>()
  for (const feed of valid) {
    for (const [name,matches] of Object.entries(feed.groups)) {
      for (const match of matches) {
        const kickoff = Date.parse(match.utcDate)
        if (day && (kickoff < start.getTime() || kickoff >= end.getTime())) continue
        if (seen.has(match.id)) continue
        seen.add(match.id)
        groups[name] ||= []
        groups[name].push(match)
      }
    }
  }
  return {groups,at:Date.now(),partial:valid.length!==urls.length || valid.some(v=>v.partial)}
}

export default function LiveScore() {
  const [day,select] = useState(() => {
    if (typeof window === 'undefined') return ''
    const date = new URLSearchParams(location.hash.split('?')[1]).get('date')
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) ? date : ''
  })
  function choose(value:string) {
    select(value)
    window.history.replaceState(window.history.state,'',value?'#liveScore?date='+value:'#liveScore')
  }
  return <div className="min-w-0 space-y-4">
    <div className="flex items-center gap-1 sm:gap-2">
      <button className="chip !px-2 !text-xs" aria-pressed={!day} onClick={()=>choose('')}>Overview</button>
      <input className="min-w-0 max-w-40 flex-1 rounded-lg border bg-background px-1 py-2 text-xs" aria-label="Match date"
        type="date" value={day} onChange={e=>choose(e.target.value)}/>
      {day && [-1,1].map(n=><button className="chip !px-2" key={n} aria-label={n<0?'Previous day':'Next day'}
        onClick={()=>choose(new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10))}>{n<0?'←':'→'}</button>)}
    </div>
    <ScoreList key={day} day={day}/>
  </div>
}

function ScoreList({day}:{day:string}) {
  const [data, setData] = useState(day ? undefined : snapshot)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('All')
  const refresh = useRef(() => {})
  useEffect(() => {
    let pending: AbortController | undefined
    async function update() {
      if (pending || document.hidden) return
      const controller = pending = new AbortController()
      const timer = setTimeout(() => controller.abort(), 12000)
      setBusy(true)
      try {
        const next = await loadScores(day,controller.signal)
        if (!pending) return
        if (!day) snapshot = next
        setData(next)
        setError(false)
      } catch {
        if (pending) setError(true)
      } finally {
        clearTimeout(timer)
        if (pending) setBusy(false)
        pending = undefined
      }
    }
    refresh.current = update
    function check() {
      if (day || !snapshot || Date.now() - snapshot.at >= 30000) update()
    }
    check()
    const archived = day && Date.parse(day) < Date.now() - 172800000
    const timer = archived ? undefined : setInterval(check, day?120000:30000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      pending?.abort()
      pending = undefined
    }
  }, [day])
  const [count,more] = useState(8)
  const groups = Object.entries(data?.groups || {}).map(([name, matches]) => ({
    name, matches: matches.filter(m => filter === 'All' || (filter === 'Live' ? live(m) : finished(m)))
  })).filter(g => g.matches.length).sort((a,b) => Number(b.matches.some(live)) - Number(a.matches.some(live)))
  return <div className="min-w-0 space-y-4">
    <div className="flex items-center justify-between">
      <h2 className="text-xl font-bold">Match centre</h2>
      <button disabled={busy} onClick={() => refresh.current()} aria-label="Refresh live scores"
        className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-slate-100">
        {data && 'Updated ' + time.format(data.at)}<RefreshCw size={16} className={busy ? 'motion-safe:animate-spin' : ''} />
      </button>
    </div>
    <div className="flex gap-2">
      {['All','Live','Finished'].map(f => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}
        className="rounded-full border px-4 py-1.5 text-sm font-semibold aria-pressed:border-slate-900 aria-pressed:bg-slate-900 aria-pressed:text-white">{f}</button>)}
    </div>
    {(error || data?.partial) && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm">
      {error ? (data ? 'Refresh failed. Showing the last update.' : 'Scores unavailable. Please try refreshing.') : 'Only part of the schedule is available.'}
    </p>}
    {!data && !error && <div role="status" className="h-64 rounded-xl bg-slate-100 p-6 text-slate-600 motion-safe:animate-pulse">Loading fixtures…</div>}
    {data && !groups.length && <p className="p-6 text-center text-slate-500">No {filter === 'All' ? '' : filter.toLowerCase()} matches in this schedule.</p>}
    {groups.slice(0,count).map(g => <Competition key={g.name} {...g} />)}
    {groups.length>count && <button className="chip" onClick={()=>more(count+8)}>More competitions</button>}
  </div>
}
