-- Danh mục dự án, công trường, kho, xưởng dùng chung và khóa (thay danh sách tb_settings.sites của bản 016).
-- Mọi ô "dự án" trên web chỉ chọn từ danh mục này. Chỉ Quản lý thêm, sửa tên, kết thúc, mở lại, gộp.
-- Dữ liệu cũ giữ nguyên chữ (cột site vẫn là text); danh mục được lấy từ các tên đang có, không tự gộp tên lệch nhau.

create table if not exists public.tb_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  kind text not null default 'du_an' check (kind in ('du_an','kho','xuong','khac')),
  company_id uuid references public.tb_companies(id),
  active boolean not null default true,
  closed_at date,
  merged_into text,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists tb_projects_name on public.tb_projects (lower(btrim(name)));
alter table public.tb_projects enable row level security;
drop policy if exists r on public.tb_projects;
drop policy if exists w on public.tb_projects;
create policy r on public.tb_projects for select to authenticated using (public.tb_is_member());
create policy w on public.tb_projects for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());

-- Nạp các tên đang có. Đang dùng (máy đang đứng, kế hoạch chuyển, giờ máy 90 ngày, KH BD kỳ mới nhất) thì để "đang hoạt động";
-- tên chỉ còn trong lịch sử thì để "đã kết thúc" (vẫn mở lại được, dữ liệu cũ không đổi).
with src as (
  select btrim(site) n from public.tb_equipment where coalesce(btrim(site),'') <> ''
  union all select btrim(to_site) from public.tb_transfers where coalesce(btrim(to_site),'') <> ''
  union all select btrim(from_site) from public.tb_transfers where coalesce(btrim(from_site),'') <> ''
  union all select btrim(site) from public.tb_hour_logs where coalesce(btrim(site),'') <> ''
  union all select btrim(site) from public.tb_repairs where coalesce(btrim(site),'') <> ''
  union all select btrim(site) from public.tb_pm_plan where coalesce(btrim(site),'') <> ''
  union all select btrim(site) from public.tb_stock_docs where coalesce(btrim(site),'') <> ''
  union all select btrim(x) from public.tb_settings, jsonb_array_elements_text(coalesce(sites, '[]'::jsonb)) x where coalesce(btrim(x),'') <> ''
), act as (
  select btrim(site) n from public.tb_equipment where coalesce(btrim(site),'') <> ''
  union select btrim(to_site) from public.tb_transfers where status = 'ke_hoach' and coalesce(btrim(to_site),'') <> ''
  union select btrim(site) from public.tb_hour_logs where log_date >= current_date - 90 and coalesce(btrim(site),'') <> ''
  union select btrim(site) from public.tb_pm_plan where period = (select max(period) from public.tb_pm_plan) and coalesce(btrim(site),'') <> ''
  union select btrim(x) from public.tb_settings, jsonb_array_elements_text(coalesce(sites, '[]'::jsonb)) x where coalesce(btrim(x),'') <> ''
), names as (
  select distinct on (lower(n)) n from src order by lower(n), n
)
insert into public.tb_projects (name, kind, active, closed_at, note)
select n,
  case when n ~* '^kho' then 'kho' when n ~* '^xưởng' then 'xuong' when n ~* 'thanh lý' then 'khac' else 'du_an' end,
  exists (select 1 from act a where lower(a.n) = lower(names.n)),
  case when exists (select 1 from act a where lower(a.n) = lower(names.n)) then null else current_date end,
  'Lấy từ dữ liệu có sẵn'
from names
on conflict do nothing;

-- Khóa ở cơ sở dữ liệu: tên dự án ghi mới hoặc đổi phải có trong danh mục (ô chọn trên web chỉ hiện dự án đang hoạt động).
-- Dòng cũ không sửa tới cột dự án thì không bị kiểm tra, nên dữ liệu cũ vẫn sửa được các cột khác.
create or replace function public.tb_site_check()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare col text := tg_argv[0]; v text; ov text;
begin
  if current_setting('tb.merge', true) = '1' then return new; end if;
  v := nullif(btrim(to_jsonb(new) ->> col), '');
  if tg_op = 'UPDATE' then ov := nullif(btrim(to_jsonb(old) ->> col), ''); if v is not distinct from ov then return new; end if; end if;
  if v is null then return new; end if;
  if not exists (select 1 from public.tb_projects p where lower(btrim(p.name)) = lower(v)) then
    raise exception 'Dự án "%" chưa có trong danh mục dự án. Chọn dự án trong danh sách; dự án mới do Quản lý thêm ở Thiết bị, Danh mục dự án.', v;
  end if;
  return new;
