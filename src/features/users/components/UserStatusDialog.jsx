import { useEffect, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import {
  buildLockReason,
  createLockUserSchema,
  createUnlockUserSchema,
  LOCK_REASON_PRESETS,
  LOCK_CUSTOM_UNITS,
  LOCK_DURATION_OPTIONS,
  resolveDurationMinutes,
} from '@/features/users/schemas/lockUserSchema'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const EMPTY_FORM = {
  preset: '',
  detail: '',
  note: '',
  duration: '',
  customValue: '',
  customUnit: 'MINUTES',
}
/**
 * Hộp thoại khóa / mở khóa tài khoản.
 * @param {{
 *   pendingAction: {
 *     action: 'lock' | 'unlock',
 *     user: { id: string, fullName: string, email: string }
 *   } | null,
 *   ownedStoreName?: string | null,
 *   openOrders?: number,
 *   isSubmitting: boolean,
 *   submitError: unknown,
 *   onConfirm: (payload: { reason?: string, durationMinutes?: number | null, note?: string }) => Promise<void>,
 *   onClose: () => void
 * }} props
 */
export function UserStatusDialog({
  pendingAction,
  ownedStoreName,
  openOrders = 0,
  isSubmitting,
  submitError,
  onConfirm,
  onClose,
}) {
  const { t } = useTranslation()
  const isLock = pendingAction?.action === 'lock'
  const schema = useMemo(
    () => (isLock ? createLockUserSchema(t) : createUnlockUserSchema(t)),
    [isLock, t],
  )

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM,
  })
  const duration = useWatch({ control, name: 'duration' })

  // Mỗi lần mở hộp thoại cho user khác thì xóa dữ liệu cũ
  useEffect(() => {
    reset(EMPTY_FORM)
  }, [pendingAction, reset])

  if (!pendingAction) return null

  const { user } = pendingAction
  const errorText = submitError ? getApiErrorMessage(submitError, t) : null

  const submit = handleSubmit(async (values) => {
    const payload = isLock
      ? {
          reason: buildLockReason(t(`users.lockReasons.${values.preset}`), values.detail),
          durationMinutes: resolveDurationMinutes(values),
        }
      : { note: values.note }
    try {
      await onConfirm(payload)
    } catch {
      // Lỗi được hiển thị trong ConfirmDialog qua submitError
    }
  })

  return (
    <ConfirmDialog
      open
      title={t(`users.dialog.${pendingAction.action}.title`)}
      description={t(`users.dialog.${pendingAction.action}.description`, {
        name: user.fullName,
        email: user.email,
      })}
      confirmLabel={t(`users.actions.${pendingAction.action}`)}
      confirmVariant={isLock ? 'destructive' : 'default'}
      isSubmitting={isSubmitting}
      errorMessage={errorText}
      onConfirm={() => void submit()}
      onClose={onClose}
    >
      {isLock ? (
        <div className="space-y-4">
          {(ownedStoreName || openOrders > 0) && (
            <div role="note" className="admin-alert admin-alert-warning">
              <div className="space-y-1">
                {ownedStoreName && (
                  <p>{t('users.dialog.lock.ownsStore', { store: ownedStoreName })}</p>
                )}
                {openOrders > 0 && (
                  <p>{t('users.dialog.lock.openOrders', { count: openOrders })}</p>
                )}
              </div>
            </div>
          )}

          <FormField
            id="lock-duration"
            label={t('users.dialog.lock.durationLabel')}
            error={errors.duration?.message}
          >
            <select
              id="lock-duration"
              aria-invalid={Boolean(errors.duration)}
              className="kn-input"
              {...register('duration')}
            >
              <option value="">{t('users.dialog.lock.durationPlaceholder')}</option>
              {LOCK_DURATION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`users.lockDurations.${option}`)}
                </option>
              ))}
            </select>
          </FormField>

          {duration === 'CUSTOM' && (
            <FormField
              id="lock-custom-value"
              label={t('users.dialog.lock.customLabel')}
              error={errors.customValue?.message}
            >
              <div className="flex gap-2">
                <input
                  id="lock-custom-value"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  aria-invalid={Boolean(errors.customValue)}
                  className="kn-input"
                  {...register('customValue')}
                />

                <select
                  aria-label={t('users.dialog.lock.unitLabel')}
                  className="kn-input w-auto"
                  {...register('customUnit')}
                >
                  {LOCK_CUSTOM_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {t(`users.lockUnits.${unit}`)}
                    </option>
                  ))}
                </select>
              </div>
            </FormField>
          )}

          {duration === 'PERMANENT' && (
            <div role="note" className="admin-alert admin-alert-warning">
              <p>{t('users.dialog.lock.permanentNote')}</p>
            </div>
          )}

          <FormField
            id="lock-preset"
            label={t('users.dialog.lock.presetLabel')}
            error={errors.preset?.message}
          >
            <select
              id="lock-preset"
              aria-invalid={Boolean(errors.preset)}
              className="kn-input"
              {...register('preset')}
            >
              <option value="">{t('users.dialog.lock.presetPlaceholder')}</option>
              {LOCK_REASON_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {t(`users.lockReasons.${preset}`)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="lock-detail"
            label={t('users.dialog.lock.detailLabel')}
            error={errors.detail?.message}
          >
            <textarea
              id="lock-detail"
              rows={3}
              aria-invalid={Boolean(errors.detail)}
              placeholder={t('users.dialog.lock.detailPlaceholder')}
              className="kn-input resize-y"
              {...register('detail')}
            />
          </FormField>
        </div>
      ) : (
        <div className="space-y-4">
          {ownedStoreName && (
            <div role="note" className="admin-alert admin-alert-warning">
              <p>{t('users.dialog.unlock.ownsStore', { store: ownedStoreName })}</p>
            </div>
          )}

          <FormField
            id="unlock-note"
            label={t('users.dialog.unlock.noteLabel')}
            error={errors.note?.message}
          >
            <textarea
              id="unlock-note"
              rows={3}
              placeholder={t('users.dialog.unlock.notePlaceholder')}
              className="kn-input resize-y"
              {...register('note')}
            />
          </FormField>
        </div>
      )}
    </ConfirmDialog>
  )
}
