import { z } from 'zod'

export const VN_PHONE_REGEX = /^(\+84|0)[0-9]{9}$/

/** @param {import('i18next').TFunction} t */
export function createProfileSchema(t) {
  return z.object({
    fullName: z
      .string()
      .trim()
      .min(1, t('profile.validation.fullNameRequired'))
      .max(100, t('profile.validation.fullNameTooLong')),
    phone: z
      .string()
      .trim()
      .refine((v) => v === '' || VN_PHONE_REGEX.test(v), t('profile.validation.phoneInvalid')),
    address: z.string().trim().max(500, t('profile.validation.addressTooLong')),
  })
}

/** @param {import('i18next').TFunction} t */
export function createPasswordSchema(t) {
  return z
    .object({
      currentPassword: z.string().min(1, t('profile.validation.currentRequired')),
      newPassword: z
        .string()
        .min(8, t('profile.validation.newTooShort'))
        .max(72, t('profile.validation.newTooLong')),
      confirmPassword: z.string(),
    })
    .superRefine((v, ctx) => {
      if (v.confirmPassword !== v.newPassword) {
        ctx.addIssue({
          code: 'custom',
          path: ['confirmPassword'],
          message: t('profile.validation.confirmMismatch'),
        })
      }
      if (v.newPassword && v.newPassword === v.currentPassword) {
        ctx.addIssue({
          code: 'custom',
          path: ['newPassword'],
          message: t('profile.validation.sameAsCurrent'),
        })
      }
    })
}
