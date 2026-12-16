'use client'
import {useState} from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {Follow, Club, useFollowing, useFeed, State} from './Support'
import {Stories} from './Stories'
import {Fixture, Match} from './LiveScore'

function ClubRow({team}:{team:Club}) {
  return <div className="flex items-center justify-between gap-2">
    <Link href={'/teams/'+team.id} className="flex min-w-0 items-center gap-2 font-bold hover:underline">
      <Image src={team.crest} width={36} height={36} alt="" className="h-9 w-9 object-contain"/>
      <span className="truncate">{team.name}
        {team.league && <small className="block text-xs font-normal uppercase text-slate-500">{team.league}</small>}
      </span>
    </Link>
    <Follow team={team}/>
  </div>
}

export function TeamSearch() {
  const [term,setTerm] = useState('')
  const [query,set] = useState('')
  const result = useFeed<Club[]>(query ? '/api/teams?q='+encodeURIComponent(query) : '')
  return <div className="space-y-5">
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();set(term.trim())}}>
      <input required maxLength={80} value={term} onChange={e=>setTerm(e.target.value)} aria-label="Team name"
        className="min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm" placeholder="Search clubs and national teams"/>
      <button className="rounded-lg bg-foreground px-4 py-3 text-sm font-bold text-background">Search</button>
    </form>
    {!query && <div className="flex flex-wrap gap-2">{['Arsenal','Barcelona','Inter Miami','India'].map(t =>
      <button className="chip" key={t} onClick={()=>{setTerm(t);set(t)}}>{t}</button>)}</div>}
    {query && (!result.data ? <State {...result}/> : !result.data.length ? <p>No teams found.</p> :
      <div className="grid gap-4 md:grid-cols-2">{result.data.map(t=><div className="rounded-xl border p-4" key={t.id}><ClubRow team={t}/></div>)}</div>)}
  </div>
}

export function ClubSchedule({id,compact=false}:{id:string,compact?:boolean}) {
  const result = useFeed<{team:Club,recent:Match[],upcoming:Match[],partial:boolean}>('/api/teams/'+id)
  if (!result.data) return <State {...result}/>
  const {team,recent,upcoming,partial} = result.data
  return <section className="min-w-0 space-y-3 rounded-xl border p-3">
    <ClubRow team={team}/>
    {partial && <p>Some fixtures are unavailable.</p>}
    {(['Upcoming','Results'] as const).map(label => {
      const games = label==='Upcoming'?upcoming:recent
      return <div key={label}><h3 className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold">{label}</h3>
        {!games.length && <p className="p-3 text-sm">No matches listed.</p>}
        {games.slice(0,compact?1:8).map(m=><Fixture match={m} key={m.id}/>)}
      </div>
    })}
  </section>
}

export function Following() {
  const teams = useFollowing()
  const [count,set] = useState(4)
  return <div className="space-y-5">
    <h2 className="text-xl font-bold">My teams</h2>
    {!teams.length ? <><p>Follow a team to see its next fixture, latest result and related news here.</p><TeamSearch/></> :
      <><div className="grid gap-4 md:grid-cols-2">{teams.slice(0,count).map(t=><ClubSchedule compact key={t.id} id={t.id}/>)}</div>
      {teams.length>count && <button className="chip" onClick={()=>set(count+4)}>More teams</button>}
      <Stories mode="following"/></>}
  </div>
}
