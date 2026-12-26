import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext, useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { useAdminOrders } from '@/features/orders/hooks/useAdminOrders'
import { downloadCsv, formatCsvDateTime, toCsvNumber } from '@/lib/csvExport'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { exportAllFilteredAdminOrders, MAX_EXPORT_PAGES } from '@/services/orders/adminOrderService'
import { OrderShippingAction } from '@/features/orders/components/OrderShippingAction'

const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)
const SEARCH_DEBOUNCE_MS = 400
const EXPORT_ROW_LIMIT = MAX_EXPORT_PAGES * 100
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PENDING_CONFIRMED',
  'CONFIRMED',
  'SHIPPING',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'DISPUTED',
  'REFUNDED',
]

function isValidIsoDate(value) {
  if (!value || !ISO_DATE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

function parseFilters(searchParams) {
  const requestedStatus = searchParams.get('status')
  const requestedPage = Number(searchParams.get('page'))
  const requestedFrom = searchParams.get('from') ?? ''
  const requestedTo = searchParams.get('to') ?? ''
  return {
    status: ORDER_STATUSES.includes(requestedStatus) ? requestedStatus : '',
    keyword: (searchParams.get('keyword') ?? '').trim(),
    from: isValidIsoDate(requestedFrom) ? requestedFrom : '',
    to: isValidIsoDate(requestedTo) ? requestedTo : '',
    page:
      Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= MAX_PAGE
        ? requestedPage
        : 1,
  }
}

function buildSearchParams(next) {
  const params = new URLSearchParams()
  if (next.page > 1) params.set('page', String(next.page))
  if (next.status) params.set('status', next.status)
  if (next.keyword) params.set('keyword', next.keyword)
  if (next.from) params.set('from', next.from)
  if (next.to) params.set('to', next.to)
  return params
}

export default function OrdersPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const canView = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true

  const filters = parseFilters(searchParams)
  const { status, keyword, from, to, page } = filters
  const dateRangeInvalid = Boolean(from && to && from > to)

  const [keywordInput, setKeywordInput] = useState(keyword)
  const [prevKeyword, setPrevKeyword] = useState(keyword)
  if (prevKeyword !== keyword) {
    setPrevKeyword(keyword)
    if (keywordInput.trim() !== keyword) {
      setKeywordInput(keyword)
    }
  }

  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [exportTruncated, setExportTruncated] = useState(false)
  const exportAbortRef = useRef(null)

  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort()
    }
  }, [])

  const orders = useAdminOrders({
    adminId: profile?.id,
    canView: canView && !dateRangeInvalid,
    page,
    size: PAGE_SIZE,
    status,
    keyword,
    from,
    to,
  })

  const abortExport = useCallback(() => {
    if (exportAbortRef.current) {
      exportAbortRef.current.abort()
      exportAbortRef.current = null
    }
    setIsExporting(false)
    setExportError('')
    setExportTruncated(false)
  }, [])

  function updateFilters(patch) {
    abortExport()
    setSearchParams((prev) => {
      const current = parseFilters(prev)
      return buildSearchParams({ ...current, page: 1, ...patch })
    })
  }

  function clearFilters() {
    abortExport()
    setKeywordInput('')
    setSearchParams(new URLSearchParams())
  }

  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keyword) return undefined
    const timer = setTimeout(() => {
      abortExport()
      setSearchParams((prev) => {
        const current = parseFilters(prev)
        if (current.keyword === trimmed) return prev
        return buildSearchParams({ ...current, page: 1, keyword: trimmed })
      })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [keywordInput, keyword, setSearchParams, abortExport])

  async function handleExportCsv() {
    if (isExporting || dateRangeInvalid) return
    exportAbortRef.current?.abort()
    const controller = new AbortController()
    exportAbortRef.current = controller
    setIsExporting(true)
    setExportError('')
    setExportTruncated(false)

    try {
      const { rows: exportedRows, truncated } = await exportAllFilteredAdminOrders({
        status,
        keyword,
        from,
        to,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return

      downloadCsv({
        filenamePrefix: 'orders',
        columns: [
          { header: t('adminOrders.csv.id'), value: (row) => row.id },
          { header: t('adminOrders.csv.orderCode'), value: (row) => row.orderCode },
          { header: t('adminOrders.csv.status'), value: (row) => row.status },
          {
            header: t('adminOrders.csv.totalAmount'),
            value: (row) => toCsvNumber(row.totalAmount),
          },
          {
            header: t('adminOrders.csv.createdAt'),
            value: (row) => formatCsvDateTime(row.createdAt),
          },
        ],
        rows: exportedRows,
      })
      if (truncated) setExportTruncated(true)
    } catch (error) {
      if (
        controller.signal.aborted ||
        error?.name === 'AbortError' ||
        error?.code === 'ERR_CANCELED'
      ) {
        return
      }
      setExportError(getApiErrorMessage(error, t))
    } finally {
      if (exportAbortRef.current === controller) {
        exportAbortRef.current = null
        setIsExporting(false)
      }
    }
  }

  if (!canView || orders.error?.status === 403) return <ForbiddenState />

  const hasNext = !dateRangeInvalid && orders.data?.hasNext === true
  const rows = dateRangeInvalid ? [] : (orders.data?.content ?? [])
  const hasActiveFilters = Boolean(status || keyword || from || to)

  return (
    <section className="admin-page" aria-labelledby="admin-orders-heading">
      <PageHeader
        headingId="admin-orders-heading"
        title={t('adminOrders.title')}
        description={t('adminOrders.subtitle')}
        actions={
          <>
            {profile.roles?.includes('ADMIN') && (
              <Button asChild variant="outline" size="sm">
                <Link to="/orders/reconciliation">{t('reconcile.title')}</Link>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleExportCsv()}
              disabled={isExporting || dateRangeInvalid || !orders.isSuccess || rows.length === 0}
            >
              <Download aria-hidden="true" className="size-3.5" />
              {isExporting ? t('actions.exportingCsv') : t('actions.exportCsv')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void orders.refetch()}
              disabled={orders.isFetching || dateRangeInvalid}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn('size-3.5', orders.isFetching && 'animate-spin')}
              />
              {t('actions.refresh')}
            </Button>
          </>
        }
      />

      {exportTruncated && (
        <div role="status" className="admin-alert admin-alert-warning">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{t('adminOrders.exportTruncated', { limit: EXPORT_ROW_LIMIT })}</span>
        </div>
      )}

      {exportError && (
        <div role="alert" className="admin-alert admin-alert-error">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      <div className="admin-toolbar">
        <div className="admin-filter-group">
          <select
            aria-label={t('adminOrders.statusFilter')}
            value={status}
            onChange={(event) => updateFilters({ status: event.target.value })}
            className="kn-input admin-select"
          >
            <option value="">{t('adminOrders.allStatuses')}</option>
            {ORDER_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`adminOrders.status.${value}`)}
              </option>
            ))}
          </select>

          <div className="admin-date-field" data-invalid={dateRangeInvalid}>
            <label htmlFor="orders-from-date">{t('adminOrders.fromDate')}</label>
            <input
              id="orders-from-date"
              type="date"
              aria-invalid={dateRangeInvalid}
              value={from}
              onChange={(event) => updateFilters({ from: event.target.value })}
              className="admin-date-input"
            />
          </div>

          <div className="admin-date-field" data-invalid={dateRangeInvalid}>
            <label htmlFor="orders-to-date">{t('adminOrders.toDate')}</label>
            <input
              id="orders-to-date"
              type="date"
              aria-invalid={dateRangeInvalid}
              value={to}
              onChange={(event) => updateFilters({ to: event.target.value })}
              className="admin-date-input"
            />
          </div>

          {hasActiveFilters && (
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              <X aria-hidden="true" className="size-3.5" />
              {t('actions.clearFilters')}
            </Button>
          )}
        </div>

        <div className="admin-search-wrap">
          <Search aria-hidden="true" className="admin-search-icon" />
          <input
            type="search"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            aria-label={t('adminOrders.searchPlaceholder')}
            placeholder={t('adminOrders.searchPlaceholder')}
            className="kn-input admin-search-input"
          />
        </div>
      </div>

      {dateRangeInvalid && (
        <div role="alert" className="admin-alert admin-alert-error">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{t('adminOrders.invalidDateRange')}</span>
        </div>
      )}

      {!dateRangeInvalid && orders.isPending && <TableSkeleton columns={4} />}
      {!dateRangeInvalid && orders.isError && (
        <ErrorState
          title={t('adminOrders.loadError')}
          description={getApiErrorMessage(orders.error, t)}
          onRetry={() => void orders.refetch()}
          isRetrying={orders.isFetching}
        />
      )}

      {!dateRangeInvalid && orders.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t('adminOrders.emptyTitle')}
          description={t('adminOrders.emptyDescription')}
        />
      )}

      {!dateRangeInvalid && orders.isSuccess && rows.length > 0 && (
        <div className="kn-table-card">
          <div className="kn-table-scroll">
            <table className="kn-table" aria-labelledby="admin-orders-heading">
              <thead>
                <tr>
                  <th scope="col">{t('adminOrders.orderCode')}</th>
                  <th scope="col">{t('adminOrders.statusLabel')}</th>
                  <th scope="col" className="kn-table-num">
                    {t('adminOrders.totalAmount')}
                  </th>
                  <th scope="col">{t('adminOrders.createdAt')}</th>
                  <th scope="col">{t('adminOrders.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order.id}>
                    <td className="whitespace-nowrap">
                      <Link
                        to={{
                          pathname: `/orders/${order.id}`,
                          search: searchParams.toString(),
                        }}
                        className="font-mono text-xs font-medium text-foreground underline-offset-4 hover:underline"
                      >
                        {order.orderCode}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge type="order" value={order.status} />
                    </td>
                    <td className="kn-table-num font-medium">
                      {formatVnd(order.totalAmount, i18n.language)}
                    </td>
                    <td className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(order.createdAt, i18n.language)}
                    </td>
                    <td>
                      {/* shipping simulator the same as detail page*/}
                      <div className="flex flex-wrap items-center gap-2">
                        <OrderShippingAction
                          order={order}
                          adminId={profile?.id}
                          refreshing={orders.isFetching}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!dateRangeInvalid && (page > 1 || hasNext) && (
        <nav className="admin-pagination" aria-label={t('adminOrders.pagination')}>
          <span aria-live="polite" className="tabular-nums">
            {t('adminOrders.page', { page })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page === 1 || orders.isFetching}
              onClick={() => updateFilters({ page: page - 1 })}
            >
              <ChevronLeft aria-hidden="true" className="size-3.5" />
              {t('adminOrders.previous')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasNext || page >= MAX_PAGE || orders.isFetching}
              onClick={() => updateFilters({ page: page + 1 })}
            >
              {t('adminOrders.next')}
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </nav>
      )}
    </section>
  )
}
