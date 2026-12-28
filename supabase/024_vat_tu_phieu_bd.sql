-- Vật tư ghi trên phiếu bảo dưỡng khi chưa có trong kho (tên, mã, số lượng, đơn vị); tự điền theo định mức C1/C2 của máy
alter table tb_maintenance add column if not exists parts jsonb;
