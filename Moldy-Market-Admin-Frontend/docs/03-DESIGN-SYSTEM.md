# 03 - Design System (Hệ thống thiết kế Admin)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Phong cách Giao diện: Graphite Ledger

Khác với nền trắng tinh của User Marketplace (`#ffffff`), Admin Portal sử dụng bảng màu **Graphite Ledger** tập trung vào tính dễ đọc cho bảng dữ liệu, con số tài chính và thao tác đối soát kéo dài (`src/index.css`):
- **Nền khung tổng (`--background`):** `#f5f5f6` kết hợp các thẻ nội dung trắng (`--card: #ffffff`) và viền mảnh có độ trong (`--border: rgb(23 23 23 / 0.09)`), giúp tách rõ vùng làm việc mà không gây chói.
- **Màu nhấn chính (`--primary`):** `#171717` (mực than đậm) với chữ trắng `#ffffff`.
- **Không sử dụng neon gradient hay shadow rực.**

---

## 2. Typography & Định dạng Số liệu

| Thành phần | Thiết lập thực tế | Ghi chú |
| :--- | :--- | :--- |
| **Sans Font** | `--font-sans`: `'Be Vietnam Pro', sans-serif` (`400`, `500`, `600`, `700`) | Hiển thị bảng, form, nút bấm rõ dấu tiếng Việt |
| **Heading Font** | `--font-heading`: `'Playfair Display Variable', serif` | Đồng bộ nhận diện thương hiệu Moldy Market |
| **Format tiền & ngày (`src/lib/formatters.js`)** | `formatVnd` (`1.000.000 ₫`), `formatCompactVnd` (`40 tr`, `1,2 tỷ` / `500K`), `formatDateTime` (`DD/MM/YYYY HH:mm` hoặc `MM/DD/YYYY HH:mm` khi `locale = 'en'`) | Kết hợp `tabular-nums` trên các cột số tiền và thống kê |

---

## 3. Token Màu Semantic & Biểu đồ (`src/index.css`)

| Nhóm token | Giá trị trong `:root` | Mục đích |
| :--- | :--- | :--- |
| `--background` / `--surface-subtle` | `#f5f5f6` / `#f1f1f3` | Nền layout & hàng lọc/tổng hợp |
| `--foreground` / `--muted-foreground` | `#171717` / `#525252` | Chữ chính & nhãn phụ |
| `--destructive` | `#dc2626` | Khóa tài khoản, gỡ tin, từ chối rút tiền, lỗi |
| `--success` / `--warning` / `--info` | `#15803d` / `#b45309` / `#1d4ed8` | Duyệt/Hoàn tất (`StatusBadge`), chờ xử lý, thông tin |
| `--chart-1` .. `--chart-5` | `#15803d`, `#525252`, `#737373`, `#a3a3a3`, `#d4d4d4` | Biểu đồ `DailyRevenueChart` và tỷ trọng doanh thu/trạng thái |

---

## 4. Kiến trúc CSS (`Tailwind CSS v4` + Module Stylesheets)

`src/index.css` import trực tiếp `@import 'tailwindcss';` đầu tiên, sau đó nạp:
- `src/components/confirmation/confirmation.css`
- `src/features/categories/categories.css`
- `src/features/dashboard/dashboardQueue.css`
- `src/features/moderation/moderation.css`

Toàn bộ bố cục trang danh sách/chi tiết dùng chuẩn `PageHeader`, `StatusBadge`, `TableSkeleton`, `EmptyState`, `ErrorState`, `CopyableId` giúp giữ đồng nhất trải nghiệm giữa cả 15 module quản trị.
