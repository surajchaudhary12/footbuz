'use client'
import { useEffect, useState } from 'react'
import { Star, Sun, Moon, Download } from 'lucide-react'
import Link from 'next/link'

export type Club = {id:string, name:string, crest:string, league?:string}
const key = 'footbuzz.following'
function read() {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list.filter(t => t && /^\d+$/.test(t.id) && typeof t.name === 'string') as Club[] : []
  } catch { return [] }
}
export function useFollowing() {
  const [teams,set] = useState<Club[]>([])
  useEffect(() => {
    const refresh = () => set(read())
    refresh()
    window.addEventListener('storage',refresh)
    window.addEventListener(key,refresh)
    return () => {
      window.removeEventListener('storage',refresh)
      window.removeEventListener(key,refresh)
    }
  },[])
  return teams
}
export function Follow({team}:{team:Club}) {
  const teams = useFollowing()
  const saved = teams.some(t => t.id === team.id)
  const [error,setError] = useState(false)
  function toggle() {
    const list = read()
    try {
      localStorage.setItem(key,JSON.stringify(saved ? list.filter(t => t.id !== team.id) : [...list,team]))
      window.dispatchEvent(new Event(key))
      setError(false)
    } catch {setError(true)}
  }
  return <button onClick={toggle} className="inline-flex items-center gap-1 rounded-full border px-3 py-2 text-xs font-semibold"
    aria-pressed={saved} aria-label={(saved?'Unfollow ':'Follow ')+team.name}>
    <Star size={15} className={saved?'fill-amber-400 text-amber-500':''}/>{error?'Storage unavailable':saved?'Following':'Follow'}
  </button>
}

type InstallEvent = Event & {prompt:()=>Promise<void>}
export function Preferences() {
  const [dark,setDark] = useState(false)
  const [prompt,setPrompt] = useState<InstallEvent>()
  const [help,setHelp] = useState(false)
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'))
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    const install = (e:Event) => {e.preventDefault();setPrompt(e as InstallEvent)}
    window.addEventListener('beforeinstallprompt',install)
    return () => window.removeEventListener('beforeinstallprompt',install)
  },[])
  return <div className="relative flex items-center gap-1">
    <button className="flex items-center gap-1 rounded-full border px-3 py-2 text-xs font-bold" aria-expanded={help}
      onClick={() => {if (prompt) {prompt.prompt();setPrompt(undefined)} else setHelp(!help)}}>
      <Download size={15}/>Install
    </button>
    <button aria-label={dark?'Light mode':'Dark mode'} className="rounded-full border p-2" onClick={() => {
      document.documentElement.classList.toggle('dark',!dark)
      setDark(!dark)
      try {localStorage.setItem('footbuzz.theme',dark?'light':'dark')} catch {}
    }}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button>
    {help && <div className="absolute right-0 top-11 z-30 w-60 rounded-xl border bg-card p-4 text-sm shadow-lg">
      <strong>Install Footbuzz</strong>
      <p className="mt-2">In Chrome or Edge, open the browser menu and choose Install app. On iPhone, use Safari’s Share menu and select Add to Home Screen.</p>
      <button className="mt-3 font-bold underline" onClick={() => setHelp(false)}>Close</button>
    </div>}
  </div>
}

const cache = new Map<string,{data:unknown,at:number}>()
export function useFeed<T>(url:string,interval = 0,stopWhenFinished=false) {
  const [result,set] = useState<{url:string,data?:T,error?:boolean}>({url:''})
  const [retry,again] = useState(0)
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    let busy = false
    let last = cache.get(url)
    if (last) set({url,data:last.data as T})
    async function update() {
      if (busy || controller.signal.aborted) return
      if (stopWhenFinished && (last?.data as {status?:string})?.status === 'FINISHED') return
      busy = true
      try {
        const res = await fetch(url,{signal:controller.signal})
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (controller.signal.aborted) return
        last = {data,at:Date.now()}
        if (cache.size >= 48) cache.delete(Array.from(cache.keys())[0])
        cache.set(url,last)
        set({url,data})
      } catch {
        if (!controller.signal.aborted) set({url,data:last?.data as T,error:true})
      } finally {busy = false}
    }
    if (!last || Date.now()-last.at > (interval || 60000)) update()
    const refresh = () => {if (!document.hidden) update()}
    const timer = interval ? setInterval(refresh,interval) : undefined
    if (interval) document.addEventListener('visibilitychange',refresh)
    return () => {controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  },[url,retry,interval,stopWhenFinished])
  const current = result.url === url ? result : undefined
  return {data:current?.data,error:current?.error,reload:() => {cache.delete(url);again(n=>n+1)}}
}

export function State({error,reload}:{error?:boolean,reload:()=>void}) {
  return <div role="status" className="rounded-xl border p-5 text-sm">{error?
    <>Feed unavailable. <button className="underline" onClick={reload}>Try again</button></>:'Loading…'}</div>
}
export function Back() {
  return <Link href="/" className="inline-block py-3 text-sm font-bold">← Footbuzz</Link>
}
