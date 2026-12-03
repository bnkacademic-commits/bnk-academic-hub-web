/* กิจกรรมโรงเรียน (2.43.0) — หน้า events.html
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
    topAct.innerHTML = R().create ? '<button type="button" class="btn btn-secondary" data-ev-newcamp>' + ic('fa-campground') + ' สร้างค่าย</button> <button type="button" class="btn btn-primary" data-ev-new>' + ic('fa-plus') + ' สร้างงานกิจกรรม</button>' : '';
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
    if (e.kind === 'camp') role = 'ค่าย' + (role ? ' · ' + role : '');
    return '<a class="ev-card" href="#ev=' + esc(e.id) + '" style="--ec:' + esc(e.color || '#2563eb') + '"><div class="ev-ic">' + evIcon(e) + '</div><div class="t">' +
      '<h4>' + esc(e.title) + '</h4><div class="pj-meta"><span>' + ic('fa-calendar') + esc(thRange(e.dateFrom, e.dateTo)) + '</span>' + (e.place ? '<span>' + ic('fa-location-dot') + esc(e.place) + '</span>' : '') +
      (e.kind === 'camp' ? '' : '<span>' + ic('fa-layer-group') + e.items + ' รายการ</span><span>' + ic('fa-users') + e.regs + ' ผู้สมัคร</span>') + (st.tab !== 'mine' ? '<span>' + ic('fa-user') + esc(e.owner) + '</span>' : '') + (role ? '<span class="ev-role">' + role + '</span>' : '') + '</div>' +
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
  function paintEv() {
    if (CUR.ev.kind === 'camp') return paintCamp();
    var e = CUR.ev, c = CUR.can, its = CUR.items;
    var act = [];
    if (c.edit) act.push('<button type="button" class="btn btn-secondary btn-sm" data-ev-edit>' + ic('fa-pen') + ' แก้ไข</button>');
    if (c.submit) act.push(c.manage ? '<button type="button" class="btn btn-primary btn-sm" data-ev-pub>' + ic('fa-globe') + ' เผยแพร่ทันที</button>' : '<button type="button" class="btn btn-primary btn-sm" data-ev-submit>' + ic('fa-paper-plane') + ' ส่งขออนุมัติ</button>');
    if (c.manage && e.status === 'pending') act.push('<button type="button" class="btn btn-primary btn-sm" data-ev-dec="approve">' + ic('fa-check') + ' อนุมัติ</button><button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-dec="reject">' + ic('fa-rotate-left') + ' ส่งกลับแก้</button>');
    if (e.status === 'approved') act.push('<a class="btn btn-secondary btn-sm" href="' + esc(pubUrl(e)) + '" target="_blank" rel="noopener">' + ic('fa-arrow-up-right-from-square') + ' หน้าสาธารณะ</a><button type="button" class="btn btn-ghost btn-sm" data-ev-copy>' + ic('fa-link') + ' คัดลอกลิงก์</button>');
    if (c.manage && e.status === 'approved') act.push('<button type="button" class="btn btn-ghost btn-sm" data-ev-dec="unpublish">' + ic('fa-eye-slash') + ' ยกเลิกเผยแพร่</button>');
    if (c.manage || (c.edit && e.status !== 'approved' && e.ownerId === session.id)) act.push('<button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-del>' + ic('fa-trash-can') + ' ลบ</button>');
    var regCount = CUR.regs.filter(function (g) { return !g.out; }).length;
    var head = '<div class="ev-back"><a href="#" class="btn btn-ghost btn-sm">' + ic('fa-arrow-left') + ' กลับ</a></div>' +
      '<div class="ev-hero" style="--ec:' + esc(e.color) + '"><div class="ev-hero-t"><small>' + esc(e.host || 'กิจกรรมโรงเรียน') + '</small><h2>' + esc(e.title) + '</h2>' + (e.sub ? '<p>' + esc(e.sub) + '</p>' : '') + '</div>' + (e.icon ? '<div class="ev-hero-e">' + esc(e.icon) + '</div>' : '') + '</div>' +
      '<div class="card ev-sum"><div class="ev-sum-r">' + stPill(e.status) + '<span>' + ic('fa-calendar') + ' ' + esc(thRange(e.dateFrom, e.dateTo)) + (e.timeText ? ' · ' + esc(e.timeText) : '') + '</span>' + (e.place ? '<span>' + ic('fa-location-dot') + ' ' + esc(e.place) + '</span>' : '') +
      '<span>' + ic('fa-user') + ' ' + esc(e.owner) + (e.staff && e.staff.length ? ' + ทีมงาน ' + e.staff.map(pName).filter(Boolean).map(esc).join(', ') : '') + '</span><span>' + ic('fa-users') + ' ผู้สมัคร ' + regCount + '</span></div>' +
      (e.status === 'rejected' && e.note ? '<div class="pj-note big">' + ic('fa-rotate-left') + ' <b>ส่งกลับแก้:</b> ' + esc(e.note) + '</div>' : '') +
      (e.status === 'pending' ? '<div class="pj-hint big">' + ic('fa-hourglass-half') + ' รอผู้ดูแลกิจกรรมโรงเรียนอนุมัติ — ระหว่างนี้แก้ไขได้</div>' : '') +
      (e.status === 'draft' && c.edit ? '<div class="pj-hint big">' + ic('fa-circle-info') + ' ยังไม่เผยแพร่ — นักเรียนยังไม่เห็นหน้านี้' + (c.manage ? '' : ' · กด "ส่งขออนุมัติ" เมื่อพร้อม') + '</div>' : '') +
      '<div class="ev-acts">' + act.join('') + '</div></div>';
    var itemsHtml = its.length ? its.map(itemBox).join('') : '<div class="card pj-empty">' + ic('fa-layer-group') + '<p>ยังไม่มีกิจกรรมย่อย / การแข่งขัน</p>' + (c.edit ? '<div class="pj-mut">กด "แก้ไข" เพื่อเพิ่มรายการ</div>' : '') + '</div>';
    var nRes = CUR.regs.filter(function (g) { return !g.out && g.result; }).length, nLive = CUR.regs.filter(function (g) { return !g.out; }).length;
    var resCard = c.edit && nLive ? '<div class="card ev-rescard"><h3 class="pj-h0">' + ic('fa-ranking-star') + ' ผลการแข่งขัน &amp; เกียรติบัตร</h3>' +
      '<div class="ev-resrow"><span>' + ic('fa-list-check') + ' บันทึกผลแล้ว <b>' + nRes + '</b> / ' + nLive + ' รายการ <small class="pj-mut">(กด "บันทึกผล" ในแต่ละกิจกรรมย่อย)</small></span></div>' +
      '<label class="ev-sw" style="margin-top:10px"><input type="checkbox" id="evResPub"' + (e.resPub ? ' checked' : '') + (e.status === 'approved' ? '' : ' disabled') + '> <span><b>ประกาศผลที่หน้าสาธารณะ</b><br><small class="pj-mut">แสดงผู้ได้รางวัลในหน้ากิจกรรมของนักเรียน' + (e.status === 'approved' ? '' : ' (เผยแพร่งานก่อน)') + '</small></span></label>' +
      '<div class="ev-acts">' + (e.certId ? '<a class="btn btn-secondary btn-sm" href="certs.html">' + ic('fa-award') + ' ออกเกียรติบัตรแล้ว — ดูในคลังเกียรติบัตร</a>' : '<button type="button" class="btn btn-primary btn-sm" data-ev-cert' + (nLive ? '' : ' disabled') + '>' + ic('fa-award') + ' ออกเกียรติบัตร</button>') + '</div></div>' : '';
    body.innerHTML = head + resCard + '<datalist id="evResDL">' + (B.results || []).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist><div class="ev-sec-h"><h3>' + ic('fa-layer-group') + ' กิจกรรมย่อย / การแข่งขัน <small>' + its.length + ' รายการ</small></h3>' + (CUR.regs.length ? '<button type="button" class="btn btn-ghost btn-sm" data-ev-xls>' + ic('fa-file-excel') + ' ส่งออกรายชื่อ (Excel)</button>' : '') + '</div>' + itemsHtml +
      (e.schedule && e.schedule.length ? '<div class="card"><h3 class="pj-h0">' + ic('fa-clock') + ' กำหนดการ</h3><div class="ev-sched">' + e.schedule.map(function (s) { return '<div><b>' + esc(s.t) + '</b><span>' + esc(s.x) + '</span></div>'; }).join('') + '</div></div>' : '') +
      (CUR.album ? '<div class="card"><h3 class="pj-h0">' + ic('fa-images') + ' อัลบั้มรูป</h3><a class="ev-alb" href="gallery.html#album=' + esc(CUR.album.id) + '">' + (CUR.album.cover ? '<img src="' + esc(CUR.album.cover) + '" alt="" referrerpolicy="no-referrer">' : '<span class="ev-alb-ph">' + ic('fa-images') + '</span>') + '<span><b>' + esc(CUR.album.title) + '</b><small>' + (CUR.album.photos ? CUR.album.photos + ' รูป' : '') + (CUR.album.isPublic ? '' : ' · ยังไม่เปิดสาธารณะ (หน้ากิจกรรมจะไม่แสดง)') + '</small></span></a></div>' : '') +
      (e.info ? '<div class="card"><h3 class="pj-h0">' + ic('fa-circle-info') + ' รายละเอียด</h3><div class="ev-pre">' + esc(e.info) + '</div></div>' : '') +
      (CUR.log && CUR.log.length ? '<details class="card ev-log"><summary>' + ic('fa-clock-rotate-left') + ' ประวัติ</summary>' + CUR.log.slice().reverse().map(function (l) { return '<div><small>' + esc(new Date(l.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })) + '</small> ' + esc(l.by) + ' · ' + esc(l.act) + (l.note ? ' — ' + esc(l.note) : '') + '</div>'; }).join('') + '</details>' : '');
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
        h += '<div class="ev-rh"><b>' + ic('fa-users') + ' รายชื่อผู้สมัคร</b><span class="pj-sp"></span>' + (cr && live.length ? (rm ? '<button type="button" class="btn btn-ghost btn-sm" data-res-cancel="' + esc(it.id) + '">ยกเลิก</button><button type="button" class="btn btn-primary btn-sm" data-res-save="' + esc(it.id) + '">' + ic('fa-floppy-disk') + ' บันทึกผล</button>' : '<button type="button" class="btn btn-ghost btn-sm" data-res-ed="' + esc(it.id) + '">' + ic('fa-ranking-star') + ' ' + (hasRes ? 'แก้ผล' : 'บันทึกผล') + '</button>') : '') + (cr && !rm ? '<button type="button" class="btn btn-secondary btn-sm" data-ev-add="' + esc(it.id) + '">' + ic('fa-user-plus') + ' เพิ่มชื่อ</button>' : '') + '</div>';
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
    } catch (e) { rs.innerHTML = '<option value="">โหลดไม่ได้</option>'; nb.innerHTML = err(e.message); }
    var taken = {}; CUR.regs.forEach(function (g) { if (g.itemId === it.id && !g.out) g.members.forEach(function (x) { taken[x.r + '|' + x.n] = 1; }); });
    rs.addEventListener('change', async function () {
      if (!rs.value) { nb.innerHTML = '<div class="pj-mut">เลือกห้องก่อน</div>'; return; }
      nb.innerHTML = '<div class="pj-mut">กำลังโหลด...</div>';
      try {
        var r = await apiCall('evRoster', { room: rs.value }), typ = it.kind === 'team' ? 'checkbox' : 'radio';
        nb.innerHTML = r.names.length ? r.names.map(function (n) { var t = taken[rs.value + '|' + n]; return '<label class="ev-nm' + (t ? ' dis' : '') + '"><input type="' + typ + '" name="evAn" value="' + esc(n) + '"' + (t ? ' disabled' : '') + '> ' + esc(n) + (t ? ' <small>(สมัครแล้ว)</small>' : '') + '</label>'; }).join('') : '<div class="pj-mut">ห้องนี้ไม่มีรายชื่อ</div>';
      } catch (e) { nb.innerHTML = err(e.message); }
    });
    m.addEventListener('click', async function (ev) {
      if (ev.target.closest('[data-x]') || ev.target === m) return close();
      if (!ev.target.closest('[data-asave]')) return;
      var names = Array.prototype.map.call(m.querySelectorAll('input[name="evAn"]:checked'), function (x) { return x.value; }), ans = {};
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
  function blankEv(kind) {
    var camp = kind === 'camp';
    return { id: '', ev: { kind: camp ? 'camp' : 'event', title: '', sub: '', icon: camp ? '🏕️' : '🎉', color: camp ? '#0d9488' : B.colors[6], dateFrom: B.today, dateTo: B.today, timeText: '', place: '', host: '', info: '', schedule: [], albumId: '', staff: [],
      camp: camp ? { mode: 'day', below: '', slots: [], bases: [], groups: [], grid: {}, restore: { mode: 'to', n: 0, minPct: 80 }, letter: { title: 'ขอแจ้งให้นักเรียนเข้าร่วมค่ายปรับปรุงพฤติกรรม', body: '', sign: (B.certCtx || {}).signName || '', signRole: (B.certCtx || {}).signRole || '' } } : null }, items: [] };
  }
  function startEdit(src, kind) {
    if (src) ED = { id: src.ev.id, ev: JSON.parse(JSON.stringify(src.ev)), items: JSON.parse(JSON.stringify(src.items)) };
    else ED = blankEv(kind);
    ED.dirty = false; paintEditor(); window.scrollTo(0, 0);
  }
  function inp(k, v, o) { o = o || {}; return '<input type="' + (o.t || 'text') + '" data-e="' + k + '" value="' + esc(v) + '"' + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>'; }
  function fld(label, html, cls) { return '<div class="ev-f' + (cls ? ' ' + cls : '') + '"><label class="ev-lb">' + label + '</label>' + html + '</div>'; }
  function chipsPeople(attr, ids, max) {
    return '<div class="ev-chips">' + ids.map(function (id) { return '<span class="ev-chip">' + esc(pName(id) || id) + '<button type="button" data-' + attr + '-rm="' + esc(id) + '" aria-label="เอาออก">✕</button></span>'; }).join('') +
      (ids.length < max ? '<select data-' + attr + '-add><option value="">+ เพิ่ม</option>' + B.people.filter(function (p) { return ids.indexOf(p.id) < 0; }).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' : '') + '</div>';
  }
  function paintEditor() {
    paintTabs(false); topAct.hidden = true;
    var e = ED.ev;
    if (e.kind === 'camp') return paintCampEditor();
    var albOpts = '<option value="">— ไม่ผูกอัลบั้ม —</option>' + (B.albums || []).map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === e.albumId ? ' selected' : '') + '>' + esc(a.t) + (a.y ? ' (' + esc(a.y) + ')' : '') + '</option>'; }).join('');
    body.innerHTML = '<div class="ev-back"><button type="button" class="btn btn-ghost btn-sm" data-ed-cancel>' + ic('fa-arrow-left') + ' ยกเลิก</button></div>' +
      '<h2 class="ev-edh">' + (ED.id ? 'แก้ไขงานกิจกรรม' : 'สร้างงานกิจกรรม') + '</h2>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-circle-info') + ' ข้อมูลงาน</h3><div class="ev-grid">' +
        fld('ชื่องานกิจกรรม *', inp('title', e.title, { max: 160, ph: 'เช่น วันคริสต์มาส 2569' }), 'w2') +
        fld('คำโปรย / ชื่อภาษาอังกฤษ', inp('sub', e.sub, { max: 160, ph: 'เช่น Merry Christmas & Happy New Year' }), 'w2') +
        fld('วันที่เริ่ม *', inp('dateFrom', e.dateFrom, { t: 'date' })) + fld('วันที่สิ้นสุด', inp('dateTo', e.dateTo, { t: 'date' })) +
        fld('เวลา', inp('timeText', e.timeText, { max: 60, ph: 'เช่น 08:30–15:30 น.' })) + fld('สถานที่', inp('place', e.place, { max: 200, ph: 'เช่น หอประชุมโรงเรียน' })) +
        fld('ผู้จัด / หน่วยงาน', inp('host', e.host, { max: 160, ph: 'เช่น กลุ่มสาระภาษาต่างประเทศ' }), 'w2') +
        fld('ไอคอนงาน', '<div class="ev-emos">' + EMOJI.map(function (x) { return '<button type="button" class="' + (x === e.icon ? 'on' : '') + '" data-emo="' + x + '">' + x + '</button>'; }).join('') + inp('icon', e.icon, { max: 8 }) + '</div>', 'w2') +
        fld('สีธีม', '<div class="ev-cols">' + B.colors.map(function (c) { return '<button type="button" class="' + (c === e.color ? 'on' : '') + '" data-col="' + c + '" style="--c:' + c + '" aria-label="สี ' + c + '"></button>'; }).join('') + '</div>', 'w2') +
        fld('รายละเอียด', '<textarea data-e="info" rows="3" maxlength="4000" placeholder="รายละเอียดงาน วัตถุประสงค์ การแต่งกาย ฯลฯ">' + esc(e.info) + '</textarea>', 'w2') +
        fld('ทีมงาน <small>(แก้ไขงานและดูรายชื่อได้ · ไม่เกิน 10 คน)</small>', chipsPeople('st', e.staff, 10), 'w2') +
        fld('อัลบั้มรูป <small>(จากคลังรูปภาพ · หน้ากิจกรรมแสดงเฉพาะอัลบั้มสาธารณะ)</small>', '<select data-e="albumId">' + albOpts + '</select>', 'w2') +
      '</div></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-clock') + ' กำหนดการ <small>' + e.schedule.length + ' ช่วง</small></h3><div class="ev-sch-ed">' +
        e.schedule.map(function (s, i) { return '<div class="ev-sr"><input type="text" data-sc-t="' + i + '" value="' + esc(s.t) + '" placeholder="08:30" maxlength="11"><input type="text" data-sc-x="' + i + '" value="' + esc(s.x) + '" placeholder="รายการ" maxlength="160"><button type="button" class="icon-btn" data-sc-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>'; }).join('') +
        '</div><button type="button" class="btn btn-ghost btn-sm" data-sc-add>' + ic('fa-plus') + ' เพิ่มช่วงเวลา</button></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-layer-group') + ' กิจกรรมย่อย / การแข่งขัน <small>' + ED.items.length + ' รายการ</small></h3>' +
        (ED.items.length ? ED.items.map(function (it, i) {
          return '<div class="ev-ei" style="--ic:' + esc(it.color) + '"><span class="ev-iic">' + ic(it.icon) + '</span><div class="t"><b>' + esc(it.name) + '</b><small>' + esc([lvTxt(it.levels), KIND[it.kind], it.date ? thD(it.date) + (it.time ? ' ' + it.time : '') : '', it.regTo && it.kind !== 'none' ? 'ปิดรับ ' + thDT(it.regTo) : ''].filter(Boolean).join(' · ')) + (it.n ? ' · <b>' + it.n + ' ผู้สมัคร</b>' : '') + '</small></div>' +
            '<button type="button" class="icon-btn" data-it-up="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="เลื่อนขึ้น">' + ic('fa-arrow-up') + '</button><button type="button" class="icon-btn" data-it-dn="' + i + '"' + (i < ED.items.length - 1 ? '' : ' disabled') + ' aria-label="เลื่อนลง">' + ic('fa-arrow-down') + '</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-it-ed="' + i + '">' + ic('fa-pen') + ' แก้</button><button type="button" class="icon-btn pj-danger" data-it-rm="' + i + '" aria-label="ลบ">' + ic('fa-trash-can') + '</button></div>';
        }).join('') : '<div class="pj-mut ev-none">ยังไม่มีรายการ — เช่น ร้องเพลงสากล, ประกวดตกแต่งต้นคริสต์มาส, Spelling Bee</div>') +
        '<button type="button" class="btn btn-secondary btn-sm" data-it-add>' + ic('fa-plus') + ' เพิ่มกิจกรรมย่อย / การแข่งขัน</button></div>' +
      '<div class="ev-savebar"><button type="button" class="btn btn-ghost" data-ed-cancel>ยกเลิก</button><button type="button" class="btn btn-primary" data-ed-save>' + ic('fa-floppy-disk') + ' บันทึก</button></div>';
  }
  function readEd() {
    body.querySelectorAll('[data-e]').forEach(function (x) { ED.ev[x.getAttribute('data-e')] = x.value; });
    if (ED.ev.kind === 'camp') readCamp();
    body.querySelectorAll('[data-sc-t]').forEach(function (x) { var i = +x.getAttribute('data-sc-t'); if (ED.ev.schedule[i]) ED.ev.schedule[i].t = x.value; });
    body.querySelectorAll('[data-sc-x]').forEach(function (x) { var i = +x.getAttribute('data-sc-x'); if (ED.ev.schedule[i]) ED.ev.schedule[i].x = x.value; });
  }
  async function saveEd() {
    readEd();
    var r = await withProgress('กำลังบันทึก', function () { return apiCall('evSave', { id: ED.id, ev: ED.ev, items: ED.items }); }, { successLabel: 'บันทึกแล้ว' });
    if (!r.ok) return;
    CUR = r.data; ED = null; B = await apiCall('evBoot', {}).catch(function () { return B; });
    if (location.hash !== '#ev=' + CUR.ev.id) { history.replaceState(null, '', '#ev=' + CUR.ev.id); }
    paintEv(); window.scrollTo(0, 0);
  }

  // ---------- ฟอร์มกิจกรรมย่อย ----------
  function itemModal(idx) {
    var it = idx >= 0 ? JSON.parse(JSON.stringify(ED.items[idx])) : { id: '', name: '', icon: 'fa-star', color: ED.ev.color || B.colors[6], kind: 'single', levels: [], date: ED.ev.dateFrom, time: '', place: '', teachers: [], prize: '', rules: '', quotaRoom: 0, quotaTotal: 0, teamMin: 2, teamMax: 5, regFrom: '', regTo: '', fields: [], closed: false };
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
          fld('', '<label class="ev-sw"><input type="checkbox" data-i="closed"' + (it.closed ? ' checked' : '') + '> <span>ปิดรับสมัครทันที</span></label>', 'w2') : '') +
        '</div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-iok>' + ic('fa-check') + ' ตกลง</button></div></div>';
    }
    function read() {
      m.querySelectorAll('[data-i]').forEach(function (x) { var k = x.getAttribute('data-i'); it[k] = x.type === 'checkbox' ? x.checked : x.type === 'number' ? Number(x.value) || 0 : x.value; });
      it.levels = Array.prototype.filter.call(m.querySelectorAll('[data-lv]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-lv'); });
      m.querySelectorAll('[data-fq]').forEach(function (x) { var i = +x.getAttribute('data-fq'); if (it.fields[i]) it.fields[i].l = x.value; });
      m.querySelectorAll('[data-fqr]').forEach(function (x) { var i = +x.getAttribute('data-fqr'); if (it.fields[i]) it.fields[i].req = x.checked; });
    }
    paint(); document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('change', function (ev) {
      var s = ev.target.closest('[data-it-add]'); if (s && s.value) { read(); it.teachers.push(s.value); paint(); }
    });
    m.addEventListener('click', function (ev) {
      var t = ev.target, b;
      if (t.closest('[data-x]') || t === m) return close();
      if ((b = t.closest('[data-ii]'))) { read(); it.icon = b.getAttribute('data-ii'); paint(); return; }
      if ((b = t.closest('[data-ic]'))) { read(); it.color = b.getAttribute('data-ic'); paint(); return; }
      if ((b = t.closest('[data-kind]'))) { read(); it.kind = b.getAttribute('data-kind'); paint(); return; }
      if ((b = t.closest('[data-lvp]'))) { read(); var v = b.getAttribute('data-lvp'); it.levels = v ? v.split('') : []; paint(); return; }
      if ((b = t.closest('[data-it-rm]'))) { read(); it.teachers = it.teachers.filter(function (x) { return x !== b.getAttribute('data-it-rm'); }); paint(); return; }
      if (t.closest('[data-fq-add]')) { read(); it.fields.push({ l: '', req: false }); paint(); var q = m.querySelectorAll('[data-fq]'); if (q.length) q[q.length - 1].focus(); return; }
      if ((b = t.closest('[data-fq-rm]'))) { read(); it.fields.splice(+b.getAttribute('data-fq-rm'), 1); paint(); return; }
      if (t.closest('[data-iok]')) {
        read();
        if (!it.name.trim()) { showToast('กรุณาใส่ชื่อรายการ', true); return; }
        if (it.kind === 'team' && it.teamMax < it.teamMin) it.teamMax = it.teamMin;
        if (it.regFrom && it.regTo && it.regTo < it.regFrom) { showToast('วันปิดรับสมัครต้องหลังวันเปิดรับสมัคร', true); return; }
        it.fields = it.fields.filter(function (f) { return f.l.trim(); });
        if (idx >= 0) ED.items[idx] = it; else ED.items.push(it);
        ED.dirty = true; close(); readEd(); paintEditor();
      }
    });
  }

  // ---------- เหตุการณ์ ----------
  tabsEl.addEventListener('click', function (ev) { var b = ev.target.closest('[data-ev-tab]'); if (!b) return; st.tab = b.getAttribute('data-ev-tab'); route(); });
  topAct.addEventListener('click', function (ev) {
    var camp = !!ev.target.closest('[data-ev-newcamp]');
    if (ev.target.closest('[data-ev-new]') || camp) { if (location.hash) history.replaceState(null, '', location.pathname); startEdit(null, camp ? 'camp' : 'event'); }
  });
  window.addEventListener('hashchange', function () { if (ED) return; route(); });
  body.addEventListener('change', function (ev) {
    var s = ev.target.closest('[data-st-add]'); if (s && s.value && ED) { readEd(); ED.ev.staff.push(s.value); paintEditor(); return; }
    if (ev.target.matches('[data-e="icon"]') && ED) { readEd(); paintEditor(); }
  });
  body.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-ev-tog]'))) { var id = b.getAttribute('data-ev-tog'); OPEN[id] = !OPEN[id]; paintEv(); return; }
    if (t.closest('[data-ev-edit]')) { startEdit(CUR); return; }
    if (t.closest('[data-ev-xls]')) { exportXls(); return; }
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
    if (t.closest('[data-ed-cancel]')) { readEd(); ED = null; route(); return; }
    if (t.closest('[data-ed-save]')) { saveEd(); return; }
    if ((b = t.closest('[data-emo]'))) { readEd(); ED.ev.icon = b.getAttribute('data-emo'); paintEditor(); return; }
    if ((b = t.closest('[data-col]'))) { readEd(); ED.ev.color = b.getAttribute('data-col'); paintEditor(); return; }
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
  async function certModal() {
    var e = CUR.ev, cc = B.certCtx || {}, t = {}; try { t = (await currentAcademicTerm()) || {}; } catch (x) { t = {}; }
    var win = CUR.regs.filter(function (g) { return !g.out && g.result && g.result !== 'เข้าร่วม'; }), all = CUR.regs.filter(function (g) { return !g.out; });
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box ev-mbox ev-imodal" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-award') + ' ออกเกียรติบัตร: ' + esc(e.title) + '</h3>' +
      '<p class="pj-mut">ระบบสร้างเกียรติบัตรภายในโรงเรียน (ออกเลขที่ให้) ในคลังเกียรติบัตร พร้อมไฟล์ภาพเกียรติบัตรรายคน · นักเรียนค้นหาได้ที่หน้าค้นหาเกียรติบัตร · ครูผู้รับผิดชอบจะเป็น "ครูผู้ฝึกสอน" (ขึ้นในผลงานนักเรียนของครู)</p>' +
      '<label class="ev-lb">ออกให้ใคร</label><div class="ev-seg"><button type="button" class="on" data-who="win">ผู้ได้รางวัล (' + win.length + ')</button><button type="button" data-who="all">ทุกคนที่สมัคร (' + all.length + ')</button></div>' +
      '<p class="pj-mut" style="font-size:.84rem;margin:6px 0 0">"ทุกคน" = คนที่ยังไม่มีผลหรือผล "เข้าร่วม" ได้เกียรติบัตรเข้าร่วมกิจกรรม</p>' +
      '<div class="ev-grid" style="margin-top:6px">' +
      fld('วันที่ในเกียรติบัตร', '<input type="date" id="ecDate" value="' + esc(e.dateTo || e.dateFrom) + '">') +
      fld('ปีการศึกษา / ภาคเรียน', '<div style="display:flex;gap:6px"><input type="text" id="ecYear" value="' + esc(e.year || t.year || '') + '" maxlength="4" style="width:90px"><select id="ecSem"><option value="1"' + (String(t.semester) === '1' ? ' selected' : '') + '>ภาคเรียนที่ 1</option><option value="2"' + (String(t.semester) !== '1' ? ' selected' : '') + '>ภาคเรียนที่ 2</option></select></div>') +
      fld('กลุ่มบริหารงาน *', '<select id="ecDept"><option value="">— เลือก —</option>' + (cc.departments || []).map(function (d) { return '<option' + (d === cc.myDept ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select>', 'w2') +
      fld('ผู้ลงนาม', '<input type="text" id="ecSign" maxlength="120" value="' + esc(cc.signName || '') + '" placeholder="ชื่อ-สกุล">') +
      fld('ตำแหน่ง', '<input type="text" id="ecRole" maxlength="160" value="' + esc(cc.signRole || '') + '">') +
      fld('', '<label class="ev-sw"><input type="checkbox" id="ecImg" checked> <span>สร้างไฟล์ภาพเกียรติบัตรอัตโนมัติ (อัปเข้าคลังให้เลย)<br><small class="pj-mut">ไม่เลือก = จองเลขอย่างเดียว แล้วอัปไฟล์เองทีหลัง</small></span></label>', 'w2') +
      '</div><div id="ecPrev" class="ev-cprev"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-prev>' + ic('fa-eye') + ' ดูตัวอย่าง</button><span class="pj-sp" style="flex:1"></span><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-go>' + ic('fa-award') + ' ออกเกียรติบัตร</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var who = 'win', close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    function people() {
      var src = who === 'win' ? win : all, out = [];
      CUR.items.forEach(function (it) {
        src.filter(function (g) { return g.itemId === it.id; }).forEach(function (g) {
          var res = g.result && g.result !== 'เข้าร่วม' ? g.result : '';
          g.members.forEach(function (mm) { out.push({ it: it, g: g, res: res, name: mm.n, cls: g.roomName, code: mm.c || '' }); });
        });
      });
      return out;
    }
    function opts() { return { school: cc.school || '', event: e.title, date: m.querySelector('#ecDate').value, sign: m.querySelector('#ecSign').value.trim(), role: m.querySelector('#ecRole').value.trim(), color: e.color || '#2563eb' }; }
    m.addEventListener('click', async function (ev) {
      var t2 = ev.target, b;
      if (t2.closest('[data-x]') || t2 === m) return close();
      if ((b = t2.closest('[data-who]'))) { who = b.getAttribute('data-who'); m.querySelectorAll('[data-who]').forEach(function (x) { x.classList.toggle('on', x === b); }); return; }
      if (t2.closest('[data-prev]')) {
        var P = people(); if (!P.length) { showToast('ยังไม่มีผู้ได้รางวัล — บันทึกผลก่อน หรือเลือก "ทุกคนที่สมัคร"', true); return; }
        var cv = await drawCert(P[0], 'บนค. ' + (m.querySelector('#ecYear').value || '') + '/xxxx', opts());
        var box = m.querySelector('#ecPrev'); box.innerHTML = ''; cv.style.width = '100%'; cv.style.height = 'auto'; box.appendChild(cv); return;
      }
      if (!t2.closest('[data-go]')) return;
      var P2 = people(); if (!P2.length) { showToast('ยังไม่มีผู้ได้รางวัล — บันทึกผลก่อน หรือเลือก "ทุกคนที่สมัคร"', true); return; }
      var dept = m.querySelector('#ecDept').value; if (!dept) { showToast('กรุณาเลือกกลุ่มบริหารงาน', true); return; }
      var year = m.querySelector('#ecYear').value.trim(), sem = m.querySelector('#ecSem').value, mkImg = m.querySelector('#ecImg').checked, o = opts();
      if (!(await askConfirm('ออกเกียรติบัตร <b>' + P2.length + ' ใบ</b> (จองเลขที่ทันที — ลบแล้วเลขไม่นำกลับมาใช้)?', 'ออกเกียรติบัตร'))) return;
      // รายการแข่งขันละ 1 กลุ่มต่อผล (คนที่ได้ผลเดียวกันในรายการเดียวกันอยู่กลุ่มเดียวกัน)
      var gm = {}, groups = [], flat = [];
      P2.forEach(function (x) {
        var k = x.it.id + '|' + x.res;
        if (!gm[k]) { gm[k] = { competition: x.it.name, award: x.res ? '' : 'เข้าร่วมกิจกรรม', place: x.res, coaches: x.it.teachers || [], people: [], _p: [] }; groups.push(gm[k]); }
        gm[k].people.push({ name: x.name, cls: x.cls, code: x.code }); gm[k]._p.push(x);
      });
      groups.forEach(function (g) { g._p.forEach(function (x) { flat.push(x); }); });
      close();
      var r = await withProgress('กำลังออกเกียรติบัตร', async function (pr) {
        pr.setProgress(3, 'กำลังจองเลขที่เกียรติบัตร');
        var res = await apiCall('certCreate', { scope: 'internal', kind: 'student', academicYear: year, semester: sem, activity: e.title, certDate: o.date, certType: 'award', agency: cc.school || 'โรงเรียน', attendMode: 'onsite', department: dept, responsibleIds: [CUR.ev.ownerId].filter(Boolean),
          groups: groups.map(function (g) { return { competition: g.competition, award: g.award, place: g.place, coaches: g.coaches, people: g.people }; }) });
        await apiCall('evCertSet', { id: e.id, certId: res.certId });
        var fails = [];
        if (mkImg) {
          for (var i = 0; i < res.items.length; i++) {
            var x = flat[i], itm = res.items[i], s0 = 8 + i * 90 / res.items.length, seg = 90 / res.items.length;
            try {
              pr.setProgress(s0, (i + 1) + '/' + res.items.length + ': สร้างเกียรติบัตรของ ' + x.name);
              var cv2 = await drawCert(x, itm.certNo, o), blob = await new Promise(function (ok) { cv2.toBlob(ok, 'image/jpeg', 0.9); });
              var file = new File([blob], (itm.certNo + ' ' + x.name).replace(/[\\/:*?"<>|]/g, ' ') + '.jpg', { type: 'image/jpeg' });
              var fp = await apiCall('certItemFilePrepare', Object.assign({ certId: res.certId, itemId: itm.id, fileName: file.name, mimeType: 'image/jpeg', fileSize: file.size }, directUploadParams()));
              var u = await sendPreparedFileProgress(fp, file, pr, s0 + seg * 0.2, s0 + seg * 0.9, (i + 1) + '/' + res.items.length + ': อัปโหลดเกียรติบัตรของ ' + x.name, { mimeType: 'image/jpeg' });
              await apiCall('certItemFileFinalize', { certId: res.certId, itemId: itm.id, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, originalName: file.name, mimeType: 'image/jpeg', via: u.via, fallbackReason: u.fallbackReason || '' });
            } catch (err) { fails.push(x.name + ': ' + (err && err.message)); }
          }
        }
        return { fails: fails, n: res.items.length };
      }, { successLabel: 'ออกเกียรติบัตรแล้ว', upload: mkImg });
      if (r.ok) {
        if (r.data.fails.length) showToast('ออก ' + r.data.n + ' ใบ · อัปไฟล์ไม่สำเร็จ ' + r.data.fails.length + ' ใบ (อัปเองได้ที่คลังเกียรติบัตร)', true);
        CUR = await apiCall('evGet', { id: e.id }).catch(function () { return CUR; }); paintEv();
      }
    });
  }
  var _logoImg = null;
  async function certLogo() {
    if (_logoImg !== null) return _logoImg;
    _logoImg = false;
    try {
      var s = await getSiteSettings(), src = s.logoDataUrl || ''; if (!src) return false;
      var img = new Image(); img.crossOrigin = 'anonymous';
      await new Promise(function (ok, no) { img.onload = ok; img.onerror = no; img.src = src; });
      var t = document.createElement('canvas'); t.width = t.height = 8; t.getContext('2d').drawImage(img, 0, 0, 8, 8); t.toDataURL(); // ตรวจว่าไม่ติด CORS
      _logoImg = img;
    } catch (e) { _logoImg = false; }
    return _logoImg;
  }
  var TM = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  async function drawCert(x, no, o) {
    var W = 2339, H = 1654, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), F = '"Noto Sans Thai", "Sarabun", sans-serif', ec = o.color || '#2563eb';
    try { await Promise.all([document.fonts.load('700 80px "Noto Sans Thai"'), document.fonts.load('400 50px "Noto Sans Thai"')]); } catch (e) { /* ข้าม */ }
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
    g.strokeStyle = ec; g.lineWidth = 22; g.strokeRect(50, 50, W - 100, H - 100);
    g.strokeStyle = '#c9a227'; g.lineWidth = 5; g.strokeRect(92, 92, W - 184, H - 184);
    g.lineWidth = 2; g.strokeRect(108, 108, W - 216, H - 216);
    [[108, 108], [W - 108, 108], [108, H - 108], [W - 108, H - 108]].forEach(function (c) { g.fillStyle = ec; g.beginPath(); g.arc(c[0], c[1], 22, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c9a227'; g.beginPath(); g.arc(c[0], c[1], 10, 0, Math.PI * 2); g.fill(); });
    var logo = await certLogo(), y = 170;
    if (logo) { var lh = 230, lw = logo.width * lh / logo.height; g.drawImage(logo, (W - lw) / 2, y, lw, lh); y += lh + 20; } else y += 150;
    function txt(s, size, bold, col, yy, maxW) {
      var sz = size; g.font = (bold ? '700 ' : '400 ') + sz + 'px ' + F;
      while (g.measureText(s).width > (maxW || 1900) && sz > 24) { sz -= 2; g.font = (bold ? '700 ' : '400 ') + sz + 'px ' + F; }
      g.fillStyle = col || '#1e293b'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, W / 2, yy);
    }
    g.font = '400 34px ' + F; g.fillStyle = '#64748b'; g.textAlign = 'right'; g.fillText('เลขที่ ' + no, W - 150, 175);
    txt('เกียรติบัตร', 118, true, ec, y + 100);
    txt((o.school || 'โรงเรียน') + ' มอบเกียรติบัตรฉบับนี้ไว้เพื่อแสดงว่า', 50, false, '#334155', y + 200);
    txt(x.name, 96, true, '#0f172a', y + 340);
    g.strokeStyle = '#c9a227'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 520, y + 372); g.lineTo(W / 2 + 520, y + 372); g.stroke();
    var team = x.g && x.g.team ? ' (ทีม ' + x.g.team + ')' : '';
    txt(x.res ? 'ได้รับรางวัล' + x.res + team : 'ได้เข้าร่วม' + team, 60, true, x.res ? '#b45309' : '#334155', y + 470);
    txt((x.it.kind === 'none' ? 'กิจกรรม ' : 'การแข่งขัน ') + x.it.name, 52, false, '#334155', y + 560);
    txt('ในงาน ' + o.event, 52, false, '#334155', y + 640);
    var d = (o.date || '').split('-');
    txt(d.length === 3 ? 'ให้ไว้ ณ วันที่ ' + (+d[2]) + ' ' + TM[+d[1] - 1] + ' พ.ศ. ' + (+d[0] + 543) : '', 46, false, '#475569', y + 730);
    var sy = H - 300;
    g.strokeStyle = '#94a3b8'; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(W / 2 - 330, sy); g.lineTo(W / 2 + 330, sy); g.stroke(); g.setLineDash([]);
    if (o.sign) txt('( ' + o.sign + ' )', 44, false, '#1e293b', sy + 60, 1000);
    if (o.role) txt(o.role, 40, false, '#475569', sy + 115, 1200);
    return cv;
  }

  // ---------- ค่ายปรับปรุงพฤติกรรม: หน้าค่าย ----------
  function cmp() { return CUR.camp || { people: [], att: {} }; }
  function campKeys(c) { return c.mode === 'act' ? (c.slots || []).map(function (s) { return { k: 'a:' + s.id, l: (s.day ? thShort(s.day) + ' ' : '') + (s.t ? s.t + ' ' : '') + s.x }; }) : (c.days || []).map(function (d, i) { return { k: 'd:' + d, l: 'วันที่ ' + (i + 1) + ' · ' + thD(d, true) }; }); }
  function thShort(s) { var d = d8(s); return d ? d.getDate() + ' ' + MS[d.getMonth()] : ''; }
  function grpOf(id) { return ((CUR.ev.camp || {}).groups || []).filter(function (g) { return g.id === id; })[0] || null; }
  function grpChip(id) { var g = grpOf(id); return g ? '<span class="ev-gchip" style="--c:' + esc(g.c) + '">' + esc(g.n) + '</span>' : '<span class="pj-mut">—</span>'; }
  var STA = { p: ['มา', 'ok'], l: ['สาย', 'lt'], a: ['ขาด', 'ab'], e: ['ลา', 'lv'] };
  function paintCamp() {
    var e = CUR.ev, c = CUR.can, C = e.camp || {}, D = cmp(), keys = campKeys(C);
    if (!CT.k || !keys.some(function (x) { return x.k === CT.k; })) { var td = 'd:' + B.today; CT.k = keys.some(function (x) { return x.k === td; }) ? td : (keys[0] ? keys[0].k : ''); }
    var act = [];
    if (c.edit) act.push('<button type="button" class="btn btn-secondary btn-sm" data-ev-edit>' + ic('fa-pen') + ' แก้ไขค่าย</button>');
    if (c.submit) act.push(c.manage ? '<button type="button" class="btn btn-primary btn-sm" data-ev-pub>' + ic('fa-check') + ' เริ่มใช้ค่ายนี้</button>' : '<button type="button" class="btn btn-primary btn-sm" data-ev-submit>' + ic('fa-paper-plane') + ' ส่งขออนุมัติ</button>');
    if (c.manage && e.status === 'pending') act.push('<button type="button" class="btn btn-primary btn-sm" data-ev-dec="approve">' + ic('fa-check') + ' อนุมัติ</button><button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-dec="reject">' + ic('fa-rotate-left') + ' ส่งกลับแก้</button>');
    if (c.manage || (c.edit && e.status !== 'approved' && e.ownerId === session.id)) act.push('<button type="button" class="btn btn-ghost btn-sm pj-danger" data-ev-del>' + ic('fa-trash-can') + ' ลบ</button>');
    var TABS = [['ppl', 'fa-users', 'ผู้เข้าค่าย ' + D.people.length], ['att', 'fa-clipboard-check', 'เช็คชื่อ'], ['plan', 'fa-table-cells', 'ตารางฐาน'], ['res', 'fa-arrow-trend-up', 'คืนคะแนน'], ['letter', 'fa-envelope-open-text', 'หนังสือผู้ปกครอง']];
    if (!c.edit) TABS = TABS.filter(function (t) { return t[0] === 'att' || t[0] === 'plan'; });
    if (!TABS.some(function (t) { return t[0] === CT.tab; })) CT.tab = TABS[0][0];
    var head = '<div class="ev-back"><a href="#" class="btn btn-ghost btn-sm">' + ic('fa-arrow-left') + ' กลับ</a></div>' +
      '<div class="ev-hero" style="--ec:' + esc(e.color) + '"><div class="ev-hero-t"><small>ค่ายปรับปรุงพฤติกรรม' + (e.host ? ' · ' + esc(e.host) : '') + '</small><h2>' + esc(e.title) + '</h2>' + (e.sub ? '<p>' + esc(e.sub) + '</p>' : '') + '</div>' + (e.icon ? '<div class="ev-hero-e">' + esc(e.icon) + '</div>' : '') + '</div>' +
      '<div class="card ev-sum"><div class="ev-sum-r">' + stPill(e.status) + '<span>' + ic('fa-calendar') + ' ' + esc(thRange(e.dateFrom, e.dateTo)) + ' (' + (C.days || []).length + ' วัน)</span>' + (e.place ? '<span>' + ic('fa-location-dot') + ' ' + esc(e.place) + '</span>' : '') +
      '<span>' + ic('fa-clipboard-check') + ' เช็คชื่อ' + (C.mode === 'act' ? 'รายกิจกรรม' : 'รายวัน') + '</span><span>' + ic('fa-user') + ' ' + esc(e.owner) + '</span></div>' +
      (e.status === 'rejected' && e.note ? '<div class="pj-note big">' + ic('fa-rotate-left') + ' <b>ส่งกลับแก้:</b> ' + esc(e.note) + '</div>' : '') +
      (e.status === 'pending' ? '<div class="pj-hint big">' + ic('fa-hourglass-half') + ' รอผู้ดูแลกิจกรรมโรงเรียนอนุมัติ — ระหว่างนี้เพิ่มรายชื่อ / เช็คชื่อได้</div>' : '') +
      '<div class="ev-acts">' + act.join('') + '</div></div>' +
      '<div class="tabs ev-ctabs">' + TABS.map(function (t) { return '<button type="button" class="tab-btn' + (t[0] === CT.tab ? ' active' : '') + '" data-ct="' + t[0] + '">' + ic(t[1] + ' ui-icon') + ' ' + t[2] + '</button>'; }).join('') + '</div>';
    body.innerHTML = head + '<div id="ctBody">' + campTab() + '</div>';
  }
  function campTab() {
    var e = CUR.ev, C = e.camp || {}, D = cmp(), c = CUR.can;
    if (CT.tab === 'ppl') {
      var G = C.groups || [];
      return '<div class="card"><div class="ev-rh" style="margin-top:0;flex-wrap:wrap"><b>' + ic('fa-users') + ' ผู้เข้าค่าย ' + D.people.length + ' คน</b><span class="pj-sp" style="flex:1"></span>' +
        (D.care ? '<button type="button" class="btn btn-secondary btn-sm" data-cp-care>' + ic('fa-arrow-trend-down') + ' ดึงจาก Care Center (คะแนนต่ำ)</button>' : '') +
        '<button type="button" class="btn btn-secondary btn-sm" data-cp-add>' + ic('fa-user-plus') + ' เพิ่มรายชื่อ</button>' +
        (G.length && D.people.length ? '<button type="button" class="btn btn-ghost btn-sm" data-cp-auto>' + ic('fa-shuffle') + ' แบ่งกลุ่มอัตโนมัติ</button>' : '') + '</div>' +
        (!D.people.length ? '<div class="pj-mut ev-none">ยังไม่มีผู้เข้าค่าย — ' + (D.care ? 'กด "ดึงจาก Care Center" เพื่อเลือกนักเรียนที่คะแนนพฤติกรรมต่ำกว่าเกณฑ์ หรือ' : '') + ' เพิ่มรายชื่อเอง</div>' :
          '<div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>#</th><th>ห้อง</th><th>ชื่อ-สกุล</th><th>คะแนนตอนเข้า</th><th>กลุ่ม</th><th>คืนคะแนน</th><th></th></tr></thead><tbody>' +
          D.people.map(function (x, i) {
            return '<tr><td>' + (i + 1) + '</td><td class="nw">' + esc(x.roomName) + '</td><td>' + esc(x.name) + '</td><td>' + (x.score == null ? '<span class="pj-mut">—</span>' : '<b>' + x.score + '</b>') + '</td>' +
              '<td>' + (G.length ? '<select data-cp-grp="' + esc(x.id) + '"><option value="">—</option>' + G.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === x.grp ? ' selected' : '') + '>' + esc(g.n) + '</option>'; }).join('') + '</select>' : '<span class="pj-mut">ยังไม่ตั้งกลุ่ม</span>') + '</td>' +
              '<td class="nw">' + (x.restored ? '<span class="ev-res r0">+' + x.delta + '</span>' : '<span class="pj-mut">ยังไม่คืน</span>') + '</td>' +
              '<td>' + (x.restored ? '' : '<button type="button" class="icon-btn pj-danger" data-cp-rm="' + esc(x.id) + '" aria-label="เอาออก">' + ic('fa-xmark') + '</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div>') + '</div>';
    }
    if (CT.tab === 'att') {
      var keys = campKeys(C), cur = (D.att || {})[CT.k] || {}, G2 = C.groups || [];
      if (!keys.length) return '<div class="card pj-empty">' + ic('fa-clipboard') + '<p>' + (C.mode === 'act' ? 'ยังไม่มีกิจกรรมในกำหนดการ — แก้ไขค่ายเพื่อเพิ่ม' : 'ยังไม่มีวันค่าย') + '</p></div>';
      var cnt = { p: 0, l: 0, a: 0, e: 0 }; D.people.forEach(function (x) { if (cur[x.id]) cnt[cur[x.id]]++; });
      var groups = G2.length ? G2.concat([{ id: '', n: 'ไม่มีกลุ่ม', c: '#94a3b8' }]) : [{ id: null, n: '', c: '' }];
      return '<div class="card"><div class="ev-rh" style="margin-top:0;flex-wrap:wrap"><select id="ctKey">' + keys.map(function (k) { return '<option value="' + esc(k.k) + '"' + (k.k === CT.k ? ' selected' : '') + '>' + esc(k.l) + '</option>'; }).join('') + '</select><span class="pj-sp" style="flex:1"></span>' +
        '<span class="ev-attsum">มา ' + cnt.p + ' · สาย ' + cnt.l + ' · ขาด ' + cnt.a + ' · ลา ' + cnt.e + ' · ยังไม่เช็ค ' + (D.people.length - cnt.p - cnt.l - cnt.a - cnt.e) + '</span>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-att-all>' + ic('fa-check-double') + ' มาทุกคน (ที่ยังไม่เช็ค)</button></div>' +
        (!D.people.length ? '<div class="pj-mut ev-none">ยังไม่มีผู้เข้าค่าย</div>' : groups.map(function (g) {
          var L = D.people.filter(function (x) { return g.id === null || (x.grp || '') === g.id; }); if (!L.length) return '';
          return (g.n ? '<div class="ev-attg"><span class="ev-gchip" style="--c:' + esc(g.c) + '">' + esc(g.n) + '</span> <small class="pj-mut">' + L.length + ' คน</small></div>' : '') +
            L.map(function (x) { var v = cur[x.id] || ''; return '<div class="ev-attr"><span class="nm">' + esc(x.name) + ' <small>' + esc(x.roomName) + '</small></span><span class="ev-attb">' + ['p', 'l', 'a', 'e'].map(function (s) { return '<button type="button" class="' + STA[s][1] + (v === s ? ' on' : '') + '" data-att="' + esc(x.id) + '" data-v="' + s + '">' + STA[s][0] + '</button>'; }).join('') + '</span></div>'; }).join('');
        }).join('')) + '<p class="pj-mut" style="margin-top:10px;font-size:.86rem">' + ic('fa-circle-info') + ' แตะแล้วบันทึกทันที · แตะซ้ำที่ปุ่มเดิม = ล้าง · ครูประจำฐานและทีมงานค่ายเช็คชื่อได้</p></div>';
    }
    if (CT.tab === 'plan') {
      var S = C.slots || [], Bs = C.bases || [];
      if (!S.length) return '<div class="card pj-empty">' + ic('fa-table-cells') + '<p>ยังไม่มีกำหนดการ</p></div>';
      var byDay = {}; S.forEach(function (s) { (byDay[s.day || ''] = byDay[s.day || ''] || []).push(s); });
      return Object.keys(byDay).sort().map(function (d) {
        return '<div class="card"><h3 class="pj-h0">' + ic('fa-calendar-day') + ' ' + (d ? esc(thD(d, true)) : 'ทุกวัน') + '</h3><div class="pj-tw"><table class="pj-t ev-t ev-grid-t"><thead><tr><th>เวลา</th><th>กิจกรรม</th>' + Bs.map(function (b) { return '<th>' + esc(b.n) + (b.staff && b.staff.length ? '<br><small>' + b.staff.map(pName).filter(Boolean).map(esc).join(', ') + '</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
          byDay[d].map(function (s) { var row = (C.grid || {})[s.id] || {}; return '<tr><td class="nw"><b>' + esc(s.t) + '</b></td><td>' + esc(s.x) + '</td>' + Bs.map(function (b) { return '<td>' + (row[b.id] ? grpChip(row[b.id]) : '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
      }).join('');
    }
    if (CT.tab === 'res') {
      var rs = C.restore || {};
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-arrow-trend-up') + ' คืนคะแนนพฤติกรรม (Care Center)</h3>' +
        (!c.restore ? '<div class="pj-hint big">' + ic('fa-lock') + ' คืนคะแนนได้เฉพาะผู้สร้างค่ายและผู้ดูแลกิจกรรมโรงเรียน</div>' : !D.care ? '<div class="pj-note big">ยังไม่ได้เชื่อม BNK Care Center</div>' :
        '<div class="ev-grid"><div class="ev-f"><label class="ev-lb">วิธีคืนคะแนน</label><div class="ev-seg"><button type="button" class="' + (rs.mode !== 'add' ? 'on' : '') + '" data-rm="to">คืนถึงเกณฑ์</button><button type="button" class="' + (rs.mode === 'add' ? 'on' : '') + '" data-rm="add">เพิ่มคนละ</button></div></div>' +
        '<div class="ev-f"><label class="ev-lb" id="rsNL">' + (rs.mode === 'add' ? 'คะแนนที่เพิ่ม' : 'คืนถึงคะแนน <small>(0 = เกณฑ์ "พอใช้" ของ Care Center)</small>') + '</label><input type="number" id="rsN" min="0" max="500" value="' + (rs.n || 0) + '"></div></div>' +
        '<p class="pj-mut" style="font-size:.88rem">ผ่านค่าย = เข้าร่วม (มา/สาย) อย่างน้อย <b>' + (rs.minPct || 0) + '%</b> ของการเช็คชื่อ (ตั้งได้ที่ "แก้ไขค่าย") · คืนแล้วคืนซ้ำไม่ได้ · รายการใน Care Center ชื่อ "เข้าค่ายปรับปรุงพฤติกรรม"</p>' +
        '<button type="button" class="btn btn-secondary" data-rs-prev>' + ic('fa-eye') + ' ดูรายการที่จะคืน</button><div id="rsOut"></div>') + '</div>';
    }
    if (CT.tab === 'letter') {
      var L = C.letter || {};
      return '<div class="card"><h3 class="pj-h0">' + ic('fa-envelope-open-text') + ' หนังสือแจ้งผู้ปกครอง</h3><p class="pj-mut">แก้ข้อความได้ที่ "แก้ไขค่าย" › หนังสือผู้ปกครอง · พิมพ์ 1 หน้าต่อนักเรียน 1 คน</p>' +
        '<div class="ev-acts"><button type="button" class="btn btn-primary btn-sm" data-lt="names"' + (D.people.length ? '' : ' disabled') + '>' + ic('fa-print') + ' พิมพ์ใส่ชื่อ (' + D.people.length + ' ฉบับ)</button><button type="button" class="btn btn-secondary btn-sm" data-lt="blank">' + ic('fa-print') + ' พิมพ์แบบเว้นชื่อ (1 ฉบับ)</button></div>' +
        '<div class="ev-letter-prev">' + letterHtml(D.people[0] || null, true) + '</div></div>';
    }
    return '';
  }
  function letterHtml(x, prev) {
    var e = CUR.ev, C = e.camp || {}, L = C.letter || {}, cc = B.certCtx || {};
    var nm = x ? esc(x.name) : '<span class="dots">..................................................</span>', rm = x ? esc(x.roomName) : '<span class="dots">..........</span>';
    var sched = (C.slots || []).length ? '<table class="lt-t"><tr><th>วัน / เวลา</th><th>กิจกรรม</th></tr>' + C.slots.map(function (s) { return '<tr><td>' + (s.day ? esc(thShort(s.day)) + ' ' : '') + esc(s.t) + '</td><td>' + esc(s.x) + '</td></tr>'; }).join('') + '</table>' : '';
    return '<div class="lt-page"><div class="lt-h"><b>' + esc(cc.school || '') + '</b></div><div class="lt-title">เรื่อง ' + esc(L.title || 'ขอแจ้งให้นักเรียนเข้าร่วมค่ายปรับปรุงพฤติกรรม') + '</div><div class="lt-to">เรียน ผู้ปกครองของ ' + nm + ' ชั้น ' + rm + '</div>' +
      '<p class="lt-p">ด้วย' + esc(cc.school || 'โรงเรียน') + ' กำหนดจัด<b>' + esc(e.title) + '</b> ระหว่าง' + esc(thRange(e.dateFrom, e.dateTo)) + (e.place ? ' ณ ' + esc(e.place) : '') + ' เพื่อพัฒนาและปรับปรุงพฤติกรรมของนักเรียน ทางโรงเรียนจึงขอแจ้งให้นักเรียนในความปกครองของท่านเข้าร่วมกิจกรรมดังกล่าว</p>' +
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
      try { var r2 = await apiCall('evRoster', { room: rs.value }); nb.innerHTML = r2.names.map(function (n) { var h = have[rs.value + '|' + n]; return '<label class="ev-nm' + (h ? ' dis' : '') + '"><input type="checkbox" value="' + esc(n) + '"' + (h ? ' disabled' : '') + '> ' + esc(n) + (h ? ' <small>(อยู่ในค่ายแล้ว)</small>' : '') + '</label>'; }).join(''); } catch (e) { nb.innerHTML = err(e.message); }
    });
    m.addEventListener('click', async function (ev) {
      if (ev.target.closest('[data-x]') || ev.target === m) return close();
      if (!ev.target.closest('[data-ok]')) return;
      var add = Array.prototype.filter.call(nb.querySelectorAll('input:checked'), function () { return true; }).map(function (x) { return { room: rs.value, name: x.value }; });
      if (!add.length) { showToast('ยังไม่ได้เลือกนักเรียน', true); return; }
      var r3 = await withProgress('กำลังเพิ่ม', function () { return apiCall('evCampPeople', { id: CUR.ev.id, add: add }); }, { successLabel: 'เพิ่มแล้ว' });
      if (r3.ok) { CUR = r3.data; add.forEach(function (x) { have[x.room + '|' + x.name] = 1; }); rs.dispatchEvent(new Event('change')); paintCamp(); }
    });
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
    if (!CUR || CUR.ev.kind !== 'camp' || ED) return;
    // ค่าย
    if ((b = t.closest('[data-ct]'))) { CT.tab = b.getAttribute('data-ct'); paintCamp(); return; }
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
    if (t.id === 'ctKey') { CT.k = t.value; body.querySelector('#ctBody').innerHTML = campTab(); return; }
    if (t.hasAttribute('data-cp-grp')) {
      var set = {}; set[t.getAttribute('data-cp-grp')] = { grp: t.value };
      try { CUR = await apiCall('evCampPeople', { id: CUR.ev.id, set: set }); showToast('บันทึกกลุ่มแล้ว'); } catch (e) { showToast(e.message, true); }
    }
  });

  // ---------- ค่าย: ตัวแก้ไข ----------
  function campEdState() { var c = ED.ev.camp = ED.ev.camp || {}; c.slots = c.slots || []; c.bases = c.bases || []; c.groups = c.groups || []; c.grid = c.grid || {}; c.restore = c.restore || { mode: 'to', n: 0, minPct: 80 }; c.letter = c.letter || {}; return c; }
  function campDays() { var e = ED.ev, out = [], d = e.dateFrom; if (!d) return out; var end = e.dateTo || d; for (var i = 0; i < 14 && d <= end; i++) { out.push(d); var x = d8(d); x.setDate(x.getDate() + 1); d = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); } return out; }
  function rid() { return Math.random().toString(36).slice(2, 8); }
  function paintCampEditor() {
    var e = ED.ev, c = campEdState(), days = campDays(), rs = c.restore, L = c.letter;
    var dayOpt = function (v) { return '<option value="">ทุกวัน</option>' + days.map(function (d, i) { return '<option value="' + d + '"' + (d === v ? ' selected' : '') + '>วันที่ ' + (i + 1) + ' · ' + thShort(d) + '</option>'; }).join(''); };
    body.innerHTML = '<div class="ev-back"><button type="button" class="btn btn-ghost btn-sm" data-ed-cancel>' + ic('fa-arrow-left') + ' ยกเลิก</button></div>' +
      '<h2 class="ev-edh">' + ic('fa-campground') + ' ' + (ED.id ? 'แก้ไขค่าย' : 'สร้างค่ายปรับปรุงพฤติกรรม') + '</h2>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-circle-info') + ' ข้อมูลค่าย</h3><div class="ev-grid">' +
        fld('ชื่อค่าย *', inp('title', e.title, { max: 160, ph: 'เช่น ค่ายปรับปรุงพฤติกรรม ภาคเรียนที่ 2/2569' }), 'w2') +
        fld('วันที่เริ่ม *', inp('dateFrom', e.dateFrom, { t: 'date' })) + fld('วันที่สิ้นสุด <small>(ไม่เกิน 14 วัน)</small>', inp('dateTo', e.dateTo, { t: 'date' })) +
        fld('สถานที่', inp('place', e.place, { max: 200 })) + fld('ผู้จัด', inp('host', e.host, { max: 160, ph: 'เช่น กลุ่มบริหารงานกิจการนักเรียน' })) +
        fld('รายละเอียด', '<textarea data-e="info" rows="2" maxlength="4000">' + esc(e.info) + '</textarea>', 'w2') +
        fld('ทีมงานค่าย <small>(แก้ไขค่าย + เช็คชื่อได้)</small>', chipsPeople('st', e.staff, 10), 'w2') +
        fld('คะแนนพฤติกรรมที่ต้องเข้าค่าย <small>(ต่ำกว่า · ว่าง = เกณฑ์ "พอใช้" ของ Care Center)</small>', '<input type="number" data-cf="below" value="' + esc(c.below === undefined ? '' : c.below) + '">') +
        fld('การเช็คชื่อ', '<div class="ev-seg"><button type="button" class="' + (c.mode !== 'act' ? 'on' : '') + '" data-cmode="day">รายวัน</button><button type="button" class="' + (c.mode === 'act' ? 'on' : '') + '" data-cmode="act">รายกิจกรรม</button></div>') +
      '</div></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-people-group') + ' กลุ่ม <small>' + c.groups.length + '</small></h3>' +
        c.groups.map(function (g, i) { return '<div class="ev-sr"><input type="color" data-gc="' + i + '" value="' + esc(g.c || '#0d9488') + '" style="width:44px;height:38px;padding:2px"><input type="text" data-gn="' + i + '" value="' + esc(g.n) + '" maxlength="40" placeholder="ชื่อกลุ่ม เช่น กลุ่มสีแดง"><button type="button" class="icon-btn" data-g-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>'; }).join('') +
        '<button type="button" class="btn btn-ghost btn-sm" data-g-add>' + ic('fa-plus') + ' เพิ่มกลุ่ม</button></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-flag') + ' ฐานกิจกรรม <small>' + c.bases.length + '</small></h3>' +
        c.bases.map(function (b, i) { return '<div class="ev-base"><div class="ev-sr"><input type="text" data-bn="' + i + '" value="' + esc(b.n) + '" maxlength="80" placeholder="ชื่อฐาน เช่น ฐานวินัย"><button type="button" class="icon-btn" data-b-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></div>' + '<div class="ev-lb" style="font-weight:600;font-size:.84rem">ครูประจำฐาน (เช็คชื่อได้)</div>' + chipsPeople('b' + i, b.staff || [], 6) + '</div>'; }).join('') +
        '<button type="button" class="btn btn-ghost btn-sm" data-b-add>' + ic('fa-plus') + ' เพิ่มฐาน</button></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-clock') + ' กำหนดการ <small>' + c.slots.length + ' ช่วง' + (c.mode === 'act' ? ' · เช็คชื่อทุกช่วง' : '') + '</small></h3>' +
        (c.slots.length && c.bases.length && c.groups.length ? '<p class="pj-mut" style="font-size:.86rem">เลือกกลุ่มที่อยู่แต่ละฐานในแต่ละช่วงเวลา (หมุนฐาน)</p>' : '') +
        '<div class="pj-tw"><table class="pj-t ev-t ev-slot-t"><thead><tr><th>วัน</th><th>เวลา</th><th>กิจกรรม</th>' + c.bases.map(function (b) { return '<th>' + esc(b.n || 'ฐาน') + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
        c.slots.map(function (s, i) { var row = c.grid[s.id] || {}; return '<tr><td><select data-sd="' + i + '">' + dayOpt(s.day) + '</select></td><td><input type="text" data-stt="' + i + '" value="' + esc(s.t) + '" maxlength="20" placeholder="08:30" style="width:90px"></td><td><input type="text" data-sx="' + i + '" value="' + esc(s.x) + '" maxlength="120" placeholder="กิจกรรม" style="min-width:180px"></td>' +
          c.bases.map(function (b) { return '<td><select data-cell="' + esc(s.id) + '|' + esc(b.id) + '"><option value="">—</option>' + c.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (row[b.id] === g.id ? ' selected' : '') + '>' + esc(g.n) + '</option>'; }).join('') + '</select></td>'; }).join('') +
          '<td><button type="button" class="icon-btn" data-s-rm="' + i + '" aria-label="ลบ">' + ic('fa-xmark') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-s-add>' + ic('fa-plus') + ' เพิ่มช่วงเวลา</button>' + (c.bases.length && c.groups.length && c.slots.length ? ' <button type="button" class="btn btn-ghost btn-sm" data-s-rot>' + ic('fa-arrows-rotate') + ' หมุนฐานอัตโนมัติ</button>' : '') + '</div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-arrow-trend-up') + ' การคืนคะแนน</h3><div class="ev-grid">' +
        fld('วิธีเริ่มต้น', '<select data-cf="rmode"><option value="to"' + (rs.mode !== 'add' ? ' selected' : '') + '>คืนถึงเกณฑ์</option><option value="add"' + (rs.mode === 'add' ? ' selected' : '') + '>เพิ่มคนละ N คะแนน</option></select>') +
        fld('คะแนน <small>(คืนถึง = 0 ใช้เกณฑ์พอใช้)</small>', '<input type="number" data-cf="rn" min="0" max="500" value="' + (rs.n || 0) + '">') +
        fld('เกณฑ์ผ่านค่าย <small>(% เข้าร่วม)</small>', '<input type="number" data-cf="rpct" min="0" max="100" value="' + (rs.minPct || 0) + '">') + '</div></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-envelope-open-text') + ' หนังสือผู้ปกครอง</h3><div class="ev-grid">' +
        fld('เรื่อง', '<input type="text" data-cf="ltitle" maxlength="160" value="' + esc(L.title || '') + '">', 'w2') +
        fld('ข้อความเพิ่มเติม <small>(เช่น สิ่งที่ต้องเตรียม การแต่งกาย)</small>', '<textarea data-cf="lbody" rows="3" maxlength="3000">' + esc(L.body || '') + '</textarea>', 'w2') +
        fld('ผู้ลงนาม', '<input type="text" data-cf="lsign" maxlength="160" value="' + esc(L.sign || '') + '">') + fld('ตำแหน่ง', '<input type="text" data-cf="lrole" maxlength="160" value="' + esc(L.signRole || '') + '">') + '</div></div>' +
      '<div class="ev-savebar"><button type="button" class="btn btn-ghost" data-ed-cancel>ยกเลิก</button><button type="button" class="btn btn-primary" data-ed-save>' + ic('fa-floppy-disk') + ' บันทึก</button></div>';
  }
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
    if (!ED || ED.ev.kind !== 'camp') return;
    var t = ev.target, b, c = ED.ev.camp;
    var re = function () { paintCampEditor(); };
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
    if (!ED || ED.ev.kind !== 'camp') return;
    var t = ev.target; for (var i = 0; i < t.attributes.length; i++) { var mm = /^data-b(\d+)-add$/.exec(t.attributes[i].name); if (mm && t.value) { readEd(); var bs = ED.ev.camp.bases[+mm[1]]; bs.staff = (bs.staff || []).concat([t.value]); paintCampEditor(); return; } }
    if (t.matches('[data-e="dateFrom"], [data-e="dateTo"]')) { readEd(); paintCampEditor(); }
  });
  boot();
})();
