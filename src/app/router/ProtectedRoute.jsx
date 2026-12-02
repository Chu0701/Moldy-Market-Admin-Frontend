import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation } from 'react-router'

import { ErrorState } from '@/components/feedback/ErrorState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { isAdmin } from '@/features/auth/adminSession'
import { useSession } from '@/features/auth/hooks/useSession'

export default function ProtectedRoute() {
  const { t } = useTranslation()
  const { pathname, search, hash } = useLocation()
  const { hasAccessToken, profileQuery } = useSession()
  const from = `${pathname}${search}${hash}`
  const forbidden =
    profileQuery.error?.status === 403 || (profileQuery.isSuccess && !isAdmin(profileQuery.data))

  if (!hasAccessToken) {
    return <Navigate to="/login" replace state={{ from }} />
  }

  if (forbidden) return <Navigate to="/login" replace state={{ from, forbidden: true }} />

  if (profileQuery.isPending) return <RouteLoading />

  if (profileQuery.isError) {
    return (
      <ErrorState
        title={t('auth.sessionError')}
        description={t('errors.default')}
        onRetry={() => void profileQuery.refetch()}
        isRetrying={profileQuery.isFetching}
      />
    )
  }

  return <Outlet context={profileQuery.data} />
}
