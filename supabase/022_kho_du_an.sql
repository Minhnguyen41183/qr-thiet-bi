-- 022: Kho vật tư bảo dưỡng theo dự án, tự xuất kho theo dự án máy đang đứng khi ghi bảo dưỡng C1/C2,
-- cập nhật gộp dự án cho tb_stock_moves, đồng bộ tb_v_status (bỏ bản ghi chỉ chi phí meter = 0),
-- và bổ sung khóa RLS cho tb_repair_items và Storage.

-- 1. Cột dự án/kho trên từng dòng nhập xuất kho
alter table public.tb_stock_moves add column if not exists site text;
create index if not exists tb_stock_moves_site on public.tb_stock_moves (site, part_id);

-- Điền lại dự án cho dữ liệu nhập/xuất cũ
update public.tb_stock_moves m
set site = nullif(btrim(d.site), '')
from public.tb_stock_docs d
where m.doc_id = d.id and m.site is null and coalesce(btrim(d.site), '') <> '';

update public.tb_stock_moves m
set site = nullif(btrim(e.site), '')
from public.tb_equipment e
where m.equipment_id = e.id and m.site is null and coalesce(btrim(e.site), '') <> '';

-- Tự điền site khi ghi dòng nhập/xuất nếu chưa truyền
create or replace function public.tb_stock_move_site()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(btrim(new.site), '') = '' and new.doc_id is not null then
    select nullif(btrim(site), '') into new.site from public.tb_stock_docs where id = new.doc_id;
  end if;
  if coalesce(btrim(new.site), '') = '' and new.equipment_id is not null then
    select nullif(btrim(site), '') into new.site from public.tb_equipment where id = new.equipment_id;
  end if;
  return new;
end $$;
revoke execute on function public.tb_stock_move_site() from public, anon, authenticated;
drop trigger if exists tb_stock_move_site on public.tb_stock_moves;
create trigger tb_stock_move_site before insert on public.tb_stock_moves
  for each row execute function public.tb_stock_move_site();

-- 2. View Nhập - Xuất - Tồn theo từng dự án
create or replace view public.tb_v_stock_site with (security_invoker = on) as
select
  p.id as part_id,
  p.code,
  p.name,
  p.category,
  p.unit,
  p.min_qty,
  p.unit_price,
  p.fits,
  p.company_id,
  coalesce(nullif(btrim(m.site), ''), 'Kho chung') as site,
  coalesce(sum(m.qty) filter (where m.qty > 0), 0) as in_qty,
  coalesce(sum(-m.qty) filter (where m.qty < 0), 0) as out_qty,
  coalesce(sum(m.qty), 0) as on_hand,
  max(m.move_date) as last_move
from public.tb_stock_moves m
join public.tb_parts p on p.id = m.part_id
group by p.id, p.code, p.name, p.category, p.unit, p.min_qty, p.unit_price, p.fits, p.company_id,
         coalesce(nullif(btrim(m.site), ''), 'Kho chung');
grant select on public.tb_v_stock_site to authenticated;

-- 3. Cập nhật hàm gộp/đổi tên dự án để đồng bộ cả tb_stock_moves.site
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
    update public.tb_projects set name = t where id = src.id;
  elsif src.active and not dst.active then
    update public.tb_projects set active = true, closed_at = null where id = dst.id;
  end if;
  update public.tb_equipment set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_hour_logs set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_transfers set to_site = t where lower(btrim(to_site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_transfers set from_site = t where lower(btrim(from_site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_repairs set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_pm_plan set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_stock_docs set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
  update public.tb_stock_moves set site = t where lower(btrim(site)) = lower(f); get diagnostics c = row_count; n := n + c;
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

-- 4. Đồng bộ tb_v_status: bỏ qua bản ghi bảo dưỡng chỉ tính chi phí (meter = 0) khi tính chu kỳ BD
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
  from public.tb_maintenance x where x.equipment_id = e.id and x.meter > 0) m on true
left join lateral (select case when max(log_date) > min(log_date)
    then (max(meter) - min(meter)) / (max(log_date) - min(log_date)) end as avg_per_day
  from public.tb_hour_logs h where h.equipment_id = e.id and h.meter > 0
    and h.log_date >= current_date - 30) a on true
left join lateral (select expiry_date, number from public.tb_certificates c
  where c.equipment_id = e.id and c.kind = 'KD' order by expiry_date desc limit 1) kd on true
left join lateral (select expiry_date, number from public.tb_certificates c
  where c.equipment_id = e.id and c.kind = 'BH' order by expiry_date desc limit 1) bh on true;
grant select on public.tb_v_status to authenticated;

-- 5. Khóa bổ sung RLS: cô lập tb_repair_items theo công ty và chặn vai trò Lãnh đạo upload Storage
create or replace function public.tb_can_repair(r uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tb_repairs x where x.id = r and public.tb_can_eq(x.equipment_id))
$$;
revoke execute on function public.tb_can_repair(uuid) from public, anon;
grant execute on function public.tb_can_repair(uuid) to authenticated;
drop policy if exists co on public.tb_repair_items;
create policy co on public.tb_repair_items as restrictive for all to authenticated
  using (public.tb_can_repair(repair_id)) with check (public.tb_can_repair(repair_id));

drop policy if exists tb_files_insert on storage.objects;
create policy tb_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'tb-files' and public.tb_can_write());
