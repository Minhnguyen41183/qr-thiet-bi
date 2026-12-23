// Chạy: npm i @electric-sql/pglite && node kiem-tra-phan-quyen.mjs
import {PGlite} from '@electric-sql/pglite';import fs from 'fs';
const d=new PGlite();const A='00000000-0000-4000-8000-00000000000';const u=n=>A+n;
await d.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.uid',true),'')::uuid$$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to authenticated,anon;alter default privileges in schema public grant all on tables to anon,authenticated;alter default privileges in schema public grant execute on functions to anon,authenticated;
insert into auth.users select ('${A}'||g)::uuid from generate_series(1,5) g;`);
await d.exec(fs.readFileSync(new URL('./001_schema.sql',import.meta.url),'utf8'));
const as=async(n,sql,role='authenticated')=>{await d.exec(`reset role;set t.uid='${n?u(n):''}';set role ${role}`);try{return (await d.query(sql))}catch(e){return {err:e.message}}finally{await d.exec('reset role')}};
let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'PASS':'FAIL',n,v?'':JSON.stringify(x))};let r;
await as(1,`select create_company('Cty A','QL A')`);await as(2,`select create_company('Cty B','QL B')`);
r=await as(1,`select create_company('Cty C','x')`);ok('một người một công ty',r.err,r);
await d.exec(`reset role;set t.uid='';insert into members(user_id,company_id,full_name,role) select '${u(3)}',id,'Tho A','tho' from companies where name='Cty A';insert into members(user_id,company_id,full_name,role) select '${u(4)}',id,'Tho A2','tho' from companies where name='Cty A'`);
const m1=(await as(1,`insert into machines(code,name,start_meter,last_pm_meter,start_date) values('MX-01','Xuc A',100,100,'2026-12-01') returning *`)).rows[0];
const m2=(await as(2,`insert into machines(code,name,start_date) values('MX-01','Xuc B','2026-12-01') returning *`)).rows[0];ok('hai công ty cùng mã máy',m1&&m2);
r=await as(1,`insert into machines(code,name) values('mx-01','x')`);ok('trùng mã trong công ty bị chặn',r.err,r);
r=await as(3,`insert into machines(code,name) values('Z','x')`);ok('thợ không thêm máy',r.err,r);
const L=(m,dt,v,x='')=>`insert into logs(machine_id,log_date,meter) values('${m.id}','${dt}',${v}) ${x}`;
r=await as(3,L(m1,'2026-12-10',150));ok('thợ nhập giờ',!r.err,r);r=await as(3,L(m1,'2026-12-11',140));ok('số lùi bị chặn',/nhỏ hơn/.test(r.err),r);
r=await as(3,L(m1,'2026-12-05',160));ok('số lớn hơn ngày sau bị chặn',/lớn hơn/.test(r.err),r);r=await as(3,L(m1,'2099-01-01',160));ok('ngày tương lai bị chặn',/chưa tới/.test(r.err),r);
r=await as(3,L(m2,'2026-12-10',50));ok('không nhập vào máy cty khác',r.err,r);
r=await as(3,`insert into logs(company_id,machine_id,log_date,meter) values('${m2.company_id}','${m2.id}','2026-12-10',5)`);ok('giả company_id bị chặn',r.err,r);
r=await as(4,L(m1,'2026-12-10',155,'on conflict(machine_id,log_date) do update set meter=excluded.meter'));ok('thợ khác không ghi đè',r.err,r);
r=await as(3,`insert into logs(machine_id,log_date,meter,created_by) values('${m1.id}','2026-12-10',152,'${u(3)}') on conflict(machine_id,log_date) do update set meter=excluded.meter,created_by=excluded.created_by`);ok('thợ sửa số của mình',!r.err,r);
r=await as(1,`insert into logs(machine_id,log_date,meter,created_by) values('${m1.id}','2026-12-10',153,'${u(1)}') on conflict(machine_id,log_date) do update set meter=excluded.meter,created_by=excluded.created_by`);ok('quản lý ghi đè',!r.err,r);
r=await as(3,`insert into services(machine_id,done_date,meter ) values('${m1.id}','2026-12-12',160)`);ok('thợ ghi bảo dưỡng',!r.err,r);
for(const t of ['companies','members','machines','logs','services']){r=await as(2,`select * from ${t}`);const k=t==='companies'?'id':'company_id';ok('B chỉ thấy dữ liệu B: '+t,!r.err&&r.rows.every(x=>x[k]===m2.company_id),r);r=await as(null,`select * from ${t}`,'anon');ok('chưa đăng nhập bị chặn: '+t,r.err,r)}
r=await as(2,`update logs set meter=1`);ok('B không sửa được A',!r.err&&r.affectedRows===0,r);r=await as(2,`delete from machines where id='${m1.id}'`);ok('B không xóa được A',r.affectedRows===0,r);
r=await as(3,`update members set role='quan_ly'`);ok('thợ không tự nâng quyền',r.err,r);r=await as(1,`update machines set company_id='${m2.company_id}'`);ok('không chuyển máy sang cty khác',r.err,r);r=await as(1,`update machines set operator_id='${u(2)}' where id='${m1.id}'`);ok('không giao máy cho người cty khác',r.err,r);r=await as(1,`update machines set operator_id='${u(3)}' where id='${m1.id}'`);ok('giao máy cho thợ',!r.err&&r.affectedRows===1,r);r=await as(1,`update companies set miss_days=2`);ok('quản lý đặt ngưỡng nhắc',!r.err,r);
r=await as(3,`update companies set name='xx' returning id`);ok('thợ không sửa công ty',r.err||r.rows.length===0,r);
r=await as(1,`select * from machine_status`);ok('trạng thái máy đúng',r.rows?.length===1&&+r.rows[0].cur_meter===160&&+r.rows[0].pm_meter===160,r);r=await as(2,`select * from machine_status`);ok('B không thấy trạng thái A',r.rows?.length===1&&r.rows[0].machine_id===m2.id,r);
await d.exec(`reset role;update members set active=false where user_id='${u(3)}'`);r=await as(3,`select * from machines`);ok('thợ bị khóa không xem được',r.rows?.length===0,r);r=await as(3,L(m1,'2026-12-13',170));ok('thợ bị khóa không nhập được',r.err,r);
r=await as(5,`select * from members`);ok('người lạ không thấy gì',r.rows?.length===0,r);r=await as(null,`select create_company('a b','c')`,'anon');ok('anon không gọi được hàm',r.err,r);
await d.exec(`reset role;delete from auth.users where id='${u(3)}'`);r=await as(1,`select * from services`);ok('xóa thợ vẫn giữ số liệu',r.rows.length===1,r);r=await as(1,`select operator_id from machines`);ok('xóa thợ thì máy còn, bỏ phụ trách',r.rows.length===1&&r.rows[0].operator_id===null,r);
await d.exec(`delete from companies where name='Cty A'`);ok('xóa công ty sạch dữ liệu',(await d.query(`select 1 from logs`)).rows.length===0);console.log('LỖI:',bad)
