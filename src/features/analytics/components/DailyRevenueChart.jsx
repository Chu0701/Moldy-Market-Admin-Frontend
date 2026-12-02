import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { formatCompactVnd, formatVnd } from '@/lib/formatters'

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

function formatTickValue(value, currency, locale) {
  if (!Number.isFinite(value) || value === 0) return '0'
  if (!currency) return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'vi-VN').format(value)
  return formatCompactVnd(value, locale)
}

/**
 * Interactive SVG area & point trend chart for daily GMV, completed revenue, and order count.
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
  const gradientId = useId()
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

  const chartWidth = 760
  const chartHeight = 228
  const padLeft = 60
  const padRight = 16
  const padTop = 18
  const padBottom = 30
  const plotWidth = chartWidth - padLeft - padRight
  const plotHeight = chartHeight - padTop - padBottom
  const count = Math.max(safePoints.length, 1)
  const stepX = count > 1 ? plotWidth / (count - 1) : 0
  const hitWidth = count > 1 ? plotWidth / count : plotWidth

  const coords = safePoints.map((point, index) => {
    const value = Number(point[metric.key] ?? 0)
    const ratio = maxValue > 0 ? value / maxValue : 0
    const x = count > 1 ? padLeft + index * stepX : padLeft + plotWidth / 2
    const y = padTop + plotHeight - ratio * plotHeight
    return { point, index, value, x, y }
  })

  const linePath = coords
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`)
    .join(' ')

  const baselineY = padTop + plotHeight
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`
      : ''

  const labelIndices =
    safePoints.length <= 1
      ? [0]
      : safePoints.length <= 7
        ? safePoints.map((_, idx) => idx)
        : Array.from(
            new Set([
              0,
              Math.floor((safePoints.length - 1) / 3),
              Math.floor(((safePoints.length - 1) * 2) / 3),
              safePoints.length - 1,
            ]),
          )

  const yTicks = [
    { value: maxValue, y: padTop },
    { value: maxValue / 2, y: padTop + plotHeight / 2 },
    { value: 0, y: baselineY },
  ]

  const activeCoord = activeIndex !== null ? coords[activeIndex] : null

  return (
    <section className="admin-card space-y-4" aria-labelledby="analytics-trend-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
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
        <div className="w-full min-w-0">
          <svg
            role="img"
            aria-label={t('adminAnalytics.trend.chartAria', {
              metric: t(`adminAnalytics.trend.metrics.${metric.key}`),
            })}
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="block h-auto w-full"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--success)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--success)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((tick, tickIndex) => (
              <g key={tickIndex}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={chartWidth - padRight}
                  y2={tick.y}
                  className="stroke-border"
                  strokeDasharray={tick.value === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 10}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground font-sans text-[11px] tabular-nums"
                >
                  {formatTickValue(tick.value, metric.currency, i18n.language)}
                </text>
              </g>
            ))}

            {areaPath && maxValue > 0 && <path d={areaPath} fill={`url(#${gradientId})`} />}

            {linePath && coords.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--success)"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {activeCoord && (
              <line
                x1={activeCoord.x}
                y1={padTop}
                x2={activeCoord.x}
                y2={baselineY}
                className="stroke-foreground/20"
                strokeDasharray="2 2"
              />
            )}

            {coords.map(({ point, index, value, x, y }) => {
              const isActive = index === activeIndex
              const hitX = count > 1 ? padLeft + index * hitWidth : padLeft

              return (
                <g
                  key={point.date}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => setSelectedIndex(index)}
                  className="cursor-pointer"
                >
                  <rect x={hitX} y={padTop} width={hitWidth} height={plotHeight} fill="transparent">
                    <title>
                      {`${formatShortDate(point.date)}: ${
                        metric.currency
                          ? formatVnd(value, i18n.language)
                          : new Intl.NumberFormat(i18n.language).format(value)
                      }`}
                    </title>
                  </rect>
                  {(value > 0 || isActive) && (
                    <circle
                      cx={x}
                      cy={y}
                      r={isActive ? 4.5 : 2.75}
                      className={
                        isActive
                          ? 'fill-success stroke-card'
                          : 'fill-card stroke-success transition-transform'
                      }
                      strokeWidth={isActive ? 2 : 1.75}
                    />
                  )}
                </g>
              )
            })}

            {labelIndices.map((index) => {
              const coord = coords[index]
              if (!coord) return null
              const anchor =
                index === 0 ? 'start' : index === safePoints.length - 1 ? 'end' : 'middle'
              return (
                <text
                  key={coord.point.date}
                  x={coord.x}
                  y={chartHeight - 6}
                  textAnchor={anchor}
                  className="fill-muted-foreground font-sans text-[11px] tabular-nums"
                >
                  {formatShortDate(coord.point.date)}
                </text>
              )
            })}
          </svg>
        </div>
      )}
    </section>
  )
}
