-- Phiếu nhập, xuất kho, biên bản giao nhận (nhiều dòng hàng, ảnh đính kèm) và loại hàng
alter table public.tb_parts add column if not exists category text not null default 'Phụ tùng';
create table if not exists public.tb_stock_docs (
  id uuid primary key default gen_random_uuid(),
  doc_no text,
  doc_date date not null default current_date,
  kind text not null default 'nhap',
  partner text,
  site text,
  note text,
  files jsonb not null default '[]',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.tb_stock_docs enable row level security;
create policy r on public.tb_stock_docs for select to authenticated using (public.tb_is_member());
create policy i on public.tb_stock_docs for insert to authenticated with check (public.tb_is_member());
create policy u on public.tb_stock_docs for update to authenticated using (public.tb_is_manager() or created_by = auth.uid()) with check (public.tb_is_member());
create policy d on public.tb_stock_docs for delete to authenticated using (public.tb_is_manager());
alter table public.tb_stock_moves add column if not exists doc_id uuid references public.tb_stock_docs(id) on delete cascade;
alter table public.tb_stock_moves add column if not exists receiver text;
create index if not exists tb_stock_moves_doc on public.tb_stock_moves (doc_id);
update public.tb_parts set category = 'Dầu mỡ' where code in ('DO-15W40','HD46');
create or replace view public.tb_v_stock with (security_invoker = on) as
select p.id, p.code, p.name, p.unit, p.min_qty, p.unit_price, p.location, p.fits, p.note, p.created_at,
  coalesce(s.on_hand, 0) as on_hand, s.last_move, p.category
from public.tb_parts p
left join lateral (select sum(qty) as on_hand, max(move_date) as last_move from public.tb_stock_moves m where m.part_id = p.id) s on true;
