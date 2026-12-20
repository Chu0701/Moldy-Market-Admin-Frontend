# 02 - Frontend Architecture (Kiến trúc Admin Frontend)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Cấu trúc Thư mục thực tế (`src/`)

```text
Moldy-Market-Admin-Frontend/
├── src/
│   ├── main.jsx                  # Nạp index.css, i18n, gọi restoreAdminSession() trước khi render root
│   ├── App.jsx                   # Gắn installAdminRefreshInterceptor() + AppProviders + createBrowserRouter
│   ├── index.css                 # Tailwind CSS v4 (Graphite Ledger tokens) + CSS feature imports
│   ├── app/
│   │   ├── layouts/              # AdminLayout.jsx (+ AdminLayout.test.jsx), AuthLayout.jsx
│   │   ├── providers/            # AppProviders.jsx (I18next > QueryClient > Toast > Confirm), queryClient.js
│   │   └── router/               # AppRoutes.jsx (chứa RequirePermission), ProtectedRoute.jsx
│   ├── components/
│   │   ├── ui/                   # shadcn/ui (avatar, badge, button, card, input, label)
│   │   ├── common/               # ConfirmDialog, CopyableId, FormField, ImageWithFallback, LanguageSwitcher, PageHeader, StatusBadge
│   │   ├── confirmation/         # ConfirmProvider, ConfirmDialog, confirmContext.js, confirmation.css
│   │   └── feedback/             # EmptyState, ErrorState, ForbiddenState, RouteLoading, TableSkeleton, ToastProvider
│   ├── constants/
│   │   └── navigation.js         # Hằng số ADMIN_NAV_ITEMS (legacy v0.1; menu chính dùng NAV_GROUPS trong AdminLayout)
│   ├── features/                 # 15 feature modules (analytics, appraisers, auth, categories, dashboard, disputes, moderation, orders, products, profile, referencePrices, stores, users, vouchers, withdrawals)
│   ├── i18n/                     # index.js + locales/{vi,en}/common.json
│   ├── lib/                      # csvExport.js, formatters.js, tokenStorage.js, utils.js
│   ├── services/                 # api/ (client, ApiError, apiErrorMessage, mediaUrl, unwrap) + 14 service modules nghiệp vụ
│   ├── state/
│   │   └── sidebarStore.js       # Zustand store (mobileOpen)
│   └── test/                     # setup.js, testUtils.jsx
├── vite.config.js                # Cổng 5174 strictPort, proxy /api, HTTPS guard & CSP meta plugin
└── eslint.config.js              # ESLint 10 flat config (no-alert, cấm native confirm/prompt)
```

---

## 2. Quy tắc Phụ thuộc giữa các Tầng

1. **`features/*/pages & components` → `features/*/hooks` / `src/services/*`:** UI không tự khởi tạo instance Axios hoặc đọc token thô; mọi API đi qua service layer (trả dữ liệu qua `unwrap`, trừ upload `/files` dùng `response.data`).
2. **`features/auth/adminSession.js`:** Đóng vai trò Session Coordinator duy nhất kết nối `tokenStorage.js`, `authService.js`, `queryClient.js` và Axios response interceptor.
3. **Cô lập dữ liệu hiển thị:** Không lưu dữ liệu API vào `localStorage`/`sessionStorage`; toàn bộ bảng/chi tiết qua React Query (`queryClient.js`), các action hủy/duyệt/khóa bắt buộc xác nhận bằng `ConfirmProvider` hoặc modal hợp lệ (schema Zod).
4. **Hỗ trợ đa ngôn ngữ (`i18n`) & mapping mã lỗi (`apiErrorMessage.js`):** Sử dụng `getApiErrorMessage(error, t)` để chuyển `ApiError.code` sang chuỗi thông báo tiếng Việt/Anh chuẩn hóa, không phơi bày raw English error string của server.
