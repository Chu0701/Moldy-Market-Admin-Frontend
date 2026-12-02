/**
 * Formats a numeric amount in VND with crisp ₫ symbol and tabular-friendly spacing.
 * @param {number | string | null | undefined} amount
 * @param {string} [locale]
 */
export function formatVnd(amount, locale = 'vi-VN') {
  if (amount === null || amount === undefined || amount === '') return '-'
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) return '-'

  const formatted = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    maximumFractionDigits: 0,
  }).format(Math.round(numeric))

  return `${formatted}\u00A0₫`
}

/**
 * Compact VND format for chart axes and tight summaries (e.g. "40 tr", "1,2 tỷ", "500K").
 * @param {number | string | null | undefined} amount
 * @param {string} [locale]
 */
export function formatCompactVnd(amount, locale = 'vi-VN') {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric) || numeric === 0) return '0'
  const isEn = locale === 'en'
  const abs = Math.abs(numeric)
  const sign = numeric < 0 ? '-' : ''

  const formatDecimal = (val) =>
    new Intl.NumberFormat(isEn ? 'en-US' : 'vi-VN', {
      maximumFractionDigits: val >= 100 ? 0 : 1,
    }).format(val)

  if (abs >= 1_000_000_000) {
    return `${sign}${formatDecimal(abs / 1_000_000_000)}${isEn ? 'B' : ' tỷ'}`
  }
  if (abs >= 1_000_000) {
    return `${sign}${formatDecimal(abs / 1_000_000)}${isEn ? 'M' : ' tr'}`
  }
  if (abs >= 1_000) {
    return `${sign}${formatDecimal(abs / 1_000)}${isEn ? 'K' : ' nghìn'}`
  }
  return `${sign}${Math.round(abs)}`
}

/**
 * Formats an ISO timestamp into unified DD/MM/YYYY HH:mm (24h) format.
 * @param {string | null | undefined} isoString
 * @param {string} [locale]
 */
export function formatDateTime(isoString, locale = 'vi-VN') {
  if (!isoString) return '-'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '-'

  const pad = (value) => String(value).padStart(2, '0')
  const day = pad(date.getDate())
  const month = pad(date.getMonth() + 1)
  const year = date.getFullYear()
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())

  if (locale === 'en') {
    return `${month}/${day}/${year} ${hours}:${minutes}`
  }
  return `${day}/${month}/${year} ${hours}:${minutes}`
}
