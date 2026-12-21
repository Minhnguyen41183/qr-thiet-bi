-- Ngày nghỉ lễ, Tết (máy nghỉ) dùng khi tính ngày đến hạn bảo dưỡng: [{from,to,name}]
alter table public.tb_settings add column if not exists holidays jsonb;
