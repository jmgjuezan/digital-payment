import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import UpdatePasswordForm from '@/components/auth/UpdatePasswordForm'

const { mockPush, mockRefresh, mockUpdateUser, mockSignOut } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
  mockUpdateUser: vi.fn(),
  mockSignOut: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockPush, push: mockPush, refresh: mockRefresh }) }))
vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({
    auth: { updateUser: mockUpdateUser, signOut: mockSignOut },
  })),
}))

describe('UpdatePasswordForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUpdateUser.mockResolvedValue({ error: null })
    mockSignOut.mockResolvedValue({ error: null })
  })

  it('updates the password, signs out, and returns to login', async () => {
    render(<UpdatePasswordForm supabaseUrl='https://example.supabase.co' supabasePublishableKey='publishable-key' />)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'long-new-password-123' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'long-new-password-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

    await waitFor(() => expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'long-new-password-123' }))
    expect(mockSignOut).toHaveBeenCalledOnce()
    expect(mockPush).toHaveBeenCalledWith('/login?password-updated=true')
  })

  it('rejects mismatched passwords without sending an update', async () => {
    render(<UpdatePasswordForm supabaseUrl='https://example.supabase.co' supabasePublishableKey='publishable-key' />)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'long-new-password-123' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'different-password-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The passwords do not match.')
    expect(mockUpdateUser).not.toHaveBeenCalled()
  })

  it('rejects passwords shorter than 12 characters', async () => {
    render(<UpdatePasswordForm supabaseUrl='https://example.supabase.co' supabasePublishableKey='publishable-key' />)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'short-pass' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'short-pass' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Use at least 12 characters for your new password.')
    expect(mockUpdateUser).not.toHaveBeenCalled()
  })

  it('explains when password reset is not configured', async () => {
    render(<UpdatePasswordForm />)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'long-new-password-123' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'long-new-password-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Password reset is not configured.')
    expect(mockUpdateUser).not.toHaveBeenCalled()
  })

  it('shows a recovery error when the password update fails', async () => {
    mockUpdateUser.mockResolvedValue({ error: new Error('expired') })
    render(<UpdatePasswordForm supabaseUrl='https://example.supabase.co' supabasePublishableKey='publishable-key' />)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'long-new-password-123' } })
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'long-new-password-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the password. Request a new reset link and try again.')
    expect(mockSignOut).not.toHaveBeenCalled()
  })
})
