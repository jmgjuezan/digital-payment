import { afterEach, describe, expect, it } from 'vitest'
import HomePage from '@/app/page'

describe('HomePage', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MOCK_MODE
  })

  it('redirects visitors to sign in', () => {
    expect(() => HomePage()).toThrow('NEXT_REDIRECT:/login')
  })

  it('redirects visitors to the dashboard in mock mode', () => {
    process.env.NEXT_PUBLIC_MOCK_MODE = 'true'

    expect(() => HomePage()).toThrow('NEXT_REDIRECT:/dashboard')
  })
})
