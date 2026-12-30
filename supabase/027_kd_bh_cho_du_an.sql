-- 027: kiểm định, bảo hiểm hết hạn nhưng chưa cần mua: ghi 'Mua khi có dự án mới', không báo ở dashboard
alter table public.tb_equipment add column if not exists kd_wait boolean not null default false;
alter table public.tb_equipment add column if not exists bh_wait boolean not null default false;
