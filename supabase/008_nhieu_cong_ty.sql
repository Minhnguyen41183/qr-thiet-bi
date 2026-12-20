-- Nhiều công ty trên một web: máy, kho, thợ vận hành gắn công ty; thợ chỉ thấy công ty được giao
create table if not exists public.tb_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.tb_companies enable row level security;
create policy r on public.tb_companies for select to authenticated using (public.tb_is_member());
create policy w on public.tb_companies for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
insert into public.tb_companies (name, sort)
select coalesce(nullif((select company from public.tb_settings where id = 1), ''), 'Công ty 1'), 1
where not exists (select 1 from public.tb_companies);
insert into public.tb_companies (name, sort) select 'Công ty 2', 2 where (select count(*) from public.tb_companies) = 1;

alter table public.tb_members add column if not exists companies uuid[];
alter table public.tb_equipment add column if not exists company_id uuid references public.tb_companies(id);
alter table public.tb_parts add column if not exists company_id uuid references public.tb_companies(id);
alter table public.tb_stock_docs add column if not exists company_id uuid references public.tb_companies(id);
alter table public.tb_operators add column if not exists company_id uuid references public.tb_companies(id);
update public.tb_equipment set company_id = (select id from public.tb_companies order by sort, created_at limit 1) where company_id is null;
update public.tb_parts set company_id = (select id from public.tb_companies order by sort, created_at limit 1) where company_id is null;
update public.tb_stock_docs set company_id = (select id from public.tb_companies order by sort, created_at limit 1) where company_id is null;
update public.tb_operators set company_id = (select id from public.tb_companies order by sort, created_at limit 1) where company_id is null;

-- quyền xem theo công ty: danh sách companies trống nghĩa là được xem mọi công ty
create or replace function public.tb_can_co(c uuid) returns boolean language sql stable security definer set search_path = public as $$
  select c is null or coalesce((select m.companies is null or cardinality(m.companies) = 0 or c = any(m.companies) from public.tb_members m where m.id = auth.uid()), false)
$$;
create or replace function public.tb_can_eq(e uuid) returns boolean language sql stable security definer set search_path = public as $$
  select e is null or exists (select 1 from public.tb_equipment x where x.id = e and public.tb_can_co(x.company_id))
$$;
create or replace function public.tb_can_part(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tb_parts x where x.id = p and public.tb_can_co(x.company_id))
$$;
create policy co on public.tb_equipment as restrictive for all to authenticated using (public.tb_can_co(company_id)) with check (public.tb_can_co(company_id));
create policy co on public.tb_parts as restrictive for all to authenticated using (public.tb_can_co(company_id)) with check (public.tb_can_co(company_id));
create policy co on public.tb_stock_docs as restrictive for all to authenticated using (public.tb_can_co(company_id)) with check (public.tb_can_co(company_id));
create policy co on public.tb_operators as restrictive for all to authenticated using (public.tb_can_co(company_id)) with check (public.tb_can_co(company_id));
create policy co on public.tb_stock_moves as restrictive for all to authenticated using (public.tb_can_part(part_id)) with check (public.tb_can_part(part_id));
create policy co on public.tb_hour_logs as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy co on public.tb_maintenance as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy co on public.tb_repairs as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy co on public.tb_certificates as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy co on public.tb_files as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy co on public.tb_checks as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy co on public.tb_transfers as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create or replace view public.tb_v_stock with (security_invoker = on) as
select p.id, p.code, p.name, p.unit, p.min_qty, p.unit_price, p.location, p.fits, p.note, p.created_at,
  coalesce(s.on_hand, 0) as on_hand, s.last_move, p.category, p.company_id
from public.tb_parts p
left join lateral (select sum(qty) as on_hand, max(move_date) as last_move from public.tb_stock_moves m where m.part_id = p.id) s on true;
