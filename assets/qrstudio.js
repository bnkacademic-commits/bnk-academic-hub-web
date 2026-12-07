/* 2.45.6: QrStudio — แชร์ / ปรับแต่ง QR / โปสเตอร์ A4 / ภาพโพสต์ 1080 / ขึ้นจอ 16:9
   ใช้ร่วมกันได้ทุกหน้า: QrStudio.open({ title, targets:[{ key, label, sub, icon, color, url, items:[{label,url,meta}], tag, meta, due, hint, count }], start, head:{ title, sub, emoji, color, cover, pat, school }, style, onRemember })
   ทุกอย่างวาดในเบราว์เซอร์ (canvas) — ไม่เรียกเซิร์ฟเวอร์ ยกเว้น onRemember / count ที่หน้าเรียกใช้ส่งมาเอง */
(function () {
  'use strict';
  var FONT = '"Noto Sans Thai","Sarabun",sans-serif', EMO = '"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';
  var COLS = ['#0f172a', '#14532d', '#1d4ed8', '#7c3aed', '#be123c', '#b45309'];
  var FCOLS = ['#7c3aed', '#0891b2', '#16a34a', '#2563eb', '#db2777', '#ea580c', '#0f172a']; // 2.46.0: สีกรอบ (แยกจากสี QR)
  var FRAMES = [['none', 'fa-regular fa-square', 'ไม่มี'], ['label', 'fa-solid fa-tag', 'ป้าย "สแกนเลย"'], ['card', 'fa-solid fa-id-card', 'การ์ดหัวกิจกรรม'], ['ticket', 'fa-solid fa-ticket', 'ตั๋ว']];
  var LOGOS = [['none', 'ไม่มี'], ['web', 'ไอคอนเว็บ'], ['school', 'ตราโรงเรียน'], ['emoji', 'อีโมจิ'], ['custom', 'อัปโหลดเอง']];
  var HEMO = ['📂', '🏫', '🏆', '🎓', '📚', '🔬', '🎨', '🎵', '⚽', '🏃', '🎄', '🎉', '📸', '🏅', '⭐', '💡', '🌱', '❤️', '📅', '✏️'];
  var HPATS = [['', 'ไม่มีลาย'], ['dots', 'จุด'], ['stripe', 'แถบ'], ['snow', 'หิมะ'], ['wave', 'คลื่น'], ['confetti', 'พลุ']];
  var DOTS = [['sq', '■ เหลี่ยม'], ['soft', '▢ มน'], ['round', '● กลม']], EYES = [['sq', 'เหลี่ยม'], ['round', 'มน'], ['circle', 'กลม']];
  var WEB_ICON = 'icons/app-events-192.png', SCHOOL_ICON = 'assets/school-logo.png';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return '<i class="fa-solid ' + n + '"></i>'; }
  function hex(c) { c = String(c || '').replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); var n = parseInt(c, 16); return isNaN(n) ? [15, 23, 42] : [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function toHex(a) { return '#' + a.map(function (x) { return ('0' + Math.max(0, Math.min(255, Math.round(x))).toString(16)).slice(-2); }).join(''); }
  function mix(c, d, t) { var a = hex(c), b = hex(d); return toHex(a.map(function (x, i) { return x + (b[i] - x) * t; })); }
  function lum(c) { var a = hex(c).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function dark(c) { var x = c; for (var i = 0; i < 8 && lum(x) > 0.18; i++) x = mix(x, '#000000', 0.18); return x; } // สี QR ต้องเข้มพอให้สแกนติด
  function img(src, cors) { return new Promise(function (ok) { if (!src) return ok(null); var i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function mods(text) { var d = document.createElement('div'); var q = new QRCode(d, { text: text, width: 64, height: 64, correctLevel: QRCode.CorrectLevel.H }); var o = q._oQRCode; return { n: o.getModuleCount(), dark: function (r, c) { return o.isDark(r, c); } }; }
  function fitText(g, t, max, size, weight, fam) { var s = size; do { g.font = (weight || 700) + ' ' + s + 'px ' + (fam || FONT); s -= 2; } while (g.measureText(t).width > max && s > 12); return t; }
  function wrap(g, t, max) { var w = String(t || '').split(/(\s+)/), out = [], cur = ''; w.forEach(function (p) { if (g.measureText(cur + p).width > max && cur.trim()) { out.push(cur.trim()); cur = p.trim(); } else cur += p; }); if (cur.trim()) out.push(cur.trim()); return out; }

  // ---------- QR ----------
  function drawQR(g, x0, y0, S, st, R) {
    var M = mods(R.url), n = M.n, q = 3, cs = S / (n + q * 2), col = st.col;
    g.fillStyle = '#fff'; rr(g, x0, y0, S, S, S * 0.05); g.fill();
    var paint = col; if (st.grad) { var gr = g.createLinearGradient(x0, y0, x0 + S, y0 + S); gr.addColorStop(0, col); gr.addColorStop(1, mix(col, '#000000', 0.35)); paint = gr; }
    function finder(r, c) { return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7); }
    var hasLogo = st.logo !== 'none' && (R.logoImg || (st.logo === 'emoji' && R.emoji)), lz = hasLogo ? Math.round(n * 0.22) : 0, lc = Math.floor((n - lz) / 2);
    g.fillStyle = paint;
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      if (!M.dark(r, c) || finder(r, c)) continue;
      if (lz && r >= lc - 1 && r < lc + lz + 1 && c >= lc - 1 && c < lc + lz + 1) continue;
      var x = x0 + (c + q) * cs, y = y0 + (r + q) * cs;
      if (st.dot === 'round') { g.beginPath(); g.arc(x + cs / 2, y + cs / 2, cs * 0.46, 0, 7); g.fill(); }
      else if (st.dot === 'soft') { rr(g, x + cs * 0.05, y + cs * 0.05, cs * 0.9, cs * 0.9, cs * 0.3); g.fill(); }
      else g.fillRect(x, y, cs + 0.5, cs + 0.5);
    }
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
      var x = x0 + (p[1] + q) * cs, y = y0 + (p[0] + q) * cs, rad = st.eye === 'round' ? cs * 2.2 : st.eye === 'circle' ? cs * 3.5 : 0;
      g.fillStyle = paint; rr(g, x, y, cs * 7, cs * 7, rad); g.fill(); g.fillStyle = '#fff'; rr(g, x + cs, y + cs, cs * 5, cs * 5, rad * 0.7); g.fill(); g.fillStyle = paint; rr(g, x + cs * 2, y + cs * 2, cs * 3, cs * 3, rad * 0.5); g.fill();
    });
    if (hasLogo) {
      var L = lz * cs, lx = x0 + (lc + q) * cs, ly = y0 + (lc + q) * cs;
      g.fillStyle = '#fff'; rr(g, lx - cs * 0.6, ly - cs * 0.6, L + cs * 1.2, L + cs * 1.2, cs * 1.6); g.fill();
      if (st.logo === 'emoji') { g.font = Math.round(L * 0.8) + 'px ' + EMO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(R.emoji, lx + L / 2, ly + L / 2 + L * 0.05); g.textBaseline = 'alphabetic'; }
      else { g.save(); rr(g, lx, ly, L, L, cs * 1.2); g.clip(); g.drawImage(R.logoImg, lx, ly, L, L); g.restore(); }
    }
  }
  function headBg(g, x, y, w, h, R) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (R.coverImg) { var im = R.coverImg, s = Math.max(w / im.width, h / im.height); g.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s); var gr = g.createLinearGradient(0, y + h * 0.3, 0, y + h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
    else {
      var c = R.color, gr2 = g.createLinearGradient(x, y, x + w, y + h); gr2.addColorStop(0, c); gr2.addColorStop(1, mix(c, '#0f172a', 0.5)); g.fillStyle = gr2; g.fillRect(x, y, w, h);
      var u = Math.max(18, w / 34); g.fillStyle = 'rgba(255,255,255,.22)';
      if (R.pat === 'stripe') { g.save(); g.translate(x, y); g.rotate(-Math.PI / 4); for (var k = -h * 2; k < w * 2; k += u * 1.1) g.fillRect(k, -h * 2, u * 0.55, h * 5); g.restore(); }
      else if (R.pat) for (var yy = y + u / 2; yy < y + h; yy += u) for (var xx = x + ((yy - y) / u % 2) * u / 2 + u / 4; xx < x + w; xx += u) { g.beginPath(); g.arc(xx, yy, R.pat === 'dots' ? u * 0.22 : u * 0.09, 0, 7); g.fill(); }
    }
    g.restore();
  }
  // 2.46.1: ไอคอนหัวการ์ด — ภาพ (ไอคอนเว็บ / ตรา / อัปโหลด) ในกรอบขาวมน หรืออีโมจิ
  function hdIcon(g, ax, base, size, R, align) {
    if (R.hdImg) { var s = size, l = align === 'right' ? ax - s : align === 'center' ? ax - s / 2 : ax, tp = base - s * 0.85, pd = s * 0.07; g.fillStyle = '#fff'; rr(g, l - pd, tp - pd, s + pd * 2, s + pd * 2, s * 0.22); g.fill(); g.save(); rr(g, l, tp, s, s, s * 0.18); g.clip(); g.drawImage(R.hdImg, l, tp, s, s); g.restore(); return; }
    if (R.emoji) { g.font = Math.round(size) + 'px ' + EMO; g.textAlign = align; g.fillStyle = '#fff'; g.fillText(R.emoji, ax, base); g.textAlign = 'left'; }
  }
  function headText(g, x, y, w, h, R, big) {
    g.fillStyle = '#fff'; g.textAlign = 'left';
    g.globalAlpha = 0.92; fitText(g, R.school, w * 0.72, Math.round(h * 0.085 * big), 700); g.fillText(R.school, x + w * 0.055, y + h * 0.2); g.globalAlpha = 1;
    hdIcon(g, x + w * 0.95, y + h * 0.48, h * 0.34, R, 'right');
    fitText(g, R.title, w * 0.9, Math.round(h * 0.2 * big), 800); g.fillText(R.title, x + w * 0.055, y + h * 0.72);
    if (R.sub) { fitText(g, R.sub, w * 0.9, Math.round(h * 0.095 * big), 500); g.fillText(R.sub, x + w * 0.055, y + h * 0.88); }
  }
  // ภาพ QR ตามกรอบที่เลือก
  function renderQr(st, R) {
    var cv = document.createElement('canvas'), g, W = 900, cap = st.cap || R.cap;
    if (st.frame === 'label') { cv.width = W; cv.height = 1080; g = cv.getContext('2d'); g.fillStyle = R.color; rr(g, 0, 0, W, 1080, 46); g.fill(); drawQR(g, 40, 40, W - 80, st, R); g.fillStyle = '#fff'; g.textAlign = 'center'; fitText(g, cap || 'สแกนเลย', W - 80, 64, 800); g.fillText(cap || 'สแกนเลย', W / 2, 1020); return cv; }
    if (st.frame === 'card') {
      cv.width = W; cv.height = 1260; g = cv.getContext('2d'); g.fillStyle = '#fff'; rr(g, 0, 0, W, 1260, 40); g.fill();
      g.save(); rr(g, 0, 0, W, 1260, 40); g.clip(); headBg(g, 0, 0, W, 310, R); g.restore(); headText(g, 0, 0, W, 310, R.tTitle ? Object.assign({}, R, { title: R.tTitle, sub: R.tSub }) : R, 1);
      drawQR(g, 150, 350, 600, st, R); g.fillStyle = '#0f172a'; g.textAlign = 'center'; fitText(g, cap, W - 100, 44, 800); g.fillText(cap, W / 2, 1050);
      g.fillStyle = '#64748b'; g.font = '500 28px ' + FONT; g.fillText('สแกนด้วยกล้องมือถือ ไม่ต้องล็อกอิน', W / 2, 1105);
      g.strokeStyle = R.color; g.lineWidth = 10; rr(g, 5, 5, W - 10, 1250, 36); g.stroke(); return cv;
    }
    if (st.frame === 'ticket') {
      var TW = 1500, TH = 620; cv.width = TW; cv.height = TH; g = cv.getContext('2d'); g.fillStyle = '#fff'; rr(g, 0, 0, TW, TH, 36); g.fill();
      g.save(); rr(g, 0, 0, TW, TH, 36); g.clip(); headBg(g, 0, 0, 960, TH, R); g.restore();
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(960, 0, 34, 0, 7); g.arc(960, TH, 34, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
      g.setLineDash([14, 12]); g.strokeStyle = '#cbd5e1'; g.lineWidth = 4; g.beginPath(); g.moveTo(960, 44); g.lineTo(960, TH - 44); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.globalAlpha = 0.92; fitText(g, R.school, 860, 30, 700); g.fillText(R.school, 60, 80); g.globalAlpha = 1;
      hdIcon(g, 60, 240, 110, R, 'left');
      fitText(g, R.tTitle || R.title, 860, 72, 800); g.fillText(R.tTitle || R.title, 60, 370); fitText(g, R.tSub || R.sub, 860, 36, 500); g.fillText(R.tSub || R.sub, 60, 430);
      if (R.due) { fitText(g, R.due, 860, 34, 800); g.fillText(R.due, 60, 520); }
      drawQR(g, 1010, 60, 440, st, R); g.fillStyle = '#0f172a'; g.textAlign = 'center'; fitText(g, cap, 440, 36, 800); g.fillText(cap, 1230, 568); return cv;
    }
    cv.width = cv.height = W; g = cv.getContext('2d'); drawQR(g, 0, 0, W, st, R); return cv;
  }
  // โปสเตอร์ A4 (1240×1754 ≈ 150dpi)
  function renderPoster(st, R) {
    var W = 1240, H = 1754, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); headBg(g, 0, 0, W, 520, R); headText(g, 0, 0, W, 520, R, 1.15);
    g.textAlign = 'center'; var y = 640;
    if (R.tag) { g.fillStyle = R.tagCol || R.color; fitText(g, R.tag, W - 160, 50, 800); g.fillText(R.tag, W / 2, y); y += 62; }
    if (R.meta) { g.fillStyle = '#475569'; fitText(g, R.meta, W - 160, 34, 500); g.fillText(R.meta, W / 2, y); y += 50; }
    if (R.due) { g.font = '800 34px ' + FONT; var dw = g.measureText(R.due).width + 60; g.fillStyle = '#fee2e2'; rr(g, (W - dw) / 2, y - 6, dw, 58, 29); g.fill(); g.fillStyle = '#b91c1c'; g.fillText(R.due, W / 2, y + 34); y += 76; }
    var S = Math.min(620, H - y - 260); g.fillStyle = 'rgba(15,23,42,.08)'; rr(g, (W - S) / 2 - 26, y + 10, S + 52, S + 52, 40); g.fill(); g.fillStyle = '#fff'; rr(g, (W - S) / 2 - 30, y, S + 60, S + 60, 40); g.fill();
    drawQR(g, (W - S) / 2, y + 30, S, Object.assign({}, st, { frame: 'none' }), R); y += S + 120;
    g.fillStyle = '#0f172a'; var hint = R.hint || 'สแกน QR ด้วยกล้องมือถือ ไม่ต้องล็อกอิน'; fitText(g, hint, W - 160, 38, 600); g.fillText(hint, W / 2, y);
    g.fillStyle = '#94a3b8'; fitText(g, R.url, W - 120, 22, 400); g.fillText(R.url, W / 2, H - 50);
    return cv;
  }
  // ภาพโพสต์ 1080×1080
  function renderPost(st, R) {
    var W = 1080, cv = document.createElement('canvas'); cv.width = cv.height = W; var g = cv.getContext('2d');
    headBg(g, 0, 0, W, W, R); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, W); g.fillStyle = '#fff'; g.textAlign = 'center';
    hdIcon(g, W / 2, 175, 110, R, 'center');
    g.globalAlpha = 0.92; fitText(g, R.school, W - 160, 32, 700); g.fillText(R.school, W / 2, 245); g.globalAlpha = 1;
    fitText(g, R.tTitle || R.title, W - 120, 78, 800); g.fillText(R.tTitle || R.title, W / 2, 335); fitText(g, R.tSub || R.sub, W - 160, 36, 500); g.fillText(R.tSub || R.sub, W / 2, 392);
    var S = 420; g.fillStyle = '#fff'; rr(g, (W - S) / 2 - 24, 440, S + 48, S + 48, 34); g.fill(); drawQR(g, (W - S) / 2, 464, S, Object.assign({}, st, { frame: 'none' }), R);
    fitText(g, st.cap || R.cap, W - 160, 40, 800); g.fillStyle = '#fff'; g.fillText(st.cap || R.cap, W / 2, 985);
    if (R.due) { fitText(g, R.due, W - 160, 30, 700); g.fillText(R.due, W / 2, 1035); }
    return cv;
  }
  function toBlob(cv) { return new Promise(function (ok) { try { cv.toBlob(function (b) { ok(b); }, 'image/png'); } catch (e) { ok(null); } }); }
  async function save(cv, name) { var b = await toBlob(cv); if (!b) { showToast('บันทึกรูปไม่ได้ — ลองเอาภาพปกออกหรือเลือกกรอบอื่น', true); return; } downloadBlob(b, name.replace(/[\\/:*?"<>|]+/g, ' ') + '.png'); }

  // ---------- หน้าต่าง ----------
  async function open(o) {
    if (!window.QRCode) await loadScriptOnce('assets/qrcode.min.js');
    var H = o.head || {}, T = o.targets || [], cur = T.filter(function (t) { return t.key === o.start; })[0] || T[0], sub = 0;
    var color = H.color || '#2563eb', last = null; try { last = JSON.parse(localStorage.getItem('qrs:last') || 'null'); } catch (e) { last = null; }
    // 2.46.0: ค่าเริ่มต้น กรอบม่วง · QR ดำ · ไม่ไล่สี — แบบที่ "จำ" ไว้ก่อนหน้านี้คงสี QR เดิม (กรอบเริ่มเป็นม่วง)
    var DEF = { frame: 'card', logo: 'web', col: '#0f172a', fcol: '#7c3aed', grad: 0, dot: 'soft', eye: 'round', cap: '', lg: '', hi: 'emoji', he: '', hlg: '', hbg: 'auto', hp: 'def', himg: '', ht: '', hs: '', hk: '' }; // 2.46.1: h* = หัวการ์ด
    if (last && !last.fcol) last = null; // แบบล่าสุดจากเวอร์ชันก่อน (สีตามงาน + ไล่สี) — เริ่มใหม่ตามค่าเริ่มต้นใหม่
    var st = Object.assign({}, DEF, last || {}, o.style || {}); delete st.evc;
    if (!st.fcol) st.fcol = DEF.fcol;
    function fc() { return st.fcol === 'ev' ? color : st.fcol; }
    var webIcon = o.webIcon || WEB_ICON; var RES = { web: await img(webIcon), school: await img(SCHOOL_ICON), custom: st.lg ? await img(st.lg) : null, hlg: st.hlg ? await img(st.hlg) : null, hbg: st.himg ? await img(st.himg) : null, cover: H.cover ? await img(H.cover, true) : null };
    var m = document.createElement('div'); m.className = 'modal-backdrop qrs';
    function R() {
      var t = cur, it = t.items && t.items[sub];
      var cvI = st.hbg === 'custom' ? RES.hbg : st.hbg === 'none' ? null : RES.cover;
      return { url: it ? it.url : t.url, color: fc(), pat: st.hp === 'def' ? H.pat || '' : st.hp, coverImg: cvI, emoji: st.hi === 'emoji' ? st.he || (cvI ? '' : H.emoji || '') : '', hdImg: st.hi === 'web' ? RES.web : st.hi === 'school' ? RES.school : st.hi === 'custom' ? RES.hlg : null,
        school: st.hk || H.school || 'กิจกรรมโรงเรียน', title: st.ht || H.title || t.label, sub: st.hs || H.sub || '',
        tTitle: it ? it.label : t.title || '', tSub: it ? (H.title || '') : t.title ? H.title : '', due: it ? it.due || '' : t.due || '', tag: it ? 'รับสมัคร: ' + it.label : t.tag || '', tagCol: t.color, meta: it ? it.meta || '' : t.meta || '', hint: t.hint || '', cap: t.cap || 'สแกนเลย',
        logoImg: st.logo === 'web' ? RES.web : st.logo === 'school' ? RES.school : st.logo === 'custom' ? RES.custom : null };
    }
    function opt(on, attr, html) { return '<button type="button" class="qrs-op' + (on ? ' on' : '') + '" ' + attr + '>' + html + '</button>'; }
    // 2.45.8: สร้างหน้าต่างครั้งเดียว — ตอนปรับแต่งเปลี่ยนเฉพาะภาพตัวอย่าง / ปุ่มที่เลือก (ไม่เด้งกลับขึ้นบน · ช่องพิมพ์ไม่หลุด)
    function tgHtml() {
      return (T.length > 1 ? '<div class="qrs-tg">' + T.map(function (t) { return '<button type="button" class="qrs-t' + (t === cur ? ' on' : '') + '" data-tg="' + esc(t.key) + '"><i class="ic fa-solid ' + esc(t.icon || 'fa-link') + '" style="background:' + esc(t.color || '#2563eb') + '"></i><span><b>' + esc(t.label) + '</b><small>' + esc(t.sub || '') + '</small></span></button>'; }).join('') + '</div>' : '') +
        (cur.items && cur.items.length ? '<div class="qrs-it"><label>รายการ</label><select data-it>' + cur.items.map(function (x, i) { return '<option value="' + i + '"' + (i === sub ? ' selected' : '') + '>' + esc(x.label + (x.state ? ' (' + x.state + ')' : '')) + '</option>'; }).join('') + '</select></div>' : '');
    }
    function urlHtml() { return '<span>' + esc(R().url) + '</span><button type="button" class="btn btn-success btn-sm" data-copy>' + ic('fa-copy') + ' คัดลอกลิงก์</button>'; }
    function outHtml() { return '<button type="button" data-png>' + ic('fa-download') + ' บันทึก QR (PNG)<small>แปะสไลด์ / เอกสาร</small></button><button type="button" data-poster>' + ic('fa-print') + ' โปสเตอร์ A4<small>แปะบอร์ด · หน้าห้อง</small></button><button type="button" data-post>' + ic('fa-image') + ' ภาพโพสต์ 1080<small>LINE · Facebook</small></button><button type="button" data-screen>' + ic('fa-display') + ' ขึ้นจอ 16:9<small>' + (cur.count ? 'นับคนตอบสด' : 'จอหน้าเวที') + '</small></button>'; }
    function rowsHtml() {
      return '<label>กรอบ</label><div class="qrs-row">' + FRAMES.map(function (f) { return opt(st.frame === f[0], 'data-fr="' + f[0] + '"', '<i class="' + f[1] + '"></i> ' + f[2]); }).join('') + '</div>' +
        '<label>ไอคอนตรงกลาง</label><div class="qrs-row">' + LOGOS.map(function (l) { var pic = l[0] === 'web' ? '<img src="' + webIcon + '" alt="">' : l[0] === 'school' ? '<img src="' + SCHOOL_ICON + '" alt="">' : l[0] === 'emoji' ? (H.emoji ? '<span class="em">' + esc(H.emoji) + '</span>' : '') : l[0] === 'custom' ? (st.lg ? '<img src="' + st.lg + '" alt="">' : ic('fa-upload')) : ''; if (l[0] === 'emoji' && !H.emoji) return ''; return opt(st.logo === l[0], 'data-lg="' + l[0] + '"', pic + ' ' + l[1]); }).join('') + '</div>' +
        '<label>สีกรอบ</label><div class="qrs-row qrs-sw">' + FCOLS.map(function (c) { return '<button type="button" class="sw' + (st.fcol === c ? ' on' : '') + '" data-fcol="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('') + (H.color ? opt(st.fcol === 'ev', 'data-fcol="ev"', '<span class="sw0" style="background:' + esc(color) + '"></span> สีของงาน') : '') + '</div>' +
        '<label>สี QR</label><div class="qrs-row qrs-sw">' + COLS.map(function (c) { return '<button type="button" class="sw' + (st.col === c ? ' on' : '') + '" data-col="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('') + (COLS.indexOf(st.col) === -1 ? '<button type="button" class="sw on" data-col="' + esc(st.col) + '" style="background:' + esc(st.col) + '" title="' + esc(st.col) + '"></button>' : '') + opt(st.grad, 'data-grad', ic('fa-droplet') + ' ไล่สี') + opt(false, 'data-colf', ic('fa-link') + ' ใช้สีเดียวกับกรอบ') + '</div>' +
        (lum(st.col) > 0.18 ? '<p class="qrs-warn">' + ic('fa-triangle-exclamation') + ' สีอ่อนเกินไป มือถืออาจสแกนไม่ติด</p>' : '') +
        '<label>รูปจุด</label><div class="qrs-row">' + DOTS.map(function (d) { return opt(st.dot === d[0], 'data-dot="' + d[0] + '"', d[1]); }).join('') + '</div>' +
        '<label>มุม (ตา QR)</label><div class="qrs-row">' + EYES.map(function (d) { return opt(st.eye === d[0], 'data-eye="' + d[0] + '"', d[1]); }).join('') + '</div>' +
        '<div class="qrs-hd"><div class="qrs-hdt">' + ic('fa-id-card') + ' หัวการ์ด <small>(กรอบการ์ด / ตั๋ว · โปสเตอร์ · ภาพโพสต์)</small></div>' +
        '<label>ไอคอนหัวการ์ด</label><div class="qrs-row">' + [['none', 'ไม่มี'], ['emoji', 'อีโมจิ'], ['web', 'ไอคอนเว็บ'], ['school', 'ตราโรงเรียน'], ['custom', 'อัปโหลดเอง']].map(function (x) { var pic = x[0] === 'web' ? '<img src="' + webIcon + '" alt="">' : x[0] === 'school' ? '<img src="' + SCHOOL_ICON + '" alt="">' : x[0] === 'custom' ? (st.hlg ? '<img src="' + st.hlg + '" alt="">' : ic('fa-upload')) : ''; return opt(st.hi === x[0], 'data-hi="' + x[0] + '"', pic + ' ' + x[1]); }).join('') + '</div>' +
        (st.hi === 'emoji' ? '<div class="qrs-row qrs-ems">' + (H.emoji ? [H.emoji] : []).concat(HEMO).filter(function (e, i, a) { return a.indexOf(e) === i; }).map(function (e) { var on = (st.he || H.emoji) === e; return '<button type="button" class="qrs-em' + (on ? ' on' : '') + '" data-he="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') + '</div>' : '') +
        '<label>พื้นหลังหัว</label><div class="qrs-row">' + [['def', 'ตามหน้า']].concat(HPATS).map(function (x) { return opt(st.hbg !== 'custom' && st.hp === x[0], 'data-hp="' + x[0] + '"', x[1]); }).join('') + '</div>' +
        '<div class="qrs-row" style="margin-top:6px">' + (RES.cover ? opt(st.hbg === 'auto', 'data-hbg="auto"', ic('fa-image') + ' ภาพปกของงาน') + opt(st.hbg === 'none', 'data-hbg="none"', 'ไม่ใช้ภาพปก') : '') + opt(st.hbg === 'custom', 'data-hbg="custom"', (st.himg ? '<img src="' + st.himg + '" alt="" style="width:36px">' : ic('fa-upload')) + ' อัปโหลดภาพพื้นหลัง') + '</div></div>';
    }
    function paint() {
      m.innerHTML = '<div class="modal-box qrs-box"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-qrcode') + ' แชร์ / QR' + (o.title ? ' — ' + esc(o.title) : '') + '</h3>' +
        '<div class="qrs-g"><div class="qrs-pvw"><div class="qrs-pv" id="qrsPv"></div></div><div class="qrs-c">' +
          '<div id="qrsTg">' + tgHtml() + '</div>' +
          '<div class="qrs-url" id="qrsUrl">' + urlHtml() + '</div>' +
          '<div class="qrs-out" id="qrsOut">' + outHtml() + '</div>' +
          '<details class="qrs-cz" open><summary>' + ic('fa-palette') + ' ปรับแต่ง QR</summary><div id="qrsRows">' + rowsHtml() + '</div>' +
            '<input type="file" accept="image/png,image/jpeg,image/webp" data-lgf hidden>' +
            '<label>ข้อความใต้ QR</label><input type="text" class="qrs-cap" maxlength="60" placeholder="' + esc(R().cap) + '" value="' + esc(st.cap) + '">' +
            '<label>ข้อความหัวการ์ด</label><input type="text" class="qrs-ht" data-hk="ht" maxlength="120" placeholder="' + esc(H.title || cur.label || 'ชื่อหัว') + '" value="' + esc(st.ht) + '"><input type="text" class="qrs-ht" data-hk="hs" maxlength="120" placeholder="' + esc(H.sub || 'บรรทัดรอง') + '" value="' + esc(st.hs) + '"><input type="text" class="qrs-ht" data-hk="hk" maxlength="120" placeholder="' + esc(H.school || 'บรรทัดเล็กด้านบน') + '" value="' + esc(st.hk) + '">' +
            '<input type="file" accept="image/png,image/jpeg,image/webp" data-hlgf hidden><input type="file" accept="image/png,image/jpeg,image/webp" data-hbgf hidden>' +
            '<p class="qrs-ok">' + ic('fa-circle-check') + ' QR ระดับทนทานสูง · ไอคอนกลางจำกัดขนาดให้สแกนติด</p>' +
          '</details>' +
        '</div></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-reset>' + ic('fa-rotate-left') + ' รีเซ็ต</button>' + (o.onRemember ? '<button type="button" class="btn btn-secondary" data-rem>' + ic('fa-floppy-disk') + ' จำเป็นแบบของงานนี้</button>' : '') + '<button type="button" class="btn btn-success" data-x>' + ic('fa-check') + ' เสร็จ</button></div></div>';
      prev();
    }
    function set(id, html) { var el = m.querySelector('#' + id); if (el) el.innerHTML = html; }
    function upd() { set('qrsRows', rowsHtml()); var c = m.querySelector('.qrs-cap'); if (c) { if (c.value !== st.cap) c.value = st.cap; c.placeholder = R().cap; } prev(); } // ปรับแต่ง
    function updTarget() { set('qrsTg', tgHtml()); set('qrsUrl', urlHtml()); set('qrsOut', outHtml()); upd(); } // เปลี่ยนสิ่งที่แชร์ / รายการ
    function prev() { var b = m.querySelector('#qrsPv'); if (!b) return; b.innerHTML = ''; var cv = renderQr(st, R()); b.appendChild(cv); }
    function remember() { try { localStorage.setItem('qrs:last', JSON.stringify(Object.assign({}, st, { lg: st.lg && st.lg.length < 40000 ? st.lg : '', evc: color }))); } catch (e) { /* ข้าม */ } }
    function close() { remember(); if (scr) scr(); hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }
    var scr = null;
    function screen() {
      var r = R(), d = document.createElement('div'); d.className = 'qrs-screen'; var t = cur;
      d.innerHTML = '<button type="button" class="modal-close-x" data-sx aria-label="ปิด">✕</button><div class="qrs-sl"><div class="qrs-sq"></div></div><div class="qrs-sr"><small>' + esc(r.school) + '</small><h1>' + esc(r.tTitle || r.title) + '</h1><p>' + esc(r.tSub || r.sub) + '</p><div class="qrs-cap2">' + esc(st.cap || r.cap) + '</div>' + (t.count ? '<div class="qrs-live">' + ic('fa-users') + ' ตอบแล้ว <b data-n>…</b> คน</div>' : '') + '<div class="qrs-u">' + esc(r.url) + '</div></div>';
      d.style.setProperty('--qc', fc()); document.body.appendChild(d);
      var cv = renderQr(Object.assign({}, st, { frame: 'none' }), r); d.querySelector('.qrs-sq').appendChild(cv);
      try { if (d.requestFullscreen) d.requestFullscreen().catch(function () {}); } catch (e) { /* ข้าม */ }
      var tm = 0; async function tick() { if (!t.count) return; try { var n = await t.count(); var el = d.querySelector('[data-n]'); if (el) el.textContent = n; } catch (e) { /* ข้าม */ } if (document.body.contains(d)) tm = setTimeout(tick, 15000); }
      tick();
      scr = function () { clearTimeout(tm); try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* ข้าม */ } d.remove(); scr = null; document.removeEventListener('keydown', k, true); };
      function k(e) { if (e.key === 'Escape') { e.stopPropagation(); scr && scr(); } }
      document.addEventListener('keydown', k, true);
      d.addEventListener('click', function (e) { if (e.target.closest('[data-sx]')) scr && scr(); });
    }
    m.addEventListener('click', async function (e) {
      var t = e.target, b;
      if (t.closest('[data-x]') || t === m) return close();
      if ((b = t.closest('[data-tg]'))) { cur = T.filter(function (x) { return x.key === b.getAttribute('data-tg'); })[0] || cur; sub = 0; return updTarget(); }
      if ((b = t.closest('[data-fr]'))) { st.frame = b.getAttribute('data-fr'); return upd(); }
      if ((b = t.closest('[data-lg]'))) { var v = b.getAttribute('data-lg'); if (v === 'custom' && !st.lg) { m.querySelector('[data-lgf]').click(); return; } st.logo = v; return upd(); }
      if ((b = t.closest('[data-col]'))) { st.col = b.getAttribute('data-col'); return upd(); }
      if ((b = t.closest('[data-hi]'))) { var hv = b.getAttribute('data-hi'); if (hv === 'custom' && !st.hlg) { m.querySelector('[data-hlgf]').click(); return; } st.hi = hv; return upd(); }
      if ((b = t.closest('[data-he]'))) { st.he = b.getAttribute('data-he'); return upd(); }
      if ((b = t.closest('[data-hp]'))) { st.hp = b.getAttribute('data-hp'); if (st.hbg === 'custom') st.hbg = 'none'; return upd(); }
      if ((b = t.closest('[data-hbg]'))) { var bv = b.getAttribute('data-hbg'); if (bv === 'custom' && !st.himg) { m.querySelector('[data-hbgf]').click(); return; } st.hbg = bv; return upd(); }
      if ((b = t.closest('[data-fcol]'))) { st.fcol = b.getAttribute('data-fcol'); return upd(); }
      if (t.closest('[data-colf]')) { st.col = dark(fc()); return upd(); } // สี QR = สีกรอบ (ทำให้เข้มพอสแกนติด)
      if (t.closest('[data-grad]')) { st.grad = st.grad ? 0 : 1; return upd(); }
      if ((b = t.closest('[data-dot]'))) { st.dot = b.getAttribute('data-dot'); return upd(); }
      if ((b = t.closest('[data-eye]'))) { st.eye = b.getAttribute('data-eye'); return upd(); }
      if (t.closest('[data-reset]')) { st = Object.assign({}, DEF); m.querySelectorAll('.qrs-ht').forEach(function (x) { x.value = ''; }); return upd(); }
      if (t.closest('[data-copy]')) { try { await navigator.clipboard.writeText(R().url); showToast('คัดลอกลิงก์แล้ว'); } catch (x) { showToast('คัดลอกไม่ได้ — กดค้างที่ลิงก์เพื่อคัดลอก', true); } return; }
      var nm = (o.title || 'QR') + ' — ' + cur.label + (cur.items && cur.items[sub] ? ' ' + cur.items[sub].label : '');
      if (t.closest('[data-png]')) return save(renderQr(st, R()), 'QR ' + nm);
      if (t.closest('[data-post]')) return save(renderPost(st, R()), 'โพสต์ ' + nm);
      if (t.closest('[data-poster]')) {
        var pc = renderPoster(st, R()), u; try { u = pc.toDataURL('image/png'); } catch (x) { showToast('สร้างโปสเตอร์ไม่ได้ — ลองเอาภาพปกออก', true); return; }
        var w = window.open('', '_blank'); if (!w) { showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาตป็อปอัปก่อน', true); return; }
        w.document.write('<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>โปสเตอร์ ' + esc(nm) + '</title><style>@page{size:A4;margin:0}html,body{margin:0}img{width:210mm;height:297mm;display:block}</style></head><body><img src="' + u + '" onload="setTimeout(function(){print()},300)"></body></html>'); w.document.close(); return;
      }
      if (t.closest('[data-screen]')) return screen();
      if (t.closest('[data-rem]')) { remember(); try { await o.onRemember(Object.assign({}, st)); showToast('จำแบบ QR ของงานนี้แล้ว'); } catch (x) { showToast(x.message, true); } return; }
    });
    m.addEventListener('change', async function (e) {
      var t = e.target;
      if (t.matches('[data-it]')) { sub = +t.value || 0; return updTarget(); }
      if (t.matches('[data-hlgf]') && t.files[0]) {
        var hi = await img(URL.createObjectURL(t.files[0])); if (!hi) { showToast('อ่านไฟล์ภาพไม่ได้', true); return; }
        var hc = document.createElement('canvas'); hc.width = hc.height = 160; var hg = hc.getContext('2d'), hs2 = Math.min(hi.width, hi.height); hg.drawImage(hi, (hi.width - hs2) / 2, (hi.height - hs2) / 2, hs2, hs2, 0, 0, 160, 160);
        var hu = hc.toDataURL('image/png'); if (hu.length > 38000) hu = hc.toDataURL('image/jpeg', 0.85);
        st.hlg = hu; st.hi = 'custom'; RES.hlg = await img(hu); t.value = ''; return upd();
      }
      if (t.matches('[data-hbgf]') && t.files[0]) { /* ภาพพื้นหลังหัว: ตัดกลางภาพเป็นแถบ 3:1 · ย่อไม่เกินราว 60KB */
        var bi = await img(URL.createObjectURL(t.files[0])); if (!bi) { showToast('อ่านไฟล์ภาพไม่ได้', true); return; }
        var bw = Math.min(bi.width, bi.height * 3), bh = bw / 3, bc = document.createElement('canvas'); bc.width = 900; bc.height = 300; bc.getContext('2d').drawImage(bi, (bi.width - bw) / 2, (bi.height - bh) / 2, bw, bh, 0, 0, 900, 300);
        var q = 0.85, bu = bc.toDataURL('image/jpeg', q); while (bu.length > 60000 && q > 0.35) { q -= 0.1; bu = bc.toDataURL('image/jpeg', q); }
        if (bu.length > 60000) { bc.width = 600; bc.height = 200; bc.getContext('2d').drawImage(bi, (bi.width - bw) / 2, (bi.height - bh) / 2, bw, bh, 0, 0, 600, 200); bu = bc.toDataURL('image/jpeg', 0.6); }
        st.himg = bu; st.hbg = 'custom'; RES.hbg = await img(bu); t.value = ''; return upd();
      }
      if (t.matches('[data-lgf]') && t.files[0]) {
        var im = await img(URL.createObjectURL(t.files[0])); if (!im) { showToast('อ่านไฟล์ภาพไม่ได้', true); return; }
        var c = document.createElement('canvas'); c.width = c.height = 160; var g = c.getContext('2d'), s = Math.min(im.width, im.height); g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 160, 160);
        var u = c.toDataURL('image/png'); if (u.length > 38000) u = c.toDataURL('image/jpeg', 0.85);
        st.lg = u; st.logo = 'custom'; RES.custom = await img(u); t.value = ''; upd();
      }
    });
    m.addEventListener('input', function (e) { if (e.target.matches('.qrs-cap')) { st.cap = e.target.value; prev(); } if (e.target.matches('.qrs-ht')) { st[e.target.getAttribute('data-hk')] = e.target.value; prev(); } });
    document.body.appendChild(m); paint(); showModalEl(m);
  }
  window.QrStudio = { open: open, dark: dark };
})();
