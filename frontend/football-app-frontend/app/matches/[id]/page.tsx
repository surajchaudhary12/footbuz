'use client'
import {useParams} from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import {Back,Club,Follow,State,useFeed} from '@/component/Support'
import {Stories} from '@/component/Stories'
import type {Match} from '@/component/LiveScore'

type Side = 'home'|'away'
type Detail = Match & {
  competition:{name:string},venue?:string,clock?:string,
  homeTeam:Club,awayTeam:Club,
  events:{minute?:string,type:string,text?:string}[],
  lineups: Record<Side,{formation?:string,players:{name:string,number?:string,id:string,starter:boolean,position?:string}[]}>,
  stats:Record<Side,Record<string,string>>
}
const metrics = {possessionPct:'Possession (%)',totalShots:'Shots',shotsOnTarget:'On target',
  wonCorners:'Corners',saves:'Saves',offsides:'Offsides',foulsCommitted:'Fouls',yellowCards:'Yellow cards',redCards:'Red cards'}
function Team({team}:{team:Club}) {
  return <div className="min-w-0 space-y-3 text-center">
    <Link href={'/teams/'+team.id} className="block text-sm font-bold hover:underline sm:text-lg">
      <Image alt="" className="mx-auto mb-2 h-14 w-14 object-contain" src={team.crest} width={56} height={56}/>
      {team.name}
    </Link>
    <Follow team={team}/>
  </div>
}

export default function MatchPage() {
  const {id} = useParams<{id:string}>()
  const result = useFeed<Detail>('/api/scores/'+id,30000,true)
  const m = result.data
  const score = m?.score?.fullTime
  return <main className="mx-auto max-w-3xl space-y-5 p-3 sm:p-6">
    <Back/>
    {!m?<State {...result}/>:<>
      <section className="rounded-2xl bg-slate-950 px-2 py-6 text-center text-white">
        <h1 className="text-sm font-bold text-emerald-300">{m.competition.name}</h1>
        <div className="my-5 grid grid-cols-[1fr_80px_1fr] items-center sm:grid-cols-3">
          <Team team={m.homeTeam}/>
          <div><p className="text-2xl font-black sm:text-4xl">{score?.home==null?'vs':score.home+' – '+score.away}</p>
            <p className="mt-1 text-xs text-emerald-300">{m.clock || m.status}</p></div>
          <Team team={m.awayTeam}/>
        </div>
        <p className="text-xs text-slate-300">{new Date(m.utcDate).toLocaleString()} {m.venue && ' · '+m.venue}</p>
      </section>
      {result.error && <p role="status">Refresh failed. Showing the last update.</p>}
      <section><h2 className="mb-3 text-xl font-bold">Match events</h2>
        {!m.events.length && <p className="text-sm">No events reported yet.</p>}
        {m.events.map((e,i)=><div key={i} className="flex gap-4 border-t py-3 text-sm">
          <strong className="w-12 shrink-0 text-emerald-700">{e.minute}</strong>
          <div><b>{e.type}</b><p>{e.text}</p></div></div>)}
      </section>
      {!!Object.keys(m.stats.home).length && <section>
        <h2 className="mb-3 text-xl font-bold">Match statistics</h2>
        <div className="flex justify-between text-sm font-bold"><span>{m.homeTeam.name}</span><span>{m.awayTeam.name}</span></div>
        {Object.entries(metrics).map(([k,label])=>m.stats.home[k]!=null && <div key={k} className="flex justify-between border-t py-2 text-sm">
          <b>{m.stats.home[k]}</b>{label}<b>{m.stats.away[k]??'—'}</b></div>)}
      </section>}
      <h2 className="text-xl font-bold">Lineups</h2>
      <div className="grid gap-4 sm:grid-cols-2">{(['home','away'] as const).map(side=>{
        const lineup = m.lineups[side]
        return <section key={side} className="rounded-xl border p-4">
          <h3 className="font-bold">{(side==='home'?m.homeTeam:m.awayTeam).name} {lineup.formation}</h3>
          {!lineup.players.length && <p className="mt-2 text-sm">Lineup unavailable.</p>}
          {[true,false].map(start=> <div key={String(start)}>
            {lineup.players.some(p=>!!p.starter===start) && <h4 className="my-3 text-xs font-bold uppercase text-emerald-700">{start?'Starting XI':'Bench'}</h4>}
            {lineup.players.filter(p=>!!p.starter===start).map(p=>
              <Link key={p.id} prefetch={false} className="flex gap-2 border-t py-2 text-sm hover:underline" href={'/players/espn-'+p.id}>
                <span className="w-6">{p.number}</span>{p.name}<small className="ml-auto">{p.position}</small></Link>)}
          </div>)}
        </section>
      })}</div>
      <Stories related={[m.homeTeam.name,m.awayTeam.name]}/>
    </>}
  </main>
}
