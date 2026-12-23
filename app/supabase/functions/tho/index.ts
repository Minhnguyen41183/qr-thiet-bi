// Quản lý tạo, khóa, đổi mật khẩu tài khoản thợ của công ty mình; ai cũng xóa được tài khoản của chính mình.
import { createClient } from "npm:@supabase/supabase-js@2";
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: H });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
// thợ đăng nhập bằng số điện thoại; email nội bộ này không nhận thư. Phải khớp với app.js
const mail = (phone: string) => `${phone}@tho.quanlythietbi.invalid`;
const phoneOf = (s: unknown) => { const p = String(s ?? "").replace(/\D/g, "").replace(/^84/, "0"); return /^0\d{9}$/.test(p) ? p : null; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return out({ error: "Chưa đăng nhập" }, 401);
    const b = await req.json();
    const { data: me } = await admin.from("members").select("*").eq("user_id", user.id).maybeSingle();

    if (b.act === "xoa_toi") {
      // quản lý cuối cùng xóa tài khoản: xóa luôn công ty, dữ liệu và tài khoản thợ (phải gõ đúng tên công ty)
      if (me?.role === "quan_ly") {
        const { data: ms, error } = await admin.from("members").select("user_id,role").eq("company_id", me.company_id);
        if (error) throw error;
        if (!ms.some((m) => m.role === "quan_ly" && m.user_id !== user.id)) {
          const { data: co } = await admin.from("companies").select("name").eq("id", me.company_id).single();
          if (String(b.confirm ?? "").trim() !== co?.name) return out({ error: "Tên công ty chưa đúng" }, 400);
          for (const m of ms) if (m.user_id !== user.id) { const r = await admin.auth.admin.deleteUser(m.user_id); if (r.error) throw r.error; }
          const d = await admin.from("companies").delete().eq("id", me.company_id); if (d.error) throw d.error;
        }
      }
      const r = await admin.auth.admin.deleteUser(user.id); if (r.error) throw r.error;
      return out({ ok: true });
    }

    if (!me?.active || me.role !== "quan_ly") return out({ error: "Chỉ quản lý được dùng chức năng này" }, 403);
    const pass = String(b.password ?? "");
    if (["tao", "mat_khau"].includes(b.act) && pass.length < 8) return out({ error: "Mật khẩu ít nhất 8 ký tự" }, 400);

    if (b.act === "tao") {
      const phone = phoneOf(b.phone), name = String(b.full_name ?? "").trim();
      if (!phone) return out({ error: "Số điện thoại chưa đúng" }, 400);
      if (!name) return out({ error: "Nhập họ tên thợ" }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email: mail(phone), password: pass, email_confirm: true });
      if (error) return out({ error: /already|exists|registered/i.test(error.message) ? "Số điện thoại này đã có tài khoản" : error.message }, 400);
      const r = await admin.from("members").insert({ user_id: data.user.id, company_id: me.company_id, full_name: name, phone, role: "tho" });
      if (r.error) { await admin.auth.admin.deleteUser(data.user.id); throw r.error; }
      return out({ ok: true });
    }

    // các việc còn lại chỉ áp dụng cho thợ thuộc chính công ty của quản lý
    const { data: w } = await admin.from("members").select("*").eq("user_id", String(b.user_id ?? "")).eq("company_id", me.company_id).eq("role", "tho").maybeSingle();
    if (!w) return out({ error: "Không tìm thấy thợ này" }, 404);
    if (b.act === "mat_khau") { const r = await admin.auth.admin.updateUserById(w.user_id, { password: pass }); if (r.error) throw r.error; }
    else if (b.act === "khoa") { const r = await admin.from("members").update({ active: !!b.active }).eq("user_id", w.user_id); if (r.error) throw r.error; }
    else if (b.act === "xoa") { const r = await admin.auth.admin.deleteUser(w.user_id); if (r.error) throw r.error; }
    else return out({ error: "Yêu cầu không hợp lệ" }, 400);
    return out({ ok: true });
  } catch (e) { console.error(e); return out({ error: "Máy chủ lỗi, thử lại sau" }, 500); }
});
