# Bàn giao Admin Frontend

Cập nhật 01/12/2026. Phạm vi là repo `Moldy-Market-Admin-Frontend` (nhánh `codex/admin-auth-contract`).

## Đọc trước khi làm

1. Mở file này và `admin/AGENTS.md`. Chạy `git status --short --branch`. Tránh stage hàng loạt (chú ý `.env`, `.env.example`, `.vitest/`).
2. Chọn gói cùng Chu qua popup có lựa chọn đề xuất. Cho Chu đọc code trước khi chép, trừ CSS hoặc khi Chu đã duyệt rõ việc sửa và kiểm thử cả gói. Chỉ commit hoặc push khi được yêu cầu riêng.
3. Để xác minh API, tìm đúng endpoint trong `Moldy-Market-Admin-Frontend/docs/14-BACKEND-INTEGRATION-MATRIX.md` rồi kiểm tra phản hồi local hoặc lọc đúng path trong `/v3/api-docs` nếu cần. Ưu tiên code và phản hồi hiện tại. Giữ mọi thay đổi trong repo Admin Frontend.

## Phần đã làm (Gói 1–3 hoàn tất ngày 01/12/2026)

- **Auth & Shell:** `/login` và guard Admin dùng session thật (`src/features/auth/adminSession.js`, `src/app/router/ProtectedRoute.jsx`, `src/lib/tokenStorage.js`). Hồ sơ và quyền lấy từ `GET /api/v1/users/me`. Access token lưu theo namespace Admin, refresh token do Backend đặt trong cookie HttpOnly. `AdminLayout` đã Việt hóa toàn bộ menu, breadcrumb và mobile drawer, có gắn `LanguageSwitcher` (`VI`/`EN`) và đã rà khung nhìn `390px` (không tràn ngang).
- **Quản trị lõi:** `/users` (danh sách, chi tiết, khóa/mở khóa, lịch sử; không bypass Email OTP), `/stores` (chi tiết, chặn/mở chặn), `/products` (bộ lọc, chi tiết, gỡ bài `ACTIVE` chưa giữ chỗ), `/categories` (cây danh mục + CRUD).
- **Vận hành & Thẩm định:** `/orders` (danh sách, chi tiết, 3 thao tác giao hàng & thu COD), `/appraisers` (danh sách, chi tiết, duyệt/từ chối, đình chỉ/khôi phục theo quyền `APPRAISER_APPROVE`).
- **Giá tham chiếu (Gói 1):** `/reference-prices` và `/reference-prices/:referencePriceId` nối đủ 5 endpoint `/api/admin/reference-prices` (`GET` phân trang Spring `Page`, `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}` `204`), map tên danh mục từ `getCategoryTree`, khóa read-only `categoryId`/`brand`/`modelName` khi sửa theo đúng hành vi Backend.
- **Dashboard & Hàng chờ (Gói 2):** `/dashboard` hiển thị số liệu thật gồm cả thẻ **Hồ sơ thẩm định chờ duyệt** (`APPRAISER_APPROVE` → `/appraisers?status=PENDING`), dẫn thẳng `/orders?status=CONFIRMED`, `/orders?status=SHIPPING`, `/disputes?status=PENDING`, `/withdrawals?status=REQUESTED`. Tab `/disputes` và `/withdrawals` đồng bộ URL `?status=`, giữ query khi vào chi tiết/Back và fallback an toàn về `ALL` khi query sai.
- **Tài liệu & Kiểm thử (Gói 3):** Đã đối chiếu và cập nhật `Moldy-Market-Admin-Frontend/docs/14-BACKEND-INTEGRATION-MATRIX.md` khớp service & controller hiện hành (Users, Stores, Categories, Disputes, Withdrawals, Vouchers, Reference Prices).
- **Baseline mới nhất:** **91/91 tests (21/21 file) pass**, Prettier, ESLint, `vite build` và `git diff --check` đều xanh. Chrome đã kiểm thử trực tiếp trên `http://127.0.0.1:5174` với API thật: full CRUD Reference Prices (tạo/chi tiết/sửa/xóa + dọn dữ liệu mẫu), 5 thẻ Dashboard + URL sync reload/Back/invalid status, đổi `VI`/`EN`, mobile drawer `390px`, và luồng Orders/Appraisers (0 lỗi console).

## Việc còn mở sau demo (nếu Chu mở rộng tiếp)

- **Backend Reference Prices (chưa sửa trong đợt Admin FE-only):** `ReferencePriceService` hiện chỉ lưu `referencePrice` khi `PUT` và ném `IllegalArgumentException` (trả `500 INTERNAL_SERVER_ERROR` thay vì `404`/`409` khi không tìm thấy hoặc trùng `brand` + `modelName`).
- **Thống kê doanh thu & ký quỹ toàn sàn:** Cần contract Admin riêng ở Backend (`ANALYTICS_SYSTEM_VIEW` hiện chưa có controller).
- **Đề xuất UI nhỏ:** Bảng `/reference-prices` (7 cột) có thanh cuộn ngang nhẹ ở `1280px` cho 3 cột cuối — có thể gộp gọn cột `Đơn vị tiền` nếu cần.

## Quy ước để khỏi mất thời gian

- React, Vite, JavaScript, React Router, TanStack Query, Axios, i18next. Service trong `src/services/<module>/` dùng `apiClient` và `unwrap`. URL dùng đường dẫn đầy đủ theo contract vì Backend có cả `/api/v1/...` và `/api/...`.
- Phân trang theo contract từng API. Appraisers và Reference Prices nhận `page` từ 1, trả Spring `Page.number` từ 0. Orders và Users trả `PagedResponse.page` từ 1. Khóa cache cho dữ liệu Admin theo tài khoản, truyền `AbortSignal` cho GET và làm mới chi tiết/danh sách sau thao tác thành công. Backend quyết định quyền và trạng thái cuối.
- Dev Admin ở `http://127.0.0.1:5174`, proxy `/api` tới Backend local `http://localhost:8080`. Khi cần bật Admin, chạy `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`. Giữ cấu hình `.env.local` của Chu.
- Format file đã sửa với Prettier, rồi chạy `npm run lint`, `npm test -- --maxWorkers=2`, `npm run build` và `git diff --check`. Dùng Chrome kiểm tra phần vừa thay đổi với API thật.
