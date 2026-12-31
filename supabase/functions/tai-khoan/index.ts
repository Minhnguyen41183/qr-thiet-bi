// Quản lý tạo tài khoản và đặt lại mật khẩu cho nhân viên (web: Quản trị, Người dùng, cài đặt).
// Khóa quản trị chỉ nằm ở máy chủ Supabase, không có trong mã web. Mọi lệnh đều kiểm tra người gọi là P.QLTB.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const ROLES = ['quan_ly', 'lanh_dao', 'van_hanh'];
// Tài khoản số điện thoại lưu bằng email nội bộ này, nên không cần dịch vụ SMS. Phải giống PHONE_DOMAIN trong app.js.
const PHONE_DOMAIN = 'sdt.fecon-ic.invalid';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: CORS });
class Bad extends Error { constructor(m: string, public status = 400) { super(m); } }

const secretKey = () => {
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  return keys.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
};

function loginId(raw: unknown) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.endsWith('@' + PHONE_DOMAIN)) throw new Bad('Email không hợp lệ');
  if (s.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Bad('Email không hợp lệ');
    return { email: s, shown: s };
  }
  const p = s.replace(/[\s.\-()]/g, '').replace(/^(\+84|84)(?=\d{9}$)/, '0');
  if (!/^0[35789]\d{8}$/.test(p)) throw new Bad('Số điện thoại không hợp lệ (cần số di động 10 chữ số)');
  return { email: `${p}@${PHONE_DOMAIN}`, shown: p };
}
function checkPassword(raw: unknown) {
  const p = String(raw ?? '');
  if (p.length < 6 || p.length > 72 || p !== p.trim()) throw new Bad('Mật khẩu cần từ 6 đến 72 ký tự, không có dấu cách ở đầu và cuối');
  return p;
}
function authError(e: { code?: string; message: string }) {
  if (e.code === 'weak_password') return new Bad('Mật khẩu quá yếu, hãy đặt mật khẩu dài hơn, có cả chữ và số');
  if (e.code === 'user_not_found') return new Bad('Không tìm thấy tài khoản này');
  return new Error(e.message);
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'Chỉ nhận POST' });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: who } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!who?.user) throw new Bad('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại', 401);
    const me = await db.from('tb_members').select('role').eq('id', who.user.id).maybeSingle();
    if (me.error) throw me.error;
    if (me.data?.role !== 'quan_ly') throw new Bad('Chỉ P.QLTB mới được quản lý tài khoản', 403);

    const body = await req.json().catch(() => null);
    if (body?.action === 'create') {
      const { email, shown } = loginId(body.login), password = checkPassword(body.password);
      const full_name = String(body.full_name ?? '').trim();
      if (!full_name || full_name.length > 100) throw new Bad('Hãy nhập họ tên');
      if (!ROLES.includes(body.role)) throw new Bad('Vai trò không hợp lệ');

      const attrs = { password, email_confirm: true, user_metadata: { full_name } };
      const made = await db.auth.admin.createUser({ email, ...attrs });
      let id = made.data?.user?.id;
      if (made.error) {
        if (made.error.code !== 'email_exists') throw authError(made.error);
        // Đã có đăng nhập này: còn trong danh sách thì báo trùng, đã bị Gỡ thì mở lại
        for (let page = 1; !id; page++) {
          const l = await db.auth.admin.listUsers({ page, perPage: 1000 });
          if (l.error) throw l.error;
          id = l.data.users.find((u) => u.email === email)?.id;
          if (l.data.users.length < 1000) break;
        }
        if (!id) throw new Error('email_exists nhưng không tìm thấy tài khoản');
        const old = await db.from('tb_members').select('id').eq('id', id).maybeSingle();
        if (old.error) throw old.error;
        if (old.data) throw new Bad(`${shown} đã có tài khoản trong danh sách. Hãy chọn vai trò hoặc bấm Đặt mật khẩu ở dòng đó`, 409);
        const up = await db.auth.admin.updateUserById(id, attrs);
        if (up.error) throw authError(up.error);
      }
      // tb_handle_new_user đã thêm dòng chờ duyệt; ghi đè bằng vai trò được chọn
      const row = await db.from('tb_members').upsert({ id, email: shown, full_name, role: body.role });
      if (row.error) {
        if (!made.error) await db.auth.admin.deleteUser(id!);
        throw row.error;
      }
      return reply(200, { id, login: shown });
    }
    if (body?.action === 'password') {
      const password = checkPassword(body.password), id = String(body.id ?? '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Bad('Không tìm thấy tài khoản này');
      const m = await db.from('tb_members').select('id').eq('id', id).maybeSingle();
      if (m.error) throw m.error;
      if (!m.data) throw new Bad('Không tìm thấy tài khoản này', 404);
      const up = await db.auth.admin.updateUserById(id, { password, email_confirm: true });
      if (up.error) throw authError(up.error);
      return reply(200, { id });
    }
    throw new Bad('Yêu cầu không hợp lệ');
  } catch (e) {
    if (e instanceof Bad) return reply(e.status, { error: e.message });
    console.error('tai-khoan', e);
    return reply(500, { error: 'Máy chủ gặp lỗi, chưa lưu được. Hãy thử lại' });
  }
}

Deno.serve(handle);
