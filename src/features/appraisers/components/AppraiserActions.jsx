import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { updateAdminAppraiserStatus } from '@/services/appraisers/adminAppraiserService'

const ACTIONS_BY_STATUS = {
  PENDING: ['approve', 'reject'],
  ACTIVE: ['suspend'],
  SUSPENDED: ['resume'],
}
const MAX_REASON_LENGTH = 2000

function isFuture(timestamp) {
  return timestamp.getTime() > Date.now()
}

function stateChanged(error) {
  return error?.code === 'APPRAISER_STATUS_INVALID_FOR_UPDATE' || error?.status === 409
}

export function AppraiserActions({ appraiser, adminId, refreshing, allowedActions }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const reasonId = useId()
  const untilId = useId()
  const [selected, setSelected] = useState(null)
  const [reason, setReason] = useState('')
  const [until, setUntil] = useState('')
  const [validation, setValidation] = useState(null)
  const submissionLock = useRef(false)
  const actions = (ACTIONS_BY_STATUS[appraiser.status] ?? []).filter(
    (action) => !allowedActions || allowedActions.includes(action),
  )
  const needsReason = selected === 'reject' || selected === 'suspend'
  const closeDialog = useCallback(() => setSelected(null), [])

  function refreshAppraisers() {
    const base = ['admin', 'appraisers', adminId]
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: [...base, 'detail', appraiser.id] }),
      queryClient.invalidateQueries({ queryKey: [...base, 'list'] }),
    ])
  }

  const mutation = useMutation({
    mutationFn: ({ action, body }) => updateAdminAppraiserStatus(appraiser.id, action, body),
    retry: false,
    onSuccess: () => {
      closeDialog()
      return refreshAppraisers()
    },
    onError: (error) => {
      if (stateChanged(error) || error.status === 404) {
        closeDialog()
        return refreshAppraisers()
      }
    },
    onSettled: () => {
      submissionLock.current = false
    },
  })

  function openDialog(action) {
    mutation.reset()
    submissionLock.current = false
    setReason('')
    setUntil('')
    setValidation(null)
    setSelected(action)
  }

  function confirm() {
    if (!actions.includes(selected) || refreshing || mutation.isPending || submissionLock.current) {
      return
    }
    const trimmed = reason.trim()
    if (needsReason && !trimmed) {
      setValidation('reasonRequired')
      return
    }
    if (needsReason && trimmed.length > MAX_REASON_LENGTH) {
      setValidation('reasonTooLong')
      return
    }

    let body
    if (selected === 'reject') body = { rejectionReason: trimmed }
    if (selected === 'suspend') {
      const timestamp = until ? new Date(until) : null
      if (timestamp && !isFuture(timestamp)) {
        setValidation('futureDate')
        return
      }
      body = { reason: trimmed, suspensionUntil: timestamp?.toISOString() ?? null }
    }
    setValidation(null)
    submissionLock.current = true
    mutation.mutate({ action: selected, body })
  }

  const actionKey = selected ? `adminAppraisers.detail.actions.${selected}` : null
  const reasonError = ['reasonRequired', 'reasonTooLong'].includes(validation)
    ? t(`adminAppraisers.detail.${validation}`)
    : undefined
  const dateError = validation === 'futureDate' ? t('adminAppraisers.detail.futureDate') : undefined
  const errorMessage = mutation.error
    ? stateChanged(mutation.error)
      ? t('adminAppraisers.detail.stateChanged')
      : getApiErrorMessage(mutation.error, t, 'adminAppraisers.detail.actionFailed')
    : null

  return (
    <>
      {actions.map((action) => (
        <Button
          key={action}
          type="button"
          variant={action === 'reject' || action === 'suspend' ? 'destructive' : 'default'}
          disabled={refreshing || mutation.isPending}
          onClick={() => openDialog(action)}
        >
          {t(`adminAppraisers.detail.actions.${action}.label`)}
        </Button>
      ))}
      {mutation.isSuccess && <p role="status">{t('adminAppraisers.detail.updated')}</p>}
      {!selected && errorMessage && <p role="alert">{errorMessage}</p>}

      {actionKey && (
        <ConfirmDialog
          open
          title={t(`${actionKey}.label`)}
          description={t(`${actionKey}.confirm`, { name: appraiser.fullName || appraiser.email })}
          confirmLabel={t(`${actionKey}.label`)}
          confirmVariant={needsReason ? 'destructive' : 'default'}
          confirmDisabled={refreshing || !actions.includes(selected)}
          isSubmitting={mutation.isPending}
          errorMessage={errorMessage}
          onConfirm={confirm}
          onClose={closeDialog}
        >
          {needsReason && (
            <FormField id={reasonId} label={t('adminAppraisers.detail.reason')} error={reasonError}>
              <textarea
                id={reasonId}
                className="min-h-24 w-full rounded-md border border-border bg-background p-3"
                value={reason}
                maxLength={MAX_REASON_LENGTH}
                required
                disabled={mutation.isPending}
                aria-invalid={Boolean(reasonError)}
                aria-describedby={reasonError ? `${reasonId}-error` : undefined}
                onChange={(event) => {
                  setReason(event.target.value)
                  if (reasonError) setValidation(null)
                }}
              />
            </FormField>
          )}
          {selected === 'suspend' && (
            <FormField
              id={untilId}
              label={t('adminAppraisers.detail.until')}
              hint={t('adminAppraisers.detail.untilHint')}
              error={dateError}
            >
              <Input
                id={untilId}
                type="datetime-local"
                value={until}
                disabled={mutation.isPending}
                aria-invalid={Boolean(dateError)}
                aria-describedby={`${untilId}-${dateError ? 'error' : 'hint'}`}
                onChange={(event) => {
                  setUntil(event.target.value)
                  if (dateError) setValidation(null)
                }}
              />
            </FormField>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
