# CODEX HANDOFF — Moldy Market Admin Frontend

> **Cập nhật:** `2026-12-08` · **Nhánh:** `main` (`b7b897f`, `34` commits) · **Backend:** `d262df2`  
> Tài liệu bàn giao chi tiết theo từng phân hệ xem tại [`Moldy-Market-Admin-Frontend/docs/HANDOFF-ADMIN-FRONTEND.md`](./Moldy-Market-Admin-Frontend/docs/HANDOFF-ADMIN-FRONTEND.md).

---

## 1. Trạng thái hiện tại của Repo Admin Frontend

Admin Frontend đã hoàn thiện toàn bộ các luồng vận hành từ Xác thực Admin → Thống kê Dashboard → Quản lý User/Store/Product/Moderation/Audit → Danh mục & Giá tham chiếu → Chuyên gia thẩm định → Đơn hàng & Khiếu nại → Rút tiền & Voucher sàn:

- **Module thực tế (`15` folder dưới `src/features/`):** `analytics` (`AdminAnalyticsSection`, `DailyRevenueChart`), `appraisers`, `auth`, `categories`, `dashboard`, `disputes`, `moderation` (`ProductReportsPage` & `AdminAuditPage`), `orders` (kèm `csvExport.js`), `products`, `profile`, `referencePrices`, `stores`, `users`, `vouchers`, `withdrawals`.
- **Kiểm thử hiện có:** `30` file test Vitest (`130` tests pass), ESLint 10 sạch, Prettier sạch.
- **Bảo mật Build (`vite.config.js`):** Dev server ghim cứng cổng `5174` (`strictPort: true`), production build bắt buộc `VITE_API_BASE_URL` phải là `https://` origin và tự tiêm `<meta http-equiv="Content-Security-Policy">`.

---

## 2. Hợp đồng Auth & RBAC đang chạy

1. **Tách cookie Refresh (`src/services/auth/authService.js`):** Mọi request `/api/v1/auth/{login,refresh,logout}` gửi `headers: { 'X-Moldy-Auth': 'admin' }` và `withCredentials: true`, khớp HttpOnly cookie `moldy_admin_refresh` của Backend.
2. **In-Memory Token & Cross-Tab Sync (`src/lib/tokenStorage.js`):** Access token nằm trong RAM (`moldy-market:admin:session`), dùng `BroadcastChannel` + `navigator.locks` (`withSessionLock`) và tự dọn legacy keys `moldy-market:admin:access-token` / `moldy_admin_auth`.
3. **Guards (`ProtectedRoute.jsx` & `RequirePermission` trong `AppRoutes.jsx`):**
   - `ProtectedRoute`: yêu cầu `hasAccessToken` và `isAdmin(profileQuery.data)` (`roles.includes('ADMIN')`); thiếu chuyển về `/login`.
   - `RequirePermission`: bảo vệ `/users*` & `/stores*` (`USER_STORE_MANAGE`), `/disputes*` (`DISPUTE_ADJUDICATE`), `/withdrawals` (`ADMIN_PORTAL_ACCESS`), `/vouchers` (`VOUCHER_SYSTEM_MANAGE`).
   - Ngoài ra `AdminLayout.jsx` ẩn/hiện menu theo `ADMIN_PORTAL_ACCESS`, `PRODUCT_MODERATE`, `APPRAISER_APPROVE`, `USER_STORE_MANAGE`, `DISPUTE_ADJUDICATE`, `VOUCHER_SYSTEM_MANAGE`.

---

## 3. Lưu ý tích hợp cần biết

- **`uploadWithdrawalProof` (`src/services/files/fileUploadService.js`):** Code UI gửi `purpose: 'WITHDRAWAL_PROOF'` tới `/api/v1/files/presigned-url`, trong khi enum `FilePurpose` hiện tại của Backend `d262df2` chỉ liệt kê `PRODUCT_IMAGE`, `APPRAISAL_EVIDENCE`, `APPRAISAL_REPORT`, `DISPUTE_EVIDENCE`, `USER_AVATAR`, `ORDER_DOCUMENT`. Hàm `uploadAvatarImage` dùng `USER_AVATAR` khớp Backend.
- **`src/constants/navigation.js`:** File cũ chứa `ADMIN_NAV_ITEMS` (4 mục v0.1); menu thực tế của ứng dụng hiện khai báo trong `NAV_GROUPS` bên trong `src/app/layouts/AdminLayout.jsx`.
- **CSV Export (`src/lib/csvExport.js`):** Xuất CSV ở Client (không gọi endpoint backend) với BOM UTF-8, CRLF, format giờ `Asia/Ho_Chi_Minh` và thoát ký tự đầu `=`, `+`, `-`, `@` chống formula injection Excel.
