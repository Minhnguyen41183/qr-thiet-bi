-- Kế hoạch bảo dưỡng định kỳ hàng tháng (lập ngày 20) và đề nghị cấp vật tư bảo dưỡng theo dự án
-- Cấp BD C1 (thay dầu) / C2 (thay dầu + lọc) luân phiên mỗi chu kỳ
alter table public.tb_maintenance add column if not exists cap text check (cap in ('C1','C2'));
alter table public.tb_equipment add column if not exists pm_unit text not null default 'h' check (pm_unit in ('h','km'));
alter table public.tb_equipment add column if not exists pm_note text;      -- VD: Chờ dự án mới BD, Đang sửa chữa, Chờ thanh lý
alter table public.tb_equipment add column if not exists use_unit text;     -- đơn vị sử dụng: FCIC, FMS…
alter table public.tb_settings add column if not exists pm_day integer not null default 20;
alter table public.tb_settings add column if not exists pm_people jsonb not null default '{}'::jsonb; -- {dự án: {name, title}}

-- danh mục vật tư bảo dưỡng theo máy
create table if not exists public.tb_pm_kits (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  part_name text not null,
  part_code text,
  equiv text,
  unit text not null default 'Cái',
  qty numeric not null default 1,
  levels text not null default 'C2',   -- 'C2' chỉ thay ở C2; 'C1,C2' thay mọi lần
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists tb_pm_kits_eq on public.tb_pm_kits(equipment_id);

-- số liệu đề nghị vật tư từng kỳ (tồn đợt trước, xin nhập, ghi chú) để kỳ sau tính tiếp
create table if not exists public.tb_pm_req (
  id uuid primary key default gen_random_uuid(),
  period text not null,                -- 'YYYY-MM'
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  part_key text not null,
  cap text,
  need numeric, ton numeric, xin numeric,
  note text,
  updated_at timestamptz not null default now(),
  unique (period, equipment_id, part_key)
);

do $$ declare t text; begin
  foreach t in array array['tb_pm_kits','tb_pm_req'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy r on public.%I for select to authenticated using (public.tb_is_member())', t);
    execute format('create policy w on public.%I for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager())', t);
    execute format('create policy co on public.%I as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id))', t);
    execute format('create policy ro_i on public.%I as restrictive for insert to authenticated with check (public.tb_can_write())', t);
    execute format('create policy ro_u on public.%I as restrictive for update to authenticated using (public.tb_can_write())', t);
    execute format('create policy ro_d on public.%I as restrictive for delete to authenticated using (public.tb_can_write())', t);
  end loop;
end $$;

-- ảnh chụp kế hoạch đã chốt từng tháng, để so với thực tế (báo cáo giám sát bảo dưỡng BM.03)
create table if not exists public.tb_pm_plan (
  id uuid primary key default gen_random_uuid(),
  period text not null, plan_date date not null,
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  site text, last_date date, last_meter numeric, last_cap text, cur_meter numeric,
  cap text, iv numeric, due_meter numeric, due_date date, note text,
  created_at timestamptz not null default now(),
  unique (period, equipment_id));
alter table public.tb_pm_plan enable row level security;
create policy r on public.tb_pm_plan for select to authenticated using (public.tb_is_member());
create policy w on public.tb_pm_plan for all to authenticated using (public.tb_is_manager()) with check (public.tb_is_manager());
create policy co on public.tb_pm_plan as restrictive for all to authenticated using (public.tb_can_eq(equipment_id)) with check (public.tb_can_eq(equipment_id));
create policy ro_i on public.tb_pm_plan as restrictive for insert to authenticated with check (public.tb_can_write());
create policy ro_u on public.tb_pm_plan as restrictive for update to authenticated using (public.tb_can_write());
create policy ro_d on public.tb_pm_plan as restrictive for delete to authenticated using (public.tb_can_write());
