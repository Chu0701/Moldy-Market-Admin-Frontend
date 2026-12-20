# 11 - Coding Conventions (Quy ước viết code Admin)

> **Trạng thái:** ĐÃ CẤU HÌNH & ÁP DỤNG  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Prettier & ESLint (`/.prettierrc`, `/eslint.config.js`)

- **Prettier:** `semi: false`, `singleQuote: true`, `trailingComma: 'all'`, `printWidth: 100`, `tabWidth: 2`, `endOfLine: 'lf'`.
- **ESLint 10 flat config:**
  - Chặn `no-alert`, `no-restricted-globals` và `no-restricted-properties` cho `alert`, `confirm`, `prompt` trên global/`window`/`globalThis`/`self` — bắt buộc dùng `ConfirmProvider` hoặc `ToastProvider`.
  - Áp dụng `eslint-plugin-react-hooks` và `eslint-plugin-react-refresh`.
  - Override riêng cho `src/components/ui/**/*.{js,jsx}` (`shadcn/ui` generator): cho phép `varsIgnorePattern: '^[A-Z_]'` và tắt `only-export-components`.

---

## 2. Đặt tên, Cấu trúc & CSS

- **Path alias:** `@/*` → `src/*` (khai báo ở `jsconfig.json` & `vite.config.js`).
- **Ngôn ngữ:** JavaScript + JSDoc (`.js` cho logic/hooks/services/schemas, `.jsx` cho React components/pages).
- **Đặt tên chuẩn:**
  - Services: `src/services/<domain>/admin<Domain>Service.js` (trừ `authService.js`, `profileService.js`, `userService.js`, `fileUploadService.js`).
  - Hooks: `src/features/<domain>/hooks/useAdmin<Domain>.js` + `<name>Keys`.
  - Schemas Zod: `src/features/<domain>/schemas/<name>Schema.js`.
  - Test đặt cùng thư mục với source (`*.test.js` / `*.test.jsx`).
- **CSS:** Tailwind CSS v4 (`@import 'tailwindcss';` đứng đầu `src/index.css`), stylesheet đặc thù đặt trong feature (`categories.css`, `dashboardQueue.css`, `moderation.css`) và import vào `src/index.css`.
- **Đa ngôn ngữ & Format:** Chuỗi văn bản qua `useTranslation()`; format tiền/ngày qua `formatVnd`, `formatCompactVnd`, `formatDateTime` (`src/lib/formatters.js`); mapping lỗi API qua `getApiErrorMessage(error, t)`.
