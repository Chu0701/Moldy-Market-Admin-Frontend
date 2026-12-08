import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { ConfirmDialog } from '@/components/confirmation/ConfirmDialog'
import { ConfirmContext } from '@/components/confirmation/confirmContext'
import { getAccessToken, subscribeToAccessToken } from '@/lib/tokenStorage'

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null)
  const active = useRef(null)
  const counter = useRef(0)
  const startedRequest = useRef(null)
  const markStarted = useCallback((id) => {
    startedRequest.current = id
  }, [])

  const confirm = useCallback((options, owner) => {
    if (active.current) return Promise.resolve(false)
    return new Promise((resolve) => {
      const request = {
        id: ++counter.current,
        options,
        resolve,
        owner,
        trigger: document.activeElement,
      }
      active.current = request
      setDialog({ request, open: true })
    })
  }, [])

  const settle = useCallback((request, result) => {
    if (active.current !== request) return
    active.current = null
    setDialog({ request, open: false })
    request.resolve(result)
  }, [])

  const cancel = useCallback(
    (owner) => {
      const request = active.current
      if (request?.owner === owner && startedRequest.current !== request.id) settle(request, false)
    },
    [settle],
  )

  const clearClosed = useCallback((request) => {
    setDialog((current) => (current?.request === request && !current.open ? null : current))
  }, [])

  useEffect(
    () => () => {
      active.current?.resolve(false)
      active.current = null
    },
    [],
  )

  useEffect(
    () =>
      subscribeToAccessToken(() => {
        const request = active.current
        if (request && !getAccessToken()) settle(request, false)
      }),
    [settle],
  )

  const isOpen = Boolean(dialog?.open)
  const value = useMemo(() => ({ confirm, cancel, isOpen }), [confirm, cancel, isOpen])

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {dialog && (
        <ConfirmDialog
          key={dialog.request.id}
          request={dialog.request}
          open={dialog.open}
          onSettle={settle}
          onClosed={clearClosed}
          onStarted={markStarted}
        />
      )}
    </ConfirmContext.Provider>
  )
}
