const FORMULA_PREFIX = /^[\s]*[=+\-@\t\r]/
const NEEDS_QUOTING = /[",\r\n]/

const vnDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function extractDateTimeParts(date) {
  const parts = {}
  for (const part of vnDateTimeFormatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value
  }
  return parts
}

/**
 * Converts a numeric-like amount to a finite number for unquoted Excel SUM cells.
 * @param {number | string | null | undefined} value
 * @returns {number | string}
 */
export function toCsvNumber(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' && value.trim() === '') return ''
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : value
}

/**
 * Sanitizes and RFC 4180-encodes a single CSV cell value with formula injection protection.
 * Finite numbers stay unquoted so spreadsheet tools can SUM them directly.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }

  let text = String(value)
  if (FORMULA_PREFIX.test(text)) {
    text = `'${text}`
  }

  if (NEEDS_QUOTING.test(text)) {
    return `"${text.replaceAll('"', '""')}"`
  }

  return text
}

/**
 * Formats an ISO timestamp string as `YYYY-MM-DD HH:mm:ss` in Asia/Ho_Chi_Minh timezone.
 * @param {string | Date | null | undefined} isoString
 * @returns {string}
 */
export function formatCsvDateTime(isoString) {
  if (!isoString) return ''
  const date = isoString instanceof Date ? isoString : new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''

  const { year, month, day, hour, minute, second } = extractDateTimeParts(date)
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`
}

/**
 * Formats a Date as `YYYYMMDD-HHmmss` in Asia/Ho_Chi_Minh timezone for CSV filenames.
 * @param {Date} [date]
 * @returns {string}
 */
export function formatCsvTimestamp(date = new Date()) {
  const resolved = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date()
  const { year, month, day, hour, minute, second } = extractDateTimeParts(resolved)
  return `${year}${month}${day}-${hour}${minute}${second}`
}

/**
 * Builds UTF-8 BOM + CRLF CSV string from column definitions and row objects.
 * @template T
 * @param {Array<{ header: string, value: (row: T) => unknown }>} columns
 * @param {T[]} rows
 * @returns {string}
 */
export function buildCsvContent(columns, rows) {
  const headerLine = columns.map((column) => sanitizeCsvCell(column.header)).join(',')
  const dataLines = rows.map((row) =>
    columns.map((column) => sanitizeCsvCell(column.value(row))).join(','),
  )
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`
}

/**
 * Builds a CSV Blob and triggers a browser download, then revokes the temporary object URL.
 * @template T
 * @param {{
 *   filenamePrefix: string,
 *   columns: Array<{ header: string, value: (row: T) => unknown }>,
 *   rows: T[],
 * }} options
 * @returns {string}
 */
export function downloadCsv({ filenamePrefix, columns, rows }) {
  const content = buildCsvContent(columns, rows)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const filename = `${filenamePrefix}-${formatCsvTimestamp()}.csv`
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)

  try {
    anchor.click()
  } finally {
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  return filename
}
