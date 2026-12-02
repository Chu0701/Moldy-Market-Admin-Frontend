import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

export const ANALYTICS_RANGES = /** @type {const} */ (['7d', '30d', '90d'])

const RANGE_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
}

/**
 * Formats a Date in local calendar parts as YYYY-MM-DD.
 * @param {Date} date
 */
function formatLocalDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Computes inclusive ISO date bounds for a preset analytics range.
 * @param {'7d' | '30d' | '90d'} rangeKey
 * @param {Date} [now]
 */
export function resolveAnalyticsDateRange(rangeKey = '30d', now = new Date()) {
  const days = RANGE_DAYS[rangeKey] ?? RANGE_DAYS['30d']
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = new Date(end)
  start.setDate(end.getDate() - (days - 1))
  return {
    from: formatLocalDate(start),
    to: formatLocalDate(end),
  }
}

/**
 * Fetches platform-wide admin analytics overview (GMV, revenue, escrow/withdrawals, daily trend, rankings).
 * @param {{ from?: string, to?: string, signal?: AbortSignal }} [options]
 */
export async function getAdminAnalyticsOverview({ from, to, signal } = {}) {
  const params = {}
  if (from) params.from = from
  if (to) params.to = to

  const response = await apiClient.get('/api/v1/admin/analytics/overview', {
    params,
    signal,
  })
  return unwrap(response)
}
