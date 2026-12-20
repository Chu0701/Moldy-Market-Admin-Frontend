# 04 - Routing và Danh sách trang (Admin Frontend)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`, đối chiếu `src/app/router/AppRoutes.jsx`, `ProtectedRoute.jsx`, `AdminLayout.jsx`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Cấu trúc Layout & Bảo vệ Route

- **`AuthLayout` (`src/app/layouts/AuthLayout.jsx`):** Khung đăng nhập tối giản dành cho `/login`.
- **`ProtectedRoute` (`src/app/router/ProtectedRoute.jsx`):**
  - Kiểm tra `hasAccessToken` (từ `useSession`). Chưa đăng nhập → điều hướng `/login` kèm `state={{ from }}`.
  - Kiểm tra `isAdmin(profileQuery.data)` (`profile.roles.includes('ADMIN')`) và HTTP `403` → chuyển hướng `/login` kèm `state={{ from, forbidden: true }}`.
  - Truyền `profileQuery.data` xuống các route con qua `<Outlet context={profileQuery.data} />`.
- **`RequirePermission` (định nghĩa trong `src/app/router/AppRoutes.jsx`):** Kiểm tra quyền chi tiết theo mã permission trên `profile.permissions` trước khi render nhóm màn hình nhạy cảm.
- **`AdminLayout` (`src/app/layouts/AdminLayout.jsx`):** Sidebar phân nhóm (`Overview`, `Catalog`, `Operations`, `Finance`) lọc mục hiển thị theo permission, hiển thị badge hàng đợi từ cache React Query, theo dõi trạng thái mạng `online`/`offline` và menu hồ sơ/đăng xuất.

---

## 2. Toàn bộ bảng Route trong `AppRoutes.jsx`

### 2.1 Public Route (`AuthLayout`)
| Path | Page Component | Mô tả |
| :--- | :--- | :--- |
| `/login` | `LoginPage` | Đăng nhập quản trị viên (`X-Moldy-Auth: admin`) |

### 2.2 Protected Admin Routes (`ProtectedRoute` → `AdminLayout`)
| Path | Permission Guard (`AppRoutes.jsx` / `AdminLayout`) | Page Component (`src/features/`) |
| :--- | :--- | :--- |
| `/dashboard` | `ADMIN` | `dashboard/pages/DashboardPage.jsx` |
| `/profile` | `ADMIN` | `profile/pages/ProfilePage.jsx` |
| `/product-reports` | Menu yêu cầu `PRODUCT_MODERATE` | `moderation/pages/ProductReportsPage.jsx` |
| `/audit` | Menu yêu cầu `ADMIN_PORTAL_ACCESS` | `moderation/pages/AdminAuditPage.jsx` |
| `/users` | `RequirePermission('USER_STORE_MANAGE')` | `users/pages/AdminUsersPage.jsx` |
| `/users/:userId` | `RequirePermission('USER_STORE_MANAGE')` | `users/pages/AdminUserDetailPage.jsx` |
| `/stores` | `RequirePermission('USER_STORE_MANAGE')` | `stores/pages/StoresPage.jsx` |
| `/stores/:storeId` | `RequirePermission('USER_STORE_MANAGE')` | `stores/pages/StoreDetailPage.jsx` |
| `/products` | `ADMIN` (Backend kiểm tra `PRODUCT_MODERATE`) | `products/pages/ProductsPage.jsx` |
| `/products/:productId` | `ADMIN` | `products/pages/ProductModerationDetailPage.jsx` |
| `/categories` | `ADMIN` (Backend kiểm tra `CATEGORY_MANAGE`) | `categories/pages/CategoryManagementPage.jsx` |
| `/reference-prices` | Menu yêu cầu `ADMIN_PORTAL_ACCESS` | `referencePrices/pages/ReferencePricesPage.jsx` |
| `/reference-prices/:referencePriceId` | Menu yêu cầu `ADMIN_PORTAL_ACCESS` | `referencePrices/pages/ReferencePriceDetailPage.jsx` |
| `/appraisers` | Menu yêu cầu `APPRAISER_APPROVE` | `appraisers/pages/AppraisersPage.jsx` |
| `/appraisers/:appraiserId` | Menu yêu cầu `APPRAISER_APPROVE` | `appraisers/pages/AppraiserDetailPage.jsx` |
| `/orders` | `ADMIN` (Backend kiểm tra `ADMIN` + `ADMIN_PORTAL_ACCESS`) | `orders/pages/OrdersPage.jsx` |
| `/orders/:orderId` | `ADMIN` | `orders/pages/OrderDetailPage.jsx` |
| `/disputes` | `RequirePermission('DISPUTE_ADJUDICATE')` | `disputes/pages/AdminDisputesPage.jsx` |
| `/disputes/:disputeId` | `RequirePermission('DISPUTE_ADJUDICATE')` | `disputes/pages/AdminDisputeDetailPage.jsx` |
| `/withdrawals` | `RequirePermission('ADMIN_PORTAL_ACCESS')` | `withdrawals/pages/AdminWithdrawalsPage.jsx` |
| `/vouchers` | `RequirePermission('VOUCHER_SYSTEM_MANAGE')` | `vouchers/pages/AdminVouchersPage.jsx` |
| `/finance` | — | Redirect → `/withdrawals` (`replace`) |
