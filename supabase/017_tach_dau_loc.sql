-- Tách dầu, nhớt, lọc, mỡ khỏi phiếu sửa chữa sang chi phí bảo dưỡng của đúng máy (đã chạy ngày 22/12/2026, có bảng sao lưu tb_bk_*_20261222)
-- Bản ghi tách ra có meter = 0, cap = null: chỉ tính chi phí, không làm thay đổi chu kỳ bảo dưỡng 250 giờ.
create or replace function public.tb_is_pm_part(n text) returns boolean language sql immutable as $$
  select lower(coalesce(n,'')) ~ '^((đntt\s+)?(cp|chi phí)\s*)?(mua\s+)?(bộ |lõi |phin |bầu )?(dầu|nhớt|lọc|mỡ)($|[[:space:],.;:(/+-])'
      or (lower(coalesce(n,'')) ~ '^(cước|phí|chi phí|cp|nhận)' and lower(coalesce(n,'')) ~ '(^|[[:space:]])lọc($|[[:space:],.;:(/+-])')
$$;
create or replace function public.tb_is_eng_oil(n text) returns boolean language sql immutable as $$
  select lower(coalesce(n,'')) ~ '^(dầu|nhớt)' and lower(coalesce(n,'')) ~ '(động cơ|máy nổ|(5|10|15|20)w|cf-?4|ci-?4|ch-?4|cd ?40)'
$$;
-- (xem migration tb_split_pm_from_repairs và tb_v_status_ignore_cost_only_pm trên Supabase)
