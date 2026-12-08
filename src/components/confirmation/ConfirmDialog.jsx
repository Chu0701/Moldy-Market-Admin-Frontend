import { AlertTriangle, Info, LoaderCircle, ShieldAlert } from 'lucide-react'
import { AlertDialog } from 'radix-ui'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

const icons = { normal: Info, warning: AlertTriangle, danger: ShieldAlert }

export function ConfirmDialog({ request, open, onSettle, onClosed, onStarted }) {
  const { t } = useTranslation()
  const fieldId = useId()
  const pending = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [reason, setReason] = useState('')
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [retryBlocked, setRetryBlocked] = useState(false)
  const {
    title,
    description,
    targetLabel,
    severity = 'normal',
    confirmText,
    cancelText,
    requireReason,
    requireTypedText,
    onConfirm,
    getErrorMessage,
    canRetry,
  } = request.options
  const Icon = icons[severity] ?? Info
  const trimmed = reason.trim()
  const reasonValid = !requireReason || trimmed.length >= (requireReason.minLength ?? 1)
  const phraseValid =
    !requireTypedText || typed.normalize('NFC') === requireTypedText.normalize('NFC')
  const valid = reasonValid && phraseValid

  async function submit(event) {
    event.preventDefault()
    event.stopPropagation()
    if (!open || !valid || retryBlocked || pending.current) return
    pending.current = true
    onStarted(request.id)
    setSubmitting(true)
    setError('')
    const payload = requireReason ? { reason: trimmed } : {}
    try {
      await onConfirm?.(payload)
      onSettle(request, requireReason ? payload : true)
    } catch (failure) {
      setError(getErrorMessage?.(failure) || t('confirmation.error'))
      setRetryBlocked(canRetry?.(failure) === false)
      pending.current = false
      setSubmitting(false)
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending.current) onSettle(request, false)
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="confirmation-overlay" />
        <AlertDialog.Content
          className="confirmation-panel"
          data-severity={severity}
          aria-busy={submitting}
          onEscapeKeyDown={(event) => {
            if (pending.current) event.preventDefault()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (request.trigger?.isConnected) request.trigger.focus()
            onClosed(request)
          }}
        >
          <header className="confirmation-heading">
            <span className="confirmation-icon">
              <Icon aria-hidden="true" />
            </span>
            <div>
              <AlertDialog.Title className="confirmation-title">{title}</AlertDialog.Title>
              <AlertDialog.Description asChild>
                <div>
                  {targetLabel && <p className="confirmation-target">{targetLabel}</p>}
                  <p className="confirmation-description">{description}</p>
                </div>
              </AlertDialog.Description>
            </div>
          </header>
          <form className="confirmation-form" onSubmit={submit}>
            {requireReason && (
              <label className="confirmation-field">
                {requireReason.label}
                <textarea
                  id={fieldId + '-reason'}
                  rows={3}
                  value={reason}
                  disabled={submitting}
                  maxLength={requireReason.maxLength}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            )}
            {requireTypedText && (
              <label className="confirmation-field">
                {t('confirmation.typeToConfirm', { text: requireTypedText })}
                <input
                  id={fieldId + '-typed'}
                  type="text"
                  value={typed}
                  disabled={submitting}
                  autoComplete="off"
                  onChange={(event) => setTyped(event.target.value)}
                />
              </label>
            )}
            {error && (
              <p className="confirmation-error" role="alert">
                {error}
              </p>
            )}
            <div className="confirmation-actions">
              <AlertDialog.Cancel asChild>
                <Button type="button" variant="outline" disabled={submitting}>
                  {cancelText || t('actions.cancel')}
                </Button>
              </AlertDialog.Cancel>
              <Button
                type="submit"
                variant={severity === 'danger' ? 'destructive' : 'default'}
                disabled={!valid || retryBlocked || submitting}
              >
                {submitting && (
                  <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
                )}
                {submitting ? t('confirmation.pending') : confirmText}
              </Button>
            </div>
          </form>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
