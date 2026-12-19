-- Danh mục công việc bảo dưỡng theo cấp giờ, theo loại máy.
-- grp_key: 'chung' (động cơ diesel, mọi máy), 'đào', 'lu', 'khoan', 'cẩu' (so khớp với nhóm máy).
-- Một việc có chu kỳ interval_h; phiếu bảo dưỡng cấp L tự chọn các việc đến hạn.
create table if not exists public.tb_pm_tasks (
  id uuid primary key default gen_random_uuid(),
  grp_key text not null default 'chung',
  interval_h int not null,
  sort int not null default 0,
  task text not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.tb_pm_tasks enable row level security;
create policy r on public.tb_pm_tasks for select to authenticated using (public.tb_is_member());
create policy w on public.tb_pm_tasks for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());

alter table public.tb_maintenance add column if not exists done_tasks uuid[] not null default '{}';

-- Giờ đồng hồ lần bảo dưỡng gần nhất theo từng cấp, để biết lần tới là cấp nào
create or replace view public.tb_v_status with (security_invoker = on) as
select e.id as equipment_id,
  greatest(coalesce(l.meter, 0), e.meter0, coalesce(m.max_meter, 0)) as cur_meter,
  l.log_date as last_meter_date,
  (select max(log_date) from public.tb_hour_logs h where h.equipment_id = e.id) as last_log_date,
  coalesce(m.max_meter, e.pm0, e.meter0) as last_pm_meter,
  m.last_date as last_pm_date,
  a.avg_per_day,
  kd.expiry_date as kd_expiry, kd.number as kd_number,
  bh.expiry_date as bh_expiry, bh.number as bh_number,
  m.last_500, m.last_1000, m.last_2000
from public.tb_equipment e
left join lateral (select meter, log_date from public.tb_hour_logs h
  where h.equipment_id = e.id and h.meter > 0 order by log_date desc limit 1) l on true
left join lateral (select max(meter) as max_meter, max(done_date) as last_date,
    max(meter) filter (where level >= 500) as last_500,
    max(meter) filter (where level >= 1000) as last_1000,
    max(meter) filter (where level >= 2000) as last_2000
  from public.tb_maintenance x where x.equipment_id = e.id) m on true
left join lateral (select case when max(log_date) > min(log_date)
    then (max(meter) - min(meter)) / (max(log_date) - min(log_date)) end as avg_per_day
  from public.tb_hour_logs h where h.equipment_id = e.id and h.meter > 0
    and h.log_date >= current_date - 30) a on true
left join lateral (select expiry_date, number from public.tb_certificates c
  where c.equipment_id = e.id and c.kind = 'KD' order by expiry_date desc limit 1) kd on true
left join lateral (select expiry_date, number from public.tb_certificates c
  where c.equipment_id = e.id and c.kind = 'BH' order by expiry_date desc limit 1) bh on true;
grant select on public.tb_v_status to authenticated;

