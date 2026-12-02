import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const schema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'adminProducts.remove.reasonRequired')
    .max(500, 'adminProducts.remove.reasonTooLong'),
})

export function RemoveProductDialog({
  title,
  pending,
  confirmDisabled,
  error,
  onClose,
  onConfirm,
}) {
  const { t } = useTranslation()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { reason: '' },
  })
  const submit = handleSubmit(({ reason }) => onConfirm(reason))

  return (
    <ConfirmDialog
      open
      title={t('adminProducts.remove.title')}
      description={t('adminProducts.remove.description', { title })}
      confirmLabel={t('adminProducts.remove.action')}
      confirmVariant="destructive"
      confirmDisabled={confirmDisabled}
      isSubmitting={pending}
      errorMessage={error ? getApiErrorMessage(error, t) : null}
      onClose={onClose}
      onConfirm={() => void submit()}
    >
      <FormField
        id="product-removal-reason"
        label={t('adminProducts.removalReason')}
        error={errors.reason ? t(errors.reason.message) : undefined}
      >
        <textarea
          id="product-removal-reason"
          className="kn-input"
          rows={4}
          maxLength={500}
          disabled={pending || confirmDisabled}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby={errors.reason ? 'product-removal-reason-error' : undefined}
          {...register('reason')}
        />
      </FormField>
    </ConfirmDialog>
  )
}