end $$;
drop trigger if exists tb_site_check on public.tb_equipment;
create trigger tb_site_check before insert or update of site on public.tb_equipment for each row execute function public.tb_site_check('site');
drop trigger if exists tb_site_check on public.tb_transfers;
create trigger tb_site_check before insert or update of to_site on public.tb_transfers for each row execute function public.tb_site_check('to_site');
drop trigger if exists tb_site_check on public.tb_stock_docs;
create trigger tb_site_check before insert or update of site on public.tb_stock_docs for each row execute function public.tb_site_check('site');
drop trigger if exists tb_site_check on public.tb_repairs;
create trigger tb_site_check before insert or update of site on public.tb_repairs for each row execute function public.tb_site_check('site');

-- Khóa sổ: cho phép đổi riêng nhãn dự án khi Quản lý gộp, đổi tên dự án (số liệu không đổi)
create or replace function public.tb_lock_check()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare lk date; d_new date; d_old date; col text := tg_argv[0];
begin
  select lock_before into lk from public.tb_settings where id = 1;
  if lk is null then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and current_setting('tb.merge', true) = '1'
     and (to_jsonb(new) - 'site') = (to_jsonb(old) - 'site') then
    return new;
  end if;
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
end $function$;

-- Số lần mỗi tên dự án được dùng trong dữ liệu (để xem trước khi gộp)
create or replace function public.tb_project_usage()
returns table (name text, eq bigint, logs bigint, transfers bigint, repairs bigint, pm_plan bigint, stock_docs bigint)
language sql stable security definer set search_path to 'public' as $$
  with u as (
    select lower(btrim(site)) k, 1 eq, 0 lg, 0 tr, 0 rp, 0 pm, 0 sd from public.tb_equipment where coalesce(btrim(site),'') <> ''
    union all select lower(btrim(site)), 0, 1, 0, 0, 0, 0 from public.tb_hour_logs where coalesce(btrim(site),'') <> ''
    union all select lower(btrim(to_site)), 0, 0, 1, 0, 0, 0 from public.tb_transfers where coalesce(btrim(to_site),'') <> ''
    union all select lower(btrim(from_site)), 0, 0, 1, 0, 0, 0 from public.tb_transfers where coalesce(btrim(from_site),'') <> ''
    union all select lower(btrim(site)), 0, 0, 0, 1, 0, 0 from public.tb_repairs where coalesce(btrim(site),'') <> ''
    union all select lower(btrim(site)), 0, 0, 0, 0, 1, 0 from public.tb_pm_plan where coalesce(btrim(site),'') <> ''
    union all select lower(btrim(site)), 0, 0, 0, 0, 0, 1 from public.tb_stock_docs where coalesce(btrim(site),'') <> ''
  )
  select k, sum(eq), sum(lg), sum(tr), sum(rp), sum(pm), sum(sd) from u where public.tb_is_member() group by k
$$;
grant execute on function public.tb_project_usage() to authenticated;

-- Đổi tên hoặc gộp dự án (chỉ Quản lý). Đổi chữ ở mọi bảng có cột dự án; tên cũ đánh dấu "đã gộp" và kết thúc, không xóa.
create or replace function public.tb_merge_project(p_from text, p_to text)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare f text := btrim(p_from); t text := btrim(p_to); n integer := 0; c integer; src public.tb_projects; dst public.tb_projects;
begin
  if not public.tb_is_manager() then raise exception 'Chỉ Quản lý được đổi tên hoặc gộp dự án'; end if;
  if coalesce(f,'') = '' or coalesce(t,'') = '' then raise exception 'Thiếu tên dự án'; end if;
  if f = t then return 0; end if;
  select * into src from public.tb_projects where lower(btrim(name)) = lower(f);
  select * into dst from public.tb_projects where lower(btrim(name)) = lower(t);
  if src.id is null then raise exception 'Không có dự án "%" trong danh mục', f; end if;
  perform set_config('tb.merge', '1', true);
  if dst.id is null then
    insert into public.tb_projects (name, kind, company_id, active, note) values (t, src.kind, src.company_id, true, 'Đổi tên từ ' || f);
  elsif dst.id = src.id then
    update public.tb_projects set name = t where id = src.id;  -- chỉ sửa chữ hoa, chữ thường
  elsif src.active and not dst.active then
    update public.tb_projects set active = true, closed_at = null where id = dst.id;  -- chỉ mở lại khi tên cũ còn đang hoạt động
  end if;
  update public.tb_equipment set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_hour_logs set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_transfers set to_site = t where lower(btrim(to_site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_transfers set from_site = t where lower(btrim(from_site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_repairs set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_pm_plan set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_stock_docs set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  if lower(f) <> lower(t) then
    update public.tb_projects set active = false, closed_at = coalesce(closed_at, current_date), merged_into = t,
      note = btrim(coalesce(note, '') || ' Đã gộp vào ' || t || ' ngày ' || to_char(current_date, 'DD/MM/YYYY') || '.')
    where id = src.id;
  end if;
  perform set_config('tb.merge', '', true);
  return n;
end $$;
revoke execute on function public.tb_merge_project(text, text) from public, anon;
grant execute on function public.tb_merge_project(text, text) to authenticated;
