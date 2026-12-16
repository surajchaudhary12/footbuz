'use client'
import {useState} from 'react'
import {Player} from '@/types'
import {State,useFeed} from './Support'
import Image from 'next/image'
import Link from 'next/link'

export function Stats({player}:{player:Player}) {
  if (!player.stats?.length) return null
  return <section className="my-6">
    <h2 className="mb-3 text-xl font-bold">{player.season || 'Statistics'}</h2>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{player.stats.map(s=>
      <div key={s.key} className="rounded-xl bg-slate-100 p-4"><strong className="block text-xl">{s.value}</strong>
        <span className="text-xs">{s.label}</span></div>)}</div>
  </section>
}

function Choices({choose}:{choose:(id:string)=>void}) {
  const [q,set] = useState('')
  const results = useFeed<{players:Player[]}>(q?'/api/players/searchPlayers?q='+encodeURIComponent(q):'')
  return <div className="space-y-3 rounded-xl border p-4">
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();set(String(new FormData(e.currentTarget).get('q')).trim())}}>
      <input name="q" aria-label="Comparison player" placeholder="Player name" required maxLength={80} className="min-w-0 flex-1 rounded-lg border bg-background px-2"/>
      <button className="chip">Search</button>
    </form>
    {q && (!results.data?<State {...results}/>:results.data.players.length?
      results.data.players.slice(0,8).map(p=><button key={p.player_id} className="block text-left text-sm hover:underline"
        onClick={()=>choose(p.player_id)}>{p.name} · {p.team}</button>):<p>No players found.</p>)}
  </div>
}

export function Compare({initial=''}:{initial?:string}) {
  const [ids,set] = useState([initial,''])
  const left = useFeed<{response:Player}>(ids[0]?'/api/players/playerDetails/'+ids[0]:'')
  const right = useFeed<{response:Player}>(ids[1]?'/api/players/playerDetails/'+ids[1]:'')
  const players = [left.data?.response,right.data?.response]
  const rows = new Map(players.flatMap(p=>p?.stats?.map(s=>[s.key,s.label] as const)||[]))
  return <div className="space-y-4">
    <h2 className="text-xl font-bold">Compare players</h2>
    <div className={players.every(Boolean)?"grid grid-cols-2 gap-2":"grid gap-3 sm:grid-cols-2"}>{players.map((p,i)=>{
      const choose = (id:string) => set(old=>old.map((v,j)=>i===j?id:v))
      return <div key={i} className="min-w-0">{!ids[i]?<Choices choose={choose}/>:!p?<State {...(i?right:left)}/>:
        <div className="rounded-xl border p-2 text-center sm:p-4">
          <Image className="mx-auto h-20 w-20 rounded-full object-cover" src={p.photo_url||'/placeholder.svg'} alt="" width={80} height={80}/>
          <Link className="mt-2 block font-bold hover:underline" href={'/players/'+p.player_id}>{p.name}</Link>
          <p className="text-xs">{p.team} · {p.season || p.position}</p>
        </div>}
        {ids[i] && <button className="mt-2 text-sm underline" onClick={()=>choose('')}>Change player</button>}</div>
    })}</div>
    {players.every(Boolean) && <table className="w-full text-center text-sm">
      <thead><tr><th>{players[0]?.name}</th><th>Statistic</th><th>{players[1]?.name}</th></tr></thead>
      <tbody>{Array.from(rows).map(([k,label])=><tr key={k} className="border-t">
        <td className="font-bold">{players[0]?.stats?.find(s=>s.key===k)?.value??'—'}</td>
        <td className="max-w-32 py-3">{label}</td>
        <td className="font-bold">{players[1]?.stats?.find(s=>s.key===k)?.value??'—'}</td>
      </tr>)}</tbody></table>}
    {players.every(Boolean) && <p className="text-xs">Figures cover each player’s listed competition and season. A dash means the statistic is unavailable.</p>}
  </div>
}
