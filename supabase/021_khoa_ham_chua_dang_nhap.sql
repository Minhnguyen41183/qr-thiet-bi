-- 021: hàm SECURITY DEFINER chỉ cho người đã đăng nhập gọi; hàm của trigger thì không ai gọi trực tiếp.
-- Trigger vẫn chạy bình thường: Postgres kiểm tra quyền gọi hàm lúc tạo trigger, không phải lúc trigger chạy.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.prorettype = 'trigger'::regtype as trg
           from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.trg then execute format('revoke execute on function %s from authenticated', f.sig);
    else execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
