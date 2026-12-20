# 08 - Authentication and Authorization (Xác thực & Phân quyền Admin)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`, đồng bộ Backend `d262df2`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Session Lifecycle (`tokenStorage.js`, `authService.js`, `adminSession.js`)

1. **In-Memory Access Token (`src/lib/tokenStorage.js`):**
   - Access token giữ hoàn toàn trong RAM (`accessToken` module variable); lúc khởi động xóa bỏ key cũ `moldy-market:admin:access-token` và `moldy_admin_auth` nếu còn sót trong `localStorage`.
   - `BroadcastChannel('moldy-market:admin:session')` phát sự kiện `'session-changed'` giữa các tab Admin để `subscribeToCrossTabTokenChange` gọi `queryClient.clear()` đồng bộ tức thì.
   - `navigator.locks.request('moldy-market:admin:session', ...)` (`withSessionLock`) tuần tự hóa các thao tác `login`, `refreshSession`, `logout`.
2. **Tách cookie Refresh (`src/services/auth/authService.js`):**
   - `login`, `refreshSession`, `logout` gửi **`X-Moldy-Auth: admin`** + `withCredentials: true` → sử dụng HttpOnly cookie **`moldy_admin_refresh`** tách biệt hoàn toàn khỏi cookie `moldy_refresh` của User Frontend.
3. **Khởi động & Đăng nhập (`main.jsx`, `adminSession.js`):**
   - `main.jsx` gọi `restoreAdminSession()` trước khi render React tree: thực hiện `/auth/refresh` → `/users/me` (`skipAuthRefresh: true`) → xác thực `profile.id === session.userId` và `isAdmin(profile)`.
   - `signIn(credentials)` buộc kiểm tra `isAdmin(profile)` (`roles.includes('ADMIN')`). Nếu người dùng thường cố đăng nhập vào Admin Portal, frontend chủ động ném `ApiError(403, 'FE_ADMIN_REQUIRED')` và gọi `signOut()` thu hồi ngay phiên vừa tạo.

---

## 2. Phân quyền Hai lớp (`ProtectedRoute` + `RequirePermission` + `AdminLayout`)

### 2.1 Layer 1 — `ProtectedRoute.jsx`
- Chặn mọi route ngoài `/login` khi chưa có `accessToken` hoặc `!isAdmin(profileQuery.data)`.
- Lỗi mạng/server `5xx` khi tải `/users/me` giữ trạng thái an toàn bằng `ErrorState` kèm nút Thử lại.

### 2.2 Layer 2 — `RequirePermission` (`AppRoutes.jsx`) & `NAV_GROUPS` (`AdminLayout.jsx`)
| Quyền (`permissions` trên `/users/me`) | Bảo vệ ở Router (`RequirePermission`) | Hiển thị ở Sidebar (`AdminLayout`) |
| :--- | :--- | :--- |
| `USER_STORE_MANAGE` | `/users`, `/users/:userId`, `/stores`, `/stores/:storeId` | Mục Users (gồm sub-menu theo role) & Stores |
| `DISPUTE_ADJUDICATE` | `/disputes`, `/disputes/:disputeId` | Mục Disputes (kèm badge số đơn chờ xử lý) |
| `ADMIN_PORTAL_ACCESS` | `/withdrawals` | Mục Withdrawals, Reference Prices, Audit Log (`/audit`) |
| `VOUCHER_SYSTEM_MANAGE` | `/vouchers` | Mục Vouchers |
| `PRODUCT_MODERATE` | — *(Backend `@PreAuthorize` trên `/products/admin`, `/admin/product-reports`)* | Mục Product Reports (`/product-reports`) |
| `APPRAISER_APPROVE` | — *(Backend `@PreAuthorize` trên `/admin/appraisers`)* | Mục Appraisers (kèm badge số hồ sơ pending) |
