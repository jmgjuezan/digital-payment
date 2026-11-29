import { describe, expect, it } from 'vitest'
import { getPaymentTypeGroup, getPaymentTypesForDevice, isPaymentInTypeGroup, paymentTypeOptions } from '@/lib/payment-options'

describe('paymentTypeOptions', () => {
  it('contains expected payment types and no duplicates', () => {
    expect(paymentTypeOptions.length).toBeGreaterThan(0)

    const uniqueSet = new Set(paymentTypeOptions)
    expect(uniqueSet.size).toBe(paymentTypeOptions.length)
  })

  it('includes core payment methods (GCash, Maya, Bank Cash-in and Cash-out)', () => {
    expect(paymentTypeOptions).toContain('GCash Cash-in')
    expect(paymentTypeOptions).toContain('GCash Cash-out')
    expect(paymentTypeOptions).toContain('GCash Load')
    expect(paymentTypeOptions).toContain('Maya Cash-in')
    expect(paymentTypeOptions).toContain('Maya Cash-out')
    expect(paymentTypeOptions).toContain('BPI Cash-in')
    expect(paymentTypeOptions).toContain('BDO Cash-in')
    expect(paymentTypeOptions).toContain('UnionBank Cash-in')
  })
})

describe('getPaymentTypesForDevice', () => {
  it('returns all types for ME', () => {
    expect(getPaymentTypesForDevice('ME')).toEqual(paymentTypeOptions)
  })

  it('returns GCash and Maya for CP2', () => {
    const types = getPaymentTypesForDevice('CP2')
    expect(types).toContain('GCash Cash-in')
    expect(types).toContain('Maya Cash-out')
    expect(types).not.toContain('BDO Cash-in')
  })

  it('returns GCash and Maribank for CP4', () => {
    const types = getPaymentTypesForDevice('CP4')
    expect(types).toContain('GCash Cash-in')
    expect(types).toContain('Maribank Cash-in')
    expect(types).not.toContain('Maya Cash-in')
  })

  it('returns only GCash for standard devices CP1, CP3, etc.', () => {
    const types = getPaymentTypesForDevice('CP1')
    expect(types).toEqual(['GCash Cash-in', 'GCash Cash-out', 'GCash Load'])
  })
})

describe('getPaymentTypeGroup', () => {
  it('extracts base provider from cash-in, cash-out, and load types', () => {
    expect(getPaymentTypeGroup('GCash Cash-in')).toBe('GCash')
    expect(getPaymentTypeGroup('GCash Cash-out')).toBe('GCash')
    expect(getPaymentTypeGroup('GCash Load')).toBe('GCash')
    expect(getPaymentTypeGroup('Maya Cash-in')).toBe('Maya')
    expect(getPaymentTypeGroup('Maya Cash-out')).toBe('Maya')
    expect(getPaymentTypeGroup('Maya Load')).toBe('Maya')
    expect(getPaymentTypeGroup('BPI Cash-in')).toBe('BPI')
    expect(getPaymentTypeGroup('AllBank Cash-out')).toBe('AllBank')
  })

  it('normalizes Maribank casing', () => {
    expect(getPaymentTypeGroup('Maribank Cash-in')).toBe('Maribank')
    expect(getPaymentTypeGroup('MariBank Cash-out')).toBe('Maribank')
    expect(getPaymentTypeGroup('Maribank Load')).toBe('Maribank')
  })

  it('returns empty string for null, undefined, empty or non-matching types', () => {
    expect(getPaymentTypeGroup(null)).toBe('')
    expect(getPaymentTypeGroup(undefined)).toBe('')
    expect(getPaymentTypeGroup('')).toBe('')
    expect(getPaymentTypeGroup('JustAType')).toBe('')
  })
})

describe('isPaymentInTypeGroup', () => {
  it('correctly matches types belonging to a group', () => {
    expect(isPaymentInTypeGroup('GCash Cash-in', 'GCash')).toBe(true)
    expect(isPaymentInTypeGroup('GCash Cash-out', 'GCash')).toBe(true)
    expect(isPaymentInTypeGroup('GCash Load', 'GCash')).toBe(true)
    expect(isPaymentInTypeGroup('Maya Cash-in', 'Maya')).toBe(true)
    expect(isPaymentInTypeGroup('MariBank Cash-out', 'Maribank')).toBe(true)
  })

  it('is case-insensitive for group matching', () => {
    expect(isPaymentInTypeGroup('GCash Cash-in', 'gcash')).toBe(true)
    expect(isPaymentInTypeGroup('GCash Cash-in', 'GCASH')).toBe(true)
  })

  it('returns false for mismatched groups or invalid inputs', () => {
    expect(isPaymentInTypeGroup('GCash Cash-in', 'Maya')).toBe(false)
    expect(isPaymentInTypeGroup('GCash Cash-in', 'GCash Cash-in')).toBe(false)
    expect(isPaymentInTypeGroup(null, 'GCash')).toBe(false)
    expect(isPaymentInTypeGroup('GCash Cash-in', '')).toBe(false)
    expect(isPaymentInTypeGroup('Unknown', 'Unknown')).toBe(false)
  })
})

