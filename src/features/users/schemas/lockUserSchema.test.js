import { describe, expect, it } from 'vitest'

import { createLockUserSchema, resolveDurationMinutes } from './lockUserSchema'

const t = (key) => key
const base = {
  preset: 'SPAM',
  detail: 'Đăng nhiều bài trùng lặp',
  customValue: '',
  customUnit: 'MINUTES',
}

describe('lockUserSchema', () => {
  it('yêu cầu chọn thời hạn khóa', () => {
    expect(createLockUserSchema(t).safeParse({ ...base, duration: '' }).success).toBe(false)
  })

  it('chấp nhận thời hạn cố định (phút) và vĩnh viễn', () => {
    for (const duration of ['30', '60', '1440', 'PERMANENT']) {
      expect(createLockUserSchema(t).safeParse({ ...base, duration }).success).toBe(true)
    }
  })

  it('tự nhập: số nguyên, quy đổi ra phút nằm trong 1–525600', () => {
    const parse = (customValue, customUnit) =>
      createLockUserSchema(t).safeParse({ ...base, duration: 'CUSTOM', customValue, customUnit })
    expect(parse('45', 'MINUTES').success).toBe(true)
    expect(parse('2', 'HOURS').success).toBe(true)
    expect(parse('365', 'DAYS').success).toBe(true)
    expect(parse('366', 'DAYS').success).toBe(false)
    expect(parse('525601', 'MINUTES').success).toBe(false)
    expect(parse('0', 'MINUTES').success).toBe(false)
    expect(parse('2.5', 'HOURS').success).toBe(false)
    expect(parse('', 'MINUTES').success).toBe(false)
    expect(parse('abc', 'MINUTES').success).toBe(false)
  })

  it('resolveDurationMinutes: vĩnh viễn → null, còn lại → số phút', () => {
    expect(resolveDurationMinutes({ duration: 'PERMANENT' })).toBeNull()
    expect(resolveDurationMinutes({ duration: '60' })).toBe(60)
    expect(
      resolveDurationMinutes({ duration: 'CUSTOM', customValue: '2', customUnit: 'HOURS' }),
    ).toBe(120)
    expect(
      resolveDurationMinutes({ duration: 'CUSTOM', customValue: '3', customUnit: 'DAYS' }),
    ).toBe(4320)
  })
})
