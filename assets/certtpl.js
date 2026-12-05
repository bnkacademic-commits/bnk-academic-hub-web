/* 2.45.0: เทมเพลตเกียรติบัตร — window.CertTpl
 *  - เทมเพลต = พื้นหลัง (แบบสำเร็จรูป 3 แบบ หรือภาพที่อัปจาก Canva) + ช่องข้อความ/QR/ลายเซ็น (ตำแหน่งเป็นสัดส่วน 0–1)
 *  - ขอบเขต: เทมเพลตกลาง (เจ้าหน้าที่) · ของฉัน · สำเร็จรูป · ช่องลายเซ็นเพิ่ม/ลบ/ย้ายได้เฉพาะผู้ดูแล
 *  - render() วาดบน canvas A4 (2339×1654 แนวนอน) → JPG หรือ PDF (jsPDF) → อัปเข้าคลังเกียรติบัตร
 *  - QR ตรวจสอบ = verify.html?t=<รหัสสุ่มต่อใบ>
 *  - stampModal(): ใส่ QR ลงไฟล์ที่อัปแล้ว (JPG/PNG/PDF — PDF ใช้ pdf-lib) · เก็บไฟล์เดิมไว้ย้อนกลับได้ */
(function () {
  var W = 2339, H = 1654;
  var FONTS = ['Sarabun', 'Noto Sans Thai', 'Kanit', 'Prompt', 'Charm', 'Chakra Petch'];
  var TM = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  // ชนิดช่อง: ข้อความตั้งต้น (แก้ได้ · ใส่ {ตัวแปร} ปนข้อความได้)
  var KINDS = {
    name: ['{ชื่อ}', 'ชื่อผู้ได้รับ'], cls: ['ชั้น {ชั้น/ห้อง}', 'ชั้น/ห้อง'], award: ['{ผล}', 'ผล/รางวัล'], place: ['{อันดับ}', 'อันดับ'], comp: ['{รายการแข่งขัน}', 'รายการแข่งขัน'],
    act: ['ในงาน {ชื่อกิจกรรม}', 'ชื่อกิจกรรม'], date: ['ให้ไว้ ณ วันที่ {วันที่}', 'วันที่'], no: ['เลขที่ {เลขที่}', 'เลขที่'], text: ['ข้อความ', 'ข้อความเอง'],
    role: ['{บทบาท}', 'บทบาท (ครู)'], agency: ['{หน่วยงาน}', 'หน่วยงาน'], qr: ['', 'QR ตรวจสอบ'], sig: ['', 'ลายเซ็น'], level: ['{ระดับ}', 'ระดับรางวัล']
  };
  var VARS = { 'ชื่อ': 'name', 'ชั้น/ห้อง': 'cls', 'รางวัล': 'award', 'อันดับ': 'place', 'รายการแข่งขัน': 'comp', 'ชื่อกิจกรรม': 'act', 'วันที่': 'dateTh', 'เลขที่': 'no', 'ผล': 'result', 'บทบาท': 'role', 'หน่วยงาน': 'agency', 'โรงเรียน': 'school', 'ผู้ลงนาม': 'signName', 'ตำแหน่งผู้ลงนาม': 'signRole', 'ระดับ': 'level' };
  var SAMPLE = { name: 'ด.ญ.กมลชนก ศรีสุวรรณ', cls: 'ม.2/3', award: 'เหรียญทอง', place: 'ชนะเลิศ', comp: 'การแข่งขันร้องเพลงสากล ม.1-3', act: 'ศิลปหัตถกรรมนักเรียน ครั้งที่ 72', date: '2026-12-01', school: 'โรงเรียนบุ่งคล้านคร', no: 'บนค. 2569/0001', role: 'ครูผู้ฝึกสอน', agency: '', level: '', qr: 'https://example.com/verify', signName: 'นายสุรจิตย์ ผิวงาม', signRole: 'ผู้อำนวยการโรงเรียนบุ่งคล้านคร' };
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function thDate(s) { var d = String(s || '').split('-'); return d.length === 3 ? (+d[2]) + ' ' + TM[+d[1] - 1] + ' พ.ศ. ' + (+d[0] + 543) : ''; }
  function resultOf(x) {
    var p = (x.place || '').trim(), a = (x.award || '').trim();
    if (p && a) return 'ได้รับรางวัล' + p + ' ' + a;
    if (p) return 'ได้รับรางวัล' + p;
    if (!a) return x.role ? 'ในฐานะ' + x.role : 'ได้เข้าร่วมกิจกรรม';
    return /^(เข้าร่วม|ผ่าน|ได้|เป็น)/.test(a) ? (/^เข้าร่วม/.test(a) ? 'ได้' + a : a) : 'ได้รับรางวัล' + a;
  }
  function fill(tx, d) {
    var any = false, filled = false;
    var s = String(tx || '').replace(/\{([^{}]+)\}/g, function (m, k) { var key = VARS[k]; if (!key) return m; any = true; var v = d[key] == null ? '' : String(d[key]); if (v) filled = true; return v; });
    if (any && !filled) return '';
    return s.replace(/\s+/g, ' ').trim();
  }
  function dataOf(x) { var d = Object.assign({}, x); d.dateTh = d.dateTh || thDate(d.date); d.result = d.result || resultOf(d); return d; }

  // ---------- แบบสำเร็จรูป ----------
  function F(k, x, y, w, h, size, o) { return Object.assign({ k: k, tx: KINDS[k][0], x: x, y: y, w: w, h: h, font: 'Sarabun', size: size, bold: false, color: '#0f172a', align: 'c', fit: true }, o || {}); }
  function stdFields(c, side) {
    var x0 = side ? 0.3 : 0.08, w = side ? 0.64 : 0.84;
    return [
      F('text', x0, 0.29, w, 0.09, 0.072, { tx: 'เกียรติบัตร', bold: true, color: c, font: 'Sarabun' }),
      F('text', x0, 0.385, w, 0.05, 0.03, { tx: '{โรงเรียน} มอบเกียรติบัตรฉบับนี้ไว้เพื่อแสดงว่า', color: '#334155' }),
      F('name', x0, 0.445, w, 0.09, 0.058, { bold: true }),
      F('award', x0, 0.55, w, 0.06, 0.036, { bold: true, color: '#b45309' }),
      F('comp', x0, 0.615, w, 0.05, 0.031, { color: '#334155' }),
      F('act', x0, 0.67, w, 0.05, 0.031, { color: '#334155' }),
      F('date', x0, 0.73, w, 0.045, 0.027, { color: '#475569' }),
      F('text', x0 + w / 2 - 0.22, 0.84, 0.44, 0.045, 0.027, { tx: '( {ผู้ลงนาม} )' }),
      F('text', x0 + w / 2 - 0.26, 0.885, 0.52, 0.04, 0.024, { tx: '{ตำแหน่งผู้ลงนาม}', color: '#475569' }),
      F('no', 0.7, 0.07, 0.22, 0.035, 0.019, { align: 'r', color: '#64748b' }),
      F('qr', 0.865, 0.79, 0.075, 0.106, 0.02, { qrBg: true })
    ];
  }
  var PRESETS = [
    { id: 'p:classic', name: 'ทองหรู', base: 'classic', color: '#1d4ed8', orient: 'l' },
    { id: 'p:plain', name: 'กรอบเรียบ', base: 'plain', color: '#0f766e', orient: 'l' },
    { id: 'p:side', name: 'แถบข้าง', base: 'side', color: '#7c3aed', orient: 'l' }
  ].map(function (p) { p.scope = 'preset'; p.fields = stdFields(p.color, p.base === 'side'); p.hasBg = false; p.canEdit = false; return p; });

  var _logo = null;
  async function logo() {
    if (_logo !== null) return _logo; _logo = false;
    try {
      var s = await getSiteSettings(), src = s.logoDataUrl || ''; if (!src) return false;
      var img = await loadImg(src); var t = document.createElement('canvas'); t.width = t.height = 8; t.getContext('2d').drawImage(img, 0, 0, 8, 8); t.toDataURL(); _logo = img;
    } catch (e) { _logo = false; }
    return _logo;
  }
  function loadImg(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('โหลดภาพไม่สำเร็จ')); }; i.src = src; }); }
  async function paintBase(g, base, c, w, h, lg) {
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h);
    var k = Math.min(w, h) / 1654, logoBox = null;
    if (base === 'classic') {
      g.strokeStyle = c; g.lineWidth = 22 * k; g.strokeRect(50 * k, 50 * k, w - 100 * k, h - 100 * k);
      g.strokeStyle = '#c9a227'; g.lineWidth = 5 * k; g.strokeRect(92 * k, 92 * k, w - 184 * k, h - 184 * k);
      g.lineWidth = 2 * k; g.strokeRect(108 * k, 108 * k, w - 216 * k, h - 216 * k);
      [[108, 108], [w / k - 108, 108], [108, h / k - 108], [w / k - 108, h / k - 108]].forEach(function (p) { g.fillStyle = c; g.beginPath(); g.arc(p[0] * k, p[1] * k, 22 * k, 0, 7); g.fill(); g.fillStyle = '#c9a227'; g.beginPath(); g.arc(p[0] * k, p[1] * k, 10 * k, 0, 7); g.fill(); });
      logoBox = [w / 2, h * 0.11, h * 0.15];
    } else if (base === 'plain') {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.strokeStyle = c; g.lineWidth = 6 * k; g.strokeRect(70 * k, 70 * k, w - 140 * k, h - 140 * k);
      g.lineWidth = 2 * k; g.strokeRect(90 * k, 90 * k, w - 180 * k, h - 180 * k);
      logoBox = [w / 2, h * 0.11, h * 0.15];
    } else if (base === 'side') {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      var bw = w * 0.24; g.fillStyle = c; g.fillRect(0, 0, bw, h);
      g.globalAlpha = 0.18; g.fillStyle = '#ffffff'; for (var i = 0; i < 6; i++) { g.beginPath(); g.arc(bw * 0.5, h * (0.15 + i * 0.16), bw * 0.42, 0, 7); g.fill(); } g.globalAlpha = 1;
      g.fillStyle = '#c9a227'; g.fillRect(bw, 0, 10 * k, h);
      logoBox = [bw / 2, h * 0.42, h * 0.2, true];
    }
    if (logoBox && lg) { var lh = logoBox[2], lw = lg.width * lh / lg.height; if (logoBox[3]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(logoBox[0], logoBox[1] + lh / 2, lh * 0.62, 0, 7); g.fill(); } g.drawImage(lg, logoBox[0] - lw / 2, logoBox[1], lw, lh); }
  }
  // ---------- QR ----------
  async function qrLib() { if (!window.QRCode) await loadScriptOnce('assets/qrcode.min.js'); }
  function qrCanvas(text, px) {
    var d = document.createElement('div'); d.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(d);
    try { new QRCode(d, { text: text, width: px, height: px, correctLevel: QRCode.CorrectLevel.M }); var cv = d.querySelector('canvas'); return cv; } finally { d.remove(); }
  }
  // บล็อก QR (+ เลขที่ใต้ QR) เป็นภาพเดียว — ใช้ทั้งวาดเทมเพลตและใส่ลงไฟล์เดิม
  function qrBlock(url, q, o) {
    o = o || {}; var pad = o.bg ? Math.round(q * 0.07) : 0, th = o.no ? Math.round(q * 0.17) : 0;
    var cv = document.createElement('canvas'); cv.width = q + pad * 2; cv.height = q + pad * 2 + th; var g = cv.getContext('2d');
    if (o.bg) { g.fillStyle = '#ffffff'; rr(g, 0, 0, cv.width, cv.height, pad * 1.2); g.fill(); }
    var qc = qrCanvas(url, 256); g.imageSmoothingEnabled = false; g.drawImage(qc, pad, pad, q, q);
    if (o.no) { g.fillStyle = '#0f172a'; var sz = Math.round(th * 0.62); g.font = '600 ' + sz + 'px "Sarabun", "Noto Sans Thai", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; while (g.measureText(o.no).width > cv.width - 4 && sz > 6) { sz--; g.font = '600 ' + sz + 'px "Sarabun", sans-serif'; } g.fillText(o.no, cv.width / 2, q + pad + th * 0.55); }
    return cv;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------- โหลด/วาด ----------
  var _css = false;
  function fontsCss() { if (_css) return; _css = true; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/fonts-extra.css?v=' + (window.APP_VERSION || '2.45.0'); document.head.appendChild(l); }
  async function loadFonts(tpl) {
    fontsCss(); var need = {};
    (tpl.fields || []).forEach(function (f) { need[(f.bold ? '700 ' : '400 ') + '"' + (f.font || 'Sarabun') + '"'] = 1; });
    try { await Promise.all(Object.keys(need).map(function (k) { return document.fonts.load(k.replace(' "', ' 40px "'), 'กขค'); })); } catch (e) { /* ใช้ฟอนต์สำรอง */ }
  }
  var LIST = null;
  async function list(fresh) { if (!LIST || fresh) LIST = await apiCall('ctplList', {}); return LIST; }
  async function assets(tpl) {
    if (!tpl || tpl.scope === 'preset') return { bg: null, sigs: {}, logo: await logo() };
    var a = await apiCall('ctplAssets', { id: tpl.id }), out = { bg: null, sigs: {}, logo: await logo(), tpl: a.tpl };
    if (a.bg) out.bg = await loadImg(a.bg);
    for (var k in a.sigs) { if (a.sigs[k]) { try { out.sigs[k] = await loadImg(a.sigs[k]); } catch (e) { /* ข้าม */ } } }
    return out;
  }
  function dims(tpl) { return tpl.orient === 'p' ? [H, W] : [W, H]; }
  async function render(tpl, A, x, opt) {
    opt = opt || {}; var d = dims(tpl), w = Math.round(d[0] * (opt.scale || 1)), h = Math.round(d[1] * (opt.scale || 1));
    await loadFonts(tpl); if ((tpl.fields || []).some(function (f) { return f.k === 'qr'; })) await qrLib();
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d');
    if (A && A.bg) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(A.bg, 0, 0, w, h); }
    else await paintBase(g, tpl.base || 'classic', tpl.color || '#1d4ed8', w, h, A && A.logo);
    var D = dataOf(x || {});
    (tpl.fields || []).forEach(function (f, i) {
      if (opt.skip === i) return;
      var bx = f.x * w, by = f.y * h, bw = f.w * w, bh = f.h * h;
      if (f.k === 'qr') { if (!D.qr || opt.noQr) return; var q = Math.min(bw, bh); g.drawImage(qrBlock(D.qr, Math.round(q * (f.qrBg !== false ? 0.88 : 1)), { bg: f.qrBg !== false }), bx + (bw - q) / 2, by + (bh - q) / 2, q, q); return; }
      if (f.k === 'sig') { var im = A && A.sigs && A.sigs[f.sigId]; if (!im) return; var s = Math.min(bw / im.width, bh / im.height); g.drawImage(im, bx + (bw - im.width * s) / 2, by + (bh - im.height * s) / 2, im.width * s, im.height * s); return; }
      var t = fill(f.tx || KINDS[f.k][0], D); if (!t) return;
      var sz = f.size * h, fam = '"' + (f.font || 'Sarabun') + '", "Noto Sans Thai", sans-serif', wt = f.bold ? '700 ' : '400 ';
      g.font = wt + sz + 'px ' + fam;
      if (f.fit !== false) { while (g.measureText(t).width > bw && sz > 8) { sz -= Math.max(1, sz * 0.03); g.font = wt + sz + 'px ' + fam; } }
      g.fillStyle = f.color || '#0f172a'; g.textBaseline = 'middle'; g.textAlign = f.align === 'l' ? 'left' : f.align === 'r' ? 'right' : 'center';
      g.fillText(t, f.align === 'l' ? bx : f.align === 'r' ? bx + bw : bx + bw / 2, by + bh / 2 + sz * 0.06);
    });
    return cv;
  }
  function toBlob(cv, type, q) { return new Promise(function (ok) { cv.toBlob(ok, type, q); }); }
  async function toPdf(cv, landscape) {
    await loadScriptOnce('assets/jspdf.umd.min.js');
    var J = window.jspdf.jsPDF, doc = new J({ orientation: landscape ? 'l' : 'p', unit: 'mm', format: 'a4', compress: true });
    var pw = landscape ? 297 : 210, ph = landscape ? 210 : 297; doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
    return doc.output('blob');
  }
  function verifyUrl(tok) { return new URL('verify.html?t=' + encodeURIComponent(tok), location.href).href; }
  // สร้างไฟล์ + อัปเข้าคลัง — rows: [{itemId, certNo, data}] · คืน {fails}
  async function generate(o) {
    var tpl = o.tpl, A = o.assets || await assets(tpl), pr = o.pr, from = o.from || 5, to = o.to || 98, fails = [], tok = {};
    if (o.qr && (tpl.fields || []).some(function (f) { return f.k === 'qr'; })) tok = (await apiCall('certVerifyTokens', { certId: o.certId, itemIds: o.rows.map(function (r) { return r.itemId; }) })).tokens || {};
    var pdf = o.fmt === 'pdf', land = tpl.orient !== 'p';
    for (var i = 0; i < o.rows.length; i++) {
      var r = o.rows[i], s0 = from + (to - from) * i / o.rows.length, seg = (to - from) / o.rows.length, nm = r.data.name || '';
      try {
        if (pr) pr.setProgress(s0, (i + 1) + '/' + o.rows.length + ': สร้างเกียรติบัตรของ ' + nm);
        var d = Object.assign({}, r.data, { no: r.certNo || r.data.no || '', qr: tok[r.itemId] ? verifyUrl(tok[r.itemId]) : '' });
        var cv = await render(tpl, A, d, { noQr: !o.qr });
        var blob = pdf ? await toPdf(cv, land) : await toBlob(cv, 'image/jpeg', 0.9), mime = pdf ? 'application/pdf' : 'image/jpeg';
        var file = new File([blob], ((r.certNo || '') + ' ' + nm).trim().replace(/[\\/:*?"<>|]/g, ' ') + (pdf ? '.pdf' : '.jpg'), { type: mime });
        var fp = await apiCall('certItemFilePrepare', Object.assign({ certId: o.certId, itemId: r.itemId, fileName: file.name, mimeType: mime, fileSize: file.size }, directUploadParams()));
        var u = await sendPreparedFileProgress(fp, file, pr, s0 + seg * 0.2, s0 + seg * 0.9, (i + 1) + '/' + o.rows.length + ': อัปโหลดของ ' + nm, { mimeType: mime });
        await apiCall('certItemFileFinalize', { certId: o.certId, itemId: r.itemId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, originalName: file.name, mimeType: mime, via: u.via, fallbackReason: u.fallbackReason || '' });
      } catch (e) { fails.push(nm + ': ' + (e && e.message)); }
    }
    return { fails: fails };
  }

  // ---------- เลือกเทมเพลต ----------
  /* 2.45.2: หน้าเต็มจอ — ปุ่มกลับเป็น .modal-close-x ให้ปุ่ม Back ของเบราว์เซอร์ / มือถือ (BackNav) กดแทนได้ */
  function fBar(back, title) { return '<div class="ct-fbar"><button type="button" class="ct-back modal-close-x" data-x>' + ic('fa-arrow-left') + ' ' + esc(back) + '</button><b>' + esc(title) + '</b></div>' + (window.innerWidth < 768 ? '<div class="ct-mobw">' + ic('fa-tablet-screen-button') + ' <span>หน้าจอโทรศัพท์เล็กเกินไปสำหรับการออกแบบ แนะนำให้ใช้แท็บเล็ตหรือคอมพิวเตอร์</span></div>' : ''); }
  function thumbHtml(t) {
    return '<button type="button" class="ct-card" data-tp="' + esc(t.id) + '">' + (t.thumb ? '<img src="' + esc(t.thumb) + '" alt="">' : '<span class="ct-ph" data-pv="' + esc(t.id) + '"></span>') +
      '<b>' + esc(t.name) + '</b><small>' + (t.scope === 'global' ? (t.mine ? 'แชร์ลงคลังแล้ว' : 'คลังเทมเพลต' + (t.owner ? ' · ' + esc(t.owner) : '')) : t.scope === 'preset' ? 'คลังเทมเพลต · แบบพื้นฐาน' : 'ของฉัน') + '</small></button>';
  }
  // pick({title}) → tpl (หรือ null)
  function pick(o) {
    o = o || {};
    return new Promise(async function (res) {
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      if (o.studio) m.classList.add('ct-studio');
      m.innerHTML = '<div class="modal-box ct-pick" style="text-align:left">' + (o.studio ? fBar('กลับคลังเกียรติบัตร', o.title || 'สตูดิโอเกียรติบัตร') + '<div class="ct-sub">ออกแบบ · ทดลองสร้าง · เก็บไว้ใช้ตอนออกเกียรติบัตร — กดการ์ดเพื่อเปิด · กดปุ่ม <span class="ct-ici">' + ic('fa-copy') + '</span> เพื่อทำสำเนาไปแก้เป็นของตัวเอง</div>' : '<button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-swatchbook') + ' ' + esc(o.title || 'เลือกเทมเพลตเกียรติบัตร') + '</h3>') +
        '<div class="ct-ptabs"><button type="button" class="on" data-pt="all">ทั้งหมด</button><button type="button" data-pt="global">คลังเทมเพลต</button><button type="button" data-pt="mine">ของฉัน</button><span style="flex:1"></span><button type="button" class="btn btn-secondary btn-sm" data-new>' + ic('fa-plus') + ' สร้างเทมเพลตใหม่</button></div>' +
        '<div class="ct-grid" id="ctGrid"><div class="loading">กำลังโหลด...</div></div></div>';
      document.body.appendChild(m); showModalEl(m);
      var tab = o.studio ? 'mine' : 'all', L = null, done = false;
      if (o.studio) m.querySelectorAll('[data-pt]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-pt') === tab); });
      function close(v) { if (done) return; done = true; hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(v || null); }
      async function paint() {
        var items = (L.items || []).concat(PRESETS).filter(function (t) { return tab === 'all' || (tab === 'mine' ? t.mine && t.scope !== 'preset' : tab === 'global' ? t.scope === 'global' || t.scope === 'preset' : t.scope === tab); }); // 2.45.1: ของฉัน = ที่ฉันสร้าง (รวมที่แชร์เป็นกลาง)
        var gr = m.querySelector('#ctGrid');
        gr.innerHTML = items.length ? items.map(function (t) { return '<div class="ct-cw">' + thumbHtml(t) + (t.canEdit ? '<button type="button" class="ct-edb" data-ed="' + esc(t.id) + '" title="แก้ไข">' + ic('fa-pen') + '</button>' : '') + (o.studio ? '<button type="button" class="ct-edb cp" data-cp="' + esc(t.id) + '" title="ทำสำเนาเป็นของฉัน">' + ic('fa-copy') + '</button>' : '') + '</div>'; }).join('') : '<p class="pj-mut">' + (o.studio && tab === 'mine' ? 'ยังไม่มีเทมเพลตของคุณ — กด "สร้างเทมเพลตใหม่" หรือทำสำเนาจากคลังเทมเพลต' : 'ยังไม่มีเทมเพลต') + '</p>';
        for (var i = 0; i < PRESETS.length; i++) { var ph = gr.querySelector('[data-pv="' + PRESETS[i].id + '"]'); if (ph) { var cv = await render(PRESETS[i], { logo: await logo() }, SAMPLE, { scale: 0.12 }); ph.replaceWith(cv); } }
      }
      try { L = await list(true); } catch (e) { m.querySelector('#ctGrid').innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; return; }
      paint();
      m.addEventListener('click', async function (ev) {
        var t = ev.target, b;
        if (t.closest('[data-x]') || (t === m && !o.studio)) return close(null);
        if ((b = t.closest('[data-pt]'))) { tab = b.getAttribute('data-pt'); m.querySelectorAll('[data-pt]').forEach(function (x) { x.classList.toggle('on', x === b); }); paint(); return; }
        if ((b = t.closest('[data-cp]'))) { var ct = L.items.concat(PRESETS).filter(function (x) { return x.id === b.getAttribute('data-cp'); })[0]; if (!ct) return; m.style.visibility = 'hidden'; var sv0 = await editor(ct, { copy: true, back: o.studio ? 'กลับสตูดิโอ' : 'กลับ' }); m.style.visibility = ''; if (sv0) { L = await list(true); tab = 'mine'; m.querySelectorAll('[data-pt]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-pt') === 'mine'); }); paint(); } return; }
        if (o.studio && (b = t.closest('[data-tp]')) && !t.closest('[data-ed]')) { var st0 = L.items.concat(PRESETS).filter(function (x) { return x.id === b.getAttribute('data-tp'); })[0]; if (!st0) return; m.style.visibility = 'hidden'; var sv1 = await editor(st0, st0.canEdit ? { back: 'กลับสตูดิโอ' } : { view: true, back: 'กลับสตูดิโอ' }); m.style.visibility = ''; if (sv1) { L = await list(true); tab = 'mine'; m.querySelectorAll('[data-pt]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-pt') === 'mine'); }); paint(); } return; }
        if (t.closest('[data-new]') || (b = t.closest('[data-ed]'))) {
          var et = b && b.hasAttribute('data-ed') ? L.items.filter(function (x) { return x.id === b.getAttribute('data-ed'); })[0] : null;
          m.style.visibility = 'hidden'; var sv = await editor(et, { back: o.studio ? 'กลับสตูดิโอ' : 'กลับ' }); m.style.visibility = '';
          if (sv) { L = await list(true); if (o.studio) { tab = 'mine'; m.querySelectorAll('[data-pt]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-pt') === 'mine'); }); } paint(); } return;
        }
        if ((b = t.closest('[data-tp]'))) { var id = b.getAttribute('data-tp'); var tp = L.items.concat(PRESETS).filter(function (x) { return x.id === id; })[0]; close(tp); }
      });
    });
  }

  // ---------- ตัวแก้ไขเทมเพลต ----------
  function imgToDataUrl(file, maxW, type) {
    return new Promise(function (ok, no) {
      var fr = new FileReader(); fr.onerror = function () { no(new Error('อ่านไฟล์ไม่สำเร็จ')); };
      fr.onload = async function () { try { var im = await loadImg(fr.result), s = Math.min(1, maxW / im.width), cv = document.createElement('canvas'); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s); var g = cv.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); } g.drawImage(im, 0, 0, cv.width, cv.height); ok({ url: cv.toDataURL(type, 0.88), w: im.width, h: im.height }); } catch (e) { no(e); } };
      fr.readAsDataURL(file);
    });
  }
  // editor(tpl|null) → Promise<saved id | null>
  // 2.45.1: opt.copy = ทำสำเนาเป็นของฉัน (พื้นหลัง / ลายเซ็นตามต้นฉบับ) · opt.view = เปิดดู / ทดลองสร้างอย่างเดียว (แก้ไม่ได้)
  function editor(src, opt) {
    opt = opt || {};
    return new Promise(async function (res) {
      var L = await list(), mgr = !!L.sigAdmin, from = '';
      var T = src ? JSON.parse(JSON.stringify(src)) : { id: '', name: '', scope: 'mine', orient: 'l', base: 'classic', color: '#1d4ed8', fields: stdFields('#1d4ed8'), hasBg: false };
      var A = { bg: null, sigs: {}, logo: await logo() }, bgNew = null, sel = 0, done = false, RO = !!opt.view && src && src.scope !== 'preset';
      if (T.id && T.scope !== 'preset') { try { var a = await assets(T); A.bg = a.bg; A.sigs = a.sigs; } catch (e) { showToast(e.message, true); } }
      if (src && (src.scope === 'preset' || opt.copy)) {
        if (opt.copy && src.scope !== 'preset') { from = src.id; if (src.hasBg) { try { bgNew = (await apiCall('ctplAssets', { id: src.id })).bg || null; } catch (e) { bgNew = null; } } }
        T.id = ''; T.scope = 'mine'; T.name = 'สำเนา ' + src.name; T.canEdit = true; RO = false;
      }
      var SD = Object.assign({}, SAMPLE), WM = true; // ข้อมูลทดลอง (ไม่บันทึก)
      var m = document.createElement('div'); m.className = 'modal-backdrop ct-edm';
      m.innerHTML = '<div class="modal-box ct-ed" style="text-align:left">' + fBar(opt.back || 'กลับ', RO ? 'ดูเทมเพลต' : T.id ? 'แก้ไขเทมเพลต' : 'สร้างเทมเพลต') + '<div class="ct-edh"><h3>' + ic('fa-swatchbook') + ' ' + (T.id ? 'แก้ไขเทมเพลต' : 'สร้างเทมเพลตเกียรติบัตร') + '</h3><span style="flex:1"></span><button type="button" class="btn btn-secondary btn-sm" data-full title="ดูเกียรติบัตรทั้งใบพอดีจอ">' + ic('fa-expand') + ' ดูเต็มจอ</button><button type="button" class="btn btn-ghost btn-sm" data-x>ยกเลิก</button><button type="button" class="btn btn-primary btn-sm" data-save>' + ic('fa-floppy-disk') + ' บันทึกเทมเพลต</button></div>' +
        '<div class="ct-add">เพิ่มช่อง: ' + ['name', 'cls', 'award', 'comp', 'act', 'date', 'no', 'role', 'text', 'qr'].map(function (k) { return '<button type="button" data-add="' + k + '">' + (k === 'text' ? ic('fa-font') + ' ข้อความเอง' : k === 'qr' ? ic('fa-qrcode') + ' QR ตรวจสอบ' : esc(KINDS[k][0].replace(/^[^{]*/, '') || KINDS[k][1])) + '</button>'; }).join('') + (mgr ? '<button type="button" data-add="sig" class="sig">' + ic('fa-signature') + ' ลายเซ็น</button>' : '') + '</div>' +
        '<div class="ct-body"><div class="ct-stagew"><div class="ct-stage" id="ctStage"><canvas id="ctCv"></canvas><div id="ctOv"></div></div><p class="pj-mut ct-tip">ลากช่องไปวาง · ลากมุมขวาล่างเพื่อย่อ/ขยาย · ปุ่มลูกศรบนคีย์บอร์ดขยับทีละนิด</p></div><div class="ct-side" id="ctSide"></div></div></div>';
      document.body.appendChild(m); showModalEl(m);
      if (RO) { var sb1 = m.querySelector('[data-save]'); if (sb1) sb1.hidden = true; }
      var cvEl = m.querySelector('#ctCv'), ov = m.querySelector('#ctOv'), side = m.querySelector('#ctSide'), stage = m.querySelector('#ctStage');
      var S0 = JSON.stringify(T), UNDO = [];
      function dirty() { return !RO && (JSON.stringify(T) !== S0 || (bgNew !== null && !opt.copy)); }
      async function tryClose() { if (done) return; if (dirty() && !(await askConfirm('ยังไม่ได้บันทึกเทมเพลต ออกโดยไม่บันทึกเลยไหม?', 'ยังไม่ได้บันทึก'))) return; close(null); }
      function onKey(ev) { if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && (ev.key === 'z' || ev.key === 'Z') && !/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) && UNDO.length) { ev.preventDefault(); var u = UNDO.pop(); T.fields.splice(Math.min(u.i, T.fields.length), 0, u.f); sel = Math.min(u.i, T.fields.length - 1); all(); showToast('เรียกคืนช่องแล้ว'); } }
      function delSel() { var f = T.fields[sel]; if (!f || locked(f)) return; UNDO.push({ i: sel, f: f }); if (UNDO.length > 20) UNDO.shift(); T.fields.splice(sel, 1); sel = Math.max(0, sel - 1); all(); showToast('ลบช่องแล้ว · กด Ctrl+Z เพื่อเรียกคืน'); }
      document.addEventListener('keydown', onKey);
      function close(v) { if (done) return; done = true; document.removeEventListener('keydown', onKey); hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(v); }
      /* 2.45.4: ดูเต็มจอ — วาดทั้งใบพอดีจอ ไม่ต้องเลื่อน (ใช้ข้อมูลทดลอง · ไม่มีกรอบช่อง) */
      async function fullView() {
        var fv = document.createElement('div'); fv.className = 'modal-backdrop ct-fullv';
        fv.innerHTML = '<button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><div class="ct-fullc"><div class="loading">กำลังวาด...</div></div><p class="ct-fullh">กด ✕ · Esc หรือคลิกพื้นที่ว่างเพื่อกลับไปแก้ต่อ</p>';
        document.body.appendChild(fv); showModalEl(fv);
        function fx() { document.removeEventListener('keydown', fk, true); hideModalEl(fv); setTimeout(function () { fv.remove(); }, 300); }
        function fk(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fx(); } }
        document.addEventListener('keydown', fk, true);
        fv.addEventListener('click', function (e) { if (e.target.closest('[data-x]') || !e.target.closest('canvas')) fx(); });
        try { var cvF = await render(T, A, Object.assign({ no: 'ตัวอย่าง', qr: 'https://example.invalid/verify' }, SD), { scale: 0.75 }); var box = fv.querySelector('.ct-fullc'); box.innerHTML = ''; box.appendChild(cvF); } catch (e) { fv.querySelector('.ct-fullc').innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; }
      }
      var rt = 0;
      async function redraw() { var my = ++rt; var cv = await render(T, A, SD, { scale: 0.5 }); if (my !== rt) return; cvEl.width = cv.width; cvEl.height = cv.height; cvEl.getContext('2d').drawImage(cv, 0, 0); }
      function locked(f) { return RO || (f.k === 'sig' && !mgr); }
      function paintOv() {
        stage.style.aspectRatio = T.orient === 'p' ? '1654 / 2339' : '2339 / 1654';
        ov.innerHTML = T.fields.map(function (f, i) { return '<div class="ct-box' + (i === sel ? ' on' : '') + (locked(f) ? ' lock' : '') + '" data-fi="' + i + '" style="left:' + f.x * 100 + '%;top:' + f.y * 100 + '%;width:' + f.w * 100 + '%;height:' + f.h * 100 + '%"><span>' + esc(f.k === 'qr' ? 'QR' : f.k === 'sig' ? 'ลายเซ็น' : (f.tx || KINDS[f.k][0])) + '</span>' + (locked(f) ? '' : '<i class="ct-rs" data-rs="' + i + '"></i>' + (i === sel ? '<b class="ct-bx" data-bx title="ลบช่องนี้">' + ic('fa-xmark') + '</b>' : '')) + '</div>'; }).join('');
      }
      function fOpt(v, L2) { return L2.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }
      function paintSide() {
        var f = T.fields[sel];
        var tryBox = '<div class="ct-sec ct-try"><b>' + ic('fa-flask') + ' ข้อมูลทดลอง</b> <small class="pj-mut">(ไม่บันทึก · ลองชื่อยาว ๆ ดูว่าล้นช่องไหม)</small>' +
          [['name', 'ชื่อ'], ['cls', 'ชั้น / ห้อง'], ['award', 'รางวัล / ผล'], ['act', 'ชื่อกิจกรรม'], ['date', 'วันที่ (ค.ศ. ปปปป-ดด-วว)']].map(function (o2) { return '<label class="ev-lb">' + o2[1] + '</label><input type="text" data-sd="' + o2[0] + '" value="' + esc(SD[o2[0]] || '') + '">'; }).join('') +
          '<label class="ev-sw" style="margin-top:6px"><input type="checkbox" id="ctWm"' + (WM ? ' checked' : '') + '> <span>ใส่ลายน้ำ "ตัวอย่าง"</span></label>' +
          '<div class="ct-r2" style="margin-top:6px"><button type="button" class="btn btn-secondary btn-sm" data-try="jpg">' + ic('fa-image') + ' ทดลองสร้าง JPG</button><button type="button" class="btn btn-secondary btn-sm" data-try="pdf">' + ic('fa-file-pdf') + ' PDF</button></div></div>';
        if (RO) { side.innerHTML = '<div class="ct-sec"><b>' + esc(T.name) + '</b><p class="pj-mut" style="margin:4px 0 0">' + (T.scope === 'global' ? 'คลังเทมเพลต' + (T.owner ? ' · โดย ' + esc(T.owner) : '') : '') + ' — เปิดดู / ทดลองสร้างได้ · ต้องการแก้ให้กด "ทำสำเนา"</p><button type="button" class="btn btn-primary btn-sm" data-mkcopy style="margin-top:8px">' + ic('fa-copy') + ' ทำสำเนาเป็นของฉัน</button></div>' + tryBox; return; }
        side.innerHTML = tryBox + '<div class="ct-sec"><label class="ev-lb">ชื่อเทมเพลต *</label><input type="text" id="ctName" maxlength="120" value="' + esc(T.name) + '" placeholder="เช่น ศิลปหัตถกรรม 72 (เขียว)">' +
          '<label class="ev-lb">ใครใช้ได้</label><div class="ev-seg"><button type="button" data-sc="mine" class="' + (T.scope !== 'global' ? 'on' : '') + '">เฉพาะฉัน</button><button type="button" data-sc="global" class="' + (T.scope === 'global' ? 'on' : '') + '" title="แชร์ให้ครูทุกคนใช้ · คนอื่นทำสำเนาไปแก้ได้ · แก้ / ลบได้เฉพาะคุณกับผู้ดูแล">แชร์ลงคลังเทมเพลต</button></div>' +
          '<label class="ev-lb">แนวกระดาษ</label><div class="ev-seg"><button type="button" data-or="l" class="' + (T.orient !== 'p' ? 'on' : '') + '">แนวนอน</button><button type="button" data-or="p" class="' + (T.orient === 'p' ? 'on' : '') + '">แนวตั้ง</button></div>' +
          '<label class="ev-lb">พื้นหลัง</label><div class="ct-bgrow">' + (A.bg ? '<span class="ct-bgok">' + ic('fa-image') + ' ภาพที่อัป</span><button type="button" class="btn btn-ghost btn-sm" data-bgrm>เอาออก</button>' :
            '<select id="ctBase">' + [['classic', 'ทองหรู'], ['plain', 'กรอบเรียบ'], ['side', 'แถบข้าง'], ['none', 'ว่าง (สีขาว)']].map(function (b) { return '<option value="' + b[0] + '"' + (T.base === b[0] ? ' selected' : '') + '>' + b[1] + '</option>'; }).join('') + '</select><input type="color" id="ctCol" value="' + esc(T.color || '#1d4ed8') + '">') +
          '<label class="btn btn-secondary btn-sm ct-up">' + ic('fa-upload') + ' อัปภาพ (Canva)<input type="file" accept="image/png,image/jpeg,image/webp" id="ctBg" hidden></label></div><small class="pj-mut">ภาพ A4 PNG/JPG — ส่งออกจาก Canva แบบไม่มีชื่อคน แล้ววางช่องทับ</small></div>' +
          '<div class="ct-sec"><b>ช่องบนเกียรติบัตร</b><div class="ct-flist">' + T.fields.map(function (x, i) { return '<button type="button" data-sel="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + (x.k === 'qr' ? ic('fa-qrcode') + ' QR' : x.k === 'sig' ? ic('fa-signature') + ' ลายเซ็น' + (locked(x) ? ' ' + ic('fa-lock') : '') : esc(x.tx || KINDS[x.k][0])) + '</button>'; }).join('') + '</div></div>' +
          (f ? '<div class="ct-sec"><b>ตั้งค่าช่อง</b>' + (locked(f) ? '<p class="pj-mut">' + ic('fa-lock') + ' ช่องลายเซ็น — เพิ่ม / ลบ / ย้ายได้เฉพาะผู้ดูแล</p>' :
            f.k === 'qr' ? '<label class="ev-sw"><input type="checkbox" id="ctQb"' + (f.qrBg !== false ? ' checked' : '') + '> <span>พื้นขาวรอบ QR</span></label><p class="pj-mut" style="font-size:.84rem">สแกนแล้วเปิดหน้าตรวจสอบเกียรติบัตร (รหัสสุ่มเฉพาะใบ)</p>' :
            f.k === 'sig' ? '<label class="ev-lb">ภาพลายเซ็น</label><select id="ctSig">' + (L.sigs || []).map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === f.sigId ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select><button type="button" class="btn btn-ghost btn-sm" data-sigm>' + ic('fa-signature') + ' จัดการลายเซ็น</button>' :
            '<label class="ev-lb">ข้อความ <small>(ใส่ {ชื่อ} {ชั้น/ห้อง} {ผล} {รางวัล} {อันดับ} {รายการแข่งขัน} {ชื่อกิจกรรม} {วันที่} {เลขที่} {บทบาท} {โรงเรียน} {ผู้ลงนาม} {ตำแหน่งผู้ลงนาม})</small></label><input type="text" id="ctTx" maxlength="300" value="' + esc(f.tx || KINDS[f.k][0]) + '">' +
            '<div class="ct-r2"><div><label class="ev-lb">ฟอนต์</label><select id="ctFont">' + fOpt(f.font || 'Sarabun', FONTS) + '</select></div><div><label class="ev-lb">ขนาด</label><input type="number" id="ctSize" min="8" max="300" value="' + Math.round(f.size * 1000) + '"></div></div>' +
            '<div class="ct-r2"><div><label class="ev-lb">สี</label><input type="color" id="ctColor" value="' + esc(f.color || '#0f172a') + '"></div><div><label class="ev-lb">ตัวหนา</label><label class="ev-sw"><input type="checkbox" id="ctBold"' + (f.bold ? ' checked' : '') + '> <span>หนา</span></label></div></div>' +
            '<label class="ev-lb">จัดวาง</label><div class="ev-seg">' + [['l', 'ซ้าย'], ['c', 'กลาง'], ['r', 'ขวา']].map(function (a) { return '<button type="button" data-al="' + a[0] + '" class="' + ((f.align || 'c') === a[0] ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>' +
            '<label class="ev-sw" style="margin-top:6px"><input type="checkbox" id="ctFit"' + (f.fit !== false ? ' checked' : '') + '> <span>ข้อความยาวให้ย่ออัตโนมัติ</span></label>') +
            (locked(f) ? '' : '<button type="button" class="btn btn-ghost btn-sm pj-danger" data-del style="margin-top:8px">' + ic('fa-trash-can') + ' ลบช่องนี้</button>') + '</div>' : '') +
          (T.id && T.canEdit !== false ? '<div class="ct-sec"><button type="button" class="btn btn-ghost btn-sm pj-danger" data-tdel>' + ic('fa-trash-can') + ' ลบเทมเพลตนี้</button></div>' : '');
      }
      function all() { paintOv(); paintSide(); redraw(); }
      all();
      var qd = null;
      function soon() { clearTimeout(qd); qd = setTimeout(redraw, 120); }
      side.addEventListener('input', function (ev) {
        var f = T.fields[sel], t = ev.target;
        if (t.id === 'ctName') { T.name = t.value; return; }
        if (t.hasAttribute('data-sd')) { SD[t.getAttribute('data-sd')] = t.value; if (t.getAttribute('data-sd') === 'date') SD.dateTh = ''; soon(); return; }
        if (!f) return;
        if (t.id === 'ctTx') { f.tx = t.value; paintOv(); var fl = side.querySelectorAll('[data-sel]')[sel]; if (fl) fl.textContent = t.value; }
        if (t.id === 'ctSize') f.size = Math.max(8, Math.min(300, +t.value || 30)) / 1000;
        if (t.id === 'ctColor') f.color = t.value;
        soon();
      });
      side.addEventListener('change', async function (ev) {
        var f = T.fields[sel], t = ev.target;
        if (t.id === 'ctWm') { WM = t.checked; return; }
        if (t.id === 'ctBase') { T.base = t.value; return redraw(); }
        if (t.id === 'ctCol') { T.color = t.value; return redraw(); }
        if (t.id === 'ctBg' && t.files[0]) { try { var r2 = await imgToDataUrl(t.files[0], 2339, t.files[0].type === 'image/png' ? 'image/png' : 'image/jpeg'); if (r2.url.length > 5.5e6) r2 = await imgToDataUrl(t.files[0], 2339, 'image/jpeg'); bgNew = r2.url; A.bg = await loadImg(r2.url); T.orient = r2.w < r2.h ? 'p' : 'l'; all(); } catch (e) { showToast(e.message, true); } return; }
        if (!f) return;
        if (t.id === 'ctFont') f.font = t.value; if (t.id === 'ctBold') f.bold = t.checked; if (t.id === 'ctFit') f.fit = t.checked; if (t.id === 'ctQb') f.qrBg = t.checked;
        if (t.id === 'ctSig') f.sigId = t.value;
        redraw();
      });
      m.addEventListener('click', async function (ev) {
        var t = ev.target, b;
        if (t.closest('[data-x]')) { tryClose(); return; }
        if (t.closest('[data-full]')) { fullView(); return; }
        if ((b = t.closest('[data-try]'))) { // ทดลองสร้าง — วาดในเครื่อง ไม่บันทึก ไม่ออกเลขที่
          b.disabled = true;
          try {
            var cvT = await render(T, A, Object.assign({ no: 'ตัวอย่าง', qr: 'https://example.invalid/verify' }, SD), {}), gT = cvT.getContext('2d');
            if (WM) { gT.save(); gT.translate(cvT.width / 2, cvT.height / 2); gT.rotate(-Math.PI / 7); gT.font = '700 ' + Math.round(cvT.height * 0.16) + 'px "Sarabun", sans-serif'; gT.fillStyle = 'rgba(220,38,38,.16)'; gT.textAlign = 'center'; gT.textBaseline = 'middle'; gT.fillText('ตัวอย่าง', 0, 0); gT.restore(); }
            var fn = 'ทดลอง-' + String(T.name || 'เทมเพลต').replace(/[\\/:*?"<>|\s]+/g, '-');
            if (b.getAttribute('data-try') === 'pdf') downloadBlob(await toPdf(cvT, T.orient !== 'p'), fn + '.pdf'); else downloadBlob(await toBlob(cvT, 'image/jpeg', 0.92), fn + '.jpg');
          } catch (e2) { showToast('สร้างไม่สำเร็จ: ' + e2.message, true); } finally { b.disabled = false; }
          return;
        }
        if (t.closest('[data-mkcopy]')) { from = T.scope !== 'preset' ? T.id : ''; if (from && T.hasBg) { try { bgNew = (await apiCall('ctplAssets', { id: from })).bg || null; } catch (e3) { bgNew = null; } } T.id = ''; T.scope = 'mine'; T.name = 'สำเนา ' + T.name; RO = false; m.querySelector('.ct-edh h3').innerHTML = ic('fa-swatchbook') + ' สร้างเทมเพลตเกียรติบัตร'; var sb0 = m.querySelector('[data-save]'); if (sb0) sb0.hidden = false; all(); return; }
        if ((b = t.closest('[data-add]'))) {
          var k = b.getAttribute('data-add'), f;
          if (k === 'qr') f = F('qr', 0.86, 0.78, 0.075, 0.106, 0.02, { qrBg: true });
          else if (k === 'sig') { if (!(L.sigs || []).length) { showToast('ยังไม่มีภาพลายเซ็น — กด "จัดการลายเซ็น" เพิ่มก่อน', true); await sigManager(); L = await list(true); if (!(L.sigs || []).length) return; } f = F('sig', 0.39, 0.74, 0.22, 0.1, 0.02, { sigId: L.sigs[0].id }); }
          else f = F(k, 0.25, 0.45, 0.5, 0.06, 0.03);
          if (T.orient === 'p' && (k === 'qr')) { f.w = 0.106; f.h = 0.075; }
          T.fields.push(f); sel = T.fields.length - 1; all(); return;
        }
        if ((b = t.closest('[data-sel]'))) { sel = +b.getAttribute('data-sel'); paintOv(); paintSide(); return; }
        if ((b = t.closest('[data-sc]')) && !b.disabled) { T.scope = b.getAttribute('data-sc'); paintSide(); return; }
        if ((b = t.closest('[data-or]'))) { T.orient = b.getAttribute('data-or'); T.fields.forEach(function (f2) { if (f2.k === 'qr') { var s = Math.min(f2.w * dims(T)[0], f2.h * dims(T)[1]); f2.w = s / dims(T)[0]; f2.h = s / dims(T)[1]; } }); all(); return; }
        if ((b = t.closest('[data-al]'))) { T.fields[sel].align = b.getAttribute('data-al'); paintSide(); redraw(); return; }
        if (t.closest('[data-bgrm]')) { A.bg = null; bgNew = ''; all(); return; }
        if (t.closest('[data-del]')) { delSel(); return; }
        if (t.closest('[data-sigm]')) { await sigManager(); L = await list(true); paintSide(); return; }
        if (t.closest('[data-tdel]')) { if (!(await askConfirm('ลบเทมเพลต "' + esc(T.name) + '"? (เกียรติบัตรที่สร้างไปแล้วไม่หาย)', 'ลบเทมเพลต'))) return; var rd = await withProgress('กำลังลบ', function () { return apiCall('ctplDelete', { id: T.id }); }, { successLabel: 'ลบแล้ว' }); if (rd.ok) { LIST = rd.data; close(T.id); } return; }
        if (t.closest('[data-save]')) {
          if (!T.name.trim()) { showToast('กรุณาตั้งชื่อเทมเพลต', true); side.querySelector('#ctName').focus(); return; }
          var th = await render(T, A, SAMPLE, { scale: 0.15 }), thumb = th.toDataURL('image/jpeg', 0.7);
          var p = { id: T.id, name: T.name.trim(), scope: T.scope, orient: T.orient, base: T.base, color: T.color, fields: T.fields, thumb: thumb, from: from };
          if (bgNew !== null) p.bg = bgNew;
          var r = await withProgress('กำลังบันทึกเทมเพลต', function () { return apiCall('ctplSave', p); }, { successLabel: 'บันทึกแล้ว' });
          if (r.ok) { LIST = r.data.list; close(r.data.id); }
        }
      });
      // ลาก/ย่อขยาย
      var drag = null;
      ov.addEventListener('pointerdown', function (ev) {
        if (ev.target.closest('[data-bx]')) { ev.preventDefault(); delSel(); return; }
        var bx = ev.target.closest('[data-fi]'); if (!bx) return; var i = +bx.getAttribute('data-fi'), f = T.fields[i];
        if (sel !== i) { sel = i; paintOv(); paintSide(); bx = ov.querySelector('[data-fi="' + i + '"]'); }
        if (locked(f)) return;
        var r = stage.getBoundingClientRect(); drag = { i: i, rs: !!ev.target.closest('[data-rs]'), sx: ev.clientX, sy: ev.clientY, f0: Object.assign({}, f), rw: r.width, rh: r.height, el: bx };
        ov.setPointerCapture(ev.pointerId); ev.preventDefault();
      });
      ov.addEventListener('pointermove', function (ev) {
        if (!drag) return; var f = T.fields[drag.i], dx = (ev.clientX - drag.sx) / drag.rw, dy = (ev.clientY - drag.sy) / drag.rh;
        if (drag.rs) { f.w = Math.max(0.02, Math.min(1 - f.x, drag.f0.w + dx)); f.h = Math.max(0.015, Math.min(1 - f.y, drag.f0.h + dy)); if (f.k === 'qr') { var px = Math.max(f.w * drag.rw, f.h * drag.rh); f.w = px / drag.rw; f.h = px / drag.rh; } }
        else { f.x = Math.max(0, Math.min(1 - f.w, drag.f0.x + dx)); f.y = Math.max(0, Math.min(1 - f.h, drag.f0.y + dy)); }
        drag.el.style.left = f.x * 100 + '%'; drag.el.style.top = f.y * 100 + '%'; drag.el.style.width = f.w * 100 + '%'; drag.el.style.height = f.h * 100 + '%';
      });
      ov.addEventListener('pointerup', function () { if (drag) { drag = null; redraw(); } });
      m.addEventListener('keydown', function (ev) {
        if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return; var f = T.fields[sel]; if (!f || locked(f)) return;
        var st = ev.shiftKey ? 0.01 : 0.002, k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[ev.key]; if (!k) return;
        ev.preventDefault(); f.x = Math.max(0, Math.min(1 - f.w, f.x + k[0])); f.y = Math.max(0, Math.min(1 - f.h, f.y + k[1])); paintOv(); soon();
      });
    });
  }
  // ---------- ลายเซ็น (ผู้ดูแล) ----------
  function sigManager() {
    return new Promise(async function (res) {
      var L = await list(true);
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      function body() {
        return '<div class="modal-box" style="text-align:left;max-width:560px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-signature') + ' ภาพลายเซ็นสำหรับเทมเพลต</h3>' +
          '<p class="pj-mut" style="font-size:.88rem">ใช้ภาพ PNG พื้นโปร่งใส · เฉพาะผู้ดูแลเพิ่ม / เปลี่ยน / ลบได้ · ครูเลือกเทมเพลตที่มีลายเซ็นได้แต่แก้ช่องนี้ไม่ได้</p>' +
          ((L.sigs || []).map(function (s) { return '<div class="ct-sigr"><b>' + esc(s.name) + '</b><small>' + esc(s.title || '') + '</small><label class="btn btn-ghost btn-sm">' + ic('fa-arrows-rotate') + ' เปลี่ยนภาพ<input type="file" accept="image/png" data-sigimg="' + esc(s.id) + '" hidden></label><button type="button" class="btn btn-ghost btn-sm pj-danger" data-sigrm="' + esc(s.id) + '">' + ic('fa-trash-can') + '</button></div>'; }).join('') || '<p class="pj-mut">ยังไม่มีลายเซ็น</p>') +
          '<div class="ct-sigadd"><input type="text" id="sgN" placeholder="ชื่อเจ้าของลายเซ็น" maxlength="120"><input type="text" id="sgT" placeholder="ตำแหน่ง (ไม่บังคับ)" maxlength="160"><label class="btn btn-secondary btn-sm">' + ic('fa-upload') + ' เลือกภาพ PNG<input type="file" accept="image/png" id="sgF" hidden></label></div></div>';
      }
      m.innerHTML = body(); document.body.appendChild(m); showModalEl(m);
      var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(); };
      async function up(p) { var r = await withProgress('กำลังบันทึก', function () { return apiCall('ctplSigSave', p); }, { successLabel: 'บันทึกแล้ว' }); if (r.ok) { L = r.data; LIST = r.data; m.innerHTML = body(); } }
      m.addEventListener('click', async function (ev) { var b; if (ev.target.closest('[data-x]') || ev.target === m) return close(); if ((b = ev.target.closest('[data-sigrm]'))) { if (await askConfirm('ลบลายเซ็นนี้? เทมเพลตที่ใช้อยู่จะไม่มีลายเซ็นช่องนี้', 'ลบ')) up({ id: b.getAttribute('data-sigrm'), remove: true }); } });
      m.addEventListener('change', async function (ev) {
        var t = ev.target, f = t.files && t.files[0]; if (!f) return;
        if (f.type !== 'image/png') { showToast('ต้องเป็นไฟล์ PNG', true); return; }
        var d = (await imgToDataUrl(f, 900, 'image/png')).url;
        if (t.id === 'sgF') { var n = m.querySelector('#sgN').value.trim(); if (!n) { showToast('ใส่ชื่อเจ้าของลายเซ็นก่อน', true); t.value = ''; return; } up({ name: n, title: m.querySelector('#sgT').value.trim(), img: d }); }
        else if (t.hasAttribute('data-sigimg')) { var s = L.sigs.filter(function (x) { return x.id === t.getAttribute('data-sigimg'); })[0]; up({ id: s.id, name: s.name, title: s.title, img: d }); }
      });
    });
  }

  // ---------- ใส่ QR ลงไฟล์ที่อัปแล้ว ----------
  function b64bytes(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  var POS9 = [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.5, 0.5], [1, 0.5], [0, 1], [0.5, 1], [1, 1]];
  // o: {certId, items:[{id, name, certNo, file{mimeType}}]} · คืน true เมื่อทำแล้ว
  function stampModal(o) {
    return new Promise(async function (res) {
      var items = (o.items || []).filter(function (x) { return x.file && /image\/(jpeg|png)|pdf/.test(x.file.mimeType || ''); });
      if (!items.length) { showToast('ไม่มีไฟล์ JPG / PNG / PDF ให้ใส่ QR', true); return res(false); }
      await qrLib(); fontsCss();
      var S = { px: 0.97, py: 0.97, size: 0.09, bg: true, no: true }, prev = null, done = false;
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      m.innerHTML = '<div class="modal-box ct-stm" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-qrcode') + ' ใส่ QR ลงเกียรติบัตรที่อัปแล้ว</h3>' +
        '<div class="ct-stb"><div class="ct-stp"><div class="ct-pvw" id="stPv"><div class="loading">กำลังโหลดไฟล์ตัวอย่าง...</div></div><small class="pj-mut">ลาก QR บนภาพเพื่อย้ายได้ · ตัวอย่าง: ' + esc(items[0].name) + '</small></div>' +
        '<div class="ct-sts"><label class="ev-lb">ตำแหน่ง</label><div class="ct-9">' + POS9.map(function (p, i) { return '<button type="button" data-p9="' + i + '" class="' + (i === 8 ? 'on' : '') + '" aria-label="ตำแหน่ง ' + (i + 1) + '"></button>'; }).join('') + '</div>' +
        '<label class="ev-lb">ขนาด QR <small id="stSzL">9%</small></label><input type="range" id="stSz" min="5" max="20" value="9">' +
        '<label class="ev-sw"><input type="checkbox" id="stBg" checked> <span>พื้นขาวรอบ QR</span></label><label class="ev-sw"><input type="checkbox" id="stNo" checked> <span>เลขที่ใต้ QR</span></label>' +
        '<label class="ev-lb" style="margin-top:8px">ใส่ให้ (' + items.length + ' ไฟล์)</label><div class="ct-sub">' + items.map(function (x) { return '<label><input type="checkbox" data-si="' + esc(x.id) + '" checked> ' + esc(x.name) + ' <small>' + esc(x.certNo || '') + (x.hasPrev ? ' · มี QR แล้ว (ใส่ใหม่ทับ)' : '') + '</small></label>'; }).join('') + '</div>' +
        '<p class="pj-mut" style="font-size:.82rem">' + ic('fa-rotate-left') + ' ไฟล์เดิมเก็บไว้ — ย้อนกลับได้ที่รายชื่อในคลัง</p></div></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-go>' + ic('fa-qrcode') + ' ใส่ QR และอัปทับ</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      function close(v) { if (done) return; done = true; hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(v); }
      var pv = m.querySelector('#stPv'), tok0 = null;
      async function bytesOf(it) { var d = await apiCall('certItemFileBytes', { certId: o.certId, itemId: it.id }); return { bytes: b64bytes(d.base64), mime: d.mime || it.file.mimeType }; }
      function place(w, h) { var q = Math.round(Math.min(w, h) * S.size * (w > h ? 1 : 1.414)), blk = { w: q * (S.bg ? 1.14 : 1), h: q * (S.bg ? 1.14 : 1) + (S.no ? q * 0.17 : 0) }, mg = Math.min(w, h) * 0.03; return { q: q, x: mg + (w - blk.w - mg * 2) * S.px, y: mg + (h - blk.h - mg * 2) * S.py, bw: blk.w, bh: blk.h }; }
      async function stampImg(bytes, mime, url, no) {
        var im = await loadImg(URL.createObjectURL(new Blob([bytes], { type: mime }))), cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        var g = cv.getContext('2d'); g.drawImage(im, 0, 0); var P = place(cv.width, cv.height); g.drawImage(qrBlock(url, P.q, { bg: S.bg, no: S.no ? no : '' }), P.x, P.y, P.bw, P.bh); return cv;
      }
      async function stampPdf(bytes, url, no) {
        await loadScriptOnce('assets/pdf-lib.min.js');
        var doc = await PDFLib.PDFDocument.load(bytes), pg = doc.getPages()[0], sz = pg.getSize(), P = place(sz.width, sz.height);
        var blk = qrBlock(url, 600, { bg: S.bg, no: S.no ? no : '' }), png = await doc.embedPng(blk.toDataURL('image/png'));
        pg.drawImage(png, { x: P.x, y: sz.height - P.y - P.bh, width: P.bw, height: P.bh });
        return await doc.save();
      }
      async function paintPrev() {
        if (!prev) return;
        if (prev.pdf) { var w = 297, h = 210, P = place(w, h); pv.innerHTML = '<div class="ct-pdfpv"><span>' + ic('fa-file-pdf') + ' PDF หน้าแรก</span><div class="ct-qrph" style="left:' + P.x / w * 100 + '%;top:' + P.y / h * 100 + '%;width:' + P.bw / w * 100 + '%;height:' + P.bh / h * 100 + '%">QR</div></div>'; return; }
        var cv = await stampImg(prev.bytes, prev.mime, 'https://example.com/verify?t=preview', items[0].certNo || ''); cv.style.width = '100%'; cv.style.height = 'auto'; pv.innerHTML = ''; pv.appendChild(cv);
      }
      try { var b0 = await bytesOf(items[0]); prev = { bytes: b0.bytes, mime: b0.mime, pdf: /pdf/.test(b0.mime) }; paintPrev(); }
      catch (e) { pv.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; }
      // ลากบนตัวอย่าง
      var dg = false;
      function fromPt(ev) { var r = pv.getBoundingClientRect(); S.px = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); S.py = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)); m.querySelectorAll('[data-p9]').forEach(function (x) { x.classList.remove('on'); }); }
      pv.addEventListener('pointerdown', function (ev) { dg = true; pv.setPointerCapture(ev.pointerId); fromPt(ev); });
      pv.addEventListener('pointermove', function (ev) { if (dg) fromPt(ev); });
      pv.addEventListener('pointerup', function () { if (dg) { dg = false; paintPrev(); } });
      m.addEventListener('input', function (ev) { if (ev.target.id === 'stSz') { S.size = ev.target.value / 100; m.querySelector('#stSzL').textContent = ev.target.value + '%'; clearTimeout(tok0); tok0 = setTimeout(paintPrev, 150); } });
      m.addEventListener('change', function (ev) { if (ev.target.id === 'stBg') { S.bg = ev.target.checked; paintPrev(); } if (ev.target.id === 'stNo') { S.no = ev.target.checked; paintPrev(); } });
      m.addEventListener('click', async function (ev) {
        var t = ev.target, b;
        if (t.closest('[data-x]') || t === m) return close(false);
        if ((b = t.closest('[data-p9]'))) { var p = POS9[+b.getAttribute('data-p9')]; S.px = p[0]; S.py = p[1]; m.querySelectorAll('[data-p9]').forEach(function (x) { x.classList.toggle('on', x === b); }); paintPrev(); return; }
        if (!t.closest('[data-go]')) return;
        var pick = items.filter(function (x) { var c = m.querySelector('[data-si="' + x.id + '"]'); return c && c.checked; });
        if (!pick.length) { showToast('เลือกอย่างน้อย 1 ไฟล์', true); return; }
        done = true; hideModalEl(m); setTimeout(function () { m.remove(); }, 300);
        var r = await withProgress('กำลังใส่ QR', async function (pr) {
          var tok = (await apiCall('certVerifyTokens', { certId: o.certId, itemIds: pick.map(function (x) { return x.id; }) })).tokens || {}, fails = [];
          for (var i = 0; i < pick.length; i++) {
            var it = pick[i], s0 = 3 + 95 * i / pick.length, seg = 95 / pick.length;
            try {
              pr.setProgress(s0, (i + 1) + '/' + pick.length + ': ดึงไฟล์ของ ' + it.name);
              var bb = await bytesOf(it), url = verifyUrl(tok[it.id]), blob, mime = bb.mime, ext;
              if (/pdf/.test(mime)) { blob = new Blob([await stampPdf(bb.bytes, url, it.certNo || '')], { type: 'application/pdf' }); ext = '.pdf'; mime = 'application/pdf'; }
              else { var cv = await stampImg(bb.bytes, mime, url, it.certNo || ''); var png = /png/.test(mime); blob = await toBlob(cv, png ? 'image/png' : 'image/jpeg', 0.92); ext = png ? '.png' : '.jpg'; mime = png ? 'image/png' : 'image/jpeg'; }
              var file = new File([blob], ((it.certNo || '') + ' ' + it.name).trim().replace(/[\\/:*?"<>|]/g, ' ') + ext, { type: mime });
              var fp = await apiCall('certItemFilePrepare', Object.assign({ certId: o.certId, itemId: it.id, fileName: file.name, mimeType: mime, fileSize: file.size }, directUploadParams()));
              var u = await sendPreparedFileProgress(fp, file, pr, s0 + seg * 0.3, s0 + seg * 0.9, (i + 1) + '/' + pick.length + ': อัปไฟล์ของ ' + it.name, { mimeType: mime });
              await apiCall('certItemFileFinalize', { certId: o.certId, itemId: it.id, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, originalName: file.name, mimeType: mime, via: u.via, fallbackReason: u.fallbackReason || '', keepOld: true });
            } catch (e) { fails.push(it.name + ': ' + (e && e.message)); }
          }
          return { fails: fails, n: pick.length };
        }, { successLabel: 'ใส่ QR แล้ว', upload: true });
        if (r.ok && r.data.fails.length) showToast('ไม่สำเร็จ ' + r.data.fails.length + ' ไฟล์: ' + r.data.fails[0], true);
        res(true);
      });
    });
  }

  window.CertTpl = { PRESETS: PRESETS, SAMPLE: SAMPLE, list: list, assets: assets, render: render, generate: generate, pick: pick, editor: editor, sigManager: sigManager, stampModal: stampModal, thDate: thDate, resultOf: resultOf, toPdf: toPdf, fontsCss: fontsCss };
})();
