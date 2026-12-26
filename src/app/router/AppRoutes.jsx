import { Routes, Route, Navigate, Outlet, useOutletContext } from 'react-router'

import AdminLayout from '@/app/layouts/AdminLayout'
import AuthLayout from '@/app/layouts/AuthLayout'
import ProtectedRoute from '@/app/router/ProtectedRoute'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import AppraiserDetailPage from '@/features/appraisers/pages/AppraiserDetailPage'
import AppraisersPage from '@/features/appraisers/pages/AppraisersPage'
import LoginPage from '@/features/auth/pages/LoginPage'
import CategoryManagementPage from '@/features/categories/pages/CategoryManagementPage'
import DashboardPage from '@/features/dashboard/pages/DashboardPage'
import AdminAuditPage from '@/features/moderation/pages/AdminAuditPage'
import ProductReportsPage from '@/features/moderation/pages/ProductReportsPage'
import { AdminDisputesPage } from '@/features/disputes/pages/AdminDisputesPage'
import { AdminDisputeDetailPage } from '@/features/disputes/pages/AdminDisputeDetailPage'
import OrderDetailPage from '@/features/orders/pages/OrderDetailPage'
import ReconciliationPage from '@/features/orders/pages/ReconciliationPage'
import OrdersPage from '@/features/orders/pages/OrdersPage'
import ProductModerationDetailPage from '@/features/products/pages/ProductModerationDetailPage'
import ProductsPage from '@/features/products/pages/ProductsPage'
import ReferencePriceDetailPage from '@/features/referencePrices/pages/ReferencePriceDetailPage'
import ReferencePricesPage from '@/features/referencePrices/pages/ReferencePricesPage'
import StoreDetailPage from '@/features/stores/pages/StoreDetailPage'
import StoresPage from '@/features/stores/pages/StoresPage'
import { AdminUserDetailPage } from '@/features/users/pages/AdminUserDetailPage'
import { AdminUsersPage } from '@/features/users/pages/AdminUsersPage'
import { AdminVouchersPage } from '@/features/vouchers/pages/AdminVouchersPage'
import { AdminWithdrawalsPage } from '@/features/withdrawals/pages/AdminWithdrawalsPage'
import { AdminSettlementsPage } from '@/features/settlement/pages/AdminSettlementsPage'
import { AdminSettlementDetailPage } from '@/features/settlement/pages/AdminSettlementDetailPage'
import ProfilePage from '@/features/profile/pages/ProfilePage'

function RequirePermission({ permission }) {
  const profile = useOutletContext()
  return profile?.permissions?.includes(permission) ? (
    <Outlet context={profile} />
  ) : (
    <ForbiddenState />
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/product-reports" element={<ProductReportsPage />} />
          <Route path="/audit" element={<AdminAuditPage />} />
          <Route element={<RequirePermission permission="USER_STORE_MANAGE" />}>
            <Route path="/users" element={<AdminUsersPage />} />
            <Route path="/users/:userId" element={<AdminUserDetailPage />} />
            <Route path="/stores" element={<StoresPage />} />
            <Route path="/stores/:storeId" element={<StoreDetailPage />} />
          </Route>
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:productId" element={<ProductModerationDetailPage />} />
          <Route path="/categories" element={<CategoryManagementPage />} />
          <Route path="/reference-prices" element={<ReferencePricesPage />} />
          <Route
            path="/reference-prices/:referencePriceId"
            element={<ReferencePriceDetailPage />}
          />
          <Route path="/appraisers" element={<AppraisersPage />} />
          <Route path="/appraisers/:appraiserId" element={<AppraiserDetailPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:orderId" element={<OrderDetailPage />} />
          <Route element={<RequirePermission permission="DISPUTE_ADJUDICATE" />}>
            <Route path="/disputes" element={<AdminDisputesPage />} />
            <Route path="/disputes/:disputeId" element={<AdminDisputeDetailPage />} />
          </Route>
          <Route element={<RequirePermission permission="ADMIN_PORTAL_ACCESS" />}>
            <Route path="/orders/reconciliation" element={<ReconciliationPage />} />
            <Route path="/withdrawals" element={<AdminWithdrawalsPage />} />
            <Route path="/settlements" element={<AdminSettlementsPage />} />
            <Route path="/settlements/:orderId" element={<AdminSettlementDetailPage />} />
          </Route>
          <Route element={<RequirePermission permission="VOUCHER_SYSTEM_MANAGE" />}>
            <Route path="/vouchers" element={<AdminVouchersPage />} />
          </Route>
          <Route path="/finance" element={<Navigate to="/withdrawals" replace />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
