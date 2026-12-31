-- 029: tình trạng chính của máy = tình trạng ngày gần nhất (tới hôm nay) nhập ở Giờ, nhiên liệu.
-- Mỗi lần ghi tình trạng ngày, tb_equipment.status tự cập nhật theo, để mọi tab hiện giống nhau.
-- L Hoạt động, C Chờ việc, H Đang sửa chữa, B Đang bảo dưỡng. Máy "Dừng sử dụng" giữ nguyên.
create or replace function public.tb_sync_eq_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if new.state is null or new.log_date > current_date then return new; end if;
  if exists (select 1 from public.tb_hour_logs h where h.equipment_id = new.equipment_id and h.state is not null
             and h.log_date > new.log_date and h.log_date <= current_date) then return new; end if;
  s := case new.state when 'L' then 'Hoạt động' when 'C' then 'Chờ việc' when 'H' then 'Đang sửa chữa' when 'B' then 'Đang bảo dưỡng' end;
  if s is null then return new; end if;
  update public.tb_equipment set status = s
   where id = new.equipment_id and status is distinct from 'Dừng sử dụng' and status is distinct from s;
  return new;
end $$;
drop trigger if exists tb_eq_status on public.tb_hour_logs;
create trigger tb_eq_status after insert or update of state, log_date on public.tb_hour_logs
  for each row execute function public.tb_sync_eq_status();
-- 030: so với ngày theo giờ Việt Nam (máy chủ chạy giờ UTC, 0h–7h sáng ngày mới bị coi là ngày mai). Đã chạy trên Supabase.
create or replace function public.tb_sync_eq_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text; vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if new.state is null or new.log_date > vn then return new; end if;
  if exists (select 1 from public.tb_hour_logs h where h.equipment_id = new.equipment_id and h.state is not null
             and h.log_date > new.log_date and h.log_date <= vn) then return new; end if;
  s := case new.state when 'L' then 'Hoạt động' when 'C' then 'Chờ việc' when 'H' then 'Đang sửa chữa' when 'B' then 'Đang bảo dưỡng' end;
  if s is null then return new; end if;
  update public.tb_equipment set status = s
   where id = new.equipment_id and status is distinct from 'Dừng sử dụng' and status is distinct from s;
  return new;
end $$;
