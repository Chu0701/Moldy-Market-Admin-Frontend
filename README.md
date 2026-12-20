# Moldy Market — Admin Frontend

> **Trạng thái:** Đã triển khai hoàn chỉnh · **Cập nhật:** `2026-12-08` (`main` `b7b897f`, đồng bộ Backend `d262df2`)

Cổng quản trị nội bộ tách riêng cho quản trị viên (`ROLE_ADMIN`) vận hành sàn thương mại điện tử **Moldy Market**. Tách hoàn toàn khỏi bundle người dùng (`Moldy-Market-User-Frontend`) và yêu cầu quyền hạn tách biệt qua header `X-Moldy-Auth: admin` + cookie `moldy_admin_refresh`.

## Ngăn xếp công nghệ

- **Build & Runtime:** Vite `8.3.5` (cổng dev `5174`, `strictPort: true`), React `19.3.1` (JavaScript + JSDoc), Node `>=22.12.0`
- **Styling & UI:** Tailwind CSS v4 (`@tailwindcss/vite`, graphite ledger theme `#f5f5f6` / `#171717`), `shadcn/ui` (`radix-ui`), `lucide-react`, `@fontsource/be-vietnam-pro`, `@fontsource-variable/playfair-display`
- **Data, State & Form:** TanStack Query v5 (`@tanstack/react-query`), React Router v7, Zustand v5 (`sidebarStore`), React Hook Form v7 + Zod v4, `i18next` (`vi`/`en`)
- **Kiểm thử & Chất lượng:** Vitest `5.1.0` (`30` file test / `130` tests), ESLint 10 (flat config, chặn native dialogs), Prettier `3.9.10`

## Chức năng đã triển khai (`15` feature folders)

- **Auth & Profile:** `/login` (`LoginPage`, kiểm tra `roles.includes('ADMIN')`), `/profile` (sửa thông tin, avatar `USER_AVATAR`, đổi mật khẩu).
- **Dashboard & Analytics:** `/dashboard` (`AdminAnalyticsSection` + `DailyRevenueChart` tương tác SVG theo ngày).
- **Người dùng & Gian hàng:** `/users`, `/users/:userId` (khóa có thời hạn hoặc vĩnh viễn + lý do + lịch sử trạng thái + menu con lọc theo role), `/stores`, `/stores/:storeId` (khóa/mở gian hàng).
- **Sản phẩm, Kiểm duyệt & Nhật ký:** `/products`, `/products/:productId`, `/product-reports` (xử lý báo cáo tin đăng), `/audit` (`AdminAuditPage` trong `features/moderation`).
- **Danh mục, Giá tham chiếu & Chuyên gia:** `/categories` (cây 2 tầng chỉnh sửa inline kèm guard điều hướng), `/reference-prices`, `/reference-prices/:referencePriceId`, `/appraisers`, `/appraisers/:appraiserId` (duyệt/từ chối/đình chỉ/khôi phục).
- **Đơn hàng, Khiếu nại & Tài chính:** `/orders`, `/orders/:orderId` (xác nhận giao hàng / thu COD / **Xuất CSV UTF-8 BOM chống formula injection**), `/disputes`, `/disputes/:disputeId`, `/withdrawals` (`/finance` tự chuyển hướng về `/withdrawals`), `/vouchers` (tạo & quản lý voucher sàn `PLATFORM`).

## Cài đặt và lệnh kiểm tra

```powershell
nvm use          # Node 22
npm install
Copy-Item .env.example .env.local
npm run dev      # http://localhost:5174 (proxy /api -> http://localhost:8080)
npm run test     # Vitest (30 files / 130 tests)
npm run lint     # ESLint 10
npm run format:check
```

Tài liệu chi tiết xem tại [`CODEX_HANDOFF.md`](./CODEX_HANDOFF.md) và [`Moldy-Market-Admin-Frontend/docs/01-PROJECT-OVERVIEW.md`](./Moldy-Market-Admin-Frontend/docs/01-PROJECT-OVERVIEW.md).
