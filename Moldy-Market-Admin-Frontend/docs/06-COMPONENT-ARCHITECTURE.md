# 06 - Component Architecture (Kiến trúc Component Admin)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Phân tầng UI Components (`src/components/`)

| Nhóm | Files thực tế | Vai trò |
| :--- | :--- | :--- |
| **`components/ui/`** (`shadcn/ui`) | `avatar.jsx`, `badge.jsx`, `button.jsx`, `card.jsx`, `input.jsx`, `label.jsx` | Primitives Radix/Tailwind giữ nguyên từ generator (không chỉnh sửa thủ công) |
| **`components/common/`** | `ConfirmDialog.jsx`, `CopyableId.jsx`, `FormField.jsx`, `ImageWithFallback.jsx`, `LanguageSwitcher.jsx`, `PageHeader.jsx`, `StatusBadge.jsx` | Component dùng lại giữa toàn bộ 15 feature |
| **`components/confirmation/`** | `ConfirmProvider.jsx`, `ConfirmDialog.jsx`, `confirmContext.js`, `confirmation.css` | Hộp thoại xác nhận dùng Context thay thế hoàn toàn `window.confirm()` |
| **`components/feedback/`** | `EmptyState.jsx`, `ErrorState.jsx`, `ForbiddenState.jsx`, `RouteLoading.jsx`, `TableSkeleton.jsx`, `ToastProvider.jsx`, `toastContext.js` | Thông báo Toast, skeleton bảng và các trạng thái lỗi/rỗng/403 chuẩn hóa |

---

## 2. Feature Components nổi bật

- **`analytics/` (`AdminAnalyticsSection.jsx`, `DailyRevenueChart.jsx`):** Biểu đồ SVG thuần không kéo thư viện biểu đồ nặng ngoài bundle, hỗ trợ toggle `gmv` / `completedRevenue` / `orderCount` và hover/focus từng điểm dữ liệu.
- **`users/` (`UserTable.jsx`, `UserStatusDialog.jsx`, `UserStatusHistory.jsx`):** Tách riêng dialog chọn thời hạn khóa có cấu trúc (`lockUserSchema`) và timeline lịch sử thay đổi trạng thái.
- **`moderation/` (`ActivityListControls.jsx`):** Thanh lọc & chuyển trang thống nhất cho danh sách báo cáo và nhật ký kiểm toán.
- **`AppProviders.jsx` (`src/app/providers/`):** Bọc ứng dụng theo thứ tự `I18nextProvider` → `QueryClientProvider` → `ToastProvider` → `ConfirmProvider`.

---

## 3. Quy tắc An toàn & Kiểm soát

- ESLint cấm `alert`, `confirm`, `prompt` gốc (`eslint.config.js`), bắt buộc tương tác xác nhận đi qua `ConfirmProvider` hoặc Zod-validated dialog.
- Toàn bộ URL ảnh hiển thị từ Backend đi qua `normalizeMediaUrl` (`src/services/api/mediaUrl.js`) để loại bỏ ký tự điều khiển, giao thức không hợp lệ hoặc URL chứa credentials nhúng (`username`/`password`).
- Component không import `apiClient` trực tiếp; mọi mutation đi kèm loading state chống double-submit và hiển thị thông điệp dịch qua `getApiErrorMessage(error, t)`.
