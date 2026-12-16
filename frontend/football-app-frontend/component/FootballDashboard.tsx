'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import LiveScore from './LiveScore'
import dynamic from 'next/dynamic'
import { API_CONFIG } from '@/utils/constants'
import Headlines from './Headlines'
import { Goal } from 'lucide-react'
const LeagueSelector = dynamic(() => import('./LeagueSelector'))
const NewsArticles = dynamic(() => import('./NewsArticles'))
const PlayerSearch = dynamic(() => import('./PlayerSearch'))
const FantasySports = dynamic(() => import('./FantasySports'))
const VideoContent = dynamic(() => import('./VideoContent'))

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  provider: string;
}

export default function FootballDashboard() {
  const [activeTab, setActiveTab] = useState('liveScore')
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)

  const initials = useMemo(() => {
    if (!authUser?.name) return 'U'
    return authUser.name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  }, [authUser])

  useEffect(() => {
    const readAuth = () => {
      const raw = localStorage.getItem('authUser')
      if (!raw) {
        setAuthUser(null)
        return
      }
      try {
        const parsed = JSON.parse(raw) as AuthUser
        setAuthUser(parsed)
      } catch {
        setAuthUser(null)
      }
    }

    readAuth()
    window.addEventListener('storage', readAuth)
    return () => window.removeEventListener('storage', readAuth)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('authToken')
    localStorage.removeItem('authUser')
    setAuthUser(null)
  }

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-6 rounded-2xl border border-slate-200 bg-white/90 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
          <Goal className="rounded-xl bg-emerald-400 p-1.5 text-slate-950" size={38} />Footbuzz
        </h1>
        {authUser ? (
          <div className="flex items-center gap-2 rounded-full bg-slate-100 border border-slate-200 px-2 py-1.5">
            <div className="h-8 w-8 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
              {initials}
            </div>
            <div className="hidden sm:block leading-tight pr-1">
              <p className="text-xs text-slate-500">Signed in</p>
              <p className="text-sm font-semibold">{authUser.name || authUser.email}</p>
            </div>
            <Button variant="outline" className="rounded-full h-8" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        ) : API_CONFIG.BASE_URL ? (
          <Link href="/auth">
            <Button className="rounded-full px-6">Sign In</Button>
          </Link>
        ) : null}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
        <TabsList className="grid grid-cols-3 sm:flex w-full justify-start h-auto [&>button]:px-1 sm:[&>button]:px-3 [&>button]:py-2 [&>button]:text-xs sm:[&>button]:text-sm gap-1 bg-slate-900 text-slate-200 p-1.5 rounded-xl mb-4 [&>button]:data-[state=active]:bg-emerald-400 [&>button]:data-[state=active]:text-slate-950">
          <TabsTrigger value="liveScore">Live Score</TabsTrigger>
          <TabsTrigger value="leagues">Leagues</TabsTrigger>
          <TabsTrigger value="news">News</TabsTrigger>
          <TabsTrigger value="players">Players</TabsTrigger>
          <TabsTrigger value="fantasy">Fantasy</TabsTrigger>
          <TabsTrigger value="videos">Videos</TabsTrigger>
        </TabsList>

        <TabsContent value="liveScore">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"><LiveScore /><Headlines /></div>
        </TabsContent>
        <TabsContent value="leagues">
          <LeagueSelector />
        </TabsContent>
        <TabsContent value="news">
          <NewsArticles  />
        </TabsContent>
        <TabsContent value="players">
          <PlayerSearch />
        </TabsContent>
        <TabsContent value="fantasy">
          <FantasySports />
        </TabsContent>
        <TabsContent value="videos">
          <VideoContent />
        </TabsContent>
      </Tabs>
    </div>
  )
}
