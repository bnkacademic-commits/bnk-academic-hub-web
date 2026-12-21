/* ห้องเรียนพิเศษ (2.50.0) — หน้า special.html
 * รายการโครงการ (ตัวกรอง ม.ต้น / ม.ปลาย / ที่ฉันดูแล) → รายละเอียด 7 แท็บ:
 *   ภาพรวม · ข้อมูลโครงการ (แก้ไข) · ห้องและนักเรียน · ครูผู้สอน · ตารางเรียน · กิจกรรมและผลงาน · ผู้ปกครอง
 * สิทธิ์ (2.50.1 — ตั้งค่าระบบ › จัดการผู้ดูแล): จัดการ = สร้าง/ลบ/ตั้งหัวหน้า/แก้ทุกโครงการ · ดูผล = ดูทุกโครงการ
 *   หัวหน้า = แก้ทุกอย่างยกเว้นหัวหน้า · ผู้ช่วย = แก้เนื้อหา (เห็นเฉพาะโครงการตัวเอง) · ไม่มีสิทธิ์ = ไม่เห็นเมนู */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('special'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('spBody'), modal = document.getElementById('spModal');
  var B = null, G = null, P = {}, st = { f: 'all', id: '', tab: 'ov', ttRoom: '', alYear: '', open: {} }, ED = null, USERS = null;
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var LV = { lower: 'ม.ต้น', upper: 'ม.ปลาย', both: 'ม.ต้น และ ม.ปลาย' };
  var DAYS = ['', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid fa-' + n + '" aria-hidden="true"></i>'; }
  function thD(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + ' ' + MS[+p[1] - 1] + ' ' + (+p[0] + 543) : esc(iso); }
  function err(m) { return '<div class="sp-err">' + ic('triangle-exclamation') + ' ' + esc(m) + '</div>'; }
  function av(u, cls) { var n = (u && u.name) || ''; return u && u.avatar ? '<img class="sp-av ' + (cls || '') + '" src="' + esc(u.avatar) + '" alt="" referrerpolicy="no-referrer">' : '<span class="sp-av ' + (cls || '') + '">' + esc(initial(n)) + '</span>'; }
  function initial(n) { var s = String(n || '').replace(/^(นาย|นางสาว|นาง|ครู|Mr\.|Ms\.|Mrs\.|ดร\.)\s*/, '').trim(); return s.charAt(0) || '?'; }
  function closeModal() { hideModalEl(modal); }
  function openModal(title, html, actions) { document.getElementById('spModalTitle').textContent = title; document.getElementById('spModalBody').innerHTML = html; document.getElementById('spModalActions').innerHTML = actions || ''; showModalEl(modal); }
  modal.addEventListener('click', function (e) { if (e.target.closest('[data-sp-close]')) closeModal(); });
  function pubUrl(id) { return location.href.replace(/[^/]*$/, '') + 'sp.html' + (id ? '?p=' + encodeURIComponent(id) : ''); }

  // ---------- รายการ ----------
  async function boot() {
    try { B = await apiCall('spBoot', {}); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    var h = (location.hash || '').replace(/^#/, ''); if (h && B.list.some(function (x) { return x.id === h; })) openProg(h); else renderList();
  }
  function card(x) {
    return '<button type="button" class="sp-card" data-sp-open="' + esc(x.id) + '"><div class="sp-top g-' + esc(x.color) + '"><span class="sp-ico">' + ic(x.icon) + '</span>' +
      (x.status === 'pilot' ? '<span class="sp-pilot">' + ic('flag') + ' มีรุ่นนำร่อง</span>' : '') + (x.mine ? '<span class="sp-mine">' + ic('user-check') + ' ฉันดูแล</span>' : '') + '</div>' +
      '<div class="sp-cb"><b>' + esc(x.name) + '</b><small>' + esc(LV[x.level]) + (x.pub ? ' · ' + ic('globe') + ' หน้าสาธารณะ' : '') + '</small>' +
      (x.tagline ? '<p>' + esc(x.tagline) + '</p>' : '') +
      '<div class="sp-st"><span>' + ic('door-open') + ' ' + x.rooms.length + ' ห้อง</span><span>' + ic('user-graduate') + ' ' + x.students + ' คน</span></div>' +
      '<div class="sp-hd">' + (x.head ? av(x.head) + '<span>' + esc(x.head.name) + '<em>หัวหน้าโครงการ</em></span>' : '<span class="sp-mut">ยังไม่ตั้งหัวหน้าโครงการ</span>') + '</div></div></button>';
  }
  function renderList() {
    st.id = ''; if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    var L = B.list.filter(function (x) { return st.f === 'all' || (st.f === 'mine' ? x.mine : st.f === 'lower' ? x.level !== 'upper' : x.level !== 'lower'); });
    var F = [['all', 'ทั้งหมด'], ['lower', 'ม.ต้น'], ['upper', 'ม.ปลาย'], ['mine', 'โครงการที่ฉันดูแล']];
    body.innerHTML = '<div class="sp-bar"><div class="sp-flt">' + F.map(function (f) { return '<button type="button" data-sp-f="' + f[0] + '" class="' + (st.f === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="sp-act"><a class="btn btn-secondary btn-sm" href="' + esc(pubUrl()) + '" target="_blank" rel="noopener">' + ic('globe') + ' หน้าสาธารณะ</a>' +
      (B.canAdmin ? '<button type="button" class="btn btn-primary btn-sm" data-sp-new>' + ic('plus') + ' เพิ่มโครงการ</button>' : '') + '</div></div>' +
      (!B.linked ? '<div class="sp-warn">' + ic('keyboard') + ' โหมดพิมพ์ชื่อ — ไม่ได้เชื่อมเว็บเช็คชื่อ รายชื่อนักเรียนใช้ที่วางเอง · ครูและตารางเรียนจากเว็บเช็คชื่อจะไม่ขึ้น' + (B.canAdmin ? ' <button type="button" class="btn btn-secondary btn-sm" data-sp-roster>' + ic('paste') + ' รายชื่อนักเรียน</button>' : '') + '</div>' : '') +
      (L.length ? '<div class="sp-grid">' + L.map(card).join('') + '</div>' : '<div class="card sp-empty">' + ic('school-flag') + '<p>' + (B.list.length ? 'ไม่มีโครงการในตัวกรองนี้' : 'ยังไม่มีโครงการห้องเรียนพิเศษ' + (B.canAdmin ? ' — กด "เพิ่มโครงการ" เพื่อเริ่ม' : '')) + '</p></div>');
  }

  // ---------- 2.54.0: รายชื่อนักเรียน (โหมดพิมพ์ชื่อ) ----------
  async function rosterModal() {
    var R; try { R = await apiCall('spRosterGet', {}); } catch (e) { showToast(e.message, true); return; }
    var cur = R.list.map(function (x) { var m = /^m(\d)_(\d+)$/.exec(x.roomId) || []; return 'ม.' + m[1] + '/' + m[2] + '\t' + (x.no || '') + '\t' + x.name + '\t' + (/^tx/.test(x.code) ? '' : x.code); }).join('\n');
    openModal('รายชื่อนักเรียน ปีการศึกษา ' + esc(R.year), '<p class="sp-mut" style="margin-top:0">' + ic('keyboard') + ' คัดลอกจาก Excel 3–4 คอลัมน์: <b>ห้อง</b> (เช่น ม.1/1) · <b>เลขที่</b> · <b>ชื่อ-สกุล</b> · รหัสนักเรียน (ไม่บังคับ) · วางทับรายชื่อเดิมทั้งหมด</p><textarea id="spRos" rows="12" style="width:100%;font-size:.9rem">' + esc(cur) + '</textarea><p class="sp-mut" id="spRosN">มีอยู่ ' + R.list.length + ' คน</p>',
      '<button type="button" class="btn btn-success" id="spRosOk">' + ic('check') + ' บันทึกรายชื่อ</button>');
    var ta = document.getElementById('spRos');
    function rows() { return ta.value.split(/\r?\n/).map(function (l) { var c = l.split('\t').map(function (x) { return x.trim(); }); if (c.length < 3) c = l.trim().split(/\s{2,}|,/).map(function (x) { return x.trim(); }); return c.length >= 3 ? { room: c[0], no: c[1], name: c[2], code: c[3] || '' } : null; }).filter(function (x) { return x && x.name; }); }
    ta.oninput = function () { document.getElementById('spRosN').textContent = 'ตรวจพบ ' + rows().length + ' คน'; };
    document.getElementById('spRosOk').onclick = async function () {
      var r = await withProgress('กำลังบันทึกรายชื่อ', function () { return apiCall('spRosterSave', { rows: rows() }); }, { successLabel: 'บันทึกรายชื่อแล้ว' });
      if (r.ok) { closeModal(); showToast('บันทึก ' + r.data.n + ' คน'); }
    };
  }
  // ---------- รายละเอียด ----------
  async function openProg(id) {
    st.id = id; st.tab = st.tab || 'ov'; P = {}; ED = null; PE = null;
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
    body.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { G = await apiCall('spGet', { id: id }); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    renderProg();
  }
  function tabs() {
    var t = [['ov', 'chart-pie', 'ภาพรวม'], ['info', 'pen-to-square', 'ข้อมูลโครงการ'], ['coh', 'layer-group', 'รุ่น'], ['rooms', 'door-open', 'ห้องและนักเรียน'], ['tch', 'chalkboard-user', 'ครูผู้สอน'], ['tt', 'table-cells', 'ตารางเรียน'], ['works', 'award', 'กิจกรรมและผลงาน'], ['pub', 'globe', 'หน้าสาธารณะ']];
    if (G.canCodes) t.push(['par', 'user-shield', 'ผู้ปกครอง']);
    if (!t.some(function (x) { return x[0] === st.tab; })) st.tab = 'ov';
    return '<div class="sp-tabs" role="tablist">' + t.map(function (x) { return '<button type="button" role="tab" data-sp-tab="' + x[0] + '" class="' + (x[0] === st.tab ? 'on' : '') + '">' + ic(x[1]) + ' ' + x[2] + '</button>'; }).join('') + '</div>';
  }
  function renderProg() {
    var p = G.prog, s = G.sum;
    body.innerHTML = '<div class="sp-head g-' + esc(p.color) + '"><button type="button" class="sp-back" data-sp-back aria-label="กลับ">' + ic('arrow-left') + '</button><span class="sp-ico">' + ic(p.icon) + '</span>' +
      '<div class="sp-ht"><h2>' + esc(p.name) + '</h2><div>' + esc(LV[p.level]) + ' · ปีการศึกษา ' + esc(G.year) + ' · ' + s.rooms.length + ' ห้อง · ' + s.students + ' คน' +
      (p.status === 'pilot' ? ' <span class="sp-pilot">' + ic('flag') + ' มีรุ่นนำร่อง</span>' : '') + '</div></div>' +
      '<div class="sp-hr">' + (p.pub ? '<a class="btn btn-sm sp-wbtn" href="' + esc(pubUrl(p.id)) + '" target="_blank" rel="noopener">' + ic('globe') + ' หน้าสาธารณะ</a>' : '') + '</div></div>' +
      tabs() + '<div id="spTab"></div>';
    showTab();
  }
  async function part(name, extra) {
    var k = name + (extra ? ':' + JSON.stringify(extra) : '');
    if (!P[k]) P[k] = apiCall('spPart', Object.assign({ id: G.prog.id, part: name }, extra || {})).catch(function (e) { delete P[k]; throw e; });
    return P[k];
  }
  function tabEl() { return document.getElementById('spTab'); }
  async function showTab() {
    var el = tabEl(); if (!el) return;
    var fn = { ov: tabOv, info: tabInfo, coh: tabCoh, rooms: tabRooms, tch: tabTch, tt: tabTt, works: tabWorks, pub: tabPub, par: tabPar }[st.tab];
    el.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { await fn(el); } catch (e) { el.innerHTML = '<div class="card">' + err(e.message) + '</div>'; }
  }
  function kp(label, val, sub, cls) { return '<div class="' + (cls || '') + '"><small>' + label + '</small><b>' + val + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; }
  function pct(v) { return v == null ? '–' : v + '<small>%</small>'; }
  function people() {
    var s = G.sum;
    return '<div class="sp-ppl">' + (s.head ? '<div class="sp-pp">' + av(s.head) + '<span><b>' + esc(s.head.name) + '</b><em>หัวหน้าโครงการ</em></span></div>' : '<div class="sp-mut">ยังไม่ตั้งหัวหน้าโครงการ</div>') +
      s.assistants.map(function (u) { return '<div class="sp-pp">' + av(u) + '<span><b>' + esc(u.name) + '</b><em>ผู้ช่วย</em></span></div>'; }).join('') + '</div>';
  }
  async function tabOv(el) {
    var R = await part('rooms'), T = await part('teachers'), p = G.prog;
    var fg = T.teachers.filter(function (x) { return x.foreign; }).length;
    el.innerHTML = '<div class="sp-kp">' + kp('ห้องเรียน', R.rooms.length) + kp('นักเรียน', R.total, 'คน') + kp('ครูผู้สอน', T.teachers.length, fg ? 'ครูต่างชาติ ' + fg + ' คน' : '') +
      kp('มาเรียนเฉลี่ย', pct(R.attAvg), 'เฉพาะคาบสอน · ' + thD(R.from) + ' – ' + thD(R.to)) + kp('คะแนนพฤติกรรมเฉลี่ย', R.scoreAvg == null ? '–' : R.scoreAvg, R.careOn ? 'จาก Care Center' : 'ยังไม่เชื่อม Care') + '</div>' +
      (R.attErr === 'old' ? '<div class="sp-warn">' + ic('circle-info') + ' เว็บเช็คชื่อยังเป็นรุ่นเก่า — อัปเดต Worker เว็บเช็คชื่อเป็น 2.16.8 เพื่อให้ตัวเลขการมาเรียนขึ้น</div>' : '') +
      '<div class="sp-2c"><div class="card"><h3 class="sp-h">' + ic('users') + ' ผู้ดูแลโครงการ</h3>' + people() + (p.tagline || p.about ? '<div class="sp-about">' + (p.tagline ? '<p><b>' + esc(p.tagline) + '</b></p>' : '') + (p.about ? '<p>' + esc(p.about).replace(/\n/g, '<br>') + '</p>' : '') + '</div>' : '<p class="sp-mut">ยังไม่มีคำอธิบายโครงการ' + (G.canEdit ? ' — เพิ่มได้ที่แท็บ "ข้อมูลโครงการ"' : '') + '</p>') + '</div>' +
      '<div class="card"><h3 class="sp-h">' + ic('door-open') + ' ห้องเรียน ปีการศึกษา ' + esc(G.year) + '</h3>' + (R.rooms.length ? '<div class="sp-rl">' + R.rooms.map(function (r) { return '<div><b>' + esc(r.name) + '</b><span>' + r.n + ' คน</span><span class="' + attCls(r.att) + '">' + (r.att == null ? '–' : r.att + '%') + '</span></div>'; }).join('') + '</div>' : '<p class="sp-mut">ยังไม่ได้เลือกห้อง' + (G.canEdit ? ' — เลือกได้ที่แท็บ "ข้อมูลโครงการ"' : '') + '</p>') + '</div></div>';
  }
  function attCls(v) { return v == null ? 'sp-mut' : v >= 90 ? 'sp-ok' : v >= 80 ? 'sp-amb' : 'sp-red'; }

  // ---------- 2.52.0: รุ่น ----------
  var GRADE = function (g) { return 'ม.' + g; };
  function roomTxt(rid) { var m = /^m(\d)_(\d+)$/.exec(rid || ''); return m ? 'ม.' + m[1] + '/' + m[2] : ''; }
  async function tabCoh(el) {
    var C = G.cohorts || [], can = !!G.canCohorts, p = G.prog;
    var h = '<div class="sp-cohbar"><span class="sp-mut">จบ ม.3 = ' + (p.after3 === 'continue' ? 'เรียนต่อถึง ม.6' : 'สอบเข้าใหม่ (เริ่มรุ่น ม.4)') + ' · ห้องปีการศึกษา ' + esc(G.year) + ': ' + (G.sum.rooms.length ? esc(G.sum.rooms.map(function (r) { return r.name; }).join(' · ')) : '–') + '</span>' +
      (can ? '<button type="button" class="btn btn-primary btn-sm" data-coh-add>' + ic('plus') + ' เพิ่มรุ่น</button>' : '') + '</div>';
    if (!C.length) { el.innerHTML = h + '<div class="card sp-empty">' + ic('layer-group') + '<p>ยังไม่มีรุ่น' + (can ? ' — กด "เพิ่มรุ่น" เลือกชั้นที่เข้า (ม.1 / ม.4) ปีการศึกษา และห้อง แล้วระบบจะเลื่อนห้องให้เองทุกปี' : '') + '</p></div>'; return; }
    var order = C.slice().sort(function (a, b) { var sa = a.state === 'on' ? 0 : a.state === 'soon' ? 1 : 2, sb = b.state === 'on' ? 0 : b.state === 'soon' ? 1 : 2; return sa - sb || b.year.localeCompare(a.year) || a.grade - b.grade; });
    h += order.map(function (c) {
      return '<div class="sp-coh' + (c.state === 'end' ? ' end' : '') + '"><div class="sp-cohn"><b>' + esc(c.label) + ' <span class="sp-ct ' + (c.pilot ? 'p' : 'r') + '">' + (c.pilot ? 'รุ่นนำร่อง' : 'รุ่นจริง') + '</span></b>' +
        '<small>เข้า ' + GRADE(c.grade) + ' ปี ' + esc(c.year) + ' · ห้อง /' + esc(c.room) + (c.n != null ? ' · ' + c.n + ' คน' : '') + '</small></div>' +
        '<div class="sp-ctl">' + c.path.map(function (x, k) { return (k ? ic('chevron-right') : '') + '<span class="' + (x.cur ? 'now' : x.past ? 'done' : '') + '">' + esc(roomTxt(x.room)) + '<em>' + esc(x.y) + (x.cur ? ' ปัจจุบัน' : '') + '</em></span>'; }).join('') + '</div>' +
        '<div class="sp-cst"><span class="sp-cs ' + c.state + '">' + (c.state === 'on' ? 'กำลังเรียน' : c.state === 'soon' ? 'ยังไม่เริ่ม' : 'จบแล้ว ' + esc(c.endYear)) + '</span>' + (can ? '<button type="button" class="btn btn-secondary btn-sm" data-coh-edit="' + esc(c.id) + '">แก้ไข</button>' : '') + '</div></div>';
    }).join('');
    el.innerHTML = h + '<p class="sp-mut">' + ic('circle-info') + ' ห้องแต่ละปีคำนวณจากรุ่น ไม่ต้องเลือกใหม่ทุกปี · รุ่นไหนย้ายห้องบางปี กดแก้ไขแล้วแก้เฉพาะปีนั้น · รุ่นที่ถึง ม.6 ใช้นับ "ศิษย์เก่าไปไหนต่อ"</p>';
  }
  var CE = null;
  function cohModal(c) {
    var nowY = +G.year;
    CE = c ? JSON.parse(JSON.stringify({ id: c.id, grade: c.grade, year: c.year, room: c.room, pilot: !!c.pilot, name: c.name || '', ov: c.ov || {} })) : { id: '', grade: G.prog.level === 'upper' ? 4 : 1, year: String(nowY), room: '1', pilot: false, name: '', ov: {} };
    var yrs = []; for (var y = nowY + 1; y >= nowY - 7; y--) yrs.push(String(y));
    if (yrs.indexOf(CE.year) === -1) yrs.push(CE.year);
    var lvG = G.prog.level === 'lower' ? [1] : G.prog.level === 'upper' ? [4] : [1, 4]; // 2.53.0: ม.ต้น = เข้า ม.1 · ม.ปลาย = เข้า ม.4
    if (lvG.indexOf(CE.grade) === -1) CE.grade = lvG[0];
    var html = '<div class="sp-fl">เข้าชั้น' + (lvG.length === 1 ? ' (โครงการ ' + LV[G.prog.level] + ')' : '') + '</div><div class="sp-seg" data-ce="grade">' + lvG.map(function (g) { return '<button type="button" data-v="' + g + '" class="' + (CE.grade === g ? 'on' : '') + '">' + GRADE(g) + '</button>'; }).join('') + '</div>' +
      '<div class="sp-fg" style="margin-top:8px"><label>ปีการศึกษาที่เข้า<select id="ceYear">' + yrs.map(function (y) { return '<option' + (y === CE.year ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>' +
      '<label>ห้อง<select id="ceRoom">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<option value="' + n + '"' + (String(n) === CE.room ? ' selected' : '') + '>/' + n + '</option>'; }).join('') + '</select></label>' +
      '<label>ชื่อรุ่น (ว่าง = นับให้อัตโนมัติ)<input id="ceName" maxlength="40" value="' + esc(CE.name) + '" placeholder="เช่น รุ่นที่ 1"></label></div>' +
      '<div class="sp-fl">ประเภทรุ่น</div><div class="sp-seg" data-ce="pilot"><button type="button" data-v="1" class="pl' + (CE.pilot ? ' on' : '') + '">รุ่นนำร่อง</button><button type="button" data-v="0" class="' + (CE.pilot ? '' : 'on') + '">รุ่นจริง</button></div>' +
      '<div class="sp-cprev" id="cePrev"></div>' + (c ? '<details class="sp-cov"><summary>ย้ายห้องบางปี</summary><div id="ceOv"></div></details>' : '');
    openModal(c ? 'แก้ไขรุ่น' : 'เพิ่มรุ่น', html, (c ? '<button type="button" class="btn btn-danger" data-ce-del style="margin-right:auto">' + ic('trash') + ' ลบรุ่น</button>' : '') + '<button type="button" class="btn btn-secondary" data-sp-close>ยกเลิก</button><button type="button" class="btn btn-success" data-ce-go>' + ic('check') + (c ? ' บันทึก' : ' เพิ่มรุ่น') + '</button>');
    cePreview();
  }
  function ceSpan() { return CE.grade === 1 && G.prog.after3 === 'continue' ? 6 : 3; }
  function cePreview() {
    CE.year = document.getElementById('ceYear').value; CE.room = document.getElementById('ceRoom').value;
    var parts = []; for (var k = 0; k < ceSpan(); k++) { var y = String(+CE.year + k); parts.push(GRADE(CE.grade + k) + '/' + ((CE.ov || {})[y] || CE.room) + ' (' + y + ')'); }
    document.getElementById('cePrev').innerHTML = '<b>เข้า ' + GRADE(CE.grade) + ' ปี ' + esc(CE.year) + (CE.pilot ? ' · รุ่นนำร่อง' : '') + '</b><br>' + esc(parts.join(' → ')) + ' แล้วจบรุ่น';
    var ov = document.getElementById('ceOv');
    if (ov) { var h = ''; for (var j = 1; j < ceSpan(); j++) { var yy = String(+CE.year + j); h += '<label>' + yy + ' (' + GRADE(CE.grade + j) + ')<select data-ov="' + yy + '">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<option value="' + n + '"' + (String(n) === String((CE.ov || {})[yy] || CE.room) ? ' selected' : '') + '>/' + n + '</option>'; }).join('') + '</select></label>'; } ov.innerHTML = '<div class="sp-fg">' + h + '</div>'; }
  }
  async function cohSave(list, msg) {
    try { await withProgress('กำลังบันทึก', function () { return apiCall('spSave', { id: G.prog.id, data: { cohorts: list } }); }); } catch (e) { showToast(e.message, true); return false; }
    showToast(msg); closeModal(); var id = G.prog.id; B = await apiCall('spBoot', {}); P = {}; await openProg(id); return true;
  }
  var mb = document.getElementById('spModalBody');
  mb.addEventListener('click', function (e) {
    var b = e.target.closest('.sp-seg [data-v]'); if (!b || !CE) return;
    var k = b.parentNode.getAttribute('data-ce'); if (k === 'grade') CE.grade = +b.getAttribute('data-v'); else CE.pilot = b.getAttribute('data-v') === '1';
    b.parentNode.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); cePreview();
  });
  mb.addEventListener('change', function (e) { if (!CE) return; if (e.target.hasAttribute('data-ov')) { CE.ov = CE.ov || {}; CE.ov[e.target.getAttribute('data-ov')] = e.target.value; } if (/^ce/.test(e.target.id) || e.target.hasAttribute('data-ov')) cePreview(); });
  document.getElementById('spModalActions').addEventListener('click', async function (e) {
    if (!CE) return;
    var list = (G.prog.cohorts || []).map(function (c) { return { id: c.id, grade: c.grade, year: c.year, room: c.room, pilot: !!c.pilot, name: c.name || '', ov: c.ov || {} }; });
    if (e.target.closest('[data-ce-go]')) {
      cePreview(); CE.name = document.getElementById('ceName').value.trim();
      var ov = {}; Object.keys(CE.ov || {}).forEach(function (y) { if (+y > +CE.year && +y < +CE.year + ceSpan() && String(CE.ov[y]) !== String(CE.room)) ov[y] = String(CE.ov[y]); }); CE.ov = ov;
      if (list.some(function (c) { return c.id !== CE.id && c.grade === CE.grade && c.year === CE.year && String(c.room) === String(CE.room); })) { showToast('มีรุ่นนี้อยู่แล้ว (ชั้น ปี และห้องซ้ำ)', true); return; }
      if (CE.id) list = list.map(function (c) { return c.id === CE.id ? CE : c; }); else list.push(CE);
      var ok = await cohSave(list, CE.id ? 'แก้ไขรุ่นแล้ว' : 'เพิ่มรุ่นแล้ว'); if (ok) { CE = null; st.tab = 'coh'; }
      return;
    }
    if (e.target.closest('[data-ce-del]')) {
      if (!(await askConfirm('ลบรุ่นนี้? ห้องของรุ่นนี้จะไม่นับเป็นห้องของโครงการอีก (ข้อมูลนักเรียน เกียรติบัตร และการเช็คชื่อไม่ถูกลบ)', 'ลบรุ่น'))) return;
      var id = CE.id; if (await cohSave(list.filter(function (c) { return c.id !== id; }), 'ลบรุ่นแล้ว')) CE = null;
    }
  });

  // ---------- ห้องและนักเรียน ----------
  async function tabRooms(el) {
    var R = await part('rooms');
    if (!R.rooms.length) { el.innerHTML = '<div class="card sp-empty">' + ic('door-open') + '<p>ยังไม่ได้เลือกห้องของโครงการ</p></div>'; return; }
    el.innerHTML = '<p class="sp-mut">การมาเรียนนับเฉพาะคาบสอน (ไม่นับโฮมรูม เข้าแถว เขตพื้นที่) ภาคเรียนที่ ' + esc(R.term) + '/' + esc(R.year) + ' · ' + thD(R.from) + ' – ' + thD(R.to) + ' · กดที่ห้องเพื่อดูรายชื่อ</p>' +
      '<div class="sp-tw"><table class="sp-tbl"><thead><tr><th>ห้อง</th><th>นักเรียน</th><th>ครูที่ปรึกษา</th><th>มาเรียน</th><th>ขาด (คาบ)</th><th>สาย (คาบ)</th><th>คะแนนพฤติกรรมเฉลี่ย</th><th>ต่ำกว่าเกณฑ์</th></tr></thead><tbody>' +
      R.rooms.map(function (r) {
        return '<tr class="sp-rr" data-sp-room="' + esc(r.id) + '"><td><b>' + ic(st.open[r.id] ? 'chevron-down' : 'chevron-right') + ' ' + esc(r.name) + '</b></td><td>' + r.n + '</td><td>' + (r.advisors.length ? esc(r.advisors.join(', ')) : '<span class="sp-mut">–</span>') + '</td>' +
          '<td class="' + attCls(r.att) + '"><b>' + (r.att == null ? '–' : r.att + '%') + '</b></td><td>' + (r.abs == null ? '–' : r.abs) + '</td><td>' + (r.late == null ? '–' : r.late) + '</td><td>' + (r.score == null ? '–' : r.score) + '</td><td>' + (r.low == null ? '–' : r.low ? '<span class="sp-red">' + r.low + ' คน</span>' : '0') + '</td></tr>' +
          (st.open[r.id] ? '<tr class="sp-sub"><td colspan="8"><div class="sp-names">' + r.list.map(function (x) { return '<span><em>' + esc(x.no) + '</em> ' + esc(x.name) + '</span>'; }).join('') + '</div></td></tr>' : '');
      }).join('') + '</tbody></table></div>';
  }
  // ---------- ครูผู้สอน ----------
  async function tabTch(el) {
    var T = await part('teachers');
    if (!T.teachers.length) { el.innerHTML = '<div class="card sp-empty">' + ic('chalkboard-user') + '<p>ยังไม่มีข้อมูลครูผู้สอน — ดึงจากตารางสอนในเว็บเช็คชื่อตามห้องของโครงการ</p></div>'; return; }
    el.innerHTML = '<p class="sp-mut">ดึงจากตารางสอนในเว็บเช็คชื่อ ตามห้องของโครงการ (ภาคเรียนปัจจุบัน)</p><div class="sp-tl">' + T.teachers.map(function (x) {
      return '<div class="sp-t">' + av(x) + '<div><b>' + esc(x.name) + (x.head ? ' <span class="sp-tg h">หัวหน้าโครงการ</span>' : '') + (x.asst ? ' <span class="sp-tg a">ผู้ช่วย</span>' : '') + (x.foreign ? ' <span class="sp-tg f">ครูต่างชาติ</span>' : '') + '</b>' +
        '<small>' + esc(x.subjects.join(' · ')) + '</small><small>' + ic('door-open') + ' ' + esc(x.rooms.join(', ')) + (x.dept ? ' · ' + esc(x.dept) : '') + '</small></div><span class="sp-per">' + x.periods + '<em>คาบ/สัปดาห์</em></span></div>';
    }).join('') + '</div>';
  }
  // ---------- ตารางเรียน ----------
  async function tabTt(el) {
    var T = await part('tt');
    if (!T.rooms.length) { el.innerHTML = '<div class="card sp-empty">' + ic('table-cells') + '<p>ยังไม่ได้เลือกห้องของโครงการ</p></div>'; return; }
    if (!T.rooms.some(function (r) { return r.id === st.ttRoom; })) st.ttRoom = T.rooms[0].id;
    var r = T.rooms.filter(function (x) { return x.id === st.ttRoom; })[0], M = {};
    r.slots.forEach(function (s) { (M[s.d + '_' + s.p] = M[s.d + '_' + s.p] || []).push(s); });
    var h = '<div class="sp-flt sp-rsel">' + T.rooms.map(function (x) { return '<button type="button" data-sp-tt="' + esc(x.id) + '" class="' + (x.id === st.ttRoom ? 'on' : '') + '">' + esc(x.name) + '</button>'; }).join('') + '</div>';
    if (!r.slots.length) { el.innerHTML = h + '<div class="card sp-empty">' + ic('table-cells') + '<p>ยังไม่มีตารางสอนของห้องนี้ในเว็บเช็คชื่อ</p></div>'; return; }
    h += '<div class="sp-tw"><table class="sp-tt"><thead><tr><th></th>' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (q) { return '<th>คาบ ' + q + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var d = 1; d <= 5; d++) {
      h += '<tr><th>' + DAYS[d] + '</th>';
      for (var q = 1; q <= 8; q++) { var L = M[d + '_' + q] || []; h += '<td>' + L.map(function (s) { return '<div class="sp-c' + (s.sys ? ' sys' : '') + '"><b>' + esc(s.c || s.s) + '</b>' + (s.c ? '<span>' + esc(s.s) + '</span>' : '') + '<em>' + esc((s.t || []).join(', ')) + '</em></div>'; }).join('') + '</td>'; }
      h += '</tr>';
    }
    el.innerHTML = h + '</tbody></table></div>';
  }
  // ---------- กิจกรรมและผลงาน + ศิษย์เก่า ----------
  async function tabWorks(el) {
    var W = await part('works'), A = await part('alumni', st.alYear ? { year: st.alYear } : null);
    var cf = st.awF || '', AW = W.awards.filter(function (a) { return !cf || (a.cohorts || []).indexOf(cf) !== -1; });
    var h = '<div class="sp-2c"><div class="card"><h3 class="sp-h">' + ic('award') + ' ผลงานและรางวัลของนักเรียน <span class="sp-mut">' + AW.length + ' รายการ</span></h3><p class="sp-mut">ดึงจากคลังเกียรติบัตรให้เอง: เกียรติบัตรของนักเรียนที่อยู่ในห้องของโครงการ (ตามปีที่ได้รับ เทียบรหัสนักเรียน ถ้าไม่มีรหัสเทียบชื่อและห้อง) + เกียรติบัตรที่ติดแท็ก "' + esc(W.tag) + '" · หน้าสาธารณะไม่แสดงชื่อนักเรียน</p>' +
      ((W.cohorts || []).length > 1 ? '<div class="sp-flt sp-awf"><button type="button" data-aw-f="" class="' + (cf ? '' : 'on') + '">ทุกรุ่น</button>' + W.cohorts.map(function (c) { return '<button type="button" data-aw-f="' + esc(c) + '" class="' + (cf === c ? 'on' : '') + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '') +
      (G.canEdit ? '<p class="sp-mut sp-fhint">' + ic('star') + ' กดดาวเพื่อเลือกเป็น "ผลงานเด่น" บนหน้าสาธารณะ (สูงสุด 5 · ' + ((G.prog.featured || []).length) + '/5) · ไม่เลือกเลย = ระบบเลือกรางวัลระดับสูงสุดล่าสุดให้เอง</p>' : '') +
      (AW.length ? AW.map(function (a) { var on = (G.prog.featured || []).indexOf(a.k) !== -1; return '<div class="sp-aw' + (on ? ' ft' : '') + '">' + (G.canEdit ? '<button type="button" class="sp-star' + (on ? ' on' : '') + '" data-feat="' + esc(a.k) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'เอาออกจากผลงานเด่น' : 'เลือกเป็นผลงานเด่น') + '">' + ic('star') + '</button>' : ic('medal')) + '<div><b>' + esc(a.award ? a.award + ' ' : '') + esc(a.competition || a.activity) + '</b><small>' + esc(a.activity) + (a.level ? ' · ' + esc(a.level) : '') + ' · ' + thD(a.date) + '</small>' + (a.students && a.students.length ? '<small class="sp-stu">' + ic('user-graduate') + ' ' + esc(a.students.join(', ')) + '</small>' : '') +
        '<small class="sp-awt">' + (a.cohorts || []).map(function (c) { return '<span class="sp-cc">' + esc(c) + '</span>'; }).join('') + (a.auto ? '<span class="sp-src a">นักเรียนในโครงการ</span>' : '') + (a.tagged ? '<span class="sp-src t">แท็ก ' + esc(W.tag) + '</span>' : '') + (on ? '<span class="sp-src f">' + ic('star') + ' ผลงานเด่น</span>' : '') + '</small></div></div>'; }).join('') : '<p class="sp-mut">ยังไม่พบเกียรติบัตรของนักเรียนในโครงการ</p>') + '</div>' +
      '<div class="card"><h3 class="sp-h">' + ic('images') + ' อัลบั้มกิจกรรม</h3><p class="sp-mut">เลือกอัลบั้มจากคลังรูปภาพได้ที่แท็บ "ข้อมูลโครงการ" · หน้าสาธารณะแสดงเฉพาะอัลบั้มสาธารณะ</p>' +
      (W.albums.length ? '<div class="sp-albs">' + W.albums.map(albCard).join('') + '</div>' : '<p class="sp-mut">ยังไม่ได้เลือกอัลบั้ม</p>') + '</div></div>' + alumniHtml(A, true);
    el.innerHTML = h;
    if (typeof loadManagedCovers === 'function') loadManagedCovers(el, W.albums, false);
  }
  function albCard(a) {
    var cv = typeof albumCoverUrl === 'function' ? albumCoverUrl(a, 480) : '';
    return '<a class="sp-alb" data-alb="' + esc(a.id) + '" href="' + esc(a.url || ('gallery.html?q=' + encodeURIComponent(a.title))) + '" target="_blank" rel="noopener"><div class="alb-cover' + (cv ? '' : ' no-cover') + '">' + (cv ? '<img class="alb-img" src="' + esc(cv) + '" alt="" referrerpolicy="no-referrer">' : '') + ic('images') + '</div><b>' + esc(a.title) + '</b><small>' + thD(a.eventDate) + (a.photoCount > 0 ? ' · ' + a.photoCount + ' รูป' : '') + (a.isPublic ? '' : ' · ' + ic('lock') + ' เฉพาะในระบบ') + '</small></a>';
  }
  function alumniHtml(A, inner) {
    var h = '<div class="card"><h3 class="sp-h">' + ic('graduation-cap') + ' ศิษย์เก่าไปไหนต่อ' + (A.years.length > 1 ? ' <select id="spAlY" class="sp-sel">' + A.years.map(function (y) { return '<option value="' + y + '"' + (y === A.year ? ' selected' : '') + '>ปีการศึกษา ' + y + '</option>'; }).join('') + '</select>' : A.year ? ' <span class="sp-mut">ปีการศึกษา ' + esc(A.year) + '</span>' : '') + '</h3>';
    if (!A.reported) return h + '<p class="sp-mut">ยังไม่มีข้อมูล — ใช้ผลการศึกษาต่อจากหน้าแนะแนว ของห้อง ม.6 ในโครงการ (ตามปีการศึกษาที่ตั้งห้องไว้)</p></div>';
    var mx = Math.max.apply(null, A.faculties.map(function (f) { return f.n; }).concat([1]));
    return h + '<div class="sp-kp">' + kp('ศึกษาต่อ', pct(A.pct), A.study + ' จาก ' + A.reported + ' คนที่รายงาน') + kp('ยืนยันสิทธิ์แล้ว', A.confirmed, 'คน') + kp('สถาบัน', A.unis, 'แห่ง') + (inner ? kp('รายงานแล้ว', A.reported + '/' + A.total, 'คน') : '') + '</div>' +
      '<div class="sp-2c"><div>' + '<b class="sp-sm">คณะที่ยืนยันสิทธิ์</b>' + A.faculties.map(function (f) { return '<div class="sp-bar2"><span>' + esc(f.name) + '</span><i><s style="width:' + Math.round(f.n / mx * 100) + '%"></s></i><em>' + f.n + '</em></div>'; }).join('') + '</div>' +
      (inner && A.top.length ? '<div><b class="sp-sm">สถาบันที่ไปมากที่สุด</b>' + A.top.map(function (f) { return '<div class="sp-bar2"><span>' + esc(f.name) + '</span><i><s class="b" style="width:' + Math.round(f.n / Math.max(1, A.top[0].n) * 100) + '%"></s></i><em>' + f.n + '</em></div>'; }).join('') + '</div>' : '') + '</div>' +
      '<p class="sp-note">' + ic('lock') + ' หน้าสาธารณะแสดงเฉพาะตัวเลขรวม ไม่แสดงชื่อนักเรียน</p></div>';
  }

  // ---------- ข้อมูลโครงการ (แก้ไข) ----------
  async function tabInfo(el) {
    var p = G.prog, can = !!G.canEdit, adm = G.role === 'admin', head = adm || G.role === 'head', y = G.year;
    if (!ED) ED = JSON.parse(JSON.stringify(p));
    if ((ED.albums || []).some(function (id) { return !ALB[id]; })) { try { (await part('works')).albums.forEach(function (a) { ALB[a.id] = a.title; }); } catch (e) { /* ข้าม */ } }
    var rs = (ED.rooms || {})[y] || [];
    var dis = function (ok) { return ok ? '' : ' disabled'; };
    var h = '<div class="card sp-form">' + (can ? '' : '<div class="sp-warn">' + ic('eye') + ' ดูอย่างเดียว — แก้ไขได้เฉพาะหัวหน้าโครงการ ผู้ช่วย และผู้ดูแลห้องเรียนพิเศษ</div>') +
      '<h3 class="sp-h">' + ic('circle-info') + ' ข้อมูลหลัก</h3><div class="sp-fg">' +
      '<label>ชื่อโครงการ<input data-e="name" maxlength="80" value="' + esc(ED.name) + '"' + dis(head) + '></label>' +
      '<label>ชื่อย่อ (ใช้เป็นแท็กเกียรติบัตรด้วย)<input data-e="short" maxlength="24" value="' + esc(ED.short) + '"' + dis(can) + '></label>' +
      '<label>ระดับชั้น<select data-e="level"' + dis(can) + '>' + ['lower', 'upper', 'both'].map(function (k) { return '<option value="' + k + '"' + (ED.level === k ? ' selected' : '') + '>' + LV[k] + '</option>'; }).join('') + '</select></label>' +
      '<label>เมื่อจบ ม.3<select data-e="after3"' + dis(head) + '><option value="exam"' + (ED.after3 !== 'continue' ? ' selected' : '') + '>สอบเข้าใหม่ (เริ่มรุ่น ม.4)</option><option value="continue"' + (ED.after3 === 'continue' ? ' selected' : '') + '>เรียนต่อถึง ม.6</option></select></label></div>' +
      '<div class="sp-fl">สีการ์ด</div><div class="sp-colors">' + G.colors.map(function (c) { return '<button type="button" class="g-' + c + (ED.color === c ? ' on' : '') + '" data-col="' + c + '"' + dis(can) + ' aria-label="สี ' + c + '"></button>'; }).join('') + '</div>' +
      '<div class="sp-fl">ไอคอน</div><div class="sp-icons">' + G.icons.map(function (c) { return '<button type="button" class="' + (ED.icon === c ? 'on' : '') + '" data-icn="' + c + '"' + dis(can) + '>' + ic(c) + '</button>'; }).join('') + '</div>' +
      '<h3 class="sp-h">' + ic('users') + ' ผู้ดูแลโครงการ</h3><div class="sp-fg">' +
      '<label>หัวหน้าโครงการ' + (adm ? '' : ' (ตั้งโดยผู้ดูแลห้องเรียนพิเศษ)') + '<select data-e="head"' + dis(adm) + '><option value="">— ยังไม่ตั้ง —</option>' + userOpts(ED.head) + '</select></label>' +
      '<div><span class="sp-fl">ผู้ช่วย (สูงสุด 8 คน)</span><div class="sp-chips">' + (ED.assistants || []).map(function (id) { return '<span class="sp-chip">' + esc(uName(id)) + (head ? ' <button type="button" data-asst-del="' + esc(id) + '" aria-label="เอาออก">' + ic('xmark') + '</button>' : '') + '</span>'; }).join('') +
      (head && (ED.assistants || []).length < 8 ? '<select id="spAsstAdd" class="sp-sel"><option value="">+ เพิ่มผู้ช่วย</option>' + userOpts('') + '</select>' : '') + '</div></div></div>' +
      '<h3 class="sp-h">' + ic('door-open') + ' ห้องเรียน ปีการศึกษา ' + esc(y) + '</h3><p class="sp-mut">' + (G.sum.rooms.length ? esc(G.sum.rooms.map(function (r) { return r.name; }).join(' · ')) : 'ยังไม่มีห้อง') + ' — ห้องคำนวณจากรุ่นให้อัตโนมัติทุกปี (เพิ่ม / แก้รุ่นที่แท็บ "รุ่น")</p>' +
      '<h3 class="sp-h">' + ic('align-left') + ' เนื้อหาหน้าสาธารณะ</h3>' +
      '<label class="sp-full">คำโปรย (1–2 บรรทัด)<textarea data-e="tagline" rows="2" maxlength="300"' + dis(can) + '>' + esc(ED.tagline) + '</textarea></label>' +
      '<label class="sp-full">รายละเอียดโครงการ<textarea data-e="about" rows="5" maxlength="3000"' + dis(can) + '>' + esc(ED.about) + '</textarea></label>' +
      '<label class="sp-full">ลิงก์ภาพปก (Google Drive ที่แชร์แบบทุกคนที่มีลิงก์ หรือลิงก์รูป https)<input data-e="cover" maxlength="500" value="' + esc(ED.cover) + '" placeholder="https://"' + dis(can) + '></label>' +
      '<div class="sp-fl">จุดเด่นของโครงการ (สูงสุด 6)</div><div class="sp-hls">' + (ED.highlights || []).map(function (x, i) {
        return '<div class="sp-hl"><select data-hl="i" data-i="' + i + '"' + dis(can) + '>' + G.icons.map(function (c) { return '<option value="' + c + '"' + (x.i === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select><span class="sp-hli">' + ic(x.i) + '</span>' +
          '<input data-hl="t" data-i="' + i + '" maxlength="60" placeholder="หัวข้อ" value="' + esc(x.t) + '"' + dis(can) + '><input data-hl="d" data-i="' + i + '" maxlength="200" placeholder="คำอธิบายสั้น ๆ" value="' + esc(x.d) + '"' + dis(can) + '>' + (can ? '<button type="button" class="sp-x" data-hl-del="' + i + '" aria-label="ลบ">' + ic('xmark') + '</button>' : '') + '</div>';
      }).join('') + (can && (ED.highlights || []).length < 6 ? '<button type="button" class="btn btn-secondary btn-sm" data-hl-add>' + ic('plus') + ' เพิ่มจุดเด่น</button>' : '') + '</div>' +
      '<h3 class="sp-h">' + ic('award') + ' ผลงานและอัลบั้ม</h3><div class="sp-fg"><label>แท็กเกียรติบัตร (ว่าง = ใช้ชื่อย่อ)<input data-e="certTag" maxlength="40" value="' + esc(ED.certTag) + '" placeholder="' + esc(ED.short) + '"' + dis(can) + '></label></div>' +
      '<p class="sp-mut">เกียรติบัตรนักเรียนในคลังเกียรติบัตรที่ติดแท็กนี้ จะขึ้นในแท็บ "กิจกรรมและผลงาน" และหน้าสาธารณะ</p>' +
      '<div class="sp-fl">อัลบั้มจากคลังรูปภาพ (สูงสุด 30)</div><div class="sp-chips" id="spAlbChips">' + (ED.albums || []).map(function (id) { return '<span class="sp-chip">' + ic('images') + ' ' + esc(albName(id)) + (can ? ' <button type="button" data-alb-del="' + esc(id) + '" aria-label="เอาออก">' + ic('xmark') + '</button>' : '') + '</span>'; }).join('') +
      (can && (ED.albums || []).length < 30 ? '<button type="button" class="btn btn-secondary btn-sm" data-alb-add>' + ic('plus') + ' เลือกอัลบั้ม</button>' : '') + '</div>' +
      admHtml(can) +
      '<p class="sp-mut">' + ic('globe') + ' การเปิดหน้าสาธารณะ หัวข้อที่แสดง คลิปแนะนำ โซเชียล ผลงานเด่น และความภูมิใจ ตั้งที่แท็บ "หน้าสาธารณะ"</p>' +
      (can ? '<div class="sp-save"><span class="sp-mut">' + (p.updatedAt ? 'แก้ไขล่าสุด ' + thD(p.updatedAt) : '') + '</span>' + (adm ? '<button type="button" class="btn btn-danger btn-sm" data-sp-del>' + ic('trash') + ' ลบโครงการ</button>' : '') + '<button type="button" class="btn btn-success" data-sp-save>' + ic('check') + ' บันทึก</button></div>' : '') + '</div>';
    el.innerHTML = h;
    if ((!USERS && (head || (ED.head || ED.assistants.length)))) loadUsers();
  }
  function prevRooms() {
    var ys = Object.keys(ED.rooms || {}).filter(function (k) { return k !== G.year; }).sort().reverse();
    return ys.length ? '<p class="sp-mut">ปีก่อน: ' + ys.map(function (k) { return 'ปีการศึกษา ' + k + ' — ' + ED.rooms[k].map(function (r) { var m = /^m(\d)_(\d+)$/.exec(r); return m ? 'ม.' + m[1] + '/' + m[2] : r; }).join(', '); }).join(' · ') + '</p>' : '';
  }
  function sw(k, label, hint, ok) { return '<label class="sp-sw"><span><b>' + label + '</b><small>' + esc(hint) + '</small></span><input type="checkbox" data-sw="' + k + '"' + (ED[k] ? ' checked' : '') + (ok ? '' : ' disabled') + '></label>'; }
  function admHtml(can) {
    var a = ED.admission || {}, dis = can ? '' : ' disabled';
    return '<h3 class="sp-h">' + ic('calendar-check') + ' การรับสมัคร</h3>' + '<label class="sp-sw"><span><b>แสดงข้อมูลการรับสมัคร</b><small>ป้าย "เปิดรับ" ขึ้นเองตามช่วงวันที่</small></span><input type="checkbox" data-adm="on"' + (a.on ? ' checked' : '') + dis + '></label>' +
      (a.on ? '<div class="sp-fg"><label>เปิดรับตั้งแต่<input type="date" data-adm="from" value="' + esc(a.from || '') + '"' + dis + '></label><label>ถึง<input type="date" data-adm="to" value="' + esc(a.to || '') + '"' + dis + '></label>' +
        '<label>ลิงก์หน้าสมัคร (https)<input data-adm="link" maxlength="500" value="' + esc(a.link || '') + '"' + dis + '></label><label>ติดต่อโครงการ<input data-adm="contact" maxlength="200" value="' + esc(a.contact || '') + '" placeholder="เช่น ครูกมล โทร 08x-xxx-xxxx"' + dis + '></label></div>' +
        '<label class="sp-full">คุณสมบัติ (บรรทัดละข้อ)<textarea data-adm="quals" rows="3"' + dis + '>' + esc((a.quals || []).join('\n')) + '</textarea></label>' +
        '<label class="sp-full">กำหนดการ (บรรทัดละรายการ: ชื่อขั้นตอน | วันที่ เช่น สอบคัดเลือก | 21 มี.ค. 2570)<textarea data-adm="steps" rows="3"' + dis + '>' + esc((a.steps || []).map(function (s) { return s.label + ' | ' + s.date; }).join('\n')) + '</textarea></label>' : '');
  }
  function uName(id) { var u = (USERS || []).filter(function (x) { return x.id === id; })[0]; if (u) return u.name; var s = G.sum; if (s.head && s.head.id === id) return s.head.name; var a = s.assistants.filter(function (x) { return x.id === id; })[0]; return a ? a.name : '…'; }
  function userOpts(sel) { return (USERS || []).filter(function (u) { return u.id === sel || (ED.assistants || []).indexOf(u.id) === -1; }).map(function (u) { return '<option value="' + esc(u.id) + '"' + (u.id === sel ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') || (sel ? '<option value="' + esc(sel) + '" selected>' + esc(uName(sel)) + '</option>' : ''); }
  var ALB = {};
  function albName(id) { return ALB[id] || (P._alb && P._alb[id]) || 'อัลบั้ม'; }
  async function loadUsers() { try { USERS = (await apiCall('spUsers', {})).users; } catch (e) { USERS = []; } if (st.tab === 'info') { var el = tabEl(); if (el) tabInfo(el); } }
  function sync() {
    var el = tabEl(); if (!el || !ED) return;
    el.querySelectorAll('[data-e]').forEach(function (i) { ED[i.getAttribute('data-e')] = i.value; });
    el.querySelectorAll('[data-sw]').forEach(function (i) { ED[i.getAttribute('data-sw')] = i.checked; });
    var rs = []; el.querySelectorAll('[data-room]').forEach(function (i) { if (i.checked) rs.push(i.getAttribute('data-room')); }); if (el.querySelector('[data-room]')) { ED.rooms = Object.assign({}, ED.rooms || {}); ED.rooms[G.year] = rs; }
    el.querySelectorAll('[data-hl]').forEach(function (i) { var x = ED.highlights[+i.getAttribute('data-i')]; if (x) x[i.getAttribute('data-hl')] = i.value; });
    var a = ED.admission = Object.assign({ quals: [], steps: [] }, ED.admission || {});
    el.querySelectorAll('[data-adm]').forEach(function (i) {
      var k = i.getAttribute('data-adm');
      if (k === 'on') a.on = i.checked; else if (k === 'quals') a.quals = i.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      else if (k === 'steps') a.steps = i.value.split('\n').map(function (x) { var q = x.split('|'); return { label: (q[0] || '').trim(), date: (q.slice(1).join('|') || '').trim() }; }).filter(function (x) { return x.label; });
      else a[k] = i.value;
    });
  }
  async function save() {
    sync();
    if (!String(ED.name || '').trim()) { showToast('กรุณาใส่ชื่อโครงการ', true); return; }
    var d = { name: ED.name, short: ED.short, level: ED.level, color: ED.color, icon: ED.icon, after3: ED.after3, tagline: ED.tagline, about: ED.about, cover: ED.cover, highlights: ED.highlights, head: ED.head, assistants: ED.assistants, certTag: ED.certTag, albums: ED.albums, admission: ED.admission };
    try { await withProgress('กำลังบันทึก', function () { return apiCall('spSave', { id: G.prog.id, data: d }); }); } catch (e) { showToast(e.message, true); return; }
    showToast('บันทึกแล้ว'); var id = G.prog.id; B = await apiCall('spBoot', {}); await openProg(id);
  }

  // ---------- 2.53.0: หน้าสาธารณะ (หัวข้อ · คลิปแนะนำ · โซเชียล · ผลงานเด่น · ความภูมิใจ) ----------
  var SOC = [['fb', 'Facebook (ลิงก์เพจ — ใช้ดึงฟีดด้วย)', 'https://www.facebook.com/...'], ['yt', 'YouTube (ลิงก์ช่อง)', 'https://www.youtube.com/@...'], ['line', 'LINE OA', 'https://lin.ee/...'], ['tiktok', 'TikTok', 'https://www.tiktok.com/@...'], ['ig', 'Instagram', 'https://www.instagram.com/...'], ['web', 'เว็บไซต์อื่น', 'https://']];
  var PE = null;
  function dThumb(fid, w) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w' + (w || 320); }
  function cohLabel(id) { var c = (G.cohorts || []).filter(function (x) { return x.id === id; })[0]; return c ? c.label : ''; }
  async function tabPub(el) {
    var p = G.prog, can = !!G.canEdit, head = G.role === 'admin' || G.role === 'head', W = await part('works'), A = await part('alumni');
    if (!PE) PE = { pub: !!p.pub, alumni: p.alumni !== false, alumniYear: p.alumniYear || '', prideOn: p.prideOn !== false, fbOn: p.fbOn !== false, parent: !!p.parent, social: Object.assign({}, p.social || {}), video: p.video ? 'https://youtu.be/' + p.video : '', videoTitle: p.videoTitle || '', featured: (p.featured || []).slice() };
    var dis = function (ok) { return ok ? '' : ' disabled'; }, swp = function (k, label, hint, ok, extra) { return '<label class="sp-sw"><span><b>' + label + '</b><small>' + hint + '</small>' + (extra || '') + '</span><input type="checkbox" data-pe="' + k + '"' + (PE[k] ? ' checked' : '') + dis(ok) + '></label>'; };
    var AWm = {}; (W.awards || []).forEach(function (a) { AWm[a.k] = a; });
    var h = (can ? '' : '<div class="sp-warn">' + ic('eye') + ' ดูอย่างเดียว — แก้ไขได้เฉพาะหัวหน้าโครงการ ผู้ช่วย และผู้ดูแลห้องเรียนพิเศษ</div>') +
      '<div class="card sp-form"><h3 class="sp-h">' + ic('toggle-on') + ' หัวข้อบนหน้าสาธารณะ</h3>' +
      swp('pub', 'เปิดหน้าสาธารณะของโครงการนี้', 'ใครก็เปิดดูได้ที่ ' + esc(pubUrl(p.id)), head) +
      swp('alumni', 'ศิษย์เก่าไปไหนต่อ', 'ตัวเลขรวมจากหน้าแนะแนว ไม่แสดงชื่อนักเรียน', can, (A.years || []).length ? '<small>แสดงปีการศึกษา <select data-pe-v="alumniYear" class="sp-sel"' + dis(can) + '><option value="">ล่าสุดเสมอ (' + esc(A.years[0]) + ')</option>' + A.years.map(function (y) { return '<option value="' + y + '"' + (PE.alumniYear === y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></small>' : '') +
      swp('prideOn', 'ความภูมิใจของโรงเรียน', 'ภาพแสดงความยินดีศิษย์เก่า (จัดการด้านล่าง)', can) +
      swp('fbOn', 'ข่าวจากเพจ Facebook', 'ต้องใส่ลิงก์เพจในช่อง Facebook ด้านล่าง · ฟีดโหลดจาก Facebook เมื่อผู้ชมเลื่อนมาถึง', can) +
      swp('parent', 'ช่องผู้ปกครอง', 'ผู้ปกครองใช้รหัสนักเรียนคู่กับรหัสผู้ปกครองดูข้อมูลบุตรหลาน (สร้างรหัสที่แท็บ "ผู้ปกครอง")', head) + '</div>' +
      '<div class="card sp-form"><h3 class="sp-h">' + ic('circle-play') + ' คลิปแนะนำและช่องทางโซเชียล</h3><p class="sp-mut">คลิปแนะนำแสดงในส่วนหัวของหน้าโครงการ (ผู้ชมกดเล่นแล้วจึงโหลดจาก YouTube) · ปุ่มโซเชียลกดแล้วเปิดหน้าช่องนั้น · ช่องไหนว่าง = ไม่แสดง</p>' +
      '<div class="sp-fg"><label>ลิงก์คลิป YouTube<input data-pe-v="video" maxlength="300" value="' + esc(PE.video) + '" placeholder="https://youtu.be/... หรือ youtube.com/watch?v=..."' + dis(can) + '></label><label>ชื่อคลิป (ว่าง = "คลิปแนะนำโครงการ")<input data-pe-v="videoTitle" maxlength="80" value="' + esc(PE.videoTitle) + '" placeholder="เช่น รู้จักห้องเรียน SMT ใน 3 นาที"' + dis(can) + '></label></div>' +
      '<div class="sp-fg">' + SOC.map(function (x) { return '<label>' + x[1] + '<input data-pe-so="' + x[0] + '" maxlength="300" value="' + esc(PE.social[x[0]] || '') + '" placeholder="' + esc(x[2]) + '"' + dis(can) + '></label>'; }).join('') + '</div></div>' +
      '<div class="card sp-form"><h3 class="sp-h">' + ic('trophy') + ' ผลงานเด่น <span class="sp-mut">' + PE.featured.length + '/5</span></h3>' +
      (PE.featured.length ? '<div class="sp-fts">' + PE.featured.map(function (k, i) { var a = AWm[k]; return '<div class="sp-ft"><span class="sp-ftn">' + (i + 1) + '</span>' + (a && a.f ? '<img src="' + dThumb(a.f, 200) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : '<span class="sp-ftx">' + ic('award') + '</span>') + '<div><b>' + (a ? esc((a.award ? a.award + ' ' : '') + (a.competition || a.activity)) : 'ไม่พบเกียรติบัตรนี้แล้ว') + '</b><small>' + (a ? esc([a.level, thD(a.date)].filter(Boolean).join(' · ')) : '') + '</small></div>' +
        (can ? '<span class="sp-ftb"><button type="button" class="btn btn-ghost btn-sm" data-ft-up="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="เลื่อนขึ้น">' + ic('arrow-up') + '</button><button type="button" class="btn btn-ghost btn-sm" data-ft-del="' + i + '" aria-label="เอาออก">' + ic('xmark') + '</button></span>' : '') + '</div>'; }).join('') + '</div>'
        : '<p class="sp-mut">ยังไม่ได้เลือก — หน้าสาธารณะใช้รางวัลระดับสูงสุดล่าสุด 5 รายการให้เอง</p>') +
      '<p class="sp-mut">' + ic('star') + ' เลือกได้ที่แท็บ "กิจกรรมและผลงาน" (กดดาวที่เกียรติบัตร) · หน้าสาธารณะแสดงภาพเกียรติบัตรในกรอบทอง</p>' +
      (can ? '<div class="sp-save"><span class="sp-mut">' + (p.updatedAt ? 'แก้ไขล่าสุด ' + thD(p.updatedAt) : '') + '</span><button type="button" class="btn btn-success" data-pe-save>' + ic('check') + ' บันทึก</button></div>' : '') + '</div>' +
      prideHtml(can);
    el.innerHTML = h;
  }
  function prideHtml(can) {
    var L = G.prog.pride || [];
    return '<div class="card"><div class="sp-cohbar"><h3 class="sp-h" style="margin:0">' + ic('star') + ' ความภูมิใจของโรงเรียน <span class="sp-mut">' + L.length + ' ภาพ</span></h3>' + (can ? '<button type="button" class="btn btn-primary btn-sm" data-pr-add>' + ic('plus') + ' เพิ่มภาพ</button>' : '') + '</div>' +
      '<p class="sp-mut">โปสเตอร์แสดงความยินดีศิษย์เก่า (แนวตั้ง 4:5) · ภาพเก็บใน Google Drive ของโรงเรียน · หน้าโครงการแสดงล่าสุด 4 ภาพ ที่เหลืออยู่ในหน้ารวม · ภาพมีชื่อและหน้านักเรียน ต้องได้รับความยินยอมก่อนทุกครั้ง</p>' +
      (L.length ? '<div class="sp-prl">' + L.map(function (x) {
        return '<div class="sp-pri' + (x.hid ? ' hid' : '') + '"><img src="' + dThumb(x.f, 240) + '" alt="" referrerpolicy="no-referrer" loading="lazy"><div><b>' + esc(x.place) + '</b><small>' + esc([cohLabel(x.coh), x.y ? 'ปีการศึกษา ' + x.y : '', x.cap].filter(Boolean).join(' · ')) + '</small>' +
          '<small class="sp-mut">' + ic('circle-check') + ' ยืนยันความยินยอมแล้ว · อัปโดย ' + esc(x.by || '') + ' · ' + thD(x.at) + '</small></div>' + (x.hid ? '<span class="sp-src">ซ่อนอยู่</span>' : '') +
          (can ? '<span class="sp-ftb"><button type="button" class="btn btn-secondary btn-sm" data-pr-act="' + (x.hid ? 'show' : 'hide') + '|' + esc(x.id) + '">' + ic(x.hid ? 'eye' : 'eye-slash') + ' ' + (x.hid ? 'แสดง' : 'ซ่อน') + '</button><button type="button" class="btn btn-ghost btn-sm sp-del" data-pr-act="del|' + esc(x.id) + '" aria-label="ลบภาพ">' + ic('trash') + '</button></span>' : '') + '</div>';
      }).join('') + '</div>' : '<p class="sp-mut">ยังไม่มีภาพ</p>') + '</div>';
  }
  function peSync() {
    var el = tabEl(); if (!el || !PE) return;
    el.querySelectorAll('[data-pe]').forEach(function (i) { PE[i.getAttribute('data-pe')] = i.checked; });
    el.querySelectorAll('[data-pe-v]').forEach(function (i) { PE[i.getAttribute('data-pe-v')] = i.value.trim(); });
    el.querySelectorAll('[data-pe-so]').forEach(function (i) { PE.social[i.getAttribute('data-pe-so')] = i.value.trim(); });
  }
  async function peSave() {
    peSync();
    var bad = SOC.filter(function (x) { var v = PE.social[x[0]]; return v && !/^https:\/\/\S+$/.test(v); })[0];
    if (bad) { showToast('ลิงก์ ' + bad[1].replace(/ \(.*$/, '') + ' ต้องขึ้นต้นด้วย https://', true); return; }
    if (PE.video && !/(youtube\.com\/(watch\?(.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)[\w-]{11}/.test(PE.video) && !/^[\w-]{11}$/.test(PE.video)) { showToast('ลิงก์คลิปต้องเป็นลิงก์ YouTube', true); return; }
    var d = { alumni: PE.alumni, alumniYear: PE.alumniYear, prideOn: PE.prideOn, fbOn: PE.fbOn, social: PE.social, video: PE.video, videoTitle: PE.videoTitle, featured: PE.featured };
    if (G.role === 'admin' || G.role === 'head') { d.pub = PE.pub; d.parent = PE.parent; }
    try { await withProgress('กำลังบันทึก', function () { return apiCall('spSave', { id: G.prog.id, data: d }); }); } catch (e) { showToast(e.message, true); return; }
    showToast('บันทึกแล้ว — หน้าสาธารณะอัปเดตภายในไม่กี่นาที'); await reloadProg('pub');
  }
  async function reloadProg(tab) { var id = G.prog.id; PE = null; B = await apiCall('spBoot', {}); P = {}; st.tab = tab; await openProg(id); }
  // ผลงานเด่น: กดดาวในแท็บ "กิจกรรมและผลงาน" = บันทึกทันที
  async function toggleFeat(k) {
    var F = (G.prog.featured || []).slice(), i = F.indexOf(k);
    if (i !== -1) F.splice(i, 1); else { if (F.length >= 5) { showToast('เลือกผลงานเด่นได้สูงสุด 5 รายการ — เอารายการเดิมออกก่อน', true); return; } F.push(k); }
    try { await apiCall('spSave', { id: G.prog.id, data: { featured: F } }); } catch (e) { showToast(e.message, true); return; }
    G.prog.featured = F; PE = null; showToast(i !== -1 ? 'เอาออกจากผลงานเด่นแล้ว' : 'เพิ่มเป็นผลงานเด่นแล้ว (' + F.length + '/5)'); tabWorks(tabEl());
  }
  // เพิ่มภาพความภูมิใจ: ย่อภาพในเครื่อง (ด้านยาวสุด 1600 px · JPEG) แล้วส่งตรงเข้า Google Drive
  var PR = null;
  function prideModal() {
    var C = G.cohorts || [], ny = +G.year, yrs = []; for (var y = ny; y >= ny - 8; y--) yrs.push(String(y));
    if (!C.length) { showToast('ยังไม่มีรุ่น — เพิ่มรุ่นที่แท็บ "รุ่น" ก่อน', true); return; }
    PR = { blob: null };
    openModal('เพิ่มภาพความภูมิใจ', '<div class="sp-prf"><label class="sp-prp" id="prPick">' + ic('image') + '<span>เลือกภาพ<br>แนวตั้ง 4:5</span><input type="file" accept="image/*" id="prFile" hidden></label><div class="sp-fg" style="flex:1">' +
      '<label>รุ่น<select id="prCoh">' + C.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.label) + ' (เข้า ม.' + c.grade + ' ปี ' + esc(c.year) + ')</option>'; }).join('') + '</select></label>' +
      '<label>ปีการศึกษาที่สอบติด / ได้ทุน<select id="prY">' + yrs.map(function (y) { return '<option>' + y + '</option>'; }).join('') + '</select></label></div></div>' +
      '<label class="sp-full">ที่เรียนต่อ / ทุน<input id="prPlace" maxlength="120" placeholder="เช่น แพทยศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย"></label>' +
      '<label class="sp-full">คำบรรยาย (ไม่บังคับ)<input id="prCap" maxlength="120" placeholder="เช่น รอบ Portfolio"></label>' +
      '<label class="sp-consent"><input type="checkbox" id="prOk"><span><b>ได้รับความยินยอมจากนักเรียนและผู้ปกครองแล้ว</b><br>ภาพนี้มีชื่อและหน้านักเรียน จะแสดงบนหน้าสาธารณะ · ระบบบันทึกชื่อผู้อัปและเวลา · ถ้าภายหลังขอให้เอาออก กดซ่อนหรือลบได้ทันที</span></label>',
      '<button type="button" class="btn btn-secondary" data-sp-close>ยกเลิก</button><button type="button" class="btn btn-success" data-pr-go>' + ic('check') + ' บันทึก</button>');
  }
  function shrink(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error('อ่านภาพไม่ได้')); }, 'image/jpeg', 0.86); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('อ่านไฟล์ภาพนี้ไม่ได้ ลองไฟล์อื่น')); }; im.src = u;
    });
  }
  mb.addEventListener('change', async function (e) {
    if (e.target.id !== 'prFile' || !PR) return; var f = e.target.files && e.target.files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) { showToast('เลือกได้เฉพาะไฟล์ภาพ', true); return; }
    try { PR.blob = await shrink(f); } catch (er) { showToast(er.message, true); return; }
    var pk = document.getElementById('prPick'); pk.classList.add('has'); pk.style.backgroundImage = 'url(' + URL.createObjectURL(PR.blob) + ')'; pk.querySelector('span').textContent = 'เปลี่ยนภาพ';
  });
  async function prideGo() {
    var q = { id: G.prog.id, coh: document.getElementById('prCoh').value, y: document.getElementById('prY').value, place: document.getElementById('prPlace').value.trim(), cap: document.getElementById('prCap').value.trim(), consent: document.getElementById('prOk').checked };
    if (!PR.blob) { showToast('กรุณาเลือกภาพ', true); return; }
    if (!q.place) { showToast('กรุณาใส่ที่เรียนต่อหรือทุนที่ได้รับ', true); return; }
    if (!q.consent) { showToast('กรุณาติ๊กยืนยันว่าได้รับความยินยอมแล้ว', true); return; }
    var f = new File([PR.blob], 'pride.jpg', { type: 'image/jpeg' });
    var r = await withProgress('กำลังอัปภาพลง Google Drive', async function (pr) {
      var fp = await apiCall('spPridePrepare', Object.assign({}, q, { fileName: f.name, mimeType: f.type, fileSize: f.size }, directUploadParams()));
      var u = await sendPreparedFileProgress(fp, f, pr, 5, 92, 'กำลังอัปภาพ', { mimeType: f.type });
      return apiCall('spPrideFinalize', Object.assign({}, q, { fileRefId: fp.fileRefId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, via: u.via, fallbackReason: u.fallbackReason || '' }));
    }, { successLabel: 'เพิ่มภาพแล้ว', upload: true });
    if (r.ok) { PR = null; closeModal(); G.prog.pride = r.data.pride; tabPub(tabEl()); }
  }
  async function prideAct(v) {
    var q = v.split('|'), act = q[0];
    if (act === 'del' && !(await askConfirm('ลบภาพนี้? ภาพจะถูกย้ายลงถังขยะของ Google Drive และหายจากหน้าสาธารณะ', 'ลบภาพ'))) return;
    try { var r = await apiCall('spPrideSet', { id: G.prog.id, pid: q[1], act: act }); G.prog.pride = r.pride; } catch (e) { showToast(e.message, true); return; }
    showToast(act === 'del' ? 'ลบภาพแล้ว' : act === 'hide' ? 'ซ่อนภาพแล้ว' : 'แสดงภาพแล้ว'); peSync(); tabPub(tabEl());
  }

  // ---------- ผู้ปกครอง ----------
  async function tabPar(el) {
    var C = await part('codes');
    var h = (C.parent ? '<div class="sp-okbox">' + ic('circle-check') + ' เปิดช่องผู้ปกครองอยู่ — ผู้ปกครองเข้าที่หน้าสาธารณะ ปุ่ม "ผู้ปกครอง"</div>' : '<div class="sp-warn">' + ic('circle-info') + ' ยังไม่เปิดช่องผู้ปกครอง — สร้างและพิมพ์รหัสเตรียมไว้ก่อนได้ แล้วเปิดที่แท็บ "ข้อมูลโครงการ"</div>') +
      '<p class="sp-mut">ผู้ปกครองใช้ <b>รหัสนักเรียน</b> คู่กับ <b>รหัสผู้ปกครอง</b> (6 ตัว) เห็นเฉพาะข้อมูลบุตรหลานคนเดียว: การมาเรียน (คาบสอน) คะแนนพฤติกรรม และการมาสาย · กรอกผิด 5 ครั้ง ระบบพัก 15 นาที · ถ้ารหัสหลุด กด "สร้างใหม่" รหัสเดิมจะใช้ไม่ได้ทันที</p>';
    h += C.rooms.map(function (r) {
      var n = r.list.filter(function (x) { return x.pcode; }).length;
      return '<div class="card sp-pc"><div class="sp-pch"><b>' + esc(r.name) + '</b><span class="sp-mut">มีรหัสแล้ว ' + n + '/' + r.list.length + ' คน</span><span class="sp-sp"></span>' +
        (n < r.list.length ? '<button type="button" class="btn btn-primary btn-sm" data-pc-gen="' + esc(r.id) + '">' + ic('key') + ' สร้างรหัสที่ยังไม่มี</button>' : '') +
        (n ? '<button type="button" class="btn btn-secondary btn-sm" data-pc-print="' + esc(r.id) + '">' + ic('print') + ' พิมพ์ใบแจ้งรหัส</button><button type="button" class="btn btn-ghost btn-sm" data-pc-regen="' + esc(r.id) + '">' + ic('rotate') + ' สร้างใหม่ทั้งห้อง</button>' : '') + '</div>' +
        (st.open['pc' + r.id] ? '<div class="sp-tw"><table class="sp-tbl"><thead><tr><th>เลขที่</th><th>ชื่อ</th><th>รหัสนักเรียน</th><th>รหัสผู้ปกครอง</th><th></th></tr></thead><tbody>' + r.list.map(function (x) { return '<tr><td>' + esc(x.no) + '</td><td>' + esc(x.name) + '</td><td>' + esc(x.code) + '</td><td><code>' + (x.pcode ? esc(x.pcode) : '<span class="sp-mut">–</span>') + '</code></td><td>' + (x.pcode ? '<button type="button" class="btn btn-ghost btn-sm" data-pc-one="' + esc(r.id) + '|' + esc(x.sid) + '">' + ic('rotate') + ' สร้างใหม่</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
        '<button type="button" class="sp-lnk" data-pc-open="' + esc(r.id) + '">' + (st.open['pc' + r.id] ? 'ซ่อนรายชื่อ' : 'ดูรายชื่อและรหัส') + '</button></div>';
    }).join('');
    el.innerHTML = C.rooms.length ? h : '<div class="card sp-empty">' + ic('door-open') + '<p>ยังไม่ได้เลือกห้องของโครงการ</p></div>';
  }
  async function genCodes(roomId, regen, sids) {
    try { await withProgress('กำลังสร้างรหัส', function () { return apiCall('spCodesGen', { id: G.prog.id, roomId: roomId, regen: !!regen, sids: sids || null }); }); } catch (e) { showToast(e.message, true); return; }
    delete P.codes; showToast('สร้างรหัสแล้ว'); showTab();
  }
  async function printCodes(roomId) {
    var C = await part('codes'), r = C.rooms.filter(function (x) { return x.id === roomId; })[0]; if (!r) return;
    var url = pubUrl(G.prog.id), L = r.list.filter(function (x) { return x.pcode; });
    var w = window.open('', '_blank'); if (!w) { showToast('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาตป๊อปอัปแล้วลองใหม่', true); return; }
    w.document.write('<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รหัสผู้ปกครอง ' + esc(r.name) + '</title><style>body{font-family:Sarabun,"Noto Sans Thai",sans-serif;margin:12mm}h1{font-size:16px;margin:0 0 8px}.g{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.s{border:1px dashed #555;border-radius:6px;padding:4mm 5mm;font-size:13px;line-height:1.6;break-inside:avoid}.s b{font-size:15px}.c{font-family:monospace;font-size:17px;letter-spacing:2px;font-weight:700}.u{font-size:11px;color:#444;word-break:break-all}@media print{h1{display:none}body{margin:8mm}}</style></head><body>' +
      '<h1>ใบแจ้งรหัสผู้ปกครอง ' + esc(G.prog.name) + ' ' + esc(r.name) + ' (' + L.length + ' ใบ) — ตัดตามเส้นประ</h1><div class="g">' +
      L.map(function (x) { return '<div class="s"><div>' + esc(G.prog.name) + ' · ' + esc(r.name) + ' เลขที่ ' + esc(x.no) + '</div><b>' + esc(x.name) + '</b><div>รหัสนักเรียน <span class="c">' + esc(x.code) + '</span></div><div>รหัสผู้ปกครอง <span class="c">' + esc(x.pcode) + '</span></div><div class="u">ดูข้อมูลบุตรหลาน: ' + esc(url) + ' แล้วกดปุ่ม "ผู้ปกครอง" · โปรดเก็บรหัสนี้เป็นความลับ</div></div>'; }).join('') + '</div></body></html>');
    w.document.close(); setTimeout(function () { try { w.focus(); w.print(); } catch (e) { /* ข้าม */ } }, 400);
  }

  // ---------- เลือกอัลบั้ม ----------
  async function pickAlbum(q) {
    var r; try { r = await apiCall('spAlbums', { q: q || '' }); } catch (e) { showToast(e.message, true); return; }
    r.albums.forEach(function (a) { ALB[a.id] = a.title; });
    var html = '<div class="sp-asr"><input type="search" id="spAlbQ" placeholder="ค้นหาชื่ออัลบั้ม" value="' + esc(q || '') + '"><button type="button" class="btn btn-secondary btn-sm" data-alb-q>' + ic('magnifying-glass') + ' ค้นหา</button></div>' +
      (r.albums.length ? '<div class="sp-apl">' + r.albums.map(function (a) { var on = (ED.albums || []).indexOf(a.id) !== -1; return '<button type="button" class="' + (on ? 'on' : '') + '" data-alb-pick="' + esc(a.id) + '"' + (on ? ' disabled' : '') + '><b>' + esc(a.title) + '</b><small>' + thD(a.eventDate) + ' · ' + (a.isPublic ? ic('globe') + ' สาธารณะ' : ic('lock') + ' เฉพาะในระบบ') + (on ? ' · เลือกแล้ว' : '') + '</small></button>'; }).join('') + '</div>' : '<p class="sp-mut">ไม่พบอัลบั้ม</p>');
    openModal('เลือกอัลบั้มจากคลังรูปภาพ', html, '<button type="button" class="btn btn-secondary" data-sp-close>ปิด</button>');
  }
  document.getElementById('spModalBody').addEventListener('click', function (e) {
    var t;
    if (e.target.closest('[data-alb-q]')) { pickAlbum(document.getElementById('spAlbQ').value); return; }
    if ((t = e.target.closest('[data-alb-pick]'))) { sync(); ED.albums = (ED.albums || []).concat([t.getAttribute('data-alb-pick')]).slice(0, 30); closeModal(); tabInfo(tabEl()); }
  });
  document.getElementById('spModalBody').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'spAlbQ') { e.preventDefault(); pickAlbum(e.target.value); } });
  document.getElementById('spModalActions').addEventListener('click', async function (e) {
    if (e.target.closest('[data-pr-go]') && PR) { prideGo(); return; }
    var t = e.target.closest('[data-new-go]');
    if (t) {
      var nm = document.getElementById('spNewName').value.trim(); if (!nm) { showToast('กรุณาใส่ชื่อโครงการ', true); return; }
      t.disabled = true;
      try { var r = await apiCall('spSave', { data: { name: nm, short: document.getElementById('spNewShort').value.trim(), level: document.getElementById('spNewLv').value, after3: document.getElementById('spNewA3').value } }); closeModal(); B = await apiCall('spBoot', {}); st.tab = 'info'; openProg(r.id); showToast('เพิ่มโครงการแล้ว — กรอกข้อมูลต่อได้เลย'); }
      catch (er) { t.disabled = false; showToast(er.message, true); }
    }
  });

  // ---------- เหตุการณ์ ----------
  body.addEventListener('click', async function (e) {
    var t;
    if ((t = e.target.closest('[data-sp-f]'))) { st.f = t.getAttribute('data-sp-f'); renderList(); return; }
    if ((t = e.target.closest('[data-sp-open]'))) { st.tab = 'ov'; openProg(t.getAttribute('data-sp-open')); return; }
    if (e.target.closest('[data-sp-back]')) { renderList(); return; }
    if (e.target.closest('[data-sp-roster]')) { rosterModal(); return; } // 2.54.0
    if ((t = e.target.closest('[data-sp-tab]'))) { if (st.tab === 'info') sync(); if (st.tab === 'pub') peSync(); st.tab = t.getAttribute('data-sp-tab'); body.querySelectorAll('[data-sp-tab]').forEach(function (b) { b.classList.toggle('on', b === t); }); showTab(); return; }
    if (e.target.closest('[data-sp-new]')) {
      openModal('เพิ่มโครงการห้องเรียนพิเศษ', '<div class="sp-fg"><label>ชื่อโครงการ<input id="spNewName" maxlength="80" placeholder="เช่น ห้องเรียนพิเศษวิทยาศาสตร์ - คณิตศาสตร์"></label><label>ชื่อย่อ<input id="spNewShort" maxlength="24" placeholder="เช่น วิทย์-คณิต"></label>' +
        '<label>ระดับชั้น<select id="spNewLv"><option value="both">ม.ต้น และ ม.ปลาย</option><option value="lower">ม.ต้น</option><option value="upper">ม.ปลาย</option></select></label><label>เมื่อจบ ม.3<select id="spNewA3"><option value="exam">สอบเข้าใหม่ (เริ่มรุ่น ม.4)</option><option value="continue">เรียนต่อถึง ม.6</option></select></label></div><p class="sp-mut">เพิ่มแล้วเพิ่มรุ่น (ม.1 / ม.4 ปีที่เข้า · รุ่นนำร่อง / รุ่นจริง) ที่แท็บ "รุ่น" และเลือกหัวหน้าโครงการ และรายละเอียดอื่นต่อได้ที่แท็บ "ข้อมูลโครงการ"</p>',
        '<button type="button" class="btn btn-secondary" data-sp-close>ยกเลิก</button><button type="button" class="btn btn-success" data-new-go>' + ic('check') + ' เพิ่มโครงการ</button>');
      return;
    }
    if ((t = e.target.closest('[data-sp-room]'))) { var rid = t.getAttribute('data-sp-room'); st.open[rid] = !st.open[rid]; tabRooms(tabEl()); return; }
    if ((t = e.target.closest('[data-sp-tt]'))) { st.ttRoom = t.getAttribute('data-sp-tt'); tabTt(tabEl()); return; }
    if ((t = e.target.closest('[data-col]'))) { sync(); ED.color = t.getAttribute('data-col'); tabInfo(tabEl()); return; }
    if ((t = e.target.closest('[data-icn]'))) { sync(); ED.icon = t.getAttribute('data-icn'); tabInfo(tabEl()); return; }
    if ((t = e.target.closest('[data-asst-del]'))) { sync(); var did = t.getAttribute('data-asst-del'); ED.assistants = ED.assistants.filter(function (x) { return x !== did; }); tabInfo(tabEl()); return; }
    if (e.target.closest('[data-hl-add]')) { sync(); ED.highlights = (ED.highlights || []).concat([{ i: 'star', t: '', d: '' }]); tabInfo(tabEl()); return; }
    if ((t = e.target.closest('[data-hl-del]'))) { sync(); ED.highlights.splice(+t.getAttribute('data-hl-del'), 1); tabInfo(tabEl()); return; }
    if (e.target.closest('[data-alb-add]')) { sync(); pickAlbum(''); return; }
    if ((t = e.target.closest('[data-alb-del]'))) { sync(); var aid = t.getAttribute('data-alb-del'); ED.albums = ED.albums.filter(function (x) { return x !== aid; }); tabInfo(tabEl()); return; }
    if (e.target.closest('[data-sp-save]')) { save(); return; }
    if (e.target.closest('[data-coh-add]')) { cohModal(null); return; }
    if ((t = e.target.closest('[data-coh-edit]'))) { var cid = t.getAttribute('data-coh-edit'); cohModal((G.cohorts || []).filter(function (x) { return x.id === cid; })[0]); return; }
    if ((t = e.target.closest('[data-aw-f]'))) { st.awF = t.getAttribute('data-aw-f'); tabWorks(tabEl()); return; }
    if ((t = e.target.closest('[data-feat]'))) { toggleFeat(t.getAttribute('data-feat')); return; }
    if (e.target.closest('[data-pe-save]')) { peSave(); return; }
    if ((t = e.target.closest('[data-ft-del]'))) { peSync(); PE.featured.splice(+t.getAttribute('data-ft-del'), 1); tabPub(tabEl()); return; }
    if ((t = e.target.closest('[data-ft-up]'))) { peSync(); var fi = +t.getAttribute('data-ft-up'); if (fi > 0) { var fx = PE.featured.splice(fi, 1)[0]; PE.featured.splice(fi - 1, 0, fx); } tabPub(tabEl()); return; }
    if (e.target.closest('[data-pr-add]')) { peSync(); prideModal(); return; }
    if ((t = e.target.closest('[data-pr-act]'))) { prideAct(t.getAttribute('data-pr-act')); return; }
    if (e.target.closest('[data-sp-del]')) {
      if (!(await askConfirm('ลบโครงการ "' + G.prog.name + '" ? ข้อมูลโครงการและการตั้งค่าหน้าสาธารณะจะหายไป (รายชื่อนักเรียน เกียรติบัตร อัลบั้มเดิมไม่ถูกลบ)', 'ลบโครงการ'))) return;
      try { await apiCall('spDelete', { id: G.prog.id }); } catch (er) { showToast(er.message, true); return; }
      showToast('ลบโครงการแล้ว'); B = await apiCall('spBoot', {}); renderList(); return;
    }
    if ((t = e.target.closest('[data-pc-gen]'))) { genCodes(t.getAttribute('data-pc-gen'), false); return; }
    if ((t = e.target.closest('[data-pc-regen]'))) { if (await askConfirm('สร้างรหัสผู้ปกครองใหม่ทั้งห้อง? รหัสเดิมที่แจกไปแล้วจะใช้ไม่ได้ทันที ต้องพิมพ์แจกใหม่', 'สร้างรหัสใหม่ทั้งห้อง')) genCodes(t.getAttribute('data-pc-regen'), true); return; }
    if ((t = e.target.closest('[data-pc-one]'))) { var q = t.getAttribute('data-pc-one').split('|'); if (await askConfirm('สร้างรหัสผู้ปกครองใหม่ให้นักเรียนคนนี้? รหัสเดิมจะใช้ไม่ได้ทันที', 'สร้างรหัสใหม่')) genCodes(q[0], true, [q[1]]); return; }
    if ((t = e.target.closest('[data-pc-print]'))) { printCodes(t.getAttribute('data-pc-print')); return; }
    if ((t = e.target.closest('[data-pc-open]'))) { st.open['pc' + t.getAttribute('data-pc-open')] = !st.open['pc' + t.getAttribute('data-pc-open')]; tabPar(tabEl()); return; }
  });
  body.addEventListener('change', function (e) {
    if (e.target.id === 'spAsstAdd' && e.target.value) { sync(); ED.assistants = (ED.assistants || []).concat([e.target.value]).slice(0, 8); tabInfo(tabEl()); return; }
    if (e.target.id === 'spAlY') { st.alYear = e.target.value; tabWorks(tabEl()); return; }
    if (e.target.getAttribute('data-e') === 'status' || e.target.getAttribute('data-adm') === 'on') { sync(); tabInfo(tabEl()); return; }
    if (e.target.getAttribute('data-hl') === 'i') { sync(); tabInfo(tabEl()); return; }
    if (e.target.hasAttribute('data-room')) e.target.closest('label').classList.toggle('on', e.target.checked);
  });
  window.addEventListener('hashchange', function () { var h = location.hash.replace(/^#/, ''); if (!h && st.id) renderList(); else if (h && h !== st.id && B) openProg(h); });
  boot();
})();
