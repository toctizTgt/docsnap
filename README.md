# DocSnap — Xem & Tải Ảnh PDF / PowerPoint Trực Tiếp Trên Web

Ứng dụng web **100% client-side** (chạy hoàn toàn trên trình duyệt, không cần server) cho phép bạn **dán (`Ctrl+V`)**, kéo thả hoặc chọn file **PDF (`.pdf`)** và **PowerPoint (`.pptx`)** để xem nội dung và tải ảnh từng trang về máy.

## Tính năng chính

- **Dán nhanh (`Ctrl+V` / `Cmd+V`) & Kéo thả:** Dán trực tiếp file từ clipboard hoặc kéo thả vào trình duyệt.
- **Hỗ trợ PDF & PowerPoint (`.pptx`):**
  - PDF: Render sắc nét bằng `PDF.js` và trích xuất toàn bộ văn bản từng trang.
  - PPTX: Parse trực tiếp file `.pptx` bằng `JSZip` + XML (hình khối, văn bản, ảnh nhúng, bảng, màu nền, speaker notes).
- **Tùy chọn tải ảnh từng trang:**
  - Tải nhanh 1 trang/slide bất kỳ.
  - Chọn nhiều trang (hoặc nhập khoảng trang `1-3, 5`) và tải hàng loạt thành file **`.ZIP`**.
  - Tùy chọn định dạng **PNG / JPEG / WebP** và độ phân giải **1x / 2x / 3x**.
- **Các tính năng bổ sung:**
  - 🔍 Tìm kiếm chữ trên tất cả các trang/slide.
  - 📝 Bảng trích xuất văn bản & speaker notes, hỗ trợ Copy nhanh hoặc xuất **`.TXT` / `.MD`**.
  - 🖥️ Chế độ trình chiếu toàn màn hình (hỗ trợ phím `←`, `→`, `Esc`).
  - 🌗 Giao diện Sáng / Tối & Song ngữ **VI / EN**.
  - 🧪 Nút **Thử với file mẫu** tạo slide `.pptx` ngay trong trình duyệt.

## Chạy cục bộ (Local)

Vì `app.js` sử dụng ES Modules, hãy chạy qua một static HTTP server:

```bash
python3 -m http.server 8080
```

Sau đó mở `http://localhost:8080` trên trình duyệt.
