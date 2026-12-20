# 09 - State Management (Quản lý State Admin Frontend)

> **Trạng thái:** ĐÃ TRIỂN KHAI HOÀN CHỈNH  
> **Cập nhật:** `2026-12-08` (`b7b897f`)  
> **Áp dụng cho:** `Moldy-Market-Admin-Frontend`

---

## 1. Chiến lược Phân tách State

1. **Server State — TanStack Query v5 (`src/app/providers/queryClient.js`):**
   - `staleTime`: `30_000` (30 giây)
   - `refetchOnWindowFocus`: `false` *(khác với User FE — Admin tránh tự refetch gây nhảy dữ liệu khi đang đối soát hoặc duyệt bảng)*
   - `retry`: bỏ qua lỗi `401`, `403`, `404`; các lỗi khác retry tối đa `1` lần; `mutations.retry = false`.
2. **Auth State:** In-memory `tokenStorage.js` (`accessToken`, `sessionRevision`), đọc bằng `useSyncExternalStore` trong `features/auth/hooks/useSession.js`, hồ sơ lưu ở query key `meQueryKey = ['users', 'me']`. Toàn bộ cache bị dọn sạch bằng `queryClient.clear()` khi `clearSession()`, `signOut()` hoặc nhận `'session-changed'` qua `BroadcastChannel`.
3. **UI State:**
   - Zustand `src/state/sidebarStore.js` (`useSidebarStore`: `mobileOpen`, `openMobile`, `closeMobile`, `toggleMobile`) và state cục bộ trong `AdminLayout` (`mobileMenuOpen`, `usersMenuOpen`, `isOnline`).
   - URL Query Parameters (`useSearchParams` / `useActivityListParams`): lưu trạng thái lọc & phân trang của `/users`, `/stores`, `/products`, `/orders`, `/product-reports`, `/audit` để F5 hoặc chia sẻ link giữ nguyên bộ lọc.
4. **Form State:** React Hook Form v7 + Zod v4 schemas theo từng feature (`lockUserSchema`, `categoryFormSchema`, `referencePriceFormSchema`, `reviewDisputeSchema`, `createVoucherSchema`, `withdrawalReasonSchema`, `profileSchemas`).

---

## 2. Query Key Factories & Passive Cache Observers

| Domain | Key / Hook | Quy ước chính |
| :--- | :--- | :--- |
| **Session** | `meQueryKey` (`adminSession.js`) | `['users', 'me']` |
| **Users** | `adminUserKeys` (`useAdminUsers.js`) | Cô lập list theo `{ keyword, status, role, page, size }`, detail & statusHistory theo `userId`; invalidate đồng bộ sau lock/unlock |
| **Disputes** | `adminDisputeKeys` (`useAdminDisputes.js`) | Quản lý list & detail theo `disputeId`; cập nhật cache sau `reviewAdminDispute` |
| **Withdrawals** | `adminWithdrawalKeys` (`useAdminWithdrawals.js`) | Quản lý hàng đợi rút tiền; invalidate sau `approve`/`complete`/`reject`/`fail` |
| **Vouchers** | `adminVoucherKeys` (`useAdminVouchers.js`) | List voucher & detail theo `code`; invalidate sau `createPlatformVoucher` |
| **Orders & Moderation** | `useAdminOrders`, `useAdminModeration` | Gắn `adminId` và tham số phân trang/filter vào query key; cô lập theo phiên đăng nhập |

**Passive Cache Observers trong `AdminLayout.jsx`:** Sidebar hiển thị badge số lượng công việc đang chờ (`disputes`, `withdrawals`, `appraisers`, `orders`) bằng các `useQuery({ enabled: false })` đọc trực tiếp dữ liệu đã có trong React Query cache từ `DashboardPage` hoặc trang danh sách — không phát sinh HTTP request dư thừa khi chuyển route.
