import { expect, test } from '@playwright/test'

function getYesterday(date: string) {
  const yesterday = new Date(`${date}T00:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  return yesterday.toISOString().slice(0, 10)
}

test('validates a later payment time on save while preserving date limits', async ({ page }) => {
  await page.goto('/transactions/new')

  const paymentDate = page.getByLabel('Payment date')
  const initialDate = await paymentDate.inputValue()
  await expect(paymentDate).toHaveAttribute('min', getYesterday(initialDate))
  await expect(paymentDate).toHaveAttribute('max', initialDate)

  const paymentTime = page.getByLabel('Payment time')
  await expect(paymentTime).not.toHaveAttribute('readonly')
  const [hours, minutes] = (await paymentTime.inputValue()).split(':').map(Number)
  const futureMinute = hours * 60 + minutes + 10
  test.skip(futureMinute >= 24 * 60, 'There is not enough time left today for this future-time check.')
  const futureTime = `${String(Math.floor(futureMinute / 60)).padStart(2, '0')}:${String(futureMinute % 60).padStart(2, '0')}`

  await paymentTime.fill(futureTime)

  const device = page.getByRole('combobox', { name: /device/i })
  await device.fill('CP1')
  await page.getByRole('option', { name: 'CP1' }).click()

  const paymentType = page.getByRole('combobox', { name: /payment type/i })
  await paymentType.fill('GCash Cash-in')
  await page.getByRole('option', { name: 'GCash Cash-in' }).click()

  await page.getByLabel(/amount/i).fill('500')
  await page.getByLabel(/transaction id/i).fill('E2E1')
  await page.getByRole('button', { name: 'Save transaction' }).click()

  await expect(page.getByRole('alert')).toContainText('Payment time cannot be later than the current time.')
})

test('requires a transaction ID for cash-in and makes it optional for load', async ({ page }) => {
  await page.goto('/transactions/new')

  const device = page.getByRole('combobox', { name: /device/i })
  await device.fill('CP1')
  await page.getByRole('option', { name: 'CP1' }).click()

  const paymentType = page.getByRole('combobox', { name: /payment type/i })
  await paymentType.fill('GCash Cash-in')
  await page.getByRole('option', { name: 'GCash Cash-in' }).click()

  const transactionId = page.getByLabel('Transaction ID')
  await expect(transactionId).toHaveAttribute('required', '')
  expect(await transactionId.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true)

  await paymentType.fill('GCash Load')
  await page.getByRole('option', { name: 'GCash Load' }).click()

  await expect(transactionId).not.toHaveAttribute('required', '')
  expect(await transactionId.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(true)
})

test('keyboard selection works for device and payment type', async ({ page }) => {
  await page.goto('/transactions/new')

  const device = page.getByRole('combobox', { name: /device/i })
  await device.fill('CP3')
  await device.press('ArrowDown')
  await device.press('Enter')
  await expect(page.locator('input[type="hidden"][name="device"]')).toHaveValue('CP3')

  const paymentType = page.getByRole('combobox', { name: /payment type/i })
  await paymentType.fill('GCash Cash-in')
  await paymentType.press('ArrowDown')
  await paymentType.press('Enter')
  await expect(page.locator('input[type="hidden"][name="type"]')).toHaveValue('GCash Cash-in')
})
