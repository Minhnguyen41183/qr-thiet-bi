-- Kế hoạch sửa chữa tháng tiếp theo (phần II báo cáo BM.03). Tách khỏi tb_repairs để chi phí dự kiến không lẫn vào chi phí thực tế.
create table if not exists public.tb_rep_plan (
  id uuid primary key default gen_random_uuid(),
  period text not null,                -- 'YYYY-MM' tháng thực hiện
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  title text not null,
  plan_date date,
  est_cost numeric,
  kind text not null default 'Sửa chữa',
  note text,
  repair_id uuid references public.tb_repairs(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists tb_rep_plan_per on public.tb_rep_plan(period);
alter table public.tb_rep_plan enable row level security;
create policy r on public.tb_rep_plan for select to authenticated using (public.tb_is_member());
create policy w on public.tb_rep_plan for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
create policy co on public.tb_rep_plan as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy ro_i on public.tb_rep_plan as restrictive for insert to authenticated with check (public.tb_can_write());
create policy ro_u on public.tb_rep_plan as restrictive for update to authenticated using (public.tb_can_write());
create policy ro_d on public.tb_rep_plan as restrictive for delete to authenticated using (public.tb_can_write());
