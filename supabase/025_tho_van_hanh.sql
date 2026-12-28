-- 025: vai trò Thợ vận hành (van_hanh), nhiều người dùng chung một tài khoản.
-- Vai trò này KHÔNG được đọc, ghi trực tiếp bảng nào: tb_is_member() và tb_can_write() không tính van_hanh.
-- Mọi việc đi qua ba hàm bên dưới, nên không thấy chi phí, không sửa xóa được số liệu ngoài phạm vi, và luôn phải ghi tên.
alter table public.tb_members drop constraint if exists tb_members_role_check;
alter table public.tb_members add constraint tb_members_role_check check (role in ('quan_ly','tho','lanh_dao','van_hanh','cho_duyet'));

alter table public.tb_hour_logs add column if not exists entered_by text;
comment on column public.tb_hour_logs.entered_by is 'Người nhập: tên thợ tự ghi khi dùng tài khoản chung, hoặc tên tài khoản';

-- tài khoản riêng: tự ghi tên người nhập, để dòng thợ khai mà P.QLTB sửa lại không còn mang tên thợ
create or replace function public.tb_log_who() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare r text; n text;
begin
  if auth.uid() is null or current_setting('tb.merge', true) = '1' then return new; end if;
  select role, coalesce(nullif(btrim(full_name), ''), email) into r, n from public.tb_members where id = auth.uid();
  if r is distinct from 'van_hanh' then
    if tg_op = 'INSERT' or (new.meter, new.state, new.fuel, new.note) is distinct from (old.meter, old.state, old.fuel, old.note) then new.entered_by := n; end if;
  end if;
  return new;
end $$;
drop trigger if exists tb_log_who on public.tb_hour_logs;
create trigger tb_log_who before insert or update on public.tb_hour_logs for each row execute function public.tb_log_who();

-- dữ liệu cho màn hình của thợ: không có nguyên giá, đơn giá, chi phí
create or replace function public.tb_vh_core() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if public.tb_my_role() is distinct from 'van_hanh' then raise exception 'Tài khoản này không phải tài khoản Thợ vận hành'; end if;
  return jsonb_build_object(
    'eq', (select coalesce(jsonb_agg(to_jsonb(e) - array['value','buy_date','life_years','rate_hour','note','kd_note','bh_note','owner_unit'] order by e.code), '[]') from public.tb_equipment e where e.is_main and e.status is distinct from 'Dừng sử dụng' and public.tb_can_co(e.company_id)),
    'st', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.tb_v_status s where public.tb_can_eq(s.equipment_id)),
    'set', (select jsonb_build_object('company', company, 'warn_hours', warn_hours, 'warn_days', warn_days, 'std_hours', std_hours, 'lock_before', lock_before) from public.tb_settings where id = 1),
    'kits', (select coalesce(jsonb_agg(to_jsonb(k) order by k.sort), '[]') from public.tb_pm_kits k where public.tb_can_eq(k.equipment_id)),
    'parts', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'name', p.name, 'unit', p.unit, 'category', p.category) order by p.name), '[]') from public.tb_parts p where public.tb_can_co(p.company_id)),
    'logs', (select coalesce(jsonb_agg(jsonb_build_object('equipment_id', h.equipment_id, 'log_date', h.log_date, 'meter', h.meter, 'state', h.state, 'fuel', h.fuel, 'entered_by', h.entered_by) order by h.log_date), '[]') from public.tb_hour_logs h where h.log_date >= current_date - 14 and public.tb_can_eq(h.equipment_id)),
    'caps', (select coalesce(jsonb_agg(jsonb_build_object('equipment_id', m.equipment_id, 'done_date', m.done_date, 'meter', m.meter, 'level', m.level, 'cap', m.cap, 'done_by', m.done_by) order by m.done_date desc, m.meter desc), '[]') from public.tb_maintenance m where m.meter > 0 and public.tb_can_eq(m.equipment_id)));
end $$;

