// 2.42.0: ตั้งค่าระบบ › ปีการศึกษา (ปฏิทินการศึกษา · ความพร้อมของข้อมูลปีใหม่ · ภาคเรียนที่จัดเก็บแล้ว)
// + การ์ดย่อ/ขยาย (SAcc) ของแท็บ "ทั่วไป" และ "ข้อมูลหลัก" — โหลดหลัง settings.js (การ์ดที่ไม่มีสิทธิ์ถูกลบไปแล้ว)
(function () {
  'use strict';
  var esc = escapeHtml;
  var TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  function thD(d, short) { if (!d) return '—'; var p = d.split('-'); return +p[2] + ' ' + TM[+p[1] - 1] + ' ' + (short ? String(+p[0] + 543).slice(2) : (+p[0] + 543)); }
  function addD(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }

  // ---------- การ์ดย่อ/ขยาย ----------
  var SK = 'bnkah_sacc';
  function openSet() { try { return JSON.parse(localStorage.getItem(SK) || '{}') || {}; } catch (e) { return {}; } }
  function remember(k, on) { var o = openSet(); if (on) o[k] = 1; else delete o[k]; try { localStorage.setItem(SK, JSON.stringify(o)); } catch (e) { /* ข้าม */ } }
  function toggle(sec, on) { sec.classList.toggle('open', on); var h = sec.querySelector('.sacc-h'); if (h) h.setAttribute('aria-expanded', on ? 'true' : 'false'); }
  function wire(sec) {
    var k = sec.getAttribute('data-sacc'), h = sec.querySelector('.sacc-h');
    toggle(sec, !!openSet()[k]);
    h.addEventListener('click', function () { var on = !sec.classList.contains('open'); toggle(sec, on); remember(k, on); });
  }
  function make(k, title, icon, sum) {
    var sec = document.createElement('section'); sec.className = 'sacc'; sec.setAttribute('data-sacc', k);
    sec.innerHTML = '<button type="button" class="sacc-h" aria-expanded="false"><i class="fa-solid ' + icon + ' ic" aria-hidden="true"></i><b>' + esc(title) + '</b><small>' + esc(sum || '') + '</small><i class="fa-solid fa-chevron-down ch" aria-hidden="true"></i></button><div class="sacc-b"></div>';
    return sec;
  }
  function dedupeTitle(card) { // หัวการ์ดซ้ำกับหัวกล่อง — เก็บไว้เฉพาะปุ่ม
    var t = card.querySelector(':scope > .section-title'); if (!t) return;
    if (t.querySelector('button, a.btn, label')) { Array.prototype.slice.call(t.childNodes).forEach(function (n) { if (n.nodeType === 3 ? n.textContent.trim() : !(n.matches && n.matches('button, a.btn, label, div'))) n.remove(); }); t.classList.add('sacc-tbtn'); }
    else t.hidden = true;
  }
  function titleOf(card) {
    var t = card.querySelector(':scope > .section-title'); if (!t) return { t: '', i: 'fa-gear' };
    var sp = t.querySelector('span') || t, i = t.querySelector('i'), m = i ? (/fa-[a-z0-9-]+/.exec(String(i.className).replace(/\b(fa-solid|fas|ui-icon)\b/g, '')) || [])[0] : '';
    return { t: (sp.textContent || '').replace(/\s+/g, ' ').trim(), i: m || 'fa-gear' };
  }
  function build(panelId, groups) {
    var P = document.getElementById(panelId); if (!P) return;
    var anchor = P.firstElementChild;
    groups.forEach(function (g) {
      var cards = g.ids.map(function (id) { return document.getElementById(id); }).filter(Boolean);
      if (!cards.length) return;
      var sec = make(g.k, g.t, g.i, g.s), b = sec.querySelector('.sacc-b');
      P.insertBefore(sec, cards[0]);
      cards.forEach(function (c) { b.appendChild(c); if (cards.length === 1) dedupeTitle(c); });
      wire(sec); g.sec = sec;
    });
    var first = P.querySelector(':scope > .sacc'); if (first) { var mk = document.createComment('sacc'); P.insertBefore(mk, first); groups.forEach(function (g) { if (g.sec) P.insertBefore(g.sec, mk); }); mk.remove(); } // เรียงตามกลุ่ม
    void anchor;
  }
  function buildEach(panelId, prefix, sums) {
    var P = document.getElementById(panelId); if (!P) return;
    Array.prototype.slice.call(P.querySelectorAll(':scope > .card')).forEach(function (c, i) {
      var ti = titleOf(c); if (!ti.t) return;
      var k = prefix + (c.id || i), sec = make(k, ti.t, ti.i, (sums || {})[c.id] || ''), b = sec.querySelector('.sacc-b');
      P.insertBefore(sec, c); b.appendChild(c); dedupeTitle(c); wire(sec);
    });
  }
  window.SAcc = { reveal: function (el) { var s = el && el.closest && el.closest('.sacc'); if (s && !s.classList.contains('open')) { toggle(s, true); remember(s.getAttribute('data-sacc'), true); } } };

  // แท็บทั่วไป: 5 กลุ่ม (ภาคเรียน / ภาคฤดูร้อน ย้ายไปแท็บปีการศึกษา › ขั้นสูง)
  var adv = document.getElementById('acadAdvBody');
  if (adv) { ['summerCard', 'curTermCard'].forEach(function (id) { var c = document.getElementById(id); if (c) adv.appendChild(c); }); var a = document.getElementById('acadAdv'); if (a) { a.hidden = !adv.children.length; wire(a); } }
  build('tab-general', [
    { k: 'g-web', t: 'เว็บไซต์', i: 'fa-globe', s: 'ชื่อเว็บ · รูปหน้าเข้าสู่ระบบ · ธีมสี · ไอคอนเว็บ · โลโก้', ids: ['siteNameCard', 'loginHeroCard', 'themeCard', 'iconCard', 'logoCard'] },
    { k: 'g-menu', t: 'เมนู', i: 'fa-bars', s: 'ลำดับเมนูข้าง · เมนูทั้งหมดในหน้าแรก', ids: ['navOrderCard', 'hmCard'] },
    { k: 'g-file', t: 'ไฟล์และคลัง', i: 'fa-folder-open', s: 'วิธีอัปรูปในคลังรูปภาพ · ข้อความแชร์อัลบั้ม · วิธีส่งไฟล์ · ระยะเวลาเก็บคำสั่ง', ids: ['galleryUploadCard', 'albumShareCard', 'fileUploadCard', 'orderRetentionCard'] },
    { k: 'g-doc', t: 'เอกสาร', i: 'fa-file-signature', s: 'รูปแบบเลขที่เกียรติบัตร · บันทึกข้อความ', ids: ['certNoCard', 'memoToggleCard'] },
    { k: 'g-sys', t: 'ระบบย่อย', i: 'fa-puzzle-piece', s: 'ระบบนิเทศการสอน · เตือนเช็คชื่อ (เว็บเช็คชื่อ)', ids: ['supCard', 'attRemindCard'] }
  ]);
  (function () { var P = document.getElementById('tab-general'); if (!P || !document.getElementById('acadTabBtn')) return; var n = document.createElement('p'); n.className = 'hint sacc-note'; n.innerHTML = ic('fa-circle-info') + ' ภาคเรียน/ปีการศึกษา · ระยะเวลาการเช็คชื่อ · ภาคฤดูร้อน ย้ายไปแท็บ <a href="#acad" data-go-acad>ปีการศึกษา</a>'; P.appendChild(n); n.querySelector('[data-go-acad]').addEventListener('click', function (e) { e.preventDefault(); var b = document.getElementById('acadTabBtn'); if (b) b.click(); }); })();
  buildEach('tab-website', 'w-');
  // navOrderCard ซ่อนอยู่ (hidden) — กล่องที่ไม่มีการ์ดให้เห็นเลย = ซ่อนกล่อง
  Array.prototype.forEach.call(document.querySelectorAll('.sacc'), function (s) { var b = s.querySelector('.sacc-b'); if (s.id === 'acadAdv') return; if (b && !Array.prototype.some.call(b.children, function (c) { return !c.hidden; })) s.hidden = true; });

  // ---------- ปีการศึกษา ----------
  var root = document.getElementById('acadBody'); if (!root) return;
  var D = null, sel = '', RD = null, rdBusy = false;
  var ST = { current: ['ภาคปัจจุบัน', 'now', 'fa-circle-play'], grace: ['ช่วงแก้ย้อนหลัง', 'grace', 'fa-hourglass-half'], archived: ['จัดเก็บแล้ว', 'lock', 'fa-lock'], reopen: ['เปิดให้แก้ชั่วคราว', 'open', 'fa-lock-open'], upcoming: ['ยังไม่ถึง', 'next', 'fa-calendar-plus'], unset: ['ยังไม่ตั้ง', 'lock', 'fa-minus'] };
  function pill(s) { var x = ST[s.st] || ST.unset; return '<span class="ac-pill ac-' + x[1] + '">' + ic(x[2]) + ' ' + x[0] + (s.st === 'reopen' ? ' ถึง ' + thD(s.until, true) : '') + '</span>'; }
  function yearOf(y) { return (D.years || []).filter(function (x) { return x.year === y; })[0]; }

  async function load(keepSel) {
    try { D = await apiCall('acadGet', {}); } catch (e) { root.innerHTML = '<div class="card"><div class="error-box">' + esc(e.message) + '</div></div>'; return; }
    if (!keepSel || !yearOf(sel)) sel = D.cur ? D.cur.year : (D.active || D.years[1].year);
    render(); loadReady(false);
  }
  async function loadReady(fresh) {
    if (rdBusy) return; rdBusy = true;
    try { RD = await apiCall('acadReady', { year: D.next.year, fresh: !!fresh }); } catch (e) { RD = { error: e.message }; }
    rdBusy = false; var box = document.getElementById('acRd'); if (box) box.innerHTML = readyHtml();
  }
  function render() {
    var y = yearOf(sel) || {}, v = y.set ? y : (y.suggest || {}), cur = D.cur, att = D.att || {};
    var chips = D.years.map(function (x) {
      var tag = cur && x.year === cur.year ? ' · ปีปัจจุบัน' : (x.set ? (cur && +x.year > +cur.year ? ' · ตั้งล่วงหน้า' : '') : ' · ยังไม่ตั้ง');
      return '<button type="button" class="' + (x.year === sel ? 'on' : '') + (x.set ? '' : ' unset') + '" data-ac-y="' + x.year + '">' + x.year + '<small>' + tag + '</small></button>';
    }).join('');
    var row = function (t, label) {
      var r = v[t] || {}, st = t === 's' ? null : y.st[t.slice(1)], lock = r.to ? addD(r.to, D.grace) : '';
      return '<tr data-ac-t="' + t + '"><th>' + label + '</th><td data-l="เริ่ม"><input type="date" class="ac-in" data-f="from" value="' + esc(r.from || '') + '" aria-label="' + label + ' วันเริ่ม" /></td><td data-l="สิ้นสุด"><input type="date" class="ac-in" data-f="to" value="' + esc(r.to || '') + '" aria-label="' + label + ' วันสิ้นสุด" /></td>' +
        '<td class="ac-lk" data-l="แก้ย้อนหลังได้ถึง">' + (t === 's' ? '<span class="hint">—</span>' : (lock ? thD(lock) : '—')) + '</td><td>' + (st && y.set ? pill(st) : (t === 's' ? '<span class="hint">ไม่บังคับ</span>' : '')) + '</td></tr>';
    };
    var held = D.held ? '<div class="ac-warn">' + ic('fa-triangle-exclamation') + ' <b>ถึงวันเปิดปีการศึกษา ' + esc(D.held) + ' แล้ว แต่ข้อมูลยังไม่พร้อม</b> — ทุกเว็บยังใช้ภาคเรียนที่ 2/' + esc(D.active) + ' จนกว่าจะกด "เริ่มใช้ปีการศึกษา ' + esc(D.held) + '" ด้านล่าง</div>' : '';
    var intro = D.has ? '' : '<div class="ac-note">' + ic('fa-circle-info') + ' ยังไม่ได้ตั้งปฏิทินการศึกษา — ตอนนี้ระบบใช้วันเริ่มภาคเรียนแบบเดิม (ขั้นสูง) · ตั้งปีปัจจุบันแล้วกดบันทึก ระบบจะสลับภาคเรียนให้ทุกเว็บตามวันที่เอง</div>';
    var now = '<div class="ac-cur"><span>' + ic('fa-display') + ' เว็บส่งงาน <b>' + (cur ? cur.term + '/' + cur.year : 'ภาคฤดูร้อน') + '</b></span><span>' + ic('fa-clipboard-check') + ' เว็บเช็คชื่อ <b>' + (att.error ? 'อ่านไม่ได้' : att.term ? att.term + '/' + att.year : '—') + '</b></span><span>' + ic('fa-heart-pulse') + ' Care Center <b>ตามเว็บเช็คชื่อ</b></span>' + (D.mode === 'manual' ? '<span class="ac-pill ac-grace">' + ic('fa-hand') + ' ตั้งภาคเรียนเองอยู่ (ขั้นสูง) — ปฏิทินยังไม่มีผลกับภาคปัจจุบัน</span>' : '') + '</div>';
    var h = held + intro +
      '<div class="card ac-card"><div class="section-title">' + ic('fa-calendar-days ui-icon') + ' ปฏิทินการศึกษา</div>' +
      '<p class="hint" style="margin-top:-8px">ตั้งที่นี่ที่เดียว — ถึงวันเริ่มภาคเรียน ระบบสลับให้ทั้ง เว็บส่งงาน · เว็บเช็คชื่อ · Care Center (ตรวจทุกรอบ Cron) · ช่วงเริ่ม–สิ้นสุด = ระยะเวลาการเช็คชื่อ (เว็บเช็คชื่อห้ามเช็คนอกช่วง)</p>' + now +
      '<div class="ac-yr" role="tablist">' + chips + '</div>' +
      (!y.set && y.suggest ? '<div class="ac-sug">' + ic('fa-wand-magic-sparkles') + ' เติมวันที่ให้จากปี ' + (+sel - 1) + ' แล้ว — ตรวจแล้วกดบันทึก</div>' : '') +
      '<div class="ac-tw"><table class="ac-tb"><thead><tr><th>ปีการศึกษา ' + esc(sel) + '</th><th>เริ่ม</th><th>สิ้นสุด</th><th>แก้ย้อนหลังได้ถึง (+' + D.grace + ' วัน)</th><th>สถานะ</th></tr></thead><tbody>' +
      row('t1', 'ภาคเรียนที่ 1') + row('t2', 'ภาคเรียนที่ 2') + (D.summerOn ? row('s', 'ภาคฤดูร้อน') : '') + '</tbody></table></div>' +
      '<div class="ac-acts"><button type="button" class="btn btn-primary" data-ac-save>' + ic('fa-floppy-disk') + ' บันทึกปี ' + esc(sel) + '</button>' + (y.set ? '<button type="button" class="btn btn-ghost" data-ac-clear>' + ic('fa-trash') + ' ลบปีนี้ออกจากปฏิทิน</button>' : '') +
      '<span class="ac-sp"></span><label class="ac-gr">แก้ย้อนหลังได้อีก <input type="number" min="0" max="90" id="acGrace" value="' + D.grace + '" /> วันหลังปิดภาคเรียน <button type="button" class="btn btn-secondary btn-sm" data-ac-grace>บันทึก</button></label></div>' +
      '<div class="ac-flow">ถึงวันเริ่มภาค ' + ic('fa-arrow-right') + ' <b>เว็บส่งงาน</b><b>เว็บเช็คชื่อ</b><b>Care Center</b> เปลี่ยนพร้อมกัน ' + ic('fa-arrow-right') + ' ภาคเก่า: ครูแก้ได้อีก ' + D.grace + ' วัน แล้ว <b>' + ic('fa-lock') + ' จัดเก็บ (ดูอย่างเดียว)</b></div></div>' +
      '<div class="card ac-card" id="acRdCard"><div class="section-title" style="justify-content:space-between"><span>' + ic('fa-clipboard-check ui-icon') + ' ความพร้อมของข้อมูล · ปีการศึกษา ' + esc(D.next.year) + '</span><button type="button" class="btn btn-ghost btn-sm" data-ac-rf>' + ic('fa-rotate') + ' ตรวจใหม่</button></div><div id="acRd">' + readyHtml() + '</div></div>' +
      archHtml();
    root.innerHTML = h;
  }
  function readyHtml() {
    var ny = D.next.year;
    if (!RD) return '<div class="loading">กำลังตรวจข้อมูล</div>';
    if (RD.error) return '<div class="error-box">' + esc(RD.error) + '</div>';
    var pct = RD.n.all ? Math.round(RD.n.ok / RD.n.all * 100) : 0, L = { ok: ['fa-check', 'ok'], warn: ['fa-exclamation', 'wn'], no: ['fa-xmark', 'no'], info: ['fa-info', 'if'] };
    var when = RD.t1 ? 'เปิดภาคเรียนที่ 1 วันที่ ' + thD(RD.t1.from) + (RD.days > 0 ? ' (อีก ' + RD.days + ' วัน)' : RD.days === 0 ? ' (วันนี้)' : ' (ถึงแล้ว)') : 'ยังไม่ได้ตั้งปฏิทินปี ' + ny;
    var h = '<p class="hint" style="margin-top:-6px">' + esc(when) + ' · ระบบขึ้นปีให้เองในวันเปิดภาค ถ้ารายการที่ <b>จำเป็น</b> พร้อม · ไม่พร้อม = รอ และแจ้งแอดมินทุกวันจนกว่าจะกดยืนยัน · เตือนล่วงหน้า 14 วัน</p>' +
      '<div class="ac-sts"><div><small>พร้อมแล้ว</small><b class="c-ok">' + RD.n.ok + '</b></div><div><small>ยังไม่ครบ</small><b class="c-wn">' + RD.n.warn + '</b></div><div><small>ยังไม่เริ่ม</small><b class="c-no">' + RD.n.no + '</b></div><div><small>ภาพรวม</small><b>' + pct + '%</b><span class="ac-bar"><i style="width:' + pct + '%"></i></span></div></div><div class="ac-list">';
    RD.items.forEach(function (x) {
      var l = L[x.st] || L.info, go = x.link ? (x.link.indexOf('settings.html#') === 0 ? '<button type="button" class="btn btn-secondary btn-sm" data-ac-go="' + esc(x.link.split('#')[1]) + '">ไปตั้งค่า</button>' : '<a class="btn btn-secondary btn-sm" href="' + esc(x.link) + '">ไปจัดการ</a>') : '';
      h += '<div class="ac-li"><span class="ac-ic ac-' + l[1] + '">' + ic(l[0]) + '</span><div class="t"><b>' + esc(x.title) + (x.need ? ' <em>จำเป็น</em>' : '') + '</b><span>' + esc(x.detail) + '</span></div>' + go + '</div>';
    });
    h += '</div>';
    var startBtn = function (label, cls) { return '<button type="button" class="btn ' + cls + '" data-ac-start="' + ny + '">' + ic('fa-flag-checkered') + ' ' + label + '</button>'; };
    if (D.held === ny) h += '<div class="ac-start hot"><div><b>เริ่มใช้ปีการศึกษา ' + ny + '</b><span>ถึงวันเปิดภาคแล้ว · กดเพื่อเริ่มปีใหม่ทั้งที่ข้อมูลยังไม่ครบ</span></div>' + startBtn('เริ่มใช้ปี ' + ny + ' (ยืนยัน)', 'btn-warn') + '</div>';
    else if (RD.confirmed) h += '<div class="ac-start"><div><b>ยืนยันล่วงหน้าแล้ว</b><span>ถึงวันเปิดภาค ระบบขึ้นปี ' + ny + ' ทันทีแม้ข้อมูลยังไม่ครบ (' + esc(RD.confirmed === 'auto' ? 'อัตโนมัติ' : RD.confirmed) + ')</span></div><button type="button" class="btn btn-ghost" data-ac-unstart="' + ny + '">ยกเลิกการยืนยัน</button></div>';
    else if (RD.t1) h += '<div class="ac-start"><div><b>เริ่มใช้ปีการศึกษา ' + ny + '</b><span>ปกติระบบขึ้นปีให้เองเมื่อข้อมูลพร้อม · ยืนยันล่วงหน้า = ถึงวันเปิดภาคแล้วขึ้นเลย</span></div>' + startBtn('ยืนยันล่วงหน้า', 'btn-secondary') + '</div>';
    return h;
  }
  function archHtml() {
    var rows = [];
    D.years.forEach(function (y) { if (!y.set) return; ['1', '2'].forEach(function (t) { var s = y.st[t]; if (['archived', 'reopen', 'grace'].indexOf(s.st) < 0) return; rows.push({ y: y.year, t: t, s: s, r: y['t' + t] }); }); });
    rows.sort(function (a, b) { return (b.y + b.t).localeCompare(a.y + a.t); });
    var att = (D.att && D.att.termLocks) || {};
    var h = '<div class="card ac-card"><div class="section-title">' + ic('fa-box-archive ui-icon') + ' ภาคเรียนที่จัดเก็บแล้ว</div><p class="hint" style="margin-top:-8px">ครูเปิดดูย้อนหลังได้ · การเช็คชื่อของภาคที่จัดเก็บแล้วแก้ไม่ได้ (ล็อกในเว็บเช็คชื่อ) — แอดมินเปิดให้ครูแก้ชั่วคราวได้ แล้วระบบล็อกให้เองเมื่อครบกำหนด</p>';
    if (!rows.length) return h + '<div class="empty-state">ยังไม่มีภาคเรียนที่จัดเก็บ</div></div>';
    h += '<div class="ac-tw"><table class="ac-tb ac-arch"><thead><tr><th>ภาคเรียน</th><th>ช่วง</th><th>สถานะ</th><th>เว็บเช็คชื่อ</th><th></th></tr></thead><tbody>';
    rows.forEach(function (x) {
      var k = x.t + '_' + x.y, lk = att[k] === 'locked' ? '<span class="ac-pill ac-lock">' + ic('fa-lock') + ' ล็อก</span>' : '<span class="ac-pill ac-open">' + ic('fa-lock-open') + ' เปิด</span>';
      var act = x.s.st === 'reopen' ? '<button type="button" class="btn btn-ghost btn-sm" data-ac-lock="' + k + '">' + ic('fa-lock') + ' ล็อกเลย</button>'
        : x.s.st === 'archived' ? '<span class="ac-ro"><select aria-label="จำนวนวัน" data-ac-days="' + k + '"><option value="3">3 วัน</option><option value="7" selected>7 วัน</option><option value="14">14 วัน</option></select><button type="button" class="btn btn-secondary btn-sm" data-ac-open="' + k + '">' + ic('fa-lock-open') + ' เปิดให้ครูแก้ชั่วคราว</button></span>'
          : '<span class="hint">ล็อกอัตโนมัติ ' + thD(x.s.lockOn) + '</span>';
      h += '<tr><th>' + x.t + '/' + x.y + '</th><td data-l="ช่วง">' + thD(x.r.from, true) + ' – ' + thD(x.r.to, true) + '</td><td>' + pill(x.s) + '</td><td>' + (D.att && !D.att.error ? lk : '—') + '</td><td>' + act + '</td></tr>';
    });
    return h + '</tbody></table></div></div>';
  }
  function readForm() {
    var o = { year: sel };
    root.querySelectorAll('tr[data-ac-t]').forEach(function (tr) { var t = tr.getAttribute('data-ac-t'), f = tr.querySelector('[data-f="from"]').value, to = tr.querySelector('[data-f="to"]').value; o[t] = f || to ? { from: f, to: to } : null; });
    return o;
  }
  async function quiet(fn) { try { return { ok: true, data: await fn() }; } catch (e) { return { ok: false, error: e.message }; } }
  root.addEventListener('click', async function (e) {
    var b;
    if ((b = e.target.closest('[data-ac-y]'))) { sel = b.getAttribute('data-ac-y'); render(); return; }
    if ((b = e.target.closest('[data-ac-go]'))) { if (b.getAttribute('data-ac-go') === 'acad') { sel = D.next.year; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; } var tb = document.querySelector('.tab-btn[data-tab="' + b.getAttribute('data-ac-go') + '"]'); if (tb) { tb.click(); window.scrollTo({ top: 0, behavior: 'smooth' }); } else if (b.getAttribute('data-ac-go') === 'acad') { sel = D.next.year; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
    if (e.target.closest('[data-ac-rf]')) { RD = null; var bx = document.getElementById('acRd'); if (bx) bx.innerHTML = readyHtml(); loadReady(true); return; }
    if (e.target.closest('[data-ac-save]')) {
      var f = readForm(), today = D.today, locks = [];
      ['t1', 't2'].forEach(function (t) { if (f[t] && f[t].to && addD(f[t].to, D.grace + 1) <= today) { var st = (yearOf(sel) || {}).st || {}; if (!st[t.slice(1)] || ['archived'].indexOf(st[t.slice(1)].st) < 0 || !(yearOf(sel) || {}).set) locks.push(t.slice(1) + '/' + sel); } });
      if (locks.length && !(await askConfirm('ภาคเรียน ' + locks.join(', ') + ' เลยช่วงแก้ย้อนหลังแล้ว — บันทึกแล้วจะถูกจัดเก็บ (ครูเช็คชื่อ/แก้ไขไม่ได้ ดูได้อย่างเดียว) · เปิดให้แก้ชั่วคราวได้ภายหลัง', 'บันทึกปฏิทินการศึกษา ' + sel))) return;
      var r = await withProgress('กำลังบันทึกปฏิทินการศึกษา', function () { return apiCall('acadSave', f); }, { successLabel: 'บันทึกแล้ว' + (locks.length ? ' · จัดเก็บ ' + locks.join(', ') : '') });
      if (r.ok) { D = r.data; render(); RD = null; loadReady(true); try { resetSettingsCache(); } catch (x) { /* ข้าม */ } }
      return;
    }
    if (e.target.closest('[data-ac-clear]')) {
      if (!(await askConfirm('ลบปีการศึกษา ' + sel + ' ออกจากปฏิทิน? (ข้อมูลเช็คชื่อ/คะแนนไม่หาย · ปีนี้จะกลับไปใช้วันเริ่มภาคเรียนแบบเดิม)', 'ลบออกจากปฏิทิน'))) return;
      var r2 = await withProgress('กำลังบันทึก', function () { return apiCall('acadSave', { year: sel, clear: true }); }); if (r2.ok) { D = r2.data; render(); }
      return;
    }
    if (e.target.closest('[data-ac-grace]')) {
      var g = Math.max(0, Math.min(90, parseInt(document.getElementById('acGrace').value, 10) || 0));
      var r3 = await withProgress('กำลังบันทึก', function () { return apiCall('acadGrace', { grace: g }); }); if (r3.ok) { D = r3.data; render(); }
      return;
    }
    if ((b = e.target.closest('[data-ac-start], [data-ac-unstart]'))) {
      var undo = b.hasAttribute('data-ac-unstart'), y = b.getAttribute(undo ? 'data-ac-unstart' : 'data-ac-start');
      var msg = undo ? 'ยกเลิกการยืนยันปีการศึกษา ' + y + '? (ถึงวันเปิดภาคแล้วข้อมูลยังไม่พร้อม = ระบบจะรอ)' : (D.held === y ? 'เริ่มใช้ปีการศึกษา ' + y + ' ตอนนี้? ทุกเว็บจะเปลี่ยนเป็นภาคเรียนที่ 1/' + y + ' ทันที (ข้อมูลยังไม่ครบ ' + (RD && RD.n ? RD.n.warn + RD.n.no : 0) + ' รายการ)' : 'ยืนยันล่วงหน้า: ถึงวันเปิดภาคเรียน ปี ' + y + ' ให้ขึ้นปีทันทีแม้ข้อมูลยังไม่ครบ?');
      if (!(await askConfirm(msg, undo ? 'ยกเลิกการยืนยัน' : 'เริ่มใช้ปีการศึกษา ' + y))) return;
      var r4 = await withProgress('กำลังบันทึก', function () { return apiCall('acadStart', { year: y, undo: undo }); }); if (r4.ok) { D = r4.data; render(); RD = null; loadReady(true); }
      return;
    }
    if ((b = e.target.closest('[data-ac-open], [data-ac-lock]'))) {
      var lockIt = b.hasAttribute('data-ac-lock'), k = b.getAttribute(lockIt ? 'data-ac-lock' : 'data-ac-open'), p = k.split('_'), days = lockIt ? 0 : +(root.querySelector('[data-ac-days="' + k + '"]') || {}).value || 7;
      if (!(await askConfirm(lockIt ? 'ล็อกภาคเรียน ' + p[0] + '/' + p[1] + ' ตอนนี้? (ครูเช็คชื่อ/แก้ไขไม่ได้)' : 'เปิดภาคเรียน ' + p[0] + '/' + p[1] + ' ให้ครูแก้การเช็คชื่อได้ ' + days + ' วัน? ครบกำหนดระบบล็อกให้เอง', lockIt ? 'ล็อกภาคเรียน' : 'เปิดให้แก้ชั่วคราว'))) return;
      var r5 = await withProgress('กำลังบันทึกที่เว็บเช็คชื่อ', function () { return apiCall('acadReopen', { year: p[1], term: p[0], days: days }); }); if (r5.ok) { D = r5.data; render(); }
      return;
    }
  });
  window.AcadTab = { load: function () { return load(true); } };
  if (window.__acadPending) { window.__acadPending = false; load(true); } // แท็บถูกเปิดก่อนสคริปต์นี้โหลด (settings.html#acad)
  void quiet;
})();
