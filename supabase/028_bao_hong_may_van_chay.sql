-- 028: báo hỏng máy vẫn chạy (trạng thái hd = Hoạt động), ngày bắt đầu dừng máy để web tự tính số ngày dừng
alter table public.tb_repairs drop constraint if exists tb_repairs_status_check;
alter table public.tb_repairs add constraint tb_repairs_status_check check (status = any (array['hd','cho','dang','xong']));
alter table public.tb_repairs add column if not exists stop_date date;
