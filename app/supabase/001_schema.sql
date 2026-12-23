-- App "Quản lý Thiết bị" cho nhiều công ty. Chạy trên một dự án Supabase MỚI, không chạy chung với web quan-ly.
-- Mỗi người thuộc đúng một công ty. Mọi dòng dữ liệu có company_id và khóa ngoại kép, nên không thể gắn máy của công ty khác.

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 120),
  warn_before numeric not null default 25 check (warn_before >= 0),  -- báo trước bao nhiêu giờ (hoặc km × 10)
  miss_days int not null default 1 check (miss_days between 1 and 7),  -- thiếu từ mấy ngày trong 7 ngày gần nhất thì cảnh báo
  created_at timestamptz not null default now()
);
create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  phone text,
  role text not null check (role in ('quan_ly', 'tho')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, company_id)
);
create index on public.members (company_id);

-- công ty và vai trò của người đang đăng nhập; tài khoản bị khóa thì không thuộc công ty nào
create function public.my_company() returns uuid language sql stable security definer set search_path = '' as
$$ select company_id from public.members where user_id = auth.uid() and active $$;
create function public.is_manager() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = auth.uid() and active and role = 'quan_ly') $$;

create table public.machines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.my_company() references public.companies(id) on delete cascade,
  code text not null check (length(btrim(code)) between 1 and 40),
  name text not null check (length(btrim(name)) between 1 and 160),
  grp text, site text,
  unit text not null default 'h' check (unit in ('h', 'km')),
  pm_interval numeric not null default 250 check (pm_interval > 0),
  start_meter numeric not null default 0 check (start_meter >= 0),   -- số đồng hồ lúc đưa vào app
  last_pm_meter numeric check (last_pm_meter >= 0),                   -- lần bảo dưỡng gần nhất trước khi dùng app
  fuel_norm numeric check (fuel_norm > 0),                            -- định mức dầu: lít/giờ, xe tính km là lít/100 km
  start_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  active boolean not null default true,
  operator_id uuid,                                                   -- thợ phụ trách nhập số liệu
  foreign key (operator_id, company_id) references public.members (user_id, company_id) on delete set null (operator_id),
  unique (id, company_id)
);
create unique index machines_code on public.machines (company_id, lower(btrim(code)));

create table public.logs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.my_company(),
  machine_id uuid not null,
  log_date date not null,
  meter numeric check (meter >= 0),
  fuel numeric check (fuel >= 0),
  state text not null default 'hoat_dong' check (state in ('hoat_dong', 'cho_viec', 'sua_chua', 'bao_duong')),
  note text check (length(note) <= 1000),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (machine_id, company_id) references public.machines (id, company_id) on delete cascade,
  unique (machine_id, log_date)
);
create index on public.logs (company_id, log_date desc);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.my_company(),
  machine_id uuid not null,
  done_date date not null,
  meter numeric not null check (meter >= 0),
  note text check (length(note) <= 1000),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (machine_id, company_id) references public.machines (id, company_id) on delete cascade
);
create index on public.services (machine_id, done_date desc);
create index on public.services (company_id, done_date desc);

