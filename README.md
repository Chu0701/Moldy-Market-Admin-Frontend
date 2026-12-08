# Moldy Market — Admin Frontend (`Moldy-Market-Admin-Frontend`)

Ứng dụng web quản trị độc lập dành cho **Quản trị viên (`ADMIN`)** của nền tảng **Moldy Market**.

## Tech Stack

- **Runtime & Build:** Node 22 (`.nvmrc`), Vite 8, React 19, JavaScript (ESM + JSDoc, no TypeScript)
- **Routing & State:** React Router v7 (`BrowserRouter` and protected Admin routes), TanStack Query v5, Zustand v5 (`sidebarStore` UI state only)
- **Forms & Validation:** `react-hook-form` + Zod v4 + `@hookform/resolvers`
- **Styling & UI:** Tailwind CSS v4 (`@layer components` semantic classes & design tokens in `src/index.css`), shadcn/ui (`radix-nova`), `lucide-react`
- **i18n:** `i18next` (`vi` default, `en` mirrored, namespace `common`)
- **Testing & Quality:** Vitest + React Testing Library, ESLint 10, Prettier

## Scripts

```bash
npm ci
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
npm run format        # Prettier write
npm run format:check  # Prettier verify
npm run lint          # ESLint
npm run test          # Vitest
npm run build         # Production Vite build
```

## Chạy User và Admin đồng thời

- Mở User Frontend tại `http://localhost:5173` và Admin Frontend tại `http://127.0.0.1:5174` để hai ứng dụng có cookie riêng.
- Hai app dùng Vite proxy cho `/api`. Trong cấu hình dev, để trống `VITE_API_BASE_URL` và dùng `API_PROXY_TARGET` nếu Backend chạy ở địa chỉ khác mặc định `http://localhost:8080`.
- Cấu hình Backend dev với `CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5174` để chấp nhận request từ cả hai origin.

## Implemented Scope

- **App Shell & Infra:** `AppProviders`, `queryClient`, `AdminLayout`, `src/lib/tokenStorage.js` (`moldy-market:admin:access-token`), `src/services/api/{ApiError,unwrap,client,apiErrorMessage}.js`, shared `common/` & `feedback/` components, `@layer components` CSS in `src/index.css`.
- **Admin Auth:** `/login` checks `GET /api/v1/users/me` for `ADMIN`. Refresh and logout use the Backend's HttpOnly cookie.
- **Group 2 Modules (Implemented & Tested):**
  - **Disputes** (`/disputes`, `/disputes/:disputeId`): list, detail, evidence gallery, approve/reject review form.
  - **Withdrawals** (`/withdrawals`): queue, process/complete/reject action dialogs with validation.
  - **Platform Vouchers** (`/vouchers`): create platform voucher form + table.
- **Operations:** Users, stores, product moderation, categories, orders, appraiser profiles, and Dashboard counters.

## Documentation & Agent Onboarding

- Agent rules & reading map: [`admin/AGENTS.md`](./admin/AGENTS.md) and `admin/.agents/skills/`
- Current Admin handoff: [CODEX_HANDOFF.md](./CODEX_HANDOFF.md)
- Earlier Admin handoff brief: [`Moldy-Market-Admin-Frontend/docs/HANDOFF-ADMIN-FRONTEND.md`](./Moldy-Market-Admin-Frontend/docs/HANDOFF-ADMIN-FRONTEND.md)
- Routes & pages catalog: [`Moldy-Market-Admin-Frontend/docs/04-ROUTING-AND-PAGES.md`](./Moldy-Market-Admin-Frontend/docs/04-ROUTING-AND-PAGES.md)
- Master 3-repo Codex onboarding doc: `CODEX_HANDOFF.md` in Backend repository (`Moldy-Market`).

## Xác nhận thao tác

- **Hoàn tác** dùng cho thao tác nhẹ có cách phục hồi thực tế. Thực hiện ngay rồi gọi `undoable({ message, onUndo, duration: 6000 })` từ `useToast()`. Nếu API có thao tác ngược, dùng API đó và lấy lại trạng thái mới.
- **Xác nhận tại chỗ** phù hợp khi tác động nhỏ và đối tượng đã rõ trên dòng đang thao tác. Cho phép hủy, hết hạn xác nhận và chặn gửi lặp.
- **ConfirmDialog** dùng cho thao tác cần đọc hậu quả hoặc ảnh hưởng người khác. Gọi `await confirm(options)` từ `useConfirm()`, đặt tên đối tượng trong `targetLabel` và thực hiện mutation trong `onConfirm` để hiện lỗi ngay trong hộp. Khi hủy trả `false`, khi đồng ý trả `true` hoặc `{ reason }` nếu cần lý do.
- Thao tác thu hồi quyền hoặc không thể phục hồi nên có xác nhận bổ sung. Dùng `requireReason` khi API nhận lý do, hoặc `requireTypedText` cho bước gõ lại. Xác thực lại bằng mật khẩu hoặc OTP cần luồng Backend dành riêng cho hành động đó.
- Viết nội dung qua i18n. `npm run build` chạy ESLint trước khi build để chặn hộp thoại trình duyệt.
