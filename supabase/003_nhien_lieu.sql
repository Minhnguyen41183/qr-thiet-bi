-- Bổ sung: nhiên liệu. Mỗi ngày ghi số lít dầu cấp cho máy; mỗi máy có định mức lít/giờ.
alter table public.tb_hour_logs add column if not exists fuel numeric;          -- lít cấp trong ngày
alter table public.tb_equipment add column if not exists fuel_norm numeric;     -- định mức lít/giờ
alter table public.tb_settings add column if not exists fuel_price numeric not null default 20000; -- đơn giá dầu (đ/lít)

drop function if exists public.tb_day_sheet(date);
create function public.tb_day_sheet(p_date date)
returns table (equipment_id uuid, prev_date date, prev_meter numeric, meter numeric, state text, note text, fuel numeric)
language sql stable security invoker set search_path = public as $$
  select e.id, p.log_date, p.meter, c.meter, c.state, c.note, c.fuel
  from public.tb_equipment e
  left join lateral (select log_date, meter from public.tb_hour_logs h
    where h.equipment_id = e.id and h.log_date < p_date and h.meter > 0
    order by log_date desc limit 1) p on true
  left join public.tb_hour_logs c on c.equipment_id = e.id and c.log_date = p_date
$$;

drop function if exists public.tb_efficiency(date, date);
create function public.tb_efficiency(p_from date, p_to date)
returns table (equipment_id uuid, hours numeric, logged_days int, down_days numeric,
               repair_cost numeric, maint_cost numeric, repair_count int, fuel numeric)
language sql stable security invoker set search_path = public as $$
  select e.id,
    greatest(0, coalesce(t.m_end - coalesce(t.m_before, t.m_first), 0)),
    coalesce(t.n, 0),
    greatest(coalesce(t.h_days, 0), coalesce(r.down, 0)),
    coalesce(r.cost, 0), coalesce(mt.cost, 0), coalesce(r.n, 0), coalesce(t.fuel, 0)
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
         and h.log_date between p_from and p_to and h.state = 'H') h_days,
      (select sum(fuel) from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to) fuel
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

grant execute on function public.tb_day_sheet(date), public.tb_efficiency(date, date) to authenticated;
revoke execute on function public.tb_day_sheet(date), public.tb_efficiency(date, date) from public, anon;

-- Thợ sửa được phiếu sửa chữa của mình, nên được thay các dòng phụ tùng của phiếu.
create policy d_member on public.tb_repair_items for delete to authenticated using (public.tb_is_member());
