# English–Japanese Vocabulary Learner

Ứng dụng học từ vựng tiếng Anh/tiếng Nhật: flashcard với lặp lại ngắt quãng (SRS), thống kê tiến độ, lịch học, Smart Import (trích từ vựng từ URL/ảnh/PDF) và trợ lý AI (Gemini).

**Stack:** React 19 + Vite + Tailwind 4 · Express · MongoDB (Mongoose) · Google Gemini (`@google/genai`)

## Chạy local

**Yêu cầu:** Node.js 20+, MongoDB đang chạy (mặc định `mongodb://localhost:27017`).

1. Cài dependency: `npm install`
2. Tạo file `.env` từ `.env.example`, điền:
   - `GEMINI_API_KEY` — key Gemini (các tính năng AI cần key này)
   - `MONGO_URI` — chuỗi kết nối MongoDB
3. (Tuỳ chọn) Nạp bộ 3000 từ tiếng Anh thông dụng: `npm run seed`
4. Chạy dev: `npm run dev` → http://localhost:3000

> **Bảo mật:** API không có đăng nhập, nên server mặc định chỉ nghe trên `127.0.0.1` (chỉ máy này truy cập được).
> Muốn mở cho thiết bị khác trong mạng (ví dụ điện thoại), đặt `HOST=0.0.0.0` trong `.env` — chỉ làm vậy trên mạng tin cậy.

## Sao lưu dữ liệu

**Cài đặt → Quản lý dữ liệu → Tải bản sao lưu** xuất toàn bộ dữ liệu (bộ thẻ, từ, tiến độ SRS, lịch sử ôn, lịch học, cài đặt) ra một file JSON; **Khôi phục từ file** thay thế dữ liệu hiện tại bằng file đó.

Trước mỗi thao tác phá huỷ (khôi phục, đặt lại tiến độ, xoá toàn bộ), server tự lưu snapshot vào `backups/` (giữ 10 bản mới nhất, không commit lên git). Có thể khôi phục lại từ các file này bằng chính nút "Khôi phục từ file".

## Cài như ứng dụng (PWA) và học offline

Bản production (`npm run build && npm start`) là một PWA: trên Chrome/Edge bấm biểu tượng **Cài đặt** ở thanh địa chỉ để mở như ứng dụng riêng.

- Giao diện và dữ liệu đã tải được lưu cache: mất kết nối với máy chủ vẫn mở app, xem bộ thẻ và **học tiếp** (phiên học được tạo từ dữ liệu đã cache).
- Kết quả học khi offline được lưu tạm trên trình duyệt và tự đồng bộ khi máy chủ hoạt động lại (lúc mở app, khi có mạng, và mỗi phút).
- Tính năng AI, tra từ điển và sao lưu cần kết nối.
- Trình duyệt chỉ cho phép PWA trên `localhost` hoặc HTTPS. Mở từ điện thoại qua `http://<IP-LAN>` sẽ dùng được web nhưng **không cài được PWA** — cần đặt app sau HTTPS (reverse proxy, tunnel...).
- Service worker chỉ chạy ở bản production, không chạy khi `npm run dev`.

## Scripts

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Server Express + Vite middleware (watch) |
| `npm run build` | Build frontend vào `dist/` và bundle server thành `dist/server.cjs` |
| `npm start` | Chạy bản build |
| `npm run lint` | Kiểm tra kiểu (`tsc --noEmit`) |
| `npm test` | Unit test (SRS, xử lý ngày) |
| `npm run seed` | Nạp deck 3000 từ tiếng Anh |
| `npm run icons` | Tạo lại icon PWA trong `public/icons/` |

## Cấu trúc

```
server.ts            Khởi động Express: body limit, rate limit AI, gắn router, Vite/static
server/routes/       Route theo nhóm (vocab, study, plans, stats, settings, notifications, resources, ai)
server/lib/          Kiểm tra dữ liệu (zod), chống SSRF + rate limit, client Gemini, helper
database/            Kết nối MongoDB và các model Mongoose
utils/srs.ts         Thuật toán lặp lại ngắt quãng (SM-2 biến thể)
shared/date.ts       Xử lý ngày theo giờ địa phương (dùng chung server/client)
tests/               Unit test (node:test qua tsx)
src/                 Frontend React (App.tsx + components/), i18n (translations.ts, locales.ts)
public/              manifest, service worker (sw.js), icon PWA
seed_words.ts        Script nạp dữ liệu mẫu
artifacts/           Ghi chú kế hoạch tính năng
```
