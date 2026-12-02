import { BrowserRouter } from 'react-router'

import { AppProviders } from '@/app/providers/AppProviders'
import AppRoutes from '@/app/router/AppRoutes'
import { installAdminRefreshInterceptor } from '@/features/auth/adminSession'

const ejectRefreshInterceptor = installAdminRefreshInterceptor()
import.meta.hot?.dispose(ejectRefreshInterceptor)

export default function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  )
}
