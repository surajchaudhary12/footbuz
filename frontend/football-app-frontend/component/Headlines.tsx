'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { API_CONFIG } from '@/utils/constants'

type Story = {id: string, url: string, title: string, headingImage: string}
export default function Headlines() {
  const [stories, setStories] = useState<Story[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch(API_CONFIG.NEWS + '/players/news', {signal: controller.signal})
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setStories(data.filter(s => s.headingImage && /^https:\/\//.test(s.url)).slice(0,4))
      }).catch(() => {})
    return () => controller.abort()
  }, [])
  if (!stories.length) return null
  return <aside className="space-y-4">
    <h2 className="text-xl font-bold">Top stories</h2>
    {stories.map((story,i) => <a key={story.id} href={story.url} target="_blank" rel="noopener noreferrer"
      className={'group block border-b pb-4 ' + (i ? 'flex items-center gap-3' : '')}>
      <div className={'relative shrink-0 overflow-hidden rounded-xl bg-slate-100 ' + (i ? 'w-24 h-20' : 'aspect-video mb-3')}>
        <Image src={story.headingImage} alt="" fill sizes={i ? '96px' : '380px'} className="object-cover" />
      </div>
      <div><span className="text-xs font-bold text-emerald-700">ESPN ↗</span>
      <h3 className={'font-bold group-hover:underline ' + (i ? 'text-sm' : 'text-lg')}>{story.title}</h3></div>
    </a>)}
  </aside>
}
