-- Cơ sở dữ liệu web Quản lý thiết bị thi công (Supabase / Postgres).
-- Mọi bảng, hàm đều có tiền tố tb_ để không đụng tới các bảng cũ trong cùng dự án.
-- Chạy một lần trong Supabase > SQL Editor (đã chạy sẵn trên dự án quan-ly-thiet-bi).

-- ========== Người dùng và phân quyền ==========
-- role: quan_ly (toàn quyền), tho (nhập giờ, ghi bảo dưỡng, sửa chữa), cho_duyet (mới đăng ký, chưa xem được gì)
create table if not exists public.tb_members (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'cho_duyet' check (role in ('quan_ly','tho','cho_duyet')),
  created_at timestamptz not null default now()
);

create or replace function public.tb_my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.tb_members where id = auth.uid()
$$;
create or replace function public.tb_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.tb_my_role() in ('quan_ly','tho'), false)
$$;
create or replace function public.tb_is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.tb_my_role() = 'quan_ly', false)
$$;

-- Người đăng ký đầu tiên tự thành quản lý; những người sau chờ quản lý duyệt.
create or replace function public.tb_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.tb_members (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when exists (select 1 from public.tb_members) then 'cho_duyet' else 'quan_ly' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists tb_on_auth_user_created on auth.users;
create trigger tb_on_auth_user_created after insert on auth.users
  for each row execute function public.tb_handle_new_user();

-- ========== Dữ liệu thiết bị ==========
create table if not exists public.tb_equipment (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  grp text,                 -- nhóm máy: Máy lu rung, Máy đào bánh xích...
  brand text, model text, serial text, year int,
  site text,                -- công trường
  operator text,            -- người vận hành
  status text not null default 'Hoạt động',
  meter0 numeric not null default 0,   -- giờ đồng hồ lúc đưa vào hệ thống
  pm0 numeric,                         -- giờ đồng hồ lần bảo dưỡng gần nhất trước khi dùng hệ thống
  pm_interval int not null default 250,
  need_kd boolean not null default true,
  need_bh boolean not null default true,
  note text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- Khai báo giờ hàng ngày: số đồng hồ giờ cuối ngày + tình trạng (L làm việc, C chờ việc, H hỏng, B bảo dưỡng)
create table if not exists public.tb_hour_logs (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  log_date date not null,
  meter numeric,
  state text not null default 'L' check (state in ('L','C','H','B')),
  note text,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (equipment_id, log_date)
);
create index if not exists tb_hour_logs_date on public.tb_hour_logs (log_date);

create table if not exists public.tb_maintenance (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  done_date date not null,
  meter numeric not null,       -- giờ đồng hồ lúc bảo dưỡng
  level int not null default 250,  -- cấp bảo dưỡng 250/500/1000/2000
  items text, cost numeric not null default 0, done_by text, note text,
  import_key text unique,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists tb_maintenance_eq on public.tb_maintenance (equipment_id, done_date);

create table if not exists public.tb_certificates (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  kind text not null check (kind in ('KD','BH')),   -- KD kiểm định, BH bảo hiểm
  number text, issuer text, issue_date date, expiry_date date not null,
  cost numeric not null default 0, note text,
  import_key text unique,
  created_at timestamptz not null default now()
);
create index if not exists tb_certificates_eq on public.tb_certificates (equipment_id, kind, expiry_date);

create table if not exists public.tb_repairs (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  repair_date date not null,
  meter numeric,
  title text not null,
  workshop text,
  down_days numeric not null default 0,
  labor_cost numeric not null default 0,
  note text,
  import_key text unique,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists tb_repairs_eq on public.tb_repairs (equipment_id, repair_date);

create table if not exists public.tb_repair_items (
  id uuid primary key default gen_random_uuid(),
  repair_id uuid not null references public.tb_repairs(id) on delete cascade,
  part_name text not null, part_code text,
  qty numeric not null default 1, unit text, unit_price numeric not null default 0
);
create index if not exists tb_repair_items_r on public.tb_repair_items (repair_id);

create table if not exists public.tb_settings (
  id int primary key default 1 check (id = 1),
  warn_hours int not null default 25,    -- cảnh báo bảo dưỡng khi còn dưới N giờ
  warn_days int not null default 30,     -- cảnh báo kiểm định, bảo hiểm trước N ngày
  std_hours numeric not null default 8,  -- giờ làm việc chuẩn một ngày
  work_days numeric not null default 26, -- ngày làm việc chuẩn một tháng
  company text not null default 'Thiết bị thi công'
);
insert into public.tb_settings (id) values (1) on conflict do nothing;

-- ========== Quyền truy cập (RLS) ==========
alter table public.tb_members enable row level security;
alter table public.tb_equipment enable row level security;
alter table public.tb_hour_logs enable row level security;
alter table public.tb_maintenance enable row level security;
alter table public.tb_certificates enable row level security;
alter table public.tb_repairs enable row level security;
alter table public.tb_repair_items enable row level security;
alter table public.tb_settings enable row level security;

drop policy if exists p_sel on public.tb_members;
create policy p_sel on public.tb_members for select to authenticated using (id = auth.uid() or public.tb_is_manager());
drop policy if exists p_upd on public.tb_members;
create policy p_upd on public.tb_members for update to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
drop policy if exists p_del on public.tb_members;
create policy p_del on public.tb_members for delete to authenticated using (public.tb_is_manager() and id <> auth.uid());

do $$
declare t text;
begin
  -- mọi thành viên xem; chỉ quản lý thêm, sửa, xóa
  foreach t in array array['tb_equipment','tb_certificates','tb_settings'] loop
    execute format('drop policy if exists r on public.%I', t);
    execute format('create policy r on public.%I for select to authenticated using (public.tb_is_member())', t);
    execute format('drop policy if exists w on public.%I', t);
    execute format('create policy w on public.%I for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager())', t);
  end loop;
  -- mọi thành viên xem, thêm, sửa; chỉ quản lý xóa
  foreach t in array array['tb_hour_logs','tb_maintenance','tb_repairs','tb_repair_items'] loop
    execute format('drop policy if exists r on public.%I', t);
    execute format('create policy r on public.%I for select to authenticated using (public.tb_is_member())', t);
    execute format('drop policy if exists i on public.%I', t);
    execute format('create policy i on public.%I for insert to authenticated with check (public.tb_is_member())', t);
    execute format('drop policy if exists u on public.%I', t);
    execute format('create policy u on public.%I for update to authenticated using (public.tb_is_member()) with check (public.tb_is_member())', t);
    execute format('drop policy if exists d on public.%I', t);
    execute format('create policy d on public.%I for delete to authenticated using (public.tb_is_manager())', t);
  end loop;
end $$;

-- ========== Tính toán ==========
-- Tình trạng từng máy: đồng hồ hiện tại, lần bảo dưỡng gần nhất, giờ chạy TB/ngày, hạn kiểm định, bảo hiểm
create or replace view public.tb_v_status with (security_invoker = on) as
select e.id as equipment_id,
  greatest(coalesce(l.meter, 0), e.meter0, coalesce(m.max_meter, 0)) as cur_meter,
  l.log_date as last_meter_date,
  (select max(log_date) from public.tb_hour_logs h where h.equipment_id = e.id) as last_log_date,
  coalesce(m.max_meter, e.pm0, e.meter0) as last_pm_meter,
  m.last_date as last_pm_date,
  a.avg_per_day,
  kd.expiry_date as kd_expiry, kd.number as kd_number,
  bh.expiry_date as bh_expiry, bh.number as bh_number
from public.tb_equipment e
left join lateral (select meter, log_date from public.tb_hour_logs h
  where h.equipment_id = e.id and h.meter > 0 order by log_date desc limit 1) l on true
left join lateral (select max(meter) as max_meter, max(done_date) as last_date
  from public.tb_maintenance x where x.equipment_id = e.id) m on true
left join lateral (select case when max(log_date) > min(log_date)
    then (max(meter) - min(meter)) / (max(log_date) - min(log_date)) end as avg_per_day
  from public.tb_hour_logs h where h.equipment_id = e.id and h.meter > 0
    and h.log_date >= current_date - 30) a on true
left join lateral (select expiry_date, number from public.tb_certificates c
  where c.equipment_id = e.id and c.kind = 'KD' order by expiry_date desc limit 1) kd on true
left join lateral (select expiry_date, number from public.tb_certificates c
  where c.equipment_id = e.id and c.kind = 'BH' order by expiry_date desc limit 1) bh on true;

-- Bảng khai báo giờ của một ngày: lần đồng hồ trước đó và số đã nhập trong ngày
create or replace function public.tb_day_sheet(p_date date)
returns table (equipment_id uuid, prev_date date, prev_meter numeric, meter numeric, state text, note text)
language sql stable security invoker set search_path = public as $$
  select e.id, p.log_date, p.meter, c.meter, c.state, c.note
  from public.tb_equipment e
  left join lateral (select log_date, meter from public.tb_hour_logs h
    where h.equipment_id = e.id and h.log_date < p_date and h.meter > 0
    order by log_date desc limit 1) p on true
  left join public.tb_hour_logs c on c.equipment_id = e.id and c.log_date = p_date
$$;

-- Hiệu quả thiết bị trong một khoảng thời gian
create or replace function public.tb_efficiency(p_from date, p_to date)
returns table (equipment_id uuid, hours numeric, logged_days int, down_days numeric,
               repair_cost numeric, maint_cost numeric, repair_count int)
language sql stable security invoker set search_path = public as $$
  select e.id,
    greatest(0, coalesce(t.m_end - coalesce(t.m_before, t.m_first), 0)),
    coalesce(t.n, 0),
    greatest(coalesce(t.h_days, 0), coalesce(r.down, 0)),
    coalesce(r.cost, 0), coalesce(mt.cost, 0), coalesce(r.n, 0)
  from public.tb_equipment e
  left join lateral (
    select
      (select meter from public.tb_hour_logs h where h.equipment_id = e.id and h.meter > 0
         and h.log_date < p_from order by log_date desc limit 1) m_before,
      (select meter from public.tb_hour_logs h where h.equipment_id = e.id and h.meter > 0
         and h.log_date between p_from and p_to order by log_date asc limit 1) m_first,
      (select meter from public.tb_hour_logs h where h.equipment_id = e.id and h.meter > 0
         and h.log_date between p_from and p_to order by log_date desc limit 1) m_end,
      (select count(*) from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to)::int n,
      (select count(*) from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to and h.state = 'H') h_days
  ) t on true
  left join lateral (
    select sum(x.labor_cost + coalesce((select sum(i.qty * i.unit_price) from public.tb_repair_items i
             where i.repair_id = x.id), 0)) cost,
           sum(x.down_days) down, count(*)::int n
    from public.tb_repairs x where x.equipment_id = e.id and x.repair_date between p_from and p_to
  ) r on true
  left join lateral (
    select sum(cost) cost from public.tb_maintenance x
    where x.equipment_id = e.id and x.done_date between p_from and p_to
  ) mt on true
$$;

-- Giờ chạy theo tháng của một máy (12 tháng gần nhất)
create or replace function public.tb_monthly_hours(p_equipment uuid, p_months int default 12)
returns table (month date, hours numeric)
language sql stable security invoker set search_path = public as $$
  with months as (
    select generate_series(date_trunc('month', current_date) - make_interval(months => p_months - 1),
                           date_trunc('month', current_date), interval '1 month')::date m
  )
  select m, greatest(0, coalesce(
      (select meter from public.tb_hour_logs h where h.equipment_id = p_equipment and h.meter > 0
        and h.log_date < (m + interval '1 month')::date order by log_date desc limit 1)
    - coalesce(
      (select meter from public.tb_hour_logs h where h.equipment_id = p_equipment and h.meter > 0
        and h.log_date < m order by log_date desc limit 1),
      (select meter from public.tb_hour_logs h where h.equipment_id = p_equipment and h.meter > 0
        and h.log_date >= m order by log_date asc limit 1)), 0))
  from months order by m
$$;

grant select on public.tb_v_status to authenticated;
grant execute on function public.tb_day_sheet(date), public.tb_efficiency(date, date),
  public.tb_monthly_hours(uuid, int) to authenticated;
revoke execute on function public.tb_day_sheet(date), public.tb_efficiency(date, date),
  public.tb_monthly_hours(uuid, int) from public, anon;

-- Tài khoản đã có từ trước: đưa vào danh sách chờ duyệt (quản lý duyệt trong trang Người dùng).
insert into public.tb_members (id, email, full_name, role)
select id, email, coalesce(raw_user_meta_data->>'full_name', ''), 'cho_duyet' from auth.users
on conflict (id) do nothing;
