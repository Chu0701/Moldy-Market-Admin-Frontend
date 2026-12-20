# 01 - Project Overview (Tổng quan Admin Frontend)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`, đồng bộ Backend `d262df2` & User FE `219d415`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Vai trò trong Hệ sinh thái Moldy Market

**Moldy Market Admin Frontend** là SPA React dành riêng cho **Quản trị viên (`ADMIN`)**, triển khai tách biệt về mã nguồn, origin (`:5174` dev), bundle production và cookie làm mới phiên (`moldy_admin_refresh` qua header `X-Moldy-Auth: admin`) so với cổng người dùng (`Moldy-Market-User-Frontend`).

Lý do tách repo:
- Bảo đảm mã nguồn, route và logic nghiệp vụ quản trị không bao giờ bị đóng gói vào bundle công khai của người mua/người bán.
- Áp đặt chính sách Content Security Policy và xác thực `ROLE_ADMIN` nghiêm ngặt ngay từ cổng đăng nhập (`/login` + `ProtectedRoute`).

---

## 2. Phạm vi chức năng hiện tại (`15` Feature Folders)

| Nhóm vận hành | Module (`src/features/`) | Chức năng chính |
| :--- | :--- | :--- |
| **Xác thực & Tài khoản Admin** | `auth`, `profile` | Đăng nhập quản trị (`isAdmin`), xoay vòng `moldy_admin_refresh`, quản lý hồ sơ, avatar & đổi mật khẩu |
| **Tổng quan & Thống kê** | `dashboard`, `analytics` | KPI toàn sàn, snapshot ký quỹ `OrderFunds`, `DailyRevenueChart`, top danh mục/gian hàng, hàng đợi cần xử lý |
| **Kiểm duyệt & Cộng đồng** | `users`, `stores`, `products`, `moderation` | Khóa/mở khóa tài khoản có thời hạn & xem lịch sử, khóa/mở gian hàng, gỡ/khôi phục tin đăng, xử lý báo cáo tin đăng (`/product-reports`), tra cứu nhật ký Admin (`/audit`) |
| **Dữ liệu chuẩn & Chuyên gia** | `categories`, `referencePrices`, `appraisers` | Cây danh mục 2 tầng chỉnh sửa inline, bảng giá tham chiếu hỗ trợ thẩm định viên (sau khi hủy bỏ Auto Pricing), xét duyệt/đình chỉ hồ sơ chuyên gia thẩm định |
| **Đơn hàng, Tranh chấp & Tài chính** | `orders`, `disputes`, `withdrawals`, `vouchers` | Theo dõi & xuất CSV đơn hàng, vận hành giao hàng & thu COD, phân xử tranh chấp hoàn tiền, duyệt/từ chối rút tiền, quản lý voucher sàn `PLATFORM` |

---

## 3. Tài liệu tham chiếu theo thứ tự

- [`HANDOFF-ADMIN-FRONTEND.md`](./HANDOFF-ADMIN-FRONTEND.md): Tổng quan kỹ thuật bàn giao & trạng thái tích hợp.
- [`02-FRONTEND-ARCHITECTURE.md`](./02-FRONTEND-ARCHITECTURE.md) — [`03-DESIGN-SYSTEM.md`](./03-DESIGN-SYSTEM.md): Kiến trúc code & giao diện Graphite Ledger.
- [`04-ROUTING-AND-PAGES.md`](./04-ROUTING-AND-PAGES.md) — [`05-PAGE-BY-PAGE-GUIDE.md`](./05-PAGE-BY-PAGE-GUIDE.md): Bảng routes, guards & chi tiết từng màn hình.
- [`06-COMPONENT-ARCHITECTURE.md`](./06-COMPONENT-ARCHITECTURE.md) — [`07-API-INTEGRATION.md`](./07-API-INTEGRATION.md): Shared UI, Axios client, `unwrap`, `csvExport`.
- [`08-AUTHENTICATION-AND-AUTHORIZATION.md`](./08-AUTHENTICATION-AND-AUTHORIZATION.md) — [`09-STATE-MANAGEMENT.md`](./09-STATE-MANAGEMENT.md): Session RAM, `X-Moldy-Auth: admin`, TanStack Query & Zustand.
- [`10-FEATURE-FLOWS.md`](./10-FEATURE-FLOWS.md) — [`15-CONTRIBUTING.md`](./15-CONTRIBUTING.md): Luồng vận hành, chuẩn code, môi trường build & ma trận tích hợp.
