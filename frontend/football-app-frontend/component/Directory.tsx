'use client'
import {useState} from 'react'
import {TeamSearch} from './Clubs'
import {Compare} from './Compare'
import PlayerSearch from './PlayerSearch'

export default function Directory() {
  const [mode,set] = useState('Players')
  return <div className="space-y-4">
    <div className="flex gap-2">{['Players','Teams','Compare'].map(t=>
      <button className="chip" aria-pressed={mode===t} onClick={()=>set(t)} key={t}>{t}</button>)}</div>
    {mode==='Players'?<PlayerSearch/>:mode==='Teams'?<TeamSearch/>:<Compare/>}
  </div>
}
