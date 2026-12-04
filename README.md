# RECOMP & SKILLS COACH — SỔ TAY VẬN HÀNH (SOP & QRH)

Ứng dụng **Progressive Web App (PWA)** không phụ thuộc thư viện ngoài (`Zero-Dependency Vanilla ES Modules`), quản lý tập luyện cá nhân và nhóm gia đình trên **iOS, Android và Máy tính**. Hỗ trợ đồng thời lịch tập **Straight Sets / EMOM / Deload 3:1** (Nam 39+ Recomp & Ring Skills V8) và **Circuit Liên Hoàn 1→2→3** (Nữ 38+ Độ Dáng & Săn Chắc VIP).

---

## Pre-Flight Check (Điều kiện trước khi chạy)

- [ ] Trình duyệt hiện đại (Chrome / Edge trên Android & Windows; Safari trên iPhone/iPad).
- [ ] Python `>= 3.x` nếu mở máy chủ thử nghiệm nội bộ trên máy tính (`python --version`), hoặc tài khoản GitHub để đưa miễn phí lên **GitHub Pages**.
- [ ] (Tùy chọn khi cần đồng bộ nhiều máy) Một dự án **Supabase** miễn phí tại `https://supabase.com`.

---

## Quy trình Vận hành Chuẩn (SOP: Action -> Verify)

### 1. Chạy Thử Nghiệm Ngay Trên Máy Tính

> [!WARNING]
> **DO NOT** nháy đúp mở trực tiếp file `index.html` bằng giao thức `file://` vì trình duyệt chặn ES Modules và Service Worker ở chế độ `file://`. Luôn mở qua máy chủ HTTP nội bộ hoặc GitHub Pages.

1. **Khởi động máy chủ tĩnh tại `D:\recomp-coach`:**
   ```powershell
   Set-Location D:\recomp-coach; python -m http.server 8080
   ```
   * **Verify:** Cửa sổ dòng lệnh hiển thị `Serving HTTP on :: port 8080`.
2. **Mở ứng dụng trên trình duyệt:** Truy cập `http://localhost:8080`.
   * **Verify:** Giao diện hiển thị sẵn 2 hồ sơ mẫu (`Nam 39+ Recomp V8` ở **Tuần 3 – Thứ 6** và `Nữ 38+ Độ Dáng VIP` ở **Tuần 1 – Thứ 2**), nút `⇄ Đổi người` ở góc trên hoạt động tức thì.

### 2. Đưa Lên Điện Thoại iPhone & Android Miễn Phí (GitHub Pages)

1. **Đẩy thư mục `D:\recomp-coach` lên một GitHub Repository mới.**
   * **Verify:** Các file `index.html`, `manifest.webmanifest`, `sw.js` nằm ngay ở gốc repository.
2. **Bật GitHub Pages:** Vào **Settings -> Pages -> Source: Deploy from a branch (`main` / `root`)** -> Nhấn **Save**.
   * **Verify:** Đường link `https://<ten-ban>.github.io/recomp-coach/` truy cập được trên điện thoại.
3. **Cài ra màn hình chính như App gốc:**
   * **Trên iPhone (Safari):** Mở link -> bấm nút **Chia sẻ (Share)** -> chọn **Thêm vào MH chính (Add to Home Screen)**.
   * **Trên Android (Chrome):** Mở link -> bấm menu **3 chấm** -> chọn **Cài đặt ứng dụng (Install App)**.
   * **Verify:** Biểu tượng **RecompCoach** xuất hiện ngoài màn hình điện thoại, mở toàn màn hình và chạy mượt kể cả khi bật chế độ máy bay.

### 3. Kích Hoạt Đồng Bộ Đám Mây Supabase & Mã Nhóm Nội Bộ (Tùy chọn)

> [!CAUTION]
> **DO NOT** bật yêu cầu xác nhận Email (`Confirm Email`) trên Supabase vì chế độ toàn màn hình trên iPhone sẽ bị văng ra trình duyệt khi mở link từ hộp thư.

1. **Chạy kịch bản tạo bảng & khóa Mã Nhóm:** Mở **Supabase Dashboard -> SQL Editor**, dán toàn bộ nội dung file `supabase_schema.sql` (sửa chuỗi `'RECOMP2026'` thành Mã Nhóm riêng của bạn nếu muốn) và nhấn **Run**.
   * **Verify:** Hệ thống báo `Success. No rows returned`.
2. **Tắt xác thực Email:** Vào **Authentication -> Providers -> Email** -> Gạt tắt mục **Confirm email** -> Nhấn **Save**.
   * **Verify:** Trạng thái `Confirm email` chuyển sang `Disabled`.
3. **Kết nối trong App:** Mở tab **Cài Đặt** trên App -> dán `Project URL` và `Anon Public Key` (lấy tại **Project Settings -> API**) -> Nhập `Tên tài khoản + Mật khẩu/PIN + Mã Nhóm` và nhấn **Đăng Ký Tài Khoản Mới**.
   * **Verify:** Huy hiệu góc trên chuyển sang `☁ Đã đồng bộ`.

---

## QRH: Sổ Tay Xử Lý Sự Cố Nhanh

| Triệu chứng / Mã lỗi | Nguyên nhân gốc | Thao tác khắc phục (Thực hiện đúng thứ tự) |
| :--- | :--- | :--- |
| **iPhone không kêu tiếng bíp Tempo / EMOM** | Cần gạt vật lý bên cạnh iPhone đang để chế độ Im lặng (Silent) | 1. Gạt nút chuông cạnh máy sang chế độ Chuông.<br>2. Chạm lại nút `🔊 Nhịp Tempo` hoặc `▶ Chạy đồng hồ`. |
| `[Xác thực Supabase] -> [MA_NHOM_KHONG_HOP_LE]` | Nhập sai Mã Nhóm nội bộ khi đăng ký tài khoản mới | 1. Nhập đúng Mã Nhóm đã khai báo trong bảng `public.app_group_config` (mặc định `RECOMP2026`). |
| `[Xác thực Supabase] -> [Tài khoản chờ xác nhận Email]` | Chưa tắt `Confirm email` trên Supabase Dashboard | 1. Vào **Authentication -> Providers -> Email** tắt `Confirm email`.<br>2. Xóa user thử nghiệm trong mục Users rồi bấm Đăng ký lại. |
| **Đổi máy nhưng chưa thấy lịch tập mới nhất** | Máy cũ tập lúc tắt mạng chưa kịp đẩy bù dữ liệu | 1. Bật Wifi trên máy cũ, mở App và bấm `↻ Đồng Bộ Ngay`.<br>2. Trên máy mới bấm `↻ Đồng Bộ Ngay` để tải bản mới nhất. |
