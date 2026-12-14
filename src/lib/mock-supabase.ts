import { mockUser, mockTransactions, mockBalances, mockUserRole } from './mock-data'

type MockRow = Record<string, unknown>
type QueryResult<T> = { data: T; error: null }
type Filter = (row: MockRow) => boolean
type QueryBuilder<T> = PromiseLike<QueryResult<T>> & {
  eq: (column: string, value: unknown) => QueryBuilder<MockRow[]>
  gte: (column: string, value: unknown) => QueryBuilder<MockRow[]>
  in: (column: string, values: unknown[]) => QueryBuilder<MockRow[]>
  maybeSingle: () => Promise<QueryResult<MockRow | null>>
  lte: (column: string, value: unknown) => QueryBuilder<MockRow[]>
  order: (column: string, options: { ascending: boolean }) => QueryBuilder<MockRow[]>
}

const mockServerTime = '2026-12-13T12:00:00.000Z'

function compareValues(left: unknown, right: unknown) {
  if (left === right) return 0
  if (left === undefined || left === null) return -1
  if (right === undefined || right === null) return 1
  return left < right ? -1 : 1
}

function createQueryBuilder(rows: MockRow[], filters: Filter[] = []): QueryBuilder<MockRow[]> {
  const getFilteredRows = () => rows.filter((row) => filters.every((filter) => filter(row)))
  const result = <T>(data: T): Promise<QueryResult<T>> => Promise.resolve({ data, error: null })
  const builder: QueryBuilder<MockRow[]> = {
    eq: (column, value) => createQueryBuilder(rows, [...filters, (row) => row[column] === value]),
    gte: (column, value) => createQueryBuilder(rows, [...filters, (row) => compareValues(row[column], value) >= 0]),
    in: (column, values) => createQueryBuilder(rows, [...filters, (row) => values.includes(row[column])]),
    lte: (column, value) => createQueryBuilder(rows, [...filters, (row) => compareValues(row[column], value) <= 0]),
    maybeSingle: async () => ({ data: getFilteredRows()[0] ?? null, error: null }),
    order: (column, options) => {
      const sorted = [...getFilteredRows()].sort((left, right) => {
        const comparison = compareValues(left[column], right[column])
        return options.ascending ? comparison : -comparison
      })
      return createQueryBuilder(sorted)
    },
    then: (onfulfilled, onrejected) => result(getFilteredRows()).then(onfulfilled, onrejected),
  }

  return builder
}

export function isMockMode() {
  return process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_MOCK_MODE === 'true'
}

export function createMockSupabaseClient() {
  const mockData: Record<string, MockRow[]> = {
    balances: mockBalances.map((row) => ({ ...row })),
    payments: mockTransactions.map((row) => ({ ...row })),
    user_roles: [{ user_id: mockUser.id, role: mockUserRole.role, email: mockUserRole.email }],
  }

  return {
    auth: {
      getUser: async () => ({ data: { user: mockUser } }),
      signInWithPassword: async () => ({ data: { user: mockUser, session: { user: mockUser } }, error: null }),
      signOut: async () => ({ error: null }),
    },
    from: (table: string) => {
      const tableData = mockData[table] ?? []

      return {
        select: (columns?: string) => {
          void columns
          return createQueryBuilder(tableData)
        },
        insert: (data: MockRow) => {
          const nextId = Math.max(0, ...tableData.map((row) => typeof row.id === 'number' ? row.id : 0)) + 1
          tableData.push({ ...data, id: nextId, created_at: mockServerTime })
          return Promise.resolve({ error: null })
        },
        update: (data: MockRow) => ({
          eq: (column: string, value: unknown) => {
            const index = tableData.findIndex((row) => row[column] === value)
            if (index >= 0) tableData[index] = { ...tableData[index], ...data }
            return Promise.resolve({ error: null })
          },
        }),
      }
    },
    rpc: async (functionName: string) => {
      if (functionName === 'get_server_time') return { data: mockServerTime, error: null }
      return { data: null, error: null }
    },
  }
}
