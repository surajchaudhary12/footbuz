'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ChevronDown, RefreshCw } from 'lucide-react'
import { API_CONFIG } from '@/utils/constants'
import { leagues } from '@/lib/competitions'

type Team = { name: string, shortName?: string, crest?: string }
type Match = {
  id: string | number, status: string, minute?: number, utcDate: string,
  homeTeam: Team, awayTeam: Team, score?: { fullTime?: {home: number | null, away: number | null} }
}
type Groups = Record<string, Match[]>
let snapshot: { groups: Groups, at: number, partial: boolean } | undefined
const live = (m: Match) => ['LIVE','IN_PLAY','PAUSED'].includes(m.status)
const finished = (m: Match) => ['FT','FINISHED','AET','PEN'].includes(m.status)
const date = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

function Fixture({ match }: {match: Match}) {
  const start = new Date(match.utcDate)
  const playing = live(match)
  const label = match.status === 'PAUSED' ? 'HT' : playing ? (match.minute ? match.minute + '′' : 'Live')
    : finished(match) ? 'FT' : ['SCHEDULED','TIMED'].includes(match.status) ? time.format(start) : match.status
  return <Link prefetch={false} href={'/matches/' + match.id}
    className="flex items-center gap-3 px-3 py-3 hover:bg-emerald-50 focus-visible:bg-emerald-50 sm:px-5">
    <div className="w-20 shrink-0 text-center text-xs text-slate-500">
      {date.format(start)}
      <div className={'mt-1 text-xs font-bold ' + (playing ? 'text-rose-600' : 'text-slate-800')}>{label}</div>
    </div>
    <div className="min-w-0 flex-1 space-y-2 border-l pl-3 sm:pl-5">
      {(['home','away'] as const).map(side => {
        const team = side === 'home' ? match.homeTeam : match.awayTeam
        return <div key={side} className="flex items-center gap-2.5 text-sm font-semibold">
          <Image width={24} height={24} src={team.crest || '/placeholder.svg'} alt="" className="h-6 w-6 object-contain" />
          <span className="flex-1 truncate">{team.name}</span>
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
      {league && <Image src={league.emblem} width={28} height={28} alt="" className="h-7 w-7 object-contain" />}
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

export default function LiveScore() {
  const [data, setData] = useState(snapshot)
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
        const res = await fetch(API_CONFIG.SCORES, { signal: controller.signal })
        if (!res.ok) throw new Error()
        const groups: Groups = await res.json()
        if (!pending || !Object.values(groups).every(Array.isArray)) throw new Error()
        snapshot = { groups, at: Date.now(), partial: res.headers.has('x-partial') }
        setData(snapshot)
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
      if (!snapshot || Date.now() - snapshot.at >= 30000) update()
    }
    check()
    const timer = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      pending?.abort()
      pending = undefined
    }
  }, [])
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
      {error ? (data ? 'Refresh failed. Showing the last update.' : 'Scores unavailable. Please try refreshing.') : 'Some competitions are temporarily unavailable.'}
    </p>}
    {!data && !error && <div role="status" className="h-64 rounded-xl bg-slate-100 p-6 text-slate-600 motion-safe:animate-pulse">Loading fixtures…</div>}
    {data && !groups.length && <p className="p-6 text-center text-slate-500">No {filter === 'All' ? '' : filter.toLowerCase()} matches in this schedule.</p>}
    {groups.map(g => <Competition key={g.name} {...g} />)}
  </div>
}
