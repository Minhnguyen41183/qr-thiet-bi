# QR thiết bị thi công

Repo có hai phần:

## 1. Web quản lý thiết bị (`quan-ly/`) — bản mới

Web quản lý khoảng 50 thiết bị thi công hạ tầng và nền móng, dữ liệu lưu trên Supabase (dự án `quan-ly-thiet-bi`).

- **Tổng quan:** cảnh báo quá hạn và sắp đến hạn bảo dưỡng, kiểm định, bảo hiểm; thanh chu kỳ bảo dưỡng của từng máy.
- **Thiết bị:** danh sách, hồ sơ từng máy (mở bằng tem QR), khai báo giờ nhanh ngay trên hồ sơ.
- **Giờ hàng ngày:** nhập số đồng hồ giờ cuối ngày cho cả đội máy, tự tính giờ chạy.
- **Bảo dưỡng:** chu kỳ 250 giờ (gợi ý cấp 250/500/1000/2000), lịch sắp tới, lịch sử, chi phí.
- **Kiểm định, bảo hiểm:** số giấy, ngày hết hạn, cảnh báo trước 30 ngày.
- **Sửa chữa:** phiếu sửa chữa nhiều dòng phụ tùng, tổng chi phí, tra cứu lịch sử thay thế (cách lần thay trước bao nhiêu giờ).
- **Hiệu quả:** giờ chạy, hiệu suất sử dụng, tỷ lệ sẵn sàng, chi phí mỗi giờ máy, theo máy và theo nhóm.
- **Tem QR:** in tem cho từng máy.
- **Excel:** tải file mẫu, nhập dữ liệu cũ (thiết bị, giờ, bảo dưỡng, giấy tờ, sửa chữa), xuất toàn bộ dữ liệu.
- **Người dùng:** người mới tự đăng ký, quản lý duyệt và chọn vai trò (Quản lý hoặc Thợ, lái máy).

Các file:

- `quan-ly/index.html`, `app.js`, `app.css`: trang web, không cần build.
- `quan-ly/config.js`: địa chỉ và khóa công khai (publishable) của Supabase. Khóa này được phép công khai; dữ liệu được bảo vệ bằng đăng nhập và quyền (RLS).
- `quan-ly/vendor/`: thư viện Supabase, đọc ghi Excel (SheetJS) và tạo mã QR, để sẵn trong repo.
- `supabase/schema.sql`: cấu trúc cơ sở dữ liệu. Mọi bảng có tiền tố `tb_` để không đụng tới bảng cũ.

Khi bật GitHub Pages cho repo này, web nằm ở `https://<tài-khoản>.github.io/qr-thiet-bi/quan-ly/`.

## 2. Trang quét QR bản đầu (`index.html`)

Trang cho thợ quét tem QR dán trên máy: xem tình trạng bảo dưỡng, báo hỏng và ghi giờ máy. Dữ liệu lưu trong Google Sheet, nối qua Google Apps Script.

- `index.html`: toàn bộ trang web
- `config.js`: dán link Apps Script (`.../exec`) vào `SCRIPT_URL`
- `data/demo.json`: dữ liệu mẫu cho chế độ xem thử

Mã Apps Script và bảng tính không để ở đây vì kho này công khai. Xem file HUONG-DAN.md trong gói zip.