-- Danh mục mặc định, tổng hợp từ sổ tay vận hành bảo dưỡng của Komatsu (PC-8), Caterpillar (336),
-- Sakai (SV/SW), Bauer (BG) và cẩu bánh xích Kobelco, Hitachi Sumitomo. Quản lý sửa được trên web.
insert into public.tb_pm_tasks (grp_key, interval_h, sort, task, note)
select * from (values
 ('chung',250,1,'Thay dầu động cơ và lọc dầu động cơ','Komatsu PC-8: 500 h, Cat đời mới: 1000 h. Rút về 250 h khi dầu DO lưu huỳnh cao, bụi nhiều'),
 ('chung',250,2,'Vệ sinh lọc gió ngoài, kiểm tra chỉ báo tắc lọc gió','Thay lọc khi đã vệ sinh 6 lần hoặc 1 năm'),
 ('chung',250,3,'Xả nước, cặn ở bình nhiên liệu và cốc lọc tách nước',null),
 ('chung',250,4,'Kiểm tra độ căng, vết nứt dây curoa quạt và máy nén điều hòa',null),
 ('chung',250,5,'Kiểm tra mức dung dịch, cọc ắc quy; bôi mỡ cọc',null),
 ('chung',250,6,'Thổi sạch két nước, két làm mát dầu, két làm mát khí nạp',null),
 ('chung',250,7,'Kiểm tra rò rỉ dầu, nước, nhiên liệu; siết bu lông, kẹp ống lỏng',null),
 ('chung',500,10,'Thay lọc nhiên liệu sơ cấp (lọc tách nước)','Komatsu PC-8: 500 h'),
 ('chung',500,11,'Vệ sinh lọc gió điều hòa cabin (lọc trong, lọc ngoài)',null),
 ('chung',1000,20,'Thay lọc nhiên liệu chính (lọc tinh)','Komatsu, Cat: 1000 h'),
 ('chung',1000,21,'Thay lõi lọc gió trong (lọc an toàn)','Hoặc mỗi năm'),
 ('chung',1000,22,'Kiểm tra ống nạp turbo, kẹp ống, cổ hút gió',null),
 ('chung',2000,30,'Kiểm tra, chỉnh khe hở xupap','Komatsu: 2000 h'),
 ('chung',2000,31,'Kiểm tra máy phát điện, củ đề','Komatsu: 2000 h'),
 ('chung',4000,40,'Thay nước làm mát động cơ (súc rửa hệ thống)','Hoặc 2 năm. Cat ELC: 6000 h'),
 ('chung',4000,41,'Kiểm tra bơm nước, giảm chấn trục khuỷu','Komatsu: 4000 h'),

 ('đào',250,1,'Bơm mỡ vòng bi mâm quay toa','Komatsu: 250 h'),
 ('đào',250,2,'Kiểm tra mức dầu hộp giảm tốc di chuyển (hai bên)','Komatsu: 250 h'),
 ('đào',250,3,'Kiểm tra độ căng xích, mòn con lăn, bánh sao, guốc xích',null),
 ('đào',250,4,'Kiểm tra mòn răng gầu, chốt gầu, bạc chốt cần và tay gầu',null),
 ('đào',500,10,'Kiểm tra mức dầu hộp giảm tốc quay toa','Komatsu: 500 h'),
 ('đào',500,11,'Kiểm tra mức mỡ khoang bánh răng mâm quay, bổ sung','Komatsu: 500 h'),
 ('đào',500,12,'Thay lọc thông hơi thùng dầu thủy lực','Komatsu: 500 h'),
 ('đào',1000,20,'Thay lọc hồi dầu thủy lực','Komatsu: 1000 h. Cat 336: 3000 h'),
 ('đào',1000,21,'Thay dầu hộp giảm tốc quay toa','Komatsu, Cat: 1000 h'),
 ('đào',1000,22,'Kiểm tra mức dầu bộ giảm chấn (damper) bơm thủy lực','Komatsu: 1000 h'),
 ('đào',1000,23,'Đo áp suất hệ thống thủy lực, tốc độ các động tác',null),
 ('đào',2000,30,'Thay dầu hộp giảm tốc di chuyển (hai bên)','Komatsu: 2000 h'),
 ('đào',2000,31,'Vệ sinh lưới lọc hút thùng dầu thủy lực','Komatsu: 2000 h'),
 ('đào',2000,32,'Thay lọc dầu điều khiển (pilot)',null),
 ('đào',5000,40,'Thay dầu thủy lực','Komatsu: 5000 h với dầu chính hãng. Nên lấy mẫu phân tích dầu mỗi 500 h'),

 ('lu',250,1,'Kiểm tra mức dầu bộ rung (quả lu) và rò rỉ','Sakai: 250 h'),
 ('lu',250,2,'Bơm mỡ khớp lái, khớp xoay giữa, xi lanh lái','Sakai: 50 h, gộp vào đây nếu chưa bơm hằng tuần'),
 ('lu',250,3,'Kiểm tra cao su giảm chấn quả lu (nứt, bong)',null),
 ('lu',250,4,'Kiểm tra lốp, áp suất lốp, bu lông bánh xe',null),
 ('lu',250,5,'Kiểm tra, chỉnh dao cạo quả lu',null),
 ('lu',500,10,'Thay lọc dầu thủy lực (lọc đường ống)','Sakai: 500 h'),
 ('lu',500,11,'Kiểm tra phanh và mô tơ di chuyển','Sakai: 500 h'),
 ('lu',500,12,'Siết bu lông cơ cấu điều khiển, bu lông cao su giảm chấn','Sakai: 500 h'),
 ('lu',1000,20,'Thay dầu bộ rung (xả, súc rửa, nạp mới)','Sakai: 1000 h'),
 ('lu',1000,21,'Thay dầu giảm tốc di chuyển, dầu cầu sau và vi sai','Sakai: 1000 h'),
 ('lu',1000,22,'Thay dầu thủy lực','Sakai: 1000 h. Dynapac: 2000 h'),
 ('lu',2000,30,'Kiểm tra vòng bi quả lu, khớp nối bơm, độ rơ khớp xoay',null),

 ('khoan',250,1,'Bơm mỡ đầu khoan (rotary), con trượt dẫn hướng, puli đỉnh tháp','Bauer BG'),
 ('khoan',250,2,'Kiểm tra mức dầu hộp số đầu khoan',null),
 ('khoan',250,3,'Kiểm tra cáp tời chính, tời phụ: đứt sợi, mòn, bẹp, gỉ; đầu cáp','Theo tiêu chí loại bỏ cáp ISO 4309'),
 ('khoan',250,4,'Kiểm tra mức dầu hộp giảm tốc tời chính, tời phụ',null),
 ('khoan',250,5,'Kiểm tra cần kelly: khóa, then, lò xo và vòng giảm chấn',null),
 ('khoan',250,6,'Kiểm tra mòn răng, đáy gầu khoan, mũi khoan, ống vách',null),
 ('khoan',250,7,'Bơm mỡ vòng bi mâm quay; kiểm tra xích, con lăn',null),
 ('khoan',500,10,'Kiểm tra kỹ khóa và rãnh khóa cần kelly (cần khóa)','Cần khóa mỏi nhanh: kiểm tra 400 đến 600 h'),
 ('khoan',500,11,'Kiểm tra mòn tấm trượt dẫn hướng trên tháp, chỉnh khe hở',null),
 ('khoan',500,12,'Kiểm tra phanh tời, khóa trống tời',null),
 ('khoan',500,13,'Kiểm tra thiết bị an toàn: giới hạn hành trình, nghiêng tháp, công tắc dừng khẩn',null),
 ('khoan',1000,20,'Thay dầu hộp số đầu khoan','Bauer: 1000 h hoặc mỗi năm'),
 ('khoan',1000,21,'Thay dầu hộp giảm tốc tời chính, tời phụ',null),
 ('khoan',1000,22,'Kiểm tra then, khớp dẫn động đầu khoan; siết bu lông đầu khoan',null),
 ('khoan',1000,23,'Thay lọc hồi và lọc rò dầu thủy lực',null),
 ('khoan',2000,30,'Thay dầu hộp giảm tốc quay toa và di chuyển',null),
 ('khoan',2000,31,'Thay dầu thủy lực (hoặc theo kết quả phân tích dầu)',null),
 ('khoan',2000,32,'Kiểm tra kết cấu tháp, chốt, mối hàn; kiểm tra không phá hủy nếu nghi nứt',null),

 ('cẩu',250,1,'Kiểm tra cáp nâng chính, cáp phụ, cáp nâng cần: đứt sợi, mòn, bẹp, gỉ','Theo tiêu chí loại bỏ cáp ISO 4309'),
 ('cẩu',250,2,'Bơm mỡ puli đầu cần, puli móc, chốt chân cần, ổ mâm quay',null),
 ('cẩu',250,3,'Kiểm tra mức dầu hộp giảm tốc tời',null),
 ('cẩu',250,4,'Kiểm tra phanh tời, khóa trống tời',null),
 ('cẩu',250,5,'Kiểm tra bộ hạn chế tải (LMI), giới hạn chiều cao móc, chống lật cần, góc cần',null),
 ('cẩu',250,6,'Kiểm tra móc cẩu, chốt hãm móc, ổ quay móc',null),
 ('cẩu',500,10,'Kiểm tra mức dầu hộp giảm tốc quay toa và di chuyển',null),
 ('cẩu',500,11,'Kiểm tra độ căng xích, con lăn, bánh dẫn hướng',null),
 ('cẩu',500,12,'Vệ sinh và bôi dầu, mỡ cáp',null),
 ('cẩu',1000,20,'Thay dầu hộp giảm tốc tời',null),
 ('cẩu',1000,21,'Thay dầu hộp giảm tốc quay toa',null),
 ('cẩu',1000,22,'Thay lọc dầu thủy lực',null),
 ('cẩu',1000,23,'Kiểm tra mòn bánh răng mâm quay; siết bu lông mâm quay theo lực siết của hãng',null),
 ('cẩu',2000,30,'Thay dầu hộp giảm tốc di chuyển',null),
 ('cẩu',2000,31,'Thay dầu thủy lực (hoặc theo kết quả phân tích dầu)',null),
 ('cẩu',2000,32,'Kiểm tra kết cấu cần, đoạn cần, giằng, chốt: vết nứt, cong vênh',null)
) v(grp_key, interval_h, sort, task, note)
where not exists (select 1 from public.tb_pm_tasks);

-- Bổ sung: lọc theo hãng (Sany, XCMG, LiuGong khác Komatsu ở dầu thủy lực, lọc hồi, dầu di chuyển)
alter table public.tb_pm_tasks add column if not exists brands text;
-- (dữ liệu hãng được cập nhật trực tiếp trên Supabase ngày 19/12/2026, xem lịch sử migration tb_pm_tasks_brands)
