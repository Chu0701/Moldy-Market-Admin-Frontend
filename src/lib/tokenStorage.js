const LEGACY_ACCESS_TOKEN_KEY = 'moldy-market:admin:access-token'
const sessionName = 'moldy-market:admin:session'
const accessTokenEvents = new EventTarget()
const channel =
  typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function'
    ? new window.BroadcastChannel(sessionName)
    : null
let accessToken = null
let sessionRevision = 0

try {
  localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY)
  localStorage.removeItem('moldy_admin_auth')
} catch {
  // Browser storage can be unavailable.
}

export function getAccessToken() {
  return accessToken
}

export function getSessionRevision() {
  return sessionRevision
}

export function withSessionLock(operation) {
  return globalThis.navigator?.locks ? navigator.locks.request(sessionName, operation) : operation()
}

export function subscribeToAccessToken(listener) {
  accessTokenEvents.addEventListener('change', listener)
  return () => accessTokenEvents.removeEventListener('change', listener)
}

export function subscribeToCrossTabTokenChange(listener) {
  accessTokenEvents.addEventListener('cross-tab', listener)
  return () => accessTokenEvents.removeEventListener('cross-tab', listener)
}

export function setAccessToken(token) {
  accessToken = token
  accessTokenEvents.dispatchEvent(new Event('change'))
}

export function clearAccessToken() {
  sessionRevision += 1
  setAccessToken(null)
}

export function announceSessionChange() {
  channel?.postMessage('session-changed')
}

channel?.addEventListener('message', ({ data }) => {
  if (data !== 'session-changed') return
  clearAccessToken()
  accessTokenEvents.dispatchEvent(new Event('cross-tab'))
})
