-- công trường, dự án phát sinh chi phí sửa chữa (từ file nhập); trống thì tính theo nơi máy đứng ngày đó
alter table public.tb_repairs add column if not exists site text;
