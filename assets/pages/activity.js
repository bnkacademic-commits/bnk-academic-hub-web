/* 2.43.0: หน้าสาธารณะ "กิจกรรมโรงเรียน" (activity.html · ไม่ต้องล็อกอิน) — 2.45.0: หน้าแรก = ปฏิทินกิจกรรม (ปีการศึกษา/ภาคเรียน) · สมัครเป็นผู้เข้าร่วม · ดูกลุ่ม/ฐานของฉัน
 * ?e=<id> = หน้างาน · #i=<itemId> = รายละเอียดกิจกรรมย่อย + สมัคร (เลือกห้อง → เลือกชื่อ → ยืนยัน) */
(function () {
  mountFooter({ compact: true });
  applyBranding();
  var root = document.getElementById('acRoot');
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var DW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
  var KIND = { single: 'เดี่ยว', team: 'ทีม', none: 'ไม่ต้องสมัคร' };
  var D = null, FLT = 'all', REG = null, DONE = null, SCHOOL = '', PAST = false;
  // 2.45.5: หน้าตาการ์ด — ลาย (pt-*) · การ์ดใหญ่ · ภาพปก (โหลดทีหลังทีละภาพ)
  var CVC = {};
  function lookCls(L) { L = L || {}; return L.cvf ? ' has-cv cv-on' : L.cv ? ' has-cv' : L.pat ? ' pt-' + L.pat : ''; } // ภาพปกใช้แทนลาย
  // 2.45.6: ภาพปกใน Google Drive = ใส่ URL ภาพย่อของ Drive ตรง ๆ (ไม่ต้องเรียกเซิร์ฟเวอร์) · แบบเก่า (KV) โหลดทีหลัง
  function cvAttr(id, L, sz) { if (L && L.cvf) return ' style="background-image:url(&quot;https://lh3.googleusercontent.com/d/' + esc(L.cvf) + '=w' + (sz === 's' ? 640 : 1600) + '&quot;)"'; return L && L.cv ? ' data-cv="' + esc(id) + '" data-cvs="' + sz + '" data-cvv="' + L.cv + '"' : ''; }
  function loadCovers() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-cv]'), async function (el) {
      var k = el.getAttribute('data-cv') + '|' + el.getAttribute('data-cvs') + '|' + el.getAttribute('data-cvv');
      try { if (!CVC[k]) CVC[k] = apiCall('publicEvCover', { id: el.getAttribute('data-cv'), s: el.getAttribute('data-cvs') }); var r = await CVC[k]; if (r && r.url) { el.style.backgroundImage = 'url("' + r.url + '")'; el.classList.add('cv-on'); } } catch (e) { /* ไม่มีภาพปก = ใช้สี/ลายตามเดิม */ }
    });
  }
  function dayDiff(a, b) { return Math.round((d8(b) - d8(a)) / 864e5); }
  var evId = new URLSearchParams(location.search).get('e') || '';
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function d8(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function thD(s, dow) { if (!s) return ''; var d = d8(s); return (dow ? DW[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MS[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  function thShort(s) { if (!s) return ''; var d = d8(s); return d.getDate() + ' ' + MS[d.getMonth()]; }
  function thRange(a, b) { if (!b || b === a) return thD(a, true); var x = d8(a), y = d8(b); return x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? x.getDate() + '–' + y.getDate() + ' ' + MS[y.getMonth()] + ' ' + (y.getFullYear() + 543) : thD(a) + ' – ' + thD(b); }
  function thDT(s) { return s ? thShort(s.slice(0, 10)) + ' ' + (d8(s.slice(0, 10)).getFullYear() + 543) + ' ' + s.slice(11, 16) + ' น.' : ''; }
  function lvTxt(L) { if (!L || !L.length || L.length === 6) return 'ทุกระดับ'; var s = L.join(''); if (s === '123') return 'ม.ต้น'; if (s === '456') return 'ม.ปลาย'; if (L.length > 1 && +L[L.length - 1] - +L[0] === L.length - 1) return 'ม.' + L[0] + '–ม.' + L[L.length - 1]; return L.map(function (x) { return 'ม.' + x; }).join(', '); }
  var RS = ['ชนะเลิศ', 'รองชนะเลิศอันดับ 1', 'รองชนะเลิศอันดับ 2', 'รองชนะเลิศอันดับ 3', 'ชมเชย'];
  function resTag(v) { var i = RS.indexOf(v); return '<span class="ev-res r' + (i < 0 ? 4 : i) + '">' + (i >= 0 && i < 4 ? ic(i === 0 ? 'fa-trophy' : 'fa-medal') + ' ' : '') + esc(v) + '</span>'; }
  function unit(it) { return it.kind === 'team' ? 'ทีม' : 'คน'; }
  function stateTag(it) {
    if (it.state === 'open') return '<span class="ev-sp sp-o">' + (it.regTo ? 'เปิดรับสมัคร ถึง ' + esc(thShort(it.regTo.slice(0, 10))) : 'เปิดรับสมัคร') + '</span>';
    if (it.state === 'soon') return '<span class="ev-sp sp-s">เปิดรับ ' + esc(thShort(it.regFrom.slice(0, 10))) + ' ' + esc(it.regFrom.slice(11, 16)) + ' น.</span>';
    if (it.state === 'full') return '<span class="ev-sp sp-f">เต็มแล้ว</span>';
    if (PAST && it.kind !== 'none') return '<span class="ev-sp sp-d">' + ic('fa-flag-checkered') + ' จบแล้ว</span>'; // 2.45.5: งานจบแล้ว ไม่ขึ้นป้ายแดง
    if (it.state === 'closed') return '<span class="ev-sp sp-c">ปิดรับสมัครแล้ว</span>';
    return '';
  }
  function quotaTag(it) {
    if (it.kind === 'none') return '';
    if (it.quotaTotal && it.state === 'open') { var left = it.quotaTotal - it.n; if (left <= Math.max(3, Math.ceil(it.quotaTotal * .2))) return '<span class="ev-sp sp-f">เหลือ ' + left + ' ' + unit(it) + '</span>'; }
    if (it.quotaRoom) return '<span class="ev-sp sp-q">ห้องละ ' + it.quotaRoom + ' ' + unit(it) + '</span>';
    return '';
  }

  // ---------- ปฏิทินกิจกรรม (2.45.0) — เลือกปีการศึกษา / ภาคเรียน ----------
  var CAL = { year: '', term: '' };
  var TMF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  async function showList() {
    document.title = 'ปฏิทินกิจกรรมโรงเรียน';
    var q = new URLSearchParams(location.search); if (!CAL.year) { CAL.year = q.get('y') || ''; CAL.term = q.get('t') || ''; }
    root.innerHTML = '<div class="loading" style="margin-top:30px">กำลังโหลด...</div>';
    try { var r = await apiCall('publicEvCal', { year: CAL.year, term: CAL.term }); } catch (e) { root.innerHTML = '<div class="error-box" style="margin-top:20px">' + esc(e.message) + '</div>'; return; }
    CAL.year = r.year; CAL.term = r.term;
    var L = r.events || [], up = L.filter(function (e) { return e.dateTo >= r.today; }), past = L.filter(function (e) { return e.dateTo < r.today; }).reverse();
    function row(e, p) {
      var tags = e.prep ? '<span class="ev-sp sp-s">' + ic('fa-hourglass-half') + ' กำลังเตรียม</span>' : [e.items ? '<span class="ev-sp sp-q">' + e.items + ' รายการ</span>' : '', e.camp ? '<span class="ev-sp sp-o">' + ic('fa-users') + ' ผู้เข้าร่วม</span>' : '',
        p && e.winners ? '<span class="ev-sp sp-f">' + ic('fa-trophy') + ' ประกาศผลแล้ว</span>' : '', p && e.album ? '<span class="ev-sp sp-q">' + ic('fa-images') + ' รูป</span>' : '', p && e.cert ? '<span class="ev-sp sp-o">' + ic('fa-award') + ' เกียรติบัตร</span>' : '', e.survey ? '<span class="ev-sp sp-s">' + ic('fa-face-smile') + ' แบบประเมิน</span>' : ''].join('');
      // 2.45.5: ป้ายสรุปการรับสมัคร · แถบนับวัน · ลาย / การ์ดใหญ่ / ภาพปก
      var L = e.look || {}, g = e.reg, big = !!L.big && !e.prep, st = '', rib = '';
      if (!e.prep && !p && g && g.open) st = '<span class="ev-sp sp-o">' + ic('fa-door-open') + ' เปิดรับสมัคร ' + g.open + ' รายการ' + (g.soon ? ' · เร็ว ๆ นี้ ' + g.soon : '') + '</span>';
      else if (!e.prep && !p && g && g.soon) st = '<span class="ev-sp sp-s">' + ic('fa-hourglass-start') + ' เปิดรับ ' + esc(thShort(g.openAt.slice(0, 10)) || 'เร็ว ๆ นี้') + '</span>';
      if (p) st = '<span class="ev-sp sp-d">' + ic('fa-flag-checkered') + ' จบแล้ว</span>';
      if (!e.prep && !p) { var td = r.today, dd = dayDiff(td, e.dateFrom); rib = td >= e.dateFrom && td <= e.dateTo ? 'กำลังจัดอยู่' : g && g.open && g.closeAt ? 'ปิดรับ ' + thShort(g.closeAt.slice(0, 10)) : dd === 1 ? 'พรุ่งนี้' : dd > 1 && dd <= 60 ? 'อีก ' + dd + ' วัน' : ''; }
      var inner = '<span class="bn' + lookCls(L) + '"' + cvAttr(e.id, L, big ? 'l' : 's') + '>' + (e.icon ? '<span class="ei">' + esc(e.icon) + '</span>' : ic('fa-calendar-day')) + (rib ? '<span class="ac-rib">' + esc(rib) + '</span>' : '') + '</span><span class="t"><b>' + esc(e.title) + '</b><small>' + esc(thRange(e.dateFrom, e.dateTo)) + (e.place ? ' · ' + esc(e.place) : '') + '</small><span class="ac-tags">' + st + tags + '</span></span>';
      return e.prep ? '<div class="ac-ev prep" style="--ec:' + esc(e.color || '#94a3b8') + '">' + inner + '</div>' : '<a class="ac-ev' + (p ? ' past' : '') + (big ? ' big' : '') + '" href="activity.html?e=' + encodeURIComponent(e.id) + '" style="--ec:' + esc(e.color) + '">' + inner + (big ? '' : '<span class="go">' + ic('fa-chevron-right') + '</span>') + '</a>';
    }
    function byMonth(list, p) { var out = '', last = ''; list.forEach(function (e) { var m = e.dateFrom.slice(0, 7); if (m !== last) { last = m; var d = d8(e.dateFrom); out += '<div class="ac-mh">' + TMF[d.getMonth()] + ' ' + (d.getFullYear() + 543) + '</div>'; } out += row(e, p); }); return out; }
    root.innerHTML = '<div class="ac-pagehead"><h1>' + ic('fa-calendar-days') + ' ปฏิทินกิจกรรมโรงเรียน</h1><p>' + (SCHOOL ? esc(SCHOOL) + ' · ' : '') + 'กดกิจกรรมเพื่อดูรายละเอียด สมัคร ดูผล รูป และเกียรติบัตร</p></div>' +
      '<div class="ac-calf"><select id="acY" aria-label="ปีการศึกษา">' + r.years.map(function (y) { return '<option' + (y === r.year ? ' selected' : '') + '>' + esc(y) + '</option>'; }).join('') + '</select>' +
      [['1', 'ภาคเรียนที่ 1'], ['2', 'ภาคเรียนที่ 2'], ['all', 'ทั้งปี']].map(function (t) { return '<button type="button" class="ac-chip' + (r.term === t[0] ? ' on' : '') + '" data-term="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="ac-h"><h2>กำลังจะมาถึง</h2><small>' + up.length + ' กิจกรรม</small></div>' + (up.length ? byMonth(up) : '<div class="ac-empty">' + ic('fa-calendar-xmark') + 'ยังไม่มีกิจกรรมที่กำลังจะมาถึงในช่วงนี้</div>') +
      (past.length ? '<div class="ac-h"><h2>ผ่านไปแล้ว</h2><small>ดูผล · รูป · เกียรติบัตร</small></div>' + byMonth(past, 1) : '');
    loadCovers();
  }
  root.addEventListener('change', function (ev) { if (ev.target.id === 'acY') { CAL.year = ev.target.value; showList(); } });

  // ---------- หน้างาน ----------
  async function load() {
    try { D = await apiCall('publicEvGet', { id: evId }); }
    catch (e) { root.innerHTML = '<div class="ac-empty">' + ic('fa-circle-exclamation') + esc(e.message) + '<div style="margin-top:14px"><a href="activity.html">ดูกิจกรรมทั้งหมด</a></div></div>'; return false; }
    document.title = D.ev.title + ' — กิจกรรมโรงเรียน';
    document.documentElement.style.setProperty('--ec', D.ev.color || '#2563eb');
    PAST = !!(D.today && D.ev.dateTo && D.today > D.ev.dateTo);
    return true;
  }
  // ---------- 2.45.0: ผู้เข้าร่วม · ของฉัน (กลุ่ม/ฐาน) · แบบประเมิน · เกียรติบัตร ----------
  var J = { room: '', names: null, rooms: null, sel: '', out: null, done: '' };
  var PST = { open: ['sp-o', 'เปิดรับสมัคร'], soon: ['sp-s', 'ยังไม่เปิดรับสมัคร'], full: ['sp-f', 'รับครบแล้ว'], closed: ['sp-c', 'ปิดรับสมัครแล้ว'], staff: ['sp-q', 'ครูเป็นผู้กำหนดรายชื่อ'] };
  function extraHtml() {
    var h = '', P = D.ppl, M = D.mods || {};
    if (M.survey || D.certQ) h += '<div class="ac-quick">' + (M.survey ? '<a class="ac-qb sv" href="survey.html?e=' + encodeURIComponent(D.ev.id) + '">' + ic('fa-face-smile') + '<span><b>แบบประเมินความพึงพอใจ</b><small>ใช้เวลาไม่เกิน 1 นาที</small></span></a>' : '') +
      (D.certQ ? '<a class="ac-qb ct" href="certificate.html?a=' + encodeURIComponent(D.certQ) + '">' + ic('fa-award') + '<span><b>ค้นหาเกียรติบัตร</b><small>ของกิจกรรมนี้</small></span></a>' : '') + '</div>';
    if (!P) return h;
    var st = PST[P.state] || PST.staff;
    h += '<div class="ac-h"><h2>ผู้เข้าร่วม</h2><small>' + P.n + (P.pc.quotaTotal ? ' / ' + P.pc.quotaTotal : '') + ' คน</small></div><div class="ac-card ac-reg" id="acJoin">' + joinBox(st) + '</div>';
    if (P.list && P.list.length) h += '<details class="ac-card ac-plist"><summary>รายชื่อผู้เข้าร่วม ' + P.list.length + ' คน</summary><ul class="ac-list">' + P.list.map(function (x) { return '<li><span class="r">' + esc(x.room) + '</span><span class="n">' + esc(x.name) + '</span></li>'; }).join('') + '</ul></details>';
    if (D.plan && D.plan.slots && D.plan.slots.length && !(D.ev.schedule || []).length) h += '<div class="ac-h"><h2>กำหนดการ</h2></div><div class="ac-card ac-sched">' + D.plan.slots.map(function (x) { return '<div><b>' + esc((x.day ? thShort(x.day) + ' ' : '') + (x.t || '')) + '</b><span>' + esc(x.x) + '</span></div>'; }).join('') + '</div>';
    return h;
  }
  function joinBox(st) {
    var P = D.ppl, can = P.pc.self && P.state === 'open';
    var h = '<div class="ac-jst"><span class="ev-sp ' + st[0] + '">' + st[1] + '</span>' + (P.pc.self && P.pc.levels && P.pc.levels.length ? ' <small>รับ ' + P.pc.levels.map(function (l) { return 'ม.' + l; }).join(', ') + '</small>' : '') + (P.pc.self && P.pc.regTo ? ' <small>ปิดรับ ' + esc(thDT(P.pc.regTo)) + '</small>' : '') + '</div>';
    if (J.done) h += '<div class="ac-done">' + ic('fa-circle-check') + '<b>สมัครเข้าร่วมเรียบร้อย</b><div>' + esc(J.done) + '</div></div>';
    h += '<label class="l" for="acJR">' + (can ? 'สมัครเข้าร่วม / ' : '') + 'ตรวจสอบกลุ่มและฐานของฉัน — เลือกห้อง</label><select id="acJR"><option value="">' + (J.rooms ? '— เลือกห้อง —' : 'กำลังโหลด...') + '</option>' + (J.rooms || []).map(function (r) { return '<option value="' + esc(r.id) + '"' + (r.id === J.room ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('') + '</select>';
    if (J.room && J.typed && J.names !== null) h += '<label class="l" for="acJN">พิมพ์ชื่อ-สกุล ของคุณ</label><input type="text" id="acJN" maxlength="120" value="' + esc(J.sel) + '">'; // 2.54.0: โหมดพิมพ์ชื่อ
    else if (J.room) h += J.names === null ? '<div class="pj-mut">กำลังโหลดรายชื่อ...</div>' : '<label class="l" for="acJN">เลือกชื่อ</label><select id="acJN"><option value="">— เลือกชื่อ —</option>' + J.names.map(function (n) { return '<option' + (n === J.sel ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>';
    h += '<div class="ac-jbtn">' + (can ? '<button type="button" class="ac-go" data-join' + (J.sel ? '' : ' disabled') + '>' + ic('fa-user-plus') + ' สมัครเข้าร่วม</button>' : '') + '<button type="button" class="ac-go alt" data-mine' + (J.sel ? '' : ' disabled') + '>' + ic('fa-magnifying-glass') + ' ดูของฉัน</button></div>';
    if (J.out) {
      var o = J.out;
      h += '<div class="ac-mine">' + (!o.joined ? '<div class="ac-closed">' + ic('fa-circle-info') + esc(J.sel) + ' ยังไม่อยู่ในรายชื่อผู้เข้าร่วม</div>' :
        '<div class="ac-done" style="padding:8px 0">' + ic('fa-circle-check') + '<b>' + esc(J.sel) + ' เป็นผู้เข้าร่วม</b>' + (o.group ? '<div>กลุ่ม <span class="ev-gchip" style="--c:' + esc(o.group.c) + '">' + esc(o.group.n) + '</span></div>' : '') + '</div>' +
        (o.plan.length ? '<table class="ac-mt"><tr><th>เวลา</th><th>กิจกรรม</th><th>ฐาน</th></tr>' + o.plan.map(function (x) { return '<tr><td>' + esc((x.day ? thShort(x.day) + ' ' : '') + (x.t || '')) + '</td><td>' + esc(x.x) + '</td><td><b>' + esc(x.base || '—') + '</b></td></tr>'; }).join('') + '</table>' : '')) +
        (o.regs.length ? '<div class="l">กิจกรรมย่อยที่สมัคร</div><ul class="ac-list">' + o.regs.map(function (g) { return '<li><span class="n">' + esc(g.item) + (g.team ? ' · ทีม ' + esc(g.team) : '') + '</span>' + (g.result ? resTag(g.result) : '') + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    }
    return h;
  }
  function repaintJoin() { var b = document.getElementById('acJoin'); if (b) b.innerHTML = joinBox(PST[D.ppl.state] || PST.staff); }
  async function joinRooms() { if (J.rooms || !D || !D.ppl) return; try { J.rooms = (await apiCall('publicEvRooms', { evId: D.ev.id })).rooms; } catch (e) { J.rooms = []; } repaintJoin(); }
  root.addEventListener('change', async function (ev) {
    var t = ev.target;
    if (t.id === 'acJR') { J.room = t.value; J.sel = ''; J.out = null; J.names = t.value ? null : []; repaintJoin(); if (!t.value) return; try { var r = await apiCall('publicEvRooms', { evId: D.ev.id, room: t.value }); J.names = r.names; J.typed = !!r.typed; } catch (e) { J.names = []; showToast(e.message, true); } repaintJoin(); return; }
    if (t.id === 'acJN') { J.sel = t.value; J.out = null; repaintJoin(); }
  });
  root.addEventListener('click', function (ev) { // 2.47.0: เปลี่ยนรูปผลงาน
    var b = ev.target.closest('[data-wph]'); if (!b) return;
    var c = b.closest('.ac-wk'), im = c.querySelector('[data-wimg]'); if (im) im.src = 'https://lh3.googleusercontent.com/d/' + b.getAttribute('data-wph') + '=w900';
    c.querySelectorAll('[data-wph]').forEach(function (x) { x.classList.toggle('on', x === b); });
  });
  root.addEventListener('click', async function (ev) {
    var t = ev.target, tb = t.closest('[data-term]');
    if (tb) { CAL.term = tb.getAttribute('data-term'); showList(); return; }
    if (t.closest('[data-mine]') && J.sel) { try { J.out = await apiCall('publicEvMine', { id: D.ev.id, room: J.room, name: J.sel }); } catch (e) { showToast(e.message, true); } repaintJoin(); return; }
    if (t.closest('[data-join]') && J.sel) {
      if (!(await askConfirm('<div style="text-align:center">สมัครเข้าร่วม <b>' + esc(D.ev.title) + '</b><br><br>' + esc(J.sel) + '<br><span style="color:var(--text-muted)">' + esc(roomName(J.room)) + '</span></div>', 'สมัครเข้าร่วม'))) return;
      var r = await withProgress('กำลังสมัคร', function () { return apiCall('publicEvJoin', { id: D.ev.id, room: J.room, name: J.sel }); }, { successLabel: 'สมัครเรียบร้อย' });
      if (r.ok) { D = r.data; J.done = J.sel + ' · ' + roomName(J.room); J.out = null; showEvent(); joinRooms(); }
    }
  });
  function route() {
    var m = /^#i=([\w-]+)/.exec(location.hash || ''), it = m && D ? D.items.filter(function (x) { return x.id === m[1]; })[0] : null;
    if (it) showItem(it); else { showEvent(); if (D.ppl) { if (J.rooms) repaintJoin(); else joinRooms(); } }
  }
  function showEvent() {
    var e = D.ev, its = D.items;
    var open = its.filter(function (x) { return x.state === 'open'; }).length;
    var hasJ = its.some(function (x) { return !x.levels.length || x.levels.some(function (l) { return l <= '3'; }); }), hasS = its.some(function (x) { return !x.levels.length || x.levels.some(function (l) { return l >= '4'; }); });
    var chips = [['all', 'ทั้งหมด']]; if (open) chips.push(['open', 'เปิดรับสมัคร ' + open]); if (hasJ && hasS) { chips.push(['j', 'ม.ต้น']); chips.push(['s', 'ม.ปลาย']); }
    var shown = its.filter(function (x) {
      if (FLT === 'open') return x.state === 'open';
      if (FLT === 'j') return !x.levels.length || x.levels.some(function (l) { return l <= '3'; });
      if (FLT === 's') return !x.levels.length || x.levels.some(function (l) { return l >= '4'; });
      return true;
    });
    var LK = e.look || {};
    root.innerHTML = '<header class="ac-hero' + lookCls(LK) + '"' + cvAttr(e.id, LK, 'l') + '><small>' + esc([SCHOOL, 'กิจกรรมโรงเรียน'].filter(Boolean).join(' · ')) + '</small>' + (e.icon && !LK.cv ? '<span class="e">' + esc(e.icon) + '</span>' : '') + '<h1>' + esc(e.title) + '</h1>' + (e.sub ? '<p>' + esc(e.sub) + '</p>' : '') + '</header>' +
      (PAST ? '<div class="ac-donebox">' + ic('fa-flag-checkered') + '<div><b>กิจกรรมนี้จบแล้ว · ' + esc(thD(e.dateTo)) + '</b><small>ดูผลการแข่งขัน รูปกิจกรรม และค้นหาเกียรติบัตรได้ในหน้านี้</small></div></div>' : '') +
      '<div class="ac-card ac-info"><div>' + ic('fa-calendar-days') + '<span>' + esc(thRange(e.dateFrom, e.dateTo)) + (e.timeText ? ' · ' + esc(e.timeText) : '') + '</span></div>' + (e.place ? '<div>' + ic('fa-location-dot') + '<span>' + esc(e.place) + '</span></div>' : '') + (e.host ? '<div>' + ic('fa-user-group') + '<span>' + esc(e.host) + '</span></div>' : '') +
      (e.info ? '<div>' + ic('fa-circle-info') + '<span class="ev-pre" style="margin:0">' + esc(e.info) + '</span></div>' : '') + '</div>' +
      extraHtml() +
      (its.length ? '<div class="ac-h"><h2>กิจกรรมย่อย / การแข่งขัน</h2><small>' + its.length + ' รายการ</small></div>' +
        (chips.length > 1 ? '<div class="ac-chips">' + chips.map(function (c) { return '<button type="button" class="ac-chip' + (FLT === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' : '') +
        shown.map(function (it) {
          var meta = [lvTxt(it.levels), it.kind === 'none' ? 'ไม่ต้องสมัคร' : KIND[it.kind], it.date ? thShort(it.date) + (it.time ? ' ' + it.time : '') : ''].filter(Boolean).join(' · ');
          return '<a class="ac-item" href="#i=' + esc(it.id) + '" style="--ic:' + esc(it.color) + '"><span class="ev-iic">' + ic(it.icon) + '</span><span class="t"><b>' + esc(it.name) + '</b><small>' + esc(meta) + '</small><span class="ac-tags">' + (it.results && it.results.length ? '<span class="ev-sp sp-q">' + ic('fa-trophy') + ' ประกาศผลแล้ว</span>' : stateTag(it) + quotaTag(it)) + '</span></span></a>';
        }).join('') + (shown.length ? '' : '<div class="ac-empty" style="padding:20px">ไม่มีรายการในหมวดนี้</div>') : '') +
      (e.schedule && e.schedule.length ? '<div class="ac-h"><h2>กำหนดการ</h2></div><div class="ac-card ac-sched">' + e.schedule.map(function (s) { return '<div><b>' + esc(s.t) + '</b><span>' + esc(s.x) + '</span></div>'; }).join('') + '</div>' : '') +
      (D.album ? '<div class="ac-h"><h2>อัลบั้มรูป</h2><a href="photos.html">คลังรูปภาพ ' + ic('fa-chevron-right') + '</a></div><a class="ac-card ac-alb" href="' + esc(D.album.url || 'photos.html') + '" target="_blank" rel="noopener">' +
        (D.album.cover ? '<img src="' + esc(D.album.cover) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : '<span class="ph">' + ic('fa-images') + '</span>') + '<span><b>' + esc(D.album.title) + '</b><small>' + (D.album.photos ? D.album.photos + ' รูป' : 'ดูรูปบรรยากาศ') + (D.album.videos ? ' · ' + D.album.videos + ' วิดีโอ' : '') + '</small></span></a>' : '');
    loadCovers();
  }
  function showItem(it) {
    var reg = it.kind !== 'none', isTeam = it.kind === 'team', ref = REG && REG.id === it.id ? REG : (REG = { id: it.id, room: '', names: [], sel: [], team: '', ans: {}, rooms: null, loading: false });
    var info = [
      it.date ? [ 'fa-clock', thD(it.date, true) + (it.time ? ' · ' + it.time : '') ] : null,
      it.place ? ['fa-location-dot', it.place] : null,
      ['fa-user', (reg ? KIND[it.kind] + (isTeam ? ' ' + (it.teamMin === it.teamMax ? it.teamMin : it.teamMin + '–' + it.teamMax) + ' คน' : '') + ' · ' : '') + lvTxt(it.levels) + (it.quotaRoom ? ' · ห้องละ ' + it.quotaRoom + ' ' + unit(it) : '') + (it.quotaTotal ? ' · รับ ' + it.quotaTotal + ' ' + unit(it) : '')],
      it.teacherNames.length ? ['fa-chalkboard-user', 'ครูผู้รับผิดชอบ: ' + it.teacherNames.join(', ')] : null,
      it.prize ? ['fa-trophy', 'รางวัล: ' + it.prize] : null
    ].filter(Boolean);
    var h = '<button type="button" class="ac-back" data-back>' + ic('fa-chevron-left') + ' ' + esc(D.ev.title) + '</button>' +
      '<div class="ac-dh" style="--ic:' + esc(it.color) + '">' + stateTag(it) + '<h1>' + esc(it.name) + '</h1></div>' +
      '<div class="ac-card ac-dinfo" style="--ic:' + esc(it.color) + '">' + info.map(function (x) { return '<div>' + ic(x[0]) + '<span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
      (it.results && it.results.length ? '<div class="ac-h"><h2>' + ic('fa-trophy') + ' ผลการแข่งขัน</h2></div><div class="ac-card ac-res">' + it.results.map(function (g) { return '<div>' + resTag(g.result) + '<span class="n">' + (g.team ? '<b>' + esc(g.team) + '</b> · ' : '') + g.names.map(esc).join(', ') + '</span><span class="r">' + esc(g.room) + '</span></div>'; }).join('') + '</div>' : '') +
      worksHtml(it) +
      (it.rules ? '<div class="ac-h"><h2>กติกา / รายละเอียด</h2></div><div class="ac-card ev-pre">' + esc(it.rules) + '</div>' : '');
    if (reg) {
      h += '<div class="ac-h"><h2>' + (it.kind === 'none' ? '' : 'สมัคร' + (isTeam ? 'ทีม' : 'แข่งขัน')) + '</h2></div><div class="ac-card ac-reg" style="--ic:' + esc(it.color) + '" id="acReg">' + regBox(it, ref) + '</div>';
      if (it.list.length) h += '<div class="ac-h"><h2>ผู้สมัครแล้ว</h2><small>' + it.n + ' ' + unit(it) + '</small></div><div class="ac-card"><ul class="ac-list">' + it.list.map(function (g) {
        return '<li><span class="r">' + esc(g.room) + '</span><span class="n">' + (g.team ? '<span class="tm">' + esc(g.team) + '</span> · ' : '') + g.names.map(esc).join(', ') + '</span></li>';
      }).join('') + '</ul></div>';
    }
    root.innerHTML = h; window.scrollTo(0, 0);
    if (reg && it.state === 'open' && !ref.rooms && !ref.loading) loadRooms(it, ref);
  }
  // 2.47.0: แกลเลอรีผลงาน (หลังยืนยันผล + ประกาศผล) — ป้ายอันดับ · หลายรูปมีจุด · ป้ายคลิปเปิด YouTube
  function worksHtml(it) {
    var W = it.works || []; if (!W.length) return '';
    return '<div class="ac-h"><h2>' + ic('fa-images') + ' ผลงาน</h2><small>' + W.length + ' ผลงาน</small></div><div class="ac-works">' + W.map(function (w, i) {
      var rk = RS.indexOf(w.result), ph = w.photos;
      return '<div class="ac-wk" data-wk="' + i + '"><span class="ac-wim">' + (ph.length ? '<img src="https://lh3.googleusercontent.com/d/' + esc(ph[0]) + '=w900" alt="ผลงาน ' + esc(w.team || w.names[0] || '') + '" loading="lazy" data-wimg>' : '<span class="ac-wk0">' + ic('fa-video') + '</span>') +
        (rk >= 0 && rk < 4 ? '<span class="ac-wr r' + rk + '">' + ic(rk === 0 ? 'fa-trophy' : 'fa-medal') + ' ' + esc(rk === 0 ? 'ชนะเลิศ' : rk === 1 ? 'รองอันดับ 1' : rk === 2 ? 'รองอันดับ 2' : 'รองอันดับ 3') + '</span>' : w.result && w.result !== 'เข้าร่วม' ? '<span class="ac-wr">' + esc(w.result) + '</span>' : '') +
        (w.yt ? '<a class="ac-wyt" href="' + esc(w.yt) + '" target="_blank" rel="noopener">' + ic('fa-play') + ' คลิป</a>' : '') +
        (ph.length > 1 ? '<span class="ac-wdots">' + ph.map(function (x, k) { return '<button type="button" class="' + (k ? '' : 'on') + '" data-wph="' + esc(x) + '" aria-label="รูปที่ ' + (k + 1) + '"></button>'; }).join('') + '</span>' : '') + '</span>' +
        '<span class="ac-wt"><b>' + (w.team ? esc(w.team) : w.names.map(esc).join(', ')) + '</b><small>' + esc(w.room) + (w.team ? ' · ' + w.names.map(esc).join(', ') : '') + '</small></span></div>';
    }).join('') + '</div>';
  }
  function regBox(it, ref) {
    if (DONE && DONE.id === it.id) return '<div class="ac-done">' + ic('fa-circle-check') + '<b>สมัครเรียบร้อยแล้ว</b><div>' + DONE.names.map(esc).join(', ') + ' · ' + esc(DONE.room) + '</div><div class="ac-note">ถ้าสมัครผิด แจ้งครูผู้รับผิดชอบเพื่อถอนชื่อ</div><button type="button" class="btn btn-ghost" data-again style="margin-top:10px">สมัครอีกคน</button></div>';
    if (PAST) return '<div class="ac-closed">' + ic('fa-flag-checkered') + 'กิจกรรมนี้จบแล้ว</div>';
    if (it.state !== 'open') return '<div class="ac-closed">' + ic(it.state === 'soon' ? 'fa-hourglass-start' : it.state === 'full' ? 'fa-users-slash' : 'fa-lock') + (it.state === 'soon' ? 'เปิดรับสมัคร ' + esc(thDT(it.regFrom)) : it.state === 'full' ? 'รับสมัครเต็มแล้ว' : 'ปิดรับสมัครแล้ว') + '</div>';
    var taken = {}; it.list.forEach(function (g) { g.names.forEach(function (n) { taken[g.room + '|' + n] = 1; }); });
    var rn = ref.room ? roomName(ref.room) : '', roomFull = ref.room && it.quotaRoom && (it.byRoom[ref.room] || 0) >= it.quotaRoom;
    var h = '<label class="l" for="acRoom">1. เลือกห้อง</label><select id="acRoom"><option value="">' + (ref.rooms ? '— เลือกห้อง —' : 'กำลังโหลดรายชื่อห้อง...') + '</option>' + (ref.rooms || []).map(function (r) { return '<option value="' + esc(r.id) + '"' + (r.id === ref.room ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('') + '</select>';
    if (ref.room) {
      if (roomFull) h += '<div class="ac-closed" style="padding:12px 0 0">' + ic('fa-users-slash') + 'ห้อง ' + esc(rn) + ' สมัครครบ ' + it.quotaRoom + ' ' + unit(it) + ' แล้ว</div>';
      else {
        h += '<label class="l">2. ' + (ref.typed ? (isTeamOf(it) ? 'พิมพ์ชื่อสมาชิกในทีม (' + (it.teamMin === it.teamMax ? it.teamMin : it.teamMin + '–' + it.teamMax) + ' คน)' : 'พิมพ์ชื่อของคุณ') + '</label>' : '') + (ref.typed ? '' : (isTeamOf(it) ? 'เลือกสมาชิกในทีม (' + (it.teamMin === it.teamMax ? it.teamMin : it.teamMin + '–' + it.teamMax) + ' คน)' : 'เลือกชื่อของคุณ') + '</label>');
        if (ref.typed && ref.names !== null) { // 2.54.0: โหมดพิมพ์ชื่อ (ปิดการเชื่อมต่อเว็บเช็คชื่อ)
          var nIn = isTeamOf(it) ? it.teamMax : 1; ref.tn = ref.tn || [];
          for (var ti = 0; ti < nIn; ti++) h += '<input type="text" class="ac-tn" data-tn="' + ti + '" maxlength="120" placeholder="' + (isTeamOf(it) ? 'ชื่อ-สกุล สมาชิกคนที่ ' + (ti + 1) + (ti >= it.teamMin ? ' (ไม่บังคับ)' : '') : 'พิมพ์ชื่อ-สกุล ของคุณ') + '" value="' + esc(ref.tn[ti] || '') + '" style="margin-bottom:6px">';
        } else
        h += ref.names === null ? '<div class="pj-mut">กำลังโหลดรายชื่อ...</div>' : '<div class="ac-names">' + ref.names.map(function (n) {
          var t = taken[rn + '|' + n], on = ref.sel.indexOf(n) >= 0;
          return '<label class="ac-nm' + (t ? ' dis' : '') + '"><input type="' + (isTeamOf(it) ? 'checkbox' : 'radio') + '" name="acN" value="' + esc(n) + '"' + (on ? ' checked' : '') + (t ? ' disabled' : '') + '> <span>' + esc(n) + (t ? ' <small>สมัครแล้ว</small>' : '') + '</span></label>';
        }).join('') + '</div>';
        if (isTeamOf(it)) h += '<label class="l" for="acTeam">ชื่อทีม <small style="font-weight:500">(ไม่บังคับ)</small></label><input type="text" id="acTeam" maxlength="80" value="' + esc(ref.team) + '">';
        (it.fields || []).forEach(function (f, i) { h += '<label class="l" for="acF' + i + '">' + esc(f.l) + (f.req ? ' *' : '') + '</label><input type="text" id="acF' + i + '" data-fi="' + i + '" maxlength="300" value="' + esc(ref.ans[i] || '') + '">'; });
      }
    }
    if (it.quotaTotal) { var pct = Math.min(100, Math.round(it.n / it.quotaTotal * 100)); h += '<div class="ac-quota"><span>สมัครแล้ว ' + it.n + ' / ' + it.quotaTotal + ' ' + unit(it) + '</span>' + (ref.room && it.quotaRoom ? '<span>ห้อง ' + esc(rn) + ' ' + ((it.byRoom[ref.room] || 0) >= it.quotaRoom ? 'ครบแล้ว' : 'ยังว่าง') + '</span>' : '') + '</div><div class="ac-bar"><span style="width:' + pct + '%"></span></div>'; }
    else if (ref.room && it.quotaRoom) h += '<div class="ac-quota"><span>ห้อง ' + esc(rn) + ' สมัครแล้ว ' + (it.byRoom[ref.room] || 0) + ' / ' + it.quotaRoom + ' ' + unit(it) + '</span></div>';
    h += '<button type="button" class="ac-go" data-go' + (ref.room && !roomFull && ref.sel.length ? '' : ' disabled') + '>' + ic('fa-paper-plane') + ' ยืนยันการสมัคร</button><div class="ac-note">สมัครแล้วถ้าต้องการแก้ไขหรือถอนชื่อ แจ้งครูผู้รับผิดชอบ</div>';
    return h;
  }
  function isTeamOf(it) { return it.kind === 'team'; }
  function roomName(id) { var m = /^m(\d)_(\d+)$/.exec(id || ''); return m ? 'ม.' + m[1] + '/' + m[2] : id; }
  function curItem() { return D && REG ? D.items.filter(function (x) { return x.id === REG.id; })[0] : null; }
  function repaintReg() { var it = curItem(), box = document.getElementById('acReg'); if (it && box) box.innerHTML = regBox(it, REG); }
  async function loadRooms(it, ref) {
    ref.loading = true;
    try { var r = await apiCall('publicEvRooms', { itemId: it.id }); ref.rooms = r.rooms; }
    catch (e) { ref.rooms = []; showToast(e.message, true); }
    ref.loading = false; repaintReg();
  }
  root.addEventListener('change', async function (ev) {
    var t = ev.target, it = curItem(); if (!it) return;
    if (t.id === 'acRoom') {
      REG.room = t.value; REG.sel = []; REG.names = t.value ? null : []; repaintReg();
      if (!t.value) return;
      try { var r = await apiCall('publicEvRooms', { itemId: it.id, room: t.value }); if (REG.room === t.value) { REG.names = r.names; REG.typed = !!r.typed; REG.tn = []; repaintReg(); } }
      catch (e) { REG.names = []; showToast(e.message, true); repaintReg(); }
      return;
    }
    if (t.name === 'acN') {
      if (isTeamOf(it)) {
        REG.sel = Array.prototype.map.call(root.querySelectorAll('input[name="acN"]:checked'), function (x) { return x.value; });
        if (REG.sel.length > it.teamMax) { t.checked = false; REG.sel = REG.sel.filter(function (x) { return x !== t.value; }); showToast('ทีมมีได้ไม่เกิน ' + it.teamMax + ' คน', true); }
      } else REG.sel = [t.value];
      var go = root.querySelector('[data-go]'); if (go) go.disabled = !REG.sel.length;
    }
  });
  root.addEventListener('input', function (ev) {
    if (ev.target.id === 'acJN' && ev.target.tagName === 'INPUT') { J.sel = ev.target.value.replace(/\s+/g, ' ').trim(); J.out = null; var jb = document.querySelector('[data-join]'); if (jb) jb.disabled = !J.sel; return; } // 2.54.0
    if (ev.target.classList && ev.target.classList.contains('ac-tn')) { // 2.54.0
      var itT = curItem(); REG.tn = REG.tn || []; REG.tn[+ev.target.getAttribute('data-tn')] = ev.target.value;
      REG.sel = REG.tn.map(function (x) { return String(x || '').replace(/\s+/g, ' ').trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
      var goT = root.querySelector('[data-go]'); if (goT) goT.disabled = !REG.sel.length || (itT && isTeamOf(itT) && REG.sel.length < itT.teamMin);
      return;
    }
    var t = ev.target; if (!REG) return;
    if (t.id === 'acTeam') REG.team = t.value;
    if (t.hasAttribute('data-fi')) REG.ans[t.getAttribute('data-fi')] = t.value;
  });
  root.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-f]'))) { FLT = b.getAttribute('data-f'); showEvent(); return; }
    if (t.closest('[data-back]')) { history.pushState(null, '', location.pathname + location.search); DONE = null; route(); return; }
    if (t.closest('[data-again]')) { DONE = null; REG.sel = []; REG.team = ''; REG.ans = {}; repaintReg(); return; }
    if (!t.closest('[data-go]')) return;
    var it = curItem(); if (!it || !REG.sel.length) return;
    if (isTeamOf(it) && REG.sel.length < it.teamMin) { showToast('ทีมต้องมีอย่างน้อย ' + it.teamMin + ' คน', true); return; }
    var miss = (it.fields || []).filter(function (f, i) { return f.req && !String(REG.ans[i] || '').trim(); })[0];
    if (miss) { showToast('กรุณากรอก "' + miss.l + '"', true); return; }
    var who = REG.sel.map(esc).join('<br>');
    if (!(await askConfirm('<div style="text-align:center"><b>' + esc(it.name) + '</b><br><br>' + who + '<br><span style="color:var(--text-muted)">' + esc(roomName(REG.room)) + (REG.team ? ' · ทีม ' + esc(REG.team) : '') + '</span><br><br>ยืนยันที่จะสมัครใช่ไหม?</div>', 'ยืนยันการสมัคร'))) return;
    var r = await withProgress('กำลังสมัคร', function () { return apiCall('publicEvReg', { itemId: it.id, room: REG.room, names: REG.sel, team: REG.team, answers: REG.ans }); }, { successLabel: 'สมัครเรียบร้อย' });
    if (!r.ok) {
      try { D = await apiCall('publicEvGet', { id: evId }); var n = curItem(); if (n) { REG.sel = []; showItem(n); } } catch (e) { /* ข้าม */ }
      return;
    }
    D = r.data; DONE = { id: it.id, names: REG.sel.slice(), room: roomName(REG.room) }; REG.sel = []; REG.team = ''; REG.ans = {};
    var nit = curItem(); if (nit) showItem(nit);
  });
  window.addEventListener('hashchange', function () { if (D) { DONE = null; route(); } });
  window.addEventListener('popstate', function () { if (D) route(); });
  (async function () {
    if (!evId) return showList();
    try { var ss = await getSiteSettings(); SCHOOL = (ss && ss.schoolName) || ''; } catch (e) { SCHOOL = ''; }
    if (await load()) route();
  })();
})();
