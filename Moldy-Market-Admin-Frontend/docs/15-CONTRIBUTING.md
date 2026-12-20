# 15 - Contributing (Hướng dẫn đóng góp Admin Frontend)

> **Trạng thái:** ĐÃ CHUẨN HÓA  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Cài đặt môi trường Local

```powershell
nvm use          # Node >=22.12.0
npm install
Copy-Item .env.example .env.local
npm run dev      # http://localhost:5174
```

Backend (`Moldy-Market`) cần chạy ở `http://localhost:8080` với một tài khoản có vai trò `ADMIN` để đăng nhập tại `/login`.

---

## 2. Quy ước Nhánh, Commit & Pull Request

- **Nhánh:** Tạo từ `main` (`feat/...`, `fix/...`, `docs/...`, `refactor/...`, `test/...`). Không push thay đổi chưa kiểm thử lên `main`.
- **Commit:** Theo chuẩn Conventional Commits (`feat: ...`, `fix: ...`, `docs: ...`).
- **PR Template:** Tham khảo `.github/pull_request_template.md`.

---

## 3. Bộ Kiểm tra Bắt buộc trước khi Merge

```powershell
npm run test          # Vitest (hiện 30 test files / 130 tests)
npm run lint          # ESLint 10 flat config (không alert/confirm/prompt gốc)
npm run format:check  # Prettier toàn repo gồm cả *.md
npm run build         # Prebuild lint + vite build (yêu cầu VITE_API_BASE_URL=https://...)
```

---

## 4. Checklist Review nhanh

- Đúng ranh giới kiến trúc: Component không gọi `apiClient` trực tiếp; mọi thông điệp lỗi dùng `getApiErrorMessage(error, t)` và hành động nguy hiểm đi qua `ConfirmProvider` / Zod dialog.
- Không lưu token vào `localStorage`/`sessionStorage`; giữ nguyên cơ chế `X-Moldy-Auth: admin` + `moldy_admin_refresh`.
- Mọi thao tác URL ảnh ngoài phải qua `normalizeMediaUrl`; export CSV mới phải dùng `sanitizeCsvCell` (`src/lib/csvExport.js`).
- Cập nhật đồng bộ các doc liên quan (`HANDOFF-ADMIN-FRONTEND.md`, `CODEX_HANDOFF.md`, `04`, `05`, `14`) khi thay đổi route hoặc API Admin.
