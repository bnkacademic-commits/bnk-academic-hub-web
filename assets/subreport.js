/* 2.54.6: สรุปการส่งงาน › รายงานการส่งงาน (เจ้าหน้าที่ / ผู้ดูแลระบบ)
   เลือกประเภทงาน (หลายงาน) → สรุปว่ามีการส่งอะไร รายวิชาไหน แยกกลุ่มสาระ (ไม่มีเปอร์เซ็นต์)
   ติ๊กไฟล์ PDF ที่ต้องการให้ "หน้าปก" ไปอยู่ในภาคผนวก (ย่อ 1/2/4 ปกต่อหน้า) · กดรูปตาดูไฟล์ก่อนเลือก
   PDF: หน้าปก/สรุป = html2canvas + jsPDF · ภาคผนวก = ภาพหน้าแรกจาก Google Drive (สำรอง: pdf-lib) */
(function () {
  'use strict';
  var PW = 794, PH = 1123, PT = 595.28 / PW;
  // 2.54.7: ปก = ภาพหน้าแรกที่ Google Drive ทำไว้ (โหลดตรงจาก Google พร้อมกันหลายไฟล์ ไม่ผ่าน Worker · ใช้กับ Word ได้) · ไม่ได้ผลค่อยดึง PDF ทั้งไฟล์แบบเดิม
  var S = { by: 'subject', open: {}, names: false, types: [], items: [], pick: {}, cover: {}, year: '', sem: '', group: '', per: 4, loaded: false };
  var loadTok = 0;
  var LS_KEY = 'bnkah_subrep';
  function esc(s) { return escapeHtml(String(s == null ? '' : s)); }
  function ic(n) { return '<i class="fa-solid ' + n + ' ui-icon" aria-hidden="true"></i>'; }
  function isStaff() { var s = getSession(); return !!s && s.role === 'admin'; }
  function semText(sem) { return sem === 'summer' ? 'ภาคฤดูร้อน' : sem ? 'ภาคเรียนที่ ' + sem : 'ทั้งปีการศึกษา'; }
  function loadPrefs() { try { var o = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); if (o && typeof o === 'object') { if (o.pick) S.pick = o.pick; if (o.per) S.per = o.per; S.names = !!o.names; if (/^(subject|dept|none)$/.test(o.by || '')) S.by = o.by; } } catch (e) { /* ข้าม */ } }
  function savePrefs() { try { localStorage.setItem(LS_KEY, JSON.stringify({ pick: S.pick, per: S.per, names: S.names, by: S.by })); } catch (e) { /* ข้าม */ } }

  // ---------- จัดกลุ่ม: แยกส่วนตามประเภทงาน → กลุ่มสาระ → ครู (แต่ละงานมีช่องข้อมูลไม่เหมือนกัน) ----------
  function entries(v) { return (typeof fieldEntries === 'function' ? fieldEntries(v) : []).filter(function (e) { return e.type !== 'file'; }); }
  // ข้อมูลที่ครูกรอก → รายการสั้น ๆ: "รายวิชา · ม.4" หรือแตก "4 (ก / ข / ค / ง)" เป็นทีละวิชา
  function short(t) { return String(t || '').replace(/(ชั้น)?มัธยมศึกษาปีที่\s*/g, 'ม.').trim(); }
  function isList(e) { return !!e.value && typeof e.value === 'object' && !Array.isArray(e.value); }
  function subjectsOf(ex) {
    var out = [], one = [];
    ex.forEach(function (e) { if (isList(e)) (e.value.items || []).forEach(function (v) { if (String(v).trim()) out.push(short(v)); }); else if (e.text) one.push(short(e.text)); });
    if (one.length) out.unshift(one.join(' · '));
    return out;
  }
  function driveId(x) { var m = /\/d\/([\w-]+)|[?&]id=([\w-]+)/.exec(x.fileUrl || ''); return m ? m[1] || m[2] : ''; }
  function canCover(x) { return x.pdf || (!!driveId(x) && /\.(docx?|pptx?|jpe?g|png)$/i.test(x.fileName || '')); }
  function norm(v) { return String(v || '').toLowerCase().replace(/[\s\-–—_.·]+/g, ''); }
  // 2.54.9: แยกตาม กลุ่มสาระ / กลุ่มบริหารงาน / ไม่แยก (ไม่แยก: ตัวกรองยังเลือกกลุ่มสาระได้)
  function groupVal(x) { return (S.by === 'dept' ? x.department : x.subjectGroup) || ''; }
  function noGroup() { return S.by === 'dept' ? 'ไม่ระบุกลุ่มบริหารงาน' : 'ไม่ระบุกลุ่มสาระ'; }
  function build() {
    var types = S.types.filter(function (t) { return S.pick[t.id]; });
    var items = S.items.filter(function (x) { return S.pick[x.categoryId] && (!S.group || groupVal(x) === S.group); });
    var NOG = noGroup(), people = {}, count = {};
    items.forEach(function (x) { count[x.categoryId] = (count[x.categoryId] || 0) + 1; people[x.teacherId] = 1; x.ex = entries(x.values).filter(function (e) { return e.x; }); x.subs = subjectsOf(x.ex); });
    var secs = types.filter(function (t) { return count[t.id]; }).map(function (t) {
      var G = {}, labels = [], ppl = {};
      items.forEach(function (x) {
        if (x.categoryId !== t.id) return;
        ppl[x.teacherId] = 1;
        x.ex.forEach(function (e) { var l = colName(e); if (labels.indexOf(l) === -1) labels.push(l); });
        var g = S.by === 'none' ? '' : groupVal(x) || NOG, R = G[g] || (G[g] = {}), r = R[x.teacherId] || (R[x.teacherId] = { teacher: x.teacherName, files: [] });
        r.files.push(x);
      });
      var groups = Object.keys(G).sort(function (a, b) { return a === NOG ? 1 : b === NOG ? -1 : a.localeCompare(b, 'th'); }).map(function (g) {
        var rows = Object.keys(G[g]).map(function (k) { return G[g][k]; }).sort(function (a, b) { return String(a.teacher).localeCompare(String(b.teacher), 'th'); });
        return { name: g, rows: rows, n: rows.reduce(function (a, r) { return a + r.files.length; }, 0) };
      });
      return { t: t, labels: labels.slice(0, 4), groups: groups, n: count[t.id], people: Object.keys(ppl).length };
    });
    return { types: types, secs: secs, count: count, people: Object.keys(people).length, nItems: items.length };
  }
  // "จำนวนรายวิชา" ที่กรอกเป็นรายการ → หัวคอลัมน์ "รายวิชา"
  function colName(e) { return isList(e) ? e.label.replace(/^จำนวน\s*/, '') || e.label : e.label; }
  // แถวของครู 1 คนใน 1 งาน → [[ค่าตามคอลัมน์…, จำนวนไฟล์/ชื่อไฟล์]]
  function lines(r, labels) {
    var out = [], seen = {};
    r.files.forEach(function (x) {
      var base = labels.map(function () { return ''; }), li = -1, its = [];
      x.ex.forEach(function (e) { var c = labels.indexOf(colName(e)); if (c === -1) return; if (isList(e)) { li = c; its = (e.value.items || []).map(short).filter(Boolean); } else base[c] = short(e.text); });
      if (S.names) { if (li !== -1) base[li] = its.join(', '); out.push({ c: base, f: fileTitle(x), n: 1 }); return; }
      (li !== -1 && its.length ? its : ['']).forEach(function (v) {
        var c = base.slice(); if (li !== -1) c[li] = v;
        var k = c.map(norm).join('|'); if (seen[k]) { if (li === -1) seen[k].n++; return; }
        out.push(seen[k] = { c: c, n: 1 });
      });
    });
    return out;
  }
  function fileTitle(x) { return x.title || x.fileName || 'ไม่มีชื่อไฟล์'; }
  function sumLine(B) {
    var parts = B.secs.map(function (s) { return s.t.name + ' ' + s.n + ' ไฟล์'; });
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
      /* แผนการสอนเป็นส่วนที่ 1 กำหนดการสอนเป็นส่วนที่ 2 งานอื่นเรียงตามลำดับเดิม */
      var rank = function (t) { return /แผนการ(สอน|จัดการเรียนรู้)/.test(t.name) ? 0 : /กำหนดการสอน/.test(t.name) ? 1 : 2; };
      S.types = (d.types || []).map(function (t, k) { return { t: t, k: k }; }).sort(function (a, b) { return rank(a.t) - rank(b.t) || a.k - b.k; }).map(function (o) { return o.t; }); S.items = d.items || []; S.loaded = true;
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
    var groupsAll = {}; S.items.forEach(function (x) { if (S.pick[x.categoryId]) groupsAll[groupVal(x) || noGroup()] = 1; });
    var nCover = coverCount();
    var h = '<div class="sr-set">' +
      '<label>ปีการศึกษา<select id="srYear">' + years.map(function (v) { return '<option' + (String(v) === S.year ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>' +
      '<label>ภาคเรียน<select id="srSem"><option value="1"' + (S.sem === '1' ? ' selected' : '') + '>ภาคเรียนที่ 1</option><option value="2"' + (S.sem === '2' ? ' selected' : '') + '>ภาคเรียนที่ 2</option><option value="summer"' + (S.sem === 'summer' ? ' selected' : '') + '>ภาคฤดูร้อน</option><option value=""' + (!S.sem ? ' selected' : '') + '>ทั้งปีการศึกษา</option></select></label>' +
      '<label>แยกตาม<select id="srBy">' + [['subject', 'กลุ่มสาระ'], ['dept', 'กลุ่มบริหารงาน'], ['none', 'ไม่แยกกลุ่ม']].map(function (o) { return '<option value="' + o[0] + '"' + (S.by === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>แสดงเฉพาะ<select id="srGroup"><option value="">' + (S.by === 'dept' ? 'ทุกกลุ่มบริหารงาน' : 'ทุกกลุ่มสาระ') + '</option>' + Object.keys(groupsAll).sort(function (a, b) { return a.localeCompare(b, 'th'); }).map(function (g) { var v = g === noGroup() ? '' : g; return v ? '<option value="' + esc(v) + '"' + (S.group === v ? ' selected' : '') + '>' + esc(g) + '</option>' : ''; }).join('') + '</select></label></div>' +
      '<div class="sr-tys"><span>ประเภทงานในรายงาน (เลือกได้หลายงาน)</span><div>' + (S.types.length ? S.types.map(function (t) { return '<label class="sr-t' + (S.pick[t.id] ? ' on' : '') + '"><input type="checkbox" data-sr-type="' + esc(t.id) + '"' + (S.pick[t.id] ? ' checked' : '') + '> ' + esc(t.name) + '</label>'; }).join('') : '<span class="sr-none">ยังไม่มีประเภทงานที่ส่งไฟล์</span>') + '</div></div>' +
      '<div class="sr-hint">' + ic('fa-circle-info') + ' ติ๊กไฟล์ที่ต้องการให้ <b>หน้าปก</b> ไปอยู่ในภาคผนวก · กดแถบชื่อกลุ่มเพื่อขยาย · กด ' + ic('fa-eye') + ' เพื่อดูหน้าแรกก่อนเลือก · ใช้ได้ทั้ง PDF และ Word</div>';
    if (!B.types.length) h += '<div class="empty-state">เลือกประเภทงานอย่างน้อย 1 งาน</div>';
    else if (!B.nItems) h += '<div class="empty-state">ยังไม่มีการส่งงานที่เลือกใน' + esc(semText(S.sem)) + ' ปีการศึกษา ' + esc(S.year) + '</div>';
    else {
      h += '<div class="sr-sum">' + esc(sumLine(B)) + '</div>';
      if (S.by === 'dept' && S.items.length && !('department' in S.items[0])) h += '<div class="error-box">ยังไม่มีข้อมูลกลุ่มบริหารงาน — ต้องอัป Worker เป็นรุ่น 2.54.9 ก่อน</div>';
      var flat = S.by === 'none', bars = B.secs.reduce(function (a, x) { return a + x.groups.length; }, 0);
      B.secs.forEach(function (sec, si) {
        if (!flat) h += '<div class="sr-sec"><span>' + (B.secs.length > 1 ? 'ส่วนที่ ' + (si + 1) + ' ' : '') + esc(sec.t.name) + '</span><small>' + sec.n + ' ไฟล์ · ครู ' + sec.people + ' คน</small>' +
          (sec.groups.length > 1 ? '<span class="sr-tools"><button type="button" data-sr-all-open="1">ขยายทั้งหมด</button><button type="button" data-sr-all-open="0">ย่อทั้งหมด</button></span>' : '') + '</div>';
        h += '<div class="sr-secb">';
        sec.groups.forEach(function (g) {
          var key = barKey(sec, g), open = key in S.open ? S.open[key] : bars === 1;
          h += '<div class="sr-g">' + (flat ? barHtml('sr-sec sr-secbtn', key, (B.secs.length > 1 ? 'ส่วนที่ ' + (si + 1) + ' ' : '') + sec.t.name, sec.n + ' ไฟล์ · ครู ' + sec.people + ' คน', open)
            : barHtml('sr-gh', key, groupTitle(g.name), g.n + ' ไฟล์', open)) + '<div class="sr-gb"' + (open ? '' : ' hidden') + '>';
          g.rows.forEach(function (r) {
            h += '<div class="sr-r"><div class="sr-who"><b>' + esc(r.teacher) + '</b>' + (r.files.filter(canCover).length > 1 ? '<button type="button" class="sr-all" data-sr-all="' + esc(rowKey(r)) + '" data-cat="' + esc(sec.t.id) + '">' + ic('fa-images') + ' ดูหน้าแรกทุกไฟล์</button>' : '') + '</div><div class="sr-files">';
            r.files.forEach(function (x) {
              var on = !!S.cover[x.id], ok = canCover(x);
              h += '<span class="sr-file"><label class="sr-chip' + (on ? ' on' : '') + (ok ? '' : ' dis') + '" title="' + (ok ? 'ใส่หน้าปกในภาคผนวก' : 'ไฟล์ชนิดนี้ดึงหน้าปกไม่ได้') + '"><input type="checkbox" data-sr-cover="' + esc(x.id) + '"' + (on ? ' checked' : '') + (ok ? '' : ' disabled') + '>' +
                '<i class="fa-regular ' + (x.pdf ? 'fa-file-pdf' : /\.docx?$/i.test(x.fileName) ? 'fa-file-word' : 'fa-file') + '" aria-hidden="true"></i><span>' + esc(fileTitle(x)) + (x.subs.length ? '<small>' + esc(x.subs.join(' / ')) + '</small>' : '') + '</span></label>' +
                '<button type="button" class="sr-eye" data-sr-view="' + esc(x.id) + '" title="ดูหน้าแรก" aria-label="ดูหน้าแรก ' + esc(fileTitle(x)) + '">' + ic('fa-eye') + '</button></span>';
            });
            h += '</div></div>';
          });
          h += '</div></div>';
        });
        h += '</div>';
      });
      h += '<div class="sr-bar"><span>' + ic('fa-images') + ' เลือกหน้าปกแล้ว <b>' + nCover + '</b> ไฟล์' + (nCover ? ' <button type="button" class="btn btn-ghost btn-sm" id="srClear">ล้าง</button>' : '') + '</span><div class="sr-acts">' +
        '<label class="sr-per"><input type="checkbox" id="srNames"' + (S.names ? ' checked' : '') + '> แสดงชื่อไฟล์ในรายงาน</label>' +
        '<label class="sr-per">ภาคผนวก <select id="srPer"><option value="4"' + (S.per === 4 ? ' selected' : '') + '>4 ปกต่อหน้า</option><option value="2"' + (S.per === 2 ? ' selected' : '') + '>2 ปกต่อหน้า</option><option value="1"' + (S.per === 1 ? ' selected' : '') + '>1 ปกต่อหน้า</option></select></label>' +
        '<button type="button" class="btn btn-success btn-sm" id="srMake">' + ic('fa-file-pdf') + ' สร้างรายงาน PDF</button></div></div>';
    }
    w.innerHTML = h; syncBars();
  }
  function groupTitle(g) {
    if (!g || g === noGroup()) return g;
    if (S.by === 'dept') return /^กลุ่ม/.test(g) ? g : (/^บริหาร/.test(g) ? 'กลุ่ม' : /^งาน/.test(g) ? 'กลุ่มบริหาร' : 'กลุ่มบริหารงาน') + g;
    return /^กลุ่มสาระ/.test(g) ? g : 'กลุ่มสาระการเรียนรู้' + g;
  }
  // ย่อ/ขยาย: เริ่มต้นย่อทุกกลุ่ม (ถ้ามีหัวข้อเดียวให้เปิดไว้) · จำเฉพาะระหว่างเปิดหน้านี้ · ไม่มีผลกับ PDF
  function barKey(sec, g) { return S.by + '|' + sec.t.id + '|' + g.name; }
  function barHtml(cls, key, title, info, open) {
    return '<button type="button" class="' + cls + '" data-sr-bar="' + esc(key) + '" aria-expanded="' + open + '"><i class="fa-solid fa-chevron-right sr-chev" aria-hidden="true"></i><span class="sr-gt">' + esc(title) + '</span><span class="sr-pk"></span><span class="sr-gc">' + info + '</span></button>';
  }
  function syncBars() {
    var w = wrap(); if (!w) return;
    w.querySelectorAll('.sr-g').forEach(function (g) {
      var n = g.querySelectorAll('[data-sr-cover]:checked').length, p = g.querySelector('.sr-pk');
      if (p) { p.textContent = n ? 'เลือก ' + n + ' ปก' : ''; p.hidden = !n; }
    });
  }
  function setBar(b, open) { S.open[b.getAttribute('data-sr-bar')] = open; b.setAttribute('aria-expanded', String(open)); var body = b.nextElementSibling; if (body) body.hidden = !open; }
  // ติ๊ก/เอาออก = อัปเดตเฉพาะกล่องนั้น + ตัวนับ (ไม่วาดรายการใหม่ทั้งหมด)
  function syncCover() {
    var gm = document.getElementById('srGallery'); if (gm && gm.__sync) gm.__sync();
    var w = wrap(); if (!w) return;
    w.querySelectorAll('[data-sr-cover]').forEach(function (el) { var on = !!S.cover[el.getAttribute('data-sr-cover')]; el.checked = on; el.parentNode.classList.toggle('on', on); });
    syncBars();
    var n = coverCount(), bar = w.querySelector('.sr-bar > span');
    if (bar) bar.innerHTML = ic('fa-images') + ' เลือกหน้าปกแล้ว <b>' + n + '</b> ไฟล์' + (n ? ' <button type="button" class="btn btn-ghost btn-sm" id="srClear">ล้าง</button>' : '');
  }
  function coverCount() { return S.items.filter(function (x) { return S.cover[x.id] && canCover(x) && S.pick[x.categoryId] && (!S.group || groupVal(x) === S.group); }).length; }
  function itemById(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }

  // 2.54.8: กดรูปตา = ภาพหน้าแรก (ภาพเดียวกับที่ลงในภาคผนวก) · ปุ่ม "ดูทั้งไฟล์" ค่อยเปิดตัวแสดงของ Google (บางไฟล์ Word ฝังแล้วขึ้นหน้าเทา)
  function view(id) {
    var x = itemById(id); if (!x) return;
    var ok = canCover(x), url = drivePreviewUrl(x.fileUrl);
    openFilePreview(url, x.teacherName + ' — ' + fileTitle(x), x.fileUrl, undefined, null, ok && driveId(x) ? 'image' : undefined);
    var ov = document.getElementById('filePreviewOverlay'), bar = ov && ov.querySelector('.file-preview-bar'); if (!bar || !ok) return;
    var closeBtn = bar.querySelector('.file-preview-close');
    var img = ov.querySelector('.file-preview-img'), box = ov.querySelector('.file-preview-imgwrap');
    if (img && box) firstPage(ov, bar, closeBtn, img, box, url);
    var b = document.createElement('button'); b.type = 'button'; b.id = 'srUseCover';
    var paint = function () { b.className = 'btn btn-sm ' + (S.cover[id] ? 'btn-secondary' : 'btn-success'); b.innerHTML = S.cover[id] ? ic('fa-xmark') + '<span class="fp-lbl"> เอาหน้าปกนี้ออก</span>' : ic('fa-check') + '<span class="fp-lbl"> ใช้หน้าปกนี้ในภาคผนวก</span>'; };
    paint();
    b.addEventListener('click', function () { if (S.cover[id]) delete S.cover[id]; else S.cover[id] = 1; paint(); syncCover(); });
    bar.insertBefore(b, closeBtn);
  }
  function firstPage(ov, bar, closeBtn, img, box, url) {
    var full = false, frame = null, note = null;
    var wait = document.createElement('span'); wait.className = 'sr-wait'; wait.textContent = 'กำลังโหลดหน้าแรก…'; box.appendChild(wait);
    var t = document.createElement('button'); t.type = 'button'; t.id = 'srFull'; t.className = 'btn btn-secondary btn-sm';
    var paint = function () { t.innerHTML = ic(full ? 'fa-image' : 'fa-book-open') + '<span class="fp-lbl"> ' + (full ? 'ดูหน้าแรก' : 'ดูทั้งไฟล์') + '</span>'; t.title = full ? 'ดูหน้าแรก' : 'ดูทั้งไฟล์'; t.setAttribute('aria-label', t.title); };
    var show = function (v) {
      full = v; paint();
      if (v && !frame) {
        note = document.createElement('div'); note.className = 'sr-note'; note.innerHTML = 'ถ้าขึ้นเป็นหน้าเทา ให้กด <b>เปิดไฟล์</b> แทน (หน้าปกในรายงานไม่กระทบ)';
        frame = document.createElement('iframe'); frame.className = 'file-preview-iframe'; frame.src = url; frame.title = 'พรีวิวไฟล์';
        box.parentNode.appendChild(note); box.parentNode.appendChild(frame);
      }
      box.style.display = v ? 'none' : '';
      if (frame) { frame.style.display = note.style.display = v ? '' : 'none'; }
    };
    paint();
    t.addEventListener('click', function () { show(!full); });
    img.addEventListener('load', function () { wait.remove(); if (img.naturalWidth < 300) { show(true); t.remove(); } }); /* เล็กมาก = ไอคอน ไม่ใช่หน้าแรก */
    img.addEventListener('error', function () { if (!ov.contains(img)) t.remove(); }); /* ตัวกลางเปลี่ยนเป็นตัวแสดงของ Google ให้แล้ว */
    bar.insertBefore(t, closeBtn);
  }

  // 2.54.8: ภาพหน้าแรกทุกไฟล์ของครู 1 คน (ในงานนั้น) เรียงเป็นตาราง ติ๊กเลือกจากภาพได้
  function rowKey(r) { return String(r.files[0].id); }
  function gallery(catId, key0) {
    var row = null, sec = null;
    build().secs.forEach(function (s) { if (String(s.t.id) === catId) s.groups.forEach(function (g) { g.rows.forEach(function (r) { if (rowKey(r) === key0) { row = r; sec = s; } }); }); });
    if (!row) return;
    var files = row.files.filter(canCover), old = document.getElementById('srGallery'); if (old) old.remove();
    var m = document.createElement('div'); m.className = 'modal-backdrop'; m.id = 'srGallery'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'หน้าแรกทุกไฟล์');
    m.innerHTML = '<div class="modal-box sr-gal"><button type="button" class="modal-close-x" aria-label="ปิด">✕</button><h3>' + esc(row.teacher) + '</h3>' +
      '<div class="sr-gsub">' + esc(sec.t.name) + ' · ' + files.length + ' ไฟล์ · กดที่ภาพเพื่อเลือกเป็นหน้าปก</div><div class="sr-grid">' +
      files.map(function (x) {
        var id = driveId(x), n = fileTitle(x), u = 'https://lh3.googleusercontent.com/d/' + id + '=w400';
        return '<div class="sr-card" data-id="' + esc(x.id) + '"><button type="button" class="sr-pick" aria-label="เลือก ' + esc(n) + '"><span class="sr-th">' +
          (id ? '<img loading="lazy" alt="" referrerpolicy="no-referrer" src="' + esc(u) + '">' : '<em>ไม่มีภาพ</em>') +
          '<i class="fa-solid fa-circle-check sr-tick" aria-hidden="true"></i></span><span class="sr-cn">' + esc(n) + '</span></button>' +
          '<button type="button" class="sr-eye" title="ดูขนาดใหญ่" aria-label="ดูขนาดใหญ่ ' + esc(n) + '">' + ic('fa-eye') + '</button></div>';
      }).join('') + '</div><div class="modal-actions"><span class="sr-gn"></span><button type="button" class="btn btn-success sr-ok">' + ic('fa-check') + ' เสร็จแล้ว</button></div></div>';
    document.body.appendChild(m);
    m.__sync = function () {
      var n = 0;
      m.querySelectorAll('.sr-card').forEach(function (c) { var on = !!S.cover[c.getAttribute('data-id')]; if (on) n++; c.classList.toggle('on', on); c.querySelector('.sr-pick').setAttribute('aria-pressed', String(on)); });
      m.querySelector('.sr-gn').textContent = 'เลือกแล้ว ' + n + ' ไฟล์';
    };
    var none = function (im) { var e = document.createElement('em'); e.textContent = 'Google ยังไม่มีภาพ'; im.replaceWith(e); };
    m.querySelectorAll('img').forEach(function (im) {
      im.addEventListener('load', function () { if (im.naturalWidth < 200) none(im); else im.classList.add('ok'); });
      im.addEventListener('error', function () { if (im.__again) { none(im); return; } im.__again = true; setTimeout(function () { im.src = im.src.replace('=w400', '=w500'); }, 1500); }); /* ลองซ้ำ 1 ครั้ง */
    });
    var key = function (e) { if (e.key === 'Escape' && !document.getElementById('filePreviewOverlay')) close(); };
    var close = function () { document.removeEventListener('keydown', key, true); m.classList.remove('show'); setTimeout(function () { m.remove(); }, 200); };
    document.addEventListener('keydown', key, true);
    m.addEventListener('click', function (e) {
      if (e.target.closest('.modal-close-x, .sr-ok')) { close(); return; }
      var c = e.target.closest('.sr-card'); if (!c) return;
      var id = c.getAttribute('data-id');
      if (e.target.closest('.sr-eye')) { view(id); return; }
      if (e.target.closest('.sr-pick')) { if (S.cover[id]) delete S.cover[id]; else S.cover[id] = 1; syncCover(); }
    });
    m.__sync(); requestAnimationFrame(function () { m.classList.add('show'); });
    m.querySelector('.sr-ok').focus({ preventScroll: true });
  }

  // ---------- PDF ----------
  var PAGE_CSS = '.sr-pg{width:' + PW + 'px;height:' + PH + 'px;background:#fff;color:#111;box-sizing:border-box;padding:64px 64px 56px;position:relative;font-family:Sarabun,"Noto Sans Thai",sans-serif;overflow:hidden}' +
    '.sr-pg *{box-sizing:border-box}.sr-cv{text-align:center;padding-top:120px}.sr-cv img{width:150px;height:auto}.sr-cv h1{font-size:30px;line-height:1.5;margin:40px 0 8px}.sr-cv h2{font-size:22px;font-weight:400;margin:0 0 90px}.sr-cv p{font-size:19px;margin:4px 0}' +
    '.sr-pg h3{font-size:20px;margin:0 0 4px}.sr-pg .sub{color:#475569;font-size:14px;margin-bottom:12px;line-height:1.5}' +
    '.sr-pg th.c{text-align:center}.sr-pg table{table-layout:fixed;width:100%;border-collapse:collapse;font-size:13.5px}.sr-pg th,.sr-pg td{border:1px solid #94a3b8;padding:5px 7px;vertical-align:top;text-align:left;line-height:1.45;overflow-wrap:break-word}.sr-pg td small{color:#64748b;font-size:12px}.sr-pg th{background:#ede9fe;color:#111;font-size:13.5px;font-weight:700;letter-spacing:0;text-transform:none;border-radius:0;white-space:normal}.sr-pg td{color:#111;letter-spacing:0;border-radius:0;font-size:13.5px}.sr-pg table{border-radius:0;box-shadow:none;border-spacing:0}.sr-pg td.c{text-align:center}.sr-pg tr.g td,.sr-pg tr.g:hover td{background:#d6ccfd;color:#2e1065;font-weight:700;font-size:14.5px;border-left:5px solid #6d28d9}.sr-pg .dash{color:#94a3b8;text-align:center}' +
    '.sr-pg .pno{position:absolute;right:64px;bottom:26px;font-size:12px;color:#64748b}.sr-pg .stamp{position:absolute;left:64px;bottom:26px;font-size:12px;color:#94a3b8}' +
    '.sr-ax h3{margin-bottom:14px}.sr-slot{position:absolute;border:1px solid #cbd5e1;background:#fff}.sr-lab{position:absolute;font-size:13px;font-weight:700;text-align:center;color:#5b21b6;line-height:20px;white-space:nowrap;overflow:hidden}.sr-cap{position:absolute;font-size:12.5px;text-align:center;line-height:1.4;color:#334155}';
  function slotsFor(n) {
    var top = 104, bottom = PH - 56, left = 64, right = PW - 64, capH = 84, labH = 24, out = [];
    var cols = n === 1 ? 1 : 2, rows = n === 4 ? 2 : 1, gx = 26, gy = 16;
    var cw = (right - left - gx * (cols - 1)) / cols, ch = (bottom - top - gy * (rows - 1)) / rows - capH;
    var w = Math.min(cw, ch / 1.4142), hgt = w * 1.4142;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var cx = left + c * (cw + gx) + (cw - w) / 2, cy = top + labH + r * (ch + capH + gy);
      out.push({ x: cx, y: cy, w: w, h: hgt, capY: cy + hgt + 6, capX: left + c * (cw + gx), capW: cw });
    }
    return out;
  }
  // → { img: dataURL JPEG, w, h } หรือ { doc: PDFDocument }
  async function loadCover(x) {
    var id = driveId(x);
    if (id) {
      try {
        var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 20000);
        try {
          var r = await fetch('https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=w1600', { credentials: 'omit', signal: ac.signal });
          var bl = r.ok ? await r.blob() : null;
          if (bl && /^image\//.test(bl.type)) {
            var bm = await createImageBitmap(bl);
            if (bm.width >= 300) { // เล็กกว่านี้ = ไอคอน ไม่ใช่ภาพหน้าแรก
              var c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
              var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0);
              return { img: c.toDataURL('image/jpeg', 0.9), w: bm.width, h: bm.height };
            }
          }
        } finally { clearTimeout(tm); }
      } catch (e) { /* ใช้วิธีสำรอง */ }
    }
    if (!x.pdf) throw new Error('Google Drive ยังไม่มีภาพหน้าแรกของไฟล์นี้ (เพิ่งส่ง หรือไม่ได้แชร์) ลองใหม่ภายหลัง');
    await loadScriptOnce('assets/pdf-lib.min.js');
    var d0 = await apiCall('sumReportFileBytes', { id: x.id });
    var doc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(d0.base64), function (ch) { return ch.charCodeAt(0); }), { ignoreEncryption: true });
    if (doc.isEncrypted) throw new Error('ไฟล์ล็อกรหัสไว้ ดึงหน้าปกไม่ได้');
    if (!doc.getPageCount()) throw new Error('ไฟล์ไม่มีหน้า');
    return { doc: doc };
  }
  async function makePdf(pr) {
    var B = build(), set = await getSiteSettings().catch(function () { return {}; }), school = (set && set.schoolName) || 'โรงเรียนบุ่งคล้านคร';
    var title = 'รายงานสรุปการส่ง' + (B.secs.length <= 3 ? B.secs.map(function (x) { return x.t.name; }).join(' และ ').replace(/ และ (?=.* และ )/, ' ') : 'งาน ' + B.secs.length + ' ประเภท');
    var term = semText(S.sem) + ' ปีการศึกษา ' + S.year;
    var box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + PW + 'px';
    box.innerHTML = '<style>' + PAGE_CSS + '</style>'; document.body.appendChild(box);
    var pages = [], slotMap = [];
    try {
      // หน้า 1: ปก
      pages.push('<div class="sr-pg"><div class="sr-cv"><img src="assets/school-logo.png" alt=""><h1>' + esc(title) + '</h1><h2>' + esc(term) + (S.group ? '<br>' + esc(groupTitle(S.group)) : '') + '</h2><p>กลุ่มบริหารงานวิชาการ</p><p>' + esc(school) + '</p></div></div>');
      // ตารางสรุป: ส่วนละ 1 ประเภทงาน (ขึ้นหน้าใหม่) · แบ่งหน้าอัตโนมัติ
      var meas = document.createElement('div'); meas.className = 'sr-pg'; meas.style.height = 'auto'; box.appendChild(meas);
      var avail = PH - 160;
      B.secs.forEach(function (sec, si) {
        var L = sec.labels, first = true, cur = [], n = 0, rows = [];
        var cw = function (l) { return /ชั้น/.test(l) && L.length > 1 ? ' style="width:96px"' : ''; };
        var tail = S.names ? '<th>ชื่อไฟล์</th>' : '<th style="width:74px" class="c">จำนวนไฟล์</th>', listy = sec.groups.some(function (g) { return g.rows.some(function (r) { return r.files.some(function (x) { return x.ex.some(isList); }); }); });
        if (!S.names && listy) tail = ''; // กรอกเป็นรายการวิชา: จำนวนไฟล์ต่อวิชาบอกไม่ได้
        var head = '<tr><th style="width:36px">ที่</th><th style="width:' + (L.length ? 212 : 280) + 'px">ชื่อครู</th>' + L.map(function (l) { return '<th' + cw(l) + '>' + esc(l) + '</th>'; }).join('') + tail + '</tr>', ncol = 2 + L.length + (tail ? 1 : 0);
        sec.groups.forEach(function (g) {
          if (g.name) rows.push({ g: 1, html: function () { return '<tr class="g"><td colspan="' + ncol + '">' + esc(groupTitle(g.name)) + ' · ' + g.n + ' ไฟล์ · ครู ' + g.rows.length + ' คน</td></tr>'; } });
          g.rows.forEach(function (r) {
            lines(r, L).forEach(function (o, q) {
              if (!q) n++;
              var no = n;
              rows.push({ k: no, html: function (span) { return '<tr>' + (span ? '<td class="c" rowspan="' + span + '">' + no + '</td><td rowspan="' + span + '">' + esc(r.teacher) + (q ? '<br><small>(ต่อ)</small>' : '') + '</td>' : '') + o.c.map(function (v) { return '<td>' + esc(v || '–') + '</td>'; }).join('') + (tail ? (S.names ? '<td>' + esc(o.f) + '</td>' : '<td class="c">' + o.n + '</td>') : '') + '</tr>'; } });
            });
          });
        });
        var intro = '<h3>' + (B.secs.length > 1 ? 'ส่วนที่ ' + (si + 1) + ' ' : '') + 'สรุปการส่ง' + esc(sec.t.name) + '</h3><div class="sub">' + esc(term) + ' · ' + sec.n + ' ไฟล์ · ครู ' + sec.people + ' คน · ข้อมูล ณ ' + esc(thaiDateShort(new Date())) + '</div>';
        var page = function (list) { return (first ? intro : '<div class="sub">' + (B.secs.length > 1 ? 'ส่วนที่ ' + (si + 1) + ' ' : '') + 'สรุปการส่ง' + esc(sec.t.name) + ' (ต่อ)</div>') + '<table>' + head + list.map(function (r, k) { if (r.g) return r.html(); if (k && list[k - 1].k === r.k) return r.html(0); var m = 1; while (list[k + m] && list[k + m].k === r.k) m++; return r.html(m); }).join('') + '</table>'; };
        var flush = function () { pages.push('<div class="sr-pg">' + page(cur) + '<div class="stamp">พิมพ์จาก BNKAcademicHub</div></div>'); cur = []; first = false; };
        rows.forEach(function (r) {
          meas.innerHTML = page(cur.concat(r));
          if (meas.offsetHeight - 120 > avail && cur.length) { var gl = cur.length > 1 && cur[cur.length - 1].g ? cur.pop() : null; flush(); if (gl) cur.push(gl); }
          cur.push(r);
        });
        if (cur.length) flush();
      });
      meas.remove();
      // ภาคผนวก (กรอบ + คำอธิบาย) — ปกจริงวางทีหลังด้วย pdf-lib
      var sel = []; B.secs.forEach(function (sec) { sec.groups.forEach(function (g) { g.rows.forEach(function (r) { r.files.forEach(function (x) { if (S.cover[x.id] && canCover(x)) sel.push({ x: x, g: g.name, t: sec.t.name }); }); }); }); });
      // ดึงไฟล์ก่อน — ไฟล์ที่ดึงไม่ได้ไม่ต้องมีกรอบว่างในภาคผนวก (แจ้งชื่อไฟล์ท้ายงาน)
      var fails = [], srcs = {};
      var done = 0, next = 0;
      var worker = async function () {
        while (next < sel.length) {
          var it = sel[next++];
          try { srcs[it.x.id] = await loadCover(it.x); }
          catch (e) { fails.push(fileTitle(it.x) + ' (' + it.x.teacherName + ') — ' + thaiErr(e)); }
          done++; if (pr) pr.setProgress(5 + done / sel.length * 45, 'ดึงหน้าปก ' + done + ' จาก ' + sel.length);
        }
      };
      await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
      sel = sel.filter(function (it) { return !!srcs[it.x.id]; });
      if (sel.length) {
        var per = S.per, sl = slotsFor(per); // เรียงต่อกันทุกกลุ่มสาระ — บอกกลุ่มเป็นหัวข้อเหนือปก
        for (var j = 0; j < sel.length; j += per) {
          var html = '<div class="sr-pg sr-ax"><h3>ภาคผนวก ตัวอย่างหน้าปก' + (sel.length > per ? ' (' + (j / per + 1) + '/' + Math.ceil(sel.length / per) + ')' : '') + '</h3>', slots = [];
          sel.slice(j, j + per).forEach(function (s, q) {
            var b = sl[q], sub = S.names ? fileTitle(s.x) : s.x.subs.slice(0, 2).join(' / ') + (s.x.subs.length > 2 ? ' …' : '');
            html += '<div class="sr-lab" style="left:' + b.capX + 'px;top:' + (b.y - 24) + 'px;width:' + b.capW + 'px">' + esc(s.g ? groupTitle(s.g) : '') + '</div><div class="sr-slot" style="left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px"></div>' +
              '<div class="sr-cap" style="left:' + b.capX + 'px;top:' + b.capY + 'px;width:' + b.capW + 'px"><b>' + esc(s.t) + '</b>' + (sub ? ' · ' + esc(sub) : '') + '<br>' + esc(s.x.teacherName) + '</div>';
            slots.push({ id: s.x.id, name: fileTitle(s.x), b: b });
          });
          pages.push(html + '</div>'); slotMap[pages.length - 1] = slots;
        }
      }
      // วาดทีละหน้าเป็นภาพ (ไทยถูกต้อง) — ไม่ให้ html2canvas คัดลอกทั้งเว็บทุกหน้า
      var host = document.createElement('div'); box.appendChild(host);
      var skip = function (el) { return el.parentNode === document.body && el !== box; }; // เร็วขึ้นมาก
      var pdf = new window.jspdf.jsPDF({ orientation: 'p', unit: 'pt', format: 'a4', compress: true }), rest = [];
      for (var p = 0; p < pages.length; p++) {
        if (pr) pr.setProgress(50 + p / pages.length * 45, 'กำลังสร้างหน้าที่ ' + (p + 1) + ' จาก ' + pages.length);
        host.innerHTML = pages[p]; var pg0 = host.firstChild;
        if (p > 0) { var pn = document.createElement('div'); pn.className = 'pno'; pn.textContent = '- ' + (p + 1) + ' -'; pg0.appendChild(pn); }
        var im0 = pg0.querySelector('img'); if (im0 && im0.decode) await im0.decode().catch(function () { /* ข้าม */ });
        var cv = await html2canvas(pg0, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: PW, ignoreElements: skip });
        if (p > 0) pdf.addPage(); pdf.addImage(cv.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 595.28, 841.89, undefined, 'NONE');
        (slotMap[p] || []).forEach(function (sl2) {
          var C = srcs[sl2.id], b = sl2.b; if (!C.img) { rest.push({ page: p, s: sl2 }); return; }
          var k0 = Math.min(b.w / C.w, b.h / C.h), w0 = C.w * k0, h0 = C.h * k0;
          pdf.addImage(C.img, 'JPEG', (b.x + (b.w - w0) / 2) * PT, (b.y + (b.h - h0) / 2) * PT, w0 * PT, h0 * PT, undefined, 'NONE');
        });
      }
      var out = pdf.output('arraybuffer'), allSlots = rest; // rest = ไฟล์ที่ใช้วิธีสำรอง (วางหน้า PDF จริง)
      if (!allSlots.length) return { blob: new Blob([out], { type: 'application/pdf' }), fails: fails };
      var doc = await PDFLib.PDFDocument.load(out);
      for (var k2 = 0; k2 < allSlots.length; k2++) {
        var A = allSlots[k2];
        if (pr) pr.setProgress(90 + k2 / allSlots.length * 8, 'วางหน้าปก ' + (k2 + 1) + ' จาก ' + allSlots.length);
        try {
          var emb = (await doc.embedPdf(srcs[A.s.id].doc, [0]))[0], pg = doc.getPage(A.page), b = A.s.b;
          var ang = ((srcs[A.s.id].doc.getPage(0).getRotation().angle % 360) + 360) % 360, side = ang === 90 || ang === 270; // ไฟล์สแกนมักหมุนหน้าไว้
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
    var prev = document.getElementById('srFail'); if (prev) prev.remove();
    var r = await withProgress('กำลังสร้างรายงาน', async function (pr) {
      await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
      return makePdf(pr);
    }, { successLabel: 'สร้างรายงานแล้ว' });
    if (!r.ok) return;
    var res = r.data, a = document.createElement('a'), url = URL.createObjectURL(res.blob);
    a.href = url; a.download = 'รายงานการส่งงาน-' + S.year + (S.sem ? '-' + S.sem : '') + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    var w = wrap();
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
    if (t.id === 'srBy') { var was = S.by; S.by = t.value; if ((was === 'dept') !== (S.by === 'dept')) S.group = ''; savePrefs(); render(); var sb = document.getElementById('srBy'); if (sb) sb.focus(); return; }
    if (t.id === 'srGroup') { S.group = t.value; render(); return; }
    if (t.id === 'srNames') { S.names = t.checked; savePrefs(); return; }
    if (t.id === 'srPer') { S.per = Number(t.value) || 4; savePrefs(); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#srWrap [data-sr-bar], #srWrap [data-sr-all-open], #srWrap [data-sr-view], #srWrap [data-sr-all], #srWrap #srMake, #srWrap #srClear'); if (!t) return;
    if (t.id === 'srMake') { if (!coverCount()) { askConfirm('ยังไม่ได้เลือกหน้าปกสำหรับภาคผนวก<br>สร้างรายงานโดยไม่มีภาคผนวก?', 'สร้างรายงาน').then(function (ok) { if (ok) make(); }); } else make(); return; }
    if (t.hasAttribute('data-sr-bar')) { setBar(t, t.getAttribute('aria-expanded') !== 'true'); return; }
    if (t.hasAttribute('data-sr-all-open')) { t.closest('.sr-sec').nextElementSibling.querySelectorAll('[data-sr-bar]').forEach(function (b) { setBar(b, t.getAttribute('data-sr-all-open') === '1'); }); return; }
    if (t.hasAttribute('data-sr-all')) { gallery(t.getAttribute('data-cat'), t.getAttribute('data-sr-all')); return; }
    if (t.id === 'srClear') { S.cover = {}; syncCover(); return; }
    view(t.getAttribute('data-sr-view'));
  });
  document.addEventListener('DOMContentLoaded', function () {
    var bt = document.querySelector('.tab-btn[data-tab="report"]');
    if (bt && !isStaff()) { bt.remove(); var pn = document.getElementById('tab-report'); if (pn) pn.remove(); }
  });
  window.SubReport = { load: load };
})();
