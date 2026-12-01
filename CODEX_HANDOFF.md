# Bàn giao Admin Frontend

Cập nhật 01/12/2026. Phạm vi là repo `Moldy-Market-Admin-Frontend`.

## Đọc trước khi làm

1. Mở file này và `admin/AGENTS.md`. Chạy `git status --short --branch`. Nhánh lúc bàn giao là `codex/admin-auth-contract`, HEAD `e0aff39`, nhiều thay đổi nằm trong working tree, gồm cả file chưa được Git theo dõi. Giữ phần việc hiện có và tránh stage hàng loạt.
2. Chọn gói cùng Chu qua popup có lựa chọn đề xuất. Cho Chu đọc code trước khi chép, trừ CSS hoặc khi Chu đã duyệt rõ việc sửa và kiểm thử cả gói. Chỉ commit hoặc push khi được yêu cầu riêng.
3. Đọc các đường dẫn ghi dưới mục được chọn. Để xác minh API, tìm đúng endpoint trong `Moldy-Market-Admin-Frontend/docs/14-BACKEND-INTEGRATION-MATRIX.md` rồi kiểm tra phản hồi local hoặc lọc đúng path trong `/v3/api-docs` nếu cần. Một số dòng trạng thái trong tài liệu cũ đã lỗi thời. Ưu tiên code và phản hồi hiện tại. Giữ mọi thay đổi trong repo Admin Frontend.

## Phần đã làm

- `/login` và guard Admin dùng session thật. `src/features/auth/adminSession.js`, `src/app/router/ProtectedRoute.jsx` và `src/lib/tokenStorage.js` là các mốc đọc về auth. Hồ sơ và quyền lấy từ `GET /api/v1/users/me`. Access token lưu theo namespace Admin, refresh token do Backend đặt trong cookie HttpOnly.
- `/users` có danh sách, chi tiết, khóa/mở khóa và lịch sử. `/stores` có chi tiết và chặn/mở chặn. `/products` có bộ lọc, chi tiết và gỡ bài. Quy tắc gỡ đã duyệt áp dụng cho bài `ACTIVE` chưa được giữ chỗ. `/categories` có cây danh mục và thao tác tạo, sửa, xóa. Kích hoạt tài khoản qua email OTP theo luồng Backend.
- `/orders` có danh sách, chi tiết và ba thao tác giao hàng. COD đã giao vẫn chờ thu. Sau khi thu, Backend cập nhật từng đơn. Đơn chuyển khoản chuyển sang `COMPLETED` khi đánh dấu đã giao.
- `/appraisers` có danh sách, chi tiết, duyệt/từ chối, đình chỉ/khôi phục. Quyền `APPRAISER_APPROVE`. Backend lưu mốc đình chỉ. Admin dùng nút Khôi phục để đổi trạng thái.
- `/disputes`, `/withdrawals`, `/vouchers` đã có màn hình và service. `/dashboard` đọc dữ liệu thật cho đơn chờ giao, đơn đang giao, khiếu nại chờ xử lý và yêu cầu rút tiền chờ duyệt.
- Baseline Admin gần nhất có **74/74 test qua**, lint và build đạt. Chrome đã kiểm tra bốn thao tác Appraiser qua API thật trên hồ sơ mẫu.

## Việc đề xuất theo thứ tự

### 1. Giá tham chiếu, gói nên làm tiếp

