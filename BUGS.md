# BUGS — DocuCraft

## Crash / Console & Network Errors

- [x] [Medium] [PDF → Word] Upload `corrupt.pdf` trả về `HTTP 500` và làm lộ đường dẫn tuyệt đối trên server (`D:\Projects\DocuCraft\backend\storage\uploads\..._corrupt.pdf`) kèm thông báo lỗi tiếng Anh thô từ PyMuPDF (`POST /api/pdf/to-word`).
- [x] [Medium] [Files Inspect / Merge / Split] Upload `corrupt.pdf` trả về `HTTP 500` và làm lộ đường dẫn tuyệt đối trên server (`/api/files/inspect`) hoặc thông báo lỗi tiếng Anh thô từ pypdf (`/api/merge`, `/api/split`). Đã vá trả về `HTTP 400` với thông báo tiếng Việt thân thiện trong `backend/app/routers/documents.py`.

## Lỗi chức năng & Luồng nghiệp vụ

- [x] [Low] [PDF → Word] Chưa kiểm tra định dạng file ở phía client trước khi upload `wrong-type.txt`, vẫn gửi request `POST /api/pdf/to-word` lên server rồi mới nhận `HTTP 400`.
- [x] [Low] [Ghép tài liệu / MergePanel] Chưa kiểm tra định dạng `.pdf`/`.docx` ở phía client khi kéo thả hoặc chọn file `wrong-type.txt`, vẫn cho phép thêm vào danh sách và gửi request lên server. (Đã vá tập trung tại `FileDropzone.tsx`)
- [x] [Low] [Tách tài liệu / SplitPanel] Chưa kiểm tra định dạng `.pdf`/`.docx` ở phía client khi kéo thả hoặc chọn file `wrong-type.txt`. (Đã vá tập trung tại `FileDropzone.tsx`)
- [x] [Low] [Sắp xếp trang / PageComposerPanel] Chưa kiểm tra định dạng `.pdf`/`.docx` ở phía client khi kéo thả `wrong-type.txt`, vẫn gửi request `/api/files/inspect` lên server. (Đã vá tập trung tại `FileDropzone.tsx`)

## Lỗi giao diện & Responsive (Mobile/Desktop)

- [x] [Low] [Word Studio → Tìm & Thay thế hàng loạt] Trên Mobile (`390x844`), 2 ô input `"Từ cần tìm..."` và `"Thay bằng..."` nằm cùng 1 hàng nên bị cắt chữ placeholder; tiêu đề `"Danh sách cặp từ thay thế"` và nút `"+ Thêm dòng"` bị xuống 2 dòng.
- [x] [Low] [Toàn trang / Mobile 390x844] Sidebar cao ~470px xếp chồng phía trên nội dung chính, đẩy vùng thao tác xuống dưới (`y = 518px`).

## [!] Lỗi bị kẹt (Cần người kiểm tra)
