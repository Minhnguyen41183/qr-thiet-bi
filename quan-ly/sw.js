// Lưu sẵn giao diện để mở được app khi mất sóng. Dữ liệu Supabase KHÔNG đi qua đây (app.js tự lưu bản sao gần nhất).
const C = 'qltb-web-3', HOME = new URL('./', self.location).href;
// các tệp mà trang index.html đang dùng (kể cả ?v=…), nên không cần sửa tệp này khi tăng số phiên bản
const assets = html => [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)].map(m => new URL(m[1], HOME)).filter(u => u.origin === self.location.origin).map(u => u.href);
async function savePage(res) {
  const c = await caches.open(C), html = await res.clone().text(), need = assets(html);
  if (!need.some(u => /app\.js/.test(u))) return; // không phải trang của app
  // tệp có đủ thì mới đổi trang đã lưu, tránh trang mới đi với mã thiếu
  for (const u of need) if (!await c.match(u)) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) return; await c.put(u, r); }
  await c.put(HOME, res);
  const keep = new Set([HOME, ...need]);
  for (const k of await c.keys()) if (!keep.has(k.url) && !/\/(vendor|logo|icons)\//.test(k.url)) await c.delete(k);
}
self.addEventListener('install', ev => { self.skipWaiting(); ev.waitUntil(fetch(HOME, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error('Không tải được trang'); return savePage(r); })); });
self.addEventListener('activate', ev => ev.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('qltb-web-') && k !== C) await caches.delete(k); await self.clients.claim(); })()));
// ưu tiên bản trên mạng; mạng lỗi hoặc quá chậm thì dùng bản đã lưu
async function netFirst(ev, key, onOk, noCache) {
  const c = await caches.open(C), old = await c.match(key);
  const net = fetch(noCache ? key : ev.request, noCache ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) ev.waitUntil(onOk(r.clone(), c).catch(() => { })); return r; });
  if (!old) return net;
  ev.waitUntil(net.catch(() => { }));
  return Promise.race([net.then(r => r.ok ? r : old, () => old), new Promise(ok => setTimeout(() => ok(old), 5000))]);
}
self.addEventListener('fetch', ev => {
  const r = ev.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || !u.href.startsWith(HOME)) return;
  if (r.mode === 'navigate') { if (u.pathname === new URL(HOME).pathname || u.pathname.endsWith('/index.html')) ev.respondWith(netFirst(ev, HOME, savePage, true)); return; }
  if (u.pathname.includes('/vendor/')) { ev.respondWith(caches.open(C).then(async c => await c.match(r) || fetch(r).then(x => { if (x.ok) ev.waitUntil(c.put(r, x.clone())); return x; }))); return; }
  ev.respondWith(netFirst(ev, u.href, (x, c) => c.put(u.href, x)));
});
