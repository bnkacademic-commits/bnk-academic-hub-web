/**
 * BNKAcademicHub — Service Worker (ตั้งแต่ 1.80, PWA)
 * หน้าเว็บ (HTML) และข้อมูล (Worker / Google) ดึงจากเซิร์ฟเวอร์เสมอ — กันค้างรุ่นเก่า
 * 2.35.0: จำไฟล์ประกอบหน้าเว็บไว้ในเครื่อง (cache-first) เฉพาะไฟล์ที่ "ไม่มีวันเปลี่ยนเนื้อหาภายใต้ URL เดิม"
 *   - ไฟล์ที่มี ?v=<เวอร์ชัน> (js / css / รูปคู่มือ) — ลงเวอร์ชันใหม่ หน้า HTML ใหม่ชี้ ?v= ใหม่ = ดึงไฟล์ใหม่เอง
 *   - ฟอนต์ (assets/fonts) และ Font Awesome (assets/fontawesome)
 *   GitHub Pages ให้เบราว์เซอร์จำไฟล์แค่ 10 นาที (ตั้งเองไม่ได้) → เดิมเกิน 10 นาทีทุกหน้าต้องถาม GitHub ใหม่ ~20 ไฟล์ (ช้า 2–4 วินาที)
 *   ไฟล์ ?v= รุ่นเก่าลบทิ้งเองเมื่อมีรุ่นใหม่ของไฟล์เดียวกัน · "ล้างแคชแล้วโหลดใหม่" ลบทั้งหมดได้เหมือนเดิม
 * แคชหน้า "ไม่มีการเชื่อมต่ออินเทอร์เน็ต" (offline.html) + ไอคอน ไว้แสดงเมื่อเปิดแอปตอนไม่มีเน็ต · ไม่มีแจ้งเตือนในโทรศัพท์ (push)
 * เปลี่ยน OFFLINE_CACHE เมื่อแก้ offline.html (แคชเก่าถูกลบอัตโนมัติ)
 */
var OFFLINE_CACHE = 'bnkah-offline-1.80';
var ASSET_CACHE = 'bnkah-assets-1';
var OFFLINE_URL = 'offline.html';
var PRECACHE = [OFFLINE_URL, 'icons/icon-192.png', 'assets/fontawesome/css/fontawesome.min.css', 'assets/fontawesome/css/solid.min.css'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(OFFLINE_CACHE).then(function (c) { return c.addAll(PRECACHE); }).then(function () { return self.skipWaiting(); }));
});
// 2.35.3: หน้า offline หายได้ (เช่น "ล้างแคชแล้วโหลดใหม่" ลบแคชหลังติดตั้ง) — สร้างคืนเองเมื่อไม่มี
function ensureOffline() {
  return caches.open(OFFLINE_CACHE).then(function (c) { return c.match(OFFLINE_URL).then(function (hit) { return hit ? null : c.addAll(PRECACHE); }); }).catch(function () { /* ไม่มีเน็ตตอนนี้ — ลองใหม่ครั้งหน้า */ });
}
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== OFFLINE_CACHE && k !== ASSET_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(ensureOffline).then(function () { return self.clients.claim(); }));
});
function isImmutable(u) {
  if (u.origin !== self.location.origin) return false;
  if (/[?&]v=[^&]+/.test(u.search)) return true;
  return /\/assets\/(fonts|fontawesome)\//.test(u.pathname);
}
// ลบไฟล์เดียวกันรุ่นอื่น (path เดียวกัน ?v= ต่างกัน) — แคชไม่โตขึ้นเรื่อยๆ
function prune(cache, u) {
  return cache.keys().then(function (reqs) {
    return Promise.all(reqs.filter(function (r) { var x = new URL(r.url); return x.pathname === u.pathname && x.search !== u.search; }).map(function (r) { return cache.delete(r); }));
  }).catch(function () { /* ไม่เป็นไร */ });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  // เปิดหน้าเว็บ (navigation) = ดึงจากเครือข่ายเสมอ · ไม่มีเน็ต = หน้า offline
  if (req.mode === 'navigate') {
    var offline = function () { return caches.open(OFFLINE_CACHE).then(function (c) { return c.match(OFFLINE_URL); }); };
    // ไม่มีเน็ต = หน้า offline ทันที (ไม่ใช้หน้าเก่าที่ค้างในแคชของเบราว์เซอร์ ซึ่งจะเปิดได้แต่ไม่มีข้อมูล/สไตล์)
    if (self.navigator && self.navigator.onLine === false) { e.respondWith(offline()); return; }
    e.waitUntil(ensureOffline());
    e.respondWith(fetch(req).catch(offline));
    return;
  }
  if (req.method !== 'GET') return;
  var u; try { u = new URL(req.url); } catch (x) { return; }
  if (!isImmutable(u)) return; // อย่างอื่น (ข้อมูล / version.json / รูปจาก Drive) เบราว์เซอร์จัดการตามปกติ
  e.respondWith(caches.open(ASSET_CACHE).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') { var cp = res.clone(); e.waitUntil(c.put(req, cp).then(function () { return prune(c, u); })); }
        return res;
      });
    });
  }).catch(function () { return fetch(req); }));
});
