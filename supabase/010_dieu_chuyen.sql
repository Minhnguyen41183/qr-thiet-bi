-- Điều chuyển máy giữa công trường / dự án và giữa 2 công ty, có kế hoạch trước
alter table public.tb_transfers add column if not exists status text not null default 'xong' check (status in ('ke_hoach','xong','huy'));
alter table public.tb_transfers add column if not exists from_company uuid references public.tb_companies(id);
alter table public.tb_transfers add column if not exists to_company uuid references public.tb_companies(id);
alter table public.tb_transfers add column if not exists operator text;
alter table public.tb_transfers add column if not exists done_at timestamptz;
create index if not exists tb_transfers_date on public.tb_transfers(move_date);
