'use client'
import {useState} from 'react'
import Image from 'next/image'
import {useFeed, useFollowing, State} from './Support'
import VideoContent from './VideoContent'

type Story = {id:string,title:string,headingImage?:string,published:string,desc:string,url:string,video:boolean,transfer:boolean}
export function Stories({mode='news',related}:{mode?:'news'|'rail'|'video'|'following',related?:string[]}) {
  const result = useFeed<Story[]>('/api/news/players/news')
  const teams = useFollowing()
  const [filter,set] = useState('Latest')
  const rail = mode === 'rail'
  const video = mode === 'video'
  if (!result.data && rail && !result.error) return <div className="order-first h-24 rounded-xl bg-slate-100 lg:order-last lg:h-72" aria-label="Headlines"/>
  if (!result.data) return <div className="space-y-4">{video && <VideoContent/>}<State {...result}/></div>
  const stories = result.data.filter(s => {
    if (related) return related.some(name=>(s.title+' '+s.desc).toLowerCase().includes(name.toLowerCase()))
    if (video) return s.video
    if (mode === 'following') return teams.some(t => (s.title+' '+s.desc).toLowerCase().includes(t.name.toLowerCase()))
    return !s.video && (filter === 'Latest' || s.transfer)
  }).sort((a,b) => Number(!!b.headingImage)-Number(!!a.headingImage)).slice(0,rail?5:24)
  if (related) return stories.length ? <section className="space-y-3">
    <h2 className="text-xl font-bold">Related news</h2>
    {stories.slice(0,4).map(s=><a key={s.id} className="block border-t py-3 text-sm hover:underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
  </section> : null
  const lead = stories[0]
  return <>
    {rail && lead && <a className="order-first flex h-24 items-center gap-3 overflow-hidden rounded-xl border lg:hidden" href={lead.url} target="_blank" rel="noopener noreferrer">
      {lead.headingImage && <Image src={lead.headingImage} alt="" width={144} height={96} className="h-full w-28 shrink-0 object-cover sm:w-40"/>}
      <div className="pr-2"><span className="text-xs font-bold text-emerald-700">Top story ↗</span>
      <h2 className="line-clamp-3 text-sm font-bold leading-tight">{lead.title}</h2></div>
    </a>}
    <section className="min-w-0 space-y-4">
    {mode === 'news' && <div className="flex gap-2">{['Latest','Transfers'].map(f=>
      <button key={f} className="chip" aria-pressed={f===filter} onClick={()=>set(f)}>{f}</button>)}</div>}
    {video && <VideoContent/>}
    {rail && <h2 className="text-xl font-bold">Top stories</h2>}
    {mode==='following' && <h2 className="text-xl font-bold">Your headlines</h2>}
    {!stories.length && <p className="text-sm">No matching stories in the latest feed.</p>}
    <div className={rail?'space-y-4':'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
      {stories.map((s,i) => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer"
        className={'group block overflow-hidden rounded-xl '+(rail ? i?'flex items-center gap-3':'hidden border lg:block':'border')}>
        {s.headingImage && <div className={'relative shrink-0 overflow-hidden rounded-xl bg-slate-100 '+(rail&&i?'h-20 w-24':'aspect-video')}>
          <Image src={s.headingImage} alt="" fill priority={rail && !i} sizes={rail && i?'96px':'(max-width:640px) 92vw, 380px'}
            className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"/>
        </div>}
        <div className={rail&&i?'':'p-4'}>
          <div className="text-xs font-bold text-emerald-700">{video?'▶ Video':s.transfer?'Transfers':'ESPN'} · {new Date(s.published).toLocaleDateString(undefined,{month:'short',day:'numeric'})} ↗</div>
          <h3 className={'mt-1 font-bold leading-snug group-hover:underline '+(rail&&i?'text-sm':'text-lg')}>{s.title}</h3>
        </div>
      </a>)}
    </div>
  </section></>
}
