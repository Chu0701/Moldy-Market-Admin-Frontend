# 10 - Feature Flows (Luồng nghiệp vụ Admin)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`, đồng bộ Backend `d262df2`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Luồng Đăng nhập Quản trị & Tự động khôi phục Phiên

1. Khi mở app, `main.jsx` gọi `restoreAdminSession()` gửi `POST /api/v1/auth/refresh` (`X-Moldy-Auth: admin` + cookie `moldy_admin_refresh`).
2. Nếu chưa đăng nhập, `ProtectedRoute` chuyển hướng tới `/login`.
3. `LoginPage` gọi `signIn` → `POST /api/v1/auth/login` → `GET /api/v1/users/me` (`skipAuthRefresh: true`) → kiểm tra `profile.roles.includes('ADMIN')`. Không đủ role → hủy phiên & báo lỗi quyền hạn; hợp lệ → vào `/dashboard`.

---

## 2. Luồng Kiểm duyệt Tài khoản, Gian hàng, Sản phẩm & Báo cáo

- **Tài khoản (`/users/:userId`):** Admin mở `UserStatusDialog` chọn lý do mẫu/chi tiết và thời lượng khóa (`resolveDurationMinutes`: giờ/ngày hoặc vĩnh viễn) → `PATCH /api/v1/admin/users/{id}/lock` (Backend khóa User và cascade khóa `Store` sở hữu nếu có, đồng thời scheduler tự mở lại khi hết hạn). Mở khóa gọi `PATCH /{id}/unlock`. Theo dõi lịch sử qua `GET /{id}/status-history`.
- **Gian hàng (`/stores/:storeId`):** Xem chi tiết cửa hàng kèm thống kê và chuyển đổi trạng thái `BLOCKED` / `ACTIVE` qua `PUT /api/v1/stores/{id}/status`.
- **Sản phẩm & Báo cáo (`/products/:productId`, `/product-reports`):** Admin xử lý từng báo cáo tin đăng (`PATCH /api/v1/admin/product-reports/{id}`) hoặc trực tiếp gỡ tin kèm lý do (`PUT /api/v1/products/{id}/remove`) / khôi phục (`PUT /{id}/restore`). Mọi thao tác kiểm duyệt được Backend ghi lại trong `AdminAuditEntry` hiển thị ở **`/audit`**.

---

## 3. Luồng Xét duyệt Chuyên gia, Danh mục & Giá tham chiếu

- **Thẩm định viên (`/appraisers`, `/appraisers/:appraiserId`):** Duyệt hồ sơ chờ (`PENDING` → `approve` / `reject`) hoặc đình chỉ/khôi phục hồ sơ (`suspend` / `resume`) qua `/api/v1/admin/appraisers/{id}/*`.
- **Danh mục 2 tầng (`/categories`):** Chỉnh sửa trực tiếp tên/mô tả, thêm Root (`parentId: null`) hoặc Sub (`parentId: root.id`), xóa danh mục rỗng; `useCategoryNavigationGuard` cảnh báo nếu còn thay đổi chưa lưu.
- **Giá tham chiếu (`/reference-prices`):** Thêm/sửa/xóa giá tham chiếu hỗ trợ Thẩm định viên (`AppraisalRequestService.resolveReferencePrice`) và tham khảo giá đăng bán *(không còn dùng cho `AutoPricingService` đã hủy bỏ)*.

---

## 4. Luồng Vận hành Đơn hàng, Khiếu nại, Rút tiền & Voucher Sàn

- **Đơn hàng (`/orders`, `/orders/:orderId`):**
  1. Lọc đơn theo trạng thái, từ khóa, ngày (`Asia/Ho_Chi_Minh`) hoặc xuất CSV (`exportAllFilteredAdminOrders` + `csvExport.js`).
  2. Trên chi tiết đơn: xác nhận bắt đầu vận chuyển (`PATCH /api/v1/orders/admin/{orderId}/start-shipping`), xác nhận đã giao (`PATCH .../mark-delivered`), và với đơn `COD` thực hiện xác nhận đã thu tiền hộ (`POST .../cod-collected`).
- **Khiếu nại (`/disputes`, `/disputes/:disputeId`):** Kiểm tra lý do & bằng chứng media → gửi `APPROVE` (Backend tự động hoàn tiền `OrderFunds` vào ví Buyer) hoặc `REJECT` (trả đơn về `COMPLETED` chờ giải ngân).
- **Rút tiền (`/withdrawals`):** Duyệt chuyển xử lý (`REQUESTED → PROCESSING`), hoàn tất (`PROCESSING → COMPLETED`), hoặc từ chối/đánh dấu lỗi (`REJECTED` / `FAILED` kèm lý do bắt buộc để Backend hoàn tiền về `availableBalance` của User).
- **Voucher sàn (`/vouchers`):** Xem trạng thái hoạt động/hết hạn/hết lượt (`getVoucherDerivedStatus`) và tạo voucher cấp `PLATFORM`.
