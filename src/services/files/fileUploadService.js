import { apiClient } from '@/services/api/client'
import { ApiError } from '@/services/api/ApiError'

export const PROOF_ALLOWED_TYPES = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'application/pdf': ['pdf'],
}
export const PROOF_MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const PROOF_MAX_PDF_BYTES = 20 * 1024 * 1024

function invalid(code, message) {
  return new ApiError({ status: 400, code, message })
}

/** Kiểm tra tệp minh chứng ở phía trình duyệt (Backend vẫn kiểm tra lại). */
export function validateProofFile(file) {
  const extensions = PROOF_ALLOWED_TYPES[file?.type]
  if (!extensions) throw invalid('FE_INVALID_MEDIA_TYPE', 'FE_INVALID_MEDIA_TYPE')
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!extensions.includes(extension))
    throw invalid('FE_INVALID_MEDIA_TYPE', 'FE_INVALID_MEDIA_TYPE')
  const max = file.type === 'application/pdf' ? PROOF_MAX_PDF_BYTES : PROOF_MAX_IMAGE_BYTES
  if (file.size <= 0 || file.size > max) throw invalid('FE_FILE_TOO_LARGE', 'FE_FILE_TOO_LARGE')
}

function isUploadUrl(value) {
  try {
    const url = new URL(value)
    if (url.username || url.password) return false
    return (
      url.protocol === 'https:' ||
      (import.meta.env.DEV &&
        url.origin === 'http://127.0.0.1:8333' &&
        url.pathname.startsWith('/moldy-market-local/'))
    )
  } catch {
    return false
  }
}

/**
 * Upload 1 tệp minh chứng chuyển khoản: xin presigned URL → PUT lên S3 → confirm.
 * Các endpoint /files trả body thô (không bọc ApiResponse) nên dùng response.data.
 * @param {File} file
 * @returns {Promise<{ fileId: string }>}
 */
export async function uploadTransferEvidence(file) {
  validateProofFile(file)
  return uploadValidatedFile(file, 'TRANSFER_EVIDENCE')
}

/** Kiểm tra ảnh đại diện: chỉ JPG/PNG/WebP ≤ 5 MB. */
export function validateAvatarFile(file) {
  if (file?.type === 'application/pdf')
    throw invalid('FE_INVALID_MEDIA_TYPE', 'FE_INVALID_MEDIA_TYPE')
  validateProofFile(file)
}

/**
 * Upload ảnh đại diện (purpose USER_AVATAR), trả `fileId` để gửi vào PUT /users/me.
 * @param {File} file
 * @returns {Promise<{ fileId: string }>}
 */
export async function uploadAvatarImage(file) {
  validateAvatarFile(file)
  return uploadValidatedFile(file, 'USER_AVATAR')
}

async function uploadValidatedFile(file, purpose) {
  let presigned
  try {
    const response = await apiClient.post('/api/v1/files/presigned-url', {
      filename: file.name,
      contentType: file.type,
      fileSize: file.size,
      purpose,
    })
    presigned = response.data
  } catch (error) {
    throw new ApiError({
      status: error?.status ?? 0,
      code: 'FILE_PRESIGN_FAILED',
      message: error?.message ?? 'Could not request upload URL',
    })
  }
  if (!presigned?.fileId || !isUploadUrl(presigned.uploadUrl)) {
    throw new ApiError({ status: 0, code: 'FILE_PRESIGN_FAILED', message: 'Invalid upload URL' })
  }

  let put
  try {
    // fetch trực tiếp để interceptor gắn Authorization không chạm vào request tới S3.
    put = await fetch(presigned.uploadUrl, {
      method: 'PUT',
      redirect: 'error',
      credentials: 'omit',
      headers: { 'Content-Type': file.type },
      body: file,
    })
  } catch {
    throw new ApiError({ status: 0, code: 'FILE_STORAGE_UNAVAILABLE', message: 'Upload failed' })
  }
  if (!put.ok) {
    throw new ApiError({
      status: put.status,
      code: 'FILE_STORAGE_UNAVAILABLE',
      message: 'Upload failed',
    })
  }

  try {
    const confirmation = (
      await apiClient.post(`/api/v1/files/${encodeURIComponent(presigned.fileId)}/confirm`)
    ).data
    if (confirmation?.status !== 'AVAILABLE') throw new Error('not available')
  } catch (error) {
    throw new ApiError({
      status: error?.status ?? 0,
      code: 'FILE_CONFIRM_FAILED',
      message: 'Could not confirm uploaded file',
    })
  }
  return { fileId: presigned.fileId }
}
