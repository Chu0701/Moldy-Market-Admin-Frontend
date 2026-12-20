# 14 - Backend Integration Matrix (Admin Frontend Consumer Map)

> **Cập nhật:** `2026-12-08` · **Admin FE:** `b7b897f` · **Backend:** `d262df2`  
> Danh sách đầy đủ 45 Controller phía Backend xem tại `Moldy-Market/docs/detailed-design/14-BACKEND-INTEGRATION-MATRIX.md`. Tài liệu này ánh xạ chính xác các service đang chạy trong `Moldy-Market-Admin-Frontend/src/services/`.

---

## 1. Quy ước Đặc thù phía Admin Frontend

1. **Auth Portal Header & Cookie (`authService.js`):** Mọi lời gọi `/api/v1/auth/{login,refresh,logout}` gửi `X-Moldy-Auth: admin` + `withCredentials: true` (sử dụng cookie `moldy_admin_refresh`). `signIn` và `restoreAdminSession` kiểm tra `isAdmin(profile)` (`roles.includes('ADMIN')`).
2. **File Upload Raw JSON (`fileUploadService.js`):** `/api/v1/files/presigned-url` và `/{fileId}/confirm` trả JSON trực tiếp (`response.data`, không `unwrap`), còn bước `PUT` tới `uploadUrl` dùng `fetch()` trần để tránh interceptor gắn `Authorization` lên S3.
   - *Lưu ý đồng bộ:* `uploadAvatarImage` gửi `purpose: 'USER_AVATAR'` (khớp Backend), còn `uploadWithdrawalProof` hiện gửi `purpose: 'WITHDRAWAL_PROOF'` vốn chưa có trong `FilePurpose.java` trên Backend `d262df2`.
3. **Hai prefix URL:** Hầu hết dùng `/api/v1/...`, ngoại trừ `adminVoucherService` (`/api/admin/vouchers/**`) và `adminReferencePriceService` (`/api/admin/reference-prices/**`).

---

## 2. Bảng Ánh xạ Service → Backend Endpoints

| Service (`src/services/`) | Endpoint Backend (`d262df2`) | Quyền Backend yêu cầu | Ghi chú tích hợp |
| :--- | :--- | :--- | :--- |
| `auth/authService.js` | `POST /api/v1/auth/{login,refresh,logout}`, `GET /api/v1/users/me` | `permitAll` / Auth (`ADMIN` check ở FE) | `X-Moldy-Auth: admin` + `moldy_admin_refresh` |
| `users/profileService.js` | `PUT /api/v1/users/me`, `PUT /api/v1/users/me/password` | `PROFILE_MANAGE` | Sửa tên, SĐT, địa chỉ, `avatarFileId`, đổi mật khẩu |
| `analytics/adminAnalyticsService.js` | `GET /api/v1/admin/analytics/overview?from=&to=` | `ADMIN` + `ANALYTICS_SYSTEM_VIEW` | Khoảng ngày mặc định 30 ngày (`resolveAnalyticsDateRange`) |
| `users/adminUserService.js` | `GET /api/v1/admin/users`, `GET /{id}`, `GET /{id}/status-history`, `PATCH /{id}/{lock,unlock}` | `USER_STORE_MANAGE` | `page` 1-based (`PagedResponse`), `durationMinutes` khóa có thời hạn |
| `stores/adminStoreService.js` | `GET /api/v1/stores`, `GET /api/v1/stores/admin/{storeId}`, `PUT /api/v1/stores/{id}/status` | `USER_STORE_MANAGE` (`ADMIN` + `USER_STORE_MANAGE` cho `/admin/{id}`) | Khóa / khôi phục gian hàng |
| `products/adminProductService.js` | `GET /api/v1/products/admin`, `GET /api/v1/products/{id}`, `PUT /{id}/{remove,restore}` | `PRODUCT_MODERATE` | Gỡ tin kèm `reason` hoặc khôi phục tin |
| `moderation/adminModerationService.js` | `GET /api/v1/admin/product-reports`, `PATCH /api/v1/admin/product-reports/{id}`, `GET /api/v1/admin/audit` | `ADMIN` + `PRODUCT_MODERATE` / `ADMIN_PORTAL_ACCESS` | Quản lý báo cáo tin đăng & nhật ký kiểm toán |
| `categories/adminCategoryService.js` | `GET /api/v1/categories`, `POST /`, `PUT /{id}`, `DELETE /{id}` | Public GET / `CATEGORY_MANAGE` | Cây 2 tầng Root/Sub; DELETE trả `204` |
| `referencePrices/adminReferencePriceService.js` | `/api/admin/reference-prices/**` (`GET`, `/{id}`, `POST`, `PUT /{id}`, `DELETE /{id}`) | `ADMIN_PORTAL_ACCESS` | Prefix `/api/...` (không `/v1`); GET list trả Spring `Page` |
| `appraisers/adminAppraiserService.js` | `GET /api/v1/admin/appraisers` (`/pending`, `/{id}`), `PATCH /{id}/{approve,reject,suspend,resume}` | `APPRAISER_APPROVE` | Spring `Page` (`number` 0-based) |
| `orders/adminOrderService.js` | `GET /api/v1/admin/orders`, `/{orderId}`, `PATCH /api/v1/orders/admin/{id}/{start-shipping,mark-delivered}`, `POST .../cod-collected` | `ADMIN` + `ADMIN_PORTAL_ACCESS` | Tích hợp xuất CSV client-side (`exportAllFilteredAdminOrders`) |
| `disputes/adminDisputeService.js` | `GET /api/v1/disputes/admin`, `/{id}`, `PATCH /api/v1/disputes/admin/{id}/review` | `DISPUTE_ADJUDICATE` | `APPROVE` / `REJECT` kèm `note`; `media` evidence URLs |
| `withdrawals/adminWithdrawalService.js` | `GET /api/v1/withdrawals/admin`, `PATCH /api/v1/withdrawals/{id}/{approve,complete,reject,fail}` | `ADMIN_PORTAL_ACCESS` | `reject`/`fail` bắt buộc truyền `{ reason }` |
| `vouchers/adminVoucherService.js` | `GET /api/admin/vouchers`, `/{code}`, `POST /api/admin/vouchers` | `VOUCHER_SYSTEM_MANAGE` | Prefix `/api/...`; tạo voucher `PLATFORM` |
| `files/fileUploadService.js` | `POST /api/v1/files/presigned-url`, `POST /api/v1/files/{fileId}/confirm` | Authenticated | Trả RAW JSON; `USER_AVATAR` khớp Backend, `WITHDRAWAL_PROOF` cần đối chiếu Backend |
