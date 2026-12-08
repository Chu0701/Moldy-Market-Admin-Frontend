import { z } from 'zod'

/** Lý do mẫu hiển thị trong hộp thoại khóa. Giá trị gửi lên Backend là text đã ghép. */
export const LOCK_REASON_PRESETS = [
  'SPAM',
  'SCAM',
  'PROHIBITED_ITEMS',
  'HARASSMENT',
  'FAKE_ACCOUNT',
  'OTHER',
]

export const LOCK_DURATION_OPTIONS = [
  '30',
  '60',
  '180',
  '1440',
  '4320',
  '10080',
  '43200',
  'PERMANENT',
  'CUSTOM',
]

export const LOCK_CUSTOM_UNITS = ['MINUTES', 'HOURS', 'DAYS']
export const LOCK_UNIT_FACTOR = { MINUTES: 1, HOURS: 60, DAYS: 1440 }
export const LOCK_DURATION_MIN_MINUTES = 1
export const LOCK_DURATION_MAX_MINUTES = 525_600 // 365 ngày

export const LOCK_REASON_MIN = 10
export const LOCK_REASON_MAX = 500

/**
 * Đổi lựa chọn trong form thành số phút gửi Backend. `null` = khóa vĩnh viễn.
 * @param {{ duration: string, customValue?: string, customUnit?: string }} values
 * @returns {number | null}
 */
export function resolveDurationMinutes({ duration, customValue, customUnit }) {
  if (duration === 'PERMANENT') return null
  if (duration === 'CUSTOM') {
    return Number(customValue) * (LOCK_UNIT_FACTOR[customUnit] ?? 1)
  }
  return Number(duration)
}

/** @param {import('i18next').TFunction} t */
export function createLockUserSchema(t) {
  return z
    .object({
      duration: z.enum(LOCK_DURATION_OPTIONS, {
        message: t('users.validation.durationRequired'),
      }),
      customValue: z.string().trim(),
      customUnit: z.enum(LOCK_CUSTOM_UNITS),
      preset: z.enum(LOCK_REASON_PRESETS, {
        message: t('users.validation.presetRequired'),
      }),
      detail: z
        .string()
        .trim()
        .min(5, t('users.validation.detailRequired'))
        .max(LOCK_REASON_MAX - 40, t('users.validation.detailTooLong')),
    })
    .superRefine((values, ctx) => {
      if (values.duration !== 'CUSTOM') return

      const raw = Number(values.customValue)
      const minutes = resolveDurationMinutes(values)

      if (
        values.customValue === '' ||
        !Number.isInteger(raw) ||
        minutes < LOCK_DURATION_MIN_MINUTES ||
        minutes > LOCK_DURATION_MAX_MINUTES
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['customValue'],
          message: t('users.validation.customDurationInvalid'),
        })
      }
    })
}

/** @param {import('i18next').TFunction} t */
export function createUnlockUserSchema(t) {
  return z.object({
    note: z.string().trim().max(LOCK_REASON_MAX, t('users.validation.noteTooLong')),
  })
}

/**
 * Ghép lý do mẫu + mô tả thành chuỗi gửi Backend, ví dụ "[Spam] Đăng 50 bài trùng lặp".
 * Backend yêu cầu 10–500 ký tự; tiền tố giúp lọc / thống kê sau này.
 * @param {string} presetLabel
 * @param {string} detail
 */
export function buildLockReason(presetLabel, detail) {
  return `[${presetLabel}] ${detail.trim()}`.slice(0, LOCK_REASON_MAX)
}
