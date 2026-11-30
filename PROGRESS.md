# PROGRESS — DocuCraft

## Thông tin khởi tạo
- **Ngày giờ:** 2026-11-30 18:46 (+07:00)
- **Tech stack:**
  - Frontend: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Lucide Icons (`frontend/`)
  - Backend: Python FastAPI + Uvicorn (`backend/`, `.venv`) với `pdf2docx`, `pymupdf`, `pypdf`, `python-docx`, `docxcompose`, `pywin32`
- **Lệnh chạy local server:** `powershell -ExecutionPolicy Bypass -File .\start.ps1`
- **URL local:** `http://localhost:5173` (Backend API: `http://127.0.0.1:8000`)
- **Nhánh Git làm việc:** `ai-auto-improve`
- **Mã commit mốc an toàn:** `3a5d9cc` (`chore: initial backup`)

## Nhật ký các vòng Auto-Improve
- **Vòng 1 (2026-11-30):**
  - Tạo bộ file test mẫu trong `_test_fixtures/` (`sample-1.pdf`, `sample-2.pdf`, `sample-vn.docx`, `corrupt.pdf`, `wrong-type.txt`).
  - Kiểm thử thực tế toàn bộ 5 công cụ trên Desktop (`1440x900`) và Mobile (`390x844`): tất cả công cụ đều xử lý và tải file đầu ra hợp lệ (> 0 byte, 0 lỗi Console).
  - Đã vá & xác minh 4/4 lỗi: ẩn đường dẫn server & trả HTTP 400 thân thiện khi gặp `corrupt.pdf` (`documents.py`), chặn sai định dạng `.pdf` ở client (`PdfToWordPanel.tsx`), xếp dọc input tìm/thay thế và chống xuống dòng nút trên Mobile (`WordStudioPanel.tsx`), thu gọn sidebar thành thanh cuộn ngang trên Mobile (`App.tsx`).
- **Vòng 2 (2026-11-30):**
  - Kiểm thử edge cases cho PDF Merge (`/api/merge`) và PDF Split (`/api/split`) với `corrupt.pdf` và phạm vi trang không hợp lệ (`999-1000`).
  - Phát hiện `/api/merge` và `/api/split` trả `HTTP 500` kèm lỗi tiếng Anh thô từ `pypdf` khi gặp `corrupt.pdf`.
- **Vòng 3 (2026-11-30):**
  - Kiểm thử edge cases cho Page Composer (`/api/files/inspect`, `/api/compose`) và Word Studio (`/api/word/to-pdf`, `/api/word/inspect-text`) với `corrupt.pdf` và `wrong-type.txt`.
  - Phát hiện `/api/files/inspect` trả `HTTP 500` và làm lộ đường dẫn tuyệt đối trên server khi gặp `corrupt.pdf`.
- **Vòng 4 (2026-11-30):**
  - Kiểm tra hồi quy luồng ghép file hợp lệ (`sample-1.pdf` + `sample-2.pdf` -> `HTTP 200`) và kiểm tra xử lý lỗi định dạng Word (`wrong-type.txt` -> `HTTP 400` tiếng Việt).
- **Vòng 5 (2026-11-30):**
  - Vá lỗi trong `backend/app/routers/documents.py` cho `/files/inspect`, `/merge`, `/split`: ẩn đường dẫn server và trả `HTTP 400` với thông báo tiếng Việt thân thiện.
- **Vòng 6 (2026-11-30):**
  - Cập nhật `BUGS.md` và `PROGRESS.md` hoàn tất đợt 5 vòng mới.
