import { useState } from 'react'
import { FilePlus2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { InvalidAccountDialog } from './InvalidAccountDialog'
import { validateProofFile } from '@/services/files/fileUploadService'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

export function SettlementEvidenceUpload({ storeSettlement, onSubmit, isSubmitting, submitError }) {
  const { t } = useTranslation()
  const [files, setFiles] = useState([])
  const [note, setNote] = useState('')
  const [validationError, setValidationError] = useState('')
  const [reviewing, setReviewing] = useState(false)

  function handleSelectFiles(event) {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''

    if (selected.length === 0) return

    try {
      const nextFiles = [...files, ...selected]

      if (nextFiles.length > 5) {
        throw new Error(t('settlements.detail.maxFiles'))
      }

      for (const file of selected) {
        validateProofFile(file)
      }

      setFiles(nextFiles)
      setValidationError('')
    } catch (error) {
      setValidationError(error.message || getApiErrorMessage(error, t))
    }
  }

  function removeFile(index) {
    setFiles((current) => current.filter((_, i) => i !== index))
    setValidationError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setValidationError('')

    if (files.length === 0) {
      setValidationError(t('settlements.detail.fileRequired'))
      return
    }

    if (note.length > 255) {
      setValidationError(t('settlements.detail.noteTooLong'))
      return
    }

    await onSubmit({ files, note })
  }

  return (
    <section className="admin-card">
      <h2 className="admin-card-title">{t('settlements.detail.completeTitle')}</h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" hidden={reviewing}>
        <div>
          <label className="mb-2 block text-sm font-medium">
            {t('settlements.detail.evidenceFiles')}
          </label>

          <input
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            onChange={handleSelectFiles}
            disabled={isSubmitting || files.length >= 5}
            className="kn-input w-full"
          />

          <p className="mt-1 text-xs text-muted-foreground">{t('settlements.detail.fileHint')}</p>
        </div>

        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((file, index) => (
              <li
                key={`${file.name}-${file.lastModified}-${index}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border p-2"
              >
                <span className="min-w-0 break-all text-sm">{file.name}</span>

                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  disabled={isSubmitting}
                  aria-label={t('actions.remove')}
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div>
          <label htmlFor="settlement-note" className="mb-2 block text-sm font-medium">
            {t('settlements.detail.note')}
          </label>

          <textarea
            id="settlement-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={255}
            rows={3}
            disabled={isSubmitting}
            placeholder={t('settlements.detail.notePlaceholder')}
            className="kn-input w-full"
          />

          <p className="mt-1 text-right text-xs text-muted-foreground">{note.length}/255</p>
        </div>

        {(validationError || submitError) && (
          <div role="alert" className="admin-alert admin-alert-error">
            {validationError || getApiErrorMessage(submitError, t)}
          </div>
        )}

        <Button type="submit" disabled={isSubmitting || files.length === 0}>
          <FilePlus2 aria-hidden="true" className="size-4" />
          {isSubmitting
            ? t('settlements.detail.submitting')
            : t('settlements.detail.completeButton')}
        </Button>
      </form>
      {storeSettlement &&
        !files.length &&
        !note.trim() &&
        !submitError &&
        !isSubmitting &&
        (reviewing ? (
          <InvalidAccountDialog settlement={storeSettlement} onClose={() => setReviewing(false)} />
        ) : (
          <Button
            type="button"
            className="mt-4"
            variant="outline"
            onClick={() => setReviewing(true)}
          >
            {t('invalidAccount.action')}
          </Button>
        ))}
    </section>
  )
}
