import { z } from 'zod'

// Matches ReferencePriceEntity.referencePrice precision = 15, scale = 2.
const MAX_REFERENCE_PRICE = 9_999_999_999_999.99

export const referencePriceFormSchema = z.object({
  categoryId: z.uuid('adminReferencePrices.form.categoryRequired'),
  brand: z
    .string()
    .trim()
    .min(1, 'adminReferencePrices.form.brandRequired')
    .max(100, 'adminReferencePrices.form.brandTooLong'),
  modelName: z
    .string()
    .trim()
    .min(1, 'adminReferencePrices.form.modelRequired')
    .max(200, 'adminReferencePrices.form.modelTooLong'),
  referencePrice: z
    .string()
    .trim()
    .min(1, 'adminReferencePrices.form.priceRequired')
    .refine(
      (value) =>
        /^\d+(?:\.\d{1,2})?$/.test(value) &&
        Number(value) > 0 &&
        Number(value) <= MAX_REFERENCE_PRICE,
      'adminReferencePrices.form.priceInvalid',
    )
    .transform((value) => Number(value)),
})
