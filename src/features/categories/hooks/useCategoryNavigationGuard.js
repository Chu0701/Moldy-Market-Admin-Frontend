import { useEffect, useState } from 'react'
import { useBlocker } from 'react-router'

export function useCategoryNavigationGuard(dirty, saving) {
  const [discardAction, setDiscardAction] = useState(null)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || saving) && currentLocation.pathname !== nextLocation.pathname,
  )
  const leaving = blocker.state === 'blocked'

  useEffect(() => {
    if (!dirty && !saving) return
    function warn(event) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, saving])

  function request(action) {
    if (saving) return
    if (dirty) setDiscardAction(() => action)
    else action()
  }

  function cancel() {
    if (leaving) blocker.reset()
    setDiscardAction(null)
  }

  function confirm() {
    if (saving) return
    if (leaving) blocker.proceed()
    else discardAction?.()
    setDiscardAction(null)
  }

  return { open: leaving || Boolean(discardAction), request, cancel, confirm }
}
