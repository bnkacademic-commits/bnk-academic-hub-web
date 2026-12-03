/* กิจกรรมโรงเรียน (2.43.0) — หน้า events.html
 * ครูสร้างงานกิจกรรม + กิจกรรมย่อย/การแข่งขัน + กำหนดการ + อัลบั้มรูป → ส่งขออนุมัติ → เผยแพร่หน้าสาธารณะ activity.html
 * รายชื่อผู้สมัคร: นักเรียนสมัครเอง (ป้าย "สมัครเอง") · ครูผู้รับผิดชอบเพิ่ม/ถอนชื่อ · ส่งออก Excel
 * ปิดระบบอยู่ = สร้างได้เฉพาะแอดมิน / ผู้ดูแลกิจกรรมโรงเรียน (ทดลอง) */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('events'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('evBody'), tabsEl = document.getElementById('evTabs'), offEl = document.getElementById('evOff'), topAct = document.getElementById('evTopAct');
  var B = null, st = { tab: '' }, CUR = null, ED = null, OPEN = {};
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
    topAct.innerHTML = R().create ? '<button type="button" class="btn btn-primary" data-ev-new>' + ic('fa-plus') + ' สร้างงานกิจกรรม</button>' : '';
    var T = tabs(); if (!st.tab || !T.some(function (t) { return t[0] === st.tab; })) st.tab = T[0] ? T[0][0] : '';
    route();
  }
  function tabs() {
    var r = R(), T = [['mine', 'fa-folder-open', 'งานของฉัน']];
    if (r.manage) T.push(['pending', 'fa-user-check', 'รออนุมัติ' + (B.pending.length ? ' <span class="pj-badge">' + B.pending.length + '</span>' : '')]);
    if (r.view) T.push(['all', 'fa-list', 'ทั้งหมด']);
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
    var L = st.tab === 'pending' ? B.pending : st.tab === 'all' ? B.all : B.mine;
    body.innerHTML = L.length ? '<div class="ev-list">' + L.map(card).join('') + '</div>' : '<div class="card pj-empty">' + ic('fa-calendar-days') + '<p>' + (st.tab === 'pending' ? 'ไม่มีงานที่รออนุมัติ' : 'ยังไม่มีงานกิจกรรม') + '</p>' + (st.tab === 'mine' && R().create ? '<div class="pj-mut">กด "สร้างงานกิจกรรม" เพื่อเริ่ม เช่น วันคริสต์มาส วันภาษาไทย กีฬาสี</div>' : '') + '</div>';
  }
  function card(e) {
    var role = e.role === 'owner' ? '' : e.role === 'staff' ? 'ทีมงาน' : e.role === 'teacher' ? 'ครูผู้รับผิดชอบ' : '';
    return '<a class="ev-card" href="#ev=' + esc(e.id) + '" style="--ec:' + esc(e.color || '#2563eb') + '"><div class="ev-ic">' + evIcon(e) + '</div><div class="t">' +
      '<h4>' + esc(e.title) + '</h4><div class="pj-meta"><span>' + ic('fa-calendar') + esc(thRange(e.dateFrom, e.dateTo)) + '</span>' + (e.place ? '<span>' + ic('fa-location-dot') + esc(e.place) + '</span>' : '') +
      '<span>' + ic('fa-layer-group') + e.items + ' รายการ</span><span>' + ic('fa-users') + e.regs + ' ผู้สมัคร</span>' + (st.tab !== 'mine' ? '<span>' + ic('fa-user') + esc(e.owner) + '</span>' : '') + (role ? '<span class="ev-role">' + role + '</span>' : '') + '</div>' +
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
  function paintEv() {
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
    body.innerHTML = head + '<div class="ev-sec-h"><h3>' + ic('fa-layer-group') + ' กิจกรรมย่อย / การแข่งขัน <small>' + its.length + ' รายการ</small></h3>' + (CUR.regs.length ? '<button type="button" class="btn btn-ghost btn-sm" data-ev-xls>' + ic('fa-file-excel') + ' ส่งออกรายชื่อ (Excel)</button>' : '') + '</div>' + itemsHtml +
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
        h += '<div class="ev-rh"><b>' + ic('fa-users') + ' รายชื่อผู้สมัคร</b><span class="pj-sp"></span>' + (cr ? '<button type="button" class="btn btn-secondary btn-sm" data-ev-add="' + esc(it.id) + '">' + ic('fa-user-plus') + ' เพิ่มชื่อ</button>' : '') + '</div>';
        if (!regs.length) h += '<div class="pj-mut ev-none">ยังไม่มีผู้สมัคร</div>';
        else h += '<div class="pj-tw"><table class="pj-t ev-t"><thead><tr><th>#</th><th>ห้อง</th><th>' + (it.kind === 'team' ? 'ทีม / สมาชิก' : 'ชื่อ-สกุล') + '</th>' + fl.map(function (f) { return '<th>' + esc(f.l) + '</th>'; }).join('') + '<th>ที่มา</th><th></th></tr></thead><tbody>' +
          regs.map(function (g, i) {
            return '<tr' + (g.out ? ' class="out"' : '') + '><td>' + (i + 1) + '</td><td class="nw">' + esc(g.roomName) + '</td><td>' + (g.team ? '<b>' + esc(g.team) + '</b><br>' : '') + g.members.map(function (m) { return esc(m.n); }).join('<br>') +
              (g.out ? '<div class="ev-outn">' + ic('fa-user-slash') + ' ถอนชื่อโดย ' + esc(g.outBy) + (g.outNote ? ' — ' + esc(g.outNote) : '') + '</div>' : '') + '</td>' +
              fl.map(function (f) { return '<td>' + esc((g.answers || {})[f.l] || '') + '</td>'; }).join('') +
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
  function blankEv() { return { id: '', ev: { title: '', sub: '', icon: '🎉', color: B.colors[6], dateFrom: B.today, dateTo: B.today, timeText: '', place: '', host: '', info: '', schedule: [], albumId: '', staff: [] }, items: [] }; }
  function startEdit(src) {
    if (src) ED = { id: src.ev.id, ev: JSON.parse(JSON.stringify(src.ev)), items: JSON.parse(JSON.stringify(src.items)) };
    else ED = blankEv();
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
  topAct.addEventListener('click', function (ev) { if (ev.target.closest('[data-ev-new]')) { if (location.hash) history.replaceState(null, '', location.pathname); startEdit(null); } });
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
  boot();
})();
