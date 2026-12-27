import { afterEach, expect, it, vi } from 'vitest'
import { apiClient } from '@/services/api/client'
import { uploadTransferEvidence } from './fileUploadService'

vi.mock('@/services/api/client', () => ({ apiClient: { post: vi.fn() } }))
const image = new File(['example'], 'test.png', { type: 'image/png' })
const local = 'http://127.0.0.1:8333/moldy-market-local/proof.png'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('uploads a transfer receipt to the development bucket and confirms its file ID', async () => {
  vi.stubEnv('DEV', true)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  apiClient.post.mockResolvedValueOnce({ data: { fileId: 'id', uploadUrl: local } })
  apiClient.post.mockResolvedValueOnce({ data: { status: 'AVAILABLE' } })
  expect(await uploadTransferEvidence(image)).toEqual({ fileId: 'id' })
  expect(fetch).toHaveBeenCalledWith(
    local,
    expect.objectContaining({ method: 'PUT', credentials: 'omit', redirect: 'error', body: image }),
  )
  expect(apiClient.post).toHaveBeenLastCalledWith('/api/v1/files/id/confirm')
})

it.each([0, 5 * 1024 * 1024 + 1])(
  'rejects invalid image size %s before requesting a URL',
  async (size) => {
    await expect(
      uploadTransferEvidence(new File([new Uint8Array(size)], 'test.png', { type: 'image/png' })),
    ).rejects.toMatchObject({
      code: 'FE_FILE_TOO_LARGE',
    })
    expect(apiClient.post).not.toHaveBeenCalled()
  },
)

it('does not confirm a failed PUT', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
  apiClient.post.mockResolvedValueOnce({
    data: { fileId: 'id', uploadUrl: 'https://example.invalid/test' },
  })
  await expect(uploadTransferEvidence(image)).rejects.toMatchObject({
    code: 'FILE_STORAGE_UNAVAILABLE',
  })
  expect(apiClient.post).toHaveBeenCalledTimes(1)
})

it('never returns an unconfirmed file ID', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
  apiClient.post.mockResolvedValueOnce({
    data: { fileId: 'id', uploadUrl: 'https://example.invalid/test' },
  })
  apiClient.post.mockResolvedValueOnce({ data: { status: 'PENDING' } })
  await expect(uploadTransferEvidence(image)).rejects.toMatchObject({ code: 'FILE_CONFIRM_FAILED' })
})

it.each([
  [false, local],
  [true, 'http://127.0.0.1:8333/other/proof.png'],
  [true, 'http://example.test/moldy-market-local/proof.png'],
  [true, 'http://127.0.0.1:9999/moldy-market-local/proof.png'],
])('blocks unsafe receipt URLs in dev=%s for %s', async (dev, uploadUrl) => {
  vi.stubEnv('DEV', dev)
  vi.stubGlobal('fetch', vi.fn())
  apiClient.post.mockResolvedValueOnce({ data: { fileId: 'id', uploadUrl } })
  await expect(uploadTransferEvidence(image)).rejects.toMatchObject({ code: 'FILE_PRESIGN_FAILED' })
  expect(fetch).not.toHaveBeenCalled()
})
