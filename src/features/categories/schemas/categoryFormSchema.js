import { z } from 'zod'

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'adminCategories.form.nameRequired')
    .max(100, 'adminCategories.form.nameTooLong'),
  description: z.string().trim().max(500, 'adminCategories.form.descriptionTooLong'),
  parentId: z.union([z.literal(''), z.uuid('adminCategories.form.invalidParent')]),
})
