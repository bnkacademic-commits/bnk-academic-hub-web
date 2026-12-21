/* กิจกรรมโรงเรียน (2.43.0 · 2.45.0: งานแบบประกอบองค์ประกอบ — สร้างทีละขั้น · ผู้เข้าร่วม · แบบประเมิน · รายงานโครงการ · เกียรติบัตรจากเทมเพลต) — หน้า events.html
 * ครูสร้างงานกิจกรรม + กิจกรรมย่อย/การแข่งขัน + กำหนดการ + อัลบั้มรูป → ส่งขออนุมัติ → เผยแพร่หน้าสาธารณะ activity.html
 * รายชื่อผู้สมัคร: นักเรียนสมัครเอง (ป้าย "สมัครเอง") · ครูผู้รับผิดชอบเพิ่ม/ถอนชื่อ · ส่งออก Excel
 * ปิดระบบอยู่ = สร้างได้เฉพาะแอดมิน / ผู้ดูแลกิจกรรมโรงเรียน (ทดลอง) */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('events'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('evBody'), tabsEl = document.getElementById('evTabs'), offEl = document.getElementById('evOff'), topAct = document.getElementById('evTopAct');
  var B = null, st = { tab: '' }, CUR = null, ED = null, OPEN = {}, RESM = {}, CT = { tab: 'ppl', k: '' };
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var DW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
  var STL = { draft: ['d', 'ร่าง'], pending: ['s', 'รออนุมัติ'], approved: ['a', 'เผยแพร่แล้ว'], rejected: ['r', 'ส่งกลับแก้'] };
  var KIND = { single: 'เดี่ยว', team: 'ทีม', none: 'ไม่ต้องสมัคร' };
  var STATE = { none: ['n', 'ไม่ต้องสมัคร'], soon: ['s', 'ยังไม่เปิดรับสมัคร'], open: ['o', 'เปิดรับสมัคร'], full: ['f', 'เต็มแล้ว'], closed: ['c', 'ปิดรับสมัครแล้ว'] };
  var EMOJI = ['🎄', '🎉', '🏆', '🎨', '🎵', '🎤', '⚽', '🏃', '📚', '🔬', '🎭', '🙏', '🌳', '🎁', '🇹🇭', '💐', '🕯️', '🎓', '🧪', '🌏'];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function err(m) { return '<div class="error-box">' + esc(m) + '</div>'; }
  function d8(s) { if (!s) return null; var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function thD(s, dow) { var d = d8(s); if (!d) return ''; return (dow ? DW[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MS[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  function thRange(a, b) { if (!a) return ''; if (!b || b === a) return thD(a, true); var x = d8(a), y = d8(b); return x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? x.getDate() + '–' + y.getDate() + ' ' + MS[y.getMonth()] + ' ' + (y.getFullYear() + 543) : thD(a) + ' – ' + thD(b); }
  function thDT(s) { if (!s) return ''; return thD(s.slice(0, 10)) + ' ' + s.slice(11, 16) + ' น.'; }
  function stPill(s) { var x = STL[s] || STL.draft; return '<span class="pj-st st-' + x[0] + '">' + x[1] + '</span>'; }
  function statePill(s) { var x = STATE[s] || STATE.none; return '<span class="ev-sp sp-' + x[0] + '">' + x[1] + '</span>'; }
  function lvTxt(L) { if (!L || !L.length || L.length === 6) return 'ทุกระดับ'; var s = L.join(''); if (s === '123') return 'ม.ต้น'; if (s === '456') return 'ม.ปลาย'; return L.map(function (x) { return 'ม.' + x; }).join(', '); }
  function pName(id) { var p = (B.people || []).filter(function (x) { return x.id === id; })[0]; return p ? p.name : ((CUR && CUR.names && CUR.names[id]) || ''); }
  function evIcon(e) { return e.icon ? '<span class="ev-emo">' + esc(e.icon) + '</span>' : ic('fa-calendar-day'); }
  function R() { return B.rights || {}; }

  async function boot() {
    try { B = await apiCall('evBoot', {}); } catch (e) { tabsEl.innerHTML = ''; body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    offEl.innerHTML = B.cfg.enabled ? '' : '<div class="pj-off">' + ic('fa-flask') + ' <span><b>ระบบกิจกรรมโรงเรียนยังไม่เปิดใช้</b> · ตอนนี้สร้างงานได้เฉพาะแอดมินและผู้ดูแลกิจกรรมโรงเรียน (ทดลอง) · ครูทั่วไปยังไม่เห็นเมนูนี้' + (R().sup ? ' · เปิดได้ที่แท็บ "ตั้งค่า"' : '') + '</span></div>';
    // 2.45.5: ปุ่มหน้าสาธารณะเด่นที่หัวหน้า + QR / คัดลอกลิงก์
    topAct.innerHTML = '<a class="ev-pubbtn" href="activity.html" target="_blank" rel="noopener"><span class="i">' + ic('fa-globe') + '</span><span class="t">เปิดหน้าสาธารณะ<small>ปฏิทินกิจกรรม · นักเรียนสมัครได้</small></span></a>' +
      '<button type="button" class="btn btn-secondary ev-qrbtn" data-ev-pubqr>' + ic('fa-qrcode') + ' QR / คัดลอกลิงก์</button>' +
      (R().create ? '<button type="button" class="btn btn-primary" data-ev-new>' + ic('fa-plus') + ' สร้างงาน</button>' : '');
    var T = tabs(); if (!st.tab || !T.some(function (t) { return t[0] === st.tab; })) st.tab = T[0] ? T[0][0] : '';
    route();
  }
  function tabs() {
    var r = R(), T = [['mine', 'fa-folder-open', 'งานของฉัน']];
    if (r.manage) T.push(['pending', 'fa-user-check', 'รออนุมัติ' + (B.pending.length ? ' <span class="pj-badge">' + B.pending.length + '</span>' : '')]);
    if (r.view) T.push(['all', 'fa-list', 'ทั้งหมด']);
    if ((B.adv || []).length) T.push(['adv', 'fa-chalkboard-user', 'ห้องที่ปรึกษา <span class="pj-badge">' + B.adv.length + '</span>']);
    if (r.sup) T.push(['set', 'fa-gear', 'ตั้งค่า']);
    return T;
  }
  function paintTabs(show) { tabsEl.innerHTML = show ? tabs().map(function (t) { return '<button type="button" class="tab-btn' + (t[0] === st.tab ? ' active' : '') + '" data-ev-tab="' + t[0] + '" role="tab">' + ic(t[1] + ' ui-icon') + ' ' + t[2] + '</button>'; }).join('') : ''; }
  function route() {
    var m = /^#ev=([\w-]+)/.exec(location.hash || '');
    if (ED) return paintEditor();
    if (m) return openEv(m[1]);
    CUR = null; paintTabs(true); topAct.hidden = false;
    if (st.tab === 'set') return showSet();
    if (st.tab === 'adv') return showAdv();
    var L = st.tab === 'pending' ? B.pending : st.tab === 'all' ? B.all : B.mine;
    body.innerHTML = L.length ? '<div class="ev-list">' + L.map(card).join('') + '</div>' : '<div class="card pj-empty">' + ic('fa-calendar-days') + '<p>' + (st.tab === 'pending' ? 'ไม่มีงานที่รออนุมัติ' : 'ยังไม่มีงานกิจกรรม') + '</p>' + (st.tab === 'mine' && R().create ? '<div class="pj-mut">กด "สร้างงานกิจกรรม" เพื่อเริ่ม เช่น วันคริสต์มาส วันภาษาไทย กีฬาสี</div>' : '') + '</div>';
  }
  function card(e) {
    var role = e.role === 'owner' ? '' : e.role === 'staff' ? 'ทีมงาน' : e.role === 'teacher' ? 'ครูผู้รับผิดชอบ' : e.role === 'base' ? 'ครูประจำฐาน' : '';
    var pre = PRE[e.preset] || PRE.event; if (e.preset && e.preset !== 'event') role = pre[1] + (role ? ' · ' + role : '');
    return '<a class="ev-card" href="#ev=' + esc(e.id) + '" style="--ec:' + esc(e.color || '#2563eb') + '"><div class="ev-ic">' + evIcon(e) + '</div><div class="t">' +
      '<h4>' + esc(e.title) + '</h4><div class="pj-meta"><span>' + ic('fa-calendar') + esc(thRange(e.dateFrom, e.dateTo)) + '</span>' + (e.place ? '<span>' + ic('fa-location-dot') + esc(e.place) + '</span>' : '') +
      ((e.mods || {}).items ? '<span>' + ic('fa-layer-group') + e.items + ' รายการ</span><span>' + ic('fa-users') + e.regs + ' ผู้สมัคร</span>' : '') + (st.tab !== 'mine' ? '<span>' + ic('fa-user') + esc(e.owner) + '</span>' : '') + (role ? '<span class="ev-role">' + role + '</span>' : '') + '</div>' +
      (e.status === 'rejected' && e.note ? '<div class="pj-note">' + ic('fa-rotate-left') + ' ' + esc(e.note) + '</div>' : '') + '</div>' + stPill(e.status) + '<span class="pj-go">' + ic('fa-chevron-right') + '</span></a>';
  }
  function showSet() {
    body.innerHTML = '<div class="card"><h3 class="pj-h0">' + ic('fa-power-off') + ' เปิด/ปิดระบบกิจกรรมโรงเรียน</h3>' +
      '<label class="ev-sw"><input type="checkbox" id="evOn"' + (B.cfg.enabled ? ' checked' : '') + '> <span><b>เปิดให้ครูทุกคนสร้างงานกิจกรรม</b><br><small class="pj-mut">ปิดอยู่ = สร้างได้เฉพาะผู้ดูแลระบบสูงสุด แอดมินระบบ และผู้ดูแลกิจกรรมโรงเรียน (ช่วงทดลอง) · งานที่อนุมัติแล้วยังเปิดหน้าสาธารณะได้ตามปกติ</small></span></label>' +
      '<p class="pj-mut" style="margin-top:14px">' + ic('fa-user-shield') + ' ผู้ดูแลกิจกรรมโรงเรียน (อนุมัติงาน / ดูทั้งหมด) ตั้งได้ที่ <a href="settings.html#managers">ตั้งค่าระบบ › จัดการผู้ดูแล</a></p>' +
      '<p class="pj-mut">' + ic('fa-globe') + ' หน้าสาธารณะ: <a href="activity.html" target="_blank" rel="noopener">activity.html</a> (ไม่ต้องล็อกอิน · แสดงเฉพาะงานที่อนุมัติแล้ว)</p></div>';
  }

  // ---------- หน้างาน ----------
  async function openEv(id, keep) {
    paintTabs(false); topAct.hidden = true;
    if (!keep || !CUR || CUR.ev.id !== id) { body.innerHTML = '<div class="loading">กำลังโหลด...</div>'; try { CUR = await apiCall('evGet', { id: id }); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '<a class="btn btn-ghost" href="#">' + ic('fa-arrow-left') + ' กลับ</a></div>'; return; } }
    paintEv();
  }
  function pubUrl(e, it) { return new URL('activity.html?e=' + encodeURIComponent(e.id) + (it ? '#i=' + encodeURIComponent(it.id) : ''), location.href).href; }
  function resBadge(v) { if (!v) return ''; var i = (B.results || []).indexOf(v); return '<span class="ev-res r' + (i < 0 ? 4 : i) + '">' + (i >= 0 && i < 4 ? ic(i === 0 ? 'fa-trophy' : 'fa-medal') + ' ' : '') + esc(v) + '</span>'; }
  // ---------- ประเภทงาน / องค์ประกอบ (2.45.0) ----------
  var PRE = {
    event: ['🎉', 'งานกิจกรรม', 'งานวันสำคัญ / การแข่งขัน — มีกิจกรรมย่อยให้นักเรียนสมัคร บันทึกผล ออกเกียรติบัตร'],
    camp: ['⛺', 'ค่ายกิจกรรม', 'ค่ายวิชาการ / ลูกเสือ / ทัศนศึกษา — มีรายชื่อผู้เข้าร่วม แบ่งกลุ่ม หมุนฐาน เช็คชื่อ'],
    behav: ['🏕️', 'ค่ายปรับปรุงพฤติกรรม', 'ดึงนักเรียนคะแนนต่ำจาก Care Center · เช็คชื่อ · คืนคะแนน · ไม่แสดงหน้าสาธารณะ'],
    custom: ['🧩', 'กำหนดเอง', 'เลือกองค์ประกอบที่ต้องใช้เองทั้งหมด']
  };
  var PRESET_M = { event: ['items', 'pub', 'sched', 'cert', 'album', 'survey', 'report'], camp: ['ppl', 'sched', 'groups', 'att', 'pub', 'cert', 'letter', 'album', 'survey', 'report'], behav: ['ppl', 'groups', 'att', 'letter', 'behav', 'report'], custom: ['pub'] };
  var MODS = [
    ['items', 'fa-layer-group', 'กิจกรรมย่อย / การแข่งขัน', 'รายการย่อยให้นักเรียนสมัคร · บันทึกผล · ประกาศผล'],
    ['ppl', 'fa-users', 'ผู้เข้าร่วม', 'รายชื่อผู้เข้าร่วมงาน — ครูเพิ่มเป็นห้อง/ระดับ หรือเปิดให้สมัครเอง'],
    ['sched', 'fa-clock', 'กำหนดการ', 'ช่วงเวลาและรายการในงาน'],
    ['groups', 'fa-people-group', 'กลุ่ม & ฐาน', 'แบ่งกลุ่ม หมุนฐาน ครูประจำฐาน'],
    ['att', 'fa-clipboard-check', 'เช็คชื่อ', 'เช็คชื่อรายวัน / รายกิจกรรม'],
    ['pub', 'fa-globe', 'หน้าสาธารณะ', 'แสดงในหน้ากิจกรรมโรงเรียน (นักเรียนดู / สมัคร / ดูผล)'],
    ['cert', 'fa-award', 'เกียรติบัตร', 'ออกเกียรติบัตรภายในจากเทมเพลต พร้อม QR ตรวจสอบ'],
    ['letter', 'fa-envelope-open-text', 'หนังสือผู้ปกครอง', 'พิมพ์หนังสือแจ้งผู้ปกครองรายคน'],
    ['behav', 'fa-arrow-trend-down', 'คะแนนพฤติกรรม', 'ดึงคะแนนจาก Care Center และคืนคะแนน (ปิดหน้าสาธารณะ)'],
    ['album', 'fa-images', 'อัลบั้มรูป', 'ผูกอัลบั้มจากคลังรูปภาพ'],
    ['survey', 'fa-face-smile', 'แบบประเมินความพึงพอใจ', 'แชร์ QR ให้ประเมิน · สรุปค่าเฉลี่ยอัตโนมัติ'],
    ['report', 'fa-file-lines', 'รายงานโครงการ', 'สรุปผลโครงการตามแบบโรงเรียน (Word / PDF)']
  ];
  function modName(k) { var m = MODS.filter(function (x) { return x[0] === k; })[0]; return m ? m[2] : k; }
  function fixM(m) { if (m.behav) { m.ppl = true; m.pub = false; } if (m.att || m.groups || m.letter) m.ppl = true; m.pc = m.pc || { force: true, self: false, levels: [], quotaRoom: 0, quotaTotal: 0, regFrom: '', regTo: '' }; m.cc = m.cc || { mode: 'pct', pct: 80 }; if (m.cc.mode === 'result' && !m.items) m.cc.mode = 'pct'; if (m.behav) m.pc.self = false; return m; }
  function modsFrom(p) { var m = {}; MODS.forEach(function (x) { m[x[0]] = (PRESET_M[p] || []).indexOf(x[0]) >= 0; }); m.cc = { mode: m.items && !m.ppl ? 'result' : 'pct', pct: 80 }; return fixM(m); }
  function MD() { return (CUR && CUR.ev.mods) || {}; }
  function slotMode(m) { return !!(m.groups || m.att); }

  // ---------- หน้างาน (ทุกประเภท — แท็บตามองค์ประกอบ) ----------
  function pageTabs() {
    var c = CUR.can, M = MD(), D = cmp(), C = CUR.ev.camp || {}, T = [];
    if (M.items) T.push(['items', 'fa-layer-group', 'กิจกรรมย่อย ' + CUR.items.length]);
    if (M.ppl && c.edit) T.push(['ppl', 'fa-users', 'ผู้เข้าร่วม ' + D.people.length]);
    if (M.att && (c.edit || c.check)) T.push(['att', 'fa-clipboard-check', 'เช็คชื่อ']);
    if ((M.groups || M.sched) && ((C.slots || []).length || (C.groups || []).length)) T.push(['plan', 'fa-table-cells', M.groups ? 'ตารางฐาน' : 'กำหนดการ']);
    if (M.behav && c.edit) T.push(['res', 'fa-arrow-trend-up', 'คืนคะแนน']);
    if (M.letter && c.edit) T.push(['letter', 'fa-envelope-open-text', 'หนังสือผู้ปกครอง']);
    if (M.cert && c.edit) T.push(['cert', 'fa-award', 'ผล & เกียรติบัตร']);
    else if (M.items && c.edit) T.push(['cert', 'fa-ranking-star', 'ประกาศผล']);
    if (M.survey && c.edit) T.push(['survey', 'fa-face-smile', 'แบบประเมิน' + (CUR.survey && CUR.survey.n ? ' <span class="pj-badge">' + CUR.survey.n + '</span>' : '')]);
    if (M.report && c.report) T.push(['report', 'fa-file-lines', 'รายงาน']);
    T.push(['info', 'fa-circle-info', 'รายละเอียด']);
    return T;
  }
  function paintEv() {
    var e = CUR.ev, c = CUR.can, M = MD(), pre = PRE[e.preset] || PRE.event;
    var act = [];
    if (c.edit) act.push('<button type="button" class="btn btn-secondary btn-sm" data-ev-edit>' + ic('fa-pen') + ' แก้ไข</button>');
    if (c.submit) act.push(c.manage ? '<button type="button" class="btn btn-primary btn-sm" data-ev-pub>' + ic(M.pub ? 'fa-globe' : 'fa-check') + (M.pub ? ' เผยแพร่ทันที' : ' อนุมัติ / เริ่มใช้') + '</button>' : '<button type="button" class="btn btn-primary btn-sm" data-ev-submit>' + ic('fa-paper-plane') + ' ส่งขออนุมัติ</button>');
    if (c.manage && e.status === 'pending') act.push('<button type="button" class="btn btn-primary btn-sm" data-ev-dec="approve">' + ic('fa-check') + ' อนุมัติ</button><button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-dec="reject">' + ic('fa-rotate-left') + ' ส่งกลับแก้</button>');
    if (e.status === 'approved' && M.pub) act.push('<a class="btn btn-secondary btn-sm" href="' + esc(pubUrl(e)) + '" target="_blank" rel="noopener">' + ic('fa-arrow-up-right-from-square') + ' หน้าสาธารณะ</a><button type="button" class="btn btn-ghost btn-sm" data-ev-copy>' + ic('fa-link') + ' คัดลอกลิงก์</button>');
    if (e.status === 'approved' && (M.pub || M.survey)) act.push('<button type="button" class="btn btn-secondary btn-sm ev-sharebtn" data-ev-share>' + ic('fa-qrcode') + ' แชร์ / QR / โปสเตอร์</button>');
    if (c.manage && e.status === 'approved') act.push('<button type="button" class="btn btn-ghost btn-sm" data-ev-dec="unpublish">' + ic('fa-eye-slash') + ' ยกเลิก' + (M.pub ? 'เผยแพร่' : 'อนุมัติ') + '</button>');
    if (c.manage || (c.edit && e.status !== 'approved' && e.ownerId === session.id)) act.push('<button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-del>' + ic('fa-trash-can') + ' ลบ</button>');
    var regCount = CUR.regs.filter(function (g) { return !g.out; }).length, D = cmp(), C = e.camp || {};
    var T = pageTabs(); if (!T.some(function (t) { return t[0] === CT.tab; })) CT.tab = T[0][0];
    var keys = campKeys(C); if (!CT.k || !keys.some(function (x) { return x.k === CT.k; })) { var td = 'd:' + B.today; CT.k = keys.some(function (x) { return x.k === td; }) ? td : (keys[0] ? keys[0].k : ''); }
    var head = '<div class="ev-back"><a href="#" class="btn btn-ghost btn-sm">' + ic('fa-arrow-left') + ' กลับ</a></div>' +
      '<div class="ev-hero" style="--ec:' + esc(e.color) + '"><div class="ev-hero-t"><small>' + pre[0] + ' ' + esc(pre[1]) + (e.host ? ' · ' + esc(e.host) : '') + '</small><h2>' + esc(e.title) + '</h2>' + (e.sub ? '<p>' + esc(e.sub) + '</p>' : '') + '</div>' + (e.icon ? '<div class="ev-hero-e">' + esc(e.icon) + '</div>' : '') + '</div>' +
      '<div class="card ev-sum"><div class="ev-sum-r">' + stPill(e.status) + '<span>' + ic('fa-calendar') + ' ' + esc(thRange(e.dateFrom, e.dateTo)) + (e.timeText ? ' · ' + esc(e.timeText) : '') + '</span>' + (e.place ? '<span>' + ic('fa-location-dot') + ' ' + esc(e.place) + '</span>' : '') +
      '<span>' + ic('fa-user') + ' ' + esc(e.owner) + (e.staff && e.staff.length ? ' + ทีมงาน ' + e.staff.map(pName).filter(Boolean).map(esc).join(', ') : '') + '</span>' +
      (M.ppl ? '<span>' + ic('fa-users') + ' ผู้เข้าร่วม ' + D.people.length + '</span>' : '') + (M.items ? '<span>' + ic('fa-list-check') + ' ผู้สมัคร ' + regCount + '</span>' : '') + (!M.pub ? '<span class="ev-role">' + ic('fa-lock') + ' ไม่แสดงสาธารณะ</span>' : '') + '</div>' +
      (e.status === 'rejected' && e.note ? '<div class="pj-note big">' + ic('fa-rotate-left') + ' <b>ส่งกลับแก้:</b> ' + esc(e.note) + '</div>' : '') +
      (e.status === 'pending' ? '<div class="pj-hint big">' + ic('fa-hourglass-half') + ' รอผู้ดูแลกิจกรรมโรงเรียนอนุมัติ — ระหว่างนี้แก้ไข / เพิ่มรายชื่อได้</div>' : '') +
      (e.status === 'draft' && c.edit ? '<div class="pj-hint big">' + ic('fa-circle-info') + ' ฉบับร่าง' + (M.pub ? ' — นักเรียนยังไม่เห็นหน้านี้' + (e.showCal ? ' (ปฏิทินแสดงว่า "กำลังเตรียม")' : '') : '') + (c.manage ? '' : ' · กด "ส่งขออนุมัติ" เมื่อพร้อม') + '</div>' : '') +
      '<div class="ev-acts">' + act.join('') + '</div></div>' +
      '<div class="tabs ev-ctabs">' + T.map(function (t) { return '<button type="button" class="tab-btn' + (t[0] === CT.tab ? ' active' : '') + '" data-ct="' + t[0] + '">' + ic(t[1] + ' ui-icon') + ' ' + t[2] + '</button>'; }).join('') + '</div>';
    body.innerHTML = head + '<datalist id="evResDL">' + (B.results || []).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist><div id="ctBody">' + pageTab() + '</div>';
    if (CT.tab === 'report') reportLoad();
    if (CT.tab === 'survey') svQr();
  }
  function rePaintTab() { var b = body.querySelector('#ctBody'); if (b) { b.innerHTML = pageTab(); if (CT.tab === 'report') reportLoad(); if (CT.tab === 'survey') svQr(); } else paintEv(); }
  function pageTab() {
    var e = CUR.ev, c = CUR.can, its = CUR.items;
    if (CT.tab === 'items') {
      var itemsHtml = its.length ? its.map(itemBox).join('') : '<div class="card pj-empty">' + ic('fa-layer-group') + '<p>ยังไม่มีกิจกรรมย่อย / การแข่งขัน</p>' + (c.edit ? '<div class="pj-mut">กด "แก้ไข" เพื่อเพิ่มรายการ</div>' : '') + '</div>';
      return (MD().ppl ? '<div class="pj-hint" style="margin-bottom:10px">' + ic('fa-circle-info') + ' งานนี้มี "ผู้เข้าร่วม" — นักเรียนต้องอยู่ในรายชื่อผู้เข้าร่วมก่อน จึงสมัครกิจกรรมย่อยได้</div>' : '') +
        '<div class="ev-sec-h"><h3>' + ic('fa-layer-group') + ' กิจกรรมย่อย / การแข่งขัน <small>' + its.length + ' รายการ</small></h3>' + (CUR.regs.length ? '<button type="button" class="btn btn-ghost btn-sm" data-ev-xls>' + ic('fa-file-excel') + ' ส่งออกรายชื่อ (Excel)</button>' : '') + '</div>' + itemsHtml;
    }
    if (CT.tab === 'cert') return certTab();
    if (CT.tab === 'survey') return surveyTab();
    if (CT.tab === 'report') return reportTab();
    if (CT.tab === 'info') {
      var S = e.schedule || [];
      return (S.length && !slotMode(MD()) ? '<div class="card"><h3 class="pj-h0">' + ic('fa-clock') + ' กำหนดการ</h3><div class="ev-sched">' + S.map(function (s) { return '<div><b>' + esc(s.t) + '</b><span>' + esc(s.x) + '</span></div>'; }).join('') + '</div></div>' : '') +
        (CUR.album ? '<div class="card"><h3 class="pj-h0">' + ic('fa-images') + ' อัลบั้มรูป</h3><a class="ev-alb" href="gallery.html#album=' + esc(CUR.album.id) + '">' + (CUR.album.cover ? '<img src="' + esc(CUR.album.cover) + '" alt="" referrerpolicy="no-referrer">' : '<span class="ev-alb-ph">' + ic('fa-images') + '</span>') + '<span><b>' + esc(CUR.album.title) + '</b><small>' + (CUR.album.photos ? CUR.album.photos + ' รูป' : '') + (CUR.album.isPublic ? '' : ' · ยังไม่เปิดสาธารณะ (หน้ากิจกรรมจะไม่แสดง)') + '</small></span></a></div>' : '') +
        '<div class="card"><h3 class="pj-h0">' + ic('fa-circle-info') + ' รายละเอียด</h3>' + (e.info ? '<div class="ev-pre">' + esc(e.info) + '</div>' : '<p class="pj-mut">—</p>') +
        '<div class="ev-modchips">' + MODS.filter(function (m) { return MD()[m[0]]; }).map(function (m) { return '<span>' + ic(m[1]) + ' ' + m[2] + '</span>'; }).join('') + '</div></div>' +
        (CUR.log && CUR.log.length ? '<details class="card ev-log"><summary>' + ic('fa-clock-rotate-left') + ' ประวัติ</summary>' + CUR.log.slice().reverse().map(function (l) { return '<div><small>' + esc(new Date(l.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })) + '</small> ' + esc(l.by) + ' · ' + esc(l.act) + (l.note ? ' — ' + esc(l.note) : '') + '</div>'; }).join('') + '</details>' : '');
    }
    return campTab();
  }
  function canReg(it) { var r = CUR.can.regItems; return r === 'all' || (Array.isArray(r) && r.indexOf(it.id) >= 0); }
  function itemBox(it) {
    var regs = CUR.regs.filter(function (g) { return g.itemId === it.id; }), live = regs.filter(function (g) { return !g.out; }), open = !!OPEN[it.id];
    var quota = it.quotaRoom ? 'ห้องละ ' + it.quotaRoom + (it.kind === 'team' ? ' ทีม' : ' คน') : '', tot = it.quotaTotal ? 'รับ ' + it.quotaTotal + (it.kind === 'team' ? ' ทีม' : ' คน') : '';
    var meta = [lvTxt(it.levels), KIND[it.kind] + (it.kind === 'team' ? ' ' + (it.teamMin === it.teamMax ? it.teamMin : it.teamMin + '–' + it.teamMax) + ' คน' : ''), it.date ? thD(it.date) + (it.time ? ' ' + it.time : '') : '', it.place, quota, tot].filter(Boolean).join(' · ');
    var h = '<div class="card ev-item' + (open ? ' open' : '') + '" style="--ic:' + esc(it.color) + '"><div class="ev-item-h" data-ev-tog="' + esc(it.id) + '"><span class="ev-iic">' + ic(it.icon) + '</span><div class="t"><b>' + esc(it.name) + '</b><small>' + esc(meta) + '</small>' +
      '<div class="ev-tags">' + statePill(it.state) + (it.regTo && it.kind !== 'none' ? '<span class="ev-sp sp-g">ปิดรับ ' + esc(thDT(it.regTo)) + '</span>' : '') + (it.teachers.length ? '<span class="ev-sp sp-g">' + ic('fa-chalkboard-user') + ' ' + it.teachers.map(pName).filter(Boolean).map(esc).join(', ') + '</span>' : '') + '</div></div>' +
      (it.kind !== 'none' ? '<span class="ev-cnt"><b>' + live.length + '</b>' + (it.kind === 'team' ? 'ทีม' : 'คน') + '</span>' : '') + '<span class="pj-go">' + ic(open ? 'fa-chevron-up' : 'fa-chevron-down') + '</span></div>';
    if (open) {
      h += '<div class="ev-item-b">';
      if (it.prize) h += '<div class="ev-kv">' + ic('fa-trophy') + ' <b>รางวัล:</b> ' + esc(it.prize) + '</div>';
      if (it.rules) h += '<div class="ev-kv">' + ic('fa-list-ol') + ' <b>กติกา:</b><div class="ev-pre">' + esc(it.rules) + '</div></div>';
      if (it.kind !== 'none') {
        var cr = canReg(it), fl = it.fields || [];
        var rm = cr && RESM[it.id], hasRes = regs.some(function (g) { return g.result; });
        h += '<div class="ev-rh"><b>' + ic('fa-users') + ' รายชื่อผู้สมัคร</b><span class="pj-sp"></span>' + (cr && live.length ? (rm ? '<button type="button" class="btn btn-ghost btn-sm" data-res-cancel="' + esc(it.id) + '">ยกเลิก</button><button type="button" class="btn btn-primary btn-sm" data-res-save="' + esc(it.id) + '">' + ic('fa-floppy-disk') + ' บันทึกผล</button>' : '<button type="button" class="btn btn-ghost btn-sm" data-res-ed="' + esc(it.id) + '">' + ic('fa-ranking-star') + ' ' + (hasRes ? 'แก้ผล' : 'บันทึกผล') + '</button>') : '') + (cr && !rm ? '<button type="button" class="btn btn-secondary btn-sm" data-ev-add="' + esc(it.id) + '">' + ic('fa-user-plus') + ' เพิ่มชื่อ</button>' : '') + '</div>' +
          (cr && !rm && it.judge && it.judge.ids.length && live.length ? '<button type="button" class="ev-jbar' + (it.judge.done ? ' done' : '') + '" data-jsum="' + esc(it.id) + '">' + ic(it.judge.done ? 'fa-circle-check' : 'fa-gavel') + '<span><b>คะแนนกรรมการ</b><small>' + it.judge.ids.length + ' คน · ' + (it.judge.mode === 'crit' ? it.judge.crit.length + ' เกณฑ์' : 'คะแนนเดียว') + (it.judge.done ? ' · ยืนยันผลแล้ว' : ' · ดูอันดับ / ยืนยันผล') + '</small></span>' + ic('fa-chevron-right') + '</button>' : '');
        if (!regs.length) h += '<div class="pj-mut ev-none">ยังไม่มีผู้สมัคร</div>';
        else h += '<div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>#</th><th>ห้อง</th><th>' + (it.kind === 'team' ? 'ทีม / สมาชิก' : 'ชื่อ-สกุล') + '</th>' + fl.map(function (f) { return '<th>' + esc(f.l) + '</th>'; }).join('') + (rm || hasRes ? '<th>ผล</th>' : '') + '<th>ที่มา</th><th></th></tr></thead><tbody>' +
          regs.map(function (g, i) {
            return '<tr' + (g.out ? ' class="out"' : '') + '><td>' + (i + 1) + '</td><td class="nw">' + esc(g.roomName) + '</td><td>' + (g.team ? '<b>' + esc(g.team) + '</b><br>' : '') + g.members.map(function (m) { return esc(m.n); }).join('<br>') +
              (g.out ? '<div class="ev-outn">' + ic('fa-user-slash') + ' ถอนชื่อโดย ' + esc(g.outBy) + (g.outNote ? ' — ' + esc(g.outNote) : '') + '</div>' : '') + '</td>' +
              fl.map(function (f) { return '<td>' + esc((g.answers || {})[f.l] || '') + '</td>'; }).join('') +
              (rm ? '<td>' + (g.out ? '' : '<input type="text" class="ev-resin" list="evResDL" data-res="' + esc(g.id) + '" value="' + esc(g.result) + '" maxlength="60" placeholder="— ผล —">') + '</td>' : hasRes ? '<td>' + resBadge(g.result) + '</td>' : '') +
              '<td class="nw">' + (g.src === 'self' ? '<span class="ev-self">สมัครเอง</span>' : '<span class="ev-staff">' + esc(g.by || 'ครูเพิ่ม') + '</span>') + '<br><small>' + esc(new Date(g.at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</small></td>' +
              '<td class="nw">' + (cr ? (g.out ? '<button type="button" class="btn btn-ghost btn-sm" data-ev-undo="' + esc(g.id) + '">' + ic('fa-rotate-left') + ' คืนชื่อ</button>' : '<button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-out="' + esc(g.id) + '">' + ic('fa-user-minus') + ' ถอนชื่อ</button>') : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
      h += '</div>';
    }
    return h + '</div>';
  }

  // ---------- 2.47.0: สรุปคะแนนกรรมการ · เสนอผลอัตโนมัติ · ยืนยันผล ----------
  async function judgeSummary(iid) {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox ev-jsm" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><div class="loading">กำลังโหลด...</div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }, S, RES = {};
    var box = m.querySelector('.modal-box');
    function rowName(g) { var n = g.members.map(function (x) { return esc(x.n); }).join(', '); return g.team ? '<b>' + esc(g.team) + '</b><br><small class="pj-mut">' + n + '</small>' : '<b>' + n + '</b>'; }
    function propose() {
      var rk = 0, last = null;
      S.rows.forEach(function (g, i) {
        if (S.judge.done) { RES[g.id] = g.result || ''; return; }
        if (!g.avg) { RES[g.id] = g.result || 'เข้าร่วม'; return; }
        if (last === null || g.avg.total !== last) rk = i; last = g.avg.total;
        RES[g.id] = rk < 3 ? S.results[rk] : 'เข้าร่วม';
      });
    }
    function paint() {
      var J = S.judge, full = S.prog.every(function (p) { return p.n >= S.total; }), lock = !!J.done;
      var tie = {}; S.rows.forEach(function (g, i) { if (g.avg && i < 3) S.rows.forEach(function (h, k) { if (k !== i && h.avg && h.avg.total === g.avg.total) tie[g.id] = 1; }); });
      var head = '<tr><th>#</th><th>ผู้สมัคร</th>' + (J.mode === 'crit' ? J.crit.map(function (c) { return '<th class="nw" title="' + esc(c.n) + '">' + esc(c.n.length > 28 ? c.n.slice(0, 27) + '…' : c.n) + '<br><small>/' + c.m + '</small></th>'; }).join('') : '') + '<th class="nw">เฉลี่ย<br><small>/' + J.max + '</small></th><th>ผล</th></tr>';
      box.innerHTML = '<button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-gavel') + ' คะแนนกรรมการ: ' + esc(S.item.name) + '</h3>' +
        '<div class="ev-jprog">' + S.prog.map(function (p) { var ok = p.n >= S.total; return '<span class="ev-jpc' + (ok ? ' ok' : '') + '">' + ic(ok ? 'fa-circle-check' : 'fa-hourglass-half') + ' ' + esc(p.name || 'กรรมการ') + ' <b>' + p.n + '/' + S.total + '</b></span>'; }).join('') + '</div>' +
        (!full && !lock ? '<div class="ev-jwarn">' + ic('fa-triangle-exclamation') + ' กรรมการยังให้คะแนนไม่ครบ — อันดับอาจเปลี่ยน (ยืนยันผลได้ แต่ควรรอให้ครบ)</div>' : '') +
        (Object.keys(tie).length && !lock ? '<div class="ev-jwarn">' + ic('fa-equals') + ' มีคะแนนเฉลี่ยเท่ากัน (แถวสีเหลือง) — เลือกผลเองได้ในช่อง "ผล"</div>' : '') +
        (lock ? '<div class="ev-jok">' + ic('fa-circle-check') + ' ยืนยันผลแล้ว — กรรมการแก้คะแนนไม่ได้ · ผลไปอยู่ในตารางผล ใช้ประกาศผลและออกเกียรติบัตรได้</div>' : '') +
        '<div class="pj-tw"><table class="pj-t ev-t ev-jt"><thead>' + head + '</thead><tbody>' + S.rows.map(function (g, i) {
          return '<tr class="' + (tie[g.id] ? 'tie' : '') + '"><td>' + (g.avg ? i + 1 : '–') + '</td><td class="nm"><span class="ev-jroom">' + esc(g.roomName) + '</span> ' + rowName(g) + '</td>' +
            (J.mode === 'crit' ? J.crit.map(function (c, k) { return '<td class="nw">' + (g.avg ? g.avg.crit[k] : '–') + '</td>'; }).join('') : '') +
            '<td class="nw"><b class="ev-jav">' + (g.avg ? g.avg.total : '–') + '</b>' + (g.avg ? '<br><small class="pj-mut">กรรมการ ' + g.avg.n + ' คน</small>' : '') + '</td>' +
            '<td>' + (lock ? resBadge(RES[g.id]) || '<span class="pj-mut">–</span>' : '<select data-jres="' + esc(g.id) + '"><option value="">— ไม่ระบุ —</option>' + S.results.map(function (x) { return '<option' + (RES[g.id] === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="pj-mut" style="font-size:.85rem">' + ic('fa-eye-slash') + ' แสดงเฉพาะคะแนนเฉลี่ย ไม่แสดงคะแนนรายกรรมการ · ผลเสนอจากอันดับอัตโนมัติ แก้ได้ก่อนยืนยัน</p>' +
        '<div class="modal-actions">' + (lock ? '<button type="button" class="btn btn-ghost pj-danger" data-jundo>' + ic('fa-rotate-left') + ' ยกเลิกยืนยันผล</button><button type="button" class="btn btn-ghost btn-close" data-x>ปิด</button>'
          : '<button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-jok>' + ic('fa-check') + ' ยืนยันผล</button>') + '</div>';
    }
    async function load() { S = await apiCall('evJudgeSummary', { itemId: iid }); RES = {}; propose(); paint(); }
    try { await load(); } catch (e) { box.innerHTML = '<button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button>' + err(e.message); }
    m.addEventListener('change', function (ev) { var x = ev.target.closest('[data-jres]'); if (x) RES[x.getAttribute('data-jres')] = x.value; });
    m.addEventListener('click', async function (ev) {
      var t = ev.target;
      if (t.closest('[data-x]') || t === m) return close();
      if (t.closest('[data-jok]') || t.closest('[data-jundo]')) {
        var undo = !!t.closest('[data-jundo]');
        if (undo && !(await askConfirm('กรรมการจะกลับมาแก้คะแนนได้ ผลที่บันทึกไว้ยังอยู่จนกว่าจะยืนยันใหม่', 'ยกเลิกยืนยันผล?'))) return;
        if (!undo && !(await askConfirm('ผลจะไปอยู่ในตารางผล ใช้ประกาศผลและออกเกียรติบัตร กรรมการจะแก้คะแนนไม่ได้', 'ยืนยันผลการตัดสิน?'))) return;
        var r = await withProgress(undo ? 'กำลังยกเลิก' : 'กำลังยืนยันผล', function () { return apiCall('evJudgeConfirm', { itemId: iid, results: undo ? {} : RES, undo: undo }); }, { successLabel: undo ? 'ยกเลิกแล้ว' : 'ยืนยันผลแล้ว' });
        if (r.ok) { close(); openEv(CUR.ev.id, false); }
      }
    });
  }

  // ---------- เพิ่มชื่อ (ครู) ----------
  async function addModal(it) {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-user-plus') + ' เพิ่มชื่อ: ' + esc(it.name) + '</h3>' +
      '<p class="pj-mut">' + esc(lvTxt(it.levels)) + ' · ' + KIND[it.kind] + (it.kind === 'team' ? ' ' + it.teamMin + (it.teamMax !== it.teamMin ? '–' + it.teamMax : '') + ' คน' : '') + ' · ครูเพิ่มได้แม้ปิดรับสมัครหรือเกินโควตา</p>' +
      '<label class="ev-lb">ห้อง</label><select id="evAR"><option value="">กำลังโหลดรายชื่อห้อง...</option></select>' +
      (it.kind === 'team' ? '<label class="ev-lb">ชื่อทีม <small>(ไม่บังคับ)</small></label><input type="text" id="evAT" maxlength="80">' : '') +
      '<label class="ev-lb">' + (it.kind === 'team' ? 'สมาชิก' : 'นักเรียน') + '</label><div id="evAN" class="ev-names"><div class="pj-mut">เลือกห้องก่อน</div></div>' +
      (it.fields || []).map(function (f, i) { return '<label class="ev-lb">' + esc(f.l) + '</label><input type="text" data-af="' + i + '" maxlength="300">'; }).join('') +
      '<div id="evAE"></div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-asave>' + ic('fa-floppy-disk') + ' เพิ่มชื่อ</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    var rs = m.querySelector('#evAR'), nb = m.querySelector('#evAN');
    try {
      var r = await apiCall('evRoster', {});
      var rooms = r.rooms.filter(function (x) { return !it.levels.length || it.levels.indexOf(x.id.charAt(1)) >= 0; });
      rs.innerHTML = '<option value="">— เลือกห้อง —</option>' + rooms.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('');
      if (!r.rooms.length) nb.innerHTML = '<div class="pj-mut">ไม่พบรายชื่อนักเรียนจากเว็บเช็คชื่อ</div>';
      else if (r.typed) nb.innerHTML = '<div class="pj-mut">เลือกห้อง แล้วพิมพ์ชื่อ (โหมดพิมพ์ชื่อ)</div>';
    } catch (e) { rs.innerHTML = '<option value="">โหลดไม่ได้</option>'; nb.innerHTML = err(e.message); }
    var taken = {}; CUR.regs.forEach(function (g) { if (g.itemId === it.id && !g.out) g.members.forEach(function (x) { taken[x.r + '|' + x.n] = 1; }); });
    rs.addEventListener('change', async function () {
      if (!rs.value) { nb.innerHTML = '<div class="pj-mut">เลือกห้องก่อน</div>'; return; }
      nb.innerHTML = '<div class="pj-mut">กำลังโหลด...</div>';
      try {
        var r = await apiCall('evRoster', { room: rs.value }), typ = it.kind === 'team' ? 'checkbox' : 'radio';
        if (r.typed) { nb.innerHTML = '<textarea id="evATy" rows="' + (it.kind === 'team' ? 4 : 2) + '" style="width:100%" placeholder="พิมพ์ชื่อ-สกุล บรรทัดละ 1 คน"></textarea><div class="pj-mut">โหมดพิมพ์ชื่อ — ปิดการเชื่อมต่อเว็บเช็คชื่อแล้ว</div>'; return; } // 2.54.0
        nb.innerHTML = r.names.length ? r.names.map(function (n) { var t = taken[rs.value + '|' + n]; return '<label class="ev-nm' + (t ? ' dis' : '') + '"><input type="' + typ + '" name="evAn" value="' + esc(n) + '"' + (t ? ' disabled' : '') + '> ' + esc(n) + (t ? ' <small>(สมัครแล้ว)</small>' : '') + '</label>'; }).join('') : '<div class="pj-mut">ห้องนี้ไม่มีรายชื่อ</div>';
      } catch (e) { nb.innerHTML = err(e.message); }
    });
    m.addEventListener('click', async function (ev) {
      if (ev.target.closest('[data-x]') || ev.target === m) return close();
      if (!ev.target.closest('[data-asave]')) return;
      var names = Array.prototype.map.call(m.querySelectorAll('input[name="evAn"]:checked'), function (x) { return x.value; }), ans = {};
      var ty = m.querySelector('#evATy'); if (ty) names = ty.value.split(/\r?\n/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean); // 2.54.0
      m.querySelectorAll('[data-af]').forEach(function (x) { ans[x.getAttribute('data-af')] = x.value; });
      var tn = m.querySelector('#evAT');
      var r = await withProgress('กำลังเพิ่มชื่อ', function () { return apiCall('evRegAdd', { itemId: it.id, room: rs.value, names: names, team: tn ? tn.value : '', answers: ans }); }, { successLabel: 'เพิ่มชื่อแล้ว' });
      if (r.ok) { CUR = r.data; close(); paintEv(); }
    });
  }

  // ---------- ส่งออก Excel ----------
  function exportXls() {
    var e = CUR.ev, rows = [];
    CUR.items.forEach(function (it) {
      CUR.regs.filter(function (g) { return g.itemId === it.id && !g.out; }).forEach(function (g, i) {
        g.members.forEach(function (m, j) {
          rows.push([it.name, i + 1, g.roomName, g.team || '', m.n, Object.keys(g.answers || {}).map(function (k) { return k + ': ' + g.answers[k]; }).join(' | '), g.src === 'self' ? 'สมัครเอง' : 'ครูเพิ่ม (' + (g.by || '') + ')', new Date(g.at).toLocaleString('th-TH')]);
        });
      });
    });
    var blob = buildXlsx('ผู้สมัคร', ['รายการ', 'ลำดับ', 'ห้อง', 'ทีม', 'ชื่อ-สกุล', 'ข้อมูลเพิ่มเติม', 'ที่มา', 'เวลาสมัคร'], rows, [30, 7, 8, 18, 28, 30, 18, 20], 'รายชื่อผู้สมัคร — ' + e.title);
    downloadBlob(blob, 'ผู้สมัคร-' + e.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + '.xlsx');
  }

  // ---------- ตัดสินใจ / ข้อความ ----------
  function noteModal(title, hint, req) {
    return new Promise(function (res) {
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      m.innerHTML = '<div class="modal-box" style="text-align:left;max-width:520px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + title + '</h3><p class="pj-mut">' + hint + '</p><textarea id="evNote" rows="3" maxlength="500" style="width:100%"></textarea>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-ok>ยืนยัน</button></div></div>';
      document.body.appendChild(m); showModalEl(m); setTimeout(function () { m.querySelector('#evNote').focus(); }, 50);
      var close = function (v) { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); res(v); };
      m.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-x]') || ev.target === m) return close(null);
        if (ev.target.closest('[data-ok]')) { var v = m.querySelector('#evNote').value.trim(); if (req && !v) { showToast('กรุณาระบุเหตุผล', true); return; } close(v); }
      });
    });
  }

  // ---------- ตัวแก้ไข ----------
  // ---------- สร้าง / แก้ไขงาน: ทีละขั้น (2.45.0) ----------
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function inp(k, v, o) { o = o || {}; return '<input type="' + (o.t || 'text') + '" data-e="' + k + '" value="' + esc(v) + '"' + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>'; }
  function fld(label, html, cls) { return '<div class="ev-f' + (cls ? ' ' + cls : '') + '"><label class="ev-lb">' + label + '</label>' + html + '</div>'; }
  function chipsPeople(attr, ids, max) {
    return '<div class="ev-chips">' + ids.map(function (id) { return '<span class="ev-chip">' + esc(pName(id) || id) + '<button type="button" data-' + attr + '-rm="' + esc(id) + '" aria-label="เอาออก">✕</button></span>'; }).join('') +
      (ids.length < max ? '<select data-' + attr + '-add><option value="">+ เพิ่ม</option>' + B.people.filter(function (p) { return ids.indexOf(p.id) < 0; }).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' : '') + '</div>';
  }
  function blankEv() {
    var cc = B.certCtx || {};
    return { id: '', step: 'type', items: [], ev: { preset: '', mods: modsFrom('event'), showCal: false, look: { pat: '', big: 0, cv: 0 }, title: '', sub: '', icon: '🎉', color: B.colors[6], dateFrom: B.today, dateTo: B.today, timeText: '', place: '', host: '', info: '', schedule: [], albumId: '', staff: [],
      camp: { mode: 'day', below: '', slots: [], bases: [], groups: [], grid: {}, restore: { mode: 'to', n: 0, minPct: 80 }, letter: { title: '', body: '', sign: cc.signName || '', signRole: cc.signRole || '' } } } };
  }
  function startEdit(src, step) {
    if (src) ED = { id: src.ev.id, ev: clone(src.ev), items: clone(src.items), step: step || 'basic' };
    else ED = blankEv();
    ED.ev.mods = fixM(ED.ev.mods || modsFrom(ED.ev.preset || 'event')); campEdState();
    ED.ev.look = ED.ev.look || { pat: '', big: 0, cv: 0 }; ED.cover = null; ED.cvUrl = ED.ev.look.cvf ? coverUrlOf(ED.ev.look, 1600) : ''; if (ED.id && ED.ev.look.cv && !ED.ev.look.cvf) loadEdCover();
    ED.dirty = false; paintEditor(); window.scrollTo(0, 0);
  }
  function steps() {
    var M = ED.ev.mods, S = [];
    if (!ED.id) S.push(['type', 'ประเภท']);
    S.push(['basic', 'ข้อมูลงาน'], ['mods', 'องค์ประกอบ']);
    if (M.ppl) S.push(['ppl', 'ผู้เข้าร่วม']);
    if (M.items) S.push(['items', 'กิจกรรมย่อย']);
    if (M.sched || M.groups) S.push(['plan', M.groups ? 'กลุ่ม & กำหนดการ' : 'กำหนดการ']);
    if (M.cert || M.album || M.letter || M.behav || M.att) S.push(['more', 'ตั้งค่าเพิ่มเติม']);
    S.push(['review', 'ตรวจทาน']);
    return S;
  }
  function paintEditor() {
    paintTabs(false); topAct.hidden = true;
    var S = steps(), i = S.map(function (s) { return s[0]; }).indexOf(ED.step); if (i < 0) { i = 0; ED.step = S[0][0]; }
    var e = ED.ev, pre = PRE[e.preset];
    body.innerHTML = '<div class="ev-back"><button type="button" class="btn btn-ghost btn-sm" data-ed-cancel>' + ic('fa-arrow-left') + ' ยกเลิก</button></div>' +
      '<h2 class="ev-edh">' + (ED.id ? 'แก้ไขงาน' : 'สร้างงานใหม่') + (pre ? ' <span class="ev-prechip">' + pre[0] + ' ' + pre[1] + '</span>' : '') + (e.title && ED.id ? '<small>' + esc(e.title) + '</small>' : '') + '</h2>' +
      '<div class="ev-wz" role="tablist">' + S.map(function (s, j) { var lock = !ED.id && !e.preset && j > 0; return '<button type="button" class="ev-wzs' + (j < i ? ' done' : '') + (j === i ? ' on' : '') + '" data-wz="' + s[0] + '"' + (lock ? ' disabled' : '') + '><b>' + (j < i ? ic('fa-check') : j + 1) + '</b><span>' + s[1] + '</span></button>'; }).join('') + '</div>' +
      '<div class="ev-wzbar"><i style="width:' + Math.round(i / Math.max(1, S.length - 1) * 100) + '%"></i></div>' +
      '<div class="ev-step">' + stepHtml(ED.step) + '</div>' +
      (ED.step === 'type' ? '' : '<div class="ev-savebar">' + (i > 0 ? '<button type="button" class="btn btn-ghost" data-wz-prev>' + ic('fa-arrow-left') + ' ย้อนกลับ</button>' : '') + '<span style="flex:1"></span><button type="button" class="btn btn-secondary" data-ed-draft>' + ic('fa-floppy-disk') + ' บันทึกร่าง</button>' +
        (ED.step === 'review' ? '<button type="button" class="btn btn-primary" data-ed-save>' + ic('fa-check') + ' บันทึกและไปหน้างาน</button>' : '<button type="button" class="btn btn-primary" data-wz-next>ถัดไป ' + ic('fa-arrow-right') + '</button>') + '</div>');
  }
  function stepHtml(k) {
    var e = ED.ev, M = e.mods, c = campEdState();
    if (k === 'type') return '<p class="pj-mut">เลือกแบบที่ใกล้เคียงที่สุด — ระบบจะเปิดองค์ประกอบที่เหมาะให้ (ปรับเพิ่ม/ลดเองได้ในขั้นถัดไป)</p><div class="ev-pres">' + Object.keys(PRE).map(function (p) { return '<button type="button" class="ev-pre" data-pre="' + p + '"><span class="e">' + PRE[p][0] + '</span><b>' + PRE[p][1] + '</b><small>' + PRE[p][2] + '</small><span class="m">' + (PRESET_M[p].length > 1 ? PRESET_M[p].map(modName).join(' · ') : 'เลือกเองทั้งหมด') + '</span></button>'; }).join('') + '</div>';
    if (k === 'basic') {
      var EM = EMOJI.concat(['⛺', '🏕️', '🧩', '🧭', '🚌']);
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-circle-info') + ' ข้อมูลงาน</h3><div class="ev-grid">' +
        fld('ชื่องาน *', inp('title', e.title, { max: 160, ph: M.behav ? 'เช่น ค่ายปรับปรุงพฤติกรรม ภาคเรียนที่ 2/2569' : 'เช่น วันคริสต์มาส 2569' }), 'w2') +
        fld('คำโปรย / ชื่อภาษาอังกฤษ', inp('sub', e.sub, { max: 160, ph: 'เช่น Merry Christmas & Happy New Year' }), 'w2') +
        fld('วันที่เริ่ม *', inp('dateFrom', e.dateFrom, { t: 'date' })) + fld('วันที่สิ้นสุด' + (M.att ? ' <small>(เช็คชื่อ: ไม่เกิน 14 วัน)</small>' : ''), inp('dateTo', e.dateTo, { t: 'date' })) +
        fld('เวลา', inp('timeText', e.timeText, { max: 60, ph: 'เช่น 08:30–15:30 น.' })) + fld('สถานที่', inp('place', e.place, { max: 200, ph: 'เช่น หอประชุมโรงเรียน' })) +
        fld('ผู้จัด / หน่วยงาน', inp('host', e.host, { max: 160, ph: 'เช่น กลุ่มสาระภาษาต่างประเทศ' }), 'w2') +
        fld('ไอคอนงาน', '<div class="ev-emos">' + EM.map(function (x) { return '<button type="button" class="' + (x === e.icon ? 'on' : '') + '" data-emo="' + x + '">' + x + '</button>'; }).join('') + inp('icon', e.icon, { max: 8 }) + '</div>', 'w2') +
        fld('สีธีม', '<div class="ev-cols">' + B.colors.map(function (col) { return '<button type="button" class="' + (col === e.color ? 'on' : '') + '" data-col="' + col + '" style="--c:' + col + '" aria-label="สี ' + col + '"></button>'; }).join('') + '</div>', 'w2') +
        (M.pub ? fld('หน้าตาการ์ดบนหน้าสาธารณะ', lookHtml(e), 'w2') : '') +
        fld('รายละเอียด', '<textarea data-e="info" rows="3" maxlength="4000" placeholder="วัตถุประสงค์ การแต่งกาย สิ่งที่ต้องเตรียม ฯลฯ">' + esc(e.info) + '</textarea>', 'w2') +
        fld('ทีมงาน <small>(แก้ไขงาน · ดูรายชื่อ · เช็คชื่อได้ · ไม่เกิน 10 คน)</small>', chipsPeople('st', e.staff, 10), 'w2') +
        (M.pub ? fld('', '<label class="ev-sw"><input type="checkbox" data-ecb="showCal"' + (e.showCal ? ' checked' : '') + '> <span><b>แสดงในปฏิทินกิจกรรมล่วงหน้า</b><br><small class="pj-mut">ระหว่างยังไม่เผยแพร่ ปฏิทินสาธารณะจะแสดงเฉพาะชื่องาน + วันที่ ว่า "กำลังเตรียม"</small></span></label>', 'w2') : '') +
        '</div></div>';
    }
    if (k === 'mods') return '<div class="card"><h3 class="pj-h0">' + ic('fa-puzzle-piece') + ' องค์ประกอบของงาน</h3><p class="pj-mut">เปิดเฉพาะที่ใช้ · ปิดแล้วข้อมูลเดิมยังอยู่ (เปิดกลับมาก็เห็นเหมือนเดิม)</p><div class="ev-mods">' +
      MODS.map(function (m) { var on = !!M[m[0]], forced = (m[0] === 'ppl' && (M.att || M.groups || M.letter || M.behav)) || (m[0] === 'pub' && M.behav); return '<label class="ev-mod' + (on ? ' on' : '') + (forced ? ' dis' : '') + '"><input type="checkbox" data-mod="' + m[0] + '"' + (on ? ' checked' : '') + (forced ? ' disabled' : '') + '><span class="i">' + ic(m[1]) + '</span><span class="t"><b>' + m[2] + '</b><small>' + m[3] + (forced ? '<br><em>' + (m[0] === 'pub' ? 'ปิดอัตโนมัติ — มีคะแนนพฤติกรรม (ข้อมูลส่วนตัว)' : 'เปิดอัตโนมัติ — จำเป็นต่อองค์ประกอบที่เลือก') + '</em>' : '') + '</small></span></label>'; }).join('') + '</div></div>';
    if (k === 'ppl') {
      var pc = M.pc;
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-users') + ' ผู้เข้าร่วม</h3>' +
        '<label class="ev-sw"><input type="checkbox" data-pc="force"' + (pc.force ? ' checked' : '') + '> <span><b>ครูเพิ่มรายชื่อ (บังคับเข้าร่วม)</b><br><small class="pj-mut">เพิ่มทั้งห้อง / ทั้งระดับ / รายคน' + (M.behav ? ' / ดึงจาก Care Center' : '') + ' ได้ที่หน้างานหลังบันทึก</small></span></label>' +
        (M.behav ? '' : '<label class="ev-sw" style="margin-top:8px"><input type="checkbox" data-pc="self"' + (pc.self ? ' checked' : '') + (M.pub ? '' : ' disabled') + '> <span><b>เปิดให้นักเรียนสมัครเอง</b><br><small class="pj-mut">' + (M.pub ? 'ที่หน้ากิจกรรมสาธารณะ (เลือกห้อง → เลือกชื่อ)' : 'ต้องเปิด "หน้าสาธารณะ" ก่อน') + '</small></span></label>') +
        (pc.self && !M.behav ? '<div class="ev-grid" style="margin-top:8px">' + fld('รับเฉพาะระดับชั้น <small>(ไม่เลือก = ทุกระดับ)</small>', '<div class="ev-lvs">' + ['1', '2', '3', '4', '5', '6'].map(function (x) { return '<label><input type="checkbox" data-pclv="' + x + '"' + (pc.levels.indexOf(x) >= 0 ? ' checked' : '') + '> ม.' + x + '</label>'; }).join('') + '</div>', 'w2') +
          fld('รับทั้งหมด <small>(คน · 0 = ไม่จำกัด)</small>', '<input type="number" data-pc="quotaTotal" min="0" max="2000" value="' + (pc.quotaTotal || 0) + '">') + fld('ห้องละไม่เกิน <small>(คน · 0 = ไม่จำกัด)</small>', '<input type="number" data-pc="quotaRoom" min="0" max="99" value="' + (pc.quotaRoom || 0) + '">') +
          fld('เปิดรับสมัคร <small>(ว่าง = ทันที)</small>', '<input type="datetime-local" data-pc="regFrom" value="' + esc(pc.regFrom || '') + '">') + fld('ปิดรับสมัคร <small>(ว่าง = ไม่ปิด)</small>', '<input type="datetime-local" data-pc="regTo" value="' + esc(pc.regTo || '') + '">') + '</div>' : '') +
        (M.items ? '<div class="pj-hint" style="margin-top:10px">' + ic('fa-circle-info') + ' นักเรียนต้องอยู่ในรายชื่อผู้เข้าร่วมก่อน จึงสมัครกิจกรรมย่อยได้</div>' : '') +
        (M.behav ? '<div class="ev-grid" style="margin-top:10px">' + fld('คะแนนพฤติกรรมที่ต้องเข้าค่าย <small>(ต่ำกว่า · ว่าง = เกณฑ์ "พอใช้" ของ Care Center)</small>', '<input type="number" data-cf="below" value="' + esc(c.below === undefined ? '' : c.below) + '">', 'w2') + '</div>' : '') + '</div>';
    }
    if (k === 'items') return '<div class="card"><h3 class="pj-h0">' + ic('fa-layer-group') + ' กิจกรรมย่อย / การแข่งขัน <small>' + ED.items.length + ' รายการ</small></h3>' +
      (ED.items.length ? ED.items.map(function (it, i) {
        return '<div class="ev-ei" style="--ic:' + esc(it.color) + '"><span class="ev-iic">' + ic(it.icon) + '</span><div class="t"><b>' + esc(it.name) + '</b><small>' + esc([lvTxt(it.levels), KIND[it.kind], it.date ? thD(it.date) + (it.time ? ' ' + it.time : '') : '', it.regTo && it.kind !== 'none' ? 'ปิดรับ ' + thDT(it.regTo) : ''].filter(Boolean).join(' · ')) + (it.n ? ' · <b>' + it.n + ' ผู้สมัคร</b>' : '') + '</small></div>' +
          '<button type="button" class="icon-btn" data-it-up="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="เลื่อนขึ้น">' + ic('fa-arrow-up') + '</button><button type="button" class="icon-btn" data-it-dn="' + i + '"' + (i < ED.items.length - 1 ? '' : ' disabled') + ' aria-label="เลื่อนลง">' + ic('fa-arrow-down') + '</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-it-ed="' + i + '">' + ic('fa-pen') + ' แก้</button><button type="button" class="icon-btn pj-danger" data-it-rm="' + i + '" aria-label="ลบ">' + ic('fa-trash-can') + '</button></div>';
      }).join('') : '<div class="pj-mut ev-none">ยังไม่มีรายการ — เช่น ร้องเพลงสากล, ประกวดตกแต่งต้นคริสต์มาส, Spelling Bee</div>') +
      '<button type="button" class="btn btn-secondary btn-sm" data-it-add>' + ic('fa-plus') + ' เพิ่มกิจกรรมย่อย / การแข่งขัน</button></div>';
    if (k === 'plan') {
      var days = campDays(), h = '';
      var dayOpt = function (v) { return '<option value="">ทุกวัน</option>' + days.map(function (d, i) { return '<option value="' + d + '"' + (d === v ? ' selected' : '') + '>วันที่ ' + (i + 1) + ' · ' + thShort(d) + '</option>'; }).join(''); };
      if (M.groups) {
        h += '<div class="card"><h3 class="pj-h0">' + ic('fa-people-group') + ' กลุ่ม <small>' + c.groups.length + '</small></h3>' +
          c.groups.map(function (g, i) { return '<div class="ev-sr"><input type="color" data-gc="' + i + '" value="' + esc(g.c || '#0d9488') + '" style="width:44px;height:38px;padding:2px"><input type="text" data-gn="' + i + '" value="' + esc(g.n) + '" maxlength="40" placeholder="ชื่อกลุ่ม เช่น กลุ่มสีแดง"><button type="button" class="icon-btn" data-g-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>'; }).join('') +
          '<button type="button" class="btn btn-ghost btn-sm" data-g-add>' + ic('fa-plus') + ' เพิ่มกลุ่ม</button></div>' +
          '<div class="card"><h3 class="pj-h0">' + ic('fa-flag') + ' ฐานกิจกรรม <small>' + c.bases.length + '</small></h3>' +
          c.bases.map(function (b, i) { return '<div class="ev-base"><div class="ev-sr"><input type="text" data-bn="' + i + '" value="' + esc(b.n) + '" maxlength="80" placeholder="ชื่อฐาน เช่น ฐานวินัย"><button type="button" class="icon-btn" data-b-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>' + '<div class="ev-lb" style="font-weight:600;font-size:.84rem">ครูประจำฐาน (เช็คชื่อได้)</div>' + chipsPeople('b' + i, b.staff || [], 6) + '</div>'; }).join('') +
          '<button type="button" class="btn btn-ghost btn-sm" data-b-add>' + ic('fa-plus') + ' เพิ่มฐาน</button></div>';
      }
      if (M.sched && slotMode(M)) {
        var Bs = M.groups ? c.bases : [];
        h += '<div class="card"><h3 class="pj-h0">' + ic('fa-clock') + ' กำหนดการ <small>' + c.slots.length + ' ช่วง' + (M.att && c.mode === 'act' ? ' · เช็คชื่อทุกช่วง' : '') + '</small></h3>' +
          (c.slots.length && Bs.length && c.groups.length ? '<p class="pj-mut" style="font-size:.86rem">เลือกกลุ่มที่อยู่แต่ละฐานในแต่ละช่วงเวลา (หมุนฐาน)</p>' : '') +
          '<div class="pj-tw"><table class="pj-t ev-t ev-slot-t"><thead><tr><th>วัน</th><th>เวลา</th><th>กิจกรรม</th>' + Bs.map(function (b) { return '<th>' + esc(b.n || 'ฐาน') + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
          c.slots.map(function (s, i) { var row = c.grid[s.id] || {}; return '<tr><td><select data-sd="' + i + '">' + dayOpt(s.day) + '</select></td><td><input type="text" data-stt="' + i + '" value="' + esc(s.t) + '" maxlength="20" placeholder="08:30" style="width:90px"></td><td><input type="text" data-sx="' + i + '" value="' + esc(s.x) + '" maxlength="120" placeholder="กิจกรรม" style="min-width:180px"></td>' +
            Bs.map(function (b) { return '<td><select data-cell="' + esc(s.id) + '|' + esc(b.id) + '"><option value="">—</option>' + c.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (row[b.id] === g.id ? ' selected' : '') + '>' + esc(g.n) + '</option>'; }).join('') + '</select></td>'; }).join('') +
            '<td><button type="button" class="icon-btn" data-s-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-s-add>' + ic('fa-plus') + ' เพิ่มช่วงเวลา</button>' + (Bs.length && c.groups.length && c.slots.length ? ' <button type="button" class="btn btn-ghost btn-sm" data-s-rot>' + ic('fa-arrows-rotate') + ' หมุนฐานอัตโนมัติ</button>' : '') + '</div>';
      } else if (M.sched) {
        h += '<div class="card"><h3 class="pj-h0">' + ic('fa-clock') + ' กำหนดการ <small>' + e.schedule.length + ' ช่วง</small></h3><div class="ev-sch-ed">' +
          e.schedule.map(function (s, i) { return '<div class="ev-sr"><input type="text" data-sc-t="' + i + '" value="' + esc(s.t) + '" placeholder="08:30" maxlength="11"><input type="text" data-sc-x="' + i + '" value="' + esc(s.x) + '" placeholder="รายการ" maxlength="160"><button type="button" class="icon-btn" data-sc-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>'; }).join('') +
          '</div><button type="button" class="btn btn-ghost btn-sm" data-sc-add>' + ic('fa-plus') + ' เพิ่มช่วงเวลา</button></div>';
      }
      return h;
    }
    if (k === 'more') {
      var rs = c.restore, L = c.letter, cc = M.cc, albOpts = '<option value="">— ไม่ผูกอัลบั้ม —</option>' + (B.albums || []).map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === e.albumId ? ' selected' : '') + '>' + esc(a.t) + (a.y ? ' (' + esc(a.y) + ')' : '') + '</option>'; }).join('');
      return (M.att ? '<div class="card"><h3 class="pj-h0">' + ic('fa-clipboard-check') + ' การเช็คชื่อ</h3><div class="ev-seg"><button type="button" class="' + (c.mode !== 'act' ? 'on' : '') + '" data-cmode="day">รายวัน</button><button type="button" class="' + (c.mode === 'act' ? 'on' : '') + '" data-cmode="act">รายกิจกรรม (ทุกช่วงในกำหนดการ)</button></div></div>' : '') +
        (M.cert ? '<div class="card"><h3 class="pj-h0">' + ic('fa-award') + ' เกณฑ์ได้เกียรติบัตร</h3><div class="ev-seg ev-seg-w">' + (M.items ? '<button type="button" data-ccm="result" class="' + (cc.mode === 'result' ? 'on' : '') + '">ตามผลการแข่งขัน</button>' : '') + (M.ppl ? '<button type="button" data-ccm="pct" class="' + (cc.mode === 'pct' ? 'on' : '') + '">ตาม % การเข้าร่วม</button><button type="button" data-ccm="manual" class="' + (cc.mode === 'manual' ? 'on' : '') + '">ครูเลือกเองรายคน</button>' : '') + '</div>' +
          (cc.mode === 'pct' ? '<div class="ev-grid" style="margin-top:8px">' + fld('เข้าร่วมอย่างน้อย (%)', '<input type="number" data-cc="pct" min="0" max="100" value="' + (cc.pct == null ? 80 : cc.pct) + '">') + '</div><p class="pj-mut" style="font-size:.86rem">ปรับรายคนได้ภายหลัง (ให้ได้ / ไม่ให้) ที่แท็บผล & เกียรติบัตร' + (M.att ? '' : ' · ไม่มีเช็คชื่อ = ได้ทุกคน') + '</p>' : '') + '</div>' : '') +
        (M.album ? '<div class="card"><h3 class="pj-h0">' + ic('fa-images') + ' อัลบั้มรูป</h3><select data-e="albumId">' + albOpts + '</select><p class="pj-mut" style="font-size:.86rem">จากคลังรูปภาพ · หน้ากิจกรรมแสดงเฉพาะอัลบั้มสาธารณะ</p></div>' : '') +
        (M.behav ? '<div class="card"><h3 class="pj-h0">' + ic('fa-arrow-trend-up') + ' การคืนคะแนน</h3><div class="ev-grid">' +
          fld('วิธีเริ่มต้น', '<select data-cf="rmode"><option value="to"' + (rs.mode !== 'add' ? ' selected' : '') + '>คืนถึงเกณฑ์</option><option value="add"' + (rs.mode === 'add' ? ' selected' : '') + '>เพิ่มคนละ N คะแนน</option></select>') +
          fld('คะแนน <small>(คืนถึง = 0 ใช้เกณฑ์พอใช้)</small>', '<input type="number" data-cf="rn" min="0" max="500" value="' + (rs.n || 0) + '">') +
          fld('เกณฑ์ผ่าน <small>(% เข้าร่วม)</small>', '<input type="number" data-cf="rpct" min="0" max="100" value="' + (rs.minPct || 0) + '">') + '</div></div>' : '') +
        (M.letter ? '<div class="card"><h3 class="pj-h0">' + ic('fa-envelope-open-text') + ' หนังสือผู้ปกครอง</h3><div class="ev-grid">' +
          fld('เรื่อง', '<input type="text" data-cf="ltitle" maxlength="160" value="' + esc(L.title || '') + '" placeholder="' + (M.behav ? 'ขอแจ้งให้นักเรียนเข้าร่วมค่ายปรับปรุงพฤติกรรม' : 'ขออนุญาตให้นักเรียนเข้าร่วมกิจกรรม') + '">', 'w2') +
          fld('ข้อความเพิ่มเติม <small>(เช่น สิ่งที่ต้องเตรียม การแต่งกาย)</small>', '<textarea data-cf="lbody" rows="3" maxlength="3000">' + esc(L.body || '') + '</textarea>', 'w2') +
          fld('ผู้ลงนาม', '<input type="text" data-cf="lsign" maxlength="160" value="' + esc(L.sign || '') + '">') + fld('ตำแหน่ง', '<input type="text" data-cf="lrole" maxlength="160" value="' + esc(L.signRole || '') + '">') + '</div></div>' : '');
    }
    if (k === 'review') {
      var ck = [], ok = function (b, t, step) { ck.push('<div class="ev-ck ' + (b === true ? 'y' : b === false ? 'n' : 'w') + '">' + ic(b === true ? 'fa-circle-check' : b === false ? 'fa-circle-xmark' : 'fa-circle-exclamation') + '<span>' + t + '</span>' + (step && b !== true ? '<button type="button" class="btn btn-ghost btn-sm" data-wz="' + step + '">ไปแก้</button>' : '') + '</div>'); };
      ok(!!e.title.trim(), 'ชื่องาน' + (e.title ? ': <b>' + esc(e.title) + '</b>' : ' — ยังไม่ได้ใส่'), 'basic');
      ok(!!e.dateFrom, 'วันที่: ' + esc(thRange(e.dateFrom, e.dateTo) || '—'), 'basic');
      ok(e.place ? true : null, 'สถานที่: ' + esc(e.place || 'ยังไม่ระบุ (ไม่บังคับ)'), 'basic');
      if (M.items) ok(ED.items.length ? true : (M.ppl ? null : false), 'กิจกรรมย่อย ' + ED.items.length + ' รายการ' + (ED.items.length ? '' : ' — ต้องมีอย่างน้อย 1 รายการก่อนส่ง'), 'items');
      if (M.ppl) ok(true, 'ผู้เข้าร่วม: ' + [M.pc.force ? 'ครูเพิ่มรายชื่อ' : '', M.pc.self ? 'เปิดให้สมัครเอง' + (M.pc.quotaTotal ? ' (รับ ' + M.pc.quotaTotal + ' คน)' : '') : ''].filter(Boolean).join(' + ') + ' · เพิ่มรายชื่อได้ที่หน้างาน', 'ppl');
      if (M.groups) ok(c.groups.length ? true : null, 'กลุ่ม ' + c.groups.length + ' · ฐาน ' + c.bases.length, 'plan');
      if (M.sched) ok((slotMode(M) ? c.slots.length : e.schedule.length) ? true : null, 'กำหนดการ ' + (slotMode(M) ? c.slots.length : e.schedule.length) + ' ช่วง', 'plan');
      if (M.cert) ok(true, 'เกียรติบัตร: ' + (M.cc.mode === 'result' ? 'ตามผลการแข่งขัน' : M.cc.mode === 'manual' ? 'ครูเลือกเอง' : 'เข้าร่วม ≥ ' + M.cc.pct + '%'), 'more');
      if (M.album) ok(e.albumId ? true : null, 'อัลบั้มรูป: ' + (e.albumId ? 'ผูกแล้ว' : 'ยังไม่ผูก (ผูกภายหลังได้)'), 'more');
      if (M.survey) ok(true, 'แบบประเมินความพึงพอใจ — ตั้งค่าข้อคำถาม / หน้าตา / QR ได้ที่หน้างาน');
      if (M.report) ok(true, 'รายงานโครงการ — กรอกและดาวน์โหลด Word / PDF ได้ที่หน้างาน');
      ok(M.pub ? true : null, M.pub ? 'แสดงหน้าสาธารณะเมื่อได้รับอนุมัติ' + (e.showCal ? ' · ปฏิทินแสดง "กำลังเตรียม" ตั้งแต่ตอนนี้' : '') : 'ไม่แสดงหน้าสาธารณะ', 'mods');
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-list-check') + ' ตรวจทานก่อนบันทึก</h3><div class="ev-cks">' + ck.join('') + '</div><p class="pj-mut" style="margin-top:10px">บันทึกแล้วเป็น "ฉบับร่าง" — ' + (R().manage ? 'กดเผยแพร่ / อนุมัติที่หน้างานเมื่อพร้อม' : 'กด "ส่งขออนุมัติ" ที่หน้างานเมื่อพร้อม') + '</p></div>';
    }
    return '';
  }
  function readEd() {
    if (!ED) return;
    body.querySelectorAll('[data-e]').forEach(function (x) { ED.ev[x.getAttribute('data-e')] = x.value; });
    body.querySelectorAll('[data-ecb]').forEach(function (x) { ED.ev[x.getAttribute('data-ecb')] = x.checked; });
    var M = ED.ev.mods;
    body.querySelectorAll('[data-pc]').forEach(function (x) { var k = x.getAttribute('data-pc'); M.pc[k] = x.type === 'checkbox' ? x.checked : x.type === 'number' ? (Number(x.value) || 0) : x.value; });
    if (body.querySelector('[data-pclv]')) M.pc.levels = Array.prototype.filter.call(body.querySelectorAll('[data-pclv]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-pclv'); });
    body.querySelectorAll('[data-cc]').forEach(function (x) { M.cc[x.getAttribute('data-cc')] = Number(x.value) || 0; });
    readCamp();
    body.querySelectorAll('[data-sc-t]').forEach(function (x) { var i = +x.getAttribute('data-sc-t'); if (ED.ev.schedule[i]) ED.ev.schedule[i].t = x.value; });
    body.querySelectorAll('[data-sc-x]').forEach(function (x) { var i = +x.getAttribute('data-sc-x'); if (ED.ev.schedule[i]) ED.ev.schedule[i].x = x.value; });
  }
  function stepOk(k) {
    var e = ED.ev;
    if (k === 'basic') {
      if (!e.title.trim()) { showToast('กรุณาใส่ชื่องาน', true); var t = body.querySelector('[data-e="title"]'); if (t) t.focus(); return false; }
      if (!e.dateFrom) { showToast('กรุณาเลือกวันที่เริ่ม', true); return false; }
      if (e.dateTo && e.dateTo < e.dateFrom) { showToast('วันสิ้นสุดต้องไม่ก่อนวันเริ่ม', true); return false; }
      if (e.mods.att && campDays().length && (e.dateTo || e.dateFrom) > campDays()[campDays().length - 1]) { showToast('งานที่มีการเช็คชื่อ ยาวได้ไม่เกิน 14 วัน', true); return false; }
    }
    return true;
  }
  function go(dir) {
    var S = steps().map(function (s) { return s[0]; }), i = S.indexOf(ED.step);
    if (dir > 0 && !stepOk(ED.step)) return;
    ED.step = S[Math.max(0, Math.min(S.length - 1, i + dir))]; paintEditor(); window.scrollTo(0, 0);
  }
  async function saveEd(stay) {
    readEd();
    if (!ED.ev.title.trim() || !ED.ev.dateFrom) { ED.step = 'basic'; paintEditor(); stepOk('basic'); return; }
    ED.ev.kind = ED.ev.mods.behav ? 'camp' : 'event';
    var r = await withProgress('กำลังบันทึก', function () { return apiCall('evSave', { id: ED.id, ev: ED.ev, items: ED.items }); }, { successLabel: stay ? 'บันทึกร่างแล้ว' : 'บันทึกแล้ว' });
    if (!r.ok) return;
    CUR = r.data;
    if (ED.cover) { // 2.45.5: ภาพปก (ส่งแยกหลังบันทึกงาน)
      var rmCv = ED.cover === 'rm', newCv = rmCv ? null : ED.cover.l, eid = CUR.ev.id;
      var rc = await withProgress(rmCv ? 'กำลังเอาภาพปกออก' : 'กำลังอัปภาพปกลง Google Drive', async function (pr) {
        if (rmCv) return apiCall('evCoverSet', { id: eid, remove: true });
        var bl = await (await fetch(newCv)).blob(), f = new File([bl], 'cover.jpg', { type: 'image/jpeg' });
        var fp = await apiCall('evCoverPrepare', Object.assign({ id: eid, fileName: f.name, mimeType: f.type, fileSize: f.size }, directUploadParams()));
        var u = await sendPreparedFileProgress(fp, f, pr, 5, 92, 'กำลังอัปภาพปก', { mimeType: f.type });
        return apiCall('evCoverFinalize', { id: eid, fileRefId: fp.fileRefId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, via: u.via, fallbackReason: u.fallbackReason || '' });
      }, { successLabel: 'เรียบร้อย', upload: !rmCv });
      if (rc.ok) { CUR.ev.look = rc.data.look; ED.cvUrl = rmCv ? '' : newCv; ED.cover = null; ED.ev.look = clone(CUR.ev.look); }
    }
    B = await apiCall('evBoot', {}).catch(function () { return B; });
    if (stay) { ED.id = CUR.ev.id; ED.items = clone(CUR.items); ED.ev.camp = clone(CUR.ev.camp); ED.ev.mods = fixM(clone(CUR.ev.mods)); campEdState(); paintEditor(); return; }
    ED = null; CT.tab = ''; PEND = CUR.ev.id;
    paintEv(); window.scrollTo(0, 0);
    // ป็อปอัปความคืบหน้าใช้ประวัติเบราว์เซอร์ (ปุ่ม Back ปิดป็อปอัป) — ตั้ง #ev= หลังป็อปอัปปิดแล้ว ไม่งั้นถูกย้อนทับ
    setTimeout(function () { if (PEND && location.hash !== '#ev=' + PEND) history.replaceState(null, '', '#ev=' + PEND); PEND = null; }, 700);
  }

  // ---------- 2.47.0: กรรมการตัดสิน (ตั้งต่อรายการ) ----------
  var JSHOW = [['none', 'ไม่แสดง'], ['top3', '3 อันดับแรก'], ['win', 'ทุกรางวัล'], ['all', 'ทุกผลงาน']];
  function judgeHtml(j) {
    var sum = j.crit.reduce(function (a, c) { return a + (Number(c.m) || 0); }, 0), on = j.ids.length;
    return '<div class="ev-f w2 ev-jbox"><div class="ev-jh">' + ic('fa-gavel') + ' <b>กรรมการตัดสิน</b> <small>(ไม่บังคับ · สำหรับรายการประกวด / แข่งขันที่ให้คะแนน)</small></div>' +
      fld('กรรมการ <small>(กรรมการเห็นเฉพาะคะแนนที่ตัวเองให้)</small>', chipsPeople('jd', j.ids, 10), 'w2') +
      (on ? fld('วิธีให้คะแนน', '<div class="ev-seg"><button type="button" class="' + (j.mode === 'crit' ? 'on' : '') + '" data-jmode="crit">ตามเกณฑ์หลายข้อ</button><button type="button" class="' + (j.mode !== 'crit' ? 'on' : '') + '" data-jmode="one">คะแนนเดียว เต็ม 100</button></div>', 'w2') +
        (j.mode === 'crit' ? fld('เกณฑ์การให้คะแนน <small>(รวมต้องเท่ากับ 100)</small>', '<div class="ev-jcrit">' + j.crit.map(function (c, i) { return '<div class="ev-sr"><input type="text" data-jc="' + i + ':n" value="' + esc(c.n) + '" maxlength="80" placeholder="ชื่อเกณฑ์"><input type="number" data-jc="' + i + ':m" min="1" max="100" value="' + c.m + '" aria-label="คะแนนเต็ม"><span class="pj-mut">คะแนน</span><button type="button" class="btn btn-ghost btn-sm pj-danger" data-jc-rm="' + i + '" aria-label="ลบเกณฑ์">' + ic('fa-trash') + '</button></div>'; }).join('') +
          '<div class="ev-jsum' + (sum === 100 ? ' ok' : '') + '">' + (j.crit.length < 8 ? '<button type="button" class="btn btn-ghost btn-sm" data-jc-add>' + ic('fa-plus') + ' เพิ่มเกณฑ์</button>' : '<span></span>') + '<span>รวม <b>' + sum + '</b> / 100</span></div></div>', 'w2') : '') +
        fld('รูปผลงานต่อผู้สมัคร <small>(กรรมการ / ครูถ่ายเก็บไว้)</small>', '<div class="ev-seg">' + [0, 1, 2, 3, 5].map(function (n) { return '<button type="button" class="' + (j.photos === n ? 'on' : '') + '" data-jph="' + n + '">' + (n ? n + ' รูป' : 'ไม่ถ่าย') + '</button>'; }).join('') + '</div>', 'w2') +
        fld('', '<label class="ev-sw"><input type="checkbox" data-jyt' + (j.yt ? ' checked' : '') + '> <span>แนบลิงก์คลิป YouTube ได้ <small class="pj-mut">(ใส่ทีหลังหรือไม่ใส่ก็ได้)</small></span></label>', 'w2') +
        fld('แสดงผลงานบนหน้าสาธารณะ <small>(หลังยืนยันผล + ประกาศผล)</small>', '<div class="ev-seg ev-seg-w">' + JSHOW.map(function (x) { return '<button type="button" class="' + (j.show === x[0] ? 'on' : '') + '" data-jshow="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>', 'w2') : '') + '</div>';
  }

  // ---------- ฟอร์มกิจกรรมย่อย ----------
  function itemModal(idx) {
    var it = idx >= 0 ? JSON.parse(JSON.stringify(ED.items[idx])) : { id: '', name: '', icon: 'fa-star', color: ED.ev.color || B.colors[6], kind: 'single', levels: [], date: ED.ev.dateFrom, time: '', place: '', teachers: [], prize: '', rules: '', quotaRoom: 0, quotaTotal: 0, teamMin: 2, teamMax: 5, regFrom: '', regTo: '', fields: [], closed: false };
    it.judge = Object.assign({ ids: [], mode: 'one', crit: [], photos: 1, yt: 1, show: 'top3' }, it.judge || {});
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    function paint() {
      var lv = '<div class="ev-lvs">' + ['1', '2', '3', '4', '5', '6'].map(function (x) { return '<label><input type="checkbox" data-lv="' + x + '"' + (it.levels.indexOf(x) >= 0 ? ' checked' : '') + '> ม.' + x + '</label>'; }).join('') + '<button type="button" class="btn btn-ghost btn-sm" data-lvp="123">ม.ต้น</button><button type="button" class="btn btn-ghost btn-sm" data-lvp="456">ม.ปลาย</button><button type="button" class="btn btn-ghost btn-sm" data-lvp="">ทุกระดับ</button></div>';
      var unit = it.kind === 'team' ? 'ทีม' : 'คน';
      m.innerHTML = '<div class="modal-box ev-mbox ev-imodal" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-layer-group') + ' ' + (idx >= 0 ? 'แก้ไขรายการ' : 'เพิ่มกิจกรรมย่อย / การแข่งขัน') + '</h3><div class="ev-grid">' +
        fld('ชื่อรายการ *', '<input type="text" data-i="name" maxlength="160" value="' + esc(it.name) + '" placeholder="เช่น ร้องเพลงสากล ม.ต้น">', 'w2') +
        fld('ไอคอน', '<div class="ev-icons">' + B.icons.map(function (x) { return '<button type="button" class="' + (x === it.icon ? 'on' : '') + '" data-ii="' + x + '" style="--c:' + esc(it.color) + '" aria-label="' + x + '">' + ic(x) + '</button>'; }).join('') + '</div>', 'w2') +
        fld('สี', '<div class="ev-cols">' + B.colors.map(function (c) { return '<button type="button" class="' + (c === it.color ? 'on' : '') + '" data-ic="' + c + '" style="--c:' + c + '" aria-label="สี ' + c + '"></button>'; }).join('') + '</div>', 'w2') +
        fld('การสมัคร', '<div class="ev-seg">' + ['single', 'team', 'none'].map(function (k) { return '<button type="button" class="' + (it.kind === k ? 'on' : '') + '" data-kind="' + k + '">' + KIND[k] + '</button>'; }).join('') + '</div>', 'w2') +
        (it.kind === 'team' ? fld('สมาชิกต่อทีม (ต่ำสุด)', '<input type="number" data-i="teamMin" min="1" max="30" value="' + it.teamMin + '">') + fld('สมาชิกต่อทีม (สูงสุด)', '<input type="number" data-i="teamMax" min="1" max="30" value="' + it.teamMax + '">') : '') +
        fld('ระดับชั้นที่สมัครได้ <small>(ไม่เลือก = ทุกระดับ)</small>', lv, 'w2') +
        fld('วันที่แข่ง / จัด', '<input type="date" data-i="date" value="' + esc(it.date) + '">') + fld('เวลา', '<input type="text" data-i="time" maxlength="40" value="' + esc(it.time) + '" placeholder="เช่น 13:00 น.">') +
        fld('สถานที่', '<input type="text" data-i="place" maxlength="160" value="' + esc(it.place) + '">', 'w2') +
        fld('ครูผู้รับผิดชอบ <small>(ดู/เพิ่ม/ถอนรายชื่อได้)</small>', chipsPeople('it', it.teachers, 6), 'w2') +
        fld('รางวัล', '<input type="text" data-i="prize" maxlength="200" value="' + esc(it.prize) + '" placeholder="เช่น เกียรติบัตร + ของรางวัล">', 'w2') +
        fld('กติกา / รายละเอียด', '<textarea data-i="rules" rows="4" maxlength="3000" placeholder="1. ...&#10;2. ...">' + esc(it.rules) + '</textarea>', 'w2') +
        (it.kind !== 'none' ?
          fld('รับต่อห้อง <small>(0 = ไม่จำกัด)</small>', '<div class="ev-unit"><input type="number" data-i="quotaRoom" min="0" max="99" value="' + it.quotaRoom + '"><span>' + unit + '</span></div>') +
          fld('รับทั้งหมด <small>(0 = ไม่จำกัด)</small>', '<div class="ev-unit"><input type="number" data-i="quotaTotal" min="0" max="999" value="' + it.quotaTotal + '"><span>' + unit + '</span></div>') +
          fld('เปิดรับสมัคร <small>(ว่าง = เปิดทันที)</small>', '<input type="datetime-local" data-i="regFrom" value="' + esc(it.regFrom) + '">') +
          fld('ปิดรับสมัคร <small>(ว่าง = ถึงวันแข่ง)</small>', '<input type="datetime-local" data-i="regTo" value="' + esc(it.regTo) + '">') +
          fld('คำถามเพิ่มเติมตอนสมัคร <small>(ไม่เกิน 5 ข้อ เช่น ชื่อเพลง)</small>', '<div class="ev-fq">' + it.fields.map(function (f, i) { return '<div class="ev-sr"><input type="text" data-fq="' + i + '" value="' + esc(f.l) + '" maxlength="60" placeholder="หัวข้อ"><label><input type="checkbox" data-fqr="' + i + '"' + (f.req ? ' checked' : '') + '> บังคับกรอก</label><button type="button" class="icon-btn" data-fq-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>'; }).join('') +
            (it.fields.length < 5 ? '<button type="button" class="btn btn-ghost btn-sm" data-fq-add>' + ic('fa-plus') + ' เพิ่มคำถาม</button>' : '') + '</div>', 'w2') +
          fld('', '<label class="ev-sw"><input type="checkbox" data-i="closed"' + (it.closed ? ' checked' : '') + '> <span>ปิดรับสมัครทันที</span></label>', 'w2') + judgeHtml(it.judge) : '') +
        '</div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-iok>' + ic('fa-check') + ' ตกลง</button></div></div>';
    }
    function read() {
      m.querySelectorAll('[data-i]').forEach(function (x) { var k = x.getAttribute('data-i'); it[k] = x.type === 'checkbox' ? x.checked : x.type === 'number' ? Number(x.value) || 0 : x.value; });
      it.levels = Array.prototype.filter.call(m.querySelectorAll('[data-lv]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-lv'); });
      m.querySelectorAll('[data-fq]').forEach(function (x) { var i = +x.getAttribute('data-fq'); if (it.fields[i]) it.fields[i].l = x.value; });
      m.querySelectorAll('[data-fqr]').forEach(function (x) { var i = +x.getAttribute('data-fqr'); if (it.fields[i]) it.fields[i].req = x.checked; });
      m.querySelectorAll('[data-jc]').forEach(function (x) { var a = x.getAttribute('data-jc').split(':'), c = it.judge.crit[+a[0]]; if (c) c[a[1]] = a[1] === 'm' ? Math.max(1, Math.min(100, Number(x.value) || 0)) : x.value; });
      var yt = m.querySelector('[data-jyt]'); if (yt) it.judge.yt = yt.checked ? 1 : 0;
    }
    paint(); document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('change', function (ev) {
      var s = ev.target.closest('[data-it-add]'); if (s && s.value) { read(); it.teachers.push(s.value); paint(); }
      s = ev.target.closest('[data-jd-add]'); if (s && s.value) { read(); it.judge.ids.push(s.value); paint(); }
    });
    m.addEventListener('click', function (ev) {
      var t = ev.target, b;
      if (t.closest('[data-x]') || t === m) return close();
      if ((b = t.closest('[data-ii]'))) { read(); it.icon = b.getAttribute('data-ii'); paint(); return; }
      if ((b = t.closest('[data-ic]'))) { read(); it.color = b.getAttribute('data-ic'); paint(); return; }
      if ((b = t.closest('[data-kind]'))) { read(); it.kind = b.getAttribute('data-kind'); paint(); return; }
      if ((b = t.closest('[data-lvp]'))) { read(); var v = b.getAttribute('data-lvp'); it.levels = v ? v.split('') : []; paint(); return; }
      if ((b = t.closest('[data-it-rm]'))) { read(); it.teachers = it.teachers.filter(function (x) { return x !== b.getAttribute('data-it-rm'); }); paint(); return; }
      if ((b = t.closest('[data-jd-rm]'))) { read(); it.judge.ids = it.judge.ids.filter(function (x) { return x !== b.getAttribute('data-jd-rm'); }); paint(); return; }
      if ((b = t.closest('[data-jmode]'))) { read(); it.judge.mode = b.getAttribute('data-jmode'); if (it.judge.mode === 'crit' && !it.judge.crit.length) it.judge.crit = [{ n: 'ความคิดสร้างสรรค์', m: 40 }, { n: 'ความสวยงาม', m: 30 }, { n: 'เนื้อหาถูกต้อง', m: 30 }]; paint(); return; }
      if (t.closest('[data-jc-add]')) { read(); if (it.judge.crit.length < 8) it.judge.crit.push({ n: '', m: 10 }); paint(); var q2 = m.querySelectorAll('[data-jc$=":n"]'); if (q2.length) q2[q2.length - 1].focus(); return; }
      if ((b = t.closest('[data-jc-rm]'))) { read(); it.judge.crit.splice(+b.getAttribute('data-jc-rm'), 1); paint(); return; }
      if ((b = t.closest('[data-jph]'))) { read(); it.judge.photos = +b.getAttribute('data-jph'); paint(); return; }
      if ((b = t.closest('[data-jshow]'))) { read(); it.judge.show = b.getAttribute('data-jshow'); paint(); return; }
      if (t.closest('[data-fq-add]')) { read(); it.fields.push({ l: '', req: false }); paint(); var q = m.querySelectorAll('[data-fq]'); if (q.length) q[q.length - 1].focus(); return; }
      if ((b = t.closest('[data-fq-rm]'))) { read(); it.fields.splice(+b.getAttribute('data-fq-rm'), 1); paint(); return; }
      if (t.closest('[data-iok]')) {
        read();
        if (!it.name.trim()) { showToast('กรุณาใส่ชื่อรายการ', true); return; }
        if (it.kind === 'team' && it.teamMax < it.teamMin) it.teamMax = it.teamMin;
        if (it.regFrom && it.regTo && it.regTo < it.regFrom) { showToast('วันปิดรับสมัครต้องหลังวันเปิดรับสมัคร', true); return; }
        it.fields = it.fields.filter(function (f) { return f.l.trim(); });
        if (it.judge.ids.length && it.judge.mode === 'crit') {
          it.judge.crit = it.judge.crit.filter(function (c) { return String(c.n).trim(); });
          if (!it.judge.crit.length) { showToast('ใส่ชื่อเกณฑ์อย่างน้อย 1 ข้อ หรือเลือก "คะแนนเดียว"', true); return; }
          var sm = it.judge.crit.reduce(function (a, c) { return a + c.m; }, 0); if (sm !== 100) { showToast('คะแนนเต็มของทุกเกณฑ์รวมกันต้องเท่ากับ 100 (ตอนนี้ ' + sm + ')', true); return; }
        }
        if (idx >= 0) ED.items[idx] = it; else ED.items.push(it);
        ED.dirty = true; close(); readEd(); paintEditor();
      }
    });
  }

  // ---------- 2.45.5: หน้าตาการ์ดบนหน้าสาธารณะ (ลาย · การ์ดใหญ่ · ภาพปก + ครอป) ----------
  var PATS = [['', 'ไม่มี'], ['snow', 'หิมะ'], ['stripe', 'แถบ'], ['wave', 'คลื่น'], ['confetti', 'พลุ'], ['dots', 'จุด']];
  function lookHtml(e) {
    var L = e.look || {}, cv = ED.cover === 'rm' ? '' : (ED.cover && ED.cover.l) || ED.cvUrl, hasCv = !!cv;
    var bnCls = hasCv ? ' has-cv cv-on' : L.pat ? ' pt-' + L.pat : '', bgi = hasCv ? 'background-image:url(&quot;' + esc(cv) + '&quot;);' : '';
    var card = '<div class="ac-ev' + (L.big ? ' big' : '') + '" style="--ec:' + esc(e.color) + '"><span class="bn' + bnCls + '" style="' + bgi + '">' + (hasCv ? '' : '<span class="ei">' + esc(e.icon || '🎉') + '</span>') + '</span><span class="t"><b>' + esc(e.title || 'ชื่องาน') + '</b><small>' + esc(thRange(e.dateFrom, e.dateTo)) + (e.place ? ' · ' + esc(e.place) : '') + '</small></span></div>';
    var hero = '<div class="hero' + bnCls + '" style="' + bgi + '--ec:' + esc(e.color) + '"><small>กิจกรรมโรงเรียน</small>' + (hasCv ? '' : '<span class="e">' + esc(e.icon || '') + '</span>') + '<h4>' + esc(e.title || 'ชื่องาน') + '</h4></div>';
    return '<div class="ev-lk"><div>' +
      '<label class="ev-lb">ลายพื้นหลัง</label><div class="ev-pats" style="--ec:' + esc(e.color) + '">' + PATS.map(function (x) { return '<button type="button" class="' + (x[0] ? 'pt-' + x[0] : '') + ((L.pat || '') === x[0] ? ' on' : '') + '" data-pat="' + x[0] + '"' + (hasCv ? ' disabled title="มีภาพปกอยู่ — ภาพปกใช้แทนลาย"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<label class="ev-lb" style="margin-top:10px">ขนาดการ์ดในหน้ารวม</label><div class="ev-seg"><button type="button" data-big="0" class="' + (L.big ? '' : 'on') + '">ปกติ</button><button type="button" data-big="1" class="' + (L.big ? 'on' : '') + '">ใหญ่ (ไฮไลต์)</button></div>' +
      '<label class="ev-lb" style="margin-top:10px">ภาพปก <small>(ไม่บังคับ · ใส่แล้วใช้แทนลาย)</small></label><div class="ev-cvbox">' + (hasCv ? '<img src="' + esc(cv) + '" alt="">' : '') +
        '<label class="btn btn-secondary btn-sm">' + ic('fa-image') + ' ' + (hasCv ? 'เปลี่ยนภาพ' : 'เลือกภาพ') + '<input type="file" accept="image/jpeg,image/png,image/webp" data-cvf hidden></label>' + (hasCv ? '<button type="button" class="btn btn-ghost btn-sm pj-danger" data-cvrm>' + ic('fa-trash-can') + ' เอาออก</button>' : '') +
        '<small>แนะนำ 1600 × 600 พิกเซล (แนวนอน 8:3) · เลือกแล้วตัดภาพได้ · เก็บใน Google Drive' + (ED.cover && ED.cover !== 'rm' ? ' · <b>ยังไม่บันทึก</b>' : '') + '</small></div>' +
      '</div><div class="ev-lkpv"><span class="lb">ตัวอย่างการ์ดในหน้ารวม</span>' + card + '<span class="lb">ตัวอย่างหัวหน้ากิจกรรม</span>' + hero + '</div></div>';
  }
  async function loadEdCover() { var id = ED.id; try { var r = await apiCall('evCoverGet', { id: id, s: 'l' }); if (ED && ED.id === id && r.url) { ED.cvUrl = r.url; if (ED.step === 'basic') { readEd(); paintEditor(); } } } catch (e) { /* ไม่มีภาพปก */ } }
  function fileToImg(f) { return new Promise(function (ok, no) { var u = URL.createObjectURL(f), im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { URL.revokeObjectURL(u); no(new Error('อ่านไฟล์ภาพไม่ได้')); }; im.src = u; }); }
  function cropOut(im, c, w, h, maxLen) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
    g.drawImage(im, c.x, c.y, c.w, c.h, 0, 0, w, h);
    var q = 0.86, u = cv.toDataURL('image/jpeg', q); while (u.length > maxLen && q > 0.4) { q -= 0.08; u = cv.toDataURL('image/jpeg', q); }
    return u;
  }
  // ครอปภาพปก (สัดส่วน 8:3 ตายตัว) — ลากกรอบเพื่อเลื่อน · ลากมุมขวาล่าง/แถบซูมเพื่อย่อขยาย → { l: 1600×600, s: 480×180 }
  function cropCover(file) {
    return new Promise(async function (res) {
      var im; try { im = await fileToImg(file); } catch (e) { showToast(e.message, true); return res(null); }
      var IW = im.naturalWidth, IH = im.naturalHeight, AR = 8 / 3;
      var c = { w: Math.min(IW, IH * AR) }; c.h = c.w / AR; c.x = (IW - c.w) / 2; c.y = (IH - c.h) / 2; var c0 = Object.assign({}, c);
      var m = document.createElement('div'); m.className = 'modal-backdrop ev-crop';
      m.innerHTML = '<div class="modal-box"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-crop-simple') + ' ตัดภาพปก</h3>' +
        '<div class="tip">' + ic('fa-circle-info') + '<span><b>ขนาดแนะนำ 1600 × 600 พิกเซล</b> (แนวนอน 8:3) · อย่างน้อย 1200 × 450 · JPG / PNG · ระบบย่อไฟล์ให้เอง · วางเรื่องสำคัญไว้กลางภาพ (การ์ดปกติจะเห็นแค่ช่วงกลาง)</span></div>' +
        (IW < 1200 || IH < 450 ? '<div class="pj-hint" style="margin:0 0 10px">' + ic('fa-triangle-exclamation') + ' ภาพนี้ ' + IW + ' × ' + IH + ' พิกเซล เล็กกว่าที่แนะนำ อาจไม่คมชัดบนจอใหญ่</div>' : '') +
        '<div class="ev-cw"><canvas></canvas><div class="ev-cb"><span>ลากเพื่อเลื่อน · ลากมุมเพื่อย่อ/ขยาย</span><i></i></div></div>' +
        '<div class="mk-tools" style="display:flex;gap:10px;align-items:center;margin-top:12px">' + ic('fa-magnifying-glass-minus') + '<input type="range" min="0" max="100" value="100" data-zm style="flex:1">' + ic('fa-magnifying-glass-plus') + '<button type="button" class="btn btn-ghost btn-sm" data-rst>' + ic('fa-rotate-left') + ' เริ่มใหม่</button></div>' +
        '<div class="ev-cpv"><div><canvas width="320" height="120" data-p1></canvas>หัวหน้ากิจกรรม / การ์ดใหญ่</div><div><canvas width="96" height="96" data-p2></canvas>การ์ดปกติ</div></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-use>' + ic('fa-check') + ' ใช้ภาพนี้</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      var cv = m.querySelector('.ev-cw canvas'), box = m.querySelector('.ev-cb'), zm = m.querySelector('[data-zm]'), done = false;
      var DW = Math.min(1400, IW), DH = Math.round(DW * IH / IW); cv.width = DW; cv.height = DH; cv.getContext('2d').drawImage(im, 0, 0, DW, DH);
      var maxW = Math.min(IW, IH * AR), minW = Math.max(120, maxW * 0.2);
      function clamp() { c.w = Math.max(minW, Math.min(maxW, c.w)); c.h = c.w / AR; c.x = Math.max(0, Math.min(IW - c.w, c.x)); c.y = Math.max(0, Math.min(IH - c.h, c.y)); }
      function paint() {
        clamp(); box.style.left = c.x / IW * 100 + '%'; box.style.top = c.y / IH * 100 + '%'; box.style.width = c.w / IW * 100 + '%'; box.style.height = c.h / IH * 100 + '%';
        zm.value = Math.round((maxW - c.w) / Math.max(1, maxW - minW) * 100);
        var p1 = m.querySelector('[data-p1]').getContext('2d'); p1.drawImage(im, c.x, c.y, c.w, c.h, 0, 0, 320, 120);
        var p2 = m.querySelector('[data-p2]').getContext('2d'), sw = c.h; p2.drawImage(im, c.x + (c.w - sw) / 2, c.y, sw, c.h, 0, 0, 96, 96);
      }
      paint();
      var drag = null;
      box.addEventListener('pointerdown', function (e) { var r = cv.getBoundingClientRect(); drag = { rs: e.target.tagName === 'I', sx: e.clientX, sy: e.clientY, c: Object.assign({}, c), k: IW / r.width }; box.setPointerCapture(e.pointerId); e.preventDefault(); });
      box.addEventListener('pointermove', function (e) { if (!drag) return; var dx = (e.clientX - drag.sx) * drag.k, dy = (e.clientY - drag.sy) * drag.k; if (drag.rs) { c.w = drag.c.w + Math.max(dx, dy * AR); c.x = drag.c.x; c.y = drag.c.y; } else { c.x = drag.c.x + dx; c.y = drag.c.y + dy; } paint(); });
      box.addEventListener('pointerup', function () { drag = null; });
      zm.addEventListener('input', function () { var cx = c.x + c.w / 2, cy = c.y + c.h / 2; c.w = maxW - (maxW - minW) * zm.value / 100; c.h = c.w / AR; c.x = cx - c.w / 2; c.y = cy - c.h / 2; paint(); });
      function close(v) { if (done) return; done = true; hideModalEl(m); setTimeout(function () { m.remove(); URL.revokeObjectURL(im.src); }, 300); res(v); }
      m.addEventListener('click', function (e) {
        if (e.target.closest('[data-x]') || e.target === m) return close(null);
        if (e.target.closest('[data-rst]')) { c = Object.assign({}, c0); paint(); return; }
        if (e.target.closest('[data-use]')) { var W = Math.min(1600, Math.round(c.w)), H = Math.round(W / AR); close({ l: cropOut(im, c, W, H, 1100000) }); /* 2.45.6: ภาพเดียว ลง Google Drive */ }
      });
    });
  }

  // ---------- เหตุการณ์ ----------
  tabsEl.addEventListener('click', function (ev) { var b = ev.target.closest('[data-ev-tab]'); if (!b) return; st.tab = b.getAttribute('data-ev-tab'); route(); });
  topAct.addEventListener('click', function (ev) {
    if (ev.target.closest('[data-ev-new]')) { if (location.hash) history.replaceState(null, '', location.pathname); startEdit(null); }
    if (ev.target.closest('[data-ev-pubqr]')) openShare(null, 'cal');
  });
  // 2.45.6: แชร์ / QR / โปสเตอร์ — ปฏิทินรวม · หน้างาน · สมัครกิจกรรมย่อย · แบบประเมิน (QrStudio)
  function coverUrlOf(L, sz) { return L && L.cvf ? 'https://lh3.googleusercontent.com/d/' + L.cvf + '=w' + (sz || 1600) : ''; }
  async function openShare(cur, start) {
    if (!window.QrStudio) { await loadScriptOnce('assets/qrstudio.js'); }
    var cc = B.certCtx || {}, school = cc.school || '', calUrl = new URL('activity.html', location.href).href;
    var T = [{ key: 'cal', label: 'ปฏิทินกิจกรรมทั้งหมด', sub: 'หน้ารวมทุกงานของโรงเรียน', icon: 'fa-calendar-days', color: '#0891b2', url: calUrl, title: 'ปฏิทินกิจกรรมโรงเรียน', tag: 'ปฏิทินกิจกรรมโรงเรียน', meta: 'ดูกิจกรรม · สมัคร · ดูผล · รูป · เกียรติบัตร', cap: 'สแกนดูกิจกรรมทั้งหมด' }];
    if (!cur) return QrStudio.open({ title: 'กิจกรรมโรงเรียน', targets: T, start: 'cal', head: { title: 'ปฏิทินกิจกรรมโรงเรียน', sub: school, emoji: '🏫', color: '#0891b2', school: school || 'กิจกรรมโรงเรียน' } });
    var e = cur.ev, M = MD(), L = e.look || {}, ok = e.status === 'approved';
    if (ok && M.pub) {
      T.push({ key: 'ev', label: 'หน้างานนี้', sub: 'รายละเอียด · กิจกรรมย่อย · ผล · รูป', icon: 'fa-flag', color: e.color, url: pubUrl(e), tag: 'สแกนดูรายละเอียด · สมัคร · ดูผล', meta: [thRange(e.dateFrom, e.dateTo), e.place].filter(Boolean).join(' · '), cap: 'สแกนดูรายละเอียด' });
      var its = (cur.items || []).filter(function (it) { return it.kind !== 'none'; });
      if (M.items && its.length) T.push({ key: 'item', label: 'สมัครกิจกรรมย่อย', sub: 'สแกนแล้วเข้าหน้าสมัครรายการนั้นตรง ๆ', icon: 'fa-user-plus', color: '#ea580c', hint: 'สแกน QR → เลือกห้อง → เลือกชื่อ → ยืนยัน', cap: 'สแกนเพื่อสมัคร',
        items: its.map(function (it) { var x = STATE[it.state] || STATE.none; return { label: it.name, state: x[1], url: pubUrl(e, it), due: it.regTo ? 'ปิดรับ ' + thDT(it.regTo) : '', meta: [lvTxt(it.levels), KIND[it.kind], it.date ? thD(it.date) : ''].filter(Boolean).join(' · ') }; }) });
    }
    if (M.survey) T.push({ key: 'sv', label: 'แบบประเมินความพึงพอใจ', sub: (cur.survey && cur.survey.n ? 'ตอบแล้ว ' + cur.survey.n + ' คน' : 'ยังไม่มีคนตอบ'), icon: 'fa-face-smile', color: '#db2777', url: svUrl(), title: 'แบบประเมินความพึงพอใจ', tag: 'แบบประเมินความพึงพอใจ', meta: 'ผู้ตอบ: ' + ((e.survey || {}).who || 'ผู้เข้าร่วม') + ' · ใช้เวลาไม่เกิน 1 นาที', hint: 'สแกน QR เพื่อทำแบบประเมิน · ขอบคุณครับ/ค่ะ', cap: 'สแกนทำแบบประเมิน',
      count: function () { return apiCall('evSurveyCount', { id: e.id }).then(function (r) { return r.n; }); } });
    QrStudio.open({ title: e.title, targets: T, start: start, head: { title: e.title, sub: [thRange(e.dateFrom, e.dateTo), e.place].filter(Boolean).join(' · '), emoji: e.icon || '', color: e.color, pat: L.pat || '', cover: coverUrlOf(L), school: [school, 'กิจกรรมโรงเรียน'].filter(Boolean).join(' · ') },
      style: L.qr || null, onRemember: cur.can && cur.can.edit ? async function (st) { var r = await apiCall('evQrStyle', { id: e.id, qr: st }); CUR.ev.look = r.look; } : null });
  }
  // 2.45.5: QR + ลิงก์หน้าสาธารณะ (แทนด้วย openShare แล้ว — คงไว้เผื่อเรียกจากที่อื่น)
  async function pubQr() {
    var url = new URL('activity.html', location.href).href;
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-qrbox" style="max-width:380px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-globe') + ' หน้าสาธารณะ กิจกรรมโรงเรียน</h3><p class="pj-mut" style="margin:0">ไม่ต้องล็อกอิน · ดูปฏิทิน สมัคร ดูผล รูป เกียรติบัตร</p><div id="evPubQr"></div><div class="url">' + esc(url) + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-qr-png>' + ic('fa-download') + ' บันทึก QR</button><button type="button" class="btn btn-success" data-qr-copy>' + ic('fa-copy') + ' คัดลอกลิงก์</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    function close() { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }
    try { if (!window.QRCode) await loadScriptOnce('assets/qrcode.min.js'); new QRCode(m.querySelector('#evPubQr'), { text: url, width: 200, height: 200, correctLevel: QRCode.CorrectLevel.M }); } catch (e) { m.querySelector('#evPubQr').textContent = 'สร้าง QR ไม่ได้'; }
    m.addEventListener('click', async function (e) {
      if (e.target.closest('[data-x]') || e.target === m) return close();
      if (e.target.closest('[data-qr-copy]')) { try { await navigator.clipboard.writeText(url); showToast('คัดลอกลิงก์แล้ว'); } catch (x) { showToast('คัดลอกไม่ได้ — กดค้างที่ลิงก์เพื่อคัดลอก', true); } return; }
      if (e.target.closest('[data-qr-png]')) { try { var d = document.createElement('div'); new QRCode(d, { text: url, width: 800, height: 800, correctLevel: QRCode.CorrectLevel.M }); var bl = await (await fetch(d.querySelector('canvas').toDataURL('image/png'))).blob(); downloadBlob(bl, 'QR กิจกรรมโรงเรียน.png'); } catch (x) { showToast(x.message, true); } }
    });
  }
  var PEND = null;
  window.addEventListener('hashchange', function () { if (ED || PEND) return; route(); });
  body.addEventListener('change', function (ev) {
    var s = ev.target.closest('[data-st-add]'); if (s && s.value && ED) { readEd(); ED.ev.staff.push(s.value); paintEditor(); return; }
    if (ev.target.matches('[data-e="icon"]') && ED) { readEd(); paintEditor(); }
    if (ev.target.matches('[data-cvf]') && ED && ev.target.files[0]) { var f = ev.target.files[0]; ev.target.value = ''; readEd(); cropCover(f).then(function (v) { if (v && ED) { ED.cover = v; paintEditor(); } }); }
  });
  body.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-ev-tog]'))) { var id = b.getAttribute('data-ev-tog'); OPEN[id] = !OPEN[id]; paintEv(); return; }
    if (t.closest('[data-ev-edit]')) { startEdit(CUR); return; }
    if (t.closest('[data-ev-xls]')) { exportXls(); return; }
    if (t.closest('[data-ev-share]')) { openShare(CUR, MD().pub ? 'ev' : 'sv'); return; }
    if (t.closest('[data-ev-copy]')) { try { await navigator.clipboard.writeText(pubUrl(CUR.ev)); showToast('คัดลอกลิงก์แล้ว'); } catch (e) { prompt('คัดลอกลิงก์นี้', pubUrl(CUR.ev)); } return; }
    if (t.closest('[data-ev-submit]') || t.closest('[data-ev-pub]')) {
      var pub = !!t.closest('[data-ev-pub]');
      if (!(await askConfirm(pub ? 'เผยแพร่ "' + esc(CUR.ev.title) + '" ที่หน้าสาธารณะเลยหรือไม่? นักเรียนจะเห็นและสมัครได้ทันที' : 'ส่ง "' + esc(CUR.ev.title) + '" ให้ผู้ดูแลกิจกรรมโรงเรียนอนุมัติ?', pub ? 'เผยแพร่' : 'ส่งขออนุมัติ'))) return;
      var r = await withProgress(pub ? 'กำลังเผยแพร่' : 'กำลังส่ง', function () { return apiCall('evSubmit', { id: CUR.ev.id, approve: pub }); }, { successLabel: pub ? 'เผยแพร่แล้ว' : 'ส่งขออนุมัติแล้ว' });
      if (r.ok) { CUR = r.data; B = await apiCall('evBoot', {}).catch(function () { return B; }); paintEv(); }
      return;
    }
    if ((b = t.closest('[data-ev-dec]'))) {
      var act = b.getAttribute('data-ev-dec'), note = '';
      if (act === 'approve') { if (!(await askConfirm('อนุมัติและเผยแพร่ "' + esc(CUR.ev.title) + '"?', 'อนุมัติ'))) return; }
      else { note = await noteModal(act === 'reject' ? ic('fa-rotate-left') + ' ส่งกลับแก้' : ic('fa-eye-slash') + ' ยกเลิกการเผยแพร่', act === 'reject' ? 'ระบุสิ่งที่ต้องแก้ (ผู้สร้างจะเห็นข้อความนี้)' : 'หน้าสาธารณะจะไม่แสดงงานนี้ — ผู้สมัครเดิมยังอยู่ (ไม่บังคับใส่เหตุผล)', act === 'reject'); if (note === null) return; }
      var r2 = await withProgress('กำลังบันทึก', function () { return apiCall('evDecide', { id: CUR.ev.id, act: act, note: note }); }, { successLabel: 'บันทึกแล้ว' });
      if (r2.ok) { CUR = r2.data; B = await apiCall('evBoot', {}).catch(function () { return B; }); paintEv(); }
      return;
    }
    if (t.closest('[data-ev-del]')) {
      if (!(await askConfirm('ลบ "' + esc(CUR.ev.title) + '" พร้อมรายการและรายชื่อผู้สมัครทั้งหมด? <b>กู้คืนไม่ได้</b>', 'ลบงานกิจกรรม'))) return;
      var r3 = await withProgress('กำลังลบ', function () { return apiCall('evDelete', { id: CUR.ev.id }); }, { successLabel: 'ลบแล้ว' });
      if (r3.ok) { CUR = null; history.replaceState(null, '', location.pathname); await boot(); }
      return;
    }
    if ((b = t.closest('[data-ev-add]'))) { var it = CUR.items.filter(function (x) { return x.id === b.getAttribute('data-ev-add'); })[0]; if (it) addModal(it); return; }
    if ((b = t.closest('[data-ev-out]')) || (b = t.closest('[data-ev-undo]'))) {
      var undo = b.hasAttribute('data-ev-undo'), rid = b.getAttribute(undo ? 'data-ev-undo' : 'data-ev-out'), nt = '';
      if (!undo) { nt = await noteModal(ic('fa-user-minus') + ' ถอนชื่อ', 'เหตุผล (ไม่บังคับ) เช่น สมัครผิดคน · ถอนแล้วคืนชื่อได้', false); if (nt === null) return; }
      var r4 = await withProgress(undo ? 'กำลังคืนชื่อ' : 'กำลังถอนชื่อ', function () { return apiCall('evRegOut', { regId: rid, note: nt, undo: undo }); }, { successLabel: undo ? 'คืนชื่อแล้ว' : 'ถอนชื่อแล้ว' });
      if (r4.ok) { CUR = r4.data; paintEv(); }
      return;
    }
    // ตัวแก้ไข
    if (!ED) return;
    if (t.closest('[data-ed-cancel]')) { readEd(); if (!(await askConfirm('ออกจากหน้าแก้ไข? ข้อมูลที่ยังไม่ได้บันทึกจะหาย', 'ออก'))) return; var back = ED.id; ED = null; if (back) { if (location.hash !== '#ev=' + back) history.replaceState(null, '', '#ev=' + back); openEv(back); } else route(); return; }
    if (t.closest('[data-ed-save]')) { saveEd(false); return; }
    if (t.closest('[data-ed-draft]')) { saveEd(true); return; }
    if ((b = t.closest('[data-pre]'))) { var pk = b.getAttribute('data-pre'); ED.ev.preset = pk; ED.ev.mods = modsFrom(pk); ED.ev.icon = PRE[pk][0]; ED.ev.color = pk === 'behav' ? '#0d9488' : pk === 'camp' ? '#16a34a' : ED.ev.color; ED.step = 'basic'; paintEditor(); return; }
    if ((b = t.closest('[data-wz]')) && !b.disabled) { readEd(); var to = b.getAttribute('data-wz'), S0 = steps().map(function (s) { return s[0]; }); if (S0.indexOf(to) > S0.indexOf(ED.step) && !stepOk(ED.step)) return; ED.step = to; paintEditor(); window.scrollTo(0, 0); return; }
    if (t.closest('[data-wz-next]')) { readEd(); go(1); return; }
    if (t.closest('[data-wz-prev]')) { readEd(); go(-1); return; }
    if ((b = t.closest('[data-ccm]'))) { readEd(); ED.ev.mods.cc.mode = b.getAttribute('data-ccm'); paintEditor(); return; }
    if ((b = t.closest('[data-emo]'))) { readEd(); ED.ev.icon = b.getAttribute('data-emo'); paintEditor(); return; }
    if ((b = t.closest('[data-col]'))) { readEd(); ED.ev.color = b.getAttribute('data-col'); paintEditor(); return; }
    if ((b = t.closest('[data-pat]')) && ED) { readEd(); ED.ev.look.pat = b.getAttribute('data-pat'); paintEditor(); return; }
    if ((b = t.closest('[data-big]')) && ED) { readEd(); ED.ev.look.big = +b.getAttribute('data-big'); paintEditor(); return; }
    if (t.closest('[data-cvrm]') && ED) { readEd(); ED.cover = ED.cvUrl ? 'rm' : null; if (!ED.cvUrl) ED.cover = null; paintEditor(); return; }
    if ((b = t.closest('[data-st-rm]'))) { readEd(); ED.ev.staff = ED.ev.staff.filter(function (x) { return x !== b.getAttribute('data-st-rm'); }); paintEditor(); return; }
    if (t.closest('[data-sc-add]')) { readEd(); ED.ev.schedule.push({ t: '', x: '' }); paintEditor(); var q = body.querySelectorAll('[data-sc-t]'); if (q.length) q[q.length - 1].focus(); return; }
    if ((b = t.closest('[data-sc-rm]'))) { readEd(); ED.ev.schedule.splice(+b.getAttribute('data-sc-rm'), 1); paintEditor(); return; }
    if (t.closest('[data-it-add]')) { readEd(); itemModal(-1); return; }
    if ((b = t.closest('[data-it-ed]'))) { readEd(); itemModal(+b.getAttribute('data-it-ed')); return; }
    if ((b = t.closest('[data-it-rm]'))) {
      var i = +b.getAttribute('data-it-rm'), x = ED.items[i]; readEd();
      if (x.n) { showToast('"' + x.name + '" มีผู้สมัคร ' + x.n + ' รายการ — ถอนชื่อออกก่อนจึงจะลบได้', true); return; }
      if (!(await askConfirm('ลบรายการ "' + esc(x.name) + '"?', 'ลบรายการ'))) return;
      ED.items.splice(i, 1); paintEditor(); return;
    }
    if ((b = t.closest('[data-it-up]')) || (b = t.closest('[data-it-dn]'))) {
      readEd(); var up = b.hasAttribute('data-it-up'), k = +b.getAttribute(up ? 'data-it-up' : 'data-it-dn'), j = up ? k - 1 : k + 1;
      if (j < 0 || j >= ED.items.length) return; var tmp = ED.items[k]; ED.items[k] = ED.items[j]; ED.items[j] = tmp; paintEditor(); return;
    }
  });
  window.addEventListener('beforeunload', function (e) { if (ED) { e.preventDefault(); e.returnValue = ''; } });
  // ตั้งค่า: เปิด/ปิดระบบ
  body.addEventListener('change', async function (ev) {
    if (ev.target.id !== 'evOn') return;
    var on = ev.target.checked;
    var r = await withProgress(on ? 'กำลังเปิดระบบ' : 'กำลังปิดระบบ', function () { return apiCall('evCfgSave', { enabled: on }); }, { successLabel: on ? 'เปิดให้ครูทุกคนใช้แล้ว' : 'ปิดระบบแล้ว (เฉพาะผู้ดูแล)' });
    if (r.ok) { B.cfg.enabled = on; boot(); } else ev.target.checked = !on;
  });
  // ================= 2.44.0 =================
  // ---------- ห้องที่ปรึกษา ----------
  function showAdv() {
    var by = {}; (B.adv || []).forEach(function (a) { (by[a.eventId] = by[a.eventId] || { a: a, list: [] }).list.push(a); });
    body.innerHTML = '<div class="pj-hint big" style="margin-bottom:12px">' + ic('fa-circle-info') + ' นักเรียนในห้องที่คุณเป็นครูที่ปรึกษา ที่สมัครกิจกรรมโรงเรียน (งานที่เผยแพร่ · ย้อนหลัง 60 วัน)</div>' +
      Object.keys(by).map(function (k) {
        var x = by[k];
        return '<div class="card"><h3 class="pj-h0"><span class="ev-emo" style="font-size:1.2rem">' + esc(x.a.icon || '📅') + '</span> ' + esc(x.a.title) + ' <small>' + esc(thD(x.a.date)) + '</small></h3><div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>ห้อง</th><th>ชื่อ</th><th>รายการ</th><th>ผล</th></tr></thead><tbody>' +
          x.list.map(function (g) { return '<tr><td class="nw">' + esc(g.room) + '</td><td>' + (g.team ? '<b>' + esc(g.team) + '</b><br>' : '') + g.names.map(esc).join('<br>') + '</td><td>' + esc(g.item) + '</td><td>' + resBadge(g.result) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
      }).join('');
  }

  // ---------- ออกเกียรติบัตร (สร้างชุดในคลังเกียรติบัตร + สร้างไฟล์ภาพอัตโนมัติ) ----------
  // ---------- ผล & เกียรติบัตร (2.45.0) ----------
  function certPeople() {
    var M = MD(), cc = M.cc || {}, D = cmp();
    return D.people.map(function (x) {
      var s = attStat(x.id), auto = cc.mode === 'manual' ? false : (!M.att || s.pct === null ? true : s.pct >= (cc.pct || 0));
      return { x: x, s: s, auto: auto, ok: x.cert === true || (x.cert === null && auto) };
    });
  }
  function certTab() {
    var e = CUR.ev, M = MD(), cc = M.cc || {}, c = CUR.can, h = '';
    var nRes = CUR.regs.filter(function (g) { return !g.out && g.result; }).length, nLive = CUR.regs.filter(function (g) { return !g.out; }).length;
    if (M.items) h += '<div class="card"><h3 class="pj-h0">' + ic('fa-ranking-star') + ' ผลการแข่งขัน</h3><div class="ev-resrow"><span>' + ic('fa-list-check') + ' บันทึกผลแล้ว <b>' + nRes + '</b> / ' + nLive + ' รายการ <small class="pj-mut">(กด "บันทึกผล" ในแต่ละกิจกรรมย่อย ที่แท็บกิจกรรมย่อย)</small></span></div>' +
      (M.pub ? '<label class="ev-sw" style="margin-top:10px"><input type="checkbox" id="evResPub"' + (e.resPub ? ' checked' : '') + (e.status === 'approved' ? '' : ' disabled') + '> <span><b>ประกาศผลที่หน้าสาธารณะ</b><br><small class="pj-mut">แสดงผู้ได้รางวัลในหน้ากิจกรรมของนักเรียน' + (e.status === 'approved' ? '' : ' (เผยแพร่งานก่อน)') + '</small></span></label>' : '') + '</div>';
    if (!M.cert) return h;
    var rule = cc.mode === 'result' ? 'ตามผลการแข่งขัน (ผู้ได้รางวัล / ทุกคนที่สมัคร)' : cc.mode === 'manual' ? 'ครูเลือกเองรายคน' : 'เข้าร่วมอย่างน้อย ' + (cc.pct || 0) + '%' + (M.att ? ' ของการเช็คชื่อ' : ' (ไม่มีเช็คชื่อ = ได้ทุกคน)');
    h += '<div class="card"><h3 class="pj-h0">' + ic('fa-award') + ' เกียรติบัตร</h3><p class="pj-mut">เกณฑ์: <b>' + esc(rule) + '</b> · เปลี่ยนได้ที่ "แก้ไข" › ตั้งค่าเพิ่มเติม</p>' +
      '<div class="ev-acts">' + (e.certId ? '<a class="btn btn-secondary btn-sm" href="certs.html">' + ic('fa-award') + ' ออกเกียรติบัตรแล้ว — ดูในคลังเกียรติบัตร</a>' : '<button type="button" class="btn btn-primary btn-sm" data-ev-cert>' + ic('fa-award') + ' ออกเกียรติบัตร</button>') + '</div>';
    if (cc.mode !== 'result' && M.ppl) {
      var P = certPeople(), n = P.filter(function (p) { return p.ok; }).length;
      h += '<div class="ev-rh"><b>ได้เกียรติบัตร ' + n + ' / ' + P.length + ' คน</b></div>' + (P.length ? '<div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>#</th><th>ห้อง</th><th>ชื่อ-สกุล</th>' + (M.att ? '<th>เข้าร่วม</th>' : '') + '<th>ผล</th><th>กำหนดเอง</th></tr></thead><tbody>' +
        P.map(function (p, i) { var x = p.x; return '<tr' + (p.ok ? '' : ' class="out"') + '><td>' + (i + 1) + '</td><td class="nw">' + esc(x.roomName) + '</td><td>' + esc(x.name) + '</td>' + (M.att ? '<td class="nw">' + (p.s.pct === null ? '<span class="pj-mut">—</span>' : p.s.ok + '/' + p.s.n + ' (' + p.s.pct + '%)') + '</td>' : '') +
          '<td>' + (p.ok ? '<span class="ev-res r0">' + ic('fa-check') + ' ได้</span>' : '<span class="pj-mut">ไม่ได้</span>') + '</td><td><select data-pcert="' + esc(x.id) + '"' + (c.edit ? '' : ' disabled') + '><option value=""' + (x.cert === null ? ' selected' : '') + '>ตามเกณฑ์ (' + (p.auto ? 'ได้' : 'ไม่ได้') + ')</option><option value="1"' + (x.cert === true ? ' selected' : '') + '>ให้ได้</option><option value="0"' + (x.cert === false ? ' selected' : '') + '>ไม่ให้</option></select></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="pj-mut ev-none">ยังไม่มีผู้เข้าร่วม</div>');
    }
    return h + '</div>';
  }
  var CTPL = null; // เทมเพลตที่เลือกล่าสุด
  async function certModal() {
    var e = CUR.ev, M = MD(), cc0 = M.cc || {}, cc = B.certCtx || {}, t = {}; try { t = (await currentAcademicTerm()) || {}; } catch (x) { t = {}; }
    var res = cc0.mode === 'result' || !M.ppl;
    var win = CUR.regs.filter(function (g) { return !g.out && g.result && g.result !== 'เข้าร่วม'; }), all = CUR.regs.filter(function (g) { return !g.out; });
    var pp = res ? [] : certPeople().filter(function (p) { return p.ok; });
    if (!CTPL) CTPL = CertTpl.PRESETS[0];
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox ev-imodal" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-award') + ' ออกเกียรติบัตร: ' + esc(e.title) + '</h3>' +
      '<p class="pj-mut">สร้างเกียรติบัตรภายในโรงเรียน (ออกเลขที่ให้) ในคลังเกียรติบัตร พร้อมไฟล์รายคน · นักเรียนค้นหาได้ที่หน้าค้นหาเกียรติบัตร' + (M.items ? ' · ครูผู้รับผิดชอบรายการจะเป็น "ครูผู้ฝึกสอน"' : '') + '</p>' +
      (res ? '<label class="ev-lb">ออกให้ใคร</label><div class="ev-seg"><button type="button" class="on" data-who="win">ผู้ได้รางวัล (' + win.length + ')</button><button type="button" data-who="all">ทุกคนที่สมัคร (' + all.length + ')</button></div>' +
        '<p class="pj-mut" style="font-size:.84rem;margin:6px 0 0">"ทุกคน" = คนที่ยังไม่มีผลหรือผล "เข้าร่วม" ได้เกียรติบัตรเข้าร่วมกิจกรรม</p>' : '<p><b>ผู้ได้รับ ' + pp.length + ' คน</b> <small class="pj-mut">(ตามเกณฑ์ในแท็บผล & เกียรติบัตร)</small></p>') +
      '<label class="ev-lb">เทมเพลต</label><div class="ev-tplrow"><span id="ecTpl"><b>' + esc(CTPL.name) + '</b> <small class="pj-mut">' + (CTPL.scope === 'global' ? 'เทมเพลตกลาง' : CTPL.scope === 'preset' ? 'สำเร็จรูป' : 'ของฉัน') + '</small></span><button type="button" class="btn btn-ghost btn-sm" data-tpl>' + ic('fa-swatchbook') + ' เลือก / สร้างเทมเพลต</button></div>' +
      '<div class="ev-grid" style="margin-top:6px">' +
      fld('วันที่ในเกียรติบัตร', '<input type="date" id="ecDate" value="' + esc(e.dateTo || e.dateFrom) + '">') +
      fld('ปีการศึกษา / ภาคเรียน', '<div style="display:flex;gap:6px"><input type="text" id="ecYear" value="' + esc(e.year || t.year || '') + '" maxlength="4" style="width:90px"><select id="ecSem"><option value="1"' + (String(t.semester) === '1' ? ' selected' : '') + '>ภาคเรียนที่ 1</option><option value="2"' + (String(t.semester) !== '1' ? ' selected' : '') + '>ภาคเรียนที่ 2</option></select></div>') +
      fld('กลุ่มบริหารงาน *', '<select id="ecDept"><option value="">— เลือก —</option>' + (cc.departments || []).map(function (d) { return '<option' + (d === cc.myDept ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select>', 'w2') +
      fld('ผู้ลงนาม', '<input type="text" id="ecSign" maxlength="120" value="' + esc(cc.signName || '') + '" placeholder="ชื่อ-สกุล">') +
      fld('ตำแหน่ง', '<input type="text" id="ecRole" maxlength="160" value="' + esc(cc.signRole || '') + '">') +
      fld('ชนิดไฟล์', '<div class="ev-seg"><button type="button" class="on" data-fmt="jpg">JPG (ไฟล์เล็ก)</button><button type="button" data-fmt="pdf">PDF (คมกว่า)</button></div>') +
      fld('', '<label class="ev-sw"><input type="checkbox" id="ecQr" checked> <span>ใส่ QR ตรวจสอบ <small class="pj-mut">(ถ้าเทมเพลตมีช่อง QR)</small></span></label>') +
      fld('', '<label class="ev-sw"><input type="checkbox" id="ecImg" checked> <span>สร้างไฟล์เกียรติบัตรอัตโนมัติ (อัปเข้าคลังให้เลย)<br><small class="pj-mut">ไม่เลือก = จองเลขอย่างเดียว แล้วอัปไฟล์เองทีหลัง</small></span></label>', 'w2') +
      '</div><div id="ecPrev" class="ev-cprev"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-prev>' + ic('fa-eye') + ' ดูตัวอย่าง</button><span class="pj-sp" style="flex:1"></span><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-go>' + ic('fa-award') + ' ออกเกียรติบัตร</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var who = 'win', fmt = 'jpg', close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    function people() {
      var out = [];
      if (!res) { pp.forEach(function (p) { out.push({ it: null, g: null, res: '', name: p.x.name, cls: p.x.roomName, code: '' }); }); return out; }
      var src = who === 'win' ? win : all;
      CUR.items.forEach(function (it) {
        src.filter(function (g) { return g.itemId === it.id; }).forEach(function (g) {
          var r = g.result && g.result !== 'เข้าร่วม' ? g.result : '';
          g.members.forEach(function (mm) { out.push({ it: it, g: g, res: r, name: mm.n, cls: g.roomName, code: mm.c || '' }); });
        });
      });
      return out;
    }
    function dataOf(x) { var o = m.querySelector('#ecDate').value; return { name: x.name, cls: x.cls, place: x.res, award: x.res ? '' : 'เข้าร่วมกิจกรรม', comp: x.it ? (x.it.kind === 'none' ? 'กิจกรรม ' : 'การแข่งขัน ') + x.it.name + (x.g && x.g.team ? ' (ทีม ' + x.g.team + ')' : '') : '', act: e.title, date: o, school: cc.school || '', signName: m.querySelector('#ecSign').value.trim(), signRole: m.querySelector('#ecRole').value.trim() }; }
    m.addEventListener('click', async function (ev) {
      var t2 = ev.target, b;
      if (t2.closest('[data-x]') || t2 === m) return close();
      if ((b = t2.closest('[data-who]'))) { who = b.getAttribute('data-who'); m.querySelectorAll('[data-who]').forEach(function (x) { x.classList.toggle('on', x === b); }); return; }
      if ((b = t2.closest('[data-fmt]'))) { fmt = b.getAttribute('data-fmt'); m.querySelectorAll('[data-fmt]').forEach(function (x) { x.classList.toggle('on', x === b); }); return; }
      if (t2.closest('[data-tpl]')) { var tp = await CertTpl.pick({ title: 'เลือกเทมเพลตเกียรติบัตร' }); if (tp) { CTPL = tp; m.querySelector('#ecTpl').innerHTML = '<b>' + esc(tp.name) + '</b>'; m.querySelector('#ecPrev').innerHTML = ''; } return; }
      if (t2.closest('[data-prev]')) {
        var P = people(); if (!P.length) { showToast(res ? 'ยังไม่มีผู้ได้รางวัล — บันทึกผลก่อน หรือเลือก "ทุกคนที่สมัคร"' : 'ยังไม่มีผู้ได้รับเกียรติบัตร', true); return; }
        var box = m.querySelector('#ecPrev'); box.innerHTML = '<div class="loading">กำลังวาด...</div>';
        try { var A = await CertTpl.assets(CTPL), cv = await CertTpl.render(CTPL, A, Object.assign(dataOf(P[0]), { no: 'บนค. ' + (m.querySelector('#ecYear').value || '') + '/xxxx', qr: m.querySelector('#ecQr').checked ? location.origin + '/verify.html?t=preview' : '' }), { scale: 0.5 }); box.innerHTML = ''; cv.style.width = '100%'; cv.style.height = 'auto'; box.appendChild(cv); } catch (x2) { box.innerHTML = err(x2.message); }
        return;
      }
      if (!t2.closest('[data-go]')) return;
      var P2 = people(); if (!P2.length) { showToast(res ? 'ยังไม่มีผู้ได้รางวัล — บันทึกผลก่อน หรือเลือก "ทุกคนที่สมัคร"' : 'ยังไม่มีผู้ได้รับเกียรติบัตร', true); return; }
      var dept = m.querySelector('#ecDept').value; if (!dept) { showToast('กรุณาเลือกกลุ่มบริหารงาน', true); return; }
      var year = m.querySelector('#ecYear').value.trim(), sem = m.querySelector('#ecSem').value, mkImg = m.querySelector('#ecImg').checked, qr = m.querySelector('#ecQr').checked, date = m.querySelector('#ecDate').value;
      if (!(await askConfirm('ออกเกียรติบัตร <b>' + P2.length + ' ใบ</b> (จองเลขที่ทันที — ลบแล้วเลขไม่นำกลับมาใช้)?', 'ออกเกียรติบัตร'))) return;
      var gm = {}, groups = [], flat = [];
      P2.forEach(function (x) {
        var k = (x.it ? x.it.id : '-') + '|' + x.res;
        if (!gm[k]) { gm[k] = { competition: x.it ? x.it.name : '', award: x.res ? '' : 'เข้าร่วมกิจกรรม', place: x.res, coaches: x.it ? (x.it.teachers || []) : [], people: [], _p: [] }; groups.push(gm[k]); }
        gm[k].people.push({ name: x.name, cls: x.cls, code: x.code }); gm[k]._p.push(x);
      });
      groups.forEach(function (g) { g._p.forEach(function (x) { flat.push(x); }); });
      var rows0 = flat.map(dataOf), tpl = CTPL; close();
      var r = await withProgress('กำลังออกเกียรติบัตร', async function (pr) {
        pr.setProgress(3, 'กำลังจองเลขที่เกียรติบัตร');
        var rs = await apiCall('certCreate', { scope: 'internal', kind: 'student', academicYear: year, semester: sem, activity: e.title, certDate: date, certType: 'award', agency: cc.school || 'โรงเรียน', attendMode: 'onsite', department: dept, responsibleIds: [CUR.ev.ownerId].filter(Boolean),
          groups: groups.map(function (g) { return { competition: g.competition, award: g.award, place: g.place, coaches: g.coaches, people: g.people }; }) });
        await apiCall('evCertSet', { id: e.id, certId: rs.certId });
        var fails = [];
        if (mkImg) fails = (await CertTpl.generate({ certId: rs.certId, tpl: tpl, fmt: fmt, qr: qr, pr: pr, from: 8, to: 98, rows: rs.items.map(function (itm, i) { return { itemId: itm.id, certNo: itm.certNo, data: rows0[i] }; }) })).fails;
        return { fails: fails, n: rs.items.length };
      }, { successLabel: 'ออกเกียรติบัตรแล้ว', upload: mkImg });
      if (r.ok) {
        if (r.data.fails.length) showToast('ออก ' + r.data.n + ' ใบ · อัปไฟล์ไม่สำเร็จ ' + r.data.fails.length + ' ใบ (อัปเองได้ที่คลังเกียรติบัตร)', true);
        CUR = await apiCall('evGet', { id: e.id }).catch(function () { return CUR; }); paintEv();
      }
    });
  }
  // เพิ่มผู้เข้าร่วมทั้งห้อง / ทั้งระดับ
  async function bulkModal() {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-school') + ' เพิ่มผู้เข้าร่วมทั้งห้อง / ทั้งระดับ</h3>' +
      '<label class="ev-lb">ทั้งระดับชั้น</label><div class="ev-lvs">' + ['1', '2', '3', '4', '5', '6'].map(function (x) { return '<label><input type="checkbox" data-blv="' + x + '"> ม.' + x + '</label>'; }).join('') + '</div>' +
      '<label class="ev-lb">หรือเลือกห้อง</label><div id="bR" class="ev-names ev-rooms"><div class="loading">กำลังโหลด...</div></div><p class="pj-mut" style="font-size:.84rem">ดึงรายชื่อนักเรียนปัจจุบันจากเว็บเช็คชื่อ · คนที่อยู่แล้วจะข้าม</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-ok>' + ic('fa-user-plus') + ' เพิ่ม</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }, box = m.querySelector('#bR');
    try { var r = await apiCall('evRoster', {}); box.innerHTML = r.rooms.map(function (x) { return '<label class="ev-nm"><input type="checkbox" data-br="' + esc(x.id) + '"> ' + esc(x.name) + '</label>'; }).join('') || '<div class="pj-mut">ไม่พบห้องเรียน</div>'; } catch (e) { box.innerHTML = err(e.message); }
    m.addEventListener('change', function (ev) { var lv = ev.target.getAttribute('data-blv'); if (lv) m.querySelectorAll('[data-br]').forEach(function (x) { if (x.getAttribute('data-br').charAt(1) === lv) { x.checked = ev.target.checked; x.disabled = ev.target.checked; } }); });
    m.addEventListener('click', async function (ev) {
      if (ev.target.closest('[data-x]') || ev.target === m) return close();
      if (!ev.target.closest('[data-ok]')) return;
      var lv = Array.prototype.filter.call(m.querySelectorAll('[data-blv]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-blv'); });
      var rooms = Array.prototype.filter.call(m.querySelectorAll('[data-br]'), function (x) { return x.checked && !x.disabled; }).map(function (x) { return x.getAttribute('data-br'); });
      if (!lv.length && !rooms.length) { showToast('เลือกระดับชั้นหรือห้องก่อน', true); return; }
      var n0 = cmp().people.length;
      var r2 = await withProgress('กำลังเพิ่มรายชื่อ', function () { return apiCall('evCampPeople', { id: CUR.ev.id, levels: lv, rooms: rooms }); }, { successLabel: 'เพิ่มแล้ว' });
      if (r2.ok) { CUR = r2.data; close(); showToast('เพิ่มผู้เข้าร่วม ' + (cmp().people.length - n0) + ' คน'); paintEv(); }
    });
  }
  function exportPpl() {
    var M = MD(), hd = ['ที่', 'ห้อง', 'ชื่อ-สกุล', 'ที่มา'].concat(M.groups ? ['กลุ่ม'] : [], M.att ? ['เข้าร่วม (%)'] : []), rows = [];
    cmp().people.forEach(function (x, i) { var g = grpOf(x.grp), s = attStat(x.id); rows.push([i + 1, x.roomName, x.name, x.src === 'self' ? 'สมัครเอง' : 'ครูเพิ่ม'].concat(M.groups ? [g ? g.n : ''] : [], M.att ? [s.pct === null ? '' : s.pct] : [])); });
    var blob = buildXlsx('ผู้เข้าร่วม', hd, rows, [6, 10, 30, 12, 14, 12], 'รายชื่อผู้เข้าร่วม — ' + CUR.ev.title);
    downloadBlob(blob, ('ผู้เข้าร่วม ' + CUR.ev.title).replace(/[\\/:*?"<>|]/g, ' ') + '.xlsx');
  }

  // ---------- ค่ายปรับปรุงพฤติกรรม: หน้าค่าย ----------
  function cmp() { return CUR.camp || { people: [], att: {} }; }
  function campKeys(c) { return c.mode === 'act' ? (c.slots || []).map(function (s) { return { k: 'a:' + s.id, l: (s.day ? thShort(s.day) + ' ' : '') + (s.t ? s.t + ' ' : '') + s.x }; }) : (c.days || []).map(function (d, i) { return { k: 'd:' + d, l: 'วันที่ ' + (i + 1) + ' · ' + thD(d, true) }; }); }
  function thShort(s) { var d = d8(s); return d ? d.getDate() + ' ' + MS[d.getMonth()] : ''; }
  function grpOf(id) { return ((CUR.ev.camp || {}).groups || []).filter(function (g) { return g.id === id; })[0] || null; }
  function grpChip(id) { var g = grpOf(id); return g ? '<span class="ev-gchip" style="--c:' + esc(g.c) + '">' + esc(g.n) + '</span>' : '<span class="pj-mut">—</span>'; }
  var STA = { p: ['มา', 'ok'], l: ['สาย', 'lt'], a: ['ขาด', 'ab'], e: ['ลา', 'lv'] };
  function paintCamp() { paintEv(); }
  function attStat(pid) {
    var keys = campKeys(CUR.ev.camp || {}), A = cmp().att || {}, n = 0, ok = 0;
    keys.forEach(function (k) { var row = A[k.k]; if (!row || !Object.keys(row).length) return; n++; var s = row[pid]; if (s === 'p' || s === 'l') ok++; });
    return { n: n, ok: ok, pct: n ? Math.round(ok * 100 / n) : null };
  }
  function campTab() {
    var e = CUR.ev, C = e.camp || {}, D = cmp(), c = CUR.can, M = MD();
    if (CT.tab === 'ppl') {
      var G = M.groups ? (C.groups || []) : [], pc = M.pc || {};
      return '<div class="card"><div class="ev-rh" style="margin-top:0;flex-wrap:wrap"><b>' + ic('fa-users') + ' ผู้เข้าร่วม ' + D.people.length + ' คน</b>' + (pc.self ? ' <span class="ev-sp sp-o">' + ic('fa-hand-pointer') + ' เปิดให้สมัครเอง' + (pc.quotaTotal ? ' · รับ ' + pc.quotaTotal + ' คน' : '') + (pc.quotaRoom ? ' · ห้องละ ' + pc.quotaRoom : '') + '</span>' : '') + '<span class="pj-sp" style="flex:1"></span>' +
        (M.behav && D.care ? '<button type="button" class="btn btn-secondary btn-sm" data-cp-care>' + ic('fa-arrow-trend-down') + ' ดึงจาก Care Center (คะแนนต่ำ)</button>' : '') +
        '<button type="button" class="btn btn-secondary btn-sm" data-cp-bulk>' + ic('fa-school') + ' เพิ่มทั้งห้อง / ทั้งระดับ</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-cp-add>' + ic('fa-user-plus') + ' เพิ่มรายคน</button>' +
        (G.length && D.people.length ? '<button type="button" class="btn btn-ghost btn-sm" data-cp-auto>' + ic('fa-shuffle') + ' แบ่งกลุ่มอัตโนมัติ</button>' : '') +
        (D.people.length ? '<button type="button" class="btn btn-ghost btn-sm" data-cp-xls>' + ic('fa-file-excel') + ' Excel</button>' : '') + '</div>' +
        (!D.people.length ? '<div class="pj-mut ev-none">ยังไม่มีผู้เข้าร่วม — ' + (M.behav && D.care ? 'กด "ดึงจาก Care Center" เพื่อเลือกนักเรียนที่คะแนนพฤติกรรมต่ำกว่าเกณฑ์ หรือ' : '') + ' เพิ่มทั้งห้อง / รายคน' + (pc.self ? ' · หรือรอนักเรียนสมัครเองที่หน้าสาธารณะ' : '') + '</div>' :
          '<div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>#</th><th>ห้อง</th><th>ชื่อ-สกุล</th>' + (M.behav ? '<th>คะแนนตอนเข้า</th>' : '') + (M.groups ? '<th>กลุ่ม</th>' : '') + (M.behav ? '<th>คืนคะแนน</th>' : '') + '<th></th></tr></thead><tbody>' +
          D.people.map(function (x, i) {
            return '<tr><td>' + (i + 1) + '</td><td class="nw">' + esc(x.roomName) + '</td><td>' + esc(x.name) + (x.src === 'self' ? ' <span class="ev-self">สมัครเอง</span>' : '') + '</td>' + (M.behav ? '<td>' + (x.score == null ? '<span class="pj-mut">—</span>' : '<b>' + x.score + '</b>') + '</td>' : '') +
              (M.groups ? '<td>' + (G.length ? '<select data-cp-grp="' + esc(x.id) + '"><option value="">—</option>' + G.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === x.grp ? ' selected' : '') + '>' + esc(g.n) + '</option>'; }).join('') + '</select>' : '<span class="pj-mut">ยังไม่ตั้งกลุ่ม</span>') + '</td>' : '') +
              (M.behav ? '<td class="nw">' + (x.restored ? '<span class="ev-res r0">+' + x.delta + '</span>' : '<span class="pj-mut">ยังไม่คืน</span>') + '</td>' : '') +
              '<td>' + (x.restored ? '' : '<button type="button" class="icon-btn pj-danger" data-cp-rm="' + esc(x.id) + '" aria-label="เอาออก">' + ic('fa-xmark') + '</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div>') + '</div>';
    }
    if (CT.tab === 'att') {
      var keys = campKeys(C), cur = (D.att || {})[CT.k] || {}, G2 = M.groups ? (C.groups || []) : [];
      if (!keys.length) return '<div class="card pj-empty">' + ic('fa-clipboard') + '<p>' + (C.mode === 'act' ? 'ยังไม่มีช่วงเวลาในกำหนดการ — แก้ไขงานเพื่อเพิ่ม' : 'ยังไม่มีวัน') + '</p></div>';
      var cnt = { p: 0, l: 0, a: 0, e: 0 }; D.people.forEach(function (x) { if (cur[x.id]) cnt[cur[x.id]]++; });
      var groups = G2.length ? G2.concat([{ id: '', n: 'ไม่มีกลุ่ม', c: '#94a3b8' }]) : [{ id: null, n: '', c: '' }];
      return '<div class="card"><div class="ev-rh" style="margin-top:0;flex-wrap:wrap"><select id="ctKey">' + keys.map(function (k) { return '<option value="' + esc(k.k) + '"' + (k.k === CT.k ? ' selected' : '') + '>' + esc(k.l) + '</option>'; }).join('') + '</select><span class="pj-sp" style="flex:1"></span>' +
        '<span class="ev-attsum">มา ' + cnt.p + ' · สาย ' + cnt.l + ' · ขาด ' + cnt.a + ' · ลา ' + cnt.e + ' · ยังไม่เช็ค ' + (D.people.length - cnt.p - cnt.l - cnt.a - cnt.e) + '</span>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-att-all>' + ic('fa-check-double') + ' มาทุกคน (ที่ยังไม่เช็ค)</button></div>' +
        (!D.people.length ? '<div class="pj-mut ev-none">ยังไม่มีผู้เข้าร่วม</div>' : groups.map(function (g) {
          var L = D.people.filter(function (x) { return g.id === null || (x.grp || '') === g.id; }); if (!L.length) return '';
          return (g.n ? '<div class="ev-attg"><span class="ev-gchip" style="--c:' + esc(g.c) + '">' + esc(g.n) + '</span> <small class="pj-mut">' + L.length + ' คน</small></div>' : '') +
            L.map(function (x) { var v = cur[x.id] || ''; return '<div class="ev-attr"><span class="nm">' + esc(x.name) + ' <small>' + esc(x.roomName) + '</small></span><span class="ev-attb">' + ['p', 'l', 'a', 'e'].map(function (s) { return '<button type="button" class="' + STA[s][1] + (v === s ? ' on' : '') + '" data-att="' + esc(x.id) + '" data-v="' + s + '">' + STA[s][0] + '</button>'; }).join('') + '</span></div>'; }).join('');
        }).join('')) + '<p class="pj-mut" style="margin-top:10px;font-size:.86rem">' + ic('fa-circle-info') + ' แตะแล้วบันทึกทันที · แตะซ้ำที่ปุ่มเดิม = ล้าง · ครูประจำฐานและทีมงานเช็คชื่อได้</p></div>';
    }
    if (CT.tab === 'plan') {
      var S = C.slots || [], Bs = M.groups ? (C.bases || []) : [];
      if (!S.length) return '<div class="card"><h3 class="pj-h0">' + ic('fa-people-group') + ' กลุ่ม</h3><div class="ev-modchips">' + (C.groups || []).map(function (g) { return grpChip(g.id) + ' <small class="pj-mut">' + D.people.filter(function (p) { return p.grp === g.id; }).length + ' คน</small>'; }).join(' ') + '</div><p class="pj-mut">ยังไม่มีกำหนดการ</p></div>';
      var byDay = {}; S.forEach(function (s) { (byDay[s.day || ''] = byDay[s.day || ''] || []).push(s); });
      return Object.keys(byDay).sort().map(function (d) {
        return '<div class="card"><h3 class="pj-h0">' + ic('fa-calendar-day') + ' ' + (d ? esc(thD(d, true)) : 'ทุกวัน') + '</h3><div class="pj-tw"><table class="pj-t ev-t ev-grid-t"><thead><tr><th>เวลา</th><th>กิจกรรม</th>' + Bs.map(function (b) { return '<th>' + esc(b.n) + (b.staff && b.staff.length ? '<br><small>' + b.staff.map(pName).filter(Boolean).map(esc).join(', ') + '</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
          byDay[d].map(function (s) { var row = (C.grid || {})[s.id] || {}; return '<tr><td class="nw"><b>' + esc(s.t) + '</b></td><td>' + esc(s.x) + '</td>' + Bs.map(function (b) { return '<td>' + (row[b.id] ? grpChip(row[b.id]) : '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
      }).join('');
    }
    if (CT.tab === 'res') {
      var rs = C.restore || {};
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-arrow-trend-up') + ' คืนคะแนนพฤติกรรม (Care Center)</h3>' +
        (!c.restore ? '<div class="pj-hint big">' + ic('fa-lock') + ' คืนคะแนนได้เฉพาะผู้สร้างงานและผู้ดูแลกิจกรรมโรงเรียน</div>' : !D.care ? '<div class="pj-note big">ยังไม่ได้เชื่อม BNK Care Center</div>' :
        '<div class="ev-grid"><div class="ev-f"><label class="ev-lb">วิธีคืนคะแนน</label><div class="ev-seg"><button type="button" class="' + (rs.mode !== 'add' ? 'on' : '') + '" data-rm="to">คืนถึงเกณฑ์</button><button type="button" class="' + (rs.mode === 'add' ? 'on' : '') + '" data-rm="add">เพิ่มคนละ</button></div></div>' +
        '<div class="ev-f"><label class="ev-lb" id="rsNL">' + (rs.mode === 'add' ? 'คะแนนที่เพิ่ม' : 'คืนถึงคะแนน <small>(0 = เกณฑ์ "พอใช้" ของ Care Center)</small>') + '</label><input type="number" id="rsN" min="0" max="500" value="' + (rs.n || 0) + '"></div></div>' +
        '<p class="pj-mut" style="font-size:.88rem">ผ่าน = เข้าร่วม (มา/สาย) อย่างน้อย <b>' + (rs.minPct || 0) + '%</b> ของการเช็คชื่อ (ตั้งได้ที่ "แก้ไข" › ตั้งค่าเพิ่มเติม) · คืนแล้วคืนซ้ำไม่ได้ · รายการใน Care Center ชื่อ "เข้าค่ายปรับปรุงพฤติกรรม"</p>' +
        '<button type="button" class="btn btn-secondary" data-rs-prev>' + ic('fa-eye') + ' ดูรายการที่จะคืน</button><div id="rsOut"></div>') + '</div>';
    }
    if (CT.tab === 'letter') {
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-envelope-open-text') + ' หนังสือแจ้งผู้ปกครอง</h3><p class="pj-mut">แก้ข้อความได้ที่ "แก้ไข" › ตั้งค่าเพิ่มเติม · พิมพ์ 1 หน้าต่อนักเรียน 1 คน</p>' +
        '<div class="ev-acts"><button type="button" class="btn btn-primary btn-sm" data-lt="names"' + (D.people.length ? '' : ' disabled') + '>' + ic('fa-print') + ' พิมพ์ใส่ชื่อ (' + D.people.length + ' ฉบับ)</button><button type="button" class="btn btn-secondary btn-sm" data-lt="blank">' + ic('fa-print') + ' พิมพ์แบบเว้นชื่อ (1 ฉบับ)</button></div>' +
        '<div class="ev-letter-prev">' + letterHtml(D.people[0] || null, true) + '</div></div>';
    }
    return '';
  }
  function letterHtml(x, prev) {
    var e = CUR.ev, C = e.camp || {}, L = C.letter || {}, cc = B.certCtx || {};
    var nm = x ? esc(x.name) : '<span class="dots">..................................................</span>', rm = x ? esc(x.roomName) : '<span class="dots">..........</span>';
    var sched = (C.slots || []).length ? '<table class="lt-t"><tr><th>วัน / เวลา</th><th>กิจกรรม</th></tr>' + C.slots.map(function (s) { return '<tr><td>' + (s.day ? esc(thShort(s.day)) + ' ' : '') + esc(s.t) + '</td><td>' + esc(s.x) + '</td></tr>'; }).join('') + '</table>' : '';
    return '<div class="lt-page"><div class="lt-h"><b>' + esc(cc.school || '') + '</b></div><div class="lt-title">เรื่อง ' + esc(L.title || (MD().behav ? 'ขอแจ้งให้นักเรียนเข้าร่วมค่ายปรับปรุงพฤติกรรม' : 'ขออนุญาตให้นักเรียนเข้าร่วมกิจกรรม')) + '</div><div class="lt-to">เรียน ผู้ปกครองของ ' + nm + ' ชั้น ' + rm + '</div>' +
      '<p class="lt-p">ด้วย' + esc(cc.school || 'โรงเรียน') + ' กำหนดจัด<b>' + esc(e.title) + '</b> ระหว่าง' + esc(thRange(e.dateFrom, e.dateTo)) + (e.place ? ' ณ ' + esc(e.place) : '') + (MD().behav ? ' เพื่อพัฒนาและปรับปรุงพฤติกรรมของนักเรียน ทางโรงเรียนจึงขอแจ้งให้นักเรียนในความปกครองของท่านเข้าร่วมกิจกรรมดังกล่าว' : ' เพื่อส่งเสริมการเรียนรู้และพัฒนาผู้เรียน ทางโรงเรียนจึงขออนุญาตให้นักเรียนในความปกครองของท่านเข้าร่วมกิจกรรมดังกล่าว') + '</p>' +
      (L.body ? '<p class="lt-p">' + esc(L.body).replace(/\n/g, '<br>') + '</p>' : '') + sched + '<p class="lt-p">จึงเรียนมาเพื่อโปรดทราบ</p>' +
      '<div class="lt-sign"><div>ขอแสดงความนับถือ</div><div class="ln"></div><div>( ' + esc(L.sign || '..................................................') + ' )</div><div>' + esc(L.signRole || '') + '</div></div>' +
      '<div class="lt-cut">' + (prev ? '' : '') + 'ใบตอบรับ — ข้าพเจ้า ............................................. ผู้ปกครองของ ' + nm + ' ชั้น ' + rm + ' รับทราบและ ☐ อนุญาต ☐ ไม่อนุญาต ให้นักเรียนเข้าร่วมกิจกรรม &nbsp; ลงชื่อ ..................................</div></div>';
  }
  function printLetters(list) {
    var w = window.open('', '_blank'); if (!w) { showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาตป็อปอัปก่อน', true); return; }
    var css = '@page{size:A4;margin:18mm 20mm}body{font-family:"Sarabun","TH Sarabun New","Noto Sans Thai",sans-serif;font-size:16pt;color:#000;margin:0}' +
      '.lt-page{page-break-after:always;line-height:1.55}.lt-page:last-child{page-break-after:auto}.lt-h{text-align:center;font-size:18pt;margin-bottom:14px}.lt-title{margin:10px 0}.lt-to{margin-bottom:10px}.lt-p{text-indent:2.5em;margin:8px 0}' +
      '.lt-t{border-collapse:collapse;width:100%;margin:8px 0;font-size:14pt}.lt-t td,.lt-t th{border:1px solid #333;padding:3px 8px;text-align:left}.lt-sign{margin:24px 0 0 50%;text-align:center}.lt-sign .ln{height:48px}' +
      '.lt-cut{margin-top:28px;border-top:1px dashed #333;padding-top:12px;font-size:14pt}.dots{letter-spacing:1px}';
    w.document.write('<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>หนังสือผู้ปกครอง — ' + esc(CUR.ev.title) + '</title><style>' + css + '</style></head><body>' + list.map(function (x) { return letterHtml(x); }).join('') + '<script>setTimeout(function(){print()},400)<\/script></body></html>');
    w.document.close();
  }
  async function careModal() {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox ev-imodal" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-arrow-trend-down') + ' นักเรียนคะแนนพฤติกรรมต่ำ (Care Center)</h3>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>คะแนนต่ำกว่า</span><input type="number" id="cBelow" style="width:100px"><button type="button" class="btn btn-secondary btn-sm" data-load>' + ic('fa-rotate') + ' แสดง</button><span class="pj-sp" style="flex:1"></span><label><input type="checkbox" id="cAll"> เลือกทั้งหมด</label></div>' +
      '<div id="cList" class="ev-names" style="margin-top:10px;max-height:50vh"><div class="loading">กำลังโหลด...</div></div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-addc>' + ic('fa-user-plus') + ' เพิ่มที่เลือก</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }, L = [];
    async function load(below) {
      var box = m.querySelector('#cList'); box.innerHTML = '<div class="loading">กำลังโหลด...</div>';
      try {
        var r = await apiCall('evCampCandidates', { id: CUR.ev.id, below: below }); L = r.list; m.querySelector('#cBelow').value = r.below;
        box.innerHTML = L.length ? L.map(function (s, i) { return '<label class="ev-nm' + (s.have ? ' dis' : '') + '"><input type="checkbox" data-ci="' + i + '"' + (s.have ? ' disabled' : '') + '> <span>' + esc(s.name) + ' <small>' + esc(s.roomName) + ' · ' + s.score + ' คะแนน' + (s.have ? ' · อยู่ในค่ายแล้ว' : '') + '</small></span></label>'; }).join('') : '<div class="pj-mut">ไม่มีนักเรียนที่คะแนนต่ำกว่า ' + r.below + '</div>';
      } catch (e) { box.innerHTML = err(e.message); }
    }
    load('');
    m.addEventListener('change', function (ev) { if (ev.target.id === 'cAll') m.querySelectorAll('[data-ci]:not(:disabled)').forEach(function (x) { x.checked = ev.target.checked; }); });
    m.addEventListener('click', async function (ev) {
      if (ev.target.closest('[data-x]') || ev.target === m) return close();
      if (ev.target.closest('[data-load]')) return load(m.querySelector('#cBelow').value);
      if (!ev.target.closest('[data-addc]')) return;
      var add = Array.prototype.filter.call(m.querySelectorAll('[data-ci]'), function (x) { return x.checked; }).map(function (x) { var s = L[+x.getAttribute('data-ci')]; return { room: s.room, name: s.name, score: s.score }; });
      if (!add.length) { showToast('ยังไม่ได้เลือกนักเรียน', true); return; }
      var r = await withProgress('กำลังเพิ่ม', function () { return apiCall('evCampPeople', { id: CUR.ev.id, add: add }); }, { successLabel: 'เพิ่ม ' + add.length + ' คนแล้ว' });
      if (r.ok) { CUR = r.data; close(); paintCamp(); }
    });
  }
  async function rosterModal() {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-user-plus') + ' เพิ่มผู้เข้าค่าย</h3><label class="ev-lb">ห้อง</label><select id="rR"><option value="">กำลังโหลด...</option></select><label class="ev-lb">นักเรียน (เลือกได้หลายคน)</label><div id="rN" class="ev-names"><div class="pj-mut">เลือกห้องก่อน</div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ปิด</button><button type="button" class="btn btn-primary" data-ok>' + ic('fa-user-plus') + ' เพิ่ม</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }, rs = m.querySelector('#rR'), nb = m.querySelector('#rN');
    var have = {}; cmp().people.forEach(function (x) { have[x.room + '|' + x.name] = 1; });
    try { var r = await apiCall('evRoster', {}); rs.innerHTML = '<option value="">— เลือกห้อง —</option>' + r.rooms.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join(''); } catch (e) { nb.innerHTML = err(e.message); }
    rs.addEventListener('change', async function () {
      if (!rs.value) return; nb.innerHTML = '<div class="pj-mut">กำลังโหลด...</div>';
      try { var r2 = await apiCall('evRoster', { room: rs.value }); if (r2.typed) { nb.innerHTML = '<textarea id="rNTy" rows="5" style="width:100%" placeholder="พิมพ์ชื่อ-สกุล บรรทัดละ 1 คน (วางจาก Excel ได้)"></textarea>'; return; } nb.innerHTML = r2.names.map(function (n) { var h = have[rs.value + '|' + n]; return '<label class="ev-nm' + (h ? ' dis' : '') + '"><input type="checkbox" value="' + esc(n) + '"' + (h ? ' disabled' : '') + '> ' + esc(n) + (h ? ' <small>(อยู่ในค่ายแล้ว)</small>' : '') + '</label>'; }).join(''); } catch (e) { nb.innerHTML = err(e.message); }
    });
    m.addEventListener('click', async function (ev) {
      if (ev.target.closest('[data-x]') || ev.target === m) return close();
      if (!ev.target.closest('[data-ok]')) return;
      var add = Array.prototype.filter.call(nb.querySelectorAll('input:checked'), function () { return true; }).map(function (x) { return { room: rs.value, name: x.value }; });
      var tyN = nb.querySelector('#rNTy'); if (tyN) add = tyN.value.split(/\r?\n/).map(function (x) { return x.split('\t')[0].replace(/\s+/g, ' ').trim(); }).filter(Boolean).map(function (n) { return { room: rs.value, name: n }; }); // 2.54.0
      if (!add.length) { showToast('ยังไม่ได้เลือกนักเรียน', true); return; }
      var r3 = await withProgress('กำลังเพิ่ม', function () { return apiCall('evCampPeople', { id: CUR.ev.id, add: add }); }, { successLabel: 'เพิ่มแล้ว' });
      if (r3.ok) { CUR = r3.data; add.forEach(function (x) { have[x.room + '|' + x.name] = 1; }); rs.dispatchEvent(new Event('change')); paintCamp(); }
    });
  }
  // ---------- แบบประเมินความพึงพอใจ (2.45.0) ----------
  var SVT = { a: ['เรียบง่าย', 'การ์ดขาว ตัวเลข 1–5'], b: ['สดใส', 'อีโมจิ ปุ่มใหญ่ เหมาะกับนักเรียน'], c: ['ทางการ', 'ทีละข้อ เหมาะกับครู / ผู้ปกครอง'] };
  function svUrl() { return new URL('survey.html?e=' + encodeURIComponent(CUR.ev.id), location.href).href; }
  function surveyTab() {
    var e = CUR.ev, cfg = e.survey || {}, S = CUR.survey || { n: 0, per: [] }, ap = e.status === 'approved';
    var cfgH = '<div class="card"><h3 class="pj-h0">' + ic('fa-sliders') + ' ตั้งค่าแบบประเมิน</h3><div class="ev-grid">' +
      fld('ผู้ตอบ', '<div class="ev-seg">' + ['นักเรียน', 'ครู', 'ผู้ปกครอง', 'บุคคลทั่วไป'].map(function (w) { return '<button type="button" data-svw="' + w + '" class="' + (cfg.who === w ? 'on' : '') + '">' + w + '</button>'; }).join('') + '</div>', 'w2') +
      fld('หน้าตา', '<div class="ev-svt">' + Object.keys(SVT).map(function (k) { return '<button type="button" data-svt="' + k + '" class="' + (cfg.theme === k ? 'on' : '') + '"><span class="pv pv-' + k + '">' + (k === 'b' ? '😞😐🙂😀🤩' : k === 'c' ? '<i></i><i></i><i></i>' : '1 2 3 4 5') + '</span><b>' + k.toUpperCase() + ' · ' + SVT[k][0] + '</b><small>' + SVT[k][1] + '</small></button>'; }).join('') + '</div>', 'w2') +
      fld('', '<label class="ev-sw"><input type="checkbox" id="svOpen"' + (cfg.open !== false ? ' checked' : '') + '> <span><b>เปิดรับคำตอบ</b><br><small class="pj-mut">ปิดอัตโนมัติตามวันที่ด้านขวา (ว่าง = 7 วันหลังจบงาน)</small></span></label>') +
      fld('ปิดรับอัตโนมัติวันที่', '<input type="date" id="svClose" value="' + esc(cfg.closeAt || '') + '">') +
      fld('', '<label class="ev-sw"><input type="checkbox" id="svNote"' + (cfg.note ? ' checked' : '') + '> <span>มีช่อง "ข้อเสนอแนะ" (พิมพ์ได้ ไม่บังคับ)</span></label>', 'w2') +
      fld('ข้อคำถาม <small>(1 บรรทัด = 1 ข้อ · มาตรวัด 1–5 · ไม่เกิน 20 ข้อ)</small>', '<textarea id="svQs" rows="7" maxlength="4000">' + esc((cfg.qs || []).join('\n')) + '</textarea>', 'w2') +
      '</div><div class="ev-acts"><button type="button" class="btn btn-primary btn-sm" data-sv-save>' + ic('fa-floppy-disk') + ' บันทึกการตั้งค่า</button>' + (ap ? '<a class="btn btn-ghost btn-sm" href="' + esc(svUrl()) + '" target="_blank" rel="noopener">' + ic('fa-eye') + ' ดูหน้าแบบประเมิน</a>' : '') + '</div></div>';
    var share = '<div class="card"><h3 class="pj-h0">' + ic('fa-qrcode') + ' แชร์แบบประเมิน</h3>' + (!ap ? '<div class="pj-hint big">' + ic('fa-lock') + ' ' + (MD().pub ? 'เผยแพร่' : 'อนุมัติ') + 'งานก่อน จึงแชร์แบบประเมินได้</div>' :
      '<div class="ev-svshare"><div class="ev-svqr" id="svQr"></div><div style="flex:1;min-width:220px"><label class="ev-lb">ลิงก์</label><div class="ev-svlink"><input type="text" readonly value="' + esc(svUrl()) + '"><button type="button" class="btn btn-secondary btn-sm" data-sv-copy>' + ic('fa-copy') + ' คัดลอก</button></div>' +
        '<div class="ev-acts"><button type="button" class="btn btn-secondary btn-sm" data-sv-png>' + ic('fa-download') + ' QR (PNG)</button><button type="button" class="btn btn-secondary btn-sm" data-sv-poster>' + ic('fa-palette') + ' โปสเตอร์ / ขึ้นจอ / ปรับแต่ง QR</button></div>' +
        '<p class="pj-mut" style="font-size:.84rem">' + ic('fa-shield-halved') + ' 1 เครื่องตอบได้ 1 ครั้ง · ไม่ต้องล็อกอิน</p></div></div>') + '</div>';
    var resH = '<div class="card"><h3 class="pj-h0">' + ic('fa-chart-simple') + ' ผลการประเมิน <small>' + S.n + ' คน</small></h3>' + (!S.n ? '<p class="pj-mut">ยังไม่มีผู้ตอบ</p>' :
      '<div class="ev-svsum"><div><b>' + S.mean.toFixed(2) + '</b><small>ค่าเฉลี่ยรวม</small></div><div><b>' + esc(S.lv) + '</b><small>ระดับความพึงพอใจ</small></div><div><b>' + S.n + '</b><small>ผู้ตอบ</small></div></div>' +
      '<div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>ข้อ</th><th>รายการ</th><th>ค่าเฉลี่ย</th><th>S.D.</th><th>แปลผล</th><th></th></tr></thead><tbody>' + S.per.map(function (q, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(q.q) + '</td><td><b>' + q.mean.toFixed(2) + '</b></td><td>' + q.sd.toFixed(2) + '</td><td class="nw">' + esc(q.lv) + '</td><td style="min-width:110px"><span class="ev-svbar"><i style="width:' + q.mean / 5 * 100 + '%"></i></span></td></tr>'; }).join('') + '</tbody></table></div>' +
      (S.notes && S.notes.length ? '<details class="ev-log" style="margin-top:10px"><summary>' + ic('fa-comment') + ' ข้อเสนอแนะ ' + S.notes.length + ' ข้อ</summary>' + S.notes.map(function (t) { return '<div>• ' + esc(t) + '</div>'; }).join('') + '</details>' : '') +
      '<div class="ev-acts"><button type="button" class="btn btn-ghost btn-sm pj-danger" data-sv-clear>' + ic('fa-eraser') + ' ล้างคำตอบทั้งหมด</button></div><p class="pj-mut" style="font-size:.84rem">ผลนี้ใส่ในรายงานโครงการให้อัตโนมัติ</p>') + '</div>';
    return cfgH + share + resH;
  }
  async function svQr() {
    var box = body.querySelector('#svQr'); if (!box || CUR.ev.status !== 'approved') return;
    try { if (!window.QRCode) await loadScriptOnce('assets/qrcode.min.js'); box.innerHTML = ''; new QRCode(box, { text: svUrl(), width: 160, height: 160, correctLevel: QRCode.CorrectLevel.M }); } catch (e) { box.textContent = 'สร้าง QR ไม่ได้'; }
  }
  function svQrUrl(px) { var d = document.createElement('div'); new QRCode(d, { text: svUrl(), width: px, height: px, correctLevel: QRCode.CorrectLevel.M }); var cv = d.querySelector('canvas'); return cv.toDataURL('image/png'); }
  function svRead() {
    var q = function (s) { return body.querySelector(s); }, cfg = CUR.ev.survey || {};
    return { who: (body.querySelector('[data-svw].on') || {}).getAttribute ? body.querySelector('[data-svw].on').getAttribute('data-svw') : cfg.who, theme: (body.querySelector('[data-svt].on') || {}).getAttribute ? body.querySelector('[data-svt].on').getAttribute('data-svt') : cfg.theme,
      open: q('#svOpen').checked, closeAt: q('#svClose').value, note: q('#svNote').checked, qs: q('#svQs').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean) };
  }
  function svPoster() {
    var e = CUR.ev, cc = B.certCtx || {}, cfg = e.survey || {}, w = window.open('', '_blank'); if (!w) { showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาตป็อปอัปก่อน', true); return; }
    var css = '@page{size:A4;margin:0}body{margin:0;font-family:"Sarabun","Noto Sans Thai",sans-serif;color:#0f172a}.p{width:210mm;height:297mm;box-sizing:border-box;padding:22mm 18mm;display:flex;flex-direction:column;align-items:center;text-align:center;background:linear-gradient(180deg,' + (e.color || '#2563eb') + '22,#fff 40%)}' +
      '.e{font-size:64pt;line-height:1}.s{font-size:16pt;color:#475569;margin-top:6mm}h1{font-size:30pt;margin:4mm 0 2mm}h2{font-size:20pt;font-weight:600;margin:0;color:' + (e.color || '#2563eb') + '}.q{margin:12mm 0 6mm;padding:7mm;border-radius:8mm;background:#fff;box-shadow:0 2mm 8mm #0002}.q img{width:110mm;height:110mm;display:block}.t{font-size:18pt;margin-top:4mm}.u{font-size:11pt;color:#64748b;word-break:break-all;margin-top:auto}';
    w.document.write('<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>QR แบบประเมิน — ' + esc(e.title) + '</title><style>' + css + '</style></head><body><div class="p"><div class="e">' + esc(e.icon || '📝') + '</div><div class="s">' + esc(cc.school || '') + '</div><h1>แบบประเมินความพึงพอใจ</h1><h2>' + esc(e.title) + '</h2>' +
      '<div class="q"><img src="' + svQrUrl(600) + '" alt="QR"></div><div class="t">สแกน QR เพื่อทำแบบประเมิน (' + esc(cfg.who || 'ผู้เข้าร่วม') + ')<br>ใช้เวลาไม่เกิน 1 นาที · ขอบคุณครับ/ค่ะ</div><div class="u">' + esc(svUrl()) + '</div></div><script>setTimeout(function(){print()},500)<\/script></body></html>');
    w.document.close();
  }

  // ---------- รายงานโครงการ (2.45.0) ----------
  var RPX = { plan: null, photos: null, id: '' };
  var SEG = {
    status: [['done', 'ดำเนินการเสร็จแล้ว'], ['doing', 'กำลังดำเนินการ'], ['not', 'ยังไม่ได้ดำเนินการ']], qtyCmp: [['hi', 'สูงกว่าเป้าหมาย'], ['eq', 'เท่ากับเป้าหมาย'], ['lo', 'ต่ำกว่าเป้าหมาย']],
    qual: [['vgood', 'น่าพอใจมาก'], ['good', 'น่าพอใจ'], ['improve', 'ต้องปรับปรุง']], coop: [['vgood', 'ดีมาก'], ['fair', 'พอสมควร'], ['low', 'น้อย']], place: [['high', 'มาก'], ['mid', 'ปานกลาง'], ['low', 'น้อย']],
    time: [['ontime', 'ตรงตามแผน'], ['early', 'เร็วกว่าแผน'], ['late', 'ช้ากว่าแผน']], mat: [['over', 'มากเกินไป'], ['ok', 'พอดี'], ['under', 'น้อยเกินไป']], sat: [['', 'ตามแบบประเมิน'], ['5', 'มากที่สุด'], ['4', 'มาก'], ['3', 'ปานกลาง'], ['2', 'น้อย'], ['1', 'น้อยที่สุด']]
  };
  function actualN() { var M = MD(); if (M.ppl) { var P = cmp().people; return M.att ? P.filter(function (x) { var s = attStat(x.id); return s.pct === null || s.ok > 0; }).length : P.length; } var u = {}; CUR.regs.forEach(function (g) { if (!g.out) g.members.forEach(function (m) { u[g.room + '|' + m.n] = 1; }); }); return Object.keys(u).length; }
  function rpDefaults(R) {
    var cc = B.certCtx || {}, P = RPX.plan || {};
    R = JSON.parse(JSON.stringify(R || {}));
    if (!R.reporter) R.reporter = session.name || '';
    if (!R.signers || !R.signers.length) R.signers = [{ t: 'ความเห็นหัวหน้า' + (R.grp || 'กลุ่มบริหารงาน'), n: '', r: '' }, { t: 'ความเห็นหัวหน้ากลุ่มงานแผนงาน', n: (P.planHead || {}).name || '', r: (P.planHead || {}).title || '' }, { t: 'ความคิดเห็นของผู้อำนวยการโรงเรียน', n: (P.director || {}).name || cc.signName || '', r: (P.director || {}).title || cc.signRole || '' }];
    if (!R.memoDate) R.memoDate = B.today;
    if (!R.qtyTarget) R.qtyTarget = 0;
    return R;
  }
  function reportTab() {
    var e = CUR.ev, R = rpDefaults(e.report), P = RPX.plan, act = actualN();
    var seg = function (k) { return '<div class="ev-seg ev-seg-w">' + SEG[k].map(function (o) { return '<button type="button" data-rps="' + k + '" data-v="' + o[0] + '" class="' + (String(R[k] || '') === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    var Q = function (l, h) { return '<div class="ev-rq"><label>' + l + '</label><div>' + h + '</div></div>'; };
    var inp2 = function (k, v, o) { o = o || {}; return '<input type="' + (o.t || 'text') + '" data-rp="' + k + '" value="' + esc(v == null ? '' : v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.t === 'number' ? ' min="0" step="any"' : '') + '>'; };
    var projOpts = '<option value="">— ไม่ผูกโครงการ (กิจกรรมทั่วไป) —</option>' + (P ? P.items.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === R.projId ? ' selected' : '') + '>' + esc((p.code ? p.code + ' ' : '') + p.name + ' · ปีงบ ' + p.year) + '</option>'; }).join('') : '');
    var cur = P && R.projId ? P.items.filter(function (p) { return p.id === R.projId; })[0] : null;
    var rem = (Number(R.budget) || 0) - (Number(R.spent) || 0);
    return '<div class="card"><h3 class="pj-h0">' + ic('fa-diagram-project') + ' โครงการ</h3><div class="ev-grid">' +
      fld('ผูกกับโครงการ (หน้าโครงการและงบประมาณ)', P ? '<select id="rpProj">' + projOpts + '</select>' : '<div class="pj-mut">กำลังโหลดรายการโครงการ...</div>', 'w2') +
      (cur && cur.acts.length ? fld('กิจกรรมในโครงการ', '<select id="rpAct"><option value="">— เลือก —</option>' + cur.acts.map(function (a, i) { return '<option value="' + i + '"' + (a.n === R.actName ? ' selected' : '') + '>' + esc(a.n) + (a.amt ? ' (' + a.amt.toLocaleString() + ' บาท)' : '') + '</option>'; }).join('') + '</select>', 'w2') : '') +
      fld('ชื่อโครงการ', inp2('projName', R.projName, { max: 300, ph: 'ว่าง = รายงานกิจกรรมทั่วไป' }), 'w2') + fld('ชื่องาน/กิจกรรม', inp2('actName', R.actName || e.title, { max: 300 }), 'w2') +
      fld('กลุ่มบริหาร/กลุ่มงาน/กลุ่มสาระ', inp2('grp', R.grp, { max: 160, ph: 'เช่น กลุ่มบริหารวิชาการ' })) + fld('ปีงบประมาณ', inp2('fiscal', R.fiscal, { max: 4, ph: 'เช่น 2569' })) +
      fld('วันที่รายงาน', inp2('memoDate', R.memoDate, { t: 'date' })) + fld('เรียน', inp2('to', R.to, { max: 160, ph: 'ผู้อำนวยการ' + ((B.certCtx || {}).school || 'โรงเรียน') })) +
      fld('ผู้รายงาน', inp2('reporter', R.reporter, { max: 160 })) + fld('ตำแหน่ง', inp2('reporterRole', R.reporterRole, { max: 160, ph: 'ครู' })) +
      '</div><label class="ev-lb">ผู้ให้ความเห็น / ลงนาม (บันทึกข้อความ)</label><div class="ev-rpsg">' + R.signers.map(function (s, i) { return '<div><input type="text" data-rsg="' + i + '|t" value="' + esc(s.t) + '" placeholder="หัวข้อความเห็น"><input type="text" data-rsg="' + i + '|n" value="' + esc(s.n) + '" placeholder="ชื่อ-สกุล"><input type="text" data-rsg="' + i + '|r" value="' + esc(s.r) + '" placeholder="ตำแหน่ง"></div>'; }).join('') + '</div></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-list-check') + ' ผลการดำเนินงาน</h3><div class="ev-rpq">' +
      Q('1. การดำเนินการ', seg('status')) +
      Q('2. ผลการประเมิน', '<div class="pj-mut">' + (CUR.survey && CUR.survey.n ? 'จากแบบประเมิน ' + CUR.survey.n + ' คน · ค่าเฉลี่ย ' + CUR.survey.mean.toFixed(2) + ' (' + esc(CUR.survey.lv) + ') — ใส่ให้อัตโนมัติ' : MD().survey ? 'ยังไม่มีผู้ตอบแบบประเมิน' : 'ไม่ได้เปิดแบบประเมิน (ตารางจะว่าง)') + '</div>') +
      Q('3. เป้าหมายเชิงปริมาณ', '<div class="ev-rpn">' + inp2('qtyTarget', R.qtyTarget || '', { t: 'number', ph: 'จำนวน' }) + ' <span>คน · เข้าร่วมจริง <b>' + act + '</b> คน</span></div>' + seg('qtyCmp')) +
      Q('4. ด้านคุณภาพ', seg('qual')) + Q('5. ความร่วมมือ', seg('coop')) +
      Q('6. สถานที่เหมาะสม', seg('place') + (R.place === 'low' ? inp2('placeWhy', R.placeWhy, { max: 300, ph: 'เพราะ...' }) : '')) +
      Q('7. ระยะเวลา', seg('time')) + Q('8. วัสดุอุปกรณ์', seg('mat')) +
      Q('9. งบประมาณ (บาท)', '<div class="ev-rpn">ได้รับ ' + inp2('budget', R.budget || '', { t: 'number' }) + ' ใช้จริง ' + inp2('spent', R.spent || '', { t: 'number' }) + ' <span>' + (rem < 0 ? 'ไม่เพียงพอ ' : 'คงเหลือ ') + '<b>' + Math.abs(rem).toLocaleString() + '</b></span></div>') +
      Q('10. ปัญหาและอุปสรรค', '<div class="ev-rpp">' + EvReport.PROBS.map(function (t, i) { return '<label><input type="checkbox" data-rpp="' + i + '"' + ((R.probs || []).indexOf(i) >= 0 || (i === 10 && !(R.probs || []).length) ? ' checked' : '') + '> ' + esc(t) + '</label>'; }).join('') + '</div><textarea data-rp="probWhy" rows="2" maxlength="1000" placeholder="รายละเอียด / เพราะ (ถ้ามี)">' + esc(R.probWhy || '') + '</textarea>') +
      Q('11. ควรดำเนินโครงการอีก', '<div class="ev-seg"><button type="button" data-rpa="1" class="' + (R.again !== false ? 'on' : '') + '">ควรดำเนินต่อ</button><button type="button" data-rpa="0" class="' + (R.again === false ? 'on' : '') + '">ไม่ควร</button></div>' + inp2('againWhy', R.againWhy, { max: 400, ph: 'เพราะ...' })) +
      Q('12. ความพึงพอใจในผลงาน', seg('sat')) +
      Q('13. ข้อเสนอแนะ', '<textarea data-rp="suggest" rows="2" maxlength="2000">' + esc(R.suggest || '') + '</textarea>') + '</div></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-paperclip') + ' ภาคผนวก</h3>' +
      '<label class="ev-lb">ภาพกิจกรรม <small>(ไม่เกิน 8 รูป · ย่อให้อัตโนมัติ)</small></label><div class="ev-rpph" id="rpPh">' + (RPX.photos === null ? '<div class="loading">กำลังโหลด...</div>' : RPX.photos.map(function (p, i) { return '<div><img src="' + p + '" alt=""><button type="button" class="icon-btn" data-rph-rm="' + i + '" aria-label="ลบรูป">' + ic('fa-xmark') + '</button></div>'; }).join('') + (RPX.photos.length < 8 ? '<label class="ev-rpadd">' + ic('fa-plus') + '<span>เพิ่มรูป</span><input type="file" accept="image/*" multiple id="rpPhIn" hidden></label>' : '')) + '</div>' +
      '<label class="ev-lb">เอกสารที่ลงนามแล้ว <small>(เช่น คำสั่งโรงเรียน · PDF/JPG/PNG — PDF จะต่อท้ายรายงานให้)</small></label><div class="ev-rpf">' + (e.report.files || []).map(function (f) { return '<div>' + ic(/pdf/i.test(f.name) ? 'fa-file-pdf' : 'fa-file-image') + ' <a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.kind || f.name) + '</a> <small class="pj-mut">' + esc(f.kind ? f.name : '') + '</small><button type="button" class="icon-btn pj-danger" data-rpf-rm="' + esc(f.id) + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>'; }).join('') +
      '<div class="ev-rpfa"><input type="text" id="rpFk" maxlength="60" placeholder="ชื่อเอกสาร เช่น คำสั่งโรงเรียนบุ่งคล้านคร"><label class="btn btn-secondary btn-sm">' + ic('fa-upload') + ' อัปโหลด<input type="file" id="rpFIn" accept="application/pdf,image/jpeg,image/png" hidden></label></div></div>' +
      '<p class="pj-mut" style="font-size:.86rem">' + ic('fa-circle-info') + ' ใส่ให้อัตโนมัติ: ' + [MD().survey ? 'ผลแบบประเมิน + แผนภูมิ' : '', (MD().ppl || MD().items) ? 'รายชื่อผู้เข้าร่วม' : ''].filter(Boolean).join(' · ') + '</p></div>' +
      '<div class="ev-savebar"><span class="pj-mut" style="flex:1">' + (e.report.updatedAt ? 'บันทึกล่าสุด ' + esc(new Date(e.report.updatedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })) : 'ยังไม่ได้บันทึก') + '</span><button type="button" class="btn btn-secondary" data-rp-save>' + ic('fa-floppy-disk') + ' บันทึก</button><button type="button" class="btn btn-secondary" data-rp-doc="docx">' + ic('fa-file-word') + ' Word</button><button type="button" class="btn btn-primary" data-rp-doc="pdf">' + ic('fa-file-pdf') + ' PDF</button></div>';
  }
  async function reportLoad() {
    if (RPX.id !== CUR.ev.id) { RPX = { plan: null, photos: null, id: CUR.ev.id }; }
    var need = false;
    if (!RPX.plan) { try { RPX.plan = await apiCall('evPlanProjects', {}); } catch (e) { RPX.plan = { items: [] }; } need = true; }
    if (RPX.photos === null) { try { RPX.photos = (await apiCall('evReportPhotos', { id: CUR.ev.id })).photos || []; } catch (e) { RPX.photos = []; } need = true; }
    if (need && CT.tab === 'report' && body.querySelector('#ctBody')) { var keep = rpRead(); CUR.ev.report = Object.assign({}, CUR.ev.report, keep); body.querySelector('#ctBody').innerHTML = reportTab(); }
  }
  function rpRead() {
    if (!body.querySelector('[data-rp]')) return {};
    var R = rpDefaults(CUR.ev.report);
    body.querySelectorAll('[data-rp]').forEach(function (x) { var k = x.getAttribute('data-rp'); R[k] = x.type === 'number' ? (x.value === '' ? 0 : Number(x.value)) : x.value; });
    body.querySelectorAll('[data-rps].on').forEach(function (x) { R[x.getAttribute('data-rps')] = x.getAttribute('data-v'); });
    R.probs = Array.prototype.filter.call(body.querySelectorAll('[data-rpp]'), function (x) { return x.checked; }).map(function (x) { return +x.getAttribute('data-rpp'); });
    if (R.probs.length > 1) R.probs = R.probs.filter(function (i) { return i !== 10; });
    var a = body.querySelector('[data-rpa].on'); if (a) R.again = a.getAttribute('data-rpa') === '1';
    body.querySelectorAll('[data-rsg]').forEach(function (x) { var p = x.getAttribute('data-rsg').split('|'); R.signers[+p[0]][p[1]] = x.value; });
    var ps = body.querySelector('#rpProj'); if (ps) R.projId = ps.value;
    return R;
  }
  async function rpSave(quiet) {
    var R = rpRead();
    if (quiet) { try { CUR = await apiCall('evReportSave', { id: CUR.ev.id, report: R }); return true; } catch (e) { showToast(e.message, true); return false; } }
    var r = await withProgress('กำลังบันทึกรายงาน', function () { return apiCall('evReportSave', { id: CUR.ev.id, report: R }); }, { successLabel: 'บันทึกแล้ว' });
    if (r.ok) { CUR = r.data; return true; } return false;
  }
  function photoShrink(file) { return new Promise(function (ok, no) { var fr = new FileReader(); fr.onerror = no; fr.onload = function () { var im = new Image(); im.onload = function () { var s = Math.min(1, 1200 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); ok(cv.toDataURL('image/jpeg', 0.78)); }; im.onerror = function () { no(new Error('อ่านรูปไม่ได้')); }; im.src = fr.result; }; fr.readAsDataURL(file); }); }
  function b64u8(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  async function rpMake(fmt) {
    if (!(await rpSave(true))) return;
    var e = CUR.ev, M = MD(), R = e.report, people = [], col = '';
    if (M.ppl) { col = M.att ? 'การเข้าร่วม' : 'หมายเหตุ'; people = cmp().people.map(function (x) { var s = attStat(x.id); return { name: x.name, cls: x.roomName, note: M.att && s.pct !== null ? s.pct + '%' : '' }; }); }
    else { col = 'รายการ'; CUR.items.forEach(function (it) { CUR.regs.filter(function (g) { return g.itemId === it.id && !g.out; }).forEach(function (g) { g.members.forEach(function (m) { people.push({ name: m.n, cls: g.roomName, note: it.name }); }); }); }); }
    var P = RPX.plan || {}, proj = P.items ? P.items.filter(function (p) { return p.id === R.projId; })[0] : null;
    var r = await withProgress(fmt === 'pdf' ? 'กำลังสร้าง PDF' : 'กำลังสร้างไฟล์ Word', async function (ctl) {
      var attach = [];
      if (fmt === 'pdf') for (var i = 0; i < (R.files || []).length; i++) { var f = R.files[i]; ctl.setProgress(3 + i * 5, 'ดึงเอกสาร: ' + (f.kind || f.name)); try { var d = await apiCall('evReportFileBytes', { id: e.id, fileRefId: f.id }); attach.push({ name: f.kind || f.name, mime: d.mime, bytes: b64u8(d.base64) }); } catch (x) { showToast('ดึง "' + f.name + '" ไม่ได้: ' + x.message, true); } }
      var blob = await EvReport.make({ ev: e, report: R, survey: CUR.survey, school: (B.certCtx || {}).school || '', me: session.name, plan: proj, actual: actualN(), people: people, peopleCol: col, photos: RPX.photos || [], attach: attach }, fmt, ctl);
      downloadBlob(blob, ('รายงานผล ' + (R.actName || e.title)).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120) + (fmt === 'pdf' ? '.pdf' : '.docx'));
      return true;
    }, { successLabel: 'ดาวน์โหลดแล้ว' });
    void r;
  }
  body.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    // ผลการแข่งขัน
    if ((b = t.closest('[data-res-ed]'))) { RESM[b.getAttribute('data-res-ed')] = 1; paintEv(); return; }
    if ((b = t.closest('[data-res-cancel]'))) { delete RESM[b.getAttribute('data-res-cancel')]; paintEv(); return; }
    if ((b = t.closest('[data-res-save]'))) {
      var iid = b.getAttribute('data-res-save'), res = {};
      body.querySelectorAll('[data-res]').forEach(function (x) { res[x.getAttribute('data-res')] = x.value.trim(); });
      var r = await withProgress('กำลังบันทึกผล', function () { return apiCall('evResult', { itemId: iid, results: res }); }, { successLabel: 'บันทึกผลแล้ว' });
      if (r.ok) { CUR = r.data; delete RESM[iid]; paintEv(); }
      return;
    }
    if (t.closest('[data-ev-cert]')) { certModal(); return; }
    if ((b = t.closest('[data-jsum]'))) { judgeSummary(b.getAttribute('data-jsum')); return; }
    if (!CUR || ED) return;
    // ค่าย
    if ((b = t.closest('[data-ct]'))) { CT.tab = b.getAttribute('data-ct'); body.querySelectorAll('[data-ct]').forEach(function (x) { x.classList.toggle('active', x === b); }); rePaintTab(); return; }
    if (t.closest('[data-cp-bulk]')) { bulkModal(); return; }
    if (t.closest('[data-cp-xls]')) { exportPpl(); return; }
    // แบบประเมิน
    if ((b = t.closest('[data-svw]')) || (b = t.closest('[data-svt]'))) { var at = b.hasAttribute('data-svw') ? 'data-svw' : 'data-svt'; body.querySelectorAll('[' + at + ']').forEach(function (x) { x.classList.toggle('on', x === b); }); return; }
    if (t.closest('[data-sv-save]')) { var sv = svRead(); if (!sv.qs.length) { showToast('ใส่ข้อคำถามอย่างน้อย 1 ข้อ', true); return; } var rs1 = await withProgress('กำลังบันทึก', function () { return apiCall('evSurveySave', { id: CUR.ev.id, survey: sv }); }, { successLabel: 'บันทึกแล้ว' }); if (rs1.ok) { CUR = rs1.data; rePaintTab(); } return; }
    if (t.closest('[data-sv-clear]')) { if (!(await askConfirm('ล้างคำตอบแบบประเมินทั้งหมด ' + CUR.survey.n + ' คน? <b>กู้คืนไม่ได้</b>', 'ล้างคำตอบ'))) return; var rs2 = await withProgress('กำลังล้าง', function () { return apiCall('evSurveySave', { id: CUR.ev.id, survey: {}, clear: true }); }, { successLabel: 'ล้างแล้ว' }); if (rs2.ok) { CUR = rs2.data; rePaintTab(); } return; }
    if (t.closest('[data-sv-copy]')) { try { await navigator.clipboard.writeText(svUrl()); showToast('คัดลอกลิงก์แล้ว'); } catch (x) { prompt('คัดลอกลิงก์นี้', svUrl()); } return; }
    if (t.closest('[data-sv-png]')) { try { if (!window.QRCode) await loadScriptOnce('assets/qrcode.min.js'); var u0 = svQrUrl(800), bl = await (await fetch(u0)).blob(); downloadBlob(bl, ('QR แบบประเมิน ' + CUR.ev.title).replace(/[\\/:*?"<>|]+/g, ' ') + '.png'); } catch (x) { showToast(x.message, true); } return; }
    if (t.closest('[data-sv-poster]')) { openShare(CUR, 'sv'); return; } // 2.45.6: โปสเตอร์ / ขึ้นจอ / ปรับแต่ง QR ผ่าน QrStudio
    // รายงาน
    if ((b = t.closest('[data-rps]'))) { var k0 = b.getAttribute('data-rps'); body.querySelectorAll('[data-rps="' + k0 + '"]').forEach(function (x) { x.classList.toggle('on', x === b); }); if (k0 === 'place') { CUR.ev.report = rpRead(); rePaintTab(); } return; }
    if ((b = t.closest('[data-rpa]'))) { body.querySelectorAll('[data-rpa]').forEach(function (x) { x.classList.toggle('on', x === b); }); return; }
    if (t.closest('[data-rp-save]')) { if (await rpSave()) rePaintTab(); return; }
    if ((b = t.closest('[data-rp-doc]'))) { rpMake(b.getAttribute('data-rp-doc')); return; }
    if ((b = t.closest('[data-rph-rm]'))) { CUR.ev.report = rpRead(); RPX.photos.splice(+b.getAttribute('data-rph-rm'), 1); var rp1 = await withProgress('กำลังบันทึกรูป', function () { return apiCall('evReportPhotos', { id: CUR.ev.id, photos: RPX.photos }); }, { successLabel: 'ลบรูปแล้ว' }); if (rp1.ok) RPX.photos = rp1.data.photos; rePaintTab(); return; }
    if ((b = t.closest('[data-rpf-rm]'))) { if (!(await askConfirm('ลบเอกสารแนบนี้? (ย้ายไฟล์ใน Drive ไปถังขยะ)', 'ลบ'))) return; var keep1 = rpRead(); var rf = await withProgress('กำลังลบ', function () { return apiCall('evReportFileRemove', { id: CUR.ev.id, fileRefId: b.getAttribute('data-rpf-rm') }); }, { successLabel: 'ลบแล้ว' }); if (rf.ok) { CUR = rf.data; CUR.ev.report = Object.assign({}, keep1, { files: CUR.ev.report.files }); rePaintTab(); } return; }
    if (t.closest('[data-cp-care]')) { careModal(); return; }
    if (t.closest('[data-cp-add]')) { rosterModal(); return; }
    if (t.closest('[data-cp-auto]')) {
      var all = cmp().people.some(function (x) { return x.grp; }) ? await askConfirm('แบ่งกลุ่มใหม่ทั้งหมด (คละห้อง เท่า ๆ กัน)? กด "ยกเลิก" = แบ่งเฉพาะคนที่ยังไม่มีกลุ่ม', 'แบ่งกลุ่มอัตโนมัติ') : true;
      var r1 = await withProgress('กำลังแบ่งกลุ่ม', function () { return apiCall('evCampPeople', { id: CUR.ev.id, auto: true, autoAll: !!all }); }, { successLabel: 'แบ่งกลุ่มแล้ว' });
      if (r1.ok) { CUR = r1.data; paintCamp(); } return;
    }
    if ((b = t.closest('[data-cp-rm]'))) {
      if (!(await askConfirm('เอาออกจากค่าย? (ข้อมูลเช็คชื่อของคนนี้จะหายด้วย)', 'เอาออก'))) return;
      var r2 = await withProgress('กำลังบันทึก', function () { return apiCall('evCampPeople', { id: CUR.ev.id, remove: [b.getAttribute('data-cp-rm')] }); }, { successLabel: 'เอาออกแล้ว' });
      if (r2.ok) { CUR = r2.data; paintCamp(); } return;
    }
    if ((b = t.closest('[data-att]'))) {
      var pid = b.getAttribute('data-att'), v = b.getAttribute('data-v'), cur = ((cmp().att || {})[CT.k] || {})[pid] || '', nv = cur === v ? '' : v, mk = {}; mk[pid] = nv;
      var row = b.parentNode; row.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-v') === nv); });
      try { CUR = await apiCall('evCampAtt', { id: CUR.ev.id, k: CT.k, marks: mk }); var sm = body.querySelector('.ev-attsum'); if (sm) { var st2 = body.querySelector('#ctBody'); st2.innerHTML = campTab(); } }
      catch (e) { showToast(e.message, true); paintCamp(); }
      return;
    }
    if (t.closest('[data-att-all]')) {
      var cur2 = (cmp().att || {})[CT.k] || {}, mk2 = {}; cmp().people.forEach(function (x) { if (!cur2[x.id]) mk2[x.id] = 'p'; });
      if (!Object.keys(mk2).length) { showToast('เช็คครบทุกคนแล้ว'); return; }
      var r3 = await withProgress('กำลังบันทึก', function () { return apiCall('evCampAtt', { id: CUR.ev.id, k: CT.k, marks: mk2 }); }, { successLabel: 'บันทึกแล้ว' });
      if (r3.ok) { CUR = r3.data; paintCamp(); } return;
    }
    if ((b = t.closest('[data-rm]'))) { body.querySelectorAll('[data-rm]').forEach(function (x) { x.classList.toggle('on', x === b); }); var ad = b.getAttribute('data-rm') === 'add'; body.querySelector('#rsNL').innerHTML = ad ? 'คะแนนที่เพิ่ม' : 'คืนถึงคะแนน <small>(0 = เกณฑ์ "พอใช้" ของ Care Center)</small>'; return; }
    if (t.closest('[data-rs-prev]') || t.closest('[data-rs-go]')) {
      var mode = (body.querySelector('[data-rm].on') || {}).getAttribute ? body.querySelector('[data-rm].on').getAttribute('data-rm') : 'to', n = Number(body.querySelector('#rsN').value) || 0, go = !!t.closest('[data-rs-go]');
      if (go) {
        var pids = Array.prototype.filter.call(body.querySelectorAll('[data-rs-pid]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-rs-pid'); });
        if (!pids.length) { showToast('ยังไม่ได้เลือกนักเรียน', true); return; }
        if (!(await askConfirm('คืนคะแนนพฤติกรรมให้ <b>' + pids.length + ' คน</b> ที่ Care Center? (ทำซ้ำไม่ได้)', 'คืนคะแนน'))) return;
        var r4 = await withProgress('กำลังคืนคะแนน', function () { return apiCall('evCampRestore', { id: CUR.ev.id, mode: mode, n: n, pids: pids }); }, { successLabel: 'คืนคะแนนแล้ว' });
        if (r4.ok) { CUR = r4.data; paintCamp(); } return;
      }
      var out = body.querySelector('#rsOut'); out.innerHTML = '<div class="loading">กำลังคำนวณ...</div>';
      try {
        var d = await apiCall('evCampRestore', { id: CUR.ev.id, mode: mode, n: n, dry: true });
        out.innerHTML = '<p class="pj-mut" style="margin-top:12px">' + (d.mode === 'add' ? 'เพิ่มคนละ ' + d.n + ' คะแนน' : 'คืนถึง ' + d.target + ' คะแนน') + ' · เกณฑ์ผ่านค่าย ' + d.minPct + '%</p><div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th></th><th>ห้อง</th><th>ชื่อ</th><th>เข้าร่วม</th><th>คะแนนตอนนี้</th><th>จะได้คืน</th><th>หมายเหตุ</th></tr></thead><tbody>' +
          d.rows.map(function (x) { var why = x.restored ? 'คืนแล้ว' : !x.found ? 'ไม่พบใน Care Center' : x.pct < d.minPct ? 'ยังไม่ผ่านเกณฑ์ (' + x.pct + '%)' : !x.delta ? 'คะแนนถึงเกณฑ์แล้ว' : ''; return '<tr' + (x.ok ? '' : ' class="out"') + '><td><input type="checkbox" data-rs-pid="' + esc(x.id) + '"' + (x.ok ? ' checked' : ' disabled') + '></td><td class="nw">' + esc(x.room) + '</td><td>' + esc(x.name) + '</td><td>' + x.pct + '%</td><td>' + (x.score == null ? '—' : x.score) + '</td><td><b>' + (x.ok ? '+' + x.delta : '—') + '</b></td><td><small>' + esc(why) + '</small></td></tr>'; }).join('') +
          '</tbody></table></div><div class="ev-acts"><button type="button" class="btn btn-primary" data-rs-go>' + ic('fa-arrow-trend-up') + ' คืนคะแนนที่เลือก</button></div>';
      } catch (e) { out.innerHTML = err(e.message); }
      return;
    }
    if ((b = t.closest('[data-lt]'))) { printLetters(b.getAttribute('data-lt') === 'blank' ? [null] : cmp().people); return; }
  });
  body.addEventListener('change', async function (ev) {
    var t = ev.target;
    if (t.id === 'evResPub') {
      var on = t.checked, r = await withProgress(on ? 'กำลังประกาศผล' : 'กำลังซ่อนผล', function () { return apiCall('evResPub', { id: CUR.ev.id, on: on }); }, { successLabel: on ? 'ประกาศผลแล้ว' : 'ซ่อนผลแล้ว' });
      if (r.ok) { CUR = r.data; paintEv(); } else t.checked = !on; return;
    }
    if (t.id === 'ctKey') { CT.k = t.value; rePaintTab(); return; }
    if (t.hasAttribute('data-pcert')) { var st0 = {}; st0[t.getAttribute('data-pcert')] = { cert: t.value === '' ? null : t.value === '1' }; try { CUR = await apiCall('evCampPeople', { id: CUR.ev.id, set: st0 }); rePaintTab(); } catch (e) { showToast(e.message, true); } return; }
    if (t.id === 'rpProj' || t.id === 'rpAct') {
      var R0 = rpRead(), P0 = (RPX.plan || {}).items || [], pj = P0.filter(function (p) { return p.id === (body.querySelector('#rpProj') || {}).value; })[0];
      if (t.id === 'rpProj') { R0.projId = pj ? pj.id : ''; if (pj) { R0.projName = pj.name; R0.grp = pj.grp; R0.fiscal = pj.year; R0.budget = pj.alloc || R0.budget; if (pj.head && R0.signers && R0.signers[0]) { R0.signers[0].t = 'ความเห็นหัวหน้า' + pj.grp; R0.signers[0].n = pj.head.name || ''; R0.signers[0].r = pj.head.title || ''; } } }
      else if (pj) { var a0 = pj.acts[+t.value]; if (a0) { R0.actName = a0.n; if (a0.amt) R0.budget = a0.amt; } }
      CUR.ev.report = R0; rePaintTab(); return;
    }
    if (t.id === 'rpPhIn' && t.files.length) {
      var keep2 = rpRead(), add = Array.prototype.slice.call(t.files, 0, 8 - RPX.photos.length);
      var rp2 = await withProgress('กำลังเพิ่มรูป', async function () { for (var i = 0; i < add.length; i++) RPX.photos.push(await photoShrink(add[i])); return apiCall('evReportPhotos', { id: CUR.ev.id, photos: RPX.photos }); }, { successLabel: 'เพิ่มรูปแล้ว' });
      if (rp2.ok) RPX.photos = rp2.data.photos; CUR.ev.report = keep2; rePaintTab(); return;
    }
    if (t.id === 'rpFIn' && t.files[0]) {
      var f0 = t.files[0], kind = (body.querySelector('#rpFk') || {}).value || '', keep3 = rpRead();
      if (!/pdf|jpeg|png/.test(f0.type)) { showToast('รองรับ PDF / JPG / PNG', true); return; }
      var rf2 = await withProgress('กำลังอัปโหลด', async function (pr) {
        var fp = await apiCall('evReportFilePrepare', Object.assign({ id: CUR.ev.id, fileName: f0.name, mimeType: f0.type, fileSize: f0.size }, directUploadParams()));
        var u = await sendPreparedFileProgress(fp, f0, pr, 5, 92, 'กำลังอัปโหลด ' + f0.name, { mimeType: f0.type });
        return apiCall('evReportFileFinalize', { id: CUR.ev.id, fileRefId: fp.fileRefId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, kind: kind, via: u.via, fallbackReason: u.fallbackReason || '' });
      }, { successLabel: 'อัปโหลดแล้ว', upload: true });
      if (rf2.ok) { CUR = rf2.data; CUR.ev.report = Object.assign({}, keep3, { files: CUR.ev.report.files }); rePaintTab(); } return;
    }
    if (t.hasAttribute('data-cp-grp')) {
      var set = {}; set[t.getAttribute('data-cp-grp')] = { grp: t.value };
      try { CUR = await apiCall('evCampPeople', { id: CUR.ev.id, set: set }); showToast('บันทึกกลุ่มแล้ว'); } catch (e) { showToast(e.message, true); }
    }
  });

  // ---------- ค่าย: ตัวแก้ไข ----------
  function campEdState() { var c = ED.ev.camp = ED.ev.camp || {}; c.slots = c.slots || []; c.bases = c.bases || []; c.groups = c.groups || []; c.grid = c.grid || {}; c.restore = c.restore || { mode: 'to', n: 0, minPct: 80 }; c.letter = c.letter || {}; return c; }
  function campDays() { var e = ED.ev, out = [], d = e.dateFrom; if (!d) return out; var end = e.dateTo || d; for (var i = 0; i < 14 && d <= end; i++) { out.push(d); var x = d8(d); x.setDate(x.getDate() + 1); d = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); } return out; }
  function rid() { return Math.random().toString(36).slice(2, 8); }
  function readCamp() {
    var c = campEdState(), v = function (k) { var x = body.querySelector('[data-cf="' + k + '"]'); return x ? x.value : undefined; };
    if (v('below') !== undefined) c.below = v('below');
    if (v('rmode') !== undefined) c.restore = { mode: v('rmode'), n: Number(v('rn')) || 0, minPct: Number(v('rpct')) || 0 };
    if (v('ltitle') !== undefined) c.letter = { title: v('ltitle'), body: v('lbody'), sign: v('lsign'), signRole: v('lrole') };
    body.querySelectorAll('[data-gn]').forEach(function (x) { var g = c.groups[+x.getAttribute('data-gn')]; if (g) g.n = x.value; });
    body.querySelectorAll('[data-gc]').forEach(function (x) { var g = c.groups[+x.getAttribute('data-gc')]; if (g) g.c = x.value; });
    body.querySelectorAll('[data-bn]').forEach(function (x) { var b = c.bases[+x.getAttribute('data-bn')]; if (b) b.n = x.value; });
    body.querySelectorAll('[data-sd]').forEach(function (x) { var s = c.slots[+x.getAttribute('data-sd')]; if (s) s.day = x.value; });
    body.querySelectorAll('[data-stt]').forEach(function (x) { var s = c.slots[+x.getAttribute('data-stt')]; if (s) s.t = x.value; });
    body.querySelectorAll('[data-sx]').forEach(function (x) { var s = c.slots[+x.getAttribute('data-sx')]; if (s) s.x = x.value; });
    body.querySelectorAll('[data-cell]').forEach(function (x) { var p = x.getAttribute('data-cell').split('|'); c.grid[p[0]] = c.grid[p[0]] || {}; if (x.value) c.grid[p[0]][p[1]] = x.value; else delete c.grid[p[0]][p[1]]; });
  }
  body.addEventListener('click', function (ev) {
    if (!ED) return;
    var t = ev.target, b, c = campEdState();
    var re = function () { paintEditor(); };
    if ((b = t.closest('[data-cmode]'))) { readEd(); c.mode = b.getAttribute('data-cmode'); re(); return; }
    if (t.closest('[data-g-add]')) { readEd(); var pal = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#db2777', '#0d9488', '#475569']; c.groups.push({ id: rid(), n: 'กลุ่ม ' + (c.groups.length + 1), c: pal[c.groups.length % pal.length] }); re(); return; }
    if ((b = t.closest('[data-g-rm]'))) { readEd(); c.groups.splice(+b.getAttribute('data-g-rm'), 1); re(); return; }
    if (t.closest('[data-b-add]')) { readEd(); c.bases.push({ id: rid(), n: 'ฐานที่ ' + (c.bases.length + 1), staff: [] }); re(); return; }
    if ((b = t.closest('[data-b-rm]'))) { readEd(); c.bases.splice(+b.getAttribute('data-b-rm'), 1); re(); return; }
    if (t.closest('[data-s-add]')) { readEd(); var last = c.slots[c.slots.length - 1]; c.slots.push({ id: rid(), day: last ? last.day : (campDays()[0] || ''), t: '', x: '' }); re(); return; }
    if ((b = t.closest('[data-s-rm]'))) { readEd(); var s = c.slots.splice(+b.getAttribute('data-s-rm'), 1)[0]; if (s) delete c.grid[s.id]; re(); return; }
    if (t.closest('[data-s-rot]')) { readEd(); c.slots.forEach(function (s, i) { c.grid[s.id] = {}; c.bases.forEach(function (bb, j) { var g = c.groups[(i + j) % c.groups.length]; if (j < c.groups.length) c.grid[s.id][bb.id] = g.id; }); }); re(); showToast('หมุนฐานให้แล้ว — แก้รายช่องได้'); return; }
    var m = /^data-b(\d+)-rm$/, rm = t.closest('button'); if (rm) { for (var i = 0; i < rm.attributes.length; i++) { var mm = m.exec(rm.attributes[i].name); if (mm) { readEd(); var bs = c.bases[+mm[1]]; bs.staff = (bs.staff || []).filter(function (x) { return x !== rm.attributes[i].value; }); re(); return; } } }
  });
  body.addEventListener('change', function (ev) {
    if (!ED) return;
    var t = ev.target; for (var i = 0; i < t.attributes.length; i++) { var mm = /^data-b(\d+)-add$/.exec(t.attributes[i].name); if (mm && t.value) { readEd(); var bs = ED.ev.camp.bases[+mm[1]]; bs.staff = (bs.staff || []).concat([t.value]); paintEditor(); return; } }
    if (t.hasAttribute('data-mod')) { readEd(); ED.ev.mods[t.getAttribute('data-mod')] = t.checked; fixM(ED.ev.mods); if (!ED.ev.preset) ED.ev.preset = 'custom'; paintEditor(); return; }
    if (t.matches('[data-pc="self"]')) { readEd(); paintEditor(); return; }
  });
  boot();
})();
