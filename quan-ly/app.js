// Quản lý thiết bị thi công — toàn bộ logic trang (không cần build).
{
const CFG = window.APP_CONFIG || {};
const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);
const BASE = location.origin + location.pathname;

// ---------- tiện ích ----------
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const pd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
// ngày nghỉ lễ, Tết (máy nghỉ): mặc định theo lịch nghỉ chính thức 2027, sửa được ở Quản trị
const HOL_DEF = [['2027-01-01', '2027-01-03', 'Tết Dương lịch'], ['2027-02-04', '2027-02-10', 'Tết Nguyên đán'], ['2027-04-16', '2027-04-18', 'Giỗ Tổ Hùng Vương'], ['2027-04-30', '2027-05-03', '30/4 – 1/5'], ['2027-07-27', '2027-07-27', 'Ngày Thương binh liệt sĩ'], ['2027-09-02', '2027-09-05', 'Quốc khánh'], ['2027-11-24', '2027-11-24', 'Ngày Văn hóa Việt Nam']].map(([from, to, name]) => ({ from, to, name }));
// lịch âm Việt Nam (thuật toán Hồ Ngọc Đức, múi giờ +7) để tính Tết Nguyên đán, Giỗ Tổ các năm
const LINT = Math.floor, LPI = Math.PI;
const jdFromDate = (dd, mm, yy) => { const a = LINT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3; let jd = dd + LINT((153 * m + 2) / 5) + 365 * y + LINT(y / 4) - LINT(y / 100) + LINT(y / 400) - 32045; if (jd < 2299161) jd = dd + LINT((153 * m + 2) / 5) + 365 * y + LINT(y / 4) - 32083; return jd; };
const jdToDate = jd => { let a, b, c; if (jd > 2299160) { a = jd + 32044; b = LINT((4 * a + 3) / 146097); c = a - LINT((b * 146097) / 4); } else { b = 0; c = jd + 32082; } const d = LINT((4 * c + 3) / 1461), e = c - LINT((1461 * d) / 4), m = LINT((5 * e + 2) / 153); return [e - LINT((153 * m + 2) / 5) + 1, m + 3 - 12 * LINT(m / 10), b * 100 + d - 4800 + LINT(m / 10)]; };
const newMoon = k => { const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = LPI / 180; let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3; Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr); const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3, Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3, F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M) - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr) - 0.0004 * Math.sin(dr * 3 * Mpr) + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr)) - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M)) - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr)) + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2; return Jd1 + C1 - deltat; };
const sunLong = jdn => { const T = (jdn - 2451545.0) / 36525, T2 = T * T, dr = LPI / 180, M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2; let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M); let L = (L0 + DL) * dr; L = L - LPI * 2 * LINT(L / (LPI * 2)); return LINT(L / LPI * 6); };
const nmDay = k => LINT(newMoon(k) + 0.5 + 7 / 24), slDay = d => sunLong(d - 0.5 - 7 / 24);
const m11 = yy => { const off = jdFromDate(31, 12, yy) - 2415021, k = LINT(off / 29.530588853); let nm = nmDay(k); if (slDay(nm) >= 9) nm = nmDay(k - 1); return nm; };
const leapOff = a11 => { const k = LINT((a11 - 2415021.076998695) / 29.530588853 + 0.5); let last = 0, i = 1, arc = slDay(nmDay(k + i)); do { last = arc; i++; arc = slDay(nmDay(k + i)); } while (arc != last && i < 14); return i - 1; };
// âm -> dương
function lunar2solar(ld, lm, ly, leap = 0) { let a11, b11; if (lm < 11) { a11 = m11(ly - 1); b11 = m11(ly); } else { a11 = m11(ly); b11 = m11(ly + 1); } const k = LINT(0.5 + (a11 - 2415021.076998695) / 29.530588853); let off = lm - 11; if (off < 0) off += 12; if (b11 - a11 > 365) { const lo = leapOff(a11); let lp = lo - 2; if (lp < 0) lp += 12; if (leap != 0 && lm != lp) return null; else if (leap != 0 || off >= lo) off += 1; } const md = nmDay(k + off); return jdToDate(md + ld - 1); }
const lunarYmd = (d, m, y) => { const r = lunar2solar(d, m, y); return r ? `${r[2]}-${String(r[1]).padStart(2, '0')}-${String(r[0]).padStart(2, '0')}` : null; };
// lịch nghỉ tự tính cho năm chưa nhập: Tết Dương lịch, Tết Nguyên đán (28 Chạp – mùng 5), Giỗ Tổ 10/3 âm, 30/4 – 1/5, 27/7, 2/9 – 3/9, 24/11
function autoHol(y) {
  const T = lunarYmd(1, 1, y), G = lunarYmd(10, 3, y), o = [[`${y}-01-01`, `${y}-01-01`, 'Tết Dương lịch'], [addD(T, -2), addD(T, 4), 'Tết Nguyên đán'], [G, G, 'Giỗ Tổ Hùng Vương'], [`${y}-04-30`, `${y}-05-01`, '30/4 – 1/5'], [`${y}-09-02`, `${y}-09-03`, 'Quốc khánh']];
  if (y >= 2027) o.push([`${y}-07-27`, `${y}-07-27`, 'Ngày Thương binh liệt sĩ'], [`${y}-11-24`, `${y}-11-24`, 'Ngày Văn hóa Việt Nam']);
  // nghỉ bù (BLLĐ 2019, Đ.111 k.3): ngày lễ trùng Chủ nhật thì nghỉ bù ngày làm việc kế tiếp, không trùng Chủ nhật, ngày lễ khác. Tết đã gồm 7 ngày liền nên không bù thêm
  const on = new Set(), sun = s => pd(s).getDay() === 0;
  for (const [a, b] of o) for (let x = a; x <= b; x = addD(x, 1)) on.add(x);
  for (const [a, b, name] of o.filter(h => h[2] !== 'Tết Nguyên đán')) for (let x = a; x <= b; x = addD(x, 1)) if (sun(x)) {
    let z = addD(b, 1); while (sun(z) || on.has(z)) z = addD(z, 1); on.add(z); o.push([z, z, 'Nghỉ bù ' + name]); }
  return o.map(([from, to, name]) => ({ from, to, name, auto: true })).sort((a, b) => a.from.localeCompare(b.from));
}
let HOL_C = null, HOL_K = '';
const c0h = () => Array.isArray(S.set?.holidays) ? S.set.holidays : null;
const hols = () => { const sv = Array.isArray(S.set?.holidays) ? S.set.holidays : HOL_DEF, k = JSON.stringify(sv); if (HOL_C && HOL_K === k) return HOL_C;
  const ys = new Set(sv.map(h => +h.from.slice(0, 4))), out = [...sv]; for (let y = 2025; y <= 2040; y++) if (!ys.has(y)) out.push(...autoHol(y));
  HOL_K = k; return HOL_C = out.sort((a, b) => a.from.localeCompare(b.from)); };
const isHol = d => hols().some(h => d >= h.from && d <= h.to);
const holIn = (a, b) => { let n = 0; for (const h of hols()) { const x = h.from > a ? h.from : a, y = h.to < b ? h.to : b; if (x <= y) n += diff(x, y) + 1; } return n; };
// cộng n ngày máy chạy, bỏ qua ngày nghỉ lễ, Tết
const runAdd = (s, n) => { let d = s, k = 0; while (n > 0 && k++ < 2000) { d = addD(d, 1); if (!isHol(d)) n--; } return d; };
const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const fd = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
const nf = (n, d = 0) => (+n || 0).toLocaleString('vi-VN', { maximumFractionDigits: d });
const vnd = n => nf(n) + ' đ';
const trd = n => nf((+n || 0) / 1e6, 1) + ' tr';
const pct = x => nf(x * 100) + '%';
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GROUPS = ['Máy lu rung', 'Máy đào bánh xích', 'Máy khoan cọc nhồi', 'Cẩu bánh xích', 'Máy ép cọc', 'Máy ủi', 'Ô tô tự đổ', 'Máy phát điện', 'Khác'];
// tình trạng chính của máy = tình trạng ngày gần nhất ở Giờ, nhiên liệu (máy chủ tự đồng bộ tb_equipment.status theo, migration 029)
const EQST = ['Hoạt động', 'Chờ việc', 'Đang sửa chữa', 'Đang bảo dưỡng', 'Dừng sử dụng'], ST2H = { 'Hoạt động': 'L', 'Chờ việc': 'C', 'Đang sửa chữa': 'H', 'Đang bảo dưỡng': 'B' };
const HST = { L: 'Hoạt động', C: 'Chờ việc', H: 'Sửa chữa', B: 'Bảo dưỡng' };
const LVL = { red: 'Quá hạn', amb: 'Sắp đến hạn', ok: 'Trong hạn', info: 'Cần nhập', na: 'Không áp dụng' };
const ROLE = { quan_ly: 'P.QLTB (toàn quyền)', lanh_dao: 'BLĐ (chỉ xem báo cáo)', van_hanh: 'Thợ vận hành (dùng chung)', tho: 'Thư ký P.QLTB', cho_duyet: 'Chờ duyệt' };

function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
const msg = e => (e && (e.message || e.error_description)) || String(e);
// Tài khoản số điện thoại lưu bằng email nội bộ (không gửi thư, không cần SMS). Phải giống PHONE_DOMAIN trong supabase/functions/tai-khoan
const PHONE_DOMAIN = 'sdt.fecon-ic.invalid';
const loginEmail = s => { s = s.trim(); if (s.includes('@')) return s; const p = s.replace(/[\s.\-()]/g, '').replace(/^(\+84|84)(?=\d{9}$)/, '0'); return /^0[35789]\d{8}$/.test(p) ? `${p}@${PHONE_DOMAIN}` : null; };
const loginName = e => (e || '').replace('@' + PHONE_DOMAIN, '');
// gọi hàm máy chủ quản lý tài khoản, lấy đúng câu báo lỗi của máy chủ
async function account(body) {
  const { data, error } = await sb.functions.invoke('tai-khoan', { body });
  if (!error) return data;
  const t = await error.context?.json?.().catch(() => null);
  throw new Error(t?.error || (navigator.onLine ? 'Chưa kết nối được máy chủ tạo tài khoản, hãy thử lại' : 'Chưa có mạng, hãy thử lại khi có sóng'));
}
const newPass = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint32Array(8)), n => c[n % c.length]).join(''); };
async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
async function all(table, sel = '*', f = x => x) { // đọc hết các dòng (vượt giới hạn 1000 dòng)
  const out = []; for (let i = 0; ; i += 1000) { const d = await q(f(sb.from(table).select(sel)).range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; }
}

// ---------- trạng thái ----------
const COMPANY_DEF = 'Công ty CP Xây dựng Hạ tầng FECON';
const SINGLE_CO = true; // vận hành nội bộ 1 công ty (FECON IC), giữ cấu trúc DB để mở rộng sau
const curWkIdx = d => { const day = +d.slice(8, 10); return day <= 8 ? 0 : day <= 16 ? 1 : day <= 23 ? 2 : 3; };
const weeksOf = mo => { const end = ymd(new Date(+mo.slice(0, 4), +mo.slice(5, 7), 0)); return [[mo + '-01', mo + '-08'], [mo + '-09', mo + '-16'], [mo + '-17', mo + '-23'], [mo + '-24', end]]; };
const gioDate = () => { if (F.gioMode === 'day') return F.date; const wk = weeksOf(F.gmo || today().slice(0, 7))[F.gwk ?? curWkIdx(today())] || weeksOf(today().slice(0, 7))[0]; return wk[1] > today() ? today() : wk[1]; };
const S = { user: null, prof: null, set: {}, eq: [], byId: {}, byCode: {}, st: {} };
const F = { rs: '', q: '', g: '', date: today(), gioMode: 'week', gmo: today().slice(0, 7), gwk: curWkIdx(today()), gmiss: false, kmode: 'site', ksite: '', eq: '', from: addD(today(), -365), to: today(), rq: '', ef: '', et: '', tk: '', teq: '', pq: '', pc: '' };
let V = {};   // dữ liệu tạm của trang đang xem
let D = {};   // giờ đang nhập dở trên bảng tuần/ngày
// Lãnh đạo xem như quản lý (kể cả chi phí, báo cáo) nhưng không thêm, sửa, xóa
const ro = () => S.prof?.role === 'lanh_dao';
const mgr = () => S.prof?.role === 'quan_ly' || ro();
// Thợ vận hành: nhiều người dùng chung một tài khoản, chỉ khai giờ, tình trạng, dầu và bảo dưỡng qua các hàm tb_vh_* (xem 025_tho_van_hanh.sql)
const vh = () => S.prof?.role === 'van_hanh';
const VH_OK = new Set(['close', 'logout', 'net-retry', 'q-retry', 'q-del', 'tho-hours', 'vh-maint', 'vm-add', 'vm-rm']);
// BLĐ chỉ mở được các trang báo cáo và hồ sơ máy mở từ báo cáo
const roPage = h => !h || h.startsWith('tb-') || GRP[h] === 'bao-cao';
const RO_OK = new Set(['close', 'dd', 'wc', 'preset', 'net-retry', 'gio-mode', 'gio-miss', 'gio-wk', 'kho-mode', 'print', 'export', 'doc-files', 'cert-files', 'logout', 'pend-list', 'tpl', 'kt', 'kh-xls', 'kh-live', 'd6-xls', 'gs-xls', 'sc-xls', 'cb-xls', 'tt-xls', 'kdbh-xls', 'gm-xls']);
// lọc theo công ty đang chọn (chế độ 1 công ty: luôn xem toàn bộ)
const coOk = c => SINGLE_CO || !F.co || !c || c === F.co;
const inCo = id => { const e = S.byId[id]; return !!e && coOk(e.company_id); };
const defCo = () => F.co || S.cos?.[0]?.id || null;
// tên công ty ghi trên báo cáo
const repCo = () => (!SINGLE_CO && coName(F.co)) || cfg().company || S.cos?.[0]?.name || COMPANY_DEF;
const coName = id => S.cos?.find(c => c.id === id)?.name || '';
const coSel = v => !SINGLE_CO && S.cos?.length > 1 ? sel('company_id', 'Công ty', S.cos.map(c => [c.id, c.name]), v || defCo()) : '';
const cfg = () => ({ warn_hours: 25, warn_days: 30, std_hours: 8, work_days: 26, fuel_price: 20000, replace_pct: 30, company: COMPANY_DEF, ...S.set });
// hd = có hư hỏng nhưng máy vẫn hoạt động (không tính ngày dừng); cho, dang = máy dừng, web tính ngày dừng từ stop_date tới ngày xong
const RST = { hd: 'Hoạt động (máy vẫn chạy)', cho: 'Chờ sửa', dang: 'Đang sửa', xong: 'Đã xong' }, RSL = { hd: 'info', cho: 'red', dang: 'amb', xong: 'ok' };
const repStop = r => r.status === 'cho' || r.status === 'dang', defSt = id => (S.open || []).some(r => r.equipment_id === id && repStop(r)) ? 'H' : S.byId?.[id]?.status === 'Chờ việc' ? 'C' : 'L';
// số ngày dừng: cộng dồn các đoạn dừng (stop_date tới ngày máy chạy lại / xong)
const addDown = (r, to) => (+r.down_days || 0) + (r.stop_date ? Math.max(1, diff(r.stop_date, to)) : 0);

// cùng thứ tự với fetchCore
const fetchCoreVh = async () => { const c = await q(sb.rpc('tb_vh_core')); return [c.eq, c.st, c.set, [], [], [], c.logs, [], [], [], [], [], [], null, c.kits, null, c.caps, c.parts]; };
const fetchCore = () => vh() ? fetchCoreVh() : Promise.all([
    all('tb_equipment', '*', x => x.order('code')),
    all('tb_v_status'),
    q(sb.from('tb_settings').select('*').eq('id', 1).maybeSingle()),
    q(sb.from('tb_repairs').select('id,equipment_id,repair_date,title,status,reported_by,stop_date,down_days').neq('status', 'xong').order('repair_date')),
    q(sb.from('tb_pm_tasks').select('*').order('interval_h').order('sort')),
    q(sb.from('tb_v_stock').select('id,code,name,unit,on_hand,min_qty,company_id').gt('min_qty', 0)).catch(() => []),
    q(sb.from('tb_hour_logs').select('equipment_id,log_date,meter').gte('log_date', addD(today(), -14)).not('meter', 'is', null).order('log_date')).catch(() => []),
    q(sb.from('tb_checks').select('*').gte('check_date', addD(today(), -1)).order('created_at')).catch(() => []),
    q(sb.from('tb_operators').select('*').order('full_name')).catch(() => []),
    mgr() ? q(sb.from('tb_repairs').select('id,equipment_id,repair_date,title,labor_cost,repair_items:tb_repair_items(qty,unit_price)').eq('approval', 'cho').order('repair_date')).catch(() => []) : [],
    mgr() ? q(sb.rpc('tb_efficiency', { p_from: addD(today(), -364), p_to: today() })).catch(() => []) : [],
    q(sb.from('tb_companies').select('*').order('sort').order('created_at')).catch(() => []),
    q(sb.from('tb_transfers').select('*').eq('status', 'ke_hoach').order('move_date')).catch(() => []),
    q(sb.from('tb_projects').select('*').order('name')).catch(() => null),
    all('tb_pm_kits', '*', x => x.order('sort')).catch(() => []),
    q(sb.from('tb_v_stock_site').select('*').order('site').order('name')).catch(() => null),
    all('tb_maintenance', 'equipment_id,done_date,meter,level,cap', x => x.gt('meter', 0).order('done_date', { ascending: false }).order('meter', { ascending: false })).catch(() => []),
  ]);
async function loadCore() {
  let core; const uid = S.user.id;
  try { if (!navigator.onLine) throw new Error('offline'); core = await fetchCore(); S.off = null; if (S.user?.id === uid) snapPut({ uid, user: { id: uid, email: S.user.email }, prof: S.prof, at: Date.now(), core }); }
  catch (e) { if (!offline(e)) throw e; const s = await snapGet(); if (s?.uid !== uid) throw e; core = s.core; S.off = s.at; }
  const [eq, st, set, op, tk, stk, rl, ck, ops, pend, y12, cos, trp, pj, kits, stkSite, mtCaps, vhParts] = core; drawNet();
  S.vhParts = vhParts || []; S.caps = mtCaps || [];
  [S.rl, S.ck, S.ops, S.pend, S.y12, S.trp] = [rl, ck, ops, pend, y12, trp || []]; S.pj = pj;
  S.kitsBy = {}; (kits || []).forEach(k => (S.kitsBy[k.equipment_id] ??= []).push(k));
  S.stkSite = stkSite; // null nếu chưa chạy migration 022_kho_du_an.sql
  S.lastCap = {}; (mtCaps || []).forEach(m => { if (!S.lastCap[m.equipment_id]) S.lastCap[m.equipment_id] = m.cap || (+m.level >= 500 ? 'C2' : 'C1'); });
  S.open = op; S.tasks = tk || []; S.set = set || {}; S.byId = {}; S.byCode = {}; S.st = {};
  const myCos = S.prof?.companies?.length ? S.prof.companies : null;
  S.cos = (cos || []).filter(c => !myCos || myCos.includes(c.id));
  F.co = '';
  eq.forEach(e => { S.byId[e.id] = e; S.byCode[e.code] = e; });
  S.allEq = eq; S.eq = eq.filter(e => inCo(e.id));
  S.low = (stk || []).filter(x => +x.on_hand <= +x.min_qty && coOk(x.company_id)); S.ops = (ops || []).filter(o => coOk(o.company_id));
  st.forEach(s => S.st[s.equipment_id] = s);
  const ttl = repCo(); $('#company').textContent = ttl; document.title = ttl;
  updateGioBadge();
}

// kiểm tra tiến độ chốt giờ theo tuần BM04a (4 tuần/tháng: 1-8, 9-16, 17-23, 24-cuối tháng)
function hasLogBetween(eid, a, b) {
  if ((S.rl || []).some(l => l.equipment_id === eid && l.log_date >= a && l.log_date <= b)) return true;
  const ld = S.st[eid]?.last_log_date;
  return !!(ld && ld >= a && ld <= b);
}
const isKhoSite = s => !String(s || '').trim() || /^(kho|xưởng|bãi|chờ thanh lý)/i.test(String(s || '').trim());
// máy phụ trợ không theo dõi giờ hàng ngày/tuần và không bảo dưỡng định kỳ C1/C2
function noTrack(e) {
  if (!e) return true;
  // có danh mục thiết bị chính (BM04a) thì chỉ máy trong danh mục mới theo dõi giờ, nhiên liệu, bảo dưỡng và báo cáo
  if (S.eq.some(x => x.is_main)) return !e.is_main;
  const g = String(e.grp || '').trim(), n = String(e.name || '').trim();
  if (/^(chi phí chung|máy bơm vữa|máy bơm|máy phát hàn|máy hàn|trạm trộn)$/i.test(g)) return true;
  if (/máy phát hàn|máy hàn|bơm vữa|trạm trộn|máy phát nhỏ/i.test(n)) return true;
  if (/^máy phát điện$/i.test(g)) {
    const kva = (n.match(/(\d+)\s*kva/i) || [])[1];
    return !kva || +kva < 100;
  }
  return false;
}
function bm04Status() {
  const t = today(), mo = t.slice(0, 7), wks = weeksOf(mo), wi = curWkIdx(t), [ws, we] = wks[wi], left = diff(t, we);
  const pmo = wi > 0 ? mo : ymd(new Date(+mo.slice(0, 4), +mo.slice(5, 7) - 2, 1)).slice(0, 7), pwi = wi > 0 ? wi - 1 : 3;
  const [pws, pwe] = weeksOf(pmo)[pwi], past = diff(pwe, t);
  // có danh mục BM04a thì đếm đúng các máy chính đang dùng (khớp với danh sách nhập giờ bên dưới)
  const bmPool = S.eq.some(x => x.is_main) ? S.eq.filter(e => e.status !== 'Dừng sử dụng' && !noTrack(e)) : S.eq.filter(e => e.use_unit && e.status !== 'Dừng sử dụng' && !noTrack(e) && !isKhoSite(e.site));
  const act = bmPool.length ? bmPool : S.eq.filter(e => e.status !== 'Dừng sử dụng' && !noTrack(e) && !isKhoSite(e.site));
  const curMiss = act.filter(e => !hasLogBetween(e.id, ws, we));
  const prevMiss = past >= 1 && past <= 3 ? act.filter(e => !hasLogBetween(e.id, pws, pwe)) : [];
  return { mo, wi, ws, we, left, curMiss, total: act.length, pmo, pwi, pws, pwe, past, prevMiss };
}
function updateGioBadge() {
  const nav = $('#nav a[data-g="gio"]'); if (!nav) return;
  const b = bm04Status();
  if (b.prevMiss.length) { nav.dataset.badge = String(b.prevMiss.length); nav.dataset.badgeLvl = 'red'; nav.title = `Còn ${b.prevMiss.length} máy chưa chốt giờ Tuần ${b.pwi + 1} (BM04a)`; }
  else if (b.left <= 1 && b.curMiss.length) { nav.dataset.badge = String(b.curMiss.length); nav.dataset.badgeLvl = b.left === 0 ? 'red' : 'amb'; nav.title = `${b.left === 0 ? 'Hôm nay' : 'Ngày mai'} đến hạn chốt giờ Tuần ${b.wi + 1} (BM04a): còn ${b.curMiss.length} máy`; }
  else { delete nav.dataset.badge; delete nav.dataset.badgeLvl; nav.title = ''; }
}

// ---------- tính cảnh báo ----------
// cấp lần tới theo quy trình công ty: luân phiên C1 (thay dầu) và C2 (thay dầu + lọc)
function tier(next, s = {}, iv = 250, base = 0) {
  for (const L of [2000, 1000, 500]) { const last = s['last_' + L] ?? base; if (next - last >= L - iv / 2) return L; }
  return 250;
}
const nextCapOf = eid => S.lastCap?.[eid] === 'C1' ? 'C2' : 'C1';
// danh mục việc theo nhóm máy
const TKEYS = { chung: 'Chung (động cơ, mọi máy)', 'đào': 'Máy đào', lu: 'Máy lu', khoan: 'Máy khoan cọc nhồi', 'cẩu': 'Cẩu bánh xích' };
const tkey = g => { const x = ' ' + String(g || '').toLowerCase() + ' '; return x.includes('khoan') ? 'khoan' : x.includes('cẩu') ? 'cẩu' : x.includes('đào') ? 'đào' : / lu /.test(x) ? 'lu' : ''; };
// brands: 'Sany,XCMG' chỉ áp dụng cho các hãng này; '!Sany,XCMG' áp dụng cho mọi hãng trừ các hãng này
const brandOk = (t, e) => { const b = String(t.brands || '').trim(); if (!b) return true; const neg = b[0] === '!', L = b.replace(/^!/, '').split(',').map(x => norm(x)).filter(Boolean), hit = L.some(x => norm(e?.brand).includes(x)); return neg ? !hit : hit; };
const tasksFor = e => (S.tasks || []).filter(t => (t.grp_key === 'chung' || t.grp_key === tkey(e?.grp)) && brandOk(t, e)).sort((a, b) => a.interval_h - b.interval_h || (a.grp_key === 'chung') - (b.grp_key === 'chung') || a.sort - b.sort);
function info(e) {
  const c = cfg(), s = S.st[e.id] || {}, t = today(), nt = noTrack(e), u = e.pm_unit === 'km' ? 'km' : 'h';
  const cur = +s.cur_meter || +e.meter0 || 0;
  const lastPM = s.last_pm_meter != null ? +s.last_pm_meter : (+e.pm0 || +e.meter0 || 0);
  const iv = +e.pm_interval || 250, next = lastPM + iv, remain = next - cur, avg = +s.avg_per_day || 0;
  const eta = avg > 0 && remain > 0 ? addD(t, Math.ceil(remain / avg)) : null;
  const cap = nextCapOf(e.id);
  const pm = nt
    ? { lvl: 'na', next: 0, remain: 0, eta: null, cap: '', tier: 250, lastPM: 0, iv: 0, u, done: 0, na: 1 }
    : { lvl: remain <= 0 ? 'red' : remain <= c.warn_hours ? 'amb' : 'ok', next, remain, eta, cap, tier: cap === 'C2' ? 500 : 250, lastPM, iv, u, done: Math.min(1, Math.max(0, (cur - lastPM) / iv)) };
  const cert = (need, exp, no, wait) => { if (!need) return { lvl: 'na' }; if (!exp) return { lvl: 'red', miss: 1, wait: !!wait }; const d = diff(t, exp); const lvl = d < 0 ? 'red' : d <= c.warn_days ? 'amb' : 'ok'; return { lvl, days: d, exp, no, wait: !!wait && lvl !== 'ok' }; };
  const active = e.status === 'Hoạt động';
  return { cur, avg, pm, kd: cert(e.need_kd, s.kd_expiry, s.kd_number, e.kd_wait), bh: cert(e.need_bh, s.bh_expiry, s.bh_number, e.bh_wait), last: s.last_log_date, stale: active && !nt && (!s.last_log_date || diff(s.last_log_date, t) >= 8) };
}
// giá trị máy theo khấu hao đường thẳng
function worth(e) { const v = +e.value || 0; if (!v) return null; const life = +e.life_years || 10, start = e.buy_date || (e.year ? e.year + '-07-01' : null); const age = start ? Math.max(0, diff(start, today()) / 365) : 0; return { value: v, age, rest: Math.max(0, v * (1 - age / life)), life }; }
// máy còn từ 20 ngày trở xuống là hết hạn kiểm định / bảo hiểm (gồm máy đã hết hạn), bỏ máy đã ghi 'mua khi có dự án mới'
const CERT_SOON = 20, certSoon = L => L.filter(e => e.status !== 'Dừng sử dụng').flatMap(e => { const f = info(e); return [['Kiểm định', f.kd], ['Bảo hiểm', f.bh]].filter(([, x]) => x.exp && !x.wait && x.days <= CERT_SOON).map(([k, x]) => ({ e, k, x })); }).sort((a, b) => a.x.days - b.x.days);
const certTxt = x => (x.lvl === 'na' ? 'Không áp dụng' : x.miss ? 'Thiếu hồ sơ: máy phải có giấy nhưng chưa nhập' : x.days < 0 ? `Hết hạn ${-x.days} ngày (${fd(x.exp)})` : `Còn ${x.days} ngày (${fd(x.exp)})`) + (x.wait ? ' · mua khi có dự án mới' : '');
const pmTxt = p => { if (p.lvl === 'na') return 'Không áp dụng'; const u = p.u === 'km' ? 'km' : 'giờ', v = p.u || 'h'; return (p.remain <= 0 ? `Quá ${nf(-p.remain)} ${u}, mốc ${nf(p.next)} ${v}` : `Còn ${nf(p.remain)} ${u}, mốc ${nf(p.next)} ${v}`) + (p.eta ? `, dự kiến ${fd(p.eta)}` : ''); };
function warns(extra = []) {
  const out = [...extra];
  for (const r of S.open || []) { const e = S.byId[r.equipment_id]; if (!e || !inCo(e.id)) continue; const d = diff(r.repair_date, today());
    out.push({ e, lvl: r.status === 'cho' ? 'red' : 'amb', k: r.status === 'cho' ? 'Báo hỏng, chờ sửa' : r.status === 'hd' ? 'Có hư hỏng, máy vẫn chạy' : 'Đang sửa chữa', pl: r.status === 'cho' ? 'Chờ sửa' : r.status === 'hd' ? 'Theo dõi' : 'Đang sửa', t: `${r.title} · ${d ? d + ' ngày' : 'hôm nay'}${r.reported_by ? ' · ' + r.reported_by : ''}`, act: 'edit-rep', rid: r.id, o: -d - 1e4 }); }
  const stale = [];
  for (const e of S.eq) {
    if (e.status === 'Dừng sử dụng') continue;
    const f = info(e);
    if (f.pm.lvl !== 'ok' && f.pm.lvl !== 'na') out.push({ e, lvl: f.pm.lvl, k: `Bảo dưỡng ${f.pm.cap} (${f.pm.cap === 'C2' ? 'dầu + lọc' : 'thay dầu'})`, t: pmTxt(f.pm), act: 'add-maint', o: f.pm.remain });
    for (const [k, n] of [['kd', 'Kiểm định'], ['bh', 'Bảo hiểm']]) { const x = f[k], tp = x.wait && (S.trp || []).find(t => t.equipment_id === e.id && t.to_site !== e.site); if ((x.lvl === 'red' || x.lvl === 'amb') && (!x.wait || tp)) out.push({ e, lvl: tp ? 'red' : x.lvl, k: n, t: certTxt(x) + (tp ? ` · sắp điều chuyển sang ${tp.to_site} ngày ${fd(tp.move_date)}: cần mua` : ''), pl: x.miss ? 'Thiếu hồ sơ' : undefined, act: 'add-cert', kind: k.toUpperCase(), o: x.miss ? 9e3 : x.days * 10 }); }
    if (f.stale) stale.push(e);
    if (mgr() && !noTrack(e) && !(S.kitsBy?.[e.id] || []).length) out.push({ e, lvl: 'info', k: 'Bảo dưỡng: chưa có định mức vật tư C1/C2', t: 'Phiếu bảo dưỡng của máy này sẽ chưa có dòng vật tư mặc định', act: 'kit', bl: 'Nhập định mức', o: 5e3 });
  }
  const bm = bm04Status();
  if (bm.prevMiss.length) out.push({ where: bm.prevMiss.length + ' máy', lvl: 'red', k: `Chưa chốt giờ Tuần ${bm.pwi + 1} (BM04a)`, pl: 'Quá hạn tuần', t: `Tuần ${bm.pwi + 1} (${fd(bm.pws).slice(0, 5)}–${fd(bm.pwe).slice(0, 5)}) còn ${bm.prevMiss.length}/${bm.total} máy chưa nhập giờ: ${bm.prevMiss.slice(0, 10).map(e => e.code).join(', ')}${bm.prevMiss.length > 10 ? '…' : ''}`, act: 'gio-wk', k2: bm.pmo + '|' + bm.pwi, bl: `Chốt Tuần ${bm.pwi + 1}`, o: -600 });
  if (bm.left <= 1 && bm.curMiss.length) out.push({ where: bm.curMiss.length + ' máy', lvl: bm.left === 0 ? 'red' : 'amb', k: bm.left === 0 ? `Hạn chốt giờ Tuần ${bm.wi + 1} (BM04a) hôm nay` : `Sắp đến hạn chốt Tuần ${bm.wi + 1} (BM04a) ngày mai`, pl: bm.left === 0 ? 'Chốt hôm nay' : 'Nhắc cuối tuần', t: `Tuần ${bm.wi + 1} (${fd(bm.ws).slice(0, 5)}–${fd(bm.we).slice(0, 5)}): còn ${bm.curMiss.length}/${bm.total} máy chưa có số liệu trong tuần (${bm.curMiss.slice(0, 10).map(e => e.code).join(', ')}${bm.curMiss.length > 10 ? '…' : ''}).`, act: 'gio-wk', k2: bm.mo + '|' + bm.wi, bl: `Nhập Tuần ${bm.wi + 1}`, o: bm.left === 0 ? -500 : -150 });
  if (stale.length && !bm.prevMiss.length && !(bm.left <= 1 && bm.curMiss.length)) out.push({ where: stale.length + ' máy', lvl: 'info', k: 'Giờ hoạt động', t: `${stale.length} máy chưa nhập giờ trên 1 tuần: ${stale.slice(0, 12).map(e => e.code).join(', ')}${stale.length > 12 ? '…' : ''}`, href: '#gio', hl: 'Nhập giờ', o: 0 });
  // đồng hồ giờ tăng bất thường (quá 24 giờ mỗi ngày) trong 14 ngày gần đây
  const byE = {}; (S.rl || []).forEach(l => (byE[l.equipment_id] ??= []).push(l));
  for (const [eid, a] of Object.entries(byE)) { const e = S.byId[eid]; if (!e || !inCo(eid) || e.pm_unit === 'km') continue;
    for (let i = 1; i < a.length; i++) { const d = Math.max(1, diff(a[i - 1].log_date, a[i].log_date)), h = a[i].meter - a[i - 1].meter;
      if (h > 24 * d) { out.push({ e, lvl: 'red', k: 'Đồng hồ giờ bất thường', t: `Tăng ${nf(h, 1)} giờ trong ${d} ngày (${fd(a[i - 1].log_date)} đến ${fd(a[i].log_date)}). Kiểm tra lại số nhập.`, href: '#tb-' + encodeURIComponent(e.code), hl: 'Xem máy', o: -h }); break; } } }
  // kiểm tra trước ca
  const ck = {}; (S.ck || []).forEach(c => ck[c.equipment_id] = c);
  for (const e of S.eq) { if (e.status !== 'Hoạt động') continue; const c = ck[e.id];
    // không đạt: hiện tới khi đã lập phiếu báo hỏng cho máy từ ngày kiểm tra (hoặc lần kiểm tra sau đạt)
    if (c && !c.ok && !(S.open || []).some(r => r.equipment_id === e.id && r.repair_date >= c.check_date)) out.push({ e, lvl: 'red', k: 'Kiểm tra trước ca có mục không đạt', pl: 'Không đạt', t: `${fd(c.check_date)}${c.checked_by ? ' · ' + c.checked_by : ''} · Mục không đạt: ${(c.failed || []).join('; ')}${c.note ? ' · Ghi chú: ' + c.note : ''}`, act: 'report', bl: 'Lập báo hỏng', o: -2e4 });
    else if (CHK_STRICT(e) && !(c && c.check_date === today())) out.push({ e, lvl: 'info', k: 'Kiểm tra trước ca', t: 'Hôm nay chưa kiểm tra trước ca', pl: 'Cần làm', act: 'check', bl: 'Kiểm tra', o: 1 }); }
  // chứng chỉ thợ vận hành
  const c0 = cfg();
  (S.ops || []).forEach(o => { if (!o.cert_expiry) return; const d = diff(today(), o.cert_expiry); if (d > c0.warn_days) return;
    out.push({ e: S.byId[o.equipment_id], where: o.full_name, lvl: d < 0 ? 'red' : 'amb', k: 'Chứng chỉ vận hành', t: `${o.full_name}${o.cert_type ? ' · ' + o.cert_type : ''}: ${d < 0 ? 'hết hạn ' + -d + ' ngày' : 'còn ' + d + ' ngày'} (${fd(o.cert_expiry)})`, href: '#tho-vh', hl: 'Thợ vận hành', o: d * 10 }); });
  (S.trp || []).forEach(t => { const e = S.byId[t.equipment_id]; if (!e || !inCo(e.id)) return; const d = diff(today(), t.move_date); if (d > 3) return;
    out.push({ e, lvl: d < 0 ? 'red' : 'amb', k: d < 0 ? 'Kế hoạch điều chuyển quá ngày, chưa xác nhận' : 'Sắp điều chuyển', t: `${esc(e.site || '?')} → ${t.to_site} · ${fd(t.move_date)}`, href: '#dieu-chuyen', pl: d < 0 ? 'Chưa chuyển' : 'Sắp chuyển', o: d }); });
  (S.pend || []).forEach(r => { const e = S.byId[r.equipment_id], c = rTotal(r); if (!e || !c || !inCo(e.id)) return; out.push({ e, lvl: 'amb', k: 'Chờ duyệt chi phí sửa chữa', t: `${r.title} · ${fd(r.repair_date)} · ${vnd(c)}`, act: 'approve', rid: r.id, bl: 'Duyệt', pl: 'Chờ duyệt', o: -c / 1e6 }); });
  // đánh giá máy không hiệu quả: sửa chữa 12 tháng so với nguyên giá (vàng > 15%, đỏ > replace_pct mặc định 30% theo NĐ 186/2025)
  (S.y12 || []).forEach(x => { const e = S.byId[x.equipment_id]; if (!e || !inCo(e.id) || e.status === 'Dừng sử dụng') return; const v = worth(e); if (!v) return; const r12 = +x.repair_cost || 0, ratio = r12 / v.value, redLim = (+c0.replace_pct || 30) / 100, warnLim = Math.min(0.15, redLim / 2);
    if (ratio > redLim) out.push({ e, lvl: 'red', k: 'Cân nhắc đại tu, thanh lý', pl: 'Vượt ngưỡng', t: `Sửa chữa 12 tháng ${trd(r12)} = ${pct(ratio)} nguyên giá (${trd(v.value)}), vượt ngưỡng ${pct(redLim)}`, href: '#tb-' + encodeURIComponent(e.code), hl: 'Xem máy', o: 4e3 });
    else if (ratio > warnLim) out.push({ e, lvl: 'amb', k: 'Chi phí sửa chữa cao', pl: 'Theo dõi', t: `Sửa chữa 12 tháng ${trd(r12)} = ${pct(ratio)} nguyên giá (${trd(v.value)}), vượt mức theo dõi ${pct(warnLim)}`, href: '#tb-' + encodeURIComponent(e.code), hl: 'Xem máy', o: 5e3 }); });
  (S.low || []).forEach(x => out.push({ lvl: +x.on_hand <= 0 ? 'red' : 'amb', k: 'Phụ tùng sắp hết', t: `${x.code ? x.code + ' · ' : ''}${x.name}: còn ${nf(x.on_hand, 1)} ${x.unit}, tối thiểu ${nf(x.min_qty, 1)}`, href: '#kho', o: 0 }));
  if (mgr() && !ro() && S.eq.length && (bkAge() == null || bkAge() >= BK_DAYS)) out.push({ where: 'Hệ thống', lvl: 'amb', k: 'Sao lưu dữ liệu', pl: 'Cần làm', t: bkAge() == null ? 'Chưa sao lưu lần nào' : `Lần sao lưu gần nhất cách đây ${bkAge()} ngày`, href: '#excel', hl: 'Mở sao lưu', o: -1e5 });
  const r = { red: 0, amb: 1, info: 2 };
  return out.filter(w => mgr() || !['approve'].includes(w.act) && !/đại tu|Chi phí sửa chữa cao/.test(w.k)).sort((a, b) => r[a.lvl] - r[b.lvl] || a.o - b.o);
}
const pill = (lvl, t) => `<span class="pill ${lvl}">${esc(t ?? LVL[lvl])}</span>`;
const eqOpts = (v, blank = 'Tất cả thiết bị', tracked) => `<option value="">${blank}</option>` + (tracked ? S.eq.filter(e => !noTrack(e) || e.id === v) : S.eq).map(e => `<option value="${e.id}" ${e.id === v ? 'selected' : ''}>${esc(e.code + ' · ' + e.name)}</option>`).join('');
const grpOpts = (v, all, tracked) => `<option value="">Tất cả nhóm</option>` + [...new Set((tracked ? S.eq.filter(e => !noTrack(e)) : S.eq).map(e => e.grp).filter(g => g && (all || g !== 'Chi phí chung')))].sort().map(g => `<option ${g === v ? 'selected' : ''}>${esc(g)}</option>`).join('');
const eqName = id => { const e = S.byId[id]; return e ? `<a href="#tb-${encodeURIComponent(e.code)}">${esc(e.code)}</a> ${esc(e.name)}` : '—'; };
const filtEq = () => S.eq.filter(e => (!F.g || e.grp === F.g) && (!F.q || norm(e.code + e.name + e.site + e.operator + e.model).includes(norm(F.q))));
const tbl = (cls, heads, rows) => `<div class="tw ${cls.includes('scroll') ? 'scroll' : ''}"><table class="${cls}"><thead><tr>${heads.map(h => `<th${h.startsWith('#') ? ' class=n' : ''}>${esc(h.replace(/^#/, ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan=${heads.length} class=note>Chưa có dữ liệu.</td></tr>`}</tbody></table></div>`;

// ---------- các trang ----------
const VIEWS = {};

function fuelRows(rows) { // tiêu hao nhiên liệu so với định mức
  return (rows || []).map(x => { const e = S.byId[x.equipment_id]; if (!e || !inCo(e.id)) return null; const H = x.km ?? (+x.hours || 0), L = +x.fuel || 0, n = +e.fuel_norm || 0, r = H ? L / H : null;
    const lvl = !n || r == null || H < 10 ? 'na' : r > n * 1.3 ? 'red' : r > n * 1.15 ? 'amb' : 'ok'; return { e, H, L, r, n, lvl }; }).filter(Boolean);
}
const chg = (a, b) => b ? `<span class="note">${a >= b ? '▲' : '▼'} ${pct(Math.abs(a - b) / b)} so với cùng kỳ tháng trước</span>` : '';
// ---------- bấm vào số liệu để xem chi tiết ----------
let DD = {};
const dd = (key, fn) => { DD[key] = fn; return `data-act="dd" data-k="${esc(key)}" tabindex="0" role="button"`; };
function showDetail(title, html) {
  modal(title, `<div class="detail">${html}</div>`, async () => { }, true);
  $('#msave').hidden = true; const c = $('#ov [data-act=close]'); if (c) c.textContent = 'Đóng';
}
const eqCell = e => `<a href="#tb-${encodeURIComponent(e.code)}"><b>${esc(e.code)}</b></a><div class="note">${esc(e.name)}</div>`;
const eqTable = (list, heads = [], cells = () => []) => tbl('stack', ['Thiết bị', 'Nhóm', 'Công trường', 'Trạng thái', ...heads], list.map(e => `<tr><td>${eqCell(e)}</td><td>${esc(e.grp)}</td><td>${esc(e.site)}</td><td>${esc(e.status)}</td>${cells(e).map(c => `<td class="n">${c}</td>`).join('')}</tr>`));

// ---------- biểu đồ gọn (SVG, HTML) ----------
// donut: parts [{v, c (biến màu CSS), t}], tâm hiện số chính
function donut(parts, big, small) {
  const T = sum(parts, x => x.v), R = 52, C = 2 * Math.PI * R; let off = 0;
  const segs = T ? parts.filter(x => x.v > 0).map(x => { const L = x.v / T * C, gap = parts.filter(y => y.v > 0).length > 1 ? Math.min(3, L / 3) : 0;
    const el = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="var(${x.c})" stroke-width="18" stroke-dasharray="${(L - gap).toFixed(2)} ${(C - L + gap).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 70 70)" ${x.dd || ''}><title>${esc(x.t)}: ${esc(x.lab ?? nf(x.v))} (${pct(x.v / T)})</title></circle>`; off += L; return el; }).join('') : `<circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--line)" stroke-width="18"/>`;
  return `<div class="donut"><svg viewBox="0 0 140 140" role="img" aria-label="${esc(parts.map(x => x.t + ' ' + (x.lab ?? nf(x.v))).join(', '))}">${segs}<text x="70" y="70" text-anchor="middle" class="d-big">${esc(big)}</text><text x="70" y="90" text-anchor="middle" class="d-sm">${esc(small)}</text></svg>
    <ul class="lg">${parts.map(x => `<li ${x.dd || ''}><i style="background:var(${x.c})"></i><span>${esc(x.t)}</span><b>${esc(x.lab ?? nf(x.v))}</b></li>`).join('')}</ul></div>`;
}
// cột chồng theo tháng: cols [{t, parts:[v...]}], keys [{c, t}]
function stackCols(cols, keys, fmt, cls = '') {
  const mx = Math.max(1, ...cols.map(c => sum(c.parts, v => v)));
  return `<div class="cols ${cls}">${cols.map(c => { const T = sum(c.parts, v => v); return `<div class="col" ${c.dd || ''} title="${esc(c.t + ': ' + fmt(T) + '\n' + keys.map((k, i) => k.t + ' ' + fmt(c.parts[i])).join('\n'))}"><em>${T ? esc(fmt(T)) : ''}</em><div class="stk" style="height:${(T / mx * 100).toFixed(1)}%">${c.parts.map((v, i) => v > 0 ? `<i style="flex:${v};background:var(${keys[i].c})"></i>` : '').join('')}</div><span>${esc(c.t)}</span></div>`; }).join('')}</div>
    <ul class="lg row">${keys.map(k => `<li><i style="background:var(${k.c})"></i><span>${esc(k.t)}</span></li>`).join('')}</ul>`;
}
// thanh ngang: rows [{h (nhãn HTML), v, max, lvl, lab, mark}] mark = vạch mốc (VD định mức 100%)
const eqLab = e => `<a href="#tb-${encodeURIComponent(e.code)}">${esc(e.code)}</a><small class="hb-n">${esc(e.name || '')}</small>`;
const hbars = (rows, mark) => `<div class="hb">${rows.map(r => `<div class="hb-r" ${r.dd || ''} title="${esc(r.tip || '')}"><div class="hb-l">${r.h}</div><div class="hb-t"><i class="${r.lvl || ''}" style="width:${Math.min(100, r.v / r.max * 100).toFixed(1)}%"></i>${mark != null ? `<b style="left:${Math.min(100, mark / r.max * 100).toFixed(1)}%"></b>` : ''}</div><div class="hb-v">${esc(r.lab)}</div></div>`).join('')}</div>`;
const tile = (n, t, cls = '', attrs = '') => `<div class="${cls} ${attrs ? 'click' : ''}" ${attrs}><b>${n}</b><span>${esc(t)}</span></div>`;
const WCAT = w => /Bảo dưỡng/.test(w.k) ? 'Bảo dưỡng' : /Kiểm định|Bảo hiểm/.test(w.k) ? 'Kiểm định, bảo hiểm' : /duyệt/.test(w.k) ? 'Duyệt chi phí' : /hỏng|sửa/i.test(w.k) ? 'Sửa chữa' : /Kiểm tra|Chứng chỉ/.test(w.k) ? 'An toàn' : /Phụ tùng/.test(w.k) ? 'Kho' : /Nhiên liệu/.test(w.k) ? 'Nhiên liệu' : /Giờ|Đồng hồ/.test(w.k) ? 'Giờ máy' : 'Khác';

VIEWS['tong-quan'] = {
  async load() {
    const t = today(), m0 = t.slice(0, 8) + '01', y0 = t.slice(0, 4) + '-01-01', p0 = ymd(new Date(+t.slice(0, 4), +t.slice(5, 7) - 2, 1));
    const p1 = addD(p0, Math.min(diff(m0, t), diff(p0, addD(m0, -1))));
    const mons = mgr() ? Array.from({ length: 6 }, (_, i) => { const d = new Date(+t.slice(0, 4), +t.slice(5, 7) - 6 + i, 1), z = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); return [ymd(d), z > t ? t : z]; }) : [];
    const [m, p, y, ...mo] = await Promise.all([[m0, t], [p0, p1], [y0, t], ...mons].map(([a, b]) => q(sb.rpc('tb_efficiency', { p_from: a, p_to: b })).then(kmH)));
    // báo cáo lãnh đạo: giờ, nhiên liệu, bảo dưỡng chỉ tính thiết bị chính; chi phí sửa chữa tính toàn bộ máy
    const mainOnly = r => (r || []).map(x => { const e = S.byId[x.equipment_id]; return e && noTrack(e) ? { ...x, maint_cost: 0, fuel: 0, hours: 0 } : x; });
    V = { m: mainOnly(m), p: mainOnly(p), y: mainOnly(y), mo: mons.map(([a], i) => ({ a, r: mainOnly(mo[i]) })), at: t };
  },
  draw() {
    if (!S.eq.length) return `<section class="hero"><h1>Chưa có thiết bị nào</h1><p>Bắt đầu bằng cách thêm thiết bị${mgr() ? ' hoặc nhập danh sách từ file Excel' : ''}.</p>${mgr() ? `<div class="bar"><button class="btn" data-act="add-eq">Thêm thiết bị</button><a class="btn ghost" href="#excel">Nhập từ Excel</a></div>` : ''}</section>`;
    const M = mgr(), FR = fuelRows(V.m), fp = cfg().fuel_price, EQ = S.eq.filter(e => !noTrack(e)), KB = certSoon(EQ);
    const W = warns(FR.filter(x => x.lvl === 'red' || x.lvl === 'amb').map(x => ({ e: x.e, lvl: x.lvl, k: 'Nhiên liệu vượt định mức', t: `${nf(x.r, 1)} lít/giờ, định mức ${nf(x.n, 1)} (vượt ${pct(x.r / x.n - 1)})`, o: -x.r / x.n }))).filter(w => !w.e || !noTrack(w.e) || /sửa|hỏng|duyệt|Chi phí sửa/i.test(w.k)), red = W.filter(w => w.lvl === 'red').length, amb = W.filter(w => w.lvl === 'amb').length;
    const ag = a0 => { const a = (a0 || []).filter(x => inCo(x.equipment_id)); return { R: sum(a, x => x.repair_cost), M: sum(a, x => x.maint_cost), L: sum(a, x => x.fuel), H: sum(a, x => x.hours) }; };
    const cm = ag(V.m), cp = ag(V.p), cy = ag(V.y), tot = c => c.R + c.M + c.L * fp;
    const act = EQ.filter(e => e.status === 'Hoạt động').length, pend = (S.pend || []).filter(r => rTotal(r) && inCo(r.equipment_id));
    const title = red ? `${red} việc quá hạn, thiếu hồ sơ` : amb ? `Không có việc quá hạn` : 'Mọi thiết bị đều trong hạn';
    // tình trạng đội máy
    const STC = { 'Hoạt động': '--grn', 'Chờ việc': '--blu', 'Đang sửa chữa': '--red', 'Đang bảo dưỡng': '--amb', 'Dừng sử dụng': '--mut' };
    const arrow = (a, b) => b ? `<span class="chg ${a > b ? 'up' : 'dn'}">${a > b ? '▲' : '▼'} ${pct(Math.abs(a - b) / b)}</span>` : '';
    // việc cần xử lý theo nhóm
    const cats = {}; W.forEach(w => { const k = WCAT(w); (cats[k] ??= { n: 0, red: 0 }); cats[k].n++; if (w.lvl === 'red') cats[k].red++; });
    const wsel = F.wc ? W.filter(w => WCAT(w) === F.wc) : W;
    const wrow = w => `<tr><td>${pill(w.lvl, w.pl)}</td><td>${w.e ? eqName(w.e.id) : `<span class="note">${esc(w.where || 'Kho')}</span>`}</td><td><b>${esc(w.k)}</b><div class="note">${esc(w.t)}</div></td><td>${w.href ? `<a class="btn sm ghost" href="${w.href}">${esc(w.hl || 'Mở kho')}</a>` : w.act && (w.act !== 'add-cert' || M) ? `<button class="btn sm ${w.act === 'approve' || w.act === 'gio-wk' ? 'y' : 'ghost'}" data-act="${w.act}" data-id="${w.rid || w.e?.id || ''}" data-k="${esc(w.k2 || w.kind || '')}">${w.bl || (w.rid ? 'Cập nhật' : 'Ghi nhận')}</button>` : `<a class="btn sm ghost" href="#gio">Nhập giờ</a>`}</td></tr>`;
    // bảo dưỡng sắp đến
    const fl = EQ.filter(e => e.status !== 'Dừng sử dụng' && !noTrack(e)).map(e => ({ e, f: info(e) })).sort((a, b) => a.f.pm.remain - b.f.pm.remain);
    const pmRow = ({ e, f }) => ({ h: eqLab(e), v: f.pm.done, max: 1, lvl: f.pm.lvl, lab: f.pm.remain <= 0 ? 'quá ' + nf(-f.pm.remain) + ' ' + f.pm.u : 'còn ' + nf(f.pm.remain) + ' ' + f.pm.u, tip: `${e.code} · ${e.name}: ${pmTxt(f.pm)}` });
    // nhiên liệu so với định mức
    const fu = FR.filter(x => x.n && x.r != null && x.H >= 10).sort((a, b) => b.r / b.n - a.r / a.n);
    const fmax = Math.max(1.5, ...fu.map(x => x.r / x.n));
    const fuRow = x => ({ h: eqLab(x.e), v: x.r / x.n, max: fmax, lvl: x.lvl === 'ok' ? 'ok' : x.lvl, lab: (x.r > x.n ? '+' : '') + pct(x.r / x.n - 1), tip: `${x.e.code}: ${nf(x.r, 1)} lít/giờ, định mức ${nf(x.n, 1)}` });
    const top = (V.y || []).filter(x => inCo(x.equipment_id)).map(x => ({ e: S.byId[x.equipment_id], R: +x.repair_cost, Mt: +x.maint_cost, F: x.fuel * fp })).filter(x => x.e && x.R + x.Mt + x.F > 0).sort((a, b) => (b.R + b.Mt + b.F) - (a.R + a.Mt + a.F)).slice(0, 5);
    const KEYS = [{ c: '--s1', t: 'Sửa chữa' }, { c: '--s2', t: 'Bảo dưỡng' }, { c: '--s3', t: 'Nhiên liệu' }];
    DD = {};
    const wlist = (t, L) => () => showDetail(t, L.length ? tbl('stack todo', ['Mức', 'Thiết bị', 'Việc', ''], L.map(wrow)) : '<p class="note">Không có.</p>');
    const byStatus = st => () => showDetail(`Máy ${st.toLowerCase()} (${EQ.filter(e => e.status === st).length})`, eqTable(EQ.filter(e => e.status === st), ['Đồng hồ (h)', 'Bảo dưỡng'], e => { const f = info(e); return [f.pm.lvl === 'na' && !f.cur ? '—' : nf(f.cur), f.pm.lvl === 'na' ? pill('na', 'Không áp dụng') : pill(f.pm.lvl, f.pm.remain <= 0 ? 'quá ' + nf(-f.pm.remain) + ' ' + f.pm.u : 'còn ' + nf(f.pm.remain) + ' ' + f.pm.u)]; }));
    const effList = (rows0, label) => { const rows = (rows0 || []).filter(x => inCo(x.equipment_id)).map(x => ({ e: S.byId[x.equipment_id], R: +x.repair_cost || 0, M: +x.maint_cost || 0, F: (+x.fuel || 0) * fp, H: +x.hours || 0, L: +x.fuel || 0 })).filter(x => x.e).sort((a, b) => (b.R + b.M + b.F) - (a.R + a.M + a.F));
      const T = sum(rows, x => x.R + x.M + x.F);
      return showDetail(label, `<div class="kpis"><div><b>${trd(sum(rows, x => x.R))}</b>sửa chữa</div><div><b>${trd(sum(rows, x => x.M))}</b>bảo dưỡng</div><div><b>${trd(sum(rows, x => x.F))}</b>nhiên liệu</div><div><b>${trd(T)}</b>tổng</div></div>` + tbl('stack', ['Thiết bị', '#Giờ chạy', '#Sửa chữa', '#Bảo dưỡng', '#Nhiên liệu', '#Tổng', '#Tỷ trọng'], rows.filter(x => x.R + x.M + x.F + x.H).map(x => `<tr><td>${eqCell(x.e)}</td><td class="n">${nf(x.H)}</td><td class="n">${trd(x.R)}</td><td class="n">${trd(x.M)}</td><td class="n">${trd(x.F)}</td><td class="n"><b>${trd(x.R + x.M + x.F)}</b></td><td class="n">${T ? pct((x.R + x.M + x.F) / T) : ''}</td></tr>`))); };
    const catList = (k, t) => () => { const rows = (V.m || []).filter(x => inCo(x.equipment_id)).map(x => ({ e: S.byId[x.equipment_id], v: k === 'F' ? (+x.fuel || 0) * fp : +x[k] || 0 })).filter(x => x.e && x.v > 0).sort((a, b) => b.v - a.v), T = sum(rows, x => x.v);
      showDetail(`${t} tháng ${today().slice(5, 7)}: ${trd(T)}`, hbars(rows.map(x => ({ h: eqLab(x.e), v: x.v, max: rows[0]?.v || 1, lvl: 'ok', lab: trd(x.v) + ' · ' + pct(x.v / (T || 1)), tip: x.e.name }))) || '<p class="note">Chưa có chi phí.</p>'); };
    const fuelList = () => { const list = FR.filter(x => x.L || x.H).sort((a, b) => (b.n ? b.r / b.n : 0) - (a.n ? a.r / a.n : 0)); const overVnd = sum(list, x => x.n && x.r > x.n ? (x.L - x.H * x.n) * fp : 0);
      return showDetail(`Nhiên liệu tháng ${today().slice(5, 7)}${overVnd > 0 ? ' · vượt định mức ' + trd(overVnd) : ''}`, tbl('stack', ['Thiết bị', '#Giờ chạy', '#Lít', '#Lít/giờ', '#Định mức', ...(M ? ['#Vượt đ/m (đ)'] : []), 'Đánh giá'], list.map(x => { const ov = x.n && x.r > x.n ? (x.L - x.H * x.n) * fp : 0; return `<tr><td>${eqCell(x.e)}</td><td class="n">${nf(x.H)}</td><td class="n">${nf(x.L)}</td><td class="n">${x.r != null ? nf(x.r, 1) : ''}</td><td class="n">${x.n ? nf(x.n, 1) : '—'}</td>${M ? `<td class="n">${ov > 0 ? `<span class="tred">${vnd(ov)}</span>` : '—'}</td>` : ''}<td>${pill(x.lvl, x.lvl === 'na' ? 'Chưa đủ dữ liệu' : x.lvl === 'ok' ? 'Đạt' : 'Vượt ' + pct(x.r / x.n - 1))}</td></tr>`; }))); };
    const fleet = EQST.map(st => ({ t: st, v: EQ.filter(e => e.status === st).length, c: STC[st], dd: dd('st-' + st, byStatus(st)) }));
    return `<section class="hero"><h1>${esc(title)}</h1>
      <div class="figs">${tile(`${act}<small>/${EQ.length}</small>`, 'máy đang hoạt động', '', dd('act', () => showDetail('Tình trạng từng máy', eqTable(EQ, ['Đồng hồ (h)', 'Nhập giờ lần cuối'], e => { const f = info(e); return [f.pm.lvl === 'na' && !f.cur ? '—' : nf(f.cur), f.last ? fd(f.last) : '—']; }))))}${tile(red, 'quá hạn', red ? 'f-red' : '', dd('red', wlist('Việc quá hạn', W.filter(w => w.lvl === 'red'))))}${tile(amb, 'sắp đến hạn', amb ? 'f-amb' : '', dd('amb', wlist('Việc sắp đến hạn', W.filter(w => w.lvl === 'amb'))))}${M ? tile(pend.length, 'phiếu chờ duyệt chi phí', pend.length ? 'f-amb' : '', dd('pend', () => showDetail(`Chờ duyệt chi phí: ${trd(sum(pend, rTotal))}`, tbl('stack', ['Ngày', 'Thiết bị', 'Nội dung', '#Chi phí', ''], pend.map(r => `<tr><td>${fd(r.repair_date)}</td><td>${eqCell(S.byId[r.equipment_id])}</td><td>${esc(r.title)}</td><td class="n"><b>${vnd(rTotal(r))}</b></td><td><button class="btn sm y" data-act="approve" data-id="${r.id}">Duyệt</button></td></tr>`))))) : tile(W.filter(w => w.lvl === 'info').length, 'việc cần nhập', '', dd('info', wlist('Việc cần nhập', W.filter(w => w.lvl === 'info'))))}</div></section>
      <div class="dash">
        <div class="panel"><h3>Đội máy</h3>${donut(fleet, String(EQ.length), 'máy')}</div>
        ${M ? `<div class="panel"><h3>Chi phí tháng ${today().slice(5, 7)} ${arrow(tot(cm), tot(cp))}</h3>${donut([{ t: 'Sửa chữa', v: cm.R, c: '--s1', lab: trd(cm.R), dd: dd('cR', catList('repair_cost', 'Sửa chữa')) }, { t: 'Bảo dưỡng', v: cm.M, c: '--s2', lab: trd(cm.M), dd: dd('cM', catList('maint_cost', 'Bảo dưỡng')) }, { t: 'Nhiên liệu', v: cm.L * fp, c: '--s3', lab: trd(cm.L * fp), dd: dd('cF', catList('F', 'Nhiên liệu')) }], trd(tot(cm)), 'tổng')}</div>
        <div class="panel click" ${dd('fuel', fuelList)}><h3>Nhiên liệu tháng ${today().slice(5, 7)} ${arrow(cm.L, cp.L)}</h3><div class="big-num"><b>${nf(cm.L)}</b> lít · ${trd(cm.L * fp)}<br><b>${cm.H ? nf(cm.L / cm.H, 1) : '—'}</b> lít/giờ TB<br><b class="${FR.some(x => x.lvl === 'red' || x.lvl === 'amb') ? 'tred' : ''}">${FR.filter(x => x.lvl === 'red' || x.lvl === 'amb').length}</b> máy vượt định mức</div></div>
        <div class="panel wide"><h3>Chi phí 6 tháng <span class="note">· từ đầu năm <a href="javascript:void 0" ${dd('year', () => effList(V.y, 'Chi phí từ đầu năm theo máy'))}>${trd(tot(cy))}</a> · bấm cột để xem chi tiết</span></h3>${stackCols((V.mo || []).map(x => { const c = ag(x.r), t = x.a.slice(5, 7) + '/' + x.a.slice(2, 4); return { t, parts: [c.R, c.M, c.L * fp], dd: dd('mo-' + t, () => effList(x.r, 'Chi phí tháng ' + t)) }; }), KEYS, trd)}</div>`
        : `<div class="panel"><h3>Nhiên liệu tháng ${today().slice(5, 7)}</h3><div class="big-num"><b>${nf(cm.L)}</b> lít<br><b>${cm.H ? nf(cm.L / cm.H, 1) : '—'}</b> lít/giờ</div></div>`}
        <div class="panel wide"><h3>Bảo dưỡng sắp đến (C1 / C2) <span class="note">· thanh đầy là đến mốc</span></h3>${hbars(fl.slice(0, 8).map(pmRow))}${fl.length > 8 ? `<details class="more"><summary>Xem tất cả ${fl.length} máy</summary>${hbars(fl.slice(8).map(pmRow))}</details>` : ''}</div>
        <div class="panel wide"><h3>Kiểm định, bảo hiểm còn dưới ${CERT_SOON} ngày <span class="note">· gồm máy đã hết hạn</span></h3>${KB.length ? tbl('stack', ['Thiết bị', 'Loại', 'Ngày hết hạn', 'Tình trạng'], KB.map(({ e, k, x }) => `<tr><td>${eqName(e.id)}</td><td>${k}</td><td>${fd(x.exp)}</td><td>${pill(x.days < 0 ? 'red' : 'amb', x.days < 0 ? `Hết hạn ${-x.days} ngày` : `Còn ${x.days} ngày`)}</td></tr>`)) : `<p class="note">Không có máy nào sắp hết hạn trong ${CERT_SOON} ngày tới.</p>`}</div>
        ${M && top.length ? `<div class="panel wide"><h3>5 máy tốn nhất từ đầu năm</h3>${hbarsStack(top.map(x => ({ h: eqLab(x.e), parts: [x.R, x.Mt, x.F], lab: trd(x.R + x.Mt + x.F) })), KEYS)}</div>` : ''}
      </div>
      <h2>Việc cần xử lý</h2>
      <div class="chips"><button class="chip ${!F.wc ? 'on' : ''}" data-act="wc" data-k="">Tất cả <b>${W.length}</b></button>${Object.entries(cats).sort((a, b) => b[1].red - a[1].red || b[1].n - a[1].n).map(([k, c]) => `<button class="chip ${F.wc === k ? 'on' : ''} ${c.red ? 'r' : ''}" data-act="wc" data-k="${esc(k)}">${esc(k)} <b>${c.n}</b></button>`).join('')}</div>
      ${W.length ? tbl('stack todo', ['Mức', 'Thiết bị', 'Việc', ''], wsel.slice(0, 8).map(wrow)) + (wsel.length > 8 ? `<details class="more"><summary>Xem thêm ${wsel.length - 8} việc</summary>${tbl('stack todo', ['Mức', 'Thiết bị', 'Việc', ''], wsel.slice(8).map(wrow))}</details>` : '') : '<p class="pill ok">Không có việc nào cần xử lý</p>'}
      <div class="dash">
        ${fu.length ? `<div class="panel wide"><h3>Nhiên liệu so với định mức <span class="note">· vạch đứng là 100% định mức</span></h3>${hbars(fu.slice(0, 8).map(fuRow), 1)}${fu.length > 8 ? `<details class="more"><summary>Xem tất cả ${fu.length} máy</summary>${hbars(fu.slice(8).map(fuRow), 1)}</details>` : ''}</div>` : ''}
      </div>`;
  }
};
// thanh ngang chồng (nhiều loại chi phí)
function hbarsStack(rows, keys) {
  const mx = Math.max(1, ...rows.map(r => sum(r.parts, v => v)));
  return `<div class="hb">${rows.map(r => `<div class="hb-r" ${r.dd || ''} title="${esc(keys.map((k, i) => k.t + ' ' + trd(r.parts[i])).join(' · '))}"><div class="hb-l">${r.h}</div><div class="hb-t st">${r.parts.map((v, i) => v > 0 ? `<i style="width:${(v / mx * 100).toFixed(2)}%;background:var(${keys[i].c})"></i>` : '').join('')}</div><div class="hb-v">${esc(r.lab)}</div></div>`).join('')}</div><ul class="lg row">${keys.map(k => `<li><i style="background:var(${k.c})"></i><span>${esc(k.t)}</span></li>`).join('')}</ul>`;
}

VIEWS['thiet-bi'] = {
  draw() {
    const L = filtEq();
    return `<h1 class="pad">Thiết bị</h1>
      <div class="bar"><label>Tìm<input id="f-q" data-f="q" value="${esc(F.q)}" placeholder="Mã, tên, công trường…"></label><label>Nhóm<select id="f-g" data-f="g">${grpOpts(F.g, true)}</select></label>
      ${mgr() ? '<button class="btn y" data-act="add-eq">Thêm thiết bị</button>' : ''}<a class="btn ghost" href="#tem-qr">In tem QR</a></div>
      ${tbl('stack', ['Mã', 'Tên thiết bị', 'Nhóm', 'Dự án', '#Đồng hồ', 'Bảo dưỡng (C1/C2)', 'Kiểm định', 'Bảo hiểm', 'Trạng thái'], L.map(e => { const f = info(e); return `<tr class="click" data-go="#tb-${encodeURIComponent(e.code)}"><td><a href="#tb-${encodeURIComponent(e.code)}"><b>${esc(e.code)}</b></a></td><td>${esc(e.name)}<div class="note">${esc([e.brand, e.model].filter(Boolean).join(' '))}</div></td><td>${esc(e.grp)}</td><td>${esc(e.site)}</td><td class="n">${f.pm.lvl === 'na' && !f.cur ? '—' : nf(f.cur) + ' ' + f.pm.u}</td><td>${f.pm.lvl === 'na' ? pill('na', 'Không áp dụng') : pill(f.pm.lvl, f.pm.cap + ' · ' + (f.pm.remain <= 0 ? 'Quá ' + nf(-f.pm.remain) : 'Còn ' + nf(f.pm.remain)) + ' ' + f.pm.u)}</td><td>${pill(f.kd.lvl, f.kd.lvl === 'na' ? '—' : f.kd.miss ? 'Chưa có' : fd(f.kd.exp))}</td><td>${pill(f.bh.lvl, f.bh.lvl === 'na' ? '—' : f.bh.miss ? 'Chưa có' : fd(f.bh.exp))}</td><td>${esc(e.status)}</td></tr>`; }))}
      <p class="note">${L.length} / ${S.eq.length} thiết bị</p>`;
  }
};

VIEWS.tb = {
  async load(code) {
    const e = S.byCode[code]; if (!e) return;
    const [logs, mt, ct, rp, mh, fl, cks, trs] = await Promise.all([
      q(sb.from('tb_hour_logs').select('*').eq('equipment_id', e.id).order('log_date', { ascending: false }).limit(30)),
      q(sb.from('tb_maintenance').select('*').eq('equipment_id', e.id).order('done_date', { ascending: false }).limit(200)),
      q(sb.from('tb_certificates').select('*').eq('equipment_id', e.id).order('expiry_date', { ascending: false })),
      q(sb.from('tb_repairs').select('*, repair_items:tb_repair_items(*)').eq('equipment_id', e.id).order('repair_date', { ascending: false }).limit(300)),
      q(sb.rpc('tb_monthly_hours', { p_equipment: e.id, p_months: 12 })),
      q(sb.from('tb_files').select('*').eq('equipment_id', e.id).order('created_at', { ascending: false }).limit(60)),
      q(sb.from('tb_checks').select('*').eq('equipment_id', e.id).order('created_at', { ascending: false }).limit(30)).catch(() => []),
      q(sb.from('tb_transfers').select('*').eq('equipment_id', e.id).order('move_date', { ascending: false })).catch(() => []),
    ]);
    if (fl.length) { const { data } = await sb.storage.from('tb-files').createSignedUrls(fl.map(f => f.path), 3600); (data || []).forEach((d, i) => fl[i].url = d.signedUrl); }
    V = { e, logs, mt, ct, rp, mh, fl, cks, trs };
  },
  draw(code) {
    const e = S.byCode[code];
    if (!e) return `<p class="pad">Không tìm thấy thiết bị mã <b>${esc(code)}</b>. <a href="#thiet-bi">Xem danh sách thiết bị</a></p>`;
    const f = info(e), nt = noTrack(e), { logs = [], mt = [], ct = [], rp = [], mh = [], fl = [], cks = [], trs = [] } = V.e === e ? V : {};
    const w = worth(e), r12 = mgr() ? +((S.y12 || []).find(x => x.equipment_id === e.id)?.repair_cost || 0) : 0, redLim = (+cfg().replace_pct || 30) / 100, warnLim = Math.min(0.15, redLim / 2), ratio = w ? r12 / w.value : 0;
    const d30 = addD(today(), -30), l30 = logs.filter(l => l.log_date >= d30), fuel30 = sum(l30, l => l.fuel);
    const mIn30 = l30.filter(l => +l.meter > 0), mPrev30 = logs.find(l => l.log_date < d30 && +l.meter > 0);
    const h30 = mIn30.length ? (+mIn30[0].meter - +(mPrev30 ? mPrev30.meter : mIn30[mIn30.length - 1].meter)) : 0;
    const mx = Math.max(1, ...mh.map(m => +m.hours));
    const repCost = sum(rp, rTotal);
    const opR = (S.open || []).filter(r => r.equipment_id === e.id);
    const cFiles = {}; fl.filter(x => x.ref_table === 'tb_certificates' && x.ref_id).forEach(x => (cFiles[x.ref_id] ??= []).push(x));
    return `<section class="hero"><div class="kicker">${esc(e.grp || '')}${e.site ? ' · ' + esc(e.site) : ''}</div><h1>${esc(e.code)} · ${esc(e.name)}</h1>
      <p>${esc([e.brand, e.model, e.year && 'SX ' + e.year, e.serial && 'Số ' + e.serial].filter(Boolean).join(' · '))}${e.operator ? ' · Vận hành: ' + esc(e.operator) : ''} · <b>${esc(e.status)}</b>${opR.length && !opR.some(repStop) ? ' (có hư hỏng, máy vẫn chạy)' : ''}</p>
      <div class="figs">${nt ? '' : `<div><b>${nf(f.cur)}<small>${f.pm.u}</small></b><span>đồng hồ hiện tại</span></div><div><b>${nf(f.avg, 1)}</b><span>${f.pm.u}/ngày TB (30 ngày)</span></div>`}${mgr() ? `<div><b>${trd(repCost)}</b><span>chi phí sửa chữa đã ghi</span></div>` : ''}${nt ? '' : `<div><b>${fuel30 && h30 > 0 ? nf(fuel30 / h30, 1) : '—'}</b><span>lít/${f.pm.u} (30 ngày)${e.fuel_norm ? ', định mức ' + nf(e.fuel_norm, 1) : ''}</span></div>`}</div></section>
      ${nt
        ? `<div class="bar"><button type="button" class="btn del" data-act="report" data-id="${e.id}">Báo hỏng</button><span class="note">Thiết bị phụ trợ — không nhập giờ hàng ngày/tuần và không thuộc diện bảo dưỡng định kỳ C1/C2.</span></div>`
        : `<form class="quick" id="quick"><label>Ngày chốt<input type="date" id="qk-date" value="${today()}" max="${today()}"></label><label>Đồng hồ hiện tại (${f.pm.u})<input type="number" step="0.1" inputmode="decimal" id="qk-m" placeholder="Lần trước ${nf(f.cur)}"></label><label>Tình trạng<select id="qk-s">${Object.entries(HST).map(([k, v]) => `<option value="${k}" ${k === (logs.find(l => l.log_date === today())?.state || defSt(e.id)) ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Nhiên liệu cấp (lít)<input type="number" step="1" inputmode="decimal" id="qk-f"></label><label>Ghi chú<input id="qk-n"></label><button class="btn y">Lưu giờ</button><button type="button" class="btn del" data-act="report" data-id="${e.id}">Báo hỏng</button></form>`}
      ${opR.map(r => `<div class="bar card ${RSL[r.status]}"><span>${pill(RSL[r.status], RST[r.status])}</span><span><b>${esc(r.title)}</b> <span class="note">· báo ${fd(r.repair_date)}${r.stop_date ? ' · máy dừng từ ' + fd(r.stop_date) : ''}${r.reported_by ? ' · ' + esc(r.reported_by) : ''}</span></span>${ro() ? '' : `<button type="button" class="btn sm ghost" data-act="edit-rep" data-id="${r.id}">Cập nhật phiếu</button>`}</div>`).join('')}
      <div class="cards">
        ${nt
          ? `<div class="card"><div class="note">Bảo dưỡng định kỳ (C1 / C2)</div><b>Không áp dụng</b><div class="note">Đã loại trừ khỏi lịch bảo dưỡng định kỳ (máy hàn, máy phát nhỏ, máy bơm vữa, trạm trộn).</div></div>`
          : `<div class="card ${f.pm.lvl}"><div class="note">Bảo dưỡng tiếp theo · Cấp ${f.pm.cap} (${capTxt(f.pm.cap)})</div><b>${nf(f.pm.next)} ${f.pm.u}</b>${esc(pmTxt(f.pm))}<div class="note">Lần trước: ${nf(f.pm.lastPM)} ${f.pm.u}</div>${(S.kitsBy?.[e.id] || []).length ? `<div class="note">Định mức vật tư: ${S.kitsBy[e.id].length} dòng</div>` : `<div>${pill('amb', 'Chưa có định mức vật tư C1/C2')}</div>`}<p><button class="btn sm y" data-act="add-maint" data-id="${e.id}">Ghi bảo dưỡng ${f.pm.cap}</button>${mgr() ? ` <button class="btn sm ghost" data-act="kit" data-id="${e.id}">${(S.kitsBy?.[e.id] || []).length ? 'Sửa' : 'Nhập'} định mức vật tư</button>` : ''}</p></div>`}
        <div class="card ${f.kd.lvl === 'na' ? '' : f.kd.lvl}"><div class="note">Kiểm định</div><b>${f.kd.exp ? fd(f.kd.exp) : '—'}</b>${esc(certTxt(f.kd))}${mgr() && e.need_kd ? `<p><button class="btn sm ghost" data-act="add-cert" data-id="${e.id}" data-k="KD">Thêm kiểm định</button></p>` : ''}</div>
        <div class="card ${f.bh.lvl === 'na' ? '' : f.bh.lvl}"><div class="note">Bảo hiểm</div><b>${f.bh.exp ? fd(f.bh.exp) : '—'}</b>${esc(certTxt(f.bh))}${mgr() && e.need_bh ? `<p><button class="btn sm ghost" data-act="add-cert" data-id="${e.id}" data-k="BH">Thêm bảo hiểm</button></p>` : ''}</div>
      </div>
      ${mgr() ? `<div class="cards"><div class="card ${w && ratio > redLim ? 'red' : w && ratio > warnLim ? 'amb' : ''}"><div class="note">Hiệu quả tài sản &amp; Nguyên giá</div>${w ? `<b>${trd(w.value)}</b>nguyên giá · còn lại ${trd(w.rest)} (${nf(w.age, 1)}/${nf(w.life)} năm)<div class="note">Sửa chữa 12 tháng: <b>${trd(r12)}</b> = <b>${pct(ratio)}</b> nguyên giá${ratio > redLim ? ' · <b class="tred">Vượt ' + pct(redLim) + ', sửa chữa không hiệu quả — cân nhắc đại tu/thanh lý.</b>' : ratio > warnLim ? ' · Vượt mức theo dõi ' + pct(warnLim) + '.' : ' · Trong ngưỡng an toàn.'}</div>` : '<b>—</b><span class="note">Chưa nhập nguyên giá. Bấm Sửa thông tin máy để nhập.</span>'}</div>
        <div class="card"><div class="note">Đơn giá giờ máy nội bộ</div><b>${e.rate_hour ? vnd(e.rate_hour) : '—'}</b><span class="note">dùng để đối chiếu doanh thu ca máy &amp; chi phí công trình</span></div></div>` : ''}
      <div class="bar"><button class="btn y" data-act="add-rep" data-id="${e.id}">Ghi sửa chữa</button><button class="btn ghost" data-act="check" data-id="${e.id}">Kiểm tra trước ca</button>${mgr() ? `<button class="btn ghost" data-act="transfer" data-id="${e.id}">Điều chuyển</button><button class="btn ghost" data-act="edit-eq" data-id="${e.id}">Sửa thông tin máy</button><button class="btn del" data-act="del-eq" data-id="${e.id}">Xóa máy</button>` : ''}</div>
      ${nt && !mh.some(m => +m.hours > 0) ? '' : `<h2>Giờ chạy 12 tháng gần nhất</h2><div class="months">${mh.map(m => `<div><em>${+m.hours ? nf(m.hours) : ''}</em><i style="height:${(+m.hours / mx * 100).toFixed(1)}%"></i>${m.month.slice(5, 7)}/${m.month.slice(2, 4)}</div>`).join('')}</div>`}
      <h2>Sửa chữa và thay thế</h2>${repTable(rp, false)}
      ${nt && !mt.length ? '' : `<h2>Bảo dưỡng (C1 / C2)</h2>${maintTable(mt, false)}`}
      <h2>Kiểm định, bảo hiểm</h2>${certTable(ct, false, cFiles)}
      <h2>Kiểm tra trước ca</h2>${tbl('stack', ['Ngày', 'Kết quả', 'Mục không đạt', 'Người kiểm tra'], cks.slice(0, 10).map(c => `<tr><td>${fd(c.check_date)}</td><td>${pill(c.ok ? 'ok' : 'red', c.ok ? 'Đạt' : 'Không đạt')}</td><td>${esc((c.failed || []).join(', '))}${c.note ? `<div class="note">${esc(c.note)}</div>` : ''}</td><td>${esc(c.checked_by)}</td></tr>`))}
      ${trs.length ? `<h2>Lịch sử điều chuyển</h2>${tbl('stack', ['Ngày', 'Từ', 'Đến', '#Đồng hồ', 'Ghi chú'], trs.filter(t => (t.status || 'xong') === 'xong').map(t => `<tr><td>${fd(t.move_date)}</td><td>${esc(t.from_site)}</td><td>${esc(t.to_site)}</td><td class="n">${t.meter != null ? nf(t.meter) : ''}</td><td>${esc(t.note)}</td></tr>`))}` : ''}
      ${nt && !logs.length ? '' : `<h2>Giờ đã nhập gần đây</h2>` + (() => { const H = ['Ngày', '#Đồng hồ', '#Chênh lệch', 'Tình trạng', '#Nhiên liệu (lít)', 'Người nhập', 'Ghi chú'], rows = logs.map((l, i) => { const p = logs.slice(i + 1).find(x => +x.meter > 0); return `<tr><td>${fd(l.log_date)}</td><td class="n">${l.meter != null ? nf(l.meter, 1) : ''}</td><td class="n">${p && +l.meter > 0 ? nf(l.meter - p.meter, 1) : ''}</td><td>${HST[l.state] || ''}</td><td class="n">${l.fuel != null ? nf(l.fuel) : ''}</td><td>${esc(l.entered_by)}</td><td>${esc(l.note)}</td></tr>`; });
        return tbl('stack', H, rows.slice(0, 10)) + (rows.length > 10 ? `<details class="more"><summary>Xem thêm ${rows.length - 10} lượt nhập</summary>${tbl('stack', H, rows.slice(10))}</details>` : ''); })()}
      <h2>Ảnh, chứng từ</h2><div class="bar"><label class="btn ghost" style="cursor:pointer">Thêm ảnh, file<input type="file" id="up-eq" data-eq="${e.id}" accept="image/*,application/pdf" multiple hidden></label><span class="note" id="up-msg">Ảnh được thu nhỏ tự động trước khi tải lên.</span></div>
      <div class="files">${fl.map(x => `<div class="file"><a href="${esc(/^https:/.test(x.url || '') ? x.url : '#')}" target="_blank" rel="noopener">${/^image/.test(x.mime || '') && x.url ? `<img src="${esc(x.url)}" alt="" loading="lazy">` : '<i>PDF</i>'}<span>${esc(x.name)}</span><span class="note">${fd(x.created_at.slice(0, 10))}${x.ref_table === 'tb_repairs' ? ' · sửa chữa' : x.ref_table === 'tb_certificates' ? ' · KĐ/BH' : ''}</span></a>${mgr() || x.created_by === S.user.id ? `<button class="btn sm del" data-act="del-file" data-id="${x.id}" aria-label="Xóa tệp">×</button>` : ''}</div>`).join('') || '<p class="note">Chưa có tệp nào.</p>'}</div>
      <h2>Mã QR của máy</h2><div class="labels" style="max-width:260px">${label(e)}</div>`;
  }
};

const rTotal = r => (+r.labor_cost || 0) + sum(r.repair_items || [], i => i.qty * i.unit_price);
function repTable(rp, showEq) {
  return tbl('stack', ['Ngày', ...(showEq ? ['Thiết bị'] : []), 'Trạng thái', 'Nội dung', '#Đồng hồ', ...(mgr() ? ['#Chi phí'] : []), ''], rp.map(r => `<tr><td>${fd(r.repair_date)}</td>${showEq ? `<td>${eqName(r.equipment_id)}</td>` : ''}<td>${pill(RSL[r.status] || 'ok', RST[r.status] || 'Đã xong')}${r.reported_by ? `<div class="note">${esc(r.reported_by)}</div>` : ''}</td><td><b>${esc(r.title)}</b>${r.workshop || r.site ? `<div class="note">${esc([r.site, r.workshop].filter(Boolean).join(' · '))}${+r.down_days ? ' · dừng máy ' + nf(r.down_days, 1) + ' ngày' : ''}</div>` : ''}
    ${(r.repair_items || []).length ? `<details><summary>${r.repair_items.length} phụ tùng, vật tư</summary><ul>${r.repair_items.map(i => `<li>${esc(i.part_name)}${i.part_code ? ' (' + esc(i.part_code) + ')' : ''}: ${nf(i.qty, 2)} ${esc(i.unit || '')}${mgr() ? ' × ' + vnd(i.unit_price) : ''}</li>`).join('')}${+r.labor_cost && mgr() ? `<li>Nhân công: ${vnd(r.labor_cost)}</li>` : ''}</ul></details>` : ''}</td>
    <td class="n">${r.meter != null ? nf(r.meter) : ''}</td>${mgr() ? `<td class="n"><b>${vnd(rTotal(r))}</b><div>${pill(...(APR[r.approval] || APR.cho))}</div>${r.approved_by && r.approval !== 'cho' ? `<div class="note">${esc(r.approved_by)}${r.approve_note ? ': ' + esc(r.approve_note) : ''}</div>` : ''}</td>` : ''}<td>${mgr() && r.approval !== 'duyet' && rTotal(r) ? `<button class="btn sm y" data-act="approve" data-id="${r.id}">Duyệt</button> ` : ''}<button class="btn sm ghost" data-act="edit-rep" data-id="${r.id}">Sửa</button>${mgr() ? ` <button class="btn sm del" data-act="del-row" data-t="tb_repairs" data-id="${r.id}">Xóa</button>` : ''}</td></tr>`));
}
function maintTable(mt, showEq) {
  return tbl('stack', ['Ngày', ...(showEq ? ['Thiết bị'] : []), '#Đồng hồ', 'Cấp', 'Nội dung', ...(mgr() ? ['#Chi phí'] : []), ''], mt.map(m => `<tr><td>${fd(m.done_date)}</td>${showEq ? `<td>${eqName(m.equipment_id)}</td>` : ''}<td class="n">${+m.meter > 0 ? nf(m.meter) : ''}</td><td>${+m.meter > 0 ? pill(m.cap === 'C2' || +m.level >= 500 ? 'amb' : 'info', m.cap || (+m.level >= 500 ? 'C2' : 'C1')) : '<span class="note">chi phí dầu, lọc</span>'}</td><td>${m.note && /^Tách từ sửa chữa/.test(m.note) ? '<span class="note">' + esc(m.note) + '</span><br>' : ''}${(m.done_tasks || []).length ? `<details><summary>${m.done_tasks.length} hạng mục${m.note ? ' · ' + esc(m.note) : ''}</summary>${esc(m.items)}</details>` : esc(m.items)}${m.done_by ? `<div class="note">${esc(m.done_by)}</div>` : ''}</td>${mgr() ? `<td class="n">${vnd(m.cost)}${m.cost_sc && +m.cost ? '<div class="note">tính vào sửa chữa</div>' : ''}</td>` : ''}<td><button class="btn sm ghost" data-act="edit-maint" data-id="${m.id}">Sửa</button>${mgr() ? ` <button class="btn sm del" data-act="del-row" data-t="tb_maintenance" data-id="${m.id}">Xóa</button>` : ''}</td></tr>`));
}
function certTable(ct, showEq, cFiles = V.cFiles || {}) {
  return tbl('stack', ['Loại', ...(showEq ? ['Thiết bị'] : []), 'Số giấy', 'Đơn vị cấp', 'Ngày cấp', 'Hết hạn', 'Tệp', ...(mgr() ? ['#Chi phí'] : []), ''], ct.map(c => { const fs = cFiles[c.id] || []; return `<tr><td>${pill(c.kind === 'KD' ? 'info' : 'ok', c.kind === 'KD' ? 'Kiểm định' : 'Bảo hiểm')}</td>${showEq ? `<td>${eqName(c.equipment_id)}</td>` : ''}<td>${esc(c.number)}</td><td>${esc(c.issuer)}</td><td>${fd(c.issue_date)}</td><td>${fd(c.expiry_date)}</td><td>${fs.length ? `<button class="btn sm ghost" data-act="cert-files" data-id="${c.id}">Xem (${fs.length})</button>` : '<span class="note">—</span>'}</td>${mgr() ? `<td class="n">${vnd(c.cost)}</td>` : ''}<td>${mgr() ? `<button class="btn sm ghost" data-act="edit-cert" data-id="${c.id}">Sửa</button> <button class="btn sm del" data-act="del-row" data-t="tb_certificates" data-id="${c.id}">Xóa</button>` : ''}</td></tr>`; }));
}

VIEWS.gio = {
  async load() { const d = gioDate(), r = await q(sb.rpc('tb_day_sheet', { p_date: d })); V = { day: d, rows: Object.fromEntries(r.map(x => [x.equipment_id, x])) }; },
  draw() {
    const isWk = F.gioMode !== 'day', mo = F.gmo || today().slice(0, 7), wks = weeksOf(mo), wi = F.gwk ?? curWkIdx(today()), wk = wks[wi] || wks[0], d = gioDate();
    const bm = bm04Status();
    const A = filtEq().filter(e => e.status !== 'Dừng sử dụng' && !noTrack(e)), sites = [...new Set(A.map(e => e.site || ''))].sort((a, b) => a.localeCompare(b, 'vi'));
    const hasInWk = e => { const r = V.rows?.[e.id] || {}, x = D[e.id] || {}; return (x.m ?? r.meter) !== '' && (x.m ?? r.meter) != null || (r.prev_date && r.prev_date >= wk[0] && r.prev_date <= wk[1]) || hasLogBetween(e.id, wk[0], wk[1]); };
    const L0 = A.filter(e => !F.gs || (e.site || '') === F.gs).sort((a, b) => (a.site || '').localeCompare(b.site || '', 'vi') || (a.code || '').localeCompare(b.code || ''));
    const missInView = L0.filter(e => !hasInWk(e)).length;
    const L = F.gmiss ? L0.filter(e => !hasInWk(e)) : L0;
    const filled = L0.filter(e => { const r = V.rows?.[e.id] || {}, x = D[e.id] || {}; return (x.m ?? r.meter) !== '' && (x.m ?? r.meter) != null; }).length;
    const doneCur = bm.total - bm.curMiss.length;
    const bmLvl = bm.prevMiss.length ? 'red' : bm.left === 0 && bm.curMiss.length ? 'red' : bm.left <= 1 && bm.curMiss.length ? 'amb' : !bm.curMiss.length ? 'ok' : '';
    const bmMsg = bm.prevMiss.length
      ? `<b>Nhắc nhở BM04a · Quá hạn Tuần ${bm.pwi + 1} (${fd(bm.pws).slice(0, 5)}–${fd(bm.pwe).slice(0, 5)}):</b> còn <b>${bm.prevMiss.length}/${bm.total}</b> máy chưa có số liệu để tổng hợp báo cáo BM04a.`
      : bm.left === 0 && bm.curMiss.length
        ? `<b>Hôm nay là ngày chốt Tuần ${bm.wi + 1} (BM04a · ${fd(bm.ws).slice(0, 5)}–${fd(bm.we).slice(0, 5)}):</b> còn <b>${bm.curMiss.length}/${bm.total}</b> máy chưa nhập số giờ trong tuần.`
        : bm.left === 1 && bm.curMiss.length
          ? `<b>Ngày mai (${fd(bm.we)}) đến hạn chốt Tuần ${bm.wi + 1} (BM04a):</b> đã có ${doneCur}/${bm.total} máy, còn <b>${bm.curMiss.length}</b> máy chưa nhập.`
          : !bm.curMiss.length
            ? `<b>Tuần ${bm.wi + 1} (BM04a · ${fd(bm.ws).slice(0, 5)}–${fd(bm.we).slice(0, 5)}) đã đủ số liệu:</b> ${bm.total}/${bm.total} máy đã cập nhật.`
            : `<b>Lịch BM04a · Tuần ${bm.wi + 1} (${fd(bm.ws).slice(0, 5)}–${fd(bm.we).slice(0, 5)}):</b> còn ${bm.left} ngày đến hạn chốt cuối tuần (${fd(bm.we)}) · đã có ${doneCur}/${bm.total} máy.`;
    return `<h1 class="pad">Nhập giờ hoạt động &amp; nhiên liệu</h1>
      <div class="bm04-bar ${bmLvl}">
        <div class="bm04-t">${bmMsg}<div class="note">Anh/chị có thể nhập vào bất kỳ ngày nào hoặc chốt 1 lần vào cuối tuần — hệ thống tự tổng hợp lên báo cáo BM04a (4 tuần/tháng: 1–8, 9–16, 17–23, 24–cuối tháng). Đã tự động loại trừ máy hàn, máy phát nhỏ, máy bơm vữa, trạm trộn.</div></div>
        <div class="bm04-acts">
          ${bm.prevMiss.length ? `<button type="button" class="btn sm y" data-act="gio-wk" data-k="${bm.pmo}|${bm.pwi}">Chốt bổ sung Tuần ${bm.pwi + 1} (${bm.prevMiss.length})</button>` : ''}
          ${missInView ? `<button type="button" class="btn sm ${F.gmiss ? 'y' : 'ghost'}" data-act="gio-miss">${F.gmiss ? `Đang lọc: chưa nhập (${missInView}) ×` : `Chỉ xem máy chưa nhập tuần (${missInView})`}</button>` : ''}
        </div>
      </div>
      <div class="bar" style="justify-content:space-between;align-items:center">
        <div class="seg"><button type="button" class="${isWk ? 'on' : ''}" data-act="gio-mode" data-k="week">Chốt theo tuần (BM04a)</button><button type="button" class="${!isWk ? 'on' : ''}" data-act="gio-mode" data-k="day">Nhập từng ngày</button></div>
        <span class="note">${isWk ? `Đang mở <b>Tuần ${wi + 1}</b> (${fd(wk[0])} – ${fd(wk[1])}), ngày ghi <b>${fd(d)}</b> · ${L0.length - missInView}/${L0.length} máy đã có số trong tuần` : `Ngày <b>${fd(d)}</b> · đã nhập ${filled}/${L0.length} máy`}</span>
      </div>
      <div class="bar">${isWk
        ? `<label>Tháng<input type="month" id="f-gmo" data-f="gmo" data-load value="${mo}" max="${today().slice(0, 7)}"></label><label>Tuần báo cáo<select id="f-gwk" data-f="gwk" data-load>${wks.map((w, i) => `<option value="${i}" ${i === wi ? 'selected' : ''}>Tuần ${i + 1} (${fd(w[0]).slice(0, 5)} – ${fd(w[1]).slice(0, 5)})</option>`).join('')}</select></label>`
        : `<label>Ngày<input type="date" id="f-date" data-f="date" data-load value="${F.date}" max="${today()}"></label>`}
        <label>Dự án<select id="f-gs" data-f="gs"><option value="">Tất cả (${A.length} máy)</option>${sites.map(x => `<option value="${esc(x)}" ${x === F.gs ? 'selected' : ''}>${esc(x || 'Chưa có dự án')} (${A.filter(e => (e.site || '') === x).length})</option>`).join('')}</select></label>
        <label>Nhóm<select id="f-g" data-f="g">${grpOpts(F.g, false, true)}</select></label>
        <label>Tìm<input id="f-q" data-f="q" value="${esc(F.q)}" placeholder="Mã, tên máy…"></label>
        <button class="btn y" data-act="save-day">Lưu tất cả</button></div>
      ${tbl('stack sheet', ['Thiết bị', 'Dự án', isWk ? 'Lần chốt gần nhất' : 'Lần trước', isWk ? '#Đồng hồ cuối tuần' : '#Đồng hồ hôm nay', isWk ? '#Chạy trong tuần' : '#Giờ chạy', isWk ? '#Tổng dầu tuần (lít)' : '#Nhiên liệu (lít)', 'Tình trạng', 'Ghi chú', ''], L.map(e => { const r = V.rows?.[e.id] || {}, x = D[e.id] || {}, u = unitOf(e); const m = x.m ?? (r.meter ?? ''); const st = x.s ?? (r.state || defSt(e.id)); const inW = isWk && hasInWk(e);
        // ngày đã nhập thì khóa, bấm Sửa mới nhập lại được
        const done = r.state != null || r.meter != null, lk = done && !UNL[d + '|' + e.id] ? 'disabled' : '';
        return `<tr><td>${eqName(e.id)}${isWk ? `<div>${inW ? pill('ok', 'Đã có trong tuần') : pill('na', 'Chưa nhập tuần')}</div>` : done ? `<div>${pill('ok', 'Đã nhập ngày này')}</div>` : ''}</td><td>${esc(e.site || '')}</td><td>${r.prev_meter != null ? nf(r.prev_meter, 1) + ' ' + u + '<div class="note">' + fd(r.prev_date) + '</div>' : '<span class="note">chưa có</span>'}</td><td class="n"><input type="number" step="0.1" inputmode="decimal" id="m-${e.id}" data-d="${e.id}|m" value="${esc(m)}" ${lk}></td><td class="n" id="hc-${e.id}">${hc(r.prev_meter, m, r.prev_date, d, u === 'km')}</td><td class="n"><input type="number" step="1" inputmode="decimal" id="fu-${e.id}" data-d="${e.id}|f" value="${esc(x.f ?? r.fuel ?? '')}" style="width:6.5em" ${lk}></td><td><select id="s-${e.id}" data-d="${e.id}|s" ${lk}>${Object.entries(HST).map(([k, v]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${v}</option>`).join('')}</select></td><td><input class="w" id="n-${e.id}" data-d="${e.id}|n" value="${esc(x.n ?? r.note ?? '')}" ${lk}></td><td>${ro() ? '' : lk ? `<button type="button" class="btn sm b" data-act="edit-one" data-id="${e.id}" title="Sửa số đã nhập ngày này">Sửa</button>` : `<button type="button" class="btn sm y" data-act="save-one" data-id="${e.id}" title="Lưu riêng máy này">Lưu</button>`}</td></tr>`; }))}
      <div class="bar"><button class="btn y" data-act="save-day">Lưu tất cả</button><span class="note" id="day-msg"></span></div>`;
  }
};
function hc(prev, m, prevDate, curDate, isKm) { if (m === '' || m == null || prev == null) return ''; const h = m - prev, days = prevDate && curDate ? Math.max(1, diff(prevDate, curDate)) : 1; return h < 0 ? `<span class="pill red">${nf(h, 1)}</span>` : !isKm && h > 24 * days ? `<span class="pill amb">${nf(h, 1)}</span>` : nf(h, 1); }

VIEWS['bao-duong'] = {
  async load() { V = { mt: await q(sb.from('tb_maintenance').select('*').order('done_date', { ascending: false }).limit(1000)) }; },
  draw() {
    const L = filtEq().filter(e => e.status !== 'Dừng sử dụng' && !noTrack(e)).map(e => ({ e, f: info(e) })).sort((a, b) => a.f.pm.remain - b.f.pm.remain);
    const mt = (V.mt || []).filter(m => inCo(m.equipment_id) && (!F.eq || m.equipment_id === F.eq));
    return `<h1 class="pad">Bảo dưỡng định kỳ (C1 / C2)</h1>
      <p class="note">Luân phiên C1 (thay dầu động cơ) và C2 (thay dầu + lọc) theo chu kỳ máy. Khi ghi bảo dưỡng và chọn C1/C2, vật tư theo định mức máy tự động xuất từ kho dự án máy đang đứng. Đã tự động loại trừ máy hàn, máy phát nhỏ, máy bơm vữa, trạm trộn.</p>
      <div class="bar"><label>Nhóm<select id="f-g" data-f="g">${grpOpts(F.g, false, true)}</select></label><label>Tìm<input id="f-q" data-f="q" value="${esc(F.q)}"></label><button class="btn y" data-act="add-maint">Ghi bảo dưỡng C1/C2</button></div>
      <h2>Lịch bảo dưỡng sắp tới</h2>
      ${tbl('stack', ['Thiết bị', 'Dự án', '#Lần trước', '#Hiện tại', '#Mốc tới', 'Cấp tới', 'Còn lại', 'Dự kiến', ''], L.map(({ e, f }) => `<tr><td>${eqName(e.id)}</td><td>${esc(e.site || '')}</td><td class="n">${nf(f.pm.lastPM)} ${f.pm.u}</td><td class="n">${nf(f.cur)} ${f.pm.u}</td><td class="n">${nf(f.pm.next)} ${f.pm.u}</td><td>${pill(f.pm.cap === 'C2' ? 'amb' : 'info', f.pm.cap)}</td><td>${pill(f.pm.lvl, f.pm.remain <= 0 ? 'Quá ' + nf(-f.pm.remain) + ' ' + f.pm.u : nf(f.pm.remain) + ' ' + f.pm.u)}</td><td>${f.pm.eta ? fd(f.pm.eta) : ''}</td><td><button class="btn sm y" data-act="add-maint" data-id="${e.id}">Ghi ${f.pm.cap}</button></td></tr>`))}
      <h2>Lịch sử bảo dưỡng</h2><div class="bar"><label>Thiết bị<select id="f-eq" data-f="eq">${eqOpts(F.eq, 'Tất cả thiết bị', true)}</select></label></div>
      ${maintTable(mt, true)}<p class="note">${mgr() ? `Chi phí bảo dưỡng: <b>${vnd(sum(mt, mCostBD))}</b>${sum(mt, mCostSC) ? ` · tính vào sửa chữa: <b>${vnd(sum(mt, mCostSC))}</b>` : ''} · ` : ''}${mt.length} lần</p>`;
  }
};

VIEWS['danh-muc'] = {
  draw() {
    const k = F.tk || '', T = (S.tasks || []).filter(t => !k || t.grp_key === k), m = mgr();
    const by = {}; T.forEach(t => { const x = t.grp_key + '|' + t.interval_h; (by[x] = by[x] || []).push(t); });
    const keys = Object.keys(TKEYS).filter(g => !k || g === k);
    return `<h1 class="pad">Danh mục bảo dưỡng</h1>
      <p class="note">Công việc cho từng cấp, tổng hợp từ sổ tay vận hành bảo dưỡng của Komatsu, Caterpillar, Sakai, Bauer và các hãng cẩu bánh xích. Cấp lớn gồm cả việc của cấp nhỏ: phiếu 1000 giờ có việc 250, 500 và 1000 giờ. Việc chung áp dụng cho mọi máy; máy được nhận loại theo tên nhóm (có chữ đào, lu, khoan, cẩu). Một số việc chỉ áp dụng cho một số hãng (theo cột Hãng của máy), ví dụ máy đào Sany, XCMG, LiuGong thay dầu thủy lực 2000 h còn Komatsu 5000 h. Nếu sổ tay đúng đời máy của bạn ghi khác, hãy sửa lại cho khớp.</p>
      <div class="bar"><label>Loại máy<select id="f-tk" data-f="tk"><option value="">Tất cả</option>${Object.entries(TKEYS).map(([a, b]) => `<option value="${esc(a)}" ${a === k ? 'selected' : ''}>${b}</option>`).join('')}</select></label>${m ? '<button class="btn y" data-act="add-task">Thêm công việc</button>' : ''}</div>
      ${keys.map(g => { const hs = [...new Set(T.filter(t => t.grp_key === g).map(t => t.interval_h))].sort((a, b) => a - b); if (!hs.length) return '';
        return `<h2>${TKEYS[g]}</h2>${hs.map(h => `<h3>Mỗi ${nf(h)} giờ</h3>${tbl('stack', ['Công việc', 'Căn cứ, ghi chú', ''], by[g + '|' + h].map(t => `<tr><td>${esc(t.task)}${t.brands ? `<div class="note">${t.brands[0] === '!' ? 'Trừ máy ' + esc(t.brands.slice(1)) : 'Chỉ máy ' + esc(t.brands)}</div>` : ''}</td><td class="note">${esc(t.note)}</td><td>${m ? `<button class="btn sm ghost" data-act="edit-task" data-id="${t.id}">Sửa</button> <button class="btn sm del" data-act="del-task" data-id="${t.id}">Xóa</button>` : ''}</td></tr>`))}`).join('')}`; }).join('')}`;
  }
};
function openTask(id) {
  const t = id ? S.tasks.find(x => x.id === id) : { grp_key: F.tk || 'chung', interval_h: 250, sort: 99 };
  modal(id ? 'Sửa công việc bảo dưỡng' : 'Thêm công việc bảo dưỡng', `<div class="grid2">${sel('grp_key', 'Loại máy', Object.entries(TKEYS), t.grp_key)}${sel('interval_h', 'Chu kỳ', [250, 500, 1000, 2000, 3000, 4000, 5000, 6000].map(h => [h, 'Mỗi ' + nf(h) + ' giờ']), t.interval_h)}</div>${fld('task', 'Công việc *', t.task, 'text', 'required')}${fld('note', 'Căn cứ, ghi chú (VD: Komatsu 1000 h)', t.note)}${fld('brands', 'Chỉ áp dụng cho hãng (để trống là mọi hãng; VD: Sany,XCMG; thêm ! ở đầu để loại trừ)', t.brands)}${fld('sort', 'Thứ tự', t.sort, 'number')}`,
    async v => { const o = { ...v, interval_h: +v.interval_h, sort: +v.sort || 0, note: v.note || null, brands: v.brands || null };
      if (id) await q(sb.from('tb_pm_tasks').update(o).eq('id', id)); else await q(sb.from('tb_pm_tasks').insert(o)); await loadCore(); });
}

// ---------- kế hoạch bảo dưỡng tháng (C1/C2), đề nghị vật tư, dự báo 6 tháng, báo cáo BM.03, TB-BM02 ----------
const perAdd = (p, n) => ymd(new Date(+p.slice(0, 4), +p.slice(5, 7) - 1 + n, 1)).slice(0, 7);
const perEnd = p => ymd(new Date(+p.slice(0, 4), +p.slice(5, 7), 0));
const perTxt = p => `Tháng ${+p.slice(5, 7)} năm ${p.slice(0, 4)}`;
const pmDay = () => +cfg().pm_day || 20;
// lập ngày 20 tháng này là kế hoạch của tháng sau
const defPer = () => perAdd(today().slice(0, 7), +today().slice(8, 10) >= pmDay() ? 1 : 0);
const planDate = p => perAdd(p, -1) + '-' + pad(pmDay());
const capTxt = c => c === 'C1' ? 'Thay dầu' : c === 'C2' ? 'Thay dầu + lọc' : '';
// định mức vật tư: levels 'C2' (chỉ C2), 'C1,C2' (mọi lần), 'KCN' (thay thế khi cần: lọc gió, lọc thủy lực… không tự tính vào nhu cầu kỳ nào)
const kitAt = (k, cap) => k.levels !== 'KCN' && (isOil(k) || String(k.levels || 'C2').includes(cap));
const isOil = k => /lít|lit|^l$/i.test(String(k.unit || '').trim()) || /^dầu|^nhớt|^mỡ/i.test(String(k.part_name || ''));
const kKey = k => k.part_code || k.part_name;
const unitOf = e => e.pm_unit === 'km' ? 'km' : 'h';
// chi phí bảo dưỡng chỉ gồm dầu, lọc động cơ, lọc nhiên liệu kỳ C1/C2; dòng đánh dấu cost_sc tính vào sửa chữa (migration 026)
// dầu, lọc ghi rõ loại không thuộc C1/C2 (thủy lực, lọc gió, hộp số, mỡ, dầu phanh, dầu lạnh…) tính sửa chữa; dầu mỡ, dầu nhớt, lọc ghi chung tính bảo dưỡng
const SC_OIL = /thủy lực|thuỷ lực|hyspin|AW ?68|AWH|HLP|lọc gió|lọc khí|hộp số|80W|\bmỡ\b|phanh|thắng|lạnh|lốc|lóc|cantex|VS oil|trợ lực/i, isScOil = t => { t = String(t || ''); return SC_OIL.test(t.replace(/dầu mỡ/gi, '')) || !/dầu|nhớt|lọc/i.test(t); };
const mCostBD = m => m.cost_sc ? 0 : +m.cost || 0, mCostSC = m => m.cost_sc ? +m.cost || 0 : 0;
// xe theo km: 1.500 km tương đương 250 giờ (6 km = 1 giờ) khi tính giờ chạy, hiệu quả; số đồng hồ và mốc bảo dưỡng vẫn theo km
const KM_PER_H = 1500 / 250, kmToH = v => Math.round(v / KM_PER_H * 10) / 10;
const kmH = r => (r || []).map(x => { const e = S.byId[x.equipment_id]; return e && unitOf(e) === 'km' ? { ...x, km: +x.hours || 0, hours: kmToH(+x.hours || 0) } : x; });
const KT = { kh: 'KH Bảo dưỡng tháng', vt: 'ĐNVT', d6: 'KH BD 6 tháng', gs: 'BC BD tháng', gm: 'BM04', tt: 'BM02', cb: 'TB-BM02', sc: 'BM03', kd: 'KĐ-BH' },
  KTD = { kh: 'Kế hoạch bảo dưỡng tháng (lập ngày 20)', vt: 'Đề nghị cung cấp vật tư theo dự án: tự điền vật tư, đơn vị, số lượng theo cấp BD trong kế hoạch; xuất chung file với KH Bảo dưỡng tháng (sheet ĐNVT)', d6: 'Dự báo kế hoạch bảo dưỡng 6 tháng tới', gs: 'Báo cáo theo dõi giám sát bảo dưỡng trong tháng', sc: 'Báo cáo bảo dưỡng, sửa chữa và kế hoạch sửa chữa tháng tiếp theo', tt: 'Bảng tổng hợp tình trạng thiết bị', gm: 'Báo cáo tổng hợp giờ máy tháng (BM04a theo tuần, BM04b theo dự án, BM04c theo chủng loại)', cb: 'Báo cáo cảnh báo an toàn thiết bị', kd: 'Báo cáo thời hạn kiểm định, bảo hiểm MMTB (2 sheet KIỂM ĐỊNH và BẢO HIỂM)' };

// tốc độ chạy máy (giờ/ngày) tính từ nhật trình trước ngày D
function rateOf(id, D) {
  const L = (V.hlBy?.[id] || []).filter(l => l.log_date <= D && +l.meter > 0);
  for (const days of [90, 180, 400]) { const a = L.filter(l => diff(l.log_date, D) <= days); if (a.length < 2) continue;
    const x = a[0], y = a[a.length - 1], d = diff(x.log_date, y.log_date) - holIn(addD(x.log_date, 1), y.log_date), h = +y.meter - +x.meter; if (d >= 7 && h > 0) return h / d; }
  return 0;
}
// KH bảo dưỡng tháng: giờ trung bình/ngày của 30 ngày làm việc (bỏ ngày lễ, Tết) trước ngày lập; thiếu số liệu thì dùng cách tính dài hơn ở trên
function rate30(id, D) {
  let a = D, n = 0; while (n < 30) { a = addD(a, -1); if (!isHol(a)) n++; }
  const L = (V.hlBy?.[id] || []).filter(l => l.log_date <= D && +l.meter > 0), y = L[L.length - 1];
  const x = [...L].reverse().find(l => l.log_date <= a) || L.find(l => l.log_date > a);
  if (y && x && x !== y) { const d = diff(x.log_date, y.log_date) - holIn(addD(x.log_date, 1), y.log_date), h = +y.meter - +x.meter; if (d >= 7 && h >= 0) return h / d; }
  return rateOf(id, D);
}
// tình trạng bảo dưỡng của máy tại ngày D
function pmAt(e, D, r30) {
  const ms = (V.mtBy?.[e.id] || []).filter(m => m.done_date <= D && +m.meter > 0), last = ms[ms.length - 1];
  const L = (V.hlBy?.[e.id] || []).filter(l => l.log_date <= D && +l.meter > 0);
  const H = last ? +last.meter : (+e.pm0 || 0), cur = Math.max(L.length ? +L[L.length - 1].meter : 0, last && last.done_date === D ? H : 0) || H;
  const lastCap = last?.cap || (last ? (+last.level >= 500 ? 'C2' : 'C1') : 'C2'), cap = lastCap === 'C1' ? 'C2' : 'C1';
  const iv = +e.pm_interval || 250, due = H + iv, used = cur - H, remain = due - cur, rate = r30 ? rate30(e.id, D) : rateOf(e.id, D);
  const dueDate = remain <= 0 ? D : rate > 0 ? runAdd(D, Math.ceil(remain / rate)) : null;
  return { e, site: e.site, last_date: last?.done_date || null, last_meter: last ? H : (e.pm0 != null ? H : null), last_cap: last ? lastCap : null, cur_meter: L.length || last ? cur : null, cap, iv, due_meter: due, used, remain, rate, due_date: e.pm_note ? null : dueDate, note: e.pm_note || capTxt(cap) };
}
const isPmPart = n => { const x = String(n || '').trim().toLowerCase(); return /^((đntt\s+)?(cp|chi phí)\s*)?(mua\s+)?(bộ |lõi |phin |bầu )?(dầu|nhớt|lọc|mỡ)(?=$|[\s,.;:(\/+-])/u.test(x) || /^(cước|phí|chi phí|cp|nhận)/u.test(x) && /(^|\s)lọc(?=$|[\s,.;:(\/+-])/u.test(x); };
const isEngOil = n => { const x = String(n || '').trim().toLowerCase(); return /^(dầu|nhớt)/u.test(x) && /động cơ|máy nổ|\b(5|10|15|20)w|cf-?4|ci-?4|ch-?4|cd ?40/u.test(x); };
const inPlan = e => !noTrack(e) && (e.use_unit || V.capEq?.has(e.id) || V.kitBy?.[e.id]);
// danh sách kế hoạch của kỳ p: đã chốt thì lấy bản chốt, chưa thì tính theo số liệu
const planD = p => { const d = F.kd && F.kd.slice(0, 7) >= perAdd(p, -1) && F.kd.slice(0, 7) <= p ? F.kd : planDate(p); return d < today() ? d : today(); };
function planRows(p, live) {
  const saved = (V.plans || []).filter(x => x.period === p && inCo(x.equipment_id));
  // tháng chưa bắt đầu: chỉ cố định khi Quản lý đã tự bấm chốt; bản tạo khi nạp dữ liệu cũ (không có người chốt) thì tính theo số mới
  const fixed = saved.length && (saved.some(x => x.chot_at) || p + '-01' <= today());
  if (fixed && !live) return { saved: true, D: saved[0].plan_date, rows: saved.map(x => ({ ...x, e: S.byId[x.equipment_id], used: x.cur_meter != null && x.last_meter != null ? x.cur_meter - x.last_meter : null })).filter(x => x.e) };
  const D = planD(p), A = addD(planDate(perAdd(p, -1)), 0) < D ? planDate(perAdd(p, -1)) : addD(D, -30), off = [], nolog = [];
  const rows = S.eq.filter(inPlan).map(e => { const h = e.pm_note ? 1 : runIn(e.id, A, D); if (h === 0) { off.push({ e, cur: lastMeter(e.id, D) }); return null; } if (h == null) nolog.push(e); return pmFor(e, D, p); }).filter(Boolean);
  return { saved: false, D, A, rows, off, nolog };
}
// giờ chạy của máy trong kỳ (a, b]: null = không có dòng giờ nào trong kỳ; 0 = có khai báo nhưng đồng hồ không tăng (máy không hoạt động)
function runIn(id, a, b) {
  const L = V.hlBy?.[id] || [], inK = L.filter(l => l.log_date > a && l.log_date <= b); if (!inK.length) return null;
  const mt = inK.filter(l => +l.meter > 0).map(l => +l.meter), base = L.filter(l => l.log_date <= a && +l.meter > 0).pop(), wk = inK.some(l => l.state === 'L');
  if (base && mt.length) return Math.max(0, Math.max(...mt) - +base.meter);
  if (!base && mt.length >= 2) return Math.max(...mt) - Math.min(...mt);
  return wk ? null : 0;
}
const lastMeter = (id, D) => { const l = (V.hlBy?.[id] || []).filter(x => x.log_date <= D && +x.meter > 0).pop(); return l ? +l.meter : null; };
// KH tháng p lập tại ngày D theo giờ thực tế: máy đã quá giờ, hoặc ngày đến hạn dự kiến (giờ còn lại ÷ giờ TB 30 ngày làm việc) không muộn hơn cuối tháng p.
// Máy đến hạn những ngày cuối tháng lập mà chưa làm vẫn có tên (chưa đủ giờ thì tự sang tháng sau); máy dừng, chưa có giờ vẫn liệt kê.
function pmFor(e, D, p) {
  const r = pmAt(e, D, true); if (e.pm_note || r.cur_meter == null || r.cur_meter >= r.due_meter || !(r.rate > 0) || !r.due_date) return r;
  return r.due_date <= perEnd(p) ? r : null;
}
const sortPlan = rows => rows.slice().sort((a, b) => (!!a.e.pm_note - !!b.e.pm_note) || String(a.site || '').localeCompare(String(b.site || ''), 'vi') || String(a.e.code).localeCompare(String(b.e.code)));
// ghép dòng định mức bảo dưỡng (tb_pm_kits) với danh mục kho (tb_v_stock / tb_v_stock_site)
function matchKitPart(k, parts) {
  if (!k || !parts?.length) return null;
  const c1 = nk(k.part_code), c2 = nk(k.equiv), nm = nk(k.part_name), sc = nk(smCode(k.part_name));
  return parts.find(p => c1 && p.code && nk(p.code) === c1)
    || parts.find(p => c2 && p.code && nk(p.code) === c2)
    || parts.find(p => sc && p.code && nk(p.code) === sc)
    || parts.find(p => nm && nk(p.name) === nm)
    || parts.find(p => c1 && nk(p.name).includes(c1))
    || parts.find(p => sc && nk(p.name).includes(sc))
    || (isOil(k) ? parts.find(p => isEngOil(p.name) || (p.category === 'Dầu mỡ' && /động cơ|15w40|20w50|10w30/i.test(p.name))) : null);
}
function siteOnHand(partId, site, rows = S.stkSite) {
  if (rows === null) return null;
  if (!site) return null;
  const hit = (rows || []).find(x => x.part_id === partId && nk(x.site) === nk(site));
  return hit ? (+hit.on_hand || 0) : 0;
}
// đề nghị vật tư: theo dự án, từng máy, từng vật tư
function reqRows(p, rows) {
  const prevOf = (eid, key) => (V.req || []).filter(r => r.equipment_id === eid && r.part_key === key && r.period < p).sort((a, b) => b.period.localeCompare(a.period))[0];
  const bySite = {};
  for (const r of sortPlan(rows)) { if (r.e.pm_note) continue; const kit = (V.kitBy?.[r.e.id] || []); if (!kit.length) continue;
    const siteParts = S.stkSite ? S.stkSite.filter(x => nk(x.site) === nk(r.site)) : null;
    const lines = kit.map(k => { const key = kKey(k), oil = isOil(k), need = k.levels !== 'KCN' && (oil || String(k.levels || 'C2').includes(r.cap)) ? +k.qty || 0 : 0;
      const sv = (V.req || []).find(x => x.period === p && x.equipment_id === r.e.id && x.part_key === key), pv = prevOf(r.e.id, key);
      const hitSite = !oil && sv?.ton == null && siteParts ? matchKitPart(k, siteParts) : null;
      const ton = oil ? null : sv?.ton != null ? +sv.ton : hitSite ? Math.max(0, +hitSite.on_hand || 0) : pv ? Math.max(0, (+pv.ton || 0) + (+pv.xin || 0) - (+pv.need || 0)) : 0;
      const xin = oil ? null : sv?.xin != null && sv.ton != null && +sv.need === need ? +sv.xin : Math.max(0, need - ton);
      return { k, key, oil, need, ton, xin, note: sv?.note ?? '' }; });
    (bySite[r.site || 'Chưa rõ dự án'] ??= []).push({ r, lines }); }
  return bySite;
}
// dự báo các lần bảo dưỡng trong n tháng tới
function forecast(n = 6) {
  const D = today(), end = perEnd(perAdd(D.slice(0, 7), n - 1)), out = [];
  for (const e of S.eq.filter(inPlan)) { if (e.pm_note) continue; const s = pmAt(e, D); let H = s.last_meter ?? 0, cap = s.cap, k = 0;
    while (k++ < 40) { const due = H + s.iv, date = due <= s.cur_meter ? D : s.rate > 0 ? runAdd(D, Math.ceil((due - s.cur_meter) / s.rate)) : null; if (!date || date > end) break;
      out.push({ e, cap, due, date, late: due <= s.cur_meter, rate: s.rate }); H = due; cap = cap === 'C1' ? 'C2' : 'C1'; } }
  return out;
}
const kitNeed = (e, cap) => (V.kitBy?.[e.id] || []).map(k => ({ k, q: kitAt(k, cap) ? +k.qty || 0 : 0 })).filter(x => x.q > 0);
// giám sát bảo dưỡng: kế hoạch đã chốt của kỳ p so với thực tế
function superRows(p) {
  const P = (V.plans || []).filter(x => x.period === p && inCo(x.equipment_id) && S.byId[x.equipment_id]), end = perEnd(p);
  return P.map(x => { const e = S.byId[x.equipment_id], act = (V.mtBy?.[e.id] || []).find(m => +m.meter > 0 && m.done_date > x.plan_date && m.done_date <= end);
    const lateD = act && x.due_date ? diff(x.due_date, act.done_date) : null, lateH = act && x.due_meter != null ? +act.meter - +x.due_meter : null;
    const atEnd = pmAt(e, end < today() ? end : today());
    return { x, e, act, lateD, lateH, note: act ? (act.note || '') : x.note && !/^thay/i.test(x.note) ? x.note : atEnd.cur_meter != null && x.due_meter != null && atEnd.cur_meter < x.due_meter ? 'Máy chưa đủ giờ bảo dưỡng' : 'Chưa bảo dưỡng, quá hạn' }; })
    .sort((a, b) => String(a.e.code).localeCompare(String(b.e.code)));
}
const supSum = R => { const done = R.filter(r => r.act); return { n: R.length, done: done.length, not: R.length - done.length, early: done.filter(r => r.lateH != null && r.lateH < -50).length, late: done.filter(r => r.lateH != null && r.lateH > 80).length, ok: done.filter(r => r.lateH == null || (r.lateH >= -50 && r.lateH <= 80)).length }; };
const repTot = r => sum(r.repair_items || [], i => (+i.qty || 0) * (+i.unit_price || 0)) + (+r.labor_cost || 0);
// BM.02 bảng tổng hợp tình trạng thiết bị: tính từ trạng thái hàng ngày (L hoạt động, C chờ việc, H sửa chữa, B bảo dưỡng), phiếu sửa chữa và bảo dưỡng trong khoảng ngày
function bm02Rows(a, z) {
  const RP = (V.rep || []).filter(r => r.repair_date <= z && (r.repair_date >= a || (r.status || 'xong') !== 'xong' || (r.done_date && r.done_date >= a)));
  return S.eq.filter(e => inCo(e.id) && e.grp !== 'Chi phí chung' && !noTrack(e) && (e.use_unit || RP.some(r => r.equipment_id === e.id))).map(e => {
    const L = (V.hlBy?.[e.id] || []).filter(h => h.log_date >= a && h.log_date <= z), n = st => L.filter(h => (h.state || 'L') === st).length, last = L[L.length - 1]?.state;
    const rp = RP.filter(r => r.equipment_id === e.id), open = rp.filter(r => (r.status || 'xong') !== 'xong'), mt = (V.mtBy?.[e.id] || []).filter(m => +m.meter > 0 && m.done_date >= a && m.done_date <= z);
    // tình trạng hằng ngày quyết định: Sửa chữa = máy đang dừng, ghi Đang sửa chữa; có phiếu báo hỏng nhưng vẫn Hoạt động thì vẫn là hoạt động
    const sc = last ? last === 'H' : e.status === 'Đang sửa chữa';
    const act = e.status === 'Dừng sử dụng' ? 'Dừng sử dụng' : sc ? 'Đang sửa chữa' : last === 'B' ? 'Đang bảo dưỡng' : last === 'C' || (!last && e.status === 'Chờ việc') ? 'Dừng chờ' : open.length ? 'Máy đang hoạt động (có hỏng chờ sửa)' : 'Máy đang hoạt động bình thường';
    const use = sc ? 'Đang dừng (sửa chữa)' : last === 'B' ? 'Đang dừng (bảo dưỡng)' : last === 'C' || (!last && e.status === 'Chờ việc') ? 'Dừng chờ' : e.status === 'Dừng sử dụng' ? 'Dừng sử dụng' : 'Đang sử dụng';
    const tm = rp.map(r => fd(r.repair_date) + (r.status === 'xong' ? (r.done_date && r.done_date !== r.repair_date ? ' → ' + fd(r.done_date) : '') : ' → chưa xong')).join('; ');
    const days = [['L', 'làm việc'], ['H', 'sửa chữa'], ['B', 'bảo dưỡng'], ['C', 'chờ']].map(([k, t]) => n(k) ? `${n(k)} ngày ${t}` : '').filter(Boolean).join(', ');
    const note = [!sc ? hienTuong(open) : '', days, mt.length ? 'BD ' + mt.map(m => (m.cap || '') + ' ' + fd(m.done_date)).join(', ') : '', e.pm_note || ''].filter(Boolean).join('; ');
    return { e, act, kt: rp.length ? rp.map(r => r.title).join('; ') : 'Bình thường', vs: 'Đạt', use, dx: !rp.length ? '' : open.length ? (sc ? 'Đang sửa chữa' : 'Chờ sửa, máy vẫn hoạt động') : 'Đã khắc phục xong', cost: sum(rp, repTot), tm, note, bad: sc };
  }).sort((x, y) => (x.e.site || '').localeCompare(y.e.site || '') || (x.e.code || '').localeCompare(y.e.code || ''));
}
async function xlsTT() {
  toast('Đang lập file…'); await exjLib(); const [a, z] = repRange(), wb = new ExcelJS.Workbook(), nc = 16, R = bm02Rows(a, z), [yy, mm] = z.split('-'); await xlLogos(wb);
  const ws = xlSheet(wb, 'BM02', [5, 12, 11, 26, 9, 14, 20, 30, 13, 9, 9, 13, 20, 13, 18, 28]);
  xlHead(ws, nc, `BẢNG TỔNG HỢP TÌNH TRẠNG THIẾT BỊ\nTháng ${+mm} Năm ${yy}`, `Mã hiệu: BM.02_FECON-QLMMTB\nTừ ${fd(a)} đến ${fd(z)}`, 2, 'fecon', 32);
  xlMerge(ws, 3, 2, 3, 8, 'Công ty/Đơn vị: ' + repCo(), { b: false }); xlCell(ws, 3, 10, 'Ngày cập nhật:', { b: false }); xlCell(ws, 3, 11, xd(z), { fmt: 'dd/mm/yyyy', b: false }); ws.getRow(3).height = 20;
  const H = { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' };
  ['TT', 'Mã Tài sản', 'Mã thiết bị', 'Tên thiết bị', 'Đơn vị sử dụng', 'Vị trí', 'Tình trạng hoạt động', 'Tình trạng kỹ thuật', 'Mức độ tuân thủ Vệ sinh bảo trì Ca\n(theo Nhật trình máy)', null, null, 'Tình trạng sử dụng/ dừng chờ', 'Đề xuất\n(sửa chữa/ cho thuê/ thanh lý…)', 'Chi phí (Dự kiến)', 'Thời gian (Dự kiến)', 'Ghi chú'].forEach((t, i) => { if (t != null) xlMerge(ws, 4, i + 1, 5, i + 1, t, H); });
  xlMerge(ws, 4, 10, 4, 11, 'Hình ảnh', H); xlCell(ws, 5, 10, 'Tổng thể', H); xlCell(ws, 5, 11, 'Chi tiết', H); ws.getRow(4).height = 30; ws.getRow(5).height = 30;
  R.forEach((r, i) => [i + 1, r.e.asset_code || null, r.e.code, r.e.name + (r.e.operator ? ` (${r.e.operator})` : ''), r.e.use_unit || coName(r.e.company_id), r.e.site || '', r.act, r.kt, r.vs, null, null, r.use, r.dx || null, r.cost || null, r.tm || null, r.note || null]
    .forEach((v, j) => xlCell(ws, 6 + i, j + 1, v, { al: { horizontal: [0, 1, 2, 4, 8].includes(j) ? 'center' : j === 13 ? 'right' : 'left' }, fmt: j === 13 ? '#,##0' : undefined, font: j === 6 && r.bad ? { color: { argb: 'FFC00000' } } : undefined })));
  const y = 6 + R.length; xlMerge(ws, y, 1, y, 13, 'Cộng chi phí', { font: { bold: true }, al: { horizontal: 'center' } }); xlCell(ws, y, 14, fx(R.length ? `SUM(N6:N${y - 1})` : '0', sum(R, r => r.cost)), { font: { bold: true }, fmt: '#,##0' }); xlCell(ws, y, 15, null); xlCell(ws, y, 16, null);
  xlSign(ws, y + 2, nc, ['LÃNH ĐẠO PHỤ TRÁCH', 'PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(today()));
  await saveXlsx(wb, `BM02 T${+z.slice(5, 7)}.${z.slice(0, 4)}.xlsx`);
}
const repNext = () => F.kpn || perAdd(repRange()[1].slice(0, 7), 1);
async function openRPL(id, per) {
  const x = id ? V.rpl.find(r => r.id === id) : { period: per, equipment_id: S.eq[0]?.id, kind: 'Sửa chữa', plan_date: per + '-15' };
  modal(id ? 'Sửa kế hoạch sửa chữa' : 'Thêm kế hoạch sửa chữa', `<div class="grid2">${eqSel(x.equipment_id)}${fld('period', 'Tháng kế hoạch', x.period, 'month', 'required')}</div>${fld('title', 'Nội dung sửa chữa', x.title, 'text', 'required')}
    <div class="grid2">${sel('kind', 'Phân loại', ['Sửa chữa', 'Bảo dưỡng', 'Thay thế', 'Đại tu', 'Kiểm định'], x.kind)}${fld('plan_date', 'Ngày dự kiến', x.plan_date, 'date')}${fld('est_cost', 'Chi phí dự kiến (đ, trước VAT)', x.est_cost, 'number')}${fld('note', 'Ghi chú', x.note)}</div>
    ${id && !x.repair_id ? `<p><button type="button" class="btn sm ghost" data-act="rpl-rm" data-id="${id}">Xóa dòng này</button></p>` : ''}`,
    async v => { const o = { equipment_id: v.equipment_id, period: v.period, title: v.title, kind: v.kind, plan_date: v.plan_date || null, est_cost: nn(v.est_cost), note: v.note || null };
      if (id) await q(sb.from('tb_rep_plan').update(o).eq('id', id)); else await q(sb.from('tb_rep_plan').insert(o)); });
}
const repRange = () => [F.kf || perAdd(today().slice(0, 7), -1) + '-27', F.kto || today()];

VIEWS['ke-hoach-bd'] = {
  async load() {
    const [mt, hl, kit, pl, rq, rp, rpl, ct] = await Promise.all([all('tb_maintenance', 'id,equipment_id,done_date,meter,level,cap,note,cost,cost_sc,items', x => x.order('done_date').order('meter')), all('tb_hour_logs', 'equipment_id,log_date,meter,state', x => x.order('log_date')),
      all('tb_pm_kits', '*', x => x.order('sort')).catch(() => []), all('tb_pm_plan', '*').catch(() => []), all('tb_pm_req', '*').catch(() => []), mgr() ? all('tb_repairs', '*, repair_items:tb_repair_items(qty,unit_price,part_name)', x => x.order('repair_date')).catch(() => []) : [], all('tb_rep_plan', '*', x => x.order('plan_date')).catch(() => []), all('tb_certificates', '*', x => x.order('expiry_date')).catch(() => [])]);
    const by = (a, k = 'equipment_id') => a.reduce((o, x) => ((o[x[k]] ??= []).push(x), o), {});
    V = { mtBy: by(mt), hlBy: by(hl), kitBy: by(kit), plans: pl, req: rq, rep: rp.filter(r => inCo(r.equipment_id)), rpl: rpl.filter(r => inCo(r.equipment_id)), ct, capEq: new Set(mt.filter(m => m.cap).map(m => m.equipment_id)) };
  },
  draw() {
    const t = KT[F.kt] ? F.kt : 'kh', p = F.kp || defPer(), m = mgr() && !ro();
    const tabs = `<div class="bar tabs">${Object.entries(KT).filter(([k]) => mgr() || ['kh', 'vt', 'd6'].includes(k)).map(([k, v]) => `<button class="btn sm ${k === t ? 'y' : 'ghost'}" data-act="kt" data-k="${k}" title="${esc(KTD[k])}">${v}</button>`).join('')}</div><p class="note">${esc(KTD[t] || '')}</p>`;
    const perSel = `<label>Kỳ kế hoạch<input type="month" id="f-kp" data-f="kp" data-load="1" value="${p}"></label>${t === 'kh' || t === 'vt' ? `<label>Ngày lập (số giờ tính đến ngày này)<input type="date" id="f-kd" data-f="kd" max="${today()}" value="${planD(p)}"></label>` : ''}`;
    let body = '';
    if (t === 'kh' || t === 'vt') {
      const P = planRows(p, F.klive), rows = sortPlan(P.rows);
      const info = `<p class="note">${perTxt(p)} · lập ngày ${fd(P.D)} · ${P.saved ? '<b>đã chốt</b> (số liệu cố định để so với thực tế cuối tháng)' : 'tính theo số giờ trên web, chưa chốt'} · chu kỳ C1 thay dầu, C2 thay dầu + lọc, luân phiên mỗi ${nf(250)} giờ (ô tô 1.500 km).</p>`;
      const btns = `<button class="btn" data-act="kh-xls" data-k="${p}">Xuất Excel</button>${m ? `<button class="btn y" data-act="kh-save" data-k="${p}">${P.saved ? 'Chốt lại theo số liệu mới' : 'Chốt kế hoạch tháng'}</button>` : ''}${P.saved ? `<button class="btn ghost" data-act="kh-live">${F.klive ? 'Xem bản đã chốt' : 'Xem số liệu mới nhất'}</button>` : ''}`;
      if (t === 'kh') {
        const due = rows.filter(r => !r.e.pm_note && r.due_date && r.due_date <= perEnd(p)), over = rows.filter(r => !r.e.pm_note && r.due_meter != null && r.cur_meter != null && r.cur_meter >= r.due_meter);
        body = `${info}<div class="bar">${perSel}${btns}</div>
          <div class="cards"><div class="card"><div class="note">Máy trong kế hoạch</div><b>${rows.length}</b></div><div class="card amb"><div class="note">Đến hạn trong ${perTxt(p).toLowerCase()}</div><b>${due.length}</b>${sum(due, r => r.cap === 'C2')} lần C2 · ${sum(due, r => r.cap === 'C1')} lần C1</div><div class="card red"><div class="note">Đã quá giờ bảo dưỡng</div><b>${over.length}</b></div><div class="card"><div class="note">Dừng chờ, sửa chữa, thanh lý</div><b>${rows.filter(r => r.e.pm_note).length}</b></div></div>
          ${tbl('stack scroll', ['STT', 'Mã TB', 'Tên máy (lái máy)', 'Đơn vị', 'Vị trí', 'Cấp gần nhất', 'Ngày', '#Giờ lúc BD', '#Giờ lúc lập KH', 'Cấp KH', '#Giờ làm BD', '#Đã chạy', 'Dự kiến', 'Ghi chú', ''], rows.map((r, i) => { const ov = r.cur_meter != null && r.due_meter != null && r.cur_meter >= r.due_meter;
            return `<tr><td>${i + 1}</td><td><a href="#tb-${encodeURIComponent(r.e.code)}">${esc(r.e.code)}</a></td><td>${esc(r.e.name)}${r.e.operator ? ` <span class="note">(${esc(r.e.operator)})</span>` : ''}</td><td>${esc(r.e.use_unit || '')}</td><td>${esc(r.site || '')}</td><td>${esc(r.last_cap || '')}</td><td>${fd(r.last_date)}</td><td class="n">${r.last_meter != null ? nf(r.last_meter) : ''}</td><td class="n">${r.cur_meter != null ? nf(r.cur_meter) : ''}</td><td><b>${esc(r.cap || '')}</b></td><td class="n">${nf(r.due_meter)}${unitOf(r.e) === 'km' ? ' km' : ''}</td><td class="n">${r.used != null ? nf(r.used) : ''}</td><td>${r.e.pm_note ? '' : ov ? pill('red', 'Quá ' + nf(r.cur_meter - r.due_meter)) : r.due_date ? fd(r.due_date) : '<span class="note">chưa có giờ</span>'}</td><td>${esc(r.note || '')}</td><td>${m ? `<button class="btn sm ghost" data-act="kit" data-id="${r.e.id}">Vật tư (${(V.kitBy?.[r.e.id] || []).length})</button>` : ''}</td></tr>`; }))}
          ${P.off?.length ? `<details class="more"><summary><b>${P.off.length} máy không đưa vào kế hoạch</b> vì không hoạt động: giờ máy không tăng từ ${fd(P.A)} đến ${fd(P.D)}</summary>${tbl('stack', ['Mã TB', 'Tên máy', 'Vị trí', '#Giờ đồng hồ'], P.off.map(x => `<tr><td><a href="#tb-${encodeURIComponent(x.e.code)}">${esc(x.e.code)}</a></td><td>${esc(x.e.name)}</td><td>${esc(x.e.site || '')}</td><td class="n">${x.cur != null ? nf(x.cur) : ''}</td></tr>`))}<p class="note">Khi máy được bảo dưỡng để đi làm, ghi vào sửa chữa hoặc bảo dưỡng; máy chạy lại có giờ thì tự vào kế hoạch kỳ sau.</p></details>` : ''}
          ${P.nolog?.length ? `<details class="more"><summary><b>${P.nolog.length} máy chưa nhập giờ</b> từ ${fd(P.A)} đến ${fd(P.D)}: vẫn để trong kế hoạch, nhờ thư ký nhập giờ để biết máy có chạy hay không</summary><p>${P.nolog.map(e => `<a href="#tb-${encodeURIComponent(e.code)}">${esc(e.code)}</a> ${esc(e.name)}`).join(' · ')}</p></details>` : ''}
          <p class="note">Máy vào kế hoạch khi có "Đơn vị sử dụng" trong thông tin máy. Máy có khai báo giờ trong kỳ (từ ngày lập kế hoạch tháng trước) mà đồng hồ không tăng thì không đưa vào kế hoạch. Giờ lúc lập KH lấy số đồng hồ gần nhất trước ngày lập. Dự kiến = ngày lập + giờ còn lại ÷ số giờ chạy trung bình/ngày của 30 ngày làm việc trước ngày lập, bỏ qua các ngày nghỉ lễ, Tết (sửa ở Quản trị). Máy vào kế hoạch khi đã quá giờ hoặc dự kiến đến hạn trước hết tháng kế hoạch; máy chưa đủ giờ cuối tháng này thì tự sang tháng sau. Đổi ngày lập để xem, xuất kế hoạch theo số giờ đến ngày đó.</p>`;
      } else {
        const G = reqRows(p, rows), ppl = cfg().pm_people || {};
        body = `${info}<div class="bar">${perSel}${btns}${m ? `<button class="btn y" data-act="vt-save" data-k="${p}">Lưu tồn, ghi chú</button>` : ''}</div>
          <p class="note">Số cần = danh mục vật tư của máy theo cấp kế hoạch (lọc chỉ thay ở C2, dầu thay mọi lần). Tồn đợt trước tự tính = tồn + xin nhập − cần của đợt trước; sửa tay được. Xin nhập = cần − tồn.</p>
          ${Object.entries(G).map(([site, L]) => { const pp = ppl[site] || {}, oil = sum(L, x => sum(x.lines.filter(l => l.oil), l => l.need)), fx = sum(L, x => sum(x.lines.filter(l => !l.oil), l => l.xin));
            return `<h2>${esc(site)} <span class="note">· ${L.length} máy · xin nhập ${nf(fx)} lọc · dầu động cơ ${nf(oil)} lít</span></h2>
            <div class="bar"><label>Người đề nghị<input data-pp="${esc(site)}|name" value="${esc(pp.name || '')}" ${m ? '' : 'disabled'}></label><label>Chức vụ<input data-pp="${esc(site)}|title" value="${esc(pp.title || '')}" ${m ? '' : 'disabled'}></label></div>
            ${tbl('stack scroll', ['Thiết bị', 'Cấp', 'Vật tư', 'Đơn vị', '#Cần', '#Tồn đợt trước', '#Xin nhập', 'Ghi chú'], L.flatMap(({ r, lines }) => lines.map((l, j) => `<tr>${j ? '<td></td><td></td>' : `<td><b>${esc(r.e.code)}</b> ${esc(r.e.name)}${r.e.operator ? ` (${esc(r.e.operator)})` : ''}</td><td><b>${esc(r.cap)}</b></td>`}<td>${esc(l.k.part_name)}${l.k.equiv ? ` <span class="note">TĐ ${esc(l.k.equiv)}</span>` : ''}</td><td>${esc(l.k.unit)}</td><td class="n">${nf(l.need, 1)}</td><td class="n">${l.oil ? '' : m ? `<input type="number" min="0" step="any" style="width:5em" data-rq="${r.e.id}|${esc(l.key)}|ton|${r.cap}|${l.need}" value="${l.ton}">` : nf(l.ton)}</td><td class="n">${l.oil ? '' : `<b>${nf(l.xin)}</b>`}</td><td>${l.oil ? '' : m ? `<input data-rq="${r.e.id}|${esc(l.key)}|note|${r.cap}|${l.need}" value="${esc(l.note)}">` : esc(l.note)}</td></tr>`)))}`; }).join('') || '<p class="note">Chưa có máy nào có danh mục vật tư. Bấm "Vật tư" ở bảng kế hoạch để thêm.</p>'}`;
      }
    } else if (t === 'd6') {
      const E = forecast(6), mons = Array.from({ length: 6 }, (_, i) => perAdd(today().slice(0, 7), i)), byE = {};
      E.forEach(x => (byE[x.e.id] ??= []).push(x));
      const tot = mons.map(mo => { const L = E.filter(x => x.date.slice(0, 7) === mo), parts = {};
        L.forEach(x => kitNeed(x.e, x.cap).forEach(({ k, q }) => { const key = isOil(k) ? k.part_name : kKey(k); (parts[key] ??= { k, q: 0 }).q += q; }));
        return { mo, n: L.length, c1: L.filter(x => x.cap === 'C1').length, c2: L.filter(x => x.cap === 'C2').length, parts }; });
      const keys = [...new Set(tot.flatMap(x => Object.keys(x.parts)))].sort((a, b) => (isOil(tot.find(t => t.parts[a]).parts[a].k) - isOil(tot.find(t => t.parts[b]).parts[b].k)) || a.localeCompare(b));
      body = `<p class="note">Dự báo từ số đồng hồ mới nhất và số giờ chạy trung bình/ngày 3 tháng gần nhất của từng máy. Máy dừng chờ, đang sửa, chờ thanh lý không tính. Ô đỏ là đã quá giờ.</p>
        <div class="bar"><button class="btn" data-act="d6-xls">Xuất Excel</button></div>
        <div class="cards">${tot.map(x => `<div class="card"><div class="note">${perTxt(x.mo)}</div><b>${x.n}</b>lần BD · ${x.c2} C2 · ${x.c1} C1</div>`).join('')}</div>
        <h2>Lịch bảo dưỡng dự kiến</h2>
        ${tbl('stack scroll', ['Thiết bị', 'Vị trí', '#Giờ/ngày', ...mons.map(mo => 'T' + +mo.slice(5) + '/' + mo.slice(2, 4))], S.eq.filter(e => byE[e.id]).map(e => `<tr><td><b>${esc(e.code)}</b> ${esc(e.name)}</td><td>${esc(e.site || '')}</td><td class="n">${nf(byE[e.id][0].rate, 1)}</td>${mons.map(mo => `<td>${byE[e.id].filter(x => x.date.slice(0, 7) === mo).map(x => `<span class="pill ${x.late ? 'red' : x.cap === 'C2' ? 'amb' : 'ok'}">${x.cap} ${fd(x.date).slice(0, 5)}</span>`).join(' ')}</td>`).join('')}</tr>`))}
        <h2>Vật tư cần theo tháng</h2>
        ${tbl('stack scroll', ['Vật tư', 'Đơn vị', ...mons.map(mo => '#T' + +mo.slice(5) + '/' + mo.slice(2, 4)), '#Cộng'], keys.map(key => { const k = tot.find(t => t.parts[key]).parts[key].k; return `<tr><td>${esc(k.part_name)}</td><td>${esc(k.unit)}</td>${tot.map(x => `<td class="n">${x.parts[key] ? nf(x.parts[key].q, 1) : ''}</td>`).join('')}<td class="n"><b>${nf(sum(tot, x => x.parts[key]?.q), 1)}</b></td></tr>`; }))}`;
    } else if (t === 'gs') {
      const R = superRows(p), s = supSum(R);
      body = `<div class="bar">${perSel}<button class="btn" data-act="gs-xls" data-k="${p}">Xuất Excel</button></div>
        ${R.length ? `<div class="cards"><div class="card"><div class="note">Kế hoạch</div><b>${s.n}</b>máy</div><div class="card ok"><div class="note">Đã bảo dưỡng</div><b>${s.done}</b>${s.n ? pct(s.done / s.n) : ''}</div><div class="card"><div class="note">Chưa bảo dưỡng</div><b>${s.not}</b></div><div class="card amb"><div class="note">Sớm hơn 50 h</div><b>${s.early}</b></div><div class="card red"><div class="note">Muộn hơn 80 h</div><b>${s.late}</b></div></div>
        ${tbl('stack scroll', ['STT', 'Mã TB', 'Tên thiết bị', '#Số giờ chạy máy', 'Cấp BD', 'Dự kiến', 'Thực tế', '#Trễ (ngày)', 'Phiếu NT', '#Trễ (giờ)', 'Ghi chú'], R.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.e.code)}</td><td>${esc(r.e.name)}</td><td class="n">${r.act ? nf(r.act.meter) : ''}</td><td>${esc(r.x.cap || '')}</td><td>${fd(r.x.due_date)}</td><td>${r.act ? fd(r.act.done_date) : ''}</td><td class="n">${r.lateD ?? ''}</td><td>${r.act ? 'Có PNT' : ''}</td><td class="n">${r.lateH == null ? '' : r.lateH > 80 ? pill('red', nf(r.lateH)) : r.lateH < -50 ? pill('amb', nf(r.lateH)) : nf(r.lateH)}</td><td>${esc(r.note)}</td></tr>`))}`
        : `<p class="note">Chưa có kế hoạch đã chốt cho ${perTxt(p).toLowerCase()}. Vào thẻ Kế hoạch tháng, chọn kỳ này rồi bấm Chốt kế hoạch tháng.</p>`}`;
    } else if (t === 'kd') {
      const dt = F.kbd || today(), CT = V.ct || [], st = (k, need) => { let ok = 0, soon = 0, bad = 0; S.eq.filter(e => e.grp !== 'Chi phí chung' && e[need]).forEach(e => { const c = CT.filter(c => c.equipment_id === e.id && c.kind === k).sort((a, b) => b.expiry_date.localeCompare(a.expiry_date))[0]; if (!c || c.expiry_date < dt) bad++; else if (diff(dt, c.expiry_date) <= 30) soon++; else ok++; }); return [ok, soon, bad]; };
      const [ko, ks, kb] = st('KD', 'need_kd'), [bo, bs, bb] = st('BH', 'need_bh');
      body = `<div class="bar"><label>Ngày báo cáo<input type="date" data-f="kbd" value="${esc(dt)}"></label><button class="btn" data-act="kdbh-xls">Xuất Excel</button><a class="btn ghost" href="#giay-to">Xem, sửa giấy tờ</a></div>
        <div class="cards"><div class="card"><div class="note">Kiểm định còn hạn</div><b>${ko}</b></div><div class="card amb"><div class="note">Kiểm định hết hạn trong 30 ngày</div><b>${ks}</b></div><div class="card red"><div class="note">Kiểm định đã hết hạn, chưa có</div><b>${kb}</b></div>
        <div class="card"><div class="note">Bảo hiểm còn hạn</div><b>${bo}</b></div><div class="card amb"><div class="note">Bảo hiểm hết hạn trong 30 ngày</div><b>${bs}</b></div><div class="card red"><div class="note">Bảo hiểm đã hết hạn, chưa có</div><b>${bb}</b></div></div>
        <p class="note">Chỉ tính máy có đánh dấu cần kiểm định / cần bảo hiểm.</p>`;
    } else if (t === 'gm') {
      const mo = gmPer(), G = gmRows(mo), cnt = k => G.rows.filter(r => r.st === k).length;
      body = `<div class="bar"><label>Tháng báo cáo<input type="month" data-f="kgm" data-load="1" value="${mo}"></label><button class="btn" data-act="gm-xls">Xuất Excel</button></div>
        <div class="cards"><div class="card"><div class="note">Máy báo cáo</div><b>${G.rows.length}</b></div><div class="card ok"><div class="note">Hoạt động</div><b>${cnt('Hoạt động')}</b></div><div class="card amb"><div class="note">Chờ việc tại dự án (CVDA)</div><b>${cnt('CVDA')}</b></div><div class="card"><div class="note">Chờ việc kho xưởng (CVKX)</div><b>${cnt('CVKX')}</b></div><div class="card red"><div class="note">Sửa chữa tại dự án (SCDA)</div><b>${cnt('SCDA')}</b></div><div class="card"><div class="note">Tổng giờ máy</div><b>${nf(sum(G.rows, r => r.tot))}</b>${G.plan ? pct(sum(G.rows, r => r.tot) / (G.plan * G.rows.length)) + ' định mức' : ''}</div></div>
        <p class="note">Vị trí lấy tại thời điểm báo cáo. Giờ lấy từ số đồng hồ nhập hàng ngày: đầu tuần = số cuối tuần trước, cuối tuần = số mới nhất trong tuần. Định mức ${nf(+cfg().std_hours || 8)} giờ × ${G.days} ngày = ${G.plan} giờ/máy. Xe theo km: cột tuần ghi km, tổng tháng quy đổi 1.500 km = 250 giờ. Trạng thái: SCDA = sửa chữa ở dự án (tình trạng ngày cuối tháng là Sửa chữa; máy có phiếu báo hỏng mà vẫn Hoạt động thì tính Hoạt động), CVDA = chờ việc dự án, CVKX = chờ việc kho xưởng (máy ở kho, xưởng, bãi, chờ thanh lý, kể cả đang sửa ở xưởng).</p>
        ${tbl('stack scroll', ['TT', 'Mã TB', 'Tên thiết bị', 'Vị trí', 'Lái máy', ...G.wk.map((w, i) => `#Tuần ${i + 1} (${fd(w[0]).slice(0, 5)}–${fd(w[1]).slice(0, 5)})`), '#Tổng giờ', '#HQSD', 'Trạng thái', 'Ghi chú'], G.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.e.code)}</td><td>${esc(r.e.name)}</td><td>${esc(r.site)}</td><td>${esc(r.e.operator || '')}</td>${r.w.map(w => `<td class="n">${w.h == null ? '' : nf(w.h)}</td>`).join('')}<td class="n"><b>${nf(r.tot)}</b></td><td class="n">${pct(r.tot / G.plan)}</td><td>${r.st === 'Hoạt động' ? r.st : pill(r.st === 'SCDA' ? 'red' : 'amb', r.st)}</td><td class="note">${esc(r.note)}</td></tr>`))}`;
    } else {
      const [a, z] = repRange(), R = (V.rep || []).filter(r => r.repair_date >= a && r.repair_date <= z && (t === 'sc' || S.byId[r.equipment_id]?.grp !== 'Chi phí chung'));
      const rng = `<label>Từ ngày<input type="date" data-f="kf" data-load="1" value="${a}"></label><label>Đến ngày<input type="date" data-f="kto" data-load="1" value="${z}"></label>`;
      if (t === 'sc') { const np = repNext(), PL = (V.rpl || []).filter(x => x.period === np), open = (V.rep || []).filter(r => r.status !== 'xong' && inCo(r.equipment_id)), MT = Object.values(V.mtBy || {}).flat().filter(m => m.done_date >= a && m.done_date <= z && inCo(m.equipment_id)), bd = sum(MT, mCostBD), MS = MT.filter(m => mCostSC(m));
        body = `<div class="bar">${rng}<label>VAT (%)<input type="number" data-f="kvat" value="${esc(F.kvat ?? 8)}" style="width:5em"></label><button class="btn" data-act="sc-xls">Xuất Excel</button></div>
          <h2>I. Bảo dưỡng, sửa chữa đã thực hiện <span class="note">· ${R.length + MS.length} việc · ${vnd(sum(R, repTot) + sum(MS, mCostSC))} trước VAT${bd ? ' · bảo dưỡng ' + vnd(bd) : ''}</span></h2>
          ${tbl('stack scroll', ['TT', 'Mã TB', 'Tên máy', 'Vị trí', 'Nội dung', 'Ngày', '#Thành tiền (trước VAT)', 'Tình trạng'], R.map((r, i) => { const e = S.byId[r.equipment_id]; return `<tr><td>${i + 1}</td><td>${esc(e?.code)}</td><td>${esc(e?.name)}</td><td>${esc(r.site || e?.site || '')}</td><td>${esc(r.title)}</td><td>${fd(r.repair_date)}</td><td class="n">${vnd(repTot(r))}</td><td>${r.status === 'xong' ? 'Đã hoàn thành' : RST[r.status] || ''}</td></tr>`; }).concat(MS.map((x, i) => { const e = S.byId[x.equipment_id]; return `<tr><td>${R.length + i + 1}</td><td>${esc(e?.code)}</td><td>${esc(e?.name)}</td><td>${esc(e?.site || '')}</td><td>${esc(x.items || x.note || '')} <span class="note">(dầu, lọc ngoài C1/C2)</span></td><td>${fd(x.done_date)}</td><td class="n">${vnd(mCostSC(x))}</td><td>Đã hoàn thành</td></tr>`; })))}
          <h2>II. Kế hoạch sửa chữa ${perTxt(np).toLowerCase()} <span class="note">· ${PL.length} việc dự kiến · ${vnd(sum(PL, x => +x.est_cost || 0))} · ${open.length} phiếu chưa xong</span></h2>
          <div class="bar"><label>Tháng kế hoạch<input type="month" data-f="kpn" data-load="1" value="${np}"></label>${m ? `<button class="btn y" data-act="rpl" data-k="${np}">+ Thêm kế hoạch sửa chữa</button>` : ''}</div>
          ${tbl('stack scroll', ['Mã TB', 'Tên máy', 'Vị trí', 'Nội dung', 'Phân loại', 'Ngày dự kiến', '#Chi phí dự kiến', 'Ghi chú', ''], PL.map(x => { const e = S.byId[x.equipment_id]; return `<tr><td>${esc(e?.code)}</td><td>${esc(e?.name)}</td><td>${esc(e?.site || '')}</td><td><b>${esc(x.title)}</b></td><td>${esc(x.kind || '')}</td><td>${fd(x.plan_date)}</td><td class="n">${x.est_cost ? vnd(x.est_cost) : ''}</td><td>${esc(x.note || '')}</td><td>${x.repair_id ? pill('ok', 'Đã tạo phiếu') : m ? `<button class="btn sm ghost" data-act="rpl" data-id="${x.id}" data-k="${np}">Sửa</button> <button class="btn sm" data-act="rpl-go" data-id="${x.id}">Tạo phiếu</button>` : ''}</td></tr>`; }))}
          ${open.length ? `<h3>Phiếu báo hỏng chưa xong <span class="note">· cũng đưa vào phần II</span></h3>${tbl('stack scroll', ['Mã TB', 'Tên máy', 'Vị trí', 'Nội dung', 'Ngày báo', 'Tình trạng'], open.map(r => { const e = S.byId[r.equipment_id]; return `<tr><td>${esc(e?.code)}</td><td>${esc(e?.name)}</td><td>${esc(r.site || e?.site || '')}</td><td>${esc(r.title)}</td><td>${fd(r.repair_date)}</td><td>${RST[r.status] || ''}</td></tr>`; }))}` : ''}`;
      } else if (t === 'tt') { const T = bm02Rows(a, z), cnt = k => T.filter(r => r.act === k).length;
        body = `<div class="bar">${rng}<button class="btn" data-act="tt-xls">Xuất Excel</button></div>
          <div class="cards"><div class="card ok"><div class="note">Đang hoạt động</div><b>${cnt('Máy đang hoạt động bình thường') + cnt('Máy đang hoạt động (có hỏng chờ sửa)')}</b>${cnt('Máy đang hoạt động (có hỏng chờ sửa)') ? `<div class="note">trong đó ${cnt('Máy đang hoạt động (có hỏng chờ sửa)')} máy có hỏng chờ sửa</div>` : ''}</div><div class="card red"><div class="note">Đang dừng sửa chữa</div><b>${cnt('Đang sửa chữa')}</b></div><div class="card"><div class="note">Dừng chờ, bảo dưỡng</div><b>${cnt('Dừng chờ') + cnt('Đang bảo dưỡng')}</b></div><div class="card amb"><div class="note">Máy có sửa chữa trong kỳ</div><b>${T.filter(r => r.tm).length}</b>${vnd(sum(T, r => r.cost))}</div></div>
          <p class="note">Tình trạng hoạt động lấy theo tình trạng ngày cuối kỳ trong Giờ, nhiên liệu: Sửa chữa thì máy đang dừng và ghi Đang sửa chữa; có phiếu báo hỏng nhưng máy vẫn Hoạt động thì vẫn tính là đang hoạt động. Tình trạng kỹ thuật, chi phí và thời gian (ngày hỏng → ngày khắc phục xong) lấy từ phiếu sửa chữa trong kỳ.</p>
          ${tbl('stack scroll', ['TT', 'Mã TB', 'Tên thiết bị', 'Vị trí', 'Tình trạng hoạt động', 'Tình trạng kỹ thuật', 'Sử dụng', 'Đề xuất', '#Chi phí', 'Thời gian', 'Ghi chú'], T.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.e.code)}</td><td>${esc(r.e.name)}</td><td>${esc(r.e.site || '')}</td><td>${r.act === 'Máy đang hoạt động bình thường' ? 'Bình thường' : pill(r.bad ? 'red' : 'amb', r.act)}</td><td>${esc(r.kt)}</td><td>${esc(r.use)}</td><td>${esc(r.dx)}</td><td class="n">${r.cost ? vnd(r.cost) : ''}</td><td>${esc(r.tm)}</td><td class="note">${esc(r.note)}</td></tr>`))}`;
      } else {
        body = `<div class="bar">${rng}<button class="btn" data-act="cb-xls">Xuất Excel</button></div><p class="note">Lấy từ các phiếu báo hỏng, sửa chữa trong khoảng ngày (trừ nhóm Chi phí chung). Lái máy cảnh báo là người báo hỏng; để trống thì lấy người vận hành của máy.</p>
          ${tbl('stack scroll', ['Stt', 'Ngày', 'Tên thiết bị', 'Đơn vị sử dụng', 'Tên dự án', 'Lái máy cảnh báo', 'Nội dung cảnh báo', 'Tình trạng'], R.map((r, i) => { const e = S.byId[r.equipment_id]; return `<tr><td>${i + 1}</td><td>${fd(r.repair_date)}</td><td>${esc(e?.code)} ${esc(e?.name)}</td><td>${esc(e?.use_unit || coName(e?.company_id))}</td><td>${esc(r.site || e?.site || '')}</td><td>${esc(r.reported_by || e?.operator || '')}</td><td>${esc(r.title)}</td><td>${r.status === 'xong' ? 'Đã xử lý' : r.status === 'dang' ? 'Đang xử lý' : 'Chưa xử lý'}</td></tr>`; }))}`;
      }
    }
    return `<h1 class="pad">Báo cáo tháng</h1>${tabs}${body}`;
  }
};

async function khSave(p) {
  const P = planRows(p, true), rows = P.rows.map(r => ({ period: p, plan_date: P.D, chot_at: new Date().toISOString(), chot_by: S.prof?.full_name || S.user?.email || null, equipment_id: r.e.id, site: r.site || null, last_date: r.last_date, last_meter: r.last_meter, last_cap: r.last_cap, cur_meter: r.cur_meter, cap: r.cap, iv: r.iv, due_meter: r.due_meter, due_date: r.due_date, note: r.note || null }));
  // xóa bản chốt cũ của kỳ cho mọi máy đang xem (kể cả máy không còn lần bảo dưỡng nào trong kỳ), rồi ghi bản mới
  const ids = S.eq.map(e => e.id); for (let i = 0; i < ids.length; i += 200) await q(sb.from('tb_pm_plan').delete().eq('period', p).in('equipment_id', ids.slice(i, i + 200)));
  if (rows.length) await q(sb.from('tb_pm_plan').insert(rows));
  F.klive = false; toast(`Đã chốt kế hoạch ${perTxt(p).toLowerCase()}: ${rows.length} máy`); await render(true);
}
async function vtSave(p) {
  const o = {}; $$('[data-rq]').forEach(el => { const [eid, key, f, cap, need] = el.dataset.rq.split('|'); const x = (o[eid + '|' + key] ??= { period: p, equipment_id: eid, part_key: key, cap, need: +need }); x[f] = f === 'ton' ? (el.value === '' ? 0 : +el.value) : el.value || null; });
  const rows = Object.values(o).map(x => ({ ...x, xin: Math.max(0, x.need - (x.ton || 0)), updated_at: new Date().toISOString() }));
  for (let i = 0; i < rows.length; i += 200) await q(sb.from('tb_pm_req').upsert(rows.slice(i, i + 200), { onConflict: 'period,equipment_id,part_key' }));
  const pp = { ...(cfg().pm_people || {}) }; $$('[data-pp]').forEach(el => { const [s, f] = el.dataset.pp.split('|'); (pp[s] = { ...(pp[s] || {}) })[f] = el.value.trim(); });
  await q(sb.from('tb_settings').update({ pm_people: pp }).eq('id', 1)); await loadCore(); toast('Đã lưu tồn, ghi chú'); await render(true);
}
// danh mục vật tư bảo dưỡng của một máy
let KL = [];
function drawKL() {
  const tb = $('#kl tbody'); if (!tb) return;
  tb.innerHTML = KL.map((l, i) => `<tr><td><input data-kl="${i}|part_name" value="${esc(l.part_name)}" placeholder="VD: Lọc nhớt P550406"></td><td><input data-kl="${i}|part_code" value="${esc(l.part_code)}" style="width:7em"></td><td><input data-kl="${i}|equiv" value="${esc(l.equiv)}" style="width:7em"></td><td><input data-kl="${i}|unit" value="${esc(l.unit)}" style="width:4em"></td><td><input type="number" step="any" min="0" data-kl="${i}|qty" value="${esc(l.qty)}" style="width:5em"></td><td><select data-kl="${i}|levels"><option value="C2" ${l.levels !== 'C1,C2' ? 'selected' : ''}>Chỉ C2</option><option value="C1,C2" ${l.levels === 'C1,C2' ? 'selected' : ''}>C1 và C2</option><option value="KCN" ${l.levels === 'KCN' ? 'selected' : ''}>Thay thế khi cần</option></select></td><td><button type="button" class="btn sm del" data-act="kl-rm" data-k="${i}" aria-label="Xóa dòng">×</button></td></tr>`).join('');
}
function openKit(eid) {
  const e = S.byId[eid]; KL = (V.kitBy?.[eid] || S.kitsBy?.[eid] || []).map(k => ({ ...k }));
  if (!KL.length) KL = [{ part_name: 'Lọc nhớt', unit: 'Cái', qty: 1, levels: 'C2' }, { part_name: 'Lọc nhiên liệu thô', unit: 'Cái', qty: 1, levels: 'C2' }, { part_name: 'Lọc nhiên liệu tinh', unit: 'Cái', qty: 1, levels: 'C2' }, { part_name: 'Dầu động cơ 20W50', unit: 'Lít', qty: '', levels: 'C1,C2' }];
  modal('Vật tư bảo dưỡng · ' + e.code + ' ' + e.name, `<p class="note">Lọc thường chỉ thay ở cấp C2; dầu động cơ thay mọi lần (C1 và C2). Lọc gió, lọc thủy lực, dầu thủy lực chọn "Thay thế khi cần": khi ghi phiếu C1/C2 sẽ hiện ra để tick nếu thay cùng kỳ (tính chi phí bảo dưỡng); thay riêng ngoài kỳ thì ghi phiếu sửa chữa. Số lượng là số cần cho một lần thay.</p>
    <div class="scroll"><table class="lines" id="kl"><thead><tr><th>Tên vật tư</th><th>Mã</th><th>Tương đương</th><th>ĐVT</th><th>SL</th><th>Thay ở</th><th></th></tr></thead><tbody></tbody></table></div>
    <div class="row" style="justify-content:flex-start"><button type="button" class="btn sm ghost" data-act="kl-add">Thêm dòng</button></div>`,
    async () => { const rows = KL.filter(l => String(l.part_name || '').trim()).map((l, i) => ({ equipment_id: eid, part_name: l.part_name.trim(), part_code: (l.part_code || '').trim() || (l.part_name.match(/\b([PR]0?\d{5,6})\b/) || [])[1] || null, equiv: l.equiv || null, unit: l.unit || 'Cái', qty: +l.qty || 0, levels: l.levels || 'C2', sort: i }));
      await q(sb.from('tb_pm_kits').delete().eq('equipment_id', eid)); if (rows.length) await q(sb.from('tb_pm_kits').insert(rows)); if (V.kitBy) V.kitBy[eid] = rows; await loadCore(); }, true);
  drawKL();
}

// ---------- xuất Excel theo đúng biểu mẫu ----------
const XF = { name: 'Times New Roman', size: 11 };
function xlSheet(wb, name, cols, land = true) {
  const ws = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), { pageSetup: { paperSize: 9, orientation: land ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .3, right: .3, top: .4, bottom: .4, header: .2, footer: .2 } } });
  ws.columns = cols.map(w => ({ width: w })); return ws;
}
const xb = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
// ô công thức: { formula, result } (result là số web tính sẵn, để xem được khi chưa tính lại)
const fx = (f, r) => ({ formula: f, result: r ?? '' }), xvN = v => v && typeof v === 'object' && 'formula' in v ? v.result : v;
const xc = n => { let s = ''; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - 1 - m) / 26; } return s; }, xa = (c, r) => xc(c) + r;
function xlCell(ws, r, c, v, o = {}) { const x = ws.getCell(r, c); x.value = v ?? null; x.font = { ...XF, ...(o.font || {}) }; x.alignment = { vertical: 'middle', wrapText: true, ...(o.al || {}) }; if (o.b !== false) x.border = xb; if (o.fmt) x.numFmt = /\.#+$/.test(o.fmt) && typeof xvN(v) === 'number' && Number.isInteger(xvN(v)) ? o.fmt.replace(/\.#+$/, '') : o.fmt; if (o.fill) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: o.fill } }; return x; }
function xlMerge(ws, r1, c1, r2, c2, v, o = {}) { if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2); const x = xlCell(ws, r1, c1, v, o); if (o.b !== false) for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) ws.getCell(r, c).border = xb; return x; }
const xd = s => s ? pd(s) : null;
// logo theo đúng biểu mẫu: fecon (FECON - Thấu hiểu lòng đất...), ic (FECON IC lớn, KH BD), ics (FECON IC nhỏ, ĐNVT)
const LOGO_F = { fecon: ['logo/fecon.png', 'png', 355 / 124], ic: ['logo/fecon-ic.jpg', 'jpeg', 1080 / 583], ics: ['logo/fecon-ic-s.jpg', 'jpeg', 336 / 251] }, LOGO_B64 = {};
let XL_LOGO = {}, XL_WB = null;
async function xlLogos(wb) {
  XL_LOGO = {}; XL_WB = wb;
  await Promise.all(Object.entries(LOGO_F).map(async ([k, [u, ext]]) => { try {
    if (!LOGO_B64[k]) { const r = await fetch(u + '?v=1'); if (!r.ok) throw 0; const b = new Uint8Array(await r.arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); LOGO_B64[k] = btoa(t); }
  } catch (e) { } }));
}
// đặt logo vừa khung ô (c1..c2, r1..r2), canh giữa; trả về false nếu chưa có logo
function xlPic(ws, k, c1, r1, c2, r2, pad = 4) {
  if (XL_LOGO[k] == null && LOGO_B64[k] && XL_WB) XL_LOGO[k] = XL_WB.addImage({ base64: LOGO_B64[k], extension: LOGO_F[k][1] });
  if (XL_LOGO[k] == null) return false;
  const cw = c => (ws.getColumn(c).width || 9) * 7 + 5, rh = r => (ws.getRow(r).height || 15) * 4 / 3;
  let W = 0, H = 0; for (let c = c1; c <= c2; c++) W += cw(c); for (let r = r1; r <= r2; r++) H += rh(r);
  const ar = LOGO_F[k][2]; let w = W - 2 * pad, h = w / ar; if (h > H - 2 * pad) { h = H - 2 * pad; w = h * ar; }
  // đổi vị trí px sang toạ độ ô (số thực) để canh giữa
  const toCol = x => { let c = c1; while (c <= c2 && x > cw(c)) { x -= cw(c); c++; } return c - 1 + x / cw(c); }, toRow = y => { let r = r1; while (r <= r2 && y > rh(r)) { y -= rh(r); r++; } return r - 1 + y / rh(r); };
  ws.addImage(XL_LOGO[k], { tl: { col: toCol((W - w) / 2), row: toRow((H - h) / 2) }, ext: { width: w, height: h }, editAs: 'oneCell' });
  return true;
}
// tiêu đề biểu mẫu: ô trái logo, giữa tên, phải mã số
function xlHead(ws, nc, title, code, h = 3, logo = 'fecon', rh = 22) {
  for (let r = 1; r <= h; r++) ws.getRow(r).height = rh;
  xlMerge(ws, 1, 1, h, 3, LOGO_B64[logo] ? null : repCo() || 'FCIC', { font: { bold: true, size: 10 }, al: { horizontal: 'center' } }); xlPic(ws, logo, 1, 1, 3, h);
  xlMerge(ws, 1, 4, h, nc - 3, title, { font: { bold: true, size: 14 }, al: { horizontal: 'center' } });
  xlMerge(ws, 1, nc - 2, h, nc, code, { font: { size: 9 }, al: { horizontal: 'left' } });
}
function xlSign(ws, r, nc, names, date) {
  if (date) xlMerge(ws, r++, Math.max(1, nc - 4), r - 1, nc, date, { b: false, font: { italic: true }, al: { horizontal: 'center' } });
  const w = Math.floor(nc / names.length);
  names.forEach((n, i) => xlMerge(ws, r, 1 + i * w, r, i === names.length - 1 ? nc : (i + 1) * w, n, { b: false, font: { bold: true }, al: { horizontal: 'center' } }));
  names.forEach((n, i) => xlMerge(ws, r + 1, 1 + i * w, r + 1, i === names.length - 1 ? nc : (i + 1) * w, '(Ký, ghi rõ họ tên)', { b: false, font: { italic: true, size: 9 }, al: { horizontal: 'center' } }));
}
const vnDate = s => `Hà Nội, ngày ${s.slice(8, 10)} tháng ${s.slice(5, 7)} năm ${s.slice(0, 4)}`;

async function xlsPlan(p) {
  toast('Đang lập file…'); await exjLib(); const P = planRows(p, F.klive), rows = sortPlan(P.rows), wb = new ExcelJS.Workbook(); await xlLogos(wb);
  // KH BDĐK
  const ws = xlSheet(wb, 'KH BD T' + +p.slice(5, 7), [6, 11, 34, 9, 16, 7, 12, 11, 12, 7, 11, 12, 12, 10, 18, 12]), nc = 16;
  xlHead(ws, nc, `KẾ HOẠCH BẢO DƯỠNG ĐỊNH KỲ\n${perTxt(p)}`, 'Mã số: BM/QT-QLTB-01-07A\nLần ban hành: 01', 3, 'ic');
  const h1 = 5, H = ['STT', 'Mã TB', 'Tên máy móc thiết bị', 'Đơn vị sử dụng', 'Vị trí XMTB'];
  H.forEach((t, i) => xlMerge(ws, h1, i + 1, h1 + 1, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
  xlMerge(ws, h1, 6, h1, 8, 'Kỳ bảo dưỡng gần nhất', { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' });
  ['Cấp BD', 'Ngày', 'Chỉ số giờ lúc BD'].forEach((t, i) => xlCell(ws, h1 + 1, 6 + i, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
  xlMerge(ws, h1, 9, h1 + 1, 9, `Chỉ số giờ lúc lập KH BDĐK (${fd(P.D)})`, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' });
  xlMerge(ws, h1, 10, h1, 13, 'Kế hoạch bảo dưỡng (dự kiến)', { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' });
  ['Cấp BD', 'Chỉ số giờ lúc làm BD', 'Tổng giờ đã hoạt động so với kỳ BD gần nhất', 'Thời hạn dự kiến'].forEach((t, i) => xlCell(ws, h1 + 1, 10 + i, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
  ['Lệnh bảo dưỡng', 'Ghi chú', 'Còn lại (ngày)'].forEach((t, i) => xlMerge(ws, h1, 14 + i, h1 + 1, 14 + i, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
  ws.getRow(h1 + 1).height = 45;
  let r = h1 + 2;
  rows.forEach((x, i) => { const oil = (V.kitBy?.[x.e.id] || []).find(isOil), days = x.rate > 0 && x.cur_meter != null ? Math.round((x.due_meter - x.cur_meter) / x.rate) : x.cur_meter != null ? Math.round((x.due_meter - x.cur_meter) / 8) : null;
    const v = [i + 1, x.e.code, x.e.name + (x.e.operator ? ` (${x.e.operator})` : ''), x.e.use_unit || '', x.site || '', x.last_cap || '', xd(x.last_date), x.last_meter, x.cur_meter, x.cap, x.last_meter != null && x.due_meter != null ? fx(`H${r}+${x.due_meter - x.last_meter}`, x.due_meter) : x.due_meter, x.last_meter != null && x.cur_meter != null && x.used != null ? fx(`I${r}-H${r}`, x.used) : x.used, xd(x.due_date), '', [x.note, oil && !x.e.pm_note ? `${nf(oil.qty)} ${oil.unit} ${oil.part_name.replace(/^dầu động cơ\s*/i, '')}` : '', unitOf(x.e) === 'km' ? 'Tính km' : ''].filter(Boolean).join('; '), x.e.pm_note ? null : days];
    v.forEach((c, j) => xlCell(ws, r, j + 1, c, { al: { horizontal: [0, 1, 3, 5, 9].includes(j) ? 'center' : j >= 6 && j <= 12 || j === 15 ? 'right' : 'left' }, fmt: j === 6 || j === 12 ? 'dd/mm/yyyy' : [7, 8, 10, 11, 15].includes(j) ? '#,##0' : undefined, fill: !x.e.pm_note && x.cur_meter != null && x.cur_meter >= x.due_meter ? 'FFFCE4E4' : undefined })); r++; });
  xlSign(ws, r + 1, nc, ['TRUNG TÂM THIẾT BỊ', 'PHÒNG QLTC', 'PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(P.D));
  ws.views = [{ state: 'frozen', ySplit: h1 + 1 }];
  // ĐNVT theo dự án
  const G = reqRows(p, rows), ppl = cfg().pm_people || {};
  for (const [site, L] of Object.entries(G)) {
    const s = xlSheet(wb, 'ĐNVT ' + site, [5, 14, 30, 11, 7, 34, 12, 8, 10, 10, 10, 22], false), n = 12, pp = ppl[site] || {};
    xlMerge(s, 1, 1, 1, n, 'ĐỀ NGHỊ CUNG CẤP VẬT TƯ PHỤ TÙNG', { b: false, font: { bold: true, size: 14 }, al: { horizontal: 'center' } });
    xlMerge(s, 2, 1, 2, n, 'Số: ………/TB', { b: false, al: { horizontal: 'center' } });
    s.getRow(1).height = 30; s.getRow(2).height = 24; xlPic(s, 'ics', 1, 1, 2, 2, 2);
    [[`Kính gửi: Tổng giám đốc ${repCo() || 'công ty'}`], [' * Đơn vị đề nghị: Phòng Quản lý thiết bị'], [` * Người đề nghị: ${pp.name || '……………'}`, `Chức vụ: ${pp.title || '……'}`], [` * Nội dung đề nghị: Cung cấp vật tư bảo dưỡng thiết bị của Dự án ${site}`], [` * Thời gian thực hiện: Tháng ${+p.slice(5, 7)} - ${p.slice(0, 4)}`]].forEach(([a, b], i) => { xlMerge(s, 4 + i, 1, 4 + i, b ? 7 : n, a, { b: false, font: { bold: i === 0 } }); if (b) xlMerge(s, 4 + i, 8, 4 + i, n, b, { b: false }); });
    const hr = 10; ['TT', 'Dự án', 'Tên thiết bị', 'Mã thiết bị', 'Cấp BD', 'Tên vật tư', 'Tương đương', 'Đơn vị', 'SL cần cho đợt này', 'SL tồn đợt trước', 'SL xin nhập đợt này', 'Ghi chú'].forEach((t, i) => xlCell(s, hr, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' })); s.getRow(hr).height = 45;
    let y = hr + 1;
    L.forEach(({ r: x, lines }, i) => { const y0 = y;
      lines.forEach(l => { [l.k.part_name, l.k.equiv || l.k.part_code || '', l.k.unit, l.need, l.oil ? null : l.ton, l.oil ? null : l.xin != null && l.xin === Math.max(0, (l.need || 0) - (l.ton || 0)) ? fx(`MAX(0,I${y}-J${y})`, l.xin) : l.xin, l.note || null].forEach((c, j) => xlCell(s, y, 6 + j, c, { al: { horizontal: j >= 3 && j <= 5 ? 'right' : j === 2 ? 'center' : 'left' }, fmt: j >= 3 && j <= 5 ? '#,##0.##' : undefined })); y++; });
      [i + 1, site, x.e.name + (x.e.operator ? ` (${x.e.operator})` : ''), x.e.code, x.cap].forEach((c, j) => xlMerge(s, y0, j + 1, y - 1, j + 1, c, { al: { horizontal: j === 2 ? 'left' : 'center' } })); });
    // tổng hợp dầu mỡ
    y++; const oilT = {}; L.forEach(({ lines }) => lines.filter(l => l.oil).forEach(l => { oilT[l.k.part_name] = (oilT[l.k.part_name] || 0) + l.need; }));
    const OL = [['Dầu động cơ 20W50', 'Lít'], ['Dầu hộp số 80W90', 'Lít'], ['Dầu thủy lực AW68', 'Lít'], ['Mỡ NLGI3', 'Kg']]; Object.keys(oilT).forEach(k => { if (!OL.some(o => o[0] === k)) OL.unshift([k, 'Lít']); });
    xlMerge(s, y, 1, y + OL.length - 1, 2, 'Dầu, mỡ', { font: { bold: true }, al: { horizontal: 'center' } });
    OL.forEach(([k, u], i) => { xlMerge(s, y + i, 3, y + i, 5, `${k} (${u})`); xlCell(s, y + i, 6, i === 0 ? 'Cần cho đợt này' : ''); xlCell(s, y + i, 7, ''); xlCell(s, y + i, 8, u, { al: { horizontal: 'center' } }); xlCell(s, y + i, 9, oilT[k] || null, { fmt: '#,##0' }); [10, 11, 12].forEach(c => xlCell(s, y + i, c, null)); });
    y += OL.length + 1; xlSign(s, y, n, ['PHÊ DUYỆT', 'PHÒNG QLTC', 'PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(today()));
  }
  await saveXlsx(wb, `KH Bao duong thang T${+p.slice(5)}.${p.slice(0, 4)}.xlsx`);
}
// Excel hiện "1." với định dạng #,##0.## khi số là số nguyên: đổi sang #,##0 cho các ô số nguyên trước khi ghi file
function xlFixInt(wb) { wb.calcProperties = { ...(wb.calcProperties || {}), fullCalcOnLoad: true }; wb.eachSheet(ws => ws.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, c => { const f = c.numFmt, v = xvN(c.value); if (typeof v === 'number' && Number.isInteger(v) && f && /0\.#+/.test(f)) c.numFmt = f.replace(/0\.#+/g, '0'); }))); }
async function saveXlsx(wb, name) { xlFixInt(wb); const b = await wb.xlsx.writeBuffer(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Đã xuất ' + name); }

async function xlsD6() {
  toast('Đang lập file…'); await exjLib(); const E = forecast(6), mons = Array.from({ length: 6 }, (_, i) => perAdd(today().slice(0, 7), i)), wb = new ExcelJS.Workbook(); await xlLogos(wb);
  const ws = xlSheet(wb, 'KH BD 6 tháng', [6, 11, 34, 16, 9, ...mons.map(() => 16)]), nc = 5 + mons.length;
  xlHead(ws, nc, `DỰ BÁO KẾ HOẠCH BẢO DƯỠNG 6 THÁNG\n${perTxt(mons[0])} đến ${perTxt(mons[5]).toLowerCase()}`, `Lập ngày ${fd(today())}\nTheo giờ chạy TB 3 tháng`);
  ['STT', 'Mã TB', 'Tên máy', 'Vị trí', 'Giờ/ngày', ...mons.map(mo => 'Tháng ' + +mo.slice(5) + '/' + mo.slice(0, 4))].forEach((t, i) => xlCell(ws, 5, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
  const byE = {}; E.forEach(x => (byE[x.e.id] ??= []).push(x)); let r = 6;
  S.eq.filter(e => byE[e.id]).forEach((e, i) => { [i + 1, e.code, e.name, e.site || '', +nf(byE[e.id][0].rate, 1).replace(',', '.')].forEach((c, j) => xlCell(ws, r, j + 1, c, { al: { horizontal: j === 2 || j === 3 ? 'left' : 'center' } }));
    mons.forEach((mo, j) => xlCell(ws, r, 6 + j, byE[e.id].filter(x => x.date.slice(0, 7) === mo).map(x => `${x.cap} ${fd(x.date).slice(0, 5)} (${nf(x.due)})`).join('\n'), { al: { horizontal: 'center' } })); r++; });
  const s2 = xlSheet(wb, 'VT 6 tháng', [6, 40, 9, ...mons.map(() => 12), 12]);
  xlHead(s2, 4 + mons.length, 'DỰ BÁO VẬT TƯ BẢO DƯỠNG 6 THÁNG', `Lập ngày ${fd(today())}`);
  ['STT', 'Vật tư', 'Đơn vị', ...mons.map(mo => 'T' + +mo.slice(5) + '/' + mo.slice(0, 4)), 'Cộng'].forEach((t, i) => xlCell(s2, 5, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
  const T = {}; E.forEach(x => kitNeed(x.e, x.cap).forEach(({ k, q }) => { const key = isOil(k) ? k.part_name : kKey(k); const o = (T[key] ??= { k, m: {} }); o.m[x.date.slice(0, 7)] = (o.m[x.date.slice(0, 7)] || 0) + q; }));
  Object.entries(T).sort((a, b) => isOil(a[1].k) - isOil(b[1].k) || a[0].localeCompare(b[0])).forEach(([key, o], i) => { [i + 1, o.k.part_name, o.k.unit, ...mons.map(mo => o.m[mo] || null), fx(`SUM(D${6 + i}:${xc(3 + mons.length)}${6 + i})`, sum(Object.values(o.m), v => v))].forEach((c, j) => xlCell(s2, 6 + i, j + 1, c, { al: { horizontal: j === 1 ? 'left' : 'center' }, fmt: j >= 3 ? '#,##0.##' : undefined })); });
  mons.forEach(mo => { const L = E.filter(x => x.date.slice(0, 7) === mo).sort((a, b) => (a.e.site || '').localeCompare(b.e.site || '') || a.date.localeCompare(b.date)), w = xlSheet(wb, `KH BD (${+mo.slice(5)}.${mo.slice(0, 4)})`, [6, 11, 34, 18, 8, 13, 12, 10, 30]);
    xlHead(w, 9, `KẾ HOẠCH BẢO DƯỠNG ĐỊNH KỲ (DỰ BÁO)\n${perTxt(mo)}`, `Lập ngày ${fd(today())}`);
    ['STT', 'Mã TB', 'Tên máy móc thiết bị', 'Vị trí', 'Cấp BD', 'Ngày dự kiến', 'Giờ làm BD', 'Giờ/ngày', 'Ghi chú'].forEach((t, i) => xlCell(w, 5, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }));
    L.forEach((x, i) => [i + 1, x.e.code, x.e.name + (x.e.operator ? ` (${x.e.operator})` : ''), x.e.site || '', x.cap, xd(x.date), x.due, +nf(x.rate, 1).replace(',', '.'), x.e.pm_note || null].forEach((c, j) => xlCell(w, 6 + i, j + 1, c, { al: { horizontal: [2, 3, 8].includes(j) ? 'left' : 'center' }, fmt: j === 5 ? 'dd/mm/yyyy' : j === 6 ? '#,##0' : undefined }))); });
  await saveXlsx(wb, `KH BD 6 thang (${+mons[0].slice(5)}.${mons[0].slice(0, 4)}).xlsx`);
}
async function xlsGS(p) {
  toast('Đang lập file…'); await exjLib(); const R = superRows(p), s = supSum(R), wb = new ExcelJS.Workbook(), nc = 12; await xlLogos(wb);
  const ws = xlSheet(wb, 'BC BD tháng T' + +p.slice(5, 7), [6, 11, 32, 11, 9, 12, 12, 11, 11, 10, 11, 30]);
  xlHead(ws, nc, `BÁO CÁO THEO DÕI GIÁM SÁT BẢO DƯỠNG\nTháng ${p.slice(5, 7)}/${p.slice(0, 4)}`, 'Mã hiệu: FMS-BM.03_FECON-QLMMTB');
  ['STT', 'Mã TB', 'Tên thiết bị', 'Số giờ chạy máy', 'Cấp bảo dưỡng', 'Thời gian BD dự kiến', 'Thời gian BD thực tế', 'Thời gian trễ lịch BD (ngày)', 'Phiếu nghiệm thu (Có/Ko)', 'Kiểm tra (Ban TB)', 'Số giờ trễ lịch BD (giờ)', 'Ghi chú'].forEach((t, i) => xlCell(ws, 5, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' })); ws.getRow(5).height = 48;
  R.forEach((x, i) => [i + 1, x.e.code, x.e.name, x.act ? +x.act.meter : null, x.x.cap, xd(x.x.due_date), x.act ? xd(x.act.done_date) : null, x.lateD, x.act ? 'Có PNT' : null, null, x.lateH, x.note || null].forEach((c, j) => xlCell(ws, 6 + i, j + 1, c, { al: { horizontal: j === 2 || j === 11 ? 'left' : 'center' }, fmt: j === 5 || j === 6 ? 'dd/mm/yyyy' : j === 3 ? '#,##0' : undefined, fill: x.lateH > 80 ? 'FFFCE4E4' : undefined })));
  let y = 7 + R.length; const mm = `${p.slice(5, 7)} - ${p.slice(0, 4)}`;
  xlCell(ws, y++, 2, 'Đánh giá:', { b: false, font: { bold: true } });
  // công thức đếm theo bảng trên: có PNT là đã làm; sớm khi trễ < −50 giờ, muộn khi trễ > 80 giờ; tỷ lệ chia cho số kế hoạch hoặc số đã làm
  const yE = 5 + Math.max(1, R.length), I = `I6:I${yE}`, K = `K6:K${yE}`, y0 = y, F_ = k => `F${y0 + k}`;
  const FX = [`COUNTA(B6:B${yE})`, `COUNTIF(${I},"Có PNT")`, `${F_(0)}-${F_(1)}`, `COUNTIF(${I},"Có PNT")`, `COUNTIFS(${I},"Có PNT",${K},"<-50")`, `${F_(1)}-${F_(4)}-${F_(6)}`, `COUNTIFS(${I},"Có PNT",${K},">80")`], DV = [null, 0, 0, 1, 1, 1, 1];
  [[`Kế hoạch bảo dưỡng MTB trong tháng ${mm}:`, s.n, null], [`Số MTB đã thực hiện BD trong tháng ${mm}:`, s.done, s.n ? s.done / s.n : 0], [`Số MTB chưa thực hiện BD trong tháng ${mm}:`, s.not, s.n ? s.not / s.n : 0], [`Số MTB thực hiện BD có PNT:`, s.done, s.done ? 1 : 0], [`Số MTB BD sớm (>50h) trong tháng ${mm}:`, s.early, s.done ? s.early / s.done : 0], [`Số MTB BD đúng hạn trong tháng ${mm}:`, s.ok, s.done ? s.ok / s.done : 0], [`Số MTB BD muộn (>80h) trong tháng ${mm}:`, s.late, s.done ? s.late / s.done : 0]]
    .forEach(([a, b, c], k) => { xlMerge(ws, y, 2, y, 5, a, { b: false }); xlCell(ws, y, 6, fx(FX[k], b), { b: false, font: { bold: true }, al: { horizontal: 'center' } }); xlCell(ws, y, 7, '(Máy)', { b: false }); if (c != null) xlCell(ws, y, 8, fx(`IF(${F_(DV[k])}=0,0,F${y}/${F_(DV[k])})`, c), { b: false, fmt: '0%' }); y++; });
  xlSign(ws, y + 1, nc, ['LÃNH ĐẠO PHỤ TRÁCH', 'PHÒNG QLTB', 'NGƯỜI TỔNG HỢP'], vnDate(today()));
  await saveXlsx(wb, `BC BD thang T${+p.slice(5)}.${p.slice(0, 4)}.xlsx`);
}
async function xlsSC() {
  toast('Đang lập file…'); await exjLib(); const [a, z] = repRange(), vat = (+(F.kvat ?? 8) || 0) / 100, wb = new ExcelJS.Workbook(), nc = 16; await xlLogos(wb);
  const R = (V.rep || []).filter(r => r.repair_date >= a && r.repair_date <= z), open = (V.rep || []).filter(r => r.status !== 'xong');
  const ws = xlSheet(wb, 'BM03', [5, 11, 28, 9, 14, 34, 10, 11, 12, 7, 7, 13, 11, 13, 9, 13]);
  xlHead(ws, nc, `KẾ HOẠCH VÀ BÁO CÁO THEO DÕI CÔNG TÁC BẢO DƯỠNG/ SỬA CHỮA MÁY MÓC THIẾT BỊ\n(Từ ngày ${fd(a)} đến ${fd(z)})`, 'Mã hiệu: BM.03_FECON-QLMMTB');
  ['TT', 'Mã TB', 'Tên máy móc, thiết bị', 'Đơn vị sử dụng', 'Vị trí', 'Nội dung thực hiện', 'Phân loại', 'Thời gian dự kiến', 'Thời gian thực hiện', 'Đơn vị tính', 'Khối lượng', 'Đơn giá', 'VAT', 'Thành tiền', 'Hồ sơ (*)', 'Tình trạng hoàn thành'].forEach((t, i) => xlCell(ws, 5, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' })); ws.getRow(5).height = 40;
  // VAT = đơn giá × thuế suất, thành tiền = đơn giá × (1 + thuế suất); dòng Cộng cộng các dòng trên
  let y = 6; const vF = c => fx(`ROUND(L${y}*${vat},0)`, Math.round(c * vat)), tF = c => fx(`ROUND(L${y}*(1+${vat}),0)`, Math.round(c * (1 + vat))), sumL = (y1, v) => [fx(y1 < y ? `SUM(L${y1}:L${y - 1})` : '0', v), fx(`ROUND(L${y}*${vat},0)`, Math.round(v * vat)), fx(`ROUND(L${y}*(1+${vat}),0)`, Math.round(v * (1 + vat)))]; const sec = t => { xlCell(ws, y, 1, y === 6 ? 'I' : 'II', { font: { bold: true }, al: { horizontal: 'center' } }); xlMerge(ws, y, 2, y, nc, t, { font: { bold: true } }); y++; };
  const line = (i, r, plan) => { const e = S.byId[r.equipment_id] || {}, c = repTot(r), items = (r.repair_items || []).map(x => x.part_name).filter(Boolean);
    [i, e.code, e.name, e.use_unit || coName(e.company_id), r.site || e.site || '', r.title + (items.length ? ': ' + items.slice(0, 6).join(', ') + (items.length > 6 ? '…' : '') : ''), 'Sửa chữa', plan ? xd(r.repair_date) : null, plan ? null : xd(r.repair_date), 'Gói', 1, plan ? null : c, plan ? null : vF(c), plan ? null : tF(c), r.approval === 'duyet' ? 'Đã lập' : 'Chưa lập', r.status === 'xong' ? 'Đã hoàn thành' : RST[r.status] || '']
      .forEach((v, j) => xlCell(ws, y, j + 1, v, { al: { horizontal: [0, 1, 3, 6, 9, 10].includes(j) ? 'center' : j >= 11 && j <= 13 ? 'right' : 'left' }, fmt: j === 7 || j === 8 ? 'dd/mm/yyyy' : j >= 11 && j <= 13 ? '#,##0' : undefined })); y++; };
  sec(`BẢO DƯỠNG, SỬA CHỮA ĐÃ THỰC HIỆN (${fd(a)} - ${fd(z)})`); const y1 = y; R.forEach((r, i) => line(i + 1, r));
  const mt0 = Object.values(V.mtBy || {}).flat().filter(m => m.done_date >= a && m.done_date <= z && inCo(m.equipment_id)), bd = mt0.filter(m => !mCostSC(m)), ms = mt0.filter(m => mCostSC(m));
  // dầu, lọc thay ngoài kỳ C1/C2 (dầu thủy lực, lọc thủy lực, lọc gió…): tính là sửa chữa của máy đó
  ms.forEach((m, i) => { const e = S.byId[m.equipment_id] || {}, c = mCostSC(m); [R.length + i + 1, e.code, e.name, e.use_unit || coName(e.company_id), e.site || '', m.items || m.note || 'Dầu, lọc ngoài C1/C2', 'Sửa chữa', null, xd(m.done_date), 'Gói', 1, c, vF(c), tF(c), 'Đã lập', 'Đã hoàn thành'].forEach((v, j) => xlCell(ws, y, j + 1, v, { al: { horizontal: [0, 1, 3, 6, 9, 10].includes(j) ? 'center' : j >= 11 && j <= 13 ? 'right' : 'left' }, fmt: j === 8 ? 'dd/mm/yyyy' : j >= 11 && j <= 13 ? '#,##0' : undefined })); y++; });
  if (bd.length) { const c = sum(bd, mCostBD); [R.length + ms.length + 1, '', `Bảo dưỡng định kỳ (${bd.length} lần)`, '', '', 'Thay dầu, lọc theo kế hoạch C1/C2', 'Bảo dưỡng', null, null, 'Gói', 1, c || null, c ? vF(c) : null, c ? tF(c) : null, 'Đã lập', 'Đã hoàn thành'].forEach((v, j) => xlCell(ws, y, j + 1, v, { fmt: j >= 11 && j <= 13 ? '#,##0' : undefined, al: { horizontal: [0, 6, 9, 10].includes(j) ? 'center' : 'left' } })); y++; }
  xlMerge(ws, y, 1, y, 11, 'Cộng', { font: { bold: true }, al: { horizontal: 'center' } }); const tc = sum(R, repTot) + sum(mt0, m => +m.cost || 0);
  sumL(y1, tc).forEach((v, j) => xlCell(ws, y, 12 + j, v, { font: { bold: true }, fmt: '#,##0' })); xlCell(ws, y, 15, null); xlCell(ws, y, 16, null); y++;
  const np = repNext(), PL = (V.rpl || []).filter(x => x.period === np);
  sec('KẾ HOẠCH SỬA CHỮA ' + perTxt(np).toUpperCase()); const y2 = y;
  PL.forEach((x, i) => { const e = S.byId[x.equipment_id] || {}, c = +x.est_cost || null;
    [i + 1, e.code, e.name, e.use_unit || coName(e.company_id), e.site || '', x.title + (x.note ? ' (' + x.note + ')' : ''), x.kind || 'Sửa chữa', xd(x.plan_date), null, 'Gói', 1, c, c ? vF(c) : null, c ? tF(c) : null, '', x.repair_id ? 'Đã tạo phiếu' : 'Kế hoạch']
      .forEach((v, j) => xlCell(ws, y, j + 1, v, { al: { horizontal: [0, 1, 3, 6, 9, 10].includes(j) ? 'center' : j >= 11 && j <= 13 ? 'right' : 'left' }, fmt: j === 7 ? 'dd/mm/yyyy' : j >= 11 && j <= 13 ? '#,##0' : undefined })); y++; });
  open.filter(r => !PL.some(x => x.repair_id === r.id)).forEach((r, i) => line(PL.length + i + 1, r, true));
  if (PL.some(x => x.est_cost)) { xlMerge(ws, y, 1, y, 11, 'Cộng dự kiến', { font: { bold: true }, al: { horizontal: 'center' } }); const pc = sum(PL, x => +x.est_cost || 0);
    sumL(y2, pc).forEach((v, j) => xlCell(ws, y, 12 + j, v, { font: { bold: true }, fmt: '#,##0' })); xlCell(ws, y, 15, null); xlCell(ws, y, 16, null); y++; }
  xlSign(ws, y + 1, nc, ['LÃNH ĐẠO PHỤ TRÁCH', 'PHÒNG QLTC', 'PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(today()));
  await saveXlsx(wb, `BM03 ${fd(a).replace(/\//g, '.')}-${fd(z).replace(/\//g, '.')}.xlsx`);
}
// BM04 giờ máy tháng: tuần 1 (1–8), 2 (9–16), 3 (17–23), 4 (24–cuối tháng)
const gmPer = () => F.kgm || (+today().slice(8) >= 24 ? today().slice(0, 7) : perAdd(today().slice(0, 7), -1));
const lc1 = t => { t = String(t || '').trim(); return t ? t[0].toLowerCase() + t.slice(1) : ''; }, hienTuong = L => L.length ? 'Máy có hiện tượng ' + L.map(r => lc1(r.title)).join('; ') + ', vẫn hoạt động, chờ sửa' : '';
const isKho = s => /^(kho|xưởng|bãi|chờ thanh lý)/i.test((s || '').trim());
const CL = g => /lu|đầm/i.test(g) ? 'Máy lu Đầm rung' : /đào|xúc/i.test(g) ? 'Máy đào, máy xúc' : /san/i.test(g) ? 'Máy san' : /ủi/i.test(g) ? 'Máy ủi' : /ô tô|xe/i.test(g) ? 'Xe ben, xe tưới nước' : 'Máy thi công cơ giới';
function gmRows(mo) {
  const end = perEnd(mo), days = +end.slice(8), plan = (+cfg().std_hours || 8) * days, wk = [[mo + '-01', mo + '-08'], [mo + '-09', mo + '-16'], [mo + '-17', mo + '-23'], [mo + '-24', end]];
  const rows = S.eq.filter(e => inCo(e.id) && e.use_unit && !noTrack(e)).map(e => {
    const L = (V.hlBy?.[e.id] || []).filter(h => h.meter != null), at = d => { let m = null; for (const h of L) { if (h.log_date <= d) m = +h.meter; else break; } return m; };
    let prev = at(perAdd(mo, -1) + '-' + perEnd(perAdd(mo, -1)).slice(8)); if (prev == null) prev = L.find(h => h.log_date >= wk[0][0] && h.log_date <= end)?.meter ?? null; if (prev != null) prev = +prev;
    const w = wk.map(([, b]) => { const s0 = prev, v = at(b) ?? s0; prev = v; return { s: s0, e: v, h: s0 != null && v != null ? Math.max(0, Math.round((v - s0) * 10) / 10) : null }; });
    const km = unitOf(e) === 'km', kmT = km ? Math.round(sum(w, x => x.h || 0) * 10) / 10 : null, tot = km ? kmToH(kmT) : sum(w, x => x.h || 0), site = e.site || '';
    const rp = (V.rep || []).filter(r => r.equipment_id === e.id && r.repair_date <= end && (r.repair_date >= wk[0][0] || (r.status || 'xong') !== 'xong' || (r.done_date || '') >= wk[0][0]));
    // tình trạng hằng ngày quyết định: ngày cuối trong tháng là Sửa chữa thì SCDA; có phiếu báo hỏng nhưng máy vẫn Hoạt động thì vẫn là Hoạt động
    const sl = (V.hlBy?.[e.id] || []).filter(h => h.log_date >= wk[0][0] && h.log_date <= end && h.state), lastSt = sl[sl.length - 1]?.state, sc = lastSt ? lastSt === 'H' : e.status === 'Đang sửa chữa';
    const st = isKho(site) ? (tot > 0 && e.status === 'Hoạt động' ? 'Hoạt động' : 'CVKX') : sc ? 'SCDA' : (e.status !== 'Hoạt động' || tot === 0) ? 'CVDA' : 'Hoạt động';
    const op = rp.filter(r => (r.status || 'xong') !== 'xong'), ht = !sc ? hienTuong(op) : '';
    const note = (ht ? ht + (rp.length > op.length ? '; ' : '') : '') + rp.filter(r => !ht || !op.includes(r)).map(r => r.title + ' ' + fd(r.repair_date).slice(0, 5) + (r.done_date && r.done_date !== r.repair_date ? '–' + fd(r.done_date).slice(0, 5) : (r.status || 'xong') !== 'xong' ? ' (chưa xong)' : '')).join('; ');
    return { e, site, w, tot, km, kmT, st, note: (km ? `Xe theo km: ${nf(kmT, 1)} km quy đổi ${nf(tot, 1)} giờ (1.500 km = 250 giờ)` + (note ? '; ' : '') : '') + note };
  });
  const cnt = {}; rows.forEach(r => { if (!isKho(r.site)) cnt[r.site] = (cnt[r.site] || 0) + 1; });
  const so = s => isKho(s) ? 1e3 : -(cnt[s] || 0);
  rows.sort((a, b) => so(a.site) - so(b.site) || a.site.localeCompare(b.site) || (a.e.grp || '').localeCompare(b.e.grp || '') || a.e.code.localeCompare(b.e.code));
  return { mo, end, days, plan, wk, rows };
}
async function xlsGM() {
  toast('Đang lập file…'); await exjLib(); const mo = gmPer(), G = gmRows(mo), P = gmRows(perAdd(mo, -1)), wb = new ExcelJS.Workbook(); await xlLogos(wb);
  const M = `${mo.slice(5)}/${mo.slice(0, 4)}`, co = 'Công ty/Đơn vị quản lý MMTB: ' + repCo(), H = { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' }, P1 = v => v == null ? null : Math.round(v * 1000) / 10;
  const code = c => /^\d+$/.test(c) ? +c : c, pv = {}; P.rows.forEach(r => pv[r.e.id] = r.tot);
  // BM04a
  const a = xlSheet(wb, 'BM04a', [5.6, 9.7, 35.3, 8.3, 19.1, 21.6, 11.3, 9.7, 13, 9.7, 9.7, 13, 9.7, 9.7, 13, 9.7, 9.7, 13, 9.7, 12, 13.7, 30]);
  a.getRow(1).height = 50; a.getRow(2).height = 63; a.getRow(3).height = 28;
  xlMerge(a, 1, 1, 1, 15, `BÁO CÁO TỔNG HỢP GIỜ MÁY THÁNG ${M}`, { font: { bold: true, size: 16 }, al: { horizontal: 'center' } }); xlPic(a, 'fecon', 1, 1, 3, 1);
  xlMerge(a, 1, 16, 1, 22, 'Mã hiệu: BM.04a_FECON-QLMMTB\nNgày ban hành:  …./09/2024\nSố trang: …./....', { font: { size: 9 } });
  xlMerge(a, 2, 1, 2, 5, co, { font: { bold: true } }); xlMerge(a, 2, 6, 2, 7, `Tháng ${M}`, H);
  G.wk.forEach(([x, y], i) => xlMerge(a, 2, 8 + i * 3, 2, 10 + i * 3, `Tuần ${i + 1} \n(${fd(x)} đến ${fd(y)})`, H)); xlCell(a, 2, 20, `Tháng ${M}`, H); xlCell(a, 2, 21, 'TRẠNG THÁI', H); xlCell(a, 2, 22, 'GHI CHÚ', H);
  ['TT', 'Mã TB', 'Tên thiết bị', 'Đơn vị', 'Vị trí', 'Lái máy', '', ...G.wk.flatMap(() => ['Đầu tuần', 'Cuối tuần', 'Giờ HĐ']), 'Tổng giờ', '', ''].forEach((t, i) => xlCell(a, 3, i + 1, t || null, H));
  // công thức như file gốc: đầu tuần sau = cuối tuần trước, giờ HĐ = cuối − đầu (không âm khi đồng hồ đặt lại), tổng = cộng 4 tuần
  const ra = {}; let y = 4; G.rows.forEach((r, i) => { ra[r.e.id] = y; const wv = r.w.flatMap((w, k) => { const c0 = 8 + k * 3; return [k && w.s != null ? fx(xa(c0 - 2, y), w.s) : w.s, w.e, w.h == null ? null : fx(`MAX(0,ROUND(${xa(c0 + 1, y)}-${xa(c0, y)},1))`, w.h)]; });
    [i + 1, code(r.e.code), r.e.name, r.e.use_unit || '', r.site, r.e.operator || null, null, ...wv, fx(r.km ? `ROUND(SUM(${[10, 13, 16, 19].map(c => xa(c, y)).join(',')})*250/1500,1)` : `SUM(${[10, 13, 16, 19].map(c => xa(c, y)).join(',')})`, r.tot), r.st, r.note || null]
    .forEach((v, j) => xlCell(a, y, j + 1, v, { al: { horizontal: j >= 6 && j <= 19 ? 'right' : [0, 1, 3, 20].includes(j) ? 'center' : 'left' }, fmt: j >= 7 && j <= 19 ? '#,##0.#' : undefined, font: j === 19 ? { bold: true } : undefined })); y++; });
  const n = G.rows.length, c = k => G.rows.filter(r => r.st === k).length, yL = 3 + Math.max(1, n), U = `U$4:U$${yL}`; y += 1;
  const yT = y + 1, pc = k => fx(`IF($D$${yT}=0,0,ROUND(COUNTIF(${U},"${k}")/$D$${yT}*100,1))`, n ? P1(c(k) / n) : 0);
  xlMerge(a, y, 2, y, 3, 'Đánh giá chung: ', { b: false, font: { bold: true } });
  [['- Tổng số máy báo cáo:  ', fx(`COUNTA(B4:B${yL})`, n), 'máy /tháng'], ['- Tỷ lệ máy chờ việc tại dự án: (%)', pc('CVDA'), '%'], ['- Tỷ lệ máy sửa chữa tại dự án: (%)', pc('SCDA'), '%'], ['- Tỷ lệ chờ việc tại kho xưởng (%)', pc('CVKX'), '%'], ['- Tỷ lệ hoạt động tại DA', pc('Hoạt động'), '%']]
    .forEach(([t, v, u], i) => { xlCell(a, y + i + 1, 3, t, { b: false }); xlCell(a, y + i + 1, 4, v, { b: false, al: { horizontal: 'center' } }); xlCell(a, y + i + 1, 5, u, { b: false }); });
  [['CVKX', c('CVKX')], ['SCDA', c('SCDA')], ['CVDA', c('CVDA')], ['Hoạt động', c('Hoạt động')]].forEach(([k, v], i) => { xlCell(a, y + i, 21, fx(`COUNTIF(${U},${xa(22, y + i)})`, v), { al: { horizontal: 'center' } }); xlCell(a, y + i, 22, k); });
  xlSign(a, y + 7, 22, ['LÃNH ĐẠO PHỤ TRÁCH DỰ ÁN', 'PHÒNG QLTB FCIC', 'NGƯỜI LẬP'], vnDate(today()));
  // BM04b theo dự án
  const b = xlSheet(wb, 'BM04b', [5.9, 11.4, 16.3, 8.6, 30.4, 9, 12, 9.6, 12.1, 8.4, 12.7, 29.9]); b.getRow(1).height = 50;
  xlMerge(b, 1, 1, 1, 10, 'BẢNG TỔNG HỢP HIỆU QUẢ SỬ DỤNG GIỜ MÁY THEO DỰ ÁN', { font: { bold: true, size: 14 }, al: { horizontal: 'center' } }); xlPic(b, 'fecon', 1, 1, 2, 1);
  xlMerge(b, 1, 11, 1, 12, 'Mã hiệu: BM.04b_FECON-QLMMTB\nNgày ban hành:  …./09/2024\nSố trang: …./....', { font: { size: 9 } });
  xlMerge(b, 2, 3, 2, 7, co, { b: false, font: { bold: true } }); xlCell(b, 2, 8, `Tháng ${M}`, { b: false, font: { bold: true } });
  ['STT', 'Mã dự án (ERP)', 'Dự án', 'Mã TB/Thiết bị', null, 'Đơn vị thi công', `Time định mức ${nf(+cfg().std_hours || 8)}h/ca/tháng (h)`, 'Time máy hoạt động (giờ nổ máy)/ tháng (h)', 'Hiệu quả sử dụng Tháng/Dự án (%)', 'TG chờ việc/SC tại DA', 'HQSD tháng liền trước để so sánh', 'Ý kiến của Ban dự án'].forEach((t, i) => xlCell(b, 3, i + 1, t, H)); b.mergeCells(3, 4, 3, 5); b.getRow(3).height = 60;
  [null, null, null, null, null, null, 'a', 'b', 'c=b/a*100%', null, null, null].forEach((t, i) => xlCell(b, 4, i + 1, t, { al: { horizontal: 'center' }, font: { italic: true } }));
  const sites = [...new Set(G.rows.map(r => r.site))], tp = G.plan * n, th = sum(G.rows, r => r.tot);
  y = 5; const ys = [], yb = {}, Gp = () => fx(`${+cfg().std_hours || 8}*${G.days}`, G.plan); let gp0 = null; const rowT = (yy, v, bold) => v.forEach((x, j) => xlCell(b, yy, j + 1, x, { font: bold ? { bold: true } : undefined, al: { horizontal: j === 2 || j === 4 || j === 11 ? 'left' : 'center' }, fmt: j === 8 || j === 10 ? '0.0"%"' : j >= 6 && j <= 9 ? '#,##0.#' : undefined }));
  // c = b/a, TG chờ = a − b (không âm); tổng dự án = cộng các máy; giờ chạy lấy từ cột Tổng giờ của BM04a; định mức nằm ở ô máy đầu tiên, các máy sau liên kết tới
  const ef = yy => fx(`IF(G${yy}=0,"",ROUND(H${yy}/G${yy}*100,1))`, null), gap = yy => fx(`MAX(0,G${yy}-H${yy})`, null);
  const tot = (yy, L, v) => fx(L.length ? `SUM(${L.map(x => 'G' + x).join(',')})` : '0', v);
  rowT(y++, ['I', 'Tổng hợp hiệu quả sử dụng thiết bị các dự án', null, null, null, null, tp, th, tp ? P1(th / tp) : null, Math.max(0, tp - th), null, null], true); b.mergeCells(5, 2, 5, 6);
  sites.forEach((st, si) => { const R = G.rows.filter(r => r.site === st), sp = G.plan * R.length, sh = sum(R, r => r.tot), pp = sum(R, r => pv[r.e.id] || 0), ppl = P.plan * R.length, y0 = y; ys.push(y0);
    rowT(y++, [si + 1, '…', st.toUpperCase(), 'Tổng', null, null, fx(`SUM(G${y0 + 1}:G${y0 + R.length})`, sp), fx(`SUM(H${y0 + 1}:H${y0 + R.length})`, sh), { ...ef(y0), result: sp ? P1(sh / sp) : '' }, { ...gap(y0), result: Math.max(0, sp - sh) }, ppl ? P1(pp / ppl) : null, null], true);
    R.forEach((r, i) => { yb[r.e.id] = y; const g = gp0 ? fx(`$G$${gp0}`, G.plan) : Gp(); gp0 = gp0 || y;
      rowT(y, [null, null, i ? null : R.length, code(r.e.code), r.e.name, r.e.use_unit || '', g, fx(`BM04a!T${ra[r.e.id]}`, r.tot), { ...ef(y), result: P1(r.tot / G.plan) }, { ...gap(y), result: Math.max(0, G.plan - r.tot) }, pv[r.e.id] != null ? P1(pv[r.e.id] / P.plan) : null, r.note || null]); y++; }); });
  [[7, tp], [8, th]].forEach(([cc, v]) => b.getCell(5, cc).value = fx(ys.length ? `SUM(${ys.map(x => xa(cc, x)).join(',')})` : '0', v)); b.getCell(5, 9).value = { ...ef(5), result: tp ? P1(th / tp) : '' }; b.getCell(5, 10).value = { ...gap(5), result: Math.max(0, tp - th) };
  xlSign(b, y + 1, 12, ['LÃNH ĐẠO PHỤ TRÁCH DA', 'PHÒNG QLTB FCIC', 'NGƯỜI LẬP'], vnDate(today()));
  // BM04c theo chủng loại
  const cs = xlSheet(wb, 'BM04c', [3.6, 16, 12.6, 35.4, 11.3, 13, 14.4, 22], false); [1, 2, 3].forEach(r => cs.getRow(r).height = 22);
  xlMerge(cs, 1, 2, 3, 6, 'BÁO CÁO HIỆU QUẢ SỬ DỤNG GIỜ MÁY\nTHEO CHỦNG LOẠI THIẾT BỊ', { font: { bold: true, size: 14 }, al: { horizontal: 'center' } }); xlPic(cs, 'fecon', 2, 1, 2, 3);
  xlMerge(cs, 1, 7, 3, 8, 'Mã hiệu: BM.04c_FECON-QLMMTB\nNgày ban hành:  …./09/2024\nSố trang: …./....', { font: { size: 9 } });
  xlMerge(cs, 4, 2, 4, 5, co, { b: false, font: { bold: true } }); xlCell(cs, 4, 7, `Tháng ${M}`, { b: false, font: { bold: true } });
  ['Chủng loại', 'Mã TB', 'Tên thiết bị', 'TG hoạt động KH Tháng', 'Tổng TG hoạt động (giờ)', 'Hiệu quả sử dụng TB tháng', 'Ghi chú'].forEach((t, i) => xlCell(cs, 5, i + 2, t, H)); cs.getRow(5).height = 45;
  [null, null, null, 'a', 'b', 'c=b/a*100%', null].forEach((t, i) => xlCell(cs, 6, i + 2, t, { al: { horizontal: 'center' }, font: { italic: true } }));
  const cats = ['Máy lu Đầm rung', 'Máy đào, máy xúc', 'Máy san', 'Máy ủi', 'Xe ben, xe tưới nước', 'Máy thi công cơ giới'].map(k => [k, G.rows.filter(r => CL(r.e.grp || '') === k)]).filter(([, R]) => R.length);
  const crow = (yy, v, bold) => v.forEach((x, j) => xlCell(cs, yy, j + 2, x, { font: bold ? { bold: true } : undefined, al: { horizontal: j === 2 || j === 6 ? 'left' : 'center', vertical: 'middle' }, fmt: j === 5 ? '0.0"%"' : j >= 3 ? '#,##0.#' : undefined }));
  const cef = (yy, v) => fx(`IF(E${yy}=0,"",ROUND(F${yy}/E${yy}*100,1))`, v), yc = [];
  crow(7, ['Overall Result', null, null, tp, th, cef(7, tp ? P1(th / tp) : ''), null], true); y = 8;
  cats.forEach(([k, R]) => { const y0 = y, sp = G.plan * R.length, sh = sum(R, r => r.tot); yc.push(y0); crow(y++, [k, 'Result', null, fx(`SUM(E${y0 + 1}:E${y0 + R.length})`, sp), fx(`SUM(F${y0 + 1}:F${y0 + R.length})`, sh), cef(y0, sp ? P1(sh / sp) : ''), null], true);
    R.forEach(r => { crow(y, [null, code(r.e.code), r.e.name, gp0 ? fx(`BM04b!$G$${gp0}`, G.plan) : G.plan, fx(`BM04a!T${ra[r.e.id]}`, r.tot), cef(y, P1(r.tot / G.plan)), r.st === 'Hoạt động' ? null : r.st]); y++; }); xlMerge(cs, y0, 2, y - 1, 2, k, { font: { bold: true }, al: { horizontal: 'center' } }); });
  [[5, tp], [6, th]].forEach(([cc, v]) => cs.getCell(7, cc).value = fx(yc.length ? `SUM(${yc.map(x => xa(cc, x)).join(',')})` : '0', v));
  xlSign(cs, y + 1, 8, ['LÃNH ĐẠO PHỤ TRÁCH DA', 'PHÒNG QLTB FCIC', 'NGƯỜI LẬP'], vnDate(today()));
  await saveXlsx(wb, `BM04 gio may T${+mo.slice(5)}.${mo.slice(0, 4)}.xlsx`);
}
// Báo cáo thời hạn kiểm định / bảo hiểm MMTB (2 sheet KIỂM ĐỊNH, BẢO HIỂM)
async function xlsKDBH() {
  toast('Đang lập file…'); await exjLib(); const dt = F.kbd || today(), wb = new ExcelJS.Workbook(); await xlLogos(wb);
  const CT = (V.ct || []), mo = dt.slice(0, 7), nmo = perAdd(mo, 1);
  for (const [k, sh, nm, lb] of [['KD', 'KIỂM ĐỊNH', 'KIỂM TRA AN TOÀN', 'Kiểm định'], ['BH', 'BẢO HIỂM', 'BẢO HIỂM', 'bảo hiểm']]) {
    const need = k === 'KD' ? 'need_kd' : 'need_bh', nt = k === 'KD' ? 'kd_note' : 'bh_note', ab = k === 'KD' ? 'KĐ' : 'BH';
    const last = e => CT.filter(c => c.equipment_id === e.id && c.kind === k && (!c.issue_date || c.issue_date <= dt)).sort((a, b) => b.expiry_date.localeCompare(a.expiry_date))[0];
    const E = S.eq.filter(e => inCo(e.id) && e.grp !== 'Chi phí chung' && (e[need] || e[nt])).map(e => ({ e, c: last(e) }))
      .sort((a, b) => (b.e[need] ? 1 : 0) - (a.e[need] ? 1 : 0) || (a.e.code || '').localeCompare(b.e.code || ''));
    const ws = xlSheet(wb, sh, [7.6, 11.6, 36.6, 11.4, 24.4, 19.7, 19.7, 30.6], false); ws.getRow(1).height = 63; ws.getRow(2).height = 20; ws.getRow(3).height = 20;
    xlMerge(ws, 1, 1, 1, 2, null); xlPic(ws, 'fecon', 1, 1, 2, 1);
    xlMerge(ws, 1, 3, 1, 7, `BÁO CÁO THỜI HẠN ${nm} MMTB\nCTTV FCIC`, { font: { bold: true, size: 14 }, al: { horizontal: 'center' } });
    xlCell(ws, 1, 8, `BP.QLTB FCIC\nNgày ${+dt.slice(8)} tháng ${dt.slice(5, 7)} năm ${dt.slice(0, 4)}`, { font: { italic: true }, al: { horizontal: 'center' } });
    const H = { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' };
    ['TT', 'Mã thiết bị', 'Tên thiết bị', 'Đơn vị chủ quản', 'Tên Dự Án (Hiện tại)'].forEach((t, i) => xlMerge(ws, 2, i + 1, 3, i + 1, t, H)); xlMerge(ws, 2, 6, 2, 7, `Thông tin ${lb}`, H); xlMerge(ws, 2, 8, 3, 8, 'Ghi chú', H);
    xlCell(ws, 3, 6, k === 'KD' ? 'Ngày Kiểm định' : 'Ngày bảo hiểm', H); xlCell(ws, 3, 7, 'Ngày hết hạn', H);
    let y = 4, ok = 0, bad = 0; const why = new Set();
    E.forEach(({ e, c }, i) => { const live = c && c.expiry_date >= dt, soon = live && diff(dt, c.expiry_date) <= 30;
      if (e[need]) { if (live) ok++; else { bad++; why.add(e[nt] || (c ? 'Hết hạn, chưa ' + (k === 'KD' ? 'kiểm định lại' : 'mua lại') : 'Chưa có thông tin')); } }
      const wt = e[need] && e[k === 'KD' ? 'kd_wait' : 'bh_wait'] && (!c || !live || soon) ? 'Mua khi có dự án mới' : '';
      const note = [e[nt] || (!e[need] ? '' : !c ? 'Chưa có thông tin' : !live ? 'Đã hết hạn' : soon ? 'Sắp hết hạn' : ''), wt].filter(Boolean).join('; ');
      [i + 1, /^\d+$/.test(e.code) ? +e.code : e.code, e.name, e.owner_unit || e.use_unit || coName(e.company_id), e.site || '', c?.issue_date ? xd(c.issue_date) : null, c ? xd(c.expiry_date) : null, note || null]
        .forEach((v, j) => xlCell(ws, y, j + 1, v, { al: { horizontal: [0, 1, 3, 5, 6].includes(j) ? 'center' : 'left' }, fmt: j === 5 || j === 6 ? 'dd/mm/yyyy' : undefined, font: j === 7 && note && /hết hạn|Chưa có/.test(note) ? { color: { argb: 'FFC00000' } } : undefined })); y++; });
    const N = ok + bad, pc = n => N ? Math.round(n / N * 1000) / 10 : 0, B = { font: { bold: true } };
    y++; xlMerge(ws, y, 2, y, 4, 'Đánh giá', { ...B, al: { horizontal: 'center' } }); xlMerge(ws, y, 5, y, 7, 'Nguyên nhân', { ...B, al: { horizontal: 'center' } }); y++;
    const nNew = CT.filter(c => c.kind === k && (c.issue_date || '').slice(0, 7) === mo && inCo(c.equipment_id)).length, nPlan = E.filter(({ e, c }) => e[need] && c && c.expiry_date.slice(0, 7) === nmo).length;
    [[`Tỷ lệ MMTB còn hạn ${ab} tại kỳ báo cáo`, pc(ok), `${ok}/${N} máy`], [`Tỷ lệ MMTB hết hạn ${ab} tại kỳ báo cáo`, pc(bad), [...why].join('; ')], [`Tỷ lệ cập nhật ${ab} lên hệ thống ERP`, '-', ''], [`Số MMTB mua mới ${ab} trong tháng`, nNew, ''], [`Kế hoạch mua mới ${ab} MMTB tháng tiếp theo`, nPlan, nPlan ? E.filter(({ e, c }) => e[need] && c && c.expiry_date.slice(0, 7) === nmo).map(({ e, c }) => `${e.code} (${fd(c.expiry_date)})`).join(', ') : '']]
      .forEach(([t, v, n]) => { xlMerge(ws, y, 2, y, 3, t); xlCell(ws, y, 4, v, { al: { horizontal: 'center' }, fmt: typeof v === 'number' && t.startsWith('Tỷ lệ') ? '0.0' : undefined }); xlMerge(ws, y, 5, y, 7, n || null); y++; });
    y++; [[3, 'TRUNG TÂM THIẾT BỊ'], [5, 'PHÒNG QLTB FCIC'], [8, 'NGƯỜI LẬP']].forEach(([c, t]) => { xlCell(ws, y, c, t, { b: false, font: { bold: true }, al: { horizontal: 'center' } }); xlCell(ws, y + 1, c, '(Ký, ghi rõ họ tên)', { b: false, font: { italic: true, size: 9 }, al: { horizontal: 'center' } }); });
  }
  await saveXlsx(wb, `KIEM DINH_BAO HIEM MMTB_FCIC T${+dt.slice(5, 7)}.${dt.slice(0, 4)}.xlsx`);
}
async function xlsCB() {
  toast('Đang lập file…'); await exjLib(); const [a, z] = repRange(), wb = new ExcelJS.Workbook(), nc = 11; await xlLogos(wb);
  const R = (V.rep || []).filter(r => r.repair_date >= a && r.repair_date <= z && S.byId[r.equipment_id]?.grp !== 'Chi phí chung');
  const ws = xlSheet(wb, 'TB-BM02', [6, 12, 28, 11, 11, 16, 20, 42, 13, 16, 16]);
  xlHead(ws, nc, `BÁO CÁO CẢNH BÁO AN TOÀN THIẾT BỊ\n(Từ ngày ${fd(a)} đến ${fd(z)})`, 'Mã hiệu: FMS-BM.02_FECON-QLMMTB');
  ['Stt', 'Ngày', 'Tên thiết bị', 'Đ/vị chủ quản', 'Đ/vị sử dụng hiện tại', 'Tên dự án', 'Lái máy cảnh báo', 'Nội dung cảnh báo', 'Tình trạng', 'Ghi chú', 'Thông tin tình trạng'].forEach((t, i) => xlCell(ws, 5, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' })); ws.getRow(5).height = 36;
  R.forEach((r, i) => { const e = S.byId[r.equipment_id] || {}, st = r.status === 'xong' ? 'Đã xử lý' : r.status === 'dang' ? 'Đang xử lý' : 'Chưa xử lý';
    [i + 1, xd(r.repair_date), `${e.name || ''} (${e.code || ''})`, e.use_unit || coName(e.company_id), e.use_unit || coName(e.company_id), r.site || e.site || '', r.reported_by || e.operator || '', r.title, st, r.note || null, st].forEach((v, j) => xlCell(ws, 6 + i, j + 1, v, { al: { horizontal: [0, 1, 3, 4, 8].includes(j) ? 'center' : 'left' }, fmt: j === 1 ? 'dd/mm/yyyy' : undefined })); });
  xlSign(ws, 7 + R.length, nc, ['PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(today()));
  await saveXlsx(wb, `TB-BM02 ${fd(a).replace(/\//g, '.')}-${fd(z).replace(/\//g, '.')}.xlsx`);
}

// ---------- màn hình cho thợ: chọn máy, ba nút lớn ----------
const ICON = {
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.2v.1"/></svg>',
  wrench: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8 7.2 20l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 12 3 3 5-6"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>' };
VIEWS['tho'] = {
  draw() {
    if (!F.teq) F.teq = localStorage.getItem('tb_eq') || ''; const e = S.byId[F.teq]; if (e) localStorage.setItem('tb_eq', e.id);
    const f = e && info(e), nt = e && noTrack(e), open = e ? (S.open || []).filter(r => r.equipment_id === e.id) : [];
    return `<section class="hero"><div class="kicker">Nhập nhanh tại công trường</div><h1>Chào ${esc((S.prof?.full_name || '').split(' ').pop() || 'bạn')}</h1><p>Chọn máy bạn đang phụ trách, rồi bấm nút việc cần làm bên dưới.</p></section>
      <div class="bar"><label style="flex:1">Máy<select id="f-teq" data-f="teq" class="big-sel"><option value="">Chọn máy…</option>${S.eq.map(x => `<option value="${x.id}" ${x.id === F.teq ? 'selected' : ''}>${esc(x.code + ' · ' + x.name)}</option>`).join('')}</select></label></div>
      ${e ? `<div class="card machine"><div><div class="note">${esc(e.grp || '')}${e.site ? ' · ' + esc(e.site) : ''}</div><b>${esc(e.code)} · ${esc(e.name)}</b>
          <div class="kv">${nt ? `<span>Bảo dưỡng ${pill('na', 'Không áp dụng')}</span>` : `<span>Đồng hồ <strong>${nf(f.cur, 1)} ${f.pm.u}</strong></span><span>Bảo dưỡng ${f.pm.cap} (${capTxt(f.pm.cap)}) ${pill(f.pm.lvl, f.pm.remain <= 0 ? 'quá ' + nf(-f.pm.remain) + ' ' + f.pm.u : 'còn ' + nf(f.pm.remain) + ' ' + f.pm.u)}</span>${f.last ? `<span>Nhập giờ lần cuối <strong>${fd(f.last)}</strong></span>` : ''}`}${open.length ? `<span>${pill('red', open.length + ' phiếu chưa sửa xong')}</span>` : ''}</div></div>
          ${S.off ? '' : `<a class="btn sm ghost" href="#tb-${encodeURIComponent(e.code)}">Hồ sơ máy</a>`}</div>
        <div class="big">
          ${nt ? '' : `<button class="tile t-y" data-act="tho-hours" data-id="${e.id}">${ICON.clock}<b>Nhập giờ</b><span>Số đồng hồ cuối tuần/ngày, nhiên liệu</span></button>`}
          ${S.off ? '' : `<button class="tile t-r" data-act="report" data-id="${e.id}">${ICON.alert}<b>Báo hỏng</b><span>Mô tả, chụp ảnh hư hỏng</span></button>
          ${nt ? '' : `<button class="tile t-g" data-act="add-maint" data-id="${e.id}">${ICON.wrench}<b>Đã bảo dưỡng ${f.pm.cap}</b><span>Ghi giờ BD, tự xuất kho vật tư dự án</span></button>`}
          <button class="tile" data-act="move-out" data-eq="${e.id}">${ICON.box}<b>Lấy phụ tùng</b><span>Ghi xuất kho cho máy này</span></button>`}
          <button class="tile t-g" data-act="check" data-id="${e.id}">${ICON.check}<b>Kiểm tra trước ca</b><span>${(S.ck || []).some(c => c.equipment_id === e.id && c.check_date === today()) ? 'Hôm nay đã kiểm tra' : 'Chưa kiểm tra hôm nay'}</span></button>
        </div>` : '<p class="note">Chưa chọn máy. Bạn cũng có thể quét tem QR trên máy để mở thẳng hồ sơ.</p>'}`;
  }
};
// ---------- màn hình của thợ vận hành ----------
VIEWS.vh = {
  draw() {
    if (!F.teq) F.teq = localStorage.getItem('tb_eq') || ''; const e = S.byId[F.teq]; if (e) localStorage.setItem('tb_eq', e.id);
    const h = decodeURIComponent(location.hash.slice(1)), miss = h.startsWith('tb-') && !S.byCode[h.slice(3)] ? h.slice(3) : '', f = e && info(e);
    const logs = e ? (S.rl || []).filter(l => l.equipment_id === e.id).slice(-7).reverse() : [], bd = e ? S.caps.filter(m => m.equipment_id === e.id).slice(0, 3) : [];
    return `<section class="hero"><div class="kicker">Khai báo của thợ vận hành</div><h1>${e ? esc(e.code) + ' · ' + esc(e.name) : 'Chọn máy đang vận hành'}</h1><p>${e ? `Đồng hồ lần trước: <b>${nf(f.cur, 1)} ${f.pm.u}</b>${f.last ? ', nhập ngày ' + fd(f.last) : ''}` : 'Quét tem QR trên máy, hoặc chọn mã máy bên dưới.'}</p></section>
      ${miss ? `<p class="err pad">Máy <b>${esc(miss)}</b> không thuộc danh sách khai báo giờ và bảo dưỡng. Cần hỗ trợ thì báo P.QLTB.</p>` : ''}
      <div class="bar"><label style="flex:1">Máy<select id="f-teq" class="big-sel"><option value="">Chọn máy…</option>${S.eq.map(x => `<option value="${x.id}" ${x.id === F.teq ? 'selected' : ''}>${esc(x.code + ' · ' + x.name)}</option>`).join('')}</select></label></div>
      ${e ? `<div class="big">
          <button class="tile t-y" data-act="tho-hours" data-id="${e.id}">${ICON.clock}<b>Khai giờ, tình trạng, dầu</b><span>Số trên đồng hồ, máy chạy hay nghỉ, số lít dầu đã cấp</span></button>
          ${S.off ? '' : `<button class="tile t-g" data-act="vh-maint" data-id="${e.id}">${ICON.wrench}<b>Khai bảo dưỡng ${f.pm.cap}</b><span>Ngày làm, số đồng hồ, dầu và lọc đã thay</span></button>`}
        </div>
        <div class="cards" style="margin-top:14px"><div class="card ${f.pm.lvl}"><div class="note">Bảo dưỡng tiếp theo · ${f.pm.cap} (${capTxt(f.pm.cap)})</div><b>${nf(f.pm.next)} ${f.pm.u}</b>${esc(pmTxt(f.pm))}</div></div>
        <h2>Số đã khai gần đây</h2>${tbl('stack', ['Ngày', '#Đồng hồ', 'Tình trạng', '#Dầu (lít)', 'Người khai'], logs.map(l => `<tr><td>${fd(l.log_date)}</td><td class="n">${l.meter != null ? nf(l.meter, 1) : ''}</td><td>${HST[l.state] || ''}</td><td class="n">${l.fuel != null ? nf(l.fuel) : ''}</td><td>${esc(l.entered_by)}</td></tr>`))}
        <h2>Bảo dưỡng gần đây</h2>${tbl('stack', ['Ngày', '#Đồng hồ', 'Cấp', 'Người làm'], bd.map(m => `<tr><td>${fd(m.done_date)}</td><td class="n">${nf(m.meter)}</td><td>${esc(m.cap || (+m.level >= 500 ? 'C2' : 'C1'))}</td><td>${esc(m.done_by)}</td></tr>`))}` : ''}`;
  }
};
const vhName = () => localStorage.getItem('tb_vh_name') || '', vhMin = () => addD(today(), -10);
const vhMark = v => { localStorage.setItem('tb_vh_name', v); };
function openHoursVh(e) {
  const f = info(e), u = f.pm.u;
  modal('Khai giờ · ' + e.code, `<div class="grid2">${fld('entered_by', 'Họ tên người khai *', vhName(), 'text', 'required minlength="2" maxlength="80" placeholder="VD: Nguyễn Văn An"')}${fld('log_date', 'Ngày', today(), 'date', `required min="${vhMin()}" max="${today()}"`)}${fld('meter', `Số trên đồng hồ máy (${u})`, '', 'number', `min="0" placeholder="Lần trước ${nf(f.cur, 1)}"`)}${sel('state', 'Tình trạng máy', Object.entries(HST), 'L')}${fld('fuel', 'Dầu đã cấp (lít)', '', 'number', 'min="0"')}</div>${fld('note', 'Ghi chú', '')}<p class="note">Khai lại cùng một ngày thì số mới thay số cũ.</p>`,
    async v => { if (v.state === 'L' && !v.meter) throw new Error('Nhập số trên đồng hồ máy');
      const last = S.st[e.id]?.last_meter_date;
      if (v.meter && last && v.log_date > last) { if (+v.meter < f.cur) throw new Error(`Số đồng hồ nhỏ hơn lần trước (${nf(f.cur, 1)} ${u}). Đọc lại đồng hồ; nếu số cũ sai thì báo P.QLTB.`);
        const mx = 24 * diff(last, v.log_date); if (u === 'h' && +v.meter - f.cur > mx && !$('#mf').dataset.big) { $('#mf').dataset.big = 1; throw new Error(`Số này tăng ${nf(+v.meter - f.cur, 1)} giờ so với lần trước, nhiều hơn 24 giờ mỗi ngày. Đọc lại đồng hồ. Nếu chắc chắn đúng thì bấm Lưu lần nữa.`); } }
      vhMark(v.entered_by);
      await saveOrQueue('tb_hour_logs', { equipment_id: e.id, log_date: v.log_date, meter: nn(v.meter), state: v.state, fuel: nn(v.fuel), note: v.note || null, entered_by: v.entered_by }, 'equipment_id,log_date', 'tb_vh_hours');
      await loadCore().catch(() => { }); });
}
let VL = [];
function drawVL() {
  const tb = $('#vl tbody'); if (!tb) return;
  tb.innerHTML = VL.map((l, i) => `<tr><td>${l.fix ? `${esc(l.name)}${l.code ? `<div class="note">${esc(l.code)}</div>` : ''}` : `<input data-vl="${i}|name" value="${esc(l.name)}" placeholder="Tên dầu, lọc" aria-label="Tên vật tư">`}</td><td style="white-space:nowrap"><input type="number" step="any" min="0" inputmode="decimal" data-vl="${i}|qty" value="${esc(l.qty ?? '')}" aria-label="Số lượng" style="width:5.5em"> ${l.fix ? esc(l.unit) : `<input data-vl="${i}|unit" value="${esc(l.unit)}" placeholder="ĐVT" aria-label="Đơn vị tính" style="width:4.5em">`}</td><td><button type="button" class="btn sm del" data-act="vm-rm" data-k="${i}" aria-label="Xóa dòng">×</button></td></tr>`).join('') || '<tr><td colspan="3" class="note">Chưa có dầu, lọc nào. Bấm Thêm dầu, lọc để ghi.</td></tr>';
}
function openMaintVh(e) {
  const f = info(e), kit = S.kitsBy?.[e.id] || [];
  const fill = () => { const cap = $('#mf-cap').value; VL = [...kit.filter(k => +k.qty > 0 && kitAt(k, cap)).map(k => ({ fix: 1, part: matchKitPart(k, S.vhParts)?.id || null, name: k.part_name, code: k.part_code || '', unit: k.unit || '', qty: +k.qty })), ...VL.filter(l => !l.fix)]; drawVL(); };
  VL = [];
  modal('Khai bảo dưỡng · ' + e.code, `<div class="grid2">${fld('done_by', 'Họ tên người khai *', vhName(), 'text', 'required minlength="2" maxlength="80" placeholder="VD: Nguyễn Văn An"')}${fld('done_date', 'Ngày bảo dưỡng', today(), 'date', `required min="${vhMin()}" max="${today()}"`)}${fld('meter', `Số đồng hồ lúc bảo dưỡng (${f.pm.u}) *`, '', 'number', `required min="1" placeholder="Lần trước ${nf(f.cur, 1)}"`)}${sel('cap', 'Cấp bảo dưỡng', [['C1', 'C1 · Thay dầu động cơ'], ['C2', 'C2 · Thay dầu + lọc']], f.pm.cap || 'C1')}</div>
    <h3 style="margin:14px 0 4px">Dầu, lọc đã thay</h3><p class="note">${kit.length ? 'Danh sách theo định mức của máy. Sửa số lượng cho đúng thực tế, xóa dòng nào không thay.' : 'Máy này chưa có định mức. Ghi tay từng loại dầu, lọc đã thay.'}</p>
    <div class="scroll"><table class="lines" id="vl"><thead><tr><th>Dầu, lọc</th><th>Số lượng</th><th></th></tr></thead><tbody></tbody></table></div>
    <div class="row" style="justify-content:flex-start"><button type="button" class="btn sm ghost" data-act="vm-add">Thêm dầu, lọc</button></div>${fld('note', 'Ghi chú', '')}`,
    async v => { if (VL.some(l => !l.fix && +l.qty > 0 && !String(l.name || '').trim())) throw new Error('Có dòng chưa ghi tên dầu, lọc');
      if (!navigator.onLine) throw new Error('Đang mất sóng. Khai bảo dưỡng cần có mạng, hãy bấm Lưu lại khi có sóng.');
      vhMark(v.done_by);
      await q(sb.rpc('tb_vh_maint', { p: { equipment_id: e.id, done_date: v.done_date, meter: nn(v.meter), cap: v.cap, done_by: v.done_by, note: v.note || null, parts: VL.filter(l => +l.qty > 0).map(l => ({ part: l.part || null, name: l.name, code: l.code || null, unit: l.unit || null, qty: +l.qty })) } }));
      await loadCore(); });
  $('#mf-cap').addEventListener('change', fill); fill();
}
function openHours(eqId) {
  if (vh()) return openHoursVh(S.byId[eqId]);
  const e = S.byId[eqId], f = info(e);
  modal('Nhập giờ máy · ' + e.code, `<div class="grid2">${fld('log_date', 'Ngày', today(), 'date', `required max="${today()}"`)}${fld('meter', 'Số đồng hồ giờ cuối ngày', '', 'number', `placeholder="Lần trước ${nf(f.cur, 1)}"`)}${sel('state', 'Tình trạng', Object.entries(HST), 'L')}${fld('fuel', 'Nhiên liệu cấp (lít)', '', 'number')}</div>${fld('note', 'Ghi chú', '')}`,
    async v => { if (v.state === 'L' && !v.meter) throw new Error('Nhập số đồng hồ giờ');
      if (v.meter && +v.meter < f.cur && v.log_date >= (S.st[e.id]?.last_meter_date || '')) throw new Error(`Số đồng hồ nhỏ hơn lần trước (${nf(f.cur, 1)} h). Kiểm tra lại.`);
      await saveOrQueue('tb_hour_logs', { equipment_id: e.id, log_date: v.log_date, meter: nn(v.meter), state: v.state, fuel: nn(v.fuel), note: v.note || null, updated_at: new Date().toISOString() }, 'equipment_id,log_date');
      await loadCore().catch(() => { }); });
}

// vật tư kho dùng cho bảo dưỡng (hỗ trợ kho theo dự án)
let ML = [], MLP = [], ML_STKS = null, ML_SITE = '';
function drawML() {
  const tb = $('#ml tbody'); if (!tb) return; if (!ML.length) ML.push({ qty: '' });
  const ro = !mgr() && $('#ml-hint')?.textContent.startsWith('Chỉ quản lý');
  const bySite = ML_STKS !== null && !!ML_SITE;
  const th = $('#ml-th-stock'); if (th) th.textContent = bySite ? `Tồn tại ${ML_SITE}` : 'Tồn kho toàn Cty';
  tb.innerHTML = ML.map((l, i) => {
    const op = l.opt ? `<label class="chk"><input type="checkbox" data-mlopt="${i}" ${+l.qty > 0 ? 'checked' : ''} ${ro ? 'disabled' : ''}> Thay cùng kỳ <span class="note">(thay thế khi cần)</span></label>` : '';
    if (l.free || (!l.part && !MLP.length)) return `<tr><td>${op}<input data-ml="${i}|name" value="${esc(l.name || '')}" placeholder="Tên vật tư" ${ro ? 'disabled' : ''} style="min-width:14em">${l.code ? `<div class="note">${esc(l.code)}</div>` : ''}</td><td><input type="number" step="any" min="0" data-ml="${i}|qty" value="${esc(l.qty ?? '')}" ${ro ? 'disabled' : ''} style="width:6em"> <input data-ml="${i}|unit" value="${esc(l.unit || '')}" placeholder="ĐVT" ${ro ? 'disabled' : ''} style="width:4.5em"></td><td class="n"><span class="note">Chưa có trong kho</span></td><td>${ro ? '' : `<button type="button" class="btn sm del" data-act="ml-rm" data-k="${i}" aria-label="Xóa dòng">×</button>`}</td></tr>`;
    const p = MLP.find(x => x.id === l.part);
    const sQty = p && bySite ? siteOnHand(p.id, ML_SITE, ML_STKS) : null;
    const avail = p ? (bySite ? sQty : +p.on_hand) : 0;
    const need = (+l.qty || 0) - (l.had || 0);
    const short = p && need > avail;
    return `<tr><td>${op}<select data-ml="${i}|part" ${ro ? 'disabled' : ''}><option value="">Chọn vật tư…</option>${MLP.map(x => { const sq = bySite ? siteOnHand(x.id, ML_SITE, ML_STKS) : +x.on_hand; return `<option value="${x.id}" ${x.id === l.part ? 'selected' : ''}>${esc((x.code ? x.code + ' · ' : '') + x.name)} (tồn ${nf(sq, 1)} ${esc(x.unit)})</option>`; }).join('')}</select></td><td><input type="number" step="any" min="0" data-ml="${i}|qty" value="${esc(l.qty)}" ${ro ? 'disabled' : ''} style="width:7em"></td><td class="n">${p ? `<span class="${short ? 'tred' : ''}"><b>${nf(avail, 1)}</b> ${esc(p.unit)}</span>${short ? '<div class="note tred">Thiếu kho dự án</div>' : bySite && +p.on_hand !== avail ? `<div class="note">Tổng Cty: ${nf(p.on_hand, 1)}</div>` : ''}` : ''}</td><td>${ro ? '' : `<button type="button" class="btn sm del" data-act="ml-rm" data-k="${i}" aria-label="Xóa dòng">×</button>`}</td></tr>`;
  }).join('');
  const val = sum(ML, l => (+l.qty || 0) * (+MLP.find(x => x.id === l.part)?.unit_price || 0)), n = ML.filter(l => l.part || String(l.name || '').trim()).length;
  const src = ML.some(l => l.kit) ? ', tự điền theo định mức C1/C2' : ML.some(l => l.sug) ? ', gợi ý theo lần BD trước' : '';
  $('#ml-sum').textContent = n ? `(${n} loại${mgr() ? ', ' + vnd(val) : ''}${src})` : '';
}

// ---------- kiểm tra trước ca ----------
const CHK = {
  chung: ['Mức dầu động cơ', 'Nước làm mát', 'Mức dầu thủy lực', 'Không rò rỉ dầu, nước, nhiên liệu', 'Đèn, còi, còi lùi hoạt động', 'Phanh, khóa an toàn', 'Gương, kính, cần gạt', 'Bình chữa cháy, dây an toàn', 'Đồng hồ, đèn báo trên bảng điều khiển bình thường'],
  'cẩu': ['Cáp tời không đứt sợi, không xoắn, không bẹp', 'Móc cẩu có chốt an toàn, không nứt', 'Công tắc giới hạn chiều cao móc hoạt động', 'Bộ chỉ báo tải (LMI) hoạt động, đúng cấu hình cần', 'Chốt, ắc cần, puly không nứt, không mòn bất thường', 'Xích, guốc xích, căng xích', 'Khu vực làm việc nền chắc, không đường dây điện'],
  khoan: ['Cáp tời chính, cáp phụ không đứt sợi', 'Cần kelly, khóa cần không nứt', 'Gầu khoan, răng khoan, chốt', 'Xi lanh nâng cột, cột thẳng đứng', 'Đầu xoay, mô tơ khoan không rò dầu'],
  'đào': ['Răng gầu, chốt gầu, ắc gầu', 'Xích, guốc xích, căng xích', 'Bôi mỡ các khớp (ca đầu ngày)'],
  lu: ['Bánh lu, gạt bánh', 'Hệ rung hoạt động êm', 'Lốp, áp suất lốp (lu lốp)'] };
const chkList = e => [...CHK.chung, ...(CHK[tkey(e?.grp)] || [])];
const CHK_STRICT = e => ['cẩu', 'khoan'].includes(tkey(e?.grp));
function openCheck(eqId) {
  const e = S.byId[eqId], L = chkList(e);
  modal('Kiểm tra trước ca · ' + e.code, `<p class="note">Kiểm tra từng mục, tích vào mục <b>đạt</b>. Mục không tích sẽ ghi là không đạt.${CHK_STRICT(e) ? ' Máy thuộc diện nghiêm ngặt: không đạt thì không vận hành.' : ''}</p>
    <div class="pmlist"><fieldset><legend>${esc(e.code)} · ${esc(e.name)}</legend>${L.map((t, i) => `<label class="chk"><input type="checkbox" value="${i}" class="ck-i"><span>${esc(t)}</span></label>`).join('')}</fieldset></div>
    <div class="row" style="justify-content:flex-start"><button type="button" class="btn sm ghost" data-act="ck-all">Tích tất cả đạt</button></div>
    <div class="grid2">${fld('checked_by', 'Người kiểm tra', S.prof?.full_name || '')}${fld('note', 'Ghi chú', '')}</div>`,
    async v => { const okSet = new Set($$('.ck-i:checked').map(x => +x.value)), failed = L.filter((_, i) => !okSet.has(i));
      const row = { equipment_id: e.id, check_date: today(), ok: !failed.length, failed, checked_by: v.checked_by || null, note: v.note || null };
      await saveOrQueue('tb_checks', row);
      if (failed.length && !navigator.onLine) setTimeout(() => toast('Có mục không đạt: khi có mạng nhớ lập phiếu báo hỏng'), 2700);
      else if (failed.length) setTimeout(() => openRep(e.id, null, { status: 'hd', title: 'Kiểm tra trước ca không đạt: ' + failed.join(', ') }), 400);
      await loadCore().catch(() => { }); });
}

// ---------- lưu tạm khi mất sóng ----------
const QK = 'tb_queue';
const qGet = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch { return []; } };
const qSet = a => localStorage.setItem(QK, JSON.stringify(a));
const qMine = () => qGet().filter(x => !x.uid || x.uid === S.user?.id); // máy dùng chung: không gửi hộ mục của người khác
const offline = e => !navigator.onLine || /^offline$|fetch|network|Load failed/i.test(msg(e));
const qSend = it => q(it.rpc ? sb.rpc(it.rpc, { p: it.row }) : it.onConflict ? sb.from(it.table).upsert(it.row, { onConflict: it.onConflict }) : sb.from(it.table).insert(it.row));
async function saveOrQueue(table, row, onConflict, rpc) {
  if (!onConflict && !row.id) row = { id: crypto.randomUUID(), ...row }; // gửi lại không bị ghi trùng
  const it = { k: crypto.randomUUID(), uid: S.user?.id, table, row, onConflict, rpc, at: Date.now() };
  try { if (!navigator.onLine) throw new Error('offline'); await qSend(it); }
  catch (e) { if (!offline(e)) throw e;
    // cùng máy, cùng ngày nhập lại khi chưa gửi: chỉ giữ số mới nhất
    const same = x => onConflict && x.table === table && x.uid === it.uid && onConflict.split(',').every(c => x.row[c] === row[c]);
    qSet([...qGet().filter(x => !same(x)), it]); toast('Mất sóng: đã lưu tạm trên máy, sẽ tự gửi khi có mạng'); drawNet(); }
}
let flushing = false;
async function flushQueue() {
  if (flushing || !S.prof || !navigator.onLine || !qMine().length) return; flushing = true; let n = 0;
  try {
    const old = qGet(); if (old.some(x => !x.k)) qSet(old.map(x => x.k ? x : { ...x, k: crypto.randomUUID() }));
    for (const it of qMine()) {
      let err = null; try { await qSend(it); } catch (e) { if (e.code !== '23505' || it.onConflict) { if (offline(e)) break; err = msg(e); } }
      // đọc lại hàng đợi sau mỗi lần gửi để không mất mục vừa thêm; mục bị từ chối thì giữ lại kèm lý do
      if (err) qSet(qGet().map(x => x.k === it.k ? { ...x, err } : x)); else { qSet(qGet().filter(x => x.k !== it.k)); n++; }
    }
  } finally { flushing = false; drawNet(); }
  if (n) { toast(`Đã gửi ${n} mục lưu tạm khi mất sóng`); await loadCore().catch(() => { }); if (!M) render(true); }
}
const qName = it => `${it.table === 'tb_checks' ? 'Kiểm tra trước ca' : 'Giờ máy'} · ${S.byId[it.row.equipment_id]?.code || '?'} · ${fd(it.row.log_date || it.row.check_date)}${it.row.meter != null ? ' · ' + nf(it.row.meter, 1) : ''}`;
function drawNet() {
  const el = $('#net'); if (!el) return; const L = S.prof ? qMine() : [], bad = L.filter(x => x.err), wait = L.length - bad.length;
  el.innerHTML = (S.prof && S.off ? `<div><span><b>Đang mất sóng.</b> Dữ liệu lưu lúc ${esc(new Date(S.off).toLocaleString('vi-VN'))}. ${vh() ? 'Vẫn khai được giờ, tình trạng, dầu.' : 'Vẫn nhập giờ và kiểm tra trước ca được.'}</span><button class="btn sm ghost" data-act="net-retry">Thử kết nối lại</button></div>` : '')
    + (wait ? `<div><span>${wait} mục đang lưu tạm trên máy này, sẽ tự gửi khi có mạng.</span></div>` : '')
    + bad.map(x => `<div class="bad"><span><b>Chưa gửi được:</b> ${esc(qName(x))}<br>${esc(x.err)}</span><button class="btn sm" data-act="q-retry">Gửi lại</button><button class="btn sm ghost" data-act="q-del" data-id="${esc(x.k)}">Bỏ mục này</button></div>`).join('');
  el.hidden = !el.innerHTML;
}
async function backOnline() { if (!S.prof || !navigator.onLine) return; if (S.off) { await loadCore().catch(() => { }); if (!S.off && !M) render(true); } await flushQueue(); }
// bản sao dữ liệu gần nhất trên máy (IndexedDB) để xem khi mất sóng; xóa khi đăng xuất
const snapDb = () => new Promise((ok, no) => { const r = indexedDB.open('qltb', 1); r.onupgradeneeded = () => r.result.createObjectStore('snap'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function snapDo(mode, f) { try { const db = await snapDb(); try { return await new Promise((ok, no) => { const t = db.transaction('snap', mode), r = f(t.objectStore('snap')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } } catch (e) { console.warn('Bản sao ngoại tuyến', e); } }
const snapPut = v => snapDo('readwrite', o => o.put(v, 'core')), snapGet = () => snapDo('readonly', o => o.get('core')), snapDel = () => snapDo('readwrite', o => o.delete('core'));
addEventListener('online', backOnline);

// ---------- thợ vận hành, chứng chỉ ----------
VIEWS['tho-vh'] = {
  draw() {
    const m = mgr(), c = cfg();
    const rows = (S.ops || []).map(o => { const d = o.cert_expiry ? diff(today(), o.cert_expiry) : null, lvl = d == null ? 'info' : d < 0 ? 'red' : d <= c.warn_days ? 'amb' : 'ok';
      return `<tr><td><b>${esc(o.full_name)}</b>${o.phone ? `<div class="note">${esc(o.phone)}</div>` : ''}</td><td>${esc(o.cert_type)}<div class="note">${esc([o.cert_no, o.issuer].filter(Boolean).join(' · '))}</div></td><td>${o.equipment_id ? eqName(o.equipment_id) : ''}</td><td>${pill(lvl, d == null ? 'Chưa có hạn' : d < 0 ? 'Hết hạn ' + -d + ' ngày' : fd(o.cert_expiry))}</td><td>${m ? `<button class="btn sm ghost" data-act="edit-op" data-id="${o.id}">Sửa</button> <button class="btn sm del" data-act="del-row" data-t="tb_operators" data-id="${o.id}">Xóa</button>` : ''}</td></tr>`; });
    return `<h1 class="pad">Thợ vận hành và chứng chỉ</h1><p class="note">Theo dõi chứng chỉ vận hành (cẩu, máy khoan, máy đào…) của từng người. Web cảnh báo trước ${c.warn_days} ngày khi chứng chỉ sắp hết hạn.</p>
      ${m ? '<div class="bar"><button class="btn y" data-act="add-op">Thêm thợ vận hành</button></div>' : ''}
      ${tbl('stack', ['Họ tên', 'Chứng chỉ', 'Máy phụ trách', 'Hạn chứng chỉ', ''], rows)}`;
  }
};
function openOp(id) {
  const o = id ? S.ops.find(x => x.id === id) : {};
  modal(id ? 'Sửa thợ vận hành' : 'Thêm thợ vận hành', `<div class="grid2">${coSel(o.company_id)}${fld('full_name', 'Họ tên *', o.full_name, 'text', 'required')}${fld('phone', 'Điện thoại', o.phone)}${fld('cert_type', 'Loại chứng chỉ (VD: Vận hành cẩu ≤ 50 tấn)', o.cert_type)}${fld('cert_no', 'Số chứng chỉ', o.cert_no)}${fld('issuer', 'Nơi cấp', o.issuer)}${fld('cert_expiry', 'Ngày hết hạn', o.cert_expiry, 'date')}${sel('equipment_id', 'Máy phụ trách', [['', 'Không gắn máy'], ...S.eq.map(e => [e.id, e.code + ' · ' + e.name])], o.equipment_id || '')}</div><label>Ghi chú<textarea name="note">${esc(o.note)}</textarea></label>`,
    async v => { const r = { ...v, cert_expiry: v.cert_expiry || null, equipment_id: v.equipment_id || null, company_id: v.company_id || o.company_id || defCo() };
      if (id) await q(sb.from('tb_operators').update(r).eq('id', id)); else await q(sb.from('tb_operators').insert(r)); await loadCore(); });
}

// ---------- điều chuyển máy ----------
// ---------- danh mục dự án (khóa): mọi ô dự án chỉ chọn trong danh mục; chỉ Quản lý thêm, sửa tên, kết thúc, gộp ----------
const nk = s => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const PJK = { du_an: 'Dự án, công trường', kho: 'Kho', xuong: 'Xưởng', khac: 'Khác' };
const pjOn = () => Array.isArray(S.pj);   // máy chủ đã có danh mục
const pjAct = () => (S.pj || []).filter(x => x.active).map(x => x.name).sort((a, b) => a.localeCompare(b, 'vi'));
const pjFind = n => (S.pj || []).find(x => nk(x.name) === nk(n));
const siteList = () => pjOn() ? pjAct() : Array.isArray(S.set?.sites) ? S.set.sites : [];
const sitesAll = () => pjOn() ? pjAct() : [...new Set([...siteList(), ...S.eq.map(x => x.site), ...(S.trp || []).map(t => t.to_site)].filter(Boolean))].sort((x, y) => x.localeCompare(y, 'vi'));
// ô chọn dự án: chỉ chọn từ Danh mục dự án đang hoạt động (tạo/sửa dự án tập trung tại Thiết bị → Danh mục dự án)
function pjSel(n, label, v, o = {}) {
  const L = pjAct(), cur = String(v || '').trim(), hit = L.find(x => nk(x) === nk(cur)), selv = hit || cur, old = cur && !hit ? pjFind(cur) : null;
  const opts = [['', o.req ? '— Chọn dự án —' : '(Không ghi dự án)'], ...(cur && !hit ? [[cur, cur + (old ? ' (đã kết thúc)' : ' (chưa có trong danh mục)')]] : []), ...L.map(x => [x, x])];
  const id = 'mf-' + n;
  return `<label>${label}<select name="${n}" id="${id}" data-pj ${o.req ? 'required' : ''}>${opts.map(([k, t]) => `<option value="${esc(k)}" ${k === selv ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
}
async function pjAdd(name, kind) {
  const n = String(name || '').trim().replace(/\s+/g, ' '); if (!n) throw new Error('Chưa nhập tên dự án');
  const x = pjFind(n); if (x) { if (!x.active) await q(sb.from('tb_projects').update({ active: true, closed_at: null }).eq('id', x.id)); }
  else await q(sb.from('tb_projects').insert({ name: n, active: true, kind: kind || (/^kho/i.test(n) ? 'kho' : /^xưởng/i.test(n) ? 'xuong' : 'du_an'), company_id: F.co || null }));
  S.pj = await q(sb.from('tb_projects').select('*').order('name')); return pjFind(n)?.name || n;
}
async function saveSites(L) { for (const n of L) if (!pjFind(n)?.active) await pjAdd(n); }
// tên gần giống nhau (để Quản lý xác nhận gộp, web không tự gộp)
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
function pjLike(L) {
  L = L.filter(x => !x.merged_into);
  const out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = plain(L[i].name), b = plain(L[j].name); if (!a || !b) continue;
    // khác số hiệu (Danh Thắng / Danh Thắng 1, Hòa Yên / Hòa Yên 2) là hai dự án riêng, không gợi ý gộp
    if ((L[i].not_same || []).some(z => nk(z) === nk(L[j].name)) || (L[j].not_same || []).some(z => nk(z) === nk(L[i].name))) continue;
    { const x = a.split(' '), y = b.split(' '), d = x.map((t, k) => t !== y[k] ? k : -1).filter(k => k >= 0); if (x.length === y.length && d.length === 1 && x[d[0]].length <= 3 && y[d[0]].length <= 3) continue; } // khác mã ngắn (HT / SN)
    if (a !== b && a.replace(/\s*\d+\s*$/, '') === b.replace(/\s*\d+\s*$/, '') || /\d/.test(a + b) && a.replace(/\d+/g, '#') === b.replace(/\d+/g, '#')) continue;
    const why = a === b ? 'chỉ khác dấu, cách viết' : lev(a, b) <= 2 ? 'gõ gần giống' : (a.length >= 4 && b.length >= 4 && (b.startsWith(a + ' ') || a.startsWith(b + ' ') || b.endsWith(' ' + a) || a.endsWith(' ' + b))) ? 'tên này nằm trong tên kia' : '';
    if (why) out.push([L[i], L[j], why]); }
  return out;
}
VIEWS['du-an'] = {
  async load() { if (!pjOn()) { V = {}; return; } const [pj, u] = await Promise.all([q(sb.from('tb_projects').select('*').order('name')), q(sb.rpc('tb_project_usage')).catch(() => [])]); S.pj = pj; V = { use: Object.fromEntries((u || []).map(x => [x.name, x])) }; },
  draw() {
    if (!pjOn()) return '<p class="pad">Danh mục dự án chưa được bật trên máy chủ.</p>';
    const m = mgr() && !ro(), U = V.use || {}, n = x => { const u = U[nk(x.name)] || U[String(x.name).trim().toLowerCase()] || {}; return { eq: S.allEq.filter(e => nk(e.site) === nk(x.name)).length, all: ['logs', 'transfers', 'repairs', 'pm_plan', 'stock_docs'].reduce((t, k) => t + (+u[k] || 0), 0) }; };
    const A = (S.pj || []).filter(x => x.active), Z = (S.pj || []).filter(x => !x.active), like = pjLike(S.pj || []);
    const row = x => { const c = n(x); return `<tr><td><b>${esc(x.name)}</b>${x.merged_into ? `<div class="note">đã gộp vào ${esc(x.merged_into)}</div>` : x.note && x.note !== 'Lấy từ dữ liệu có sẵn' ? `<div class="note">${esc(x.note)}</div>` : ''}</td><td>${esc(PJK[x.kind] || '')}</td><td class="n">${c.eq || ''}</td><td class="n">${c.all || ''}</td><td>${x.active ? pill('ok', 'Đang hoạt động') : pill('na', 'Đã kết thúc' + (x.closed_at ? ' ' + fd(x.closed_at) : ''))}</td>
      <td>${m ? `<button class="btn sm ghost" data-act="pj-edit" data-id="${x.id}">Sửa tên</button> ${x.active ? `<button class="btn sm ghost" data-act="pj-close" data-id="${x.id}">Kết thúc</button>` : x.merged_into ? '' : `<button class="btn sm ghost" data-act="pj-open" data-id="${x.id}">Mở lại</button>`} ${x.merged_into ? '' : `<button class="btn sm ghost" data-act="pj-merge" data-id="${x.id}">Gộp vào…</button>`}` : ''}</td></tr>`; };
    return `<h1 class="pad">Danh mục dự án</h1>
      <p class="note">Mọi ô dự án trên web (điều chuyển máy, vị trí máy, phiếu kho, nhập phụ tùng) chỉ chọn trong danh mục này, để không ghi sai vị trí. Chỉ Quản lý thêm, sửa tên, kết thúc hoặc gộp dự án. Dự án đã kết thúc ẩn khỏi ô chọn nhưng dữ liệu cũ vẫn giữ nguyên.</p>
      ${m ? '<div class="bar"><button class="btn y" data-act="pj-add">Thêm dự án</button></div>' : ''}
      ${like.length ? `<h2>Tên có thể là cùng một dự án <span class="note">· ${like.length} cặp, cần anh chị xác nhận</span></h2><p class="note">Web không tự gộp. Bấm Gộp để chuyển toàn bộ dữ liệu của tên bên trái sang tên bên phải; tên bên trái chuyển sang "Đã kết thúc, đã gộp".</p>
        ${tbl('stack', ['Tên', 'Có thể trùng với', 'Lý do', ''], like.map(([a, b, why]) => (b.active - a.active || n(b).all + n(b).eq - n(a).all - n(a).eq) >= 0 ? [a, b, why] : [b, a, why]).map(([a, b, why]) => `<tr><td>${esc(a.name)} <span class="note">(${n(a).all + n(a).eq} lượt)</span></td><td>${esc(b.name)} <span class="note">(${n(b).all + n(b).eq} lượt)</span></td><td>${why}</td><td>${m ? `<button class="btn sm ghost" data-act="pj-mg2" data-a="${esc(a.name)}" data-b="${esc(b.name)}">Gộp vào ${esc(b.name)}</button> <button class="btn sm ghost" data-act="pj-mg2" data-a="${esc(b.name)}" data-b="${esc(a.name)}">Gộp vào ${esc(a.name)}</button> <button class="btn sm ghost" data-act="pj-diff" data-id="${a.id}" data-b="${esc(b.name)}">Khác nhau</button>` : ''}</td></tr>`))}` : ''}
      <h2>Đang hoạt động <span class="note">· ${A.length} dự án</span></h2>${tbl('stack', ['Tên', 'Loại', '#Máy đang ở', '#Lượt dùng trong dữ liệu', 'Trạng thái', ''], A.map(row))}
      <h2>Đã kết thúc <span class="note">· ${Z.length}</span></h2>${tbl('stack', ['Tên', 'Loại', '#Máy đang ở', '#Lượt dùng trong dữ liệu', 'Trạng thái', ''], Z.map(row))}`;
  }
};
const pjCount = x => { const u = (V.use || {})[nk(x)] || {}; return ['eq', 'logs', 'transfers', 'repairs', 'pm_plan', 'stock_docs'].reduce((t, k) => t + (+u[k] || 0), 0); };
function pjMerge(a, b) {
  const L = (S.pj || []).filter(p => nk(p.name) !== nk(a) && !p.merged_into);
  modal(`Gộp "${a}" vào dự án khác`, `${sel('to', 'Gộp vào', L.map(p => [p.name, p.name + (p.active ? '' : ' (đã kết thúc)')]), b || '')}<p>${pjCount(a)} dòng dữ liệu (vị trí máy, giờ máy, điều chuyển, sửa chữa, kế hoạch bảo dưỡng, phiếu kho) đang ghi "<b>${esc(a)}</b>" sẽ đổi sang dự án được chọn. "${esc(a)}" chuyển sang Đã kết thúc. Việc này không tự hoàn tác.</p>`,
    async v => { if (!v.to) throw new Error('Chọn dự án để gộp vào'); const k = await q(sb.rpc('tb_merge_project', { p_from: a, p_to: v.to })); toast(`Đã gộp ${k} dòng vào ${v.to}`); await loadCore(); });
  $('#msave').textContent = 'Gộp';
}
function openPj(id) {
  const x = id ? S.pj.find(p => p.id === id) : { kind: 'du_an' };
  modal(id ? 'Sửa dự án' : 'Thêm dự án', `${fld('name', 'Tên dự án, công trường, kho *', x.name, 'text', 'required')}${sel('kind', 'Loại', Object.entries(PJK), x.kind)}${fld('note', 'Ghi chú', x.note === 'Lấy từ dữ liệu có sẵn' ? '' : x.note)}${id ? `<p class="note">Đổi tên thì mọi dữ liệu đang ghi tên cũ đổi theo tên mới. Nếu tên mới trùng một dự án khác, hãy dùng "Gộp vào…".</p>` : ''}`,
    async v => { const n = v.name.replace(/\s+/g, ' ').trim(); if (!n) throw new Error('Chưa nhập tên dự án');
      if (!id) { if (pjFind(n)) throw new Error(`Đã có "${pjFind(n).name}" trong danh mục`); await q(sb.from('tb_projects').insert({ name: n, active: true, kind: v.kind, note: v.note || null, company_id: F.co || null })); }
      else { const y = pjFind(n); if (y && y.id !== id) throw new Error(`Đã có "${y.name}". Dùng "Gộp vào…" để gộp hai dự án.`);
        await q(sb.from('tb_projects').update({ kind: v.kind, note: v.note || null }).eq('id', id)); if (n !== x.name) await q(sb.rpc('tb_merge_project', { p_from: x.name, p_to: n })); }
      await loadCore(); });
}
// áp dụng một lượt điều chuyển: đổi dự án/công trường của máy, giờ máy từ ngày chuyển tính cho nơi mới
async function applyTransfer(t) {
  const e = S.byId[t.equipment_id], o = { site: t.to_site }; if (t.operator) o.operator = t.operator;
  if (t.to_site && t.to_site !== e.site) { o.kd_wait = false; o.bh_wait = false; } // sang dự án mới: báo lại kiểm định, bảo hiểm như bình thường
  await q(sb.from('tb_hour_logs').update({ site: t.to_site }).eq('equipment_id', e.id).gte('log_date', t.move_date));
  await q(sb.from('tb_equipment').update(o).eq('id', e.id));
}
function openTransfer(eqId) {
  const sites = sitesAll(), pre = eqId ? [eqId] : [], by = {};
  S.eq.forEach(e => (by[e.site || 'Chưa ghi công trường'] ??= []).push(e));
  modal(eqId ? 'Điều chuyển ' + S.byId[eqId].code : 'Điều chuyển máy', `<div class="grid2">
    ${pjOn() ? pjSel('to_site', 'Chuyển đến dự án *', '', { req: true }) : `<label>Chuyển đến dự án * <span class="note">(chọn trong danh sách hoặc gõ tên dự án mới)</span><input name="to_site" id="mf-to_site" list="sites" required><datalist id="sites">${sites.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>`}${fld('move_date', 'Ngày chuyển', today(), 'date', 'required')}
    ${fld('operator', 'Người vận hành mới (để trống nếu giữ nguyên)', '')}</div>
    <p class="note">Chọn ngày trong tương lai để lưu thành <b>kế hoạch</b>; đến ngày, bấm "Đã chuyển" để xác nhận. Ngày hôm nay hoặc đã qua thì máy chuyển ngay, giờ máy từ ngày đó tính cho dự án mới.</p>
    <h3 style="margin:12px 0 4px">Chọn máy <span class="note" id="tr-n"></span></h3><div class="trpick">${Object.entries(by).sort().map(([st, L]) => `<fieldset><legend>${esc(st)} · ${L.length} máy</legend>${L.map(e => `<label class="chk"><input type="checkbox" class="trq" value="${e.id}" ${pre.includes(e.id) ? 'checked' : ''}> <b>${esc(e.code)}</b> ${esc(e.name)}</label>`).join('')}</fieldset>`).join('')}</div>
    <label>Ghi chú, lý do<textarea name="note" placeholder="VD: điều về gói thầu 5 thi công cọc khoan nhồi"></textarea></label>`,
    async v => { const ids = $$('#mf .trq:checked').map(x => x.value); if (!ids.length) throw new Error('Chưa chọn máy nào');
      const plan = v.move_date > today(); v.to_site = String(v.to_site || '').trim(); if (!v.to_site || v.to_site === '__new__') throw new Error('Chọn dự án chuyển đến'); if (pjOn()) { if (!pjFind(v.to_site)?.active) throw new Error(`"${v.to_site}" không có trong danh mục dự án đang hoạt động`); } else if (!siteList().includes(v.to_site)) await saveSites([...siteList(), v.to_site]);
      if (ids.some(id => nk(S.byId[id].site) === nk(v.to_site))) throw new Error('Có máy đang ở chính dự án này: ' + ids.filter(id => nk(S.byId[id].site) === nk(v.to_site)).map(id => S.byId[id].code).join(', '));
      for (const id of ids) { const e = S.byId[id], t = { equipment_id: id, move_date: v.move_date, from_site: e.site || null, to_site: v.to_site, meter: Math.round(info(e).cur), note: v.note || null, operator: v.operator || null, from_company: e.company_id || defCo(), to_company: e.company_id || defCo(), status: plan ? 'ke_hoach' : 'xong', done_at: plan ? null : new Date().toISOString() };
        await q(sb.from('tb_transfers').insert(t)); if (!plan) await applyTransfer(t); }
      toast(plan ? `Đã lập kế hoạch chuyển ${ids.length} máy` : `Đã chuyển ${ids.length} máy`); await loadCore(); }, true);
}
async function trDone(id) {
  const t = await q(sb.from('tb_transfers').select('*').eq('id', id).single()), e = S.byId[t.equipment_id];
  modal('Xác nhận đã chuyển ' + (e?.code || ''), `<p>${esc(t.from_site || '?')} → <b>${esc(t.to_site)}</b></p><div class="grid2">${fld('move_date', 'Ngày chuyển thực tế', t.move_date > today() ? today() : t.move_date, 'date', 'required')}${fld('meter', 'Giờ đồng hồ lúc chuyển', Math.round(info(e).cur), 'number')}</div>`,
    async v => { const u = { status: 'xong', move_date: v.move_date, meter: nn(v.meter), from_site: e.site || t.from_site, done_at: new Date().toISOString() };
      await q(sb.from('tb_transfers').update(u).eq('id', id)); await applyTransfer({ ...t, ...u }); await loadCore(); });
}

// ---------- trang điều chuyển ----------
VIEWS['dieu-chuyen'] = {
  async load() {
    F.tf ||= addD(today(), -365); F.tt ||= today();
    const L = await all('tb_transfers', '*', x => x.neq('status', 'ke_hoach').gte('move_date', F.tf).lte('move_date', F.tt).order('move_date', { ascending: false }));
    V = { his: L.filter(t => inCo(t.equipment_id)) };
  },
  draw() {
    const m = mgr() && !ro(), { his = [] } = V, plan = (S.trp || []).filter(t => inCo(t.equipment_id)), by = {};
    S.eq.forEach(e => (by[e.site || 'Chưa ghi công trường'] ??= []).push(e)); siteList().forEach(x => by[x] ??= []);
    const sites = Object.entries(by).sort((a, b) => b[1].length - a[1].length), done = his.filter(t => t.status === 'xong');
    const SC = { 'Hoạt động': 'grn', 'Chờ việc': 'mut', 'Đang sửa chữa': 'red', 'Đang bảo dưỡng': 'amb', 'Dừng sử dụng': 'mut' };
    const inSite = st => (S.trp || []).filter(t => t.to_site === st && inCo(t.equipment_id)).length;
    const route = t => `${esc(t.from_site || '—')} <span class="note">→</span> <b>${esc(t.to_site)}</b>`;
    return `<section class="hero"><h1>Điều chuyển máy giữa các dự án</h1>
      <div class="figs">${tile(sites.length, 'công trường, dự án')}${tile(S.eq.length, 'máy')}${tile(plan.length, 'máy sắp chuyển (kế hoạch)', plan.some(t => t.move_date < today()) ? 'f-red' : plan.length ? 'f-amb' : '')}${tile(done.length, 'lượt đã chuyển trong kỳ')}</div></section>
      ${m ? '<div class="bar"><button class="btn y" data-act="transfer">Điều chuyển máy</button><a class="btn ghost" href="#du-an">Quản lý danh mục dự án</a></div>' : ''}
      <h2>Máy đang ở đâu</h2><div class="sites">${sites.map(([st, L]) => `<div class="panel site"><div class="row"><b>${esc(st)}</b><span class="note">${L.length ? L.length + ' máy' : 'chưa có máy'}${inSite(st) ? ` · +${inSite(st)} sắp đến` : ''}${m && !L.length && !inSite(st) ? ` <button class="btn sm ghost" data-act="site-rm" data-k="${esc(st)}">Xóa</button>` : ''}</span></div>
        <div class="mchips">${L.map(e => `<a class="mchip" href="#tb-${encodeURIComponent(e.code)}" title="${esc(e.name + ' · ' + (e.status || ''))}"><i class="dot ${SC[e.status] || 'mut'}"></i>${esc(e.code)}<span class="mn"> - ${esc(e.name)}</span></a>`).join('')}</div></div>`).join('')}</div>
      <p class="note"><i class="dot grn"></i> Hoạt động <i class="dot red"></i> Đang sửa chữa <i class="dot mut"></i> Chờ việc, dừng</p>
      <h2>Kế hoạch điều chuyển</h2>${tbl('stack', ['Ngày dự kiến', 'Thiết bị', 'Từ → đến', 'Ghi chú', ''], plan.map(t => `<tr><td>${fd(t.move_date)}${t.move_date < today() ? ' ' + pill('red', 'Quá ngày') : ''}</td><td>${eqName(t.equipment_id)}</td><td>${route(t)}</td><td>${esc(t.note)}</td><td>${m ? `<button class="btn sm y" data-act="tr-done" data-id="${t.id}">Đã chuyển</button> <button class="btn sm ghost" data-act="tr-cancel" data-id="${t.id}">Hủy</button>` : ''}</td></tr>`))}
      <h2>Lịch sử điều chuyển</h2><div class="bar"><label>Từ ngày<input type="date" id="f-tf" data-f="tf" data-load value="${F.tf}"></label><label>Đến ngày<input type="date" id="f-tt" data-f="tt" data-load value="${F.tt}"></label></div>
      ${tbl('stack', ['Ngày', 'Thiết bị', 'Từ → đến', '#Đồng hồ', 'Ghi chú'], his.map(t => `<tr${t.status === 'huy' ? ' class="note"' : ''}><td>${fd(t.move_date)}${t.status === 'huy' ? ' (đã hủy)' : ''}</td><td>${eqName(t.equipment_id)}</td><td>${route(t)}</td><td class="n">${t.meter != null ? nf(t.meter) : ''}</td><td>${esc(t.note)}</td></tr>`))}`;
  }
};

// ---------- duyệt chi phí sửa chữa ----------
async function openApprove(id) {
  const r = await q(sb.from('tb_repairs').select('*, repair_items:tb_repair_items(*)').eq('id', id).single()), e = S.byId[r.equipment_id];
  modal('Duyệt chi phí sửa chữa', `<p><b>${esc(e?.code || '')} · ${esc(e?.name || '')}</b><br>${esc(r.title)} · ${fd(r.repair_date)}${r.workshop ? ' · ' + esc(r.workshop) : ''}${r.reported_by ? '<br><span class="note">Người ghi: ' + esc(r.reported_by) + '</span>' : ''}</p>
    ${tbl('', ['Phụ tùng, vật tư', '#SL', '#Đơn giá', '#Thành tiền'], [...(r.repair_items || []).map(i => `<tr><td>${esc(i.part_name)}${i.part_code ? ' <span class="note">' + esc(i.part_code) + '</span>' : ''}</td><td class="n">${nf(i.qty, 2)} ${esc(i.unit || '')}</td><td class="n">${vnd(i.unit_price)}</td><td class="n">${vnd(i.qty * i.unit_price)}</td></tr>`), `<tr><td>Nhân công</td><td></td><td></td><td class="n">${vnd(r.labor_cost)}</td></tr>`, `<tr><td><b>Tổng</b></td><td></td><td></td><td class="n"><b>${vnd(rTotal(r))}</b></td></tr>`])}
    <div class="grid2">${sel('approval', 'Quyết định', [['duyet', 'Duyệt'], ['tu_choi', 'Không duyệt, yêu cầu làm lại'], ['cho', 'Để sau']], r.approval === 'cho' ? 'duyet' : r.approval)}${fld('approve_note', 'Ý kiến', r.approve_note)}</div>`,
    async v => { await q(sb.from('tb_repairs').update({ approval: v.approval, approve_note: v.approve_note || null, approved_by: v.approval === 'cho' ? null : S.prof?.full_name || S.user.email, approved_at: v.approval === 'cho' ? null : new Date().toISOString() }).eq('id', id)); await loadCore(); }, true);
}
const APR = { cho: ['amb', 'Chờ duyệt'], duyet: ['ok', 'Đã duyệt'], tu_choi: ['red', 'Không duyệt'] };

// ---------- kho phụ tùng, vật tư ----------
VIEWS['kho'] = {
  async load() {
    const [p, ss, mv0, docs0] = await Promise.all([
      q(sb.from('tb_v_stock').select('*').order('name')),
      q(sb.from('tb_v_stock_site').select('*').order('site').order('name')).catch(() => null),
      q(sb.from('tb_stock_moves').select('*').order('move_date', { ascending: false }).order('created_at', { ascending: false }).limit(120)),
      q(sb.from('tb_stock_docs').select('*').order('doc_date', { ascending: false }).order('created_at', { ascending: false }).limit(60))
    ]);
    S.stkSite = ss;
    const pc = Object.fromEntries(p.map(x => [x.id, x.company_id]));
    V = { p, ss, mv: mv0.filter(x => coOk(pc[x.part_id])), docs: docs0.filter(d => coOk(d.company_id)) };
  },
  draw() {
    const m = mgr(), isSite = F.kmode !== 'all', hasSS = V.ss !== null;
    const P = (V.p || []).filter(x => coOk(x.company_id) && (!F.pc || x.category === F.pc) && (!F.pq || norm(x.code + x.name + x.fits + x.location).includes(norm(F.pq)))), low = P.filter(x => +x.min_qty > 0 && +x.on_hand <= +x.min_qty), byP = Object.fromEntries((V.p || []).map(x => [x.id, x]));
    const SSAll = (V.ss || []).filter(x => coOk(x.company_id));
    const ssSites = [...new Set(SSAll.map(x => x.site).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    const SS = SSAll.filter(x => (!F.ksite || nk(x.site) === nk(F.ksite)) && (!F.pc || x.category === F.pc) && (!F.pq || norm(x.code + x.name + x.site).includes(norm(F.pq))));
    const mainTable = isSite && hasSS
      ? `<div class="cards"><div class="card"><div class="note">Dự án có tồn vật tư</div><b>${nf(ssSites.length)}</b></div><div class="card"><div class="note">Dòng vật tư theo dự án</div><b>${nf(SS.length)}</b></div><div class="card"><div class="note">Tổng số lượng tồn</div><b>${nf(sum(SS, x => Math.max(0, +x.on_hand || 0)), 1)}</b></div>${m ? `<div class="card"><div class="note">Giá trị tồn theo dự án</div><b>${trd(sum(SS, x => Math.max(0, +x.on_hand || 0) * (+x.unit_price || 0)))}</b></div>` : ''}</div>
         <div class="bar"><label>Dự án<select id="f-ksite" data-f="ksite"><option value="">Tất cả dự án (${ssSites.length})</option>${ssSites.map(s => `<option value="${esc(s)}" ${nk(s) === nk(F.ksite) ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label><label>Loại<select id="f-pc" data-f="pc"><option value="">Tất cả</option>${CATS.map(c => `<option ${c === F.pc ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label>Tìm<input id="f-pq" data-f="pq" value="${esc(F.pq || '')}" placeholder="Mã, tên hàng, dự án…"></label></div>
         ${tbl('stack', ['Dự án', 'Mã', 'Tên hàng', 'Loại', '#Tổng nhập', '#Tổng xuất', '#Tồn dự án', 'Gần nhất', ''], SS.map(x => { const oh = +x.on_hand || 0; const lv = oh <= 0 ? 'red' : oh <= 2 ? 'amb' : 'ok';
           return `<tr><td><b>${esc(x.site || 'Chưa gán dự án')}</b></td><td>${esc(x.code)}</td><td><b>${esc(x.name)}</b>${m && +x.unit_price ? `<div class="note">${vnd(x.unit_price)}/${esc(x.unit)}</div>` : ''}</td><td>${esc(x.category)}</td><td class="n">${nf(x.in_qty, 1)}</td><td class="n">${nf(x.out_qty, 1)}</td><td class="n">${pill(lv, nf(oh, 1) + ' ' + (x.unit || ''))}</td><td>${fd(x.last_move)}</td><td><button class="btn sm ghost" data-act="move-in" data-id="${x.part_id}" data-site="${esc(x.site || '')}">Nhập</button> <button class="btn sm ghost" data-act="move-out" data-id="${x.part_id}" data-site="${esc(x.site || '')}">Xuất</button></td></tr>`; }))}`
      : `${isSite && !hasSS ? '<p class="pill amb">Kho theo dự án cần chạy file SQL <code>supabase/022_kho_du_an.sql</code> trên Supabase để tách Nhập–Xuất–Tồn từng dự án. Hiện đang hiển thị tồn tổng hợp toàn công ty.</p>' : ''}
         <div class="cards"><div class="card"><div class="note">Mã hàng</div><b>${nf(P.length)}</b></div><div class="card ${low.length ? 'amb' : 'ok'}"><div class="note">Dưới mức tối thiểu</div><b>${nf(low.length)}</b></div>${m ? `<div class="card"><div class="note">Giá trị tồn kho</div><b>${trd(sum(P, x => Math.max(0, x.on_hand) * x.unit_price))}</b></div>` : ''}</div>
         <div class="bar"><label>Loại<select id="f-pc" data-f="pc"><option value="">Tất cả</option>${CATS.map(c => `<option ${c === F.pc ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label>Tìm<input id="f-pq" data-f="pq" value="${esc(F.pq || '')}" placeholder="Mã, tên, máy dùng…"></label></div>
         ${tbl('stack', ['Mã', 'Tên hàng', 'Loại', 'Dùng cho máy', '#Tồn', '#Tối thiểu', 'Vị trí', 'Trạng thái', ''], P.map(x => { const lv = +x.min_qty > 0 && +x.on_hand <= +x.min_qty ? (+x.on_hand <= 0 ? 'red' : 'amb') : 'ok';
           return `<tr><td>${esc(x.code)}</td><td><b>${esc(x.name)}</b>${m && +x.unit_price ? `<div class="note">${vnd(x.unit_price)}/${esc(x.unit)}</div>` : ''}</td><td>${esc(x.category)}</td><td>${esc(x.fits)}</td><td class="n"><b>${nf(x.on_hand, 1)}</b> ${esc(x.unit)}</td><td class="n">${nf(x.min_qty, 1)}</td><td>${esc(x.location)}</td><td>${pill(lv, lv === 'ok' ? 'Đủ' : lv === 'red' ? 'Hết hàng' : 'Sắp hết')}</td>
             <td><button class="btn sm ghost" data-act="move-in" data-id="${x.id}">Nhập</button> <button class="btn sm ghost" data-act="move-out" data-id="${x.id}">Xuất</button>${m ? ` <button class="btn sm ghost" data-act="edit-part" data-id="${x.id}">Sửa</button>` : ''}</td></tr>`; }))}`;
    return `<h1 class="pad">Kho vật tư bảo dưỡng &amp; phụ tùng</h1>
      <div class="bar" style="justify-content:space-between;align-items:center">
        <div class="seg"><button type="button" class="${isSite ? 'on' : ''}" data-act="kho-mode" data-k="site">Tồn kho theo dự án</button><button type="button" class="${!isSite ? 'on' : ''}" data-act="kho-mode" data-k="all">Tổng hợp toàn công ty</button></div>
        <div class="bar" style="margin:0"><button class="btn y" data-act="sm-open">Nhập phụ tùng BD từ Excel, ảnh</button><button class="btn y" data-act="move-in">Phiếu nhập kho</button><button class="btn" data-act="move-out">Phiếu xuất kho</button>${m ? '<button class="btn ghost" data-act="add-part">Thêm mã hàng</button>' : ''}</div>
      </div>
      <p class="note">Khi nhập vật tư bảo dưỡng, chọn đúng <b>Dự án nhận hàng</b>. Khi khai báo bảo dưỡng C1/C2 cho máy, hệ thống tự đối chiếu định mức và tự xuất kho của dự án đó.</p>
      ${mainTable}
      <h2>Phiếu nhập, xuất, biên bản giao nhận</h2>
      ${tbl('stack', ['Ngày', 'Loại', 'Số phiếu', 'Bên giao, người nhận', 'Dự án', 'Hàng', 'Ảnh'], (V.docs || []).map(d => { const L = (V.mv || []).filter(x => x.doc_id === d.id);
        return `<tr><td>${fd(d.doc_date)}</td><td>${pill(d.kind === 'nhap' ? 'ok' : 'info', d.kind === 'nhap' ? 'Nhập' : 'Xuất')}</td><td>${esc(d.doc_no)}</td><td>${esc(d.partner)}</td><td>${esc(d.site)}</td><td>${L.map(x => { const it = byP[x.part_id] || {}; return `${esc(it.name || '')}: ${nf(Math.abs(x.qty), 1)} ${esc(it.unit || '')}`; }).join('<br>')}</td><td>${(d.files || []).length ? `<button class="btn sm ghost" data-act="doc-files" data-id="${d.id}">Xem ${d.files.length} ảnh</button>` : ''}${m ? ` <button class="btn sm del" data-act="del-doc" data-id="${d.id}">Xóa phiếu</button>` : ''}</td></tr>`; }))}
      <h2>Nhập, xuất gần đây</h2>
      ${tbl('stack', ['Ngày', 'Loại', 'Dự án', 'Hàng', '#Số lượng', 'Cho máy, người nhận', 'Ghi chú', ''], (V.mv || []).map(x => { const it = byP[x.part_id] || {};
        return `<tr><td>${fd(x.move_date)}</td><td>${pill(x.qty > 0 ? 'ok' : 'info', x.kind === 'kiem' ? 'Kiểm kê' : x.qty > 0 ? 'Nhập' : 'Xuất')}</td><td>${esc(x.site || '')}</td><td>${esc((it.code ? it.code + ' · ' : '') + (it.name || ''))}</td><td class="n">${x.qty > 0 ? '+' : ''}${nf(x.qty, 1)} ${esc(it.unit || '')}</td><td>${x.equipment_id ? eqName(x.equipment_id) : ''}${x.receiver ? `<div class="note">${esc(x.receiver)}</div>` : ''}</td><td>${esc(x.note)}</td><td>${m ? `<button class="btn sm del" data-act="del-row" data-t="tb_stock_moves" data-id="${x.id}">Xóa</button>` : ''}</td></tr>`; }))}`;
  }
};
function openPart(id) {
  const x = id ? (V.p || []).find(p => p.id === id) : { unit: 'cái', min_qty: 0 };
  modal(id ? 'Sửa mã hàng' : 'Thêm mã hàng', `<div class="grid2">${coSel(x.company_id)}${fld('code', 'Mã phụ tùng', x.code)}${fld('name', 'Tên hàng *', x.name, 'text', 'required')}${fld('unit', 'Đơn vị tính', x.unit)}${fld('min_qty', 'Tồn tối thiểu (báo sắp hết)', x.min_qty, 'number')}${fld('unit_price', 'Đơn giá (đ)', x.unit_price, 'number')}${fld('location', 'Vị trí trong kho', x.location)}</div>${sel('category', 'Loại', CATS, x.category || CATS[0])}${fld('fits', 'Dùng cho máy (VD: PC300-8, SV521)', x.fits)}<label>Ghi chú<textarea name="note">${esc(x.note)}</textarea></label>${id ? '<p><button type="button" class="btn sm del" data-act="del-part" data-id="' + id + '">Xóa mã hàng này</button></p>' : ''}`,
    async v => { const o = { code: v.code || null, name: v.name, unit: v.unit || 'cái', min_qty: nn(v.min_qty) || 0, unit_price: nn(v.unit_price) || 0, location: v.location || null, fits: v.fits || null, note: v.note || null, category: v.category || CATS[0], company_id: v.company_id || x.company_id || defCo() };
      if (id) await q(sb.from('tb_parts').update(o).eq('id', id)); else await q(sb.from('tb_parts').insert(o)); await loadCore(); });
}
// Tự nhận loại hàng theo tên (biên bản giao nhận dầu mỡ, vật tư, đồ dùng chung)
function guessCat(n) { const x = ' ' + String(n ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  const has = w => w.some(k => x.includes(' ' + k + ' '));
  if (has(['loc', 'ron', 'phot', 'bac dan', 'vong bi', 'xich', 'rang gau', 'mui khoan', 'banh rang', 'bom', 'xi lanh', 'ong tuy o', 'tuy o', 'day curoa', 'bugi', 'kim phun'])) return { cat: 'Phụ tùng', unit: 'cái' };
  if (has(['dau', 'mo', 'nhot', 'shell', 'castrol', 'plc', '15w40', '10w30', '15w 40', 'hd46', 'hd 46', 'hd68', 'hd 68', 'vg46', 'atf', 'grease', 'nuoc lam mat', 'coolant', 'adblue'])) return { cat: 'Dầu mỡ', unit: has(['mo', 'grease']) ? 'kg' : 'lít' };
  if (has(['gang tay', 'bao ho', 'mu', 'ung', 'ao phan quang', 'kinh', 'khau trang', 'co le', 'tuyp', 'mo let', 'bua', 'kim', 'tua vit', 'may mai', 'binh chua chay', 'bat', 'cuoc', 'xeng', 'thang', 'den pin', 'o dien', 'dung cu', 'ket', 'can', 'thung', 'xo'])) return { cat: 'Đồ dùng chung, dụng cụ', unit: has(['gang tay', 'ung']) ? 'đôi' : 'cái' };
  if (has(['gie', 'que han', 'bang keo', 'bulong', 'oc vit', 'son', 'xa phong', 'nuoc rua', 'day thep', 'cau chi', 'bong den', 'gas', 'oxy', 'dau rua'])) return { cat: 'Vật tư tiêu hao', unit: '' };
  return { cat: 'Phụ tùng', unit: '' }; }
const CATS = ['Phụ tùng', 'Dầu mỡ', 'Vật tư tiêu hao', 'Đồ dùng chung, dụng cụ'];
let DL = [];   // các dòng của phiếu kho đang nhập
async function openMove(dir, partId, eqId, sitePre) {
  const [P0, ss] = await Promise.all([q(sb.from('tb_v_stock').select('*').order('name')), q(sb.from('tb_v_stock_site').select('*')).catch(() => null)]);
  const P = P0.filter(x => coOk(x.company_id)), out = dir === 'out', m = mgr();
  if (ss !== null) S.stkSite = ss;
  if (out && !P.length) { toast('Kho chưa có hàng nào để xuất.'); return; }
  const pre = P.find(x => x.id === partId), defSite = sitePre || (eqId ? S.byId[eqId]?.site : '') || F.ksite || F.kpj || '';
  DL = [{ name: pre ? (pre.code ? pre.code + ' · ' : '') + pre.name : '', qty: '', eq: eqId || '' }];
  modal(out ? 'Phiếu xuất kho' : 'Phiếu nhập kho theo dự án', `<div class="grid2">${fld('doc_no', 'Số phiếu, số biên bản', '')}${fld('doc_date', 'Ngày', today(), 'date', `max="${today()}"`)}${fld('partner', out ? 'Người nhận' : 'Bên giao (nhà cung cấp, người giao)', '')}${pjOn() ? pjSel('site', 'Dự án, công trường *', defSite, { req: true }) : fld('site', 'Dự án, công trường *', defSite, 'text', 'required')}</div>
    <datalist id="parts">${P.map(x => `<option value="${esc((x.code ? x.code + ' · ' : '') + x.name)}">${esc(x.category || '')} · tồn ${nf(x.on_hand, 1)} ${esc(x.unit)}</option>`).join('')}</datalist>
    <div class="tw scroll"><table class="lines" id="dl"><thead><tr><th>Hàng${out ? '' : ' (chọn hoặc gõ tên mới)'}</th>${out ? '' : '<th>Loại</th><th>ĐVT</th>'}<th>Số lượng</th>${out ? '<th>Cho máy</th>' : m ? '<th>Đơn giá</th>' : ''}<th></th></tr></thead><tbody></tbody></table></div>
    <div class="row" style="justify-content:space-between"><button type="button" class="btn sm ghost" data-act="dl-add">Thêm dòng</button><span class="note" id="dl-sum"></span></div>
    <label>Ảnh biên bản, hóa đơn (chụp bằng điện thoại được)<input type="file" id="dl-files" accept="image/*,application/pdf" multiple></label>
    <label>Ghi chú<textarea name="note"></textarea></label>`,
    async v => {
      const site = String(v.site || '').trim();
      const key = x => norm(x), find = t => P.find(x => key((x.code ? x.code + ' · ' : '') + x.name) === key(t) || key(x.name) === key(t) || (x.code && key(x.code) === key(t)));
      const lines = DL.filter(l => String(l.name || '').trim() || l.qty);
      if (!lines.length) throw new Error('Phiếu chưa có dòng hàng nào');
      for (const l of lines) { if (!(+l.qty > 0)) throw new Error(`Dòng "${l.name || '?'}": số lượng phải lớn hơn 0`); l.part = find(l.name);
        if (!l.part && out) throw new Error(`Không tìm thấy "${l.name}" trong kho`);
        if (!l.part && !m) throw new Error(`"${l.name}" chưa có trong danh mục kho. Nhờ quản lý thêm mã hàng.`);
        if (out) { const sq = ss !== null && site ? siteOnHand(l.part.id, site, ss) : null, avail = sq != null ? sq : +l.part.on_hand;
          if (+l.qty > avail) throw new Error(`${l.part.name}: ${sq != null ? `tại dự án "${site}"` : 'trong kho'} chỉ còn ${nf(avail, 1)} ${l.part.unit}`); } }
      const fs = [...($('#dl-files')?.files || [])], files = [];
      for (const [i, f0] of fs.entries()) { $('#merr').textContent = `Đang tải ảnh ${i + 1}/${fs.length}…`; const f = await shrink(f0), ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin', path = `kho/${today()}-${Date.now()}-${i}.${ext}`;
        const { error } = await sb.storage.from('tb-files').upload(path, f, { contentType: f.type || 'application/octet-stream' }); if (error) throw error; files.push({ path, name: f0.name, mime: f.type }); }
      const doc = await q(sb.from('tb_stock_docs').insert({ company_id: defCo(), doc_no: v.doc_no || null, doc_date: v.doc_date || today(), kind: out ? 'xuat' : 'nhap', partner: v.partner || null, site: site || null, note: v.note || null, files }).select().single());
      for (const l of lines) {
        if (!l.part) { const nm = String(l.name).trim(), mm = nm.match(/^(\S+)\s·\s(.+)$/); l.part = await q(sb.from('tb_parts').insert({ company_id: defCo(), code: mm ? mm[1] : null, name: mm ? mm[2] : nm, unit: l.unit || 'cái', category: l.cat || CATS[0], unit_price: nn(l.price) || 0 }).select().single()); }
        await q(sb.from('tb_stock_moves').insert({ part_id: l.part.id, doc_id: doc.id, qty: out ? -l.qty : +l.qty, kind: out ? 'xuat' : 'nhap', move_date: doc.doc_date, equipment_id: out ? l.eq || null : null, unit_price: nn(l.price), receiver: out ? v.partner || null : null, note: v.note || null, ...(ss !== null ? { site: site || null } : {}) }));
        if (!out && m && nn(l.price)) await q(sb.from('tb_parts').update({ unit_price: +l.price }).eq('id', l.part.id));
      }
      if (site) F.kpj = site;
      await loadCore(); }, true);
  DLP = P; drawDL(out);
}
let DLP = [];
function drawDL(out = /xuất/.test($('#mf h2')?.textContent || '')) {
  const m = mgr();
  $('#dl tbody').innerHTML = DL.map((l, i) => `<tr><td><input list="parts" data-d2="${i}|name" value="${esc(l.name)}" placeholder="Mã hoặc tên hàng"></td>${out ? '' : `<td><select data-d2="${i}|cat">${CATS.map(c => `<option ${c === (l.cat || CATS[0]) ? 'selected' : ''}>${c}</option>`).join('')}</select></td><td><input data-d2="${i}|unit" value="${esc(l.unit || '')}" placeholder="cái"></td>`}<td><input type="number" step="any" min="0" data-d2="${i}|qty" value="${esc(l.qty)}"></td>${out ? `<td><select data-d2="${i}|eq"><option value="">Không gắn máy</option>${S.eq.map(e => `<option value="${e.id}" ${e.id === l.eq ? 'selected' : ''}>${esc(e.code)}</option>`).join('')}</select></td>` : m ? `<td><input type="number" step="any" data-d2="${i}|price" value="${esc(l.price || '')}"></td>` : ''}<td><button type="button" class="btn sm del" data-act="dl-rm" data-k="${i}" aria-label="Xóa dòng">×</button></td></tr>`).join('');
  $('#dl-sum').textContent = `${DL.length} dòng` + (m && !out ? ` · tổng ${vnd(sum(DL, l => (+l.qty || 0) * (+l.price || 0)))}` : '');
}

// ---------- nhập phụ tùng bảo dưỡng thông minh: chọn dự án, tải Excel hoặc ảnh phiếu, soát bảng rồi lưu thành phiếu nhập kho ----------
let SM = [], SMF = null, SMP = [];
const SMH = { eq: ['mathietbi', 'mamay', 'matb', 'mamaymoc', 'sohieumay', 'mamaythietbi', 'matbi'], name: ['tenvattu', 'tenphutung', 'tenhang', 'tenloc', 'tenvattuphutung', 'tenvt', 'vattu', 'phutung', 'noidung', 'diengiai', 'tenhanghoa'], code: ['maphutung', 'mahang', 'mavattu', 'mavt', 'partno', 'partnumber', 'maloc', 'mahanghoa', 'ma', 'code'], equiv: ['tuongduong', 'matuongduong'], unit: ['dvt', 'donvi', 'donvitinh', 'dv'], xin: ['slxinnhapdotnay', 'slxinnhap', 'soluongxinnhap'], need: ['slcanchodotnay', 'slcan', 'soluongcan'], qty: ['soluong', 'sl', 'slnhap', 'soluongnhap', 'slthucnhap', 'thucnhap'], price: ['dongia', 'gia', 'dongiavnd'], site: ['duan', 'congtrinh', 'congtruong', 'tenduan'], note: ['ghichu'] };
const smCode = t => (String(t || '').match(/\b([A-Z]{1,4}-?\d{4,}[A-Z0-9-]*)\b/) || [])[1] || '';
function smPart(l) { const c = nk(l.code), n = nk(l.name); return SMP.find(p => c && p.code && nk(p.code) === c) || SMP.find(p => n && nk(p.name) === n) || (l.code ? null : SMP.find(p => p.code && smCode(l.name) && nk(p.code) === nk(smCode(l.name)))); }
function smEq(v) { const t = String(v ?? '').trim(); if (!t) return null; return S.byCode[t] || S.eq.find(e => nk(e.code) === nk(t)) || null; }
// đọc bảng từ sheet Excel: tìm dòng tiêu đề, đọc xuống đến dòng trống đầu tiên, điền tiếp mã máy ở ô gộp
function smParse(rows) {
  const H = r => r.map(c => norm(c)); let hi = -1, col = {};
  for (let i = 0; i < Math.min(rows.length, 25); i++) { const h = H(rows[i]), c = {};
    for (const [k, keys] of Object.entries(SMH)) { const j = h.findIndex(x => x && keys.includes(x)); const j2 = j >= 0 ? j : h.findIndex(x => x && x.length > 3 && keys.some(kk => kk.length > 3 && x.startsWith(kk))); if (j2 >= 0) c[k] = j2; }
    if (c.name != null && (c.qty != null || c.xin != null || c.need != null)) { hi = i; col = c; break; } }
  if (hi < 0) return null;
  const out = []; let eq = '', site = '', seen = false;
  for (let i = hi + 1; i < rows.length; i++) { const r = rows[i] || [], g = k => col[k] == null ? '' : r[col[k]];
    if (r.every(c => c === '' || c == null)) { if (seen) break; continue; }
    if (col.eq != null && String(g('eq')).trim()) eq = String(g('eq')).trim(); if (col.site != null && String(g('site')).trim()) site = String(g('site')).trim();
    const name = String(g('name') || '').trim(); if (!name || /^c[aầ]n cho|^t[oổ]ng|^c[oộ]ng/i.test(name) || /^\d+$/.test(name) && !g('qty')) continue;
    const xin = xnum(g('xin')), need = xnum(g('need')), qn = xnum(g('qty')), qty = col.xin != null || col.need != null ? (xin ?? (col.xin != null && need != null && isOil({ unit: g('unit'), part_name: name }) ? need : col.xin == null ? need : null)) : qn;
    seen = true; if (!(qty > 0)) continue;
    const code = String(g('code') || '').trim() || String(g('equiv') || '').trim() || smCode(name), gc = guessCat(name);
    out.push({ eq, fsite: site, name, code, unit: String(g('unit') || '').trim() || gc.unit || 'cái', qty, price: xnum(g('price')) || '', cat: gc.cat });
  }
  return out;
}
async function smRead(f) {
  const say = t => { const el = $('#sm-msg'); if (el) el.innerHTML = t; };
  if (/\.(xlsx|xls|csv)$/i.test(f.name) || /sheet|excel|csv/.test(f.type)) {
    await xlsxLib(); const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); let L = [];
    for (const sn of wb.SheetNames) { const r = smParse(XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: true })); if (r?.length) L.push(...r); }
    if (!L.length) { say('<span class="err">Không tìm thấy bảng phụ tùng trong file. File cần có dòng tiêu đề với các cột như Mã thiết bị, Tên vật tư, Mã, ĐVT, Số lượng.</span>'); return; }
    SM = L; say(`Đã đọc ${L.length} dòng từ ${esc(f.name)}. Anh chị soát lại bảng dưới đây, sửa nếu cần, rồi bấm Lưu.`);
  } else {
    say('Đang đọc ảnh…');
    const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
    const { data, error } = await sb.functions.invoke('doc-read', { body: { kind: 'phu_tung', media_type: f.type || 'image/jpeg', data: b64, eq_codes: S.eq.map(e => e.code) } });
    if (error || !data?.rows) { say('<span class="note">Đọc ảnh tự động chưa bật trên máy chủ (cần chọn dịch vụ AI và khóa). Ảnh vẫn được lưu kèm phiếu; anh chị gõ các dòng vào bảng dưới, hoặc dùng file Excel.</span>'); if (!SM.length) SM = [{ eq: '', name: '', code: '', unit: '', qty: '', price: '' }]; drawSM(); return; }
    SM = data.rows.map(x => { const gc = guessCat(x.name); return { eq: String(x.equipment_code || '').trim(), name: String(x.name || '').trim(), code: String(x.part_code || '').trim() || smCode(x.name), unit: x.unit || gc.unit || 'cái', qty: +x.qty || '', price: +x.unit_price || '', cat: gc.cat }; }).filter(x => x.name);
    say(`Đã đọc ${SM.length} dòng từ ảnh. Ảnh đọc có thể sai, anh chị soát kỹ từng dòng với phiếu rồi mới bấm Lưu.`);
  }
  drawSM();
}
function smStat(l) {
  const site = $('#mf-site')?.value || '', e = smEq(l.eq), p = smPart(l), w = [];
  if (l.eq && !e) w.push(pill('red', 'Không có mã máy này'));
  if (e && site && e.site && nk(e.site) !== nk(site)) w.push(pill('amb', 'Máy đang ở ' + e.site));
  if (l.fsite && site && nk(l.fsite) !== nk(site)) w.push(pill('amb', 'File ghi dự án ' + l.fsite));
  w.push(p ? pill('ok', 'Có trong kho') : pill('info', mgr() ? 'Mã hàng mới' : 'Chưa có trong kho'));
  return w.join(' ');
}
function drawSM() {
  const tb = $('#sm tbody'); if (!tb) return; const m = mgr();
  tb.innerHTML = SM.map((l, i) => `<tr><td><input list="sm-eqs" data-sm="${i}|eq" value="${esc(l.eq)}" style="width:7em"></td><td><input data-sm="${i}|name" value="${esc(l.name)}" style="min-width:14em"></td><td><input data-sm="${i}|code" value="${esc(l.code)}" style="width:8em"></td><td><input data-sm="${i}|unit" value="${esc(l.unit)}" style="width:4em"></td><td><input type="number" step="any" min="0" data-sm="${i}|qty" value="${esc(l.qty)}" style="width:5em"></td>${m ? `<td><input type="number" step="any" min="0" data-sm="${i}|price" value="${esc(l.price)}" style="width:7em"></td>` : ''}<td id="sm-st-${i}">${smStat(l)}</td><td><button type="button" class="btn sm del" data-act="sm-rm" data-k="${i}" aria-label="Xóa dòng">×</button></td></tr>`).join('');
  const site = $('#mf-site')?.value || '', bad = SM.filter(l => { const e = smEq(l.eq); return e && site && e.site && nk(e.site) !== nk(site) || l.fsite && site && nk(l.fsite) !== nk(site); }).length;
  $('#sm-sum').textContent = `${SM.length} dòng · ${nf(sum(SM, l => +l.qty || 0), 1)} đơn vị` + (m ? ` · ${vnd(sum(SM, l => (+l.qty || 0) * (+l.price || 0)))}` : '');
  const ck = $('#sm-ok'); if (ck) { ck.closest('label').hidden = !bad; $('#sm-bad').textContent = bad; }
}
async function openSmart() {
  SM = []; SMF = null; SMP = (await q(sb.from('tb_parts').select('id, code, name, unit, unit_price, category, company_id'))).filter(x => coOk(x.company_id));
  const m = mgr();
  modal('Nhập phụ tùng bảo dưỡng từ Excel, ảnh', `<p class="note">Bước 1: chọn dự án nhận hàng. Bước 2: tải file Excel (đề nghị vật tư, phiếu giao hàng) hoặc ảnh phiếu, hóa đơn. Bước 3: soát bảng, sửa nếu cần, rồi bấm Lưu. Phiếu được lưu vào Kho phụ tùng, mỗi dòng gắn với máy.</p>
    <div class="grid2">${pjOn() ? pjSel('site', 'Dự án nhận hàng *', F.kpj || '', { req: true }) : fld('site', 'Dự án nhận hàng *', F.kpj || '', 'text', 'required')}${fld('doc_date', 'Ngày nhận', today(), 'date', `max="${today()}"`)}${fld('doc_no', 'Số phiếu, số biên bản', '')}${fld('partner', 'Bên giao (nhà cung cấp, kho tổng)', '')}</div>
    <label>File Excel hoặc ảnh phiếu<input type="file" id="sm-file" accept=".xlsx,.xls,.csv,image/*,application/pdf"></label><p id="sm-msg" class="note"></p>
    <datalist id="sm-eqs">${S.eq.map(e => `<option value="${esc(e.code)}">${esc(e.name)}${e.site ? ' · ' + esc(e.site) : ''}</option>`).join('')}</datalist>
    <div class="tw scroll"><table class="lines" id="sm"><thead><tr><th>Mã máy</th><th>Tên phụ tùng, lọc, dầu</th><th>Mã</th><th>ĐVT</th><th>Số lượng</th>${m ? '<th>Đơn giá</th>' : ''}<th>Kiểm tra</th><th></th></tr></thead><tbody></tbody></table></div>
    <div class="row" style="justify-content:space-between"><button type="button" class="btn sm ghost" data-act="sm-add">Thêm dòng</button><span class="note" id="sm-sum"></span></div>
    <label class="chk" hidden><input type="checkbox" id="sm-ok"> Tôi đã kiểm tra <b id="sm-bad"></b> dòng có máy hoặc dự án khác với dự án nhận hàng</label>
    <label>Ghi chú<textarea name="note"></textarea></label>`,
    async v => {
      const site = String(v.site || '').trim(); if (!site) throw new Error('Chọn dự án nhận hàng trước');
      if (pjOn() && !pjFind(site)?.active) throw new Error(`"${site}" không có trong danh mục dự án đang hoạt động`);
      const L = SM.filter(l => String(l.name || '').trim() || +l.qty); if (!L.length) throw new Error('Bảng chưa có dòng nào. Tải file hoặc bấm Thêm dòng.');
      for (const l of L) { if (!String(l.name || '').trim()) throw new Error('Có dòng chưa có tên phụ tùng'); if (!(+l.qty > 0)) throw new Error(`"${l.name}": số lượng phải lớn hơn 0`); if (l.eq && !smEq(l.eq)) throw new Error(`Mã máy "${l.eq}" không có trong danh sách thiết bị`); l.part = smPart(l); if (!l.part && !mgr()) throw new Error(`"${l.name}" chưa có trong danh mục kho. Nhờ Quản lý thêm mã hàng, hoặc Quản lý nhập phiếu này.`); }
      if (!$('#sm-ok').closest('label').hidden && !$('#sm-ok').checked) throw new Error('Có dòng máy hoặc dự án khác với dự án nhận hàng. Kiểm tra lại rồi đánh dấu ô xác nhận.');
      const files = []; if (SMF) { $('#merr').textContent = 'Đang lưu file gốc…'; const f = await shrink(SMF), ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin', path = `kho/${today()}-${Date.now()}-goc.${ext}`; const { error } = await sb.storage.from('tb-files').upload(path, f, { contentType: f.type || 'application/octet-stream' }); if (error) throw error; files.push({ path, name: SMF.name, mime: f.type }); }
      const doc = await q(sb.from('tb_stock_docs').insert({ company_id: defCo(), doc_no: v.doc_no || null, doc_date: v.doc_date || today(), kind: 'nhap', partner: v.partner || null, site, note: v.note || 'Nhập phụ tùng bảo dưỡng', files }).select().single());
      for (const l of L) {
        l.part ||= smPart(l);
        if (!l.part) { l.part = await q(sb.from('tb_parts').insert({ company_id: defCo(), code: l.code || null, name: l.name.trim(), unit: l.unit || 'cái', category: l.cat || guessCat(l.name).cat, unit_price: nn(l.price) || 0, fits: smEq(l.eq)?.model || null }).select().single()); SMP.push(l.part); }
        await q(sb.from('tb_stock_moves').insert({ part_id: l.part.id, doc_id: doc.id, qty: +l.qty, kind: 'nhap', move_date: doc.doc_date, equipment_id: smEq(l.eq)?.id || null, unit_price: nn(l.price), note: 'Phụ tùng BD ' + site, ...(S.stkSite !== null ? { site } : {}) }));
      }
      F.kpj = site; toast(`Đã lưu phiếu nhập ${L.length} dòng cho ${site}`); await loadCore(); }, true);
  drawSM();
}

// kiểm định / bảo hiểm hết hạn nhưng chưa cần mua: tick 'Mua khi có dự án mới' thì không báo ở dashboard nữa; nhập giấy mới thì tự bỏ tick
const waitBox = (e, k, x) => mgr() && !ro() && (x.lvl === 'red' || x.lvl === 'amb' || e[k + '_wait']) ? `<label class="chk note"><input type="checkbox" data-wait="${e.id}|${k}" ${e[k + '_wait'] ? 'checked' : ''}> Mua khi có dự án mới</label>` : '';
const certBtn = (e, k) => mgr() && !ro() ? `<div><button type="button" class="btn sm ghost" data-act="add-cert" data-id="${e.id}" data-k="${k}">${k === 'KD' ? 'Nhập kiểm định' : 'Nhập bảo hiểm'}</button></div>` : '';
VIEWS['giay-to'] = {
  async load() {
    const [ct, cfs] = await Promise.all([
      q(sb.from('tb_certificates').select('*').order('expiry_date', { ascending: false }).limit(1000)),
      q(sb.from('tb_files').select('*').eq('ref_table', 'tb_certificates').order('created_at', { ascending: false }).limit(1000)).catch(() => [])
    ]);
    const cFiles = {}; (cfs || []).forEach(x => x.ref_id && (cFiles[x.ref_id] ??= []).push(x));
    V = { ct, cFiles };
  },
  draw() {
    const L = filtEq().map(e => ({ e, f: info(e) }));
    const ct = (V.ct || []).filter(c => inCo(c.equipment_id) && (!F.eq || c.equipment_id === F.eq));
    const kdRed = L.filter(x => x.f.kd.lvl === 'red').length, kdAmb = L.filter(x => x.f.kd.lvl === 'amb').length;
    const bhRed = L.filter(x => x.f.bh.lvl === 'red').length, bhAmb = L.filter(x => x.f.bh.lvl === 'amb').length;
    return `<h1 class="pad">Kiểm định và bảo hiểm</h1>
      <div class="cards"><div class="card ${kdRed ? 'red' : 'ok'}"><div class="note">Kiểm định quá hạn / thiếu</div><b>${kdRed}</b></div><div class="card ${kdAmb ? 'amb' : ''}"><div class="note">Kiểm định sắp hết hạn</div><b>${kdAmb}</b></div><div class="card ${bhRed ? 'red' : 'ok'}"><div class="note">Bảo hiểm quá hạn / thiếu</div><b>${bhRed}</b></div><div class="card ${bhAmb ? 'amb' : ''}"><div class="note">Bảo hiểm sắp hết hạn</div><b>${bhAmb}</b></div></div>
      <div class="bar"><label>Nhóm<select id="f-g" data-f="g">${grpOpts(F.g)}</select></label><label>Tìm<input id="f-q" data-f="q" value="${esc(F.q)}"></label>${mgr() ? '<button class="btn y" data-act="add-cert" data-k="KD">Thêm kiểm định</button><button class="btn y" data-act="add-cert" data-k="BH">Thêm bảo hiểm</button>' : ''}</div>
      <div class="bar"><label>Ngày báo cáo<input type="date" data-f="kbd" value="${esc(F.kbd || today())}"></label><button class="btn" data-act="kdbh-xls">Xuất Excel báo cáo KĐ, BH</button><span class="note">2 sheet KIỂM ĐỊNH và BẢO HIỂM theo mẫu "Báo cáo thời hạn kiểm tra an toàn / bảo hiểm MMTB".</span></div>
      ${tbl('stack', ['Thiết bị', 'Dự án', 'Kiểm định', 'Bảo hiểm'], L.map(({ e, f }) => `<tr><td>${eqName(e.id)}</td><td>${esc(e.site || '')}</td><td>${pill(f.kd.wait ? 'info' : f.kd.lvl, certTxt(f.kd))}${e.kd_note ? `<div class="note">${esc(e.kd_note)}</div>` : ''}${waitBox(e, 'kd', f.kd)}${certBtn(e, 'KD')}</td><td>${pill(f.bh.wait ? 'info' : f.bh.lvl, certTxt(f.bh))}${e.bh_note ? `<div class="note">${esc(e.bh_note)}</div>` : ''}${waitBox(e, 'bh', f.bh)}${certBtn(e, 'BH')}</td></tr>`))}
      <h2>Lịch sử giấy tờ &amp; hồ sơ đính kèm</h2><div class="bar"><label>Thiết bị<select id="f-eq" data-f="eq">${eqOpts(F.eq)}</select></label></div>${certTable(ct, true, V.cFiles)}`;
  }
};

VIEWS['sua-chua'] = {
  async load() { V = { rp: await all('tb_repairs', '*, repair_items:tb_repair_items(*)', x => x.gte('repair_date', F.from).lte('repair_date', F.to).order('repair_date', { ascending: false })), from: F.from, to: F.to }; },
  draw() {
    const qq = norm(F.rq);
    const rp = (V.rp || []).filter(r => inCo(r.equipment_id) && (!F.eq || r.equipment_id === F.eq) && (!F.rs || (F.rs === 'open' ? r.status !== 'xong' : F.rs === 'appr' ? r.approval !== 'duyet' && rTotal(r) > 0 : r.status === F.rs)) && (!qq || norm(r.title + r.workshop + r.note + (r.repair_items || []).map(i => i.part_name + i.part_code).join()).includes(qq)));
    // lịch sử thay thế: từng phụ tùng, kèm khoảng giờ và ngày từ lần thay trước cùng máy, cùng phụ tùng
    const items = []; for (const r of [...(V.rp || [])].filter(r => inCo(r.equipment_id)).reverse()) for (const i of r.repair_items || []) items.push({ ...i, r });
    const lastBy = {}; for (const it of items) { const k = it.r.equipment_id + '|' + norm(it.part_name); const p = lastBy[k]; if (p) { it.dh = it.r.meter != null && p.r.meter != null ? it.r.meter - p.r.meter : null; it.dd = diff(p.r.repair_date, it.r.repair_date); } lastBy[k] = it; }
    const shown = items.filter(it => (!F.eq || it.r.equipment_id === F.eq) && (!qq || norm(it.part_name + it.part_code).includes(qq))).reverse().slice(0, 500);
    return `<h1 class="pad">Sửa chữa và chi phí</h1>
      <div class="bar"><label>Thiết bị<select id="f-eq" data-f="eq">${eqOpts(F.eq)}</select></label><label>Từ ngày<input type="date" id="f-from" data-f="from" data-load value="${F.from}"></label><label>Đến ngày<input type="date" id="f-to" data-f="to" data-load value="${F.to}"></label><label>Tìm nội dung, phụ tùng<input id="f-rq" data-f="rq" value="${esc(F.rq)}" placeholder="VD: bơm thủy lực"></label><label>Trạng thái<select id="f-rs" data-f="rs"><option value="">Tất cả</option><option value="open" ${F.rs === 'open' ? 'selected' : ''}>Chưa xong</option>${mgr() ? `<option value="appr" ${F.rs === 'appr' ? 'selected' : ''}>Chưa duyệt chi phí</option>` : ''}${Object.entries(RST).map(([k, v]) => `<option value="${k}" ${F.rs === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><button class="btn y" data-act="add-rep">Ghi sửa chữa</button></div>
      <div class="cards">${mgr() ? `<div class="card"><div class="note">Tổng chi phí</div><b>${vnd(sum(rp, rTotal))}</b></div><div class="card ${rp.some(r => r.approval === 'cho' && rTotal(r)) ? 'amb' : ''}"><div class="note">Chờ duyệt chi phí</div><b>${vnd(sum(rp.filter(r => r.approval === 'cho'), rTotal))}</b><span class="note">${rp.filter(r => r.approval === 'cho' && rTotal(r)).length} phiếu</span></div>` : ''}<div class="card"><div class="note">Chưa xong</div><b>${rp.filter(r => r.status !== 'xong').length}</b></div><div class="card"><div class="note">Số lần sửa chữa</div><b>${rp.length}</b></div><div class="card"><div class="note">Ngày dừng máy</div><b>${nf(sum(rp, r => r.down_days), 1)}</b></div></div>
      <h2>Danh sách sửa chữa</h2>${repTable(rp, true)}
      <h2>Tra cứu lịch sử thay thế phụ tùng</h2><p class="note">Mỗi dòng là một lần thay. Cột cuối cho biết máy đã chạy bao nhiêu giờ kể từ lần thay cùng phụ tùng trước đó.</p>
      ${tbl('stack', ['Ngày', 'Thiết bị', 'Phụ tùng, vật tư', '#SL', ...(mgr() ? ['#Thành tiền'] : []), '#Đồng hồ', 'Từ lần thay trước'], shown.map(it => `<tr><td>${fd(it.r.repair_date)}</td><td>${eqName(it.r.equipment_id)}</td><td>${esc(it.part_name)}${it.part_code ? `<div class="note">${esc(it.part_code)}</div>` : ''}</td><td class="n">${nf(it.qty, 2)} ${esc(it.unit || '')}</td>${mgr() ? `<td class="n">${vnd(it.qty * it.unit_price)}</td>` : ''}<td class="n">${it.r.meter != null ? nf(it.r.meter) : ''}</td><td>${it.dd != null ? (it.dh != null ? nf(it.dh) + ' giờ, ' : '') + it.dd + ' ngày' : '<span class="note">lần đầu</span>'}</td></tr>`))}`;
  }
};

// giờ định mức = 8 giờ/ngày × số ngày lịch trong kỳ (cách tính của công ty, giống BM04)
function effPlan(a, b) { const c = cfg(); return (diff(a, b) + 1) * (+c.std_hours || 8); }
// nhóm máy không tính hiệu suất sử dụng (máy phục vụ, chạy theo nhu cầu)
const NO_EFF = /^(máy bơm vữa|máy phát hàn|máy phát điện|trạm trộn|máy bơm|chi phí chung)$/i, noEff = e => NO_EFF.test(String(e.grp || '').trim()) || noTrack(e);
// trung bình hiệu suất, sẵn sàng: chỉ tính máy có nhập giờ trong kỳ và chưa dừng sử dụng
const effOk = r => r.grade !== '—' && r.e.status !== 'Dừng sử dụng', effAvg = (a, k) => { const w = a.filter(effOk); return w.length ? sum(w, r => r[k]) / w.length : null; };
function effRows(ef, a, b, list) {
  const c = cfg(), days = diff(a, b) + 1, plan = effPlan(a, b);
  return list.filter(e => !noEff(e)).map(e => { const x = ef?.[e.id] || {}; const H = +x.hours || 0, dL = +x.l_days || 0, dC = +x.c_days || 0, dH = +x.h_days || 0, dB = +x.b_days || 0, down = Math.min(days, Math.max(dH, +x.down_days || 0) + dB), R = +x.repair_cost || 0, M = +x.maint_cost || 0, L = +x.fuel || 0, Fc = L * c.fuel_price;
    const util = plan ? H / plan : 0, avail = (days - down) / days; const grade = !x.logged_days ? '—' : dC > 0 && dC >= dL && util < .45 ? 'Chờ việc' : util >= .7 && avail >= .9 ? 'Tốt' : util >= .45 && avail >= .8 ? 'Trung bình' : 'Kém';
    return { e, H, down, dL, dC, dH, dB, R, M, L, Fc, util, avail, cph: H ? (R + M + Fc) / H : null, lph: H && L ? L / H : null, grade, n: x.repair_count || 0, mtbf: x.repair_count ? H / x.repair_count : null, mttr: x.repair_count ? down / x.repair_count : null }; }).sort((a, b) => b.util - a.util);
}
VIEWS['hieu-qua'] = {
  async load() { const r = kmH(await q(sb.rpc('tb_efficiency', { p_from: F.ef, p_to: F.et }))); V = { ef: Object.fromEntries(r.map(x => [x.equipment_id, x])) }; },
  draw() {
    const c = cfg(), plan = effPlan(F.ef, F.et), rows = effRows(V.ef, F.ef, F.et, filtEq());
    const tH = sum(rows, r => r.H), tC = sum(rows, r => r.R + r.M + r.Fc), tL = sum(rows, r => r.L), au = effAvg(rows, 'util') ?? 0, nOk = rows.filter(effOk).length;
    const gc = { 'Tốt': 'ok', 'Trung bình': 'amb', 'Kém': 'red', 'Chờ việc': 'info', '—': 'na' };
    const pre = [['Tháng này', today().slice(0, 8) + '01', today()], ['Tháng trước', ymd(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)), ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 0))], ['90 ngày', addD(today(), -89), today()], ['Năm nay', today().slice(0, 4) + '-01-01', today()]];
    const av = effAvg(rows, 'avail') ?? 0, gcnt = g => rows.filter(r => r.grade === g).length;
    const grp = Object.entries(rows.reduce((g, r) => ((g[r.e.grp || 'Khác'] ??= []).push(r), g), {})).map(([g, a]) => ({ g, a, u: effAvg(a, 'util') ?? 0, nd: !a.some(effOk), c: sum(a, r => r.R + r.M + r.Fc), h: sum(a, r => r.H) })).sort((x, y) => y.u - x.u);
    const worst = rows.filter(r => r.grade !== '—').sort((a, b) => a.util - b.util).slice(0, 5);
    const KEYS = [{ c: '--s1', t: 'Sửa chữa' }, { c: '--s2', t: 'Bảo dưỡng' }, { c: '--s3', t: 'Nhiên liệu' }];
    DD = {};
    const gc2 = { 'Tốt': 'ok', 'Trung bình': 'amb', 'Kém': 'red', 'Chờ việc': 'info', '—': 'na' };
    const rlist = (t, L) => () => showDetail(t, tbl('stack', ['Thiết bị', '#Giờ chạy', '#Hiệu suất', '#Sẵn sàng', '#MTBF', ...(mgr() ? ['#Chi phí', '#Chi phí/giờ'] : []), 'Đánh giá'], L.map(r => `<tr><td>${eqCell(r.e)}</td><td class="n">${nf(r.H)}</td><td class="n">${pct(r.util)}</td><td class="n">${pct(r.avail)}</td><td class="n">${r.mtbf != null ? nf(r.mtbf) : '—'}</td>${mgr() ? `<td class="n">${trd(r.R + r.M + r.Fc)}</td><td class="n">${r.cph ? vnd(r.cph) : '—'}</td>` : ''}<td>${pill(gc2[r.grade], r.grade)}</td></tr>`)));
    return `<section class="hero"><div class="kicker">${fd(F.ef)} – ${fd(F.et)}</div><h1>Hiệu quả đội máy</h1>
      <div class="figs">${tile(nf(tH), 'giờ máy chạy', '', dd('h', rlist('Giờ chạy từng máy', [...rows].sort((a, b) => b.H - a.H))))}${tile(pct(au), `hiệu suất sử dụng TB · ${nOk}/${rows.length} máy có số liệu`, au < .45 ? 'f-red' : au < .7 ? 'f-amb' : '', dd('u', rlist('Hiệu suất từng máy (thấp đến cao)', [...rows].sort((a, b) => a.util - b.util))))}${tile(pct(av), 'sẵn sàng TB', av < .8 ? 'f-red' : av < .9 ? 'f-amb' : '', dd('a', rlist('Độ sẵn sàng từng máy (thấp đến cao)', [...rows].sort((a, b) => a.avail - b.avail))))}${mgr() ? tile(tH ? nf(tC / tH / 1000) + '<small>k</small>' : '—', 'đồng chi phí mỗi giờ máy', '', dd('c', rlist('Chi phí mỗi giờ máy (cao đến thấp)', [...rows].sort((a, b) => (b.cph || 0) - (a.cph || 0))))) : tile(tH && tL ? nf(tL / tH, 1) : '—', 'lít/giờ')}</div></section>
      <div class="bar">${pre.map(([n, a, b]) => `<button class="btn sm ${F.ef === a && F.et === b ? '' : 'ghost'}" data-act="preset" data-a="${a}" data-b="${b}">${n}</button>`).join('')}<label>Từ ngày<input type="date" id="f-ef" data-f="ef" data-load value="${F.ef}"></label><label>Đến ngày<input type="date" id="f-et" data-f="et" data-load value="${F.et}"></label><label>Nhóm<select id="f-g" data-f="g">${grpOpts(F.g)}</select></label>${mgr() ? `<button class="btn y" data-act="export" data-a="${F.ef}" data-b="${F.et}">Xuất báo cáo Excel cho BLĐ</button>` : ''}</div>
      <div class="dash">
        <div class="panel"><h3>Xếp loại máy</h3>${donut([['Tốt', '--grn'], ['Trung bình', '--amb'], ['Kém', '--red'], ['Chờ việc', '--blu'], ['—', '--mut']].map(([g, c]) => ({ t: g === '—' ? 'Chưa đủ dữ liệu' : g, v: gcnt(g), c, dd: dd('g-' + g, rlist('Máy xếp loại ' + (g === '—' ? 'chưa đủ dữ liệu' : g), rows.filter(r => r.grade === g))) })), String(rows.length), 'máy')}</div>
        <div class="panel"><h3>Hiệu suất theo nhóm <span class="note">· vạch là mức Tốt 70%</span></h3>${hbars(grp.map(x => ({ h: esc(x.g), v: x.u, max: 1, lvl: x.nd ? 'na' : x.u >= .7 ? 'ok' : x.u >= .45 ? 'amb' : 'red', lab: x.nd ? 'chưa có số liệu' : pct(x.u), tip: `${x.g}: ${x.a.length} máy, ${nf(x.h)} giờ`, dd: dd('gu-' + x.g, rlist(x.g, x.a)) })), .7)}</div>
        ${worst.length ? `<div class="panel"><h3>5 máy hiệu suất thấp nhất</h3>${hbars(worst.map(r => ({ h: eqLab(r.e), v: r.util, max: 1, lvl: r.util >= .7 ? 'ok' : r.util >= .45 ? 'amb' : 'red', lab: pct(r.util), tip: `${r.e.code}: ${nf(r.H)} giờ, sẵn sàng ${pct(r.avail)}` })), .7)}</div>` : ''}
        ${mgr() && grp.length ? `<div class="panel wide"><h3>Chi phí theo nhóm máy</h3>${hbarsStack(grp.map(x => ({ dd: dd('gc-' + x.g, rlist('Chi phí ' + x.g, [...x.a].sort((a, b) => (b.R + b.M + b.Fc) - (a.R + a.M + a.Fc)))), h: esc(x.g), parts: [sum(x.a, r => r.R), sum(x.a, r => r.M), sum(x.a, r => r.Fc)], lab: trd(x.c) + (x.h ? ' · ' + nf(x.c / x.h / 1000) + 'k/giờ' : '') })), KEYS)}</div>` : ''}
      </div>
      <h2>Chi tiết từng máy</h2>
      <details class="more"><summary>Cách tính các chỉ số</summary><p class="note">Không tính hiệu suất cho máy bơm vữa, máy phát hàn, máy phát điện, trạm trộn, máy bơm. Xe theo dõi bằng km quy đổi 1.500 km = 250 giờ (6 km = 1 giờ). Nhiên liệu chỉ tính dầu diesel. Chi phí bảo dưỡng gồm dầu động cơ, lọc động cơ, lọc nhiên liệu kỳ C1/C2 và các khoản dầu, lọc ghi chung; dầu thủy lực, lọc thủy lực, lọc gió, dầu hộp số, mỡ… thay ngoài C1/C2 tính vào sửa chữa. Hiệu suất sử dụng = giờ chạy / giờ kế hoạch (${nf(c.std_hours)} giờ × số ngày trong kỳ, tức ${nf(plan)} giờ/máy cho kỳ này). Sẵn sàng = (số ngày trong kỳ − ngày Sửa chữa − ngày Bảo dưỡng) / số ngày trong kỳ, lấy theo tình trạng thư ký chọn khi nhập giờ hằng ngày (Hoạt động, Chờ việc, Sửa chữa, Bảo dưỡng). Máy có số ngày Chờ việc nhiều hơn ngày Hoạt động và hiệu suất dưới 45% được xếp loại Chờ việc (do điều động, không phải do máy). Các máy khác: Tốt khi hiệu suất từ 70% và sẵn sàng từ 90%, Trung bình khi từ 45% và 80%, còn lại là Kém. MTBF = giờ chạy trung bình giữa hai lần sửa chữa (càng cao càng tốt).</p></details>
      ${tbl('stack', ['Thiết bị', '#Giờ chạy', 'Hiệu suất sử dụng', '#Sẵn sàng', 'Ngày HĐ · chờ · SC · BD', '#MTBF (giờ)', '#Lít/giờ', ...(mgr() ? ['#Tổng chi phí', '#Chi phí/giờ'] : []), 'Đánh giá'], rows.map(r => `<tr><td style="white-space:nowrap"><a href="#tb-${encodeURIComponent(r.e.code)}"><b>${esc(r.e.code)}</b></a><div class="note" style="white-space:normal;min-width:140px">${esc(r.e.name)}</div></td><td class="n">${nf(r.H)}</td><td><span class="hbar"><i style="width:${Math.min(100, r.util * 100).toFixed(0)}px"></i>${pct(r.util)}</span></td><td class="n">${pct(r.avail)}</td><td style="white-space:nowrap">${r.grade === '—' ? '' : `${r.dL} · ${r.dC} · <span class="${r.dH ? 'tred' : ''}">${r.dH}</span> · ${r.dB}`}</td><td class="n">${r.mtbf != null ? nf(r.mtbf) : '<span class="note">không hỏng</span>'}</td><td class="n">${r.lph != null ? nf(r.lph, 1) : ''}${r.e.fuel_norm && r.lph ? `<div class="note">đm ${nf(r.e.fuel_norm, 1)}</div>` : ''}</td>${mgr() ? `<td class="n" title="Sửa chữa ${vnd(r.R)} · Bảo dưỡng ${vnd(r.M)} · Nhiên liệu ${vnd(r.Fc)}">${r.R + r.M + r.Fc ? trd(r.R + r.M + r.Fc) : '—'}</td><td class="n">${r.cph ? vnd(r.cph) : '—'}</td>` : ''}<td>${pill(gc[r.grade], r.grade)}</td></tr>`))}
      ${mgr() ? (() => {
        const y12Map = Object.fromEntries((S.y12 || []).map(x => [x.equipment_id, +x.repair_cost || 0]));
        const redLim = (+c.replace_pct || 30) / 100, warnLim = Math.min(0.15, redLim / 2);
        const fin = rows.map(r => {
          const w = worth(r.e), r12 = y12Map[r.e.id] || 0, ratio = w ? r12 / w.value : null;
          const overFuel = r.e.fuel_norm && r.lph && r.lph > +r.e.fuel_norm ? (r.L - r.H * +r.e.fuel_norm) * c.fuel_price : 0;
          const rev = r.H * (+r.e.rate_hour || 0), cost = r.R + r.M + r.Fc, net = rev ? rev - cost : null;
          return { r, w, r12, ratio, overFuel, rev, cost, net };
        }).filter(x => x.w || x.overFuel > 0 || x.rev > 0).sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1) || b.overFuel - a.overFuel);
        if (!fin.length) return '';
        return `<h2>Đánh giá hiệu quả tài chính &amp; máy không hiệu quả</h2>
          <p class="note">Theo Nghị định 186/2025/NĐ-CP và thông lệ quản lý thiết bị: chi phí sửa chữa 12 tháng vượt <b>${pct(warnLim)}</b> nguyên giá cần theo dõi chặt (vàng), vượt <b>${pct(redLim)}</b> nguyên giá là không hiệu quả, cần cân nhắc đại tu hoặc thanh lý (đỏ). Vượt định mức nhiên liệu và chênh lệch ca máy nội bộ tính trong kỳ ${fd(F.ef)} – ${fd(F.et)}.</p>
          ${tbl('stack scroll', ['Thiết bị', '#Nguyên giá', '#SC 12 tháng', '#Tỷ lệ SC/NG', '#Vượt đ/m NL (kỳ)', '#Ca máy nội bộ', '#Chi phí trực tiếp', '#Hiệu quả (lãi/lỗ)', 'Khuyến nghị'], fin.map(x => {
            const lv = x.ratio == null ? 'na' : x.ratio > redLim ? 'red' : x.ratio > warnLim ? 'amb' : 'ok';
            const rec = x.ratio == null ? 'Chưa nhập nguyên giá' : x.ratio > redLim ? 'Không hiệu quả · xem xét thanh lý' : x.ratio > warnLim ? 'Chi phí cao · theo dõi chặt' : 'Hiệu quả';
            return `<tr><td>${eqCell(x.r.e)}</td><td class="n">${x.w ? trd(x.w.value) : '—'}</td><td class="n">${x.r12 ? trd(x.r12) : '—'}</td><td class="n">${x.ratio != null ? pill(lv, pct(x.ratio)) : '—'}</td><td class="n">${x.overFuel > 0 ? `<span class="tred">${vnd(x.overFuel)}</span>` : '—'}</td><td class="n">${x.rev ? trd(x.rev) : '<span class="note">chưa đặt giá</span>'}</td><td class="n">${x.cost ? trd(x.cost) : '—'}</td><td class="n">${x.net != null ? `<b class="${x.net < 0 ? 'tred' : ''}">${x.net >= 0 ? '+' : ''}${trd(x.net)}</b>` : '—'}</td><td>${pill(lv, rec)}</td></tr>`;
          }))}`;
      })() : ''}
      <details class="more"><summary>Bảng số liệu theo nhóm máy</summary>
      ${tbl('stack', ['Nhóm', '#Số máy', '#Giờ chạy', '#Hiệu suất TB', '#Lít/giờ', ...(mgr() ? ['#Chi phí', '#Chi phí/giờ'] : [])], Object.entries(rows.reduce((g, r) => ((g[r.e.grp || 'Khác'] ??= []).push(r), g), {})).map(([g, a]) => { const h = sum(a, r => r.H), cc = sum(a, r => r.R + r.M + r.Fc), l = sum(a, r => r.L); return `<tr><td>${esc(g)}</td><td class="n">${a.length}</td><td class="n">${nf(h)}</td><td class="n">${a.some(effOk) ? pct(effAvg(a, 'util')) : '—'}</td><td class="n">${h && l ? nf(l / h, 1) : ''}</td>${mgr() ? `<td class="n">${vnd(cc)}</td><td class="n">${h ? vnd(cc / h) : ''}</td>` : ''}</tr>`; }))}</details>`;
  }
};

// ---------- chi phí theo công trình ----------
VIEWS['cong-trinh'] = {
  async load() {
    const a = F.ef, b = F.et;
    const [logs, rp, mt] = await Promise.all([
      all('tb_hour_logs', 'equipment_id,log_date,meter,fuel,site', x => x.gte('log_date', addD(a, -60)).lte('log_date', b).order('log_date')),
      all('tb_repairs', 'equipment_id,repair_date,labor_cost,approval,site,repair_items:tb_repair_items(qty,unit_price)', x => x.gte('repair_date', a).lte('repair_date', b)),
      all('tb_maintenance', 'equipment_id,done_date,cost,cost_sc', x => x.gte('done_date', a).lte('done_date', b))]);
    V = { logs, rp, mt, a, b };
  },
  draw() {
    if (!mgr()) return '<p class="pad">Chỉ quản lý xem được trang này.</p>';
    const c = cfg(), { logs = [], rp = [], mt = [], a, b } = V, by = {}, E = {};
    logs.filter(l => inCo(l.equipment_id)).forEach(l => (E[l.equipment_id] ??= []).push(l));
    const cell = (site, eid) => { const k = site || 'Chưa ghi công trường', x = by[k] ??= { site: k, eq: {}, H: 0, L: 0, R: 0, M: 0, I: 0 }; return [x, x.eq[eid] ??= { H: 0, L: 0, R: 0, M: 0, I: 0 }]; };
    const siteAt = (eid, d) => { const a2 = E[eid] || []; let s = null; for (const l of a2) { if (l.log_date > d) break; s = l.site; } return s ?? S.byId[eid]?.site; };
    for (const [eid, a2] of Object.entries(E)) { const e = S.byId[eid]; if (!e) continue; let prev = null;
      for (const l of a2) { if (l.log_date >= a) { const [x, y] = cell(l.site, eid); const h = prev != null && l.meter != null && l.meter >= prev && l.meter - prev <= 24 * 31 ? l.meter - prev : 0;
          const L = +l.fuel || 0; x.H += h; y.H += h; x.L += L; y.L += L; const i = h * (+e.rate_hour || 0); x.I += i; y.I += i; }
        if (l.meter != null) prev = +l.meter; } }
    rp.filter(r => inCo(r.equipment_id)).forEach(r => { const [x, y] = cell(r.site || siteAt(r.equipment_id, r.repair_date), r.equipment_id), v = rTotal(r); x.R += v; y.R += v; });
    mt.filter(m => inCo(m.equipment_id)).forEach(m => { const [x, y] = cell(siteAt(m.equipment_id, m.done_date), m.equipment_id), v = mCostBD(m), w = mCostSC(m); x.M += v; y.M += v; x.R += w; y.R += w; });
    const fp = c.fuel_price, rows = Object.values(by).sort((p, q2) => (q2.R + q2.M + q2.L * fp) - (p.R + p.M + p.L * fp));
    const tot = k => sum(rows, x => x[k]);
    const pre = [['Tháng này', today().slice(0, 8) + '01', today()], ['Tháng trước', ymd(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)), ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 0))], ['Quý này', ymd(new Date(new Date().getFullYear(), Math.floor(new Date().getMonth() / 3) * 3, 1)), today()], ['Năm nay', today().slice(0, 4) + '-01-01', today()]];
    return `<section class="hero"><h1>Chi phí máy theo công trình</h1><p>Từ ${fd(a)} đến ${fd(b)}. Giờ máy và nhiên liệu tính theo công trường máy đang đứng mỗi ngày; sửa chữa, bảo dưỡng tính cho công trường máy đứng vào ngày phát sinh. Tiền ca máy nội bộ = giờ máy × đơn giá giờ máy đặt trong thông tin từng máy.</p>
      <div class="figs"><div><b>${rows.length}</b><span>công trường</span></div><div><b>${nf(tot('H'))}</b><span>giờ máy</span></div><div><b>${trd(tot('R') + tot('M') + tot('L') * fp)}</b><span>chi phí trực tiếp</span></div><div><b>${trd(tot('I'))}</b><span>tiền ca máy nội bộ</span></div></div></section>
      ${rows.length ? (() => { const top = rows.slice(0, 12), rest = rows.slice(12), cs = [...top.filter(x => x.R + x.M + x.L * fp > 0).map(x => ({ t: x.site, parts: [x.R, x.M, x.L * fp] })), ...(rest.length ? [{ t: `Khác (${rest.length} nơi)`, parts: [sum(rest, x => x.R), sum(rest, x => x.M), sum(rest, x => x.L * fp)] }] : [])];
        return `<div class="panel"><h3>Chi phí trực tiếp theo công trình <span class="note">· sửa chữa, bảo dưỡng, nhiên liệu</span></h3>${stackCols(cs, [{ c: '--s1', t: 'Sửa chữa' }, { c: '--s2', t: 'Bảo dưỡng' }, { c: '--s3', t: 'Nhiên liệu' }], trd, 'ctcols')}</div>`; })() : ''}
      <div class="bar">${pre.map(([n, x, y]) => `<button class="btn sm ${F.ef === x && F.et === y ? '' : 'ghost'}" data-act="preset" data-a="${x}" data-b="${y}">${n}</button>`).join('')}<label>Từ ngày<input type="date" id="f-ef" data-f="ef" data-load value="${F.ef}"></label><label>Đến ngày<input type="date" id="f-et" data-f="et" data-load value="${F.et}"></label></div>
      ${tbl('stack', ['Công trường', '#Số máy', '#Giờ máy', '#Nhiên liệu (lít)', '#Tiền nhiên liệu', '#Sửa chữa', '#Bảo dưỡng', '#Chi phí trực tiếp', '#Chi phí/giờ', '#Ca máy nội bộ'], rows.map(x => { const d = x.R + x.M + x.L * fp; return `<tr><td><b>${esc(x.site)}</b><details><summary>Từng máy</summary><ul>${Object.entries(x.eq).map(([eid, y]) => `<li>${eqName(eid)}: ${nf(y.H)} giờ, ${nf(y.L)} lít, sửa chữa ${trd(y.R)}, bảo dưỡng ${trd(y.M)}${y.I ? ', ca máy ' + trd(y.I) : ''}</li>`).join('')}</ul></details></td><td class="n">${Object.keys(x.eq).length}</td><td class="n">${nf(x.H)}</td><td class="n">${nf(x.L)}</td><td class="n">${vnd(x.L * fp)}</td><td class="n">${vnd(x.R)}</td><td class="n">${vnd(x.M)}</td><td class="n"><b>${vnd(d)}</b></td><td class="n">${x.H ? vnd(d / x.H) : ''}</td><td class="n">${x.I ? vnd(x.I) : '<span class="note">chưa đặt đơn giá</span>'}</td></tr>`; }))}
      <p class="note">Để có tiền ca máy nội bộ, nhập "Đơn giá giờ máy nội bộ" trong Sửa thông tin máy. Khi chuyển máy sang công trường khác, dùng nút Điều chuyển trong hồ sơ máy để giờ máy tính đúng công trình.</p>`;
  }
};

function label(e) {
  const qr = qrcode(0, 'M'); qr.addData(BASE + '#tb-' + encodeURIComponent(e.code)); qr.make();
  return `<div class="label"><div class="stripe"></div>${qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}<b>${esc(e.code)}</b><div>${esc(e.name)}</div><div class="note" style="color:#444">Quét để xem hồ sơ, nhập giờ, báo sửa chữa</div></div>`;
}
VIEWS['tem-qr'] = {
  draw() { const L = filtEq(); return `<h1 class="pad no-print">Tem QR</h1><div class="bar"><label>Nhóm<select id="f-g" data-f="g">${grpOpts(F.g)}</select></label><label>Tìm<input id="f-q" data-f="q" value="${esc(F.q)}"></label><button class="btn y" data-act="print">In tem</button></div><p class="note no-print">Quét tem bằng camera điện thoại sẽ mở hồ sơ máy. Lần đầu người quét cần đăng nhập. Nên in trên giấy decal chống nước và dán ở cabin.</p><div class="labels">${L.map(label).join('')}</div>`; }
};

// ---------- Excel ----------
const XS = {
  ThietBi: [['code', 'Mã TB'], ['name', 'Tên thiết bị'], ['grp', 'Nhóm'], ['brand', 'Hãng'], ['model', 'Model'], ['serial', 'Số serial'], ['year', 'Năm SX'], ['site', 'Dự án, công trường'], ['operator', 'Người vận hành'], ['status', 'Trạng thái'], ['meter0', 'Giờ đồng hồ hiện tại'], ['pm0', 'Giờ BD gần nhất'], ['pm_interval', 'Chu kỳ BD (giờ)'], ['need_kd', 'Cần kiểm định (C/K)'], ['need_bh', 'Cần bảo hiểm (C/K)'], ['fuel_norm', 'Định mức nhiên liệu (lít/giờ)'], ['value', 'Nguyên giá (đ)'], ['buy_date', 'Ngày đưa vào sử dụng'], ['life_years', 'Thời gian khấu hao (năm)'], ['rate_hour', 'Đơn giá giờ máy nội bộ (đ/giờ)'], ['note', 'Ghi chú']],
  DinhMucBD: [['code', 'Áp dụng cho (Model hoặc Mã TB)'], ['n_eq', 'Số máy áp dụng'], ['part_code', 'Mã vật tư'], ['part_name', 'Tên vật tư'], ['equiv', 'Mã tương đương'], ['unit', 'ĐVT'], ['qty', 'Số lượng một lần thay'], ['levels', 'Thay ở']],
  GioHoatDong: [['code', 'Mã TB'], ['log_date', 'Ngày'], ['meter', 'Đồng hồ giờ'], ['state', 'Tình trạng (L/C/H/B)'], ['fuel', 'Nhiên liệu (lít)'], ['note', 'Ghi chú']],
  BaoDuong: [['code', 'Mã TB'], ['done_date', 'Ngày'], ['meter', 'Đồng hồ giờ'], ['level', 'Cấp BD (C1/C2)'], ['items', 'Nội dung'], ['cost', 'Chi phí'], ['done_by', 'Người thực hiện']],
  KiemDinh_BaoHiem: [['code', 'Mã TB'], ['kind', 'Loại (KD/BH)'], ['number', 'Số giấy'], ['issuer', 'Đơn vị cấp'], ['issue_date', 'Ngày cấp'], ['expiry_date', 'Ngày hết hạn'], ['cost', 'Chi phí']],
  Chi_tiet_sc: [['repair_date', 'Ngày'], ['month', 'Tháng'], ['year', 'Năm'], ['code', 'Mã TB'], ['eq_name', 'Tên thiết bị'], ['part_name', 'Nội dung'], ['unit', 'Đơn vị'], ['qty', 'KL'], ['unit_price', 'Đơn giá'], ['amount', 'Thành tiền'], ['vat', 'Thuế VAT'], ['total', 'Tổng cộng'], ['pay_type', 'Loại TT'], ['workshop', 'NCC'], ['site', 'Dự án'], ['reimburse_date', 'Ngày hoàn ứng']],
  NhapXuatKho: [['code', 'Số phiếu'], ['doc_date', 'Ngày'], ['kind', 'Loại (N/X)'], ['partner', 'Bên giao, người nhận'], ['site', 'Công trường'], ['part_code', 'Mã hàng'], ['part_name', 'Tên hàng'], ['category', 'Loại hàng'], ['unit', 'ĐVT'], ['qty', 'Số lượng'], ['unit_price', 'Đơn giá'], ['eq', 'Mã TB nhận (khi xuất)'], ['note', 'Ghi chú']],
};
// file mẫu bản đầu ngày 31/12/2026 có thêm hai sheet này, vẫn đọc được
const XS_V5 = {
  DuAn: [['code', 'Tên dự án, công trường'], ['note', 'Ghi chú']],
  VatTuBD: [['code', 'Mã vật tư'], ['part_name', 'Tên vật tư'], ['equiv', 'Mã tương đương'], ['unit', 'ĐVT'], ['category', 'Loại hàng'], ['levels', 'Thay ở'], ['unit_price', 'Đơn giá'], ['note', 'Ghi chú']],
};
// DinhMucBD trong file mẫu: mỗi model (hoặc máy) một dòng, mỗi loại dầu, lọc hai cột. Tên, ĐVT, cấp C1/C2 suy ra từ cột nên không phải điền
const KM = [['dc', 'Dầu động cơ', 'C1,C2', 1], ['ln', 'Lọc nhớt', 'C2'], ['nt', 'Lọc nhiên liệu thô', 'C2'], ['ni', 'Lọc nhiên liệu tinh', 'C2'], ['tn', 'Lọc tách nước', 'C2'], ['gn', 'Lọc gió ngoài', 'KCN'], ['gt', 'Lọc gió trong', 'KCN'], ['th', 'Lọc thủy lực hồi', 'KCN'], ['tu', 'Lọc thủy lực hút', 'KCN'], ['dk', 'Lọc dầu điều khiển', 'KCN'], ['tl', 'Dầu thủy lực', 'KCN', 1]];
const KM_COLS = [['code', 'Áp dụng cho (Model hoặc Mã TB)'], ['n_eq', 'Số máy áp dụng'], ...KM.flatMap(([k, n, , oil]) => [[k, `${n}: ${oil ? 'loại' : 'mã'}`], [k + '_q', `${n}: ${oil ? 'số lít' : 'số cái'}`]])];
// file mẫu: giờ và lần bảo dưỡng gần nhất khai ngay ở ThietBi, nên không có sheet GioHoatDong, BaoDuong (nhập hằng ngày làm trên web);
// bỏ cột Loại hàng (web tự nhận theo tên). File xuất vẫn đủ sheet, đủ cột và nhập lại được
const TB_COLS = XS.ThietBi.flatMap(c => c[0] === 'pm0' ? [c, ['pm_date', 'Ngày BD gần nhất'], ['pm_cap', 'Cấp BD gần nhất (C1/C2)']] : [c]);
const TPL = { ThietBi: TB_COLS, DinhMucBD: KM_COLS, KiemDinh_BaoHiem: XS.KiemDinh_BaoHiem, Chi_tiet_sc: XS.Chi_tiet_sc, NhapXuatKho: XS.NhapXuatKho.filter(([k]) => k !== 'category') };
// giữ tương thích ngược khi upload file mẫu cũ có sheet SuaChua
const XS_SC_OLD = [['code', 'Mã TB'], ['repair_date', 'Ngày'], ['meter', 'Đồng hồ giờ'], ['title', 'Nội dung sửa chữa'], ['part_name', 'Phụ tùng, vật tư'], ['part_code', 'Mã phụ tùng'], ['qty', 'Số lượng'], ['unit', 'ĐVT'], ['unit_price', 'Đơn giá'], ['labor_cost', 'Nhân công'], ['workshop', 'Đơn vị sửa'], ['site', 'Công trường, dự án'], ['down_days', 'Số ngày dừng máy'], ['note', 'Ghi chú']];
const EX = {
  DinhMucBD: [
    ['VD-PC200-8', 1, '15W40', 24, 'VD-LN01 / VD-LN01B', 1, 'VD-NT01', 1, 'VD-NL01', 1, null, null, 'VD-LG01', 1, null, null, 'VD-TL01', 1, null, null, null, null, '46', 135],
    ['VD-CX01', 1, '15W40', 20, 'VD-LN02', 2, null, null, 'VD-NL02', 1],
  ],
  ThietBi: [
    ['VD-DX01', 'Máy đào bánh xích Komatsu PC200-8', 'Máy đào bánh xích', 'Komatsu', 'VD-PC200-8', 'K12345', 2018, 'VD Gói thầu 3', 'Nguyễn Văn A', 'Hoạt động', 12500, 12250, '15/12/2026', 'C1', 250, 'K', 'C', 18, 3200000000, '15/03/2018', 10, 950000, 'Dòng ví dụ, web tự bỏ qua'],
    ['VD-CX01', 'Cẩu bánh xích Kobelco 7055', 'Cẩu bánh xích', 'Kobelco', 'VD-7055', 'JC05-1234', 2019, 'VD Gói thầu 3', 'Trần Văn B', 'Hoạt động', 8400, 8250, '18/12/2026', 'C2', 250, 'C', 'C', 14, 5800000000, '20/06/2019', 12, 1450000, 'Dòng ví dụ, web tự bỏ qua'],
  ],
  KiemDinh_BaoHiem: [
    ['VD-CX01', 'KD', 'KD-2026-018', 'Trung tâm Kiểm định II', '10/01/2026', '10/01/2027', 4500000],
    ['VD-DX01', 'BH', 'BH-2026-001', 'Bảo hiểm PVI', '01/03/2026', '28/02/2027', 12000000],
  ],
  Chi_tiet_sc: [
    ['10/11/2026', 11, 2026, 'VD-DX01', 'Máy đào bánh xích Komatsu PC200-8', 'Bơm thủy lực chính', 'Cái', 1, 85000000, 85000000, 6800000, 91800000, 'TT', 'NCC Minh Khang', 'VD Gói thầu 3', '15/11/2026'],
    ['10/11/2026', 11, 2026, 'VD-DX01', 'Máy đào bánh xích Komatsu PC200-8', 'Gioăng phớt bơm', 'Bộ', 1, 2400000, 2400000, '', 2400000, 'Hoàn ứng', 'Cty Quốc Chỉnh', 'VD Gói thầu 3', '15/11/2026'],
    ['10/11/2026', 11, 2026, 'VD-DX01', 'Máy đào bánh xích Komatsu PC200-8', 'Dầu thủy lực HO46', 'Lít', 200, 65000, 13000000, 1040000, 14040000, 'TT', 'Cty Cao Hoàng Phát', 'VD Gói thầu 3', '15/11/2026'],
  ],
  NhapXuatKho: [
    ['VD-PN01', '05/12/2026', 'N', 'Cty Dầu nhớt ABC', 'VD Gói thầu 3', '', 'Dầu động cơ 15W40', 'lít', 209, 62000, '', 'Nhập tồn kho dự án VD Gói thầu 3'],
    ['VD-PN01', '05/12/2026', 'N', 'Cty Dầu nhớt ABC', 'VD Gói thầu 3', 'VD-LN01', 'Lọc nhớt VD-LN01', 'cái', 10, 420000, '', ''],
    ['VD-PX01', '15/12/2026', 'X', 'Nguyễn Văn A', 'VD Gói thầu 3', '', 'Dầu động cơ 15W40', 'lít', 24, '', 'VD-DX01', 'Xuất thay dầu BD C1'],
  ],
};
// mã của các dòng ví dụ trong file mẫu: đọc file thì tự bỏ qua, người dùng không phải xóa
const EX_CODE = new Set([...Object.entries(EX).flatMap(([n, rows]) => rows.map(r => r[TPL[n].findIndex(([k]) => k === 'code')])), 'VD Gói thầu 3', 'VD-LN01', 'VD-NL01', 'VD-LG01'].map(norm));
// cột "Thay ở" trong Excel <-> levels trong tb_pm_kits; để trống thì đoán theo tên vật tư
const LV_TXT = { 'C1,C2': 'C1 và C2', KCN: 'Khi cần' }, lvTxt = l => LV_TXT[l] || 'C2';
function lvOf(v, name) {
  const x = norm(v); if (/can|kcn/.test(x)) return 'KCN'; if (x.includes('c1')) return 'C1,C2'; if (x.includes('c2')) return 'C2';
  return isEngOil(name) ? 'C1,C2' : /lọc.*(nhớt|nhiên liệu|tách nước|động cơ)/i.test(name) ? 'C2' : 'KCN';
}
// một dòng DinhMucBD (mỗi loại hai cột) -> các dòng vật tư. Dầu gõ "15W40", "46" hoặc tên đầy đủ; lọc gõ mã, mã tương đương cách nhau bằng " / "
function kmRows(r, partsWeb, warn) {
  const out = [];
  for (const [k, slot, levels, oil] of KM) {
    const v = String(r[k] ?? '').trim(), q0 = String(r[k + '_q'] ?? '').trim(), qty = q0 === '' && v && !oil ? 1 : xnum(q0);
    if (!v && q0 === '') continue;
    if (!(qty > 0)) { warn(`${slot}${v ? ' ' + v : ''}: thiếu ${oil ? 'số lít' : 'số cái'}`); continue; }
    const byName = n => partsWeb.find(p => nk(p.name) === nk(n));
    if (oil) { const name = !v ? slot : /^(dầu|nhớt)/i.test(v) ? v : `${slot} ${v}`; out.push({ part_name: name, part_code: byName(name)?.code || '', equiv: '', unit: 'lít', qty, levels }); continue; }
    const [pc = '', ...eqv] = v.split(/\s+\/\s+|[;,\n]/).map(x => x.trim()).filter(Boolean), web = pc && partsWeb.find(p => norm(p.code) === norm(pc));
    out.push({ part_name: web ? web.name : `${slot} ${pc}`.trim(), part_code: pc, equiv: eqv.join(', '), unit: 'cái', qty, levels });
  }
  return out;
}
async function xlsxLib() { if (window.XLSX) return; await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/xlsx-0.18.5.mini.min.js'; s.onload = ok; s.onerror = () => no(new Error('Không tải được thư viện Excel')); document.head.append(s); }); }
function xdate(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date && !isNaN(v)) return v.getUTCFullYear() + '-' + pad(v.getUTCMonth() + 1) + '-' + pad(v.getUTCDate());
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  const s = String(v).trim(); let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? m[1] + '-' + pad(m[2]) + '-' + pad(m[3]) : '';
}
function xnum(v) { if (typeof v === 'number') return v; let s = String(v ?? '').replace(/[\sđĐ]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = +s; return isFinite(n) ? n : null; }
const yes = v => !/^(k|khong|no|n|0|false)$/.test(norm(v));
function readSheet(wb, name, colsOverride) {
  const sn = wb.SheetNames.find(n => norm(n) === norm(name)); if (!sn) return [];
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: true });
  const cols = colsOverride || XS[name] || XS_V5[name], hMatch = (cell, h) => { const a = norm(cell), b = norm(h); return a && (a === b || norm(String(cell || '').split('(')[0]) === norm(h.split('(')[0])); };
  const codePos = Math.max(0, cols.findIndex(([k]) => k === 'code'));
  // tự tìm dòng tiêu đề trong 10 dòng đầu (hỗ trợ cả file mẫu cũ dòng 1, file mẫu mới dòng 3, và file TH_Chi_Phí_Sửa_Chữa của công ty)
  let hIdx = -1, map = [];
  for (let i = 0; i < Math.min(10, aoa.length); i++) {
    const r = aoa[i] || [];
    const m = cols.map(([k, h]) => [k, r.findIndex(c => hMatch(c, h))]);
    if (m[codePos][1] >= 0 && m.filter(([, j]) => j >= 0).length >= 2) { hIdx = i; map = m; break; }
  }
  if (hIdx < 0) return [];
  const out = [];
  for (let i = hIdx + 1; i < aoa.length; i++) {
    const r = aoa[i] || [], o = {};
    for (const [k, j] of map) o[k] = j >= 0 ? (r[j] ?? '') : '';
    const c0 = String(o.code ?? '').trim(), f0 = String(r[0] ?? '').trim();
    if (!c0 || /^\(?\s*bắt buộc\b/i.test(c0) || /^\(?\s*bắt buộc\b/i.test(f0)) continue; // tự bỏ qua dòng trống và dòng hướng dẫn định dạng
    if (EX_CODE.has(norm(c0))) continue;
    out.push(o);
  }
  return out;
}
async function saveFile(name, wb) { await xlsxLib(); XLSX.writeFile(wb, name); }
async function template() {
  toast('Đang tạo file mẫu chuẩn FECON…');
  await exjLib();
  // điền sẵn máy đã có trên web để các sheet khác chọn được ngay; chỉ điền mã, tên, model nên upload lại không đổi dự án hay trạng thái máy
  const PRE = { ThietBi: S.eq.filter(e => !e.is_sample).map(e => [e.code, e.name, null, null, e.model]) };
  const pjL = (S.pj || []).filter(x => x.active && !/[,"]/.test(x.name)).map(x => x.name).join(','), DD_PJ = pjL && pjL.length <= 250 ? `"${pjL}"` : null;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Công ty CP Xây dựng Hạ tầng FECON · QLTB';
  wb.created = new Date();
  await xlLogos(wb);

  const FNT = 'Times New Roman';
  const SLATE = 'FF516D7A', SLATE2 = 'FF425B67', ORANGE = 'FFFF5E14', ICE = 'FFE9EFF2', CREAM = 'FFFFF9EB', SUB = 'FFF1F5F9', MUT = 'FF475569', BDR = 'FFCBD5E1';
  const fillOf = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
  const thinB = { top: { style: 'thin', color: { argb: BDR } }, left: { style: 'thin', color: { argb: BDR } }, bottom: { style: 'thin', color: { argb: BDR } }, right: { style: 'thin', color: { argb: BDR } } };
  const headB = { top: { style: 'thin', color: { argb: SLATE } }, left: { style: 'thin', color: { argb: 'FF7F97A2' } }, bottom: { style: 'medium', color: { argb: ORANGE } }, right: { style: 'thin', color: { argb: 'FF7F97A2' } } };
  const parseExDate = s => { const d = xdate(s); return d ? pd(d) : s; };

  // ===== Sheet 1: HuongDan =====
  const g = wb.addWorksheet('HuongDan', {
    views: [{ showGridLines: true }],
    properties: { tabColor: { argb: SLATE } },
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .35, right: .35, top: .4, bottom: .4, header: .2, footer: .2 } }
  });
  g.columns = [{ width: 22 }, { width: 28 }, { width: 28 }, { width: 32 }, { width: 46 }];
  g.getRow(1).height = 30; g.getRow(2).height = 22; g.getRow(3).height = 5;
  g.mergeCells('A1:A2');
  const lc = g.getCell('A1');
  lc.value = LOGO_B64.fecon ? null : 'FECON IC';
  lc.font = { name: FNT, size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
  lc.fill = fillOf('FFFFFFFF'); lc.alignment = { vertical: 'middle', horizontal: 'center' };
  lc.border = thinB; g.getCell('A2').border = thinB;
  xlPic(g, 'fecon', 1, 1, 1, 2, 4);

  g.mergeCells('B1:E1');
  Object.assign(g.getCell('B1'), { value: 'HƯỚNG DẪN NHẬP DỮ LIỆU QUẢN LÝ THIẾT BỊ — CÔNG TY CP XÂY DỰNG HẠ TẦNG FECON', font: { name: FNT, size: 14, bold: true, color: { argb: 'FFFFFFFF' } }, fill: fillOf(SLATE), alignment: { vertical: 'middle', indent: 1, wrapText: true } });
  g.mergeCells('B2:E2');
  Object.assign(g.getCell('B2'), { value: 'Biểu mẫu chuẩn để upload vào mục Quản trị → Nhập, xuất Excel (đồng bộ 100% với bảng theo dõi chi phí sửa chữa Chi_tiet_sc của công ty).', font: { name: FNT, size: 10.5, italic: true, color: { argb: 'FFE2E8F0' } }, fill: fillOf(SLATE), alignment: { vertical: 'middle', indent: 1, wrapText: true } });
  g.mergeCells('A3:E3'); g.getCell('A3').fill = fillOf(ORANGE);

  let r = 5;
  const secBar = title => {
    g.mergeCells(r, 1, r, 5);
    const c = g.getCell(r, 1);
    c.value = title;
    c.font = { name: FNT, size: 11.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = fillOf(SLATE2);
    c.alignment = { vertical: 'middle', indent: 1 };
    g.getRow(r).height = 24;
    r++;
  };
  const tblHead = heads => {
    heads.forEach((t, i) => {
      const c = g.getCell(r, i + 1);
      c.value = t; c.font = { name: FNT, size: 10.5, bold: true, color: { argb: SLATE } };
      c.fill = fillOf(ICE); c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; c.border = thinB;
    });
    g.getRow(r).height = 24; r++;
  };
  const tblRow = (vals, bg, h = 30) => {
    vals.forEach((v, i) => {
      const c = g.getCell(r, i + 1);
      c.value = v; c.font = { name: FNT, size: 10.5, bold: i === 0, color: { argb: 'FF0F172A' } };
      if (bg) c.fill = fillOf(bg);
      c.alignment = { vertical: 'middle', wrapText: true, horizontal: 'left' };
      c.border = thinB;
    });
    g.getRow(r).height = h; r++;
  };

  secBar('I. QUY TRÌNH 5 BƯỚC NHẬP DỮ LIỆU AN TOÀN');
  tblHead(['Bước', 'Thao tác thực hiện', 'Chi tiết cần lưu ý', '', '']);
  g.mergeCells(r - 1, 3, r - 1, 5);
  [
    ['Bước 1', 'Điền theo thứ tự sheet', 'Lần đầu chỉ cần 2 sheet: ThietBi (danh sách máy) rồi DinhMucBD (lọc, dầu theo model). Ba sheet còn lại chỉ điền khi có số liệu, để trống cũng được. Giờ máy và bảo dưỡng về sau nhập trực tiếp trên web.'],
    ['Bước 2', 'Giữ nguyên cấu trúc file mẫu', 'KHÔNG đổi tên sheet, KHÔNG xóa hoặc đổi tên cột ở dòng tiêu đề (dòng 3). Dòng hướng dẫn định dạng màu xanh nhạt (dòng 4) hệ thống tự động bỏ qua khi đọc file.'],
    ['Bước 3', 'Nhập liệu bên dưới dòng ví dụ', 'Các dòng ví dụ nền vàng kem (mã bắt đầu bằng VD) web tự bỏ qua, không cần xóa. Nhập hoặc dán (Paste Values) dữ liệu thật từ dòng trống đầu tiên. Riêng chi phí sửa chữa, có thể upload TRỰC TIẾP file "TH_Chi_Phí_Sửa_Chữa_2026_TH.xlsx" của công ty (có sheet Chi_tiet_sc) mà không cần chỉnh sửa cột!'],
    ['Bước 4', 'Kiểm tra bản xem trước trên Web', 'Vào Quản trị → Nhập, xuất Excel → chọn file Excel. Hệ thống tự phân tích và hiển thị rõ số dòng mới, số phiếu sửa chữa đã có (tự bỏ qua) và cảnh báo lỗi (nếu có).'],
    ['Bước 5', 'Xác nhận nhập vào hệ thống', 'Sau khi kiểm tra không còn dòng lỗi, bấm nút "Nhập dữ liệu mới vào hệ thống" và chờ thông báo hoàn tất.'],
  ].forEach(([b, t, d], idx) => {
    g.mergeCells(r, 3, r, 5);
    tblRow([b, t, d], idx % 2 ? 'FFF8FAFC' : null, 38);
    for (let k = 3; k <= 5; k++) g.getCell(r - 1, k).border = thinB;
  });

  r++;
  secBar('ĐIỀN MỘT LẦN: THÔNG TIN NÀO ĐIỀN Ở ĐÂU');
  tblHead(['Thông tin', 'Chỉ điền ở sheet', 'Các sheet tự lấy hoặc chọn', 'Cách lấy', 'Ghi chú']);
  [
    ['Tên dự án', 'ThietBi, cột Dự án', 'Chi_tiet_sc, NhapXuatKho', 'Tự hiện theo máy hoặc chọn từ danh sách', 'Web tự thêm dự án mới từ sheet ThietBi và cho xem trước khi nhập. Lúc sửa, máy ở dự án khác thì gõ đè lên.'],
    ['Mã, tên, model máy', 'ThietBi', 'Tất cả sheet còn lại', 'Chọn Mã TB; tên máy tự hiện', 'DinhMucBD chọn Model, các máy cùng model dùng chung một dòng.'],
    ['Mã lọc, loại dầu', 'DinhMucBD', 'NhapXuatKho, phiếu bảo dưỡng, dự trù vật tư', 'Web tự lập danh mục vật tư', 'Ở NhapXuatKho chỉ gõ Mã hàng, web tự lấy tên và ĐVT.'],
    ['Giờ đồng hồ, lần bảo dưỡng gần nhất', 'ThietBi', 'Kế hoạch, cảnh báo bảo dưỡng trên web', 'Web tính từ số khai ban đầu', 'Về sau nhập giờ và phiếu bảo dưỡng trên web, không cần sửa lại file.'],
  ].forEach((row, idx) => tblRow(row, idx % 2 ? 'FFF8FAFC' : null, 32));

  r++;
  secBar('II. QUY TẮC ĐỊNH DẠNG DỮ LIỆU CHUNG');
  tblHead(['Hạng mục', 'Quy cách chuẩn', 'Ví dụ đúng', 'Tránh nhập sai', 'Ghi chú áp dụng']);
  [
    ['Ngày tháng', 'dd/mm/yyyy hoặc Date Excel', '15/12/2026', '15-12-26 hoặc 12/15/2026', 'Thống nhất ngày/tháng/năm. Cột ngày đã định dạng sẵn dd/mm/yyyy.'],
    ['Số tiền (VNĐ)', 'Chỉ nhập số nguyên (chưa VAT)', '85000000', '85.000.000 đ hoặc 85tr', 'Excel tự hiển thị dấu phân cách nghìn; cho phép số âm cho dòng trừ bình cũ/trả hàng.'],
    ['Giờ máy / KL', 'Nhập số thập phân bình thường', '12500 hoặc 24.5', '12.500 h hoặc 24 lít', 'Không gõ đơn vị vào ô số (đơn vị đã tách sang cột Đơn vị / ĐVT).'],
    ['Mã thiết bị (Mã TB)', 'Khớp chính xác với danh mục', '110480 hoặc DX-01', '110 480 (dư dấu cách)', 'Các sheet phụ bắt buộc dùng đúng Mã TB đã có ở sheet ThietBi hoặc trên web.'],
    ['Tên dự án / công trường', 'Khớp sheet ThietBi hoặc trên web', 'Phú Mỹ 3, Danh Thắng 2', 'Phu My 3 / DT2', 'Nhất quán để tổng hợp chi phí & xuất kho vật tư bảo dưỡng theo đúng dự án.'],
    ['Thiết bị phụ trợ', 'Vẫn nhập ở ThietBi để quản lý TS', 'Máy hàn, bơm vữa, trạm trộn, máy phát nhỏ', '—', 'Hệ thống tự loại khỏi bảng nhập giờ & bảo dưỡng C1/C2, vẫn theo dõi sửa chữa & KĐ/BH.'],
  ].forEach((row, idx) => tblRow(row, idx % 2 ? 'FFF8FAFC' : null, 32));

  r++;
  secBar('III. CHI TIẾT 5 SHEET DỮ LIỆU & QUY TẮC CHỐNG TRÙNG KHI UPLOAD LẠI');
  tblHead(['Tên sheet', 'Mục đích sử dụng', 'Cột bắt buộc phải có', 'Khi upload lại cùng dữ liệu', 'Lưu ý quan trọng khi điền']);
  [
    ['ThietBi', 'CẦN ĐIỀN. Danh mục tài sản máy móc', 'Mã TB, Tên thiết bị', 'Cập nhật thông tin theo Mã TB (không tạo trùng)', 'Điền giờ đồng hồ hiện tại và lần BD gần nhất (giờ, ngày, cấp) để web tính lần BD tới là C1 hay C2. Nhập Nguyên giá để cảnh báo máy sửa chữa vượt 30%.'],
    ['DinhMucBD', 'CẦN ĐIỀN. Lọc, dầu cho một lần bảo dưỡng của từng model máy', 'Model hoặc Mã TB, mã lọc, số lít dầu', 'THAY toàn bộ định mức cũ của các máy có trong sheet', 'Mỗi model một dòng. Máy có dòng riêng theo Mã TB thì chỉ dùng dòng riêng đó. Lọc không ghi số lượng thì tính 1 cái. Có thêm lọc cùng loại khác mã thì thêm một dòng cùng model.'],
    ['KiemDinh_BaoHiem', 'Theo dõi hạn kiểm định & bảo hiểm', 'Mã TB, Loại (KD/BH), Ngày hết hạn', 'Cập nhật theo Mã TB + Loại + Số giấy + Hết hạn', 'Loại chọn KD (Kiểm định an toàn) hoặc BH (Bảo hiểm). Hệ thống tự cảnh báo trước 30 ngày.'],
    ['Chi_tiet_sc', 'Upload định kỳ chi phí sửa chữa (khớp 100% file TH_Chi_Phí_Sửa_Chữa của công ty)', 'Ngày, Mã TB, Nội dung', 'CHỈ NHẬP MỤC MỚI — tự bỏ qua phiếu đã có, KHÔNG ghi đè', 'Các dòng cùng Mã TB + Ngày + Dự án + Loại TT + Ngày hoàn ứng tự gộp thành 1 phiếu sửa chữa. Cột Tháng, Năm, Tên TB, Thành tiền, Tổng cộng đã có công thức tự tính. Dầu/nhớt/lọc/mỡ tự tách sang chi phí BD.'],
    ['NhapXuatKho', 'Nhập tồn đầu kỳ & phiếu nhập/xuất vật tư theo dự án', 'Số phiếu, Ngày, Loại (N/X), Mã hàng hoặc Tên hàng, Số lượng', 'Thay thế phiếu trùng Số phiếu + Ngày + Loại', 'Điền đúng cột Công trường (tên dự án) để ghi nhận tồn kho riêng cho dự án, phục vụ bảo dưỡng C1/C2 tự xuất kho.'],
  ].forEach((row, idx) => tblRow(row, idx % 2 ? 'FFF8FAFC' : null, 48));

  r++;
  secBar('IV. BẢNG MÃ QUY ƯỚC (CÓ SẴN DANH SÁCH CHỌN DROPDOWN TRÊN TỪNG SHEET)');
  tblHead(['Cột dữ liệu', 'Sheet áp dụng', 'Các giá trị hợp lệ', 'Ý nghĩa chi tiết', '']);
  g.mergeCells(r - 1, 4, r - 1, 5);
  [
    ['Cần kiểm định, Cần bảo hiểm', 'ThietBi', 'C | K', 'C = Có, máy phải có giấy kiểm định (hoặc bảo hiểm), web cảnh báo khi thiếu hoặc sắp hết hạn. K = Không cần, web không cảnh báo. Để trống: máy mới tính là C. Số giấy và ngày hết hạn điền ở sheet KiemDinh_BaoHiem.'],
    ['Lọc, dầu thay ở cấp nào', 'DinhMucBD', 'Web tự hiểu theo cột', 'C1 và C2: dầu động cơ. Chỉ C2: lọc nhớt, lọc nhiên liệu, lọc tách nước. Khi cần: lọc gió, lọc thủy lực, dầu thủy lực (không tự tính vào kỳ nào). Máy khác quy tắc này thì sửa trên web.'],
    ['Trạng thái', 'ThietBi', 'Hoạt động | Chờ việc | Đang sửa chữa | Đang bảo dưỡng | Dừng sử dụng', 'Máy "Dừng sử dụng" sẽ không còn hiện cảnh báo nhập giờ & bảo dưỡng.'],
    ['Cấp BD gần nhất (C1/C2)', 'ThietBi', 'C1 | C2', 'C1 = Bảo dưỡng thay dầu động cơ (250h) · C2 = Thay dầu + thay lọc (500h).'],
    ['Loại (KD/BH)', 'KiemDinh_BaoHiem', 'KD | BH', 'KD = Kiểm định an toàn kỹ thuật · BH = Bảo hiểm máy móc/TNDS.'],
    ['Loại TT', 'Chi_tiet_sc', 'Hoàn ứng | TT', 'Hoàn ứng = Chi tiền mặt / hoàn ứng hiện trường · TT = Thanh toán trực tiếp NCC.'],
    ['Loại (N/X)', 'NhapXuatKho', 'N | X', 'N = Phiếu nhập kho dự án · X = Phiếu xuất kho (nếu xuất cho máy, điền thêm Mã TB nhận).'],
  ].forEach(([a, b, c, d], idx) => {
    g.mergeCells(r, 4, r, 5);
    tblRow([a, b, c, d], idx % 2 ? 'FFF8FAFC' : null, d.length > 120 || c.length > 60 ? 44 : 28);
    for (let k = 4; k <= 5; k++) g.getCell(r - 1, k).border = thinB;
  });

  // ===== 5 sheet nhập liệu =====
  // danh sách chọn và công thức lấy từ sheet gốc, để mỗi thông tin chỉ điền một lần
  const L_EQ = 'ThietBi!$A$5:$A$2000', L_MODEL = 'ThietBi!$E$5:$E$2000', L_PJ = 'ThietBi!$H$5:$H$2000';
  const CK = (t, c, k) => ({ title: t, text: `C = Có: ${c}\nK = Không: ${k}` });
  const META = {
    ThietBi: {
      title: 'DANH SÁCH THIẾT BỊ THI CÔNG (Sheet: ThietBi)',
      note: 'Giữ nguyên tiêu đề dòng 3. Dòng xanh nhạt (dòng 4) là hướng dẫn định dạng, hệ thống tự bỏ qua. Dòng ví dụ màu vàng web cũng tự bỏ qua.',
      tab: 'FF516D7A',
      widths: [13, 30, 20, 14, 15, 16, 10, 22, 18, 16, 18, 18, 16, 16, 14, 18, 18, 16, 18, 16, 14, 18, 26],
      hints: ['(Bắt buộc) Mã duy nhất', 'Bắt buộc', 'VD: Máy đào, Cẩu...', 'Hãng SX', 'Đời máy', 'Số khung/serial', 'Số năm (4 chữ số)', 'Dự án mới web tự thêm', 'Họ tên lái máy', 'Chọn danh sách', 'Số trên đồng hồ hôm nay', 'Đồng hồ lúc BD lần cuối', 'dd/mm/yyyy', 'Chọn: C1 hoặc C2', 'Mặc định 250', 'C = Có, K = Không cần', 'C = Có, K = Không cần', 'Số lít/giờ', 'Số VNĐ (không chữ đ)', 'dd/mm/yyyy', 'Số năm (VD: 10)', 'Số VNĐ/giờ', 'Ghi chú thêm'],
      blank: 200, dd: { 8: DD_PJ, 10: '"Hoạt động,Chờ việc,Đang sửa chữa,Đang bảo dưỡng,Dừng sử dụng"', 14: '"C1,C2"', 16: '"C,K"', 17: '"C,K"' },
      tips: { 14: { title: 'Cấp BD gần nhất', text: 'C1: thay dầu động cơ\nC2: thay dầu và lọc' }, 16: CK('Cần kiểm định', 'máy phải kiểm định, web cảnh báo khi thiếu hoặc sắp hết hạn', 'không cần, không cảnh báo'), 17: CK('Cần bảo hiểm', 'máy phải mua bảo hiểm, web cảnh báo khi thiếu hoặc sắp hết hạn', 'không cần, không cảnh báo') },
      dates: [13, 20], money: [19, 22], nums: [7, 11, 12, 15, 18, 21], center: [1, 7, 10, 13, 14, 16, 17, 20],
    },
    DinhMucBD: {
      title: 'ĐỊNH MỨC LỌC, DẦU CHO MỘT LẦN BẢO DƯỠNG (Sheet: DinhMucBD)',
      note: 'Mỗi model máy một dòng, mọi máy cùng model dùng chung. Lọc: gõ mã (mã tương đương ghi sau dấu " / "), số cái để trống tính là 1. Máy khác biệt thì gõ Mã TB và điền riêng một dòng đủ các loại.',
      tab: 'FFFF5E14', widths: [24, 11, ...KM.flatMap(([, , , oil]) => oil ? [14, 10] : [20, 10])],
      hints: ['(Bắt buộc) Chọn Model hoặc gõ Mã TB', 'Tự đếm', ...KM.flatMap(([k, , , oil]) => oil ? [k === 'dc' ? 'VD: 15W40' : 'VD: 46', 'Số lít'] : ['Mã / mã tương đương', 'Trống = 1'])],
      blank: 100, dd: { 1: L_MODEL, 3: '"15W40,20W50,10W30"', [1 + 2 * KM.length]: '"46,68"' },
      dates: [], money: [], nums: [2, ...KM.map((x, i) => 4 + 2 * i)], center: [2, 3, 1 + 2 * KM.length],
      formulas: { 2: rr => `IF(A${rr}="","",COUNTIF(${L_EQ},A${rr})+COUNTIF(${L_MODEL},A${rr}))` },
    },
    KiemDinh_BaoHiem: {
      title: 'THEO DÕI KIỂM ĐỊNH & BẢO HIỂM THIẾT BỊ (Sheet: KiemDinh_BaoHiem)',
      note: 'Mỗi giấy kiểm định (KD) hoặc hợp đồng bảo hiểm (BH) ghi 1 dòng. Hệ thống tự cảnh báo trước khi hết hạn 30 ngày. Dòng ví dụ màu vàng web tự bỏ qua.',
      tab: 'FF15803D',
      widths: [15, 16, 20, 28, 16, 16, 18],
      hints: ['(Bắt buộc) Khớp ThietBi', 'Chọn: KD hoặc BH', 'Số giấy / số HĐ', 'Đơn vị kiểm định / BH', 'dd/mm/yyyy', 'Bắt buộc · dd/mm/yyyy', 'Số VNĐ (không chữ đ)'],
      blank: 100, dd: { 1: L_EQ, 2: '"KD,BH"' },
      dates: [5, 6], money: [7], nums: [], center: [1, 2, 5, 6],
    },
    Chi_tiet_sc: {
      title: 'CHI TIẾT SỬA CHỮA THIẾT BỊ — ĐỒNG BỘ MẪU FECON (Sheet: Chi_tiet_sc)',
      note: 'Cấu trúc khớp 100% file TH_Chi_Phí_Sửa_Chữa của công ty (có thể upload trực tiếp file công ty). Upload lại chỉ thêm mục mới, bỏ qua mục đã có. Cột Tháng, Năm, Tên TB, Thành tiền, Tổng cộng tự tính công thức.',
      tab: 'FFB91C1C',
      widths: [14, 9, 9, 13, 30, 32, 10, 10, 15, 16, 14, 16, 13, 22, 20, 16],
      hints: ['(Bắt buộc) dd/mm/yyyy', 'Tự tính', 'Tự tính', '(Bắt buộc) Khớp ThietBi', 'Tự dò từ ThietBi', '(Bắt buộc) Tên VT / việc', 'Cái, Bộ, Lít...', 'Chỉ nhập số', 'VNĐ (chưa VAT)', 'Tự tính = KL×ĐG', 'Tiền VAT (nếu có)', 'Tự tính', 'Chọn: Hoàn ứng / TT', 'Tên NCC / xưởng', 'Tự lấy từ ThietBi, sửa được', 'VD: 8/2/2026'],
      blank: 200, dd: { 4: L_EQ, 13: '"Hoàn ứng,TT"', 15: L_PJ },
      dates: [1], money: [9, 10, 11, 12], nums: [2, 3, 8], center: [1, 2, 3, 4, 7, 13, 16],
      formulas: {
        2: rr => `IF(A${rr}="","",MONTH(A${rr}))`,
        3: rr => `IF(A${rr}="","",YEAR(A${rr}))`,
        5: rr => `IF(D${rr}="","",IFERROR(VLOOKUP(D${rr},ThietBi!$A$5:$B$2000,2,FALSE),""))`,
        10: rr => `IF(AND(H${rr}="",I${rr}=""),"",H${rr}*I${rr})`,
        12: rr => `IF(AND(J${rr}="",K${rr}=""),"",N(J${rr})+N(K${rr}))`,
        15: rr => `IF(D${rr}="","",IFERROR(VLOOKUP(D${rr},ThietBi!$A$5:$H$2000,8,FALSE)&"",""))`,
      },
    },
    NhapXuatKho: {
      title: 'PHIẾU NHẬP – XUẤT KHO VẬT TƯ THEO DỰ ÁN (Sheet: NhapXuatKho)',
      note: 'Dùng để nhập tồn đầu kỳ hoặc phiếu nhập/xuất theo từng dự án. Các dòng cùng Số phiếu + Ngày + Loại tự gộp thành 1 phiếu. Dòng ví dụ màu vàng web tự bỏ qua.',
      tab: 'FF334155',
      widths: [14, 14, 14, 24, 22, 18, 30, 12, 12, 16, 18, 28],
      hints: ['(Bắt buộc) Số phiếu', 'Bắt buộc · dd/mm/yyyy', 'Chọn: N hoặc X', 'NCC giao / Người nhận', 'Chọn từ ThietBi', 'Mã như ở DinhMucBD', 'Trống nếu mã có ở DinhMucBD', 'Trống nếu mã có ở DinhMucBD', 'Bắt buộc · > 0', 'Số VNĐ/đơn vị', 'Điền Mã TB nếu xuất', 'Số BB / ghi chú'],
      blank: 200, dd: { 3: '"N,X"', 5: L_PJ, 11: L_EQ },
      dates: [2], money: [10], nums: [9], center: [1, 2, 3, 8, 11],
    },
  };

  for (const [n, cols] of Object.entries(TPL)) {
    const M = META[n], nc = cols.length;
    const ws = wb.addWorksheet(n, {
      views: [{ state: 'frozen', ySplit: 4, ...(n === 'DinhMucBD' ? { xSplit: 1 } : {}) }],
      properties: { tabColor: { argb: M.tab } },
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .3, right: .3, top: .35, bottom: .35, header: .2, footer: .2 } }
    });
    ws.columns = M.widths.map(w => ({ width: w }));
    // Dòng 1: Banner tiêu đề
    ws.mergeCells(1, 1, 1, nc);
    Object.assign(ws.getCell(1, 1), { value: M.title, font: { name: FNT, size: 13, bold: true, color: { argb: 'FFFFFFFF' } }, fill: fillOf(SLATE), alignment: { vertical: 'middle', indent: 1 } });
    ws.getRow(1).height = 28;
    // Dòng 2: Ghi chú nhanh
    ws.mergeCells(2, 1, 2, nc);
    Object.assign(ws.getCell(2, 1), { value: 'Lưu ý: ' + M.note, font: { name: FNT, size: 10, italic: true, color: { argb: MUT } }, fill: fillOf(SUB), alignment: { vertical: 'middle', indent: 1, wrapText: true } });
    ws.getRow(2).height = 26;
    // Dòng 3: Tiêu đề cột
    ws.getRow(3).height = n === 'DinhMucBD' ? 46 : 32;
    cols.forEach(([, h], i) => {
      const c = ws.getCell(3, i + 1);
      c.value = h; c.font = { name: FNT, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = fillOf(SLATE2); c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; c.border = headB;
    });
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: nc } };
    // Dòng 4: Hướng dẫn định dạng từng cột (tự động bỏ qua khi upload)
    ws.getRow(4).height = 28;
    M.hints.forEach((h, i) => {
      const c = ws.getCell(4, i + 1);
      c.value = h; c.font = { name: FNT, size: 9.5, italic: true, color: { argb: 'FF425B67' } };
      c.fill = fillOf(ICE); c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; c.border = thinB;
    });
    // Dòng 5+: Dòng ví dụ nền vàng kem + dòng web điền sẵn + dòng trống định dạng sẵn (kèm công thức nếu có)
    const exRows = EX[n] || [], pre = PRE[n] || [], totalRows = exRows.length + pre.length + M.blank;
    for (let idx = 0; idx < totalRows; idx++) {
      const rr = 5 + idx, isEx = idx < exRows.length, vals = isEx ? exRows[idx] : pre[idx - exRows.length] || [];
      ws.getRow(rr).height = 22;
      for (let j = 1; j <= nc; j++) {
        const c = ws.getCell(rr, j);
        let v = vals[j - 1] ?? null;
        if (v === '') v = null;
        if (v != null && M.dates.includes(j) && typeof v === 'string') v = parseExDate(v);
        if (M.formulas?.[j]) c.value = isEx && v != null ? { formula: M.formulas[j](rr), result: v } : { formula: M.formulas[j](rr) };
        else c.value = v;
        c.font = { name: FNT, size: 10.5, italic: isEx, color: { argb: isEx ? 'FF713F12' : 'FF0F172A' } };
        if (isEx) c.fill = fillOf(CREAM);
        else if (M.formulas?.[j]) c.fill = fillOf('FFF8FAFC');
        c.border = thinB;
        const hz = M.center.includes(j) ? 'center' : (M.money.includes(j) || M.nums.includes(j)) ? 'right' : 'left';
        c.alignment = { vertical: 'middle', horizontal: hz, wrapText: true };
        if (M.dates.includes(j)) c.numFmt = 'dd/mm/yyyy';
        else if (M.money.includes(j)) c.numFmt = '#,##0';
        else if (M.nums.includes(j)) c.numFmt = '#,##0.##';
        if (M.dd[j]) c.dataValidation = { type: 'list', allowBlank: true, formulae: [M.dd[j]], showErrorMessage: false, ...(M.tips?.[j] ? { showInputMessage: true, promptTitle: M.tips[j].title, prompt: M.tips[j].text } : {}) };
      }
    }
    // định mức ghi model hoặc mã máy không có trong ThietBi: tô đỏ ô đếm
    if (n === 'DinhMucBD') ws.addConditionalFormatting({ ref: `B5:B${4 + totalRows}`, rules: [{ type: 'expression', priority: 1, formulae: ['AND($A5<>"",$B5=0)'], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFDECEA' } }, font: { bold: true, color: { argb: 'FFC21F3A' } } } }] });
  }
  await saveXlsx(wb, 'mau-nhap-thiet-bi.xlsx');
}
async function exjLib() { if (window.ExcelJS) return; await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/exceljs-4.4.0.min.js'; s.onload = ok; s.onerror = () => no(new Error('Không tải được thư viện Excel')); document.head.append(s); }); }
// Báo cáo Excel: trang Dashboard cho Ban lãnh đạo + các sheet dữ liệu (cùng tiêu đề với file mẫu, nhập lại được)
// định mức lọc, dầu để xuất: các máy cùng model có định mức giống hệt nhau thì ghi chung theo model, còn lại ghi theo từng máy
function kitGroups() {
  const sig = e => JSON.stringify((S.kitsBy?.[e.id] || []).map(k => [k.part_code || '', k.part_name, k.equiv || '', k.unit, +k.qty, k.levels])), by = {}, out = [], codes = new Set(S.eq.map(e => norm(e.code)));
  for (const e of S.eq) (by[norm(e.model) || '|' + e.code] ??= []).push(e);
  for (const L of Object.values(by)) { const m = String(L[0].model || '').trim();
    if (L.length > 1 && m && !codes.has(norm(m)) && L.every(e => sig(e) === sig(L[0]))) out.push([m, L.length, S.kitsBy?.[L[0].id] || []]); else for (const e of L) out.push([e.code, 1, S.kitsBy?.[e.id] || []]); }
  return out;
}
// sheet số liệu trong file báo cáo, trình bày để in A4 ngay: logo, tiêu đề, bảng kẻ ô, dòng cộng, chữ ký, số trang; dòng tiêu đề bảng lặp lại ở mỗi trang
// cols: [tiêu đề cột, độ rộng, căn (l, c, r), định dạng số, 1 = có cộng]
function repSheet(wb, name, title, sub, cols, rows, land = true) {
  const ws = xlSheet(wb, name, [6, ...cols.map(c => c[1])], land), nc = cols.length + 1, AL = { l: 'left', c: 'center', r: 'right' }, H = 5;
  xlHead(ws, nc, `${title}\n${sub}`, `${repCo()}\nNgày lập: ${fd(today())}`, 3, 'fecon', 20); ws.getRow(4).height = 6;
  ['TT', ...cols.map(c => c[0])].forEach((t, i) => xlCell(ws, H, i + 1, t, { font: { bold: true }, al: { horizontal: 'center' }, fill: 'FFFFE4D6' })); ws.getRow(H).height = 34;
  let y = H + 1;
  if (!rows.length) { xlMerge(ws, y, 1, y, nc, 'Không có số liệu trong kỳ báo cáo', { font: { italic: true }, al: { horizontal: 'center' } }); y++; }
  rows.forEach((rw, i) => { [i + 1, ...rw].forEach((v, j) => { const c = cols[j - 1] || [0, 0, 'c']; xlCell(ws, y, j + 1, v === '' ? null : v, { al: { horizontal: AL[c[2]], indent: c[2] === 'c' ? 0 : 1 }, fmt: c[3] }); }); y++; });
  const k = cols.findIndex(c => c[4]);
  if (rows.length && k > 0) { xlMerge(ws, y, 1, y, k + 1, 'Tổng cộng', { font: { bold: true }, al: { horizontal: 'center' } });
    for (let j = k; j < cols.length; j++) xlCell(ws, y, j + 2, cols[j][4] ? fx(`SUM(${xa(j + 2, H + 1)}:${xa(j + 2, y - 1)})`, sum(rows, rw => rw[j])) : null, { font: { bold: true }, al: { horizontal: 'right', indent: 1 }, fmt: cols[j][3] }); y++; }
  xlSign(ws, y + 1, nc, ['LÃNH ĐẠO PHỤ TRÁCH', 'PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(today()));
  ws.views = [{ state: 'frozen', ySplit: H }]; if (rows.length) ws.autoFilter = { from: { row: H, column: 1 }, to: { row: H + rows.length, column: nc } };
  Object.assign(ws.pageSetup, { printTitlesRow: `${H}:${H}`, horizontalCentered: true, margins: { left: .4, right: .4, top: .45, bottom: .6, header: .2, footer: .3 } });
  ws.headerFooter.oddFooter = `&L&"Times New Roman,Italic"&9${title.replace(/&/g, '&&')}&R&"Times New Roman,Regular"&9Trang &P/&N`;
  return ws;
}
async function exportAll(from, to, full) {
  from = from || today().slice(0, 8) + '01'; to = to || today();
  if (from > to) { toast('Từ ngày phải trước Đến ngày'); return; } toast('Đang lập báo cáo…'); await exjLib();
  const mons = Array.from({ length: 12 }, (_, i) => { const d = new Date(+to.slice(0, 4), +to.slice(5, 7) - 1 - (11 - i), 1); const a = ymd(d), z = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); return [a, z > to ? to : z]; });
  let [h, m, c, r, ef, stock, kmv, ...mo] = await Promise.all([all('tb_hour_logs', '*', x => x.order('log_date')), all('tb_maintenance', '*', x => x.order('done_date')), all('tb_certificates', '*', x => x.order('expiry_date')), all('tb_repairs', '*, repair_items:tb_repair_items(*)', x => x.order('repair_date')),
    q(sb.rpc('tb_efficiency', { p_from: from, p_to: to })).then(kmH), q(sb.from('tb_v_stock').select('*').order('name')).catch(() => []), all('tb_stock_moves', '*, doc:tb_stock_docs(*)', x => x.order('move_date')).catch(() => []), ...mons.map(([a, b]) => q(sb.rpc('tb_efficiency', { p_from: a, p_to: b })).then(kmH))]);
  const C = cfg(), code = id => S.byId[id]?.code || '', dt = v => v ? pd(v) : null;
  [h, m, c, r] = [h, m, c, r].map(a => a.filter(x => inCo(x.equipment_id))); stock = (stock || []).filter(x => coOk(x.company_id)); { const ok = new Set(stock.map(x => x.id)); kmv = (kmv || []).filter(x => ok.has(x.part_id)); }
  const rows = effRows(Object.fromEntries(ef.map(x => [x.equipment_id, x])), from, to, S.eq.filter(e => e.status !== 'Dừng sử dụng'));
  const W = warns(), act = S.eq.filter(e => e.status === 'Hoạt động').length;
  const tH = sum(rows, x => x.H), tR = sum(rows, x => x.R), tM = sum(rows, x => x.M), tL = sum(rows, x => x.L), tF = tL * C.fuel_price;
  const withLog = rows.filter(x => x.grade !== '—'), au = withLog.length ? sum(withLog, x => x.util) / withLog.length : 0, av = withLog.length ? sum(withLog, x => x.avail) / withLog.length : 0;
  const Y = 'FFFF5E14', K = 'FF516D7A', G = 'FFF2F3F5', LN = 'FFDEE2E6', MU = 'FF5F676C', RED = 'FFC21F3A', AMB = 'FF8A6100', GRN = 'FF1F9254';
  const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } }), thin = { style: 'thin', color: { argb: LN } }, box = { top: thin, left: thin, bottom: thin, right: thin };
  const VND = '#,##0" đ"', N0 = '#,##0', N1 = '#,##0.0', PCT = '0%', DT = 'dd/mm/yyyy';
  const wb = new ExcelJS.Workbook(); wb.creator = 'Quản lý thiết bị thi công'; wb.created = new Date(); await xlLogos(wb);

  // ===== Dashboard =====
  const ws = wb.addWorksheet('Tổng hợp', { views: [{ showGridLines: false }], properties: { tabColor: { argb: Y } }, pageSetup: { paperSize: 9, orientation: 'landscape', scale: 70, horizontalCentered: true, margins: { left: .4, right: .4, top: .45, bottom: .6, header: .2, footer: .3 } } });
  ws.columns = [6, 13, 30, 18, 11, 12, 14, 10, 10, 15, 15, 15, 14, 13].map(w => ({ width: w }));
  const NC = 14, L = n => String.fromCharCode(64 + n);
  let y = 1;
  const band = (text, sub) => { ws.mergeCells(`A${y}:${L(NC)}${y}`); const c = ws.getCell(`A${y}`); c.value = text; c.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } }; c.fill = fill('FFCC4400'); c.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(y).height = 24; y++;
    if (sub) { ws.mergeCells(`A${y}:${L(NC)}${y}`); const d = ws.getCell(`A${y}`); d.value = sub; d.font = { italic: true, size: 9.5, color: { argb: MU } }; d.alignment = { indent: 1 }; y++; } };
  const head = cols => { cols.forEach((t, i) => { if (t === '') return; const c = ws.getCell(y, i + 1); if (t !== undefined) c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }; c.fill = fill(K); c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; c.border = box; }); ws.getRow(y).height = 30; return y++; };
  const line = (vals, fmts = []) => { vals.forEach((v, i) => { const c = ws.getCell(y, i + 1); if (v === '' && !i) return; if (v !== undefined) c.value = v; c.border = box; c.font = { size: 10.5 }; if (fmts[i]) c.numFmt = fmts[i]; c.alignment = { vertical: 'middle', wrapText: [1, 2, 3, 4, 5].includes(i), indent: 1, horizontal: typeof xvN(v) === 'number' ? 'right' : 'left' }; if ((y % 2) === 0) c.fill = fill('FFF8F9FA'); }); return y++; };

  xlHead(ws, NC, `BÁO CÁO TÌNH HÌNH THIẾT BỊ THI CÔNG\nTừ ngày ${fd(from)} đến ngày ${fd(to)}`, `${repCo()}\nNgày lập: ${fd(today())}`, 3, 'fecon', 20); y = 4;
  ws.mergeCells(`A${y}:${L(NC)}${y}`); ws.getCell(`A${y}`).fill = fill(Y); ws.getRow(y).height = 5; y += 2;

  // thẻ chỉ số: 4 thẻ mỗi hàng
  const spans = [[1, 3], [4, 6], [7, 10], [11, 14]];
  const tiles = rowsT => { rowsT.forEach(([lab, val, fmt, sub, col], i) => { const [a, b] = spans[i];
      [[y, lab, { size: 9.5, color: { argb: MU }, bold: true }], [y + 1, val, { size: 22, bold: true, color: { argb: col || K } }], [y + 2, sub, { size: 9, color: { argb: MU } }]].forEach(([rr, v, f]) => { ws.mergeCells(rr, a, rr, b); const c = ws.getCell(rr, a); c.value = v; c.font = f; if (fmt && rr === y + 1) c.numFmt = fmt; c.alignment = { vertical: 'middle', indent: 1, horizontal: 'left' }; });
      for (let rr = y; rr <= y + 2; rr++) for (let cc = a; cc <= b; cc++) { const c = ws.getCell(rr, cc); c.fill = fill(G); c.border = { left: cc === a ? { style: 'thick', color: { argb: col || Y } } : undefined, top: rr === y ? thin : undefined, bottom: rr === y + 2 ? thin : undefined, right: cc === b ? thin : undefined }; } });
    ws.getRow(y).height = 18; ws.getRow(y + 1).height = 32; ws.getRow(y + 2).height = 16; y += 4; };
  const red = W.filter(w => w.lvl === 'red').length, amb = W.filter(w => w.lvl === 'amb').length, openR = (S.open || []).length, lowP = (stock || []).filter(x => +x.min_qty > 0 && +x.on_hand <= +x.min_qty).length;
  tiles([['SỐ THIẾT BỊ', S.eq.length, N0, `${act} máy đang hoạt động`], ['GIỜ MÁY TRONG KỲ', tH, N0, `bình quân ${nf(rows.length ? tH / rows.length : 0)} giờ/máy`], ['HIỆU SUẤT SỬ DỤNG TB', au, PCT, `định mức ${nf(C.std_hours)} giờ × số ngày trong kỳ`, au >= .7 ? GRN : au >= .45 ? AMB : RED], ['TỶ LỆ SẴN SÀNG TB', av, PCT, 'số ngày không hỏng / số ngày', av >= .9 ? GRN : av >= .8 ? AMB : RED]]);
  tiles([['CHI PHÍ SỬA CHỮA', tR, VND, `${sum(rows, x => x.n)} lần sửa chữa`], ['CHI PHÍ BẢO DƯỠNG', tM, VND, 'bảo dưỡng định kỳ'], ['NHIÊN LIỆU', tL, '#,##0" lít"', `≈ ${vnd(tF)} (giá ${nf(C.fuel_price)} đ/lít)`], ['CHI PHÍ BÌNH QUÂN', tH ? (tR + tM + tF) / tH : 0, '#,##0" đ/giờ"', `tổng ${vnd(tR + tM + tF)}`]]);
  tiles([['VIỆC QUÁ HẠN', red, N0, 'bảo dưỡng, kiểm định, bảo hiểm', red ? RED : GRN], ['VIỆC SẮP ĐẾN HẠN', amb, N0, `trong ${C.warn_hours} giờ hoặc ${C.warn_days} ngày tới`, amb ? AMB : GRN], ['PHIẾU SỬA CHƯA XONG', openR, N0, 'chờ sửa hoặc đang sửa', openR ? AMB : GRN], ['PHỤ TÙNG DƯỚI TỐI THIỂU', lowP, N0, 'cần đặt hàng bổ sung', lowP ? AMB : GRN]]);

  band('1. HIỆU QUẢ TỪNG MÁY', 'Xếp theo hiệu suất sử dụng. Thanh màu trong ô là độ lớn tương đối; chi phí/giờ càng đỏ càng cao.');
  const h1 = head(['STT', 'Mã TB', 'Tên thiết bị', 'Nhóm', 'Giờ chạy', 'Hiệu suất', 'Sẵn sàng', 'Lít/giờ', 'Định mức', 'Sửa chữa', 'Bảo dưỡng', 'Nhiên liệu', 'Chi phí/giờ', 'Đánh giá']);
  rows.forEach((x, i) => line([i + 1, x.e.code, x.e.name, x.e.grp, x.H, x.util, x.avail, x.lph, x.e.fuel_norm, x.R, x.M, x.Fc, x.cph, x.grade], [N0, null, null, null, N0, PCT, PCT, N1, N1, VND, VND, VND, VND]));
  const r1 = h1 + 1, r2 = y - 1;
  if (r2 >= r1) {
    ws.addConditionalFormatting({ ref: `E${r1}:E${r2}`, rules: [{ type: 'dataBar', priority: 1, minLength: 0, maxLength: 100, cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: Y }, gradient: false }] });
    ws.addConditionalFormatting({ ref: `F${r1}:F${r2}`, rules: [{ type: 'dataBar', priority: 2, minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: 'FF63BE7B' }, gradient: false }] });
    ws.addConditionalFormatting({ ref: `M${r1}:M${r2}`, rules: [{ type: 'colorScale', priority: 3, cfvo: [{ type: 'min' }, { type: 'percentile', value: 50 }, { type: 'max' }], color: [{ argb: 'FFE3F4EA' }, { argb: 'FFFFF3DC' }, { argb: 'FFF8B4AC' }] }] });
    ws.addConditionalFormatting({ ref: `N${r1}:N${r2}`, rules: [['Tốt', 'FFE3F4EA', GRN], ['Trung bình', 'FFFFF3DC', AMB], ['Kém', 'FFFDECEA', RED], ['Chờ việc', 'FFE6EEFE', 'FF2563EB']].map(([t, bg, fg], i) => ({ type: 'containsText', operator: 'containsText', text: t, priority: 4 + i, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: bg } }, font: { color: { argb: fg }, bold: true } } })) });
    const sm = (k, v) => fx(`SUM(${k}${r1}:${k}${r2})`, v), avg = (k, v) => fx(`IFERROR(AVERAGEIF(N${r1}:N${r2},"<>—",${k}${r1}:${k}${r2}),0)`, v);
    line(['', '', 'TỔNG CỘNG', '', sm('E', tH), avg('F', au), avg('G', av), tH && tL ? tL / tH : null, null, sm('J', tR), sm('K', tM), sm('L', tF), fx(`IF(E${y}=0,"",(J${y}+K${y}+L${y})/E${y})`, tH ? (tR + tM + tF) / tH : ''), ''], [null, null, null, null, N0, PCT, PCT, N1, null, VND, VND, VND, VND]);
    ws.getRow(y - 1).eachCell(c => { c.font = { bold: true, size: 10.5 }; c.fill = fill(G); c.border = box; });
  }
  y++;

  ws.getRow(y - 1).addPageBreak();
  band('2. GIỜ MÁY VÀ CHI PHÍ 12 THÁNG GẦN NHẤT', 'Cột thanh vẽ bằng ký tự để xem nhanh xu hướng ngay trong Excel.');
  const mt = mo.map((list, i) => ({ m: mons[i][0], H: sum(list, x => +x.hours || 0), C: sum(list, x => (+x.repair_cost || 0) + (+x.maint_cost || 0)), L: sum(list, x => +x.fuel || 0) }));
  const mxH = Math.max(1, ...mt.map(x => x.H)), mxC = Math.max(1, ...mt.map(x => x.C));
  ws.mergeCells(y, 4, y, 6); ws.mergeCells(y, 8, y, 11); head(['', 'Tháng', 'Giờ máy', 'Biểu đồ giờ máy', undefined, undefined, 'Chi phí SC+BD', 'Biểu đồ chi phí', undefined, undefined, undefined, 'Nhiên liệu (lít)']);
  mt.forEach(x => { ws.mergeCells(y, 4, y, 6); ws.mergeCells(y, 8, y, 11);
    line(['', x.m.slice(5, 7) + '/' + x.m.slice(0, 4), x.H, '█'.repeat(Math.round(x.H / mxH * 30)), undefined, undefined, x.C, '█'.repeat(Math.round(x.C / mxC * 36)), undefined, undefined, undefined, x.L], [null, null, N0, null, null, null, VND, null, null, null, null, N0]);
    ws.getCell(y - 1, 4).font = { color: { argb: 'FF516D7A' }, size: 9 }; ws.getCell(y - 1, 4).alignment = { vertical: 'middle' }; ws.getCell(y - 1, 8).font = { color: { argb: 'FFFF5E14' }, size: 9 }; ws.getCell(y - 1, 8).alignment = { vertical: 'middle' }; ws.getCell(y - 1, 1).border = {}; });
  y++;

  band('3. THEO NHÓM MÁY');
  ws.mergeCells(y, 2, y, 3); ws.mergeCells(y, 7, y, 9); head(['', 'Nhóm máy', undefined, 'Số máy', 'Giờ chạy', 'Hiệu suất TB', 'Lít/giờ', undefined, undefined, 'Tổng chi phí', 'Chi phí/giờ', 'Tỷ trọng chi phí']);
  const gr = Object.entries(rows.reduce((g, x) => ((g[x.e.grp || 'Khác'] ??= []).push(x), g), {})), tot = sum(rows, x => x.R + x.M + x.Fc) || 1;
  const g1 = y, g2 = y + gr.length - 1;
  gr.forEach(([g, a]) => { const hh = sum(a, x => x.H), cc = sum(a, x => x.R + x.M + x.Fc), ll = sum(a, x => x.L); ws.mergeCells(y, 2, y, 3); ws.mergeCells(y, 7, y, 9); line(['', g, undefined, a.length, hh, effAvg(a, 'util'), hh && ll ? ll / hh : null, undefined, undefined, cc, fx(`IF(E${y}=0,"",J${y}/E${y})`, hh ? cc / hh : ''), fx(`IFERROR(J${y}/SUM(J$${g1}:J$${g2}),0)`, cc / tot)], [null, null, null, N0, N0, PCT, N1, null, null, VND, VND, PCT]); });
  if (gr.length) ws.addConditionalFormatting({ ref: `L${y - gr.length}:L${y - 1}`, rules: [{ type: 'dataBar', priority: 9, minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: Y }, gradient: false }] });
  y++;

  band('4. VIỆC CẦN XỬ LÝ', 'Quá hạn và sắp đến hạn tại thời điểm lập báo cáo.');
  ws.mergeCells(y, 4, y, 5); ws.mergeCells(y, 6, y, NC); head(['', 'Mức', 'Thiết bị', 'Hạng mục', undefined, 'Chi tiết']);
  if (!W.length) { ws.mergeCells(y, 2, y, NC); line(['', 'Không có việc nào quá hạn hoặc sắp đến hạn.']); }
  W.forEach(w => { ws.mergeCells(y, 4, y, 5); ws.mergeCells(y, 6, y, NC); line(['', (w.pl || LVL[w.lvl]), w.e ? w.e.code + ' · ' + w.e.name : (w.where || 'Kho'), w.k, undefined, w.t]); { const n = Math.max(...[[1, 12], [2, 28], [3, 28], [5, 105]].map(([i, k]) => Math.ceil(String(xvN(ws.getCell(y - 1, i + 1).value) ?? '').length / k))); if (n > 1) ws.getRow(y - 1).height = 14.5 * n + 1; }
    const c = ws.getCell(y - 1, 2); c.font = { bold: true, color: { argb: w.lvl === 'red' ? RED : w.lvl === 'amb' ? AMB : 'FF2563EB' } }; c.fill = fill(w.lvl === 'red' ? 'FFFDECEA' : w.lvl === 'amb' ? 'FFFFF3DC' : 'FFE6EEFE'); });
  y++; band(`5. KIỂM ĐỊNH, BẢO HIỂM CÒN DƯỚI ${CERT_SOON} NGÀY`, 'Gồm máy đã hết hạn. Không gồm máy đã ghi "Mua khi có dự án mới".');
  const KB = certSoon(S.eq.filter(e => !noTrack(e)));
  ws.mergeCells(y, 3, y, 4); head(['', 'Mã TB', 'Tên thiết bị', undefined, 'Loại', 'Hết hạn', 'Còn lại (ngày)', 'Tình trạng']);
  if (!KB.length) { ws.mergeCells(y, 2, y, NC); line(['', `Không có máy nào sắp hết hạn trong ${CERT_SOON} ngày tới.`]); }
  KB.forEach(({ e, k, x }) => { ws.mergeCells(y, 3, y, 4); line(['', e.code, e.name, undefined, k, dt(x.exp), x.days, x.days < 0 ? 'Đã hết hạn' : 'Sắp hết hạn'], [null, null, null, null, null, DT, N0]); const c = ws.getCell(y - 1, 8); c.font = { bold: true, color: { argb: x.days < 0 ? RED : AMB } }; });
  ws.headerFooter.oddFooter = '&L&"Times New Roman,Italic"&9BÁO CÁO TÌNH HÌNH THIẾT BỊ THI CÔNG&R&"Times New Roman,Regular"&9Trang &P/&N';

  // chữ ký và phông chữ trang tổng hợp, cùng kiểu với các sheet sau
  y++; xlSign(ws, y, NC, ['LÃNH ĐẠO PHỤ TRÁCH', 'PHÒNG QLTB', 'NGƯỜI LẬP'], vnDate(today()));
  ws.eachRow(row => row.eachCell(c => { if (c.font && !/█/.test(c.value)) c.font = { ...c.font, name: XF.name }; }));

  // ===== sheet số liệu =====
  const inP = d => d >= from && d <= to, per = `Từ ngày ${fd(from)} đến ngày ${fd(to)}`, now = `Tính đến ngày ${fd(today())}`, DAY = 'dd/mm/yyyy', N2 = '#,##0.##', nm = id => S.byId[id]?.name || '', num = v => v == null || v === '' ? null : +v, C_K = v => v ? 'Có' : 'Không';
  repSheet(wb, 'Danh sách thiết bị', 'DANH SÁCH THIẾT BỊ THI CÔNG', now, [['Mã TB', 11, 'c'], ['Tên thiết bị', 30, 'l'], ['Nhóm', 18, 'l'], ['Hãng', 12, 'c'], ['Model', 13, 'c'], ['Số serial', 16, 'c'], ['Năm SX', 8, 'c'], ['Dự án, công trường', 22, 'l'], ['Đơn vị sử dụng', 16, 'l'], ['Người vận hành', 18, 'l'], ['Trạng thái', 13, 'c'], ['Đồng hồ hiện tại', 11, 'r', N2], ['Đồng hồ lúc BD gần nhất', 12, 'r', N2], ['Đơn vị đồng hồ', 8, 'c']],
    S.eq.map(e => [e.code, e.name, e.grp, e.brand, e.model, e.serial, e.year, e.site, e.use_unit, e.operator, e.status, info(e).cur, num(S.st[e.id]?.last_pm_meter ?? e.pm0), e.pm_unit === 'km' ? 'km' : 'giờ']));
  repSheet(wb, 'Nguyên giá, định mức', 'NGUYÊN GIÁ VÀ ĐỊNH MỨC THIẾT BỊ', now, [['Mã TB', 11, 'c'], ['Tên thiết bị', 30, 'l'], ['Nguyên giá (đ)', 17, 'r', N0, 1], ['Ngày đưa vào sử dụng', 13, 'c', DAY], ['Khấu hao (năm)', 10, 'c'], ['Đơn giá giờ máy (đ)', 14, 'r', N0], ['Định mức dầu (lít/giờ)', 12, 'r', N2], ['Chu kỳ BD', 9, 'r', N0], ['Thiết bị chính', 9, 'c'], ['Cần kiểm định', 9, 'c'], ['Cần bảo hiểm', 9, 'c'], ['Ghi chú', 30, 'l']],
    S.eq.map(e => [e.code, e.name, num(e.value), dt(e.buy_date), num(e.life_years), num(e.rate_hour), num(e.fuel_norm), num(e.pm_interval), C_K(e.is_main), C_K(e.need_kd), C_K(e.need_bh), e.note]));
  repSheet(wb, 'Định mức lọc, dầu', 'ĐỊNH MỨC LỌC, DẦU BẢO DƯỠNG', now, [['Model hoặc Mã TB', 18, 'l'], ['Số máy', 8, 'c'], ['Mã vật tư', 15, 'l'], ['Tên vật tư', 32, 'l'], ['Mã tương đương', 18, 'l'], ['ĐVT', 8, 'c'], ['Số lượng một lần', 11, 'r', N2], ['Thay ở', 11, 'c']],
    kitGroups().flatMap(([a, n, L]) => L.map(k => [a, n, k.part_code, k.part_name, k.equiv, k.unit, +k.qty, lvTxt(k.levels)])), false);
  repSheet(wb, 'Giờ, nhiên liệu', 'NHẬT KÝ GIỜ MÁY VÀ NHIÊN LIỆU', per, [['Ngày', 12, 'c', DAY], ['Mã TB', 11, 'c'], ['Tên thiết bị', 30, 'l'], ['Dự án, công trường', 22, 'l'], ['Đồng hồ', 11, 'r', N2], ['Tình trạng', 13, 'c'], ['Nhiên liệu (lít)', 12, 'r', N2, 1], ['Người nhập', 18, 'l'], ['Ghi chú', 30, 'l']],
    h.filter(x => inP(x.log_date)).map(x => [dt(x.log_date), code(x.equipment_id), nm(x.equipment_id), x.site, num(x.meter), HST[x.state], num(x.fuel), x.entered_by, x.note]));
  repSheet(wb, 'Bảo dưỡng', 'TỔNG HỢP BẢO DƯỠNG THIẾT BỊ', per, [['Ngày', 12, 'c', DAY], ['Mã TB', 11, 'c'], ['Tên thiết bị', 30, 'l'], ['Đồng hồ', 11, 'r', N2], ['Cấp BD', 8, 'c'], ['Nội dung', 48, 'l'], ['Chi phí (đ)', 15, 'r', N0, 1], ['Người thực hiện', 20, 'l']],
    m.filter(x => inP(x.done_date)).map(x => [dt(x.done_date), code(x.equipment_id), nm(x.equipment_id), +x.meter || null, x.cap || (+x.meter > 0 ? +x.level >= 500 ? 'C2' : 'C1' : ''), x.items, +x.cost, x.done_by]));
  repSheet(wb, 'Kiểm định, bảo hiểm', 'THEO DÕI KIỂM ĐỊNH, BẢO HIỂM THIẾT BỊ', now, [['Mã TB', 11, 'c'], ['Tên thiết bị', 30, 'l'], ['Loại', 12, 'c'], ['Số giấy', 18, 'l'], ['Đơn vị cấp', 28, 'l'], ['Ngày cấp', 12, 'c', DAY], ['Ngày hết hạn', 12, 'c', DAY], ['Còn lại (ngày)', 10, 'r', N0], ['Chi phí (đ)', 15, 'r', N0, 1]],
    c.map(x => [code(x.equipment_id), nm(x.equipment_id), x.kind === 'BH' ? 'Bảo hiểm' : 'Kiểm định', x.number, x.issuer, dt(x.issue_date), dt(x.expiry_date), diff(today(), x.expiry_date), +x.cost]));
  repSheet(wb, 'Chi tiết sửa chữa', 'CHI TIẾT SỬA CHỮA THIẾT BỊ', per, [['Ngày', 12, 'c', DAY], ['Mã TB', 11, 'c'], ['Tên thiết bị', 28, 'l'], ['Nội dung', 36, 'l'], ['ĐVT', 8, 'c'], ['KL', 8, 'r', N2], ['Đơn giá (đ)', 14, 'r', N0], ['Thành tiền (đ)', 16, 'r', N0, 1], ['Loại TT', 11, 'c'], ['Nhà cung cấp', 20, 'l'], ['Dự án', 20, 'l'], ['Ngày hoàn ứng', 12, 'c']],
    r.filter(x => inP(x.repair_date)).flatMap(x => {
      const nt = k => (String(x.note || '').match(new RegExp(k + ':\\s*([^;]+)', 'i')) || [])[1]?.trim() || '', it = (x.repair_items || []).map(i => [i.part_name || x.title, i.unit, i.qty == null ? 1 : +i.qty, +i.unit_price || 0]);
      if (+x.labor_cost) it.push(['Nhân công: ' + (x.title || 'Sửa chữa'), 'Lần', 1, +x.labor_cost]); if (!it.length) it.push([x.title, '', null, null]);
      return it.map(([a, u, n, p]) => [dt(x.repair_date), code(x.equipment_id), nm(x.equipment_id), a, u, n, p, n == null ? null : n * p, nt('Thanh toán'), x.workshop, x.site, nt('Hoàn ứng')]); }));
  const byP = Object.fromEntries(stock.map(x => [x.id, x]));
  repSheet(wb, 'Nhập xuất kho', 'TỔNG HỢP NHẬP, XUẤT KHO VẬT TƯ', per, [['Ngày', 12, 'c', DAY], ['Số phiếu', 13, 'c'], ['Loại', 8, 'c'], ['Bên giao, người nhận', 22, 'l'], ['Công trường', 20, 'l'], ['Mã hàng', 14, 'l'], ['Tên hàng', 30, 'l'], ['ĐVT', 8, 'c'], ['Số lượng', 10, 'r', N2], ['Đơn giá (đ)', 13, 'r', N0], ['Mã TB nhận', 11, 'c'], ['Ghi chú', 26, 'l']],
    kmv.filter(x => inP(x.move_date)).map(x => { const p = byP[x.part_id] || {}, d = x.doc || {}; return [dt(x.move_date), d.doc_no || (x.maint_id ? 'Phiếu BD' : ''), x.qty < 0 ? 'Xuất' : 'Nhập', d.partner || x.receiver, x.site || d.site, p.code, p.name, p.unit, Math.abs(+x.qty), num(x.unit_price), x.equipment_id ? code(x.equipment_id) : '', x.note]; }));
  if (stock.length) repSheet(wb, 'Tồn kho', 'TỒN KHO PHỤ TÙNG, VẬT TƯ', now, [['Mã hàng', 14, 'l'], ['Tên hàng', 32, 'l'], ['Loại hàng', 16, 'l'], ['ĐVT', 8, 'c'], ['Tồn kho', 10, 'r', N2], ['Tồn tối thiểu', 10, 'r', N2], ['Đơn giá (đ)', 13, 'r', N0], ['Giá trị tồn (đ)', 16, 'r', N0, 1], ['Vị trí', 14, 'l'], ['Dùng cho máy', 20, 'l'], ['Tình trạng', 13, 'c']],
    stock.map(x => [x.code, x.name, x.category, x.unit, +x.on_hand, +x.min_qty, +x.unit_price, Math.max(0, x.on_hand) * x.unit_price, x.location, x.fits, +x.min_qty > 0 && +x.on_hand <= +x.min_qty ? 'Cần đặt thêm' : 'Đủ']));

  // sheet ẩn: bản chụp đủ mọi bảng để tải file này lên lại khi mất dữ liệu. Chỉ kèm khi xuất ở Quản trị; file xuất ở trang báo cáo để gửi đi thì không kèm
  let bk = null;
  if (full && !ro()) { bk = await snapshot(BK_TABLES.filter(t => t !== 'tb_members')); const s = wb.addWorksheet(RS_SHEET, { state: 'hidden', properties: { tabColor: { argb: 'FF9CA3AF' } } });
    s.columns = [{ width: 22 }, { width: 8 }, { width: 90 }];
    s.addRow(['Web dùng sheet này để khôi phục khi bạn tải file lên lại. Không sửa, không xóa. Sửa số liệu ở các sheet khác không làm đổi sheet này.']).font = { bold: true, color: { argb: RED } };
    s.addRow(['Bảng', 'Phần', 'Dữ liệu']).font = { bold: true };
    const { tables, ...meta } = bk; for (const [t, v] of [['_meta', meta], ...Object.entries(tables)]) cellCut(JSON.stringify(v)).forEach((x, i) => s.addRow([t, i + 1, x])); }

  xlFixInt(wb); const buf = await wb.xlsx.writeBuffer(), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = `bao-cao-thiet-bi-${from}-den-${to}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  if (bk) { await q(sb.from('tb_settings').update({ last_backup_at: bk.created_at }).eq('id', 1)); S.set.last_backup_at = bk.created_at; await render(false); }
  toast('Đã xuất báo cáo');
}
let XP = null; // kế hoạch nhập
async function parseImport(file) {
  XP = null;
  if (/\.json$/i.test(file.name)) { let bk; try { bk = JSON.parse(await file.text()); } catch { throw new Error('Tệp sao lưu bị hỏng hoặc tải về chưa đủ'); } XP = await restorePlan(bk, file.name); return; }
  await xlsxLib();
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  if (wb.SheetNames.includes(RS_SHEET)) { XP = await restorePlan(readSnap(wb.Sheets[RS_SHEET]), file.name); return; }
  if (wb.SheetNames.includes('Danh sách thiết bị')) throw new Error('đây là file báo cáo để in, gửi, không kèm dữ liệu khôi phục. Hãy dùng file xuất ở Quản trị, mục 3');
  const tb = readSheet(wb, 'ThietBi', TB_COLS), gio = readSheet(wb, 'GioHoatDong'), bd = readSheet(wb, 'BaoDuong'), gt = readSheet(wb, 'KiemDinh_BaoHiem'), scNew = readSheet(wb, 'Chi_tiet_sc'), scOld = readSheet(wb, 'SuaChua', XS_SC_OLD), kx = readSheet(wb, 'NhapXuatKho'), da = readSheet(wb, 'DuAn'), vt = readSheet(wb, 'VatTuBD'), dmL = readSheet(wb, 'DinhMucBD'), dmM = readSheet(wb, 'DinhMucBD', KM_COLS);
  const str = v => String(v ?? '').trim();
  const codeMap = new Map([...S.eq.map(e => [norm(e.code), e.code]), ...tb.map(r => [norm(r.code), String(r.code).trim()])]);
  const resCode = c => codeMap.get(norm(c)) || null;
  const err = [], ok = r => { const c = resCode(r.code); if (!c) { const raw = String(r.code).trim(), nm = String(r.eq_name || '').trim(); err.push(`Mã TB "${raw}"${nm ? ' (' + nm + ')' : ''} chưa có trong danh sách thiết bị`); return false; } r.code = c; return true; };
  const eq = tb.filter(r => String(r.name).trim() || S.byCode[String(r.code).trim()]).map(r => { const o = { code: String(r.code).trim() }; for (const [k] of XS.ThietBi) { if (k === 'code') continue; const v = r[k]; if (v === '' || v == null) continue; o[k] = ['meter0', 'pm0', 'pm_interval', 'year', 'fuel_norm', 'value', 'life_years', 'rate_hour'].includes(k) ? xnum(v) : k === 'buy_date' ? xdate(v) || null : ['need_kd', 'need_bh'].includes(k) ? yes(v) : String(v).trim(); } return o; });
  // máy đã có trên web: giữ nguyên Giờ đồng hồ hiện tại, Giờ BD gần nhất đang có (giờ thật tính theo số đã nhập hằng ngày), không ghi đè từ file
  const keep = [];
  for (const o of eq) { const w = S.byCode[resCode(o.code) || o.code]; if (!w) continue;
    for (const [k, t] of [['meter0', 'Giờ đồng hồ'], ['pm0', 'Giờ BD gần nhất']]) if (k in o && w[k] != null && +w[k] !== +o[k]) { keep.push(`${w.code}: ${t} web ${nf(+w[k])}, file ${nf(+o[k])}`); delete o[k]; } }
  const hours = gio.filter(ok).map(r => ({ code: r.code, log_date: xdate(r.log_date), meter: xnum(r.meter), state: /^[LCHB]$/i.test(String(r.state).trim()) ? String(r.state).trim().toUpperCase() : 'L', fuel: xnum(r.fuel), note: String(r.note || '') || null })).filter(r => r.log_date || err.push(`Giờ hoạt động của ${r.code}: ngày không hợp lệ`) && false);
  const parseCap = v => { const s = String(v ?? '').trim().toUpperCase(); if (s === 'C1') return { cap: 'C1', level: 250 }; if (s === 'C2') return { cap: 'C2', level: 500 }; const n = xnum(v) || 250; return { cap: n >= 500 ? 'C2' : 'C1', level: n }; };
  const maint = bd.filter(ok).map(r => { const cl = parseCap(r.level); return { code: r.code, done_date: xdate(r.done_date), meter: xnum(r.meter) ?? 0, level: cl.level, cap: cl.cap, items: String(r.items || '') || null, cost: xnum(r.cost) || 0, done_by: String(r.done_by || '') || null }; }).filter(r => r.done_date || err.push(`Bảo dưỡng của ${r.code}: ngày không hợp lệ`) && false);
  // lần bảo dưỡng gần nhất khai ở ThietBi: ghi thành một lần bảo dưỡng để web biết lần tới là C1 hay C2; web đã có lần cùng ngày hoặc mới hơn thì bỏ qua
  for (const r of tb) { const cap = str(r.pm_cap).toUpperCase(), day = str(r.pm_date), code = resCode(r.code), meter = xnum(r.pm0); if (!cap && !day) continue;
    const d = xdate(r.pm_date); if (!d || !/^C[12]$/.test(cap) || !(meter > 0)) { err.push(`${code}: lần BD gần nhất cần đủ giờ, ngày và cấp C1/C2; thiếu thì web coi lần tới là C1`); continue; }
    const eid = S.byCode[code]?.id; if (eid && (S.caps || []).some(m => m.equipment_id === eid)) { if (!(S.caps || []).some(m => m.equipment_id === eid && m.done_date >= d)) keep.push(`${code}: đã có lịch sử bảo dưỡng trên web, lần BD ${cap} ngày ${fd(d)} trong file không ghi thêm, hãy nhập phiếu trên web`); continue; }
    maint.push({ code, done_date: d, meter, ...parseCap(cap), items: capTxt(cap) + ' (khai ban đầu)', cost: 0, done_by: null }); }
  const certs = gt.filter(ok).map(r => ({ code: r.code, kind: /^b/i.test(norm(r.kind)) ? 'BH' : 'KD', number: String(r.number || '') || null, issuer: String(r.issuer || '') || null, issue_date: xdate(r.issue_date) || null, expiry_date: xdate(r.expiry_date), cost: xnum(r.cost) || 0 })).filter(r => r.expiry_date || err.push(`Giấy tờ của ${r.code}: thiếu ngày hết hạn`) && false);
  for (const [k, col, t] of [['KD', 'need_kd', 'kiểm định'], ['BH', 'need_bh', 'bảo hiểm']]) for (const o of eq) if (o[col] === false && certs.some(c => c.kind === k && c.code === o.code)) err.push(`${o.code}: cột Cần ${t} ghi K (Không) nhưng sheet KiemDinh_BaoHiem có giấy ${t}`);
  // dự án mới lấy từ cột Dự án của sheet ThietBi (và sheet DuAn của file cũ); tên chỉ khác dấu, khác cách viết với dự án đã có thì không thêm
  const pjNew = [];
  if (pjOn()) for (const r of [...da, ...eq.filter(o => o.site).map(o => ({ code: o.site }))]) { const name = str(r.code).replace(/\s+/g, ' '); if (pjFind(name) || pjNew.some(x => nk(x.name) === nk(name))) continue;
    const near = [...S.pj, ...pjNew].find(x => norm(x.name) === norm(name)); if (near) { err.push(`Dự án "${name}" gần trùng với "${near.name}", không thêm`); continue; }
    pjNew.push({ name, note: str(r.note) || null }); }
  // danh mục vật tư (VatTuBD) và định mức theo model hoặc mã máy (DinhMucBD)
  const vtBy = {}, partsWeb = vt.length || dmL.length || kx.length ? (await all('tb_parts', 'id,code,name,unit,category,unit_price,company_id', x => x.order('id'))).filter(x => coOk(x.company_id)) : [];
  for (const r of vt) { const code = str(r.code), name = str(r.part_name), k = norm(code); if (!name) { err.push(`VatTuBD: mã ${code} thiếu tên vật tư`); continue; }
    if (vtBy[k]) { err.push(`VatTuBD: mã ${code} bị trùng, chỉ lấy dòng đầu`); continue; }
    const gc = guessCat(name), rc = norm(r.category); vtBy[k] = { code, name, equiv: str(r.equiv) || null, unit: str(r.unit) || gc.unit || 'cái', category: CATS.find(c => rc && (norm(c) === rc || norm(c.split(',')[0]) === rc)) || gc.cat, levels: str(r.levels), unit_price: xnum(r.unit_price) || 0 }; }
  // file mẫu mới: mỗi model một dòng nhiều cột; file cũ và file xuất báo cáo: mỗi vật tư một dòng
  const wide = dmM.some(r => KM.some(([k]) => str(r[k]) || str(r[k + '_q']))), dm = !wide ? dmL : dmM.flatMap(r => kmRows(r, partsWeb, t => err.push(`DinhMucBD, ${str(r.code)}: ${t}`)).map(x => ({ code: r.code, ...x })));
  if (wide) for (const x of dm) { const k = norm(x.part_code); if (k) vtBy[k] ??= { code: x.part_code, name: x.part_name, equiv: x.equiv || null, unit: x.unit, category: guessCat(x.part_name).cat, levels: x.levels, unit_price: 0 }; }
  const vtOf = c => { const k = norm(c); return k ? vtBy[k] || partsWeb.find(p => norm(p.code) === k) || null : null; }, used = new Set();
  const mach = new Map(S.eq.map(e => [e.code, { code: e.code, model: e.model }])); for (const o of eq) { const c = resCode(o.code) || o.code; mach.set(c, { code: c, model: o.model ?? mach.get(c)?.model }); }
  const byTarget = {};
  for (const r of dm) { const t = str(r.code), pc = str(r.part_code), p = vtOf(pc), name = str(r.part_name) || p?.name || '', qty = xnum(r.qty), where = `DinhMucBD, ${t}`;
    if (!name) { err.push(pc ? `${where}: mã vật tư ${pc} chưa có ở sheet VatTuBD` : `${where}: có dòng thiếu mã và tên vật tư`); continue; }
    if (!(qty > 0)) { err.push(`${where}, ${name}: thiếu số lượng`); continue; }
    const g = byTarget[norm(t)] ??= { t, rows: [] }, row = { part_name: name, part_code: pc || null, equiv: str(r.equiv) || p?.equiv || null, unit: str(r.unit) || p?.unit || guessCat(name).unit || 'cái', qty, levels: lvOf(str(r.levels) || p?.levels, name) };
    if (g.rows.some(x => norm(kKey(x)) === norm(kKey(row)))) { err.push(`${where}: ${name} bị ghi hai lần, chỉ lấy dòng đầu`); continue; }
    if (pc) used.add(norm(pc)); g.rows.push({ ...row, sort: g.rows.length }); }
  const kitBy = new Map(), own = new Set();
  for (const [k, g] of Object.entries(byTarget)) { const one = [...mach.values()].find(m => norm(m.code) === k);
    if (one) { own.add(one.code); kitBy.set(one.code, { from: 'riêng', rows: g.rows }); continue; }
    const L = [...mach.values()].filter(m => m.model && norm(m.model) === k); if (!L.length) err.push(`DinhMucBD: "${g.t}" không khớp Model hay Mã TB nào`);
    for (const m of L) if (!own.has(m.code)) kitBy.set(m.code, { from: 'model ' + g.t, rows: g.rows }); }
  const kSig = L => JSON.stringify(L.map(k => [k.part_name, k.part_code || '', k.equiv || '', k.unit, +k.qty, k.levels]));
  const kitsAll = [...kitBy].map(([code, k]) => ({ code, ...k, old: S.kitsBy?.[S.byCode[code]?.id] || [] })), kits = kitsAll.filter(k => kSig(k.rows) !== kSig(k.old));
  // chỉ đưa vào kho vật tư mới có dùng ở định mức hoặc có đơn giá; danh mục điền sẵn chưa dùng thì bỏ qua
  const partsNew = Object.entries(vtBy).filter(([k, p]) => (used.has(k) || p.unit_price > 0) && !partsWeb.some(w => norm(w.code) === k)).map(([, { code, name, unit, category, unit_price }]) => ({ code, name, unit, category, unit_price }));
  // lần bảo dưỡng, giấy tờ đã nhập tay trên web thì bỏ qua, không ghi thêm dòng thứ hai
  if (maint.length || certs.length) {
    const [exM, exC] = await Promise.all([all('tb_maintenance', 'id,equipment_id,done_date,meter,cost,import_key', x => x.order('id')), all('tb_certificates', 'id,equipment_id,kind,number,expiry_date,import_key', x => x.order('id'))]);
    const cd = id => S.byId[id]?.code, mS = new Set(exM.filter(m => !m.import_key?.startsWith('BD|')).map(m => [cd(m.equipment_id), m.done_date, +m.meter, Math.round(+m.cost || 0)].join('|'))), cS = new Set(exC.filter(c => !c.import_key).map(c => [cd(c.equipment_id), c.kind, norm(c.number), c.expiry_date].join('|')));
    const drop = (a, f) => { for (let i = a.length - 1; i >= 0; i--) if (f(a[i])) a.splice(i, 1); };
    drop(maint, m => mS.has([m.code, m.done_date, +m.meter, Math.round(m.cost)].join('|'))); drop(certs, c => cS.has([c.code, c.kind, norm(c.number), c.expiry_date].join('|')));
  }
  const reps = {};
  // 1) đọc sheet Chi_tiet_sc chuẩn công ty (16 cột, gộp theo Mã TB + Ngày + Dự án + Loại TT + Ngày hoàn ứng)
  const sc2 = {};
  for (const r of scNew.filter(ok)) {
    const d = xdate(r.repair_date); if (!d) { err.push(`Chi_tiet_sc của ${r.code}: thiếu hoặc sai định dạng ngày`); continue; }
    const part = String(r.part_name || '').trim(); if (!part) continue;
    const site = String(r.site || '').trim() || null, pt = String(r.pay_type || '').trim(), ncc = String(r.workshop || '').trim();
    const hu = r.reimburse_date instanceof Date ? fd(xdate(r.reimburse_date)) : typeof r.reimburse_date === 'number' && r.reimburse_date > 30000 ? fd(xdate(r.reimburse_date)) : String(r.reimburse_date || '').trim();
    const q0 = xnum(r.qty), p0 = xnum(r.unit_price), amt = xnum(r.amount), tot = xnum(r.total);
    let qty = q0 ?? 1, unit_price = p0 ?? 0;
    if (q0 != null && p0 != null) { qty = q0; unit_price = p0; }
    else if (amt != null && amt !== 0) { qty = q0 || 1; unit_price = amt / (q0 || 1); }
    else if (tot != null && tot !== 0) { qty = 1; unit_price = tot; }
    const gkey = `2|${r.code}|${d}|${nk(site)}|${nk(pt)}|${nk(hu)}`;
    const g = sc2[gkey] ??= { code: r.code, repair_date: d, title: '', meter: null, labor_cost: 0, workshop: null, site, down_days: 0, note: null, items: [], _nccs: new Set(), _pt: pt, _hu: hu };
    if (ncc) g._nccs.add(ncc);
    g.items.push({ part_name: part, part_code: null, qty, unit: String(r.unit || '').trim() || null, unit_price });
  }
  for (const [gkey, g] of Object.entries(sc2)) {
    if (!g.items.length) continue;
    const nccs = [...g._nccs];
    g.title = g.items.length === 1 ? g.items[0].part_name : `${g.items[0].part_name} (+${g.items.length - 1} mục)`;
    g.workshop = nccs.length ? nccs.slice(0, 3).join(', ') : null;
    g.note = [g._pt ? 'Thanh toán: ' + g._pt : '', g._hu ? 'Hoàn ứng: ' + g._hu : ''].filter(Boolean).join('; ') || null;
    const totAmt = Math.round(sum(g.items, i => i.qty * i.unit_price));
    const ikey = `${g.code}|${g.repair_date}|${nk(g.site)}|${nk(g._pt)}|${nk(g._hu)}|${totAmt}|${g.items.length}`;
    delete g._nccs; delete g._pt; delete g._hu;
    g._ikey = 'SC2|' + ikey;
    reps[ikey] = g;
  }
  // 2) giữ tương thích ngược với sheet SuaChua mẫu cũ
  for (const r of scOld.filter(ok)) {
    const d = xdate(r.repair_date), t = String(r.title || '').trim() || 'Sửa chữa'; if (!d) { err.push(`Sửa chữa của ${r.code}: ngày không hợp lệ`); continue; }
    const key = r.code + '|' + d + '|' + t;
    const g = reps[key] ??= { code: r.code, repair_date: d, title: t, meter: null, labor_cost: 0, workshop: null, site: null, down_days: 0, note: null, items: [], _ikey: 'SC|' + key };
    if (xnum(r.meter) != null) g.meter = xnum(r.meter); g.labor_cost += xnum(r.labor_cost) || 0; g.down_days = Math.max(g.down_days, xnum(r.down_days) || 0);
    if (String(r.workshop).trim()) g.workshop = String(r.workshop).trim(); if (String(r.site ?? '').trim()) g.site = String(r.site).trim(); if (String(r.note).trim()) g.note = String(r.note).trim();
    if (String(r.part_name).trim()) g.items.push({ part_name: String(r.part_name).trim(), part_code: String(r.part_code || '').trim() || null, qty: xnum(r.qty) ?? 1, unit: String(r.unit || '').trim() || null, unit_price: xnum(r.unit_price) || 0 });
  }
  // tách dầu, nhớt, lọc, mỡ ra chi phí bảo dưỡng; phần còn lại giữ là sửa chữa
  const pmMvAll = [];
  for (const [key, g] of Object.entries(reps)) { const pm = g.items.filter(i => isPmPart(i.part_name)); if (!pm.length) continue;
    const rest = g.items.filter(i => !isPmPart(i.part_name)), all = !rest.length;
    pmMvAll.push({ key, code: g.code, done_date: g.repair_date, meter: g.meter, eng: pm.some(i => isEngOil(i.part_name)), cap: pm.some(i => isEngOil(i.part_name)) && pm.some(i => /lọc|loc/i.test(i.part_name)) ? 'C2' : 'C1', items: pm.map(i => `${i.part_name} ${nf(i.qty, 2)} ${i.unit || ''}`.trim()).join('; '), cost: sum(pm, i => i.qty * i.unit_price) + (all ? g.labor_cost : 0), done_by: g.workshop, note: 'Tách từ sửa chữa: ' + g.title, all });
    g.items = rest; if (all) delete reps[key]; else if (g._ikey?.startsWith('SC2|')) g.title = g.items.length === 1 ? g.items[0].part_name : `${g.items[0].part_name} (+${g.items.length - 1} mục)`; }
  // kiểm tra các phiếu sửa chữa đã có trên hệ thống (khớp import_key, tiêu đề, hoặc cùng máy + ngày + tổng tiền) -> chỉ nhập mục mới, bỏ qua mục đã tồn tại
  let repsNew = Object.entries(reps), repsSkip = [], pmMv = pmMvAll, pmMvSkip = [];
  if (repsNew.length || pmMvAll.length) {
    const [exRep, exPm] = await Promise.all([
      all('tb_repairs', 'equipment_id,repair_date,title,labor_cost,import_key,repair_items:tb_repair_items(qty,unit_price)').catch(() => []),
      all('tb_maintenance', 'equipment_id,done_date,cost,import_key').catch(() => [])
    ]);
    const exRepKey = new Set(exRep.map(r => r.import_key).filter(Boolean));
    const exRepSig = new Set(exRep.map(r => { const c = S.byId[r.equipment_id]?.code; return c ? `${c}|${r.repair_date}|${nk(r.title)}` : ''; }).filter(Boolean));
    const exRepAmt = new Set(exRep.map(r => { const c = S.byId[r.equipment_id]?.code, t = Math.round(rTotal(r)); return c && t ? `${c}|${r.repair_date}|${t}` : ''; }).filter(Boolean));
    const exPmKey = new Set(exPm.map(m => m.import_key).filter(Boolean));
    const exPmAmt = new Set(exPm.map(m => { const c = S.byId[m.equipment_id]?.code, t = Math.round(+m.cost || 0); return c && t ? `${c}|${m.done_date}|${t}` : ''; }).filter(Boolean));
    const hasRep = (k, g) => { const t = Math.round(sum(g.items, i => i.qty * i.unit_price) + (g.labor_cost || 0)); return exRepKey.has(g._ikey || 'SC|' + k) || exRepSig.has(`${g.code}|${g.repair_date}|${nk(g.title)}`) || (t !== 0 && exRepAmt.has(`${g.code}|${g.repair_date}|${t}`)); };
    const hasPm = x => { const t = Math.round(x.cost || 0); return exPmKey.has('SCBD|' + x.key) || (t !== 0 && exPmAmt.has(`${x.code}|${x.done_date}|${t}`)); };
    repsSkip = repsNew.filter(([k, g]) => hasRep(k, g));
    repsNew = repsNew.filter(([k, g]) => !hasRep(k, g));
    pmMvSkip = pmMvAll.filter(hasPm);
    pmMv = pmMvAll.filter(x => !hasPm(x));
  }
  const docs = {};
  for (const r of kx) {
    const d = xdate(r.doc_date), out = /^x/i.test(norm(r.kind)), no = String(r.code).trim(), pc = str(r.part_code), vp = vtOf(pc), nm = str(r.part_name) || vp?.name || '', qty = xnum(r.qty);
    if (!d) { err.push(`Phiếu kho ${no}: ngày không hợp lệ`); continue; }
    if (!nm && !pc) { err.push(`Phiếu kho ${no}: thiếu tên hàng`); continue; }
    if (!(qty > 0)) { err.push(`Phiếu kho ${no}, ${nm || pc}: số lượng phải lớn hơn 0`); continue; }
    const ecRaw = String(r.eq || '').trim(), ec = ecRaw ? resCode(ecRaw) : null;
    if (ecRaw && !ec) err.push(`Phiếu kho ${no}: Mã TB "${ecRaw}" chưa có, dòng vẫn nhập nhưng không gắn máy`);
    const g = docs[no + '|' + d + '|' + (out ? 'X' : 'N')] ??= { doc_no: no, doc_date: d, kind: out ? 'xuat' : 'nhap', partner: String(r.partner || '').trim() || null, site: String(r.site || '').trim() || null, note: null, lines: [] };
    if (String(r.note).trim() && !g.note) g.note = String(r.note).trim();
    const gc = guessCat(nm); const rc = norm(r.category || vp?.category); g.lines.push({ code: pc || null, name: nm || pc, category: CATS.find(c => rc && (norm(c) === rc || norm(c.split(',')[0]) === rc)) || gc.cat, unit: str(r.unit) || vp?.unit || gc.unit || 'cái', qty, unit_price: xnum(r.unit_price) ?? (out ? null : +vp?.unit_price || null), eq: ec });
  }
  const ns = [...eq.map(o => o.site), ...repsNew.map(([, g]) => g.site), ...Object.values(docs).map(g => g.site)].map(x => String(x || '').trim()).filter(Boolean);
  const newSites = pjOn() ? [...new Map(ns.filter(x => !pjFind(x) && !pjNew.some(p => nk(p.name) === nk(x))).map(x => [nk(x), x])).values()] : [];
  XP = { eq, hours, maint, certs, pmMv, pmMvSkip, reps: repsNew, repsSkip, docs: Object.values(docs), err: [...new Set(err)], name: file.name, newSites, pjNew, partsNew, kits, keep, kitSame: kitsAll.length - kits.length };
}
async function runImport(say) {
  if (XP.rs) return runRestore(say, !!$('#rs-ov')?.checked);
  const P = XP; let n = 0;
  if (P.newSites?.length) throw new Error(`Có ${P.newSites.length} tên dự án chưa có trong Danh mục dự án (${P.newSites.join(', ')}). Hãy sửa đúng tên trong file Excel hoặc thêm trước tại Thiết bị → Danh mục dự án.`);
  if (P.pjNew?.length) { say('Đang thêm dự án…'); await q(sb.from('tb_projects').insert(P.pjNew.map(x => ({ ...x, active: true, kind: /^kho/i.test(x.name) ? 'kho' : /^xưởng/i.test(x.name) ? 'xuong' : 'du_an', company_id: F.co || null })))); }
  say('Đang nhập thiết bị…');
  for (const o of P.eq) { if (!o.company_id && !S.byCode[o.code]) o.company_id = defCo(); await q(sb.from('tb_equipment').upsert(o, { onConflict: 'code' })); n++; }
  await loadCore();
  const id = c => S.byCode[c]?.id;
  const chunks = (a, k = 400) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
  if (P.partsNew?.length) { say('Đang thêm danh mục vật tư…'); for (const c of chunks(P.partsNew)) await q(sb.from('tb_parts').insert(c.map(x => ({ ...x, company_id: defCo() })))); }
  let kitN = 0;
  if (P.kits?.length) { say('Đang nhập định mức lọc, dầu…');
    for (const k of P.kits) { const eid = id(k.code); if (!eid) continue; if (k.old.length && !P.kitReplace) continue; // máy đã có định mức: chỉ thay khi người nhập đã tick; ghi định mức mới xong mới xóa cái cũ, để lỗi giữa chừng không làm mất định mức
      const old = await q(sb.from('tb_pm_kits').select('id').eq('equipment_id', eid));
      await q(sb.from('tb_pm_kits').insert(k.rows.map(r => ({ ...r, equipment_id: eid })))); if (old.length) await q(sb.from('tb_pm_kits').delete().in('id', old.map(o => o.id))); kitN++; } }
  say('Đang nhập giờ hoạt động…');
  const hmap = {}; P.hours.forEach(({ code, ...r }) => id(code) && (hmap[id(code) + r.log_date] = { equipment_id: id(code), ...r }));
  // ngày đã có số giờ trên web thì giữ nguyên, chỉ thêm ngày chưa có
  const hv = Object.values(hmap), have = new Set();
  for (const c of chunks([...new Set(hv.map(r => r.equipment_id))], 100)) (await all('tb_hour_logs', 'equipment_id,log_date', x => x.in('equipment_id', c))).forEach(x => have.add(x.equipment_id + x.log_date));
  const hNew = hv.filter(r => !have.has(r.equipment_id + r.log_date));
  for (const c of chunks(hNew)) await q(sb.from('tb_hour_logs').insert(c));
  say('Đang nhập bảo dưỡng, giấy tờ…');
  const mk = (a, f) => Object.values(Object.fromEntries(a.filter(r => id(r.code)).map(({ code, ...r }) => { const o = { equipment_id: id(code), ...r, import_key: f(code, r) }; return [o.import_key, o]; })));
  for (const c of chunks(mk(P.maint, (c, r) => ['BD', c, r.done_date, r.meter, r.level].join('|')))) await q(sb.from('tb_maintenance').upsert(c, { onConflict: 'import_key' }));
  for (const c of chunks(mk(P.certs, (c, r) => ['GT', c, r.kind, r.number || '', r.expiry_date].join('|')))) await q(sb.from('tb_certificates').upsert(c, { onConflict: 'import_key' }));
  // Sửa chữa: CHỈ THÊM MỚI những lần sửa chữa chưa có trên hệ thống, tuyệt đối không ghi đè / xóa phiếu đã có
  say('Đang kiểm tra và nhập sửa chữa mới…');
  let repAdded = 0, repSkipped = P.repsSkip?.length || 0, pmAdded = 0, pmSkipped = P.pmMvSkip?.length || 0;
  if (P.reps.length) {
    const exRep = await all('tb_repairs', 'equipment_id,repair_date,title,labor_cost,import_key,repair_items:tb_repair_items(qty,unit_price)').catch(() => []);
    const exRepKey = new Set(exRep.map(r => r.import_key).filter(Boolean));
    const exRepSig = new Set(exRep.map(r => `${r.equipment_id}|${r.repair_date}|${nk(r.title)}`));
    const exRepAmt = new Set(exRep.map(r => { const t = Math.round(rTotal(r)); return t ? `${r.equipment_id}|${r.repair_date}|${t}` : ''; }).filter(Boolean));
    const rows = P.reps.filter(([k, g]) => {
      const eid = id(g.code); if (!eid) return false;
      const ik = g._ikey || 'SC|' + k, t = Math.round(sum(g.items, i => i.qty * i.unit_price) + (g.labor_cost || 0));
      if (exRepKey.has(ik) || exRepSig.has(`${eid}|${g.repair_date}|${nk(g.title)}`) || (t !== 0 && exRepAmt.has(`${eid}|${g.repair_date}|${t}`))) { repSkipped++; return false; }
      return true;
    }).map(([k, g]) => { const { code, items, _ikey, ...r } = g; return { row: { equipment_id: id(code), ...r, import_key: _ikey || 'SC|' + k, approval: 'duyet', approved_by: 'Nhập Excel', approved_at: new Date().toISOString() }, items }; });
    for (const c of chunks(rows, 200)) {
      const got = await q(sb.from('tb_repairs').insert(c.map(x => x.row)).select('id, import_key'));
      const byKey = Object.fromEntries(got.map(g => [g.import_key, g.id]));
      const items = c.flatMap(x => x.items.map(i => ({ ...i, repair_id: byKey[x.row.import_key] })));
      for (const ic of chunks(items, 500)) await q(sb.from('tb_repair_items').insert(ic));
    }
    repAdded = rows.length;
  }
  if (P.pmMv?.length) {
    say('Đang tách dầu, lọc mới sang bảo dưỡng…');
    const exPm = await all('tb_maintenance', 'equipment_id,done_date,cost,import_key').catch(() => []);
    const exPmKey = new Set(exPm.map(m => m.import_key).filter(Boolean));
    const exPmAmt = new Set(exPm.map(m => { const t = Math.round(+m.cost || 0); return t ? `${m.equipment_id}|${m.done_date}|${t}` : ''; }).filter(Boolean));
    const mv = P.pmMv.filter(x => { const eid = id(x.code); if (!eid) return false; const t = Math.round(x.cost || 0); if (exPmKey.has('SCBD|' + x.key) || (t !== 0 && exPmAmt.has(`${eid}|${x.done_date}|${t}`))) { pmSkipped++; return false; } return true; }), out = [];
    for (const x of mv) { let m = x.eng ? x.meter : 0; if (x.eng && m == null) { const h = await q(sb.from('tb_hour_logs').select('meter').eq('equipment_id', id(x.code)).lte('log_date', x.done_date).gt('meter', 0).order('log_date', { ascending: false }).limit(1)); m = h[0] ? +h[0].meter : 0; }
      out.push({ equipment_id: id(x.code), done_date: x.done_date, meter: m, level: x.eng && x.cap === 'C2' ? 500 : 250, cap: x.eng && m > 0 ? x.cap : null, items: x.items, cost: Math.round(x.cost), cost_sc: !(x.eng && m > 0) && isScOil(x.items), done_by: x.done_by || null, note: x.note, import_key: 'SCBD|' + x.key }); }
    for (const c of chunks(out)) await q(sb.from('tb_maintenance').insert(c));
    pmAdded = out.length;
  }
  if (P.docs.length) { say('Đang nhập phiếu kho…');
    const parts = (await q(sb.from('tb_parts').select('id, code, name, unit_price, company_id'))).filter(x => coOk(x.company_id));
    const find = l => parts.find(p => l.code && p.code && norm(p.code) === norm(l.code)) || parts.find(p => norm(p.name) === norm(l.name));
    for (const g of P.docs) {
      const old = await q(sb.from('tb_stock_docs').select('id').eq('doc_no', g.doc_no).eq('doc_date', g.doc_date).eq('kind', g.kind));
      if (old.length) { await q(sb.from('tb_stock_moves').delete().in('doc_id', old.map(o => o.id))); await q(sb.from('tb_stock_docs').delete().in('id', old.map(o => o.id))); }
      const { lines, ...h } = g, out = g.kind === 'xuat';
      const doc = await q(sb.from('tb_stock_docs').insert({ ...h, files: [], company_id: defCo() }).select().single());
      const mv = [];
      for (const l of lines) {
        let p = find(l);
        if (!p) { p = await q(sb.from('tb_parts').insert({ company_id: defCo(), code: l.code, name: l.name, unit: l.unit, category: l.category, unit_price: l.unit_price || 0 }).select('id, code, name, unit_price').single()); parts.push(p); }
        else if (!out && l.unit_price) await q(sb.from('tb_parts').update({ unit_price: l.unit_price }).eq('id', p.id));
        mv.push({ part_id: p.id, doc_id: doc.id, qty: out ? -l.qty : l.qty, kind: g.kind, move_date: g.doc_date, unit_price: l.unit_price, equipment_id: out && l.eq ? id(l.eq) || null : null, receiver: out ? g.partner : null, note: g.note, ...(S.stkSite !== null ? { site: g.site || null } : {}) });
      }
      await q(sb.from('tb_stock_moves').insert(mv));
    } }
  await loadCore();
  return `Đã nhập ${P.pjNew?.length ? P.pjNew.length + ' dự án mới, ' : ''}${n} thiết bị, ${kitN ? `định mức lọc dầu của ${kitN} máy, ` : ''}${P.partsNew?.length ? P.partsNew.length + ' vật tư mới, ' : ''}${hNew.length} dòng giờ${hv.length > hNew.length ? ` (giữ nguyên ${hv.length - hNew.length} ngày đã có trên web)` : ''}, ${P.maint.length} lần bảo dưỡng, ${P.certs.length} giấy tờ, ${repAdded} sửa chữa mới${repSkipped ? ` (bỏ qua ${repSkipped} sửa chữa đã có)` : ''}${pmAdded || pmSkipped ? `, ${pmAdded} dầu/lọc mới${pmSkipped ? ` (bỏ qua ${pmSkipped} đã có)` : ''}` : ''}, ${P.docs.length} phiếu kho.`;
}
// ---------- sao lưu: tải toàn bộ bảng dữ liệu về một tệp; ảnh, chứng từ không nằm trong tệp ----------
const BK_TABLES = ['tb_companies', 'tb_settings', 'tb_projects', 'tb_members', 'tb_equipment', 'tb_operators', 'tb_pm_tasks', 'tb_pm_kits', 'tb_pm_plan', 'tb_pm_req', 'tb_hour_logs', 'tb_maintenance', 'tb_certificates', 'tb_repairs', 'tb_repair_items', 'tb_rep_plan', 'tb_checks', 'tb_transfers', 'tb_parts', 'tb_stock_docs', 'tb_stock_moves', 'tb_files'];
const BK_DAYS = 7, bkAge = () => { const t = S.set?.last_backup_at; return t ? Math.floor((Date.now() - new Date(t)) / 864e5) : null; };
async function snapshot(list = BK_TABLES) {
  const tables = {}; for (const t of list) tables[t] = await all(t, '*', x => x.order('id')); // lỗi một bảng thì dừng, không tạo tệp thiếu
  return { app: BK_APP, version: 1, created_at: new Date().toISOString(), counts: Object.fromEntries(list.map(t => [t, tables[t].length])), tables };
}
async function backup() {
  toast('Đang tạo tệp sao lưu…'); const bk = await snapshot(), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(bk)], { type: 'application/json' }));
  a.download = `sao-luu-thiet-bi-${today()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  await q(sb.from('tb_settings').update({ last_backup_at: bk.created_at }).eq('id', 1)); await loadCore(); await render(true);
  toast(`Đã tạo tệp sao lưu ${nf(sum(Object.values(bk.counts), n => n))} dòng dữ liệu`);
}

// ---------- khôi phục: tải file đã xuất (Excel hoặc tệp sao lưu) lên lại để bù phần dữ liệu bị mất ----------
const BK_APP = 'qr-thiet-bi-ha-tang', RS_SHEET = 'DuLieuKhoiPhuc';
// cắt chuỗi JSON vừa một ô Excel (tối đa 32767 ký tự). Ký tự Excel có thể làm hỏng thì ghi dạng \uXXXX; không cắt ngay cạnh dấu cách vì Excel có thể bỏ mất
function cellCut(j) {
  j = j.replace(/[\ud800-\udfff\ufffe\uffff\u007f-\u009f]|_(?=x)/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const out = []; for (let i = 0; i < j.length;) { let k = Math.min(j.length, i + 32000); while (k < j.length && k > i + 1 && (j[k] === ' ' || j[k - 1] === ' ')) k--; out.push(j.slice(i, k)); i = k; } return out;
}
function readSnap(ws) {
  const txt = {}; for (const [t, , v] of XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }).slice(2)) if (t) txt[t] = (txt[t] || '') + v;
  try { const { _meta, ...tb } = txt; return { ...JSON.parse(_meta), tables: Object.fromEntries(Object.entries(tb).map(([t, v]) => [t, JSON.parse(v)])) }; }
  catch { throw new Error(`sheet ${RS_SHEET} đã bị sửa hoặc thiếu, không khôi phục được từ file này`); }
}
// thứ tự khôi phục (bảng gốc trước). nk: khóa nhận ra dòng đã có dù mã dòng khác; ref: cột trỏ sang bảng khác; own: dòng con, đi theo dòng cha
const low = v => String(v ?? '').trim().toLowerCase(), key = (...a) => a.some(v => v == null || v === '') ? null : a.join('|');
const RS = {
  tb_companies: { t: 'Công ty', nk: r => low(r.name) },
  tb_projects: { t: 'Dự án', nk: r => low(r.name), ref: { company_id: 'tb_companies' } },
  tb_equipment: { t: 'Thiết bị', nk: r => r.code, ref: { company_id: 'tb_companies' } },
  tb_operators: { t: 'Lái máy, chứng chỉ', ref: { equipment_id: 'tb_equipment', company_id: 'tb_companies' } },
  tb_pm_tasks: { t: 'Đầu việc bảo dưỡng', nk: r => key(r.grp_key, r.interval_h, low(r.task)) },
  tb_pm_kits: { t: 'Định mức lọc, dầu', ref: { equipment_id: 'tb_equipment' }, own: ['equipment_id'], empty: true },
  tb_hour_logs: { t: 'Giờ, nhiên liệu', nk: r => key(r.equipment_id, r.log_date), ref: { equipment_id: 'tb_equipment' }, day: 'log_date' },
  tb_maintenance: { t: 'Bảo dưỡng', nk: r => r.import_key, ref: { equipment_id: 'tb_equipment' }, day: 'done_date' },
  tb_certificates: { t: 'Kiểm định, bảo hiểm', nk: r => r.import_key, ref: { equipment_id: 'tb_equipment' } },
  tb_repairs: { t: 'Phiếu sửa chữa', nk: r => r.import_key, ref: { equipment_id: 'tb_equipment' }, day: 'repair_date' },
  tb_repair_items: { t: 'Vật tư sửa chữa', ref: { repair_id: 'tb_repairs' }, own: ['repair_id'] },
  tb_rep_plan: { t: 'Kế hoạch sửa chữa', ref: { equipment_id: 'tb_equipment', repair_id: 'tb_repairs' } },
  tb_pm_plan: { t: 'Kế hoạch bảo dưỡng', nk: r => key(r.period, r.equipment_id), ref: { equipment_id: 'tb_equipment' } },
  tb_pm_req: { t: 'Dự trù vật tư', nk: r => key(r.period, r.equipment_id, r.part_key), ref: { equipment_id: 'tb_equipment' } },
  tb_checks: { t: 'Kiểm tra trước ca', ref: { equipment_id: 'tb_equipment' } },
  tb_transfers: { t: 'Điều chuyển', ref: { equipment_id: 'tb_equipment', from_company: 'tb_companies', to_company: 'tb_companies' } },
  tb_parts: { t: 'Danh mục vật tư', nk: r => r.code, ref: { company_id: 'tb_companies' } },
  tb_stock_docs: { t: 'Phiếu kho', ref: { company_id: 'tb_companies' } },
  tb_stock_moves: { t: 'Dòng nhập, xuất kho', ref: { part_id: 'tb_parts', equipment_id: 'tb_equipment', doc_id: 'tb_stock_docs', maint_id: 'tb_maintenance' }, own: ['doc_id', 'maint_id'], day: 'move_date' },
  tb_files: { t: 'Liên kết ảnh, chứng từ', nk: r => r.path, ref: { equipment_id: 'tb_equipment' } },
  tb_settings: { t: 'Cài đặt' },
};
const RS_MUST = { tb_operators: [], tb_rep_plan: ['equipment_id'], tb_stock_moves: ['part_id'] }; // cột bắt buộc có dòng gốc; bảng khác: equipment_id, repair_id
const RS_SKIP = new Set(['id', 'created_at', 'updated_at', 'last_backup_at', 'lock_before']);
// so file với web: add = web đang thiếu; chg = có nhưng khác file; del = dòng con thừa so với file (chỉ xóa khi chọn đưa về đúng như file)
async function restorePlan(bk, name) {
  if (bk?.app !== BK_APP || !bk.tables || !bk.counts) throw new Error('đây không phải file sao lưu của web này');
  for (const [t, n] of Object.entries(bk.counts)) if (bk.tables[t]?.length !== n) throw new Error('file sao lưu bị thiếu dữ liệu, không dùng được');
  const P = { rs: true, bk, name, at: bk.created_at, add: {}, chg: {}, del: {}, link: {}, have: {}, eqSt: [], lost: 0 }, map = {}, isNew = {}, ids = {};
  for (const [t, d] of Object.entries(RS)) {
    const cur = await all(t, '*', x => x.order('id')), byId = new Map(cur.map(r => [r.id, r])), byNk = new Map(d.nk ? cur.map(r => [d.nk(r), r]).filter(([k]) => k) : []);
    const add = P.add[t] = [], chg = P.chg[t] = [], del = P.del[t] = [], link = P.link[t] = [], m = map[t] = new Map(), nw = isNew[t] = new Set(), used = new Set(), own = r => { const c = d.own?.find(c => r[c]); return c && c + r[c]; };
    const kids = new Set(d.own ? cur.map(own) : []), must = RS_MUST[t] || ['equipment_id', 'repair_id'], held = new Set();
    P.have[t] = bk.tables[t]?.length || 0;
    for (const r0 of bk.tables[t] || []) {
      const r = { ...r0 }; let bad = false;
      for (const [c, rt] of Object.entries(d.ref || {})) if (r[c]) { r[c] = map[rt].get(r[c]) ?? r[c]; if (!ids[rt].has(r[c])) { if (must.includes(c)) bad = true; r[c] = null; } }
      if (bad) { P.lost++; continue; }
      const hit = byId.get(r.id) || (d.nk && byNk.get(d.nk(r))) || (t === 'tb_companies' && cur.length === 1 && bk.tables[t].length === 1 ? cur[0] : null);
      if (hit) { m.set(r0.id, hit.id); if (used.has(hit.id)) continue; used.add(hit.id); r.id = hit.id;
        const df = Object.keys(r).filter(k => !RS_SKIP.has(k) && JSON.stringify(r[k]) !== JSON.stringify(hit[k]));
        if (df.length) { chg.push(r); for (const [c, rt] of Object.entries(d.ref || {})) if (r[c] && !hit[c] && isNew[rt].has(r[c])) link.push({ id: r.id, c, v: r[c] }); } // xóa máy làm dòng này mất liên kết, nối lại
        continue; }
      // dòng con của phiếu còn trên web: phiếu đã được sửa sau ngày xuất, không tự thêm kẻo thành hai lần
      const oc = (d.own || []).filter(c => r[c]);
      if (oc.length && !oc.some(c => isNew[d.ref[c]].has(r[c])) && !(d.empty && !kids.has(own(r)))) { chg.push(r); held.add(r.id); continue; }
      add.push(r); nw.add(r.id);
    }
    if (d.own) { const inFile = new Set(d.own.flatMap(c => (bk.tables[d.ref[c]] || []).map(x => c + (map[d.ref[c]].get(x.id) ?? x.id)))); for (const r of cur) if (!used.has(r.id) && own(r) && inFile.has(own(r))) del.push(r.id); }
    ids[t] = new Set([...byId.keys(), ...nw, ...held]);
    if (t === 'tb_equipment') P.eqSt = (bk.tables[t] || []).map(r => ({ id: m.get(r.id) ?? r.id, status: r.status, isNew: nw.has(r.id) }));
  }
  const lk = S.set?.lock_before, old = k => lk ? sum(Object.entries(RS), ([t, d]) => d.day ? P[k][t].filter(r => r[d.day] < lk).length : 0) : 0;
  P.lockAdd = old('add'); P.lockChg = old('chg');
  const tot = k => sum(Object.values(P[k]), a => a.length); P.nAdd = tot('add'); P.nChg = tot('chg'); P.nDel = tot('del');
  return P;
}
async function runRestore(say, ov) {
  const P = XP, chunks = (a, k) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k)), n0 = P.nAdd + (ov ? P.nChg : 0);
  if (P.lockAdd || ov && P.lockChg) throw new Error(`có số liệu trước ngày khóa sổ ${fd(S.set.lock_before)}. Hãy bỏ ngày khóa sổ ở Người dùng và cài đặt, khôi phục xong thì đặt lại`);
  const group = async (t, L, col) => { const g = new Map(); for (const r of L) { if (!g.has(r[col])) g.set(r[col], []); g.get(r[col]).push(r.id); } for (const [v, a] of g) for (const c of chunks(a, 100)) await q(sb.from(t).update({ [col]: v }).in('id', c)); };
  for (const [t, d] of Object.entries(RS)) {
    const L = t === 'tb_settings' ? [] : [...P.add[t], ...(ov ? P.chg[t] : [])];
    if (t === 'tb_settings' && ov) for (const r of P.chg[t]) await q(sb.from(t).update(Object.fromEntries(Object.entries(r).filter(([k]) => !RS_SKIP.has(k)))).eq('id', r.id));
    if (L.length) say(`Đang khôi phục ${d.t} (${nf(L.length)} dòng)…`);
    for (const c of chunks(L, 400)) await q(sb.from(t).upsert(c, { onConflict: 'id' }));
    if (t === 'tb_hour_logs' && L.length) await group(t, L, 'entered_by'); // máy chủ tự ghi tên người đang nhập; trả lại tên người nhập cũ
    if (!ov) for (const c of new Set(P.link[t].map(x => x.c))) await group(t, P.link[t].filter(x => x.c === c).map(x => ({ id: x.id, [c]: x.v })), c);
    if (ov) for (const c of chunks(P.del[t], 100)) await q(sb.from(t).delete().in('id', c));
  }
  // thêm giờ và phiếu hỏng làm máy chủ tự đổi trạng thái máy; đặt lại đúng như trong file
  await group('tb_equipment', P.eqSt.filter(e => ov || e.isNew), 'status');
  say('Đang kiểm tra lại…'); await loadCore();
  const bad = (await restorePlan(P.bk, P.name)); const left = bad.nAdd + (ov ? bad.nChg + bad.nDel : 0);
  if (left) throw new Error(`đã khôi phục nhưng còn ${nf(left)} dòng chưa khớp file, hãy chọn lại file để xem`);
  return `Đã khôi phục ${nf(n0)} dòng từ ${P.name}. Đã kiểm tra lại: không còn dòng nào thiếu so với file.`;
}
function drawRestore(P) {
  const rows = Object.entries(RS).filter(([t]) => P.have[t] || P.add[t].length), can = P.nAdd || P.nChg || P.nDel;
  return `<h2>Khôi phục từ file: ${esc(P.name)}</h2>
    <p>File xuất lúc <b>${new Date(P.at).toLocaleString('vi-VN')}</b>. ${can ? `Web đang thiếu <b>${nf(P.nAdd)}</b> dòng so với file.` : '<b>Web đang khớp với file, không cần khôi phục.</b>'}</p>
    ${tbl('stack', ['Loại dữ liệu', '#Trong file', '#Web đang thiếu, sẽ thêm', '#Đang khác file'], rows.map(([t, d]) => `<tr><td>${d.t}</td><td class="n">${nf(P.have[t])}</td><td class="n">${P.add[t].length ? `<b>${nf(P.add[t].length)}</b>` : '0'}</td><td class="n">${nf(P.chg[t].length + P.del[t].length)}</td></tr>`))}
    <p class="note">Mặc định chỉ thêm dòng đang thiếu, không đụng tới số liệu đang có trên web. Dòng bạn đã chủ động xóa sau ngày xuất cũng được thêm lại. Số liệu sửa tay trong các sheet của file xuất không được nhập. Không gồm tài khoản người dùng và nội dung ảnh, chứng từ.</p>
    ${P.lost ? `<p class="err">${nf(P.lost)} dòng trong file không còn máy hoặc phiếu gốc nên bỏ qua.</p>` : ''}
    ${P.lockAdd || P.lockChg ? `<p class="err">Có số liệu trước ngày khóa sổ ${fd(S.set.lock_before)}. Hãy bỏ ngày khóa sổ ở <a href="#nguoi-dung">Người dùng và cài đặt</a> trước, khôi phục xong thì đặt lại.</p>` : ''}
    ${P.nChg || P.nDel ? `<p><label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="rs-ov" style="width:auto;margin-top:4px"><span>Đưa cả ${nf(P.nChg + P.nDel)} dòng đang khác về đúng như trong file. Chỉ chọn khi số liệu trên web bị sai: mọi sửa đổi sau ngày xuất ở các dòng này sẽ mất.</span></label></p>` : ''}
    <div class="bar">${can ? '<button class="btn y" data-act="do-import">Khôi phục dữ liệu</button>' : ''}<button class="btn ghost" data-act="cancel-import">${can ? 'Hủy' : 'Đóng'}</button><span id="imsg" class="note"></span></div>`;
}

VIEWS.excel = {
  draw() {
    if (!mgr()) return '<p class="pad">Chỉ quản lý mới dùng được trang này.</p>';
    const P = XP, sample = S.eq.filter(e => e.is_sample).length;
    return `<h1 class="pad">Nhập, xuất Excel</h1>
      <div class="cards">
        <div class="card"><h3>1. Tải file mẫu</h3><p>Lần đầu chỉ cần điền 2 sheet: <b style="display:inline;font-size:inherit">ThietBi</b> và <b style="display:inline;font-size:inherit">DinhMucBD</b> (lọc, dầu theo model máy). Ba sheet còn lại điền khi có số liệu: kiểm định &amp; bảo hiểm, chi tiết sửa chữa (<code>Chi_tiet_sc</code> đúng mẫu công ty), nhập xuất kho dự án.</p><button class="btn" data-act="tpl">Tải file mẫu</button></div>
        <div class="card"><h3>2. Upload file chi phí / dữ liệu, khôi phục</h3><p><b>Upload trực tiếp file <code>TH_Chi_Phí_Sửa_Chữa</code> của công ty (sheet <code>Chi_tiet_sc</code>)</b> hoặc file mẫu. Mỗi lần upload hệ thống <b>chỉ nhập thêm các mục chưa có</b>, tự bỏ qua phiếu đã có.</p><p><b>Khi mất dữ liệu:</b> chọn file báo cáo Excel đã xuất ở mục 3 hoặc tệp sao lưu ở mục 4, web cho xem phần đang thiếu rồi mới khôi phục.</p><input type="file" id="xfile" style="max-width:100%" accept=".xlsx,.xls,.csv,.json"></div>
        <div class="card"><h3>3. Xuất báo cáo và dữ liệu</h3><p>File Excel in được ngay trên khổ A4: trang tổng hợp cho Ban lãnh đạo và các bảng số liệu có tiêu đề, dòng cộng, chỗ ký.</p><div class="bar" style="margin:8px 0"><label>Từ ngày<input type="date" id="x-from" value="${today().slice(0, 8)}01"></label><label>Đến ngày<input type="date" id="x-to" value="${today()}"></label></div>${ro() ? '' : '<p>File có kèm phần ẩn để khôi phục toàn bộ dữ liệu ở mục 2. <b>Để gửi ra ngoài</b>, xuất ở <a href="#hieu-qua">Báo cáo, Hiệu quả máy</a>: file đó không kèm phần này.</p>'}<button class="btn y" data-act="export" data-full="1">Xuất báo cáo Excel</button></div>
        ${ro() ? '' : `<div class="card ${bkAge() == null || bkAge() >= BK_DAYS ? 'amb' : 'ok'}"><h3>4. Sao lưu toàn bộ dữ liệu</h3><p>Tải tất cả số liệu về một tệp, cất ở máy tính hoặc ổ chung của công ty. Tệp có chi phí và email người dùng, không gửi ra ngoài. Ảnh, chứng từ không nằm trong tệp.</p><p>${bkAge() == null ? '<b>Chưa sao lưu lần nào.</b>' : `Lần gần nhất: <b>${fd(ymd(new Date(S.set.last_backup_at)))}</b>`}</p><button class="btn y" data-act="backup">Tải tệp sao lưu</button></div>`}
      </div>
      ${P?.rs ? drawRestore(P) : P ? `<h2>Kiểm tra trước khi nhập: ${esc(P.name)}</h2>
        <div class="cards"><div class="card"><b>${P.eq.length}</b>thiết bị${P.eq.length ? ` (${P.eq.filter(o => o.is_main ?? S.byCode[o.code]?.is_main).length} thiết bị chính)` : ''}</div>${P.pjNew.length ? `<div class="card"><b>${P.pjNew.length}</b>dự án mới</div>` : ''}${P.partsNew.length ? `<div class="card"><b>${P.partsNew.length}</b>vật tư mới vào danh mục kho</div>` : ''}${P.kits.length || P.kitSame ? `<div class="card"><b>${P.kits.length}</b>máy được ghi định mức lọc, dầu${P.kitSame ? ` (${P.kitSame} máy không đổi)` : ''}</div>` : ''}<div class="card"><b>${P.hours.length}</b>dòng giờ</div><div class="card"><b>${P.maint.length}</b>lần bảo dưỡng</div><div class="card"><b>${P.certs.length}</b>giấy tờ</div><div class="card ok"><b>${P.reps.length}</b>sửa chữa MỚI sẽ nhập (${sum(P.reps, ([, g]) => g.items.length)} vật tư)</div>${P.repsSkip?.length ? `<div class="card"><b>${P.repsSkip.length}</b>sửa chữa đã có (bỏ qua)</div>` : ''}<div class="card"><b>${P.docs.length}</b>phiếu kho (${sum(P.docs, g => g.lines.length)} dòng hàng)</div></div>
        ${P.keep?.length ? `<details class="more"><summary class="pill info">${P.keep.length} số giờ, bảo dưỡng của máy đã có trên web được GIỮ NGUYÊN, không lấy theo file</summary><p class="note">${P.keep.map(esc).join('<br>')}</p></details>` : ''}
        ${P.pjNew.length ? `<p class="note">Dự án mới sẽ thêm: <b>${esc(P.pjNew.map(x => x.name).join(', '))}</b></p>` : ''}
        ${P.kits.some(k => k.old.length) ? `<p class="err">${P.kits.filter(k => k.old.length).length} máy đã có định mức trên web và khác định mức trong file: <b>${esc(P.kits.filter(k => k.old.length).map(k => k.code).join(', '))}</b>. Mặc định web GIỮ định mức đang có của các máy này, chỉ thêm định mức cho máy chưa có.</p><label class="chk"><input type="checkbox" id="kit-replace" ${P.kitReplace ? 'checked' : ''}> Thay định mức đang có của các máy trên bằng định mức trong file</label>` : ''}
        ${P.kits.length ? `<details class="more" open><summary>Xem định mức lọc, dầu của ${P.kits.length} máy</summary>${tbl('stack', ['Mã TB', 'Lấy theo', 'Vật tư cho một lần thay'], P.kits.slice(0, 200).map(k => `<tr><td>${esc(k.code)}</td><td>${esc(k.from)}</td><td>${k.rows.map(x => `${esc(x.part_name)}${x.part_code ? ` (${esc(x.part_code)})` : ''}: ${nf(x.qty, 1)} ${esc(x.unit)}, ${esc(lvTxt(x.levels))}`).join('<br>')}</td></tr>`))}</details>` : ''}
        ${P.repsSkip?.length ? `<p class="pill info">Đã nhận diện ${P.repsSkip.length} lần sửa chữa đã tồn tại trên hệ thống — sẽ tự động bỏ qua, chỉ nhập ${P.reps.length} lần sửa chữa mới.</p>` : ''}
        ${P.pmMv?.length ? `<details class="more" open><summary><b>${P.pmMv.length} lần thay dầu, lọc, mỡ MỚI</b> tách khỏi sửa chữa, ghi vào chi phí bảo dưỡng: ${vnd(sum(P.pmMv, x => x.cost))}${P.pmMvSkip?.length ? ` (đã bỏ qua ${P.pmMvSkip.length} lần đã có)` : ''}</summary>${tbl('stack', ['Mã TB', 'Ngày', 'Nội dung sửa chữa', 'Dầu, lọc tách ra', 'Cấp', '#Chi phí BD'], P.pmMv.slice(0, 100).map(x => `<tr><td>${esc(x.code)}</td><td>${fd(x.done_date)}</td><td>${esc(x.note.replace('Tách từ sửa chữa: ', ''))}${x.all ? '' : ' <span class="note">(phần còn lại vẫn là sửa chữa)</span>'}</td><td>${esc(x.items)}</td><td>${x.eng ? x.cap : '<span class="note">chỉ chi phí</span>'}</td><td class="num">${vnd(x.cost)}</td></tr>`))}<p class="note">Dầu, nhớt, lọc, mỡ được tách sang chi phí bảo dưỡng. Chỉ khi có thay dầu động cơ mới tính là 1 lần bảo dưỡng định kỳ (C1 hoặc C2).</p></details>` : (P.pmMvSkip?.length ? `<p class="note">Đã bỏ qua ${P.pmMvSkip.length} lần thay dầu/lọc đã có trước đó.</p>` : '')}
        ${P.reps.length ? `<details class="more" open><summary>Xem ${P.reps.length} lần sửa chữa MỚI sẽ nhập (${vnd(sum(P.reps, ([, g]) => sum(g.items, i => i.qty * i.unit_price) + g.labor_cost))})</summary>${tbl('stack', ['Mã TB', 'Ngày', 'Nội dung', 'Dự án', '#Vật tư', '#Thành tiền'], P.reps.slice(0, 100).map(([, g]) => `<tr><td>${esc(g.code)}</td><td>${fd(g.repair_date)}</td><td>${esc(g.title)}</td><td>${esc(g.site || '')}</td><td class="num">${g.items.length}</td><td class="num">${vnd(sum(g.items, i => i.qty * i.unit_price) + (g.labor_cost || 0))}</td></tr>`))}</details>` : ''}
        ${P.repsSkip?.length ? `<details class="more"><summary>Xem ${P.repsSkip.length} lần sửa chữa đã có trên hệ thống (sẽ bỏ qua, không nhập lại)</summary>${tbl('stack', ['Mã TB', 'Ngày', 'Nội dung', 'Dự án', '#Thành tiền'], P.repsSkip.slice(0, 100).map(([, g]) => `<tr><td>${esc(g.code)}</td><td>${fd(g.repair_date)}</td><td>${esc(g.title)}</td><td>${esc(g.site || '')}</td><td class="num">${vnd(sum(g.items, i => i.qty * i.unit_price) + (g.labor_cost || 0))}</td></tr>`))}</details>` : ''}
        ${P.docs.length ? `<details class="more"><summary>Xem các phiếu kho sẽ nhập</summary>${tbl('stack', ['Số phiếu', 'Ngày', 'Loại', 'Dự án', 'Bên giao, người nhận', 'Hàng'], P.docs.slice(0, 100).map(g => `<tr><td>${esc(g.doc_no)}</td><td>${fd(g.doc_date)}</td><td>${g.kind === 'nhap' ? 'Nhập' : 'Xuất'}</td><td>${esc(g.site)}</td><td>${esc(g.partner)}</td><td>${g.lines.map(l => `${esc(l.name)} (${esc(l.category)}): ${nf(l.qty, 1)} ${esc(l.unit)}`).join('<br>')}</td></tr>`))}</details>` : ''}
        ${P.newSites?.length ? `<p class="pill red">Có ${P.newSites.length} tên dự án chưa có trong Danh mục dự án: <b>${esc(P.newSites.join(', '))}</b>. Để tránh trùng tên dự án, hãy sửa lại trong file Excel hoặc thêm trước tại <a href="#du-an">Thiết bị → Danh mục dự án</a> rồi tải lại file.</p>` : ''}
        ${P.err.length ? `<p class="err">${P.err.length} cảnh báo / dòng bị bỏ qua:</p><ul>${P.err.slice(0, 30).map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : '<p class="note">Không có lỗi.</p>'}
        <div class="bar"><button class="btn y" data-act="do-import" ${P.newSites?.length ? 'disabled' : ''}>Nhập dữ liệu mới vào hệ thống</button><button class="btn ghost" data-act="cancel-import">Hủy</button><span id="imsg" class="note"></span></div>` : ''}
      ${sample ? `<h2>Dữ liệu mẫu</h2><p>Hệ thống đang có ${sample} máy mẫu để bạn xem thử. Xóa chúng khi bắt đầu nhập dữ liệu thật.</p><button class="btn del" data-act="unseed">Xóa dữ liệu mẫu</button>` : ''}`;
  }
};

VIEWS['nguoi-dung'] = {
  async load() { V = { pr: await q(sb.from('tb_members').select('*').order('created_at')) }; },
  draw() {
    if (!mgr() || ro()) return '<p class="pad">Chỉ quản lý mới dùng được trang này.</p>';
    const c = cfg();
    return `<h1 class="pad">Người dùng và cài đặt</h1>
      <div class="bar"><button class="btn y" data-act="acc-new">Tạo tài khoản</button></div>
      <p>Bấm <b>Tạo tài khoản</b> để cấp tài khoản bằng email hoặc số điện thoại, dùng được ngay. Người mới cũng có thể tự đăng ký tại trang đăng nhập, sau đó quản lý duyệt ở đây. Có 3 loại tài khoản: <b>P.QLTB</b> có toàn quyền. <b>BLĐ</b> chỉ xem các trang báo cáo. <b>Thợ vận hành</b> là một tài khoản dùng chung, chỉ khai giờ máy, tình trạng, dầu và bảo dưỡng (dầu, lọc), mỗi lần khai phải ghi họ tên.${(V.pr || []).some(p => p.role === 'tho') ? ' <b>Thư ký P.QLTB</b> là loại cũ: nhập liệu cho tất cả máy, không thấy chi phí, không duyệt và không xóa.' : ''}</p>
      ${tbl('stack', ['Email, số điện thoại', 'Họ tên', 'Ngày đăng ký', 'Vai trò', ''], (V.pr || []).map(p => `<tr><td>${esc(p.email)}</td><td>${esc(p.full_name)}</td><td>${fd(p.created_at?.slice(0, 10))}</td><td><select id="role-${p.id}" ${p.id === S.user.id ? 'disabled' : ''}>${Object.entries(ROLE).filter(([k]) => k !== 'tho' || p.role === 'tho').map(([k, v]) => `<option value="${k}" ${k === p.role ? 'selected' : ''}>${v}</option>`).join('')}</select></td><td>${p.id === S.user.id ? '<span class="note">Bạn</span>' : `<button class="btn sm" data-act="set-role" data-id="${p.id}">Lưu</button> <button class="btn sm ghost" data-act="acc-pass" data-id="${p.id}">Đặt mật khẩu</button> <button class="btn sm del" data-act="del-row" data-t="tb_members" data-id="${p.id}">Gỡ</button>`}</td></tr>`))}
      <h2>Cài đặt cảnh báo và đánh giá</h2>
      <form id="setf" class="grid2" style="max-width:760px">
        <label>Tên công ty hiển thị<input id="s-company" value="${esc(c.company)}"></label>
        <label>Cảnh báo bảo dưỡng C1/C2 khi còn dưới (giờ)<input type="number" id="s-warn_hours" value="${c.warn_hours}"></label>
        <label>Cảnh báo kiểm định, bảo hiểm trước (ngày)<input type="number" id="s-warn_days" value="${c.warn_days}"></label>
        <label>Giờ làm việc chuẩn một ngày<input type="number" step="0.5" id="s-std_hours" value="${c.std_hours}"></label>
        <label>Giá dầu diesel (đ/lít)<input type="number" id="s-fuel_price" value="${c.fuel_price}"></label>
        <label>Ngưỡng máy không hiệu quả: sửa chữa 12 tháng vượt (% nguyên giá, NĐ 186/2025 = 30%)<input type="number" id="s-replace_pct" value="${c.replace_pct ?? 30}"></label>
        <label>Khóa sổ: không cho sửa số liệu trước ngày<input type="date" id="s-lock_before" value="${c.lock_before || ''}"></label>
        <label style="grid-column:1/-1">Ngày nghỉ lễ, Tết (máy nghỉ, không tính giờ khi dự kiến ngày bảo dưỡng). Mỗi dòng: từ ngày - đến ngày - tên
          <textarea id="s-holidays" rows="8" style="font-family:inherit">${esc(hols().filter(h => +h.from.slice(0, 4) >= +today().slice(0, 4) && +h.from.slice(0, 4) <= +today().slice(0, 4) + 1).map(h => `${fd(h.from)} - ${fd(h.to)} - ${h.name || ''}`).join('\n'))}</textarea><span class="note">Hiện năm nay và năm sau. Các năm khác web tự tính (Tết, Giỗ Tổ theo lịch âm); năm nào đã sửa ở đây thì dùng đúng danh sách đã sửa.</span></label>
        <div><button class="btn y">Lưu cài đặt</button></div>
      </form>`;
  }
};

const passFld = () => fld('password', 'Mật khẩu *', newPass(), 'text', 'required minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"');
function openAcc() {
  modal('Tạo tài khoản', `<div class="grid2">${fld('full_name', 'Họ tên *', '', 'text', 'required maxlength="100" autocomplete="off"')}${fld('login', 'Email hoặc số điện thoại *', '', 'text', 'required autocomplete="off" autocapitalize="none" spellcheck="false"')}${passFld()}${sel('role', 'Vai trò', ['van_hanh', 'lanh_dao', 'quan_ly'].map(k => [k, ROLE[k]]), 'van_hanh')}</div>
    <p class="note">Ghi lại mật khẩu và gửi cho nhân viên trước khi bấm Lưu, vì sau đó không xem lại được. Nhân viên đăng nhập ngay bằng email hoặc số điện thoại này, không cần email xác nhận.</p>`,
    async v => { if (!loginEmail(v.login)) throw new Error('Nhập đúng email hoặc số di động 10 chữ số'); await account({ action: 'create', ...v }); });
}
function openAccPass(id) {
  const p = V.pr.find(x => x.id === id);
  modal('Đặt mật khẩu mới', `<p>${esc(p.full_name || '')} · ${esc(p.email || '')}</p>${passFld()}<p class="note">Ghi lại mật khẩu và gửi cho nhân viên trước khi bấm Lưu. Mật khẩu cũ sẽ không dùng được nữa.</p>`,
    async v => { await account({ action: 'password', id, password: v.password }); });
}

// ---------- hộp thoại nhập liệu ----------
let M = null, RL = [];
const fld = (n, l, v = '', t = 'text', x = '') => `<label>${l}<input name="${n}" id="mf-${n}" type="${t}" value="${esc(v ?? '')}" ${t === 'number' ? 'step="any" inputmode="decimal"' : ''} ${x}></label>`;
const sel = (n, l, opts, v) => `<label>${l}<select name="${n}" id="mf-${n}">${opts.map(o => Array.isArray(o) ? o : [o, o]).map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const eqSel = (v, tracked) => sel('equipment_id', 'Thiết bị', (tracked ? S.eq.filter(e => !noTrack(e) || e.id === v) : S.eq).map(e => [e.id, e.code + ' · ' + e.name]), v);
function modal(title, body, save, wide) {
  M = { save }; const ov = $('#ov');
  ov.innerHTML = `<form class="box" id="mf" ${wide ? 'style="width:min(1000px,100%)"' : ''}><h2>${esc(title)}</h2>${body}<p class="err" id="merr"></p><div class="row"><button type="button" class="btn ghost" data-act="close">Hủy</button><button class="btn y" id="msave">Lưu</button></div></form>`;
  ov.hidden = false; $('#mf input:not([type=hidden]):not([disabled]),#mf select')?.focus();
  $('#mf').onsubmit = async ev => { ev.preventDefault(); if ($$('#mf select[data-pj]').some(x => x.value === '__new__')) { $('#merr').textContent = 'Gõ tên dự án mới rồi bấm Thêm, hoặc chọn một dự án trong danh sách.'; return; } const v = {}; $$('#mf [name]').forEach(el => v[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim());
    $('#msave').disabled = true; try { await save(v); close(); toast('Đã lưu'); await refresh(); } catch (e) { $('#merr').textContent = msg(e); $('#msave').disabled = false; } };
}
function close() { $('#ov').hidden = true; $('#ov').innerHTML = ''; M = null; }
const nn = v => v === '' || v == null ? null : +v;
async function openEq(id) {
  const e = id ? S.byId[id] : { status: 'Hoạt động', pm_interval: 250, need_kd: true, need_bh: true, is_main: true };
  modal(id ? 'Sửa thông tin máy' : 'Thêm thiết bị', `<div class="grid2">${coSel(e.company_id)}${fld('code', 'Mã thiết bị *', e.code, 'text', 'required')}${fld('name', 'Tên thiết bị *', e.name, 'text', 'required')}
    <label>Nhóm máy<input name="grp" id="mf-grp" list="grps" value="${esc(e.grp)}"><datalist id="grps">${GROUPS.map(g => `<option value="${g}">`).join('')}</datalist></label>
    ${fld('brand', 'Hãng', e.brand)}${fld('model', 'Model', e.model)}${fld('serial', 'Số serial, số khung', e.serial)}${fld('year', 'Năm sản xuất', e.year, 'number')}${pjOn() ? pjSel('site', 'Công trường, dự án', e.site) : fld('site', 'Công trường', e.site)}${fld('operator', 'Người vận hành', e.operator)}${sel('status', 'Trạng thái', EQST, e.status)}
    ${fld('meter0', 'Giờ đồng hồ lúc đưa vào hệ thống', e.meter0, 'number')}${fld('pm0', 'Giờ đồng hồ lần bảo dưỡng gần nhất', e.pm0, 'number')}${fld('pm_interval', 'Chu kỳ bảo dưỡng (giờ hoặc km)', e.pm_interval, 'number')}${sel('pm_unit', 'Đồng hồ tính theo', [['h', 'Giờ máy'], ['km', 'Km (ô tô)']], e.pm_unit || 'h')}${fld('use_unit', 'Đơn vị sử dụng (có thì vào kế hoạch BD tháng, VD: FCIC)', e.use_unit)}${fld('pm_note', 'Ghi chú kế hoạch BD (VD: Chờ dự án mới BD)', e.pm_note)}${fld('fuel_norm', 'Định mức nhiên liệu (lít/giờ)', e.fuel_norm, 'number')}
    ${mgr() ? `${fld('value', 'Nguyên giá (đ)', e.value, 'number')}${fld('buy_date', 'Ngày đưa vào sử dụng', e.buy_date, 'date')}${fld('life_years', 'Thời gian khấu hao (năm)', e.life_years ?? 10, 'number')}${fld('rate_hour', 'Đơn giá giờ máy nội bộ (đ/giờ)', e.rate_hour, 'number')}` : ''}</div>
    <label class="chk"><input type="checkbox" name="is_main" ${e.is_main ? 'checked' : ''}> Thiết bị chính (danh mục BM04a): nhập giờ, nhiên liệu, bảo dưỡng định kỳ, báo cáo. Bỏ chọn thì chỉ theo dõi chi phí sửa chữa</label><label class="chk"><input type="checkbox" name="need_kd" ${e.need_kd ? 'checked' : ''}> Bắt buộc kiểm định (cẩu, máy khoan cọc nhồi…)</label><label class="chk"><input type="checkbox" name="need_bh" ${e.need_bh ? 'checked' : ''}> Có mua bảo hiểm</label>
    <label>Ghi chú<textarea name="note">${esc(e.note)}</textarea></label>`,
    async v => { const o = { ...v, year: nn(v.year), meter0: nn(v.meter0) || 0, pm0: nn(v.pm0), pm_interval: nn(v.pm_interval) || 250, use_unit: v.use_unit || null, pm_note: v.pm_note || null, fuel_norm: nn(v.fuel_norm), company_id: v.company_id || e.company_id || defCo() }; if ('site' in o) o.site = o.site || null;
      if ('value' in v) Object.assign(o, { value: nn(v.value), buy_date: v.buy_date || null, life_years: nn(v.life_years) || 10, rate_hour: nn(v.rate_hour) });
      if (id) await q(sb.from('tb_equipment').update(o).eq('id', id)); else await q(sb.from('tb_equipment').insert(o));
      if (id && o.status !== e.status && ST2H[o.status]) { // đổi trạng thái ở đây thì ghi luôn tình trạng hôm nay ở Giờ, nhiên liệu
        const ex = await q(sb.from('tb_hour_logs').update({ state: ST2H[o.status] }).eq('equipment_id', id).eq('log_date', today()).select('equipment_id')).catch(() => []);
        if (!ex.length) await q(sb.from('tb_hour_logs').insert({ equipment_id: id, log_date: today(), state: ST2H[o.status], site: o.site ?? e.site ?? null, note: 'Đổi trạng thái máy' })).catch(() => {}); }
      await loadCore(); if (!id || e.code !== o.code) location.hash = 'tb-' + encodeURIComponent(o.code); });
}
async function openMaint(eqId, id) {
  const defEq = eqId || (F.eq && !noTrack(S.byId[F.eq]) ? F.eq : null) || S.eq.find(e => !noTrack(e))?.id || S.eq[0]?.id;
  const m = id ? await q(sb.from('tb_maintenance').select('*').eq('id', id).single()) : { equipment_id: defEq, done_date: today(), done_tasks: [] };
  if (!id && m.equipment_id) { const f = info(S.byId[m.equipment_id]); m.meter = Math.round(f.cur); m.cap = f.pm.cap || 'C1'; m.level = m.cap === 'C2' ? 500 : 250; }
  else if (id) { m.cap = m.cap || (+m.level >= 500 ? 'C2' : 'C1'); }
  const [stk0, ss0] = await Promise.all([
    q(sb.from('tb_v_stock').select('*').order('name')).catch(() => []),
    q(sb.from('tb_v_stock_site').select('*')).catch(() => null)
  ]);
  MLP = (stk0 || []).filter(x => coOk(x.company_id)); ML_STKS = ss0;
  if (ss0 !== null) S.stkSite = ss0;
  const oldMoves = id ? await q(sb.from('tb_stock_moves').select(ML_STKS !== null ? 'part_id,qty,site' : 'part_id,qty').eq('maint_id', id)).catch(() => []) : [];
  const defSite = oldMoves[0]?.site || S.byId[m.equipment_id]?.site || '';
  ML_SITE = defSite;
  ML = [...oldMoves.map(x => ({ part: x.part_id, qty: -x.qty, had: -x.qty })), ...(m.parts || []).map(x => ({ name: x.name, code: x.code || '', unit: x.unit || '', qty: x.qty, free: 1 }))];
  const extra = m.note ?? (id && !(m.done_tasks || []).length ? m.items : '');
  modal(id ? 'Sửa bảo dưỡng' : 'Ghi bảo dưỡng định kỳ (C1 / C2)', `<div class="grid2">${eqSel(m.equipment_id, true)}${fld('done_date', 'Ngày thực hiện', m.done_date, 'date', 'required')}${fld('meter', 'Đồng hồ lúc bảo dưỡng *', m.meter, 'number', 'required')}${sel('cap', 'Cấp bảo dưỡng *', [['C1', 'C1 · Thay dầu động cơ'], ['C2', 'C2 · Thay dầu + lọc']], m.cap || 'C1')}${pjOn() ? pjSel('site', 'Dự án xuất kho vật tư', defSite) : fld('site', 'Dự án xuất kho vật tư', defSite)}${mgr() ? fld('cost', 'Chi phí (đ, để trống tự tính từ vật tư)', m.cost, 'number') + `<label class="chk"><input type="checkbox" name="cost_sc" ${m.cost_sc ? 'checked' : ''}> Tính chi phí này vào sửa chữa (dầu thủy lực, lọc thủy lực, lọc gió… không thuộc C1/C2)</label>` : ''}${fld('done_by', 'Người thực hiện', m.done_by)}</div>
    <h3 style="margin:14px 0 4px">Vật tư bảo dưỡng <span class="note" id="ml-sum"></span></h3>
    <p class="note" id="ml-hint">Chọn máy và cấp C1/C2, vật tư theo định mức của máy tự hiện ra, chỉ cần sửa số lượng. Vật tư có trong kho dự án sẽ được trừ kho khi bấm Lưu; vật tư chưa có trong kho vẫn được ghi vào phiếu.</p>
    <p class="note" id="ml-miss"></p>
    <div class="scroll"><table class="lines" id="ml"><thead><tr><th>Vật tư</th><th>Số lượng</th><th id="ml-th-stock" class="n">Tồn dự án</th><th></th></tr></thead><tbody></tbody></table></div>
    <div class="row" style="justify-content:flex-start"><button type="button" class="btn sm ghost" data-act="ml-add">Thêm vật tư</button></div>
    <details class="more" style="margin-top:12px"><summary>Danh mục công việc bảo dưỡng <span class="note" id="pm-cnt"></span></summary><p class="note">Tùy chọn tích các hạng mục đã làm để lưu hồ sơ kỹ thuật.</p><div id="pm-list" class="pmlist"></div></details>
    <label>Ghi chú thêm, vật tư phát sinh<textarea name="note" placeholder="VD: thay thêm lọc gió do bụi nhiều">${esc(extra)}</textarea></label>`,
    async v => {
      const done = $$('#pm-list input:checked').map(x => x.value), names = (S.tasks || []).filter(t => done.includes(t.id)).map(t => t.task);
      const cap = v.cap || 'C1', level = cap === 'C2' ? 500 : 250, site = String(v.site || S.byId[v.equipment_id]?.site || '').trim();
      const o = { equipment_id: v.equipment_id, done_date: v.done_date, meter: +v.meter, level, cap, done_by: v.done_by || null, note: v.note || null, done_tasks: done, items: [...names, v.note || capTxt(cap)].filter(Boolean).join('; ') };
      let lines = ML.filter(l => l.part && +l.qty > 0); const canStock = !id || mgr();
      const free = ML.filter(l => !l.part && String(l.name || '').trim() && +l.qty > 0).map(l => ({ name: String(l.name).trim(), code: l.code || null, qty: +l.qty, unit: l.unit || null }));
      if (canStock) {
        // vật tư không đủ tồn kho: không chặn lưu phiếu, chỉ ghi vào phiếu và không trừ kho
        const bySite = ML_STKS !== null && !!site;
        lines = lines.filter(l => { const p = MLP.find(x => x.id === l.part); if (!p) return false; const avail = bySite ? siteOnHand(p.id, site, ML_STKS) : +p.on_hand; if (+l.qty - (l.had || 0) <= avail) return true; free.push({ name: p.name, code: p.code || null, qty: +l.qty, unit: p.unit || null, short: 1 }); return false; });
      }
      o.parts = free.length ? free : null;
      const ptxt = [...lines.map(l => { const p = MLP.find(x => x.id === l.part); return `${p?.name || ''} × ${nf(+l.qty, 1)} ${p?.unit || ''}`.trim(); }), ...free.map(x => `${x.name} × ${nf(x.qty, 1)} ${x.unit || ''}`.trim())];
      if (ptxt.length) o.items = [o.items, 'Vật tư: ' + ptxt.join(', ')].filter(Boolean).join('; ');
      const stockVal = sum(lines, l => +l.qty * (+MLP.find(x => x.id === l.part)?.unit_price || 0));
      if (mgr()) { o.cost = v.cost === '' && stockVal ? stockVal : nn(v.cost) || 0; o.cost_sc = !!v.cost_sc; }
      let mid = id; if (id) await q(sb.from('tb_maintenance').update(o).eq('id', id)); else mid = (await q(sb.from('tb_maintenance').insert(o).select('id').single())).id;
      if (canStock) {
        if (id) await q(sb.from('tb_stock_moves').delete().eq('maint_id', id));
        if (lines.length) await q(sb.from('tb_stock_moves').insert(lines.map(l => { const p = MLP.find(x => x.id === l.part); return { part_id: l.part, qty: -l.qty, kind: 'xuat', move_date: o.done_date, equipment_id: o.equipment_id, unit_price: +p?.unit_price || null, maint_id: mid, receiver: o.done_by || null, note: `Bảo dưỡng ${cap}` + (site ? ` · ${site}` : ''), ...(ML_STKS !== null ? { site: site || null } : {}) }; })));
      }
      await q(sb.from('tb_hour_logs').upsert({ equipment_id: o.equipment_id, log_date: o.done_date, meter: o.meter, state: 'B', site: site || null, note: 'Bảo dưỡng ' + cap }, { onConflict: 'equipment_id,log_date', ignoreDuplicates: true }));
      await loadCore(); }, true);
  if (id && !mgr() && ML.length) $('#ml-hint').textContent = 'Chỉ quản lý sửa được vật tư đã xuất kho của phiếu cũ.';
  drawML();
  let hist = [], usePre = !!id;
  const draw = async (reload) => {
    const eid = $('#mf-equipment_id').value, e = S.byId[eid], meter = +$('#mf-meter').value || 0, cap = $('#mf-cap').value || 'C1', L = cap === 'C2' ? 500 : 250;
    ML_SITE = $('#mf-site')?.value || e?.site || '';
    if (reload) hist = await q(sb.from('tb_maintenance').select('id,meter,level,cap,done_tasks,parts').eq('equipment_id', eid).order('meter', { ascending: false }).limit(200));
    const missEl = $('#ml-miss');
    if (!id && !ML.some(l => l.touched && !l.extra)) {
      const kit = (S.kitsBy?.[eid] || []).filter(k => +k.qty > 0 && kitAt(k, cap));
      const ex = ML.filter(l => l.extra); ML = [];
      if (kit.length) {
        for (const k of kit) { const p = matchKitPart(k, MLP); ML.push(p ? { part: p.id, qty: +k.qty, kit: 1 } : { name: k.part_name, code: k.part_code || '', unit: k.unit || '', qty: +k.qty, kit: 1, free: 1 }); }
        // vật tư "thay thế khi cần": hiện ra để tick nếu thay cùng kỳ C1/C2
        for (const k of (S.kitsBy?.[eid] || []).filter(k => k.levels === 'KCN' && +k.qty > 0)) { const p = matchKitPart(k, MLP); ML.push(p ? { part: p.id, qty: 0, kq: +k.qty, opt: 1, kit: 1 } : { name: k.part_name, code: k.part_code || '', unit: k.unit || '', qty: 0, kq: +k.qty, opt: 1, kit: 1, free: 1 }); }
      } else {
        const prev = hist.find(h => (h.cap || (+h.level >= 500 ? 'C2' : 'C1')) === cap);
        if (prev) ML = [...(await q(sb.from('tb_stock_moves').select('part_id,qty').eq('maint_id', prev.id)).catch(() => [])).map(x => ({ part: x.part_id, qty: -x.qty, sug: 1 })), ...(prev.parts || []).map(x => ({ name: x.name, code: x.code || '', unit: x.unit || '', qty: x.qty, sug: 1, free: 1 }))];
      }
      ML.push(...ex); if (missEl) missEl.innerHTML = !kit.length && !ML.length ? `<span class="pill amb">Máy này chưa có định mức vật tư C1/C2.</span> Nhập định mức tại trang của máy (Thiết bị › chọn máy › thẻ Bảo dưỡng › nút Nhập định mức vật tư)${mgr() ? ` hoặc <button type="button" class="btn sm ghost" data-act="kit" data-id="${eid}">Nhập định mức ngay</button>` : ', do quản lý nhập'}. Lần này có thể bấm Thêm vật tư để ghi tay.` : '';
      drawML();
    } else {
      if (missEl) missEl.innerHTML = '';
      drawML();
    }
    const T = tasksFor(e), lastDone = t => { const h = hist.find(h => h.id !== id && (h.done_tasks || []).includes(t.id) && h.meter <= meter); return h ? +h.meter : null; };
    const due = t => { const ld = lastDone(t); return ld != null ? meter - ld >= t.interval_h - 125 : t.interval_h <= L && L % t.interval_h === 0; };
    const pre = usePre ? new Set(m.done_tasks || []) : null;
    const by = {}; T.forEach(t => (by[t.interval_h] = by[t.interval_h] || []).push(t));
    $('#pm-list').innerHTML = T.length ? Object.keys(by).sort((a, b) => a - b).map(h => `<fieldset><legend>Mỗi ${nf(h)} giờ</legend>${by[h].map(t => { const ld = lastDone(t);
      return `<label class="chk"><input type="checkbox" value="${t.id}" aria-label="${esc(t.task)}" ${(pre ? pre.has(t.id) : due(t)) ? 'checked' : ''}><span>${esc(t.task)}<small class="note">${ld != null ? 'Lần trước ' + nf(ld) + ' h' : 'Chưa có lần ghi trước'}${t.note ? ' · ' + esc(t.note) : ''}</small></span></label>`; }).join('')}</fieldset>`).join('') : '<p class="note">Chưa có danh mục cho loại máy này.</p>';
    cnt();
  };
  const cnt = () => { const n = $$('#pm-list input:checked').length; $('#pm-cnt').textContent = `(${n} việc được chọn)`; };
  $('#pm-list').addEventListener('change', cnt);
  $('#mf-cap').addEventListener('change', () => { usePre = false; ML.forEach(l => { if (!l.extra) l.touched = 0; }); draw(false); });
  $('#mf-site')?.addEventListener('change', () => { ML_SITE = $('#mf-site')?.value || ''; drawML(); });
  $('#mf-meter').addEventListener('change', () => draw(false));
  $('#mf-equipment_id').addEventListener('change', () => { const e2 = S.byId[$('#mf-equipment_id').value], f = info(e2); if (!id) { $('#mf-meter').value = Math.round(f.cur); $('#mf-cap').value = f.pm.cap; const stEl = $('#mf-site'); if (stEl && e2?.site) stEl.value = e2.site; ML = []; } usePre = false; draw(true); });
  await draw(true).catch(e => $('#merr').textContent = msg(e));
}
async function openCert(eqId, kind, id) {
  const c = id ? await q(sb.from('tb_certificates').select('*').eq('id', id).single()) : { equipment_id: eqId || F.eq || S.eq[0]?.id, kind: kind || 'KD', issue_date: today() };
  modal(id ? 'Sửa giấy tờ' : (c.kind === 'BH' ? 'Thêm bảo hiểm' : 'Thêm kiểm định'), `<div class="grid2">${eqSel(c.equipment_id)}${sel('kind', 'Loại', [['KD', 'Kiểm định'], ['BH', 'Bảo hiểm']], c.kind)}${fld('number', 'Số giấy, số hợp đồng', c.number)}${fld('issuer', 'Đơn vị cấp', c.issuer)}${fld('issue_date', 'Ngày cấp', c.issue_date, 'date')}${fld('expiry_date', 'Ngày hết hạn *', c.expiry_date, 'date', 'required')}${fld('cost', 'Chi phí (đ)', c.cost, 'number')}</div>
    <label>Ảnh, bản scan PDF giấy chứng nhận (kiểm định / bảo hiểm)<input type="file" id="cert-files" accept="image/*,application/pdf" multiple></label>
    <label>Ghi chú<textarea name="note">${esc(c.note)}</textarea></label>`,
    async v => { const o = { ...v, issue_date: v.issue_date || null, cost: nn(v.cost) || 0 };
      let cid = id;
      if (id) await q(sb.from('tb_certificates').update(o).eq('id', id)); else cid = (await q(sb.from('tb_certificates').insert(o).select('id').single())).id;
      const fs = [...($('#cert-files')?.files || [])]; if (fs.length) await upload(fs, o.equipment_id, 'tb_certificates', cid, t => $('#merr').textContent = t);
      // nhập giấy mới: máy đang 'Không áp dụng' thì chuyển sang phải có giấy để web theo dõi hạn; còn hạn thì bỏ ghi chờ dự án mới
      const kk = o.kind === 'BH' ? 'bh' : 'kd', eu = {}; if (!S.byId[o.equipment_id]?.['need_' + kk]) eu['need_' + kk] = true; if (o.expiry_date && o.expiry_date >= today()) eu[kk + '_wait'] = false;
      if (Object.keys(eu).length) await q(sb.from('tb_equipment').update(eu).eq('id', o.equipment_id)).catch(() => {});
      await loadCore(); });
  const yr = () => { const i = $('#mf-issue_date').value, x = $('#mf-expiry_date'); if (i && !x.dataset.touched) { const d = pd(i); d.setFullYear(d.getFullYear() + 1); d.setDate(d.getDate() - 1); x.value = ymd(d); } };
  $('#mf-expiry_date').addEventListener('input', e => e.target.dataset.touched = 1); $('#mf-issue_date').addEventListener('change', yr); if (!id) yr();
}
function drawLines() {
  const m = mgr();
  $('#lines thead tr').innerHTML = `<th>Tên</th><th>Mã</th><th>SL</th><th>ĐVT</th>${m ? '<th>Đơn giá</th><th class="n">Thành tiền</th>' : ''}<th></th>`;
  $('#lines tbody').innerHTML = RL.map((l, i) => `<tr><td><input data-l="${i}|part_name" value="${esc(l.part_name)}" placeholder="Tên phụ tùng"></td><td><input data-l="${i}|part_code" value="${esc(l.part_code)}"></td><td><input type="number" step="any" data-l="${i}|qty" value="${esc(l.qty)}"></td><td><input data-l="${i}|unit" value="${esc(l.unit)}"></td>${m ? `<td><input type="number" step="any" data-l="${i}|unit_price" value="${esc(l.unit_price)}"></td><td class="n" id="lt-${i}">${vnd((+l.qty || 0) * (+l.unit_price || 0))}</td>` : ''}<td><button type="button" class="btn sm del" data-act="rm-line" data-k="${i}" aria-label="Xóa dòng">×</button></td></tr>`).join('');
  lineTotal();
}
function lineTotal() { const el = $('#rtotal'); if (el) el.textContent = vnd(sum(RL, l => (+l.qty || 0) * (+l.unit_price || 0)) + (+$('#mf-labor_cost')?.value || 0)); }
// ảnh: thu nhỏ còn cạnh dài 1600 px trước khi tải lên
async function shrink(f) {
  if (!/^image\//.test(f.type) || f.size < 400e3) return f;
  try { const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); return b ? new File([b], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : f; } catch { return f; }
}
async function upload(files, eqId, refTable, refId, say = () => { }) {
  let n = 0;
  for (const f0 of files) {
    say(`Đang tải lên ${++n}/${files.length}…`);
    const f = await shrink(f0), ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const path = `${eqId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from('tb-files').upload(path, f, { contentType: f.type || 'application/octet-stream' });
    if (error) throw error;
    await q(sb.from('tb_files').insert({ equipment_id: eqId, ref_table: refTable || null, ref_id: refId || null, path, name: f0.name, size: f.size, mime: f.type }));
  }
}
async function openRep(eqId, id, preset = {}) {
  const r = id ? await q(sb.from('tb_repairs').select('*, repair_items:tb_repair_items(*)').eq('id', id).single()) : { equipment_id: eqId || F.eq || S.eq[0]?.id, repair_date: today(), repair_items: [], status: mgr() ? 'xong' : 'cho', ...preset };
  if (!id && r.equipment_id) r.meter = Math.round(info(S.byId[r.equipment_id]).cur);
  if (!id) r.reported_by = S.prof?.full_name || S.user?.email;
  RL = r.repair_items.map(i => ({ ...i })); if (!RL.length) RL.push({ qty: 1 });
  const m = mgr(), report = r.status === 'hd' && !id;
  const stopTxt = r.stop_date ? `Máy dừng từ ${fd(r.stop_date)}${r.status === 'xong' ? (r.done_date ? ` đến ${fd(r.done_date)}: ${+r.down_days || 0} ngày` : '') : `, đã ${diff(r.stop_date, today())} ngày`}` : +r.down_days ? `Số ngày dừng đã ghi: ${+r.down_days}` : '';
  modal(id ? 'Cập nhật phiếu sửa chữa' : report ? 'Báo hỏng' : 'Ghi sửa chữa', `<div class="grid2">${eqSel(r.equipment_id)}${fld('repair_date', 'Ngày', r.repair_date, 'date', 'required')}${sel('status', 'Trạng thái', Object.entries(RST), r.status || 'xong')}${fld('meter', 'Giờ đồng hồ', r.meter, 'number')}${fld('reported_by', 'Người báo', r.reported_by)}${report ? '' : fld('done_date', 'Ngày xong (khi Đã xong)', r.done_date, 'date') + fld('workshop', 'Đơn vị sửa', r.workshop) + (m ? fld('labor_cost', 'Tiền nhân công (đ)', r.labor_cost, 'number') : '')}</div>
    <p class="note">Hoạt động: máy có hư hỏng nhưng vẫn chạy, không tính ngày dừng. Chờ sửa, Đang sửa: máy dừng, web tự tính số ngày dừng từ ngày chọn tới khi Đã xong.${stopTxt ? ' <b>' + esc(stopTxt) + '</b>' : ''}</p>
    ${fld('title', report ? 'Hư hỏng gì? *' : 'Nội dung sửa chữa *', r.title, 'text', `required placeholder="${report ? 'VD: Rò dầu xi lanh gầu, động cơ nóng' : 'VD: Thay bơm thủy lực chính'}"`)}
    <label>Ảnh, chứng từ (chụp ảnh hư hỏng, hóa đơn…)<input type="file" id="mf-files" accept="image/*,application/pdf" multiple></label>
    <details ${report ? '' : 'open'}><summary>Phụ tùng, vật tư thay thế</summary><div class="scroll"><table class="lines" id="lines"><thead><tr></tr></thead><tbody></tbody></table></div>
    <div class="row" style="justify-content:space-between"><button type="button" class="btn sm ghost" data-act="add-line">Thêm dòng</button>${m ? '<span>Tổng: <b id="rtotal"></b></span>' : ''}</div></details>
    <label>Ghi chú<textarea name="note">${esc(r.note)}</textarea></label>
    ${m ? `<label class="chk"><input type="checkbox" name="apr_now" ${r.approval === 'duyet' ? 'checked' : ''}> Duyệt chi phí phiếu này${r.approval === 'duyet' && r.approved_by ? ` <span class="note">(đã duyệt bởi ${esc(r.approved_by)})</span>` : ''}</label>` : ''}`,
    async v => { const { apr_now, ...vv } = v, o = { ...vv, meter: nn(v.meter) };
      // ngày dừng máy: bắt đầu khi chuyển sang Chờ sửa / Đang sửa (phiếu mới: ngày báo; cập nhật: hôm nay), kết thúc khi Đã xong
      const nowStop = repStop(o);
      if (nowStop && !r.stop_date) o.stop_date = id ? today() : o.repair_date;
      if (o.status === 'hd') { if (repStop(r) && r.stop_date) o.down_days = addDown(r, today()); o.stop_date = null; }
      if (o.status !== 'xong') o.done_date = null; else if (!o.done_date) o.done_date = id ? today() : o.repair_date;
      const sd = o.stop_date ?? r.stop_date, dd = o.done_date;
      if (o.status === 'xong' && sd && repStop(r)) o.down_days = addDown({ ...r, stop_date: sd }, dd);
      if (m) { if (apr_now && r.approval !== 'duyet') Object.assign(o, { approval: 'duyet', approved_by: S.prof?.full_name || S.user.email, approved_at: new Date().toISOString() }); else if (!apr_now && r.approval === 'duyet') Object.assign(o, { approval: 'cho', approved_by: null, approved_at: null }); }
      if (m) o.labor_cost = nn(v.labor_cost) || 0;
      const items = RL.filter(l => String(l.part_name || '').trim()).map(l => ({ part_name: l.part_name.trim(), part_code: l.part_code || null, qty: +l.qty || 1, unit: l.unit || null, unit_price: +l.unit_price || 0 }));
      let rid = id; if (id) await q(sb.from('tb_repairs').update(o).eq('id', id)); else rid = (await q(sb.from('tb_repairs').insert(o).select('id').single())).id;
      if (id) await q(sb.from('tb_repair_items').delete().eq('repair_id', rid));
      if (items.length) await q(sb.from('tb_repair_items').insert(items.map(i => ({ ...i, repair_id: rid }))));
      if (!id && r._plan) await q(sb.from('tb_rep_plan').update({ repair_id: rid }).eq('id', r._plan));
      if (nowStop && o.stop_date) { // ghi tình trạng Sửa chữa cho ngày máy bắt đầu dừng
        const d = o.stop_date, ex = await q(sb.from('tb_hour_logs').update({ state: 'H' }).eq('equipment_id', o.equipment_id).eq('log_date', d).select('equipment_id')).catch(() => []);
        if (!ex.length) await q(sb.from('tb_hour_logs').insert({ equipment_id: o.equipment_id, log_date: d, meter: o.meter || null, state: 'H', site: S.byId[o.equipment_id]?.site || null, note: 'Dừng máy sửa chữa: ' + o.title })).catch(() => {});
      }
      const fs = [...($('#mf-files')?.files || [])]; if (fs.length) await upload(fs, o.equipment_id, 'tb_repairs', rid, t => $('#merr').textContent = t);
      await loadCore(); }, true);
  drawLines(); $('#mf-labor_cost')?.addEventListener('input', lineTotal);
}
function confirmBox(text, fn) { modal('Xác nhận', `<p>${esc(text)}</p>`, fn); $('#msave').textContent = 'Đồng ý'; }

// ---------- lưu giờ ----------
let UNL = {}; // máy đang mở khóa để sửa số đã nhập: khóa theo ngày|máy
async function saveDay(only) { // only: lưu riêng một máy, các máy khác đang nhập dở vẫn giữ
  const d0 = gioDate(), rows = [], bad = [];
  for (const [id, d] of Object.entries(D).filter(([id]) => !only || id === only)) {
    const r = V.rows?.[id] || {}, m = d.m ?? r.meter, mv = m === '' || m == null ? null : +m;
    if (mv != null && r.prev_meter != null && mv < +r.prev_meter) bad.push(S.byId[id]?.code);
    const fu = d.f ?? r.fuel; rows.push({ equipment_id: id, log_date: d0, meter: mv, state: d.s ?? r.state ?? defSt(id), site: S.byId[id]?.site || null, note: (d.n ?? r.note) || null, fuel: fu === '' || fu == null ? null : +fu, updated_at: new Date().toISOString() });
  }
  if (bad.length) { toast('Số đồng hồ nhỏ hơn lần trước: ' + bad.join(', ')); $('#day-msg').innerHTML = `<span class="err">Số đồng hồ nhỏ hơn lần trước: ${esc(bad.join(', '))}. Kiểm tra lại rồi lưu.</span>`; return; }
  if (!rows.length) { toast('Chưa có gì thay đổi'); return; }
  await q(sb.from('tb_hour_logs').upsert(rows, { onConflict: 'equipment_id,log_date' }));
  await syncRep(rows).catch(() => {});
  if (only) { delete D[only]; delete UNL[d0 + '|' + only]; } else { D = {}; UNL = {}; } toast(only ? `Đã lưu ${S.byId[only]?.code} (ngày chốt ${fd(d0)})` : `Đã lưu ${rows.length} máy (ngày chốt ${fd(d0)})`); await loadCore(); await render(true);
}

// liên kết tình trạng ngày với phiếu báo hỏng đang mở: ghi Sửa chữa thì phiếu Hoạt động chuyển Chờ sửa;
// ghi Hoạt động khi phiếu còn Chờ sửa / Đang sửa thì hỏi lại, không tự đổi
async function syncRep(rows) {
  const last = {}; rows.filter(h => h.state).forEach(h => { if (!last[h.equipment_id] || h.log_date > last[h.equipment_id].log_date) last[h.equipment_id] = h; });
  // ghi bù ngày cũ (đã có ngày mới hơn) chỉ đổi lịch sử, không đổi phiếu báo hỏng
  const ids = Object.keys(last), lt = ids.length ? await q(sb.from('tb_hour_logs').select('equipment_id,log_date').in('equipment_id', ids).not('state', 'is', null).lte('log_date', today()).order('log_date', { ascending: false }).gt('log_date', Object.values(last).reduce((a, h) => a < h.log_date ? a : h.log_date, '9999')).limit(1000)).catch(() => []) : [];
  for (const x of lt) if (last[x.equipment_id] && x.log_date > last[x.equipment_id].log_date) delete last[x.equipment_id];
  const ask = [];
  for (const h of Object.values(last)) for (const r of (S.open || []).filter(r => r.equipment_id === h.equipment_id && r.repair_date <= h.log_date)) {
    if (h.state === 'H' && r.status === 'hd') { await q(sb.from('tb_repairs').update({ status: 'cho', stop_date: h.log_date }).eq('id', r.id)).catch(() => {}); toast(`${S.byId[r.equipment_id]?.code}: phiếu "${r.title}" chuyển sang Chờ sửa (máy dừng từ ${fd(h.log_date)})`); }
    else if (h.state === 'L' && repStop(r)) ask.push({ r, h }); }
  if (!ask.length) return;
  await new Promise(res => { confirmBox(`Máy ghi Hoạt động nhưng phiếu báo hỏng còn Chờ sửa / Đang sửa: ${ask.map(({ r }) => `${S.byId[r.equipment_id]?.code} (${r.title})`).join('; ')}. Máy đã chạy lại? Bấm Đồng ý để chuyển phiếu sang "Hoạt động (máy vẫn chạy)" và ngừng tính ngày dừng. Bấm Hủy để giữ nguyên phiếu.`, async () => {
      for (const { r, h } of ask) await q(sb.from('tb_repairs').update({ status: 'hd', stop_date: null, down_days: addDown(r, h.log_date) }).eq('id', r.id));
      res(); });
    $('#ov [data-act=close]')?.addEventListener('click', () => res(), { once: true }); });
}

// ---------- điều hướng và vẽ trang ----------
// nhóm trang: menu chính gọn, các trang cùng nhóm hiện thành thẻ con
const GRP = { tb: 'thiet-bi', 'dieu-chuyen': 'thiet-bi', 'du-an': 'thiet-bi', 'tem-qr': 'thiet-bi', 'tho-vh': 'thiet-bi', 'tong-quan': 'bao-cao', 'ke-hoach-bd': 'bao-cao', 'hieu-qua': 'bao-cao', 'cong-trinh': 'bao-cao', 'bao-duong': 'bao-tri', 'sua-chua': 'bao-tri', 'giay-to': 'bao-tri', 'danh-muc': 'bao-tri', kho: 'bao-tri', excel: 'quan-tri', 'nguoi-dung': 'quan-tri' };
const SUB = {
  'thiet-bi': [['thiet-bi', 'Danh sách máy'], ['dieu-chuyen', 'Điều chuyển dự án', 1], ['du-an', 'Danh mục dự án'], ['tho-vh', 'Thợ vận hành'], ['tem-qr', 'Tem QR']],
  'bao-cao': [['tong-quan', 'Báo cáo lãnh đạo'], ['ke-hoach-bd', 'Báo cáo tháng'], ['hieu-qua', 'Hiệu quả máy'], ['cong-trinh', 'Chi phí theo công trình', 1]],
  'bao-tri': [['sua-chua', 'Sửa chữa, báo hỏng'], ['bao-duong', 'Bảo dưỡng C1/C2'], ['giay-to', 'Kiểm định, bảo hiểm'], ['kho', 'Kho vật tư dự án'], ['danh-muc', 'Danh mục việc BD']],
  'quan-tri': [['excel', 'Nhập, xuất Excel', 1], ['nguoi-dung', 'Người dùng, cài đặt', 1]],
};
function route() { const h = decodeURIComponent(location.hash.slice(1)); if (vh()) { const e = h.startsWith('tb-') && S.byCode[h.slice(3)]; if (h.startsWith('tb-')) F.teq = e ? e.id : ''; return ['vh']; } if (ro() && !S.off && !roPage(h)) return ['tong-quan']; if (S.off) { const e = h.startsWith('tb-') && S.byCode[h.slice(3)]; if (e) F.teq = e.id; return ['tho']; } if (h.startsWith('tb-')) return ['tb', h.slice(3)]; return [VIEWS[h] && h !== 'tho' && h !== 'vh' ? h : mgr() ? 'tong-quan' : 'gio']; }
let seq = 0;
async function render(full) {
  if (!S.prof) return;
  if (full && !navigator.onLine && !S.off) await loadCore().catch(() => { });
  const [r, arg] = route(), v = VIEWS[r], my = ++seq;
  const g = GRP[r] || r;
  $$('#nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.g === g));
  const main = $('#main');
  if (full && v.load) { if (!main.dataset.r || main.dataset.r !== location.hash) main.innerHTML = '<p class="note pad">Đang tải…</p>'; try { await v.load(arg); } catch (e) { if (my !== seq) return; if (offline(e) && !S.off) { await loadCore().catch(() => { }); if (S.off) return render(true); } main.innerHTML = `<p class="err pad">Không tải được dữ liệu: ${esc(msg(e))}</p>`; return; } }
  if (my !== seq) return;
  const a = document.activeElement, aid = main.contains(a) ? a.id : null, ss = a?.selectionStart, se = a?.selectionEnd;
  const subs = (ro() && g !== 'bao-cao' ? [] : SUB[g] || []).filter(x => !x[2] || mgr() && !(ro() && x[0] === 'nguoi-dung'));
  main.innerHTML = (subs.length > 1 ? `<div class="subnav scroll no-print">${subs.map(([h, t]) => `<a href="#${h}" ${h === r ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>` : '') + v.draw(arg); main.dataset.r = location.hash;
  $$('table.stack', main).forEach(t => { const h = $$('thead th', t).map(x => x.textContent); $$('tbody tr', t).forEach(tr => [...tr.children].forEach((td, i) => { if (h[i] && !td.hasAttribute('colspan')) td.dataset.th = h[i]; })); });
  if (aid) { const el = document.getElementById(aid); if (el) { el.focus(); try { el.setSelectionRange(ss, se); } catch { } } }
}
async function refresh() { await render(true); }

// ô ngày: trình duyệt máy để tiếng Anh hiện tháng/ngày/năm, gõ ngày lớn hơn 12 bị nhảy sang ô tháng.
// Mọi ô ngày hiện thành ô gõ ngày/tháng/năm; ô ngày gốc ẩn bên dưới vẫn giữ giá trị yyyy-mm-dd cho mã web, nút lịch mở bảng chọn ngày của trình duyệt
function dmyParse(s) {
  s = String(s || '').trim(); if (!s) return '';
  let m = s.match(/^(\d{1,2})[\/.\-\s](\d{1,2})[\/.\-\s](\d{2}|\d{4})$/) || s.match(/^(\d{2})(\d{2})(\d{4}|\d{2})$/);
  if (!m) { const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (!iso) return null; m = [0, iso[3], iso[2], iso[1]]; }
  let [, dd, mm, yy] = m; dd = +dd; mm = +mm; yy = +yy; if (yy < 100) yy += 2000;
  const t = new Date(yy, mm - 1, dd); return t.getFullYear() === yy && t.getMonth() === mm - 1 && t.getDate() === dd ? ymd(t) : null;
}
function dateFix(root) {
  for (const di of (root.querySelectorAll ? root.querySelectorAll('input[type=date]:not([data-dx])') : [])) {
    di.dataset.dx = '1'; const w = document.createElement('span'), tx = document.createElement('input'), bt = document.createElement('button');
    w.className = 'dwrap'; tx.type = 'text'; tx.className = 'dtx'; tx.placeholder = 'dd/mm/yyyy'; tx.inputMode = 'numeric'; tx.autocomplete = 'off'; tx.value = fd(di.value);
    if (di.required) { tx.required = true; di.required = false; } if (di.disabled) tx.disabled = bt.disabled = true; if (di.style.cssText) tx.style.cssText = di.style.cssText;
    bt.type = 'button'; bt.className = 'dbtn'; bt.tabIndex = -1; bt.title = 'Chọn ngày'; bt.setAttribute('aria-label', 'Chọn ngày'); bt.textContent = '📅';
    di.before(w); w.append(tx, bt, di); di.classList.add('dhide'); di.tabIndex = -1;
    const fire = () => { di.dispatchEvent(new Event('input', { bubbles: true })); di.dispatchEvent(new Event('change', { bubbles: true })); };
    tx.addEventListener('input', () => { tx.setCustomValidity(''); const v = tx.value.replace(/\D/g, ''); if (/^\d+$/.test(tx.value) && v.length === 8) tx.value = v.slice(0, 2) + '/' + v.slice(2, 4) + '/' + v.slice(4); });
    tx.addEventListener('change', () => { const v = dmyParse(tx.value);
      if (v === null) { tx.setCustomValidity('Gõ ngày theo dạng ngày/tháng/năm, ví dụ 25/12/2026'); tx.reportValidity(); return; }
      if (v && ((di.min && v < di.min) || (di.max && v > di.max))) { tx.setCustomValidity(di.max && v > di.max ? `Không được sau ngày ${fd(di.max)}` : `Không được trước ngày ${fd(di.min)}`); tx.reportValidity(); return; }
      tx.setCustomValidity(''); tx.value = fd(v); if (di.value !== v) { di.value = v; fire(); } });
    di.addEventListener('change', () => { if (fd(di.value) !== tx.value && dmyParse(tx.value) !== di.value) tx.value = fd(di.value); });
    bt.addEventListener('click', () => { try { di.showPicker(); } catch { di.classList.remove('dhide'); di.focus(); } });
  }
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) dateFix(n.matches?.('input[type=date]') ? n.parentNode : n); }).observe(document.documentElement, { childList: true, subtree: true });
dateFix(document);

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.f && !t.dataset.load) { F[t.dataset.f] = t.value; render(false); }
  if (t.dataset.d) { const [id, k] = t.dataset.d.split('|'); (D[id] ??= {})[k] = t.value; if (k === 'm') $('#hc-' + id).innerHTML = hc(V.rows?.[id]?.prev_meter, t.value, V.rows?.[id]?.prev_date, gioDate(), unitOf(S.byId[id]) === 'km'); }
  if (t.dataset.d2) { const [i, k] = t.dataset.d2.split('|'); DL[i][k] = t.value;
    if (k === 'name') { const x = DLP.find(p => norm((p.code ? p.code + ' · ' : '') + p.name) === norm(t.value)); if (x) { DL[i].unit = x.unit; DL[i].cat = x.category; if (!DL[i].price && x.unit_price && mgr()) DL[i].price = x.unit_price; const tr = t.closest('tr'); const u = tr.querySelector('[data-d2$="|unit"]'), c = tr.querySelector('[data-d2$="|cat"]'), pr = tr.querySelector('[data-d2$="|price"]'); if (u) u.value = x.unit; if (c) c.value = x.category; if (pr && !pr.value && x.unit_price) pr.value = x.unit_price; } else if (!DL[i].catSet) { const g = guessCat(t.value); DL[i].cat = g.cat; const tr = t.closest('tr'), c = tr.querySelector('[data-d2$="|cat"]'), u = tr.querySelector('[data-d2$="|unit"]'); if (c) c.value = g.cat; if (u && !u.value && g.unit) { u.value = g.unit; DL[i].unit = g.unit; } } }
    if (k === 'cat') DL[i].catSet = true;
    $('#dl-sum') && ($('#dl-sum').textContent = `${DL.length} dòng` + (mgr() && $('[data-d2$="|price"]') ? ` · tổng ${vnd(sum(DL, l => (+l.qty || 0) * (+l.price || 0)))}` : '')); }
  if (t.dataset.sm) { const [i, k] = t.dataset.sm.split('|'); SM[i][k] = t.value; if (k === 'name' && !SM[i].unitSet) { const g = guessCat(t.value); SM[i].cat = g.cat; } const st = $('#sm-st-' + i); if (st) st.innerHTML = smStat(SM[i]); }
  if (t.dataset.vl) { const [i, k] = t.dataset.vl.split('|'); VL[i][k] = t.value; return; }
  if (t.dataset.mlopt != null) { const l = ML[+t.dataset.mlopt]; if (l) { l.qty = t.checked ? l.kq || 1 : 0; drawML(); } }
  if (t.dataset.ml) { const [i, k] = t.dataset.ml.split('|'); ML[i][k] = t.value; ML[i].touched = 1; if (k === 'part') drawML(); else { const val = sum(ML, l => (+l.qty || 0) * (+MLP.find(x => x.id === l.part)?.unit_price || 0)); $('#ml-sum').textContent = `(${ML.filter(l => l.part || String(l.name || '').trim()).length} loại${mgr() && val ? ', ' + vnd(val) : ''})`; } }
  if (t.dataset.kl) { const [i, k] = t.dataset.kl.split('|'); KL[i][k] = t.value; }
  if (t.dataset.l) { const [i, k] = t.dataset.l.split('|'); RL[i][k] = t.value; const el = $('#lt-' + i); if (el) el.textContent = vnd((+RL[i].qty || 0) * (+RL[i].unit_price || 0)); lineTotal(); }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.dataset.wait) { const [eid, k] = t.dataset.wait.split('|'), o = { [k + '_wait']: t.checked }; try { await q(sb.from('tb_equipment').update(o).eq('id', eid)); Object.assign(S.byId[eid] || {}, o); toast(t.checked ? 'Đã ghi: mua khi có dự án mới, không báo ở dashboard' : 'Đã bỏ ghi chờ dự án mới'); await render(true); } catch (er) { t.checked = !t.checked; toast('Không lưu được: ' + er.message); } return; }
  if (t.id === 'f-teq' && vh()) { const e = S.byId[t.value]; if (e) location.hash = 'tb-' + encodeURIComponent(e.code); else { F.teq = ''; localStorage.removeItem('tb_eq'); if (location.hash) location.hash = ''; else render(false); } return; }
  if (t.dataset.f && t.dataset.load !== undefined) {
    if (t.value === '') return;
    const isGio = ['date', 'gmo', 'gwk'].includes(t.dataset.f);
    if (isGio && Object.keys(D).length && !await askDiscard()) { t.value = F[t.dataset.f]; return; }
    F[t.dataset.f] = t.dataset.f === 'gwk' ? +t.value : t.value;
    if (isGio) D = {};
    render(true); return;
  }
  if (t.dataset.f && t.tagName === 'SELECT') { F[t.dataset.f] = t.value; render(false); }
  if (t.id === 'up-eq' && t.files.length) { const say = m => { const el = $('#up-msg'); if (el) el.textContent = m; }; try { await upload([...t.files], t.dataset.eq, null, null, say); toast('Đã tải lên'); await render(true); } catch (e) { say('Lỗi tải lên: ' + msg(e)); } }
  if (t.dataset.pj !== undefined && t.tagName === 'SELECT') { const box = $('#' + t.id + '-new'); if (box) { box.hidden = t.value !== '__new__'; if (t.value === '__new__') $('#' + t.id + '-nn')?.focus(); } }
  if (t.id === 'sm-file' && t.files[0]) { SMF = t.files[0]; try { await smRead(SMF); } catch (e) { $('#sm-msg').innerHTML = `<span class="err">Không đọc được file: ${esc(msg(e))}</span>`; } }
  if (t.id === 'mf-site' && $('#sm')) drawSM();
  if (t.id === 'kit-replace' && XP) { XP.kitReplace = t.checked; return; }
  if (t.id === 'xfile' && t.files[0]) { try { await parseImport(t.files[0]); render(false); } catch (e) { toast('Không đọc được file: ' + msg(e)); } }
});
function askDiscard() { return new Promise(res => { confirmBox('Các số giờ đang nhập chưa được lưu. Bỏ qua và chuyển kỳ?', async () => res(true)); $('#ov [data-act=close]').addEventListener('click', () => res(false), { once: true }); }); }
document.addEventListener('submit', async ev => {
  if (ro()) { ev.preventDefault(); toast('Tài khoản BLĐ chỉ xem báo cáo, không sửa được dữ liệu'); return; }
  if (ev.target.id === 'quick') { ev.preventDefault(); const e = S.byCode[route()[1]], m = $('#qk-m').value, d = $('#qk-date').value;
    if (!m && $('#qk-s').value === 'L') { toast('Nhập số đồng hồ giờ'); return; }
    try { await saveOrQueue('tb_hour_logs', { equipment_id: e.id, log_date: d, meter: m === '' ? null : +m, state: $('#qk-s').value, site: e.site || null, note: $('#qk-n').value || null, fuel: $('#qk-f').value === '' ? null : +$('#qk-f').value, updated_at: new Date().toISOString() }, 'equipment_id,log_date'); if (navigator.onLine) { toast('Đã lưu giờ'); await syncRep([{ equipment_id: e.id, log_date: d, state: $('#qk-s').value }]).catch(() => {}); await loadCore(); await render(true); } } catch (er) { toast(msg(er)); } }
  if (ev.target.id === 'setf') { ev.preventDefault(); const o = {}; for (const k of ['company', 'warn_hours', 'warn_days', 'std_hours', 'fuel_price', 'replace_pct', 'lock_before']) { const v = $('#s-' + k).value; o[k] = k === 'company' ? v : k === 'lock_before' ? v || null : +v; }
    const dv = t => { const m = String(t).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
    const hl = $('#s-holidays')?.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [a, b, ...n] = l.split(/\s+-\s+/); const from = dv(a), to = dv(b || a) || from; return from ? { from, to: to < from ? from : to, name: n.join(' - ') } : null; });
    if (hl) { const yy = new Set(hl.filter(Boolean).map(x => +x.from.slice(0, 4))); hl.push(...(Array.isArray(c0h()) ? c0h() : HOL_DEF).filter(h => !yy.has(+h.from.slice(0, 4)))); if (hl.some(x => !x)) { toast('Ngày nghỉ: có dòng sai dạng, ví dụ 04/02/2027 - 10/02/2027 - Tết Nguyên đán'); return; } o.holidays = hl.sort((x, y) => x.from.localeCompare(y.from)); }
    try { await q(sb.from('tb_settings').update(o).eq('id', 1)); await loadCore(); toast('Đã lưu cài đặt'); } catch (er) { toast(msg(er)); } }
});
document.addEventListener('click', async ev => {
  const lk = ro() && ev.target.closest('a[href^="#"],tr[data-go]'); if (lk && !roPage(decodeURIComponent((lk.dataset.go || lk.getAttribute('href')).replace(/^#/, '')))) { ev.preventDefault(); toast('Tài khoản BLĐ chỉ xem các trang báo cáo'); return; }
  const go = ev.target.closest('tr[data-go]'); if (go && !ev.target.closest('a,button')) { location.hash = go.dataset.go; return; }
  if (ev.target.closest('#ov a[href^="#"]')) close();
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const { act, id, k } = b.dataset;
  if (vh() && !VH_OK.has(act)) { ev.preventDefault(); toast('Tài khoản thợ vận hành không dùng được chức năng này'); return; }
  if (ro() && !RO_OK.has(act)) { ev.preventDefault(); toast('Tài khoản BLĐ chỉ xem báo cáo, không sửa được dữ liệu'); return; }
  try {
    switch (act) {
      case 'close': close(); break;
      case 'gio-mode': if (k !== F.gioMode) { if (Object.keys(D).length && !await askDiscard()) break; F.gioMode = k; D = {}; render(true); } break;
      case 'gio-miss': F.gmiss = !F.gmiss; render(false); break;
      case 'gio-wk': { if (Object.keys(D).length && !await askDiscard()) break; const [mo, wi] = String(k || '').split('|'); if (mo) { F.gioMode = 'week'; F.gmo = mo; F.gwk = +wi || 0; F.gmiss = true; D = {}; } if (M) close(); if (route()[0] === 'gio') render(true); else location.hash = 'gio'; break; }
      case 'kho-mode': F.kmode = k; render(false); break;
      case 'add-eq': openEq(); break;
      case 'edit-eq': openEq(id); break;
      case 'del-eq': { const e = S.byId[id]; confirmBox(`Xóa máy ${e.code} cùng toàn bộ giờ, bảo dưỡng, giấy tờ và sửa chữa của máy này? Không hoàn tác được.`, async () => { await q(sb.from('tb_equipment').delete().eq('id', id)); await loadCore(); location.hash = 'thiet-bi'; }); break; }
      case 'add-maint': openMaint(id); break;
      case 'edit-maint': openMaint(null, id); break;
      case 'add-cert': openCert(id, k); break;
      case 'edit-cert': openCert(null, null, id); break;
      case 'cert-files': { const fs = (V.cFiles?.[id] || (V.fl || []).filter(x => x.ref_table === 'tb_certificates' && x.ref_id === id)); if (!fs.length) { toast('Chưa có tệp đính kèm'); break; } const { data } = await sb.storage.from('tb-files').createSignedUrls(fs.map(f => f.path), 600); (data || []).forEach(x => x.signedUrl && window.open(x.signedUrl, '_blank', 'noopener')); break; }
      case 'add-rep': openRep(id); break;
      case 'report': openRep(id, null, { status: 'hd' }); break;
      case 'edit-rep': openRep(null, id); break;
      case 'tho-hours': openHours(id); break;
      case 'vh-maint': openMaintVh(S.byId[id]); break;
      case 'vm-add': VL.push({ name: '', unit: '', qty: '' }); drawVL(); $(`#vl [data-vl="${VL.length - 1}|name"]`)?.focus(); break;
      case 'vm-rm': VL.splice(+k, 1); drawVL(); break;
      case 'check': openCheck(id); break;
      case 'wc': F.wc = k; render(false); break;
      case 'dd': DD[k]?.(); break;
      case 'ck-all': $$('.ck-i').forEach(x => x.checked = true); break;
      case 'add-op': openOp(); break;
      case 'edit-op': openOp(id); break;
      case 'transfer': openTransfer(id); break;
      case 'tr-done': trDone(id); break;
      case 'kt': F.kt = k; render(false); break;
      case 'kh-live': F.klive = !F.klive; render(false); break;
      case 'kh-save': confirmBox(`Chốt kế hoạch ${perTxt(k).toLowerCase()} theo số liệu hiện tại? Bản chốt dùng để so với thực tế trong báo cáo giám sát cuối tháng.`, () => khSave(k)); break;
      case 'vt-save': b.disabled = true; try { await vtSave(k); } finally { b.disabled = false; } break;
      case 'kh-xls': await xlsPlan(k); break;
      case 'd6-xls': await xlsD6(); break;
      case 'gs-xls': await xlsGS(k); break;
      case 'sc-xls': await xlsSC(); break;
      case 'cb-xls': await xlsCB(); break;
      case 'kdbh-xls': await xlsKDBH(); break;
      case 'gm-xls': await xlsGM(); break;
      case 'tt-xls': await xlsTT(); break;
      case 'kit': openKit(id); break;
      case 'rpl': openRPL(id, k); break;
      case 'rpl-rm': confirmBox('Xóa dòng kế hoạch sửa chữa này?', async () => { await q(sb.from('tb_rep_plan').delete().eq('id', id)); }); break;
      case 'rpl-go': { const x = V.rpl.find(r => r.id === id); if (x) openRep(x.equipment_id, null, { title: x.title, repair_date: x.plan_date && x.plan_date <= today() ? x.plan_date : today(), note: x.note, status: 'dang', _plan: x.id }); break; }
      case 'kl-add': KL.push({ unit: 'Cái', qty: 1, levels: 'C2' }); drawKL(); break;
      case 'kl-rm': KL.splice(+k, 1); drawKL(); break;
      case 'site-add': if (pjOn()) { openPj(); break; } modal('Thêm dự án', `${fld('name', 'Tên dự án, công trường *', '', 'text', 'required')}<p class="note">Dự án mới hiện ở "Máy đang ở đâu" và trong danh sách chọn khi điều chuyển máy.</p>`, async v => { const n = String(v.name || '').trim(); if (!n) throw new Error('Chưa nhập tên dự án'); if (sitesAll().some(x => norm(x) === norm(n))) throw new Error('Đã có dự án này'); await saveSites([...siteList(), n]); toast('Đã thêm dự án ' + n); }); break;
      case 'site-rm': { if (pjOn()) { const x = pjFind(k); confirmBox(`Kết thúc dự án "${k}"? Dự án ẩn khỏi ô chọn, dữ liệu cũ giữ nguyên; mở lại được ở Danh mục dự án.`, async () => { await q(sb.from('tb_projects').update({ active: false, closed_at: today() }).eq('id', x.id)); await loadCore(); }); break; }
        confirmBox(`Xóa dự án "${k}" khỏi danh sách?`, async () => { await saveSites(siteList().filter(x => x !== k)); }); break; }
      case 'pj-add': openPj(); break;
      case 'pj-edit': openPj(id); break;
      case 'pj-close': { const x = S.pj.find(p => p.id === id), ne = S.allEq.filter(e => nk(e.site) === nk(x.name)); if (ne.length) { toast(`Còn ${ne.length} máy đang ở ${x.name} (${ne.map(e => e.code).join(', ')}). Điều chuyển máy đi trước khi kết thúc.`); break; }
        confirmBox(`Kết thúc dự án "${x.name}"? Dự án ẩn khỏi ô chọn, dữ liệu cũ giữ nguyên.`, async () => { await q(sb.from('tb_projects').update({ active: false, closed_at: today() }).eq('id', id)); await loadCore(); }); break; }
      case 'pj-open': await q(sb.from('tb_projects').update({ active: true, closed_at: null }).eq('id', id)); await loadCore(); await render(true); break;
      case 'pj-merge': pjMerge(S.pj.find(p => p.id === id).name); break;
      case 'pj-mg2': pjMerge(b.dataset.a, b.dataset.b); break;
      case 'pj-diff': { const x = S.pj.find(p => p.id === id); await q(sb.from('tb_projects').update({ not_same: [...(x.not_same || []), b.dataset.b] }).eq('id', id)); toast('Đã ghi nhận là hai dự án khác nhau'); await loadCore(); await render(true); break; }
      case 'pj-new': { const sl = $('#' + k), nn = $('#' + k + '-nn'); try { const n = await pjAdd(nn.value); const opt = new Option(n, n, true, true); sl.insertBefore(opt, sl.querySelector('option[value="__new__"]')); sl.value = n; $('#' + k + '-new').hidden = true; toast('Đã thêm dự án ' + n); } catch (e) { toast(msg(e)); } break; }
      case 'tr-cancel': confirmBox('Hủy kế hoạch điều chuyển này?', async () => { await q(sb.from('tb_transfers').update({ status: 'huy' }).eq('id', id)); await loadCore(); }); break;
      case 'approve': await openApprove(id); break;
      case 'pend-list': F.rs = 'appr'; F.from = addD(today(), -730); break;
      case 'ml-add': ML.push(MLP.length ? { qty: '', extra: 1 } : { name: '', qty: '', free: 1, extra: 1 }); drawML(); break;
      case 'ml-rm': ML.splice(+k, 1); drawML(); break;
      case 'dl-add': DL.push({ qty: '' }); drawDL(); $$('#dl tbody tr').pop()?.querySelector('input')?.focus(); break;
      case 'dl-rm': DL.splice(+k, 1); if (!DL.length) DL.push({ qty: '' }); drawDL(); break;
      case 'doc-files': { const d = (V.docs || []).find(x => x.id === id); const { data } = await sb.storage.from('tb-files').createSignedUrls(d.files.map(f => f.path), 600); (data || []).forEach(x => x.signedUrl && window.open(x.signedUrl, '_blank', 'noopener')); break; }
      case 'add-part': openPart(); break;
      case 'edit-part': openPart(id); break;
      case 'del-part': close(); confirmBox('Xóa mã hàng này cùng toàn bộ lịch sử nhập, xuất?', async () => { await q(sb.from('tb_parts').delete().eq('id', id)); await loadCore(); }); break;
      case 'move-in': await openMove('in', id, null, b.dataset.site); break;
      case 'sm-open': await openSmart(); break;
      case 'sm-add': SM.push({ eq: '', name: '', code: '', unit: '', qty: '', price: '' }); drawSM(); $$('#sm tbody tr').pop()?.querySelector('input')?.focus(); break;
      case 'sm-rm': SM.splice(+k, 1); drawSM(); break;
      case 'move-out': await openMove('out', id, b.dataset.eq, b.dataset.site); break;
      case 'add-task': openTask(); break;
      case 'edit-task': openTask(id); break;
      case 'del-task': confirmBox('Xóa công việc này khỏi danh mục?', async () => { await q(sb.from('tb_pm_tasks').delete().eq('id', id)); await loadCore(); }); break;
      case 'del-doc': confirmBox('Xóa phiếu này cùng các dòng nhập, xuất và ảnh đính kèm? Không hoàn tác được.', async () => { const d = (V.docs || []).find(x => x.id === id); if (d?.files?.length) await sb.storage.from('tb-files').remove(d.files.map(f => f.path)); await q(sb.from('tb_stock_docs').delete().eq('id', id)); await loadCore(); render(true); }); break;
      case 'del-file': confirmBox('Xóa tệp này? Không hoàn tác được.', async () => { const { data } = await sb.from('tb_files').select('path').eq('id', id).single(); if (data) await sb.storage.from('tb-files').remove([data.path]); await q(sb.from('tb_files').delete().eq('id', id)); render(true); }); break;
      case 'del-row': confirmBox('Xóa dòng này? Không hoàn tác được.', async () => { await q(sb.from(b.dataset.t).delete().eq('id', id)); await loadCore(); }); break;
      case 'add-line': RL.push({ qty: 1 }); drawLines(); $(`[data-l="${RL.length - 1}|part_name"]`).focus(); break;
      case 'rm-line': RL.splice(+k, 1); drawLines(); break;
      case 'save-day': b.disabled = true; try { await saveDay(); } finally { b.disabled = false; } break;
      case 'edit-one': UNL[gioDate() + '|' + id] = true; render(false); setTimeout(() => $('#m-' + id)?.focus(), 50); break;
      case 'save-one': b.disabled = true; try { await saveDay(id); } finally { b.disabled = false; } break;
      case 'preset': F.ef = b.dataset.a; F.et = b.dataset.b; render(true); break;
      case 'print': window.print(); break;
      case 'tpl': await template(); break;
      case 'backup': b.disabled = true; try { await backup(); } finally { b.disabled = false; } break;
      case 'export': if (b.dataset.full) await exportAll($('#x-from').value, $('#x-to').value, true); else await exportAll(b.dataset.a, b.dataset.b); break;
      case 'cancel-import': XP = null; render(false); break;
      case 'do-import': { b.disabled = true; const say = t => { $('#imsg').textContent = t; }; try { const r = await runImport(say); XP = null; toast('Đã nhập xong'); await render(false); $('#main').insertAdjacentHTML('afterbegin', `<p class="pill ok" style="margin-top:16px">${esc(r)}</p>`); } catch (e) { say(''); $('#imsg').innerHTML = `<span class="err">Lỗi khi nhập: ${esc(msg(e))}. ${XP?.rs ? 'Chọn lại file để làm tiếp, web chỉ thêm phần còn thiếu.' : 'Phần đã nhập trước lỗi vẫn được giữ; sửa file rồi nhập lại.'}</span>`; b.disabled = false; } break; }
      case 'unseed': confirmBox('Xóa tất cả máy mẫu và dữ liệu đi kèm?', async () => { await q(sb.from('tb_equipment').delete().eq('is_sample', true)); await q(sb.from('tb_parts').delete().eq('note', 'Dữ liệu mẫu')); await loadCore(); }); break;
      case 'reload-new': location.reload(); break;
      case 'acc-new': openAcc(); break;
      case 'acc-pass': openAccPass(id); break;
      case 'set-role': await q(sb.from('tb_members').update({ role: $('#role-' + id).value, companies: null }).eq('id', id)); toast('Đã cập nhật'); break;
      case 'net-retry': b.disabled = true; try { await loadCore(); if (S.off) toast('Vẫn chưa có mạng'); else { await render(true); await flushQueue(); } } finally { b.disabled = false; } break;
      case 'q-retry': await flushQueue(); break;
      case 'q-del': confirmBox('Bỏ mục chưa gửi này? Số liệu sẽ không được ghi vào hệ thống.', async () => { qSet(qGet().filter(x => x.k !== id)); drawNet(); }); break;
      case 'logout': await sb.auth.signOut({ scope: 'local' }); await snapDel(); location.reload(); break;
    }
  } catch (e) { toast(msg(e)); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset?.pjnn) { ev.preventDefault(); $(`[data-act="pj-new"][data-k="${ev.target.dataset.pjnn}"]`)?.click(); return; } if (ev.key === 'Escape' && M) close(); if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('[data-act="dd"]')) { ev.preventDefault(); ev.target.click(); } });
addEventListener('hashchange', () => { if (!M) render(true); });

// ---------- đăng nhập ----------
let recovering = false;
function loginView(mode = 'in', note = '') {
  $('#nav').hidden = true; $('#who').innerHTML = '';
  const T = { in: 'Đăng nhập', up: 'Đăng ký tài khoản', forgot: 'Quên mật khẩu', reset: 'Đặt mật khẩu mới' }[mode];
  $('#main').innerHTML = `<form class="login" id="lf"><h1>${T}</h1>
    ${mode === 'up' ? '<label>Họ tên<input id="l-name" required autocomplete="name"></label>' : ''}
    ${mode !== 'reset' ? (mode === 'up' ? '<label>Email<input type="email" id="l-email" required autocomplete="email"></label>' : '<label>Email hoặc số điện thoại<input id="l-email" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>') : ''}
    ${mode !== 'forgot' ? `<label>${mode === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu'}<input type="password" id="l-pass" required minlength="6" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}"></label>` : ''}
    <p class="err" id="lerr">${esc(note)}</p><button class="btn y">${{ in: 'Đăng nhập', up: 'Đăng ký', forgot: 'Gửi email đặt lại mật khẩu', reset: 'Lưu mật khẩu mới' }[mode]}</button>
    ${mode === 'in' ? '<button type="button" class="btn ghost" data-m="forgot">Quên mật khẩu?</button>' : ''}
    ${mode !== 'reset' ? `<button type="button" class="btn ghost" data-m="${mode === 'in' ? 'up' : 'in'}">${mode === 'in' ? 'Chưa có tài khoản? Đăng ký' : 'Quay lại đăng nhập'}</button>` : ''}
    <p class="note">${{ up: 'Sau khi đăng ký, quản lý cần duyệt tài khoản thì bạn mới xem được dữ liệu.', in: 'Quét tem QR trên máy sẽ mở thẳng hồ sơ máy sau khi đăng nhập.', forgot: 'Mở email, bấm vào link trong thư rồi đặt mật khẩu mới. Nếu không thấy thư, xem trong mục Thư rác.', reset: 'Mật khẩu ít nhất 6 ký tự.' }[mode]}</p></form>`;
  $$('#lf [data-m]').forEach(b => b.onclick = () => loginView(b.dataset.m));
  $('#lf').onsubmit = async ev => { ev.preventDefault(); const btn = $('#lf .btn.y'); btn.disabled = true;
    const email = mode === 'reset' ? null : loginEmail($('#l-email').value), password = $('#l-pass')?.value;
    const stop = mode !== 'reset' && !email ? 'Nhập đúng email hoặc số di động 10 chữ số' : mode === 'forgot' && email.endsWith('@' + PHONE_DOMAIN) ? 'Tài khoản số điện thoại không nhận được email. Nhờ P.QLTB đặt lại mật khẩu cho bạn.' : '';
    if (stop) { $('#lerr').textContent = stop; btn.disabled = false; return; }
    let r;
    if (mode === 'in') r = await sb.auth.signInWithPassword({ email, password });
    else if (mode === 'up') r = await sb.auth.signUp({ email, password, options: { data: { full_name: $('#l-name').value.trim() }, emailRedirectTo: BASE } });
    else if (mode === 'forgot') r = await sb.auth.resetPasswordForEmail(email, { redirectTo: BASE });
    else r = await sb.auth.updateUser({ password });
    btn.disabled = false;
    if (r.error) { $('#lerr').textContent = r.error.message === 'Invalid login credentials' ? 'Sai email, số điện thoại hoặc mật khẩu' : r.error.message; return; }
    if (mode === 'forgot') { $('#lerr').textContent = ''; $('#lf .note').textContent = 'Đã gửi email đặt lại mật khẩu tới ' + email + '. Mở email, bấm vào link trong thư rồi đặt mật khẩu mới.'; return; }
    if (mode === 'up' && !r.data.session) { loginView('in', 'Đã gửi email xác nhận. Mở email, bấm vào link xác nhận rồi đăng nhập.'); return; }
    if (mode === 'reset') { recovering = false; toast('Đã đổi mật khẩu'); start((await sb.auth.getSession()).data.session); return; }
    start(r.data.session); };
}
async function start(session) {
  if (recovering) return;
  if (!session) { S.prof = null; loginView(); return; }
  S.user = session.user;
  try { if (!navigator.onLine) throw new Error('offline'); S.prof = await q(sb.from('tb_members').select('*').eq('id', S.user.id).maybeSingle()); } catch (e) { const s = offline(e) ? await snapGet() : null; if (s?.uid !== S.user.id) { $('#main').innerHTML = `<p class="err pad">${offline(e) ? 'Chưa có mạng và máy này chưa lưu dữ liệu. Hãy mở lại khi có sóng.' : esc(msg(e))}</p>`; return; } S.prof = s.prof; }
  $('#who').innerHTML = `<span>${esc(S.prof?.full_name || loginName(S.user.email))} · ${ROLE[S.prof?.role] || ''}</span><button data-act="logout">Đăng xuất</button>`;
  if (!S.prof || S.prof.role === 'cho_duyet') { S.prof = null; $('#main').innerHTML = '<div class="login"><h1>Tài khoản đang chờ duyệt</h1><p>Nhờ quản lý vào mục Người dùng để cấp quyền cho bạn, sau đó tải lại trang.</p></div>'; return; }
  document.body.classList.toggle('ro', ro());
  $('#nav').hidden = vh(); document.body.classList.toggle('vh', vh()); $$('#nav a').forEach(a => a.hidden = ro() ? a.dataset.g !== 'bao-cao' : 'mgr' in a.dataset && !mgr()); $$('#nav [data-tho]').forEach(a => a.hidden = true);
  try { await loadCore(); } catch (e) { $('#main').innerHTML = `<p class="err pad">Không tải được dữ liệu: ${esc(msg(e))}</p>`; return; }
  flushQueue();
  F.ef = today().slice(0, 8) + '01'; F.et = today();
  render(true);
}
if (!CFG.SUPABASE_KEY) $('#main').innerHTML = '<p class="err pad">Chưa cấu hình khóa Supabase trong config.js.</p>';
else boot();
async function boot() {
  // mất sóng: phiên đăng nhập có thể cần gia hạn mà không có mạng, nên dùng tài khoản đã lưu trên máy
  const saved = async () => { const s = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)) ? await snapGet() : null; return s && { user: s.user }; };
  let s = navigator.onLine ? null : await saved(), err = null;
  if (!s) { const r = await sb.auth.getSession().catch(error => ({ error })); s = r.data?.session; err = r.error; if (!s && err && offline(err)) s = await saved(); }
  start(s);
}
// bản web mới: trang đang mở lâu (không tải lại) vẫn chạy mã cũ. Cứ 5 phút và mỗi lần quay lại tab thì hỏi máy chủ số phiên bản;
// có bản mới thì tự tải lại khi không có gì đang nhập dở, còn đang nhập thì hiện nút Tải lại
const APP_V = (document.querySelector('script[src*="app.js"]')?.getAttribute('src').match(/v=(\d+)/) || [])[1];
let verAsk = 0;
async function verCheck() {
  if (!APP_V || !navigator.onLine || Date.now() - verAsk < 60e3) return; verAsk = Date.now();
  try {
    const h = await (await fetch('index.html?t=' + Date.now(), { cache: 'no-store' })).text(), v = (h.match(/app\.js\?v=(\d+)/) || [])[1];
    if (!v || v === APP_V) return;
    const busy = !$('#ov').hidden || Object.keys(D || {}).length || $$('input:focus, textarea:focus, select:focus').length;
    if (!busy) { location.reload(); return; }
    if (!$('#newver')) document.body.insertAdjacentHTML('beforeend', '<div id="newver" class="no-print">Web đã có bản mới. Lưu xong phần đang nhập rồi bấm <button type="button" class="btn sm" data-act="reload-new">Tải lại</button></div>');
  } catch { }
}
setInterval(verCheck, 5 * 60e3); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verCheck(); }); addEventListener('focus', verCheck);
if ('serviceWorker' in navigator) { const hadSw = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(e => console.warn('Service worker', e)); if (hadSw) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); }
sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') { recovering = true; S.prof = null; setTimeout(() => loginView('reset')); } else if (ev === 'SIGNED_OUT') { S.prof = null; snapDel(); drawNet(); loginView(); } });
if (/type=recovery/.test(location.hash)) { recovering = true; loginView('reset'); }
}
