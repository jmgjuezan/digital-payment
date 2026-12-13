import type { Metadata } from 'next'
import { Suspense } from 'react'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import DashboardTransactions, { type Payment } from '@/components/dashboard/DashboardTransactions'
import DashboardTransactionsSkeleton from '@/components/dashboard/DashboardTransactionsSkeleton'
import { getUserRole, resolvePaymentCreatorEmails } from '@/lib/balance-access'
import { getServerTime, getTodayInPaymentTimeZone, getYesterdayInPaymentTimeZone } from '@/lib/server-time'
import { isMockMode, createMockSupabaseClient } from '@/lib/mock-supabase'
import { mockTransactions, mockUserRole, mockUser } from '@/lib/mock-data'

const timeZone = 'Asia/Manila'

export const metadata: Metadata = {
  title: 'Dashboard | Digital Payment',
}

type DashboardData = {
  transactions: Payment[]
  hasError: boolean
}

async function DashboardTransactionsData({
  dataPromise,
  selectedDate,
  userEmail,
  canManageBalances,
  canViewBalances,
  canEditAnyTransactions,
  canAddTransactions,
  today,
  yesterday,
}: {
  dataPromise: Promise<DashboardData>
  selectedDate: string
  userEmail: string
  canManageBalances: boolean
  canViewBalances: boolean
  canEditAnyTransactions: boolean
  canAddTransactions: boolean
  today: string
  yesterday: string
}) {
  const { transactions, hasError } = await dataPromise

  return (
    <DashboardTransactions
      transactions={transactions}
      hasError={hasError}
      timeZone={timeZone}
      selectedDate={selectedDate}
      userEmail={userEmail}
      canManageBalances={canManageBalances}
      canViewBalances={canViewBalances}
      canEditAnyTransactions={canEditAnyTransactions}
      canAddTransactions={canAddTransactions}
      today={today}
      yesterday={yesterday}
    />
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  // Mock mode
  if (isMockMode()) {
    const supabase = createMockSupabaseClient()
    const serverTime = await getServerTime(supabase)
    const today = getTodayInPaymentTimeZone(serverTime)
    const yesterday = getYesterdayInPaymentTimeZone(serverTime)
    const { date: requestedDate } = await searchParams
    const selectedDate = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate <= today
      ? requestedDate
      : today

    const dataPromise: Promise<DashboardData> = Promise.resolve({
      transactions: mockTransactions.filter((t) => t.date === selectedDate),
      hasError: false,
    })

    return (
      <Suspense fallback={<DashboardTransactionsSkeleton />}>
        <DashboardTransactionsData
          dataPromise={dataPromise}
          selectedDate={selectedDate}
          userEmail={mockUser.email}
          canManageBalances={mockUserRole.role === 'admin' || mockUserRole.role === 'moderator'}
          canViewBalances={true}
          canEditAnyTransactions={mockUserRole.role === 'admin'}
          canAddTransactions={mockUserRole.role === 'admin' || mockUserRole.role === 'user'}
          today={today}
          yesterday={yesterday}
        />
      </Suspense>
    )
  }

  // Normal mode
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    return (
      <DashboardTransactions
        transactions={[]}
        hasError
        timeZone={timeZone}
        selectedDate=''
        userEmail=''
        today=''
      />
    )
  }

  const cookieStore = await cookies()
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Middleware refreshes cookies when server components cannot write them.
        }
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const serverTime = await getServerTime(supabase)
  const today = getTodayInPaymentTimeZone(serverTime)
  const yesterday = getYesterdayInPaymentTimeZone(serverTime)
  const role = await getUserRole(supabase, user.id)
  const canManageBalances = role === 'admin' || role === 'moderator'
  const canEditAnyTransactions = role === 'admin'
  const canAddTransactions = role === 'admin' || role === 'user'
  const transactionFields = canManageBalances
    ? 'id, created_at, created_by, type, tran_id, date, time, charge, amount, device, note'
    : 'id, created_at, type, tran_id, date, time, charge, amount, device, note'

  const { date: requestedDate } = await searchParams
  const selectedDate = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate <= today
    ? requestedDate
    : today
  let transactionQuery = supabase
    .from('payments')
    .select(transactionFields)
    .eq('date', selectedDate)
  if (role === 'user') transactionQuery = transactionQuery.eq('created_by', user.id)
  const dataPromise: Promise<DashboardData> = Promise.resolve(
    transactionQuery
      .order('time', { ascending: false })
      .then(async ({ data, error }) => ({
        transactions: await resolvePaymentCreatorEmails(supabase, (data ?? []) as unknown as Payment[]),
        hasError: Boolean(error),
      }))
  )

  return (
    <Suspense fallback={<DashboardTransactionsSkeleton />}>
      <DashboardTransactionsData
        dataPromise={dataPromise}
        selectedDate={selectedDate}
        userEmail={user.email ?? ''}
        canManageBalances={canManageBalances}
        canViewBalances={role === 'admin' || role === 'moderator' || role === 'user'}
        canEditAnyTransactions={canEditAnyTransactions}
        canAddTransactions={canAddTransactions}
        today={today}
        yesterday={yesterday}
      />
    </Suspense>
  )
}
