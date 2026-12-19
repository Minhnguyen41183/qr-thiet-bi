-- Bổ sung: trạng thái phiếu sửa chữa (báo hỏng), ảnh và chứng từ đính kèm.

-- 1. Trạng thái phiếu sửa chữa: cho (chờ sửa), dang (đang sửa), xong (đã xong)
alter table public.tb_repairs add column if not exists status text not null default 'xong';
alter table public.tb_repairs drop constraint if exists tb_repairs_status_check;
alter table public.tb_repairs add constraint tb_repairs_status_check check (status in ('cho','dang','xong'));
alter table public.tb_repairs add column if not exists reported_by text;
alter table public.tb_repairs add column if not exists done_date date;
create index if not exists tb_repairs_open on public.tb_repairs (status) where status <> 'xong';

-- 2. Ảnh, chứng từ: tệp lưu trong Storage (bucket riêng tư tb-files), thông tin lưu ở bảng tb_files
create table if not exists public.tb_files (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.tb_equipment(id) on delete cascade,
  ref_table text check (ref_table in ('tb_repairs','tb_maintenance','tb_certificates')),
  ref_id uuid,
  path text not null unique,
  name text, size int, mime text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists tb_files_eq on public.tb_files (equipment_id, created_at);
create index if not exists tb_files_ref on public.tb_files (ref_id);
alter table public.tb_files enable row level security;
drop policy if exists r on public.tb_files;
create policy r on public.tb_files for select to authenticated using (public.tb_is_member());
drop policy if exists i on public.tb_files;
create policy i on public.tb_files for insert to authenticated with check (public.tb_is_member());
drop policy if exists d on public.tb_files;
create policy d on public.tb_files for delete to authenticated using (public.tb_is_manager() or created_by = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit)
values ('tb-files', 'tb-files', false, 10485760)
on conflict (id) do nothing;

drop policy if exists tb_files_read on storage.objects;
create policy tb_files_read on storage.objects for select to authenticated
  using (bucket_id = 'tb-files' and public.tb_is_member());
drop policy if exists tb_files_insert on storage.objects;
create policy tb_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'tb-files' and public.tb_is_member());
drop policy if exists tb_files_delete on storage.objects;
create policy tb_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'tb-files' and (public.tb_is_manager() or owner = auth.uid()));
