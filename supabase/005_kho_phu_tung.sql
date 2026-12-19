-- Kho phụ tùng, vật tư: danh mục hàng, phiếu nhập/xuất, tồn kho (đã áp dụng: migration tb_kho_phu_tung)
create table if not exists public.tb_parts (
  id uuid primary key default gen_random_uuid(),
  code text, name text not null, unit text not null default 'cái',
  min_qty numeric not null default 0, unit_price numeric not null default 0,
  location text, fits text, note text,
  created_at timestamptz not null default now()
);
create unique index if not exists tb_parts_code on public.tb_parts (code) where code is not null and code <> '';
create table if not exists public.tb_stock_moves (
  id uuid primary key default gen_random_uuid(),
  part_id uuid not null references public.tb_parts(id) on delete cascade,
  move_date date not null default current_date,
  qty numeric not null,
  kind text not null default 'nhap',
  unit_price numeric,
  equipment_id uuid references public.tb_equipment(id) on delete set null,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists tb_stock_moves_part on public.tb_stock_moves (part_id, move_date);
alter table public.tb_parts enable row level security;
alter table public.tb_stock_moves enable row level security;
create policy r on public.tb_parts for select to authenticated using (public.tb_is_member());
create policy w on public.tb_parts for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
create policy r on public.tb_stock_moves for select to authenticated using (public.tb_is_member());
create policy i on public.tb_stock_moves for insert to authenticated with check (public.tb_is_member());
create policy u on public.tb_stock_moves for update to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
create policy d on public.tb_stock_moves for delete to authenticated using (public.tb_is_manager());
create or replace view public.tb_v_stock with (security_invoker = on) as
select p.*, coalesce(s.on_hand, 0) as on_hand, s.last_move
from public.tb_parts p
left join lateral (select sum(qty) as on_hand, max(move_date) as last_move from public.tb_stock_moves m where m.part_id = p.id) s on true;
grant select on public.tb_v_stock to authenticated;
