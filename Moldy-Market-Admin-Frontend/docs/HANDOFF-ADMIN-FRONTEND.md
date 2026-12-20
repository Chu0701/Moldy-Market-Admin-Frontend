# Bàn giao Frontend Admin — Moldy Market

> **Cập nhật theo mã nguồn `main`:** `2026-12-08` (`b7b897f`, đồng bộ Backend `d262df2` & User Frontend `219d415`)  
> **Repository:** `Moldy-Market-Admin-Frontend` · **Cổng dev mặc định:** `5174` (`strictPort: true`)

---

## 1. Tóm tắt kiến trúc & Trạng thái hoàn thành

Cổng Admin đã triển khai đầy đủ **15 phân hệ chức năng** dưới `src/features/` với **30 file test Vitest (`130` tests)**, chia lớp sạch theo quy chuẩn:

1. **Auth & Session (`features/auth`, `adminSession.js`, `ProtectedRoute.jsx`):**
   - Route `/login` (`AuthLayout`) kiểm tra thông tin đăng nhập, gọi `GET /api/v1/users/me` với `skipAuthRefresh: true` và chỉ cho phép nếu `profile.roles.includes('ADMIN')` (`FE_ADMIN_REQUIRED` → HTTP 403 nếu không phải Admin).
   - Refresh cookie tách riêng: gửi header `X-Moldy-Auth: admin` + `withCredentials: true` (cookie `moldy_admin_refresh`).
   - Lưu `accessToken` thuần RAM (`src/lib/tokenStorage.js`), đồng bộ đăng nhập/đăng xuất đa tab qua `BroadcastChannel('moldy-market:admin:session')` và `navigator.locks`.
2. **Dashboard & System Analytics (`features/dashboard`, `features/analytics`):**
   - Tải dữ liệu tổng quan từ `GET /api/v1/admin/analytics/overview` (`resolveAnalyticsDateRange`), vẽ biểu đồ `DailyRevenueChart` (chuyển đổi giữa `gmv`, `completedRevenue`, `orderCount`), hiển thị snapshot tài chính ký quỹ/rút tiền, phân bố trạng thái đơn, phương thức thanh toán, top danh mục/gian hàng và badge hàng đợi công việc.
3. **Quản lý Tài khoản, Gian hàng, Sản phẩm, Kiểm duyệt & Audit:**
   - `/users`, `/users/:userId`: Lọc theo `role` / `status` / `keyword`, xem thống kê đơn mở & shop sở hữu, **khóa có thời hạn hoặc vĩnh viễn** (`lockUserSchema`: `resolveDurationMinutes`, preset lý do hoặc tùy chỉnh) / mở khóa & xem lịch sử trạng thái (`status-history`).
   - `/stores`, `/stores/:storeId`: Liệt kê, tìm kiếm và khóa/mở gian hàng (`USER_STORE_MANAGE`).
   - `/products`, `/products/:productId`: Xem toàn bộ tin đăng, gỡ tin kèm lý do (`PUT /{id}/remove`) hoặc khôi phục (`PUT /{id}/restore`).
   - `/product-reports` & `/audit` (`features/moderation`): Giải quyết báo cáo tin đăng vi phạm (`GET/PATCH /api/v1/admin/product-reports`) và tra cứu nhật ký thao tác Admin (`GET /api/v1/admin/audit`).
4. **Danh mục, Giá tham chiếu & Chuyên gia thẩm định:**
   - `/categories`: Quản lý cây danh mục 2 cấp inline (`createCategory`, `updateCategory`, `deleteCategory`) kèm `useCategoryNavigationGuard` chống mất dữ liệu đang nhập.
   - `/reference-prices`, `/reference-prices/:referencePriceId`: CRUD bảng giá tham chiếu hỗ trợ Thẩm định viên (`AppraisalRequestService.resolveReferencePrice`) và tham khảo thị trường (`ADMIN_PORTAL_ACCESS`; định giá tự động Auto Pricing đã hủy bỏ).
   - `/appraisers`, `/appraisers/:appraiserId`: Lọc toàn bộ/chờ duyệt, xem chi tiết chứng chỉ/danh mục và thực hiện `approve` / `reject` / `suspend` / `resume` (`APPRAISER_APPROVE`).
5. **Đơn hàng, Khiếu nại, Rút tiền, Voucher & Hồ sơ Admin:**
   - `/orders`, `/orders/:orderId`: Lọc theo trạng thái/từ khóa/ngày, xuất CSV an toàn (`exportAllFilteredAdminOrders` + `csvExport.js`), vận hành đơn hàng (`start-shipping`, `mark-delivered`, `cod-collected`).
   - `/disputes`, `/disputes/:disputeId`: Xét duyệt tranh chấp (`APPROVE` / `REJECT`, `DISPUTE_ADJUDICATE`) kèm xem bằng chứng media.
   - `/withdrawals` (`/finance` redirect về `/withdrawals`): Quy trình `REQUESTED → PROCESSING → COMPLETED` hoặc `REJECTED` / `FAILED` kèm lý do (`withdrawalReasonSchema`).
   - `/vouchers`: Liệt kê và tạo mã giảm giá cấp sàn (`PLATFORM`, `VOUCHER_SYSTEM_MANAGE`).
   - `/profile`: Cập nhật thông tin cá nhân, tải ảnh đại diện `USER_AVATAR` và đổi mật khẩu.

---

## 2. Điểm lưu ý giữa Frontend Admin & Backend `main`

- **`uploadWithdrawalProof` (`src/services/files/fileUploadService.js`):** Đặt `purpose: 'WITHDRAWAL_PROOF'` khi gửi tới `/api/v1/files/presigned-url`, nhưng `FilePurpose.java` phía Backend hiện không định nghĩa hằng số `WITHDRAWAL_PROOF` (chỉ có `ORDER_DOCUMENT`, `DISPUTE_EVIDENCE`, `APPRAISAL_EVIDENCE`, `APPRAISAL_REPORT`, `PRODUCT_IMAGE`, `USER_AVATAR`). Cần đồng bộ thêm enum này ở Backend hoặc đổi `purpose` sang `ORDER_DOCUMENT` nếu kích hoạt upload chứng từ chuyển khoản thật trên Admin.
- **Navigation thừa kế (`src/constants/navigation.js`):** Hằng `ADMIN_NAV_ITEMS` (4 route cũ) không được `AdminLayout.jsx` import trực tiếp; danh sách menu chính thức hiện nằm trong `NAV_GROUPS` ở `AdminLayout.jsx`.
- **Phân quyền route vs menu:** `AppRoutes.jsx` bảo vệ bằng `RequirePermission` cho `/users*`, `/stores*`, `/disputes*`, `/withdrawals`, `/vouchers`, `/stores/:storeId`; các route `/products*`, `/categories`, `/appraisers*`, `/orders*`, `/product-reports`, `/audit`, `/reference-prices*` dựa thêm vào kiểm tra quyền tại Backend (`PRODUCT_MODERATE`, `CATEGORY_MANAGE`, `APPRAISER_APPROVE`, `ADMIN_PORTAL_ACCESS`) và điều hướng ẩn/hiện trong `AdminLayout.jsx`.

---

## 3. Lệnh kiểm tra nhanh

```powershell
npm run test          # Vitest: 30 test files / 130 tests
npm run lint          # ESLint 10 (flat config)
npm run format:check  # Prettier
npm run build         # Prebuild (lint) + Vite production build (cần VITE_API_BASE_URL HTTPS)
```
