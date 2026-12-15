# QR thiết bị thi công

Trang web cho thợ quét tem QR dán trên máy: xem tình trạng bảo dưỡng, **báo hỏng** và **ghi giờ máy** ngay tại công trường. Dữ liệu lưu trong Google Sheet của công ty, nối qua Google Apps Script.

- `index.html`: toàn bộ trang web
- `config.js`: **chỉ cần sửa file này**: dán link Apps Script (`.../exec`) vào `SCRIPT_URL`
- `data/demo.json`: dữ liệu mẫu cho chế độ xem thử (có thể xóa sau khi đã nối Google Sheet)

Mã Apps Script và bảng tính **không** để ở đây vì kho này công khai. Xem file HUONG-DAN.md trong gói zip.
