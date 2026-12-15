# DocSnap — Xem & Tải Ảnh Tài Liệu Trực Tiếp Trên Web

Ứng dụng web **100% client-side** (chạy hoàn toàn trên trình duyệt, không cần server) cho phép bạn **dán (`Ctrl+V`)**, kéo thả hoặc chọn nhiều định dạng tài liệu & ảnh để xem nội dung, trích xuất văn bản, xuất PDF mới và tải ảnh từng trang về máy.

## Định dạng hỗ trợ

- **PDF (`.pdf`)** — Render từng trang bằng `PDF.js` và trích xuất văn bản.
- **PowerPoint (`.pptx`)** — Parse trực tiếp XML/JSZip (hình khối, văn bản, ảnh nhúng, bảng, màu nền, speaker notes).
- **Word (`.docx`)** — Chuyển đổi & phân trang tự động bằng `Mammoth.js`.
- **Excel / Bảng tính (`.xlsx`, `.xls`, `.csv`)** — Mỗi sheet hiển thị thành 1 trang bảng rõ nét bằng `SheetJS`.
- **Markdown & Văn bản (`.md`, `.txt`, `.json`, `.log`)** — Render Markdown hoặc code/text thành từng trang.
- **Hình ảnh & Ảnh chụp màn hình (`.png`, `.jpg`, `.webp`, `.gif`, `.svg`)** — Hỗ trợ dán trực tiếp ảnh chụp màn hình bằng `Ctrl+V` hoặc chọn nhiều ảnh cùng lúc.

## Tính năng chính

- **Dán nhanh (`Ctrl+V` / `Cmd+V`) & Kéo thả:** Dán file hoặc ảnh chụp màn hình từ clipboard.
- **Tùy chọn tải ảnh từng trang:**
  - Tải nhanh 1 trang/slide bất kỳ (`PNG` / `JPEG` / `WebP`, độ phân giải `1x` / `2x` / `3x`).
  - Chọn nhiều trang, **Đảo chọn**, hoặc nhập khoảng trang (`1-3, 5`) để tải hàng loạt thành **`.ZIP`**.
  - **Xuất `.PDF` mới** từ các trang/ảnh đã chọn (`jsPDF`).
- **Các tính năng bổ sung:**
  - 🔍 Tìm kiếm chữ trên tất cả các trang/slide/sheet.
  - 📝 Bảng trích xuất văn bản & speaker notes, hỗ trợ Copy nhanh hoặc xuất **`.TXT` / `.MD`**.
  - 🖥️ Chế độ trình chiếu toàn màn hình (phím `←`, `→`, `Esc`) kèm nút **Xoay 90°**.
  - 🌗 Giao diện Sáng / Tối & Song ngữ **VI / EN**.

## Chạy cục bộ (Local)

```bash
python3 -m http.server 8080
```

Sau đó mở `http://localhost:8080` trên trình duyệt.
