/* หลักสูตรสถานศึกษา (2.40.0 · เดิม จัดตารางเรียน 2.20.0) — หน้า timetable.html
 * 2.40.0: แท็บบน โครงสร้างหลักสูตร · ตารางเรียน · ตารางสอน (assets/curriculum.js · ครูทุกคนเมื่อเปิด) · จัดตารางเรียน (ส่วนนี้ · แอดมิน / ผู้ดูแล)
 * ฉบับร่างหลายฉบับ (เก็บใน D1) · แท็บ: ห้องเรียน · โครงคาบ · ภาระงานสอน · เงื่อนไข / กันเวลา · จัดตาราง · ประกาศใช้
 * จัดอัตโนมัติบนเบราว์เซอร์ (วางทีละคาบตามความยาก + ซ่อมด้วยการย้ายคาบที่ชน) · ไม่ใช้ CPU ของ Worker
 * ปิดระบบอยู่ = ประกาศใช้ไม่ได้ (ฉบับร่างเท่านั้น) */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('timetable'); if (typeof mountFooter === 'function') mountFooter();
  document.documentElement.classList.remove('pg-in'); // 2.40.0: หน้านี้ใช้ค่อย ๆ ปรากฏของตัวเอง (tt-fade) — ไม่วิ่งซ้ำตอนวาดใหม่
  var body = document.getElementById('ttBody'), tabsEl = document.getElementById('ttTabs'), draftEl = document.getElementById('ttDraft'), offEl = document.getElementById('ttOff');
  var topEl = document.getElementById('ttTop'), vEl = document.getElementById('ttV'), mkEl = document.getElementById('ttMk'), VW = null;
  // 2.40.0: วาดเนื้อหาใหม่แบบไม่กระพริบ — กันความสูงหดชั่วคราว (หน้าไม่กระโดด) · ตำแหน่งเลื่อนเดิม · ไม่แตะถ้าเหมือนเดิม (แถบฉบับ / แท็บ)
  (function () {
    var D0 = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(body, 'innerHTML', { configurable: true, get: function () { return D0.get.call(body); }, set: function (v) {
      var y = window.scrollY, ht = body.offsetHeight; if (ht) body.style.minHeight = ht + 'px';
      D0.set.call(body, v); body.classList.remove('is-reloading');
      if (body._fade) { body._fade = false; body.classList.remove('tt-fade'); void body.offsetWidth; body.classList.add('tt-fade'); }
      requestAnimationFrame(function () { body.style.minHeight = ''; if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
    } });
  })();
  function setHtml(el, h) { if (el._h === h) return; el.innerHTML = h; el._h = h; }
  var B = null, D = null, META = null, dirty = false, st = { tab: 'grid', room: '', view: 'room', teacher: '', comp: '1', sel: null, loadRoom: '', cmp: false, blkAll: true };
  try { st.cmp = localStorage.getItem('ttCmp') === '1'; } catch (e) { /* ไม่มีที่เก็บ */ }
  // 2.39.0: AT = ภาคเรียนที่เว็บเช็คชื่อกำลังแสดง · ARCH = ปีที่จัดเก็บ · RO = ฉบับที่ประกาศแล้ว / ปีที่จัดเก็บ (ดูอย่างเดียว)
  var PLANS = [], CATLOCK = false; st.sub = 'rooms'; // 2.39.1: แผนการเรียน (ส่วนกลาง) · ล็อกคลังรายวิชา · แท็บย่อยของ "ตั้งค่า"
  var AT = null, ARCH = [], RO = false, CHG = 0, AS = { t: null, busy: false, at: null, off: false }, SUPPRESS = 0;
  var DAYS = [1, 2, 3, 4, 5], DN = ['', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'], DS = ['', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.'], PER = [1, 2, 3, 4, 5, 6, 7, 8];
  var TIMES = { 1: '08.30', 2: '09.20', 3: '10.20', 4: '11.10', 5: '13.00', 6: '13.50', 7: '14.40', 8: '15.30' };
  var PAL = ['#bfdbfe', '#bbf7d0', '#fecdd3', '#ddd6fe', '#fed7aa', '#fef08a', '#fbcfe8', '#a5f3fc', '#e9d5ff', '#c7d2fe', '#d9f99d', '#fde68a'];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function err(m) { return '<div class="error-box">' + esc(m) + '</div>'; }
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function roomName(r) { var m = /m(\d)_(\d+)/.exec(r || ''); return m ? 'ม.' + m[1] + '/' + m[2] : r; }
  // 2.39.1: แผนการเรียนของห้อง (D.roomPlan) — แผนที่ "เรียนกับครูต่างชาติ" ใช้แบบการสอนห้องพิเศษของวิชาในคลัง
  function planObj(id) { return PLANS.filter(function (p) { return p.id === id; })[0] || null; }
  // 2.39.5: แผนของห้องแยกตามปีการศึกษา (ส่วนกลาง) — ปีที่ยังไม่บันทึก = เลื่อนชั้นจากปีก่อน (ม.1→ม.2 · ม.2→ม.3 · ม.4→ม.5 · ม.5→ม.6 · ม.1 / ม.4 รับเข้าใหม่ใช้แผนเดิมของปีก่อน)
  var RPL = {}, RPE = null, RPE_Y = '';
  function rpShift(prev) { var o = {}; Object.keys(prev || {}).forEach(function (r) { var m = /^m(\d)_(\d+)$/.exec(r); if (!m) return; var g = +m[1]; if (g === 1 || g === 2 || g === 4 || g === 5) o['m' + (g + 1) + '_' + m[2]] = prev[r]; if (g === 1 || g === 4) o[r] = prev[r]; }); return o; }
  function rpInfo() {
    var y = D && D.year ? String(D.year) : ''; if (!y) return { y: '', map: (D && D.roomPlan) || {}, st: 'none' };
    if (RPE && RPE_Y === y) return { y: y, map: RPE, st: 'edit' };
    if (RPL[y]) return { y: y, map: RPL[y], st: 'saved' };
    var pv = RPL[String(+y - 1)]; if (pv) return { y: y, map: rpShift(pv), st: 'shift' };
    if (D.roomPlan && Object.keys(D.roomPlan).length) return { y: y, map: D.roomPlan, st: 'legacy' };
    return { y: y, map: {}, st: 'none' };
  }
  function planOf(r) { return planObj(rpInfo().map[r] || ''); }
  function roomLbl(r) { var p = planOf(r); return roomName(r) + (p ? ' · ' + p.name : ''); }
  function rows4Cat(c, room) { // แถววิชาในภาระงานสอนจากวิชาในคลัง (ห้องเรียนกับครูต่างชาติ = แยกส่วนผู้สอนตามแบบการสอนห้องพิเศษ)
    var p = planOf(room), base = { room: room, code: c.code, name: c.name, t: [], comp: /คอมพิวเตอร์|วิทยาการคำนวณ|computer/i.test(c.name) && !c.fx ? 'any' : '', calc: !c.fx && c.group === 'คณิตศาสตร์', group: c.group || '', fx: c.fx || '', cr: c.credits, cat: c.id };
    var parts = spFor(c, room) || [{ n: c.n }];
    return parts.map(function (x) { var o = Object.assign({}, base, { id: uid(), n: x.n, split: defSplit(x.n) }); if (x.r) o.part = x.r; return o; });
  }
  // 2.39.3: แบบการสอนของวิชาในห้องนี้ — ห้องแผน ★ ใช้ sp (ถ้ามี) · ห้องอื่น (และ ★ ที่ไม่ได้ตั้ง) ใช้ spAll (เช่น ภาษาอังกฤษสื่อสาร 1 ไทย + 1 ต่างชาติ ทุกห้อง)
  function spFor(c, room) { if (!c || c.fx) return null; var p = planOf(room); if (p && p.foreign && c.sp && c.sp.length > 1) return c.sp; return c.spAll && c.spAll.length > 1 ? c.spAll : null; }
  function catPlanOk(c, room) { var p = rpInfo().map[room] || ''; return !c.plans || !c.plans.length || c.plans.indexOf(p) !== -1; }
  function rooms() { var o = []; for (var g = 1; g <= 6; g++) for (var i = 1; i <= (+D.grades['m' + g] || 0); i++) o.push('m' + g + '_' + i); return o; }
  function setDirty(v) { dirty = v; if (v) { CHG++; autoArm(); } paintDraftBar(); }
  if (window.BackNav) BackNav.dirty(function () { return dirty; }, 'ฉบับร่างยังไม่ได้บันทึก ออกจากหน้านี้เลยไหม?', function () { return saveDraft(false); });
  // 2.39.0: บันทึกอัตโนมัติ — แก้แล้ว 90 วินาที · สลับแท็บ / สลับฉบับ / สลับไปหน้าต่างอื่น (เขียน D1 เฉพาะตอนมีการแก้)
  function autoArm() { if (AS.t || RO || !META || !META.id || AS.off) return; AS.t = setTimeout(function () { AS.t = null; autoSave(); }, 90000); }
  async function autoSave() {
    if (AS.t) { clearTimeout(AS.t); AS.t = null; }
    if (!dirty || RO || !D || !META || !META.id || AS.off) return true;
    if (AS.busy) return false;
    AS.busy = true; var c0 = CHG, ev = evaluate();
    try {
      var r = await apiCall('ttSave', { id: META.id, base: META.base, name: META.name, term: D.term, year: D.year, data: D, score: ev.score, stat: { courses: D.courses.length, unplaced: ev.unplaced, conflicts: ev.conflicts } });
      META.base = r.updatedAt; B.drafts = r.drafts; AS.at = new Date();
      if (CHG === c0) dirty = false; else autoArm();
      paintDraftBar(); return true;
    } catch (e) { AS.off = true; showToast('บันทึกอัตโนมัติไม่สำเร็จ — ' + e.message, true); paintDraftBar(); return false; }
    finally { AS.busy = false; }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') autoSave(); });
  // 2.39.0: ปิดแท็บ / รีเฟรช = BackNav ถามแทน (ข้ามเมื่อกด "ไปโดยไม่บันทึก" ในป็อปอัปของเว็บแล้ว)

  // ---------- 2.40.0: กลุ่มสาระ (ตัวกรอง) · เรียง · แถบบันทึก ----------
  var GRP = [['ภาษาไทย', 'ไทย'], ['คณิตศาสตร์', 'คณิต'], ['วิทยาศาสตร์และเทคโนโลยี', 'วิทย์'], ['สังคมศึกษา ศาสนา และวัฒนธรรม', 'สังคม'], ['สุขศึกษาและพลศึกษา', 'สุขศึกษา'], ['ศิลปะ', 'ศิลปะ'], ['การงานอาชีพ', 'การงาน'], ['ภาษาต่างประเทศ', 'ต่างประเทศ'], ['IS', 'IS'], ['กิจกรรมพัฒนาผู้เรียน', 'กิจกรรม'], ['อื่น ๆ', 'อื่น ๆ']];
  function grpOf(c) { if (c.fx) return 'กิจกรรมพัฒนาผู้เรียน'; var cd = String(c.code || '').trim(); if (/^I\d/i.test(cd)) return 'IS'; return (cd && catGuessGroup(cd, c.name)) || c.group || catGuessGroup('', c.name) || 'อื่น ๆ'; }
  function grpChips(list, cur, attr) {
    var n = {}; list.forEach(function (c) { var g = grpOf(c); n[g] = (n[g] || 0) + 1; });
    return '<div class="tt-gchips"><button type="button" class="tt-gchip' + (!cur ? ' on' : '') + '" ' + attr + '="">ทุกกลุ่มสาระ <small>' + list.length + '</small></button>' + GRP.filter(function (g) { return n[g[0]]; }).map(function (g) { return '<button type="button" class="tt-gchip' + (cur === g[0] ? ' on' : '') + '" ' + attr + '="' + esc(g[0]) + '" title="' + esc(g[0]) + '">' + esc(g[1]) + ' <small>' + n[g[0]] + '</small></button>'; }).join('') + '</div>';
  }
  var SORT = ''; try { SORT = localStorage.getItem('ttSort') || ''; } catch (e) { /* ข้าม */ }
  function sortSel(id) { return '<select class="sb-in tt-sortsel" id="' + id + '" title="เรียง">' + [['', 'เรียง: ลำดับเดิม'], ['code', 'เรียง: รหัสวิชา'], ['name', 'เรียง: ชื่อวิชา']].map(function (o) { return '<option value="' + o[0] + '"' + (SORT === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
  function sorted(L, roomFirst) {
    if (!SORT && !roomFirst) return L;
    var ix = new Map(); L.forEach(function (c, i) { ix.set(c, i); });
    var rk = function (c) { var m = /m(\d)_(\d+)/.exec(c.room || ''); return m ? +m[1] * 100 + +m[2] : 0; };
    return L.slice().sort(function (a, b) {
      var r = SORT === 'code' ? String(a.code || '~').localeCompare(String(b.code || '~'), 'th') || String(a.name).localeCompare(String(b.name), 'th') : SORT === 'name' ? String(a.name).localeCompare(String(b.name), 'th') || String(a.code || '').localeCompare(String(b.code || ''), 'th') : 0;
      return r || (roomFirst ? rk(a) - rk(b) : 0) || ix.get(a) - ix.get(b);
    });
  }
  // แถบบันทึกติดขอบล่างจอ (แท็บจัดตาราง / ภาระงานสอน) — บันทึกเงียบ ๆ ไม่มีป็อปอัป
  var SB = { busy: false };
  function saveBarHtml() { return META && D && !RO ? '<div class="tt-savebar" id="ttSaveBar"></div>' : ''; }
  function paintSaveBar() {
    var x = document.getElementById('ttSaveBar'); if (!x) return;
    var t = AS.at ? ('0' + AS.at.getHours()).slice(-2) + ':' + ('0' + AS.at.getMinutes()).slice(-2) : '';
    var h = (SB.busy ? '<span class="tt-sbs">' + ic('fa-circle-notch fa-spin') + ' กำลังบันทึก...</span>' : dirty ? '<span class="tt-sbs w">' + ic('fa-pen') + ' มีการแก้ไขที่ยังไม่บันทึก <small>· บันทึกอัตโนมัติทุก 90 วินาที</small></span>' : '<span class="tt-sbs ok">' + ic('fa-circle-check') + ' บันทึกแล้ว' + (t ? ' <small>' + t + ' น.</small>' : '') + '</span>') +
      '<button type="button" class="btn btn-success btn-sm" data-tt-qsave' + (dirty && !SB.busy ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' บันทึก</button>';
    if (x._h !== h) { x.innerHTML = h; x._h = h; }
    x.classList.toggle('dirty', !!dirty);
  }
  async function quickSave() {
    if (SB.busy || !dirty || RO || !META) return;
    SB.busy = true; paintSaveBar(); AS.off = false;
    var ok = await autoSave(); SB.busy = false; paintDraftBar();
    if (ok && !dirty) { var x = document.getElementById('ttSaveBar'); if (x) { x.classList.remove('tt-saved'); void x.offsetWidth; x.classList.add('tt-saved'); } }
  }

  // ---------- ข้อมูลตั้งต้น ----------
  function defaults(t) {
    return { v: 2, term: t ? t.term : '1', year: t ? t.year : '', grades: { m1: 4, m2: 4, m3: 4, m4: 3, m5: 3, m6: 3 },
      fixed: [{ k: 'club', n: 'ชุมนุม', d: 2, p: 7, hard: true }, { k: 'dev', n: 'กิจกรรมพัฒนาผู้เรียน', d: 3, p: 7, hard: true }, { k: 'moral', n: 'กิจกรรมคุณธรรมจริยธรรม', d: 4, p: 7, hard: false }, { k: 'social', n: 'กิจกรรมเพื่อสังคม', d: 5, p: 7, hard: false }],
      hr: { p: 8, allow: [1, 4] }, light: [], courses: [], extra: [], dummy: [], bnames: {}, blocks: [], pmDay: {},
      comp: { n: 2, home: {} }, rules: { noSameDay: true, maxDay: 5, maxRun: 3, noLunch: true, calcAm: true, amCap: 65, amMin: 35, coFree: false }, place: {}, lock: {} };
  }
  function nextTerm(t) { if (!t) return { term: '1', year: '' }; return t.term === '1' ? { term: '2', year: t.year } : { term: '1', year: String(+t.year + 1) }; }
  // ---------- ครู ----------
  var PMAP = {};
  function tName(k) { if (!k) return ''; if (k.indexOf('x:') === 0) return k.slice(2); var p = PMAP[k]; return p ? p.name : '(ไม่พบบัญชี)'; }
  function tGroup(k) { var p = PMAP[k]; return p ? p.group || '' : ''; }
  function teachersAll() { var o = B.people.filter(function (p) { return !p.exec; }).map(function (p) { return { k: p.id, n: p.name, g: p.group }; }); D.extra.forEach(function (n) { o.push({ k: 'x:' + n, n: n + ' (ไม่มีบัญชี)', g: '' }); }); return o; }
  function cGroup(c) { return c.group || tGroup(rt(c)[0]) || 'ไม่ระบุ'; }
  function lightKey(c) { return (c.code || '') + '|' + c.name; }
  function isLight(c) { return D.light.indexOf(lightKey(c)) !== -1; }
  // 2.22.0: วิชากิจกรรม (ชุมนุม / พัฒนาผู้เรียน / คุณธรรม / เพื่อสังคม / โฮมรูม) = ตัวคาบพิเศษเอง
  //   c.fx = 'club'|'dev'|'moral'|'social'|'hr' → ไม่เข้าตัวจัด · ไม่นับชน · ไม่ใช้ครูของวิชานี้ตรวจชน · ตามคาบพิเศษเมื่อย้ายที่โครงคาบ · ยังส่งไปเว็บเช็คชื่อ
  var FXK = [['club', /ชุมนุม/], ['moral', /คุณธรรม|จริยธรรม/], ['social', /เพื่อสังคม|สาธารณประโยชน์|จิตอาสา/], ['hr', /โฮมรูม|homeroom/i], ['dev', /พัฒนาผู้เรียน|ลูกเสือ|เนตรนารี|ยุวกาชาด|ผู้บำเพ็ญประโยชน์|นักศึกษาวิชาทหาร/]];
  var FXN = { club: 'ชุมนุม', dev: 'กิจกรรมพัฒนาผู้เรียน', moral: 'กิจกรรมคุณธรรม', social: 'กิจกรรมเพื่อสังคม', hr: 'โฮมรูม (คาบ 8)' };
  function fxGuess(name) { for (var i = 0; i < FXK.length; i++) if (FXK[i][1].test(name || '')) return FXK[i][0]; return ''; }
  function lightGuess(name) { return /แนะแนว|ทุจริต/.test(name || ''); }
  function regular() { return D.courses.filter(function (c) { return !c.fx; }); }
  // 2.22.2: ครูสมมติ (กลุ่ม "ระบบ/อื่นๆ" ในเว็บเช็คชื่อ เช่น ซ่อมเสริมครูที่ปรึกษา) — ไม่ตรวจชนฝั่งครู · ห้องยังตรวจชน · วิชาที่มีแต่ครูสมมติ = วิชาเติมตาราง (จัดหลังสุด)
  function isDummy(k) { return ((D && D.dummy) || []).indexOf(k) !== -1; }
  function rt(c) { return c.t.filter(function (k) { return !isDummy(k); }); }
  // 2.48.3: ครูที่ใช้ตรวจชน — วิชาที่ติ๊ก "ครูร่วมไม่นับชน" นับเฉพาะครูหลัก (คนแรก) · คาบที่ครูร่วมติดสอนวิชาอื่น = ครูหลักสอนคนเดียว
  function ct(c) { var r = rt(c); return c.t2f && c.t.length > 1 ? r.filter(function (k) { return k === c.t[0]; }) : r; }
  function co2(c) { return c.t2f && c.t.length > 1 ? c.t.slice(1).filter(function (k) { return !isDummy(k); }) : []; }
  function t2Busy(S, c, d, q) { return co2(c).some(function (k) { return (S.T[k + '|' + d + '|' + q] || []).length > 0 || blockedFor(k, d, q); }); }
  function isFiller(c) { return c.t.length > 0 && !rt(c).length; }
  // ฉบับร่างเดิม (v1): เชื่อมวิชากิจกรรม · ติ๊กวิชาเบา · คาบ 8 เปลี่ยนความหมายจาก "วันที่ล็อก" เป็น "วันที่ให้ลงวิชาเบาได้"
  function migrate(d) {
    if (!d.hr) d.hr = { p: 8, allow: [1, 4] };
    if (!d.hr.allow) { d.hr.allow = (d.hr.lock || [1, 4]).slice(); delete d.hr.lock; }
    if ((d.v || 1) >= 2) return d;
    d.courses.forEach(function (c) {
      if (c.fx === undefined) c.fx = fxGuess(c.name);
      if (c.fx && c.fx !== 'hr') { delete d.place[c.id]; c.split.forEach(function (x, i) { delete d.lock[c.id + '#' + i]; }); }
      if (!c.fx && lightGuess(c.name) && d.light.indexOf(lightKey(c)) === -1) d.light.push(lightKey(c));
    });
    d.v = 2; return d;
  }

  // ---------- เริ่ม ----------
  async function boot() {
    try { B = await apiCall('ttBoot', {}); } catch (e) { setHtml(tabsEl, ''); setHtml(draftEl, ''); body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    B.people.forEach(function (p) { PMAP[p.id] = p; });
    AT = B.att || null; ARCH = B.archived || []; PLANS = B.plans || []; CATLOCK = !!B.catLock; RPL = B.roomPlans || {}; if (VW) { VW.viewStruct = B.viewStruct; VW.viewTT = B.viewTT; }
    offEl.innerHTML = B.enabled ? '' : '<div class="sb-off">' + ic('fa-eye-slash') + ' ระบบจัดตารางเรียนปิดอยู่ — เห็นเฉพาะผู้ดูแลระบบ · ทำฉบับร่างได้ทุกอย่าง · ยังประกาศใช้ (ส่งไปเว็บเช็คชื่อ) ไม่ได้</div>';
    var first = pickStart(); if (first) await openDraft(first.id); else { paintDraftBar(); renderEmpty(); }
  }
  // ฉบับที่เปิดตอนเข้าหน้า: ฉบับร่างของภาคเรียนที่ใช้อยู่ > ฉบับที่ประกาศล่าสุดของภาคเรียนนั้น > ฉบับล่าสุดที่ไม่ได้จัดเก็บ
  function pickStart() {
    var L = B.drafts.filter(function (d) { return !isArch(d.year); }), cur = curT();
    var inCur = L.filter(function (d) { return cur && d.term === cur.term && d.year === cur.year; });
    return inCur.filter(function (d) { return !d.publishedAt; })[0] || termPubs(cur ? cur.term : '', cur ? cur.year : '')[0] || L.slice().sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); })[0] || null;
  }
  // ---------- 2.39.0: ฉบับ / สถานะ ----------
  function isArch(y) { return ARCH.indexOf(String(y)) !== -1; }
  function curT() { return AT && AT.year ? { term: String(AT.term), year: String(AT.year) } : (B && B.term ? B.term : null); }
  function tIdx(t, y) { return (+y || 0) * 10 + (+t || 0); }
  function dS(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || '')); return m ? (+m[3]) + ' ' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][+m[2] - 1] + ' ' + String(+m[1] + 543).slice(-2) : ''; }
  function dOf(id) { return B.drafts.filter(function (x) { return x.id === id; })[0] || null; }
  function termPubs(t, y) { return B.drafts.filter(function (x) { return x.term === t && x.year === y && x.publishedAt; }).sort(function (a, b) { return String(b.publishedAt).localeCompare(String(a.publishedAt)); }); }
  function verState(d) {
    if (!d || !d.publishedAt) return 'draft';
    var td = todayYmd(); if (d.effDate && d.effDate > td) return 'pending';
    var L = termPubs(d.term, d.year).filter(function (x) { return !x.effDate || x.effDate <= td; });
    return L[0] && L[0].id === d.id ? 'live' : 'old';
  }
  function canCancel(d) { var L = d ? termPubs(d.term, d.year) : []; return !!(d && d.publishedAt && L[0] && L[0].id === d.id && (!d.effDate || d.effDate >= todayYmd())); } // วันเริ่มใช้ = วันนี้ ยังยกเลิกได้ถ้ายังไม่มีใครเช็คชื่อ (เว็บเช็คชื่อตรวจ)
  function vName(d) { return 'ฉบับที่ ' + (d && d.ver ? d.ver : '-'); }
  function vSub(d) { var s = verState(d); return s === 'draft' ? 'ร่าง' : d.effDate ? 'เริ่ม ' + dS(d.effDate) : 'ประกาศ ' + dS(String(d.publishedAt).slice(0, 10)); }
  var VS = { draft: ['fa-pen', ''], pending: ['fa-hourglass-half', 'รอเริ่ม'], live: ['fa-circle-check', 'ใช้อยู่'], old: ['fa-clock-rotate-left', 'เคยใช้'] };
  async function openDraft(id) {
    if (body.children.length) body.classList.add('is-reloading'); else body.innerHTML = '<div class="loading">กำลังโหลดฉบับร่าง...</div>';
    if (AS.t) { clearTimeout(AS.t); AS.t = null; } AS.off = false; AS.at = null;
    try { var r = await apiCall('ttGet', { id: id }); META = { id: r.id, name: r.name, base: r.updatedAt, publishedAt: r.publishedAt, ver: r.ver, effDate: r.effDate, note: r.note, term: r.term, year: r.year }; D = Object.assign(defaults(), { v: 1 }, r.data || {}); D.hr = r.data && r.data.hr ? r.data.hr : defaults().hr; migrate(D); D.rules = Object.assign(defaults().rules, D.rules || {}); if (r.year) { D.term = r.term; D.year = r.year; } }
    catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    RO = !!META.publishedAt || isArch(META.year || D.year);
    if (!rooms().length) D.grades = defaults().grades;
    st.room = st.room && rooms().indexOf(st.room) !== -1 ? st.room : rooms()[0]; st.loadRoom = st.room; st.sel = null;
    setDirty(false); show();
  }
  function renderEmpty() {
    if (st.tab === 'term' || st.tab === 'cat' || st.tab === 'set') { show(); return; }
    setHtml(tabsEl, '');
    var ct = curT();
    body.innerHTML = '<div class="card sb-empty" style="padding:30px">' + ic('fa-table-cells-large') + '<p style="margin-bottom:14px">ยังไม่มีฉบับร่าง</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn btn-primary" data-tt-new="cur">' + ic('fa-pen-to-square') + ' แก้ตารางภาคเรียนที่ใช้อยู่' + (ct ? ' (' + esc(ct.term + '/' + ct.year) + ')' : '') + '</button><button type="button" class="btn btn-secondary" data-tt-new="next">' + ic('fa-forward') + ' เตรียมภาคเรียนใหม่</button><button type="button" class="btn btn-ghost" data-tt-tab="term">' + ic('fa-calendar-days') + ' ตั้งค่าภาคเรียน</button><button type="button" class="btn btn-ghost" data-tt-tab="cat">' + ic('fa-book') + ' คลังรายวิชา</button></div></div>';
  }
  // 2.39.0: แถบสถานะ (ภาคเรียนที่เว็บเช็คชื่อแสดง · ฉบับที่ใช้อยู่ / รอเริ่ม) + ฉบับแยกตามภาคเรียน + ปุ่มของฉบับที่เปิดอยู่
  function statusHtml() {
    var ct = curT(), au = AS.at ? '<span class="tt-pill"><i class="fa-solid fa-floppy-disk"></i> บันทึกอัตโนมัติ ' + ('0' + AS.at.getHours()).slice(-2) + ':' + ('0' + AS.at.getMinutes()).slice(-2) + '</span>' : '';
    if (!AT) return '<div class="tt-status off">' + ic('fa-plug-circle-xmark tt-sic') + '<div><small>เว็บเช็คชื่อ</small><b>เชื่อมต่อไม่ได้ — ไม่แสดงสถานะ</b></div><span class="sb-sp"></span>' + au + '</div>';
    var lk = (AT.termLocks || {})[AT.term + '_' + AT.year], stv = lk === true ? 'locked' : (['open', 'not_opened', 'locked', 'maintenance'].indexOf(lk) !== -1 ? lk : 'open'), so = TM_ST.filter(function (x) { return x[0] === stv; })[0];
    var L = termPubs(ct.term, ct.year), td = todayYmd(), live = L.filter(function (x) { return !x.effDate || x.effDate <= td; })[0], pend = L.filter(function (x) { return x.effDate && x.effDate > td; })[0];
    return '<div class="tt-status">' + ic('fa-tower-broadcast tt-sic') + '<div><small>เว็บเช็คชื่อกำลังแสดง</small><b>ภาคเรียนที่ ' + esc(ct.term + '/' + ct.year) + '</b></div>' +
      '<span class="tt-pill">' + ic(so[1]) + ' ' + so[2] + '</span>' +
      '<span class="tt-pill">' + ic('fa-calendar-check') + ' ใช้อยู่: ' + (live ? vName(live) + (live.effDate ? ' (เริ่ม ' + dS(live.effDate) + ')' : '') : 'ตารางเดิมในเว็บเช็คชื่อ') + '</span>' +
      (pend ? '<span class="tt-pill">' + ic('fa-hourglass-half') + ' รอเริ่ม: ' + vName(pend) + ' (' + dS(pend.effDate) + ')</span>' : '') + '<span class="sb-sp"></span>' + au + '</div>';
  }
  function verBarHtml() {
    var ct = curT(), ci = ct ? tIdx(ct.term, ct.year) : 0, G = {}, order = [];
    B.drafts.forEach(function (d) { if (isArch(d.year)) return; var k = d.year ? d.term + '/' + d.year : '-'; if (!G[k]) { G[k] = []; order.push(k); } G[k].push(d); });
    if (ct && !G[ct.term + '/' + ct.year]) { G[ct.term + '/' + ct.year] = []; order.push(ct.term + '/' + ct.year); }
    var ix = function (k) { if (k === '-') return -1e9; var a = k.split('/'), v = tIdx(a[0], a[1]); return v === ci ? 1e9 : v > ci ? 1e8 - v : v - 1e8; };
    order.sort(function (a, b) { return ix(b) - ix(a); });
    var h = order.map(function (k) {
      var a = k.split('/'), v = k === '-' ? 0 : tIdx(a[0], a[1]), tag = k === '-' ? '' : v === ci ? '<span class="sb-chip gr">' + ic('fa-lock') + ' ภาคเรียนปัจจุบัน</span>' : v > ci ? '<span class="sb-chip bl">ภาคเรียนหน้า</span>' : '<span class="sb-chip">ภาคเรียนก่อน</span>';
      var vs = G[k].slice().sort(function (x, y) { return (x.ver || 0) - (y.ver || 0); }).map(function (d) { var s = verState(d); return '<button type="button" class="tt-ver ' + s + (META && META.id === d.id ? ' on' : '') + '" data-tt-open="' + esc(d.id) + '" title="' + esc(d.name + (d.note ? ' · ' + d.note : '')) + '">' + ic(VS[s][0]) + ' ' + vName(d) + ' <small>· ' + vSub(d) + '</small>' + (VS[s][1] ? '<em class="tt-vs ' + s + '">' + VS[s][1] + '</em>' : '') + '</button>'; }).join('');
      return '<div class="tt-vg"><b>' + (k === '-' ? 'ไม่ระบุภาคเรียน' : 'ภาคเรียนที่ ' + esc(k)) + '</b>' + tag + (vs || '<span class="cb-mut" style="font-size:.84rem">ยังไม่มีฉบับ</span>') + '</div>';
    }).join('');
    var na = B.drafts.filter(function (d) { return isArch(d.year); }).length;
    return '<div class="tt-vrow">' + h + '<span class="sb-sp"></span><button type="button" class="btn btn-ghost btn-sm" data-tt-arch>' + ic('fa-box-archive') + ' คลังปีเก่า' + (na ? ' (' + na + ')' : '') + '</button><button type="button" class="btn btn-secondary btn-sm" data-tt-newmenu>' + ic('fa-plus') + ' ฉบับใหม่</button></div>';
  }
  function paintDraftBar() {
    if (!B) return;
    var h = statusHtml() + '<div class="card tt-dbar">' + verBarHtml();
    if (META) {
      var d = dOf(META.id) || META, s = verState(d), arch = isArch(META.year || (D && D.year));
      h += '<div class="tt-cur">' + ic('fa-file-pen tt-dic') + '<b>' + vName(d) + '</b><span class="tt-cn">' + esc(META.name) + '</span>' + (D ? '<span class="sb-chip gr">ภาคเรียนที่ ' + esc(D.term + '/' + (D.year || '-')) + '</span>' : '') +
        (arch ? '<span class="sb-chip">' + ic('fa-box-archive') + ' จัดเก็บแล้ว · ดูอย่างเดียว</span>' : s !== 'draft' ? '<span class="sb-chip ' + (s === 'pending' ? 'wt' : s === 'live' ? 'ok' : '') + '">' + ic(VS[s][0]) + ' ประกาศแล้ว · ' + vSub(d) + ' · ดูอย่างเดียว</span>' : dirty ? '<span class="sb-chip wt">' + ic('fa-pen') + ' ยังไม่บันทึก</span>' : '<span class="sb-chip ok">' + ic('fa-check') + ' บันทึกแล้ว</span>') +
        '<span class="sb-sp"></span>';
      if (arch) { /* ดูอย่างเดียว */ } else if (s === 'draft') h += '<button type="button" class="btn btn-ghost btn-sm" data-tt-ren>' + ic('fa-i-cursor') + ' เปลี่ยนชื่อ</button><button type="button" class="btn btn-ghost btn-sm" data-tt-dup>' + ic('fa-copy') + ' ทำสำเนา</button><button type="button" class="btn btn-ghost btn-sm" data-tt-del>' + ic('fa-trash') + ' ลบ</button><button type="button" class="btn btn-success btn-sm" data-tt-save' + (dirty ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' บันทึก</button>';
      else {
        if (canCancel(d) && (B.canPub || B.isSuper)) h += '<button type="button" class="btn btn-ghost btn-sm tt-danger" data-tt-unpub>' + ic('fa-rotate-left') + ' ยกเลิกการประกาศ</button>';
        if (s === 'old') h += '<button type="button" class="btn btn-secondary btn-sm" data-tt-copy="back">' + ic('fa-clock-rotate-left') + ' นำฉบับนี้กลับมาใช้</button>';
        h += '<button type="button" class="btn btn-primary btn-sm" data-tt-copy="next">' + ic('fa-pen-to-square') + ' แก้ต่อเป็นฉบับใหม่</button>';
      }
      h += '</div>';
    }
    setHtml(draftEl, h + '</div>'); paintSaveBar();
  }
  // 2.39.1: เรียงแท็บตามลำดับงาน · ห้องเรียน / โครงคาบ / เงื่อนไข / ห้องคอม / ระบบ = แท็บย่อยของ "ตั้งค่า"
  function tabList() { if (!D) return [['cat', 'fa-book', 'คลังรายวิชา'], ['term', 'fa-tower-broadcast', 'การแสดงผล (เว็บเช็คชื่อ)'], ['set', 'fa-gear', 'ตั้งค่า']]; return [['grid', 'fa-table-cells', 'จัดตาราง'], ['load', 'fa-list-check', 'ภาระงานสอน'], ['cat', 'fa-book', 'คลังรายวิชา'], ['term', 'fa-tower-broadcast', 'การแสดงผล (เว็บเช็คชื่อ)'], ['pub', 'fa-paper-plane', 'ประกาศใช้'], ['set', 'fa-gear', 'ตั้งค่า']]; }
  function subList() { if (!D) return [['tch', 'fa-chalkboard-user', 'ครู (เว็บเช็คชื่อ)'], ['sys', 'fa-user-shield', 'ระบบ']]; return [['rooms', 'fa-door-open', 'ห้องเรียน (' + rooms().length + ')'], ['frame', 'fa-clock', 'โครงคาบ'], ['rule', 'fa-ban', 'เงื่อนไข / กันเวลา'], ['comp', 'fa-computer', 'ห้องคอมพิวเตอร์' + (D.rules.compOn ? '' : ' <span class="tt-off">ปิด</span>')], ['tch', 'fa-chalkboard-user', 'ครู (เว็บเช็คชื่อ)'], ['sys', 'fa-user-shield', 'ระบบ']]; }
  function subBar() { if (st.tab !== 'set') return ''; return '<div class="tt-sub" role="tablist">' + subList().map(function (x) { return '<button type="button" class="tt-subb' + (x[0] === st.sub ? ' on' : '') + '" data-tt-sub="' + x[0] + '">' + ic(x[1]) + ' ' + x[2] + '</button>'; }).join('') + '</div>'; }
  function isSub(k) { return st.tab === 'set' && st.sub === k; }
  function show() {
    paintDraftBar();
    if (['rooms', 'frame', 'rule', 'comp', 'tch', 'sys'].indexOf(st.tab) !== -1) { st.sub = st.tab; st.tab = 'set'; }
    if (!tabList().some(function (x) { return x[0] === st.tab; })) st.tab = tabList()[0][0];
    if (st.tab === 'set' && !subList().some(function (x) { return x[0] === st.sub; })) st.sub = subList()[0][0];
    var tk = st.tab + '/' + st.sub; if (tk !== show._k) { body._fade = !!show._k; show._k = tk; }
    setHtml(tabsEl, tabList().map(function (x) { return '<button type="button" class="tab-btn' + (x[0] === st.tab ? ' active' : '') + '" data-tt-tab="' + x[0] + '" role="tab">' + ic(x[1] + ' ui-icon') + ' ' + x[2] + '</button>'; }).join(''));
    if (st.tab === 'set') { ({ rooms: showRooms, frame: showFrame, rule: showRule, comp: showComp, tch: showTch, sys: showSys })[st.sub](); return; }
    ({ load: showLoad, grid: showGrid, pub: showPub, term: showTerm, cat: showCat })[st.tab]();
  }

  // ---------- นำเข้าจากเว็บเช็คชื่อ ----------
  function splitFromSched(list) {
    var byDay = {}; list.forEach(function (x) { if (x.period >= 1 && x.period <= 8) (byDay[x.day] = byDay[x.day] || []).push(x.period); });
    var segs = [];
    Object.keys(byDay).forEach(function (d) { var ps = byDay[d].sort(function (a, b) { return a - b; }); for (var i = 0; i < ps.length; i++) { var L = 1; while (L < 3 && i + L < ps.length && ps[i + L] === ps[i] + L && !(ps[i] + L === 5 && ps[i] <= 4)) L++; segs.push({ d: +d, p: ps[i], len: L }); i += L - 1; } }); // 2.39.0: คาบติดกันถึง 3 คาบ = บล็อกเดียว (ไม่คร่อมพักกลางวัน)
    segs.sort(function (a, b) { return b.len - a.len || a.d - b.d; });
    return segs;
  }
  function fromImport(j, t) {
    var d = defaults(t), byName = {};
    (j.teachers || []).forEach(function (x) { if (x.hubId && PMAP[x.hubId]) { byName[x.name] = x.hubId; d.bnames[x.hubId] = x.name; } });
    var sysN = {}; (j.teachers || []).forEach(function (x) { if (x.sys) sysN[x.name] = 1; }); // 2.22.2: เว็บเช็คชื่อบอกกลุ่ม "ระบบ/อื่นๆ" มาให้
    function key(n) { n = String(n || '').trim(); if (!n) return ''; if (byName[n]) return byName[n]; if (d.extra.indexOf(n) === -1) d.extra.push(n); return 'x:' + n; }
    var rc = j.roomCounts || {}; if (Object.keys(rc).length) ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].forEach(function (g) { d.grades[g] = +rc[g] || 0; });
    (j.subjects || []).forEach(function (s) {
      var segs = splitFromSched(s.schedules || []), n = segs.reduce(function (a, x) { return a + x.len; }, 0);
      var c = { id: uid(), src: s.id, room: s.roomId, code: s.code, name: s.name, n: n || 1, split: segs.length ? segs.map(function (x) { return x.len; }) : [1], t: [key(s.teacher), key(s.teacher2)].filter(Boolean), comp: '', calc: false, group: '', cr: s.credits };
      c.fx = fxGuess(s.name);
      if (!c.fx && c.t.length > 1 && (s.t2off || []).length) c.t2f = true; // 2.48.3
      c.calc = !c.fx && cGroup(c) === 'คณิตศาสตร์';
      if (!c.fx && /คอมพิวเตอร์|วิทยาการคำนวณ|computer/i.test(s.name)) c.comp = 'any';
      if (!c.fx && lightGuess(s.name) && d.light.indexOf(lightKey(c)) === -1) d.light.push(lightKey(c));
      d.courses.push(c);
      if (segs.length && (!c.fx || c.fx === 'hr')) d.place[c.id] = segs.map(function (x) { return { d: x.d, p: x.p, len: x.len }; });
      else if (segs.length && c.fx) { c.fxAt = []; segs.forEach(function (x) { for (var q = 0; q < x.len; q++) c.fxAt.push({ d: x.d, p: x.p + q }); }); } // 2.38.7: คาบกิจกรรมตามตารางจริง (ไม่ย้ายตอนประกาศ)
    });
    // 2.38.7: คาบพิเศษของแต่ละกิจกรรม = คาบที่ใช้มากที่สุดในตารางเดิม · ห้องที่ตรงคาบพิเศษไม่ต้องเก็บคาบเฉพาะ
    d.fixed.forEach(function (f) {
      var cnt = {}; d.courses.forEach(function (c) { if (c.fx === f.k && c.fxAt && c.fxAt.length) { var k0 = c.fxAt[0].d + '|' + c.fxAt[0].p; cnt[k0] = (cnt[k0] || 0) + 1; } });
      var best = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0]; if (!best) return;
      f.d = +best.split('|')[0]; f.p = +best.split('|')[1];
    });
    d.courses.forEach(function (c) { if (!c.fxAt) return; var f = d.fixed.filter(function (z) { return z.k === c.fx; })[0]; if (f && c.fxAt.length === 1 && c.fxAt[0].d === f.d && c.fxAt[0].p === f.p) delete c.fxAt; });
    Object.keys(sysN).forEach(function (n) { var k = byName[n] || 'x:' + n; if (d.courses.some(function (c) { return c.t.indexOf(k) !== -1; }) && d.dummy.indexOf(k) === -1) d.dummy.push(k); });
    return d;
  }
  // 2.39.0: ฉบับใหม่ 2 แบบ — ระบบเลือกแหล่งข้อมูลเอง (ฉบับที่ประกาศในเว็บส่งงาน ก่อน · ไม่มี = ดึงจากเว็บเช็คชื่อ)
  //   cur = แก้ตารางภาคเรียนที่ใช้อยู่ (คงคาบเดิม แก้เฉพาะที่เปลี่ยน) · next = เตรียมภาคเรียนใหม่ (วิชา + ครูเดิม · ตารางว่าง · เทียบตารางเก่าได้)
  async function loadSrc(t, y) { // ไม่มีป็อปอัปของตัวเอง (อยู่ในป็อปอัป "กำลังสร้างฉบับใหม่")
    var pv = termPubs(t, y)[0];
    if (pv) { var g = await apiCall('ttGet', { id: pv.id }); var d0 = Object.assign(defaults(), { v: 1 }, g.data || {}); migrate(d0); d0.rules = Object.assign(defaults().rules, d0.rules || {}); return { d: d0, label: vName(pv) + ' · ภาคเรียนที่ ' + t + '/' + y, ver: pv.ver }; }
    var r = await apiCall('ttImport', { term: t, year: y });
    if (!(r.subjects || []).length) throw new Error('ภาคเรียนที่ ' + t + '/' + y + ' ไม่มีวิชา (ทั้งในเว็บส่งงานและเว็บเช็คชื่อ)');
    return { d: fromImport(r, { term: t, year: y }), label: 'ตารางในเว็บเช็คชื่อ · ภาคเรียนที่ ' + t + '/' + y, imp: true };
  }
  async function newDraft(kind) {
    if (dirty && !(await autoSave()) && !(await askConfirm('ฉบับร่างนี้ยังไม่ได้บันทึก — สร้างฉบับใหม่เลยไหม?', 'สร้างฉบับใหม่'))) return;
    var ct = curT(), pp = null;
    if (kind === 'cur' && !ct) { showToast('ไม่ทราบภาคเรียนปัจจุบัน — ตั้งที่แท็บภาคเรียน', true); return; }
    if (kind !== 'cur') { pp = await askPrep(kind); if (!pp) return; }
    var R = await withProgress('กำลังสร้างฉบับใหม่', async function () {
      var d, name, note = '', tab = 'grid';
      if (kind === 'cur') {
        var src = await loadSrc(ct.term, ct.year);
        d = src.d; d.term = ct.term; d.year = ct.year; d.ref = buildRef(d, src.label); delete d.conf0;
        name = 'แก้ตารางภาคเรียนที่ ' + ct.term + '/' + ct.year; note = src.ver ? 'คัดลอกจากฉบับที่ ' + src.ver : 'ดึงจากเว็บเช็คชื่อ';
      } else if (kind === 'blank') { d = defaults({ term: pp.tt, year: pp.ty }); name = 'ฉบับว่าง ' + pp.tt + '/' + pp.ty; tab = 'rooms'; }
      else {
        var s2 = await loadSrc(pp.st, pp.sy);
        d = clone(s2.d); d.term = pp.tt; d.year = pp.ty; d.ref = buildRef(s2.d, s2.label); delete d.conf0;
        d.courses.forEach(function (c) { delete c.src; }); // ภาคเรียนใหม่ = วิชาใหม่ในเว็บเช็คชื่อ
        if (!pp.keep) { d.place = {}; d.lock = {}; d.pmDay = {}; tab = 'load'; }
        name = 'ภาคเรียนที่ ' + pp.tt + '/' + pp.ty + ' (ตั้งต้นจาก ' + pp.st + '/' + pp.sy + ')'; note = 'ตั้งต้นจาก ' + s2.label + (pp.keep ? ' · คาบเดิม' : ' · ตารางว่าง');
      }
      D = d; META = null; RO = false;
      if (kind === 'cur' || (kind === 'next' && pp.keep)) confMark();
      var ev = evaluate();
      var r = await apiCall('ttSave', { id: '', name: name, term: D.term, year: D.year, data: D, score: ev.score, stat: { courses: D.courses.length, unplaced: ev.unplaced, conflicts: ev.conflicts }, note: note });
      return { r: r, name: name, note: note, tab: tab };
    }, { successLabel: 'สร้างฉบับใหม่แล้ว' });
    if (!R.ok) { D = null; META = null; dirty = false; boot(); return; }
    var x = R.data; META = { id: x.r.id, name: x.name, base: x.r.updatedAt, publishedAt: '', ver: x.r.ver, term: x.r.term, year: x.r.year, effDate: '', note: x.note }; B.drafts = x.r.drafts; AS.off = false;
    st.room = rooms()[0]; st.loadRoom = st.room; st.sel = null; st.tab = x.tab; setDirty(false); show();
    if (kind === 'next') showToast('ตรวจวิชา / ครูในแท็บภาระงานสอน แล้วจัดตาราง · กด "เทียบตารางเก่า" ที่แท็บจัดตาราง');
  }
  // แก้ต่อเป็นฉบับใหม่ / นำฉบับเดิมกลับมาใช้ (ภาคเรียนเดียวกัน · รหัสวิชาเดิม = ประวัติเช็คชื่อต่อเนื่อง)
  async function copyAsNew(mode) {
    var d0 = dOf(META.id) || META, label = vName(d0);
    var d = clone(D); d.ref = buildRef(D, label + ' · ภาคเรียนที่ ' + D.term + '/' + D.year); delete d.conf0;
    D = d; META = null; RO = false; dirty = true; confMark();
    if (!(await saveDraft(false, mode === 'back' ? 'นำ' + label + ' กลับมาใช้' : 'แก้ต่อจาก' + label, mode === 'back' ? 'นำ' + label + ' กลับมาใช้' : 'แก้ต่อจาก' + label))) { boot(); return; }
    st.sel = null; st.tab = mode === 'back' ? 'pub' : 'grid'; show();
    showToast(mode === 'back' ? 'เลือกวันที่เริ่มใช้ แล้วกด "ประกาศใช้" — ตารางกลับเป็นแบบ' + label + ' ตั้งแต่วันนั้น' : 'สร้างฉบับใหม่แล้ว — แก้ได้เลย');
  }
  function askPrep(kind) {
    return new Promise(function (res) {
      var ct = curT() || { term: '1', year: '2569' }, nx = nextTerm(ct), sy = String((+nx.year || 0) - 1);
      var tSel = function (id, v, n) { var o = ''; for (var i = 1; i <= n; i++) o += '<option' + (String(i) === String(v) ? ' selected' : '') + '>' + i + '</option>'; return '<select id="' + id + '" class="sb-in">' + o + '</select>'; };
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      m.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic(kind === 'blank' ? 'fa-plus' : 'fa-forward') + ' ' + (kind === 'blank' ? 'ฉบับว่าง' : 'เตรียมภาคเรียนใหม่') + '</h3>' +
        '<div class="tm-row"><b style="min-width:120px">ภาคเรียนของฉบับ</b><label>ภาคเรียนที่ ' + tSel('ppT', nx.term, 3) + '</label><label>ปีการศึกษา <input id="ppY" class="sb-num" style="width:90px" maxlength="4" inputmode="numeric" value="' + esc(nx.year) + '" /></label></div>' +
        (kind === 'blank' ? '<p class="cb-mut">เริ่มจากศูนย์ — ตั้งห้องเรียน แล้วเพิ่มวิชาจากคลังรายวิชา</p>' :
          '<div class="tm-row"><b style="min-width:120px">ดึงวิชา + ครูจาก</b><label>ภาคเรียนที่ ' + tSel('ppST', nx.term, 3) + '</label><label>ปีการศึกษา <input id="ppSY" class="sb-num" style="width:90px" maxlength="4" inputmode="numeric" value="' + esc(sy) + '" /></label></div>' +
          '<p class="cb-mut" id="ppHint" style="margin-top:0"></p><label class="tt-ck"><input type="checkbox" id="ppKeep" /> ติดคาบเดิมมาด้วย (ไม่ติ๊ก = ตารางว่าง จัดใหม่ · กด "เทียบตารางเก่า" ดูตำแหน่งเดิมได้)</label>') +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-ok>' + ic('fa-check') + ' สร้างฉบับ</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      var hint = function () { var h = m.querySelector('#ppHint'); if (!h) return; var t = m.querySelector('#ppST').value, y = m.querySelector('#ppSY').value.trim(), pv = termPubs(t, y)[0]; h.innerHTML = /^\d{4}$/.test(y) ? ic('fa-circle-info') + ' ' + (pv ? 'ใช้' + vName(pv) + ' (ประกาศล่าสุดของภาคเรียนที่ ' + esc(t + '/' + y) + ' ในเว็บส่งงาน)' : 'ยังไม่มีฉบับที่ประกาศจากเว็บส่งงาน — ดึงจากเว็บเช็คชื่อ') : ''; };
      hint(); m.addEventListener('input', hint); m.addEventListener('change', hint);
      var done = function (v) { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(v); };
      m.addEventListener('click', function (e) {
        if (e.target.closest('[data-x]')) { done(null); return; }
        if (!e.target.closest('[data-ok]')) return;
        var tt = m.querySelector('#ppT').value, ty = m.querySelector('#ppY').value.trim();
        if (!/^\d{4}$/.test(ty)) { showToast('ปีการศึกษาไม่ถูกต้อง', true); return; }
        if (isArch(ty)) { showToast('ปีการศึกษา ' + ty + ' จัดเก็บแล้ว', true); return; }
        if (kind === 'blank') { done({ tt: tt, ty: ty }); return; }
        var st0 = m.querySelector('#ppST').value, sy0 = m.querySelector('#ppSY').value.trim();
        if (!/^\d{4}$/.test(sy0)) { showToast('ปีการศึกษาต้นทางไม่ถูกต้อง', true); return; }
        done({ tt: tt, ty: ty, st: st0, sy: sy0, keep: m.querySelector('#ppKeep').checked });
      });
    });
  }
  // ตำแหน่งในตารางเก่า (ปุ่ม "เทียบตารางเก่า") — กุญแจ ห้อง|รหัส|ชื่อ(|ครู)
  function buildRef(d, label) {
    var m = {}, m2 = {};
    (d.courses || []).forEach(function (c) { if (c.fx) return; var arr = []; ((d.place || {})[c.id] || []).forEach(function (x, i) { if (x) arr.push([x.d, x.p, (c.split || [])[i] || x.len || 1]); }); if (!arr.length) return; var k3 = c.room + '|' + (c.code || '') + '|' + c.name; m[k3 + '|' + ((c.t || [])[0] || '')] = arr; m2[k3] = (m2[k3] || []).concat(arr); });
    return { label: label, m: m, m2: m2 };
  }
  function refOf(c) { if (!D.ref) return []; var k3 = c.room + '|' + (c.code || '') + '|' + c.name; return D.ref.m[k3 + '|' + (c.t[0] || '')] || D.ref.m2[k3] || []; }
  async function saveDraft(asNew, name, note) {
    if (AS.t) { clearTimeout(AS.t); AS.t = null; }
    if (RO && !asNew) return true;
    var ev = evaluate(), c0 = CHG;
    var p = { id: asNew || !META ? '' : META.id, base: asNew || !META ? '' : META.base, name: name || (META ? META.name : 'ฉบับร่าง'), term: D.term, year: D.year, data: D, score: ev.score, stat: { courses: D.courses.length, unplaced: ev.unplaced, conflicts: ev.conflicts }, note: note || '' };
    var r = await withProgress('กำลังบันทึกฉบับร่าง', function () { return apiCall('ttSave', p); }, { successLabel: 'บันทึกแล้ว' });
    if (!r.ok) return false;
    var isNew = asNew || !META;
    META = { id: r.data.id, name: p.name, base: r.data.updatedAt, publishedAt: isNew ? '' : META.publishedAt, ver: r.data.ver, term: r.data.term, year: r.data.year, effDate: '', note: isNew ? p.note : META.note }; B.drafts = r.data.drafts; RO = false; AS.off = false;
    AS.at = new Date(); if (CHG === c0) setDirty(false); else paintDraftBar();
    return true;
  }

  // ---------- แท็บ ห้องเรียน ----------
  function showRooms() {
    var h = '<div class="card"><h3 style="margin-top:0">' + ic('fa-door-open ui-icon') + ' จำนวนห้องเรียน</h3><p class="cb-mut" style="margin-top:-4px">ตั้งที่นี่แทนเว็บเช็คชื่อ — มีผลกับเว็บเช็คชื่อเมื่อประกาศใช้ตาราง · โรงเรียนเรียนประจำห้อง (ไม่เดินเรียน)</p><div class="tt-grades">';
    for (var g = 1; g <= 6; g++) h += '<label><span>ม.' + g + '</span><input type="number" class="sb-num" min="0" max="20" data-grade="m' + g + '" value="' + (+D.grades['m' + g] || 0) + '" /> ห้อง</label>';
    h += '</div><p style="margin:12px 0 0"><b>รวม ' + rooms().length + ' ห้อง</b></p></div>';
    // 2.39.1: แผนการเรียนของแต่ละห้อง (ฉบับนี้) + รายการแผน (ส่วนกลาง ใช้กับคลังรายวิชา)
    var RI = rpInfo(), rp = RI.map, popt = function (v) { return '<option value="">ปกติ</option>' + PLANS.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === v ? ' selected' : '') + '>' + esc(p.name) + (p.foreign ? ' ★' : '') + '</option>'; }).join(''); };
    var stTxt = { saved: '<span class="sb-chip ok">' + ic('fa-check') + ' บันทึกแล้ว</span>', edit: '<span class="sb-chip wt">' + ic('fa-pen') + ' ยังไม่บันทึก</span>', shift: '<span class="sb-chip wt">' + ic('fa-arrow-up-wide-short') + ' เลื่อนชั้นจากปี ' + (+RI.y - 1) + ' ให้แล้ว — ตรวจแล้วกดบันทึก</span>', legacy: '<span class="sb-chip wt">ยังไม่บันทึก</span>', none: '' }[RI.st];
    h += '<div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-route ui-icon') + ' แผนการเรียนของห้อง' + (RI.y ? ' · ปีการศึกษา ' + esc(RI.y) : '') + '</h3><p class="cb-mut" style="margin-top:-4px">ใช้ตอน "ใส่วิชาตามแผนการเรียน" / "เพิ่มจากคลังรายวิชา" · ★ = เรียนกับครูต่างชาติ (ใช้แบบการสอนห้องพิเศษ) · ใช้ทุกฉบับของปีนี้ · ปีถัดไปเลื่อนชั้นให้เอง (ม.1 IEP → ม.2 IEP → ม.3 IEP)</p><div class="tt-rplan">';
    for (var g2 = 1; g2 <= 6; g2++) { var rr = rooms().filter(function (r) { return r.indexOf('m' + g2 + '_') === 0; }); if (!rr.length) continue; h += '<div class="tt-rpg"><b>ม.' + g2 + ' · ' + rr.length + ' ห้อง</b>' + rr.map(function (r) { var p = planOf(r); return '<label class="tt-rpr' + (p ? (p.foreign ? ' fo' : ' pl') : '') + '"><span>' + roomName(r) + '</span><select class="sb-in" data-rplan="' + r + '">' + popt(rp[r] || '') + '</select></label>'; }).join('') + '</div>'; }
    h += '</div><div class="tt-rpbar">' + stTxt + '<span class="sb-sp"></span><button type="button" class="btn btn-success btn-sm" data-rplan-save' + (RI.y && RI.st !== 'saved' ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' บันทึกแผนการเรียน</button></div></div>';
    h += '<div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-list-ul ui-icon') + ' รายการแผนการเรียน <small class="cb-mut">(ใช้ทุกฉบับ · บันทึกทันที)</small></h3><div class="tt-plans">' +
      (PLANS.length ? PLANS.map(function (p) { return '<div class="tt-plan"><input class="sb-in" data-plan-n="' + esc(p.id) + '" value="' + esc(p.name) + '" maxlength="40" /><label class="tt-ck"><input type="checkbox" data-plan-f="' + esc(p.id) + '"' + (p.foreign ? ' checked' : '') + ' /> ★ เรียนกับครูต่างชาติ</label><button type="button" class="sb-x" data-plan-del="' + esc(p.id) + '" aria-label="ลบแผน">' + ic('fa-trash') + '</button></div>'; }).join('') : '<p class="cb-mut">ยังไม่มี — ห้องทั้งหมดเป็น "ปกติ"</p>') +
      '</div><div class="tm-row" style="margin-top:10px"><input id="planNew" class="sb-in" maxlength="40" placeholder="เช่น IEP · วิทย์-คณิต · ดนตรี · การงาน" style="min-width:240px" /><label class="tt-ck"><input type="checkbox" id="planNewF" /> ★ เรียนกับครูต่างชาติ</label><button type="button" class="btn btn-secondary btn-sm" data-plan-add>' + ic('fa-plus') + ' เพิ่มแผน</button></div></div>';
    body.innerHTML = subBar() + h;
  }
  async function plansSave(list) {
    var r = await withProgress('กำลังบันทึกแผนการเรียน', function () { return apiCall('ttPlansSave', { plans: list }); }, { successLabel: 'บันทึกแล้ว' });
    if (r.ok) { PLANS = r.data.plans || []; B.plans = PLANS; showRooms(); }
  }
  // ---------- แท็บ โครงคาบ ----------
  function dSel(attr, v) { return '<select class="sb-in" ' + attr + '>' + DAYS.map(function (d) { return '<option value="' + d + '"' + (d === v ? ' selected' : '') + '>' + DN[d] + '</option>'; }).join('') + '</select>'; }
  function pSel(attr, v) { return '<select class="sb-in" ' + attr + '>' + PER.map(function (p) { return '<option value="' + p + '"' + (p === v ? ' selected' : '') + '>คาบ ' + p + '</option>'; }).join('') + '</select>'; }
  function showFrame() {
    var uniq = {}, list = [], fxn = {}; D.courses.forEach(function (c) { if (c.fx) { fxn[c.fx] = (fxn[c.fx] || 0) + 1; return; } var k = lightKey(c); if (!uniq[k]) { uniq[k] = 1; list.push(c); } }); list.sort(function (a, b) { return (a.code || '').localeCompare(b.code || ''); });
    var h = '<div class="sb-2col"><div class="card"><h3 style="margin-top:0">' + ic('fa-clock ui-icon') + ' คาบเรียน</h3><p class="cb-mut" style="margin-top:-4px">จันทร์–ศุกร์ · คาบ 1–8 · พักกลางวันหลังคาบ 4 · คาบเช้า = 1–4 · คาบ A / B (เข้าแถว / โฮมรูมเช้า) เป็นคาบระบบ ไม่อยู่ในการจัด</p>' +
      '<table class="sb-tb tt-ptimes"><tbody>' + PER.map(function (p) { return '<tr><td>คาบ ' + p + '</td><td>' + TIMES[p] + ' น.</td><td class="cb-mut">' + (p <= 4 ? 'เช้า' : 'บ่าย') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<h3>' + ic('fa-thumbtack ui-icon') + ' คาบพิเศษ (ทุกห้องพร้อมกัน)</h3>' + D.fixed.map(function (f, i) { return '<div class="tt-fx"><b>' + esc(f.n) + '</b>' + dSel('data-fx-d="' + i + '"', f.d) + pSel('data-fx-p="' + i + '"', f.p) + '<label class="tt-ck"><input type="checkbox" data-fx-h="' + i + '"' + (f.hard ? ' checked' : '') + ' /> ห้ามวิชาอื่นลงชน</label>' + (fxn[f.k] ? '<span class="sb-chip gr" title="วิชากิจกรรมที่เชื่อมกับคาบนี้ — ย้ายคาบแล้ววิชาย้ายตาม">' + ic('fa-link') + ' ' + fxn[f.k] + ' ห้อง</span>' : '') + '</div>'; }).join('') +
      '<p class="cb-mut" style="font-size:.84rem">ไม่ติ๊ก "ห้ามชน" = ระบบลงวิชาอื่นได้เมื่อจัดไม่ลงจริง ๆ (แสดงสีเทา · หักคะแนนเล็กน้อย) · วิชากิจกรรมในแท็บภาระงานสอน (คอลัมน์ "คาบพิเศษ") คือตัวคาบนี้เอง ไม่นับว่าชน</p></div>' +
      '<div class="card"><h3 style="margin-top:0">' + ic('fa-house-user ui-icon') + ' คาบ 8 โฮมรูม</h3><p class="cb-mut" style="margin-top:-4px">คาบ 8 ทุกวันเป็นโฮมรูม · วิชาปกติไม่ลงคาบ 8 · วันที่ติ๊ก = ลงวิชาเบาได้ (ระบบลงวิชาเบาในช่องนี้ก่อน) · วันที่ไม่ติ๊ก = โฮมรูมอย่างเดียว</p><b style="display:block;margin-bottom:6px;color:var(--text)">วันที่ให้ลงวิชาเบาในคาบ 8 ได้</b><div class="tt-days">' + DAYS.map(function (d) { return '<label class="tt-ck"><input type="checkbox" data-hr-allow="' + d + '"' + (D.hr.allow.indexOf(d) !== -1 ? ' checked' : '') + ' /> ' + DN[d] + '</label>'; }).join('') + '</div>' +
      '<h3>' + ic('fa-feather ui-icon') + ' วิชาเบา (ลงคาบ 8 ได้)</h3><p class="cb-mut" style="margin-top:-4px">เช่น แนะแนว ต้านทุจริต (ติ๊กให้อัตโนมัติตอนนำเข้า)</p><div class="tt-light">' + (list.length ? list.map(function (c) { var k = lightKey(c); return '<label class="tt-ck"><input type="checkbox" data-light="' + esc(k) + '"' + (D.light.indexOf(k) !== -1 ? ' checked' : '') + ' /> ' + esc((c.code ? c.code + ' ' : '') + c.name) + '</label>'; }).join('') : '<span class="cb-mut">ยังไม่มีวิชา (เพิ่มที่แท็บภาระงานสอน)</span>') + '</div></div></div>';
    body.innerHTML = subBar() + h;
  }
  // ---------- แท็บ ภาระงานสอน ----------
  function tSel(attr, v, allowEmpty) { return '<select class="sb-in tt-tsel" ' + attr + '>' + (allowEmpty ? '<option value="">—</option>' : '<option value="">— เลือกครู —</option>') + teachersAll().map(function (t) { return '<option value="' + esc(t.k) + '"' + (t.k === v ? ' selected' : '') + '>' + esc(t.n) + '</option>'; }).join('') + '</select>'; }
  function splitTxt(a) { return a.join('+'); }
  // 2.39.0: รูปแบบบล็อก — ค่าเริ่มต้น 2 ชม. = 1+1 · 3 ชม. = 2+1 · 4 ชม. ขึ้นไป = 2+2(+…) · ตั้งค่าเริ่มต้นเองได้ที่แท็บเงื่อนไข (D.rules.blk)
  function sumA(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function baseSplit(n) { n = +n || 1; if (n === 1) return [1]; if (n === 2) return [1, 1]; if (n === 3) return [2, 1]; var o = []; for (var i = 0; i < Math.floor(n / 2); i++) o.push(2); if (n % 2) o.push(1); return o; }
  function defSplit(n) { n = +n || 1; var b = D && D.rules && D.rules.blk ? D.rules.blk[n] : null; return Array.isArray(b) && sumA(b) === n ? b.slice() : baseSplit(n); }
  function blkOpts(n) {
    n = +n || 1; var ones = []; for (var i = 0; i < n; i++) ones.push(1);
    var L = n === 1 ? [[1]] : n === 2 ? [[1, 1], [2]] : n === 3 ? [[2, 1], [1, 1, 1], [3]] : n === 4 ? [[2, 2], [2, 1, 1], [3, 1], ones] : n === 5 ? [[2, 2, 1], [3, 2], [2, 1, 1, 1], ones] : [baseSplit(n), ones];
    return L;
  }
  function blkSame(a, b) { return a.join(',') === b.join(','); }
  function blkHtml(a) { return '<span class="tt-bk">' + a.map(function (x) { return '<i class="u' + Math.min(3, x) + '"></i>'; }).join('') + '</span>'; }
  function blkChips(c) {
    var L = blkOpts(c.n), cur = c.split, df = defSplit(c.n), has = L.some(function (a) { return blkSame(a, cur); });
    if (!has && sumA(cur) === +c.n) L = [cur].concat(L);
    return '<div class="tt-bks">' + L.map(function (a) { var on = blkSame(a, cur); return '<button type="button" class="tt-bo' + (on ? ' on' : '') + '" data-blk="' + a.join(',') + '" title="' + (a.length === 1 && a[0] > 1 ? a[0] + ' คาบติดกัน' : a.join(' + ')) + (blkSame(a, df) ? ' (ค่าเริ่มต้น)' : '') + '">' + blkHtml(a) + '<span>' + a.join('+') + '</span>' + (blkSame(a, df) ? '<em>เริ่มต้น</em>' : '') + '</button>'; }).join('') + (sumA(cur) !== +c.n ? '<span class="tt-bad">' + ic('fa-triangle-exclamation') + ' ไม่ครบ ' + c.n + ' คาบ</span>' : '') + '</div>';
  }
  function showLoad() {
    if (!CAT) { catLoad().then(function () { if (st.tab === 'load') showLoad(); }).catch(function () { /* ไม่มีคลัง = ไม่มีปุ่มแยกส่วนจากคลัง */ }); CAT = CAT || null; }
    var R = rooms(); if (st.loadRoom !== '*' && R.indexOf(st.loadRoom) === -1) st.loadRoom = R[0];
    var AL = st.loadRoom === '*', cs0 = D.courses.filter(function (c) { return AL || c.room === st.loadRoom; });
    if (st.lgrp && !cs0.some(function (c) { return grpOf(c) === st.lgrp; })) st.lgrp = '';
    var cs = sorted(cs0.filter(function (c) { return !st.lgrp || grpOf(c) === st.lgrp; }), AL);
    if (!AL) structEnsure();
    var h = '<div class="card"><div class="sb-bar"><h3 style="margin:0">' + ic('fa-list-check ui-icon') + ' ภาระงานสอน</h3><select id="ttLoadRoom" class="sb-in"><option value="*"' + (AL ? ' selected' : '') + '>ทุกห้อง (' + D.courses.length + ' แถว)</option>' + R.map(function (r) { var n = D.courses.filter(function (c) { return c.room === r; }).reduce(function (a, c) { return a + (+c.n || 0); }, 0); return '<option value="' + r + '"' + (r === st.loadRoom ? ' selected' : '') + '>' + esc(roomLbl(r)) + ' (' + n + ' คาบ)</option>'; }).join('') + '</select><span class="sb-sp"></span>' +
      (AL ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-tt-copyroom>' + ic('fa-copy') + ' คัดลอกไปห้องอื่นในระดับเดียวกัน</button>') + '<button type="button" class="btn btn-ghost btn-sm" data-tt-catsync>' + ic('fa-arrows-rotate') + ' อัปเดตจากคลัง</button><button type="button" class="btn btn-primary btn-sm" data-tt-byplan>' + ic('fa-route') + ' ใส่วิชาตามแผนการเรียน</button>' + (AL ? '' : '<button type="button" class="btn btn-secondary btn-sm" data-tt-addcat>' + ic('fa-book') + ' เพิ่มจากคลังรายวิชา</button><button type="button" class="btn btn-secondary btn-sm" data-tt-addc>' + ic('fa-plus') + ' เพิ่มวิชา</button>') + '</div>' +
      '<div class="tt-fbar">' + grpChips(cs0, st.lgrp, 'data-lgrp') + sortSel('ttLSort') + '</div>' + (AL ? '' : structLine(st.loadRoom)) + (AL ? '<p class="tt-rpinfo">' + ic('fa-layer-group') + ' ทุกห้อง — แสดง ' + cs.length + ' แถว' + (st.lgrp ? ' ของกลุ่มสาระ' + esc(st.lgrp) : '') + ' · แก้ได้เหมือนรายห้อง · <button type="button" class="btn btn-ghost btn-sm" data-tt-sckall>' + ic('fa-sitemap') + ' ตรวจกับโครงสร้างหลักสูตรทุกห้อง</button></p>' : '') +
      (!AL && planOf(st.loadRoom) ? '<p class="tt-rpinfo">' + ic('fa-route') + ' ' + esc(roomName(st.loadRoom)) + ' แผน <b>' + esc(planOf(st.loadRoom).name) + '</b>' + (planOf(st.loadRoom).foreign ? ' · ★ เรียนกับครูต่างชาติ (วิชาที่มีแบบการสอนห้องพิเศษ แยกส่วนผู้สอนให้)' : '') + '</p>' : '') +
      (AL ? '' : '<label class="tt-ck" style="margin:0 0 8px"><input type="checkbox" id="ttBlkAll"' + (st.blkAll ? ' checked' : '') + ' /> เปลี่ยนรูปแบบบล็อกให้วิชาเดียวกันทุกห้องใน ม.' + esc(st.loadRoom.charAt(1)) + ' ด้วย</label>') +
      '<div class="sb-tw"><table class="sb-tb tt-load"><thead><tr>' + (AL ? '<th>ห้อง</th>' : '') + '<th>รหัส</th><th>ชื่อวิชา</th><th class="c">คาบ/สัปดาห์</th><th>รูปแบบบล็อก</th><th>ครูผู้สอน</th><th>ครูร่วม</th>' + (D.rules.compOn ? '<th>ห้องคอม</th>' : '') + '<th class="c">คำนวณ</th><th>คาบพิเศษ</th><th></th></tr></thead><tbody>' +
      cs.map(function (c) {
        return '<tr data-c="' + c.id + '"' + (c.fx ? ' class="tt-fxrow"' : '') + '>' + (AL ? '<td class="tt-rmc">' + esc(roomName(c.room)) + '</td>' : '') + '<td><input class="sb-in tt-code" data-f="code" value="' + esc(c.code) + '" maxlength="20" /></td><td><input class="sb-in tt-nm" data-f="name" value="' + esc(c.name) + '" maxlength="80" />' + (c.part ? '<span class="tt-part ' + c.part + '">' + (c.part === 'f' ? 'ส่วนครูต่างชาติ' : 'ส่วนครูไทย') + '</span>' : '') + '</td><td class="c"><input type="number" class="sb-num" data-f="n" min="1" max="10" value="' + c.n + '" /></td>' +
          '<td>' + (c.fx ? '<span class="cb-mut" style="font-size:.8rem">ตามคาบพิเศษ</span>' : blkChips(c)) + '</td><td>' + tSel('data-f="t0"', c.t[0] || '') + '</td><td>' + tSel('data-f="t1"', c.t[1] || '', true) + '<label class="tt-t2f"' + (c.t[1] && !c.fx ? '' : ' hidden') + ' title="ครูร่วมติดสอนวิชาอื่นได้ — คาบนั้นครูหลักสอนคนเดียว (ตารางของครูร่วมไม่แสดงคาบนั้น)"><input type="checkbox" data-f="t2f"' + (c.t2f ? ' checked' : '') + ' /> ครูร่วมไม่นับชน</label></td>' +
          (!D.rules.compOn ? '' : '<td><select class="sb-in" data-f="comp"><option value="">ไม่ใช้</option><option value="any"' + (c.comp === 'any' ? ' selected' : '') + '>ห้องคอม (ห้องหลักของครู)</option>' + [1, 2, 3].slice(0, D.comp.n).map(function (i) { return '<option value="' + i + '"' + (c.comp === String(i) ? ' selected' : '') + '>ห้องคอม ' + i + '</option>'; }).join('') + '</select></td>') +
          '<td class="c"><input type="checkbox" data-f="calc"' + (c.calc ? ' checked' : '') + ' title="วิชาคำนวณ (ควรอยู่ช่วงเช้า)" /></td><td><select class="sb-in" data-f="fx" title="วิชากิจกรรม = ตัวคาบพิเศษเอง (ไม่จัด · ไม่นับชน)"><option value="">ไม่ใช่</option>' + Object.keys(FXN).map(function (k) { return '<option value="' + k + '"' + (c.fx === k ? ' selected' : '') + '>' + FXN[k] + '</option>'; }).join('') + '</select></td><td class="tt-ract">' + coBtn(c) + '<button type="button" class="sb-x" data-tt-rmc="' + c.id + '" aria-label="ลบวิชา">' + ic('fa-trash') + '</button></td></tr>';
      }).join('') + (cs.length ? '' : '<tr><td colspan="11" class="cb-mut">' + (st.lgrp ? 'ไม่มีวิชาของกลุ่มสาระนี้' : AL ? 'ยังไม่มีวิชา' : 'ยังไม่มีวิชาในห้องนี้ — กด "ใส่วิชาตามแผนการเรียน" หรือ "เพิ่มจากคลังรายวิชา"') + '</td></tr>') + '</tbody></table></div>' +
      '<p class="cb-mut sb-leg">คาบพิเศษ = วิชากิจกรรม (ชุมนุม / พัฒนาผู้เรียน / คุณธรรม / เพื่อสังคม / โฮมรูม) ลงที่คาบพิเศษให้เอง ไม่นับว่าชน · รูปแบบบล็อก: 2+1 = บล็อก 2 คาบติดกัน 1 ครั้ง + บล็อก 1 คาบ 1 ครั้ง (คนละวัน) · เปลี่ยนรูปแบบแล้ววิชานั้นต้องจัดลงตารางใหม่ · สอนร่วมกับครูต่างชาติแบบแยกคาบ = สร้างวิชาเดิม 2 แถว ครูคนละคน · ครูร่วม = สอนพร้อมกันในคาบเดียวกัน</p></div>' +
      '<div class="sb-2col" style="margin-top:16px"><div class="card"><h3 style="margin-top:0">' + ic('fa-user-plus ui-icon') + ' ผู้สอนที่ไม่มีบัญชี</h3><p class="cb-mut" style="margin-top:-4px">เช่น ครูต่างชาติ — ใช้ในตารางได้โดยไม่ต้องสร้างบัญชี (สร้างบัญชีแล้วค่อยเปลี่ยนเป็นชื่อบัญชีในแถววิชา) · ติ๊ก "ครูสมมติ" = ครูกลุ่มระบบ/อื่นๆ ไม่ตรวจชน ใส่หลายห้องพร้อมกันได้ (นำเข้าจากเว็บเช็คชื่อติ๊กให้เอง)</p><div class="sb-chips">' + (D.extra.map(function (n) { var dm = isDummy('x:' + n); return '<span class="sb-chip ' + (dm ? 'wt' : 'gr') + '">' + esc(n) + ' <label class="tt-dm" title="ครูสมมติ = ไม่ตรวจชนฝั่งครู ใส่หลายห้องพร้อมกันได้ (เช่น ซ่อมเสริมครูที่ปรึกษา)"><input type="checkbox" data-tt-dummy="' + esc(n) + '"' + (dm ? ' checked' : '') + ' /> ครูสมมติ</label> <button type="button" class="sb-x" data-tt-rmx="' + esc(n) + '" aria-label="เอาออก">' + ic('fa-xmark') + '</button></span>'; }).join('') || '<span class="cb-mut">ยังไม่มี</span>') + '<input id="ttXn" class="sb-in" placeholder="ชื่อ เช่น Mr. John Smith" maxlength="80" /><button type="button" class="btn btn-secondary btn-sm" data-tt-addx>' + ic('fa-plus') + ' เพิ่ม</button></div></div>' +
      '<div class="card"><h3 style="margin-top:0">' + ic('fa-chart-simple ui-icon') + ' คาบสอนต่อสัปดาห์ (ทุกห้อง)</h3>' + loadSummary() + '</div></div>' + saveBarHtml();
    body.innerHTML = h; paintSaveBar();
  }
  // 2.40.0: ตรวจภาระงานสอนกับโครงสร้างหลักสูตร (ห้องที่มีโครงสร้างของแผน + รุ่น) — นับคาบตามรหัสวิชา · ไม่นับกิจกรรม
  var STR_T = 0;
  function structEnsure() { if (CUR.list().length || STR_T) return; STR_T = 1; CUR.ensure().then(function () { if (st.tab === 'load' && st.top === 'mk') showLoad(); }).catch(function () { /* ไม่มีสิทธิ์ / ยังไม่มีโครงสร้าง */ }); }
  function structCheck(room) {
    var x = CUR.rowsFor(room, D.year, D.term, rpInfo().map[room] || ''); if (!x) return null;
    var want = {}, nm = {}, have = {};
    x.rows.forEach(function (r) { if (r.k === 'x' || !r.c) return; want[r.c] = (want[r.c] || 0) + CUR.per(r.h); nm[r.c] = r.n; });
    D.courses.forEach(function (c) { if (c.room !== room || c.fx) return; var k = String(c.code || '').replace(/\s+/g, ''); if (k) { have[k] = (have[k] || 0) + (+c.n || 0); if (!nm[k]) nm[k] = c.name; } });
    var W = Object.keys(want), miss = W.filter(function (k) { return have[k] === undefined; }), extra = Object.keys(have).filter(function (k) { return want[k] === undefined; }), diff = W.filter(function (k) { return have[k] !== undefined && have[k] !== want[k]; });
    var nw = W.reduce(function (a, k) { return a + want[k]; }, 0), nh = Object.keys(have).reduce(function (a, k) { return a + have[k]; }, 0);
    return { label: x.label, n: W.length, ok: W.length - miss.length - diff.length, miss: miss, extra: extra, diff: diff, want: want, have: have, nm: nm, pw: nw, ph: nh };
  }
  function structLine(room) {
    if (!CUR.list().length) return '';
    var k = structCheck(room), p = rpInfo().map[room] || '';
    if (!k) return '<p class="tt-sck none">' + ic('fa-sitemap') + ' ยังไม่มีโครงสร้างหลักสูตรของห้องนี้ (' + esc(CUR.planName(p, false)) + ' · ปี ' + esc(D.year || '-') + ') — ใส่วิชาตามคลังรายวิชาตามเดิม <button type="button" class="btn btn-ghost btn-sm" data-tt-sckall>ตรวจทุกห้อง</button></p>';
    var good = !k.miss.length && !k.extra.length && !k.diff.length, lst = function (a, f) { return a.slice(0, 4).map(f).join(' · ') + (a.length > 4 ? ' · อีก ' + (a.length - 4) : ''); };
    return '<div class="tt-sck ' + (good ? 'ok' : 'bad') + '">' + ic(good ? 'fa-circle-check' : 'fa-sitemap') + '<span><b>โครงสร้าง ' + esc(k.label) + '</b> · ครบ ' + k.ok + '/' + k.n + ' วิชา · ' + k.ph + '/' + k.pw + ' คาบ' +
      (k.miss.length ? '<em class="m">ขาด: ' + esc(lst(k.miss, function (c) { return c + ' ' + (k.nm[c] || ''); })) + '</em>' : '') + (k.diff.length ? '<em class="d">คาบไม่ตรง: ' + esc(lst(k.diff, function (c) { return c + ' (มี ' + k.have[c] + ' ต้อง ' + k.want[c] + ')'; })) + '</em>' : '') + (k.extra.length ? '<em class="x">ไม่อยู่ในโครงสร้าง: ' + esc(lst(k.extra, function (c) { return c + ' ' + (k.nm[c] || ''); })) + '</em>' : '') +
      '</span><button type="button" class="btn btn-ghost btn-sm" data-tt-sckall>ตรวจทุกห้อง</button></div>';
  }
  async function structAll() {
    try { await CUR.ensure(); } catch (e) { showToast(e.message, true); return; }
    var R = rooms(), rows = R.map(function (r) { var k = structCheck(r); return { r: r, k: k }; });
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box modal-box-wide" style="text-align:left;max-width:860px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-sitemap') + ' ตรวจกับโครงสร้างหลักสูตร · ภาคเรียนที่ ' + esc(D.term + '/' + (D.year || '-')) + '</h3><p class="cb-mut" style="margin-top:-4px">นับคาบตามรหัสวิชา (วิชาที่สอนแยก เช่น ดนตรี + นาฏศิลป์ รหัสเดียวกัน = รวมกัน) · ไม่นับกิจกรรมพัฒนาผู้เรียน · กดชื่อห้องเพื่อไปดู</p><div class="sb-tw"><table class="sb-tb tt-sckt"><thead><tr><th>ห้อง</th><th>โครงสร้าง</th><th class="c">ครบ</th><th>ขาด</th><th>คาบไม่ตรง</th><th>ไม่อยู่ในโครงสร้าง</th><th class="c">คาบ</th></tr></thead><tbody>' +
      rows.map(function (o) { var k = o.k; if (!k) return '<tr class="none"><td><button type="button" class="tt-rlink" data-go="' + o.r + '">' + esc(roomName(o.r)) + '</button></td><td colspan="6" class="cb-mut">ยังไม่มีโครงสร้าง (' + esc(CUR.planName(rpInfo().map[o.r] || '', false)) + ')</td></tr>'; var good = !k.miss.length && !k.extra.length && !k.diff.length; return '<tr class="' + (good ? 'ok' : 'bad') + '"><td><button type="button" class="tt-rlink" data-go="' + o.r + '">' + esc(roomName(o.r)) + '</button></td><td>' + esc(k.label) + '</td><td class="c">' + k.ok + '/' + k.n + (good ? ' ' + ic('fa-check') : '') + '</td><td>' + esc(k.miss.join(', ')) + '</td><td>' + esc(k.diff.map(function (c) { return c + ' (' + k.have[c] + '/' + k.want[c] + ')'; }).join(', ')) + '</td><td>' + esc(k.extra.join(', ')) + '</td><td class="c">' + k.ph + '/' + k.pw + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ปิด</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', function (e) { var g = e.target.closest('[data-go]'); if (e.target.closest('[data-x]') || g) close(); if (g) { st.loadRoom = g.getAttribute('data-go'); st.tab = 'load'; show(); } });
  }
  function loadSummary() {
    var m = {}; regular().forEach(function (c) { rt(c).forEach(function (k) { if (k) m[k] = (m[k] || 0) + (+c.n || 0); }); });
    var L = Object.keys(m).map(function (k) { return { k: k, n: m[k] }; }).sort(function (a, b) { return b.n - a.n; });
    if (!L.length) return '<p class="cb-mut">ยังไม่มีข้อมูล</p>';
    var mx = L[0].n;
    return '<div class="tt-ls">' + L.map(function (x) { return '<div><span>' + esc(tName(x.k)) + '</span><div class="sb-barc"><i style="width:' + (x.n / mx * 100) + '%"></i></div><b>' + x.n + '</b></div>'; }).join('') + '</div>';
  }
  function courseOf(id) { return D.courses.filter(function (c) { return c.id === id; })[0] || null; }
  // 2.39.3: สอนร่วม — รวมส่วนครูไทย / ครูต่างชาติ เป็นแถวเดียว (สอนพร้อมกันทุกคาบ) · แยกกลับตามแบบเดิม / คลัง
  function coKey(c) { return c.room + '|' + (c.code || '') + '|' + c.name; }
  function coRole(c) { return c.part || (String(c.t[0] || '').indexOf('x:') === 0 ? 'f' : 't'); } // แถวที่แยกเองแบบเดิม: ผู้สอนไม่มีบัญชี (ครูต่างชาติ) = ส่วนครูต่างชาติ
  function coSiblings(c) { var k = coKey(c); return D.courses.filter(function (o) { return !o.fx && !o.co && coKey(o) === k; }); }
  function coPattern(c) { if (c.coSp && c.coSp.length > 1) return c.coSp; var k = c.cat && CAT ? CAT.filter(function (x) { return x.id === c.cat; })[0] : null; var sp = k ? spFor(k, c.room) : null; return sp && sp.reduce(function (a, x) { return a + x.n; }, 0) === +c.n ? sp : null; }
  function coBtn(c) {
    if (c.fx) return '';
    if (c.part || (!c.co && coSiblings(c).length > 1)) return '<button type="button" class="btn btn-ghost btn-sm tt-cob" data-tt-co="merge|' + c.id + '" title="รวมส่วนครูไทย + ครูต่างชาติ เป็นแถวเดียว — สอนพร้อมกันทุกคาบ">' + ic('fa-people-arrows') + ' รวมเป็นสอนร่วม</button>';
    if (coPattern(c)) return '<button type="button" class="btn btn-ghost btn-sm tt-cob" data-tt-co="split|' + c.id + '" title="แยกเป็นส่วนครูไทย / ครูต่างชาติ ตามแบบการสอน">' + ic('fa-code-branch') + ' แยกส่วน</button>';
    return '';
  }
  function coMerge(c0) {
    var parts = coSiblings(c0); if (parts.length < 2) { showToast('ไม่พบส่วนอื่นของวิชานี้ในห้องนี้', true); return; }
    var th = parts.filter(function (p) { return coRole(p) === 't'; })[0], fo = parts.filter(function (p) { return coRole(p) === 'f'; })[0], n = parts.reduce(function (a, p) { return a + (+p.n || 0); }, 0);
    var o = clone(parts[0]); o.id = uid(); delete o.part; delete o.src; if (th && th.src) o.src = th.src; /* วิชาเดิมของครูไทยต่อประวัติ */ o.n = n; o.split = defSplit(n); o.t = [th && th.t[0], fo && fo.t[0]].filter(Boolean); o.co = true; o.coSp = parts.map(function (p) { return { n: +p.n, r: coRole(p) }; });
    var at = D.courses.indexOf(parts[0]);
    parts.forEach(function (p) { delete D.place[p.id]; p.split.forEach(function (x, i) { delete D.lock[p.id + '#' + i]; }); });
    D.courses = D.courses.filter(function (c) { return parts.indexOf(c) === -1; }); D.courses.splice(Math.min(at, D.courses.length), 0, o);
    setDirty(true); showLoad(); showToast('รวมเป็นสอนร่วม ' + n + ' คาบ — ' + (o.t.length > 1 ? 'ครูทั้ง 2 คนเข้าพร้อมกัน' : 'เลือกครูผู้สอน + ครูร่วม') + ' · จัดลงตารางใหม่');
  }
  function coSplit(c) {
    var pat = coPattern(c); if (!pat) { showToast('ไม่มีแบบการสอนให้แยก (ตั้งที่คลังรายวิชา)', true); return; }
    var at = D.courses.indexOf(c), rows = pat.map(function (x) { var o = clone(c); o.id = uid(); delete o.src; delete o.co; delete o.coSp; o.part = x.r; o.n = x.n; o.split = defSplit(x.n); o.t = [x.r === 'f' ? (c.t[1] || '') : (c.t[0] || '')].filter(Boolean); return o; });
    if (c.src) { var rt0 = rows.filter(function (o) { return o.part === 't'; })[0]; if (rt0) rt0.src = c.src; } // ส่วนครูไทยต่อประวัติวิชาเดิม
    delete D.place[c.id]; c.split.forEach(function (x, i) { delete D.lock[c.id + '#' + i]; });
    D.courses.splice(at, 1); Array.prototype.splice.apply(D.courses, [at, 0].concat(rows));
    setDirty(true); showLoad(); showToast('แยกเป็น ' + rows.length + ' ส่วนแล้ว — ตรวจครูแต่ละส่วน · จัดลงตารางใหม่');
  }
  function onLoadInput(t) {
    var tr = t.closest('tr[data-c]'); if (!tr) return; var c = courseOf(tr.getAttribute('data-c')); if (!c) return; var f = t.getAttribute('data-f'), v = t.type === 'checkbox' ? t.checked : t.value;
    if (f === 'code' || f === 'name') c[f] = String(v).trim();
    else if (f === 'n') { c.n = Math.max(1, Math.min(10, +v || 1)); c.split = defSplit(c.n); delete D.place[c.id]; c.split.forEach(function (x, i) { delete D.lock[c.id + '#' + i]; }); setDirty(true); showLoad(); return; }
    else if (f === 'split') { var a = String(v).split(/[+,\s]+/).map(Number).filter(function (x) { return x === 1 || x === 2; }); if (a.length) { c.split = a.sort(function (x, y) { return y - x; }); delete D.place[c.id]; } t.classList.toggle('bad', c.split.reduce(function (s, x) { return s + x; }, 0) !== +c.n); }
    else if (f === 't0') { c.t[0] = v; c.t = c.t.filter(Boolean); }
    else if (f === 't1') { c.t = [c.t[0] || '', v].filter(Boolean); var lb = tr.querySelector('.tt-t2f'); if (lb) lb.hidden = !v || !!c.fx; if (!v) delete c.t2f; }
    else if (f === 't2f') { if (v) c.t2f = true; else delete c.t2f; }
    else if (f === 'comp') c.comp = v;
    else if (f === 'calc') c.calc = !!v;
    else if (f === 'fx') { c.fx = v; delete c.fxAt; FXV++; if (v && v !== 'hr') delete D.place[c.id]; c.split.forEach(function (x, i) { delete D.lock[c.id + '#' + i]; }); tr.classList.toggle('tt-fxrow', !!v); }
    setDirty(true);
  }
  // ---------- แท็บ เงื่อนไข ----------
  function showRule() {
    var R = D.rules;
    function sw(k, on) { return '<label class="switch"><input type="checkbox" data-rule="' + k + '"' + (on ? ' checked' : '') + ' /><span class="slider"></span></label>'; }
    function row(t, s, r) { return '<div class="sb-row"><div><b>' + t + '</b><small>' + s + '</small></div><div class="r">' + r + '</div></div>'; }
    var h = '<div class="sb-2col"><div class="card"><h3 style="margin-top:0">' + ic('fa-sliders ui-icon') + ' กฎทั่วไป</h3>' +
      row('วิชาเดียวกันไม่ลงวันเดียวกันซ้ำ', 'เช่น 2+1 = คาบคู่กับคาบเดี่ยวคนละวัน', sw('noSameDay', R.noSameDay)) +
      row('ครูสอนไม่เกิน', 'ต่อวัน (ข้อบังคับ)', '<input type="number" class="sb-num" min="1" max="8" data-rule="maxDay" value="' + R.maxDay + '" /> คาบ/วัน') +
      row('สอนติดกันไม่เกิน', 'ต่อเนื่อง (ควร)', '<input type="number" class="sb-num" min="1" max="8" data-rule="maxRun" value="' + R.maxRun + '" /> คาบ') +
      row('บล็อกหลายคาบห้ามคร่อมพักกลางวัน', 'คาบ 4 ต่อคาบ 5', sw('noLunch', R.noLunch)) +
      row('วิชาคำนวณควรอยู่ช่วงเช้า', 'ติ๊ก "คำนวณ" ที่แถววิชา (ค่าเริ่มต้น = กลุ่มสาระคณิตศาสตร์)', sw('calcAm', R.calcAm)) +
      row('คาบเช้าของแต่ละกลุ่มสาระไม่เกิน', 'กันกลุ่มสาระใดได้แต่คาบเช้า (ควร)', '<input type="number" class="sb-num" min="30" max="100" data-rule="amCap" value="' + R.amCap + '" /> %') +
      row('ครูทุกคนมีคาบเช้าอย่างน้อย', 'ใช้ในคะแนนความเท่าเทียม', '<input type="number" class="sb-num" min="0" max="80" data-rule="amMin" value="' + R.amMin + '" /> %') +
      row('ครูไทยว่างคาบที่ครูต่างชาติสอนคนเดียว', 'วิชาเดียวกันห้องเดียวกัน — ครูไทยดูแลแทนได้ถ้าครูต่างชาติลา (ควร)', sw('coFree', R.coFree)) +
      '<h3>' + ic('fa-shapes ui-icon') + ' รูปแบบบล็อกเริ่มต้น</h3><p class="cb-mut" style="margin-top:-4px">ใช้กับวิชาที่เพิ่มใหม่ / เปลี่ยนจำนวนคาบ · กด "ใช้กับทุกวิชา" = เปลี่ยนวิชาที่มีอยู่ด้วย (วิชาที่เปลี่ยนต้องจัดลงตารางใหม่)</p>' +
      [2, 3, 4].map(function (n) { var df = defSplit(n); return row(n + ' คาบ/สัปดาห์', '', '<div class="tt-bks">' + blkOpts(n).map(function (a) { return '<button type="button" class="tt-bo' + (blkSame(a, df) ? ' on' : '') + '" data-blkdef="' + n + '|' + a.join(',') + '">' + blkHtml(a) + '<span>' + a.join('+') + '</span></button>'; }).join('') + '<button type="button" class="btn btn-ghost btn-sm" data-blkapply="' + n + '">' + ic('fa-arrows-rotate') + ' ใช้กับทุกวิชา</button></div>'); }).join('') +
      '</div><div class="card"><h3 style="margin-top:0">' + ic('fa-user-clock ui-icon') + ' กันเวลารายคน / กลุ่มสาระ</h3><p class="cb-mut" style="margin-top:-4px">ช่วงที่ห้ามลงคาบสอน เช่น ประชุมคณะผู้บริหารทุกบ่ายวันจันทร์ · ไปธนาคารบ่าย 1 วัน (ระบบเลือกวันให้) · PLC ของกลุ่มสาระ</p>' +
      (D.blocks.length ? D.blocks.map(function (b, i) { return '<div class="tt-blk"><div><b>' + esc(b.who.indexOf('g:') === 0 ? 'กลุ่มสาระ' + b.who.slice(2) : tName(b.who)) + '</b><small>' + (b.pm ? 'บ่าย 1 วัน/สัปดาห์ · ระบบเลือก: ' + (D.pmDay[b.who] ? 'บ่าย' + DN[D.pmDay[b.who]] : 'ยังไม่จัด') : DN[b.d] + ' ' + (b.ps.length === 4 && b.ps[0] === 5 ? 'บ่าย' : b.ps.length === 4 && b.ps[0] === 1 ? 'เช้า' : 'คาบ ' + b.ps.join(', '))) + (b.note ? ' · ' + esc(b.note) : '') + '</small></div><button type="button" class="sb-x" data-tt-rmb="' + i + '" aria-label="ลบ">' + ic('fa-trash') + '</button></div>'; }).join('') : '<p class="cb-mut">ยังไม่มี</p>') +
      '<div class="tt-addb"><select id="bWho" class="sb-in"><option value="">— ครู / กลุ่มสาระ —</option>' + teachersAll().map(function (t) { return '<option value="' + esc(t.k) + '">' + esc(t.n) + '</option>'; }).join('') + groupsAll().map(function (g) { return '<option value="g:' + esc(g) + '">กลุ่มสาระ' + esc(g) + '</option>'; }).join('') + '</select>' +
      '<select id="bType" class="sb-in"><option value="pm">ทั้งบ่าย</option><option value="am">ทั้งเช้า</option><option value="day">ทั้งวัน</option><option value="p">ระบุคาบ</option><option value="pm1">บ่าย 1 วัน/สัปดาห์ (ระบบเลือกวัน)</option></select>' + dSel('id="bDay"', 1) + '<input id="bPs" class="sb-in" placeholder="คาบ เช่น 7,8" style="width:110px" hidden /><input id="bNote" class="sb-in" placeholder="เหตุผล (ไม่บังคับ)" maxlength="80" /><button type="button" class="btn btn-secondary btn-sm" data-tt-addb>' + ic('fa-plus') + ' เพิ่ม</button></div></div></div>';
    body.innerHTML = subBar() + h;
  }
  // 2.39.1: แท็บย่อย ห้องคอมพิวเตอร์ (ปิดเป็นค่าเริ่มต้น = ไม่ตรวจชนห้องคอม · ซ่อนคอลัมน์ / มุมมองห้องคอม)
  function showComp() {
    var R = D.rules, on = !!R.compOn, compTeachers = {}; D.courses.forEach(function (c) { if (c.comp) c.t.forEach(function (k) { if (k) compTeachers[k] = 1; }); });
    function row(t, s0, r) { return '<div class="sb-row' + (on || /ttCompOn/.test(r) ? '' : ' tt-dim') + '"><div><b>' + t + '</b><small>' + s0 + '</small></div><div class="r">' + r + '</div></div>'; }
    var h = '<div class="card"><h3 style="margin-top:0">' + ic('fa-computer ui-icon') + ' ห้องคอมพิวเตอร์</h3>' +
      row('ใช้การจัดห้องคอมพิวเตอร์', 'ปิด = ไม่ตรวจชนห้องคอม · ซ่อนคอลัมน์ "ห้องคอม" ในภาระงานสอน · ซ่อนมุมมอง "ห้องคอม" ในจัดตาราง', '<label class="switch"><input type="checkbox" id="ttCompOn"' + (on ? ' checked' : '') + ' /><span class="slider"></span></label>') +
      row('จำนวนห้องคอม', 'ใช้ได้ทีละห้องเรียนต่อคาบ', '<input type="number" class="sb-num" min="1" max="3" id="ttCompN" value="' + D.comp.n + '"' + (on ? '' : ' disabled') + ' /> ห้อง') +
      (Object.keys(compTeachers).length ? Object.keys(compTeachers).map(function (k) { return row(esc(tName(k)), 'ห้องหลัก (วิชาที่ตั้ง "ห้องคอม (ห้องหลักของครู)")', '<select class="sb-in" data-comp-home="' + esc(k) + '"' + (on ? '' : ' disabled') + '>' + [1, 2, 3].slice(0, D.comp.n).map(function (i) { return '<option value="' + i + '"' + (String(D.comp.home[k] || 1) === String(i) ? ' selected' : '') + '>ห้องคอม ' + i + '</option>'; }).join('') + '</select>'); }).join('') : '<p class="cb-mut">ยังไม่มีวิชาที่ใช้ห้องคอม (ตั้งที่แท็บภาระงานสอน เมื่อเปิดใช้)</p>') + '</div>';
    body.innerHTML = subBar() + h;
  }
  // 2.39.1: แท็บย่อย ระบบ — เปิด/ปิดระบบ · ผู้ดูแล · ล็อกคลังรายวิชา (ย้ายมาจากแท็บประกาศใช้)
  function showSys() {
    var h = '<div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-gear ui-icon') + ' ตั้งค่าระบบจัดตารางเรียน</h3>' + (B.isSuper ? '<div class="sb-row"><div><b>เปิดใช้ระบบจัดตารางเรียน</b><small>ปิด = เห็นเฉพาะผู้ดูแลระบบ · ทำฉบับร่างได้ ประกาศใช้ไม่ได้ · เปิด = ผู้ดูแลที่ตั้งไว้ใช้ได้ และประกาศใช้ได้</small></div><div class="r"><label class="switch"><input type="checkbox" id="ttOn"' + (B.enabled ? ' checked' : '') + ' /><span class="slider"></span></label></div></div>' +
      '<div class="sb-row"><div><b>ผู้ดูแลการจัดตาราง</b><small>' + (B.managers.length ? B.managers.map(function (m) { return esc((PMAP[m.id] || {}).name || m.id); }).join(' · ') : 'ยังไม่มี') + '</small></div><a class="btn btn-secondary btn-sm" href="settings.html#managers">' + ic('fa-user-shield') + ' ตั้งที่จัดการผู้ดูแล</a></div>' +
      '<div class="sb-row"><div><b>' + ic('fa-lock') + ' ล็อกคลังรายวิชา</b><small>ล็อก = ซ่อนปุ่ม "ลบทั้งหมด" ในคลังรายวิชา (แก้ / เพิ่ม / ลบทีละวิชา ได้ตามปกติ)</small></div><div class="r"><label class="switch"><input type="checkbox" id="ttCatLock"' + (CATLOCK ? ' checked' : '') + ' /><span class="slider"></span></label></div></div>'
      : '<p class="cb-mut">ตั้งค่าได้เฉพาะผู้ดูแลระบบสูงสุด · ตอนนี้ระบบ' + (B.enabled ? 'เปิด' : 'ปิด') + 'อยู่ · คลังรายวิชา' + (CATLOCK ? 'ล็อกอยู่' : 'ไม่ได้ล็อก') + '</p>') + '</div>';
    h += '<div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-eye ui-icon') + ' หลักสูตรสถานศึกษา — ให้ครูทั่วไปดู</h3><p class="cb-mut" style="margin-top:-4px">ปิด = เห็นเฉพาะแอดมิน / ผู้ดูแลการจัดตาราง · เปิด = ครูทุกคน + ผู้บริหารเห็นเมนู "หลักสูตรสถานศึกษา" (ดูอย่างเดียว) · นักศึกษาฝึกสอนเห็นเฉพาะตารางสอนของตัวเอง + ครูพี่เลี้ยง</p>' +
      [['viewStruct', 'โครงสร้างหลักสูตร', 'แผนการเรียนแต่ละรุ่น 3 ปี'], ['viewTT', 'ตารางเรียน / ตารางสอน', 'ทุกห้อง / ทุกครู จากเว็บเช็คชื่อ · บันทึกเป็นรูป / PDF ได้']].map(function (o) { return '<div class="sb-row"><div><b>' + o[1] + '</b><small>' + o[2] + '</small></div>' + (B.isAdm ? '<label class="switch"><input type="checkbox" data-vis2="' + o[0] + '"' + (B[o[0]] ? ' checked' : '') + ' /><span class="slider"></span></label>' : '<span class="sb-chip' + (B[o[0]] ? ' ok' : '') + '">' + (B[o[0]] ? 'เปิด' : 'ปิด') + '</span>') + '</div>'; }).join('') + '</div>';
    body.innerHTML = subBar() + h;
  }
  // 2.39.2: แท็บย่อย ครู (เว็บเช็คชื่อ) — เว็บส่งงานเป็นต้นทาง · ผู้บริหาร / เจ้าหน้าที่ที่มีคาบสอน · ครูที่ไม่มีบัญชีตั้งย้ายออกได้
  var TC = null, tcBusy = false;
  async function showTch(fresh) {
    if (!TC || fresh) { body.innerHTML = subBar() + '<div class="loading">กำลังโหลดรายชื่อครู...</div>'; try { TC = await apiCall('ttTeachGet', {}); } catch (e) { body.innerHTML = subBar() + '<div class="card">' + err(e.message) + '</div>'; return; } }
    if (!isSub('tch')) return;
    var att = TC.att, un = att ? att.filter(function (t) { return !t.hubId && !t.sys; }).sort(function (a, b) { return (a.inactive - b.inactive) || a.name.localeCompare(b.name, 'th'); }) : [], sys = att ? att.filter(function (t) { return t.sys; }) : [], linked = att ? att.filter(function (t) { return t.hubId; }).length : 0;
    var h = '<div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-arrows-rotate ui-icon') + ' ครูในเว็บเช็คชื่อ — ตามเว็บส่งงาน</h3><p class="cb-mut" style="margin-top:-4px">สร้างบัญชี · แก้ชื่อ · เปลี่ยนกลุ่มสาระ · ย้ายออก / คืนสิทธิ์ ที่ จัดการบัญชี → ส่งไปเว็บเช็คชื่อให้ทันที (ครูใหม่ขึ้นแม้ยังไม่มีคาบสอน · ตารางเปลี่ยนเมื่อประกาศใช้เท่านั้น) · เปลี่ยนชื่อ = ชื่อในวิชาเปลี่ยนตาม · ครูสมมติไม่ยุ่ง</p>' +
      '<div class="tt-tcs"><span class="sb-chip ok">' + ic('fa-users') + ' ส่งจากเว็บส่งงาน ' + TC.roster + ' คน</span>' + (att ? '<span class="sb-chip gr">' + ic('fa-link') + ' เชื่อมแล้วในเว็บเช็คชื่อ ' + linked + ' คน</span><span class="sb-chip">' + ic('fa-user-slash') + ' ไม่มีบัญชี ' + un.length + '</span><span class="sb-chip">' + ic('fa-gear') + ' ครูสมมติ ' + sys.length + '</span>' : '<span class="sb-chip bad">เชื่อมเว็บเช็คชื่อไม่ได้</span>') + '<span class="sb-sp"></span><button type="button" class="btn btn-secondary btn-sm" data-tc-sync>' + ic('fa-paper-plane') + ' ส่งรายชื่อตอนนี้</button></div></div>';
    h += '<div class="sb-2col"><div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-users-gear ui-icon') + ' ใครถูกส่งไปเว็บเช็คชื่อ</h3><ul class="tt-tcinfo"><li>' + ic('fa-check') + ' <b>ครูทุกคน</b></li><li>' + ic('fa-check') + ' <b>เจ้าหน้าที่</b> (ครูที่ดูแลระบบในกลุ่มบริหารงาน — มีคาบสอน)</li><li class="no">' + ic('fa-xmark') + ' <b>ผู้บริหาร</b> (ไม่มีคาบสอนจริง)</li><li class="no">' + ic('fa-xmark') + ' <b>นักศึกษาฝึกสอน</b> (ส่งแยกตามระบบนักศึกษาฝึกสอน)</li></ul><p class="cb-mut" style="font-size:.84rem;margin-bottom:0">กลุ่มสาระของเจ้าหน้าที่ตั้งที่ จัดการบัญชี › ข้อมูลครู เหมือนครู</p></div>';
    h += '<div class="card ro-ok"><h3 style="margin-top:0">' + ic('fa-user-slash ui-icon') + ' ครูที่ไม่มีบัญชีในเว็บส่งงาน</h3><p class="cb-mut" style="margin-top:-4px">เช่น ครูที่ย้ายก่อนมีระบบ · ครูต่างชาติ — "ย้ายออก" = ไม่ขึ้นในรายการเลือกครู (ประวัติเช็คชื่อยังอยู่ · กดอีกครั้งเพื่อกู้คืน) · มีผลทันที</p>' +
      (!att ? err('เชื่อมเว็บเช็คชื่อไม่ได้') : un.length ? '<div class="tt-tcl">' + un.map(function (t) { return '<div class="tt-tcu' + (t.inactive ? ' off' : '') + '"><span><b>' + esc(t.name) + '</b><small>' + esc(t.dept || 'ไม่ระบุกลุ่มสาระ') + (t.foreign ? ' · ครูต่างชาติ' : '') + (t.inactive ? ' · ย้ายออกแล้ว' : '') + '</small></span><button type="button" class="btn btn-sm ' + (t.inactive ? 'btn-secondary' : 'btn-ghost tt-danger') + '" data-tc-act="' + esc(t.id) + '|' + (t.inactive ? 0 : 1) + '" data-tc-name="' + esc(t.name) + '">' + ic(t.inactive ? 'fa-rotate-left' : 'fa-user-minus') + ' ' + (t.inactive ? 'กู้คืน' : 'ย้ายออก') + '</button></div>'; }).join('') + '</div>' : '<p class="cb-mut">ไม่มี — ครูทุกคนในเว็บเช็คชื่อเชื่อมบัญชีแล้ว (ยกเว้นครูสมมติ)</p>') + '</div></div>';
    body.innerHTML = subBar() + h;
  }
  function groupsAll() { var g = {}; B.people.forEach(function (p) { if (p.group) g[p.group] = 1; }); return Object.keys(g).sort(); }

  // ---------- ตัวจัดตาราง ----------
  function segsOf(c) { var o = []; c.split.forEach(function (len, i) { o.push({ c: c, i: i, len: len, key: c.id + '#' + i }); }); return o; }
  function compRooms() { var o = []; for (var i = 1; i <= D.comp.n; i++) o.push(String(i)); return o; }
  function compWant(c) { if (!D.rules.compOn || !c.comp) return null; /* 2.39.1: ปิดการจัดห้องคอม = ไม่ตรวจ */ if (c.comp === 'any') return String(D.comp.home[c.t[0]] || 1); return c.comp; }
  function blockedFor(tk, d, p) {
    var g = tGroup(tk);
    return D.blocks.some(function (b) { if (b.who !== tk && !(g && b.who === 'g:' + g)) return false; if (b.pm) return D.pmDay[b.who] === d && p >= 5; return b.d === d && b.ps.indexOf(p) !== -1; });
  }
  // 2.38.7: คาบกิจกรรมเฉพาะห้อง (c.fxAt จากตารางเดิม) — จำไว้ตาม D + รุ่น
  var _fxo = { D: null, v: -1, at: {}, own: {} }, FXV = 0;
  function fxMap() {
    if (_fxo.D === D && _fxo.v === FXV) return _fxo;
    var at = {}, own = {}; (D.courses || []).forEach(function (c) { if (c.fx && c.fx !== 'hr' && c.fxAt && c.fxAt.length) { own[c.room + '|' + c.fx] = 1; c.fxAt.forEach(function (x) { at[c.room + '|' + x.d + '|' + x.p] = 1; }); } });
    _fxo = { D: D, v: FXV, at: at, own: own }; return _fxo;
  }
  function fxRoomAt(room, d, p) { return !!fxMap().at[room + '|' + d + '|' + p]; }
  function fxOwn(room, k) { return !!fxMap().own[room + '|' + k]; }
  function fixedAt(d, p) { return D.fixed.filter(function (f) { return f.d === d && f.p === p; })[0] || null; }
  function hrAt(d, p) { return p === D.hr.p; }
  function pickPmDays() {
    var used = {}; D.blocks.filter(function (b) { return b.pm; }).forEach(function (b, i) {
      if (D.pmDay[b.who]) return;
      var best = 0, bc = 1e9; DAYS.forEach(function (d) { var c = (used[d] || 0) * 10 + D.blocks.filter(function (x) { return !x.pm && x.who === b.who && x.d === d; }).length * 100 + ((i + d) % 5); if (c < bc) { bc = c; best = d; } });
      D.pmDay[b.who] = best; used[best] = (used[best] || 0) + 1;
    });
  }
  // สถานะตาราง (occupancy) จาก D.place
  function build() {
    var S = { R: {}, T: {}, T2: {}, C: {}, segAt: {} };
    regular().forEach(function (c) { var pl = D.place[c.id] || []; pl.forEach(function (x, i) { if (x && i < c.split.length) put(S, c, i, x.d, x.p); }); });
    return S;
  }
  function cells(c, i, d, p) { var len = c.split[i], o = []; for (var k = 0; k < len; k++) o.push(p + k); return o; }
  function put(S, c, i, d, p) {
    var cw = compWant(c);
    cells(c, i, d, p).forEach(function (q) {
      var rk = c.room + '|' + d + '|' + q; (S.R[rk] = S.R[rk] || []).push(c.id + '#' + i);
      ct(c).forEach(function (k) { var tk = k + '|' + d + '|' + q; (S.T[tk] = S.T[tk] || []).push(c.id + '#' + i); });
      co2(c).forEach(function (k) { var tk = k + '|' + d + '|' + q; (S.T2[tk] = S.T2[tk] || []).push(c.id + '#' + i); });
      if (cw) { var ck = cw + '|' + d + '|' + q; (S.C[ck] = S.C[ck] || []).push(c.id + '#' + i); }
    });
  }
  function take(S, c, i, d, p) {
    var key = c.id + '#' + i, cw = compWant(c), rm = function (m, k) { if (!m[k]) return; m[k] = m[k].filter(function (x) { return x !== key; }); if (!m[k].length) delete m[k]; };
    cells(c, i, d, p).forEach(function (q) { rm(S.R, c.room + '|' + d + '|' + q); ct(c).forEach(function (k) { rm(S.T, k + '|' + d + '|' + q); }); co2(c).forEach(function (k) { rm(S.T2, k + '|' + d + '|' + q); }); if (cw) rm(S.C, cw + '|' + d + '|' + q); });
  }
  // ตรวจช่อง: ข้อห้ามแข็ง (คืน null = วางไม่ได้) · ไม่สนใจคาบที่ชนกับวิชาอื่น (ส่ง blockers กลับ)
  function hardOk(c, i, d, p) {
    var len = c.split[i], R = D.rules;
    if (p + len - 1 > 8) return false;
    if (len > 1 && R.noLunch && p <= 4 && p + len - 1 >= 5) return false;
    for (var k = 0; k < len; k++) {
      var q = p + k, f = fixedAt(d, q);
      if (f && f.hard && !fxOwn(c.room, f.k)) return false;
      if (fxRoomAt(c.room, d, q)) return false; // 2.38.7: คาบกิจกรรมเฉพาะของห้องนี้
      if (hrAt(d, q) && (D.hr.allow.indexOf(d) === -1 || !isLight(c))) return false; // คาบ 8 = เฉพาะวิชาเบา ในวันที่เปิดให้
      var tb = c.t2f && c.t.length > 1 ? [c.t[0]] : c.t; for (var j = 0; j < tb.length; j++) if (blockedFor(tb[j], d, q)) return false;
    }
    if (R.noSameDay) { var pl = D.place[c.id] || []; for (var m = 0; m < pl.length; m++) if (m !== i && pl[m] && pl[m].d === d) return false; }
    return true;
  }
  function blockersAt(S, c, i, d, p) {
    var out = {}, key = c.id + '#' + i, cw = compWant(c);
    cells(c, i, d, p).forEach(function (q) {
      (S.R[c.room + '|' + d + '|' + q] || []).forEach(function (x) { if (x !== key) out[x] = 1; });
      ct(c).forEach(function (k) { (S.T[k + '|' + d + '|' + q] || []).forEach(function (x) { if (x !== key) out[x] = 1; }); });
      if (cw) (S.C[cw + '|' + d + '|' + q] || []).forEach(function (x) { if (x !== key) out[x] = 1; });
    });
    return Object.keys(out);
  }
  function dayLoad(S, tk, d) { var n = 0; PER.forEach(function (q) { if (S.T[tk + '|' + d + '|' + q]) n++; }); return n; }
  function softCost(S, c, i, d, p, AM) {
    var len = c.split[i], cost = 0, R = D.rules, ga = AM ? AM[cGroup(c)] : null, full = !!(ga && ga.total && ga.am / ga.total * 100 >= R.amCap); // กลุ่มสาระได้คาบเช้าเต็มเพดานแล้ว = ไม่ดันวิชาคำนวณไปเช้าอีก
    for (var k = 0; k < len; k++) { var q = p + k, f = fixedAt(d, q); if (f) cost += 25; if (hrAt(d, q)) cost -= 3; /* วิชาเบาลงคาบ 8 ก่อน */ if (R.calcAm && c.calc && q >= 5 && !full) cost += 4; if (q === 5) cost += 0.5; }
    ct(c).forEach(function (tk) {
      var ld = dayLoad(S, tk, d); if (ld + len > R.maxDay) cost += 1000;
      // ติดกันเกิน
      var run = len, q = p - 1; while (q >= 1 && S.T[tk + '|' + d + '|' + q]) { run++; q--; } q = p + len; while (q <= 8 && S.T[tk + '|' + d + '|' + q]) { run++; q++; }
      if (run > R.maxRun) cost += 8;
      // ช่องว่าง (ห่างจากคาบอื่นของวันนั้น)
      if (ld) { var near = 9; PER.forEach(function (x) { if (S.T[tk + '|' + d + '|' + x]) near = Math.min(near, Math.abs(x - p), Math.abs(x - (p + len - 1))); }); if (near > 1) cost += (near - 1) * 0.6; }
    });
    if (AM && p <= 4) { var g = cGroup(c), a = AM[g]; if (a && a.total && (a.am + len) / a.total * 100 > R.amCap) cost += 7; }
    if (R.coFree && c.t.length === 1 && rt(c).length === 1 && c.t[0].indexOf('x:') === 0) { // ครูต่างชาติสอนคนเดียว → ครูไทยของวิชาเดียวกันห้องเดียวกันควรว่าง
      D.courses.forEach(function (o) { if (o.id !== c.id && o.room === c.room && o.code === c.code && o.name === c.name) rt(o).forEach(function (tk) { for (var k = 0; k < len; k++) if (S.T[tk + '|' + d + '|' + (p + k)]) cost += 5; }); });
    }
    var pl = D.place[c.id] || []; pl.forEach(function (x, m) { if (m !== i && x && Math.abs(x.d - d) === 1) cost += 0.8; }); // กระจายวัน
    return cost;
  }
  function onSoft(c, i, d, p) { for (var k = 0; k < c.split[i]; k++) { var f = fixedAt(d, p + k); if (f && !f.hard) return f; } return null; }
  function amInit() { var AM = {}; regular().forEach(function (c) { if (isFiller(c)) return; var g = cGroup(c), a = AM[g] || (AM[g] = { am: 0, total: 0 }); a.total += +c.n || 0; (D.place[c.id] || []).forEach(function (x, i) { if (x) for (var k = 0; k < c.split[i]; k++) if (x.p + k <= 4) a.am++; }); }); return AM; }
  function amAdd(AM, c, i, p, s) { var a = isFiller(c) ? null : AM[cGroup(c)]; if (a) for (var k = 0; k < c.split[i]; k++) if (p + k <= 4) a.am += s; }
  function solve(mode) {
    pickPmDays();
    var all = []; regular().forEach(function (c) { if (!(D.place[c.id] && D.place[c.id].length === c.split.length)) D.place[c.id] = (D.place[c.id] || []).slice(0, c.split.length); segsOf(c).forEach(function (s) { all.push(s); }); });
    if (mode === 'all') all.forEach(function (s) { if (!D.lock[s.key]) D.place[s.c.id][s.i] = null; });
    // ช่องเดิมที่ผิดข้อห้ามแข็ง = ถอดออก
    all.forEach(function (s) { var x = D.place[s.c.id][s.i]; if (x && !D.lock[s.key] && !hardOk(s.c, s.i, x.d, x.p)) D.place[s.c.id][s.i] = null; });
    var S = build(), AM = amInit();
    // ถอดตัวที่ชนกัน (ไม่ล็อก) ออกก่อน
    all.forEach(function (s) { var x = D.place[s.c.id][s.i]; if (x && !D.lock[s.key] && blockersAt(S, s.c, s.i, x.d, x.p).length) { take(S, s.c, s.i, x.d, x.p); amAdd(AM, s.c, s.i, x.p, -1); D.place[s.c.id][s.i] = null; } });
    var tLoad = {}; regular().forEach(function (c) { rt(c).forEach(function (k) { tLoad[k] = (tLoad[k] || 0) + (+c.n || 0); }); });
    var diff = function (s) { var c = s.c, b = isFiller(c) ? -300 : 0; rt(c).forEach(function (k) { b += tLoad[k] || 0; if (D.blocks.some(function (x) { return x.who === k; })) b += 10; }); return (s.len > 1 ? 100 * (s.len - 1) : 0) + (c.comp ? 60 : 0) + (isLight(c) ? -20 : 0) + b + Math.random() * 3; };
    var queue = all.filter(function (s) { return !D.place[s.c.id][s.i]; }).sort(function (a, b) { return diff(b) - diff(a); });
    var slots = []; DAYS.forEach(function (d) { PER.forEach(function (p) { slots.push([d, p]); }); });
    function place(s, d, p) { D.place[s.c.id][s.i] = { d: d, p: p, len: s.len }; put(S, s.c, s.i, d, p); amAdd(AM, s.c, s.i, p, 1); }
    function unplace(key) { var a = key.split('#'), c = courseOf(a[0]), i = +a[1], x = D.place[c.id][i]; if (!x) return null; take(S, c, i, x.d, x.p); amAdd(AM, c, i, x.p, -1); D.place[c.id][i] = null; return { c: c, i: i, len: c.split[i], key: key }; }
    // รอบแรก: วางช่องที่ดีที่สุดที่ไม่ชน
    var left = [];
    queue.forEach(function (s) {
      var best = null, bc = 1e9;
      slots.forEach(function (sl) { if (!hardOk(s.c, s.i, sl[0], sl[1]) || blockersAt(S, s.c, s.i, sl[0], sl[1]).length) return; var cc = softCost(S, s.c, s.i, sl[0], sl[1], AM) + Math.random() * 0.5; if (cc < bc) { bc = cc; best = sl; } });
      if (best && bc < 1000) place(s, best[0], best[1]); else left.push(s);
    });
    // ซ่อม: ย้ายคาบที่ขวางออกแล้ววางใหม่ (จำกัดเวลา)
    var t0 = Date.now(), tabu = {}, it = 0, bestLeft = left.length, snap = left.length ? clone(D.place) : null;
    while (left.length && Date.now() - t0 < 4000 && it < 60000) {
      it++;
      var s = left.splice(Math.floor(Math.random() * left.length), 1)[0], cands = [];
      slots.forEach(function (sl) {
        if (!hardOk(s.c, s.i, sl[0], sl[1])) return;
        var bl = blockersAt(S, s.c, s.i, sl[0], sl[1]);
        if (bl.some(function (k) { return D.lock[k] || tabu[k + '@' + sl[0] + sl[1]] > it; })) return;
        cands.push({ sl: sl, bl: bl, cost: bl.length * 50 + softCost(S, s.c, s.i, sl[0], sl[1], AM) + Math.random() * 6 });
      });
      if (!cands.length) { left.push(s); continue; }
      cands.sort(function (a, b) { return a.cost - b.cost; });
      var ch = cands[Math.random() < 0.8 ? 0 : Math.floor(Math.random() * Math.min(4, cands.length))];
      ch.bl.forEach(function (k) { var u = unplace(k); if (u) { left.push(u); tabu[k + '@' + ch.sl[0] + ch.sl[1]] = it + 30; } });
      place(s, ch.sl[0], ch.sl[1]);
      if (left.length < bestLeft) { bestLeft = left.length; snap = left.length ? clone(D.place) : null; }
    }
    if (left.length && snap && bestLeft < left.length) D.place = snap;
    return { iterations: it, ms: Date.now() - t0 };
  }
  // ---------- ประเมิน ----------
  function evaluate() {
    var S = build(), out = { unplaced: 0, conflicts: 0, fixedUsed: 0, p8: 0, calcPm: 0, runs: 0, gaps: 0, sameDay: 0, dept: {}, tAm: {}, conflictList: [] };
    regular().forEach(function (c) {
      var pl = D.place[c.id] || [], g = cGroup(c), a = isFiller(c) ? { am: 0, total: 0 } : out.dept[g] || (out.dept[g] = { am: 0, total: 0 }); // วิชาเติมตาราง (ครูสมมติ) ไม่นับคาบเช้าของกลุ่มสาระ
      c.split.forEach(function (len, i) {
        var x = pl[i]; a.total += len; rt(c).forEach(function (k) { var t = out.tAm[k] || (out.tAm[k] = { am: 0, total: 0 }); t.total += len; if (x) for (var q = 0; q < len; q++) if (x.p + q <= 4) t.am++; });
        if (!x) { out.unplaced++; return; }
        for (var q = 0; q < len; q++) { var pp = x.p + q; if (pp <= 4) a.am++; if (fixedAt(x.d, pp)) out.fixedUsed++; if (hrAt(x.d, pp)) out.p8++; if (c.calc && pp >= 5) out.calcPm++; }
        pl.forEach(function (y, m) { if (m > i && y && y.d === x.d) out.sameDay++; });
        if (!hardOk(c, i, x.d, x.p) && !(D.rules.noSameDay && pl.some(function (y, m) { return m !== i && y && y.d === x.d; }))) { out.conflicts++; out.conflictList.push(c.id + '#' + i); }
      });
    });
    var seen = {}; Object.keys(S.R).concat(Object.keys(S.T), Object.keys(S.C)).forEach(function (k) { var m = S.R[k] || S.T[k] || S.C[k]; if (m && m.length > 1) m.forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.conflicts++; out.conflictList.push(x); } }); });
    var tks = {}; regular().forEach(function (c) { rt(c).forEach(function (k) { tks[k] = 1; }); });
    Object.keys(tks).forEach(function (tk) { DAYS.forEach(function (d) { var ps = PER.filter(function (p) { return S.T[tk + '|' + d + '|' + p]; }); if (ps.length > 1) { for (var i = 1; i < ps.length; i++) { var gap = ps[i] - ps[i - 1] - 1; if (gap > 0 && !(ps[i - 1] <= 4 && ps[i] >= 5 && gap === ps[i] - 5 + 4 - ps[i - 1])) out.gaps += gap; } } var run = 0; PER.forEach(function (p) { if (S.T[tk + '|' + d + '|' + p]) { run++; if (run > D.rules.maxRun) out.runs++; } else run = 0; }); }); });
    var over = 0; Object.keys(out.dept).forEach(function (g) { var x = out.dept[g]; if (x.total && x.am / x.total * 100 > D.rules.amCap) over++; });
    var low = 0; Object.keys(out.tAm).forEach(function (k) { var x = out.tAm[k]; if (x.total >= 4 && x.am / x.total * 100 < D.rules.amMin) low++; });
    out.deptOver = over; out.tLow = low;
    out.score = Math.max(0, Math.round(100 - out.unplaced * 3 - out.conflicts * 5 - out.fixedUsed * 0.5 - out.calcPm * 0.3 - out.runs * 0.5 - out.gaps * 0.15 - over * 2 - low * 0.5));
    return out;
  }
  // ---------- แท็บ จัดตาราง ----------
  var COLORS = {};
  function colorOf(c) { var k = c.code + '|' + c.name; if (!COLORS[k]) COLORS[k] = PAL[Object.keys(COLORS).length % PAL.length]; return COLORS[k]; }
  function showGrid() {
    var R = rooms(); if (R.indexOf(st.room) === -1) st.room = R[0];
    if (st.view === 'comp' && !D.rules.compOn) st.view = 'room';
    var ev = evaluate(), tl = teachersAll().filter(function (t) { return regular().some(function (c) { return rt(c).indexOf(t.k) !== -1; }); });
    if (st.view === 'teacher' && !st.teacher && tl.length) st.teacher = tl[0].k;
    var h = '<div class="tt-gwrap"><div class="card tt-gmain"><div class="sb-bar"><span class="cb-mut">ดูตาม:</span>' + [['room', 'ห้อง'], ['teacher', 'ครู']].concat(D.rules.compOn ? [['comp', 'ห้องคอม']] : []).map(function (x) { return '<button type="button" class="tt-seg' + (st.view === x[0] ? ' on' : '') + '" data-tt-view="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (st.view === 'room' ? '<select id="ttRoom" class="sb-in">' + R.map(function (r) { return '<option value="' + r + '"' + (r === st.room ? ' selected' : '') + '>' + esc(roomLbl(r)) + '</option>'; }).join('') + '</select>' : st.view === 'teacher' ? '<select id="ttTeach" class="sb-in">' + tl.map(function (t) { return '<option value="' + esc(t.k) + '"' + (t.k === st.teacher ? ' selected' : '') + '>' + esc(t.n) + '</option>'; }).join('') + '</select>' : '<select id="ttComp" class="sb-in">' + compRooms().map(function (i) { return '<option value="' + i + '"' + (i === st.comp ? ' selected' : '') + '>ห้องคอม ' + i + '</option>'; }).join('') + '</select>') +
      '<span class="sb-sp"></span>' + (D.ref ? '<button type="button" class="btn btn-sm tt-cmpb' + (st.cmp ? ' on' : '') + '" data-tt-cmp title="' + esc(D.ref.label) + '">' + ic('fa-code-compare') + ' เทียบตารางเก่า' + (st.cmp ? ': เปิด' : '') + '</button>' : '') + (UNDO_PL && META && UNDO_PL.id === META.id ? '<button type="button" class="btn btn-secondary btn-sm" data-tt-unclear>' + ic('fa-rotate-left') + ' เลิกทำการล้าง</button>' : '<button type="button" class="btn btn-ghost btn-sm tt-danger" data-tt-clear title="เอาคาบที่จัดแล้วออกจากตารางทุกห้อง — รายวิชา / ครูในภาระงานสอนยังอยู่">' + ic('fa-eraser') + ' ล้างการจัดลงตาราง</button>') + '<button type="button" class="btn btn-ghost btn-sm" data-tt-auto="fill" title="วางเฉพาะคาบที่ยังไม่ลง">' + ic('fa-puzzle-piece') + ' จัดที่เหลือ</button><button type="button" class="btn sb-vi btn-sm" data-tt-auto="all">' + ic('fa-wand-magic-sparkles') + ' จัดอัตโนมัติ</button></div>' +
      gridHtml(ev) + selBar() + '<p class="cb-mut sb-leg">' + (st.cmp && D.ref ? '<b class="tt-refl">' + ic('fa-code-compare') + ' กรอบประส้ม = ตำแหน่งใน' + esc(D.ref.label) + '</b> · ' : '') + 'ลายทาง = คาบพิเศษ · ลากบล็อกจากรายการ "ยังไม่ได้ลง" ลงตาราง (มือถือ: แตะบล็อก แล้วแตะช่อง) · ช่องเขียว = วางได้ · ส้ม = ได้แต่หักคะแนน · ลากทับบล็อกขนาดเท่ากัน = สลับ · ลากกลับไปรายการ = เอาออก · ' + ic('fa-lock') + ' = ล็อก (จัดอัตโนมัติไม่ย้าย) · กรอบแดง = ชน/ผิดเงื่อนไข (แตะเพื่อดูเหตุผล) · กรอบเทาประ = ลงทับคาบกิจกรรมที่ตั้งให้ชนได้</p></div>' +
      '<div class="tt-side">' + sidePool() + conflictCard(ev) + scoreCard(ev) + '</div></div>' + saveBarHtml();
    body.innerHTML = h; paintSaveBar();
  }
  // 2.40.0: ล้างการจัดลงตารางทุกห้อง (ฉบับร่าง) — รายวิชา / ครู / รูปแบบบล็อกยังอยู่ · เลิกทำได้จนกว่าจะเปิดฉบับอื่น
  var UNDO_PL = null;
  function placedN() { var n = 0; D.courses.forEach(function (c) { if (c.fx) return; (D.place[c.id] || []).forEach(function (x) { if (x) n++; }); }); return n; }
  async function clearPlace() {
    var n = placedN(); if (!n) { showToast('ยังไม่มีคาบที่จัดลงตาราง'); return; }
    if (!(await askConfirm('ล้างการจัดลงตาราง <b>ทุกห้อง</b> (' + n + ' บล็อก รวมที่ล็อกไว้)?<br>รายวิชา · ครูผู้สอน · รูปแบบบล็อก ในภาระงานสอนยังอยู่ครบ · คาบพิเศษ (ชุมนุม ฯลฯ) ไม่เปลี่ยน<br>กด "เลิกทำการล้าง" ได้ถ้าเปลี่ยนใจ', 'ล้างการจัดลงตาราง'))) return;
    UNDO_PL = { id: META.id, place: clone(D.place), lock: clone(D.lock) };
    D.courses.forEach(function (c) { if (c.fx) return; delete D.place[c.id]; c.split.forEach(function (x, i) { delete D.lock[c.id + '#' + i]; }); });
    st.sel = null; setDirty(true); showGrid(); showToast('ล้างแล้ว ' + n + ' บล็อก — กด "จัดอัตโนมัติ" หรือลากวางเอง');
  }
  function segAtCell(S, d, p) {
    var keys = st.view === 'room' ? S.R[st.room + '|' + d + '|' + p] : st.view === 'teacher' ? (S.T[st.teacher + '|' + d + '|' + p] || S.T2[st.teacher + '|' + d + '|' + p]) : S.C[st.comp + '|' + d + '|' + p];
    return keys || [];
  }
  function moveHints() {
    if (!st.sel) return null;
    var a = st.sel.split('#'), c = courseOf(a[0]), i = +a[1]; if (!c) return null;
    var S = build(), H = {}, cur = (D.place[c.id] || [])[i];
    DAYS.forEach(function (d) { PER.forEach(function (p) {
      if (!hardOk(c, i, d, p)) return;
      var bl = blockersAt(S, c, i, d, p).filter(function (k) { return k !== st.sel; });
      if (bl.length) { H[d + '|' + p] = bl.length === 1 && cur && canSwap(S, st.sel, bl[0]) ? 'sw' : 'ov'; return; }
      var tmp = cur ? (take(S, c, i, cur.d, cur.p), softCost(S, c, i, d, p)) : softCost(S, c, i, d, p); if (cur) put(S, c, i, cur.d, cur.p);
      H[d + '|' + p] = tmp >= 20 || onSoft(c, i, d, p) ? 'soft' : 'ok';
    }); });
    return H;
  }
  function canSwap(S, k1, k2) {
    var a = k1.split('#'), b = k2.split('#'), c1 = courseOf(a[0]), c2 = courseOf(b[0]), i1 = +a[1], i2 = +b[1], x1 = D.place[c1.id][i1], x2 = D.place[c2.id][i2];
    if (!x1 || !x2 || D.lock[k2] || c1.split[i1] !== c2.split[i2]) return false;
    take(S, c1, i1, x1.d, x1.p); take(S, c2, i2, x2.d, x2.p);
    D.place[c1.id][i1] = null; D.place[c2.id][i2] = null;
    var ok = hardOk(c1, i1, x2.d, x2.p) && hardOk(c2, i2, x1.d, x1.p) && !blockersAt(S, c1, i1, x2.d, x2.p).length;
    if (ok) { put(S, c1, i1, x2.d, x2.p); ok = !blockersAt(S, c2, i2, x1.d, x1.p).length; take(S, c1, i1, x2.d, x2.p); }
    D.place[c1.id][i1] = x1; D.place[c2.id][i2] = x2; put(S, c1, i1, x1.d, x1.p); put(S, c2, i2, x2.d, x2.p);
    return ok;
  }
  function gridHtml(ev) {
    var S = build(), H = moveHints(), bad = {}, RF = st.cmp && D.ref ? refCells() : null; ev.conflictList.forEach(function (k) { bad[k] = 1; });
    var refTag = function (d, p, span, ids) { if (!RF) return ''; var o = []; for (var q = p; q < p + span; q++) (RF[d + '|' + q] || []).forEach(function (x) { if (ids.indexOf(x.id) === -1 && o.indexOf(x.n) === -1) o.push(x.n); }); return o.length ? '<em class="tt-ref" title="ตำแหน่งเดิม: ' + esc(o.join(', ')) + '">' + (ids.length ? 'เดิม: ' : '') + esc(o.join(', ')) + '</em>' : ''; };
    var h = '<div class="tt-gscroll"><table class="tt-grid"><thead><tr><th></th>' + PER.map(function (p) { return (p === 5 ? '<th class="lunch"></th>' : '') + '<th>' + p + '<small>' + TIMES[p] + '</small></th>'; }).join('') + '</tr></thead><tbody>';
    DAYS.forEach(function (d) {
      h += '<tr><th>' + DN[d] + '</th>';
      var skip = 0;
      PER.forEach(function (p) {
        if (p === 5) h += '<td class="lunch"></td>';
        if (skip) { skip--; return; }
        var keys = segAtCell(S, d, p), f = fixedAt(d, p), hint = H ? H[d + '|' + p] : null;
        if (keys.length) {
          var k0 = keys[0], a = k0.split('#'), c = courseOf(a[0]), i = +a[1], x = D.place[c.id][i], len = c.split[i];
          var span = Math.max(1, Math.min(x.p + len - p, p <= 4 ? 5 - p : 9 - p)); skip = span - 1; // 2.39.0: บล็อก 1–3 คาบ (ไม่ข้ามช่องพักกลางวัน)
          var rtg = refTag(d, p, span, keys.map(function (k) { return k.split('#')[0]; }));
          var off2 = co2(c).length && t2Busy(S, c, x.d, p), sub = st.view === 'room' ? (off2 ? tName(c.t[0]) + ' (ครูร่วมไม่ว่าง)' : c.t.map(tName).join(' + ')) : roomName(c.room) + (st.view === 'comp' ? ' · ' + c.t.map(tName).join(' + ') : '');
          var ovk = keys.length > 1 ? '<span class="tt-ovl">' + keys.slice(1).map(function (k) { var c2 = courseOf(k.split('#')[0]); return c2 ? '<button type="button" class="tt-ovk' + (st.sel === k ? ' on' : '') + '" data-ovseg="' + esc(k) + '" data-seg="' + esc(k) + '" title="แตะเพื่อเลือกวิชานี้">' + ic('fa-layer-group') + ' ' + esc((c2.code || c2.name) + ' ' + (st.view === 'room' ? c2.t.map(tName).join(' + ') : roomName(c2.room))) + '</button>' : ''; }).join('') + '</span>' : '';
          var isBad = keys.length > 1 || keys.some(function (k) { return bad[k]; }), sf = !isBad && onSoft(c, i, x.d, x.p), p8 = !isBad && hrAt(x.d, x.p + len - 1);
          if (sf) sub += ' · ทับ' + sf.n; else if (p8) sub += ' · คาบ 8';
          h += '<td colspan="' + span + '" class="tt-c has' + (isBad ? ' bad' : sf ? ' soft' : '') + (st.sel && keys.indexOf(st.sel) !== -1 ? ' sel' : '') + (hint ? ' h-' + hint : '') + (rtg ? ' ref' : '') + '" data-cell="' + d + '|' + p + '" data-seg="' + esc(k0) + '"><div class="tt-in" style="background:' + colorOf(c) + '">' + (D.lock[k0] ? '<i class="fa-solid fa-lock tt-lk"></i>' : '') + '<b>' + esc(c.name) + (len > 1 ? ' <small>(' + len + ' คาบ)</small>' : '') + '</b><small>' + esc(sub) + '</small>' + (keys.length > 1 ? '<small class="tt-x">ชน ' + keys.length + ' วิชา</small>' : '') + rtg + '</div>' + ovk + '</td>';
        } else {
          var lab = f ? '<span>' + esc(f.n) + '</span>' : hrAt(d, p) ? '<span>โฮมรูม' + (D.hr.allow.indexOf(d) === -1 ? ' ' + ic('fa-lock') : '<br><small>ลงวิชาเบาได้</small>') + '</span>' : '';
          var rte = refTag(d, p, 1, []);
          h += '<td class="tt-c' + (f ? ' fx' + (f.hard ? ' hard' : '') : hrAt(d, p) ? ' hr' : '') + (hint ? ' h-' + hint : '') + (rte ? ' ref' : '') + '" data-cell="' + d + '|' + p + '">' + lab + rte + '</td>';
        }
      });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  // 2.39.0: ตำแหน่งในตารางเก่าของวิชาที่อยู่ในมุมมองนี้ (ห้อง / ครู / ห้องคอม)
  function refCells() {
    var o = {};
    regular().forEach(function (c) {
      if (st.view === 'room' && c.room !== st.room) return; if (st.view === 'teacher' && c.t.indexOf(st.teacher) === -1) return; if (st.view === 'comp' && compWant(c) !== st.comp) return;
      var n = (c.code || c.name) + (st.view !== 'room' ? ' ' + roomName(c.room) : '');
      refOf(c).forEach(function (x) { for (var q = x[1]; q < x[1] + x[2]; q++) { var k = x[0] + '|' + q; (o[k] = o[k] || []).push({ id: c.id, n: n }); } });
    });
    return o;
  }
  function selBar() {
    if (!st.sel) return '';
    var a = st.sel.split('#'), c = courseOf(a[0]); if (!c) return '';
    var x = (D.place[c.id] || [])[+a[1]], why = x ? whyBad(build(), st.sel) : [], sf = x && !why.length ? onSoft(c, +a[1], x.d, x.p) : null;
    var note = why.length ? '<div class="tt-why bad"><b>' + ic('fa-triangle-exclamation') + ' ชน / ผิดเงื่อนไข</b><ul>' + why.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>'
      : sf ? '<div class="tt-why">' + ic('fa-circle-info') + ' ลงทับคาบ' + esc(sf.n) + ' — ตั้งไว้ให้ชนได้ (ไม่ผิด · หักคะแนนเล็กน้อย)</div>' : '';
    return note + '<div class="tt-selbar"><b>' + esc(c.name) + ' ' + roomName(c.room) + (c.split[+a[1]] > 1 ? ' (บล็อก ' + c.split[+a[1]] + ' คาบ)' : '') + '</b><span class="cb-mut">' + (x ? DN[x.d] + ' คาบ ' + x.p : 'ยังไม่ลง') + ' · แตะช่องเพื่อย้าย' + (st.cmp && refOf(c).length ? ' · เดิม ' + refOf(c).map(function (y) { return DS[y[0]] + ' ' + y[1] + (y[2] > 1 ? '–' + (y[1] + y[2] - 1) : ''); }).join(', ') : '') + '</span><span class="sb-sp"></span>' + (x ? '<button type="button" class="btn btn-ghost btn-sm" data-tt-lock>' + ic(D.lock[st.sel] ? 'fa-lock-open' : 'fa-lock') + ' ' + (D.lock[st.sel] ? 'ปลดล็อก' : 'ล็อก') + '</button><button type="button" class="btn btn-ghost btn-sm" data-tt-unplace>' + ic('fa-arrow-right-from-bracket') + ' เอาออก</button>' : '') + '<button type="button" class="btn btn-ghost btn-sm" data-tt-desel>' + ic('fa-xmark') + ' ยกเลิก</button></div>';
  }
  // เหตุผลที่ช่องนี้ชน / ผิดเงื่อนไข (แตะช่องแดงเพื่อดู)
  function segName(k) { var c = courseOf(k.split('#')[0]); return c ? c.name + ' ' + roomName(c.room) : k; }
  function whyBad(S, key) {
    var a = key.split('#'), c = courseOf(a[0]), i = +a[1]; if (!c) return [];
    var x = (D.place[c.id] || [])[i]; if (!x) return [];
    var len = c.split[i], R = D.rules, d = x.d, o = {};
    if (x.p + len - 1 > 8) o['บล็อก ' + len + ' คาบเกินคาบ 8'] = 1;
    if (len > 1 && R.noLunch && x.p <= 4 && x.p + len - 1 >= 5) o['บล็อก ' + len + ' คาบคร่อมพักกลางวัน'] = 1;
    for (var k = 0; k < len; k++) {
      var q = x.p + k, f = fixedAt(d, q);
      if (f && f.hard) o['ลงทับคาบ' + f.n + ' (ตั้งไว้ห้ามชน)'] = 1;
      if (hrAt(d, q)) { if (!isLight(c)) o['คาบ ' + q + ' เป็นโฮมรูม — ลงได้เฉพาะวิชาเบา'] = 1; else if (D.hr.allow.indexOf(d) === -1) o['คาบ ' + q + ' วัน' + DN[d] + ' เป็นโฮมรูมอย่างเดียว (ไม่ได้เปิดให้ลงวิชาเบา)'] = 1; }
      (c.t2f && c.t.length > 1 ? [c.t[0]] : c.t).forEach(function (tk) { if (blockedFor(tk, d, q)) o[tName(tk) + ' กันเวลาไว้ (' + DN[d] + ' คาบ ' + q + ')'] = 1; });
    }
    var cw = compWant(c);
    cells(c, i, d, x.p).forEach(function (q) {
      (S.R[c.room + '|' + d + '|' + q] || []).forEach(function (k2) { if (k2 !== key) o['ห้องนี้มี ' + segName(k2) + ' คาบ ' + q + ' อยู่แล้ว'] = 1; });
      ct(c).forEach(function (tk) { (S.T[tk + '|' + d + '|' + q] || []).forEach(function (k2) { if (k2 !== key) o[tName(tk) + ' สอน ' + segName(k2) + ' พร้อมกัน (คาบ ' + q + ')'] = 1; }); });
      if (cw) (S.C[cw + '|' + d + '|' + q] || []).forEach(function (k2) { if (k2 !== key) o['ห้องคอม ' + cw + ' ถูกใช้โดย ' + segName(k2) + ' (คาบ ' + q + ')'] = 1; });
    });
    return Object.keys(o);
  }
  function conflictCard(ev) {
    var L = ev.conflictList; if (!L.length) return '';
    var S = build();
    return '<div class="card tt-cfl"><b>' + ic('fa-triangle-exclamation') + ' ชน / ผิดเงื่อนไข (' + L.length + ')</b>' + L.slice(0, 40).map(function (k) {
      var a = k.split('#'), c = courseOf(a[0]); if (!c) return ''; var x = (D.place[c.id] || [])[+a[1]], w = whyBad(S, k);
      return '<button type="button" class="tt-cf" data-tt-goto="' + esc(k) + '"><span><b>' + esc(c.name) + '</b> ' + roomName(c.room) + (x ? ' · ' + DS[x.d] + ' คาบ ' + x.p : '') + '</span><small>' + esc(w[0] || '') + (w.length > 1 ? ' (+' + (w.length - 1) + ')' : '') + '</small></button>';
    }).join('') + (L.length > 40 ? '<p class="cb-mut" style="margin:6px 0 0">…และอีก ' + (L.length - 40) + ' รายการ</p>' : '') + '</div>';
  }
  function sidePool() {
    var list = [];
    regular().forEach(function (c) { if (st.view === 'room' && c.room !== st.room) return; if (st.view === 'teacher' && c.t.indexOf(st.teacher) === -1) return; if (st.view === 'comp' && compWant(c) !== st.comp) return; c.split.forEach(function (len, i) { if (!(D.place[c.id] || [])[i]) list.push({ c: c, i: i, len: len }); }); });
    var all = 0; regular().forEach(function (c) { c.split.forEach(function (l, i) { if (!(D.place[c.id] || [])[i]) all++; }); });
    return '<div class="card tt-pool"><b>ยังไม่ได้ลง' + (st.view === 'room' ? ' (' + roomName(st.room) + ')' : '') + '</b>' + (list.length ? list.map(function (s) { var k = s.c.id + '#' + s.i; var rf = st.cmp ? refOf(s.c) : []; return '<button type="button" class="tt-pi' + (st.sel === k ? ' sel' : '') + '" data-seg="' + esc(k) + '" style="background:' + colorOf(s.c) + '"><span>' + esc(s.c.name) + (st.view !== 'room' ? ' ' + roomName(s.c.room) : '') + (rf.length ? '<small class="tt-pref">เดิม ' + rf.map(function (y) { return DS[y[0]] + ' ' + y[1] + (y[2] > 1 ? '–' + (y[1] + y[2] - 1) : ''); }).join(', ') + '</small>' : '') + '</span><small>' + blkHtml([s.len]) + ' ' + (s.len > 1 ? s.len + ' คาบติด' : '1 คาบ') + '</small></button>'; }).join('') : '<p class="cb-mut" style="margin:6px 0 0">' + ic('fa-check') + ' ลงครบแล้ว</p>') + (all && all !== list.length ? '<p class="cb-mut" style="margin:8px 0 0;font-size:.82rem">ทั้งโรงเรียนยังไม่ลง ' + all + ' คาบ</p>' : '') + '</div>';
  }
  function scoreCard(ev) {
    var col = ev.score >= 85 ? 'var(--accent)' : ev.score >= 60 ? '#d97706' : 'var(--danger)';
    var depts = Object.keys(ev.dept).filter(function (g) { return ev.dept[g].total; }).sort(function (a, b) { return ev.dept[b].am / ev.dept[b].total - ev.dept[a].am / ev.dept[a].total; });
    function li(t, n, warn) { return '<div class="tt-sc"><span>' + t + '</span><b' + (n && warn ? ' class="w"' : '') + '>' + n + '</b></div>'; }
    return '<div class="card"><div class="tt-score"><b style="color:' + col + '">' + ev.score + '</b><span>คะแนนคุณภาพ<br><small class="cb-mut">เทียบฉบับร่างอื่นได้</small></span></div>' +
      li('ยังไม่ได้ลง', ev.unplaced, 1) + li('ชน / ผิดเงื่อนไข', ev.conflicts, 1) + li('ลงทับคาบกิจกรรมที่ชนได้', ev.fixedUsed, 0) + li('วิชาเบาในคาบ 8', ev.p8, 0) + li('วิชาคำนวณช่วงบ่าย', ev.calcPm, 1) + li('สอนติดกันเกินกำหนด', ev.runs, 1) + li('คาบว่างคั่นของครู', ev.gaps, 0) + li('ครูที่คาบเช้าน้อยกว่า ' + D.rules.amMin + '%', ev.tLow, 1) +
      '<h4 class="tt-h4">คาบเช้าแต่ละกลุ่มสาระ</h4><div class="cb-mut" style="font-size:.78rem;margin-bottom:6px"><span style="color:#2563eb;font-weight:700">น้ำเงิน</span> = เช้า (คาบ 1–4) · เพดาน ' + D.rules.amCap + '%</div>' +
      (depts.length ? depts.map(function (g) { var x = ev.dept[g], pc = Math.round(x.am / x.total * 100); return '<div class="tt-am"><span>' + esc(g) + '</span><div class="t"><i style="width:' + pc + '%"></i></div><b' + (pc > D.rules.amCap ? ' class="w"' : '') + '>' + pc + '%</b></div>'; }).join('') : '<p class="cb-mut">ยังไม่มีข้อมูล</p>') + '</div>';
  }
  function moveSel(d, p) {
    var a = st.sel.split('#'), c = courseOf(a[0]), i = +a[1], S = build(), cur = (D.place[c.id] || [])[i];
    if (!hardOk(c, i, d, p)) { showToast('ช่องนี้ลงไม่ได้ (คาบพิเศษ / กันเวลา / วันเดียวกับคาบอื่นของวิชานี้)', true); return; }
    var bl = blockersAt(S, c, i, d, p).filter(function (k) { return k !== st.sel; });
    if (bl.length === 1 && cur && canSwap(S, st.sel, bl[0])) { var b = bl[0].split('#'), c2 = courseOf(b[0]), x2 = D.place[c2.id][+b[1]]; D.place[c2.id][+b[1]] = { d: cur.d, p: cur.p, len: c2.split[+b[1]] }; D.place[c.id][i] = { d: x2.d, p: x2.p, len: c.split[i] }; }
    else { if (!D.place[c.id]) D.place[c.id] = []; D.place[c.id][i] = { d: d, p: p, len: c.split[i] };
      // 2.48.2: ฉบับร่างวางทับกันได้ (ขึ้นกรอบแดง) — ต้องแก้ให้ไม่ชนก่อนจึงประกาศใช้ได้
      if (bl.length) showToast('วางทับไว้ก่อน — ชนกับ ' + bl.map(function (k) { var cc = courseOf(k.split('#')[0]); return cc.name + ' ' + roomName(cc.room); }).join(', ') + ' · ต้องแก้ก่อนประกาศใช้', true); }
    st.sel = null; setDirty(true); showGrid();
  }
  // ---------- 2.38.0: เลือกภาคเรียนต้นทาง ----------
  function askSrcTerm(nt) {
    return new Promise(function (res) {
      var y0 = String((+nt.year || (+((B.term || {}).year) || 2569)) - 1), t0 = nt.term || '1';
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      m.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-clock-rotate-left') + ' ตั้งต้นจากภาคเรียนอื่น</h3><p class="cb-mut">ดึงวิชา · ครูผู้สอน · คาบเดิม จากตารางในเว็บเช็คชื่อของภาคเรียนที่เลือก มาเป็นฉบับร่างของภาคเรียนที่ ' + esc(nt.term + '/' + (nt.year || '')) + ' — แก้เฉพาะที่เปลี่ยนแล้วจัดใหม่ได้</p>' +
        '<div class="tm-row"><b style="min-width:110px">ดึงจาก</b><label>ภาคเรียนที่ <select id="srcT" class="sb-in">' + ['1', '2', '3'].map(function (t) { return '<option' + (t === t0 ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label><label>ปีการศึกษา <input id="srcY" class="sb-num" style="width:90px" maxlength="4" value="' + esc(y0) + '" /></label></div>' +
        '<div class="tm-row"><b style="min-width:110px">ฉบับร่างสำหรับ</b><label>ภาคเรียนที่ <select id="tgtT" class="sb-in">' + ['1', '2'].map(function (t) { return '<option' + (t === (nt.term || '1') ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label><label>ปีการศึกษา <input id="tgtY" class="sb-num" style="width:90px" maxlength="4" value="' + esc(nt.year || '') + '" /></label></div>' + // 2.38.7: เลือกภาคเรียนของฉบับร่างได้ (เช่น 2/2570 จาก 2/2569)
        '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-ok>' + ic('fa-file-import') + ' ดึงตาราง</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      var done = function (v) { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(v); };
      m.addEventListener('click', function (e) {
        if (e.target.closest('[data-x]')) { done(null); return; }
        var tb = e.target.closest('[data-tgt]'); if (tb) { done(tb.getAttribute('data-tgt')); return; }
        if (e.target.closest('[data-ok]')) { var y = document.getElementById('srcY').value.trim(), ty = document.getElementById('tgtY').value.trim(); if (!/^\d{4}$/.test(y) || !/^\d{4}$/.test(ty)) { showToast('ปีการศึกษาไม่ถูกต้อง', true); return; } done({ term: document.getElementById('srcT').value, year: y, tt: document.getElementById('tgtT').value, ty: ty }); }
      });
    });
  }
  // ---------- 2.38.0: แท็บ คลังรายวิชา (ใช้ซ้ำทุกปี — เพิ่มเข้าฉบับร่างได้จากแท็บภาระงานสอน) ----------
  var CAT = null, catDel = {}, catDirty = {}, catF = { q: '', g: '', t: '', chk: false, grp: '' };
  var CAT_FX = [['', 'วิชาปกติ'], ['club', 'ชุมนุม'], ['dev', 'พัฒนาผู้เรียน'], ['moral', 'คุณธรรม'], ['social', 'เพื่อสังคม'], ['hr', 'โฮมรูม']];
  var CAT_GROUPS = ['ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'สุขศึกษาและพลศึกษา', 'ศิลปะ', 'การงานอาชีพ', 'ภาษาต่างประเทศ', 'กิจกรรมพัฒนาผู้เรียน'];
  var CATBK = '';
  async function catLoad() { var r = await apiCall('ttCourses', {}); catApply(r); }
  function catApply(r) { CAT = r.courses || []; catDel = {}; catDirty = {}; if (r.plans) PLANS = r.plans; CATLOCK = !!r.catLock; CATBK = r.catBkAt || ''; }
  // 2.39.1: เดาภาคเรียนจากรหัสวิชา (ลงท้ายเลขคี่ = ภาค 1 · คู่ = ภาค 2) — ใช้เมื่อพบวิชาเดียวกันทั้ง 2 ภาค (ขึ้น "ต้องตรวจ")
  function termGuess(code) { var m = /^[ก-ฮA-Za-z]\d{4}(\d)$/.exec(String(code || '').trim()); return m ? (+m[1] % 2 ? '1' : '2') : ''; }
  function catUseHtml(c) {
    var pl = (c.plans || []).map(function (id) { var p = planObj(id); return p ? '<span class="tt-plc' + (p.foreign ? ' fo' : '') + '">' + esc(p.name) + '</span>' : ''; }).join('');
    return '<div class="tt-cuse">' + (pl || '<span class="tt-plc all">ทุกห้อง</span>') + (c.spAll && c.spAll.length > 1 ? '<span class="tt-spc all">' + ic('fa-users') + ' ทุกห้อง: ' + esc(spTxt(c.spAll)) + '</span>' : '') + (c.sp && c.sp.length > 1 ? '<span class="tt-spc">' + ic('fa-star') + ' ห้อง ★: ' + esc(spTxt(c.sp)) + '</span>' : '') + '<button type="button" class="btn btn-ghost btn-sm" data-cat-use="' + esc(c.id) + '" title="แผนการเรียน / แบบการสอนห้องพิเศษ">' + ic('fa-pen') + '</button></div>';
  }
  function catHasDirty() { return Object.keys(catDirty).length || Object.keys(catDel).length; }
  function catGuessGroup(code, name) { if (/กิจกรรม/.test(String(name || ''))) return 'กิจกรรมพัฒนาผู้เรียน'; var c = String(code || '').charAt(0); return { // 2.38.7: ชื่อวิชามีคำว่า "กิจกรรม" = กลุ่มกิจกรรมพัฒนาผู้เรียน (ไม่มีรหัส)
    'ท': 'ภาษาไทย', 'ค': 'คณิตศาสตร์', 'ว': 'วิทยาศาสตร์และเทคโนโลยี', 'ส': 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'พ': 'สุขศึกษาและพลศึกษา', 'ศ': 'ศิลปะ', 'ง': 'การงานอาชีพ', 'อ': 'ภาษาต่างประเทศ', 'จ': 'ภาษาต่างประเทศ', 'ญ': 'ภาษาต่างประเทศ', 'ก': 'ภาษาต่างประเทศ' }[c] || ''; }
  function catKey(c) { return (c.code ? 'c:' + c.code : 'n:' + c.name) + '|' + c.grade; }
  async function showCat() {
    if (!CAT) { body.innerHTML = '<div class="loading">กำลังโหลดคลังรายวิชา...</div>'; try { await catLoad(); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; } }
    if (st.tab !== 'cat') return;
    var q = catF.q.trim().toLowerCase();
    var nChk = CAT.filter(function (c) { return c.chk && !catDel[c.id]; }).length; if (!nChk) catF.chk = false;
    var L0 = CAT.filter(function (c) { return !catDel[c.id] && (!catF.chk || c.chk) && (!catF.g || String(c.grade) === catF.g) && (!catF.t || c.term === catF.t || (catF.t !== '' && !c.term)) && (!q || (c.code + ' ' + c.name).toLowerCase().indexOf(q) !== -1); });
    if (catF.grp && !L0.some(function (c) { return grpOf(c) === catF.grp; })) catF.grp = '';
    var L = sorted(L0.filter(function (c) { return !catF.grp || grpOf(c) === catF.grp; }));
    var sel = function (attr, opts, v) { return '<select class="sb-in" ' + attr + '>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    var GR = [['0', 'ทุกระดับ']].concat([1, 2, 3, 4, 5, 6].map(function (g) { return [String(g), 'ม.' + g]; })), TR = [['', 'ทั้งสองภาค'], ['1', 'ภาค 1'], ['2', 'ภาค 2'], ['3', 'ฤดูร้อน']];
    var h = '<div class="card"><div class="sb-bar"><h3 style="margin:0">' + ic('fa-book ui-icon') + ' คลังรายวิชา <small class="cb-mut">' + CAT.length + ' วิชา</small></h3>' + (CATLOCK ? '<span class="sb-chip" title="ปลดล็อกที่ ตั้งค่า › ระบบ">' + ic('fa-lock') + ' ล็อกอยู่</span>' : '') +
      (nChk ? '<button type="button" class="sb-chip wt tt-chkb' + (catF.chk ? ' on' : '') + '" data-cat-chk>' + ic('fa-triangle-exclamation') + ' ต้องตรวจภาคเรียน ' + nChk + '</button>' : '') + '<span class="sb-sp"></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cat-xin>' + ic('fa-file-excel') + ' นำเข้า Excel</button><button type="button" class="btn btn-ghost btn-sm" data-cat-xout>' + ic('fa-file-export') + ' ส่งออก</button><button type="button" class="btn btn-ghost btn-sm" data-cat-tpl title="ฟอร์มเปล่าสำหรับกรอกแล้วนำเข้า">' + ic('fa-file-arrow-down') + ' ฟอร์ม</button><button type="button" class="btn btn-ghost btn-sm" data-cat-imp>' + ic('fa-file-import') + ' ดึงจากเว็บเช็คชื่อ</button>' + (D ? '<button type="button" class="btn btn-ghost btn-sm" data-cat-fromd>' + ic('fa-file-pen') + ' ดึงจากฉบับร่างนี้</button>' : '') +
      (CATBK ? '<button type="button" class="btn btn-ghost btn-sm" data-cat-restore title="สำรองไว้ ' + esc(formatDateTimeThai(CATBK)) + '">' + ic('fa-clock-rotate-left') + ' กู้คืนคลังเดิม</button>' : '') +
      (!CATLOCK && CAT.length ? '<button type="button" class="btn btn-ghost btn-sm tt-danger" data-cat-clear>' + ic('fa-trash-can') + ' ลบทั้งหมด</button>' : '') +
      '<button type="button" class="btn btn-secondary btn-sm" data-cat-add>' + ic('fa-plus') + ' เพิ่มวิชา</button><button type="button" class="btn btn-success btn-sm" data-cat-save' + (catHasDirty() ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' บันทึก' + (catHasDirty() ? ' (' + (Object.keys(catDirty).length + Object.keys(catDel).length) + ')' : '') + '</button></div>' +
      '<p class="cb-mut" style="margin:6px 0 10px">เก็บวิชาไว้ใช้ซ้ำทุกปี — ปีใหม่มีวิชาเพิ่ม / ตัด แก้ที่นี่นิดเดียว แล้วไปแท็บ "ภาระงานสอน" กด "เพิ่มจากคลังรายวิชา" · ปิด "ใช้อยู่" = ยังเก็บไว้แต่ไม่แสดงตอนเพิ่ม</p>' +
      '<div class="tm-row" style="margin-bottom:10px"><input type="search" id="catQ" class="sb-in" placeholder="ค้นหารหัส / ชื่อวิชา" value="' + esc(catF.q) + '" style="min-width:200px" />' + sel('id="catG"', [['', 'ทุกระดับชั้น']].concat(GR.slice(1)), catF.g) + sel('id="catT"', [['', 'ทุกภาคเรียน'], ['1', 'ภาค 1'], ['2', 'ภาค 2'], ['3', 'ฤดูร้อน']], catF.t) + sortSel('catSort') + '<span class="cb-mut">แสดง ' + L.length + '</span></div>' + grpChips(L0, catF.grp, 'data-cgrp') +
      '<div class="sb-tw"><table class="sb-tb tt-cat"><thead><tr><th>รหัส</th><th>ชื่อวิชา</th><th>ระดับ</th><th>ภาคเรียน</th><th class="c">คาบ/สัปดาห์</th><th class="c">หน่วยกิต</th><th>กลุ่มสาระ</th><th>ชนิด</th><th>แผน / แบบการสอน</th><th class="c">ใช้อยู่</th><th></th></tr></thead><tbody>' +
      L.map(function (c) {
        return '<tr data-cid="' + esc(c.id) + '"' + (c.active ? (c.chk ? ' class="tt-cat-chk"' : '') : ' class="tt-cat-off"') + (catDirty[c.id] ? ' data-dirty="1"' : '') + '><td><input class="sb-in tt-code" data-cf="code" value="' + esc(c.code) + '" maxlength="30" /></td><td><input class="sb-in tt-nm" data-cf="name" value="' + esc(c.name) + '" maxlength="120" /></td>' +
          '<td>' + sel('data-cf="grade"', GR, c.grade) + '</td><td>' + sel('data-cf="term"', TR, c.term) + (c.chk ? '<small class="tt-chkn">' + ic('fa-triangle-exclamation') + ' พบทั้ง 2 ภาค — ตรวจ</small>' : '') + '</td><td class="c"><input type="number" class="sb-num" data-cf="n" min="1" max="10" value="' + c.n + '" /></td><td class="c"><input type="number" class="sb-num" data-cf="credits" min="0" max="20" step="0.5" value="' + c.credits + '" /></td>' +
          '<td>' + sel('data-cf="group"', [['', '—']].concat(CAT_GROUPS.map(function (g) { return [g, g]; })), c.group) + '</td><td>' + sel('data-cf="fx"', CAT_FX, c.fx) + '</td><td>' + catUseHtml(c) + '</td><td class="c"><input type="checkbox" data-cf="active"' + (c.active ? ' checked' : '') + ' /></td>' +
          '<td><button type="button" class="btn btn-ghost btn-sm tm-del" data-cat-del="' + esc(c.id) + '" title="ลบ">' + ic('fa-trash-can') + '</button></td></tr>';
      }).join('') + (L.length ? '' : '<tr><td colspan="11" class="cb-mut">' + (CAT.length ? 'ไม่พบวิชาตามตัวกรอง' : 'ยังไม่มีวิชา — กด "ดึงจากเว็บเช็คชื่อ" เพื่อเริ่มจากวิชาที่สอนอยู่') + '</td></tr>') + '</tbody></table></div></div>';
    body.innerHTML = h;
  }
  function catAddList(list) { // เพิ่มวิชาที่ยังไม่มี (เทียบรหัส · ไม่มีรหัส = ชื่อ + ระดับ)
    var have = {}; CAT.forEach(function (c) { have[catKey(c)] = c; }); var n = 0;
    // 2.39.1: ใช้ภาคเรียนตามที่ดึงจริง — พบวิชาเดียวกันอีกภาค = "ต้องตรวจ" + เดาจากรหัส (ไม่รวมเป็น "ทั้งสองภาค" เอง)
    list.forEach(function (c) { var k = catKey(c); if (have[k]) { var o = have[k]; if (o.term && c.term && o.term !== c.term && !o.chk) { o.chk = true; o.term = termGuess(o.code) || o.term; catDirty[o.id] = 1; } return; } c.id = c.id || uid(); have[k] = c; CAT.push(c); catDirty[c.id] = 1; n++; });
    return n;
  }
  function catFromSubjects(subs, term) {
    var o = []; (subs || []).forEach(function (s) {
      var g = +((/^m(\d)_/.exec(s.roomId || '') || [])[1] || 0), segs = splitFromSched(s.schedules || []), n = segs.reduce(function (a, x) { return a + x.len; }, 0);
      o.push({ code: String(s.code || '').trim(), name: String(s.name || '').trim(), grade: g, term: String(term || ''), n: n || 1, credits: +s.credits || 0, group: catGuessGroup(s.code, s.name), fx: fxGuess(s.name), active: true, note: '' });
    });
    return o.filter(function (c) { return c.name; });
  }
  async function catSave() {
    var up = CAT.filter(function (c) { return catDirty[c.id] && !catDel[c.id]; }), del = Object.keys(catDel);
    if (up.some(function (c) { return !String(c.name).trim(); })) { showToast('มีวิชาที่ยังไม่มีชื่อ', true); return; }
    var r = await withProgress('กำลังบันทึกคลังรายวิชา', function () { return apiCall('ttCourseSave', { upsert: up, del: del }); }, { successLabel: 'บันทึกแล้ว' });
    if (r.ok) { CAT = r.data.courses || []; catDel = {}; catDirty = {}; showCat(); }
  }
  body.addEventListener('input', function (e) {
    if (st.tab !== 'cat' || !CAT) return;
    if (e.target.id === 'catQ') { catF.q = e.target.value; var pos = e.target.selectionStart; showCat(); var q2 = document.getElementById('catQ'); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (x) { } } return; }
  });
  body.addEventListener('change', function (e) {
    if (st.tab !== 'cat' || !CAT) return;
    var t = e.target;
    if (t.id === 'catG') { catF.g = t.value; showCat(); return; }
    if (t.id === 'catT') { catF.t = t.value; showCat(); return; }
    if (t.id === 'catSort') { SORT = t.value; try { localStorage.setItem('ttSort', SORT); } catch (x) { /* ข้าม */ } showCat(); return; }
    var tr = t.closest('tr[data-cid]'), f = t.getAttribute('data-cf'); if (!tr || !f) return;
    var c = CAT.filter(function (x) { return x.id === tr.getAttribute('data-cid'); })[0]; if (!c) return;
    c[f] = f === 'active' ? t.checked : (f === 'grade' || f === 'n') ? +t.value : f === 'credits' ? +t.value || 0 : String(t.value).trim();
    if (f === 'term') c.chk = false; // ตรวจแล้ว
    if (f === 'n' && c.sp && c.sp.length && c.sp.reduce(function (a, x) { return a + x.n; }, 0) !== c.n) { c.sp = []; showToast('จำนวนคาบเปลี่ยน — ล้างแบบการสอนห้องพิเศษของวิชานี้ (ตั้งใหม่ได้)'); }
    if ((f === 'code' || f === 'name') && !c.group) c.group = catGuessGroup(c.code, c.name);
    catDirty[c.id] = 1; tr.setAttribute('data-dirty', '1'); tr.classList.toggle('tt-cat-off', !c.active);
    var sb = body.querySelector('[data-cat-save]'); if (sb) { sb.disabled = false; sb.innerHTML = ic('fa-floppy-disk') + ' บันทึก (' + (Object.keys(catDirty).length + Object.keys(catDel).length) + ')'; }
  });
  body.addEventListener('click', async function (e) {
    if (st.tab !== 'cat' || !CAT) return;
    var t;
    if (e.target.closest('[data-cat-save]')) { catSave(); return; }
    if (e.target.closest('[data-cat-chk]')) { catF.chk = !catF.chk; showCat(); return; }
    if ((t = e.target.closest('[data-cgrp]'))) { catF.grp = t.getAttribute('data-cgrp'); showCat(); return; }
    if (e.target.closest('[data-cat-xin]')) { catImport(); return; }
    if (e.target.closest('[data-cat-xout]')) { catExport(false); return; }
    if (e.target.closest('[data-cat-tpl]')) { catExport(true); return; }
    if ((t = e.target.closest('[data-cat-use]'))) { catUseEdit(t.getAttribute('data-cat-use')); return; }
    if (e.target.closest('[data-cat-clear]')) {
      if (catHasDirty()) { showToast('มีรายการที่ยังไม่บันทึก — บันทึกก่อน', true); return; }
      var cf = await askText('ลบวิชาทั้งหมดในคลังรายวิชา (' + CAT.length + ' วิชา)<br>ไม่กระทบเว็บเช็คชื่อ และฉบับตารางที่ทำไว้ · ระบบสำรองไว้ให้ 30 วัน (กด "กู้คืนคลังเดิม" ได้)<br><b>พิมพ์คำว่า ลบทั้งหมด เพื่อยืนยัน</b>', 'ลบทั้งหมด', { placeholder: 'ลบทั้งหมด', okText: 'ลบทั้งหมด', maxLength: 20, required: true });
      if (cf === null) return;
      if (String(cf).trim() !== 'ลบทั้งหมด') { showToast('พิมพ์ไม่ตรง — ยังไม่ได้ลบ', true); return; }
      var rc = await withProgress('กำลังลบคลังรายวิชา (สำรองไว้ก่อน)', function () { return apiCall('ttCourseClear', { confirm: 'ลบทั้งหมด' }); }, { successLabel: 'ลบแล้ว — สำรองไว้ 30 วัน' });
      if (rc.ok) { catApply(rc.data); showCat(); }
      return;
    }
    if (e.target.closest('[data-cat-restore]')) {
      if (catHasDirty()) { showToast('มีรายการที่ยังไม่บันทึก — บันทึกก่อน', true); return; }
      if (!(await askConfirm('กู้คืนคลังรายวิชาชุดที่สำรองไว้ (' + esc(formatDateTimeThai(CATBK)) + ')?<br>คลังตอนนี้จะถูกสำรองแทน (กดกู้คืนอีกครั้งเพื่อย้อนกลับได้)', 'กู้คืนคลังเดิม'))) return;
      var rr = await withProgress('กำลังกู้คืนคลังรายวิชา', function () { return apiCall('ttCourseRestore', {}); }, { successLabel: 'กู้คืนแล้ว' });
      if (rr.ok) { catApply(rr.data); showCat(); }
      return;
    }
    if (e.target.closest('[data-cat-add]')) { var nc = { id: uid(), code: '', name: 'วิชาใหม่', grade: +catF.g || 0, term: catF.t, n: 1, credits: 0, group: '', fx: '', active: true, note: '' }; CAT.unshift(nc); catDirty[nc.id] = 1; catF.q = ''; showCat(); return; }
    if ((t = e.target.closest('[data-cat-del]'))) { var id = t.getAttribute('data-cat-del'), c = CAT.filter(function (x) { return x.id === id; })[0]; if (!(await askConfirm('ลบวิชา <b>' + esc((c.code ? c.code + ' ' : '') + c.name) + '</b> ออกจากคลัง? (กดบันทึกจึงมีผล)', 'ลบวิชา'))) return; catDel[id] = 1; delete catDirty[id]; showCat(); return; }
    if (e.target.closest('[data-cat-fromd]') && D) { var n0 = catAddList(catFromSubjects(D.courses.filter(function (c) { return !c.fx || c.fx; }).map(function (c) { var sc = []; c.split.forEach(function (x, i) { for (var k = 0; k < x; k++) sc.push({ day: 1, period: i * 2 + k + 1 }); }); return { code: c.code, name: c.name, roomId: c.room, credits: c.cr, schedules: sc }; }), D.term)); showToast(n0 ? 'เพิ่ม ' + n0 + ' วิชา — กดบันทึก' : 'ไม่มีวิชาใหม่'); showCat(); return; }
    if (e.target.closest('[data-cat-imp]')) {
      var src = await askSrcTerm({ term: (B.term || {}).term || '1', year: String((+((B.term || {}).year) || 2569) + 1) }); if (!src) return;
      var r = await withProgress('กำลังดึงวิชาจากเว็บเช็คชื่อ', function () { return apiCall('ttImport', { term: src.term, year: src.year }); }, { successLabel: 'ดึงข้อมูลแล้ว' });
      if (!r.ok) return;
      var n1 = catAddList(catFromSubjects(r.data.subjects, src.term)); showToast(n1 ? 'เพิ่ม ' + n1 + ' วิชาจากภาคเรียนที่ ' + src.term + '/' + src.year + ' — ตรวจแล้วกดบันทึก' : 'ไม่มีวิชาใหม่ (มีในคลังครบแล้ว)'); showCat(); return;
    }
  });
  // ---------- 2.40.0: คลังรายวิชา นำเข้า / ส่งออก Excel ----------
  var CXH = ['รหัสวิชา', 'ชื่อวิชา', 'หน่วยกิต', 'คาบ/สัปดาห์', 'ชั้น', 'ภาคเรียน', 'กลุ่มสาระ', 'ชนิด', 'แผนการเรียน', 'ใช้อยู่'];
  function catExport(tpl) {
    var TRN = { '': 'ทั้งสองภาค', '1': 'ภาค 1', '2': 'ภาค 2', '3': 'ฤดูร้อน' }, FXL = {}; CAT_FX.forEach(function (x) { FXL[x[0]] = x[1]; });
    var rows = tpl ? [] : sorted(CAT.filter(function (c) { return !catDel[c.id]; })).map(function (c) { return [c.code, c.name, +c.credits || 0, +c.n || 1, c.grade ? 'ม.' + c.grade : 'ทุกระดับ', TRN[c.term || ''] || '', c.group || '', FXL[c.fx || ''] || '', (c.plans || []).map(function (id) { var p = planObj(id); return p ? p.name : ''; }).filter(Boolean).join(', '), c.active ? 'ใช้' : 'ไม่ใช้']; });
    var H = tpl ? CXH.slice(0, 7) : CXH;
    downloadBlob(buildXlsx('คลังรายวิชา', H, rows, [12, 36, 9, 11, 9, 11, 26, 13, 22, 8], tpl ? 'ฟอร์มคลังรายวิชา — กรอกตั้งแต่แถวที่ 3 (ชั้น: ม.1 / ทุกระดับ · ภาคเรียน: ภาค 1 / ภาค 2 / ทั้งสองภาค · ไม่กรอกคาบ = หน่วยกิต × 2)' : 'คลังรายวิชา · ส่งออก ' + formatDateThai(todayYmd())), tpl ? 'ฟอร์มคลังรายวิชา.xlsx' : 'คลังรายวิชา-' + todayYmd() + '.xlsx');
  }
  function catNorm(t) { return CUR.clean(t).replace(/\s+/g, '').toLowerCase(); }
  function codeGrade(code) { var m = /^[ก-ฮA-Za-z](\d)(\d)/.exec(code || ''); if (!m) return 0; var y = +m[2]; if (!y || y > 3) return 0; return m[1] === '3' ? 3 + y : m[1] === '2' ? y : 0; }
  function catParseSheet(sh, termMode) {
    var R = sh.rows, hi = -1, H = [];
    for (var i = 0; i < Math.min(R.length, 20); i++) { var a = R[i].map(function (x) { return CUR.clean(x).replace(/\s+/g, ''); }); if (a.some(function (x) { return /^ชื่อวิชา/.test(x); }) && a.some(function (x) { return /^รหัส/.test(x); })) { hi = i; H = a; break; } }
    if (hi === -1) return null;
    var col = function (re) { return H.findIndex(function (x) { return re.test(x); }); };
    var cC = col(/^รหัส/), cN = col(/^ชื่อวิชา/), cCr = col(/^(หน่วยกิต|นก\.?)$/), cH = col(/(ชม\.?|คาบ)\/สัปดาห์/), cG = col(/^(ชั้น|ระดับ)/), cT = col(/^ภาค/), cGr = col(/^กลุ่มสาระ/), cF = col(/^ชนิด/), cP = col(/^แผน/), cA = col(/^ใช้อยู่/);
    var FXR = {}; CAT_FX.forEach(function (x) { FXR[x[1]] = x[0]; });
    var out = [];
    R.slice(hi + 1).forEach(function (r) {
      var name = CUR.clean(r[cN] || ''); if (!name || /^(รวม|ตัวอย่าง)/.test(name)) return;
      var code = CUR.clean(r[cC] || '').replace(/\s+/g, ''), cr = parseFloat(r[cCr]) || 0, hw = cH !== -1 ? parseFloat(r[cH]) || 0 : 0;
      var gTxt = cG !== -1 ? CUR.clean(r[cG] || '') : '', gm = /(\d)/.exec(gTxt), grade = gm ? +gm[1] : /ทุก/.test(gTxt) ? 0 : codeGrade(code);
      var tTxt = cT !== -1 ? CUR.clean(r[cT] || '') : '', term = /1/.test(tTxt) ? '1' : /2/.test(tTxt) ? '2' : /ฤดูร้อน|3/.test(tTxt) ? '3' : /ทั้ง/.test(tTxt) ? '' : termMode === 'code' ? termGuess(code) : termMode === 'both' ? '' : termMode;
      var fx = cF !== -1 && FXR[CUR.clean(r[cF] || '')] !== undefined ? FXR[CUR.clean(r[cF] || '')] : fxGuess(name);
      var pl = cP !== -1 ? CUR.clean(r[cP] || '').split(/\s*,\s*/).map(function (n) { var p = PLANS.filter(function (x) { return x.name === n; })[0]; return p ? p.id : ''; }).filter(Boolean) : [];
      out.push({ code: code, name: name, credits: cr, n: Math.max(1, Math.min(10, Math.round(hw || cr * 2) || 1)), grade: Math.max(0, Math.min(6, grade)), term: term, group: (cGr !== -1 && CUR.clean(r[cGr] || '')) || catGuessGroup(code, name), fx: fx, active: cA === -1 || !/ไม่/.test(String(r[cA] || '')), plans: pl, note: '' });
    });
    return out;
  }
  function catImport() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx';
    inp.onchange = async function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var book; try { book = await CUR.readBook(f); } catch (e) { showToast(e.message, true); return; }
      var SH = book.map(function (sh) { return { name: sh.name, sh: sh, on: !/ตัวอย่าง|ฟอร์ม|เก่า|ร่าง|สรุป|แก้ไข|^IS$/i.test(sh.name) }; }).filter(function (x) { return catParseSheet(x.sh, 'code'); });
      if (!SH.length) { showToast('ไม่พบหัวตารางที่มี "รหัสวิชา" และ "ชื่อวิชา" ในไฟล์นี้', true); return; }
      if (!SH.some(function (x) { return x.on; })) SH.forEach(function (x) { x.on = true; });
      catImportModal(SH);
    };
    inp.click();
  }
  function catImportModal(SH) {
    var mode = 'code', ACT = {}, m = document.createElement('div'); m.className = 'modal-backdrop';
    var build = function () {
      var seen = {}, items = [];
      SH.forEach(function (x) { if (!x.on) return; (catParseSheet(x.sh, mode) || []).forEach(function (c) { var k = c.code + '|' + catNorm(c.name) + '|' + c.grade; if (seen[k]) return; seen[k] = 1; c.sheet = x.name; items.push(c); }); });
      var byCode = {}, byName = {}; CAT.forEach(function (c) { if (catDel[c.id]) return; var cd = String(c.code || '').replace(/\s+/g, ''); if (cd) (byCode[cd] = byCode[cd] || []).push(c); (byName[catNorm(c.name) + '|' + c.grade] = byName[catNorm(c.name) + '|' + c.grade] || []).push(c); });
      var fileCode = {}; items.forEach(function (c) { if (c.code) fileCode[c.code] = (fileCode[c.code] || 0) + 1; });
      items.forEach(function (c, i) {
        c.key = c.code + '|' + catNorm(c.name) + '|' + c.grade;
        var same = (byCode[c.code] || []).filter(function (o) { return catNorm(o.name) === catNorm(c.name); })[0] || (!c.code && (byName[catNorm(c.name) + '|' + c.grade] || [])[0]);
        if (same) { c.st = 'same'; c.ref = same; return; }
        var oc = c.code ? byCode[c.code] : null;
        if (oc && oc.length) { c.st = 'code'; c.ref = oc[0]; return; }
        var sim = (byName[catNorm(c.name) + '|' + c.grade] || [])[0];
        if (sim) { c.st = 'name'; c.ref = sim; return; }
        c.st = fileCode[c.code] > 1 ? 'dup' : 'new';
        void i;
      });
      return items;
    };
    var pnt = function () {
      var items = build(), need = items.filter(function (c) { return (c.st === 'code' || c.st === 'name' || c.st === 'dup') && !ACT[c.key]; }).length;
      var nNew = items.filter(function (c) { return c.st === 'new'; }).length, nSame = items.filter(function (c) { return c.st === 'same'; }).length, ask = items.filter(function (c) { return c.st !== 'same' && c.st !== 'new'; });
      var add = items.filter(function (c) { return c.st === 'new' ? ACT[c.key] !== 'skip' : ACT[c.key] === 'add' || ACT[c.key] === 'rename'; }).length;
      var TL = { code: 'รหัสนี้มีในคลังแล้ว ชื่อต่างกัน', name: 'ชื่อซ้ำกับวิชาในคลัง (รหัสต่าง)', dup: 'รหัสซ้ำกันในไฟล์ ชื่อต่างกัน' };
      m.innerHTML = '<div class="modal-box modal-box-wide cv-imp" style="text-align:left;max-width:860px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-file-excel') + ' นำเข้าคลังรายวิชาจาก Excel</h3>' +
        '<p class="cb-mut" style="margin-top:-4px">อ่านเฉพาะ รหัสวิชา · ชื่อวิชา · หน่วยกิต (+ คาบ / ชั้น / ภาคเรียน ถ้ามี) — ชื่อครูไม่นำเข้า · ทำความสะอาดให้แล้ว (ช่องว่างซ้ำ / สระพิมพ์ซ้ำ)</p>' +
        '<b>แผ่นงานที่อ่าน</b><div class="tt-ckl" style="margin:4px 0 10px">' + SH.map(function (x, i) { return '<label class="tt-ck"><input type="checkbox" data-xsh="' + i + '"' + (x.on ? ' checked' : '') + ' /> ' + esc(x.name) + '</label>'; }).join('') + '</div>' +
        '<label class="tt-ck" style="margin-bottom:8px">ภาคเรียนของวิชาที่ไม่มีคอลัมน์ภาคเรียน: <select class="sb-in" data-xmode>' + [['code', 'ตามรหัสวิชา (ลงท้ายคี่ = ภาค 1 · คู่ = ภาค 2)'], ['1', 'ภาค 1 ทั้งหมด'], ['2', 'ภาค 2 ทั้งหมด'], ['both', 'ทั้งสองภาค']].map(function (o) { return '<option value="' + o[0] + '"' + (mode === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<div class="tt-tcs" style="margin-bottom:8px"><span class="sb-chip ok">' + ic('fa-plus') + ' ใหม่ ' + nNew + '</span><span class="sb-chip gr">' + ic('fa-check') + ' มีในคลังแล้ว ' + nSame + ' (ข้าม)</span>' + (ask.length ? '<span class="sb-chip wt">' + ic('fa-circle-question') + ' ต้องเลือก ' + ask.length + (need ? ' (เหลือ ' + need + ')' : '') + '</span>' : '') + '</div>' +
        (ask.length ? '<h4 class="tt-h4" style="margin:6px 0 4px">วิชาที่ซ้ำ / ใกล้เคียง — เลือกทีละรายการ</h4><div class="sb-tw" style="max-height:280px"><table class="sb-tb"><thead><tr><th>ในไฟล์</th><th>ในคลังตอนนี้</th><th>เลือก</th></tr></thead><tbody>' + ask.map(function (c) {
          var o = [['', '— เลือก —'], ['add', c.st === 'dup' ? 'เพิ่ม (สอนแยก / คนละวิชา)' : 'เพิ่มเป็นอีกรายการ (สอนแยก)'], ['skip', 'ข้าม']]; if (c.st === 'code' || c.st === 'name') o.splice(2, 0, ['rename', c.st === 'code' ? 'ใช้ชื่อในไฟล์แทนของเดิม' : 'ใช้รหัสในไฟล์แทนของเดิม']);
          return '<tr class="' + (ACT[c.key] ? '' : 'tt-need') + '"><td><b>' + esc((c.code ? c.code + ' ' : '') + c.name) + '</b><small class="cb-mut" style="display:block">' + esc(TL[c.st]) + ' · ' + c.credits + ' นก. · แผ่น ' + esc(c.sheet) + '</small></td><td>' + (c.ref ? esc((c.ref.code ? c.ref.code + ' ' : '') + c.ref.name) + '<small class="cb-mut" style="display:block">' + c.ref.credits + ' นก.</small>' : '<span class="cb-mut">—</span>') + '</td><td><select class="sb-in" data-xact="' + esc(c.key) + '">' + o.map(function (x) { return '<option value="' + x[0] + '"' + ((ACT[c.key] || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></td></tr>';
        }).join('') + '</tbody></table></div>' : '') +
        (nNew ? '<details style="margin-top:8px"><summary class="cb-mut">ดูวิชาใหม่ ' + nNew + ' รายการ</summary><div class="tt-xnew">' + items.filter(function (c) { return c.st === 'new'; }).map(function (c) { return '<label class="tt-ck"><input type="checkbox" data-xnew="' + esc(c.key) + '"' + (ACT[c.key] === 'skip' ? '' : ' checked') + ' /> ' + esc((c.code ? c.code + ' ' : '') + c.name) + ' <small class="cb-mut">' + c.credits + ' นก. · ' + c.n + ' คาบ · ' + (c.grade ? 'ม.' + c.grade : 'ทุกระดับ') + ' · ' + (c.term ? 'ภาค ' + c.term : 'ทั้งสองภาค') + '</small></label>'; }).join('') + '</div></details>' : '') +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-ok' + (need || !add ? ' disabled' : '') + '>' + ic('fa-check') + ' เพิ่มเข้าคลัง (' + add + ')</button></div>' + (need ? '<p class="tt-bad" style="text-align:right;margin:6px 0 0;font-size:.84rem">เลือกวิชาที่ซ้ำ / ใกล้เคียงให้ครบก่อน</p>' : '') + '</div>';
      m._items = items;
    };
    pnt(); document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('change', function (e) {
      var t = e.target, v, box = m.querySelector('.modal-box'), sc = box ? box.scrollTop : 0;
      if ((v = t.getAttribute('data-xsh')) !== null) SH[+v].on = t.checked;
      else if (t.hasAttribute('data-xmode')) mode = t.value;
      else if ((v = t.getAttribute('data-xact')) !== null) ACT[v] = t.value;
      else if ((v = t.getAttribute('data-xnew')) !== null) { ACT[v] = t.checked ? '' : 'skip'; }
      else return;
      var op = !!m.querySelector('details[open]'); pnt(); if (op) { var dd = m.querySelector('details'); if (dd) dd.open = true; } var b2 = m.querySelector('.modal-box'); if (b2) b2.scrollTop = sc;
    });
    m.addEventListener('click', function (e) {
      if (e.target.closest('[data-x]')) { close(); return; }
      if (!e.target.closest('[data-ok]')) return;
      var n = 0, rn = 0;
      m._items.forEach(function (c) {
        var a = c.st === 'new' ? (ACT[c.key] === 'skip' ? 'skip' : 'add') : ACT[c.key];
        if (a === 'add') { var o = { id: uid(), code: c.code, name: c.name, grade: c.grade, term: c.term, n: c.n, credits: c.credits, group: c.group, fx: c.fx, active: c.active, note: '', plans: c.plans, sp: [], spAll: [] }; CAT.push(o); catDirty[o.id] = 1; n++; }
        else if (a === 'rename' && c.ref) { if (c.st === 'code') c.ref.name = c.name; else c.ref.code = c.code; catDirty[c.ref.id] = 1; rn++; }
      });
      close(); catF.q = ''; showCat(); showToast('เพิ่ม ' + n + ' วิชา' + (rn ? ' · แก้ ' + rn + ' วิชา' : '') + ' — ตรวจแล้วกด "บันทึก"');
    });
  }
  // 2.39.1: แผนการเรียนที่ใช้วิชานี้ + แบบการสอนห้องเรียนกับครูต่างชาติ (แยกส่วนผู้สอน)
  function catUseEdit(id) {
    var c = CAT.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var mk = function (a, d) { return (a && a.length > 1 ? a : d).map(function (x) { return { n: x.n, r: x.r }; }); };
    var half = Math.max(1, Math.floor(c.n / 2));
    var S = { all: { on: !!(c.spAll && c.spAll.length > 1), parts: mk(c.spAll, [{ n: c.n - half || 1, r: 't' }, { n: half, r: 'f' }]) }, star: { on: !!(c.sp && c.sp.length > 1), parts: mk(c.sp, [{ n: Math.max(1, c.n - 1), r: 'f' }, { n: 1, r: 't' }]) } };
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    var sec = function (k, title, desc) {
      var o = S[k], tot = o.parts.reduce(function (a, x) { return a + (+x.n || 0); }, 0);
      return '<label class="tt-ck" style="margin-top:14px"><input type="checkbox" data-spon="' + k + '"' + (o.on ? ' checked' : '') + ' /> <b>' + title + '</b></label><p class="cb-mut" style="margin:2px 0 6px;font-size:.84rem">' + desc + '</p>' +
        (o.on ? '<div class="tt-spe">' + o.parts.map(function (x, i) { return '<div class="tt-spr"><input type="number" class="sb-num" min="1" max="10" data-spn="' + k + '|' + i + '" value="' + x.n + '" /> คาบ · <select class="sb-in" data-spr="' + k + '|' + i + '"><option value="t"' + (x.r === 't' ? ' selected' : '') + '>ครูไทย</option><option value="f"' + (x.r === 'f' ? ' selected' : '') + '>ครูต่างชาติ</option></select>' + (o.parts.length > 2 ? '<button type="button" class="sb-x" data-spdel="' + k + '|' + i + '" aria-label="ลบส่วน">' + ic('fa-xmark') + '</button>' : '') + '</div>'; }).join('') +
          (o.parts.length < 4 ? '<button type="button" class="btn btn-ghost btn-sm" data-spadd="' + k + '">' + ic('fa-plus') + ' เพิ่มส่วน</button>' : '') + '<p class="' + (tot === +c.n ? 'cb-mut' : 'tt-bad') + '" style="margin:6px 0 0;font-size:.84rem">รวม ' + tot + ' / ' + c.n + ' คาบ</p></div>' : '');
    };
    var paint = function () {
      m.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-route') + ' ' + esc((c.code ? c.code + ' ' : '') + c.name) + '</h3><p class="cb-mut" style="margin-top:-4px">' + c.n + ' คาบ/สัปดาห์ · ' + c.credits + ' หน่วยกิต</p>' +
        '<b>ใช้กับแผนการเรียน</b><p class="cb-mut" style="margin:2px 0 6px;font-size:.84rem">ไม่ติ๊ก = ทุกห้อง · ติ๊ก = เฉพาะห้องของแผนที่เลือก (เช่น วิชาเพิ่มเติมดนตรี = แผนดนตรี)</p><div class="tt-ckl">' +
        (PLANS.length ? PLANS.map(function (p) { return '<label class="tt-ck"><input type="checkbox" data-up="' + esc(p.id) + '"' + ((c.plans || []).indexOf(p.id) !== -1 ? ' checked' : '') + ' /> ' + esc(p.name) + (p.foreign ? ' ★' : '') + '</label>'; }).join('') : '<span class="cb-mut">ยังไม่มีแผนการเรียน — เพิ่มที่ ตั้งค่า › ห้องเรียน</span>') + '</div>' +
        '<h4 class="tt-h4" style="margin:16px 0 0">แบบการสอน (แยกส่วนผู้สอน)</h4><p class="cb-mut" style="margin:2px 0 0;font-size:.84rem">ไม่ติ๊ก = ครู 1 คนสอนทั้ง ' + c.n + ' คาบ · ติ๊ก = ภาระงานสอนแยกเป็นส่วน ๆ ให้เลือกครูแต่ละส่วน · ห้องไหนครูขอสอนร่วมพร้อมกัน กด "รวมเป็นสอนร่วม" ที่แท็บภาระงานสอนได้</p>' +
        sec('all', 'ห้องปกติ (ทุกห้อง)', 'เช่น ภาษาอังกฤษสื่อสาร = 1 คาบครูไทย + 1 คาบครูต่างชาติ ทุกห้อง') +
        sec('star', 'ห้องแผน ★ (เรียนกับครูต่างชาติ)', 'เช่น วิชาพื้นฐานห้องพิเศษ = 2 คาบครูต่างชาติ + 1 คาบครูไทย · ไม่ติ๊ก = ห้อง ★ ใช้แบบเดียวกับห้องปกติ') +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-ok>' + ic('fa-check') + ' ใช้ค่านี้</button></div></div>';
    };
    paint(); document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    var ki = function (v) { var a = String(v).split('|'); return { k: a[0], i: +a[1] }; };
    m.addEventListener('change', function (e) { var t = e.target, v;
      if ((v = t.getAttribute('data-spon')) !== null) { S[v].on = t.checked; paint(); return; }
      if ((v = t.getAttribute('data-spn')) !== null) { v = ki(v); S[v.k].parts[v.i].n = Math.max(1, Math.min(10, +t.value || 1)); paint(); return; }
      if ((v = t.getAttribute('data-spr')) !== null) { v = ki(v); S[v.k].parts[v.i].r = t.value; } });
    m.addEventListener('click', function (e) {
      var t;
      if (e.target.closest('[data-x]')) { close(); return; }
      if ((t = e.target.closest('[data-spadd]'))) { S[t.getAttribute('data-spadd')].parts.push({ n: 1, r: 't' }); paint(); return; }
      if ((t = e.target.closest('[data-spdel]'))) { var v = ki(t.getAttribute('data-spdel')); S[v.k].parts.splice(v.i, 1); paint(); return; }
      if (!e.target.closest('[data-ok]')) return;
      var bad = ['all', 'star'].filter(function (k) { return S[k].on && S[k].parts.reduce(function (a, x) { return a + x.n; }, 0) !== +c.n; });
      if (bad.length) { showToast('รวมทุกส่วนต้องเท่ากับ ' + c.n + ' คาบ', true); return; }
      c.plans = Array.prototype.map.call(m.querySelectorAll('[data-up]:checked'), function (x) { return x.getAttribute('data-up'); });
      c.spAll = S.all.on ? S.all.parts.slice() : []; c.sp = S.star.on ? S.star.parts.slice() : [];
      catDirty[c.id] = 1; close(); showCat(); showToast('กดบันทึกเพื่อเก็บ');
    });
  }
  // เพิ่มจากคลังรายวิชาเข้าห้องที่เลือก (แท็บภาระงานสอน)
  async function pickFromCat() {
    if (!CAT) { try { await catLoad(); } catch (e) { showToast(e.message, true); return; } }
    var room = st.loadRoom, g = +((/^m(\d)_/.exec(room) || [])[1] || 0), have = {};
    D.courses.filter(function (c) { return c.room === room; }).forEach(function (c) { have[(c.code || '') + '|' + c.name] = 1; });
    var L = CAT.filter(function (c) { return c.active && (!c.grade || c.grade === g) && (!c.term || c.term === String(D.term)) && catPlanOk(c, room); });
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box modal-box-wide" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-book') + ' เพิ่มจากคลังรายวิชา — ' + esc(roomLbl(room)) + '</h3>' +
      (L.length ? '<p class="cb-mut">วิชาของ ม.' + g + ' ภาคเรียนที่ ' + esc(D.term) + ' ตามแผนของห้อง · วิชาที่มีในห้องนี้แล้วไม่ต้องเลือก</p><div class="tt-catpick">' + L.map(function (c) { var dup = have[(c.code || '') + '|' + c.name]; return '<label class="tt-catit' + (dup ? ' dup' : '') + '"><input type="checkbox" data-pk="' + esc(c.id) + '"' + (dup ? ' disabled' : ' checked') + ' /><span><b>' + esc((c.code ? c.code + ' ' : '') + c.name) + '</b><small>' + c.n + ' คาบ/สัปดาห์ · ' + c.credits + ' นก.' + (c.fx ? ' · กิจกรรม' : '') + (c.sp && c.sp.length > 1 && planOf(room) && planOf(room).foreign ? ' · ' + spTxt(c.sp) : '') + (dup ? ' · มีแล้ว' : '') + '</small></span></label>'; }).join('') + '</div>' +
        '<label class="tt-ck" style="margin-top:10px"><input type="checkbox" id="pkAll" /> เพิ่มให้ทุกห้องของ ม.' + g + ' ด้วย (ตามแผนของแต่ละห้อง · ห้องที่มีวิชานั้นแล้วข้าม)</label>' : '<p class="cb-mut">ยังไม่มีวิชาของ ม.' + g + ' ภาคเรียนที่ ' + esc(D.term) + ' ในคลัง — เพิ่มได้ที่แท็บคลังรายวิชา</p>') +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button>' + (L.length ? '<button type="button" class="btn btn-success" data-ok>' + ic('fa-plus') + ' เพิ่มวิชาที่เลือก</button>' : '') + '</div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', function (e) {
      if (e.target.closest('[data-x]')) { close(); return; }
      if (!e.target.closest('[data-ok]')) return;
      var ids = Array.prototype.map.call(m.querySelectorAll('[data-pk]:checked'), function (x) { return x.getAttribute('data-pk'); });
      var all = m.querySelector('#pkAll') && m.querySelector('#pkAll').checked, targets = all ? rooms().filter(function (r) { return r.indexOf('m' + g + '_') === 0; }) : [room], n = 0;
      targets.forEach(function (r) {
        var hv = {}; D.courses.filter(function (c) { return c.room === r; }).forEach(function (c) { hv[(c.code || '') + '|' + c.name] = 1; });
        ids.forEach(function (id) { var c = CAT.filter(function (x) { return x.id === id; })[0]; if (!c || hv[(c.code || '') + '|' + c.name] || (r !== room && !catPlanOk(c, r))) return; rows4Cat(c, r).forEach(function (o) { D.courses.push(o); }); n++; });
      });
      close(); if (n) { setDirty(true); showLoad(); showToast('เพิ่ม ' + n + ' วิชา — เลือกครูผู้สอนแล้วบันทึก'); } else showToast('ไม่มีวิชาที่เพิ่ม');
    });
  }
  function spTxt(sp) { return (sp || []).map(function (x) { return x.n + ' คาบ ' + (x.r === 'f' ? 'ครูต่างชาติ' : 'ครูไทย'); }).join(' + '); }
  // 2.39.1: ใส่วิชาตามแผนการเรียน (ห้องนี้ / ทั้งระดับ / ทุกห้อง) — วิชาในคลังของระดับชั้น + ภาคเรียน + แผนของห้อง · ห้องที่มีวิชานั้นแล้วข้าม
  async function fillByPlan() {
    if (!CAT) { try { await catLoad(); } catch (e) { showToast(e.message, true); return; } }
    try { await CUR.ensure(); } catch (e) { /* ยังไม่มีโครงสร้าง = ใช้คลัง */ }
    var AL = st.loadRoom === '*', room = AL ? rooms()[0] : st.loadRoom, g = room.split('_')[0];
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-route') + ' ใส่วิชาตามแผนการเรียน</h3><p class="cb-mut">ห้องที่มี<b>โครงสร้างหลักสูตร</b> (แผน + รุ่นของห้อง) = ใส่ตามโครงสร้างภาคเรียนที่ ' + esc(D.term) + ' (ใช้ข้อมูลวิชาจากคลังถ้ามี) · ห้องอื่น = วิชาในคลังตามระดับชั้น + ภาคเรียน + แผนของห้อง · วิชากิจกรรมใส่ตามคลัง · วิชาที่มีอยู่แล้วข้าม · ครูผู้สอนเลือกเองทีหลัง</p>' +
      '<div class="tt-newm">' + (AL ? '' : '<button type="button" class="tt-nmb" data-sc="room">' + ic('fa-door-open') + '<span><b>ห้องนี้ (' + esc(roomLbl(room)) + ')</b></span></button><button type="button" class="tt-nmb" data-sc="grade">' + ic('fa-layer-group') + '<span><b>ทุกห้องของ ม.' + g.slice(1) + '</b></span></button>') + '<button type="button" class="tt-nmb" data-sc="all">' + ic('fa-school') + '<span><b>ทุกห้อง (' + rooms().length + ' ห้อง)</b></span></button></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', function (e) {
      if (e.target.closest('[data-x]')) { close(); return; }
      var b = e.target.closest('[data-sc]'); if (!b) return; close();
      var sc = b.getAttribute('data-sc'), R = sc === 'room' ? [room] : sc === 'grade' ? rooms().filter(function (r) { return r.indexOf(g + '_') === 0; }) : rooms(), n = 0, nr = 0;
      var ns = 0;
      R.forEach(function (r) {
        var gr = +r.charAt(1), hv = {}, hc = {}, k0 = n; D.courses.filter(function (c) { return c.room === r; }).forEach(function (c) { hv[(c.code || '') + '|' + c.name] = 1; if (c.code) hc[String(c.code).replace(/\s+/g, '')] = 1; });
        var sx = CUR.rowsFor(r, D.year, D.term, rpInfo().map[r] || '');
        if (sx) { // 2.40.0: ตามโครงสร้างหลักสูตร — รหัสเดียวกันหลายรายการในคลัง (สอนแยก เช่น ดนตรี / นาฏศิลป์) ใส่ทุกรายการ
          ns++;
          sx.rows.forEach(function (row) {
            if (row.k === 'x' || !row.c || hc[row.c]) return;
            var L = CAT.filter(function (c) { return c.active && !c.fx && String(c.code || '').replace(/\s+/g, '') === row.c && (!c.grade || c.grade === gr) && catPlanOk(c, r); });
            if (!L.length) L = [{ id: '', code: row.c, name: row.n, n: Math.max(1, Math.round(CUR.per(row.h))), credits: row.cr, group: catGuessGroup(row.c, row.n), fx: '' }];
            L.forEach(function (c) { rows4Cat(c, r).forEach(function (o) { if (!o.cat) delete o.cat; D.courses.push(o); }); }); hc[row.c] = 1; n++;
          });
          CAT.filter(function (c) { return c.active && c.fx && (!c.grade || c.grade === gr) && (!c.term || c.term === String(D.term)) && catPlanOk(c, r) && !hv[(c.code || '') + '|' + c.name]; }).forEach(function (c) { rows4Cat(c, r).forEach(function (o) { D.courses.push(o); }); n++; });
        } else CAT.filter(function (c) { return c.active && (!c.grade || c.grade === gr) && (!c.term || c.term === String(D.term)) && catPlanOk(c, r) && !hv[(c.code || '') + '|' + c.name]; }).forEach(function (c) { rows4Cat(c, r).forEach(function (o) { D.courses.push(o); }); n++; });
        if (n > k0) nr++;
      });
      if (n) { setDirty(true); showLoad(); showToast('ใส่วิชาแล้ว ' + n + ' วิชา (' + nr + ' ห้อง' + (ns ? ' · ตามโครงสร้างหลักสูตร ' + ns + ' ห้อง' : '') + ') — เลือกครูผู้สอนต่อ'); } else showToast('ไม่มีวิชาที่ต้องเพิ่ม (มีครบแล้ว หรือคลังยังไม่มีวิชาของภาคเรียนนี้)');
    });
  }
  // อัปเดตจากคลัง: วิชาที่มาจากคลัง (c.cat) รับ รหัส / ชื่อ / หน่วยกิต / กลุ่มสาระ / ชนิดกิจกรรม / จำนวนคาบ (แถวที่ไม่แยกส่วน) ล่าสุด
  async function syncFromCat() {
    if (!CAT) { try { await catLoad(); } catch (e) { showToast(e.message, true); return; } }
    var by = {}, ch = [], nn = 0; CAT.forEach(function (c) { by[c.id] = c; });
    D.courses.forEach(function (c) { var k = c.cat && by[c.cat]; if (!k) return; var d = []; if (c.code !== k.code) d.push('รหัส'); if (c.name !== k.name) d.push('ชื่อ'); if (+c.cr !== +k.credits) d.push('หน่วยกิต'); if ((c.group || '') !== (k.group || '')) d.push('กลุ่มสาระ'); if ((c.fx || '') !== (k.fx || '')) d.push('ชนิด'); if (!c.part && +c.n !== +k.n) { d.push('จำนวนคาบ'); nn++; } if (d.length) ch.push({ c: c, k: k, d: d }); });
    if (!ch.length) { showToast('ตรงกับคลังรายวิชาแล้วทั้งหมด'); return; }
    if (!(await askConfirm('อัปเดต ' + ch.length + ' แถวตามคลังรายวิชา?<br><small>' + esc(ch.slice(0, 6).map(function (x) { return roomName(x.c.room) + ' ' + (x.k.code || x.k.name) + ' (' + x.d.join(', ') + ')'; }).join(' · ')) + (ch.length > 6 ? ' …' : '') + '</small>' + (nn ? '<br>จำนวนคาบเปลี่ยน ' + nn + ' แถว = ต้องจัดลงตารางใหม่' : ''), 'อัปเดตจากคลัง'))) return;
    ch.forEach(function (x) { var c = x.c, k = x.k; c.code = k.code; c.name = k.name; c.cr = k.credits; c.group = k.group || ''; if ((c.fx || '') !== (k.fx || '')) { c.fx = k.fx || ''; delete c.fxAt; FXV++; } if (!c.part && +c.n !== +k.n) { c.n = k.n; c.split.forEach(function (y, i) { delete D.lock[c.id + '#' + i]; }); c.split = defSplit(c.n); delete D.place[c.id]; } });
    setDirty(true); showLoad(); showToast('อัปเดตแล้ว ' + ch.length + ' แถว');
  }
  // ---------- 2.37.0: แท็บ ภาคเรียน (ตั้งค่าภาคเรียนของเว็บเช็คชื่อ — แก้ที่นี่ที่เดียว) ----------
  var TM = null, tmYear = '';
  var TM_ST = [['open', 'fa-wifi', 'เปิดใช้งาน', 'เช็คชื่อได้ปกติ'], ['maintenance', 'fa-screwdriver-wrench', 'ปิดปรับปรุงชั่วคราว', 'ดูได้ แต่เช็คชื่อไม่ได้'], ['not_opened', 'fa-power-off', 'ยังไม่เปิดใช้งาน', 'ผู้ใช้ทั่วไปเข้าไม่ได้'], ['locked', 'fa-box-archive', 'ล็อคข้อมูล', 'จบภาคแล้ว ดูย้อนหลังได้']];
  async function showTerm() {
    if (!TM) { body.innerHTML = '<div class="loading">กำลังโหลดตั้งค่าภาคเรียน...</div>'; try { TM = await apiCall('ttTermGet', {}); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; } }
    if (st.tab !== 'term') return;
    var T = TM, act = T.years.filter(function (y) { return y.status !== 'archived'; });
    if (!tmYear || !T.years.some(function (y) { return y.year === tmYear; })) tmYear = T.year;
    var stOf = function (t, y) { var v = (T.termLocks || {})[t + '_' + y]; return v === true ? 'locked' : (['open', 'not_opened', 'locked', 'maintenance'].indexOf(v) !== -1 ? v : 'open'); };
    var terms = []; for (var i = 1; i <= T.termCount; i++) terms.push(String(i));
    var h = '<div class="tm-note">' + ic('fa-circle-info') + ' ตั้งค่าที่นี่มีผลกับเว็บเช็คชื่อทันที · เว็บเช็คชื่อดูได้อย่างเดียว' + (T.hubManaged ? '' : ' (ตั้งครั้งแรกแล้วเว็บเช็คชื่อจะล็อคหน้านี้ไว้)') + ' · จัดเก็บ / ปลดล็อคปีการศึกษา ยังทำที่เว็บเช็คชื่อ</div>';
    if (T.localEdit) h += '<div class="tm-warn">' + ic('fa-triangle-exclamation') + ' ตอนนี้เปิดให้แก้ที่เว็บเช็คชื่อชั่วคราวอยู่ (ฉุกเฉิน) — แก้ได้ทั้ง 2 ที่' + (T.isSuper ? ' <button type="button" class="btn btn-sm btn-secondary" data-tm-local="0">' + ic('fa-lock') + ' ปิด — กลับมาตั้งที่นี่ที่เดียว</button>' : '') + '</div>';
    h += '<div class="sb-2col"><div>';
    // ภาคเรียนที่แสดง
    h += '<div class="card"><h3 style="margin-top:0">' + ic('fa-tower-broadcast ui-icon') + ' ภาคเรียนที่แสดงผล</h3><p class="cb-mut" style="margin-top:-4px">หน้าแรกเว็บเช็คชื่อแสดงภาคเรียนนี้ (ผู้ใช้ทั่วไปสลับเองไม่ได้)</p>' +
      '<div class="tm-row"><label>ภาคเรียนที่ <select id="tmT" class="sb-in">' + terms.map(function (t) { return '<option' + (t === T.term ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>' +
      '<label>ปีการศึกษา <select id="tmY" class="sb-in">' + act.map(function (y) { return '<option' + (y.year === T.year ? ' selected' : '') + '>' + esc(y.year) + '</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="btn btn-success btn-sm" data-tm-disp>' + ic('fa-floppy-disk') + ' บันทึก</button></div><p class="tm-cur">ตอนนี้: <b>ภาคเรียนที่ ' + esc(T.term) + '/' + esc(T.year) + '</b></p></div>';
    // จำนวนภาคเรียน
    h += '<div class="card"><h3 style="margin-top:0">' + ic('fa-layer-group ui-icon') + ' จำนวนภาคเรียนต่อปี</h3><div class="evk-seg tm-seg">' + [1, 2, 3].map(function (n) { return '<button type="button" data-tm-count="' + n + '" class="' + (T.termCount === n ? 'on' : '') + '">' + n + ' ภาคเรียน</button>'; }).join('') + '</div><p class="cb-mut" style="font-size:.84rem;margin-bottom:0">3 = มีภาคฤดูร้อน · กดแล้วบันทึกทันที</p></div>';
    // สถานะภาคเรียน
    h += '<div class="card"><h3 style="margin-top:0">' + ic('fa-toggle-on ui-icon') + ' สถานะภาคเรียน</h3><div class="tm-row"><label>ปีการศึกษา <select id="tmSY" class="sb-in">' + T.years.map(function (y) { return '<option' + (y.year === tmYear ? ' selected' : '') + '>' + esc(y.year) + '</option>'; }).join('') + '</select></label></div>' +
      terms.map(function (t) { var cur = stOf(t, tmYear); return '<div class="tm-st"><div class="tm-sth">ภาคเรียนที่ ' + t + '/' + esc(tmYear) + (t === T.term && tmYear === T.year ? ' <span class="sb-chip gr">กำลังแสดงผล</span>' : '') + '</div><div class="tm-opts">' + TM_ST.map(function (o) { return '<button type="button" class="tm-op ' + o[0] + (cur === o[0] ? ' on' : '') + '" data-tm-st="' + t + '|' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + ic(o[1]) + '<b>' + o[2] + '</b><small>' + o[3] + '</small></button>'; }).join('') + '</div></div>'; }).join('') + '</div>';
    h += '</div><div>';
    // ปีการศึกษา
    h += '<div class="card"><h3 style="margin-top:0">' + ic('fa-calendar-days ui-icon') + ' ปีการศึกษา</h3><div class="tm-years">' + T.years.slice().sort(function (a, b) { return b.year.localeCompare(a.year); }).map(function (y) {
      var arch = y.status === 'archived', canDel = !arch && y.year !== T.year && !y.subjects && !y.students;
      return '<div class="tm-yr' + (arch ? ' arch' : '') + '"><div class="tm-yn"><b>ปีการศึกษา ' + esc(y.year) + '</b>' + (y.year === T.year ? ' <span class="sb-chip gr">กำลังแสดงผล</span>' : '') + (arch ? ' <span class="sb-chip">' + ic('fa-lock') + ' จัดเก็บแล้ว</span>' : '') + (y.hidden ? ' <span class="sb-chip">' + ic('fa-eye-slash') + ' ซ่อนจากแอดมินทั่วไป</span>' : '') + '<small>วิชา ' + y.subjects + ' · นักเรียน ' + y.students + '</small></div><div class="tm-ya">' +
        (T.isSuper ? '<button type="button" class="btn btn-ghost btn-sm" data-tm-hide="' + esc(y.year) + '|' + (y.hidden ? 0 : 1) + '" title="' + (y.hidden ? 'แสดงให้แอดมินทั่วไปเห็น' : 'ซ่อนจากแอดมินทั่วไป') + '">' + ic(y.hidden ? 'fa-eye' : 'fa-eye-slash') + '</button>' : '') +
        (canDel ? '<button type="button" class="btn btn-ghost btn-sm tm-del" data-tm-del="' + esc(y.year) + '" title="ลบปีนี้ (เพิ่มผิด)">' + ic('fa-trash-can') + '</button>' : '') + '</div></div>';
    }).join('') + '</div><div class="tm-row" style="margin-top:12px"><input id="tmNewY" class="sb-in" maxlength="4" inputmode="numeric" placeholder="เช่น ' + (Number(T.year) + 1) + '" style="width:120px" /><button type="button" class="btn btn-success btn-sm" data-tm-add>' + ic('fa-plus') + ' เพิ่มปีการศึกษา</button></div><p class="cb-mut" style="font-size:.84rem;margin-bottom:0">จัดเก็บ (เก็บถาวร) / ปลดล็อคปี ทำที่เว็บเช็คชื่อ › ตั้งค่าภาคเรียน (ต้องสำรองข้อมูลการเช็คชื่อของปีนั้นออกมาเป็นไฟล์)</p></div>';
    if (T.isSuper && !T.localEdit && T.hubManaged) h += '<div class="card"><h3 style="margin-top:0">' + ic('fa-life-ring ui-icon') + ' กรณีเว็บส่งงานมีปัญหา</h3><p class="cb-mut" style="margin-top:-4px">เปิดให้แก้ตั้งค่าภาคเรียนที่เว็บเช็คชื่อชั่วคราวได้ (Super Admin ของเว็บเช็คชื่อเปิดเองที่นั่นได้ด้วย)</p><button type="button" class="btn btn-secondary btn-sm" data-tm-local="1">' + ic('fa-unlock') + ' เปิดให้แก้ที่เว็บเช็คชื่อชั่วคราว</button></div>';
    h += '</div></div>';
    body.innerHTML = h;
  }
  async function tmSave(change, label) {
    var r = await withProgress('กำลังบันทึกที่เว็บเช็คชื่อ', function () { return apiCall('ttTermSave', { change: change }); }, { successLabel: label || 'บันทึกแล้ว' });
    if (r.ok) { TM = r.data; showTerm(); }
  }
  body.addEventListener('click', async function (e) {
    if (st.tab !== 'term' || !TM) return;
    var t;
    if (e.target.closest('[data-tm-disp]')) { var tt = document.getElementById('tmT').value, yy = document.getElementById('tmY').value; if (tt === TM.term && yy === TM.year) { showToast('เป็นค่านี้อยู่แล้ว'); return; } if (!(await askConfirm('ตั้งภาคเรียนที่แสดงผลในเว็บเช็คชื่อเป็น <b>ภาคเรียนที่ ' + esc(tt) + '/' + esc(yy) + '</b>?', 'ภาคเรียนที่แสดงผล'))) return; tmSave({ term: tt, year: yy }, 'ตั้งภาคเรียนที่แสดงผลแล้ว'); return; }
    if ((t = e.target.closest('[data-tm-count]'))) { var n = +t.getAttribute('data-tm-count'); if (n === TM.termCount) return; if (!(await askConfirm('ตั้งจำนวนภาคเรียนเป็น <b>' + n + ' ภาคเรียน</b>?' + (Number(TM.term) > n ? '<br>ภาคเรียนที่แสดงผลจะกลับเป็นภาคเรียนที่ 1' : ''), 'จำนวนภาคเรียน'))) return; tmSave({ termCount: n }); return; }
    if ((t = e.target.closest('[data-tm-st]'))) { var a = t.getAttribute('data-tm-st').split('|'), o = TM_ST.filter(function (x) { return x[0] === a[1]; })[0]; if (t.classList.contains('on')) return; if (!(await askConfirm('ตั้งภาคเรียนที่ ' + a[0] + '/' + esc(tmYear) + ' เป็น <b>' + o[2] + '</b>?<br>' + o[3], 'สถานะภาคเรียน'))) return; tmSave({ status: { term: a[0], year: tmYear, status: a[1] } }, 'ตั้งสถานะแล้ว'); return; }
    if (e.target.closest('[data-tm-add]')) { var ny = document.getElementById('tmNewY').value.trim(); if (!/^\d{4}$/.test(ny)) { showToast('กรอกปีการศึกษาเป็นตัวเลข 4 หลัก', true); return; } tmSave({ addYear: ny }, 'เพิ่มปีการศึกษา ' + ny + ' แล้ว'); return; }
    if ((t = e.target.closest('[data-tm-del]'))) { var dy = t.getAttribute('data-tm-del'); if (!(await askConfirm('ลบปีการศึกษา <b>' + esc(dy) + '</b> ออกจากรายการ? (ใช้เมื่อเพิ่มผิด)', 'ลบปีการศึกษา'))) return; tmSave({ delYear: dy }, 'ลบแล้ว'); return; }
    if ((t = e.target.closest('[data-tm-hide]'))) { var hh = t.getAttribute('data-tm-hide').split('|'); tmSave({ hideYear: { year: hh[0], hidden: hh[1] === '1' } }); return; }
    if ((t = e.target.closest('[data-tm-local]'))) { var on = t.getAttribute('data-tm-local') === '1'; if (on && !(await askConfirm('เปิดให้แก้ตั้งค่าภาคเรียนที่เว็บเช็คชื่อชั่วคราว?<br>ใช้เฉพาะตอนเว็บส่งงานมีปัญหา — แก้เสร็จแล้วกลับมาปิดที่นี่', 'กรณีฉุกเฉิน'))) return; tmSave({ localEdit: on }); return; }
  });
  body.addEventListener('change', function (e) { if (st.tab === 'term' && e.target.id === 'tmSY') { tmYear = e.target.value; showTerm(); } });
  // ---------- แท็บ ประกาศใช้ ----------
  function bName(k) { if (!k) return ''; if (k.indexOf('x:') === 0) return k.slice(2); return PMAP[k] ? PMAP[k].name : (D.bnames[k] || tName(k)); } // 2.39.2: ชื่อตามบัญชีปัจจุบัน (เว็บเช็คชื่อชื่อเดียวกันแล้ว)
  function pubSubjects() {
    var S2 = build();
    return D.courses.map(function (c) {
      var sch = [];
      if (c.fx && c.fx !== 'hr' && c.fxAt && c.fxAt.length) c.fxAt.forEach(function (x) { sch.push({ day: x.d, period: x.p }); }); // 2.38.7: คาบกิจกรรมของห้องนี้ตามตารางเดิม
      else if (c.fx && c.fx !== 'hr') { var f = D.fixed.filter(function (z) { return z.k === c.fx; })[0]; if (f) sch.push({ day: f.d, period: f.p }); } // วิชากิจกรรม = ตามคาบพิเศษ
      else if (c.fx === 'hr') { var hd = {}; (D.place[c.id] || []).forEach(function (x) { if (x) hd[x.d] = 1; }); if (!Object.keys(hd).length) DAYS.filter(function (d) { return D.hr.allow.indexOf(d) === -1; }).slice(0, +c.n || 1).forEach(function (d) { hd[d] = 1; }); Object.keys(hd).forEach(function (d) { sch.push({ day: +d, period: D.hr.p }); }); }
      else (D.place[c.id] || []).forEach(function (x, i) { if (x) for (var k = 0; k < c.split[i]; k++) sch.push({ day: x.d, period: x.p + k }); }); return { id: c.src || '', code: c.code, name: c.name, roomId: c.room, teacher: bName(c.t[0]), teacher2: bName(c.t[1]), credits: c.cr === undefined ? '' : c.cr, schedules: sch, t2off: !c.fx && co2(c).length ? sch.filter(function (x) { return t2Busy(S2, c, x.day, x.period); }).map(function (x) { return x.day + '-' + x.period; }) : [] }; });
  }
  // 2.37.0: หน้าต่างยืนยันประกาศ (แสดงสรุปการเปลี่ยนแปลง)
  function pubConfirm(html) {
    return new Promise(function (res) {
      var m = document.createElement('div'); m.className = 'modal-backdrop'; m.id = 'ttPvModal';
      m.innerHTML = '<div class="modal-box modal-box-wide"><button type="button" class="modal-close-x" data-pv="0" aria-label="ปิด">✕</button><h3>' + ic('fa-paper-plane') + ' ตรวจสอบก่อนประกาศใช้</h3>' + html +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-pv="0">ยกเลิก</button><button type="button" class="btn btn-success" data-pv="1">' + ic('fa-paper-plane') + ' ประกาศใช้</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      m.addEventListener('click', function (e) { var b = e.target.closest('[data-pv]'); if (!b) return; hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(b.getAttribute('data-pv') === '1'); });
    });
  }
  // 2.37.0: สรุปการเปลี่ยนแปลง (จากเว็บเช็คชื่อ — ยังไม่บันทึก)
  function pubPreviewHtml(pv, term, year) {
    var li = function (x, extra) { return '<li><b>' + esc(roomName(x.room)) + '</b> ' + esc((x.code ? x.code + ' ' : '') + x.name) + (x.teacher ? ' <small>· ' + esc(x.teacher) + '</small>' : '') + (extra || '') + '</li>'; };
    // 2.48.4: แต่ละหัวข้อย่อ/ขยายได้ (ปิดไว้ก่อน) · ป็อปอัปขนาดคงที่ เลื่อนดูด้านใน
    var sec = function (cls, icn, title, arr, fn, n) { if (!arr || !arr.length) return ''; n = n || arr.length; var more = n > arr.length ? '<li class="cb-mut">และอีก ' + (n - arr.length) + ' รายการ</li>' : ''; return '<details class="tt-pv ' + cls + '"><summary class="tt-pvh">' + ic(icn) + ' ' + title + ' ' + n + '<i class="fa-solid fa-chevron-down tt-pvc"></i></summary><ul>' + arr.map(fn || function (x) { return li(x); }).join('') + more + '</ul></details>'; };
    var h = '<div class="tt-pvbox"><div class="tt-pvt">ประกาศตาราง <b>' + esc(META.name) + '</b> · ภาคเรียนที่ ' + esc(term) + '/' + esc(year) + '</div>';
    if (pv.mode !== 'dated') return h + '<p>ภาคเรียนนี้ยังไม่เริ่มเช็คชื่อ — ใช้ตารางนี้แทนตารางเดิมทั้งหมด (' + pv.total + ' รายวิชา)</p></div>';
    h += '<div class="tt-pvd">' + ic('fa-calendar-check') + ' เริ่มใช้ <b>' + esc(formatDateThai(pv.effDate)) + '</b> · ก่อนวันนั้นใช้ตารางเดิม</div>';
    h += '<div class="tt-pvn"><span>ย้ายคาบ ' + pv.moved + '</span><span>เปลี่ยนครู ' + pv.teacher + '</span><span>เพิ่ม ' + pv.added + '</span><span>ตัดออก ' + pv.ended + '</span><span>เหมือนเดิม ' + pv.same + '</span></div>';
    if (pv.atAfter) h += '<div class="tt-pvw">' + ic('fa-triangle-exclamation') + ' มีการเช็คชื่อตั้งแต่วันที่เริ่มใช้แล้ว ' + pv.atAfter + ' คาบ — คาบเหล่านั้นยังอยู่ แต่ถ้าตารางใหม่ไม่มีคาบนั้น จะไม่แสดงในตาราง</div>';
    var d = pv.diff || {};
    h += sec('mv', 'fa-arrows-up-down-left-right', 'ย้ายคาบ', d.moved, null, pv.moved) + sec('tc', 'fa-user-pen', 'เปลี่ยนครู', d.teacher, function (x) { return li(x, ' <small class="was">(เดิม ' + esc(x.was || '-') + ')</small>'); }, pv.teacher) + sec('ad', 'fa-plus', 'เพิ่มวิชา', d.added, null, pv.added) + sec('en', 'fa-flag-checkered', 'ตัดออก (ประวัติยังอยู่)', d.ended, null, pv.ended);
    return h + '</div>';
  }
  // 2.38.7: ช่องชนที่มีอยู่แล้วในตารางเดิม (ตอนดึงมา) และยังอยู่ที่เดิม = ไม่บล็อกการประกาศ · ชนใหม่ = บล็อก
  function placeKey(k) { var a = String(k).split('#'), x = (D.place[a[0]] || [])[+a[1]]; return x ? x.d + '|' + x.p : ''; }
  function confMark() { var e0 = evaluate(); D.conf0 = {}; e0.conflictList.forEach(function (k) { var pk = placeKey(k); if (pk) D.conf0[k] = pk; }); }
  function confSplit(ev) { var c0 = D.conf0 || {}, old = 0; ev.conflictList.forEach(function (k) { if (c0[k] && c0[k] === placeKey(k)) old++; }); return { old: old, fresh: ev.conflictList.length - old }; }
  // 2.40.1: สรุปตรวจกับโครงสร้างหลักสูตรก่อนประกาศ (ไม่บล็อกการประกาศ)
  var PUB_ST = 0;
  function pubStructLi() {
    if (!CUR.list().length) { if (!PUB_ST) { PUB_ST = 1; CUR.ensure().then(function () { if (st.tab === 'pub' && st.top === 'mk' && CUR.list().length) showPub(); }).catch(function () { /* ข้าม */ }); } return ''; }
    var g = 0, b = 0, n = 0; rooms().forEach(function (r) { var k = structCheck(r); if (!k) n++; else if (!k.miss.length && !k.extra.length && !k.diff.length) g++; else b++; });
    return '<li class="' + (b ? 'wt' : 'ok') + '">' + ic(b ? 'fa-circle-info' : 'fa-check') + ' โครงสร้างหลักสูตร: ตรง ' + g + ' ห้อง' + (b ? ' · ไม่ตรง ' + b + ' ห้อง' : '') + (n ? ' · ไม่มีโครงสร้าง ' + n + ' ห้อง' : '') + (b ? ' (ไม่บล็อกการประกาศ)' : '') + ' <button type="button" class="btn btn-ghost btn-sm" data-tt-sckall>ดูรายห้อง</button></li>';
  }
  function showPub() {
    var ev = evaluate(), cf = confSplit(ev), ok = !ev.unplaced && !cf.fresh, canPub = B.canPub || B.isSuper;
    var h = '<div class="sb-2col"><div class="card"><h3 style="margin-top:0">' + ic('fa-paper-plane ui-icon') + ' ประกาศใช้ตารางนี้</h3>' +
      '<div class="tt-pubterm">' + (META ? '<b>' + vName(dOf(META.id) || META) + '</b> · ' : '') + (D.year ? 'ภาคเรียนที่ <b>' + esc(D.term + '/' + D.year) + '</b> <small class="cb-mut">(ตามฉบับ — เปลี่ยนไม่ได้)</small>' : '<label>ภาคเรียนที่ <select id="ttT" class="sb-in">' + ['1', '2', '3'].map(function (t) { return '<option' + (D.term === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label><label>ปีการศึกษา <input id="ttY" class="sb-num" style="width:90px" value="' + esc(D.year) + '" maxlength="4" /></label>') + '</div>' +
      (META && META.publishedAt ? pubInfoHtml() : ('<ul class="tt-chk"><li class="' + (ev.unplaced ? 'no' : 'ok') + '">' + ic(ev.unplaced ? 'fa-xmark' : 'fa-check') + ' ลงครบทุกคาบ' + (ev.unplaced ? ' (ยังขาด ' + ev.unplaced + ')' : '') + '</li><li class="' + (cf.fresh ? 'no' : 'ok') + '">' + ic(cf.fresh ? 'fa-xmark' : 'fa-check') + ' ไม่มีช่องชนใหม่' + (cf.fresh ? ' (' + cf.fresh + ')' : '') + '</li>' + pubStructLi() + (cf.old ? '<li class="wt">' + ic('fa-circle-info') + ' ช่องชนเดิม ' + cf.old + ' จุด (มีอยู่แล้วในตารางที่ใช้อยู่ — ไม่บล็อกการประกาศ)</li>' : '') + '<li class="' + (B.enabled ? 'ok' : 'no') + '">' + ic(B.enabled ? 'fa-check' : 'fa-xmark') + ' เปิดระบบจัดตารางเรียนแล้ว</li></ul>' +
      // 2.37.0: เปลี่ยนตารางกลางภาคเรียน — เลือกวันที่เริ่มใช้ (ก่อนวันนั้นใช้ตารางเดิม · ประวัติเช็คชื่อต่อเนื่อง)
      '<div class="tt-eff"><label for="ttEff"><b>วันที่เริ่มใช้ตารางนี้</b></label><input type="date" id="ttEff" class="sb-in" min="' + esc(todayYmd()) + '" />' +
        '<small>ภาคเรียนที่เช็คชื่อแล้ว ต้องเลือกวันที่เริ่มใช้ — ก่อนวันนั้นใช้ตารางเดิม · วิชาเดิมประวัติเช็คชื่อต่อเนื่อง · วิชาที่ตัดออกยังดูประวัติได้ · ภาคเรียนที่ยังไม่เริ่มเช็คชื่อ เว้นว่างได้ (แทนตารางเดิมทั้งหมด)</small></div>' +
      '<p class="cb-mut" style="font-size:.86rem">ประกาศ = ส่งตารางทุกห้องให้เว็บเช็คชื่อ · กดแล้วจะสรุปให้ดูก่อนว่าเปลี่ยนอะไรบ้าง · ประกาศแล้วยกเลิกได้ก่อนเริ่มใช้ (ตั้งค่าระบบ เปิด/ปิด อยู่ที่ ตั้งค่า › ระบบ)</p>' +
      '<label class="tt-ck" style="margin-bottom:12px"><input type="checkbox" id="ttRc" /> อัปเดตจำนวนห้องในเว็บเช็คชื่อเป็น ' + rooms().length + ' ห้องด้วย (มีผลทันทีทุกภาคเรียน — ติ๊กเมื่อจำนวนห้องเปลี่ยนจริง)</label><br>' +
      '<button type="button" class="btn btn-success" data-tt-pub' + (ok && B.enabled && canPub ? '' : ' disabled') + '>' + ic('fa-paper-plane') + ' ประกาศใช้</button>' + (!canPub ? '<p class="cb-mut" style="font-size:.84rem">ประกาศใช้ได้เฉพาะผู้ดูแลระบบสูงสุด และผู้ดูแลการจัดตารางที่มีสิทธิ์จัดการ</p>' : '') + (META && META.publishedAt ? '<p class="cb-mut">ประกาศล่าสุด ' + esc(formatDateTimeThai(META.publishedAt)) + '</p>' : ''))) +
      '<h3>' + ic('fa-file-export ui-icon') + ' ส่งออก / พิมพ์</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-secondary btn-sm" data-tt-print="room">' + ic('fa-door-open') + ' ตารางเรียนทุกห้อง</button><button type="button" class="btn btn-secondary btn-sm" data-tt-print="teacher">' + ic('fa-chalkboard-user') + ' ตารางสอนครูทุกคน</button></div></div>';
    h += '</div>';
    body.innerHTML = h;
  }
  // 2.39.0: ฉบับที่ประกาศแล้ว — ข้อมูลการประกาศ + ยกเลิก / นำกลับมาใช้ / แก้ต่อ
  function pubInfoHtml() {
    var d = dOf(META.id) || META, s0 = verState(d), cp = B.canPub || B.isSuper;
    return '<div class="tt-pinfo ' + s0 + '">' + ic(VS[s0][0]) + ' <div><b>ประกาศแล้ว' + (VS[s0][1] ? ' · ' + VS[s0][1] : '') + '</b><small>' + (d.effDate ? 'เริ่มใช้ ' + esc(formatDateThai(d.effDate)) + ' · ก่อนวันนั้นใช้ตารางเดิม' : 'แทนตารางเดิมทั้งหมด (ภาคเรียนยังไม่เริ่มเช็คชื่อตอนประกาศ)') + ' · ประกาศเมื่อ ' + esc(formatDateTimeThai(d.publishedAt)) + '</small></div></div>' +
      '<p class="cb-mut" style="font-size:.86rem">ฉบับที่ประกาศแล้วดูได้อย่างเดียว (เก็บเป็นประวัติ) · จะแก้ตาราง กด "แก้ต่อเป็นฉบับใหม่" แล้วประกาศฉบับใหม่พร้อมวันที่เริ่มใช้</p>' +
      '<div class="tt-pact">' + (cp && canCancel(d) ? '<button type="button" class="btn btn-ghost tt-danger" data-tt-unpub>' + ic('fa-rotate-left') + ' ยกเลิกการประกาศ</button>' : '') + (s0 === 'old' ? '<button type="button" class="btn btn-secondary" data-tt-copy="back">' + ic('fa-clock-rotate-left') + ' นำฉบับนี้กลับมาใช้</button>' : '') + '<button type="button" class="btn btn-primary" data-tt-copy="next">' + ic('fa-pen-to-square') + ' แก้ต่อเป็นฉบับใหม่</button></div>' +
      (cp && canCancel(d) ? '<p class="cb-mut" style="font-size:.82rem">ยกเลิกการประกาศ = เว็บเช็คชื่อกลับเป็นตารางก่อนประกาศทันที (ทำได้เมื่อยังไม่มีการเช็คชื่อด้วยตารางนี้) · ฉบับนี้กลับเป็นฉบับร่าง แก้แล้วประกาศใหม่ได้</p>' : s0 === 'old' ? '<p class="cb-mut" style="font-size:.82rem">นำฉบับนี้กลับมาใช้ = สร้างฉบับใหม่ที่เหมือนฉบับนี้ แล้วประกาศพร้อมวันที่เริ่มใช้ · ข้อมูลเช็คชื่อที่บันทึกไปแล้วไม่หาย</p>' : '');
  }
  // 2.39.0: คลังปีเก่า — จัดเก็บ (ฉบับของปีนั้นดูได้อย่างเดียว · ยังใช้เป็นต้นทาง "เตรียมภาคเรียนใหม่" ได้)
  function archModal() {
    var yrs = {}; B.drafts.forEach(function (d) { if (d.year) yrs[d.year] = 1; }); ARCH.forEach(function (y) { yrs[y] = 1; });
    var ct = curT(), Y = Object.keys(yrs).sort().reverse();
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    var paint = function () {
      m.innerHTML = '<div class="modal-box modal-box-wide" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-box-archive') + ' คลังปีเก่า</h3><p class="cb-mut">จัดเก็บ = ฉบับตารางของปีนั้นดูได้อย่างเดียว ไม่แสดงในแถบด้านบน · ยังเลือกเป็นต้นทาง "เตรียมภาคเรียนใหม่" ได้ · ข้อมูลเช็คชื่อของปีนั้นจัดเก็บที่เว็บเช็คชื่อ (ต้องสำรองไฟล์ก่อน)</p>' +
        (Y.length ? Y.map(function (y) {
          var a0 = isArch(y), cur = ct && ct.year === y, L = B.drafts.filter(function (d) { return d.year === y; }).sort(function (p, q) { return tIdx(q.term, q.year) - tIdx(p.term, p.year) || (q.ver || 0) - (p.ver || 0); });
          return '<div class="tt-ay' + (a0 ? ' arch' : '') + '"><div class="tt-ayh"><b>ปีการศึกษา ' + esc(y) + '</b>' + (cur ? '<span class="sb-chip gr">' + ic('fa-lock') + ' กำลังใช้อยู่ — จัดเก็บไม่ได้</span>' : a0 ? '<span class="sb-chip">' + ic('fa-box-archive') + ' จัดเก็บแล้ว</span>' : '') + '<span class="sb-sp"></span>' + (cur ? '' : '<button type="button" class="btn btn-sm ' + (a0 ? 'btn-ghost' : 'btn-secondary') + '" data-arch="' + esc(y) + '|' + (a0 ? 0 : 1) + '">' + ic(a0 ? 'fa-box-open' : 'fa-box-archive') + ' ' + (a0 ? 'เอาออกจากคลัง' : 'จัดเก็บ') + '</button>') + '</div>' +
            (L.length ? '<div class="tt-ayv">' + L.map(function (d) { var s0 = verState(d); return '<button type="button" class="tt-ver ' + s0 + '" data-aopen="' + esc(d.id) + '">' + ic(VS[s0][0]) + ' ' + esc(d.term + '/' + d.year) + ' ' + vName(d) + ' <small>· ' + vSub(d) + '</small></button>'; }).join('') + '</div>' : '<p class="cb-mut" style="margin:4px 0 0">ไม่มีฉบับตาราง</p>') + '</div>';
        }).join('') : '<p class="cb-mut">ยังไม่มีปีการศึกษา</p>') + '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ปิด</button></div></div>';
    };
    paint(); document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', async function (e) {
      var t;
      if (e.target.closest('[data-x]')) { close(); return; }
      if ((t = e.target.closest('[data-aopen]'))) { close(); if (dirty) await autoSave(); openDraft(t.getAttribute('data-aopen')); return; }
      if ((t = e.target.closest('[data-arch]'))) {
        var a = t.getAttribute('data-arch').split('|'), on = a[1] === '1';
        if (on && !(await askConfirm('จัดเก็บตารางเรียนปีการศึกษา <b>' + esc(a[0]) + '</b>?<br>ฉบับของปีนี้จะดูได้อย่างเดียว (เอาออกจากคลังได้ภายหลัง)', 'จัดเก็บ'))) return;
        var r = await withProgress(on ? 'กำลังจัดเก็บ' : 'กำลังเอาออกจากคลัง', function () { return apiCall('ttArchive', { year: a[0], on: on }); }, { successLabel: on ? 'จัดเก็บแล้ว' : 'เอาออกจากคลังแล้ว' });
        if (!r.ok) return; ARCH = r.data.archived || []; paint();
        if (META && (META.year || (D && D.year)) === a[0]) { RO = !!META.publishedAt || isArch(a[0]); show(); } else paintDraftBar();
      }
    });
  }
  async function cfgSave(p) {
    var r = await withProgress('กำลังบันทึก', function () { return apiCall('ttCfgSave', p); }, { successLabel: 'บันทึกแล้ว' });
    if (r.ok) { B.enabled = r.data.enabled; B.managers = r.data.managers; offEl.innerHTML = B.enabled ? '' : '<div class="sb-off">' + ic('fa-eye-slash') + ' ระบบจัดตารางเรียนปิดอยู่ — เห็นเฉพาะผู้ดูแลระบบ · ทำฉบับร่างได้ทุกอย่าง · ยังประกาศใช้ (ส่งไปเว็บเช็คชื่อ) ไม่ได้</div>'; show(); }
  }
  // ---------- พิมพ์ ----------
  // 2.48.4: ข้อมูลสำหรับหน้าต่างส่งออก (assets/ttexport.js) — ตารางเรียนรายห้อง / ตารางสอนรายครู ตามฉบับที่เปิดอยู่
  function exportModel(kind, ADV) {
    ADV = ADV || {}; // 2.48.8: ครูที่ปรึกษา { roomId: [key ครู] } จากเว็บเช็คชื่อ (ใช้ใส่คาบโฮมรูมในตารางสอน)
    var S = build(), short = function (n) { return String(n || '').replace(/^(นาย|นางสาว|นาง|ว่าที่ร้อยตรี|ว่าที่ ร\.ต\.|ดร\.)\s*/, ''); };
    var CG = { 'ท': 'ภาษาไทย', 'ค': 'คณิตศาสตร์', 'ว': 'วิทยาศาสตร์และเทคโนโลยี', 'ส': 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'พ': 'สุขศึกษาและพลศึกษา', 'ศ': 'ศิลปะ', 'ง': 'การงานอาชีพ', 'อ': 'ภาษาต่างประเทศ', 'จ': 'ภาษาต่างประเทศ', 'ญ': 'ภาษาต่างประเทศ', 'ก': 'ภาษาต่างประเทศ', 'ฝ': 'ภาษาต่างประเทศ' };
    var grp = function (c) { var m = /^([ก-ฮ])\d/.exec(String(c.code || '').trim()); return (m && CG[m[1]]) || cGroup(c); }; // รหัสวิชาบอกกลุ่มสาระ (มาตรฐานหลักสูตร) — ไม่มีรหัส = ตามกลุ่มสาระของครู
    var first = function (n) { return short(n).split(' ')[0]; };
    // 2.48.6: ใส่ "ครู" นำหน้า (ตัดนาย/นาง/นางสาว ฯลฯ ออกก่อน) · ชื่อภาษาอังกฤษ (T.Lizzy) คงเดิม
    var kru = function (n) { var x = short(String(n || '').replace(/\s*\(ไม่มีบัญชี\)$/, '')).trim(); return !x || /^[A-Za-z]/.test(x) || /^ครู/.test(x) ? x : 'ครู' + x; };
    var kru1 = function (n) { var x = kru(n); return /^ครู/.test(x) ? x.split(' ')[0] : x.split(' ')[0]; };
    var coverAt = function (cells, d, p) { return cells.some(function (x) { return x.d === d && p >= x.p && p < x.p + x.len; }); };
    var actName = function (room, d, p) {
      if (room) { var fc = D.courses.filter(function (c) { return c.fx && c.fx !== 'hr' && c.room === room && (c.fxAt || []).some(function (x) { return x.d === d && x.p === p; }); })[0]; if (fc) return fc.name; }
      var f = fixedAt(d, p); if (f && !(room && fxOwn(room, f.k))) return f.n;
      if (room && hrAt(d, p)) return 'โฮมรูม';
      return '';
    };
    var acts = function (cells, room) { var n = 0; DAYS.forEach(function (d) { PER.forEach(function (p) { if (coverAt(cells, d, p)) return; var a = actName(room, d, p); if (a) { cells.push({ d: d, p: p, len: 1, act: 1, name: a }); n++; } }); }); return n; };
    var sumOut = function (o) { return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)) || a.name.localeCompare(b.name, 'th'); }); };
    var HRD = {}; // วันที่มีคาบโฮมรูมของแต่ละห้อง (ตามตารางเรียนของห้อง)
    var R = rooms().map(function (r) {
      var cells = [], sum = {}, nT = 0;
      regular().forEach(function (c) {
        if (c.room !== r) return;
        (D.place[c.id] || []).forEach(function (x, i) {
          if (!x || i >= c.split.length) return; var len = c.split[i], off = co2(c).length && t2Busy(S, c, x.d, x.p);
          var T0 = off ? [c.t[0]] : c.t;
          cells.push({ d: x.d, p: x.p, len: len, code: c.code || '', name: c.name, who: T0.map(function (k) { return kru1(tName(k)); }).join(' + '), whoShort: T0.map(function (k) { return kru1(tName(k)); }).join(' + '), group: grp(c) });
          nT += len; var k = (c.code || '') + '|' + c.name; (sum[k] = sum[k] || { code: c.code || '', name: c.name, who: c.t.map(function (q) { return kru(tName(q)); }).join(' + '), n: 0 }).n += len;
        });
      });
      var nA = acts(cells, r), pl = planOf(r);
      HRD[r] = cells.filter(function (x) { return x.act && x.p === D.hr.p && x.name === 'โฮมรูม'; }).map(function (x) { return x.d; });
      return { id: r, name: roomName(r), short: roomName(r), title2: 'ชั้นมัธยมศึกษาปีที่ ' + roomName(r).replace('ม.', ''), sub: pl ? 'แผนการเรียน ' + pl.name : '', cells: cells, sum: sumOut(sum), tot: 'เรียน ' + nT + ' คาบ' + (nA ? ' · กิจกรรม ' + nA + ' คาบ' : '') };
    });
    var TL = teachersAll().filter(function (t) { return regular().some(function (c) { return c.t.indexOf(t.k) !== -1; }); }).map(function (t) {
      var cells = [], sum = {}, nT = 0;
      regular().forEach(function (c) {
        var main = ct(c).indexOf(t.k) !== -1, sec = co2(c).indexOf(t.k) !== -1; if (!main && !sec) return;
        (D.place[c.id] || []).forEach(function (x, i) {
          if (!x || i >= c.split.length) return; if (!main && t2Busy(S, c, x.d, x.p)) return; // ครูร่วมไม่ว่างคาบนั้น = ไม่แสดงในตารางของครูร่วม
          var len = c.split[i];
          cells.push({ d: x.d, p: x.p, len: len, code: c.code || '', name: c.name, who: roomName(c.room), whoShort: roomName(c.room).replace('ม.', ''), group: grp(c) });
          nT += len; var k = (c.code || '') + '|' + c.name, o = sum[k] = sum[k] || { code: c.code || '', name: c.name, rooms: [], n: 0 }; o.n += len; if (o.rooms.indexOf(roomName(c.room)) === -1) o.rooms.push(roomName(c.room));
        });
      });
      // 2.48.8: คาบโฮมรูมของห้องที่เป็นครูที่ปรึกษา — คาบนั้นมีวิชาสอนอยู่แล้ว = วิชาขึ้นแทน
      var advR = Object.keys(ADV).filter(function (r) { return Array.isArray(ADV[r]) && ADV[r].indexOf(t.k) !== -1 && HRD[r]; }).sort(), nH = 0;
      advR.forEach(function (r) { HRD[r].forEach(function (d) { if (cells.some(function (x) { return x.d === d && D.hr.p >= x.p && D.hr.p < x.p + x.len; })) return; cells.push({ d: d, p: D.hr.p, len: 1, hr: 1, name: 'โฮมรูม', who: roomName(r), whoShort: roomName(r).replace('ม.', '') }); nH++; }); });
      var nA = acts(cells, ''), g = t.g || tGroup(t.k);
      var sm = sumOut(sum).map(function (o) { o.rooms.sort(function (a, b) { return a.localeCompare(b, 'th', { numeric: true }); }); return { code: o.code, name: o.name, who: o.rooms.join(' · '), n: o.n }; });
      var tn = String(t.n || '').replace(/\s*\(ไม่มีบัญชี\)$/, '');
      return { id: t.k, name: tn, short: kru(tn), title2: kru(tn), sub: [g ? 'กลุ่มสาระการเรียนรู้' + g.replace(/^กลุ่มสาระการเรียนรู้/, '') : '', advR.length ? 'ครูที่ปรึกษา ' + advR.map(roomName).join(', ') : ''].filter(Boolean).join(' · '), cells: cells, sum: sm, tot: 'สอน ' + nT + ' คาบ' + (nH ? ' · โฮมรูม ' + nH + ' คาบ' : '') + (nA ? ' · กิจกรรม ' + nA + ' คาบ' : '') };
    });
    var dd = META ? (dOf(META.id) || META) : null, effIn = document.getElementById('ttEff');
    var noAdv = rooms().filter(function (r) { return !(ADV[r] || []).length; }).map(roomName);
    return { noAdv: ADV.__ok ? noAdv : null, term: D.term, year: D.year, school: 'โรงเรียนบุ่งคล้านคร', effDate: (dd && dd.effDate) || (effIn && effIn.value) || '', kind: kind, rooms: R, teachers: TL,
      colors: B.colors || { preset: 'pastel', groups: {} }, canColor: !!(B.isAdm || B.canPub || B.isSuper),
      saveColors: function (c) { apiCall('ttColorSave', { colors: c }).then(function (r) { if (r && r.colors) B.colors = r.colors; }).catch(function (e) { showToast(e.message || 'บันทึกสีไม่สำเร็จ', true); }); } };
  }
  // 2.48.8: ครูที่ปรึกษาแต่ละห้อง (คาบโฮมรูมในตารางของเว็บเช็คชื่อ) → { roomId: [key ครูในฉบับนี้] } · ภาคเรียนตรงกับฉบับก่อน
  var ADV_C = {};
  async function advisorsMap() {
    var ck = D.term + '/' + D.year; if (ADV_C[ck]) return ADV_C[ck];
    var r = await apiCall('ttViewSched', {}); if (r && (String(r.term) !== String(D.term) || String(r.year) !== String(D.year)) && r.next) { try { var r2 = await apiCall('ttViewSched', { next: true }); if (r2 && String(r2.term) === String(D.term) && String(r2.year) === String(D.year)) r = r2; } catch (e) { /* ใช้ภาคปัจจุบัน */ } }
    var byName = {}; (r.teachers || []).forEach(function (x) { if (x.hubId) byName[x.name] = x.hubId; });
    var keyOf = function (n) { n = String(n || '').trim(); if (byName[n] && PMAP[byName[n]]) return byName[n]; var hit = teachersAll().filter(function (t) { return t.n === n || t.n.replace(/\s*\(ไม่มีบัญชี\)$/, '') === n; })[0]; return hit ? hit.k : ''; };
    var out = { __ok: 1 };
    (r.rooms || []).forEach(function (room) { var s = {}; (room.slots || []).forEach(function (x) { if (x.system === 'homeroom') (x.teachers || []).forEach(function (n) { var k = keyOf(n); if (k) s[k] = 1; }); }); if (Object.keys(s).length) out[room.roomId] = Object.keys(s); });
    ADV_C[ck] = out; return out;
  }
  function printAll(kind) {
    var S = build(), pages = [];
    var list = kind === 'room' ? rooms().map(function (r) { return { title: 'ตารางเรียน ' + roomName(r), key: function (d, p) { return S.R[r + '|' + d + '|' + p]; }, sub: function (c) { return c.t.map(tName).join(' + '); } }; })
      : teachersAll().filter(function (t) { return regular().some(function (c) { return rt(c).indexOf(t.k) !== -1; }); }).map(function (t) { return { title: 'ตารางสอน ' + t.n, key: function (d, p) { return S.T[t.k + '|' + d + '|' + p]; }, sub: function (c) { return roomName(c.room); } }; });
    list.forEach(function (L) {
      var h = '<h2>' + esc(L.title) + '</h2><p>ภาคเรียนที่ ' + esc(D.term + '/' + D.year) + '</p><table><thead><tr><th></th>' + PER.map(function (p) { return '<th>' + p + '<br><small>' + TIMES[p] + '</small></th>'; }).join('') + '</tr></thead><tbody>';
      DAYS.forEach(function (d) { h += '<tr><th>' + DN[d] + '</th>' + PER.map(function (p) { var k = (L.key(d, p) || [])[0], f = fixedAt(d, p); if (k) { var c = courseOf(k.split('#')[0]); return '<td><b>' + esc(c.code || '') + '</b><br>' + esc(c.name) + '<br><small>' + esc(L.sub(c)) + '</small></td>'; } return '<td class="g">' + (f ? esc(f.n) : hrAt(d, p) ? 'โฮมรูม' : '') + '</td>'; }).join('') + '</tr>'; });
      pages.push(h + '</tbody></table>');
    });
    var html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><title>' + (kind === 'room' ? 'ตารางเรียน' : 'ตารางสอน') + '</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Sarabun,"Noto Sans Thai",sans-serif;color:#111}section{page-break-after:always}h2{margin:0 0 2px}p{margin:0 0 8px;color:#555}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #999;padding:4px;font-size:12px;text-align:center;vertical-align:middle;height:58px}thead th{height:auto;background:#f1f5f9}td.g{background:#f3f4f6;color:#666}small{color:#555}</style></head><body>' + pages.map(function (p) { return '<section>' + p + '</section>'; }).join('') + '</body></html>'; // 2.34.3: สั่งพิมพ์จากหน้าหลัก (CSP ไม่อนุญาตสคริปต์ในเอกสาร)
    var u = URL.createObjectURL(new Blob([html], { type: 'text/html' })), w = window.open(u, '_blank'); if (!w) { showToast('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาตป็อปอัปแล้วลองใหม่', true); return; }
    var tries = 0; (function wait() { var ok = false; try { ok = w.location.href === u && w.document.readyState === 'complete'; } catch (e) { ok = false; } if (ok) setTimeout(function () { w.print(); }, 300); else if (++tries < 100 && !w.closed) setTimeout(wait, 100); })();
  }

  // ---------- เหตุการณ์ ----------
  document.addEventListener('click', async function (e) {
    var t;
    if (Date.now() - SUPPRESS < 350) { e.preventDefault(); return; } // หลังลากวาง
    if ((t = e.target.closest('[data-tt-new]'))) { newDraft(t.getAttribute('data-tt-new')); return; }
    if ((t = e.target.closest('[data-tt-open]'))) { var oid = t.getAttribute('data-tt-open'); if (META && oid === META.id) return; if (dirty && !(await autoSave()) && !(await askConfirm('ฉบับนี้ยังไม่ได้บันทึก — เปิดฉบับอื่นเลยไหม?', 'เปิดฉบับอื่น'))) return; dirty = false; openDraft(oid); return; }
    if (e.target.closest('[data-tt-arch]')) { archModal(); return; }
    if ((t = e.target.closest('[data-tt-copy]')) && META && D) { if (!(B.canPub || B.isSuper) && t.getAttribute('data-tt-copy') === 'back') { showToast('ไม่มีสิทธิ์ประกาศใช้', true); return; } copyAsNew(t.getAttribute('data-tt-copy')); return; }
    if (e.target.closest('[data-tt-unpub]') && META) {
      var ud = dOf(META.id) || META;
      if (!(await askConfirm('ยกเลิกการประกาศ <b>' + vName(ud) + '</b> ภาคเรียนที่ ' + esc(ud.term + '/' + ud.year) + '?<br>เว็บเช็คชื่อกลับเป็นตารางก่อนประกาศทันที · ฉบับนี้กลับเป็นฉบับร่าง (แก้แล้วประกาศใหม่ได้)', 'ยกเลิกการประกาศ'))) return;
      var ru = await withProgress('กำลังคืนตารางเดิมที่เว็บเช็คชื่อ', function () { return apiCall('ttUnpublish', { id: META.id }); }, { successLabel: 'ยกเลิกการประกาศแล้ว' });
      if (ru.ok) { B.drafts = ru.data.drafts; openDraft(META.id); }
      return;
    }
    if (e.target.closest('[data-tt-newmenu]')) {
      var ct0 = curT(), lp = ct0 ? termPubs(ct0.term, ct0.year)[0] : null;
      var m = document.createElement('div'); m.className = 'modal-backdrop'; m.hidden = true;
      m.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-plus') + ' ฉบับใหม่</h3><div class="tt-newm">' +
        '<button type="button" class="tt-nmb" data-k="cur">' + ic('fa-pen-to-square') + '<span><b>แก้ตารางภาคเรียนที่ใช้อยู่' + (ct0 ? ' (' + esc(ct0.term + '/' + ct0.year) + ')' : '') + '</b><small>' + (lp ? 'คัดลอกจาก' + vName(lp) + ' (ประกาศล่าสุด) — แก้เฉพาะที่เปลี่ยน เช่น ครูใหม่ แล้วประกาศพร้อมวันที่เริ่มใช้' : 'ครั้งแรก: ดึงตารางที่ใช้อยู่จากเว็บเช็คชื่อ — แก้เฉพาะที่เปลี่ยน แล้วประกาศพร้อมวันที่เริ่มใช้') + '</small></span></button>' +
        '<button type="button" class="tt-nmb" data-k="next">' + ic('fa-forward') + '<span><b>เตรียมภาคเรียนใหม่</b><small>ดึงวิชา + ครูจากภาคเรียนที่เลือก (เช่น ภาคเดียวกันปีก่อน) · เริ่มจากตารางว่าง · เทียบตารางเก่าได้</small></span></button>' +
        '<button type="button" class="tt-nml" data-k="blank">' + ic('fa-plus') + ' ฉบับว่าง (เริ่มจากศูนย์)</button></div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      m.addEventListener('click', function (ev2) { var k = ev2.target.closest('[data-k]'); if (ev2.target.closest('[data-x]') || k) { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); } if (k) newDraft(k.getAttribute('data-k')); });
      return;
    }
    if (e.target.closest('[data-tt-save]')) { if (META && !RO && dirty) await quickSave(); else await saveDraft(false); return; }
    if (e.target.closest('[data-tt-qsave]')) { quickSave(); return; }
    if (e.target.closest('[data-tt-dup]')) { var nm = await askText('', 'ทำสำเนาฉบับร่าง', { value: (META ? META.name : 'ฉบับร่าง') + ' (สำเนา)', placeholder: 'ชื่อฉบับร่างใหม่', okText: 'ทำสำเนา', maxLength: 80, required: true }); if (nm && nm.trim()) { await saveDraft(true, nm.trim(), 'สำเนาจาก' + vName(dOf(META.id) || META)); paintDraftBar(); } return; }
    if (e.target.closest('[data-tt-ren]')) { var nn = await askText('', 'เปลี่ยนชื่อฉบับร่าง', { value: META.name, placeholder: 'ชื่อฉบับร่าง', okText: 'บันทึก', maxLength: 80, required: true }); if (nn && nn.trim()) { META.name = nn.trim(); await saveDraft(false); } return; }
    if (e.target.closest('[data-tt-del]')) {
      if (META.publishedAt) { showToast('ฉบับที่ประกาศแล้วลบไม่ได้', true); return; }
      if (!(await askConfirm('ลบ' + vName(dOf(META.id) || META) + ' (ฉบับร่าง) <b>' + esc(META.name) + '</b> — ลบแล้วกู้คืนไม่ได้', 'ลบฉบับร่าง'))) return;
      var rd = await withProgress('กำลังลบ', function () { return apiCall('ttDel', { id: META.id }); }, { successLabel: 'ลบแล้ว' });
      if (rd.ok) { B.drafts = rd.data.drafts; META = null; D = null; dirty = false; RO = false; var nx0 = pickStart(); if (nx0) openDraft(nx0.id); else { paintDraftBar(); renderEmpty(); } }
      return;
    }
    if ((t = e.target.closest('[data-tt-tab]'))) { if (dirty) autoSave(); st.tab = t.getAttribute('data-tt-tab'); st.sel = null; show(); return; }
    if ((t = e.target.closest('[data-tt-sub]'))) { if (dirty) autoSave(); st.sub = t.getAttribute('data-tt-sub'); show(); return; }
    if (!D && !isSub('tch')) return;
    // 2.39.0: ฉบับที่ประกาศแล้ว / ปีที่จัดเก็บ = ดูอย่างเดียว
    if (RO && body.contains(e.target) && st.tab !== 'cat' && st.tab !== 'term' && !isSub('sys') && !isSub('tch') && !e.target.closest('.ro-ok')) {
      var roBad = !e.target.closest('[data-lgrp],[data-tt-sckall]') && e.target.closest('[data-tt-addcat],[data-tt-addc],[data-tt-rmc],[data-tt-addx],[data-tt-rmx],[data-tt-copyroom],[data-tt-addb],[data-tt-rmb],[data-tt-auto],[data-tt-lock],[data-tt-unplace],[data-tt-pub],[data-blk],[data-blkdef],[data-blkapply],[data-tt-co],[data-tt-clear],[data-tt-unclear]') || (st.tab === 'grid' && st.sel && e.target.closest('[data-cell]') && !e.target.closest('[data-seg="' + st.sel + '"]'));
      if (roBad) { showToast('ฉบับนี้ดูได้อย่างเดียว — กด "แก้ต่อเป็นฉบับใหม่" ถ้าจะแก้', true); return; }
    }
    if ((t = e.target.closest('[data-tt-cmp]'))) { st.cmp = !st.cmp; try { localStorage.setItem('ttCmp', st.cmp ? '1' : '0'); } catch (x) { /* ไม่มีที่เก็บ */ } showGrid(); return; }
    if (st.tab === 'load') {
      if ((t = e.target.closest('[data-blk]'))) {
        var br = t.closest('tr[data-c]'), bc = br && courseOf(br.getAttribute('data-c')); if (!bc) return;
        var arr = t.getAttribute('data-blk').split(',').map(Number), tg = [bc];
        if (st.blkAll) { var gp = bc.room.split('_')[0] + '_'; D.courses.forEach(function (o) { if (o !== bc && o.room.indexOf(gp) === 0 && o.code === bc.code && o.name === bc.name && +o.n === +bc.n && !o.fx) tg.push(o); }); }
        tg.forEach(function (o) { if (blkSame(o.split, arr)) return; o.split.forEach(function (x, i) { delete D.lock[o.id + '#' + i]; }); o.split = arr.slice(); delete D.place[o.id]; });
        setDirty(true); showLoad(); if (tg.length > 1) showToast('เปลี่ยนรูปแบบบล็อก ' + tg.length + ' ห้อง — จัดลงตารางใหม่ที่แท็บจัดตาราง'); return;
      }
      if ((t = e.target.closest('[data-lgrp]'))) { st.lgrp = t.getAttribute('data-lgrp'); showLoad(); return; }
      if (e.target.closest('[data-tt-sckall]')) { structAll(); return; }
      if (e.target.closest('[data-tt-addcat]')) { pickFromCat(); return; }
      if (e.target.closest('[data-tt-byplan]')) { fillByPlan(); return; }
      if ((t = e.target.closest('[data-tt-co]'))) { var ca = t.getAttribute('data-tt-co').split('|'), cc = courseOf(ca[1]); if (!cc) return; if (ca[0] === 'merge') coMerge(cc); else coSplit(cc); return; }
      if (e.target.closest('[data-tt-catsync]')) { syncFromCat(); return; }
      if (e.target.closest('[data-tt-addc]')) { D.courses.push({ id: uid(), room: st.loadRoom, code: '', name: 'วิชาใหม่', n: 1, split: [1], t: [], comp: '', calc: false, group: '', fx: '' }); setDirty(true); showLoad(); return; }
      if ((t = e.target.closest('[data-tt-rmc]'))) { var id = t.getAttribute('data-tt-rmc'); D.courses = D.courses.filter(function (c) { return c.id !== id; }); delete D.place[id]; setDirty(true); showLoad(); return; }
      if (e.target.closest('[data-tt-addx]')) { var xn = document.getElementById('ttXn').value.trim(); if (xn && D.extra.indexOf(xn) === -1) { D.extra.push(xn); setDirty(true); showLoad(); } return; }
      if ((t = e.target.closest('[data-tt-rmx]'))) { var x = t.getAttribute('data-tt-rmx'); if (D.courses.some(function (c) { return c.t.indexOf('x:' + x) !== -1; })) { showToast('ยังมีวิชาที่ใช้ชื่อนี้อยู่ — เปลี่ยนครูในแถววิชาก่อน', true); return; } D.extra = D.extra.filter(function (n) { return n !== x; }); setDirty(true); showLoad(); return; }
      if (e.target.closest('[data-tt-copyroom]')) {
        var g = st.loadRoom.split('_')[0], others = rooms().filter(function (r) { return r !== st.loadRoom && r.indexOf(g + '_') === 0; }), src = D.courses.filter(function (c) { return c.room === st.loadRoom; });
        if (!others.length || !src.length) { showToast('ไม่มีห้องอื่นในระดับนี้ หรือห้องนี้ยังไม่มีวิชา', true); return; }
        if (!(await askConfirm('คัดลอกวิชาของ ' + roomName(st.loadRoom) + ' (' + src.length + ' วิชา) ไปแทนที่วิชาของ ' + others.map(roomName).join(', ') + '<br>ครูผู้สอนคัดลอกไปด้วย — แก้ทีหลังได้', 'คัดลอกวิชา'))) return;
        D.courses = D.courses.filter(function (c) { if (others.indexOf(c.room) !== -1) { delete D.place[c.id]; return false; } return true; });
        others.forEach(function (r) { src.forEach(function (c) { var n = clone(c); n.id = uid(); n.room = r; delete n.src; D.courses.push(n); }); });
        setDirty(true); showLoad(); return;
      }
    }
    if (isSub('tch') && !tcBusy) { // 2.39.2
      var tcR = null;
      if (e.target.closest('[data-tc-sync]')) { tcR = await withProgress('กำลังส่งรายชื่อครูไปเว็บเช็คชื่อ', function () { return apiCall('ttTeachSync', {}); }, { successLabel: 'ส่งแล้ว' }); }
      else if (e.target.closest('[data-tc-save]')) { var ids = Array.prototype.map.call(body.querySelectorAll('[data-tc-on]:checked'), function (x) { return x.getAttribute('data-tc-on'); }); tcR = await withProgress('กำลังบันทึก + ส่งรายชื่อครู', function () { return apiCall('ttTeachSave', { teachIds: ids }); }, { successLabel: 'บันทึกแล้ว' }); }
      else if ((t = e.target.closest('[data-tc-act]'))) { var ta = t.getAttribute('data-tc-act').split('|'), tn = t.getAttribute('data-tc-name'); if (ta[1] === '1' && !(await askConfirm('ตั้ง <b>' + esc(tn) + '</b> เป็นย้ายออก?<br>ไม่ขึ้นในรายการเลือกครูของเว็บเช็คชื่อ · ประวัติยังอยู่ · กู้คืนได้', 'ย้ายออก'))) return; tcR = await withProgress(ta[1] === '1' ? 'กำลังตั้งย้ายออก' : 'กำลังกู้คืน', function () { return apiCall('ttTeachActive', { id: ta[0], on: ta[1] === '1', name: tn }); }, { successLabel: ta[1] === '1' ? 'ย้ายออกแล้ว' : 'กู้คืนแล้ว' }); }
      if (tcR) { if (tcR.ok) { TC = tcR.data; var sy = tcR.data.sync; if (sy && sy.ok && (sy.added || sy.renamed || sy.updated || sy.linked || sy.inactive)) showToast('เว็บเช็คชื่อ: เพิ่ม ' + (sy.added || 0) + ' · เปลี่ยนชื่อ ' + (sy.renamed || 0) + ' · ปรับกลุ่มสาระ ' + (sy.updated || 0) + ' · เชื่อมใหม่ ' + (sy.linked || 0) + ' · ย้ายออก ' + (sy.inactive || 0)); showTch(); } return; }
    }
    if (isSub('rooms') && e.target.closest('[data-rplan-save]')) { var r2 = rpInfo(); var rs = await withProgress('กำลังบันทึกแผนการเรียนของห้อง', function () { return apiCall('ttRoomPlansSave', { year: r2.y, map: r2.map }); }, { successLabel: 'บันทึกแล้ว' }); if (rs.ok) { RPL = rs.data.roomPlans || {}; B.roomPlans = RPL; RPE = null; showRooms(); } return; }
    if (isSub('rooms')) { // 2.39.1: รายการแผนการเรียน (ส่วนกลาง)
      if (e.target.closest('[data-plan-add]')) { var pn = document.getElementById('planNew').value.trim(); if (!pn) { showToast('ใส่ชื่อแผน', true); return; } if (PLANS.some(function (p) { return p.name === pn; })) { showToast('มีชื่อนี้แล้ว', true); return; } plansSave(PLANS.concat([{ id: uid(), name: pn, foreign: document.getElementById('planNewF').checked }])); return; }
      if ((t = e.target.closest('[data-plan-del]'))) { var pid = t.getAttribute('data-plan-del'), pp = planObj(pid); if (!(await askConfirm('ลบแผน <b>' + esc(pp ? pp.name : '') + '</b>?<br>ห้องที่ใช้แผนนี้จะกลับเป็น "ปกติ" · วิชาในคลังที่ผูกแผนนี้จะไม่ผูกแล้ว', 'ลบแผนการเรียน'))) return; plansSave(PLANS.filter(function (p) { return p.id !== pid; })); return; }
    }
    if (isSub('rule')) {
      if ((t = e.target.closest('[data-blkdef]'))) { var bd = t.getAttribute('data-blkdef').split('|'); D.rules.blk = Object.assign({}, D.rules.blk || {}); D.rules.blk[bd[0]] = bd[1].split(',').map(Number); setDirty(true); showRule(); return; }
      if ((t = e.target.closest('[data-blkapply]'))) {
        var bn = +t.getAttribute('data-blkapply'), ba = defSplit(bn), bl0 = D.courses.filter(function (c) { return !c.fx && +c.n === bn && !blkSame(c.split, ba); });
        if (!bl0.length) { showToast('วิชา ' + bn + ' คาบ/สัปดาห์ ใช้รูปแบบ ' + ba.join('+') + ' อยู่แล้วทั้งหมด'); return; }
        if (!(await askConfirm('เปลี่ยนวิชา ' + bn + ' คาบ/สัปดาห์ ' + bl0.length + ' แถว เป็นรูปแบบ <b>' + ba.join('+') + '</b>?<br>วิชาที่เปลี่ยนจะถูกเอาออกจากตาราง (จัดใหม่ด้วย "จัดที่เหลือ")', 'รูปแบบบล็อก'))) return;
        bl0.forEach(function (c) { c.split.forEach(function (x, i) { delete D.lock[c.id + '#' + i]; }); c.split = ba.slice(); delete D.place[c.id]; });
        setDirty(true); showRule(); showToast('เปลี่ยนแล้ว ' + bl0.length + ' แถว'); return;
      }
      if (e.target.closest('[data-tt-addb]')) {
        var who = document.getElementById('bWho').value, ty = document.getElementById('bType').value, d = +document.getElementById('bDay').value, note = document.getElementById('bNote').value.trim();
        if (!who) { showToast('เลือกครูหรือกลุ่มสาระก่อน', true); return; }
        var b = { who: who, note: note };
        if (ty === 'pm1') b.pm = 1; else { b.d = d; b.ps = ty === 'pm' ? [5, 6, 7, 8] : ty === 'am' ? [1, 2, 3, 4] : ty === 'day' ? PER.slice() : String(document.getElementById('bPs').value).split(/[,\s]+/).map(Number).filter(function (x) { return x >= 1 && x <= 8; }); if (!b.ps.length) { showToast('ระบุคาบ เช่น 7,8', true); return; } }
        D.blocks.push(b); if (b.pm) delete D.pmDay[who]; setDirty(true); showRule(); return;
      }
      if ((t = e.target.closest('[data-tt-rmb]'))) { var rb = D.blocks.splice(+t.getAttribute('data-tt-rmb'), 1)[0]; if (rb && rb.pm) delete D.pmDay[rb.who]; setDirty(true); showRule(); return; }
    }
    if (st.tab === 'grid') {
      if ((t = e.target.closest('[data-tt-view]'))) { st.view = t.getAttribute('data-tt-view'); st.sel = null; showGrid(); return; }
      if ((t = e.target.closest('[data-tt-auto]'))) {
        var mode = t.getAttribute('data-tt-auto');
        if (mode === 'all' && !(await askConfirm('จัดอัตโนมัติทั้งโรงเรียน — คาบที่ไม่ได้ล็อกจะถูกจัดใหม่ทั้งหมด<br>(ยังไม่บันทึกจนกว่าจะกด "บันทึก" · ไม่พอใจกดเปิดฉบับร่างเดิมใหม่ได้)', 'จัดอัตโนมัติ'))) return;
        var before = evaluate();
        var r = await withProgress('กำลังจัดตาราง (ไม่เกิน 5 วินาที)', function () { return new Promise(function (res) { setTimeout(function () { res(solve(mode)); }, 60); }); }, { successLabel: 'จัดแล้ว' });
        st.sel = null; setDirty(true); showGrid();
        var after = evaluate(); showToast('จัดแล้ว · ยังไม่ลง ' + after.unplaced + ' คาบ · คะแนน ' + before.score + ' → ' + after.score); void r;
        return;
      }
      if (e.target.closest('[data-tt-clear]')) { clearPlace(); return; }
      if (e.target.closest('[data-tt-unclear]') && UNDO_PL && UNDO_PL.id === META.id) { D.place = UNDO_PL.place; D.lock = UNDO_PL.lock; UNDO_PL = null; st.sel = null; setDirty(true); showGrid(); showToast('คืนตารางที่จัดไว้แล้ว'); return; }
      if (e.target.closest('[data-tt-desel]')) { st.sel = null; showGrid(); return; }
      if ((t = e.target.closest('[data-tt-goto]'))) { var gk = t.getAttribute('data-tt-goto'), gc = courseOf(gk.split('#')[0]); if (gc) { st.view = 'room'; st.room = gc.room; st.sel = gk; showGrid(); var gm = body.querySelector('.tt-gmain'); if (gm) gm.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
      if (e.target.closest('[data-tt-lock]')) { if (D.lock[st.sel]) delete D.lock[st.sel]; else D.lock[st.sel] = 1; setDirty(true); showGrid(); return; }
      if (e.target.closest('[data-tt-unplace]')) { var aa = st.sel.split('#'); D.place[aa[0]][+aa[1]] = null; delete D.lock[st.sel]; st.sel = null; setDirty(true); showGrid(); return; }
      var cell = e.target.closest('[data-cell]'), seg = e.target.closest('[data-seg]');
      if ((t = e.target.closest('[data-ovseg]'))) { var ok2 = t.getAttribute('data-ovseg'), inCell = cell && segAtCell(build(), +cell.getAttribute('data-cell').split('|')[0], +cell.getAttribute('data-cell').split('|')[1]); if (!st.sel || (inCell && inCell.indexOf(st.sel) !== -1)) { st.sel = st.sel === ok2 ? null : ok2; showGrid(); return; } }
      if (st.sel && cell) { var cp = cell.getAttribute('data-cell').split('|'), sk = cell.getAttribute('data-seg'); if (sk === st.sel) { st.sel = null; showGrid(); return; } if (D.lock[st.sel]) { showToast('คาบนี้ล็อกไว้ — ปลดล็อกก่อนย้าย', true); return; } moveSel(+cp[0], +cp[1]); return; }
      if (seg) { st.sel = seg.getAttribute('data-seg'); showGrid(); return; }
    }
    if (st.tab === 'pub') {
      if ((t = e.target.closest('[data-tt-print]'))) { var pk = t.getAttribute('data-tt-print'); if (!window.TTX) { printAll(pk); return; } t.disabled = true; var adv = await advisorsMap().catch(function () { return {}; }); t.disabled = false; window.TTX.open(exportModel(pk, adv)); return; }
      if (e.target.closest('[data-tt-sckall]')) { structAll(); return; }
      if ((t = e.target.closest('[data-tt-rmm]'))) { var mid = t.getAttribute('data-tt-rmm'); cfgSave({ managers: B.managers.filter(function (m) { return m.id !== mid; }) }); return; }
      if (e.target.closest('[data-tt-pub]')) {
        if (dirty && !(await saveDraft(false))) return;
        var term = D.year ? D.term : document.getElementById('ttT').value, year = D.year ? D.year : document.getElementById('ttY').value.trim();
        if (!/^\d{4}$/.test(year)) { showToast('ปีการศึกษาไม่ถูกต้อง', true); return; }
        var rc = document.getElementById('ttRc').checked, eff = document.getElementById('ttEff').value;
        if (eff && eff < todayYmd()) { showToast('วันที่เริ่มใช้ต้องเป็นวันนี้หรือหลังจากนี้', true); return; }
        var payload = { id: META.id, term: term, year: year, subjects: pubSubjects(), roomCounts: rc ? D.grades : null, effDate: eff };
        var pv; // 2.37.0: สรุปการเปลี่ยนแปลงก่อนประกาศ
        try { var pb = e.target.closest('[data-tt-pub]'); pb.disabled = true; try { pv = (await apiCall('ttPublish', Object.assign({ dry: true }, payload))).preview; } finally { pb.disabled = false; } }
        catch (err) { showToast(err.message, true); if (/วันที่เริ่มใช้/.test(err.message)) { var ef = document.getElementById('ttEff'); if (ef) { ef.focus(); ef.classList.add('tt-need'); } } return; }
        if (!(await pubConfirm(pubPreviewHtml(pv, term, year)))) return;
        var rp = await withProgress('กำลังส่งตารางให้เว็บเช็คชื่อ', function () { return apiCall('ttPublish', payload); }, { successLabel: pv.mode === 'dated' ? 'ประกาศแล้ว — เริ่มใช้ ' + formatDateThai(pv.effDate) : 'ประกาศใช้แล้ว' });
        if (rp.ok) { B.drafts = rp.data.drafts; dirty = false; openDraft(META.id); } // 2.39.0: โหลดใหม่ (รหัสวิชาที่เว็บเช็คชื่อ · ดูอย่างเดียว)
      }
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'ttBlkAll') { st.blkAll = t.checked; return; }
    if (t.id === 'ttCatLock') { var lk = t.checked; askConfirm(lk ? 'ล็อกคลังรายวิชา — ซ่อนปุ่ม "ลบทั้งหมด" (แก้ / ลบทีละวิชาได้ตามปกติ)' : 'ปลดล็อกคลังรายวิชา — ปุ่ม "ลบทั้งหมด" กลับมา', lk ? 'ล็อกคลังรายวิชา' : 'ปลดล็อก').then(async function (ok) { if (!ok) { t.checked = !lk; return; } var r = await withProgress('กำลังบันทึก', function () { return apiCall('ttCatLock', { on: lk }); }, { successLabel: lk ? 'ล็อกแล้ว' : 'ปลดล็อกแล้ว' }); if (r.ok) { CATLOCK = r.data.catLock; B.catLock = CATLOCK; } else t.checked = !lk; }); return; }
    if (t.matches('[data-vis2]')) { var vk = t.getAttribute('data-vis2'), von = t.checked, vo = {}; vo[vk] = von; withProgress(von ? 'กำลังเปิดให้ครูดู' : 'กำลังปิด', function () { return apiCall('ttViewCfg', vo); }, { successLabel: von ? 'เปิดให้ครูดูแล้ว' : 'ปิดแล้ว' }).then(function (r) { if (r.ok) { B.viewStruct = r.data.viewStruct; B.viewTT = r.data.viewTT; if (VW) { VW.viewStruct = B.viewStruct; VW.viewTT = B.viewTT; } } else t.checked = !von; }); return; }
    if (t.id === 'ttOn') { var on0 = t.checked; askConfirm(on0 ? 'เปิดระบบจัดตารางเรียน — ผู้ดูแลที่ตั้งไว้ใช้หน้านี้ได้ และประกาศใช้ตารางได้' : 'ปิดระบบจัดตารางเรียน — เหลือเฉพาะผู้ดูแลระบบ', on0 ? 'เปิดระบบ' : 'ปิดระบบ').then(function (ok) { if (ok) cfgSave({ enabled: on0 }); else t.checked = !on0; }); return; }
    if (t.matches('[data-plan-n]') || t.matches('[data-plan-f]')) { var id0 = t.getAttribute('data-plan-n') || t.getAttribute('data-plan-f'); plansSave(PLANS.map(function (p) { if (p.id !== id0) return p; var q = Object.assign({}, p); if (t.matches('[data-plan-n]')) q.name = t.value.trim() || p.name; else q.foreign = t.checked; return q; })); return; }
    if (t.id === 'ttPick') { var id = t.value; if (dirty) { askConfirm('ฉบับร่างนี้ยังไม่ได้บันทึก — เปิดฉบับอื่นเลยไหม?', 'เปิดฉบับร่าง').then(function (ok) { if (ok) { dirty = false; openDraft(id); } else t.value = META.id; }); } else openDraft(id); return; }
    if (!D) return;
    if (RO && body.contains(t) && st.tab !== 'cat' && st.tab !== 'term' && !isSub('sys') && !t.closest('.ro-ok') && ['ttLoadRoom', 'ttRoom', 'ttTeach', 'ttComp', 'bType', 'ttLSort'].indexOf(t.id) === -1) { showToast('ฉบับนี้ดูได้อย่างเดียว', true); show(); return; }
    if (t.matches('[data-grade]')) { D.grades[t.getAttribute('data-grade')] = Math.max(0, Math.min(20, +t.value || 0)); setDirty(true); showRooms(); return; }
    if (t.matches('[data-rplan]')) { var ri = rpInfo(); if (!ri.y) { showToast('ฉบับนี้ยังไม่มีปีการศึกษา', true); return; } RPE = Object.assign({}, ri.map); RPE_Y = ri.y; if (t.value) RPE[t.getAttribute('data-rplan')] = t.value; else delete RPE[t.getAttribute('data-rplan')]; showRooms(); return; }
    if (t.id === 'ttCompOn') { D.rules.compOn = t.checked; setDirty(true); showComp(); return; }
    if (t.matches('[data-fx-d]') || t.matches('[data-fx-p]')) { // 2.38.7: ย้ายคาบพิเศษ = ทุกห้องย้ายตาม (ล้างคาบเฉพาะห้องจากตารางเดิม)
      var fi = +(t.getAttribute('data-fx-d') || t.getAttribute('data-fx-p')), fk = D.fixed[fi].k;
      if (t.matches('[data-fx-d]')) D.fixed[fi].d = +t.value; else D.fixed[fi].p = +t.value;
      D.courses.forEach(function (c) { if (c.fx === fk) delete c.fxAt; }); FXV++; setDirty(true); return;
    }
    if (t.matches('[data-fx-h]')) { D.fixed[+t.getAttribute('data-fx-h')].hard = t.checked; setDirty(true); return; }
    if (t.matches('[data-hr-allow]')) { var d = +t.getAttribute('data-hr-allow'); D.hr.allow = D.hr.allow.filter(function (x) { return x !== d; }); if (t.checked) D.hr.allow.push(d); setDirty(true); return; }
    if (t.matches('[data-tt-dummy]')) { var dk = 'x:' + t.getAttribute('data-tt-dummy'); D.dummy = (D.dummy || []).filter(function (x) { return x !== dk; }); if (t.checked) D.dummy.push(dk); setDirty(true); showLoad(); return; }
    if (t.matches('[data-light]')) { var k = t.getAttribute('data-light'); D.light = D.light.filter(function (x) { return x !== k; }); if (t.checked) D.light.push(k); setDirty(true); return; }
    if (t.id === 'ttLoadRoom') { st.loadRoom = t.value; showLoad(); return; }
    if (t.id === 'ttLSort' || t.id === 'catSort') { SORT = t.value; try { localStorage.setItem('ttSort', SORT); } catch (x) { /* ข้าม */ } if (t.id === 'ttLSort') showLoad(); return; }
    if (t.closest('.tt-load')) { onLoadInput(t); return; }
    if (t.matches('[data-rule]')) { var rk = t.getAttribute('data-rule'); D.rules[rk] = t.type === 'checkbox' ? t.checked : Math.max(0, +t.value || 0); setDirty(true); return; }
    if (t.id === 'ttCompN') { D.comp.n = Math.max(1, Math.min(3, +t.value || 1)); setDirty(true); showComp(); return; }
    if (t.matches('[data-comp-home]')) { D.comp.home[t.getAttribute('data-comp-home')] = t.value; setDirty(true); return; }
    if (t.id === 'bType') { document.getElementById('bPs').hidden = t.value !== 'p'; document.getElementById('bDay').hidden = t.value === 'pm1'; return; }
    if (t.id === 'ttRoom') { st.room = t.value; st.sel = null; showGrid(); return; }
    if (t.id === 'ttTeach') { st.teacher = t.value; st.sel = null; showGrid(); return; }
    if (t.id === 'ttComp') { st.comp = t.value; st.sel = null; showGrid(); return; }
    if (t.id === 'ttT') { D.term = t.value; setDirty(true); return; }
    if (t.id === 'ttY') { D.year = t.value.trim(); setDirty(true); return; }
    if (t.id === 'ttAddM' && t.value) { cfgSave({ managers: B.managers.concat([{ id: t.value, manage: true, view: true }]) }); return; }
  });
  // 2.39.0: ลากบล็อกวางลงตาราง (เมาส์ / ปากกา) · ลากกลับไปรายการ "ยังไม่ได้ลง" = เอาออก · นิ้ว = แตะแล้วแตะเหมือนเดิม
  var DG = null;
  body.addEventListener('pointerdown', function (e) {
    if (st.tab !== 'grid' || !D || RO || e.button !== 0 || e.pointerType === 'touch') return;
    var sg = e.target.closest('[data-seg]'); if (!sg) return;
    var k = sg.getAttribute('data-seg'); if (D.lock[k]) return;
    DG = { k: k, x: e.clientX, y: e.clientY, on: false, el: null, over: null };
  });
  function dgOver(x, y) { var el = document.elementFromPoint(x, y); if (!el) return null; return el.closest('.tt-grid [data-cell]') || el.closest('.tt-pool'); }
  document.addEventListener('pointermove', function (e) {
    if (!DG) return;
    if (!DG.on) {
      if (Math.abs(e.clientX - DG.x) + Math.abs(e.clientY - DG.y) < 7) return;
      DG.on = true; st.sel = DG.k; showGrid();
      var a = DG.k.split('#'), c = courseOf(a[0]), len = c ? c.split[+a[1]] : 1;
      DG.el = document.createElement('div'); DG.el.className = 'tt-drag'; DG.el.style.background = c ? colorOf(c) : '#e2e8f0';
      DG.el.innerHTML = '<b>' + esc(c ? c.name : '') + '</b><small>' + blkHtml([len]) + ' ' + (len > 1 ? len + ' คาบติด' : '1 คาบ') + ' · ' + esc(c ? roomName(c.room) : '') + '</small>';
      document.body.appendChild(DG.el); document.documentElement.classList.add('tt-dragging');
    }
    e.preventDefault();
    DG.el.style.left = (e.clientX + 14) + 'px'; DG.el.style.top = (e.clientY + 10) + 'px';
    var ov = dgOver(e.clientX, e.clientY);
    if (ov !== DG.over) { if (DG.over) DG.over.classList.remove('tt-drop'); DG.over = ov; if (ov) ov.classList.add('tt-drop'); }
  });
  function dgEnd(e, cancel) {
    var g = DG; DG = null; if (!g || !g.on) return;
    if (g.el) g.el.remove(); document.documentElement.classList.remove('tt-dragging'); if (g.over) g.over.classList.remove('tt-drop');
    SUPPRESS = Date.now();
    var ov = cancel ? null : dgOver(e.clientX, e.clientY);
    if (ov && ov.hasAttribute('data-cell')) {
      if (ov.getAttribute('data-seg') === g.k) { st.sel = null; showGrid(); return; }
      var cp = ov.getAttribute('data-cell').split('|'); st.sel = g.k; moveSel(+cp[0], +cp[1]); return;
    }
    if (ov && ov.classList.contains('tt-pool')) { var a = g.k.split('#'); if (D.place[a[0]] && D.place[a[0]][+a[1]]) { D.place[a[0]][+a[1]] = null; delete D.lock[g.k]; setDirty(true); } st.sel = null; showGrid(); return; }
    st.sel = null; showGrid();
  }
  document.addEventListener('pointerup', function (e) { dgEnd(e, false); });
  document.addEventListener('pointercancel', function (e) { dgEnd(e, true); });
  // ดูอย่างเดียว: ปิดช่องกรอก / ปุ่มแก้ในแท็บของฉบับ (ยกเว้นตัวเลือกมุมมอง)
  var RO_OK = { ttLoadRoom: 1, ttRoom: 1, ttTeach: 1, ttComp: 1, ttLSort: 1 };
  function roPaint() {
    var on = RO && st.tab !== 'cat' && st.tab !== 'term' && !isSub('sys') && !isSub('tch');
    body.classList.toggle('tt-ro', on); if (!on) return;
    Array.prototype.forEach.call(body.querySelectorAll('input, select, textarea, [data-tt-addcat], [data-tt-addc], [data-tt-rmc], [data-tt-addx], [data-tt-rmx], [data-tt-copyroom], [data-tt-addb], [data-tt-rmb], [data-tt-auto], [data-tt-lock], [data-tt-unplace], [data-tt-pub], [data-blk], [data-blkdef], [data-blkapply], [data-tt-byplan], [data-tt-catsync], [data-tt-co], [data-tt-clear], [data-tt-unclear]'), function (x) { if (!RO_OK[x.id] && !x.closest('.ro-ok')) { x.disabled = true; x.title = 'ดูอย่างเดียว — กด "แก้ต่อเป็นฉบับใหม่" ถ้าจะแก้'; } });
    // 2.39.1: ป้ายบอกว่าดูอย่างเดียว (ช่องที่ถูกปิดกดแล้วไม่มีอะไรเกิดขึ้น)
    if (!body.querySelector('.tt-robar')) { var bn = document.createElement('div'); bn.className = 'tt-robar'; bn.innerHTML = ic('fa-eye') + ' <b>ดูอย่างเดียว</b> — ' + (isArch(META && META.year) ? 'ปีการศึกษานี้จัดเก็บแล้ว' : 'ฉบับนี้ประกาศแล้ว (เก็บเป็นประวัติ) · จะแก้ กด "แก้ต่อเป็นฉบับใหม่"') + ' · ช่องสีจางแก้ไม่ได้'; var sb = body.querySelector('.tt-sub'); if (sb) sb.after(bn); else body.prepend(bn); }
  }
  new MutationObserver(roPaint).observe(body, { childList: true });

  // ---------- 2.40.0: แท็บบนของหน้าหลักสูตรสถานศึกษา ----------
  st.top = '';
  function topList() {
    if (!VW) return [];
    var t = [];
    if (VW.canStruct) t.push(['struct', 'fa-sitemap', 'โครงสร้างหลักสูตร']);
    if (VW.canTT && VW.role !== 'i') t.push(['room', 'fa-table-cells', 'ตารางเรียน']);
    if (VW.canTT) t.push(['tch', 'fa-chalkboard-user', 'ตารางสอน']);
    if (VW.role === 'm') t.push(['mk', 'fa-pen-ruler', 'จัดตารางเรียน']);
    return t;
  }
  function paintTop() {
    var T = topList();
    setHtml(topEl, T.length > 1 ? T.map(function (x) { return '<button type="button" role="tab" class="tt-topb' + (x[0] === st.top ? ' on' : '') + (x[0] === 'mk' ? ' mk' : '') + '" data-tv-top="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span></button>'; }).join('') : '');
  }
  async function goTop(k, first) {
    var T = topList(); if (!T.some(function (x) { return x[0] === k; })) k = T[0] ? T[0][0] : '';
    if (!k) return;
    if (st.top === 'mk' && k !== 'mk' && dirty) autoSave();
    if (st.top === 'struct' && k !== 'struct' && CUR.editing() && !(await askConfirm('โครงสร้างหลักสูตรที่แก้ยังไม่ได้บันทึก — ออกจากหน้าแก้ไขเลยไหม?', 'ออกจากการแก้ไข'))) return;
    if (k !== 'struct') CUR.cancelEdit();
    var was = st.top; st.top = k; paintTop();
    try { history.replaceState(null, '', '#' + k); } catch (e) { /* ข้าม */ }
    var fadeIn = function (x) { x.classList.remove('tt-fade'); void x.offsetWidth; x.classList.add('tt-fade'); };
    if (k === 'mk') { vEl.hidden = true; mkEl.hidden = false; if (!B) boot(); else if (was !== 'mk') { CUR.setPlans(null, null); fadeIn(mkEl); } return; }
    mkEl.hidden = true; vEl.hidden = false; if (!first && was !== k) fadeIn(vEl);
    if (B) CUR.setPlans(PLANS, RPL);
    CUR.show(k, false);
  }
  topEl.addEventListener('click', function (e) { var b = e.target.closest('[data-tv-top]'); if (b) goTop(b.getAttribute('data-tv-top')); });
  async function start() {
    try { VW = await apiCall('ttView', {}); }
    catch (e) { vEl.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    CUR.init(VW, vEl, function (what) { if (what === 'plans' && B) { PLANS = VW.plans || PLANS; B.plans = PLANS; } if (what === 'cat') CAT = null; });
    var lead = document.getElementById('ttLead');
    if (lead) lead.textContent = VW.role === 'm' ? 'โครงสร้างหลักสูตร · ตารางเรียน · ตารางสอน · จัดตารางเรียน (ฉบับร่าง · จัดอัตโนมัติ · ประกาศใช้ส่งไปเว็บเช็คชื่อ)' : VW.role === 'i' ? 'ตารางสอนของคุณและครูพี่เลี้ยง (จากเว็บเช็คชื่อ)' : [VW.canStruct ? 'โครงสร้างหลักสูตร' : '', VW.canTT ? 'ตารางเรียน · ตารางสอน ของทุกห้อง (จากเว็บเช็คชื่อ)' : ''].filter(Boolean).join(' · ');
    var h = (location.hash || '').replace('#', ''); // 2.41.0: เปิดจากเมนู = แท็บแรก (โครงสร้างหลักสูตร) เสมอ · มี #แท็บ (รีเฟรชหน้า) = อยู่แท็บเดิม
    var T = topList(); if (!T.length) { vEl.innerHTML = '<div class="card">' + err('หน้านี้ยังไม่เปิดให้ดู') + '</div>'; return; }
    var pick = [h].filter(function (k) { return T.some(function (x) { return x[0] === k; }); })[0] || T[0][0];
    goTop(pick, true);
  }
  start();
})();
