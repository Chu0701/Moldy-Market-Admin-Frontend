import { describe, expect, it } from 'vitest'

import { formatCompactVnd, formatDateTime, formatVnd } from '@/lib/formatters'
import { getVoucherDerivedStatus } from '@/services/vouchers/adminVoucherService'

describe('formatters and voucher derived status', () => {
  it('formats VND amounts with tabular-friendly ₫ symbol', () => {
    expect(formatVnd(40000000, 'vi')).toBe('40.000.000\u00A0₫')
    expect(formatVnd(0, 'vi')).toBe('0\u00A0₫')
    expect(formatVnd(null, 'vi')).toBe('-')
  })

  it('formats compact Vietnamese chart ticks cleanly', () => {
    expect(formatCompactVnd(40000000, 'vi')).toBe('40 tr')
    expect(formatCompactVnd(1500000, 'vi')).toBe('1,5 tr')
    expect(formatCompactVnd(40000000, 'en')).toBe('40M')
    expect(formatCompactVnd(0, 'vi')).toBe('0')
  })

  it('formats timestamps consistently as DD/MM/YYYY HH:mm for Vietnamese', () => {
    const sample = new Date(2026, 10, 20, 9, 33)
    expect(formatDateTime(sample.toISOString(), 'vi')).toBe('20/11/2026 09:33')
    expect(formatDateTime(sample.toISOString(), 'en')).toBe('11/20/2026 09:33')
  })

  it('classifies expired vouchers as EXPIRED even when active flag is false', () => {
    const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

    expect(
      getVoucherDerivedStatus({ active: false, expiredAt: pastIso, remainingQuantity: 10 }),
    ).toBe('EXPIRED')
    expect(
      getVoucherDerivedStatus({ active: false, expiredAt: futureIso, remainingQuantity: 10 }),
    ).toBe('INACTIVE')
    expect(
      getVoucherDerivedStatus({ active: true, expiredAt: futureIso, remainingQuantity: 0 }),
    ).toBe('OUT_OF_STOCK')
  })
})
