'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { createPayment, type CreatePaymentState } from '@/app/transactions/new/actions'
import { calculatePaymentCharge } from '@/lib/payment-charge'
import { getPaymentTypesForDevice } from '@/lib/payment-options'
import { getTimeInPaymentTimeZone, getTodayInPaymentTimeZone, getYesterdayInPaymentTimeZone } from '@/lib/server-time'

const initialState: CreatePaymentState = {}

export default function NewTransactionForm({ initialServerTime }: { initialServerTime: string | Promise<string> }) {
  const [state, action, pending] = useActionState(createPayment, initialState)
  const [paymentType, setPaymentType] = useState('')
  const [paymentTypeQuery, setPaymentTypeQuery] = useState('')
  const [paymentTypeMenuOpen, setPaymentTypeMenuOpen] = useState(false)
  const [activePaymentTypeIndex, setActivePaymentTypeIndex] = useState(-1)
  const [paymentTypeSelectionError, setPaymentTypeSelectionError] = useState(false)
  const [device, setDevice] = useState('')
  const [deviceQuery, setDeviceQuery] = useState('')
  const [deviceMenuOpen, setDeviceMenuOpen] = useState(false)
  const [activeDeviceIndex, setActiveDeviceIndex] = useState(-1)
  const isPromise = typeof (initialServerTime as unknown as Promise<string>)?.then === 'function'
  const syncDate = !isPromise && initialServerTime ? new Date(initialServerTime as string) : null
  const syncToday = syncDate ? getTodayInPaymentTimeZone(syncDate) : ''
  const syncYesterday = syncDate ? getYesterdayInPaymentTimeZone(syncDate) : ''
  const syncCurrentPaymentTime = syncDate ? getTimeInPaymentTimeZone(syncDate) : ''

  const [deviceSelectionError, setDeviceSelectionError] = useState(false)
  const [isServerTimeLoaded, setIsServerTimeLoaded] = useState(!isPromise)
  const [today, setToday] = useState(syncToday)
  const [yesterday, setYesterday] = useState(syncYesterday)
  const [currentPaymentTime, setCurrentPaymentTime] = useState(syncCurrentPaymentTime)
  const [paymentDate, setPaymentDate] = useState(syncToday)
  const [paymentTime, setPaymentTime] = useState(syncCurrentPaymentTime)
  const [amount, setAmount] = useState('')
  const [charge, setCharge] = useState('')
  const [transactionId, setTransactionId] = useState('')
  const [note, setNote] = useState('')
  const [dismissedErrorState, setDismissedErrorState] = useState<CreatePaymentState | null>(null)
  const [showChargeHelp, setShowChargeHelp] = useState(false)
  const chargeHelpButtonRef = useRef<HTMLButtonElement>(null)
  const chargeHelpTooltipRef = useRef<HTMLSpanElement>(null)
  const formErrorRef = useRef<HTMLParagraphElement>(null)
  const transactionIdRequired = Boolean(paymentType) && !paymentType.endsWith('Load')
  const savingDialogRef = useRef<HTMLDialogElement>(null)
  const paymentTypeInputRef = useRef<HTMLInputElement>(null)
  const deviceInputRef = useRef<HTMLInputElement>(null)
  const deviceOptions = [...Array.from({ length: 8 }, (_, index) => `CP${index + 1}`), 'ME']
  const availablePaymentTypes = device ? getPaymentTypesForDevice(device) : []
  const filteredPaymentTypes = availablePaymentTypes.filter((option) =>
    option.toLowerCase().includes(paymentTypeQuery.trim().toLowerCase()),
  )
  const filteredDevices = deviceOptions.filter((option) =>
    option.toLowerCase().includes(deviceQuery.trim().toLowerCase()),
  )

  useEffect(() => {
    let active = true
    if (isPromise) {
      void Promise.resolve(initialServerTime).then((time) => {
        if (!active || !time) return
        const serverDate = new Date(time)
        const resolvedToday = getTodayInPaymentTimeZone(serverDate)
        const resolvedYesterday = getYesterdayInPaymentTimeZone(serverDate)
        const resolvedTime = getTimeInPaymentTimeZone(serverDate)

        setToday(resolvedToday)
        setYesterday(resolvedYesterday)
        setCurrentPaymentTime(resolvedTime)
        setPaymentDate((current) => current || resolvedToday)
        setPaymentTime((current) => current || resolvedTime)
        setIsServerTimeLoaded(true)
      })
    }

    return () => {
      active = false
    }
  }, [initialServerTime, isPromise])

  useEffect(() => {
    const dialog = savingDialogRef.current
    if (!dialog) return

    if (pending && !dialog.open) dialog.showModal()
    if (!pending && dialog.open) dialog.close()
  }, [pending])

  useEffect(() => {
    if (!state.error || dismissedErrorState === state) return

    formErrorRef.current?.focus()
    formErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [state, dismissedErrorState])

  useEffect(() => {
    if (!showChargeHelp) return

    function closeChargeHelpOnOutsidePress(event: PointerEvent) {
      const target = event.target as Node
      const clickedButton = chargeHelpButtonRef.current?.contains(target)
      const clickedTooltip = chargeHelpTooltipRef.current?.contains(target)
      if (!clickedButton && !clickedTooltip) setShowChargeHelp(false)
    }

    document.addEventListener('pointerdown', closeChargeHelpOnOutsidePress)
    document.addEventListener('click', closeChargeHelpOnOutsidePress, true)
    return () => {
      document.removeEventListener('pointerdown', closeChargeHelpOnOutsidePress)
      document.removeEventListener('click', closeChargeHelpOnOutsidePress, true)
    }
  }, [showChargeHelp])

  function preventNegativeAmount(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === '-' || event.key === 'Subtract') event.preventDefault()
  }

  function clampAmountToZero(event: React.ChangeEvent<HTMLInputElement>) {
    if (Number(event.currentTarget.value) < 0) event.currentTarget.value = '0'
  }

  function selectPaymentType(nextType: string) {
    setPaymentType(nextType)
    setPaymentTypeQuery(nextType)
    setPaymentTypeMenuOpen(false)
    setActivePaymentTypeIndex(-1)
    setPaymentTypeSelectionError(false)

    if (!amount || nextType.endsWith('Load')) {
      setCharge('')
      return
    }

    const calculatedCharge = calculatePaymentCharge(nextType, Number(amount))
    setCharge(calculatedCharge > 0 ? calculatedCharge.toFixed(2) : '')
  }

  function clearPaymentType() {
    setPaymentType('')
    setPaymentTypeQuery('')
    setCharge('')
    setActivePaymentTypeIndex(-1)
  }

  function handlePaymentTypeBlur() {
    setPaymentTypeMenuOpen(false)
    setActivePaymentTypeIndex(-1)

    const matchingType = availablePaymentTypes.find(
      (option) => option.toLowerCase() === paymentTypeQuery.trim().toLowerCase(),
    )
    if (matchingType) {
      selectPaymentType(matchingType)
    } else {
      clearPaymentType()
    }
  }

  function handlePaymentTypeKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setPaymentTypeMenuOpen(true)
      setActivePaymentTypeIndex((index) => filteredPaymentTypes.length ? (index < 0 ? 0 : (index + 1) % filteredPaymentTypes.length) : -1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setPaymentTypeMenuOpen(true)
      setActivePaymentTypeIndex((index) => filteredPaymentTypes.length ? (index <= 0 ? filteredPaymentTypes.length - 1 : index - 1) : -1)
    } else if (event.key === 'Enter') {
      if (paymentTypeMenuOpen && filteredPaymentTypes.length > 0) {
        event.preventDefault()
        const selectedIndex = filteredPaymentTypes.findIndex((option) => option === paymentType)
        const optionIndex = activePaymentTypeIndex >= 0 ? activePaymentTypeIndex : selectedIndex >= 0 ? selectedIndex : 0
        selectPaymentType(filteredPaymentTypes[optionIndex])
      } else {
        const matchingType = availablePaymentTypes.find(
          (option) => option.toLowerCase() === paymentTypeQuery.trim().toLowerCase(),
        )
        if (matchingType) {
          event.preventDefault()
          selectPaymentType(matchingType)
        } else if (paymentTypeQuery.trim() !== '') {
          event.preventDefault()
          clearPaymentType()
          setPaymentTypeMenuOpen(false)
        }
      }
    } else if (event.key === 'Escape') {
      setPaymentTypeMenuOpen(false)
      setActivePaymentTypeIndex(-1)
      const matchingType = availablePaymentTypes.find(
        (option) => option.toLowerCase() === paymentTypeQuery.trim().toLowerCase(),
      )
      if (!matchingType) {
        clearPaymentType()
      }
    }
  }

  function selectDevice(nextDevice: string) {
    setDevice(nextDevice)
    setDeviceQuery(nextDevice)
    setDeviceMenuOpen(false)
    setActiveDeviceIndex(-1)
    setDeviceSelectionError(false)

    // Clear payment type if it's not available for the new device
    const availableTypes = getPaymentTypesForDevice(nextDevice)
    if (paymentType && !availableTypes.includes(paymentType)) {
      setPaymentType('')
      setPaymentTypeQuery('')
      setCharge('')
    }

    // Auto-select payment type if there's only one option
    if (availableTypes.length === 1) {
      selectPaymentType(availableTypes[0])
    }
  }

  function clearDevice() {
    setDevice('')
    setDeviceQuery('')
    setActiveDeviceIndex(-1)
    if (paymentType) {
      setPaymentType('')
      setPaymentTypeQuery('')
      setCharge('')
    }
  }

  function handleDeviceBlur() {
    setDeviceMenuOpen(false)
    setActiveDeviceIndex(-1)

    const matchingDevice = deviceOptions.find(
      (option) => option.toLowerCase() === deviceQuery.trim().toLowerCase(),
    )
    if (matchingDevice) {
      selectDevice(matchingDevice)
    } else {
      clearDevice()
    }
  }

  function handleDeviceKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setDeviceMenuOpen(true)
      setActiveDeviceIndex((index) => filteredDevices.length ? (index < 0 ? 0 : (index + 1) % filteredDevices.length) : -1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setDeviceMenuOpen(true)
      setActiveDeviceIndex((index) => filteredDevices.length ? (index <= 0 ? filteredDevices.length - 1 : index - 1) : -1)
    } else if (event.key === 'Enter') {
      if (deviceMenuOpen && filteredDevices.length > 0) {
        event.preventDefault()
        const selectedIndex = filteredDevices.indexOf(device)
        const optionIndex = activeDeviceIndex >= 0 ? activeDeviceIndex : selectedIndex >= 0 ? selectedIndex : 0
        selectDevice(filteredDevices[optionIndex])
      } else {
        const matchingDevice = deviceOptions.find(
          (option) => option.toLowerCase() === deviceQuery.trim().toLowerCase(),
        )
        if (matchingDevice) {
          event.preventDefault()
          selectDevice(matchingDevice)
        } else if (deviceQuery.trim() !== '') {
          event.preventDefault()
          clearDevice()
          setDeviceMenuOpen(false)
        }
      }
    } else if (event.key === 'Escape') {
      setDeviceMenuOpen(false)
      setActiveDeviceIndex(-1)
      const matchingDevice = deviceOptions.find(
        (option) => option.toLowerCase() === deviceQuery.trim().toLowerCase(),
      )
      if (!matchingDevice) {
        clearDevice()
      }
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    setDismissedErrorState(state)

    const matchingDevice = deviceOptions.find(
      (option) => option.toLowerCase() === deviceQuery.trim().toLowerCase(),
    )

    if (!matchingDevice) {
      clearDevice()
      event.preventDefault()
      setDeviceSelectionError(true)
      deviceInputRef.current?.focus()
      setDeviceMenuOpen(true)
    } else {
      const availableTypes = getPaymentTypesForDevice(matchingDevice)
      const matchingType = availableTypes.find(
        (option) => option.toLowerCase() === paymentTypeQuery.trim().toLowerCase(),
      )

      if (!matchingType) {
        clearPaymentType()
        event.preventDefault()
        setPaymentTypeSelectionError(true)
        paymentTypeInputRef.current?.focus()
        setPaymentTypeMenuOpen(true)
      }
    }
  }

  return (
    <>
    <form id='new-transaction-form' className='new-transaction-form' action={action} onSubmit={handleSubmit}>
      <div className='form-field'>
        <label htmlFor='device'>Device <span aria-hidden='true'>*</span></label>
        <div className='payment-type-combobox'>
          <input
            id='device'
            ref={deviceInputRef}
            tabIndex={3}
            type='text'
            role='combobox'
            aria-autocomplete='list'
            aria-required='true'
            aria-expanded={deviceMenuOpen}
            aria-controls='device-options'
            aria-activedescendant={deviceMenuOpen && activeDeviceIndex >= 0 ? `device-option-${activeDeviceIndex}` : undefined}
            aria-describedby={deviceSelectionError ? 'device-selection-error' : undefined}
            autoComplete='off'
            autoFocus
            placeholder='Search device'
            required
            value={deviceQuery}
            onFocus={() => setDeviceMenuOpen(true)}
            onBlur={handleDeviceBlur}
            onKeyDown={handleDeviceKeyDown}
            onChange={(event) => {
              setDeviceQuery(event.target.value)
              setDevice('')
              setDeviceSelectionError(false)
              setDeviceMenuOpen(true)
              setActiveDeviceIndex(-1)
            }}
          />
          <input type='hidden' name='device' value={device} />
          {deviceMenuOpen && (
            <ul className='payment-type-options' id='device-options' role='listbox' aria-label='Device options'>
              {filteredDevices.map((option, index) => (
                <li
                  className={index === activeDeviceIndex ? 'payment-type-option is-active' : 'payment-type-option'}
                  id={`device-option-${index}`}
                  key={option}
                  role='option'
                  aria-selected={device === option}
                  onMouseEnter={() => setActiveDeviceIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectDevice(option)}
                >
                  {option}
                </li>
              ))}
              {filteredDevices.length === 0 && (
                <li className='payment-type-no-options' role='option' aria-selected={false} aria-disabled='true'>No matching devices</li>
              )}
            </ul>
          )}
        </div>
        {deviceSelectionError && <span className='transaction-form-error payment-type-inline-error' id='device-selection-error' role='alert'>Select a device from the list.</span>}
      </div>
      <div className='form-field'>
        <label htmlFor='type'>Payment type <span aria-hidden='true'>*</span></label>
        <div className='payment-type-combobox'>
        <input
          id='type'
          ref={paymentTypeInputRef}
          tabIndex={4}
          type='text'
          role='combobox'
          aria-autocomplete='list'
          aria-required='true'
          aria-expanded={paymentTypeMenuOpen}
          aria-controls='payment-type-options'
          aria-activedescendant={paymentTypeMenuOpen && activePaymentTypeIndex >= 0 ? `payment-type-option-${activePaymentTypeIndex}` : undefined}
          aria-describedby={paymentTypeSelectionError ? 'payment-type-error' : undefined}
          disabled={!device}
          required
          autoComplete='off'
          placeholder={device ? 'Search payment type' : 'Select a device first'}
          value={paymentTypeQuery}
          onFocus={() => setPaymentTypeMenuOpen(true)}
          onBlur={handlePaymentTypeBlur}
          onKeyDown={handlePaymentTypeKeyDown}
          onChange={(event) => {
            setPaymentTypeQuery(event.target.value)
            setPaymentType('')
            setCharge('')
            setPaymentTypeSelectionError(false)
            setPaymentTypeMenuOpen(true)
            setActivePaymentTypeIndex(-1)
          }}
        />
        <input type='hidden' name='type' value={paymentType} />
        {paymentTypeMenuOpen && (
          <ul className='payment-type-options' id='payment-type-options' role='listbox' aria-label='Payment type options'>
            {filteredPaymentTypes.length > 0 ? filteredPaymentTypes.map((option, index) => (
              <li
                className={index === activePaymentTypeIndex ? 'payment-type-option is-active' : 'payment-type-option'}
                id={`payment-type-option-${index}`}
                key={option}
                role='option'
                aria-selected={paymentType === option}
                onMouseEnter={() => setActivePaymentTypeIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectPaymentType(option)}
              >
                {option}
              </li>
            )) : (
              <li className='payment-type-no-options' role='option' aria-selected={false} aria-disabled='true'>No matching payment types</li>
            )}
          </ul>
        )}
        </div>
        {paymentTypeSelectionError && <span className='transaction-form-error payment-type-inline-error' id='payment-type-error' role='alert'>Select a payment type from the list.</span>}
      </div>
      <div className='form-field'>
        <label htmlFor='date'>Payment date <span aria-hidden='true'>*</span></label>
        <input
          id='date'
          name='date'
          type='date'
          tabIndex={11}
          min={yesterday || undefined}
          max={today || undefined}
          value={paymentDate}
          onChange={(event) => {
            const selectedDate = event.target.value
            const nextPaymentDate = selectedDate && yesterday && selectedDate < yesterday
              ? yesterday
              : selectedDate && today && selectedDate > today
                ? today
                : selectedDate
            setPaymentDate(nextPaymentDate)
            if (nextPaymentDate === today && currentPaymentTime && paymentTime > currentPaymentTime) {
              setPaymentTime(currentPaymentTime)
            }
          }}
          required
        />
      </div>
      <div className='form-field'>
        <label htmlFor='time'>Payment time <span aria-hidden='true'>*</span></label>
        <input
          id='time'
          name='time'
          type='time'
          tabIndex={5}
          max={paymentDate === today && currentPaymentTime ? currentPaymentTime : undefined}
          value={paymentTime}
          readOnly={!isServerTimeLoaded}
          onChange={(event) => {
            setPaymentTime(event.target.value)
          }}
          required
        />
      </div>
      <div className='form-field amount-charge-field'>
        <label htmlFor='amount'>Amount <span aria-hidden='true'>*</span></label>
        <div className='input-with-prefix'>
          <span aria-hidden='true'>₱</span>
          <input
            id='amount'
            name='amount'
            tabIndex={6}
            type='number'
            min='0.01'
            step='0.01'
            required
            value={amount}
            placeholder='0.00'
            onKeyDown={preventNegativeAmount}
            onChange={(event) => {
              clampAmountToZero(event)
              const nextAmount = event.currentTarget.value
              setAmount(nextAmount)
              if (!nextAmount) {
                setCharge('')
              } else if (paymentType && paymentType !== 'GCash Load') {
                const calculatedCharge = calculatePaymentCharge(paymentType, Number(nextAmount))
                setCharge(calculatedCharge > 0 ? calculatedCharge.toFixed(2) : '')
              }
            }}
          />
        </div>
        <span className='field-hint'>The actual amount in the GCash, Maya, or banking app</span>
      </div>
      <div className='form-field amount-charge-field'>
        <div className={showChargeHelp ? 'charge-help-container is-open' : 'charge-help-container'}>
          <div className='field-label-row'>
            <label htmlFor='charge'>Charge <span aria-hidden='true'>*</span></label>
            <button
              className='charge-help-button'
              ref={chargeHelpButtonRef}
              tabIndex={12}
              type='button'
              aria-label='Charges help'
              aria-expanded={showChargeHelp}
              aria-controls='charge-help-tooltip'
              aria-describedby={showChargeHelp ? 'charge-help-tooltip' : undefined}
              onClick={() => setShowChargeHelp((open) => !open)}
            >
              <CircleHelp size={16} aria-hidden='true' />
            </button>
          </div>
          {showChargeHelp && (
            <span className='charge-help-tooltip' id='charge-help-tooltip' role='tooltip' ref={chargeHelpTooltipRef}>
              GCash and Maya charges are ₱5 for every ₱500. Bank charges are ₱5 for every ₱1,000.
            </span>
          )}
        </div>
        <div className='input-with-prefix'>
          <span aria-hidden='true'>₱</span>
          <input
            id='charge'
            name='charge'
            tabIndex={8}
            type='number'
            min='0'
            step='0.01'
            required
            value={charge}
            placeholder='0.00'
            onKeyDown={preventNegativeAmount}
            onChange={(event) => {
              clampAmountToZero(event)
              setCharge(event.currentTarget.value)
            }}
            aria-describedby='charge-calculation'
          />
        </div>
        <span id='charge-calculation' className='field-hint'>Auto-calculated from payment type and amount; you can adjust it.</span>
      </div>
      <div className='form-field'>
        <label htmlFor='tran_id'>Transaction ID{transactionIdRequired && <span aria-hidden='true'> *</span>}</label>
        <input
          id='tran_id'
          name='tran_id'
          tabIndex={9}
          maxLength={4}
          placeholder={transactionIdRequired ? 'Required, up to 4 characters' : 'Optional, up to 4 characters'}
          required={transactionIdRequired}
          value={transactionId}
          onChange={(event) => setTransactionId(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          autoComplete='off'
        />
      </div>
      <div className='form-field form-field-wide'>
        <label htmlFor='note'>Note</label>
        <textarea id='note' name='note' tabIndex={10} maxLength={500} rows={3} placeholder='Add a note (optional)' value={note} onChange={(event) => setNote(event.target.value)} />
      </div>

      {state.error && dismissedErrorState !== state && <p className='transaction-form-error' role='alert' tabIndex={-1} ref={formErrorRef}>{state.error}</p>}
    </form>
    <div className='app-action-footer'>
      <div className='app-action-footer-inner'>
        <a className='set-balance-button' href='/dashboard'>Cancel</a>
        <button
          className='add-transaction-button'
          type='submit'
          form='new-transaction-form'
          disabled={pending}
        >
          {pending ? 'Saving…' : 'Save transaction'}
        </button>
      </div>
    </div>
    <dialog
      ref={savingDialogRef}
      className='form-saving-dialog'
      aria-labelledby='transaction-saving-title'
      onCancel={(event) => event.preventDefault()}
    >
      <span className='auth-loading-spinner' aria-hidden='true' />
      <h2 id='transaction-saving-title'>Saving transaction</h2>
      <p role='status'>Please wait while the transaction is saved.</p>
    </dialog>
    </>
  )
}
