-- Ghi chú kiểm định / bảo hiểm (vd "Xe bãi không kiểm định được", "Đăng ký khi có dự án") và đơn vị chủ quản (FCIC, FCN, FC Invest)
alter table public.tb_equipment add column if not exists kd_note text, add column if not exists bh_note text, add column if not exists owner_unit text;
