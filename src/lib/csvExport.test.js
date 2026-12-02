import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  buildCsvContent,
  downloadCsv,
  formatCsvDateTime,
  formatCsvTimestamp,
  sanitizeCsvCell,
  toCsvNumber,
} from '@/lib/csvExport'

describe('csvExport', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps finite numbers unquoted and converts nullish / non-finite values to empty string', () => {
    expect(sanitizeCsvCell(null)).toBe('')
    expect(sanitizeCsvCell(undefined)).toBe('')
    expect(sanitizeCsvCell(500000)).toBe('500000')
    expect(sanitizeCsvCell(12500.5)).toBe('12500.5')
    expect(sanitizeCsvCell(-10)).toBe('-10')
    expect(sanitizeCsvCell(Number.NaN)).toBe('')
    expect(sanitizeCsvCell(Number.POSITIVE_INFINITY)).toBe('')
    expect(toCsvNumber('250000')).toBe(250000)
    expect(toCsvNumber('')).toBe('')
    expect(toCsvNumber('   ')).toBe('')
    expect(toCsvNumber(null)).toBe('')
  })

  it('guards against spreadsheet formula injection and applies RFC 4180 quoting', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
    expect(sanitizeCsvCell('+cmd|/C calc!A0')).toBe("'+cmd|/C calc!A0")
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3")
    expect(sanitizeCsvCell('@SUM(1+1)')).toBe("'@SUM(1+1)")
    expect(sanitizeCsvCell('  =1+1')).toBe("'  =1+1")
    expect(sanitizeCsvCell('\t=1+1')).toBe("'\t=1+1")
    expect(sanitizeCsvCell('\r=1+1')).toBe(`"'\r=1+1"`)
    expect(sanitizeCsvCell('a,b')).toBe('"a,b"')
    expect(sanitizeCsvCell('say "hi"')).toBe('"say ""hi"""')
    expect(sanitizeCsvCell('line1\nline2')).toBe('"line1\nline2"')
    expect(sanitizeCsvCell('=1+1,"quoted"')).toBe(`"'=1+1,""quoted"""`)
  })

  it('formats timestamps in Asia/Ho_Chi_Minh timezone and handles invalid inputs', () => {
    expect(formatCsvDateTime('2026-11-29T10:05:09Z')).toBe('2026-11-29 17:05:09')
    expect(formatCsvDateTime('2026-11-29T17:00:00Z')).toBe('2026-11-30 00:00:00')
    expect(formatCsvDateTime(null)).toBe('')
    expect(formatCsvDateTime('not-a-date')).toBe('')
    expect(formatCsvTimestamp(new Date('2026-11-29T10:05:09Z'))).toBe('20261129-170509')
  })

  it('builds UTF-8 BOM + CRLF CSV content with sanitized headers and rows', () => {
    const csv = buildCsvContent(
      [
        { header: 'Code', value: (row) => row.code },
        { header: 'Amount', value: (row) => row.amount },
        { header: 'Note', value: (row) => row.note },
      ],
      [
        { code: 'ORD-1', amount: 150000, note: 'Normal, "ok"' },
        { code: 'ORD-2', amount: 200000, note: '=HYPERLINK("http://x")' },
      ],
    )

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toBe(
      '\uFEFFCode,Amount,Note\r\n' +
        'ORD-1,150000,"Normal, ""ok"""\r\n' +
        `ORD-2,200000,"'=HYPERLINK(""http://x"")"`,
    )
  })

  it('creates a UTF-8 CSV Blob, triggers anchor download, cleans up DOM, and revokes URL', async () => {
    let capturedBlob = null
    const createObjectURL = vi.fn((blob) => {
      capturedBlob = blob
      return 'blob:mock-csv-url'
    })
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', {
      ...globalThis.URL,
      createObjectURL,
      revokeObjectURL,
    })

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const appendSpy = vi.spyOn(document.body, 'appendChild')

    const filename = downloadCsv({
      filenamePrefix: 'orders',
      columns: [
        { header: 'ID', value: (row) => row.id },
        { header: 'Total', value: (row) => row.total },
      ],
      rows: [{ id: 'ord-1', total: 500000 }],
    })

    expect(filename).toMatch(/^orders-\d{8}-\d{6}\.csv$/)
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(capturedBlob).toBeInstanceOf(Blob)
    expect(capturedBlob.type).toBe('text/csv;charset=utf-8;')
    const bytes = new Uint8Array(await capturedBlob.arrayBuffer())
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(
      '\uFEFFID,Total\r\nord-1,500000',
    )
    expect(appendSpy).toHaveBeenCalledOnce()
    const anchor = appendSpy.mock.calls[0][0]
    expect(anchor.tagName).toBe('A')
    expect(anchor.download).toBe(filename)
    expect(anchor.href).toBe('blob:mock-csv-url')
    expect(clickSpy).toHaveBeenCalledOnce()
    expect(document.body.contains(anchor)).toBe(false)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv-url')

    vi.unstubAllGlobals()
  })
})
