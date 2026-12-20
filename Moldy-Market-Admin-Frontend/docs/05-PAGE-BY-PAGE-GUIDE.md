# 05 - Hướng dẫn từng trang (Admin Frontend)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`, đồng bộ Backend `d262df2`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

Thông tin route và permission guard xem tại [`04-ROUTING-AND-PAGES.md`](./04-ROUTING-AND-PAGES.md).

---

## 1. Xác thực & Hồ sơ

### `LoginPage` (`/login`)
- Form đăng nhập email + password, gọi `signIn` (`features/auth/adminSession.js`), kiểm tra bắt buộc `ADMIN`. Nếu tài khoản hợp lệ nhưng không có role `ADMIN`, hiển thị thông báo quyền hạn (`FE_ADMIN_REQUIRED`) và hủy phiên ngay.

### `ProfilePage` (`/profile`)
- Quản lý thông tin hồ sơ quản trị viên (`createProfileSchema`), upload ảnh đại diện qua `uploadAvatarImage` (`USER_AVATAR`) / gỡ avatar (`removeMyAvatar`), và đổi mật khẩu (`createPasswordSchema`).

---

## 2. Dashboard & Analytics (`DashboardPage` — `/dashboard`)

- Tải dữ liệu tổng hợp từ `GET /api/v1/admin/analytics/overview` qua `getAdminAnalyticsOverview` với khoảng ngày linh hoạt (`resolveAnalyticsDateRange`).
- `AdminAnalyticsSection` + `DailyRevenueChart` hiển thị:
  - KPI GMV, doanh thu hoàn tất, phí nền tảng, giá trị đơn trung bình (`averageOrderValue`), số lượng user/shop/sản phẩm hoạt động.
  - Snapshot tài chính ký quỹ `OrderFunds` (`HELD`, `DISPUTED`, `CAPTURED`, `RELEASED`) và rút tiền chờ xử lý.
  - Biểu đồ đường/miền SVG tương tác cho phép chuyển qua lại **GMV / Doanh thu hoàn tất / Số đơn theo ngày**, di chuột/click chọn từng ngày.
  - Bảng Top 5 Danh mục, Top 5 Gian hàng, Breakdown trạng thái đơn & phương thức thanh toán, kết hợp hàng đợi công việc cần duyệt.

---

## 3. Người dùng & Gian hàng

### `AdminUsersPage` (`/users`) & `AdminUserDetailPage` (`/users/:userId`)
- Lọc theo từ khóa, trạng thái (`ACTIVE`, `LOCKED`, `PENDING_VERIFICATION`), và **role** (menu con trong sidebar: `ADMIN`, `APPRAISER`, `OWNER`, `STAFF`, `USER`).
- Trang chi tiết hiển thị số đơn đang mở (người mua/người bán), cửa hàng sở hữu, và nút thao tác khóa/mở khóa (`UserStatusDialog` + `lockUserSchema`: cho phép chọn khóa **có thời hạn** theo phút/giờ/ngày via `resolveDurationMinutes` hoặc **vĩnh viễn**, kèm preset lý do & lý do chi tiết) và bảng `UserStatusHistory`.

### `StoresPage` (`/stores`) & `StoreDetailPage` (`/stores/:storeId`)
- Tìm kiếm gian hàng theo tên/trạng thái (`ACTIVE` / `BLOCKED`), xem chi tiết và khóa hoặc khôi phục gian hàng.

---

## 4. Sản phẩm, Báo cáo Vi phạm & Nhật ký Kiểm toán

### `ProductsPage` (`/products`) & `ProductModerationDetailPage` (`/products/:productId`)
- Lọc danh sách sản phẩm toàn sàn theo từ khóa, trạng thái, cửa hàng; xem ảnh/thông số chi tiết; thực hiện **gỡ tin kèm lý do** (`removeAdminProduct`) hoặc **khôi phục** (`restoreAdminProduct`).

### `ProductReportsPage` (`/product-reports`) & `AdminAuditPage` (`/audit`) *(thuộc `features/moderation/`)*
- `ProductReportsPage`: Duyệt các báo cáo sản phẩm do người dùng gửi (`getProductReports`), xử lý chấp thuận/từ chối kèm lý do (`resolveProductReport`) đồng bộ với gỡ tin hoặc đóng báo cáo.
- `AdminAuditPage`: Tra cứu lịch sử thao tác quản trị (`AdminAuditEntry`: actor, action filter via `useActivityListParams` + `ActivityListControls`, target, metadata) theo trang 1-based.

---

## 5. Danh mục, Giá tham chiếu & Thẩm định viên

- **`CategoryManagementPage` (`/categories`):** Cây danh mục 2 tầng chỉnh sửa trực tiếp trên màn hình (`createCategory`, `updateCategory`, `deleteCategory`), hỗ trợ tìm kiếm nhanh (`categorySearch.js`) và chặn thoát trang khi form chưa lưu (`useCategoryNavigationGuard`).
- **`ReferencePricesPage` (`/reference-prices`) & `ReferencePriceDetailPage` (`/reference-prices/:referencePriceId`):** Danh sách & form CRUD (`referencePriceFormSchema`) mức giá tham chiếu theo danh mục, hãng, tên model hỗ trợ Thẩm định viên (`AppraisalRequestService.resolveReferencePrice`) và tham khảo thị trường *(đã ngừng phục vụ `AutoPricingService` do hủy bỏ định giá tự động)*.
- **`AppraisersPage` (`/appraisers`) & `AppraiserDetailPage` (`/appraisers/:appraiserId`):** Bộ lọc trạng thái & danh sách chờ duyệt; xem chứng chỉ/chuyên môn và thực hiện chuyển trạng thái `approve`, `reject`, `suspend`, `resume` (`updateAdminAppraiserStatus`).

---

## 6. Đơn hàng, Khiếu nại, Rút tiền & Voucher

- **`OrdersPage` (`/orders`) & `OrderDetailPage` (`/orders/:orderId`):**
  - Tìm kiếm & lọc đa chiều (`status`, `keyword`, `from`, `to`) qua `useAdminOrders`.
  - Hỗ trợ **Xuất CSV toàn bộ đơn đang lọc** (`exportAllFilteredAdminOrders` + `buildCsvContent` trong `src/lib/csvExport.js`).
  - Thao tác nghiệp vụ vận chuyển và COD trong trang chi tiết: `startAdminOrderShipping`, `markAdminOrderDelivered`, `confirmAdminOrderCodCollected`.
- **`AdminDisputesPage` (`/disputes`) & `AdminDisputeDetailPage` (`/disputes/:disputeId`):** Hiển thị bằng chứng ảnh/video (`getDisputeEvidenceUrls`), lý do khiếu nại và form phê duyệt `APPROVE` / từ chối `REJECT` (`reviewDisputeSchema`).
- **`AdminWithdrawalsPage` (`/withdrawals`):** Theo dõi yêu cầu rút tiền (`REQUESTED`, `PROCESSING`, `COMPLETED`, `FAILED`, `REJECTED`, `CANCELLED`), xử lý duyệt (`approve`), hoàn tất (`complete`), từ chối (`reject`), hoặc đánh dấu thất bại (`fail`) kèm lý do bắt buộc (`withdrawalReasonSchema`).
- **`AdminVouchersPage` (`/vouchers`):** Liệt kê toàn bộ mã giảm giá toàn sàn & theo dõi trạng thái dẫn xuất (`getVoucherDerivedStatus`), tạo mã `PLATFORM` mới (`createPlatformVoucherSchema` + `toCreateVoucherPayload`).
