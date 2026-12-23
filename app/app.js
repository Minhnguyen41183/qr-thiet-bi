// App "Quản lý Thiết bị" cho nhiều công ty: nhập giờ, dầu, giờ bảo dưỡng; cảnh báo và định mức dầu.
{
const CFG = window.APP_CONFIG || {}, DEMO = !CFG.SUPABASE_URL;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const p2 = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, today = () => ymd(new Date());
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, add = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5), fd = s => s ? s.split('-').reverse().join('/') : '';
const nf = (n, k = 1) => (+n).toLocaleString('vi-VN', { maximumFractionDigits: k }), num = v => v === '' || v == null ? null : +v;
const msg = e => e?.message || String(e), off = e => !navigator.onLine || /^offline$|fetch|network|Load failed/i.test(msg(e));
const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const STATE = { hoat_dong: 'Hoạt động', cho_viec: 'Chờ việc', sua_chua: 'Sửa chữa', bao_duong: 'Bảo dưỡng' };
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3000); }

let S = null, OFF = null, M = '', FIND = ''; // S: dữ liệu công ty; OFF: lúc lưu bản sao đang xem khi mất sóng
const mgr = () => S?.me.role === 'quan_ly', by = id => S.machines.find(m => m.id === id);

// ---------- máy chủ ----------
const sb = DEMO ? null : window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY), BASE = location.origin + location.pathname;
const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
const pages = async f => { const out = []; for (let i = 0; ; i += 1000) { const d = await q(f().range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; } };
const phoneOf = s => { const p = String(s).replace(/[\s.+()-]/g, '').replace(/^84/, '0'); return /^0\d{9}$/.test(p) ? p : null; };
const SERVER = {
  async load(uid) {
    const me = await q(sb.from('members').select('*').eq('user_id', uid).maybeSingle()); if (!me) return null; if (!me.active) return { me };
    const from = add(today(), -60);
    const [co, machines, status, logs, services, members] = await Promise.all([q(sb.from('companies').select('*').single()), pages(() => sb.from('machines').select('*').order('code').order('id')), pages(() => sb.from('machine_status').select('*').order('machine_id')),
      pages(() => sb.from('logs').select('*').gte('log_date', from).order('log_date', { ascending: false }).order('id')), pages(() => sb.from('services').select('*').order('done_date', { ascending: false }).order('id')), pages(() => sb.from('members').select('*').order('full_name').order('user_id'))]);
    return { me, co, machines, status, logs, services, members };
  },
  put: (t, row, on) => q(on ? sb.from(t).upsert(row, { onConflict: on }) : sb.from(t).insert(row)),
  upd: async (t, id, row) => { const d = await q(sb.from(t).update(row).eq('id', id).select('id')); if (!d.length) throw new Error('Bạn không có quyền sửa mục này'); },
  del: async (t, id) => { const d = await q(sb.from(t).delete().eq('id', id).select('id')); if (!d.length) throw new Error('Bạn không có quyền xóa mục này'); },
  async tho(body) { const { data, error } = await sb.functions.invoke('tho', { body }); if (error) { let m; try { m = (await error.context.json()).error; } catch { } throw new Error(m || msg(error)); } return data; },
};
// ---------- bản xem thử: dữ liệu mẫu trong bộ nhớ ----------
const demo = () => {
  const t = today(), c = 'c1', U = [['u1', 'Nguyễn Văn Quản', 'quan_ly', null], ['u2', 'Trần Văn Thợ', 'tho', '0900000001'], ['u3', 'Lê Văn Lái', 'tho', '0900000002']].map(([user_id, full_name, role, phone]) => ({ user_id, full_name, role, phone, company_id: c, active: true }));
  // mã, tên, nhóm, công trường, đồng hồ hiện tại, giờ chạy từ lần bảo dưỡng trước, giờ/ngày, dầu thực tế, định mức, đơn vị, chu kỳ
  const R = [['MX-01', 'Máy xúc Kobelco SK200', 'Máy đào', 'Cầu Bến Mới', 4120, 262, 8, 16.4, 15, 'h', 250], ['KN-02', 'Máy khoan cọc nhồi Bauer BG25', 'Máy khoan', 'Cầu Bến Mới', 9874, 232, 9, 31, 32, 'h', 250], ['ML-03', 'Lu rung Sakai SV520', 'Máy lu', 'Đường ven sông', 2310, 118, 6, 13.6, 12, 'h', 250], ['CX-04', 'Cẩu bánh xích 50 tấn', 'Cẩu', 'Đường ven sông', 6045, 64, 5, 11.2, null, 'h', 250], ['XT-05', 'Xe tải ben Howo', 'Ô tô tải', 'Đường ven sông', 48210, 1390, 95, 33, 35, 'km', 1500]];
  const machines = [], logs = [], services = [];
  R.forEach(([code, name, grp, site, cur, run, day, use, fuel_norm, unit, pm_interval], i) => { const id = 'm' + i, n = 14, per = unit === 'km' ? 100 : 1;
    machines.push({ id, company_id: c, code, name, grp, site, unit, pm_interval, fuel_norm, start_meter: cur - day * 60, last_pm_meter: null, start_date: add(t, -60), active: true, operator_id: i % 2 ? 'u3' : 'u2' });
    for (let k = n; k >= (i === 2 ? 0 : 1); k--) if (!(i === 3 && [1, 2, 5].includes(k)) && !(i === 1 && k === 3)) logs.push({ id: `l${i}-${k}`, machine_id: id, log_date: add(t, -k), meter: cur - day * (k - (i === 2 ? 0 : 1)), fuel: Math.round(day * use / per), state: 'hoat_dong', note: '', created_by: i % 2 ? 'u3' : 'u2' });
    services.push({ id: 's' + i, machine_id: id, done_date: add(t, -Math.max(1, Math.round(run / day))), meter: cur - run, note: '', created_by: 'u2' }); });
  return { me: U[0], co: { id: c, name: 'Công ty Xây dựng Mẫu', warn_before: 25, miss_days: 1 }, machines, logs, services, members: U, status: [] };
};
const DB = {}; if (DEMO) DB.d = demo();
const LOCAL = {
  async load(uid) { const d = DB.d; d.me = d.members.find(m => m.user_id === uid); d.logs.sort((a, b) => b.log_date.localeCompare(a.log_date)); d.services.sort((a, b) => b.done_date.localeCompare(a.done_date)); d.machines.sort((a, b) => a.code.localeCompare(b.code));
    d.status = d.machines.map(m => { const L = [...d.logs, ...d.services.map(s => ({ ...s, log_date: s.done_date }))].filter(x => x.machine_id === m.id && x.meter != null).sort((a, b) => b.log_date.localeCompare(a.log_date) || b.meter - a.meter)[0], s = d.services.find(x => x.machine_id === m.id); return { machine_id: m.id, cur_meter: L?.meter ?? m.start_meter, cur_date: L?.log_date, pm_meter: s?.meter ?? m.last_pm_meter ?? m.start_meter, pm_date: s?.done_date }; });
    return structuredClone(d); },
  async put(t, row, on) { const L = DB.d[t]; if (t === 'machines' && L.some(m => m.code.toLowerCase() === row.code.toLowerCase())) throw new Error('duplicate key machines_code'); const o = on && L.find(x => on.split(',').every(k => x[k] === row[k])); if (o) { if (S.me.role === 'tho' && o.created_by !== S.me.user_id) throw new Error('row-level security'); Object.assign(o, row); } else L.push({ id: uuid(), start_date: today(), active: true, ...row }); },
  async upd(t, id, row) { Object.assign(t === 'companies' ? DB.d.co : DB.d[t].find(x => x.id === id), row); },
  async del(t, id) { const d = DB.d; d[t] = d[t].filter(x => x.id !== id); if (t === 'machines') { d.logs = d.logs.filter(x => x.machine_id !== id); d.services = d.services.filter(x => x.machine_id !== id); } },
  async tho(b) { const d = DB.d; if (b.act === 'tao') { if (d.members.some(m => m.phone === b.phone)) throw new Error('Số điện thoại này đã có tài khoản'); d.members.push({ user_id: uuid(), full_name: b.full_name, phone: b.phone, role: 'tho', active: true }); } else if (b.act === 'khoa') d.members.find(m => m.user_id === b.user_id).active = b.active; else if (b.act === 'xoa') d.members = d.members.filter(m => m.user_id !== b.user_id); else if (b.act === 'xoa_toi') throw new Error('Bản xem thử không có tài khoản để xóa'); },
};
const api = DEMO ? LOCAL : SERVER;
const viErr = e => { const m = msg(e); return /machines_code/.test(m) ? 'Mã máy này đã có' : /row-level security/.test(m) ? 'Ngày này đã có người khác nhập cho máy. Nhờ quản lý sửa.' : off(e) ? 'Không có mạng, thử lại khi có sóng' : m; };

// ---------- lưu khi mất sóng ----------
const QK = 'qltb_queue', queue = () => LS.get(QK) || [], mine = () => queue().filter(x => x.uid === S?.me.user_id);
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('qltb-app', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function snap(mode, f) { if (DEMO) return; try { const d = await idb(); try { return await new Promise((ok, no) => { const t = d.transaction('s', mode), r = f(t.objectStore('s')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } } catch (e) { console.warn('Bản sao ngoại tuyến', e); } }
let UID = null;
async function load() {
  const uid = UID;
  try { if (!DEMO && !navigator.onLine) throw new Error('offline'); const d = await api.load(uid); if (uid !== UID) return; S = d; OFF = null; if (d?.me.active) snap('readwrite', o => o.put({ uid, at: Date.now(), d }, 'd')); }
  catch (e) { if (!off(e)) throw e; const s = await snap('readonly', o => o.get('d')); if (s?.uid !== uid) throw new Error('Chưa có mạng và máy này chưa lưu dữ liệu. Hãy mở lại khi có sóng.'); S = s.d; OFF = s.at; }
  if (S?.machines) applyQueue(); net();
}
// số đang chờ gửi vẫn được tính vào màn hình
function applyQueue() { for (const { t, row } of mine()) { const L = S[t], i = t === 'logs' ? L.findIndex(x => x.machine_id === row.machine_id && x.log_date === row.log_date) : L.findIndex(x => x.id === row.id); const r = { ...row, wait: 1 }; if (i >= 0) L[i] = { ...L[i], ...r }; else L.unshift(r);
  const s = S.status.find(x => x.machine_id === row.machine_id), d = row.log_date || row.done_date; if (!s) continue; if (row.meter != null && d >= (s.cur_date || '')) { s.cur_meter = row.meter; s.cur_date = d; } if (t === 'services' && d >= (s.pm_date || '')) { s.pm_meter = row.meter; s.pm_date = d; } } }
async function save(t, row, on) {
  try { if (!DEMO && !navigator.onLine) throw new Error('offline'); await api.put(t, row, on); toast('Đã lưu'); }
  catch (e) { if (DEMO || !off(e)) throw e; const same = x => on && x.t === t && x.uid === UID && on.split(',').every(k => x.row[k] === row[k]); LS.set(QK, [...queue().filter(x => !same(x)), { k: uuid(), uid: UID, t, row, on }]); toast('Mất sóng: đã lưu trên máy, sẽ tự gửi khi có mạng'); }
}
let busy = false;
async function flush() {
  if (busy || DEMO || !S?.me || !navigator.onLine || !mine().length) return; busy = true; let n = 0;
  try { for (const it of mine()) { let err = null; try { await api.put(it.t, it.row, it.on); } catch (e) { if (e.code !== '23505' || it.on) { if (off(e)) break; err = viErr(e); } } LS.set(QK, err ? queue().map(x => x.k === it.k ? { ...x, err } : x) : queue().filter(x => x.k !== it.k)); if (!err) n++; } } finally { busy = false; net(); }
  if (n) { toast(`Đã gửi ${n} mục lưu khi mất sóng`); await load().catch(() => { }); if (!typing()) draw(); }
}
const typing = () => $('#dlg').open || $$('#main form').some(f => f.dataset.dirty);
function net() { const L = S?.me ? mine() : [], bad = L.filter(x => x.err), el = $('#net');
  el.innerHTML = (OFF ? `<div><span><b>Đang mất sóng.</b> Dữ liệu lúc ${esc(new Date(OFF).toLocaleString('vi-VN'))}. Vẫn nhập được.</span><button class="b s" data-a="retry">Kết nối lại</button></div>` : '') + (L.length > bad.length ? `<div><span>${L.length - bad.length} mục chờ gửi khi có mạng.</span></div>` : '') + bad.map(x => `<div><span class="err">Chưa gửi được ${esc(by(x.row.machine_id)?.code || '')} ngày ${fd(x.row.log_date || x.row.done_date)}: ${esc(x.err)}</span><button class="b s" data-a="flush">Gửi lại</button><button class="b s del" data-a="drop" data-id="${esc(x.k)}">Bỏ</button></div>`).join(''); el.hidden = !el.innerHTML; }
addEventListener('online', async () => { if (!S?.me) return; if (OFF) { await load().catch(() => { }); if (!typing()) draw(); } flush(); });

// ---------- tính cảnh báo và định mức ----------
function info(m) {
  const s = S.status.find(x => x.machine_id === m.id) || {}, cur = +(s.cur_meter ?? m.start_meter), pm = +(s.pm_meter ?? m.last_pm_meter ?? m.start_meter), iv = +m.pm_interval, next = pm + iv, left = next - cur, u = m.unit === 'km' ? 'km' : 'giờ';
  const L = S.logs.filter(l => l.machine_id === m.id && l.log_date >= add(today(), -30)).sort((a, b) => a.log_date.localeCompare(b.log_date)), W = L.filter(l => l.meter != null), a = W[0], z = W.at(-1);
  const run = a && z ? z.meter - a.meter : 0, days = a && z ? diff(a.log_date, z.log_date) : 0, avg = run > 0 && days > 0 ? run / days : 0;
  // dầu cấp sau mốc đầu tới mốc cuối, chia cho giờ (km) chạy giữa hai mốc
  const F = a && z ? L.filter(l => l.log_date > a.log_date && l.log_date <= z.log_date) : [], fuel = F.reduce((t, l) => t + (+l.fuel || 0), 0), use = run > 0 && fuel > 0 ? fuel / run * (m.unit === 'km' ? 100 : 1) : null;
  const gap = a && z ? days - F.length : 0;
  const warn = +S.co.warn_before * (m.unit === 'km' ? 10 : 1), reset = cur < pm;
  return { gap, cur, date: s.cur_date, pm, pmDate: s.pm_date, next, left, u, avg, run, fuel, use, fu: m.unit === 'km' ? 'lít/100 km' : 'lít/giờ', over: use && m.fuel_norm ? (use / m.fuel_norm - 1) * 100 : null, reset, lvl: reset || left <= 0 ? 'red' : left <= warn ? 'amb' : 'ok', eta: !reset && left > 0 && avg > 0 ? add(today(), Math.ceil(left / avg)) : null, pct: Math.min(100, Math.max(3, (cur - pm) / iv * 100)) };
}
// ngày thiếu số liệu trong 7 ngày trước hôm nay; hôm nay chưa tính vì thợ có thể nhập cuối ngày
const has = (id, d) => S.logs.some(l => l.machine_id === id && l.log_date === d);
const missing = m => [7, 6, 5, 4, 3, 2, 1].map(k => add(today(), -k)).filter(d => d >= m.start_date && !has(m.id, d));
// máy vẫn chạy nhưng 3 lần nhập gần nhất đều không có dầu
const noFuel = m => { const L = S.logs.filter(l => l.machine_id === m.id && l.state === 'hoat_dong' && l.log_date >= add(today(), -14)).sort((a, b) => b.log_date.localeCompare(a.log_date)).slice(0, 3); return L.length === 3 && L.every(l => !+l.fuel); };
// quản lý thấy mọi máy; thợ thấy máy mình phụ trách và máy chưa giao cho ai
const lax = () => act().filter(m => mgr() || !m.operator_id || m.operator_id === UID).map(m => ({ m, d: missing(m), f: noFuel(m) })).filter(x => x.d.length >= (S.co.miss_days || 1) || x.f).sort((a, b) => b.d.length - a.d.length);
function laxView() {
  const L = lax(); if (!L.length) return '';
  return `<h2>Nhập không đều</h2><div class="box" style="gap:0;padding-block:4px">${L.map(({ m, d, f }) => `<div class="li"><div><b>${esc(m.code)}</b>${d.length ? ` · <b class="red">thiếu ${d.length} ngày</b>` : ''}<br><span class="note">${mgr() ? `Phụ trách: ${m.operator_id ? esc(nameOf(m.operator_id)) : 'chưa giao'}` : esc(m.name)}${f ? '<br>Máy có chạy nhưng 3 lần nhập gần nhất không có dầu' : ''}</span></div>${d.map(x => `<a class="b s" href="#nhap" data-a="pick" data-id="${esc(m.id)}" data-d="${x}" aria-label="Nhập ${esc(m.code)} ngày ${fd(x)}">${fd(x).slice(0, 5)}</a>`).join('')}</div>`).join('')}</div><p class="note" style="margin-top:6px">Bấm vào ngày để nhập bù. Máy nghỉ thì chọn tình trạng Chờ việc.</p>`;
}
const stTxt = i => i.reset ? 'Đồng hồ nhỏ hơn mốc bảo dưỡng' : i.left <= 0 ? `Quá ${nf(-i.left)} ${i.u}` : `Còn ${nf(i.left)} ${i.u}`;
const act = () => S.machines.filter(m => m.active);
const card = m => { const i = info(m); return `<a class="m" href="#may-${esc(m.id)}"><b>${esc(m.code)}</b><span class="st ${i.lvl}">${stTxt(i)}</span><span class="note">${esc(m.name)}${m.site ? ' · ' + esc(m.site) : ''}</span><span class="bar ${i.lvl}"><i style="width:${i.pct}%"></i></span><span class="note">Đồng hồ ${nf(i.cur)} ${i.u} · bảo dưỡng ở ${nf(i.next)}${i.eta ? `, khoảng ${fd(i.eta)}` : ''}</span></a>`; };
const mSel = v => `<label>Máy<select name="machine_id" id="f-may" required><option value="">Chọn máy</option>${act().map(m => `<option value="${esc(m.id)}" ${m.id === v ? 'selected' : ''}>${esc(m.code)} · ${esc(m.name)}</option>`).join('')}</select></label>`;
const nameOf = id => S.members.find(x => x.user_id === id)?.full_name || 'Tài khoản đã xóa';

// ---------- màn hình ----------
const V = {
  may(id) {
    if (id) { const m = by(id); if (!m) return '<p>Không tìm thấy máy này.</p>'; const i = info(m), H = [...S.logs.filter(l => l.machine_id === id).map(l => ({ ...l, d: l.log_date, t: 'logs' })), ...S.services.filter(s => s.machine_id === id).map(s => ({ ...s, d: s.done_date, t: 'services' }))].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 60);
      return `<p><a href="#may">Tất cả máy</a></p><h1>${esc(m.code)}</h1><p class="note">${esc([m.name, m.grp, m.site].filter(Boolean).join(' · '))}</p>
        <div class="sum"><div><b class="num">${nf(i.cur)}</b><span>${i.u} hiện tại</span></div><div><b class="num">${nf(i.next)}</b><span>mốc bảo dưỡng tới</span></div><div><b class="num">${i.eta ? fd(i.eta).slice(0, 5) : '?'}</b><span>${i.eta ? 'ngày dự kiến' : i.left <= 0 ? 'đã đến hạn' : 'chưa đủ số giờ'}</span></div></div>
        <p class="st ${i.lvl}" style="text-align:left">${stTxt(i)}${i.reset ? '. Nếu vừa thay đồng hồ, hãy khai báo lại giờ bảo dưỡng.' : ''}</p>
        <p class="note">Bảo dưỡng gần nhất: ${i.pmDate ? `${fd(i.pmDate)} ở ` : 'mốc ban đầu '}${nf(i.pm)} ${i.u}. Dầu 30 ngày: ${i.use ? `${nf(i.use)} ${i.fu}` : 'chưa đủ số liệu'}.</p>
        <div class="row" style="margin-top:14px"><a class="b y g" href="#nhap" data-a="pick" data-id="${esc(id)}">Nhập giờ, dầu</a><a class="b g" href="#bao-duong" data-a="pick" data-id="${esc(id)}">Khai báo bảo dưỡng</a>${mgr() ? `<button class="b" data-a="machine" data-id="${esc(id)}">Sửa máy</button>` : ''}</div>
        <h2>Nhật ký 60 ngày</h2><div class="list" style="gap:0">${H.map(h => `<div class="li"><div><b>${fd(h.d)}</b> · ${h.t === 'services' ? 'Đã bảo dưỡng' : esc(STATE[h.state])}<br><span class="note">${h.meter != null ? nf(h.meter) + ' ' + i.u : 'Không có số đồng hồ'}${h.fuel ? ` · ${nf(h.fuel)} lít dầu` : ''} · ${esc(nameOf(h.created_by))}${h.wait ? ' · chờ gửi' : ''}${h.note ? '<br>' + esc(h.note) : ''}</span></div>${!h.wait && (mgr() || h.created_by === S.me.user_id) ? `<button class="b s del" data-a="del" data-t="${h.t}" data-id="${esc(h.id)}">Xóa</button>` : ''}</div>`).join('') || '<p class="note">Chưa có số liệu.</p>'}</div>`; }
    const L = act().map(m => [m, info(m)]).sort((a, b) => ({ red: 0, amb: 1, ok: 2 })[a[1].lvl] - ({ red: 0, amb: 1, ok: 2 })[b[1].lvl] || a[1].left - b[1].left), c = k => L.filter(x => x[1].lvl === k).length, no = lax().length;
    const f = FIND.toLowerCase(), R = L.filter(([m]) => !f || [m.code, m.name, m.site, m.grp].join(' ').toLowerCase().includes(f));
    return `<h1>Bảo dưỡng</h1><div class="sum"><div><b class="num">${c('red')}</b><span>máy đến hạn</span></div><div><b class="num">${c('amb')}</b><span>máy sắp đến hạn</span></div><div><b class="num">${no}</b><span>máy nhập không đều</span></div></div>
      ${S.machines.length ? `${laxView()}<h2>Tất cả máy</h2><label style="margin-bottom:12px">Tìm máy<input id="find" type="search" value="${esc(FIND)}" placeholder="Mã, tên hoặc công trường"></label><div class="list">${R.map(x => card(x[0])).join('') || '<p class="note">Không có máy phù hợp.</p>'}</div>` : `<div class="box"><p>Công ty chưa có máy nào.</p>${mgr() ? '<button class="b y" data-a="machine">Thêm máy đầu tiên</button>' : '<p class="note">Nhờ quản lý thêm máy.</p>'}</div>`}`;
  },
  nhap() {
    const o = S.logs.find(l => l.machine_id === M && l.log_date === (V.d || today())), m = by(M), i = m && info(m), miss = act().filter(m => !has(m.id, today()));
    return `<h1>Nhập giờ, dầu</h1><form id="f-log" style="margin-top:14px">${mSel(M)}<label>Ngày<input type="date" name="log_date" id="f-ngay" value="${V.d || today()}" max="${today()}" required></label>
      <label class="big">Số đồng hồ cuối ngày (${m?.unit === 'km' ? 'km' : 'giờ'})<input name="meter" id="f-gio" type="number" inputmode="decimal" step="any" min="0" value="${esc(o?.meter ?? '')}"><small>${i ? `Lần gần nhất: ${nf(i.cur)}${i.date ? ` ngày ${fd(i.date)}` : ''}` : 'Chọn máy để xem số lần trước'}</small></label>
      <label class="big">Dầu cấp trong ngày (lít)<input name="fuel" id="f-dau" type="number" inputmode="decimal" step="any" min="0" value="${esc(o?.fuel ?? '')}"><small>Cộng tất cả các lần cấp trong ngày</small></label>
      <label>Tình trạng<select name="state" id="f-tt">${Object.entries(STATE).map(([k, v]) => `<option value="${k}" ${o?.state === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Ghi chú<textarea name="note" id="f-gc">${esc(o?.note)}</textarea></label><p class="err"></p><button class="b y">${o ? 'Lưu lại số đã nhập' : 'Lưu'}</button></form>
      <h2>Chưa nhập hôm nay</h2><div class="row">${miss.map(m => `<button class="b s" data-a="pick" data-id="${esc(m.id)}">${esc(m.code)}</button>`).join('') || '<p class="note">Tất cả máy đã có số hôm nay.</p>'}</div>${laxView()}`;
  },
  'bao-duong'() {
    const m = by(M), i = m && info(m);
    return `<h1>Khai báo bảo dưỡng</h1><form id="f-pm" style="margin-top:14px">${mSel(M)}<label>Ngày bảo dưỡng<input type="date" name="done_date" id="p-ngay" value="${today()}" max="${today()}" required></label>
      <label class="big">Số đồng hồ lúc bảo dưỡng (${i?.u || 'giờ'})<input name="meter" id="p-gio" type="number" inputmode="decimal" step="any" min="0" required><small id="p-next">${i ? `Hiện tại ${nf(i.cur)}, chu kỳ ${nf(m.pm_interval)} ${i.u}` : 'App tính mốc lần tới từ số này'}</small></label>
      <label>Ghi chú<textarea name="note" id="p-gc"></textarea></label><p class="err"></p><button class="b y">Lưu bảo dưỡng</button></form>
      <h2>Đã bảo dưỡng</h2>${S.services.slice(0, 40).map(s => `<div class="li"><div><b>${esc(by(s.machine_id)?.code)}</b> · ${fd(s.done_date)}<br><span class="note">${nf(s.meter)} ${by(s.machine_id)?.unit === 'km' ? 'km' : 'giờ'} · ${esc(nameOf(s.created_by))}${s.wait ? ' · chờ gửi' : ''}</span></div></div>`).join('') || '<p class="note">Chưa có lần nào.</p>'}`;
  },
  'dinh-muc'() {
    const L = act().map(m => [m, info(m)]).sort((a, b) => (b[1].over ?? -999) - (a[1].over ?? -999));
    return `<h1>Định mức dầu</h1><p class="note" style="margin:6px 0 14px">Tính từ số đồng hồ và lượng dầu cấp trong 30 ngày gần nhất.</p><div class="list">${L.map(([m, i]) => `<div class="box" style="gap:6px"><div class="row"><b class="g">${esc(m.code)} · ${esc(m.name)}</b><span class="st ${i.over == null ? '' : i.over > 10 ? 'red' : i.over > 0 ? 'amb' : 'ok'}">${i.over == null ? '' : i.over > 0 ? `Vượt ${nf(i.over, 0)}%` : `Trong định mức`}</span></div>
      <p><b class="num" style="font-size:28px">${i.use ? nf(i.use) : 'Chưa đủ số liệu'}</b> ${i.use ? i.fu : ''}</p><p class="note">Định mức: ${m.fuel_norm ? `${nf(m.fuel_norm)} ${i.fu}` : 'chưa đặt'}${i.use ? ` · ${nf(i.fuel)} lít cho ${nf(i.run)} ${i.u}` : ''}</p>${i.gap > 0 ? `<p class="note amb">Thiếu ${i.gap} ngày số liệu, mức dầu có thể chưa đúng.</p>` : ''}${mgr() ? `<div><button class="b s" data-a="machine" data-id="${esc(m.id)}">Đặt định mức</button></div>` : ''}</div>`).join('') || '<p>Chưa có máy.</p>'}</div>`;
  },
  'cong-ty'() {
    const W = S.members.filter(x => x.role === 'tho'), O = S.machines;
    return `<h1>${esc(S.co.name)}</h1><p class="note">${esc(S.me.full_name)} · ${mgr() ? 'Quản lý' : 'Thợ vận hành'}</p>${mgr() ? `
      <h2>Thợ vận hành</h2>${W.map(w => `<div class="li"><div><b>${esc(w.full_name)}</b>${w.active ? '' : ' · <span class="red">đã khóa</span>'}<br><span class="note">${esc(w.phone)}</span></div><button class="b s" data-a="pass" data-id="${esc(w.user_id)}">Đổi mật khẩu</button><button class="b s" data-a="lock" data-id="${esc(w.user_id)}">${w.active ? 'Khóa' : 'Mở khóa'}</button><button class="b s del" data-a="rmw" data-id="${esc(w.user_id)}">Xóa</button></div>`).join('') || '<p class="note">Chưa có thợ nào.</p>'}<p style="margin-top:12px"><button class="b y" data-a="worker">Tạo tài khoản thợ</button></p>
      <h2>Máy</h2>${O.map(m => `<div class="li"><div><b>${esc(m.code)}</b> · ${esc(m.name)}${m.active ? '' : ' · <span class="note">ngừng dùng</span>'}</div><button class="b s" data-a="machine" data-id="${esc(m.id)}">Sửa</button></div>`).join('')}<p style="margin-top:12px"><button class="b y" data-a="machine">Thêm máy</button></p>
      <h2>Cài đặt</h2><form id="f-co"><label>Tên công ty<input name="name" id="c-ten" value="${esc(S.co.name)}" minlength="2" maxlength="120" required></label><label>Cảnh báo trước (giờ)<input name="warn_before" id="c-bao" type="number" min="0" step="any" value="${esc(S.co.warn_before)}" required><small>Xe tính km cảnh báo trước số này nhân 10</small></label><label>Cảnh báo nhập không đều khi thiếu từ (ngày)<input name="miss_days" id="c-thieu" type="number" min="1" max="7" step="1" value="${esc(S.co.miss_days || 1)}" required><small>Tính trong 7 ngày trước hôm nay</small></label><p class="err"></p><button class="b y">Lưu cài đặt</button></form>` : ''}
      <h2>Tài khoản</h2><div class="row"><button class="b" data-a="logout">Đăng xuất</button><button class="b del" data-a="rmme">Xóa tài khoản</button></div>`;
  },
};
const NAV = [['may', 'Máy', '<path d="M3 17h13l2-5h3v5h-1M6 17V9h6l3 3"/><circle cx="7" cy="18.5" r="1.8"/><circle cx="16" cy="18.5" r="1.8"/>'], ['nhap', 'Nhập giờ', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'], ['bao-duong', 'Bảo dưỡng', '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8 7.2 20l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'], ['dinh-muc', 'Định mức', '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>'], ['cong-ty', 'Công ty', '<path d="M4 21V5l8-2v18M12 9h8v12M3 21h18M7.500 8v.1M7.500 12v.1M7.500 16v.1M16 13v.1M16 17v.1"/>']];
const route = () => { const h = location.hash.slice(1); return h.startsWith('may-') ? ['may', h.slice(4)] : [V[h] && h !== 'd' ? h : 'may']; };
function draw() {
  if (!S?.me?.active) return; const [r, a] = route();
  $('#co').textContent = S.co.name; $('#who').textContent = mgr() ? 'Quản lý' : 'Thợ'; const nav = $('#nav'); nav.hidden = false;
  nav.innerHTML = NAV.map(([k, t, s]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>${t}</a>`).join('');
  $('#main').innerHTML = V[r](a);
  if (DEMO) { $('#demo').hidden = false; $('#demo').innerHTML = `<span>Bản xem thử, số liệu mẫu, không lưu lại.</span><span class="seg"><button data-a="as" data-id="u1" aria-pressed="${mgr()}">Quản lý</button><button data-a="as" data-id="u2" aria-pressed="${!mgr()}">Thợ</button></span>`; }
}
let DAY = null; // ngày cần nhập bù khi chuyển sang trang Nhập giờ
addEventListener('hashchange', () => { V.d = DAY; DAY = null; draw(); scrollTo(0, 0); });
const again = async () => { await load(); draw(); };

// ---------- hộp nhập ----------
const inp = (n, t, v = '', x = '') => `<label>${t}<input name="${n}" id="d-${n}" value="${esc(v)}" ${x}></label>`;
function dlg(title, body, btn, fn, extra = '') {
  const d = $('#dlg'); d.innerHTML = `<form><h2 style="margin:0">${esc(title)}</h2>${body}<p class="err"></p><div class="row"><button class="b y g">${btn}</button><button type="button" class="b g" data-a="close">Hủy</button></div>${extra}</form>`;
  $('form', d).onsubmit = async ev => { ev.preventDefault(); ev.stopPropagation(); const f = ev.target, b = $('.b.y', f); b.disabled = true; try { await fn(Object.fromEntries(new FormData(f))); if (d.open) d.close(); } catch (e) { $('.err', f).textContent = viErr(e); b.disabled = false; } };
  if (!d.open) d.showModal();
}
function machine(id) {
  const m = id ? by(id) : { unit: 'h', pm_interval: 250, active: true };
  dlg(id ? `Sửa máy ${m.code}` : 'Thêm máy', `<div class="two">${inp('code', 'Mã máy', m.code, 'required maxlength="40"')}${inp('name', 'Tên máy', m.name, 'required maxlength="160"')}${inp('grp', 'Nhóm máy', m.grp)}${inp('site', 'Công trường', m.site)}
    <label>Đồng hồ tính theo<select name="unit" id="d-unit"><option value="h">Giờ</option><option value="km" ${m.unit === 'km' ? 'selected' : ''}>Km</option></select></label>${inp('pm_interval', 'Chu kỳ bảo dưỡng', m.pm_interval, 'type="number" min="1" step="any" required')}
    ${inp('fuel_norm', 'Định mức dầu (lít/giờ hoặc lít/100 km)', m.fuel_norm, 'type="number" min="0.01" step="any"')}${inp('start_meter', 'Số đồng hồ khi bắt đầu dùng app', m.start_meter, 'type="number" min="0" step="any" required')}${inp('last_pm_meter', 'Số đồng hồ lần bảo dưỡng gần nhất', m.last_pm_meter, 'type="number" min="0" step="any"')}</div>
    <label>Thợ phụ trách nhập số liệu<select name="operator_id" id="d-op"><option value="">Chưa giao</option>${S.members.filter(x => x.active || x.user_id === m.operator_id).map(x => `<option value="${esc(x.user_id)}" ${x.user_id === m.operator_id ? 'selected' : ''}>${esc(x.full_name)}</option>`).join('')}</select></label>
    <label style="display:flex;align-items:center"><input type="checkbox" name="active" id="d-active" style="width:24px;min-height:24px" ${m.active ? 'checked' : ''}> Đang sử dụng</label>`, 'Lưu', async v => {
    const o = { code: v.code.trim(), name: v.name.trim(), grp: v.grp.trim() || null, site: v.site.trim() || null, unit: v.unit, pm_interval: +v.pm_interval, fuel_norm: num(v.fuel_norm), start_meter: +v.start_meter, last_pm_meter: num(v.last_pm_meter), active: !!v.active, operator_id: v.operator_id || null };
    if (id) await api.upd('machines', id, o); else await api.put('machines', o); toast('Đã lưu máy'); await again();
  }, id ? `<button type="button" class="b del" data-a="rmm" data-id="${esc(id)}">Xóa máy và toàn bộ số liệu</button>` : '');
}
const ask = (t, body, btn, fn) => dlg(t, `<p>${body}</p>`, btn, fn);
const ACT = {
  close: () => $('#dlg').close(), machine: b => machine(b.dataset.id), pick(b) { M = b.dataset.id; const d = b.dataset.d || null, here = b.tagName === 'BUTTON' || location.hash === b.hash; V.d = d; DAY = here ? null : d; if (here) { draw(); scrollTo(0, 0); $('#f-gio')?.focus(); } },
  retry: async () => { await load(); draw(); if (OFF) toast('Vẫn chưa có mạng'); else flush(); }, flush, drop: b => ask('Bỏ mục chưa gửi?', 'Số liệu này sẽ không được ghi vào hệ thống.', 'Bỏ mục này', async () => { LS.set(QK, queue().filter(x => x.k !== b.dataset.id)); await again(); }),
  del: b => ask('Xóa dòng này?', 'Không khôi phục được sau khi xóa.', 'Xóa', async () => { await api.del(b.dataset.t, b.dataset.id); await again(); }),
  rmm: b => { const m = by(b.dataset.id); dlg(`Xóa máy ${m.code}?`, `<p>Toàn bộ giờ, dầu và bảo dưỡng của máy sẽ mất. Nếu chỉ ngừng dùng, hãy bỏ chọn "Đang sử dụng".</p>${inp('c', 'Gõ mã máy để xác nhận', '', 'required')}`, 'Xóa máy', async v => { if (v.c.trim() !== m.code) throw new Error('Mã máy chưa đúng'); await api.del('machines', m.id); location.hash = 'may'; await again(); }); },
  worker: () => dlg('Tạo tài khoản thợ', inp('full_name', 'Họ tên', '', 'required') + inp('phone', 'Số điện thoại (dùng để đăng nhập)', '', 'required type="tel"') + inp('password', 'Mật khẩu ban đầu, ít nhất 8 ký tự', '', 'required minlength="8" autocomplete="off"'), 'Tạo tài khoản', async v => { const phone = phoneOf(v.phone); if (!phone) throw new Error('Số điện thoại chưa đúng'); await api.tho({ act: 'tao', ...v, phone }); toast('Đã tạo tài khoản thợ'); await again(); }),
  pass: b => dlg('Đổi mật khẩu', `<p>${esc(nameOf(b.dataset.id))}</p>` + inp('password', 'Mật khẩu mới, ít nhất 8 ký tự', '', 'required minlength="8" autocomplete="off"'), 'Đổi mật khẩu', async v => { await api.tho({ act: 'mat_khau', user_id: b.dataset.id, ...v }); toast('Đã đổi mật khẩu'); }),
  lock: async b => { const w = S.members.find(x => x.user_id === b.dataset.id); await api.tho({ act: 'khoa', user_id: w.user_id, active: !w.active }); await again(); },
  rmw: b => ask(`Xóa tài khoản ${esc(nameOf(b.dataset.id))}?`, 'Thợ không đăng nhập được nữa. Số liệu đã nhập vẫn giữ lại.', 'Xóa tài khoản', async () => { await api.tho({ act: 'xoa', user_id: b.dataset.id }); await again(); }),
  rmme: () => { const last = mgr() && !S.members.some(x => x.role === 'quan_ly' && x.user_id !== S.me.user_id); dlg('Xóa tài khoản của bạn?', last ? `<p>Bạn là quản lý duy nhất. Công ty, toàn bộ số liệu và tài khoản thợ sẽ bị xóa vĩnh viễn.</p>${inp('confirm', 'Gõ đúng tên công ty để xác nhận', '', 'required')}` : '<p>Bạn sẽ không đăng nhập được nữa. Số liệu đã nhập vẫn thuộc công ty.</p>', 'Xóa tài khoản', async v => { await api.tho({ act: 'xoa_toi', ...v }); await leave(); }); },
  logout: async () => { if (DEMO) return toast('Bản xem thử không cần đăng nhập'); if (mine().length) return ask('Còn số liệu chưa gửi', `${mine().length} mục đang nằm trên máy này. Chúng chỉ được gửi khi bạn đăng nhập lại trên chính máy này.`, 'Vẫn đăng xuất', leave); await leave(); },
  as: async b => { UID = b.dataset.id; await again(); }, mode: b => login(b.dataset.id),
};
async function leave() { await sb.auth.signOut({ scope: 'local' }); await snap('readwrite', o => o.delete('d')); location.hash = ''; location.reload(); }
document.addEventListener('click', async ev => { const b = ev.target.closest('[data-a]'); if (!b) return; try { await ACT[b.dataset.a](b); } catch (e) { toast(viErr(e)); } });
document.addEventListener('input', ev => { const t = ev.target; if (t.id === 'find') { FIND = t.value; const p = t.selectionStart; draw(); const n = $('#find'); n.focus(); try { n.setSelectionRange(p, p); } catch { } return; } if (t.form) t.form.dataset.dirty = 1; if (t.id === 'p-gio') { const m = by(M); if (m && t.value) $('#p-next').textContent = `Lần tới ở mốc ${nf(+t.value + +m.pm_interval)} ${m.unit === 'km' ? 'km' : 'giờ'}`; } });
document.addEventListener('change', ev => { const t = ev.target; if (t.id === 'f-may') { M = t.value; draw(); } if (t.id === 'f-ngay') { V.d = t.value; draw(); } });

// kiểm tra số đồng hồ ngay trên máy; máy chủ kiểm tra lại lần nữa
function check(id, d, v) {
  if (d > today()) throw new Error('Không nhập được cho ngày chưa tới'); if (v == null || mgr()) return; const m = by(id);
  const A = [...S.logs.filter(l => l.machine_id === id && l.meter != null).map(l => [l.log_date, +l.meter]), ...S.services.filter(s => s.machine_id === id).map(s => [s.done_date, +s.meter])].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]), pr = A.filter(x => x[0] < d).at(-1), nx = A.find(x => x[0] > d);
  if (pr && v < pr[1]) throw new Error(`Số đồng hồ nhỏ hơn ngày ${fd(pr[0])} (${nf(pr[1])}). Kiểm tra lại hoặc nhờ quản lý nhập.`); if (nx && v > nx[1]) throw new Error(`Số đồng hồ lớn hơn ngày ${fd(nx[0])} (${nf(nx[1])}). Kiểm tra lại hoặc nhờ quản lý nhập.`);
  if (pr && m.unit === 'h' && v - pr[1] > 24 * (diff(pr[0], d) + 1)) throw new Error(`Tăng ${nf(v - pr[1])} giờ trong ${diff(pr[0], d)} ngày là không thể. Kiểm tra lại số đồng hồ.`);
}
const FORM = {
  async 'f-log'(v) { const meter = num(v.meter), fuel = num(v.fuel); if (v.state === 'hoat_dong' && meter == null) throw new Error('Nhập số đồng hồ cuối ngày'); check(v.machine_id, v.log_date, meter); await save('logs', { machine_id: v.machine_id, log_date: v.log_date, meter, fuel, state: v.state, note: v.note.trim() || null, created_by: UID, updated_at: new Date().toISOString() }, 'machine_id,log_date'); M = ''; V.d = null; await again(); },
  async 'f-pm'(v) { const meter = +v.meter; check(v.machine_id, v.done_date, meter); await save('services', { id: uuid(), machine_id: v.machine_id, done_date: v.done_date, meter, note: v.note.trim() || null, created_by: UID }); location.hash = 'may-' + v.machine_id; await again(); },
  async 'f-co'(v) { await api.upd('companies', S.co.id, { name: v.name.trim(), warn_before: +v.warn_before, miss_days: +v.miss_days }); toast('Đã lưu cài đặt'); await again(); },
};
document.addEventListener('submit', async ev => { const f = ev.target; if (!FORM[f.id]) return; ev.preventDefault(); const b = $('.b.y', f), er = $('.err', f); b.disabled = true; er.textContent = ''; try { await FORM[f.id](Object.fromEntries(new FormData(f))); } catch (e) { er.textContent = viErr(e); b.disabled = false; } });

// ---------- đăng nhập, đăng ký công ty ----------
function login(mode = 'in', note = '') {
  $('#nav').hidden = true; $('#who').textContent = ''; $('#co').textContent = 'Quản lý Thiết bị';
  const T = { in: ['Đăng nhập', 'Đăng nhập'], up: ['Đăng ký công ty', 'Tạo công ty'], co: ['Tạo công ty', 'Tạo công ty'], forgot: ['Quên mật khẩu', 'Gửi email đặt lại'], reset: ['Đặt mật khẩu mới', 'Lưu mật khẩu'] }[mode];
  $('#main').innerHTML = `<h1>${T[0]}</h1><form style="margin-top:14px">${/up|co/.test(mode) ? inp('company', 'Tên công ty', '', 'required minlength="2" maxlength="120"') + inp('name', 'Họ tên của bạn', '', 'required autocomplete="name"') : ''}${mode === 'in' ? inp('id', 'Email quản lý hoặc số điện thoại thợ', '', 'required autocomplete="username"') : /up|forgot/.test(mode) ? inp('id', 'Email', '', 'required type="email" autocomplete="email"') : ''}${/in|up|reset/.test(mode) ? inp('pass', 'Mật khẩu', '', `required type="password" ${mode === 'in' ? 'autocomplete="current-password"' : 'minlength="8" autocomplete="new-password"'}`) : ''}<p class="err">${esc(note)}</p><button class="b y">${T[1]}</button></form>
    <div class="row" style="margin-top:14px">${mode === 'in' ? '<button class="b" data-a="mode" data-id="up">Đăng ký công ty mới</button><button class="b" data-a="mode" data-id="forgot">Quên mật khẩu</button><p class="note">Thợ vận hành nhận tài khoản từ quản lý. Quên mật khẩu thì nhờ quản lý đặt lại.</p>' : mode === 'co' ? '<button class="b" data-a="logout">Đăng xuất</button>' : '<button class="b" data-a="mode" data-id="in">Quay lại đăng nhập</button>'}</div>`;
  $('#main form').onsubmit = async ev => { ev.preventDefault(); const f = ev.target, v = Object.fromEntries(new FormData(f)), b = $('.b.y', f), er = $('.err', f); b.disabled = true; er.textContent = ''; try {
    if (mode === 'in') { const ph = phoneOf(v.id), d = await q(sb.auth.signInWithPassword({ email: ph ? `${ph}@tho.quanlythietbi.invalid` : v.id.trim(), password: v.pass })); await start(d.user); }
    else if (mode === 'up') { const d = await q(sb.auth.signUp({ email: v.id.trim(), password: v.pass, options: { data: { company: v.company.trim(), full_name: v.name.trim() }, emailRedirectTo: BASE } })); if (d.session) await start(d.user); else login('in', 'Đã gửi email xác nhận. Bấm link trong email rồi đăng nhập.'); }
    else if (mode === 'co') { await q(sb.rpc('create_company', { p_company: v.company, p_name: v.name })); await start({ id: UID }); }
    else if (mode === 'forgot') { await q(sb.auth.resetPasswordForEmail(v.id.trim(), { redirectTo: BASE })); login('in', 'Đã gửi email đặt lại mật khẩu.'); }
    else { const d = await q(sb.auth.updateUser({ password: v.pass })); REC = false; history.replaceState(null, '', BASE); await start(d.user); }
  } catch (e) { er.textContent = /Invalid login/.test(msg(e)) ? 'Sai tài khoản hoặc mật khẩu' : viErr(e); b.disabled = false; } };
}
let REC = /type=recovery/.test(location.hash);
async function start(user) {
  UID = user.id;
  try { await load(); if (!S && user.user_metadata?.company) { await q(sb.rpc('create_company', { p_company: user.user_metadata.company, p_name: user.user_metadata.full_name || 'Quản lý' })); await load(); } } catch (e) { $('#main').innerHTML = `<p class="err">${esc(msg(e))}</p><p style="margin-top:12px"><button class="b" onclick="location.reload()">Thử lại</button></p>`; return; }
  if (!S) return login('co'); if (!S.me.active) { S = null; $('#main').innerHTML = '<h1>Tài khoản đã bị khóa</h1><p>Liên hệ quản lý công ty để mở lại.</p><p style="margin-top:12px"><button class="b" data-a="logout">Đăng xuất</button></p>'; return; }
  draw(); flush();
}
async function boot() {
  if (DEMO) return start({ id: 'u1' });
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') { REC = true; setTimeout(() => login('reset')); } else if (ev === 'SIGNED_OUT') { S = null; UID = null; snap('readwrite', o => o.delete('d')); net(); login(); } });
  const saved = async () => { let has = false; try { has = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)); } catch { } const s = has && await snap('readonly', o => o.get('d')); return s ? { id: s.uid } : null; };
  let u = navigator.onLine ? null : await saved();
  if (!u) { const r = await sb.auth.getSession().catch(error => ({ error })); u = r.data?.session?.user; if (!u && r.error && off(r.error)) u = await saved(); }
  if (REC) return login('reset'); if (u) start(u); else login();
}
boot();
if (!DEMO && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
}
