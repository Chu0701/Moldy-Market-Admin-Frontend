import { afterEach, expect, test, vi } from 'vitest'
import { apiClient } from '@/services/api/client'
import { getPendingSettlements } from './adminSettlementService'

afterEach(() => vi.restoreAllMocks())

test('reads 41 unique settlements in three pages and goes back using one-based HTTP pages', async () => {
  const ids = Array.from({ length: 41 }, (_, i) => i + 1)
  const get = vi
    .spyOn(apiClient, 'get')
    .mockImplementation(async (url, { params: { page, size } }) => {
      expect(url).toBe('/api/v1/admin/orders/settlements/pending')
      const content = ids.slice((page - 1) * size, page * size)
      return {
        data: {
          success: true,
          code: 'SUCCESS',
          data: { content, page, hasNext: page * size < ids.length },
        },
      }
    })
  const pages = await Promise.all([0, 1, 2, 1].map((page) => getPendingSettlements({ page })))
  expect(get.mock.calls.map(([, config]) => config.params.page)).toEqual([1, 2, 3, 2])
  expect(pages.map((p) => p.page)).toEqual([0, 1, 2, 1])
  expect(pages.map((p) => p.hasNext)).toEqual([true, true, false, true])
  expect(pages.slice(0, 3).flatMap((p) => p.content)).toEqual(ids)
  expect(pages[3].content).toEqual(pages[1].content)
})
