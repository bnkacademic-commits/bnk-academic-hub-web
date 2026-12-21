/* 2.54.0: สตูดิโอแนะแนว — ป้ายแสดงความยินดี (แท็บ "สตูดิโอ" ในหน้าแนะแนว · ผู้ดูแลสิทธิ์จัดการ)
 *  · ตัดพื้นหลังรูปนักเรียนในเบราว์เซอร์ (โมเดล U²-Net "silueta" · onnxruntime-web) + แปรงลบ/คืน + ขอบขาวแบบสติกเกอร์
 *  · เทมเพลต: พื้นหลังจาก Canva + ช่องรูปนักเรียน / โลโก้มหาวิทยาลัย / ข้อความ (ตัวแปร) / รูปเพิ่ม / ตารางรวมกลุ่ม
 *  · สร้างป้ายรายคน (ปรับตำแหน่งรูปรายคนได้) · รวมกลุ่มตาม มหาวิทยาลัย / คณะ / ห้อง / รอบ · อัปป้ายที่ทำไว้แล้ว
 *  · บันทึกลง Google Drive (สถานะ "มีป้ายแล้ว") · ดาวน์โหลดทีละภาพ / zip */
(function () {
  var ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
  var MODEL = [1, 2, 3, 4, 5].map(function (i) { return 'assets/models/silueta.p' + i; }); // 2.54.0: แบ่ง 5 ไฟล์ ไฟล์ละไม่เกิน 9 MB (อัปผ่านหน้าเว็บ GitHub ได้)
  var FONTS = ['Sarabun', 'Noto Sans Thai', 'Kanit', 'Prompt', 'Charm', 'Chakra Petch'];
  var SZN = { sq: 'จัตุรัส 1080×1080', pt: 'แนวตั้ง 1080×1350 (โพสต์)', st: 'สตอรี่ 1080×1920', ls: 'แนวนอน 1920×1080', a4p: 'A4 แนวตั้ง', a4l: 'A4 แนวนอน' };
  var RD = { '1': 'TCAS รอบที่ 1 Portfolio', '2': 'TCAS รอบที่ 2 Quota', '3': 'TCAS รอบที่ 3 Admission', '4': 'TCAS รอบที่ 4 Direct Admission', other: 'รอบอื่น ๆ', vq: 'รอบโควตา', vg: 'รอบทั่วไป', vo: 'รับตรง / อื่น ๆ' };
  var VARS = ['ชื่อ', 'ห้อง', 'เลขที่', 'มหาวิทยาลัย', 'คณะ', 'สาขา', 'รอบ', 'ปีการศึกษา', 'กลุ่ม'];
  var G = { host: null, o: null, D: null, f: 'all' }, IMG = {};
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function uk(s) { return String(s || '').replace(/\s+/g, '').replace(/^มหาวิทยาลัย/, 'ม.').toLowerCase().slice(0, 120); }
  function conf(x) { var E = x.entries || []; return E.filter(function (e) { return e.confirmed; })[0] || null; }
  function rec(x) { return (G.D.st || {})[x.id] || {}; }
  function ready(x) { return !!(x.photo && conf(x) && (!G.o.consentOn || x.consent)); }
  function vars(x, extra) {
    var e = conf(x) || {}, v = { 'ชื่อ': x.name || '', 'ห้อง': x.room || '', 'เลขที่': x.no || '', 'มหาวิทยาลัย': e.university || '', 'คณะ': e.faculty || '', 'สาขา': e.major || '', 'รอบ': RD[e.round] || '', 'ปีการศึกษา': G.o.year, 'กลุ่ม': '' };
    return Object.assign(v, extra || {});
  }
  var NOP = { setProgress: function () {}, creep: function () {}, setLabel: function () {} };
  function prog(pr, pct, label) { try { pr.setProgress(pct, label); } catch (e) { /* ข้าม */ } }
  function fill(t, v) { return String(t || '').replace(/\{([^{}]+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }

  // ---------- ไฟล์ / รูป ----------
  function b64img(b64, mime) { return blobImg(new Blob([Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); })], { type: mime || 'image/png' })); }
  function blobImg(blob) { return new Promise(function (res, rej) { var u = URL.createObjectURL(blob), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('อ่านรูปไม่ได้')); }; i.src = u; }); }
  function fileImg(f) { if (!f) return Promise.resolve(null); if (!IMG[f]) IMG[f] = apiCall('gsBytes', { f: f, year: G.o.year }).then(function (r) { return b64img(r.base64, r.mime); }).catch(function (e) { delete IMG[f]; throw e; }); return IMG[f]; }
  function canvasBlob(c, type, q) { return new Promise(function (r) { c.toBlob(r, type || 'image/png', q || 0.92); }); }
  async function upload(kind, blob, extra, label) {
    var type = blob.type || 'image/png', f = new File([blob], (label || kind) + (/png/.test(type) ? '.png' : '.jpg'), { type: type });
    var r = await withProgress('กำลังบันทึกลง Google Drive', async function (pr) {
      var fp = await apiCall('gsFilePrepare', Object.assign({ kind: kind, year: G.o.year, label: label || '', fileName: f.name, mimeType: f.type, fileSize: f.size }, directUploadParams()));
      var u = await sendPreparedFileProgress(fp, f, pr, 5, 92, 'กำลังอัปไฟล์', { mimeType: f.type });
      return apiCall('gsFileFinalize', Object.assign({ kind: kind, year: G.o.year, fileRefId: fp.fileRefId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, via: u.via, fallbackReason: u.fallbackReason || '' }, extra || {}));
    }, { successLabel: 'บันทึกแล้ว', upload: true });
    if (!r.ok) return null;
    if (r.data.st) G.D.st = r.data.st; if (r.data.logos) G.D.logos = r.data.logos;
    return r.data;
  }
  function pickFile(accept) { return new Promise(function (res) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept || 'image/*'; i.onchange = function () { res(i.files[0] || null); }; i.click(); }); }
  function shrink(img, max, type) { var s = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)), c = document.createElement('canvas'); c.width = Math.round((img.naturalWidth || img.width) * s); c.height = Math.round((img.naturalHeight || img.height) * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return canvasBlob(c, type || 'image/png', 0.9); }
  function dl(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  function fname(x, tail) { return String((x.room || '') + '-' + (x.name || 'ป้าย')).replace(/[\\/:*?"<>|\s]+/g, '_') + (tail || '') + '.jpg'; }

  // ---------- zip (เก็บแบบไม่บีบอัด) ----------
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xffffffff; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    var parts = [], cd = [], off = 0, enc = new TextEncoder();
    files.forEach(function (f) {
      var nm = enc.encode(f.name), d = f.data, c = crc32(d), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      parts.push(h.buffer, nm, d);
      var e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
      cd.push(e.buffer, nm); off += 30 + nm.length + d.length;
    });
    var cs = cd.reduce(function (a, b) { return a + (b.byteLength || b.length); }, 0), z = new DataView(new ArrayBuffer(22));
    z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, cs, true); z.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [z.buffer]), { type: 'application/zip' });
  }

  // ---------- วาดป้าย ----------
  var OLC = {};
  function outlined(img, t, color) {
    var key = img.src + '|' + t + '|' + color; if (OLC[key]) return OLC[key];
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, c = document.createElement('canvas'); c.width = w + t * 2; c.height = h + t * 2;
    var x = c.getContext('2d');
    if (t > 0) {
      var s = document.createElement('canvas'); s.width = w; s.height = h; var sx = s.getContext('2d'); sx.drawImage(img, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = color || '#fff'; sx.fillRect(0, 0, w, h);
      for (var a = 0; a < 24; a++) { var r = a / 24 * Math.PI * 2; x.drawImage(s, t + Math.cos(r) * t, t + Math.sin(r) * t); }
      x.drawImage(s, t, t);
    }
    x.drawImage(img, t, t); OLC[key] = c; return c;
  }
  function boxFit(sw, sh, bw, bh, mode) { var s = mode === 'cover' ? Math.max(bw / sw, bh / sh) : Math.min(bw / sw, bh / sh); return { w: sw * s, h: sh * s }; }
  function segs(t) { try { return Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(t), function (s) { return s.segment; }); } catch (e) { return t.split(''); } }
  function fontStr(e, px) { return (e.bold ? '700 ' : '400 ') + px + 'px "' + (e.font || 'Sarabun') + '", "Noto Sans Thai", sans-serif'; }
  function wrapLines(x, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var line = ''; segs(para).forEach(function (sg) { var tryL = line + sg; if (line && x.measureText(tryL).width > maxW) { out.push(line); line = sg.replace(/^\s+/, ''); } else line = tryL; });
      out.push(line);
    });
    return out;
  }
  function drawText(x, e, text) {
    if (!text.trim()) return;
    var px = e.size, lines, lh;
    for (var k = 0; k < 60; k++) {
      x.font = fontStr(e, px);
      lines = e.fit === 'wrap' ? wrapLines(x, text, e.w) : String(text).split('\n');
      lh = px * 1.35;
      var mw = Math.max.apply(null, lines.map(function (l) { return x.measureText(l).width; }));
      if ((mw <= e.w && lines.length * lh <= e.h * 1.05) || px <= 10) break;
      px = Math.max(10, Math.floor(px * 0.93));
    }
    x.textAlign = e.align; x.textBaseline = 'middle'; x.fillStyle = e.color;
    var tx = e.align === 'left' ? e.x : e.align === 'right' ? e.x + e.w : e.x + e.w / 2, ty = e.y + e.h / 2 - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, i) {
      var yy = ty + i * lh;
      x.save();
      if (e.shadow) { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = px * 0.18; x.shadowOffsetY = px * 0.06; }
      if (e.stroke && e.sw) { x.lineJoin = 'round'; x.lineWidth = e.sw * 2; x.strokeStyle = e.stroke; x.strokeText(l, tx, yy); }
      x.fillText(l, tx, yy); x.restore();
    });
  }
  async function loadFonts(tpl) {
    if (!document.fonts) return;
    var L = {}; (tpl.els || []).forEach(function (e) { if (e.font) L[e.font] = 1; });
    await Promise.all(Object.keys(L).map(function (f) { return Promise.all([document.fonts.load('400 40px "' + f + '"'), document.fonts.load('700 40px "' + f + '"')]).catch(function () {}); }));
  }
  async function drawBg(x, tpl) {
    x.fillStyle = tpl.bgColor || '#6d28d9'; x.fillRect(0, 0, tpl.w, tpl.h);
    if (tpl.bg) { var b = await fileImg(tpl.bg); var d = boxFit(b.naturalWidth, b.naturalHeight, tpl.w, tpl.h, 'cover'); x.drawImage(b, (tpl.w - d.w) / 2, (tpl.h - d.h) / 2, d.w, d.h); }
  }
  async function drawImgEl(x, e) { if (!e.f) return; var im = await fileImg(e.f); var d = boxFit(im.naturalWidth, im.naturalHeight, e.w, e.h); x.drawImage(im, e.x + (e.w - d.w) / 2, e.y + (e.h - d.h) / 2, d.w, d.h); }
  async function render(tpl, x0, adj) {
    await loadFonts(tpl);
    var c = document.createElement('canvas'); c.width = tpl.w; c.height = tpl.h; var x = c.getContext('2d');
    await drawBg(x, tpl);
    var v = vars(x0), R = rec(x0), e0 = conf(x0) || {};
    for (var i = 0; i < (tpl.els || []).length; i++) {
      var e = tpl.els[i];
      if (e.type === 'text') drawText(x, e, fill(e.text, v));
      else if (e.type === 'image') await drawImgEl(x, e);
      else if (e.type === 'logo') { var lg = (G.D.logos || {})[uk(e0.university)]; if (lg) await drawImgEl(x, Object.assign({}, e, { f: lg.f })); }
      else if (e.type === 'photo') {
        var a = adj || (R.ban && R.ban.adj) || { s: 1, x: 0, y: 0 };
        if (R.cut) {
          var im = await fileImg(R.cut.f), ol = e.ol != null && e.ol > 0 ? e.ol : (R.cut.ol || 0), src = outlined(im, Math.round(ol * (im.naturalWidth / Math.max(1, e.w)) * 0.9), e.oc || '#fff');
          var d = boxFit(src.width, src.height, e.w, e.h); d.w *= a.s; d.h *= a.s;
          var px = e.x + (e.w - d.w) / 2 + a.x * e.w, py = (e.va === 'center' ? e.y + (e.h - d.h) / 2 : e.y + e.h - d.h) + a.y * e.h;
          x.drawImage(src, px, py, d.w, d.h);
        } else if (x0.photo) {
          var ph = await fileImg(x0.photo.fileId), dd = boxFit(ph.naturalWidth, ph.naturalHeight, e.w, e.h, 'cover'); dd.w *= a.s; dd.h *= a.s;
          x.save(); x.beginPath(); if (x.roundRect) x.roundRect(e.x, e.y, e.w, e.h, Math.min(e.w, e.h) * 0.06); else x.rect(e.x, e.y, e.w, e.h); x.clip();
          x.drawImage(ph, e.x + (e.w - dd.w) / 2 + a.x * e.w, e.y + (e.h - dd.h) / 2 + a.y * e.h, dd.w, dd.h); x.restore();
        }
      }
    }
    return c;
  }
  function gridCols(n, w, h) { var best = 1, bs = 0; for (var c = 1; c <= n; c++) { var r = Math.ceil(n / c), cw = w / c, ch = h / r, s = Math.min(cw, ch / 1.25); if (s > bs) { bs = s; best = c; } } return best; }
  async function renderGroup(tpl, title, list, fields) {
    await loadFonts(tpl);
    var c = document.createElement('canvas'); c.width = tpl.w; c.height = tpl.h; var x = c.getContext('2d');
    await drawBg(x, tpl);
    var gEl = (tpl.els || []).filter(function (e) { return e.type === 'grid'; })[0] || { x: tpl.w * 0.05, y: tpl.h * 0.28, w: tpl.w * 0.9, h: tpl.h * 0.66, card: true, tc: '#ffffff', ac: '#fde68a', font: 'Sarabun' };
    var gv = { 'กลุ่ม': title, 'ปีการศึกษา': G.o.year }; VARS.forEach(function (k) { if (gv[k] == null) gv[k] = ''; });
    for (var i = 0; i < (tpl.els || []).length; i++) {
      var e = tpl.els[i];
      if (e.type === 'text') drawText(x, e, fill(e.text, gv).replace(/^\s+|\s+$/g, ''));
      else if (e.type === 'image') await drawImgEl(x, e);
      else if (e.type === 'logo') { var lg = (G.D.logos || {})[uk(title)]; if (lg) await drawImgEl(x, Object.assign({}, e, { f: lg.f })); } // จัดกลุ่มตามมหาวิทยาลัย = ใส่โลโก้ของกลุ่ม
    }
    var n = list.length, cols = gridCols(n, gEl.w, gEl.h), rows = Math.ceil(n / cols), gap = Math.min(gEl.w, gEl.h) * 0.02, cw = (gEl.w - gap * (cols - 1)) / cols, ch = (gEl.h - gap * (rows - 1)) / rows;
    var fs = Math.max(11, Math.min(cw * 0.085, ch * 0.075)), ff = gEl.font || 'Sarabun';
    for (var k = 0; k < n; k++) {
      var s = list[k], col = k % cols, row = Math.floor(k / cols), lastN = n - row * cols, rowW = (row === rows - 1 && lastN < cols) ? lastN * cw + (lastN - 1) * gap : gEl.w;
      var cx = gEl.x + (gEl.w - rowW) / 2 + col * (cw + gap), cy = gEl.y + row * (ch + gap);
      if (gEl.card !== false) { x.save(); x.fillStyle = 'rgba(255,255,255,.14)'; x.strokeStyle = 'rgba(255,255,255,.32)'; x.lineWidth = Math.max(1, cw * 0.006); x.beginPath(); if (x.roundRect) x.roundRect(cx, cy, cw, ch, cw * 0.07); else x.rect(cx, cy, cw, ch); x.fill(); x.stroke(); x.restore(); }
      var lines = fields.map(function (f) { var v = vars(s); return f === 'name' ? v['ชื่อ'] : f === 'room' ? v['ห้อง'] : f === 'fac' ? v['คณะ'] : f === 'maj' ? v['สาขา'] : f === 'round' ? v['รอบ'] : f === 'uni' ? v['มหาวิทยาลัย'] : ''; }).filter(Boolean);
      var textH = lines.length * fs * 1.3 + fs * 0.6, d = Math.max(20, Math.min(cw * 0.66, ch - textH - ch * 0.08)), px = cx + (cw - d) / 2, py = cy + ch * 0.05;
      x.save(); x.beginPath(); x.arc(px + d / 2, py + d / 2, d / 2, 0, Math.PI * 2); x.closePath(); x.fillStyle = 'rgba(255,255,255,.25)'; x.fill(); x.clip();
      try { var R = rec(s), im = R.cut ? await fileImg(R.cut.f) : s.photo ? await fileImg(s.photo.fileId) : null; if (im) { var q = boxFit(im.naturalWidth, im.naturalHeight, d, d, 'cover'); x.drawImage(im, px + (d - q.w) / 2, R.cut ? py + d - q.h * 0.98 : py + (d - q.h) / 2, q.w, q.h); } } catch (er) { /* ข้าม */ }
      x.restore(); x.save(); x.lineWidth = Math.max(2, d * 0.035); x.strokeStyle = gEl.ac || '#fde68a'; x.beginPath(); x.arc(px + d / 2, py + d / 2, d / 2, 0, Math.PI * 2); x.stroke(); x.restore();
      lines.forEach(function (l, li) { var e2 = { x: cx + cw * 0.04, y: py + d + fs * 0.35 + li * fs * 1.3, w: cw * 0.92, h: fs * 1.25, size: li === 0 ? fs : fs * 0.86, bold: li === 0 || li === lines.length - 1, color: li === lines.length - 1 && lines.length > 2 ? (gEl.ac || '#fde68a') : (gEl.tc || '#fff'), align: 'center', font: ff, fit: 'shrink' }; drawText(x, e2, l); });
    }
    return c;
  }

  // ---------- โอเวอร์เลย์เต็มจอ ----------
  function overlay(title, actions) {
    var o = document.createElement('div'); o.className = 'gs-ov';
    o.innerHTML = '<div class="gs-bar"><b>' + title + '</b><span class="gs-sp"></span>' + (actions || '') + '<button type="button" class="gs-x" data-gs-close aria-label="ปิด">' + ic('fa-xmark') + '</button></div><div class="gs-body"></div>';
    document.body.appendChild(o); document.body.style.overflow = 'hidden';
    o.close = function () { o.remove(); if (!document.querySelector('.gs-ov')) document.body.style.overflow = ''; };
    o.querySelector('[data-gs-close]').onclick = function () { if (o.onBeforeClose && !o.onBeforeClose()) return; o.close(); };
    return o;
  }

  // ---------- หน้าหลักสตูดิโอ ----------
  async function mount(host, o) {
    G.host = host; G.o = o;
    host.innerHTML = '<div class="loading">กำลังโหลดสตูดิโอ...</div>';
    try { G.D = await apiCall('gsBoot', { year: o.year }); } catch (e) { host.innerHTML = '<div class="card"><div class="error-box">' + esc(e.message) + '</div></div>'; return; }
    home();
  }
  function stOf(x) { var R = rec(x); if (G.o.consentOn && !x.consent) return 'noc'; if (R.ban) return 'ban'; if (R.cut) return 'cut'; if (!x.photo) return 'nop'; if (!conf(x)) return 'noe'; return 'none'; }
  function home() {
    var L = G.o.list.filter(function (x) { return (x.entries || []).length || x.photo; });
    var unis = {}; L.forEach(function (x) { var e = conf(x); if (e && e.university) unis[uk(e.university)] = e.university; });
    var noLogo = Object.keys(unis).filter(function (k) { return !(G.D.logos || {})[k]; }).length;
    var nReady = L.filter(ready).length, nBan = L.filter(function (x) { return rec(x).ban; }).length, nCut = L.filter(function (x) { return rec(x).cut && !rec(x).ban; }).length;
    var F = { all: 'ทั้งหมด', ban: 'มีป้ายแล้ว', none: 'ยังไม่มีป้าย', cut: 'ตัดพื้นหลังแล้ว' };
    var rows = L.filter(function (x) { var s = stOf(x); return G.f === 'all' || (G.f === 'ban' ? s === 'ban' : G.f === 'cut' ? s === 'cut' : s !== 'ban'); });
    var TAG = { ban: ['ok', ic('fa-award') + ' มีป้ายแล้ว'], cut: ['b', ic('fa-scissors') + ' ตัดพื้นหลังแล้ว'], none: ['o', 'ยังไม่มีป้าย'], nop: ['w', 'ยังไม่มีรูป'], noe: ['w', 'ยังไม่ยืนยันสิทธิ์'], noc: ['w', 'ยังไม่ยินยอมเผยแพร่'] };
    G.host.innerHTML = '<div class="gs-kpi"><div><b>' + nReady + '</b><span>พร้อมทำป้าย</span></div><div><b class="ok">' + nBan + '</b><span>มีป้ายแล้ว</span></div><div><b class="bl">' + nCut + '</b><span>ตัดพื้นหลังแล้ว รอสร้าง</span></div><div><b class="wn">' + noLogo + '</b><span>ยังไม่มีโลโก้มหาวิทยาลัย</span></div></div>' +
      '<div class="gs-tb"><div class="gs-chips">' + Object.keys(F).map(function (k) { return '<button type="button" data-gs-f="' + k + '" class="' + (G.f === k ? 'on' : '') + '">' + F[k] + '</button>'; }).join('') + '</div><span class="gs-sp"></span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-gs-tpls>' + ic('fa-swatchbook') + ' เทมเพลต (' + G.D.tpls.length + ')</button><button type="button" class="btn btn-secondary btn-sm" data-gs-logos>' + ic('fa-building-columns') + ' คลังโลโก้</button><button type="button" class="btn btn-secondary btn-sm" data-gs-group>' + ic('fa-layer-group') + ' ทำแบบรวมกลุ่ม</button><button type="button" class="btn btn-primary btn-sm" data-gs-batch>' + ic('fa-wand-magic-sparkles') + ' สร้างป้ายที่ยังไม่มีทั้งหมด</button><button type="button" class="btn btn-primary btn-sm" data-gs-zip' + (nBan ? '' : ' disabled') + '>' + ic('fa-file-zipper') + ' ดาวน์โหลดป้ายทั้งหมด</button></div>' +
      (rows.length ? '<div class="card gs-tw"><table class="gs-tbl"><thead><tr><th>นักเรียน</th><th>ศึกษาต่อ</th><th>สถานะป้าย</th><th></th></tr></thead><tbody>' + rows.map(function (x) {
        var s = stOf(x), R = rec(x), e = conf(x) || (x.entries || [])[0] || {}, can = s !== 'noc', t = TAG[s];
        var act = !can ? '<span class="gd-mut">สร้าง/อัปไม่ได้</span>' : R.ban ? '<button type="button" class="btn btn-ghost btn-sm" data-gs-view="' + esc(x.id) + '">' + ic('fa-eye') + ' ดู</button><button type="button" class="btn btn-ghost btn-sm" data-gs-dl="' + esc(x.id) + '" title="ดาวน์โหลด">' + ic('fa-download') + '</button><button type="button" class="btn btn-ghost btn-sm" data-gs-make="' + esc(x.id) + '">' + ic('fa-rotate') + ' ทำใหม่</button>' :
          (x.photo ? '<button type="button" class="btn btn-ghost btn-sm" data-gs-cut="' + esc(x.id) + '">' + ic('fa-scissors') + ' ' + (R.cut ? 'แก้รูปตัด' : 'ตัดพื้นหลัง') + '</button>' : '') + (conf(x) ? '<button type="button" class="btn btn-primary btn-sm" data-gs-make="' + esc(x.id) + '">' + ic('fa-wand-magic-sparkles') + ' สร้างป้าย</button>' : '') + '<button type="button" class="btn btn-ghost btn-sm" data-gs-up="' + esc(x.id) + '">' + ic('fa-upload') + ' อัปป้ายที่ทำแล้ว</button>';
        return '<tr><td><div class="gs-st">' + (x.photo ? '<img src="' + esc(x.photo.src) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="gs-av">' + ic('fa-user') + '</span>') + '<div><b>' + esc(x.name) + '</b><small>' + esc(x.room) + (x.no ? ' · เลขที่ ' + esc(x.no) : '') + '</small></div></div></td><td>' + (e.university ? esc(e.university) + '<small class="gd-mut" style="display:block">' + esc([e.faculty, e.major].filter(Boolean).join(' · ')) + '</small>' : '<span class="gd-mut">–</span>') + '</td>' +
          '<td><span class="gs-tag ' + t[0] + '">' + t[1] + '</span>' + (R.ban ? '<small class="gd-mut" style="display:block">' + (R.ban.src === 'upload' ? 'อัปไฟล์เอง' : 'สร้างในสตูดิโอ') + ' · ' + esc(String(R.ban.at || '').slice(0, 10)) + '</small>' : '') + '</td><td class="gs-act">' + act + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="card gd-mut" style="text-align:center;padding:30px">ยังไม่มีนักเรียนในตัวกรองนี้</div>');
  }
  function byId(id) { return G.o.list.filter(function (x) { return x.id === id; })[0]; }
  function hostClick(e) {
    var t = e.target.closest('button'); if (!t || !G.host.contains(t)) return;
    var a = function (k) { return t.getAttribute(k); };
    if (a('data-gs-f')) { G.f = a('data-gs-f'); home(); }
    else if (t.hasAttribute('data-gs-tpls')) tplList();
    else if (t.hasAttribute('data-gs-logos')) logos();
    else if (t.hasAttribute('data-gs-group')) groupMode();
    else if (t.hasAttribute('data-gs-batch')) batch();
    else if (t.hasAttribute('data-gs-zip')) zipAll();
    else if (a('data-gs-cut')) cutter(byId(a('data-gs-cut')));
    else if (a('data-gs-make')) make(byId(a('data-gs-make')));
    else if (a('data-gs-up')) upBanner(byId(a('data-gs-up')));
    else if (a('data-gs-view')) view(byId(a('data-gs-view')));
    else if (a('data-gs-dl')) dlOne(byId(a('data-gs-dl')));
  }
  document.addEventListener('click', function (e) { if (G.host && G.host.isConnected) hostClick(e); });

  // ---------- ตัดพื้นหลัง ----------
  var SES = null;
  async function ortSession(note) {
    if (SES) return SES;
    if (!window.ort) { note('กำลังโหลดตัวประมวลผล AI…'); await loadScriptOnce(ORT + 'ort.min.js'); }
    if (!window.ort) throw new Error('โหลดตัวประมวลผล AI ไม่สำเร็จ — ตรวจอินเทอร์เน็ต');
    ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
    var bufs = [], cache = null; try { cache = await caches.open('gs-model-v2'); } catch (e) { cache = null; }
    for (var i = 0; i < MODEL.length; i++) {
      note('กำลังโหลดโมเดลตัดพื้นหลัง ' + (i + 1) + '/' + MODEL.length + ' (ครั้งแรกประมาณ 44 MB · ครั้งต่อไปเครื่องจำไว้)');
      var r = cache ? await cache.match(MODEL[i]) : null;
      if (!r) { r = await fetch(MODEL[i]); if (!r.ok) throw new Error('โหลดโมเดลไม่สำเร็จ (HTTP ' + r.status + ')'); if (cache) { try { await cache.put(MODEL[i], r.clone()); } catch (e) { /* ที่เก็บเต็ม */ } } }
      bufs.push(new Uint8Array(await r.arrayBuffer()));
    }
    var n = bufs.reduce(function (s, b) { return s + b.length; }, 0), all = new Uint8Array(n), off = 0; bufs.forEach(function (b) { all.set(b, off); off += b.length; });
    note('กำลังเตรียมโมเดล…');
    SES = await ort.InferenceSession.create(all.buffer, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    return SES;
  }
  async function predictMask(img, W, H, note) {
    var s = await ortSession(note); note('กำลังตัดพื้นหลัง…');
    var S = 320, c = document.createElement('canvas'); c.width = S; c.height = S; var x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S);
    var p = x.getImageData(0, 0, S, S).data, mx = 1e-6, i;
    for (i = 0; i < p.length; i += 4) mx = Math.max(mx, p[i], p[i + 1], p[i + 2]);
    var M = [0.485, 0.456, 0.406], SD = [0.229, 0.224, 0.225], data = new Float32Array(3 * S * S);
    for (i = 0; i < S * S; i++) for (var ch = 0; ch < 3; ch++) data[ch * S * S + i] = (p[i * 4 + ch] / mx - M[ch]) / SD[ch];
    var out = await s.run((function () { var f = {}; f[s.inputNames[0]] = new ort.Tensor('float32', data, [1, 3, S, S]); return f; })());
    var o = out[s.outputNames[0]].data, lo = Infinity, hi = -Infinity;
    for (i = 0; i < S * S; i++) { if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i]; }
    var m = x.createImageData(S, S);
    for (i = 0; i < S * S; i++) { var v = (o[i] - lo) / (hi - lo + 1e-8); m.data[i * 4] = m.data[i * 4 + 1] = m.data[i * 4 + 2] = 255; m.data[i * 4 + 3] = Math.round(v * 255); }
    x.clearRect(0, 0, S, S); x.putImageData(m, 0, 0);
    var mc = document.createElement('canvas'); mc.width = W; mc.height = H; var mx2 = mc.getContext('2d'); mx2.imageSmoothingQuality = 'high'; mx2.drawImage(c, 0, 0, W, H);
    return mc;
  }
  async function cutter(x) {
    if (!x || !x.photo) return;
    var R = rec(x), ov = overlay(ic('fa-scissors') + ' ตัดพื้นหลังรูป · ' + esc(x.name) + ' ' + esc(x.room));
    var B = ov.querySelector('.gs-body'); B.innerHTML = '<div class="loading">กำลังโหลดรูป...</div>';
    var src; try { src = await fileImg(x.photo.fileId); } catch (e) { B.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; return; }
    var sc = Math.min(1, 1600 / Math.max(src.naturalWidth, src.naturalHeight)), W = Math.round(src.naturalWidth * sc), H = Math.round(src.naturalHeight * sc);
    var PH = document.createElement('canvas'); PH.width = W; PH.height = H; PH.getContext('2d').drawImage(src, 0, 0, W, H);
    var MC = document.createElement('canvas'); MC.width = W; MC.height = H; var mxx = MC.getContext('2d'); mxx.fillStyle = '#fff'; mxx.fillRect(0, 0, W, H);
    var S = { tool: 'erase', size: 40, feather: 1, ol: R.cut ? R.cut.ol || 0 : 14, undo: [], ai: false };
    B.innerHTML = '<div class="gs-cut"><div class="gs-cv"><div class="gs-cl">รูปเดิม (เก็บไว้ ไม่หาย)</div><img class="gs-orig" alt=""></div><div class="gs-cv"><div class="gs-cl">หลังตัดพื้นหลัง · ลากแปรงเพื่อแก้</div><div class="gs-chk"><canvas id="gsCv"></canvas></div></div>' +
      '<div class="gs-side"><button type="button" class="btn btn-primary" id="gsAi">' + ic('fa-wand-magic-sparkles') + ' ลบพื้นหลังอัตโนมัติ</button><div id="gsNote" class="gd-mut" style="font-size:.85rem;min-height:1.2em"></div>' +
      '<b>แก้ด้วยแปรง</b><div class="gs-tools"><button type="button" data-tool="erase" class="on">' + ic('fa-eraser') + ' ลบส่วนที่เกิน</button><button type="button" data-tool="restore">' + ic('fa-paintbrush') + ' คืนส่วนที่หาย</button></div>' +
      '<label>ขนาดแปรง <input type="range" id="gsSz" min="6" max="160" value="40"></label><label>ความนุ่มของขอบ <input type="range" id="gsFt" min="0" max="8" value="1"></label>' +
      '<label class="gs-ck"><input type="checkbox" id="gsOlOn"' + (S.ol ? ' checked' : '') + '> ขอบขาวแบบสติกเกอร์</label><label>ความหนาขอบ <input type="range" id="gsOl" min="2" max="60" value="' + (S.ol || 14) + '"></label>' +
      '<div class="gs-tools"><button type="button" id="gsUndo">' + ic('fa-rotate-left') + ' ย้อน</button><button type="button" id="gsReset">' + ic('fa-arrows-rotate') + ' เริ่มใหม่</button></div><span class="gs-sp"></span>' +
      '<button type="button" class="btn btn-success" id="gsSave">' + ic('fa-check') + ' บันทึกรูปตัดพื้นหลัง</button></div></div>';
    B.querySelector('.gs-orig').src = PH.toDataURL('image/jpeg', 0.85);
    var cv = B.querySelector('#gsCv'), cx = cv.getContext('2d'), note = function (m) { B.querySelector('#gsNote').textContent = m || ''; };
    function fitCv() { var box = cv.parentNode, s = Math.min((box.clientWidth || 400) / W, (window.innerHeight - 190) / H, 1); cv.style.width = Math.round(W * s) + 'px'; cv.style.height = Math.round(H * s) + 'px'; }
    cv.width = W; cv.height = H; fitCv();
    function composite(withOl) {
      var c = document.createElement('canvas'); c.width = W; c.height = H; var x2 = c.getContext('2d');
      x2.drawImage(PH, 0, 0); x2.globalCompositeOperation = 'destination-in'; if (S.feather) x2.filter = 'blur(' + S.feather + 'px)'; x2.drawImage(MC, 0, 0); x2.filter = 'none';
      if (!withOl) return c;
      var t = B.querySelector('#gsOlOn').checked ? +B.querySelector('#gsOl').value : 0; if (!t) return c;
      var s2 = document.createElement('canvas'); s2.width = W; s2.height = H; var sx = s2.getContext('2d'); sx.drawImage(c, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#fff'; sx.fillRect(0, 0, W, H);
      var o2 = document.createElement('canvas'); o2.width = W; o2.height = H; var ox = o2.getContext('2d');
      for (var a = 0; a < 20; a++) { var r = a / 20 * Math.PI * 2; ox.drawImage(s2, Math.cos(r) * t, Math.sin(r) * t); }
      ox.drawImage(c, 0, 0); return o2;
    }
    function paint() { cx.clearRect(0, 0, W, H); cx.drawImage(composite(true), 0, 0); }
    if (R.cut) { try { var old = await fileImg(R.cut.f); mxx.clearRect(0, 0, W, H); mxx.drawImage(old, 0, 0, W, H); S.ai = true; note('โหลดรูปที่ตัดไว้แล้ว · แก้ต่อได้'); } catch (e) { /* เริ่มใหม่ */ } }
    paint();
    B.querySelector('#gsAi').onclick = async function () {
      var b = this; b.disabled = true;
      try { var m = await predictMask(PH, W, H, note); S.undo.push(mxx.getImageData(0, 0, W, H)); mxx.clearRect(0, 0, W, H); mxx.drawImage(m, 0, 0); S.ai = true; paint(); note('ตัดเสร็จแล้ว · ใช้แปรงเก็บรายละเอียดได้'); }
      catch (e) { note(''); showToast('ตัดพื้นหลังอัตโนมัติไม่สำเร็จ: ' + e.message + ' — ใช้แปรงลบเองได้', true); }
      b.disabled = false;
    };
    B.querySelectorAll('[data-tool]').forEach(function (b) { b.onclick = function () { S.tool = b.getAttribute('data-tool'); B.querySelectorAll('[data-tool]').forEach(function (z) { z.classList.toggle('on', z === b); }); }; });
    B.querySelector('#gsSz').oninput = function () { S.size = +this.value; };
    B.querySelector('#gsFt').oninput = function () { S.feather = +this.value; paint(); };
    B.querySelector('#gsOl').oninput = paint; B.querySelector('#gsOlOn').onchange = paint;
    B.querySelector('#gsUndo').onclick = function () { var u = S.undo.pop(); if (u) { mxx.putImageData(u, 0, 0); paint(); } };
    B.querySelector('#gsReset').onclick = function () { S.undo.push(mxx.getImageData(0, 0, W, H)); mxx.globalCompositeOperation = 'source-over'; mxx.fillStyle = '#fff'; mxx.fillRect(0, 0, W, H); paint(); };
    var down = false, lastP = null, raf = 0;
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, k: W / r.width }; }
    function dab(p) {
      var rad = S.size * p.k / 2, g = mxx.createRadialGradient(p.x, p.y, rad * 0.55, p.x, p.y, rad);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      mxx.globalCompositeOperation = S.tool === 'erase' ? 'destination-out' : 'source-over'; mxx.fillStyle = g; mxx.beginPath(); mxx.arc(p.x, p.y, rad, 0, Math.PI * 2); mxx.fill(); mxx.globalCompositeOperation = 'source-over';
    }
    function stroke(p) { if (lastP) { var d = Math.hypot(p.x - lastP.x, p.y - lastP.y), st = Math.max(1, S.size * p.k / 6), n = Math.ceil(d / st); for (var i = 1; i <= n; i++) dab({ x: lastP.x + (p.x - lastP.x) * i / n, y: lastP.y + (p.y - lastP.y) * i / n, k: p.k }); } else dab(p); lastP = p; if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(); }); }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); cv.setPointerCapture(e.pointerId); down = true; lastP = null; S.undo.push(mxx.getImageData(0, 0, W, H)); if (S.undo.length > 10) S.undo.shift(); stroke(pos(e)); });
    cv.addEventListener('pointermove', function (e) { if (down) stroke(pos(e)); });
    cv.addEventListener('pointerup', function () { down = false; lastP = null; });
    cv.style.touchAction = 'none';
    window.addEventListener('resize', fitCv);
    B.querySelector('#gsSave').onclick = async function () {
      var c = composite(false), d = c.getContext('2d').getImageData(0, 0, W, H).data, x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (var yy = 0; yy < H; yy += 2) for (var xx = 0; xx < W; xx += 2) if (d[(yy * W + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      if (x1 <= x0 || y1 <= y0) { showToast('ยังไม่มีส่วนของรูปเหลืออยู่', true); return; }
      var pad = 4; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
      var out = document.createElement('canvas'); out.width = x1 - x0; out.height = y1 - y0; out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
      var ol = B.querySelector('#gsOlOn').checked ? +B.querySelector('#gsOl').value : 0;
      var r = await upload('cut', await canvasBlob(out, 'image/png'), { sid: x.id, ol: ol }, 'รูปตัด ' + x.name);
      if (r) { window.removeEventListener('resize', fitCv); ov.close(); home(); showToast('บันทึกรูปตัดพื้นหลังแล้ว'); }
    };
  }

  // ---------- เทมเพลต ----------
  function newTpl() { return { id: '', name: 'เทมเพลตใหม่', size: 'pt', w: 1080, h: 1350, bg: '', bgColor: '#6d28d9', els: [
    { id: 't1', type: 'text', x: 90, y: 70, w: 900, h: 140, text: 'ขอแสดงความยินดี', font: 'Kanit', size: 96, color: '#fde68a', align: 'center', bold: true, shadow: true, stroke: '', sw: 0, fit: 'shrink' },
    { id: 'p1', type: 'photo', x: 290, y: 240, w: 500, h: 560, ol: 0, oc: '#ffffff', va: 'bottom' },
    { id: 't2', type: 'text', x: 90, y: 830, w: 900, h: 90, text: '{ชื่อ}', font: 'Kanit', size: 64, color: '#ffffff', align: 'center', bold: true, shadow: false, stroke: '', sw: 0, fit: 'shrink' },
    { id: 'l1', type: 'logo', x: 470, y: 940, w: 140, h: 140 },
    { id: 't3', type: 'text', x: 90, y: 1095, w: 900, h: 170, text: '{คณะ} {สาขา}\n{มหาวิทยาลัย}', font: 'Sarabun', size: 46, color: '#ffffff', align: 'center', bold: true, shadow: false, stroke: '', sw: 0, fit: 'shrink' }] }; }
  async function tplList(pick) {
    var ov = overlay(ic('fa-swatchbook') + (pick ? ' เลือกเทมเพลต' : ' เทมเพลตป้ายแสดงความยินดี'), '<button type="button" class="btn btn-primary btn-sm" data-new>' + ic('fa-plus') + ' สร้างเทมเพลต</button>');
    var B = ov.querySelector('.gs-body');
    return new Promise(function (resolve) {
      function draw() {
        var L = G.D.tpls.filter(function (t) { return !pick || (pick === 'group' ? t.group : !t.group); });
        B.innerHTML = L.length ? '<div class="gs-tpls">' + L.map(function (t) { return '<div class="gs-tc" data-id="' + esc(t.id) + '"><div class="gs-th" style="aspect-ratio:' + t.w + '/' + t.h + ';background:' + esc(t.bgColor) + '"><canvas data-thumb="' + esc(t.id) + '"></canvas></div><b>' + esc(t.name) + '</b><small>' + esc(SZN[t.size] || '') + (t.group ? ' · รวมกลุ่ม' : '') + '</small><div class="gs-tca">' + (pick ? '<button type="button" class="btn btn-primary btn-sm" data-use="' + esc(t.id) + '">' + ic('fa-check') + ' ใช้แบบนี้</button>' : '') + '<button type="button" class="btn btn-ghost btn-sm" data-edit="' + esc(t.id) + '">' + ic('fa-pen') + ' แก้</button><button type="button" class="btn btn-ghost btn-sm" data-del="' + esc(t.id) + '" title="ลบ">' + ic('fa-trash') + '</button></div></div>'; }).join('') + '</div>' :
          '<div class="card" style="text-align:center;padding:36px"><p>ยังไม่มีเทมเพลต</p><p class="gd-mut">ออกแบบพื้นหลังใน Canva แล้วเว้นที่ว่างไว้สำหรับรูป ชื่อ และมหาวิทยาลัย จากนั้นกด "สร้างเทมเพลต"</p></div>';
        B.querySelectorAll('[data-thumb]').forEach(async function (cvs) { var t = G.D.tpls.filter(function (z) { return z.id === cvs.getAttribute('data-thumb'); })[0]; try { var sx = (G.o.list.filter(ready)[0]) || { name: 'ชื่อ นามสกุล', room: 'ม.6/1', entries: [] }; var c = t.group ? await renderGroup(t, 'มหาวิทยาลัยตัวอย่าง', G.o.list.filter(ready).slice(0, 6), ['name', 'room', 'fac']) : await render(t, sx); cvs.width = 360; cvs.height = Math.round(360 * t.h / t.w); cvs.getContext('2d').drawImage(c, 0, 0, cvs.width, cvs.height); } catch (e) { /* ข้าม */ } });
      }
      draw();
      ov.querySelector('[data-new]').onclick = function () { editor(newTpl(), function () { draw(); }); };
      B.onclick = async function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.getAttribute('data-use')) { var tp = G.D.tpls.filter(function (z) { return z.id === t.getAttribute('data-use'); })[0]; ov.close(); resolve(tp); }
        else if (t.getAttribute('data-edit')) editor(JSON.parse(JSON.stringify(G.D.tpls.filter(function (z) { return z.id === t.getAttribute('data-edit'); })[0])), function () { draw(); });
        else if (t.getAttribute('data-del')) { if (!(await askConfirm('ลบเทมเพลตนี้? ป้ายที่สร้างไว้แล้วไม่หาย', 'ลบเทมเพลต'))) return; try { var r = await apiCall('gsTplDelete', { id: t.getAttribute('data-del') }); G.D.tpls = r.tpls; draw(); home(); } catch (er) { showToast(er.message, true); } }
      };
      ov.onBeforeClose = function () { resolve(null); return true; };
    });
  }
  function editor(T, done) {
    var ov = overlay(ic('fa-pen-ruler') + ' แก้เทมเพลต', '<button type="button" class="btn btn-secondary btn-sm" data-prev>' + ic('fa-eye') + ' ดูตัวอย่างกับนักเรียนจริง</button><button type="button" class="btn btn-success btn-sm" data-save>' + ic('fa-check') + ' บันทึกเทมเพลต</button>');
    var B = ov.querySelector('.gs-body'), sel = null, bgUrl = '';
    B.innerHTML = '<div class="gs-ed"><div class="gs-lp"></div><div class="gs-stage"><div class="gs-paper"></div><p class="gd-mut" style="font-size:.82rem;margin:8px 0 0">ลากช่องเพื่อย้าย · ลากมุมขวาล่างเพื่อย่อ/ขยาย · ลูกศรบนแป้นพิมพ์ = ขยับทีละนิด · ข้อความยาวเกินช่องจะย่อให้พอดีเอง</p></div><div class="gs-rp"></div></div>';
    var LP = B.querySelector('.gs-lp'), RP = B.querySelector('.gs-rp'), PA = B.querySelector('.gs-paper'), K = 1;
    async function loadBg() { bgUrl = ''; if (T.bg) { try { bgUrl = (await fileImg(T.bg)).src; } catch (e) { bgUrl = ''; } } stage(); }
    function left() {
      LP.innerHTML = '<label>ชื่อเทมเพลต<input type="text" id="gsTn" maxlength="80" value="' + esc(T.name) + '"></label><b>ขนาด</b><div class="gs-chips v">' + Object.keys(SZN).map(function (k) { return '<button type="button" data-sz="' + k + '" class="' + (T.size === k ? 'on' : '') + '">' + SZN[k] + '</button>'; }).join('') + '</div>' +
        '<b>พื้นหลัง</b><div class="gs-row"><button type="button" class="btn btn-secondary btn-sm" data-bg>' + ic('fa-upload') + ' ' + (T.bg ? 'เปลี่ยนภาพ' : 'อัปภาพจาก Canva') + '</button>' + (T.bg ? '<button type="button" class="btn btn-ghost btn-sm" data-bgx>' + ic('fa-xmark') + '</button>' : '') + '<input type="color" id="gsBc" value="' + esc(T.bgColor) + '" title="สีพื้น"></div>' +
        '<label class="gs-ck"><input type="checkbox" id="gsGr"' + (T.group ? ' checked' : '') + '> ใช้สำหรับแบบรวมกลุ่ม</label>' +
        '<b>เพิ่มช่อง</b><div class="gs-adds"><button type="button" data-add="photo">' + ic('fa-user') + ' รูปนักเรียน</button><button type="button" data-add="logo">' + ic('fa-building-columns') + ' โลโก้มหาวิทยาลัย</button><button type="button" data-add="text">' + ic('fa-font') + ' ข้อความ / ตัวแปร</button><button type="button" data-add="image">' + ic('fa-image') + ' รูปเพิ่มเติม</button>' + (T.group ? '<button type="button" data-add="grid">' + ic('fa-table-cells') + ' ตารางรวมกลุ่ม</button>' : '') + '</div>' +
        '<b>ช่องในเทมเพลต</b><div class="gs-els">' + T.els.map(function (e, i) { return '<button type="button" data-pick="' + i + '" class="' + (sel === i ? 'on' : '') + '">' + ic({ photo: 'fa-user', logo: 'fa-building-columns', text: 'fa-font', image: 'fa-image', grid: 'fa-table-cells' }[e.type]) + ' ' + esc(e.type === 'text' ? (e.text || '').split('\n')[0].slice(0, 26) || 'ข้อความ' : { photo: 'รูปนักเรียน', logo: 'โลโก้มหาวิทยาลัย', image: 'รูปเพิ่มเติม', grid: 'ตารางรวมกลุ่ม' }[e.type]) + '</button>'; }).join('') + '</div>';
    }
    function right() {
      var e = T.els[sel]; if (!e) { RP.innerHTML = '<p class="gd-mut">เลือกช่องเพื่อตั้งค่า</p><p class="gd-mut" style="font-size:.85rem">ตัวแปรที่ใช้ในข้อความได้:<br>' + VARS.map(function (v) { return '{' + v + '}'; }).join(' ') + '</p>'; return; }
      var h = '<b>' + ({ photo: 'รูปนักเรียน', logo: 'โลโก้มหาวิทยาลัย', text: 'ข้อความ', image: 'รูปเพิ่มเติม', grid: 'ตารางรวมกลุ่ม' }[e.type]) + '</b>';
      if (e.type === 'text') h += '<label>ข้อความ<textarea id="pT" rows="3">' + esc(e.text) + '</textarea></label><div class="gs-vars">' + VARS.map(function (v) { return '<button type="button" data-var="' + v + '">{' + v + '}</button>'; }).join('') + '</div>' +
        '<label>ฟอนต์<select id="pF">' + FONTS.map(function (f) { return '<option' + (e.font === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></label><div class="gs-2"><label>ขนาด<input type="number" id="pS" min="8" max="600" value="' + e.size + '"></label><label>สี<input type="color" id="pC" value="' + esc(e.color) + '"></label></div>' +
        '<div class="gs-chips">' + [['left', 'fa-align-left'], ['center', 'fa-align-center'], ['right', 'fa-align-right']].map(function (a) { return '<button type="button" data-al="' + a[0] + '" class="' + (e.align === a[0] ? 'on' : '') + '">' + ic(a[1]) + '</button>'; }).join('') + '<button type="button" data-tg="bold" class="' + (e.bold ? 'on' : '') + '">ตัวหนา</button><button type="button" data-tg="shadow" class="' + (e.shadow ? 'on' : '') + '">เงา</button></div>' +
        '<div class="gs-2"><label>ขอบตัวอักษร<input type="color" id="pK" value="' + esc(e.stroke || '#ffffff') + '"></label><label>หนา<input type="number" id="pW" min="0" max="40" value="' + (e.sw || 0) + '"></label></div>' +
        '<b style="font-size:.85rem">ถ้าข้อความยาวเกิน</b><div class="gs-chips"><button type="button" data-fit="shrink" class="' + (e.fit !== 'wrap' ? 'on' : '') + '">ย่อให้พอดี</button><button type="button" data-fit="wrap" class="' + (e.fit === 'wrap' ? 'on' : '') + '">ขึ้นบรรทัดใหม่</button></div>';
      if (e.type === 'photo') h += '<p class="gd-mut" style="font-size:.85rem">ใช้รูปตัดพื้นหลังของนักเรียน · ถ้ายังไม่ตัด ใช้รูปเดิมแบบครอบตัด</p><label>ขอบสติกเกอร์ (0 = ตามที่ตั้งตอนตัด)<input type="number" id="pO" min="0" max="80" value="' + (e.ol || 0) + '"></label><label>สีขอบ<input type="color" id="pOc" value="' + esc(e.oc || '#ffffff') + '"></label><div class="gs-chips"><button type="button" data-va="bottom" class="' + (e.va !== 'center' ? 'on' : '') + '">ชิดล่าง</button><button type="button" data-va="center" class="' + (e.va === 'center' ? 'on' : '') + '">กึ่งกลาง</button></div>';
      if (e.type === 'logo') h += '<p class="gd-mut" style="font-size:.85rem">ใส่โลโก้ของมหาวิทยาลัยที่นักเรียนยืนยันสิทธิ์ให้อัตโนมัติ (จากคลังโลโก้) · ไม่มีโลโก้ = เว้นว่าง</p>';
      if (e.type === 'image') h += '<button type="button" class="btn btn-secondary btn-sm" data-img>' + ic('fa-upload') + ' ' + (e.f ? 'เปลี่ยนรูป' : 'อัปรูป') + '</button>';
      if (e.type === 'grid') h += '<p class="gd-mut" style="font-size:.85rem">พื้นที่วางรูปนักเรียนแบบรวมกลุ่ม · ใช้ {กลุ่ม} ในข้อความเป็นชื่อกลุ่ม</p><label class="gs-ck"><input type="checkbox" id="pGc"' + (e.card !== false ? ' checked' : '') + '> กรอบการ์ดโปร่ง</label><div class="gs-2"><label>สีตัวอักษร<input type="color" id="pGt" value="' + esc(e.tc || '#ffffff') + '"></label><label>สีเน้น<input type="color" id="pGa" value="' + esc(e.ac || '#fde68a') + '"></label></div><label>ฟอนต์<select id="pGf">' + FONTS.map(function (f) { return '<option' + (e.font === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></label>';
      h += '<div class="gs-row" style="margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" data-up>' + ic('fa-arrow-up') + ' หน้าสุด</button><button type="button" class="btn btn-ghost btn-sm" data-dn>' + ic('fa-arrow-down') + ' หลังสุด</button><button type="button" class="btn btn-ghost btn-sm" data-rm style="color:#dc2626">' + ic('fa-trash') + ' ลบช่อง</button></div>';
      RP.innerHTML = h;
    }
    function stage() {
      var st = B.querySelector('.gs-stage'), aw = st.clientWidth - 24, ah = window.innerHeight - 150; K = Math.min(aw / T.w, ah / T.h);
      PA.style.width = Math.round(T.w * K) + 'px'; PA.style.height = Math.round(T.h * K) + 'px'; PA.style.background = (bgUrl ? 'url("' + bgUrl + '") center/cover no-repeat, ' : '') + T.bgColor;
      PA.innerHTML = T.els.map(function (e, i) {
        var inner = e.type === 'text' ? '<span style="font-family:\'' + esc(e.font) + '\';font-size:' + Math.max(6, e.size * K) + 'px;color:' + esc(e.color) + ';font-weight:' + (e.bold ? 700 : 400) + ';text-align:' + e.align + '">' + esc(e.text).replace(/\n/g, '<br>') + '</span>' :
          e.type === 'image' && e.f ? '<img data-f="' + esc(e.f) + '" alt="">' : '<em>' + ic({ photo: 'fa-user', logo: 'fa-building-columns', image: 'fa-image', grid: 'fa-table-cells' }[e.type]) + ' ' + ({ photo: 'รูปนักเรียน', logo: 'โลโก้', image: 'รูป', grid: 'ตารางรวมกลุ่ม' }[e.type]) + '</em>';
        return '<div class="gs-el t-' + e.type + (sel === i ? ' sel' : '') + '" data-i="' + i + '" style="left:' + e.x * K + 'px;top:' + e.y * K + 'px;width:' + e.w * K + 'px;height:' + e.h * K + 'px">' + inner + '<span class="gs-rh" data-rh></span></div>';
      }).join('');
      PA.querySelectorAll('img[data-f]').forEach(function (im) { fileImg(im.getAttribute('data-f')).then(function (x) { im.src = x.src; }).catch(function () {}); });
    }
    function all() { left(); right(); stage(); }
    function setSize(k) { var S = { sq: [1080, 1080], pt: [1080, 1350], st: [1080, 1920], ls: [1920, 1080], a4p: [1240, 1754], a4l: [1754, 1240] }[k], sx = S[0] / T.w, sy = S[1] / T.h; T.els.forEach(function (e) { e.x = Math.round(e.x * sx); e.w = Math.round(e.w * sx); e.y = Math.round(e.y * sy); e.h = Math.round(e.h * sy); if (e.size) e.size = Math.round(e.size * Math.min(sx, sy)); }); T.size = k; T.w = S[0]; T.h = S[1]; all(); }
    LP.addEventListener('click', async function (ev) {
      var t = ev.target.closest('button'); if (!t) return;
      if (t.getAttribute('data-sz')) setSize(t.getAttribute('data-sz'));
      else if (t.getAttribute('data-pick') != null) { sel = +t.getAttribute('data-pick'); all(); }
      else if (t.getAttribute('data-add')) {
        var ty = t.getAttribute('data-add'), w = Math.round(T.w * (ty === 'text' ? 0.7 : ty === 'grid' ? 0.9 : 0.3)), h = Math.round(ty === 'text' ? T.h * 0.08 : ty === 'grid' ? T.h * 0.6 : w);
        var e = { id: 'e' + Date.now().toString(36), type: ty, x: Math.round((T.w - w) / 2), y: Math.round((T.h - h) / 2), w: w, h: h };
        if (ty === 'text') Object.assign(e, { text: '{ชื่อ}', font: 'Sarabun', size: Math.round(T.w * 0.05), color: '#ffffff', align: 'center', bold: true, shadow: false, stroke: '', sw: 0, fit: 'shrink' });
        if (ty === 'photo') Object.assign(e, { ol: 0, oc: '#ffffff', va: 'bottom' });
        if (ty === 'grid') Object.assign(e, { card: true, tc: '#ffffff', ac: '#fde68a', font: 'Sarabun' });
        T.els.push(e); sel = T.els.length - 1; all();
        if (ty === 'image') pickImg();
      }
      else if (t.hasAttribute('data-bg')) { var f = await pickFile('image/*'); if (!f) return; var im = await blobImg(f), r = await upload('bg', await shrink(im, 2600, 'image/jpeg'), {}, 'พื้นหลัง ' + T.name); if (r && r.f) { T.bg = r.f; await loadBg(); left(); } }
      else if (t.hasAttribute('data-bgx')) { T.bg = ''; loadBg(); left(); }
    });
    LP.addEventListener('input', function (ev) { if (ev.target.id === 'gsTn') T.name = ev.target.value; if (ev.target.id === 'gsBc') { T.bgColor = ev.target.value; stage(); } });
    LP.addEventListener('change', function (ev) {
      if (ev.target.id !== 'gsGr') return;
      T.group = ev.target.checked;
      if (T.group && !T.els.some(function (e) { return e.type === 'grid'; })) { // ตั้งช่องเริ่มต้นแบบรวมกลุ่ม
        var w = T.w, h = T.h;
        T.els = [{ id: 'g1', type: 'text', x: Math.round(w * 0.08), y: Math.round(h * 0.04), w: Math.round(w * 0.84), h: Math.round(h * 0.11), text: 'ขอแสดงความยินดี', font: 'Kanit', size: Math.round(Math.min(w, h) * 0.085), color: '#fde68a', align: 'center', bold: true, shadow: true, stroke: '', sw: 0, fit: 'shrink' },
          { id: 'g2', type: 'text', x: Math.round(w * 0.08), y: Math.round(h * 0.15), w: Math.round(w * 0.84), h: Math.round(h * 0.07), text: 'นักเรียนที่ได้รับการคัดเลือกเข้าศึกษาต่อ {กลุ่ม}', font: 'Sarabun', size: Math.round(Math.min(w, h) * 0.04), color: '#ffffff', align: 'center', bold: true, shadow: false, stroke: '', sw: 0, fit: 'shrink' },
          { id: 'g3', type: 'grid', x: Math.round(w * 0.05), y: Math.round(h * 0.25), w: Math.round(w * 0.9), h: Math.round(h * 0.7), card: true, tc: '#ffffff', ac: '#fde68a', font: 'Sarabun' }];
        sel = null; all(); return;
      }
      left();
    });
    async function pickImg() { var e = T.els[sel]; var f = await pickFile('image/*'); if (!f) return; var r = await upload('bg', await shrink(await blobImg(f), 1600, 'image/png'), {}, 'รูปในเทมเพลต ' + T.name); if (r && r.f) { e.f = r.f; all(); } }
    RP.addEventListener('click', function (ev) {
      var t = ev.target.closest('button'), e = T.els[sel]; if (!t || !e) return;
      if (t.getAttribute('data-var')) { var ta = RP.querySelector('#pT'), s0 = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, s0) + '{' + t.getAttribute('data-var') + '}' + ta.value.slice(ta.selectionEnd || s0); e.text = ta.value; stage(); left(); }
      else if (t.getAttribute('data-al')) { e.align = t.getAttribute('data-al'); right(); stage(); }
      else if (t.getAttribute('data-tg')) { var k = t.getAttribute('data-tg'); e[k] = !e[k]; right(); stage(); }
      else if (t.getAttribute('data-fit')) { e.fit = t.getAttribute('data-fit'); right(); }
      else if (t.getAttribute('data-va')) { e.va = t.getAttribute('data-va'); right(); }
      else if (t.hasAttribute('data-img')) pickImg();
      else if (t.hasAttribute('data-rm')) { T.els.splice(sel, 1); sel = null; all(); }
      else if (t.hasAttribute('data-up')) { T.els.push(T.els.splice(sel, 1)[0]); sel = T.els.length - 1; all(); }
      else if (t.hasAttribute('data-dn')) { T.els.unshift(T.els.splice(sel, 1)[0]); sel = 0; all(); }
    });
    RP.addEventListener('input', function (ev) {
      var e = T.els[sel]; if (!e) return; var id = ev.target.id, v = ev.target.value;
      if (id === 'pT') { e.text = v; left(); } else if (id === 'pS') e.size = +v || 10; else if (id === 'pC') e.color = v; else if (id === 'pK') e.stroke = v; else if (id === 'pW') e.sw = +v || 0;
      else if (id === 'pO') e.ol = +v || 0; else if (id === 'pOc') e.oc = v; else if (id === 'pGt') e.tc = v; else if (id === 'pGa') e.ac = v;
      stage();
    });
    RP.addEventListener('change', function (ev) { var e = T.els[sel]; if (!e) return; if (ev.target.id === 'pF') e.font = ev.target.value; if (ev.target.id === 'pGf') e.font = ev.target.value; if (ev.target.id === 'pGc') e.card = ev.target.checked; stage(); });
    var drag = null;
    PA.addEventListener('pointerdown', function (ev) {
      var el = ev.target.closest('.gs-el'); if (!el) { sel = null; all(); return; }
      ev.preventDefault(); var i = +el.getAttribute('data-i'), e = T.els[i];
      if (sel !== i) { sel = i; left(); right(); PA.querySelectorAll('.gs-el').forEach(function (z) { z.classList.toggle('sel', z === el); }); }
      drag = { el: el, e: e, rs: !!ev.target.closest('[data-rh]'), sx: ev.clientX, sy: ev.clientY, x: e.x, y: e.y, w: e.w, h: e.h }; PA.setPointerCapture(ev.pointerId);
    });
    PA.addEventListener('pointermove', function (ev) {
      if (!drag) return; var dx = (ev.clientX - drag.sx) / K, dy = (ev.clientY - drag.sy) / K, e = drag.e;
      if (drag.rs) { e.w = Math.max(20, Math.round(drag.w + dx)); e.h = Math.max(20, Math.round(drag.h + dy)); } else { e.x = Math.round(drag.x + dx); e.y = Math.round(drag.y + dy); }
      drag.el.style.left = e.x * K + 'px'; drag.el.style.top = e.y * K + 'px'; drag.el.style.width = e.w * K + 'px'; drag.el.style.height = e.h * K + 'px';
    });
    PA.addEventListener('pointerup', function () { drag = null; });
    function key(ev) { if (!ov.isConnected) { document.removeEventListener('keydown', key); return; } var e = T.els[sel]; if (!e || /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return; var d = ev.shiftKey ? 10 : 2, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[ev.key]; if (!m) return; ev.preventDefault(); e.x += m[0]; e.y += m[1]; stage(); }
    document.addEventListener('keydown', key);
    window.addEventListener('resize', stage);
    ov.querySelector('[data-save]').onclick = async function () {
      try { var r = await apiCall('gsTplSave', { tpl: T }); G.D.tpls = r.tpls; T.id = r.tpl.id; showToast('บันทึกเทมเพลตแล้ว'); ov.close(); window.removeEventListener('resize', stage); if (done) done(); home(); } catch (e) { showToast(e.message, true); }
    };
    ov.querySelector('[data-prev]').onclick = async function () {
      var L = G.o.list.filter(ready); if (!L.length) L = G.o.list.filter(function (x) { return (x.entries || []).length; });
      if (!L.length) { showToast('ยังไม่มีนักเรียนที่ใช้ดูตัวอย่างได้', true); return; }
      try { var c = T.group ? await renderGroup(T, (conf(L[0]) || {}).university || 'กลุ่มตัวอย่าง', L.slice(0, 8), ['name', 'room', 'fac']) : await render(T, L[0]); previewModal(c, T.group ? 'ตัวอย่างแบบรวมกลุ่ม' : 'ตัวอย่าง · ' + L[0].name); } catch (e) { showToast(e.message, true); }
    };
    all(); loadBg();
  }
  function previewModal(c, title, actions, onAct) {
    var ov = overlay(ic('fa-eye') + ' ' + esc(title), actions || '');
    var B = ov.querySelector('.gs-body'); B.innerHTML = '<div class="gs-prev"></div>'; c.className = 'gs-pc'; B.firstChild.appendChild(c);
    if (onAct) ov.querySelector('.gs-bar').addEventListener('click', function (e) { var t = e.target.closest('[data-a]'); if (t) onAct(t.getAttribute('data-a'), ov); });
    return ov;
  }

  // ---------- สร้างป้ายรายคน ----------
  async function make(x, tplIn) {
    if (!x) return; if (!conf(x)) { showToast('นักเรียนยังไม่ยืนยันสิทธิ์', true); return; }
    var tpl = tplIn || (G.D.tpls.filter(function (t) { return !t.group; }).length === 1 ? G.D.tpls.filter(function (t) { return !t.group; })[0] : await tplList('one'));
    if (!tpl) return;
    var R = rec(x), adj = (R.ban && R.ban.tpl === tpl.id && R.ban.adj) ? Object.assign({}, R.ban.adj) : { s: 1, x: 0, y: 0 };
    var ov = overlay(ic('fa-wand-magic-sparkles') + ' ป้ายแสดงความยินดี · ' + esc(x.name), '<button type="button" class="btn btn-secondary btn-sm" data-a="dl">' + ic('fa-download') + ' ดาวน์โหลด</button><button type="button" class="btn btn-success btn-sm" data-a="save">' + ic('fa-check') + ' บันทึกป้าย</button>');
    var B = ov.querySelector('.gs-body');
    B.innerHTML = '<div class="gs-mk"><div class="gs-prev"><div class="loading">กำลังสร้างป้าย...</div></div><div class="gs-side">' + (R.cut ? '' : '<div class="gs-tip">' + ic('fa-circle-info') + ' ยังไม่ได้ตัดพื้นหลัง — ใช้รูปเดิมแบบครอบตัด <button type="button" class="btn btn-ghost btn-sm" data-cutfirst>' + ic('fa-scissors') + ' ตัดพื้นหลังก่อน</button></div>') +
      '<b>ปรับรูปเฉพาะคนนี้</b><label>ขนาด <input type="range" id="aS" min="50" max="180" value="' + Math.round(adj.s * 100) + '"></label><label>เลื่อนซ้าย–ขวา <input type="range" id="aX" min="-50" max="50" value="' + Math.round(adj.x * 100) + '"></label><label>เลื่อนขึ้น–ลง <input type="range" id="aY" min="-50" max="50" value="' + Math.round(adj.y * 100) + '"></label><button type="button" class="btn btn-ghost btn-sm" data-adj0>' + ic('fa-arrows-rotate') + ' ค่าเริ่มต้น</button>' +
      '<p class="gd-mut" style="font-size:.85rem;margin-top:12px">เทมเพลต: ' + esc(tpl.name) + ' · ' + esc(SZN[tpl.size] || '') + '</p></div></div>';
    var cur = null, busy = false, again = false;
    async function redraw() { if (busy) { again = true; return; } busy = true; try { cur = await render(tpl, x, adj); cur.className = 'gs-pc'; var p = B.querySelector('.gs-prev'); p.innerHTML = ''; p.appendChild(cur); } catch (e) { B.querySelector('.gs-prev').innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; } busy = false; if (again) { again = false; redraw(); } }
    B.addEventListener('input', function (e) { if (/^a[SXY]$/.test(e.target.id)) { adj = { s: +B.querySelector('#aS').value / 100, x: +B.querySelector('#aX').value / 100, y: +B.querySelector('#aY').value / 100 }; redraw(); } });
    B.addEventListener('click', function (e) { if (e.target.closest('[data-adj0]')) { adj = { s: 1, x: 0, y: 0 }; B.querySelector('#aS').value = 100; B.querySelector('#aX').value = 0; B.querySelector('#aY').value = 0; redraw(); } if (e.target.closest('[data-cutfirst]')) { ov.close(); cutter(x); } });
    ov.querySelector('.gs-bar').addEventListener('click', async function (e) {
      var t = e.target.closest('[data-a]'); if (!t || !cur) return;
      var blob = await canvasBlob(cur, 'image/jpeg', 0.92);
      if (t.getAttribute('data-a') === 'dl') { dl(blob, fname(x)); return; }
      var r = await upload('ban', blob, { sid: x.id, src: 'studio', tpl: tpl.id, adj: adj }, 'ป้าย ' + x.name);
      if (r) { ov.close(); home(); showToast('บันทึกป้ายแล้ว · สถานะ "มีป้ายแล้ว"'); }
    });
    redraw();
  }
  async function batch() {
    var L = G.o.list.filter(function (x) { return ready(x) && !rec(x).ban; });
    if (!L.length) { showToast('ไม่มีนักเรียนที่พร้อมและยังไม่มีป้าย', true); return; }
    var tpl = await tplList('one'); if (!tpl) return;
    if (!(await askConfirm('สร้างป้ายด้วยเทมเพลต "' + tpl.name + '" ให้นักเรียน ' + L.length + ' คนที่ยังไม่มีป้าย แล้วบันทึกลง Google Drive?', 'สร้างป้ายทั้งหมด'))) return;
    var ok = 0;
    var r = await withProgress('กำลังสร้างป้าย', async function (pr) {
      for (var i = 0; i < L.length; i++) {
        var x = L[i]; prog(pr, Math.round(i / L.length * 95), 'คนที่ ' + (i + 1) + '/' + L.length + ' · ' + x.name);
        var c = await render(tpl, x), b = await canvasBlob(c, 'image/jpeg', 0.92), f = new File([b], 'ป้าย.jpg', { type: 'image/jpeg' });
        var fp = await apiCall('gsFilePrepare', Object.assign({ kind: 'ban', year: G.o.year, label: 'ป้าย ' + x.name, fileName: f.name, mimeType: f.type, fileSize: f.size }, directUploadParams()));
        var u = await sendPreparedFileProgress(fp, f, NOP, 0, 0, '', { mimeType: f.type });
        var d = await apiCall('gsFileFinalize', { kind: 'ban', year: G.o.year, sid: x.id, src: 'studio', tpl: tpl.id, fileRefId: fp.fileRefId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, via: u.via, fallbackReason: u.fallbackReason || '' });
        G.D.st = d.st; ok++;
      }
      return ok;
    }, { successLabel: 'สร้างป้ายแล้ว', upload: true });
    home(); if (r.ok) showToast('สร้างป้ายแล้ว ' + ok + ' คน'); else if (ok) showToast('สร้างได้ ' + ok + ' คนก่อนเกิดข้อผิดพลาด', true);
  }
  async function upBanner(x) {
    if (!x) return; var f = await pickFile('image/jpeg,image/png,image/webp'); if (!f) return;
    var im; try { im = await blobImg(f); } catch (e) { showToast(e.message, true); return; }
    var blob = f.size > 8 * 1024 * 1024 ? await shrink(im, 3000, 'image/jpeg') : f;
    var r = await upload('ban', blob, { sid: x.id, src: 'upload' }, 'ป้าย ' + x.name);
    if (r) { home(); showToast('อัปป้ายแล้ว · สถานะ "มีป้ายแล้ว"'); }
  }
  async function view(x) {
    var R = rec(x); if (!R.ban) return;
    var ov = overlay(ic('fa-award') + ' ป้าย · ' + esc(x.name), '<button type="button" class="btn btn-secondary btn-sm" data-a="dl">' + ic('fa-download') + ' ดาวน์โหลด</button><button type="button" class="btn btn-ghost btn-sm" data-a="del" style="color:#dc2626">' + ic('fa-trash') + ' ลบป้าย</button>');
    var B = ov.querySelector('.gs-body'); B.innerHTML = '<div class="gs-prev"><div class="loading">กำลังโหลด...</div></div>';
    try { var im = await fileImg(R.ban.f); var c = document.createElement('img'); c.src = im.src; c.className = 'gs-pc'; B.firstChild.innerHTML = ''; B.firstChild.appendChild(c); } catch (e) { B.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; }
    ov.querySelector('.gs-bar').addEventListener('click', async function (e) {
      var t = e.target.closest('[data-a]'); if (!t) return;
      if (t.getAttribute('data-a') === 'dl') dlOne(x);
      else { if (!(await askConfirm('ลบป้ายของ ' + x.name + '? ไฟล์จะถูกย้ายลงถังขยะ Google Drive', 'ลบป้าย'))) return; try { var r = await apiCall('gsItemDelete', { kind: 'ban', year: G.o.year, sid: x.id }); G.D.st = r.st; ov.close(); home(); showToast('ลบป้ายแล้ว'); } catch (er) { showToast(er.message, true); } }
    });
  }
  async function dlOne(x) {
    var R = rec(x); if (!R.ban) return;
    try { var r = await apiCall('gsBytes', { f: R.ban.f, year: G.o.year }); dl(new Blob([Uint8Array.from(atob(r.base64), function (c) { return c.charCodeAt(0); })], { type: r.mime }), fname(x)); } catch (e) { showToast(e.message, true); }
  }
  async function zipAll() {
    var L = G.o.list.filter(function (x) { return rec(x).ban; }); if (!L.length) return;
    var files = [], used = {};
    var r = await withProgress('กำลังรวมไฟล์ป้าย', async function (pr) {
      for (var i = 0; i < L.length; i++) {
        prog(pr, Math.round(i / L.length * 95), (i + 1) + '/' + L.length + ' · ' + L[i].name);
        var d = await apiCall('gsBytes', { f: rec(L[i]).ban.f, year: G.o.year }), n = fname(L[i]).replace(/\.jpg$/, /png/.test(d.mime) ? '.png' : '.jpg');
        while (used[n]) n = n.replace(/(\.\w+)$/, '_' + i + '$1'); used[n] = 1;
        files.push({ name: n, data: Uint8Array.from(atob(d.base64), function (c) { return c.charCodeAt(0); }) });
      }
      return files.length;
    }, { successLabel: 'รวมไฟล์แล้ว' });
    if (r.ok) dl(zip(files), 'ป้ายแสดงความยินดี-' + G.o.year + '.zip');
  }

  // ---------- คลังโลโก้มหาวิทยาลัย ----------
  function logos() {
    var ov = overlay(ic('fa-building-columns') + ' คลังโลโก้มหาวิทยาลัย'), B = ov.querySelector('.gs-body');
    function draw() {
      var U = {}; G.o.list.forEach(function (x) { (x.entries || []).forEach(function (e) { if (e.university) { var k = uk(e.university); U[k] = U[k] || { name: e.university, n: 0 }; if (e.confirmed) U[k].n++; } }); });
      Object.keys(G.D.logos || {}).forEach(function (k) { if (!U[k]) U[k] = { name: G.D.logos[k].name, n: 0 }; });
      var K = Object.keys(U).sort(function (a, b) { return U[b].n - U[a].n || U[a].name.localeCompare(U[b].name, 'th'); });
      B.innerHTML = '<p class="gd-mut">อัปโลโก้ครั้งเดียว ระบบใส่ในช่อง "โลโก้มหาวิทยาลัย" ของเทมเพลตให้ตรงกับมหาวิทยาลัยที่นักเรียนยืนยันสิทธิ์ · แนะนำไฟล์ PNG พื้นโปร่ง</p>' + (K.length ? '<div class="gs-logos">' + K.map(function (k) { var L = (G.D.logos || {})[k]; return '<div class="gs-lg"><div class="gs-lgi">' + (L ? '<img data-f="' + esc(L.f) + '" alt="">' : ic('fa-building-columns')) + '</div><div class="gs-lgt"><b>' + esc(U[k].name) + '</b><small>ยืนยันสิทธิ์ ' + U[k].n + ' คน</small></div><button type="button" class="btn btn-' + (L ? 'ghost' : 'primary') + ' btn-sm" data-lup="' + esc(k) + '">' + ic('fa-upload') + ' ' + (L ? 'เปลี่ยน' : 'อัปโลโก้') + '</button>' + (L ? '<button type="button" class="btn btn-ghost btn-sm" data-ldel="' + esc(k) + '" title="ลบ">' + ic('fa-trash') + '</button>' : '') + '</div>'; }).join('') + '</div>' : '<div class="card gd-mut" style="text-align:center;padding:30px">ยังไม่มีนักเรียนที่กรอกมหาวิทยาลัย</div>');
      B.querySelectorAll('img[data-f]').forEach(function (im) { fileImg(im.getAttribute('data-f')).then(function (x) { im.src = x.src; }).catch(function () {}); });
      B.onclick = async function (e) {
        var t = e.target.closest('button'); if (!t) return;
        var k = t.getAttribute('data-lup') || t.getAttribute('data-ldel'), name = U[k] && U[k].name;
        if (t.getAttribute('data-lup')) { var f = await pickFile('image/png,image/jpeg,image/webp'); if (!f) return; var im = await blobImg(f); var r = await upload('logo', await shrink(im, 700, 'image/png'), { uni: name }, 'โลโก้ ' + name); if (r) draw(); }
        else { if (!(await askConfirm('ลบโลโก้ของ ' + name + '?', 'ลบโลโก้'))) return; try { var r2 = await apiCall('gsItemDelete', { kind: 'logo', uni: name }); G.D.logos = r2.logos; draw(); } catch (er) { showToast(er.message, true); } }
      };
    }
    draw(); ov.onBeforeClose = function () { home(); return true; };
  }

  // ---------- แบบรวมกลุ่ม ----------
  async function groupMode() {
    var gt = G.D.tpls.filter(function (t) { return t.group; });
    var tpl = gt.length === 1 ? gt[0] : gt.length ? await tplList('group') : null;
    if (!tpl && !gt.length) { showToast('ยังไม่มีเทมเพลตแบบรวมกลุ่ม — สร้างเทมเพลตแล้วติ๊ก "ใช้สำหรับแบบรวมกลุ่ม"', true); tplList(); return; }
    if (!tpl) return;
    var S = { by: 'uni', per: 8, fields: ['name', 'room', 'fac'], gi: 0, page: 0 };
    var ov = overlay(ic('fa-layer-group') + ' ทำแบบรวมกลุ่ม · ' + esc(tpl.name), '<button type="button" class="btn btn-secondary btn-sm" data-a="one">' + ic('fa-download') + ' ภาพนี้</button><button type="button" class="btn btn-primary btn-sm" data-a="all">' + ic('fa-file-zipper') + ' ทุกกลุ่ม (zip)</button>');
    var B = ov.querySelector('.gs-body');
    B.innerHTML = '<div class="gs-mk"><div class="gs-prev"></div><div class="gs-side" id="gsGs"></div></div>';
    function groups() {
      var M = {}; G.o.list.filter(ready).forEach(function (x) { var e = conf(x) || {}, k = S.by === 'uni' ? e.university : S.by === 'fac' ? e.faculty : S.by === 'room' ? x.room : S.by === 'round' ? (RD[e.round] || 'อื่น ๆ') : 'นักเรียนที่ได้รับการคัดเลือก'; k = k || 'อื่น ๆ'; (M[k] = M[k] || []).push(x); });
      return Object.keys(M).sort(function (a, b) { return M[b].length - M[a].length || a.localeCompare(b, 'th'); }).map(function (k) { return { t: k, L: M[k] }; });
    }
    function pages(g) { var per = S.per || 12, out = []; for (var i = 0; i < g.L.length; i += per) out.push(g.L.slice(i, i + per)); return out.length ? out : [[]]; }
    function side() {
      var Gs = groups(); if (S.gi >= Gs.length) S.gi = 0;
      B.querySelector('#gsGs').innerHTML = '<b>จัดกลุ่มตาม</b><div class="gs-chips">' + [['uni', 'มหาวิทยาลัย'], ['fac', 'คณะ'], ['room', 'ห้อง'], ['round', 'รอบการคัดเลือก'], ['all', 'ทุกคนรวมกัน']].map(function (a) { return '<button type="button" data-by="' + a[0] + '" class="' + (S.by === a[0] ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>' +
        '<b>คนต่อภาพ</b><div class="gs-chips">' + [4, 6, 8, 12, 0].map(function (n) { return '<button type="button" data-per="' + n + '" class="' + (S.per === n ? 'on' : '') + '">' + (n || 'อัตโนมัติ') + '</button>'; }).join('') + '</div>' +
        '<b>ข้อมูลใต้รูป</b><div class="gs-chips">' + [['name', 'ชื่อ'], ['room', 'ห้อง'], ['fac', 'คณะ'], ['maj', 'สาขา'], ['uni', 'มหาวิทยาลัย'], ['round', 'รอบ']].map(function (a) { return '<button type="button" data-fd="' + a[0] + '" class="' + (S.fields.indexOf(a[0]) !== -1 ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>' +
        '<b>กลุ่ม (' + Gs.length + ')</b><div class="gs-els">' + Gs.map(function (g, i) { var np = pages(g).length; return '<button type="button" data-gi="' + i + '" class="' + (S.gi === i ? 'on' : '') + '">' + esc(g.t) + ' <small>' + g.L.length + ' คน' + (np > 1 ? ' · ' + np + ' ภาพ' : '') + '</small></button>'; }).join('') + '</div>' +
        (Gs[S.gi] && pages(Gs[S.gi]).length > 1 ? '<div class="gs-row"><button type="button" class="btn btn-ghost btn-sm" data-pg="-1">' + ic('fa-chevron-left') + '</button><span>ภาพ ' + (S.page + 1) + '/' + pages(Gs[S.gi]).length + '</span><button type="button" class="btn btn-ghost btn-sm" data-pg="1">' + ic('fa-chevron-right') + '</button></div>' : '');
    }
    var cur = null;
    async function draw() {
      side(); var g = groups()[S.gi], P = B.querySelector('.gs-prev');
      if (!g) { P.innerHTML = '<div class="card gd-mut" style="padding:30px">ยังไม่มีนักเรียนที่พร้อม (ยินยอม + ยืนยันสิทธิ์ + มีรูป)</div>'; cur = null; return; }
      var pg = pages(g); if (S.page >= pg.length) S.page = 0;
      P.innerHTML = '<div class="loading">กำลังสร้างภาพ...</div>';
      try { cur = await renderGroup(tpl, g.t, pg[S.page], S.fields); cur.className = 'gs-pc'; P.innerHTML = ''; P.appendChild(cur); } catch (e) { P.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; }
    }
    B.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.getAttribute('data-by')) { S.by = t.getAttribute('data-by'); S.gi = 0; S.page = 0; }
      else if (t.getAttribute('data-per') != null) { S.per = +t.getAttribute('data-per'); S.page = 0; }
      else if (t.getAttribute('data-fd')) { var f = t.getAttribute('data-fd'), i = S.fields.indexOf(f); if (i === -1) S.fields.push(f); else if (S.fields.length > 1) S.fields.splice(i, 1); }
      else if (t.getAttribute('data-gi') != null) { S.gi = +t.getAttribute('data-gi'); S.page = 0; }
      else if (t.getAttribute('data-pg')) { var np = pages(groups()[S.gi]).length; S.page = (S.page + +t.getAttribute('data-pg') + np) % np; }
      else return;
      draw();
    });
    ov.querySelector('.gs-bar').addEventListener('click', async function (e) {
      var t = e.target.closest('[data-a]'); if (!t) return;
      if (t.getAttribute('data-a') === 'one') { if (cur) dl(await canvasBlob(cur, 'image/jpeg', 0.92), 'รวมกลุ่ม-' + String(groups()[S.gi].t).replace(/[\\/:*?"<>|\s]+/g, '_') + (S.page ? '-' + (S.page + 1) : '') + '.jpg'); return; }
      var files = [], Gs = groups();
      var r = await withProgress('กำลังสร้างภาพทุกกลุ่ม', async function (pr) {
        for (var i = 0; i < Gs.length; i++) { var pg = pages(Gs[i]); for (var j = 0; j < pg.length; j++) { prog(pr, Math.round(i / Gs.length * 95), Gs[i].t); var c = await renderGroup(tpl, Gs[i].t, pg[j], S.fields); files.push({ name: String(i + 1).padStart(2, '0') + '-' + String(Gs[i].t).replace(/[\\/:*?"<>|\s]+/g, '_') + (pg.length > 1 ? '-' + (j + 1) : '') + '.jpg', data: new Uint8Array(await (await canvasBlob(c, 'image/jpeg', 0.92)).arrayBuffer()) }); } }
        return files.length;
      }, { successLabel: 'สร้างภาพแล้ว' });
      if (r.ok) dl(zip(files), 'ป้ายรวมกลุ่ม-' + G.o.year + '.zip');
    });
    draw();
  }

  window.GStudio = { mount: mount, _render: render, _renderGroup: renderGroup, _zip: zip, _predictMask: predictMask };
})();
