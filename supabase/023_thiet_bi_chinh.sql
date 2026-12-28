-- Danh mục thiết bị chính (theo biểu mẫu BM04a): chỉ các máy này hiện ở nhập giờ, nhiên liệu,
-- bảo dưỡng định kỳ và các báo cáo liên quan. Máy khác chỉ theo dõi chi phí sửa chữa.
alter table tb_equipment add column if not exists is_main boolean not null default false;
update tb_equipment set is_main = true where code in (
 '110473','110668','110602','110605','110629','110653','110676','110639','110481','110604',
 '110474','110476','110606','110480','110482','110609','110671','110630','410030','110610',
 '110475','110601','110478','110486','410029','110654','110669','110670','110608','110603',
 '110607','110032','110191','110483','110467','110503',
 '110488','B27-2','B27-3', -- BM04a ghi 110488-1/-2/-3 (Đầm rung B27-1/2/3)
 '110468','110469','110470',
 'SK350-01','SK350-02','89C-054.14','110613'); -- anh MINH bổ sung 28/12
