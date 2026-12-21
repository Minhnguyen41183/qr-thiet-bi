-- Các cặp tên Quản lý đã xác nhận là hai dự án khác nhau (không gợi ý gộp nữa)
alter table public.tb_projects add column if not exists not_same text[] not null default '{}';
update public.tb_projects set not_same = array['Đồng Văn 3 - HT','Đồng Văn 3 - SN'] where name = 'Đồng Văn 3';
