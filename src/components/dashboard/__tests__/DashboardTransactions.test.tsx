import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import DashboardTransactions, { type Payment } from '@/components/dashboard/DashboardTransactions'
import * as dashboardActions from '@/app/dashboard/actions'

const mockPayments: Payment[] = [
  {
    id: 1,
    created_at: '2026-10-31T01:00:00Z',
    type: 'GCash Cash-in',
    tran_id: 'TX100',
    date: '2026-10-31',
    time: '10:00:00',
    charge: 10,
    amount: 1000,
    device: 'CP1',
    created_by: 'creator@example.com',
    note: 'First note',
  },
  {
    id: 2,
    created_at: '2026-10-31T02:00:00Z',
    type: 'Maya Cash-out',
    tran_id: 'TX200',
    date: '2026-10-31',
    time: '11:00:00',
    charge: 5,
    amount: 500,
    device: 'CP2',
    created_by: 'other-creator@example.com',
    note: 'Second note',
  },
]

describe('DashboardTransactions Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders transactions list and calculated totals', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='agent@example.com'
      />
    )

    expect(screen.getAllByText('GCash Cash-in').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Maya Cash-out').length).toBeGreaterThan(0)
    expect(screen.getByText('TX100')).toBeInTheDocument()
    expect(screen.getByText('TX200')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Payment date' })).toBeInTheDocument()
    expect(screen.getByLabelText('Sort by')).not.toHaveTextContent('Payment date')

    // Transaction count
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('shows an edit page link only to balance managers', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='admin@example.com'
        canManageBalances
        canEditAnyTransactions
      />
    )

    expect(screen.getByRole('link', { name: 'Edit transaction TX100' })).toHaveAttribute('href', '/dashboard/transactions/1/edit?date=2026-10-31')

    fireEvent.click(screen.getByRole('button', { name: /card view/i }))
    expect(screen.getByRole('link', { name: 'Update transaction TX100' })).toHaveAttribute('href', '/dashboard/transactions/1/edit?date=2026-10-31')
  })

  it('lets moderators edit only transactions dated today or yesterday', () => {
    const datedPayments = [
      { ...mockPayments[0], date: '2026-11-14' },
      { ...mockPayments[1], date: '2026-11-13' },
      { ...mockPayments[0], id: 3, tran_id: 'TXOLD', date: '2026-11-12' },
    ]

    render(
      <DashboardTransactions
        transactions={datedPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-11-14'
        userEmail='moderator@example.com'
        canManageBalances
        today='2026-11-14'
        yesterday='2026-11-13'
      />
    )

    expect(screen.getByRole('link', { name: 'Edit transaction TX100' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit transaction TX200' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit transaction TXOLD' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /card view/i }))
    expect(screen.getByRole('link', { name: 'Update transaction TX100' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Update transaction TX200' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Update transaction TXOLD' })).not.toBeInTheDocument()
  })

  it('does not show edit controls to standard users', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='user@example.com'
      />
    )

    expect(screen.queryByRole('link', { name: /edit transaction/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /card view/i }))
    expect(screen.queryByRole('link', { name: /update transaction/i })).not.toBeInTheDocument()
  })

  it('shows creator identity before created time for balance managers in table view only', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='admin@example.com'
        canManageBalances
      />
    )

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers.indexOf('Created by')).toBe(headers.indexOf('Created date/time') - 1)
    expect(screen.getAllByText('creator@example.com')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Card view' }))
    expect(screen.queryByRole('columnheader', { name: 'Created by' })).not.toBeInTheDocument()
  })

  it('hides creator identity from users without balance management access', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='user@example.com'
      />
    )

    expect(screen.queryByRole('columnheader', { name: 'Created by' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Created by')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Sort by')).not.toHaveTextContent('Created by')
  })

  it('filters and sorts by creator for balance managers', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='admin@example.com'
        canManageBalances
      />
    )

    const creatorFilter = screen.getByLabelText('Created by')
    expect(within(creatorFilter).getByRole('option', { name: 'creator@example.com' })).toBeInTheDocument()
    fireEvent.change(creatorFilter, { target: { value: 'creator@example.com' } })
    expect(screen.getByText('TX100')).toBeInTheDocument()
    expect(screen.queryByText('TX200')).not.toBeInTheDocument()

    fireEvent.change(creatorFilter, { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'created_by' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sort ascending' }))
    const transactionIds = screen.getAllByRole('row').slice(1).map((row) => row.textContent)
    expect(transactionIds[0]).toContain('creator@example.com')
    expect(transactionIds[1]).toContain('other-creator@example.com')
  })

  it('renders empty transactions state message when list is empty', () => {
    render(
      <DashboardTransactions
        transactions={[]}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='agent@example.com'
      />
    )

    expect(screen.getByText(/no transactions recorded on this date/i)).toBeInTheDocument()
  })

  it('renders error alert when hasError is true', () => {
    render(
      <DashboardTransactions
        transactions={[]}
        hasError={true}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='agent@example.com'
      />
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/transactions could not be loaded/i)).toBeInTheDocument()
  })

  it('shows skeleton loading state during asynchronous date changes', async () => {
    type TransactionsResult = Awaited<ReturnType<typeof dashboardActions.getTransactionsForDate>>
    let resolveAction!: (val: TransactionsResult) => void
    const actionPromise = new Promise<TransactionsResult>((resolve) => {
      resolveAction = resolve
    })

    vi.spyOn(dashboardActions, 'getTransactionsForDate').mockReturnValue(actionPromise)

    const { container } = render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='agent@example.com'
      />
    )

    const dateInput = container.querySelector('#dashboard-date') as HTMLInputElement
    expect(dateInput).toBeInTheDocument()

    fireEvent.change(dateInput, { target: { value: '2026-10-30' } })

    // During async transition, verify skeleton blocks are displayed
    expect(container.querySelectorAll('.dashboard-skeleton-block').length).toBeGreaterThan(0)
    expect(container.querySelector('.transactions-loading-skeleton')).toBeInTheDocument()

    // Verify no spinners exist
    expect(container.querySelector('.spinner')).not.toBeInTheDocument()

    // Resolve async call
    resolveAction!({
      transactions: [],
      hasError: false,
    })

    await waitFor(() => {
      expect(container.querySelector('.transactions-loading-skeleton')).not.toBeInTheDocument()
    })
  })

  it('switches between table and cards view modes', () => {
    render(
      <DashboardTransactions
        transactions={mockPayments}
        hasError={false}
        timeZone='Asia/Manila'
        selectedDate='2026-10-31'
        userEmail='agent@example.com'
      />
    )

    // Switch to Card view
    const cardViewButton = screen.getByRole('button', { name: /card view/i })
    fireEvent.click(cardViewButton)
    expect(screen.getAllByRole('article').length).toBe(mockPayments.length)

    // Switch back to Table view
    const tableViewButton = screen.getByRole('button', { name: /table view/i })
    fireEvent.click(tableViewButton)
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('filters by type and device and opens the payment type summary', () => {
    render(<DashboardTransactions transactions={mockPayments} hasError={false} timeZone='Asia/Manila' selectedDate='2026-10-31' userEmail='' />)

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'GCash Cash-in' } })
    fireEvent.change(screen.getByLabelText('Device'), { target: { value: 'CP1' } })
    expect(screen.getByText('1', { selector: '.dashboard-count span' })).toBeInTheDocument()
    expect(screen.getByText('TX100')).toBeInTheDocument()
    expect(screen.queryByText('TX200')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /summary by payment type/i }))
    expect(screen.getByRole('heading', { name: 'Totals by payment type' })).toBeInTheDocument()
    expect(screen.getAllByText('GCash Cash-in').length).toBeGreaterThan(0)

    // Mobile cards also render the payment type
    const cardList = screen.getByRole('list', { name: 'Payment type subtotals' })
    expect(within(cardList).getAllByText('GCash Cash-in').length).toBeGreaterThan(0)
    const cards = within(cardList).getAllByRole('listitem')
    expect(cards.length).toBeGreaterThan(0)
    // Each card has dt/dd for Transactions, Amount, Charges
    expect(within(cards[0]).getByText('Transactions')).toBeInTheDocument()
    expect(within(cards[0]).getByText('Amount')).toBeInTheDocument()
    expect(within(cards[0]).getByText('Charges')).toBeInTheDocument()
  })

  it('shows the consolidated total and its formula in the payment summary', () => {
    render(<DashboardTransactions transactions={mockPayments} hasError={false} timeZone='Asia/Manila' selectedDate='2026-10-31' userEmail='' />)

    fireEvent.click(screen.getByRole('button', { name: /summary by payment type/i }))

    const total = screen.getByLabelText('Summary total')
    expect(within(total).getByText('Total')).toBeInTheDocument()
    expect(within(total).getByText('₱515.00')).toBeInTheDocument()
    expect(within(total).getByText('Formula: Cash-in and load + charges − cash-out')).toBeInTheDocument()
    expect(within(total).getByText('₱1,000.00 + ₱15.00 − ₱500.00')).toBeInTheDocument()
  })

  it('copies the consolidated total without currency symbols or grouping commas', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    render(<DashboardTransactions transactions={mockPayments} hasError={false} timeZone='Asia/Manila' selectedDate='2026-10-31' userEmail='' />)
    fireEvent.click(screen.getByRole('button', { name: /summary by payment type/i }))
    fireEvent.click(screen.getByRole('button', { name: /copy total amount/i }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('515.00'))
    expect(screen.getByRole('status')).toHaveTextContent('Total amount copied.')
  })

  it('shows filter-specific empty state and supports card view', () => {
    render(<DashboardTransactions transactions={mockPayments} hasError={false} timeZone='Asia/Manila' selectedDate='2026-10-31' userEmail='' />)

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'GCash Cash-in' } })
    fireEvent.change(screen.getByLabelText('Device'), { target: { value: 'CP2' } })
    expect(screen.getByText(/no transactions match these filters/i)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Device'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Card view' }))
    expect(screen.getAllByRole('article')).toHaveLength(mockPayments.length)
  })

  it('shows an error when an asynchronous date request rejects', async () => {
    vi.spyOn(dashboardActions, 'getTransactionsForDate').mockRejectedValue(new Error('network error'))
    const { container } = render(<DashboardTransactions transactions={mockPayments} hasError={false} timeZone='Asia/Manila' selectedDate='2026-10-31' userEmail='' />)

    fireEvent.change(container.querySelector('#dashboard-date') as HTMLInputElement, { target: { value: '2026-10-30' } })

    expect(await screen.findByRole('alert')).toHaveTextContent(/transactions could not be loaded/i)
  })

  it('filters by consolidated payment type and groups subtypes together', () => {
    const extendedPayments: Payment[] = [
      ...mockPayments,
      {
        id: 3,
        created_at: '2026-10-31T03:00:00Z',
        type: 'GCash Cash-out',
        tran_id: 'TX101',
        date: '2026-10-31',
        time: '12:00:00',
        charge: 5,
        amount: 500,
        device: 'CP1',
        created_by: 'creator@example.com',
        note: null,
      },
      {
        id: 4,
        created_at: '2026-10-31T04:00:00Z',
        type: 'GCash Load',
        tran_id: null,
        date: '2026-10-31',
        time: '13:00:00',
        charge: 0,
        amount: 100,
        device: 'CP1',
        created_by: 'creator@example.com',
        note: null,
      },
    ]

    render(<DashboardTransactions transactions={extendedPayments} hasError={false} timeZone='Asia/Manila' selectedDate='2026-10-31' userEmail='' />)

    // Verify consolidated and specific optgroups exist in Type select
    const typeSelect = screen.getByLabelText('Type') as HTMLSelectElement
    const consolidatedGroup = typeSelect.querySelector('optgroup[label="Consolidated types"]')
    const specificGroup = typeSelect.querySelector('optgroup[label="Specific types"]')
    expect(consolidatedGroup).toBeInTheDocument()
    expect(specificGroup).toBeInTheDocument()

    // Filter by consolidated GCash
    fireEvent.change(typeSelect, { target: { value: 'GCash' } })

    // Count should be 3 (GCash Cash-in, GCash Cash-out, GCash Load)
    expect(screen.getByText('3', { selector: '.dashboard-count span' })).toBeInTheDocument()
    expect(screen.getByText('TX100')).toBeInTheDocument()
    expect(screen.getByText('TX101')).toBeInTheDocument()
    expect(screen.queryByText('TX200')).not.toBeInTheDocument()

    // Filter by consolidated Maya
    fireEvent.change(typeSelect, { target: { value: 'Maya' } })
    expect(screen.getByText('1', { selector: '.dashboard-count span' })).toBeInTheDocument()
    expect(screen.getByText('TX200')).toBeInTheDocument()
    expect(screen.queryByText('TX100')).not.toBeInTheDocument()

    // Filter by specific GCash Cash-in
    fireEvent.change(typeSelect, { target: { value: 'GCash Cash-in' } })
    expect(screen.getByText('1', { selector: '.dashboard-count span' })).toBeInTheDocument()
    expect(screen.getByText('TX100')).toBeInTheDocument()
    expect(screen.queryByText('TX101')).not.toBeInTheDocument()
  })
})
