import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockSupabaseClient, isMockMode } from '@/lib/mock-supabase'
import { mockUser } from '@/lib/mock-data'

type QueryPayload<T> = { data: T; error: null }

async function readQuery<T>(query: unknown): Promise<T> {
  return await Promise.resolve(query as T)
}

describe('isMockMode', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MOCK_MODE
    vi.unstubAllEnvs()
  })

  it('is true only when NEXT_PUBLIC_MOCK_MODE is true', () => {
    vi.stubEnv('NODE_ENV', 'test')
    process.env.NEXT_PUBLIC_MOCK_MODE = 'true'
    expect(isMockMode()).toBe(true)

    process.env.NEXT_PUBLIC_MOCK_MODE = 'false'
    expect(isMockMode()).toBe(false)

    delete process.env.NEXT_PUBLIC_MOCK_MODE
    expect(isMockMode()).toBe(false)
  })

  it('cannot be enabled in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    process.env.NEXT_PUBLIC_MOCK_MODE = 'true'
    expect(isMockMode()).toBe(false)
  })
})

describe('createMockSupabaseClient', () => {
  it('authenticates as the mock user and signs out cleanly', async () => {
    const client = createMockSupabaseClient()
    const { data } = await client.auth.getUser()
    const signIn = await client.auth.signInWithPassword()
    const signOut = await client.auth.signOut()

    expect(data.user).toEqual(mockUser)
    expect(signIn.data.user).toEqual(mockUser)
    expect(signIn.error).toBeNull()
    expect(signOut.error).toBeNull()
  })

  it('filters, sorts, and returns table rows through the query helpers', async () => {
    const client = createMockSupabaseClient()
    const allBalances = await readQuery<QueryPayload<{ id: number; device: string; date: string }[]>>(client.from('balances').select('*'))
    const byDevice = await readQuery<QueryPayload<{ id: number; device: string }[]>>(client.from('balances').select().eq('device', 'CP1'))
    const missing = await readQuery<QueryPayload<{ id: number; device: string } | null>>(client.from('balances').select().eq('device', 'UNKNOWN').maybeSingle())
    const single = await readQuery<QueryPayload<{ id: number; device: string } | null>>(client.from('balances').select().eq('device', 'CP1').maybeSingle())
    const newestFirst = await readQuery<QueryPayload<{ id: number }[]>>(client.from('balances').select().eq('date', '2026-12-13').order('id', { ascending: false }))
    const oldestFirst = await readQuery<QueryPayload<{ id: number }[]>>(client.from('payments').select().order('id', { ascending: true }))
    const equalSortValues = await readQuery<QueryPayload<{ id: number }[]>>(client.from('balances').select().order('missing-column', { ascending: true }))
    const nullableSortValues = await readQuery<QueryPayload<{ id: number; tran_id: string | null }[]>>(client.from('payments').select().order('tran_id', { ascending: true }))
    const range = await readQuery<QueryPayload<{ date: string }[]>>(client.from('payments').select().gte('date', '2026-12-12').lte('date', '2026-12-13'))
    const included = await readQuery<QueryPayload<{ device: string }[]>>(client.from('payments').select().in('device', ['CP1', 'CP2']))
    const unknownTable = await readQuery<QueryPayload<unknown[]>>(client.from('missing').select())

    expect(allBalances.data.length).toBeGreaterThan(0)
    expect(byDevice.data.every((row) => row.device === 'CP1')).toBe(true)
    expect(missing.data).toBeNull()
    expect(single.data?.device).toBe('CP1')
    expect(newestFirst.data[0]?.id).toBeGreaterThan(newestFirst.data[1]?.id ?? 0)
    expect(oldestFirst.data[0]?.id).toBeLessThan(oldestFirst.data[1]?.id ?? 1)
    expect(equalSortValues.data).toHaveLength(allBalances.data.length)
    expect(nullableSortValues.data[0]?.tran_id).toBeNull()
    expect(range.data.every((row) => row.date >= '2026-12-12' && row.date <= '2026-12-13')).toBe(true)
    expect(included.data.every((row) => row.device === 'CP1' || row.device === 'CP2')).toBe(true)
    expect(unknownTable.data).toEqual([])
  })

  it('inserts and updates cloned rows without changing shared mock data', async () => {
    const first = createMockSupabaseClient()
    const insertResult = await readQuery<QueryPayload<null>>(first.from('balances').insert({
      type: 'GCash',
      device: 'CP8',
      date: '2026-12-13',
      amount: 42,
    }))
    const updated = await readQuery<QueryPayload<null>>(first.from('balances').update({ amount: 99 }).eq('id', 1))
    const missingUpdate = await readQuery<QueryPayload<null>>(first.from('balances').update({ amount: 1 }).eq('id', 999))
    const afterInsert = await readQuery<QueryPayload<{ amount: number; created_at: string }[]>>(first.from('balances').select().eq('device', 'CP8'))
    const afterUpdate = await readQuery<QueryPayload<{ amount: number } | null>>(first.from('balances').select().eq('id', 1).maybeSingle())

    const second = createMockSupabaseClient()
    const original = await readQuery<QueryPayload<{ amount: number } | null>>(second.from('balances').select().eq('id', 1).maybeSingle())
    const clonedInsert = await readQuery<QueryPayload<unknown[]>>(second.from('balances').select().eq('device', 'CP8'))
    const roleInsert = await readQuery<QueryPayload<null>>(first.from('user_roles').insert({ user_id: 'user-2', role: 'user' }))
    const insertedRole = await readQuery<QueryPayload<{ id: number; role: string }[]>>(first.from('user_roles').select().eq('user_id', 'user-2'))

    expect(insertResult.error).toBeNull()
    expect(updated.error).toBeNull()
    expect(missingUpdate.error).toBeNull()
    expect(afterInsert.data[0]?.amount).toBe(42)
    expect(afterInsert.data[0]?.created_at).toBe('2026-12-13T12:00:00.000Z')
    expect(afterUpdate.data?.amount).toBe(99)
    expect(original.data?.amount).toBe(15000)
    expect(clonedInsert.data).toEqual([])
    expect(roleInsert.error).toBeNull()
    expect(insertedRole.data[0]).toMatchObject({ id: 1, role: 'user' })
  })

  it('returns server time from the mock rpc helper', async () => {
    const client = createMockSupabaseClient()
    const serverTime = await client.rpc('get_server_time')
    const unknown = await client.rpc('other_function')

    expect(typeof serverTime.data).toBe('string')
    expect(serverTime.error).toBeNull()
    expect(unknown).toEqual({ data: null, error: null })
  })
})
