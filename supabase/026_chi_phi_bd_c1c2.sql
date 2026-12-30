-- 026: chi phí bảo dưỡng chỉ gồm dầu động cơ, lọc động cơ, lọc nhiên liệu thay tại kỳ C1/C2.
-- Dòng nào đánh dấu cost_sc = true thì chi phí của dòng đó tính vào chi phí sửa chữa của máy
-- (dầu thủy lực, lọc thủy lực, lọc gió... thay ngoài kỳ C1/C2). Tổng chi phí mỗi máy không đổi.
alter table public.tb_maintenance add column if not exists cost_sc boolean not null default false;
comment on column public.tb_maintenance.cost_sc is 'true: chi phí dòng này tính vào sửa chữa, không tính bảo dưỡng';

create or replace function public.tb_efficiency(p_from date, p_to date)
returns table (equipment_id uuid, hours numeric, logged_days int, down_days numeric,
               repair_cost numeric, maint_cost numeric, repair_count int, fuel numeric,
               l_days int, c_days int, h_days int, b_days int)
language sql stable set search_path = public as $$
  select e.id,
    greatest(0, coalesce(t.m_end - coalesce(t.m_before, t.m_first), 0)),
    coalesce(t.n, 0),
    greatest(coalesce(t.h_days, 0), coalesce(r.down, 0)),
    coalesce(r.cost, 0) + coalesce(mt.sc, 0), coalesce(mt.cost, 0), coalesce(r.n, 0), coalesce(t.fuel, 0),
    coalesce(t.l_days, 0), coalesce(t.c_days, 0), coalesce(t.h_days, 0), coalesce(t.b_days, 0)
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
      (select count(*) filter (where h.state = 'L') from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to)::int l_days,
      (select count(*) filter (where h.state = 'C') from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to)::int c_days,
      (select count(*) filter (where h.state = 'H') from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to)::int h_days,
      (select count(*) filter (where h.state = 'B') from public.tb_hour_logs h where h.equipment_id = e.id
         and h.log_date between p_from and p_to)::int b_days,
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
    select sum(cost) filter (where not x.cost_sc) cost, sum(cost) filter (where x.cost_sc) sc from public.tb_maintenance x
    where x.equipment_id = e.id and x.done_date between p_from and p_to
  ) mt on true
$$;
grant execute on function public.tb_efficiency(date, date) to authenticated;
revoke execute on function public.tb_efficiency(date, date) from public, anon;
