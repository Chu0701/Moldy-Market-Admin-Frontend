# 07 - API Integration (Tích hợp API & CSV Export)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`, đồng bộ Backend `d262df2`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. `apiClient` (`src/services/api/client.js`), `unwrap.js` & `ApiError.js`

- **`baseURL`:** Đọc `VITE_API_BASE_URL` (để trống trong dev để đi qua Vite proxy `:5174 → :8080`; bắt buộc HTTPS origin trong production build).
- **`timeout`:** `15_000 ms`, `Accept: application/json`.
- **Auth Request Header:** Request interceptor tự động gắn `Authorization: Bearer <accessToken>` (lấy từ `tokenStorage`), trừ các đường dẫn `/api/v1/auth/`.
- **`unwrap(response)`:** Kiểm tra envelope `ApiResponse { success, code, message, data }`; trả `undefined` cho HTTP `204 No Content`; ném `ApiError.fromResponse` khi `success === false`.
- **`ApiError.js` & `apiErrorMessage.js`:** Chuẩn hóa mọi lỗi mạng/timeout (`FE_NETWORK_ERROR`, `FE_UNKNOWN_ERROR`) và ánh xạ `error.code` qua `getApiErrorMessage(error, t)` sang bộ từ điển `errors.<code>` trong `vi`/`en` i18n.

---

## 2. Refresh Interceptor (`src/features/auth/adminSession.js`)

- Mọi response HTTP `401` (không thuộc `/api/v1/auth/` và không gắn cờ `skipAuthRefresh: true`) kích hoạt `rotateToken(previousToken)`:
  - Khử trùng lặp bằng biến `pendingRefresh`.
  - Gọi `POST /api/v1/auth/refresh` với `X-Moldy-Auth: admin` + `withCredentials: true` (cookie `moldy_admin_refresh`).
  - Gọi `GET /api/v1/users/me` (`skipAuthRefresh: true`) kiểm tra khớp `profile.id === subject` và `isAdmin(profile)`; nếu sai hoặc nhận `401`/`403` sẽ gọi `clearSession()` (`clearAccessToken()`, `queryClient.clear()`).

---

## 3. Tiện ích Media & Upload (`mediaUrl.js`, `fileUploadService.js`)

- **`normalizeMediaUrl(value)`:** Lọc bỏ URL rỗng, `\\`, protocol-relative `//`, ký tự điều khiển `< 32`/`127`, và URL chứa `username`/`password` nhúng; tự ghép `apiClient.defaults.baseURL` cho path tương đối `/...`.
- **`fileUploadService.js`:**
  - `uploadAvatarImage(file)`: kiểm tra JPG/PNG/WebP `≤ 5 MB` → gọi `/api/v1/files/presigned-url` (`purpose: 'USER_AVATAR'`, đọc RAW `response.data`, không `unwrap`) → `fetch(uploadUrl, { method: 'PUT' })` (không gửi `Authorization` sang S3) → `POST /api/v1/files/{fileId}/confirm`.
  - `uploadWithdrawalProof(file)`: kiểm tra JPG/PNG/WebP/PDF (`5 MB` ảnh / `20 MB` PDF), hiện gửi `purpose: 'WITHDRAWAL_PROOF'` *(lưu ý đồng bộ enum `FilePurpose` phía Backend nếu sử dụng tính năng này)*.

---

## 4. Client-Side CSV Export (`src/lib/csvExport.js` + `adminOrderService.js`)

- Admin Order Export không phụ thuộc endpoint backend: `exportAllFilteredAdminOrders` nạp tuần tự các trang theo bộ lọc hiện tại, sau đó `buildCsvContent` xuất file CSV UTF-8 BOM (`\uFEFF`) + CRLF (`\r\n`):
  - **Chống CSV Formula Injection (`sanitizeCsvCell`):** Giá trị chuỗi bắt đầu bằng `=`, `+`, `-`, `@`, tab hoặc CR được thêm tiền tố dấu nháy đơn `'`.
  - **Giữ nguyên số thuần (`toCsvNumber`):** Giá tiền số hợp lệ không bọc ngoặc kép để Excel tính `SUM` trực tiếp.
  - **Múi giờ Việt Nam (`Asia/Ho_Chi_Minh`):** Format đồng nhất `YYYY-MM-DD HH:mm:ss` trong cột và `YYYYMMDD-HHmmss` trong tên file.
