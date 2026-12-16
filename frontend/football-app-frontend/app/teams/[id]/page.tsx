'use client'
import {useParams} from 'next/navigation'
import {Back} from '@/component/Support'
import {ClubSchedule} from '@/component/Clubs'

export default function Team() {
  const {id} = useParams<{id:string}>()
  return <main className="mx-auto max-w-2xl p-4"><Back/><ClubSchedule id={id}/></main>
}
