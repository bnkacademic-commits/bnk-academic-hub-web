/* 2.54.6: สรุปการส่งงาน › รายงานการส่งงาน (เจ้าหน้าที่ / ผู้ดูแลระบบ)
   เลือกประเภทงาน (หลายงาน) → สรุปว่ามีการส่งอะไร รายวิชาไหน แยกกลุ่มสาระ (ไม่มีเปอร์เซ็นต์)
   ติ๊กไฟล์ PDF ที่ต้องการให้ "หน้าปก" ไปอยู่ในภาคผนวก (ย่อ 1/2/4 ปกต่อหน้า) · กดรูปตาดูไฟล์ก่อนเลือก
   PDF: หน้าปก/สรุป = html2canvas + jsPDF · ภาคผนวก = pdf-lib วางหน้าแรกของไฟล์จริงลงในกรอบ (คมเท่าต้นฉบับ) */
(function () {
  'use strict';
  var PW = 794, PH = 1123, PT = 595.28 / PW;
  var S = { types: [], items: [], pick: {}, cover: {}, year: '', sem: '', group: '', per: 4, loaded: false };
  var loadTok = 0;
  var LS_KEY = 'bnkah_subrep';
  function esc(s) { return escapeHtml(String(s == null ? '' : s)); }
  function ic(n) { return '<i class="fa-solid ' + n + ' ui-icon" aria-hidden="true"></i>'; }
  function isStaff() { var s = getSession(); return !!s && s.role === 'admin'; }
  function semText(sem) { return sem === 'summer' ? 'ภาคฤดูร้อน' : sem ? 'ภาคเรียนที่ ' + sem : 'ทั้งปีการศึกษา'; }
  function loadPrefs() { try { var o = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); if (o && typeof o === 'object') { if (o.pick) S.pick = o.pick; if (o.per) S.per = o.per; } } catch (e) { /* ข้าม */ } }
  function savePrefs() { try { localStorage.setItem(LS_KEY, JSON.stringify({ pick: S.pick, per: S.per })); } catch (e) { /* ข้าม */ } }

  // ---------- จัดกลุ่ม: แถว = ครู + ช่องข้อมูลที่ทุกประเภทงานที่เลือกมีเหมือนกัน (เช่น รายวิชา) ----------
  function entries(v) { return (typeof fieldEntries === 'function' ? fieldEntries(v) : []).filter(function (e) { return e.type !== 'file'; }); }
  function norm(v) { return String(v || '').toLowerCase().replace(/[\s\-–—_.·]+/g, ''); }
  function build() {
    var typeIds = Object.keys(S.pick).filter(function (k) { return S.pick[k]; });
    var types = S.types.filter(function (t) { return typeIds.indexOf(t.id) !== -1; });
    var items = S.items.filter(function (x) { return typeIds.indexOf(x.categoryId) !== -1 && (!S.group || (x.subjectGroup || '') === S.group); });
    // หัวข้อที่ทุกประเภทงานมี (เทียบชื่อหัวข้อ) → ใช้จับคู่แถว
    var labelsByType = {};
    items.forEach(function (x) { var m = labelsByType[x.categoryId] || (labelsByType[x.categoryId] = {}); entries(x.values).forEach(function (e) { if (e.x) m[e.label] = 1; }); });
    var present = types.filter(function (t) { return labelsByType[t.id] && Object.keys(labelsByType[t.id]).length; }); // งานที่ไม่มีช่องให้กรอก ไม่ทำให้คอลัมน์รายวิชาหาย
    var common = [];
    if (present.length) Object.keys(labelsByType[present[0].id]).forEach(function (l) { if (present.every(function (t) { return labelsByType[t.id][l]; })) common.push(l); });
    common = common.slice(0, 3);
    var groups = {}, order = [];
    items.forEach(function (x) {
      var g = x.subjectGroup || 'ไม่ระบุกลุ่มสาระ';
      if (!groups[g]) { groups[g] = { name: g, rows: {}, rowOrder: [] }; order.push(g); }
      var vals = {}; entries(x.values).forEach(function (e) { vals[e.label] = e.text; });
      var keyVals = common.map(function (l) { return String(vals[l] || '').trim(); });
      var key = x.teacherId + '|' + (common.length && keyVals.some(Boolean) ? keyVals.map(norm).join('|') : 'f:' + x.id); // พิมพ์เว้นวรรค/ขีดต่างกัน = วิชาเดียวกัน
      x.extra = entries(x.values).filter(function (e) { return e.x && common.indexOf(e.label) === -1; }).map(function (e) { return e.label + ': ' + e.text; }).join(' · '); // หัวข้อที่บางงานไม่มี → แสดงใต้ชื่อไฟล์
      var G = groups[g], r = G.rows[key];
      if (!r) { r = G.rows[key] = { teacher: x.teacherName, cols: keyVals, files: {} }; G.rowOrder.push(key); }
      (r.files[x.categoryId] = r.files[x.categoryId] || []).push(x);
    });
    order.sort(function (a, b) { return a === 'ไม่ระบุกลุ่มสาระ' ? 1 : b === 'ไม่ระบุกลุ่มสาระ' ? -1 : a.localeCompare(b, 'th'); });
    var out = order.map(function (g) {
      var G = groups[g];
      return { name: g, rows: G.rowOrder.map(function (k) { return G.rows[k]; }).sort(function (a, b) { return String(a.teacher).localeCompare(String(b.teacher), 'th') || a.cols.join(' ').localeCompare(b.cols.join(' '), 'th'); }) };
    });
    var count = {}; types.forEach(function (t) { count[t.id] = 0; });
    var people = {};
    items.forEach(function (x) { count[x.categoryId]++; people[x.teacherId] = 1; });
    var first = {}; out.forEach(function (g) { g.rows.forEach(function (r) { var v = norm(r.cols[0]); if (v) first[v] = 1; }); });
    var nFirst = Object.keys(first).length; // นับไม่ซ้ำ (ครู 2 คนสอนวิชาเดียวกัน = 1)
    var hasF = {}; present.forEach(function (t) { hasF[t.id] = 1; });
    return { types: types, hasF: hasF, common: common, groups: out, count: count, people: Object.keys(people).length, nFirst: nFirst, nItems: items.length };
  }
  function fileTitle(x) { return x.title || x.fileName || 'ไม่มีชื่อไฟล์'; }
  function sumLine(B) {
    var parts = B.types.filter(function (t) { return B.count[t.id]; }).map(function (t) { return t.name + ' ' + B.count[t.id] + ' ไฟล์'; });
    if (B.nFirst && /วิชา/.test(B.common[0] || '')) parts.push(B.nFirst + ' รายวิชา');
    parts.push('ครู ' + B.people + ' คน');
    return parts.join(' · ');
  }

  // ---------- หน้าจอ ----------
  function wrap() { return document.getElementById('srWrap'); }
  async function load() {
    var w = wrap(); if (!w) return;
    if (!isStaff()) { w.innerHTML = '<div class="error-box">รายงานการส่งงานใช้ได้เฉพาะเจ้าหน้าที่และผู้ดูแลระบบ</div>'; return; }
    loadPrefs();
    if (!S.year) { var t = await currentAcademicTerm().catch(function () { return {}; }); S.year = String(t.year || ''); S.sem = String(t.semester || ''); }
    var tok = ++loadTok; w.innerHTML = '<div class="loading">กำลังโหลด…</div>';
    try {
      var d = await apiCall('sumReport', { year: S.year, semester: S.sem, categoryIds: Object.keys(S.pick).filter(function (k) { return S.pick[k]; }) });
      if (tok !== loadTok) return; // ติ๊กเร็ว ๆ: ใช้ผลล่าสุดเท่านั้น
      S.types = d.types || []; S.items = d.items || []; S.loaded = true;
      if (!Object.keys(S.pick).some(function (k) { return S.pick[k] && S.types.some(function (t) { return t.id === k; }); })) {
        // ครั้งแรก: เลือกงานที่ชื่อมี "แผน" / "กำหนดการสอน" ให้ก่อน
        S.types.forEach(function (t) { if (/แผนการ(สอน|จัดการเรียนรู้)|กำหนดการสอน/.test(t.name)) S.pick[t.id] = true; });
        if (Object.keys(S.pick).some(function (k) { return S.pick[k]; })) { savePrefs(); return load(); }
      }
      Object.keys(S.cover).forEach(function (id) { if (!S.items.some(function (x) { return x.id === id; })) delete S.cover[id]; });
      render();
    } catch (err) { if (tok === loadTok) w.innerHTML = '<div class="error-box">' + esc(err.message) + '</div>'; }
  }
  function render() {
    var w = wrap(); if (!w) return;
    var B = build(), y = Number(S.year) || 0, years = [y, y - 1, y - 2].filter(Boolean);
    var groupsAll = {}; S.items.forEach(function (x) { if (S.pick[x.categoryId]) groupsAll[x.subjectGroup || 'ไม่ระบุกลุ่มสาระ'] = 1; });
    var nCover = coverCount();
    var h = '<div class="sr-set">' +
      '<label>ปีการศึกษา<select id="srYear">' + years.map(function (v) { return '<option' + (String(v) === S.year ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>' +
      '<label>ภาคเรียน<select id="srSem"><option value="1"' + (S.sem === '1' ? ' selected' : '') + '>ภาคเรียนที่ 1</option><option value="2"' + (S.sem === '2' ? ' selected' : '') + '>ภาคเรียนที่ 2</option><option value="summer"' + (S.sem === 'summer' ? ' selected' : '') + '>ภาคฤดูร้อน</option><option value=""' + (!S.sem ? ' selected' : '') + '>ทั้งปีการศึกษา</option></select></label>' +
      '<label>กลุ่มสาระ<select id="srGroup"><option value="">ทุกกลุ่มสาระ (แยกหัวข้อ)</option>' + Object.keys(groupsAll).sort(function (a, b) { return a.localeCompare(b, 'th'); }).map(function (g) { var v = g === 'ไม่ระบุกลุ่มสาระ' ? '' : g; return v ? '<option value="' + esc(v) + '"' + (S.group === v ? ' selected' : '') + '>' + esc(g) + '</option>' : ''; }).join('') + '</select></label></div>' +
      '<div class="sr-tys"><span>ประเภทงานในรายงาน (เลือกได้หลายงาน)</span><div>' + (S.types.length ? S.types.map(function (t) { return '<label class="sr-t' + (S.pick[t.id] ? ' on' : '') + '"><input type="checkbox" data-sr-type="' + esc(t.id) + '"' + (S.pick[t.id] ? ' checked' : '') + '> ' + esc(t.name) + '</label>'; }).join('') : '<span class="sr-none">ยังไม่มีประเภทงานที่ส่งไฟล์</span>') + '</div></div>' +
      '<div class="sr-hint">' + ic('fa-circle-info') + ' ติ๊กไฟล์ที่ต้องการให้ <b>หน้าปก</b> ไปอยู่ในภาคผนวก · กด ' + ic('fa-eye') + ' เพื่อดูไฟล์ก่อนเลือก · ดึงหน้าปกได้เฉพาะไฟล์ PDF</div>';
    if (!B.types.length) h += '<div class="empty-state">เลือกประเภทงานอย่างน้อย 1 งาน</div>';
    else if (!B.nItems) h += '<div class="empty-state">ยังไม่มีการส่งงานที่เลือกใน' + esc(semText(S.sem)) + ' ปีการศึกษา ' + esc(S.year) + '</div>';
    else {
      h += '<div class="sr-sum">' + esc(sumLine(B)) + '</div>';
      B.groups.forEach(function (g) {
        h += '<div class="sr-g"><div class="sr-gh"><span>' + esc(groupTitle(g.name)) + '</span><span class="sr-gc">' + g.rows.length + ' รายการ</span></div>';
        g.rows.forEach(function (r) {
          var head = r.cols.filter(Boolean).join(' · ');
          h += '<div class="sr-r"><div class="sr-who">' + (head ? '<b>' + esc(head) + '</b><span>' + esc(r.teacher) + '</span>' : '<b>' + esc(r.teacher) + '</b>') + '</div><div class="sr-files">';
          B.types.forEach(function (t) {
            var fs = r.files[t.id] || [];
            if (!fs.length) { if (B.hasF[t.id] && B.types.length > 1 && head) h += '<span class="sr-miss">ไม่พบ' + esc(t.name) + '</span>'; return; }
            fs.forEach(function (x) {
              var on = !!S.cover[x.id];
              h += '<span class="sr-file"><label class="sr-chip' + (on ? ' on' : '') + (x.pdf ? '' : ' dis') + '" title="' + (x.pdf ? 'ใส่หน้าปกในภาคผนวก' : 'ไม่ใช่ไฟล์ PDF — ดึงหน้าปกไม่ได้') + '"><input type="checkbox" data-sr-cover="' + esc(x.id) + '"' + (on ? ' checked' : '') + (x.pdf ? '' : ' disabled') + '>' +
                '<i class="fa-regular ' + (x.pdf ? 'fa-file-pdf' : /\.docx?$/i.test(x.fileName) ? 'fa-file-word' : 'fa-file') + '" aria-hidden="true"></i><span>' + esc(fileTitle(x)) + (x.extra ? '<small>' + esc(x.extra) + '</small>' : '') + '</span>' + (B.types.length > 1 ? '<em>' + esc(t.name) + '</em>' : '') + '</label>' +
                '<button type="button" class="sr-eye" data-sr-view="' + esc(x.id) + '" title="ดูไฟล์" aria-label="ดูไฟล์ ' + esc(fileTitle(x)) + '">' + ic('fa-eye') + '</button></span>';
            });
          });
          h += '</div></div>';
        });
        h += '</div>';
      });
      h += '<div class="sr-bar"><span>' + ic('fa-images') + ' เลือกหน้าปกแล้ว <b>' + nCover + '</b> ไฟล์' + (nCover ? ' <button type="button" class="btn btn-ghost btn-sm" id="srClear">ล้าง</button>' : '') + '</span><div class="sr-acts">' +
        '<label class="sr-per">ภาคผนวก <select id="srPer"><option value="4"' + (S.per === 4 ? ' selected' : '') + '>4 ปกต่อหน้า</option><option value="2"' + (S.per === 2 ? ' selected' : '') + '>2 ปกต่อหน้า</option><option value="1"' + (S.per === 1 ? ' selected' : '') + '>1 ปกต่อหน้า</option></select></label>' +
        '<button type="button" class="btn btn-success btn-sm" id="srMake">' + ic('fa-file-pdf') + ' สร้างรายงาน PDF</button></div></div>';
    }
    w.innerHTML = h;
  }
  function groupTitle(g) { return g === 'ไม่ระบุกลุ่มสาระ' || /^กลุ่มสาระ/.test(g) ? g : 'กลุ่มสาระการเรียนรู้' + g; }
  // ติ๊ก/เอาออก = อัปเดตเฉพาะกล่องนั้น + ตัวนับ (ไม่วาดรายการใหม่ทั้งหมด)
  function syncCover() {
    var w = wrap(); if (!w) return;
    w.querySelectorAll('[data-sr-cover]').forEach(function (el) { var on = !!S.cover[el.getAttribute('data-sr-cover')]; el.checked = on; el.parentNode.classList.toggle('on', on); });
    var n = coverCount(), bar = w.querySelector('.sr-bar > span');
    if (bar) bar.innerHTML = ic('fa-images') + ' เลือกหน้าปกแล้ว <b>' + n + '</b> ไฟล์' + (n ? ' <button type="button" class="btn btn-ghost btn-sm" id="srClear">ล้าง</button>' : '');
  }
  function coverCount() { return S.items.filter(function (x) { return S.cover[x.id] && x.pdf && S.pick[x.categoryId] && (!S.group || (x.subjectGroup || '') === S.group); }).length; }
  function itemById(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }

  function view(id) {
    var x = itemById(id); if (!x) return;
    openFilePreview(drivePreviewUrl(x.fileUrl), x.teacherName + ' — ' + fileTitle(x), x.fileUrl);
    var bar = document.querySelector('#filePreviewOverlay .file-preview-bar'); if (!bar || !x.pdf) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-sm ' + (S.cover[id] ? 'btn-secondary' : 'btn-success'); b.id = 'srUseCover';
    var paint = function () { b.className = 'btn btn-sm ' + (S.cover[id] ? 'btn-secondary' : 'btn-success'); b.innerHTML = S.cover[id] ? ic('fa-xmark') + '<span class="fp-lbl"> เอาหน้าปกนี้ออก</span>' : ic('fa-check') + '<span class="fp-lbl"> ใช้หน้าปกนี้ในภาคผนวก</span>'; };
    paint();
    b.addEventListener('click', function () { if (S.cover[id]) delete S.cover[id]; else S.cover[id] = 1; paint(); syncCover(); });
    bar.insertBefore(b, bar.querySelector('.file-preview-close'));
  }

  // ---------- PDF ----------
  var PAGE_CSS = '.sr-pg{width:' + PW + 'px;height:' + PH + 'px;background:#fff;color:#111;box-sizing:border-box;padding:64px 64px 56px;position:relative;font-family:Sarabun,"Noto Sans Thai",sans-serif;overflow:hidden}' +
    '.sr-pg *{box-sizing:border-box}.sr-cv{text-align:center;padding-top:120px}.sr-cv img{width:150px;height:auto}.sr-cv h1{font-size:30px;line-height:1.5;margin:40px 0 8px}.sr-cv h2{font-size:22px;font-weight:400;margin:0 0 90px}.sr-cv p{font-size:19px;margin:4px 0}' +
    '.sr-pg h3{font-size:20px;margin:0 0 4px}.sr-pg .sub{color:#475569;font-size:14px;margin-bottom:12px;line-height:1.5}' +
    '.sr-pg table{width:100%;border-collapse:collapse;font-size:13.5px}.sr-pg th,.sr-pg td{border:1px solid #94a3b8;padding:5px 7px;vertical-align:top;text-align:left;line-height:1.45;overflow-wrap:break-word}.sr-pg td small{color:#64748b;font-size:12px}.sr-pg th{background:#ede9fe;color:#111;font-size:13.5px;font-weight:700;letter-spacing:0;text-transform:none;border-radius:0;white-space:normal}.sr-pg td{color:#111;letter-spacing:0;border-radius:0;font-size:13.5px}.sr-pg table{border-radius:0;box-shadow:none;border-spacing:0}.sr-pg td.c{text-align:center}.sr-pg tr.g td,.sr-pg tr.g:hover td{background:#f5f3ff;font-weight:700}.sr-pg .dash{color:#94a3b8;text-align:center}' +
    '.sr-pg .pno{position:absolute;right:64px;bottom:26px;font-size:12px;color:#64748b}.sr-pg .stamp{position:absolute;left:64px;bottom:26px;font-size:12px;color:#94a3b8}' +
    '.sr-ax h3{margin-bottom:14px}.sr-slot{position:absolute;border:1px solid #cbd5e1;background:#fff}.sr-cap{position:absolute;font-size:12.5px;text-align:center;line-height:1.4;color:#334155}';
  function slotsFor(n) {
    var top = 120, bottom = PH - 70, left = 64, right = PW - 64, capH = 60, out = [];
    var cols = n === 1 ? 1 : 2, rows = n === 4 ? 2 : 1, gx = 26, gy = 16;
    var cw = (right - left - gx * (cols - 1)) / cols, ch = (bottom - top - gy * (rows - 1)) / rows - capH;
    var w = Math.min(cw, ch / 1.4142), hgt = w * 1.4142;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var cx = left + c * (cw + gx) + (cw - w) / 2, cy = top + r * (ch + capH + gy) + (ch - hgt) / 2;
      out.push({ x: cx, y: cy, w: w, h: hgt, capY: cy + hgt + 6, capX: left + c * (cw + gx), capW: cw });
    }
    return out;
  }
  async function makePdf(pr) {
    var B = build(), set = await getSiteSettings().catch(function () { return {}; }), school = (set && set.schoolName) || 'โรงเรียนบุ่งคล้านคร';
    var title = 'รายงานสรุปการส่ง' + (B.types.length <= 3 ? B.types.map(function (t) { return t.name; }).join(' และ ') : 'งาน ' + B.types.length + ' ประเภท');
    var term = semText(S.sem) + ' ปีการศึกษา ' + S.year;
    var box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + PW + 'px';
    box.innerHTML = '<style>' + PAGE_CSS + '</style>'; document.body.appendChild(box);
    var pages = [], slotMap = [];
    try {
      // หน้า 1: ปก
      pages.push('<div class="sr-pg"><div class="sr-cv"><img src="assets/school-logo.png" alt=""><h1>' + esc(title) + '</h1><h2>' + esc(term) + (S.group ? '<br>' + esc(groupTitle(S.group)) : '') + '</h2><p>กลุ่มบริหารงานวิชาการ</p><p>' + esc(school) + '</p></div></div>');
      // ตารางสรุป (แบ่งหน้าอัตโนมัติ)
      var wide = B.types.length > 3, cell = function (x) { return esc(fileTitle(x)) + (x.extra ? '<br><small>' + esc(x.extra) + '</small>' : ''); }; // เกิน 3 ประเภท = รวมเป็นคอลัมน์เดียว
      var head = '<tr><th style="width:34px">ที่</th><th>ชื่อครู</th>' + B.common.map(function (l) { return '<th>' + esc(l) + '</th>'; }).join('') + (wide ? '<th>งานที่ส่ง</th>' : B.types.map(function (t) { return '<th>' + esc(t.name) + '</th>'; }).join('')) + '</tr>';
      var ncol = 2 + B.common.length + (wide ? 1 : B.types.length), rowsHtml = [], n = 0;
      B.groups.forEach(function (g) {
        var cnt = B.types.map(function (t) { var c = 0; g.rows.forEach(function (r) { c += (r.files[t.id] || []).length; }); return c ? t.name + ' ' + c + ' ไฟล์' : ''; }).filter(Boolean).join(' · ');
        rowsHtml.push({ g: 1, html: '<tr class="g"><td colspan="' + ncol + '">' + esc(groupTitle(g.name)) + ' · ' + esc(cnt) + '</td></tr>' });
        g.rows.forEach(function (r) {
          n++;
          rowsHtml.push({ html: '<tr><td class="c">' + n + '</td><td>' + esc(r.teacher) + '</td>' + r.cols.map(function (v) { return '<td>' + esc(v || '–') + '</td>'; }).join('') +
            (wide ? '<td>' + B.types.map(function (t) { return (r.files[t.id] || []).map(function (x) { return '<b>' + esc(t.name) + ':</b> ' + cell(x); }).join('<br>'); }).filter(Boolean).join('<br>') + '</td>'
              : B.types.map(function (t) { var fs = r.files[t.id] || []; return fs.length ? '<td>' + fs.map(cell).join('<br>') + '</td>' : '<td class="dash">–</td>'; }).join('')) + '</tr>' });
        });
      });
      var intro = '<h3>' + esc(title.replace('รายงานสรุปการส่ง', 'สรุปการส่ง')) + '</h3><div class="sub">' + esc(term) + ' · ข้อมูล ณ ' + esc(thaiDateShort(new Date())) + ' · ' + esc(sumLine(B)) + '</div>';
      var meas = document.createElement('div'); meas.className = 'sr-pg'; meas.style.height = 'auto'; box.appendChild(meas);
      var avail = PH - 120 - 40, cur = [], first = true;
      var flush = function () { pages.push('<div class="sr-pg">' + (first ? intro : '') + '<table>' + head + cur.join('') + '</table><div class="stamp">พิมพ์จาก BNKAcademicHub</div></div>'); cur = []; first = false; };
      for (var i = 0; i < rowsHtml.length; i++) {
        var test = cur.concat(rowsHtml[i].html);
        meas.innerHTML = (first ? intro : '') + '<table>' + head + test.join('') + '</table>';
        if (meas.offsetHeight - 120 > avail && cur.length) { if (rowsHtml[i - 1] && rowsHtml[i - 1].g && cur.length > 1) { var gl = cur.pop(); flush(); cur.push(gl); } else flush(); }
        cur.push(rowsHtml[i].html);
      }
      if (cur.length) flush();
      meas.remove();
      // ภาคผนวก (กรอบ + คำอธิบาย) — ปกจริงวางทีหลังด้วย pdf-lib
      var sel = []; B.groups.forEach(function (g) { g.rows.forEach(function (r) { B.types.forEach(function (t) { (r.files[t.id] || []).forEach(function (x) { if (S.cover[x.id] && x.pdf) sel.push({ x: x, g: g.name, t: t.name, r: r }); }); }); }); });
      // ดึงไฟล์ก่อน — ไฟล์ที่ดึงไม่ได้ไม่ต้องมีกรอบว่างในภาคผนวก (แจ้งชื่อไฟล์ท้ายงาน)
      var fails = [], srcs = {};
      if (sel.length) await loadScriptOnce('assets/pdf-lib.min.js');
      for (var f0 = 0; f0 < sel.length; f0++) {
        var it = sel[f0]; if (pr) pr.setProgress(5 + f0 / sel.length * 40, 'ดึงหน้าปก ' + (f0 + 1) + ' จาก ' + sel.length + ': ' + fileTitle(it.x));
        try {
          var d0 = await apiCall('sumReportFileBytes', { id: it.x.id });
          var by = Uint8Array.from(atob(d0.base64), function (c) { return c.charCodeAt(0); });
          srcs[it.x.id] = await PDFLib.PDFDocument.load(by, { ignoreEncryption: true });
          if (srcs[it.x.id].isEncrypted) throw new Error('ไฟล์ล็อกรหัสไว้ ดึงหน้าปกไม่ได้');
          if (!srcs[it.x.id].getPageCount()) throw new Error('ไฟล์ไม่มีหน้า');
        } catch (e) { delete srcs[it.x.id]; fails.push(fileTitle(it.x) + ' (' + it.x.teacherName + ') — ' + thaiErr(e)); }
      }
      sel = sel.filter(function (it) { return !!srcs[it.x.id]; });
      if (sel.length) {
        var per = S.per, sl = slotsFor(per), byG = [], gi = {};
        sel.forEach(function (s) { if (gi[s.g] == null) { gi[s.g] = byG.length; byG.push({ g: s.g, list: [] }); } byG[gi[s.g]].list.push(s); });
        var letters = 'กขคงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ';
        byG.forEach(function (G, k) {
          for (var j = 0; j < G.list.length; j += per) {
            var chunk = G.list.slice(j, j + per), html = '<div class="sr-pg sr-ax"><h3>ภาคผนวก ' + (letters.charAt(k) || k + 1) + ' ตัวอย่างหน้าปก · ' + esc(groupTitle(G.g)) + '</h3>';
            var slots = [];
            chunk.forEach(function (s, q) {
              var b = sl[q], cap = esc(s.t) + (s.r.cols.filter(Boolean).length ? ' · ' + esc(s.r.cols.filter(Boolean).join(' ')) : ' · ' + esc(fileTitle(s.x))) + '<br>' + esc(s.x.teacherName);
              html += '<div class="sr-slot" style="left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px"></div><div class="sr-cap" style="left:' + b.capX + 'px;top:' + b.capY + 'px;width:' + b.capW + 'px">' + cap + '</div>';
              slots.push({ id: s.x.id, name: fileTitle(s.x), b: b });
            });
            pages.push(html + '</div>'); slotMap[pages.length - 1] = slots;
          }
        });
      }
      // วาดทุกหน้าเป็นภาพ (ไทยถูกต้อง)
      box.insertAdjacentHTML('beforeend', pages.join(''));
      await new Promise(function (r) { setTimeout(r, 200); });
      var pdf = new window.jspdf.jsPDF('p', 'pt', 'a4'), els = box.querySelectorAll('.sr-pg');
      for (var p = 0; p < els.length; p++) {
        if (pr) pr.setProgress(45 + p / els.length * 45, 'กำลังสร้างหน้าที่ ' + (p + 1) + ' จาก ' + els.length);
        if (p > 0) { var pn = document.createElement('div'); pn.className = 'pno'; pn.textContent = '- ' + (p + 1) + ' -'; els[p].appendChild(pn); }
        var cv = await html2canvas(els[p], { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: PW });
        if (p > 0) pdf.addPage(); pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 595.28, 841.89);
      }
      var out = pdf.output('arraybuffer');
      var allSlots = []; slotMap.forEach(function (arr, pi) { (arr || []).forEach(function (s2) { allSlots.push({ page: pi, s: s2 }); }); });
      if (!allSlots.length) return { blob: new Blob([out], { type: 'application/pdf' }), fails: fails };
      var doc = await PDFLib.PDFDocument.load(out);
      for (var k2 = 0; k2 < allSlots.length; k2++) {
        var A = allSlots[k2];
        if (pr) pr.setProgress(90 + k2 / allSlots.length * 8, 'วางหน้าปก ' + (k2 + 1) + ' จาก ' + allSlots.length);
        try {
          var emb = (await doc.embedPdf(srcs[A.s.id], [0]))[0], pg = doc.getPage(A.page), b = A.s.b;
          var ang = ((srcs[A.s.id].getPage(0).getRotation().angle % 360) + 360) % 360, side = ang === 90 || ang === 270; // ไฟล์สแกนมักหมุนหน้าไว้
          var bw = b.w * PT, bh = b.h * PT, ew = side ? emb.height : emb.width, eh = side ? emb.width : emb.height, sc = Math.min(bw / ew, bh / eh), w = ew * sc, h = eh * sc;
          var x0 = b.x * PT + (bw - w) / 2, y0 = 841.89 - (b.y * PT) - bh + (bh - h) / 2;
          pg.drawPage(emb, { x: x0 + (ang === 180 || ang === 270 ? w : 0), y: y0 + (ang === 90 || ang === 180 ? h : 0), width: emb.width * sc, height: emb.height * sc, rotate: PDFLib.degrees(-ang) });
        } catch (e) { fails.push(A.s.name + ' — ' + thaiErr(e)); }
      }
      return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), fails: fails };
    } finally { box.remove(); }
  }
  function thaiErr(e) { var m = String((e && e.message) || ''); return /[ก-๙]/.test(m) ? m : 'ไฟล์เสียหรืออ่านไม่ได้'; }
  function thaiDateShort(d) { var M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']; return d.getDate() + ' ' + M[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  async function make() {
    var r = await withProgress('กำลังสร้างรายงาน', async function (pr) {
      await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
      return makePdf(pr);
    }, { successLabel: 'สร้างรายงานแล้ว' });
    if (!r.ok) return;
    var res = r.data, a = document.createElement('a'), url = URL.createObjectURL(res.blob);
    a.href = url; a.download = 'รายงานการส่งงาน-' + S.year + (S.sem ? '-' + S.sem : '') + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    var w = wrap(), old = document.getElementById('srFail'); if (old) old.remove();
    if (res.fails.length && w) { // แจ้งค้างไว้บนหน้า (ข้อความเด้งหายเร็ว อ่านชื่อไฟล์ไม่ทัน)
      var fb = document.createElement('div'); fb.id = 'srFail'; fb.className = 'error-box'; fb.setAttribute('role', 'alert');
      fb.innerHTML = '<b>สร้างรายงานแล้ว แต่ดึงหน้าปกไม่ได้ ' + res.fails.length + ' ไฟล์ (ไม่มีในภาคผนวก)</b><br>' + res.fails.map(esc).join('<br>');
      w.insertBefore(fb, w.querySelector('.sr-bar')); fb.scrollIntoView({ block: 'center' });
    }
  }

  // ---------- เหตุการณ์ ----------
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.closest || !t.closest('#srWrap')) return;
    if (t.hasAttribute('data-sr-type')) { S.pick[t.getAttribute('data-sr-type')] = t.checked; savePrefs(); load(); return; }
    if (t.hasAttribute('data-sr-cover')) { var id = t.getAttribute('data-sr-cover'); if (t.checked) S.cover[id] = 1; else delete S.cover[id]; syncCover(); return; }
    if (t.id === 'srYear') { S.year = t.value; S.cover = {}; load(); return; }
    if (t.id === 'srSem') { S.sem = t.value; S.cover = {}; load(); return; }
    if (t.id === 'srGroup') { S.group = t.value; render(); return; }
    if (t.id === 'srPer') { S.per = Number(t.value) || 4; savePrefs(); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#srWrap [data-sr-view], #srWrap #srMake, #srWrap #srClear'); if (!t) return;
    if (t.id === 'srMake') { if (!coverCount()) { askConfirm('ยังไม่ได้เลือกหน้าปกสำหรับภาคผนวก<br>สร้างรายงานโดยไม่มีภาคผนวก?', 'สร้างรายงาน').then(function (ok) { if (ok) make(); }); } else make(); return; }
    if (t.id === 'srClear') { S.cover = {}; syncCover(); return; }
    view(t.getAttribute('data-sr-view'));
  });
  document.addEventListener('DOMContentLoaded', function () {
    var bt = document.querySelector('.tab-btn[data-tab="report"]');
    if (bt && !isStaff()) { bt.remove(); var pn = document.getElementById('tab-report'); if (pn) pn.remove(); }
  });
  window.SubReport = { load: load };
})();
