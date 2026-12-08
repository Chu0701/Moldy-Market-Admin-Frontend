import { AlertDialog } from 'radix-ui'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

export function CategoryConfirm({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
  busy = false,
  disabled = false,
  error,
  destructive = false,
}) {
  const { t } = useTranslation()
  return (
    <AlertDialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="category-modal-backdrop" />
        <AlertDialog.Content
          className="admin-dialog-panel category-modal"
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault()
          }}
        >
          <AlertDialog.Title className="admin-card-title">{title}</AlertDialog.Title>
          <AlertDialog.Description className="category-modal-description">
            {description}
          </AlertDialog.Description>
          {error && (
            <p className="admin-alert admin-alert-error" role="alert">
              {error}
            </p>
          )}
          <div className="admin-dialog-footer">
            <AlertDialog.Cancel asChild>
              <Button type="button" variant="outline" disabled={busy}>
                {t(confirmLabel ? 'actions.cancel' : 'actions.close')}
              </Button>
            </AlertDialog.Cancel>
            {confirmLabel && (
              <Button
                type="button"
                variant={destructive ? 'destructive' : 'default'}
                disabled={busy || disabled}
                onClick={onConfirm}
              >
                {busy ? t('actions.submitting') : confirmLabel}
              </Button>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
