-- Vai trò Lãnh đạo: xem toàn bộ (kể cả chi phí), không thêm, sửa, xóa
alter table public.tb_members drop constraint tb_members_role_check;
alter table public.tb_members add constraint tb_members_role_check check (role = any (array['quan_ly','tho','lanh_dao','cho_duyet']));
create or replace function public.tb_is_member() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.tb_my_role() in ('quan_ly','tho','lanh_dao'), false)
$$;
create or replace function public.tb_can_write() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.tb_my_role() in ('quan_ly','tho'), false)
$$;
do $$ declare t text; begin
  foreach t in array array['tb_equipment','tb_hour_logs','tb_maintenance','tb_repairs','tb_repair_items','tb_certificates','tb_files','tb_settings','tb_pm_tasks','tb_parts','tb_stock_moves','tb_stock_docs','tb_checks','tb_operators','tb_transfers','tb_companies'] loop
    execute format('create policy ro_i on public.%I as restrictive for insert to authenticated with check (public.tb_can_write())', t);
    execute format('create policy ro_u on public.%I as restrictive for update to authenticated using (public.tb_can_write())', t);
    execute format('create policy ro_d on public.%I as restrictive for delete to authenticated using (public.tb_can_write())', t);
  end loop;
end $$;
