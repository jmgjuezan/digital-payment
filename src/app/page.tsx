import { redirect } from 'next/navigation'
import { isMockMode } from '@/lib/mock-supabase'

export default function HomePage() {
  if (isMockMode()) {
    redirect('/dashboard')
  }
  redirect('/login')
}