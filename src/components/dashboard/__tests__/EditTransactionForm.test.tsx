import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import EditTransactionForm from '@/components/dashboard/EditTransactionForm'
import type { Payment } from '@/components/dashboard/DashboardTransactions'
import { updatePayment } from '@/app/dashboard/actions'

const { mockRouterPush } = vi.hoisted(() => ({ mockRouterPush: vi.fn() }))

vi.mock('@/app/dashboard/actions', () => ({ updatePayment: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mockRouterPush, refresh: vi.fn() }) }))

const payment: Payment = {
  id: 21,
  created_at: '2026-11-02T03:30:00Z',
  type: 'GCash Cash-in',
  tran_id: '1234',
  date: '2026-11-02',
  time: '10:30:00',
  charge: 5,
  amount: 500,
  device: 'CP1',
  created_by: 'user@example.com',
  note: null,
}

describe('EditTransactionForm', () => {
  it('uses searchable payment type and device comboboxes', () => {
    render(<EditTransactionForm payment={payment} />)

    expect(screen.getByRole('combobox', { name: /payment type/i })).toHaveValue('GCash Cash-in')
    expect(screen.getByRole('combobox', { name: /device/i })).toHaveValue('CP1')

    const deviceInput = screen.getByRole('combobox', { name: /device/i })
    fireEvent.change(deviceInput, { target: { value: '' } })
    fireEvent.focus(deviceInput)
    expect(screen.getByRole('option', { name: 'CP1' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'ME' })).toBeInTheDocument()
  })

  it('shows required markers for required fields', () => {
    render(<EditTransactionForm payment={payment} />)

    expect(screen.getByText('Payment type').parentElement).toHaveTextContent('*')
    expect(screen.getByText('Device').parentElement).toHaveTextContent('*')
    expect(screen.getByText('Payment date').parentElement).toHaveTextContent('*')
    expect(screen.getByText('Payment time').parentElement).toHaveTextContent('*')
    expect(screen.getByText('Amount').parentElement).toHaveTextContent('*')
    expect(screen.getByText('Charge').parentElement).toHaveTextContent('*')
    expect(screen.getByText('Transaction ID').parentElement).toHaveTextContent('*')
  })

  it('limits moderator edit dates to yesterday through today', () => {
    render(<EditTransactionForm payment={payment} minimumDate='2026-11-01' today='2026-11-02' />)

    expect(screen.getByLabelText(/Payment date/)).toHaveAttribute('min', '2026-11-01')
    expect(screen.getByLabelText(/Payment date/)).toHaveAttribute('max', '2026-11-02')
  })

  it('uses the same placeholders as Add transaction', () => {
    render(<EditTransactionForm payment={payment} />)

    expect(screen.getByRole('combobox', { name: /payment type/i })).toHaveAttribute('placeholder', 'Search payment type')
    expect(screen.getByRole('combobox', { name: /device/i })).toHaveAttribute('placeholder', 'Search device')
    expect(screen.getByRole('spinbutton', { name: /amount/i })).toHaveAttribute('placeholder', '0.00')
    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveAttribute('placeholder', '0.00')
    expect(screen.getByRole('textbox', { name: /transaction id/i })).toHaveAttribute('placeholder', 'Required, up to 4 characters')
    expect(screen.getByLabelText('Note')).toHaveAttribute('placeholder', 'Add a note (optional)')
  })

  it('makes transaction ID optional when a Load payment type is selected', () => {
    render(<EditTransactionForm payment={payment} />)

    fireEvent.change(screen.getByRole('combobox', { name: /payment type/i }), { target: { value: 'GCash Load' } })

    expect(screen.getByLabelText('Transaction ID')).not.toBeRequired()
    expect(screen.getByText('Transaction ID').parentElement).not.toHaveTextContent('*')
  })

  it('recalculates the charge when the amount changes', () => {
    render(<EditTransactionForm payment={payment} />)

    fireEvent.change(screen.getByRole('spinbutton', { name: /amount/i }), { target: { value: '1000' } })

    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveValue(10)
  })

  it('clears the charge when the amount is cleared', () => {
    render(<EditTransactionForm payment={payment} />)
    fireEvent.change(screen.getByRole('spinbutton', { name: /amount/i }), { target: { value: '' } })

    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveValue(null)
  })

  it('recalculates the charge when the payment type changes and keeps it editable', () => {
    render(<EditTransactionForm payment={payment} />)

    fireEvent.change(screen.getByRole('spinbutton', { name: /amount/i }), { target: { value: '1000' } })
    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveValue(10)

    const typeInput = screen.getByRole('combobox', { name: /payment type/i })
    fireEvent.change(typeInput, { target: { value: 'BPI Cash-in' } })
    fireEvent.click(screen.getByRole('option', { name: 'BPI Cash-in' }))
    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveValue(5)

    fireEvent.change(screen.getByRole('spinbutton', { name: /charge/i }), { target: { value: '12' } })
    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveValue(12)
  })

  it('supports keyboard selection, wrapping, and escape in both comboboxes', () => {
    const { container } = render(<EditTransactionForm payment={payment} />)
    const typeInput = screen.getByRole('combobox', { name: /payment type/i })
    fireEvent.change(typeInput, { target: { value: '' } })
    fireEvent.focus(typeInput)
    fireEvent.keyDown(typeInput, { key: 'ArrowDown' })
    expect(container.querySelector('#edit-type-option-0')).toHaveClass('is-active')
    fireEvent.keyDown(typeInput, { key: 'Enter' })
    expect(container.querySelector('input[name="type"]')).toHaveValue('AllBank Cash-out')

    const deviceInput = screen.getByRole('combobox', { name: /device/i })
    fireEvent.change(deviceInput, { target: { value: '' } })
    fireEvent.focus(deviceInput)
    fireEvent.keyDown(deviceInput, { key: 'ArrowUp' })
    expect(container.querySelector('#edit-device-option-8')).toHaveClass('is-active')
    fireEvent.keyDown(deviceInput, { key: 'ArrowDown' })
    fireEvent.keyDown(deviceInput, { key: 'Enter' })
    expect(deviceInput).toHaveValue('CP1')

    fireEvent.focus(typeInput)
    fireEvent.keyDown(typeInput, { key: 'Escape' })
    expect(screen.queryByRole('listbox', { name: 'Payment type options' })).not.toBeInTheDocument()
  })

  it('prevents combobox options from taking focus on mouse down', () => {
    render(<EditTransactionForm payment={payment} />)
    const typeInput = screen.getByRole('combobox', { name: /payment type/i })
    fireEvent.focus(typeInput)
    const typeOption = screen.getByRole('option', { name: 'GCash Cash-in' })
    const typeMouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    typeOption.dispatchEvent(typeMouseDown)
    expect(typeMouseDown.defaultPrevented).toBe(true)

    const deviceInput = screen.getByRole('combobox', { name: /device/i })
    fireEvent.change(deviceInput, { target: { value: '' } })
    fireEvent.focus(deviceInput)
    const deviceOption = screen.getByRole('option', { name: 'CP1' })
    const deviceMouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    deviceOption.dispatchEvent(deviceMouseDown)
    expect(deviceMouseDown.defaultPrevented).toBe(true)
  })

  it('clears the charge when a Load payment type is selected', () => {
    render(<EditTransactionForm payment={payment} />)

    const typeInput = screen.getByRole('combobox', { name: /payment type/i })
    fireEvent.change(typeInput, { target: { value: 'GCash Load' } })
    fireEvent.click(screen.getByRole('option', { name: 'GCash Load' }))

    expect(screen.getByRole('spinbutton', { name: /charge/i })).toHaveValue(null)
  })

  it('passes the return date to the update action and navigates to it after saving', async () => {
    vi.mocked(updatePayment).mockResolvedValue({ success: true, redirectTo: '/dashboard?date=2026-11-01' })
    mockRouterPush.mockClear()

    render(<EditTransactionForm payment={payment} returnDate='2026-11-01' />)
    fireEvent.submit(screen.getByRole('combobox', { name: /payment type/i }).closest('form')!)

    await waitFor(() => {
      expect(updatePayment).toHaveBeenCalledWith(21, expect.any(FormData), '2026-11-01')
      expect(mockRouterPush).toHaveBeenCalledWith('/dashboard?date=2026-11-01')
    })
  })

  it('shows the saving dialog modal while updating and closes on error', async () => {
    let resolveUpdate!: (val: { error: string }) => void
    const updatePromise = new Promise<{ error: string }>((resolve) => {
      resolveUpdate = resolve
    })
    vi.mocked(updatePayment).mockReturnValue(updatePromise as unknown as ReturnType<typeof updatePayment>)

    render(<EditTransactionForm payment={payment} />)

    const dialog = screen.getByRole('dialog', { hidden: true })
    expect(dialog).not.toHaveAttribute('open')

    fireEvent.submit(screen.getByRole('combobox', { name: /payment type/i }).closest('form')!)

    // Dialog should now be open
    expect(dialog).toHaveAttribute('open')
    expect(screen.getByRole('heading', { name: 'Saving transaction' })).toBeInTheDocument()
    expect(screen.getByText('Please wait while the transaction is saved.')).toBeInTheDocument()

    // Resolve with an error
    resolveUpdate({ error: 'Update failed' })

    await waitFor(() => {
      expect(dialog).not.toHaveAttribute('open')
      expect(screen.getByRole('alert')).toHaveTextContent('Update failed')
    })
  })

  it('shows an error if the update action rejects', async () => {
    vi.mocked(updatePayment).mockRejectedValue(new Error('network failed'))
    render(<EditTransactionForm payment={payment} />)
    fireEvent.submit(screen.getByRole('combobox', { name: /payment type/i }).closest('form')!)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the transaction. Try again.')
  })

  it('prevents cancelling the saving dialog while the update is pending', async () => {
    let resolveUpdate!: (result: { error: string }) => void
    const updatePromise = new Promise<{ error: string }>((resolve) => {
      resolveUpdate = resolve
    })
    vi.mocked(updatePayment).mockReturnValue(updatePromise as unknown as ReturnType<typeof updatePayment>)
    render(<EditTransactionForm payment={payment} />)
    fireEvent.submit(screen.getByRole('combobox', { name: /payment type/i }).closest('form')!)

    const dialog = screen.getByRole('dialog', { hidden: true })
    await waitFor(() => expect(dialog).toHaveAttribute('open'))
    const cancelEvent = new Event('cancel', { cancelable: true })
    dialog.dispatchEvent(cancelEvent)
    expect(cancelEvent.defaultPrevented).toBe(true)

    resolveUpdate({ error: 'Update cancelled' })
    await waitFor(() => expect(dialog).not.toHaveAttribute('open'))
  })
})
