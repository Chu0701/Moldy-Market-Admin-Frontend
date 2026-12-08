import { createContext, useCallback, useContext, useEffect, useRef } from 'react'

export const ConfirmContext = createContext(null)

/**
 * @typedef {object} ConfirmationOptions
 * @property {string} title
 * @property {string} description
 * @property {string} [targetLabel]
 * @property {'normal' | 'warning' | 'danger'} [severity]
 * @property {string} confirmText
 * @property {string} [cancelText]
 * @property {{ label: string, minLength?: number, maxLength?: number }} [requireReason]
 * @property {string} [requireTypedText]
 * @property {(payload: { reason?: string }) => Promise<unknown>} [onConfirm]
 * @property {(error: unknown) => string} [getErrorMessage]
 * @property {(error: unknown) => boolean} [canRetry]
 */

/** @returns {{ confirm: (options: ConfirmationOptions) => Promise<boolean | { reason: string }>, isOpen: boolean }} */
export function useConfirm() {
  const context = useContext(ConfirmContext)
  const owner = useRef(null)
  const request = context?.confirm
  const confirm = useCallback((options) => request(options, owner), [request])
  const cancel = context?.cancel
  useEffect(() => () => cancel?.(owner), [cancel])
  if (!context) throw new Error('useConfirm requires ConfirmProvider')
  return { confirm, isOpen: context.isOpen }
}