-- thợ không nhập được số đồng hồ chạy lùi hoặc ngày tương lai; quản lý thì được (thay đồng hồ, sửa số cũ)
create function public.check_meter() returns trigger language plpgsql set search_path = '' as $$
declare d date; prev numeric; next numeric;
begin
  if public.is_manager() or auth.uid() is null then return new; end if;
  d := case when tg_table_name = 'logs' then (to_jsonb(new) ->> 'log_date')::date else (to_jsonb(new) ->> 'done_date')::date end;
  if d > (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'Không nhập được cho ngày chưa tới'; end if;
  if new.meter is null then return new; end if;
  select x.meter into prev from (
    select l.log_date dt, l.meter from public.logs l where l.machine_id = new.machine_id and l.meter is not null and l.log_date < d
    union all select s.done_date, s.meter from public.services s where s.machine_id = new.machine_id and s.done_date < d
    union all select m.start_date - 1, m.start_meter from public.machines m where m.id = new.machine_id and m.start_date <= d
  ) x order by x.dt desc, x.meter desc limit 1;
  select x.meter into next from (
    select l.log_date dt, l.meter from public.logs l where l.machine_id = new.machine_id and l.meter is not null and l.log_date > d
    union all select s.done_date, s.meter from public.services s where s.machine_id = new.machine_id and s.done_date > d
  ) x order by x.dt, x.meter limit 1;
  if new.meter < prev then raise exception 'Số đồng hồ % nhỏ hơn lần trước (%). Kiểm tra lại hoặc nhờ quản lý nhập.', new.meter, prev; end if;
  if new.meter > next then raise exception 'Số đồng hồ % lớn hơn số của ngày sau đó (%). Kiểm tra lại hoặc nhờ quản lý nhập.', new.meter, next; end if;
  return new;
end $$;
create trigger check_meter before insert or update on public.logs for each row execute function public.check_meter();
create trigger check_meter before insert or update on public.services for each row execute function public.check_meter();

-- người đăng ký tạo công ty và thành quản lý của công ty đó
create function public.create_company(p_company text, p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'Tài khoản này đã thuộc một công ty'; end if;
  insert into public.companies (name) values (btrim(p_company)) returning id into c;
  insert into public.members (user_id, company_id, full_name, role) values (auth.uid(), c, btrim(p_name), 'quan_ly');
  return c;
end $$;

-- số đồng hồ mới nhất và lần bảo dưỡng gần nhất của từng máy (theo quyền của người xem)
create view public.machine_status with (security_invoker = true) as
select m.id as machine_id, m.company_id, coalesce(c.meter, m.start_meter) as cur_meter, c.dt as cur_date,
       coalesce(s.meter, m.last_pm_meter, m.start_meter) as pm_meter, s.done_date as pm_date
from public.machines m
left join lateral (select x.dt, x.meter from (
    select l.log_date dt, l.meter from public.logs l where l.machine_id = m.id and l.meter is not null
    union all select v.done_date, v.meter from public.services v where v.machine_id = m.id) x
  order by x.dt desc, x.meter desc limit 1) c on true
left join lateral (select v.done_date, v.meter from public.services v where v.machine_id = m.id order by v.done_date desc, v.created_at desc limit 1) s on true;

alter table public.companies enable row level security;
alter table public.members enable row level security;
alter table public.machines enable row level security;
alter table public.logs enable row level security;
alter table public.services enable row level security;

create policy sel on public.companies for select to authenticated using (id = (select public.my_company()));
create policy upd on public.companies for update to authenticated using (id = (select public.my_company()) and (select public.is_manager())) with check (id = (select public.my_company()));
-- thành viên: chỉ xem. Thêm, khóa, đổi mật khẩu đi qua hàm máy chủ "tho"
create policy sel on public.members for select to authenticated using (user_id = (select auth.uid()) or company_id = (select public.my_company()));
create policy sel on public.machines for select to authenticated using (company_id = (select public.my_company()));
create policy ins on public.machines for insert to authenticated with check (company_id = (select public.my_company()) and (select public.is_manager()));
create policy upd on public.machines for update to authenticated using (company_id = (select public.my_company()) and (select public.is_manager())) with check (company_id = (select public.my_company()));
create policy del on public.machines for delete to authenticated using (company_id = (select public.my_company()) and (select public.is_manager()));
do $$ declare t text; begin
  foreach t in array array['logs', 'services'] loop
    execute format('create policy sel on public.%I for select to authenticated using (company_id = (select public.my_company()))', t);
    execute format('create policy ins on public.%I for insert to authenticated with check (company_id = (select public.my_company()) and created_by = (select auth.uid()))', t);
    -- thợ chỉ sửa được dòng do mình nhập; người sửa được ghi lại
    execute format('create policy upd on public.%I for update to authenticated using (company_id = (select public.my_company()) and ((select public.is_manager()) or created_by = (select auth.uid()))) with check (company_id = (select public.my_company()) and created_by = (select auth.uid()))', t);
    execute format('create policy del on public.%I for delete to authenticated using (company_id = (select public.my_company()) and ((select public.is_manager()) or created_by = (select auth.uid())))', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.companies, public.members, public.machine_status to authenticated;
grant update (name, warn_before, miss_days) on public.companies to authenticated;
grant select, insert, update, delete on public.machines, public.logs, public.services to authenticated;
grant all on all tables in schema public to service_role;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_company(), public.is_manager(), public.create_company(text, text) to authenticated;
