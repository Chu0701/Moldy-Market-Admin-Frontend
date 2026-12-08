import { apiClient } from './client'

export function normalizeMediaUrl(value) {
  if (typeof value !== 'string') return undefined
  const url = value.trim()
  if (
    !url ||
    url.includes('\\') ||
    url.startsWith('//') ||
    [...url].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
  ) {
    return undefined
  }
  if (url.startsWith('/')) return `${apiClient.defaults.baseURL || ''}${url}`
  try {
    const parsed = new URL(url)
    return /^https?:\/\//i.test(url) && !parsed.username && !parsed.password ? url : undefined
  } catch {
    return undefined
  }
}
