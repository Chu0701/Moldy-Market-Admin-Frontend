import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { formatVnd } from '@/lib/formatters'

const METRICS = [
  { key: 'gmv', currency: true },
  { key: 'completedRevenue', currency: true },
  { key: 'orderCount', currency: false },
]

function formatShortDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return ''
  const parts = isoDate.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : isoDate
}

function formatCompactTick(value, currency, locale) {
  if (!Number.isFinite(value) || value === 0) return '0'
  if (!currency) return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'vi-VN').format(value)
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`
  return String(Math.round(value))
}

/**
 * Lightweight responsive SVG bar chart for daily GMV, completed revenue, and order count.
 * @param {{
 *   points: Array<{
 *     date: string,
 *     gmv: number,
 *     completedRevenue: number,
 *     orderCount: number,
 *     completedOrderCount: number,
 *   }>
 * }} props
 */
export function DailyRevenueChart({ points }) {
  const { t, i18n } = useTranslation()
  const [metricKey, setMetricKey] = useState('gmv')
  const [selectedIndex, setSelectedIndex] = useState(null)

  const metric = METRICS.find((item) => item.key === metricKey) ?? METRICS[0]
  const safePoints = useMemo(() => (Array.isArray(points) ? points : []), [points])

  const maxValue = useMemo(() => {
    let peak = 0
    for (const point of safePoints) {
      const value = Number(point[metric.key] ?? 0)
      if (value > peak) peak = value
    }
    return peak
  }, [safePoints, metric.key])

  const activeIndex =
    selectedIndex !== null && selectedIndex < safePoints.length
      ? selectedIndex
      : safePoints.length > 0
        ? safePoints.length - 1
        : null
  const activePoint = activeIndex !== null ? safePoints[activeIndex] : null

  const chartWidth = 640
  const chartHeight = 190
  const padTop = 12
  const padBottom = 26
  const plotHeight = chartHeight - padTop - padBottom
  const count = Math.max(safePoints.length, 1)
  const slotWidth = chartWidth / count
  const barWidth = Math.max(4, Math.min(24, slotWidth * 0.68))

  const labelIndices =
    safePoints.length <= 1
      ? [0]
      : Array.from(new Set([0, Math.floor((safePoints.length - 1) / 2), safePoints.length - 1]))

  return (
    <section className="admin-card space-y-4" aria-labelledby="analytics-trend-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="analytics-trend-heading" className="admin-card-title">
            {t('adminAnalytics.trend.title')}
          </h3>
          {activePoint && (
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {t('adminAnalytics.trend.selectedSummary', {
                date: formatShortDate(activePoint.date),
                gmv: formatVnd(activePoint.gmv, i18n.language),
                revenue: formatVnd(activePoint.completedRevenue, i18n.language),
                orders: activePoint.orderCount,
              })}
            </p>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label={t('adminAnalytics.trend.metricGroup')}
        >
          {METRICS.map((item) => (
            <Button
              key={item.key}
              type="button"
              size="sm"
              variant={metricKey === item.key ? 'default' : 'outline'}
              aria-pressed={metricKey === item.key}
              onClick={() => setMetricKey(item.key)}
            >
              {t(`adminAnalytics.trend.metrics.${item.key}`)}
            </Button>
          ))}
        </div>
      </div>

      {safePoints.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t('adminAnalytics.trend.empty')}
        </p>
      ) : (
        <div className="grid grid-cols-[auto_1fr] items-end gap-2">
          <div
            aria-hidden="true"
            className="flex h-[176px] flex-col justify-between pb-6 text-right text-[11px] text-muted-foreground tabular-nums"
          >
            <span>{formatCompactTick(maxValue, metric.currency, i18n.language)}</span>
            <span>{formatCompactTick(maxValue / 2, metric.currency, i18n.language)}</span>
            <span>0</span>
          </div>

          <div className="min-w-0 overflow-x-auto">
            <svg
              role="img"
              aria-label={t('adminAnalytics.trend.chartAria', {
                metric: t(`adminAnalytics.trend.metrics.${metric.key}`),
              })}
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-48 w-full min-w-[320px]"
            >
              <line
                x1="0"
                y1={padTop}
                x2={chartWidth}
                y2={padTop}
                className="stroke-border"
                strokeDasharray="3 3"
              />
              <line
                x1="0"
                y1={padTop + plotHeight / 2}
                x2={chartWidth}
                y2={padTop + plotHeight / 2}
                className="stroke-border"
                strokeDasharray="3 3"
              />
              <line
                x1="0"
                y1={padTop + plotHeight}
                x2={chartWidth}
                y2={padTop + plotHeight}
                className="stroke-border"
              />

              {safePoints.map((point, index) => {
                const value = Number(point[metric.key] ?? 0)
                const ratio = maxValue > 0 ? value / maxValue : 0
                const height = value > 0 ? Math.max(4, ratio * plotHeight) : 2
                const x = index * slotWidth + (slotWidth - barWidth) / 2
                const y = padTop + plotHeight - height
                const isActive = index === activeIndex

                return (
                  <g
                    key={point.date}
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={() => setSelectedIndex(index)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={index * slotWidth}
                      y={padTop}
                      width={slotWidth}
                      height={plotHeight}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx="2"
                      className={
                        value === 0
                          ? 'fill-muted'
                          : isActive
                            ? 'fill-primary'
                            : 'fill-primary/55 hover:fill-primary/80'
                      }
                    >
                      <title>
                        {`${formatShortDate(point.date)}: ${
                          metric.currency
                            ? formatVnd(value, i18n.language)
                            : new Intl.NumberFormat(i18n.language).format(value)
                        }`}
                      </title>
                    </rect>
                  </g>
                )
              })}

              {labelIndices.map((index) => {
                const point = safePoints[index]
                if (!point) return null
                const anchor =
                  index === 0 ? 'start' : index === safePoints.length - 1 ? 'end' : 'middle'
                const x =
                  index === 0
                    ? 2
                    : index === safePoints.length - 1
                      ? chartWidth - 2
                      : index * slotWidth + slotWidth / 2
                return (
                  <text
                    key={point.date}
                    x={x}
                    y={chartHeight - 6}
                    textAnchor={anchor}
                    className="fill-muted-foreground text-[11px]"
                  >
                    {formatShortDate(point.date)}
                  </text>
                )
              })}
            </svg>
          </div>
        </div>
      )}
    </section>
  )
}
