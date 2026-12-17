# DocSnap

Web app chạy hoàn toàn trên trình duyệt để xem nhanh tài liệu và xuất ảnh từng trang, không cần upload lên server.

## Định dạng hỗ trợ

- PDF (`.pdf`) qua `PDF.js`
- PowerPoint (`.pptx`) đọc trực tiếp bằng `JSZip` (kèm speaker notes)
- Word (`.docx`) qua `Mammoth.js`
- Excel / CSV (`.xlsx`, `.xls`, `.csv`) qua `SheetJS`
- Markdown, text, log (`.md`, `.txt`, `.json`, `.log`)
- Ảnh (`.png`, `.jpg`, `.webp`, `.gif`, `.svg`), hỗ trợ dán ảnh chụp màn hình bằng `Ctrl+V`

## Tính năng

- Kéo thả file hoặc dán trực tiếp từ clipboard (`Ctrl+V` / `Cmd+V`).
- Xuất 1 trang bất kỳ ra PNG, JPEG hoặc WebP (`1x`, `2x`, `3x`).
- Chọn nhiều trang hoặc nhập khoảng trang (ví dụ `1-3, 5`) để tải về file `.zip` hoặc ghép thành file `.pdf` mới.
- Tìm chữ trong tài liệu, copy hoặc xuất text/speaker notes ra `.txt` / `.md`.
- Xem toàn màn hình, xoay trang 90 độ, hỗ trợ giao diện Sáng/Tối và tiếng Việt/Anh.

## Chạy local

```bash
python3 -m http.server 8080
```

Mở `http://localhost:8080` trên trình duyệt.
