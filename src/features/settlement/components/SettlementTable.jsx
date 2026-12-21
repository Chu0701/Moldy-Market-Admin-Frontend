
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { formatDateTime, formatVnd } from '@/lib/formatters'

/**
 * @param {{
 *   settlements: import('@/services/settlements/adminSettlementService').AdminSettlementResponse[],
 *   onSelectPage: (page: number) => void,
 *   page: number,
 *   hasNext: boolean,
 *   isFetching: boolean
 * }} props
 */
export function SettlementTable({
  settlements,
  onSelectPage,
  page,
  hasNext,
  isFetching,
}) {
  const { t, i18n } = useTranslation()

  return (
    <div className="space-y-4">
      <div className="kn-table-card">
        <div className="kn-table-scroll">
          <table className="kn-table">
            <thead>
              <tr>
                <th>{t('settlements.columns.order')}</th>
                <th>{t('settlements.columns.seller')}</th>
                <th>{t('settlements.columns.bank')}</th>
                <th className="kn-table-num">
                  {t('settlements.columns.payout')}
                </th>
                <th>{t('settlements.columns.requestedAt')}</th>
                <th>{t('settlements.columns.status')}</th>
                <th className="text-right">
                  {t('settlements.columns.actions')}
                </th>
              </tr>
            </thead>

            <tbody>
              {settlements.map((item) => (
                <tr key={item.orderId}>
                  <td>
                    <p className="font-mono text-xs font-semibold">
                      {item.orderCode}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.orderId}
                    </p>
                  </td>

                  <td>
                    <p className="font-mono text-xs">{item.sellerId}</p>
                  </td>

                  <td>
                    <p className="font-medium text-foreground">
                      {item.bankName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.accountHolderName}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {item.bankAccountNumber}
                    </p>
                  </td>

                  <td className="kn-table-num font-semibold">
                    {formatVnd(item.sellerPayoutAmount, i18n.language)}
                  </td>

                  <td className="text-xs whitespace-nowrap text-muted-foreground">
                    {item.settlementRequestedAt
                      ? formatDateTime(
                          item.settlementRequestedAt,
                          i18n.language,
                        )
                      : '—'}
                  </td>

                  <td>
                    <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                      {item.state}
                    </span>
                  </td>

                  <td>
                    <div className="admin-row-actions">
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/settlements/${item.orderId}`}>
                          {t('settlements.actions.viewDetail')}
                        </Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {t('settlements.pagination.page', { page: page + 1 })}
        </p>

        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={page === 0 || isFetching}
            onClick={() => onSelectPage(page - 1)}
          >
            {t('actions.previous')}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!hasNext || isFetching}
            onClick={() => onSelectPage(page + 1)}
          >
            {t('actions.next')}
          </Button>
        </div>
      </div>
    </div>
  )
}
