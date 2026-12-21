-- Danh sách dự án, công trường (kể cả dự án chưa có máy) để chọn khi điều chuyển
alter table public.tb_settings add column if not exists sites jsonb;
