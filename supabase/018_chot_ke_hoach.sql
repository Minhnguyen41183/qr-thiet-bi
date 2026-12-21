-- Kế hoạch bảo dưỡng tháng: ghi ai chốt, lúc nào. Tháng chưa bắt đầu chỉ cố định khi đã có người chốt;
-- bản tạo khi nạp dữ liệu cũ (không có người chốt) thì web tính theo số mới.
alter table public.tb_pm_plan add column if not exists chot_at timestamptz;
alter table public.tb_pm_plan add column if not exists chot_by text;
