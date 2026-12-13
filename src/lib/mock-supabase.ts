import { mockUser, mockTransactions, mockBalances, mockUserRole } from './mock-data'

const mockServerTime = '2026-12-13T12:00:00.000Z'

export function isMockMode() {
  return process.env.NEXT_PUBLIC_MOCK_MODE === 'true'
}

export function createMockSupabaseClient() {
  const mockData = {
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
      const tableData = mockData[table as keyof typeof mockData] || []

      return {
        select: (columns?: string) => {
          return {
            eq: (column: string, value: any) => {
              const filtered = tableData.filter((item: any) => item[column] === value)
              return {
                maybeSingle: async () => {
                  const single = filtered[0] || null
                  return { data: single, error: null }
                },
                order: (column: string, options: { ascending: boolean }) => {
                  const sorted = [...filtered].sort((a: any, b: any) => {
                    const aVal = a[column]
                    const bVal = b[column]
                    if (options.ascending) return aVal > bVal ? 1 : -1
                    return aVal < bVal ? 1 : -1
                  })
                  return {
                    then: async (resolve: any) => resolve({ data: sorted, error: null }),
                  }
                },
                then: async (resolve: any) => resolve({ data: filtered, error: null }),
              }
            },
            gte: (column: string, value: any) => {
              const filtered = tableData.filter((item: any) => item[column] >= value)
              return {
                lte: (column2: string, value2: any) => {
                  const filtered2 = filtered.filter((item: any) => item[column2] <= value2)
                  return {
                    then: async (resolve: any) => resolve({ data: filtered2, error: null }),
                  }
                },
              }
            },
            in: (column: string, values: any[]) => {
              const filtered = tableData.filter((item: any) => values.includes(item[column]))
              return {
                then: async (resolve: any) => resolve({ data: filtered, error: null }),
              }
            },
            order: (column: string, options: { ascending: boolean }) => {
              const sorted = [...tableData].sort((a: any, b: any) => {
                const aVal = a[column]
                const bVal = b[column]
                if (options.ascending) return aVal > bVal ? 1 : -1
                return aVal < bVal ? 1 : -1
              })
              return {
                then: async (resolve: any) => resolve({ data: sorted, error: null }),
              }
            },
            then: async (resolve: any) => resolve({ data: tableData, error: null }),
          }
        },
        insert: (data: any) => {
          const newItem = { ...data, id: Math.max(...tableData.map((i: any) => i.id), 0) + 1, created_at: mockServerTime }
          tableData.push(newItem)
          return {
            then: async (resolve: any) => resolve({ error: null }),
          }
        },
        update: (data: any) => {
          return {
            eq: (column: string, value: any) => {
              const index = tableData.findIndex((item: any) => item[column] === value)
              if (index >= 0) {
                tableData[index] = { ...tableData[index], ...data }
              }
              return {
                then: async (resolve: any) => resolve({ error: null }),
              }
            },
          }
        },
      }
    },
    rpc: async (functionName: string) => {
      if (functionName === 'get_server_time') {
        return { data: mockServerTime, error: null }
      }
      return { data: null, error: null }
    },
  }
}
