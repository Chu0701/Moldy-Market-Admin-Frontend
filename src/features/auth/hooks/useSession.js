import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

import { meQueryKey } from '@/features/auth/adminSession'
import { getAccessToken, subscribeToAccessToken } from '@/lib/tokenStorage'
import { getMe } from '@/services/auth/authService'

export function useSession() {
  const accessToken = useSyncExternalStore(subscribeToAccessToken, getAccessToken, () => null)
  const hasAccessToken = Boolean(accessToken)
  const profileQuery = useQuery({
    queryKey: meQueryKey,
    queryFn: ({ signal }) => getMe({ signal }),
    enabled: hasAccessToken,
    retry: false,
  })

  return { hasAccessToken, profileQuery }
}
