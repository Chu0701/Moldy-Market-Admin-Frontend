# 12 - Environment and Deployment (Môi trường và Triển khai Admin)

> **Trạng thái:** ĐÃ CẤU HÌNH & XÁC MINH  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Yêu cầu Hệ thống & Lệnh NPM

- **Node.js:** `>=22.12.0` (`package.json` `engines.node`). Package manager: `npm` (`package-lock.json`).
- **Backend API:** Spring Boot (`http://localhost:8080`).

| Lệnh | Tác dụng |
| :--- | :--- |
| `npm run dev` | Chạy Vite dev server cố định cổng **`5174`** (`strictPort: true`), proxy `/api` → `API_PROXY_TARGET` |
| `npm run test` | Chạy Vitest (`vitest run` — hiện 30 file test / 130 tests) |
| `npm run lint` | Kiểm tra ESLint 10 toàn repo |
| `npm run build` | Tự chạy `prebuild` (`npm run lint`) rồi `vite build` ra `dist/` |
| `npm run preview` | Xem thử bản build tĩnh |
| `npm run format` / `npm run format:check` | Format / kiểm tra format Prettier |

---

## 2. Biến Môi trường (`.env.example` & `vite.config.js`)

| Biến | Dev (`.env.local`) | Production Build (`vite build`) |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Để trống (`VITE_API_BASE_URL=`) để request đi qua proxy dev cùng origin | **Bắt buộc `https://` origin sạch** (không path/query/hash/credentials); thiếu hoặc sai schema sẽ ném lỗi ngay lúc `vite build` |
| `API_PROXY_TARGET` | `http://localhost:8080` | Không sử dụng lúc runtime |
| `API_DEV_PORT` *(tùy chọn trong `vite.config.js`)* | Mặc định `5174` (`strictPort: true`) | Không sử dụng |

---

## 3. Bảo mật Build & Triển khai Production

- **Plugin `production-content-security-policy` (`vite.config.js`):** Mỗi lần chạy `vite build`, Vite kiểm tra hợp lệ `VITE_API_BASE_URL` và tự động tiêm thẻ `<meta http-equiv="Content-Security-Policy">` vào `index.html`, khóa `connect-src` chỉ tới origin API HTTPS đã cấu hình.
- **Tách Origin/Subdomain:** Production triển khai trên bucket S3 / CloudFront distribution riêng (ví dụ `admin.moldymarket.vn`) tách biệt với cổng User (`moldymarket.vn`), có cấu hình headers bảo mật tại `Moldy-Market/deploy/cloudfront/frontend-security-headers.yaml` (repo Backend) và đặt `CORS_ALLOWED_ORIGINS` tương ứng trên Backend.
