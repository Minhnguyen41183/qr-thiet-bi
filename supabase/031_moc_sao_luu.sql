-- Mốc sao lưu gần nhất (Quản trị, Nhập xuất Excel, mục 4)
alter table public.tb_settings add column if not exists last_backup_at timestamptz;
