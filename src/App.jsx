import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AppProviders } from '@/app/providers/AppProviders'
import AppRoutes from '@/app/router/AppRoutes'
import { installAdminRefreshInterceptor } from '@/features/auth/adminSession'

const ejectRefreshInterceptor = installAdminRefreshInterceptor()
import.meta.hot?.dispose(ejectRefreshInterceptor)

const router = createBrowserRouter([{ path: '*', element: <AppRoutes /> }])

export default function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  )
}
