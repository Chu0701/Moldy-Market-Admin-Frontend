
import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { createWithdrawalReasonSchema } from '@/features/withdrawals/schemas/withdrawalReasonSchema'
import { formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import {
  uploadTransferEvidence,
  validateProofFile,
} from '@/services/files/fileUploadService'

/**
 * @param {{
 *   pendingAction: {
 *     action: 'approve' | 'complete' | 'reject' | 'fail',
 *     withdrawal: import('@/services/withdrawals/adminWithdrawalService').WithdrawalResponse
 *   } | null,
 *   isSubmitting: boolean,
 *   submitError: unknown,
 *   onConfirm: (payload?: string | {
 *     fileIds: string[],
 *     note: string
 *   }) => Promise<void>,
 *   onClose: () => void
 * }} props
 */
export function WithdrawalActionDialog({
  pendingAction,
  isSubmitting,
  submitError,
  onConfirm,
  onClose,
}) {
  const { t, i18n } = useTranslation()

  const needsReason =
    pendingAction?.action === 'reject' || pendingAction?.action === 'fail'

  const needsEvidence = pendingAction?.action === 'complete'

  const schema = useMemo(() => createWithdrawalReasonSchema(t), [t])

  const [evidenceFiles, setEvidenceFiles] = useState([])
  const [note, setNote] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { reason: '' },
  })

  if (!pendingAction) return null

  const { action, withdrawal } = pendingAction
  const isDestructive = needsReason
  const amountText = formatVnd(withdrawal.amount, i18n.language)

  const errorText = submitError
    ? getApiErrorMessage(submitError, t)
    : uploadError || null

  function handleEvidenceChange(event) {
    const selectedFiles = Array.from(event.target.files ?? [])

    // Reset the native input so selecting the same file again triggers change.
    event.target.value = ''

    if (selectedFiles.length === 0) return

    if (evidenceFiles.length + selectedFiles.length > 5) {
      setUploadError(
        t('withdrawals.dialog.evidenceMaxFiles', {
          defaultValue: 'You can upload up to 5 evidence files.',
        }),
      )
      return
    }

    try {
      selectedFiles.forEach(validateProofFile)

      setEvidenceFiles((current) => [...current, ...selectedFiles])
      setUploadError('')
    } catch (error) {
      setUploadError(getApiErrorMessage(error, t))
    }
  }

  function handleRemoveEvidence(index) {
    setEvidenceFiles((current) =>
      current.filter((_, fileIndex) => fileIndex !== index),
    )
    setUploadError('')
  }

  async function runReasonConfirm(reason) {
    try {
      await onConfirm(reason)
    } catch {
      // Mutation errors are rendered by ConfirmDialog.
    }
  }

  async function runEvidenceConfirm() {
    if (evidenceFiles.length === 0) {
      setUploadError(
        t('withdrawals.dialog.evidenceRequired', {
          defaultValue: 'Please upload at least one transfer evidence file.',
        }),
      )
      return
    }

    setIsUploading(true)
    setUploadError('')

    try {
      // Upload each file and collect its backend file ID.
      const uploadedFiles = await Promise.all(
        evidenceFiles.map((file) => uploadTransferEvidence(file)),
      )

      const fileIds = uploadedFiles.map((file) => file.fileId)

      await onConfirm({
        fileIds,
        note: note.trim(),
      })
    } catch (error) {
      setUploadError(getApiErrorMessage(error, t))
    } finally {
      setIsUploading(false)
    }
  }

  function handleConfirmClick() {
    if (needsReason) {
      void handleSubmit((values) => runReasonConfirm(values.reason))()
      return
    }

    if (needsEvidence) {
      void runEvidenceConfirm()
      return
    }

    void onConfirm()
  }

  const submitting = isSubmitting || isUploading

  return (
    <ConfirmDialog
      open={Boolean(pendingAction)}
      title={t(`withdrawals.dialog.${action}.title`, {
        id: withdrawal.id,
      })}
      description={t(`withdrawals.dialog.${action}.description`, {
        amount: amountText,
        holder: withdrawal.bankAccountHolder,
        bank: withdrawal.bankName,
      })}
      confirmLabel={t(`withdrawals.actions.${action}`)}
      confirmVariant={isDestructive ? 'destructive' : 'default'}
      confirmDisabled={needsEvidence && evidenceFiles.length === 0}
      isSubmitting={submitting}
      errorMessage={errorText}
      onConfirm={handleConfirmClick}
      onClose={onClose}
    >
      {needsReason && (
        <FormField
          id="withdrawal-reason"
          label={t('withdrawals.dialog.reasonLabel')}
          error={errors.reason?.message}
        >
          <textarea
            id="withdrawal-reason"
            rows={3}
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={
              errors.reason ? 'withdrawal-reason-error' : undefined
            }
            placeholder={t('withdrawals.dialog.reasonPlaceholder')}
            className="kn-input resize-y"
            {...register('reason')}
          />
        </FormField>
      )}

      {needsEvidence && (
        <div className="space-y-4">
          <FormField
            id="withdrawal-evidence"
            label={t('withdrawals.dialog.evidenceLabel', {
              defaultValue: 'Transfer evidence',
            })}
          >
            <input
              id="withdrawal-evidence"
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={handleEvidenceChange}
              disabled={submitting || evidenceFiles.length >= 5}
              className="kn-input"
            />

            <p className="mt-1 text-xs text-muted-foreground">
              {t('withdrawals.dialog.evidenceHint', {
                defaultValue:
                  'JPG, PNG, WebP (max 5 MB) or PDF (max 20 MB). Up to 5 files.',
              })}
            </p>
          </FormField>

          {evidenceFiles.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {t('withdrawals.dialog.selectedEvidence', {
                  defaultValue: 'Selected files',
                })}
              </p>

              <ul className="space-y-2">
                {evidenceFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${file.size}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-md border p-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>

                    <button
                      type="button"
                      className="text-sm text-destructive"
                      disabled={submitting}
                      onClick={() => handleRemoveEvidence(index)}
                    >
                      {t('actions.remove', { defaultValue: 'Remove' })}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <FormField
            id="withdrawal-transfer-note"
            label={t('withdrawals.dialog.noteLabel', {
              defaultValue: 'Note (optional)',
            })}
          >
            <textarea
              id="withdrawal-transfer-note"
              rows={3}
              maxLength={255}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={submitting}
              placeholder={t('withdrawals.dialog.notePlaceholder', {
                defaultValue: 'Add a note about this bank transfer...',
              })}
              className="kn-input resize-y"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {note.length}/255
            </p>
          </FormField>
        </div>
      )}
    </ConfirmDialog>
  )
}
