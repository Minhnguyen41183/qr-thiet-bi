-- Duyệt chi phí sửa chữa, vật tư kho cho bảo dưỡng, kiểm tra trước ca, thợ vận hành,
-- điều chuyển máy, chi phí theo công trình, nguyên giá máy, khóa sổ
alter table public.tb_repairs add column if not exists approval text not null default 'cho';
alter table public.tb_repairs add column if not exists approved_by text;
alter table public.tb_repairs add column if not exists approved_at timestamptz;
alter table public.tb_repairs add column if not exists approve_note text;
update public.tb_repairs set approval = 'duyet', approved_at = now(), approved_by = 'Dữ liệu cũ' where approved_at is null;

-- chỉ quản lý đổi được trạng thái duyệt
create or replace function public.tb_repair_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.tb_is_manager() then
    if tg_op = 'INSERT' then new.approval := 'cho'; new.approved_by := null; new.approved_at := null; new.approve_note := null;
    else new.approval := 'cho'; new.approved_by := null; new.approved_at := null; end if;
  end if;
  return new;
end $$;
create or replace trigger tb_repair_guard before insert or update on public.tb_repairs for each row execute function public.tb_repair_guard();

alter table public.tb_stock_moves add column if not exists maint_id uuid references public.tb_maintenance(id) on delete cascade;
create index if not exists tb_stock_moves_maint on public.tb_stock_moves (maint_id);

create table if not exists public.tb_checks (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  check_date date not null default current_date,
  ok boolean not null default true,
  failed text[] not null default '{}',
  note text,
  checked_by text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists tb_checks_eq on public.tb_checks (equipment_id, check_date desc);
alter table public.tb_checks enable row level security;
create policy r on public.tb_checks for select to authenticated using (public.tb_is_member());
create policy i on public.tb_checks for insert to authenticated with check (public.tb_is_member());
create policy u on public.tb_checks for update to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
create policy d on public.tb_checks for delete to authenticated using (public.tb_is_manager());

create table if not exists public.tb_operators (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  cert_type text,
  cert_no text,
  issuer text,
  cert_expiry date,
  equipment_id uuid references public.tb_equipment(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.tb_operators enable row level security;
create policy r on public.tb_operators for select to authenticated using (public.tb_is_member());
create policy w on public.tb_operators for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());

create table if not exists public.tb_transfers (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  move_date date not null default current_date,
  from_site text,
  to_site text,
  meter numeric,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.tb_transfers enable row level security;
create policy r on public.tb_transfers for select to authenticated using (public.tb_is_member());
create policy w on public.tb_transfers for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());

alter table public.tb_equipment add column if not exists value numeric;
alter table public.tb_equipment add column if not exists buy_date date;
alter table public.tb_equipment add column if not exists life_years numeric default 10;
alter table public.tb_equipment add column if not exists rate_hour numeric;
alter table public.tb_settings add column if not exists replace_pct numeric default 35;
alter table public.tb_settings add column if not exists lock_before date;

-- giờ máy ghi kèm công trường để phân bổ chi phí theo công trình
alter table public.tb_hour_logs add column if not exists site text;
update public.tb_hour_logs h set site = e.site from public.tb_equipment e where e.id = h.equipment_id and h.site is null;
create or replace function public.tb_log_site() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.site is null then select site into new.site from public.tb_equipment where id = new.equipment_id; end if;
  return new;
end $$;
create or replace trigger tb_log_site before insert on public.tb_hour_logs for each row execute function public.tb_log_site();

-- khóa sổ: không thêm, sửa, xóa số liệu trước ngày khóa
create or replace function public.tb_lock_check() returns trigger language plpgsql security definer set search_path = public as $$
declare lk date; d_new date; d_old date; col text := tg_argv[0];
begin
  select lock_before into lk from public.tb_settings where id = 1;
  if lk is null then return coalesce(new, old); end if;
  if tg_op <> 'DELETE' then d_new := (to_jsonb(new) ->> col)::date; end if;
  if tg_op <> 'INSERT' then d_old := (to_jsonb(old) ->> col)::date; end if;
  if tg_table_name = 'tb_repairs' and tg_op = 'UPDATE'
     and (to_jsonb(new) - array['approval','approved_by','approved_at','approve_note','status','done_date']) = (to_jsonb(old) - array['approval','approved_by','approved_at','approve_note','status','done_date']) then
    return new;
  end if;
  if (d_new is not null and d_new < lk) or (d_old is not null and d_old < lk) then
    raise exception 'Số liệu trước ngày % đã khóa sổ, không sửa được. Quản lý mở khóa ở Quản trị, Người dùng và cài đặt.', to_char(lk, 'DD/MM/YYYY');
  end if;
  return coalesce(new, old);
end $$;
create or replace trigger tb_lock before insert or update or delete on public.tb_hour_logs for each row execute function public.tb_lock_check('log_date');
create or replace trigger tb_lock before insert or update or delete on public.tb_maintenance for each row execute function public.tb_lock_check('done_date');
create or replace trigger tb_lock before insert or update or delete on public.tb_repairs for each row execute function public.tb_lock_check('repair_date');
create or replace trigger tb_lock before insert or update or delete on public.tb_stock_moves for each row execute function public.tb_lock_check('move_date');
