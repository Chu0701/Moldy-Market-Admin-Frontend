import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

const TONE_MAP = {
  product: { ACTIVE: 'success', HIDDEN: 'muted', SOLD: 'info', REMOVED: 'destructive' },
  store: { ACTIVE: 'success', BLOCKED: 'destructive' },
  user: { ACTIVE: 'success', LOCKED: 'destructive', PENDING_VERIFICATION: 'warning' },
  dispute: {
    OPEN: 'warning',
    PENDING_APPROVAL: 'info',
    APPROVED: 'success',
    REJECTED: 'destructive',
    CANCELLED: 'muted',
  },
  withdrawal: {
    REQUESTED: 'warning',
    PROCESSING: 'info',
    COMPLETED: 'success',
    REJECTED: 'destructive',
    FAILED: 'destructive',
    CANCELLED: 'muted',
  },
  voucher: {
    ACTIVE: 'success',
    EXPIRED: 'warning',
    OUT_OF_STOCK: 'info',
    INACTIVE: 'muted',
  },
  issuer: {
    PLATFORM: 'info',
    STORE: 'muted',
  },
}

const I18N_PREFIX = {
  product: 'adminProducts.status',
  store: 'adminStores.status',
  user: 'users.status',
  dispute: 'disputes.status',
  withdrawal: 'withdrawals.status',
  voucher: 'vouchers.status',
  issuer: 'vouchers.issuer',
}

/**
 * @param {{
 *   type: 'product' | 'store' | 'user' | 'dispute' | 'withdrawal' | 'voucher' | 'issuer',
 *   value?: string | null,
 *   className?: string
 * }} props
 */
export function StatusBadge({ type, value, className }) {
  const { t } = useTranslation()
  const tone = TONE_MAP[type]?.[value] ?? 'muted'
  const prefix = I18N_PREFIX[type]
  const label = value && prefix ? t(`${prefix}.${value}`, { defaultValue: value }) : (value ?? '—')

  return (
    <span className={cn('admin-status-badge', className)} data-tone={tone}>
      <span aria-hidden="true" className="admin-status-dot" />
      <span>{label}</span>
    </span>
  )
}
