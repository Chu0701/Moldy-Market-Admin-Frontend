import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarClock, Loader2, Shuffle, Sparkles, TicketPercent, X } from 'lucide-react'
import { useCallback, useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { FormField } from '@/components/common/FormField'
import { useConfirm } from '@/components/confirmation/confirmContext'
import { Button } from '@/components/ui/button'
import {
  createPlatformVoucherSchema,
  toCreateVoucherPayload,
} from '@/features/vouchers/schemas/createVoucherSchema'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

function toLocalDateTimeInput(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

function getPresetExpiry(preset) {
  const target = new Date()
  if (preset === '7d') {
    target.setDate(target.getDate() + 7)
    target.setHours(23, 59, 0, 0)
  } else if (preset === '30d') {
    target.setDate(target.getDate() + 30)
    target.setHours(23, 59, 0, 0)
  } else if (preset === 'monthEnd') {
    target.setMonth(target.getMonth() + 1, 0)
    target.setHours(23, 59, 0, 0)
  }
  return toLocalDateTimeInput(target)
}

function generateVoucherCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return `MOLDY${suffix}`
}

const VOUCHER_TEMPLATES = [
  {
    key: 'firstOrder10',
    code: 'WELCOME10',
    discountType: 'PERCENT',
    discountValue: '10',
    maximumDiscount: '50000',
    minimumOrderValue: '200000',
    remainingQuantity: '200',
  },
  {
    key: 'flat20k',
    code: 'GIAM20K',
    discountType: 'FIXED',
    discountValue: '20000',
    maximumDiscount: '',
    minimumOrderValue: '150000',
    remainingQuantity: '100',
  },
  {
    key: 'flat50k',
    code: 'MOLDY50K',
    discountType: 'FIXED',
    discountValue: '50000',
    maximumDiscount: '',
    minimumOrderValue: '500000',
    remainingQuantity: '50',
  },
]

/**
 * Slide-over drawer form to issue a PLATFORM voucher via POST /api/admin/vouchers,
 * complete with segmented discount toggle, quick templates, expiry presets, and live preview.
 *
 * @param {{
 *   existingCodes?: string[],
 *   isSubmitting: boolean,
 *   submitError: unknown,
 *   onSubmitVoucher: (payload: import('@/services/vouchers/adminVoucherService').CreateVoucherPayload) => Promise<void>,
 *   onCancel: () => void,
 * }} props
 */
export function PlatformVoucherForm({
  existingCodes = [],
  isSubmitting,
  submitError,
  onSubmitVoucher,
  onCancel,
}) {
  const { t, i18n } = useTranslation()
  const { confirm, isOpen } = useConfirm()
  const schema = useMemo(() => createPlatformVoucherSchema(t), [t])

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      code: '',
      discountType: 'PERCENT',
      discountValue: '',
      remainingQuantity: '100',
      expiredAt: '',
      minimumOrderValue: '',
      maximumDiscount: '',
    },
  })

  const watchedCode = useWatch({ control, name: 'code' }) ?? ''
  const discountType = useWatch({ control, name: 'discountType' }) ?? 'PERCENT'
  const watchedDiscountValue = useWatch({ control, name: 'discountValue' }) ?? ''
  const watchedQuantity = useWatch({ control, name: 'remainingQuantity' }) ?? ''
  const watchedExpiredAt = useWatch({ control, name: 'expiredAt' }) ?? ''
  const watchedMinOrder = useWatch({ control, name: 'minimumOrderValue' }) ?? ''
  const watchedMaxDiscount = useWatch({ control, name: 'maximumDiscount' }) ?? ''

  const normalizedExistingCodes = useMemo(
    () =>
      new Set(
        existingCodes.map((item) =>
          String(item ?? '')
            .trim()
            .toUpperCase(),
        ),
      ),
    [existingCodes],
  )
  const normalizedCode = watchedCode.trim().toUpperCase()
  const isDuplicateLocal = Boolean(normalizedCode) && normalizedExistingCodes.has(normalizedCode)

  const errorText = submitError ? getApiErrorMessage(submitError, t) : null

  const requestClose = useCallback(async () => {
    if (isSubmitting || isOpen) return
    const discard =
      !isDirty ||
      (await confirm({
        title: t('confirmation.discardVoucher.title'),
        description: t('confirmation.discardVoucher.description'),
        targetLabel: watchedCode.trim() || t('vouchers.form.title'),
        severity: 'warning',
        confirmText: t('confirmation.discardVoucher.action'),
        cancelText: t('confirmation.discardVoucher.keep'),
      }))
    if (discard) onCancel()
  }, [confirm, isDirty, isOpen, isSubmitting, onCancel, t, watchedCode])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !event.defaultPrevented && !isOpen) void requestClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, requestClose])

  function applyTemplate(template) {
    setValue('code', template.code, { shouldDirty: true, shouldValidate: true })
    setValue('discountType', template.discountType, { shouldDirty: true, shouldValidate: true })
    setValue('discountValue', template.discountValue, { shouldDirty: true, shouldValidate: true })
    setValue('maximumDiscount', template.maximumDiscount, {
      shouldDirty: true,
      shouldValidate: true,
    })
    setValue('minimumOrderValue', template.minimumOrderValue, {
      shouldDirty: true,
      shouldValidate: true,
    })
    setValue('remainingQuantity', template.remainingQuantity, {
      shouldDirty: true,
      shouldValidate: true,
    })
    if (!watchedExpiredAt) {
      setValue('expiredAt', getPresetExpiry('30d'), { shouldDirty: true, shouldValidate: true })
    }
  }

  const handleValidSubmit = handleSubmit(async (values) => {
    try {
      await onSubmitVoucher(toCreateVoucherPayload(values))
      reset()
    } catch {
      // Error state is rendered via submitError from TanStack Query mutation.
    }
  })

  const discountNumber = Number(watchedDiscountValue)
  const quantityNumber = Number(watchedQuantity)
  const minOrderNumber = Number(watchedMinOrder)
  const maxDiscountNumber = Number(watchedMaxDiscount)

  const previewHeadline =
    Number.isFinite(discountNumber) && discountNumber > 0
      ? discountType === 'PERCENT'
        ? t('vouchers.preview.percentHeadline', { value: discountNumber })
        : t('vouchers.preview.fixedHeadline', { amount: formatVnd(discountNumber, i18n.language) })
      : t('vouchers.preview.placeholderHeadline')

  const maxExposureAmount = useMemo(() => {
    if (!Number.isFinite(quantityNumber) || quantityNumber <= 0) return null
    if (discountType === 'FIXED' && Number.isFinite(discountNumber) && discountNumber > 0) {
      return discountNumber * quantityNumber
    }
    if (discountType === 'PERCENT' && Number.isFinite(maxDiscountNumber) && maxDiscountNumber > 0) {
      return maxDiscountNumber * quantityNumber
    }
    return null
  }, [discountNumber, discountType, maxDiscountNumber, quantityNumber])

  const codeFieldProps = register('code', {
    onChange: (event) => {
      const cleaned = event.target.value.replace(/\s+/g, '').toUpperCase()
      if (cleaned !== event.target.value) {
        event.target.value = cleaned
      }
    },
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-voucher-heading"
      className="admin-drawer-backdrop"
      onClick={requestClose}
    >
      <div className="admin-drawer-panel" onClick={(event) => event.stopPropagation()}>
        <header className="admin-drawer-header">
          <div className="min-w-0">
            <h2 id="create-voucher-heading" className="text-lg font-semibold text-foreground">
              {t('vouchers.form.title')}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t('vouchers.form.subtitle')}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isSubmitting}
            aria-label={t('actions.close')}
            onClick={requestClose}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </header>

        <form onSubmit={handleValidSubmit} className="admin-drawer-body" noValidate>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
            <div className="space-y-5">
              {/* Quick templates */}
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Sparkles aria-hidden="true" className="size-3.5" />
                  <span>{t('vouchers.form.templatesLabel')}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {VOUCHER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => applyTemplate(tpl)}
                      className="inline-flex min-h-8 items-center rounded-full border border-border bg-surface-subtle px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {t(`vouchers.form.templates.${tpl.key}`)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Group 1: General info */}
              <fieldset className="space-y-3 border-t border-border pt-4">
                <legend className="text-xs font-semibold text-muted-foreground">
                  {t('vouchers.form.groups.general')}
                </legend>
                <FormField
                  id="voucher-code"
                  label={t('vouchers.form.codeLabel')}
                  hint={t('vouchers.form.codeHint')}
                  error={
                    errors.code?.message ?? (isDuplicateLocal ? t('errors.VOUCHER_002') : undefined)
                  }
                >
                  <div className="flex gap-2">
                    <input
                      id="voucher-code"
                      type="text"
                      maxLength={50}
                      aria-invalid={Boolean(errors.code || isDuplicateLocal)}
                      aria-describedby={
                        errors.code || isDuplicateLocal ? 'voucher-code-error' : 'voucher-code-hint'
                      }
                      placeholder={t('vouchers.form.codePlaceholder')}
                      className="kn-input font-mono uppercase placeholder:font-sans placeholder:normal-case"
                      {...codeFieldProps}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() =>
                        setValue('code', generateVoucherCode(), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      className="h-9 shrink-0 gap-1.5"
                    >
                      <Shuffle aria-hidden="true" className="size-3.5" />
                      <span className="hidden sm:inline">{t('vouchers.form.randomCode')}</span>
                    </Button>
                  </div>
                </FormField>
              </fieldset>

              {/* Group 2: Discount value */}
              <fieldset className="space-y-3 border-t border-border pt-4">
                <legend className="text-xs font-semibold text-muted-foreground">
                  {t('vouchers.form.groups.discount')}
                </legend>

                <div className="admin-field">
                  <span className="text-sm font-medium text-foreground">
                    {t('vouchers.form.discountTypeLabel')}
                  </span>
                  <div
                    role="group"
                    aria-label={t('vouchers.form.discountTypeLabel')}
                    className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface-subtle p-1"
                  >
                    {['PERCENT', 'FIXED'].map((type) => {
                      const active = discountType === type
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={active}
                          disabled={isSubmitting}
                          onClick={() => {
                            setValue('discountType', type, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                            if (type === 'FIXED') {
                              setValue('maximumDiscount', '', { shouldDirty: true })
                            }
                          }}
                          className={cn(
                            'min-h-8 rounded-md px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'bg-card text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {t(`vouchers.discountType.${type}`)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="admin-form-grid items-start">
                  <FormField
                    id="voucher-discount-value"
                    label={
                      discountType === 'PERCENT'
                        ? t('vouchers.form.discountValuePercentLabel')
                        : t('vouchers.form.discountValueFixedLabel')
                    }
                    error={errors.discountValue?.message}
                  >
                    <input
                      id="voucher-discount-value"
                      type="number"
                      min="1"
                      max={discountType === 'PERCENT' ? '100' : undefined}
                      step="any"
                      placeholder={discountType === 'PERCENT' ? '10' : '50000'}
                      aria-invalid={Boolean(errors.discountValue)}
                      aria-describedby={
                        errors.discountValue ? 'voucher-discount-value-error' : undefined
                      }
                      className="kn-input tabular-nums"
                      {...register('discountValue')}
                    />
                  </FormField>

                  {discountType === 'PERCENT' && (
                    <FormField
                      id="voucher-max-discount"
                      label={t('vouchers.form.maxDiscountLabel')}
                      hint={t('vouchers.form.optionalHint')}
                      error={errors.maximumDiscount?.message}
                    >
                      <input
                        id="voucher-max-discount"
                        type="number"
                        min="1"
                        step="any"
                        placeholder="50000"
                        aria-invalid={Boolean(errors.maximumDiscount)}
                        aria-describedby={
                          errors.maximumDiscount
                            ? 'voucher-max-discount-error'
                            : 'voucher-max-discount-hint'
                        }
                        className="kn-input tabular-nums"
                        {...register('maximumDiscount')}
                      />
                    </FormField>
                  )}
                </div>
              </fieldset>

              {/* Group 3: Conditions & expiry */}
              <fieldset className="space-y-3 border-t border-border pt-4">
                <legend className="text-xs font-semibold text-muted-foreground">
                  {t('vouchers.form.groups.conditions')}
                </legend>

                <div className="admin-form-grid items-start">
                  <FormField
                    id="voucher-quantity"
                    label={t('vouchers.form.quantityLabel')}
                    error={errors.remainingQuantity?.message}
                  >
                    <input
                      id="voucher-quantity"
                      type="number"
                      min="1"
                      step="1"
                      aria-invalid={Boolean(errors.remainingQuantity)}
                      aria-describedby={
                        errors.remainingQuantity ? 'voucher-quantity-error' : undefined
                      }
                      className="kn-input tabular-nums"
                      {...register('remainingQuantity')}
                    />
                  </FormField>

                  <FormField
                    id="voucher-min-order"
                    label={t('vouchers.form.minOrderLabel')}
                    hint={t('vouchers.form.optionalHint')}
                    error={errors.minimumOrderValue?.message}
                  >
                    <input
                      id="voucher-min-order"
                      type="number"
                      min="0"
                      step="any"
                      placeholder="200000"
                      aria-invalid={Boolean(errors.minimumOrderValue)}
                      aria-describedby={
                        errors.minimumOrderValue
                          ? 'voucher-min-order-error'
                          : 'voucher-min-order-hint'
                      }
                      className="kn-input tabular-nums"
                      {...register('minimumOrderValue')}
                    />
                  </FormField>
                </div>

                <FormField
                  id="voucher-expired-at"
                  label={t('vouchers.form.expiredAtLabel')}
                  error={errors.expiredAt?.message}
                >
                  <input
                    id="voucher-expired-at"
                    type="datetime-local"
                    aria-invalid={Boolean(errors.expiredAt)}
                    aria-describedby={errors.expiredAt ? 'voucher-expired-at-error' : undefined}
                    className="kn-input tabular-nums"
                    {...register('expiredAt')}
                  />
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <CalendarClock aria-hidden="true" className="size-3" />
                      {t('vouchers.form.quickExpiryLabel')}
                    </span>
                    {[
                      { key: '7d', label: t('vouchers.form.expiryPresets.7d') },
                      { key: '30d', label: t('vouchers.form.expiryPresets.30d') },
                      { key: 'monthEnd', label: t('vouchers.form.expiryPresets.monthEnd') },
                    ].map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() =>
                          setValue('expiredAt', getPresetExpiry(preset.key), {
                            shouldDirty: true,
                            shouldValidate: true,
                          })
                        }
                        className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-muted"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </FormField>
              </fieldset>

              {errorText && (
                <div role="alert" className="admin-alert admin-alert-error">
                  {errorText}
                </div>
              )}
            </div>

            {/* Live Voucher Preview Column */}
            <aside className="space-y-3 lg:sticky lg:top-0">
              <p className="text-xs font-semibold text-muted-foreground">
                {t('vouchers.preview.title')}
              </p>
              <div className="rounded-xl border border-dashed border-foreground/25 bg-surface-subtle p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-info/25 bg-info/10 px-2 py-0.5 text-[11px] font-medium text-info">
                    <TicketPercent aria-hidden="true" className="size-3" />
                    {t('vouchers.issuer.PLATFORM')}
                  </span>
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {normalizedCode || 'MOLDY50K'}
                  </span>
                </div>

                <p className="mt-3 text-lg font-semibold text-foreground tabular-nums">
                  {previewHeadline}
                </p>

                <ul className="mt-2.5 space-y-1 text-xs text-muted-foreground tabular-nums">
                  {discountType === 'PERCENT' &&
                    Number.isFinite(maxDiscountNumber) &&
                    maxDiscountNumber > 0 && (
                      <li>
                        {t('vouchers.maxDiscountCap', {
                          amount: formatVnd(maxDiscountNumber, i18n.language),
                        })}
                      </li>
                    )}
                  <li>
                    {Number.isFinite(minOrderNumber) && minOrderNumber > 0
                      ? t('vouchers.preview.minOrder', {
                          amount: formatVnd(minOrderNumber, i18n.language),
                        })
                      : t('vouchers.preview.noMinOrder')}
                  </li>
                  <li>
                    {t('vouchers.preview.quantity', {
                      count:
                        Number.isFinite(quantityNumber) && quantityNumber > 0 ? quantityNumber : 0,
                    })}
                  </li>
                  <li>
                    {watchedExpiredAt
                      ? t('vouchers.preview.expiry', {
                          date: formatDateTime(watchedExpiredAt, i18n.language),
                        })
                      : t('vouchers.preview.noExpiry')}
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-border bg-card p-3.5 text-xs">
                <p className="font-medium text-muted-foreground">
                  {t('vouchers.preview.budgetLabel')}
                </p>
                {maxExposureAmount !== null ? (
                  <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                    {formatVnd(maxExposureAmount, i18n.language)}
                  </p>
                ) : (
                  <p className="mt-1 leading-5 text-muted-foreground">
                    {discountType === 'PERCENT'
                      ? t('vouchers.preview.budgetUncapped')
                      : t('vouchers.preview.budgetPending')}
                  </p>
                )}
              </div>
            </aside>
          </div>

          <footer className="admin-drawer-footer">
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={requestClose}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting || isDuplicateLocal}>
              {isSubmitting && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              <span>{isSubmitting ? t('actions.submitting') : t('vouchers.form.submit')}</span>
            </Button>
          </footer>
        </form>
      </div>
    </div>
  )
}
