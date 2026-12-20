# 13 - Development Roadmap (Lộ trình phát triển Admin Frontend)

> **Trạng thái:** ĐÃ HOÀN TẤT TOÀN BỘ MVP & VẬN HÀNH (Cập nhật `2026-12-08`, `b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Các Mốc đã hoàn thành trên `main` (`b7b897f`)

| Giai đoạn | Hạng mục đã hoàn thiện | Trạng thái |
| :--- | :--- | :---: |
| **Giai đoạn 1 — Scaffold & Core UI** | Vite 8 + React 19 + Tailwind CSS v4 (Graphite Ledger), `apiClient`, `unwrap`, `ApiError`, `ConfirmProvider`, `ToastProvider`, `PageHeader`, `StatusBadge`, `vi`/`en` i18n | Hoàn tất |
| **Giai đoạn 2 — Tài chính & Tranh chấp (Group 2)** | `/disputes` + `/disputes/:disputeId`, `/withdrawals`, `/vouchers`, chuẩn hóa `approval`/`reject`/`fail` workflow | Hoàn tất |
| **Giai đoạn 3 — Auth, RBAC & Kiểm duyệt (Group 1)** | `/login` (`X-Moldy-Auth: admin` + `moldy_admin_refresh` + `isAdmin`), `ProtectedRoute` + `RequirePermission`, `/users` (khóa có thời hạn + role menu + status history), `/stores`, `/products`, `/categories` (inline editor), `/reference-prices`, `/appraisers` | Hoàn tất |
| **Giai đoạn 4 — Analytics, Orders, Moderation & Audit** | `/dashboard` (`AdminAnalyticsOverview` + `DailyRevenueChart`), `/orders` (`start-shipping`, `mark-delivered`, `cod-collected`, **CSV Export an toàn**), `/product-reports`, `/audit`, `/profile`, `30` file test Vitest (`130` tests), CSP + HTTPS build guard | Hoàn tất |

---

## 2. Hạng mục mở rộng sau Đồ án (Backlog V2)

- Đồng bộ upload file chứng từ chuyển khoản thật trên màn hình `/withdrawals` (cần bổ sung `WITHDRAWAL_PROOF` vào enum `FilePurpose` phía Backend hoặc tái sử dụng `ORDER_DOCUMENT`).
- Bộ lọc nâng cao & biểu đồ xuất PDF/Excel trực tiếp cho báo cáo kiểm toán và đối soát tài chính định kỳ.