create or replace function public.tb_vh_guard(p_eq uuid, p_date date, p_name text) returns public.tb_equipment language plpgsql stable security definer set search_path to 'public' as $$
declare e public.tb_equipment; t date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if public.tb_my_role() is distinct from 'van_hanh' then raise exception 'Tài khoản này không phải tài khoản Thợ vận hành'; end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then raise exception 'Ghi họ tên người khai báo'; end if;
  select * into e from public.tb_equipment where id = p_eq;
  if e.id is null or not e.is_main or not public.tb_can_co(e.company_id) then raise exception 'Máy này không thuộc danh sách khai báo của thợ vận hành'; end if;
  if p_date is null then raise exception 'Chọn ngày'; end if;
  if p_date > t then raise exception 'Không khai báo cho ngày chưa đến'; end if;
  if p_date < t - 10 then raise exception 'Chỉ khai báo được trong 10 ngày gần nhất. Ngày cũ hơn thì báo P.QLTB nhập'; end if;
  return e;
end $$;

-- số đồng hồ phải nằm giữa lần trước và lần sau
create or replace function public.tb_vh_meter(p_eq uuid, p_date date, p_meter numeric) returns void language plpgsql stable security definer set search_path to 'public' as $$
declare a numeric; b numeric;
begin
  if p_meter is null then return; end if;
  if p_meter <= 0 then raise exception 'Số đồng hồ phải lớn hơn 0'; end if;
  select meter into a from public.tb_hour_logs where equipment_id = p_eq and log_date < p_date and meter > 0 order by log_date desc limit 1;
  select meter into b from public.tb_hour_logs where equipment_id = p_eq and log_date > p_date and meter > 0 order by log_date limit 1;
  if p_meter < a then raise exception 'Số đồng hồ nhỏ hơn lần trước (%). Đọc lại đồng hồ; nếu số cũ sai thì báo P.QLTB', trim_scale(a); end if;
  if p_meter > b then raise exception 'Số đồng hồ lớn hơn số đã nhập của ngày sau (%). Kiểm tra lại', trim_scale(b); end if;
end $$;

