// Đọc ảnh/PDF phiếu phụ tùng, hóa đơn thành bảng dòng hàng cho web quản lý thiết bị.
// CHƯA BẬT: cần chọn dịch vụ AI và đặt khóa bí mật trên Supabase (Edge Functions > Secrets), rồi triển khai hàm này.
// Khung dùng Claude (Anthropic): đặt secret ANTHROPIC_API_KEY. Chỉ thành viên đã đăng nhập mới gọi được.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const SCHEMA = {
  type: "object", additionalProperties: false, required: ["rows"],
  properties: { rows: { type: "array", items: { type: "object", additionalProperties: false,
    required: ["equipment_code", "name", "part_code", "unit", "qty", "unit_price"],
    properties: { equipment_code: { type: "string" }, name: { type: "string" }, part_code: { type: "string" }, unit: { type: "string" }, qty: { type: "number" }, unit_price: { type: "number" } } } } },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return out({ error: "Chưa cấu hình dịch vụ đọc ảnh" }, 501);
  // chỉ thành viên web (Quản lý, Lãnh đạo, Thư ký) được dùng
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: ok } = await sb.rpc("tb_is_member");
  if (!ok) return out({ error: "Không có quyền" }, 403);
  const { media_type, data, eq_codes } = await req.json();
  if (!data || String(data).length > 7_000_000) return out({ error: "Ảnh quá lớn hoặc trống" }, 400);
  const isPdf = media_type === "application/pdf";
  const client = new Anthropic({ apiKey: key });
  const msg = await client.beta.messages.create({
    model: "claude-opus-5-5", max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    output_config: { format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: [
      isPdf ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } } : { type: "image", source: { type: "base64", media_type, data } },
      { type: "text", text: "Đây là phiếu giao nhận, hóa đơn hoặc đề nghị cấp phụ tùng, lọc, dầu bảo dưỡng máy thi công. Chép lại từng dòng hàng đúng như trên giấy, không đoán thêm. equipment_code: mã máy của dòng đó nếu phiếu có ghi (các mã máy hợp lệ: " + (eq_codes || []).slice(0, 300).join(", ") + "), không có thì để trống. name: tên hàng. part_code: mã phụ tùng nếu có. unit: đơn vị tính. qty: số lượng thực nhập (nếu có cột xin nhập thì lấy cột đó). unit_price: đơn giá, không có thì 0. Bỏ dòng tổng cộng." },
    ] }],
  } as any);
  if ((msg as any).stop_reason === "refusal") return out({ error: "Không đọc được ảnh này" }, 422);
  const text = (msg.content as any[]).filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return out(JSON.parse(text)); } catch { return out({ error: "Kết quả đọc ảnh không hợp lệ" }, 502); }
});