- **Danh sách và chi tiết.** Thêm `/reference-prices` dưới `ProtectedRoute` và mục menu trong `AdminLayout`. Dùng cấu trúc của `src/features/appraisers/pages/AppraisersPage.jsx` và `src/services/appraisers/adminAppraiserService.js` cho bảng, phân trang và trạng thái tải/rỗng/lỗi. Hiện danh mục, hãng, mẫu, giá, đơn vị tiền và ngày cập nhật. Dùng `getCategoryTree` trong `src/services/categories/adminCategoryService.js` để hiển thị tên theo `categoryId` nếu cần.
- **Tạo, sửa, xóa.** Sau khi phần đọc ổn, kiểm tra validation chính xác, quyền và mã lỗi trong contract rồi nối vào form và hộp thoại. Xóa bằng xác nhận có tên mẫu sản phẩm. Sau mỗi thao tác thành công, tải lại query liên quan. Kiểm thử ghi với dữ liệu mẫu.
- **Contract đã xác minh ngày 01/12.** `GET /api/admin/reference-prices?page=1&size=1` trả `200`, `number: 0`. Trang 2 trả `number: 1`. Trong `ApiResponse.data` có `content` và `totalPages`. OpenAPI khai báo `GET /{id}`, `POST` tạo, `PUT /{id}`, `DELETE /{id}` cùng tiền tố `/api/admin/reference-prices`. Request tạo/sửa yêu cầu `categoryId`, `brand`, `modelName`, `referencePrice`. Response có thêm `id`, `currency`, `createdAt`, `updatedAt`, `updatedBy`. Các thao tác ghi mới đối chiếu OpenAPI. Xác nhận runtime trước khi nối.
- **Chỉ mở thêm khi cần.** `src/app/router/AppRoutes.jsx`, `src/app/layouts/AdminLayout.jsx`, `src/features/categories/components/CategoryFormDialog.jsx` và mục `Reference Price` trong integration matrix.

### 2. Dashboard dẫn thẳng đến hàng chờ xử lý

- Thêm thẻ hồ sơ thẩm định chờ duyệt cho tài khoản có `APPRAISER_APPROVE`. Dùng `getAdminAppraisers({ page: 1, size: 1, status: 'PENDING' })`, đọc `totalElements` và dẫn đến `/appraisers?status=PENDING`. Giữ cách hiển thị `0`, lỗi và thử lại của các thẻ hiện tại.
- Đồng bộ tab khiếu nại và rút tiền với URL, rồi đổi link Dashboard sang `/disputes?status=PENDING` và `/withdrawals?status=REQUESTED`. Tab `PENDING` của khiếu nại gồm `OPEN` và `PENDING_APPROVAL`. Test tải lại trang, nút Back và query status không hợp lệ.
- **Đọc.** `src/features/dashboard/pages/DashboardPage.jsx`, `src/features/disputes/pages/AdminDisputesPage.jsx`, `src/features/withdrawals/pages/AdminWithdrawalsPage.jsx`, `src/services/appraisers/adminAppraiserService.js`.

### 3. Hoàn thiện giao diện và rà trước demo

- Việt hóa các mục menu và breadcrumb còn dùng chuỗi tiếng Anh. Thử đổi `vi`/`en` và mở menu ở khung nhìn 390 px. Chỉ đọc `src/app/layouts/AdminLayout.jsx` và `src/i18n/locales/{vi,en}/common.json` trước.
- Kiểm tra Chrome theo luồng đăng nhập → Dashboard → danh sách → chi tiết → quay lại đúng bộ lọc. Ưu tiên Orders và Appraiser. Rà thêm lỗi thiếu quyền, danh sách rỗng và thao tác thử lại. Dùng hồ sơ/đơn mẫu cho thao tác đổi trạng thái.
- Đối chiếu các dòng Users, Stores, Categories, Disputes, Withdrawals và Vouchers trong integration matrix với service hiện hành. Sửa từng dòng có bằng chứng, giữ ghi chú lịch sử. Thống kê doanh thu và ký quỹ toàn sàn cần contract Admin riêng.

## Quy ước để khỏi mất thời gian

- React, Vite, JavaScript, React Router, TanStack Query, Axios, i18next. Service trong `src/services/<module>/` dùng `apiClient` và `unwrap`. URL dùng đường dẫn đầy đủ theo contract vì Backend có cả `/api/v1/...` và `/api/...`.
- Phân trang theo contract từng API. Appraisers và Reference Prices nhận `page` từ 1, trả Spring `Page.number` từ 0. Orders và Users trả `PagedResponse.page` từ 1. Khóa cache cho dữ liệu Admin theo tài khoản, truyền `AbortSignal` cho GET và làm mới chi tiết/danh sách sau thao tác thành công. Backend quyết định quyền và trạng thái cuối.
- Dev Admin ở `http://127.0.0.1:5174`, proxy `/api` tới Backend local `http://localhost:8080`. Khi cần bật Admin, chạy `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`. Giữ cấu hình `.env.local` của Chu.
- Format file đã sửa với Prettier, rồi chạy `npm run lint`, `npm test -- --maxWorkers=2`, `npm run build` và `git diff --check`. Dùng Chrome kiểm tra phần vừa thay đổi với API thật.