create or replace function public.tb_vh_hours(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare e public.tb_equipment; d date := (p->>'log_date')::date; m numeric := (p->>'meter')::numeric; f numeric := (p->>'fuel')::numeric; s text := coalesce(p->>'state', 'L'); n text := left(btrim(p->>'entered_by'), 80);
begin
  e := public.tb_vh_guard((p->>'equipment_id')::uuid, d, n);
  if s not in ('L','C','H','B') then raise exception 'Tình trạng không đúng'; end if;
  if s = 'L' and m is null then raise exception 'Nhập số đồng hồ'; end if;
  if f < 0 or f > 5000 then raise exception 'Số lít dầu không hợp lý'; end if;
  perform public.tb_vh_meter(e.id, d, m);
  insert into public.tb_hour_logs as h (equipment_id, log_date, meter, state, fuel, note, entered_by, updated_at)
  values (e.id, d, m, s, f, left(nullif(btrim(p->>'note'), ''), 500), n, now())
  on conflict (equipment_id, log_date) do update set meter = coalesce(excluded.meter, h.meter), state = excluded.state, fuel = coalesce(excluded.fuel, h.fuel),
    note = coalesce(excluded.note, h.note), entered_by = excluded.entered_by, updated_at = now();
end $$;

create or replace function public.tb_vh_maint(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare e public.tb_equipment; d date := (p->>'done_date')::date; m numeric := (p->>'meter')::numeric; c text := p->>'cap'; n text := left(btrim(p->>'done_by'), 80);
  nt text := left(nullif(btrim(p->>'note'), ''), 500); l jsonb; q numeric; pt public.tb_parts; have numeric; free jsonb := '[]'; txt text[] := '{}'; mid uuid := gen_random_uuid(); val numeric := 0; mv jsonb := '[]'; last numeric;
begin
  e := public.tb_vh_guard((p->>'equipment_id')::uuid, d, n);
  if c is null or c not in ('C1','C2') then raise exception 'Chọn cấp bảo dưỡng C1 hoặc C2'; end if;
  if m is null then raise exception 'Nhập số đồng hồ lúc bảo dưỡng'; end if;
  perform public.tb_vh_meter(e.id, d, m);
  perform 1 from public.tb_equipment where id = e.id for update; -- hai người cùng bấm Lưu thì xử lý lần lượt
  if exists (select 1 from public.tb_maintenance where equipment_id = e.id and meter > 0 and done_date = d) then raise exception 'Máy này đã có phiếu bảo dưỡng ngày %. Cần sửa thì báo P.QLTB', to_char(d, 'DD/MM/YYYY'); end if;
  select max(meter) into last from public.tb_maintenance where equipment_id = e.id and meter > 0 and done_date < d;
  if m < last then raise exception 'Số đồng hồ nhỏ hơn lần bảo dưỡng trước (%)', trim_scale(last); end if;
  if jsonb_typeof(p->'parts') = 'array' then
    if jsonb_array_length(p->'parts') > 40 then raise exception 'Quá nhiều dòng vật tư'; end if;
    for l in select * from jsonb_array_elements(p->'parts') loop
      q := (l->>'qty')::numeric; if q is null or q <= 0 then continue; end if;
      pt := null; select * into pt from public.tb_parts where id = (l->>'part')::uuid and public.tb_can_co(company_id);
      if pt.id is null and nullif(btrim(l->>'name'), '') is null then continue; end if;
      txt := txt || (left(coalesce(pt.name, btrim(l->>'name')), 200) || ' × ' || trim_scale(q) || ' ' || coalesce(pt.unit, l->>'unit', ''));
      if pt.id is not null then
        select coalesce(sum(qty), 0) into have from public.tb_stock_moves where part_id = pt.id and (coalesce(btrim(e.site), '') = '' or lower(btrim(site)) = lower(btrim(e.site)));
        have := have - coalesce((select sum((x->>'qty')::numeric) from jsonb_array_elements(mv) x where x->>'part' = pt.id::text), 0);
        if have >= q then mv := mv || jsonb_build_object('part', pt.id, 'qty', q, 'price', nullif(pt.unit_price, 0)); val := val + q * coalesce(pt.unit_price, 0); continue; end if;
      end if;
      free := free || jsonb_strip_nulls(jsonb_build_object('name', left(coalesce(pt.name, btrim(l->>'name')), 200), 'code', coalesce(pt.code, nullif(l->>'code', '')), 'qty', q, 'unit', coalesce(pt.unit, nullif(l->>'unit', '')), 'short', case when pt.id is not null then 1 end));
    end loop;
  end if;
  insert into public.tb_maintenance (id, equipment_id, done_date, meter, level, cap, items, cost, done_by, note, parts)
  values (mid, e.id, d, m, case c when 'C2' then 500 else 250 end, c,
    concat_ws('; ', coalesce(nt, case c when 'C2' then 'Thay dầu + lọc' else 'Thay dầu' end), case when cardinality(txt) > 0 then 'Vật tư: ' || array_to_string(txt, ', ') end),
    val, n, nt, case when jsonb_array_length(free) > 0 then free end);
  insert into public.tb_stock_moves (part_id, qty, kind, move_date, equipment_id, unit_price, maint_id, receiver, note, site)
  select (x->>'part')::uuid, -(x->>'qty')::numeric, 'xuat', d, e.id, (x->>'price')::numeric, mid, n, 'Bảo dưỡng ' || c || coalesce(' · ' || nullif(btrim(e.site), ''), ''), nullif(btrim(e.site), '') from jsonb_array_elements(mv) x;
  insert into public.tb_hour_logs (equipment_id, log_date, meter, state, note, entered_by) values (e.id, d, m, 'B', 'Bảo dưỡng ' || c, n) on conflict (equipment_id, log_date) do nothing;
end $$;

-- chỉ người đã đăng nhập gọi được; hai hàm phụ và hàm trigger thì không ai gọi trực tiếp
revoke execute on function public.tb_vh_core(), public.tb_vh_hours(jsonb), public.tb_vh_maint(jsonb) from public, anon;
grant execute on function public.tb_vh_core(), public.tb_vh_hours(jsonb), public.tb_vh_maint(jsonb) to authenticated;
revoke execute on function public.tb_vh_guard(uuid, date, text), public.tb_vh_meter(uuid, date, numeric), public.tb_log_who() from public, anon, authenticated;
