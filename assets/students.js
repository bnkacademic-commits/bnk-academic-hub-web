/* ข้อมูลนักเรียน (2.38.0) — หน้า students.html
 * ข้อมูลอยู่ที่เว็บเช็คชื่อ (Care Center / ชุมนุม / แนะแนว ใช้ชุดเดียวกัน) · แก้จากที่นี่ที่เดียว (เว็บเช็คชื่อดูได้อย่างเดียว)
 * แท็บ: รายชื่อ (รายห้อง) · นำเข้า (Excel / วางจาก Excel) · เลื่อนชั้น · ห้องและครูที่ปรึกษา
 * 2.40.2: ครูทุกคน / ผู้บริหาร ดูอย่างเดียว + พิมพ์รายชื่อ · นักศึกษาฝึกสอน = เฉพาะห้องที่สอน · แก้ไขได้เฉพาะผู้ดูแล (จัดการ)
 * ใช้ได้: ผู้ดูแลระบบสูงสุด + ผู้ดูแลข้อมูลนักเรียน (ตั้งค่าระบบ › จัดการผู้ดูแล) — จัดการ = แก้ได้ · ดูผล = ดูอย่างเดียว (D.role 'v') */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('students'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('stBody'), tabsEl = document.getElementById('stTabs'), barEl = document.getElementById('stBar');
  var D = null, st = { tab: /overview/.test(location.hash) ? 'ov' : 'list', year: '', term: '', room: '' }, ed = { rows: null, del: {}, dirty: false }, IMP = { rows: [], scope: 'rooms', missing: 'keep', pv: null }, PR = { from: '', to: '', m3: 'grad', pv: null }, RS = null;
  var STS = [['active', 'ปกติ'], ['hidden', 'ไม่ขึ้นหน้าเช็คชื่อ'], ['resigned', 'ย้ายออก']];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function err(m) { return '<div class="error-box">' + esc(m) + '</div>'; }
  function rn(r) { var m = /m(\d)_(\d+)/.exec(r || ''); return m ? 'ม.' + m[1] + '/' + m[2] : r; }
  function uid() { return 'n' + Math.random().toString(36).slice(2, 9); }
  function sel(attr, opts, v) { return '<select class="sb-in" ' + attr + '>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  // 2.39.0: ปิดแท็บ / รีเฟรช = BackNav ถามแทน (ข้ามเมื่อกด "ไปโดยไม่บันทึก" ในป็อปอัปของเว็บแล้ว)
  if (window.BackNav) BackNav.dirty(function () { return ed.dirty; }, 'รายชื่อที่แก้ยังไม่ได้บันทึก ออกจากหน้านี้เลยไหม?');

  async function load(year, term) {
    body.innerHTML = '<div class="loading">กำลังโหลดข้อมูลนักเรียน...</div>';
    try { D = await apiCall('stuGet', { year: year || '', term: term || '' }); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; tabsEl.innerHTML = ''; barEl.innerHTML = ''; return; }
    try { localStorage.removeItem('bnkah_stucnt'); } catch (e) { /* ข้าม */ }
    st.year = D.year; st.term = D.term; if (D.rooms.indexOf(st.room) === -1) st.room = D.rooms[0] || '';
    ed = { rows: null, del: {}, dirty: false }; RS = null; IMP.pv = null; PR.pv = null;
    show();
  }
  function paintBar() {
    var ys = D.years.map(function (y) { return [y.year, 'ปีการศึกษา ' + y.year + (y.status === 'archived' ? ' (จัดเก็บแล้ว)' : '') + (y.year === D.curYear ? ' · ปีปัจจุบัน' : '')]; });
    barEl.innerHTML = '<div class="card st-bar">' + ic('fa-id-card st-bic') + sel('id="stYear" aria-label="ปีการศึกษา"', ys, st.year) +
      '<span class="sb-chip gr">' + D.students.filter(function (x) { return x.status === 'active'; }).length + ' คน · ' + D.rooms.length + ' ห้อง</span>' +
      (D.hubStudents || D.role !== 'm' ? '' : '<span class="sb-chip wt">' + ic('fa-circle-info') + ' บันทึกจากที่นี่ครั้งแรกแล้ว เว็บเช็คชื่อจะแก้ส่วนนี้ไม่ได้ (แก้ที่นี่ที่เดียว)</span>') +
      (D.localEdit ? '<span class="sb-chip wt">' + ic('fa-triangle-exclamation') + ' เว็บเช็คชื่อเปิดแก้ชั่วคราวอยู่</span>' : '') +
      (D.role === 'v' || D.role === 'i' ? '<span class="sb-chip">' + ic('fa-eye') + ' ดูอย่างเดียว' + (D.role === 'i' ? ' · ห้องที่สอน' : '') + '</span>' : '') +
      '<span class="sb-sp"></span>' + (D.role === 'm' && (D.yearsAll || []).length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-st-hide>' + ic('fa-eye-slash') + ' ซ่อนปีการศึกษา' + ((D.hiddenYears || []).length ? ' (' + D.hiddenYears.length + ')' : '') + '</button>' : '') + (D.backup && D.isSuper ? '<button type="button" class="btn btn-ghost btn-sm" data-st-restore title="' + esc(D.backup.why) + '">' + ic('fa-rotate-left') + ' ย้อนกลับการแก้ล่าสุด</button>' : '') + '</div>';
  }
  function show() {
    paintBar();
    var T = [['ov', 'fa-chart-column', 'ภาพรวม'], ['list', 'fa-users', 'รายชื่อ'], ['import', 'fa-file-import', 'นำเข้า'], ['promote', 'fa-arrow-up-wide-short', 'เลื่อนชั้น'], ['rooms', 'fa-door-open', 'ห้องและครูที่ปรึกษา']];
    if (D.role === 'v') { T = T.filter(function (x) { return x[0] === 'list' || x[0] === 'ov'; }); if (st.tab !== 'ov') st.tab = 'list'; } // 2.38.0: ดูอย่างเดียว · 2.40.4: ไม่แสดงแท็บห้องและครูที่ปรึกษา (เฉพาะผู้ดูแล)
    if (D.role === 'i') { T = T.filter(function (x) { return x[0] === 'list' || x[0] === 'ov'; }); if (st.tab !== 'ov') st.tab = 'list'; } // 2.40.2: นักศึกษาฝึกสอน = รายชื่อห้องที่สอน
    tabsEl.innerHTML = T.map(function (x) { return '<button type="button" class="tab-btn' + (x[0] === st.tab ? ' active' : '') + '" data-st-tab="' + x[0] + '" role="tab">' + ic(x[1] + ' ui-icon') + ' ' + x[2] + '</button>'; }).join('');
    ({ ov: showOv, list: showList, import: showImport, promote: showPromote, rooms: showRooms })[st.tab]();
    roLock();
  }
  // ดูอย่างเดียว: ปิดช่องแก้ทั้งหมด (ยกเว้นเลือกห้อง / ภาคเรียน) · ซ่อนปุ่มบันทึก / เพิ่ม / ลบ — เซิร์ฟเวอร์ปฏิเสธการบันทึกอยู่แล้ว
  function roLock() {
    if (!D || (D.role !== 'v' && D.role !== 'i')) return;
    body.querySelectorAll('input, select, textarea').forEach(function (x) { if (!/^(stRoom|rsTerm|stTerm|stQ)$/.test(x.id || '')) x.disabled = true; });
    body.querySelectorAll('[data-st-save], [data-st-add], [data-st-del], [data-st-renum], [data-rs-adv], [data-rs-rc], [data-rs-th]').forEach(function (b) { b.remove(); });
  }

  // ---------- ภาพรวม: จำนวนนักเรียน แยกชาย-หญิง / ระดับชั้น / ห้อง ----------
  var OV = { on: { active: 1 }, open: {} };
  function showOv() {
    var cnt = {}; STS.forEach(function (s) { cnt[s[0]] = 0; });
    var by = {}, T = { m: 0, f: 0, u: 0 }, un = [];
    var RR = D.rooms.slice(); D.students.forEach(function (x) { if (x.roomId && RR.indexOf(x.roomId) === -1 && OV.on[cnt[x.status] == null ? 'active' : x.status]) RR.push(x.roomId); }); /* ห้องที่ไม่ได้ตั้งไว้แต่มีนักเรียน — ไม่ให้ยอดหาย */
    RR.forEach(function (r) { by[r] = { m: 0, f: 0, u: 0 }; });
    D.students.forEach(function (x) { var s = cnt[x.status] == null ? 'active' : x.status; cnt[s]++; if (!OV.on[s] || !by[x.roomId]) return; var k = sex(x.name) || 'u'; by[x.roomId][k]++; T[k]++; if (k === 'u') un.push(x); });
    var f = function (n) { return Number(n).toLocaleString('en-US'); }, sum = function (o) { return o.m + o.f + o.u; }, all = sum(T), pc = function (n) { return all ? Math.round(n * 1000 / all) / 10 + '%' : ''; }, hu = T.u > 0;
    var G = {}; RR.forEach(function (r) { var g = (/m(\d)_/.exec(r) || [])[1] || '?'; (G[g] = G[g] || []).push(r); });
    var cells = function (o) { return '<td class="n ov-m">' + f(o.m) + '</td><td class="n ov-f">' + f(o.f) + '</td>' + (hu ? '<td class="n ov-u">' + (o.u ? f(o.u) : '–') + '</td>' : '') + '<td class="n ov-s">' + f(sum(o)) + '</td><td class="ovr-bar"><span title="ชาย ' + o.m + ' หญิง ' + o.f + '"><i style="width:' + (sum(o) ? o.m * 100 / sum(o) : 0) + '%"></i><b style="width:' + (sum(o) ? o.f * 100 / sum(o) : 0) + '%"></b></span></td>'; };
    var gs = Object.keys(G).sort(), allOpen = gs.every(function (g) { return OV.open[g]; });
    var rows = gs.map(function (g) {
      var t = { m: 0, f: 0, u: 0 }; G[g].forEach(function (r) { ['m', 'f', 'u'].forEach(function (k) { t[k] += by[r][k]; }); });
      return '<tr class="ov-g"><td><button type="button" data-ov-g="' + g + '" aria-expanded="' + !!OV.open[g] + '">' + ic(OV.open[g] ? 'fa-chevron-down' : 'fa-chevron-right') + ' ม.' + g + '<small>' + G[g].length + ' ห้อง</small></button></td>' + cells(t) + '</tr>' +
        (OV.open[g] ? G[g].map(function (r) { return '<tr class="ov-r"><td><button type="button" data-ov-r="' + r + '" title="ดูรายชื่อห้องนี้">' + rn(r) + '</button></td>' + cells(by[r]) + '</tr>'; }).join('') : '');
    }).join('');
    var tile = function (c, i, l, n, s) { return '<div class="ov-k ' + c + '"><span>' + ic(i) + '</span><div><small>' + l + '</small><b>' + f(n) + '</b>' + (s ? '<em>' + s + '</em>' : '') + '</div></div>'; };
    body.innerHTML = '<div class="card"><div class="ov-top"><span class="ov-lb">นับสถานะ</span>' + STS.map(function (s) { var on = !!OV.on[s[0]]; return '<button type="button" class="ov-chip' + (on ? ' on' : '') + '" data-ov-s="' + s[0] + '" aria-pressed="' + on + '">' + ic(on ? 'fa-check' : 'fa-plus') + ' ' + s[1] + ' <b>' + f(cnt[s[0]]) + '</b></button>'; }).join('') + '<button type="button" class="btn btn-secondary btn-sm ov-out" data-ov-out>' + ic('fa-file-export') + ' ส่งออก</button></div>' +
      '<div class="ov-ks">' + tile('a', 'fa-users', 'ทั้งหมด', all, 'คน') + tile('m', 'fa-mars', 'ชาย', T.m, pc(T.m)) + tile('f', 'fa-venus', 'หญิง', T.f, pc(T.f)) + tile('r', 'fa-door-open', 'ห้องเรียน', RR.length, 'ห้อง') + '</div>' +
      (hu ? '<div class="st-warn">' + ic('fa-triangle-exclamation') + ' ไม่ระบุเพศ ' + un.length + ' คน เพราะชื่อไม่มีคำนำหน้า: ' + un.slice(0, 5).map(function (x) { return '<button type="button" class="ov-un" data-ov-un="' + esc(x.id) + '">' + esc(x.name) + ' (' + rn(x.roomId) + ')</button>'; }).join(' ') + (un.length > 5 ? ' และอีก ' + (un.length - 5) + ' คน' : '') + '</div>' : '') +
      '<div class="ov-th"><h3>' + ic('fa-layer-group ui-icon') + ' แยกชั้น / ห้อง</h3><button type="button" class="btn btn-ghost btn-sm" data-ov-all>' + ic(allOpen ? 'fa-angles-up' : 'fa-angles-down') + (allOpen ? ' ย่อทั้งหมด' : ' ขยายทุกห้อง') + '</button></div>' +
      '<div class="ov-tw"><table class="ov-tb"><thead><tr><th>ระดับชั้น</th><th class="n">ชาย</th><th class="n">หญิง</th>' + (hu ? '<th class="n">ไม่ระบุ</th>' : '') + '<th class="n">รวม</th><th class="ovr-bar">สัดส่วนชาย / หญิง</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td>รวมทั้งหมด</td>' + cells(T) + '</tr></tfoot></table></div></div>';
  }
  body.addEventListener('click', function (e) {
    if (st.tab !== 'ov') return; var b;
    if (e.target.closest('[data-ov-out]')) { var xr = D.rooms.slice(); D.students.forEach(function (x) { if (x.roomId && xr.indexOf(x.roomId) === -1) xr.push(x.roomId); }); /* ยอดต้องตรงกับหน้าภาพรวม */ openStuExport(Object.assign({}, D, { rooms: xr, rooms0: D.rooms }), OV.on, STS, sex, rn); return; }
    if ((b = e.target.closest('[data-ov-s]'))) { var k = b.getAttribute('data-ov-s'); if (OV.on[k]) delete OV.on[k]; else OV.on[k] = 1; if (!Object.keys(OV.on).length) OV.on.active = 1; showOv(); }
    else if ((b = e.target.closest('[data-ov-g]'))) { var g = b.getAttribute('data-ov-g'); OV.open[g] = !OV.open[g]; showOv(); }
    else if ((b = e.target.closest('[data-ov-r]'))) { st.room = b.getAttribute('data-ov-r'); st.q = ''; st.tab = 'list'; show(); }
    else if ((b = e.target.closest('[data-ov-un]'))) { var ux = D.students.filter(function (x) { return x.id === b.getAttribute('data-ov-un'); })[0]; if (ux) { st.room = ux.roomId; st.q = ux.name; st.tab = 'list'; show(); } }
    else if (e.target.closest('[data-ov-all]')) { var c = !!body.querySelector('[data-ov-g][aria-expanded="false"]'); body.querySelectorAll('[data-ov-g]').forEach(function (z) { OV.open[z.getAttribute('data-ov-g')] = c; }); showOv(); }
  });

  // ---------- รายชื่อ (รายห้อง) ----------
  function roomRows() { if (!ed.rows) ed.rows = D.students.map(function (x) { return Object.assign({}, x); }); return ed.rows; }
  function showList() {
    if (!D.rooms.length) { body.innerHTML = '<div class="card">' + err(D.role === 'i' ? 'ยังไม่พบห้องที่คุณหรือครูพี่เลี้ยงสอนในตารางเว็บเช็คชื่อ' : (D.role === 'v' ? 'ผู้ดูแลยังไม่ได้ตั้งจำนวนห้องของปีการศึกษานี้' : 'ยังไม่ได้ตั้งจำนวนห้อง — ไปที่แท็บ "ห้องและครูที่ปรึกษา"')) + '</div>'; return; }
    // 2.40.1: ค้นหาจากชื่อ / เลขประจำตัว (ทุกห้อง) — ไม่พิมพ์ = รายห้องเหมือนเดิม
    var q = String(st.q || '').replace(/\s+/g, '').toLowerCase(), rk = function (r) { var m = /m(\d)_(\d+)/.exec(r || ''); return m ? +m[1] * 100 + +m[2] : 0; };
    var all = roomRows(), L = all.filter(function (x) { return !ed.del[x.id] && (q ? (String(x.name || '') + String(x.code || '')).replace(/\s+/g, '').toLowerCase().indexOf(q) !== -1 : x.roomId === st.room); }).sort(function (a, b) { return (q ? rk(a.roomId) - rk(b.roomId) : 0) || hk(a) - hk(b) || (+a.number || 999) - (+b.number || 999) || a.name.localeCompare(b.name, 'th'); });
    // 2.40.5: "ไม่ขึ้นหน้าเช็คชื่อ" (แขวนลอย) ไม่นับเลขซ้ำ + อยู่ท้ายรายชื่อ · ปุ่ม ↑ ↓ สลับเลขที่กับคนติดกัน
    var nums = {}, dupN = {}; L.forEach(function (x) { if (x.status === 'resigned' || x.status === 'hidden' || !x.number) return; if (nums[x.number]) dupN[x.number] = 1; nums[x.number] = 1; });
    var roomOpts = D.rooms.map(function (r) { var n = all.filter(function (x) { return x.roomId === r && !ed.del[x.id] && x.status === 'active'; }).length; return [r, rn(r) + ' (' + n + ')']; });
    var h = '<div class="card"><div class="sb-bar"><h3 style="margin:0">' + ic('fa-users ui-icon') + ' รายชื่อนักเรียน</h3>' + sel('id="stRoom" aria-label="ห้อง"', roomOpts, st.room) + '<input type="search" id="stQ" class="sb-in st-q" placeholder="ค้นหาชื่อ / เลขประจำตัว (ทุกห้อง)" value="' + esc(st.q || '') + '" aria-label="ค้นหานักเรียน" />' + (q ? '<span class="sb-chip gr">พบ ' + L.length + ' คน</span>' : '') +
      '<span class="sb-sp"></span><button type="button" class="btn btn-primary btn-sm" data-st-print>' + ic('fa-print') + ' พิมพ์รายชื่อ</button><button type="button" class="btn btn-ghost btn-sm" data-st-renum>' + ic('fa-arrow-down-1-9') + ' เรียงเลขที่ใหม่</button><button type="button" class="btn btn-secondary btn-sm" data-st-add>' + ic('fa-user-plus') + ' เพิ่มนักเรียน</button>' +
      '<button type="button" class="btn btn-success btn-sm" data-st-save' + (ed.dirty ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' บันทึก</button></div>' +
      (D.role !== 'm' ? '<div class="st-ro">' + ic('fa-eye') + ' ดูอย่างเดียว — แก้ไขได้เฉพาะผู้ดูแลข้อมูลนักเรียน' + (!q && (D.advisors || {})[st.room] && D.advisors[st.room].filter(Boolean).length ? ' · ครูที่ปรึกษา ' + esc(D.advisors[st.room].filter(Boolean).join(' · ')) : '') + '</div>' : '') +
      (Object.keys(dupN).length ? '<div class="st-warn">' + ic('fa-triangle-exclamation') + ' เลขที่ซ้ำ: ' + Object.keys(dupN).join(', ') + ' — ใช้ปุ่ม ↑ ↓ หรือ "เรียงเลขที่ใหม่" ได้ (ประวัติการเช็คชื่อผูกกับตัวนักเรียน ไม่ใช่เลขที่ เปลี่ยนเลขที่แล้วข้อมูลเดิมไม่หาย)</div>' : '') +
      '<div class="sb-tw"><table class="sb-tb st-tb"><thead><tr>' + (q ? '<th>ห้อง</th>' : '') + '<th class="c">เลขที่</th><th>เลขประจำตัว</th><th>ชื่อ-สกุล</th><th>สถานะ</th><th>ย้ายห้อง</th><th></th></tr></thead><tbody>' +
      L.map(function (x) {
        return '<tr data-sid="' + esc(x.id) + '" class="' + (x.status === 'resigned' ? 'st-off' : x.status === 'hidden' ? 'st-hid' : '') + (x._d ? ' st-dirty' : '') + '">' + (q ? '<td><b>' + esc(rn(x.roomId)) + '</b></td>' : '') + '<td class="c"><span class="st-nw">' + (!q && D.role === 'm' && x.status !== 'resigned' && x.status !== 'hidden' ? '<span class="st-mv"><button type="button" data-st-mv="-1" aria-label="เลื่อนขึ้น" title="เลื่อนขึ้น">' + ic('fa-chevron-up') + '</button><button type="button" data-st-mv="1" aria-label="เลื่อนลง" title="เลื่อนลง">' + ic('fa-chevron-down') + '</button></span>' : '') + '<input class="sb-num st-no' + (dupN[x.number] && x.status !== 'resigned' && x.status !== 'hidden' ? ' bad' : '') + '" data-sf="number" value="' + esc(x.number) + '" inputmode="numeric" maxlength="3" /></span></td>' +
          '<td><input class="sb-in st-code" data-sf="code" value="' + esc(x.code) + '" maxlength="20" inputmode="numeric" /></td><td><input class="sb-in st-nm" data-sf="name" value="' + esc(x.name) + '" maxlength="120" /></td>' +
          '<td>' + sel('data-sf="status"', STS, x.status) + '</td><td>' + sel('data-sf="roomId"', D.rooms.map(function (r) { return [r, rn(r)]; }), x.roomId) + '</td>' +
          '<td><button type="button" class="btn btn-ghost btn-sm st-del" data-st-del="' + esc(x.id) + '" title="ลบ">' + ic('fa-trash-can') + '</button></td></tr>';
      }).join('') + (L.length ? '' : '<tr><td colspan="7" class="cb-mut">' + (q ? 'ไม่พบนักเรียนที่ชื่อ / เลขประจำตัวตรงกับ "' + esc(st.q) + '"' : 'ยังไม่มีนักเรียนในห้องนี้ — เพิ่มทีละคน หรือนำเข้าจาก Excel') + '</td></tr>') + '</tbody></table></div>' +
      '<p class="cb-mut sb-leg"><span class="st-legc" style="--c:#22c55e"><i></i><b>ปกติ</b></span><span class="st-legc" style="--c:#f59e0b"><i></i><b>ไม่ขึ้นหน้าเช็คชื่อ</b></span><span class="st-legc" style="--c:#ef4444"><i></i><b>ย้ายออก</b></span><br>ไม่ขึ้นหน้าเช็คชื่อ = ยังอยู่ในรายชื่อ · อยู่ท้ายตาราง · ไม่นับเลขที่ซ้ำ · ย้ายออก = ไม่นับในห้อง · ชื่อยังอยู่ในประวัติเว็บเช็คชื่อ — นักเรียนที่ออกแล้วแนะนำให้ตั้ง "ย้ายออก" แทนการลบ (ลบ = ชื่อหายจากประวัติการเช็คชื่อ) · ย้ายห้องแล้วกดบันทึก = ไปอยู่ห้องใหม่</p></div>';
    body.innerHTML = h;
  }
  function hk(x) { return x.status === 'hidden' ? 1 : x.status === 'resigned' ? 2 : 0; }
  // 2.40.5: ↑ ↓ สลับเลขที่กับคนติดกัน (เฉพาะสถานะปกติ) · เลขซ้ำ/ว่าง = เรียงทั้งห้องตามลำดับใหม่ · ยังไม่บันทึกจนกดบันทึก
  function moveRow(id, dir) {
    var A = roomRows().filter(function (x) { return x.roomId === st.room && !ed.del[x.id] && x.status !== 'resigned' && x.status !== 'hidden'; }).sort(function (a, b) { return (+a.number || 999) - (+b.number || 999) || a.name.localeCompare(b.name, 'th'); });
    var i = -1; A.forEach(function (x, k) { if (x.id === id) i = k; }); var j = i + dir; if (i < 0 || j < 0 || j >= A.length) return;
    var a = A[i], b = A[j];
    if (a.number && b.number && a.number !== b.number) { var t = a.number; a.number = b.number; b.number = t; a._d = b._d = true; }
    else { A[i] = b; A[j] = a; A.forEach(function (x, k) { if (x.number !== String(k + 1)) { x.number = String(k + 1); x._d = true; } }); }
    markDirty(); showList();
    var tr = body.querySelector('tr[data-sid="' + id + '"]'); if (tr) { tr.classList.add('st-moved'); var bt = tr.querySelector('[data-st-mv="' + dir + '"]'); if (bt && !bt.disabled) bt.focus(); }
  }
  function markDirty() { ed.dirty = true; var b = body.querySelector('[data-st-save]'); if (b) b.disabled = false; }
  async function saveList() {
    var all = roomRows(), up = all.filter(function (x) { return x._d && !ed.del[x.id]; }).map(function (x) { return { id: x._new ? '' : x.id, roomId: x.roomId, number: x.number, code: x.code, name: x.name, status: x.status }; });
    var del = Object.keys(ed.del).filter(function (id) { return !all.some(function (x) { return x.id === id && x._new; }); });
    if (up.some(function (x) { return !String(x.name).trim(); })) { showToast('มีนักเรียนที่ยังไม่มีชื่อ', true); return; }
    var r = await withProgress('กำลังบันทึกที่เว็บเช็คชื่อ', function () { return apiCall('stuSave', { year: st.year, upsert: up, del: del }); }, { successLabel: 'บันทึกแล้ว' });
    if (r.ok) { D.students = r.data.students || []; D.hubStudents = true; try { localStorage.removeItem('bnkah_stucnt'); } catch (e) { /* ข้าม */ } ed = { rows: null, del: {}, dirty: false }; show(); }
  }

  // ---------- 2.40.2: พิมพ์รายชื่อนักเรียน (ตัวอย่างก่อนพิมพ์ · พิมพ์ / PDF · ห้องละ 1 หน้า A4) ----------
  var PO = { scope: 'room', cols: 0, heads: [], title: '', code: true, adv: true, plan: true, out: false, font: 'm', orient: 'p', pg: 0 };
  try { Object.assign(PO, JSON.parse(localStorage.getItem('stPrint') || '{}')); PO.pg = 0; } catch (e) { /* ข้าม */ }
  function poKeep() { try { var o = Object.assign({}, PO, { pg: 0 }); delete o.stamp; delete o.per; delete o.room; delete o.grade; localStorage.setItem('stPrint', JSON.stringify(o)); } catch (e) { /* ข้าม */ } } // 2.40.3: เวลาพิมพ์ / จำนวนหน้าต่อห้อง / ห้องที่เลือก ไม่จำ (กลับเป็นค่าเริ่มต้นทุกครั้ง)
  var SP_CSS = '.sp-page{background:#fff;color:#0f172a;box-sizing:border-box;overflow:hidden;font-family:"Sarabun","TH Sarabun New","Noto Sans Thai",sans-serif;position:relative}' +
    '.sp-page.p{width:794px;height:1123px;padding:42px 46px}.sp-page.l{width:1123px;height:794px;padding:34px 42px}' +
    '.sp-in{transform-origin:top left}.sp-page h1{font-size:1.35em;margin:0;text-align:center;font-weight:800}.sp-sub{text-align:center;font-size:.95em;color:#334155;margin:3px 0 12px}' +
    '.sp-page table{width:100%;border-collapse:collapse;table-layout:fixed}.sp-page th,.sp-page td{border:1px solid #64748b;padding:.28em .4em;line-height:1.25;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '.sp-page th{background:#e2e8f0;font-weight:800;text-align:center;font-size:.92em;white-space:normal;word-break:break-word;text-overflow:clip;line-height:1.15}.sp-page td.c{text-align:center}.sp-page tr.out td{color:#94a3b8;text-decoration:line-through}' +
    '.sp-page .sp-ft{display:flex;justify-content:space-between;margin-top:8px;font-size:.85em;color:#475569}' +
    '.sp-page.fs{font-size:13px}.sp-page.fm{font-size:15px}.sp-page.fl{font-size:17.5px}';
  (function () { if (document.getElementById('spCss')) return; var x = document.createElement('style'); x.id = 'spCss'; x.textContent = SP_CSS; document.head.appendChild(x); })();
  function poRooms() { return PO.scope === 'all' ? D.rooms.slice() : PO.scope === 'grade' ? D.rooms.filter(function (r) { return r.indexOf('m' + PO.grade + '_') === 0; }) : [PO.room || st.room]; }
  function poPages() { var o = []; poRooms().forEach(function (r) { pagesOf(r).forEach(function (h, i, a) { o.push({ r: r, i: i, n: a.length, h: h }); }); }); return o; }
  function sex(n) { n = String(n || '').trim(); return /^(ด\.?\s*ช\.|ด\.ช|เด็กชาย|นาย|สามเณร)/.test(n) ? 'm' : /^(ด\.?\s*ญ\.|ด\.ญ|เด็กหญิง|นางสาว|น\.?\s*ส\.|นาง)/.test(n) ? 'f' : ''; } // 2.54.12: รับ "ด. ช." ด้วย (ให้ตรงกับ Worker stuCount)
  function pagesOf(r) {
    var L = roomRows().filter(function (x) { return x.roomId === r && !ed.del[x.id] && (PO.out || x.status !== 'resigned'); }).sort(function (a, b) { return (+a.number || 999) - (+b.number || 999) || a.name.localeCompare(b.name, 'th'); });
    var m = /m(\d)_(\d+)/.exec(r) || [], adv = ((D.advisors || {})[r] || []).filter(Boolean), pl = (D.roomPlan || {})[r], act = L.filter(function (x) { return x.status !== 'resigned'; });
    var nM = act.filter(function (x) { return sex(x.name) === 'm'; }).length, nF = act.filter(function (x) { return sex(x.name) === 'f'; }).length;
    var nc = Math.max(0, Math.min(20, +PO.cols || 0)), wN = 7, wC = PO.code ? 16 : 0, wName = nc ? Math.max(26, 100 - wN - wC - nc * (PO.orient === 'l' ? 4.2 : 4.6)) : 100 - wN - wC, wE = nc ? (100 - wN - wC - wName) / nc : 0;
    var per = Math.max(1, Math.min(3, +PO.per || 1)), sz = Math.max(1, Math.ceil(L.length / per)), parts = []; for (var q = 0; q < per; q++) { var ch = L.slice(q * sz, (q + 1) * sz); if (ch.length || !q) parts.push(ch); }
    return parts.map(function (LL, pi) { return pageOne(r, LL, pi, parts.length, m, adv, pl, act, nM, nF, nc, wN, wC, wName, wE); });
  }
  function pageOne(r, L, pi, pn, m, adv, pl, act, nM, nF, nc, wN, wC, wName, wE) {
    var fz = ({ s: 13, m: 15, l: 17.5 })[PO.font] || 15, kz = pn > 1 ? Math.min(1.5, Math.max(1, (pn === 2 ? 1.3 : 1.5))) : 1; /* 2.40.3: แบ่ง 2–3 หน้า = ตัวหนังสือใหญ่ขึ้น (ย่อเองถ้ายังล้น) */
    var h = '<div class="sp-page ' + (PO.orient === 'l' ? 'l' : 'p') + '" style="font-size:' + (fz * kz).toFixed(1) + 'px"><div class="sp-in"><h1>' + esc(PO.title || 'รายชื่อนักเรียน') + ' ชั้นมัธยมศึกษาปีที่ ' + (m[1] || '') + '/' + (m[2] || '') + (PO.plan && pl ? ' · แผนการเรียน ' + esc(pl) : '') + '</h1>' +
      '<div class="sp-sub">ภาคเรียนที่ ' + esc(D.term || '-') + ' ปีการศึกษา ' + esc(D.year) + ' · โรงเรียนบุ่งคล้านคร' + (PO.adv && adv.length ? ' · ครูที่ปรึกษา ' + esc(adv.join(' · ')) : '') + (pn > 1 ? ' · หน้า ' + (pi + 1) + '/' + pn : '') + '</div>' +
      '<table><colgroup><col style="width:' + wN + '%">' + (PO.code ? '<col style="width:' + wC + '%">' : '') + '<col style="width:' + wName + '%">' + Array(nc + 1).join('<col style="width:' + wE + '%">') + '</colgroup><thead><tr><th>ที่</th>' + (PO.code ? '<th style="white-space:nowrap;font-size:.82em">เลขประจำตัว</th>' : '') + '<th>ชื่อ - สกุล</th>' +
      (function () { var o = ''; for (var i = 0; i < nc; i++) o += '<th>' + esc((PO.heads || [])[i] || '') + '</th>'; return o; })() + '</tr></thead><tbody>' +
      L.map(function (x) { var o = '<tr' + (x.status === 'resigned' ? ' class="out"' : '') + '><td class="c">' + esc(x.number || '') + '</td>' + (PO.code ? '<td class="c">' + esc(x.code) + '</td>' : '') + '<td>' + esc(x.name) + '</td>'; for (var k = 0; k < nc; k++) o += '<td></td>'; return o + '</tr>'; }).join('') +
      (L.length ? '' : '<tr><td colspan="' + (2 + (PO.code ? 1 : 0) + nc) + '" class="c">ยังไม่มีนักเรียน</td></tr>') + '</tbody></table>' +
      '<div class="sp-ft"><span>' + (pi === pn - 1 ? (nM || nF ? 'ชาย ' + nM + ' · หญิง ' + nF + ' · ' : '') + 'รวม ' + act.length + ' คน' : 'ต่อหน้าถัดไป') + '</span><span>' + (PO.stamp ? 'พิมพ์เมื่อ ' + esc(formatDateThai(todayYmd())) + ' · BNKAcademicHub' : '') + '</span></div></div></div>';
    return h;
  }
  function fitPages(root) { // ย่อทั้งห้องให้อยู่ใน 1 หน้า
    Array.prototype.forEach.call(root.querySelectorAll('.sp-page'), function (pg) {
      var inn = pg.querySelector('.sp-in'); inn.style.transform = ''; inn.style.width = '';
      var cs = (pg.ownerDocument.defaultView || window).getComputedStyle(pg), H = pg.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var sc = Math.min(1, H / inn.scrollHeight); if (sc < 1) { inn.style.width = (100 / sc) + '%'; inn.style.transform = 'scale(' + sc + ')'; }
    });
  }
  function openPrint() {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    var R = function () { return poRooms(); };
    var opt = function (name, v, label) { return '<label class="tt-ck"><input type="radio" name="' + name + '" value="' + v + '"' + (String(PO[name]) === String(v) ? ' checked' : '') + ' /> ' + label + '</label>'; };
    PO.stamp = false; PO.per = 1; PO.room = st.room; PO.grade = st.room.charAt(1); PO.pg = 0;
    var GS = D.rooms.map(function (r) { return r.charAt(1); }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var paintOpts = function () {
      return '<div class="sp-opt"><b>ห้อง</b><div class="sp-row">' + opt('scope', 'room', 'ห้อง') + '<select class="sb-in sp-sel" data-po="room">' + D.rooms.map(function (r) { return '<option value="' + r + '"' + (r === PO.room ? ' selected' : '') + '>' + rn(r) + '</option>'; }).join('') + '</select></div>' +
        '<div class="sp-row">' + opt('scope', 'grade', 'ทั้งระดับ') + '<select class="sb-in sp-sel" data-po="grade">' + GS.map(function (x) { return '<option value="' + x + '"' + (x === String(PO.grade) ? ' selected' : '') + '>ม.' + x + ' (' + D.rooms.filter(function (r) { return r.charAt(1) === x; }).length + ' ห้อง)</option>'; }).join('') + '</select></div>' + opt('scope', 'all', (D.role === 'i' ? 'ทุกห้องที่สอน' : 'ทุกห้อง') + ' (' + D.rooms.length + ' ห้อง)') +
        '<b>หัวเรื่อง</b><input class="sb-in" data-po="title" maxlength="60" placeholder="รายชื่อนักเรียน" value="' + esc(PO.title) + '" />' +
        '<b>ช่องว่าง (ใบเช็ค / กรอกคะแนน)</b><div class="sp-row"><input type="number" class="sb-num" data-po="cols" min="0" max="20" value="' + (+PO.cols || 0) + '" /> ช่อง <small class="cb-mut">0 = รายชื่ออย่างเดียว</small></div>' +
        (+PO.cols ? '<div class="sp-heads">' + (function () { var o = ''; for (var i = 0; i < +PO.cols; i++) o += '<input class="sb-in" data-head="' + i + '" maxlength="16" placeholder="ช่อง ' + (i + 1) + '" value="' + esc((PO.heads || [])[i] || '') + '" />'; return o; })() + '</div><small class="cb-mut">หัวช่องปล่อยว่างได้ (เขียนเองบนกระดาษ)</small>' : '') +
        '<b>แสดง</b><label class="tt-ck"><input type="checkbox" data-pc="code"' + (PO.code ? ' checked' : '') + ' /> เลขประจำตัว</label><label class="tt-ck"><input type="checkbox" data-pc="adv"' + (PO.adv ? ' checked' : '') + ' /> ครูที่ปรึกษา</label><label class="tt-ck"><input type="checkbox" data-pc="plan"' + (PO.plan ? ' checked' : '') + ' /> แผนการเรียน</label><label class="tt-ck"><input type="checkbox" data-pc="out"' + (PO.out ? ' checked' : '') + ' /> นักเรียนที่ย้ายออก (ขีดฆ่า)</label>' +
        '<b>ขนาดตัวอักษร</b><div class="sp-row">' + opt('font', 's', 'เล็ก') + opt('font', 'm', 'กลาง') + opt('font', 'l', 'ใหญ่') + '</div>' +
        '<b>กระดาษ A4</b><div class="sp-row">' + opt('orient', 'p', 'แนวตั้ง') + opt('orient', 'l', 'แนวนอน') + '</div>' +
        '<b>จำนวนหน้าต่อห้อง</b><div class="sp-row">' + opt('per', '1', '1 หน้า') + opt('per', '2', '2 หน้า') + opt('per', '3', '3 หน้า') + '</div><small class="cb-mut">ตัวหนังสือเล็กไป = แบ่งเป็น 2–3 หน้า (ตัวใหญ่ขึ้น)</small>' +
        '<label class="tt-ck" style="margin-top:8px"><input type="checkbox" data-pc="stamp"' + (PO.stamp ? ' checked' : '') + ' /> แสดงวันที่พิมพ์ (มุมขวาล่าง)</label></div>';
    };
    var paintPv = function () {
      var RR = poPages(); if (PO.pg >= RR.length) PO.pg = 0;
      var pv = m.querySelector('.sp-pv'); if (!pv) return;
      pv.innerHTML = '<div class="sp-nav">' + (RR.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-pg="-1"' + (PO.pg ? '' : ' disabled') + '>' + ic('fa-angle-left') + '</button><span>หน้า ' + (PO.pg + 1) + ' / ' + RR.length + ' · ' + rn(RR[PO.pg].r) + (RR[PO.pg].n > 1 ? ' (' + (RR[PO.pg].i + 1) + '/' + RR[PO.pg].n + ')' : '') + '</span><button type="button" class="btn btn-ghost btn-sm" data-pg="1"' + (PO.pg < RR.length - 1 ? '' : ' disabled') + '>' + ic('fa-angle-right') + '</button>' : '<span>' + rn(RR[0].r) + ' · 1 หน้า</span>') + '</div><div class="sp-sheet"><div class="sp-scale">' + RR[PO.pg].h + '</div></div>';
      var sh = pv.querySelector('.sp-sheet'), sc = pv.querySelector('.sp-scale'), pg = pv.querySelector('.sp-page');
      fitPages(pv); var k = Math.min(1, (sh.clientWidth - 2) / pg.offsetWidth); sc.style.transform = 'scale(' + k + ')'; sh.style.height = Math.ceil(pg.offsetHeight * k) + 'px';
      var nb = m.querySelector('[data-sp-n]'); if (nb) nb.textContent = RR.length + ' หน้า';
    };
    m.innerHTML = '<div class="modal-box modal-box-wide sp-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-print') + ' พิมพ์รายชื่อนักเรียน <small class="cb-mut" data-sp-n></small></h3><div class="sp-grid"><div class="sp-left">' + paintOpts() + '</div><div class="sp-pv"></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ปิด</button><button type="button" class="btn btn-secondary" data-sp-pdf>' + ic('fa-file-pdf') + ' PDF</button><button type="button" class="btn btn-success" data-sp-print>' + ic('fa-print') + ' พิมพ์</button></div></div>';
    document.body.appendChild(m); showModalEl(m); setTimeout(paintPv, 30);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    var rerender = function (opts) { if (opts) { var l = m.querySelector('.sp-left'), y = l.scrollTop; l.innerHTML = paintOpts(); l.scrollTop = y; } poKeep(); paintPv(); };
    m.addEventListener('input', function (e) {
      var t = e.target, v;
      if ((v = t.getAttribute('data-head')) !== null) { PO.heads = (PO.heads || []).slice(); PO.heads[+v] = t.value; rerender(false); return; }
      if (t.getAttribute('data-po') === 'title') { PO.title = t.value; rerender(false); }
    });
    m.addEventListener('change', function (e) {
      var t = e.target, v;
      if (t.type === 'radio') { PO[t.name] = t.value; PO.pg = 0; rerender(false); return; }
      if (t.getAttribute('data-po') === 'room') { PO.room = t.value; PO.scope = 'room'; PO.pg = 0; rerender(true); return; }
      if (t.getAttribute('data-po') === 'grade') { PO.grade = t.value; PO.scope = 'grade'; PO.pg = 0; rerender(true); return; }
      if ((v = t.getAttribute('data-pc'))) { PO[v] = t.checked; rerender(false); return; }
      if (t.getAttribute('data-po') === 'cols') { PO.cols = Math.max(0, Math.min(20, +t.value || 0)); if (PO.cols > 8 && PO.orient === 'p') PO.orient = 'l'; rerender(true); }
    });
    m.addEventListener('click', async function (e) {
      var b;
      if (e.target.closest('[data-x]')) { close(); return; }
      if ((b = e.target.closest('[data-pg]'))) { PO.pg += +b.getAttribute('data-pg'); paintPv(); return; }
      var pr = e.target.closest('[data-sp-print]'), pd = e.target.closest('[data-sp-pdf]'); if (!pr && !pd) return;
      var btn = pr || pd; btn.disabled = true;
      try { await printOut(pd ? 'pdf' : 'print'); } catch (x) { showToast((pd ? 'สร้าง PDF' : 'พิมพ์') + 'ไม่สำเร็จ: ' + x.message, true); } finally { btn.disabled = false; }
    });
    window.addEventListener('resize', function rs() { if (!document.body.contains(m)) { window.removeEventListener('resize', rs); return; } paintPv(); });
  }
  async function printOut(kind) {
    var RR = poPages(), land = PO.orient === 'l';
    var styles = Array.prototype.map.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) { return '<link rel="stylesheet" href="' + l.href + '">'; }).join('');
    var html = '<!doctype html><html lang="th" data-theme="light"><head><meta charset="utf-8"><title>' + esc(PO.title || 'รายชื่อนักเรียน') + '</title>' + styles + '<style>' + SP_CSS + '@page{size:A4 ' + (land ? 'landscape' : 'portrait') + ';margin:0}html,body{margin:0;background:#fff}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.sp-page{page-break-after:always;break-after:page}.sp-page:last-child{page-break-after:auto;break-after:auto}</style></head><body>' + RR.map(function (x) { return x.h; }).join('') + '</body></html>';
    var fr = document.createElement('iframe'); fr.setAttribute('aria-hidden', 'true');
    fr.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + (land ? 1160 : 830) + 'px;height:1200px;border:0;';
    document.body.appendChild(fr);
    var w = fr.contentWindow, d = w.document; d.open(); d.write(html); d.close();
    await new Promise(function (res) { var go = function () { (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(function () { setTimeout(res, 200); }); }; if (d.readyState === 'complete') go(); else w.addEventListener('load', go); });
    fitPages(d);
    if (kind === 'print') { w.focus(); w.print(); setTimeout(function () { fr.remove(); }, 60000); return; }
    try {
      showToast('กำลังสร้าง PDF ' + RR.length + ' หน้า...');
      await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
      var pdf = new window.jspdf.jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true }), W = land ? 297 : 210, H = land ? 210 : 297;
      var pages = d.querySelectorAll('.sp-page');
      for (var i = 0; i < pages.length; i++) { var cv = await html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', logging: false }); if (i) pdf.addPage('a4', land ? 'landscape' : 'portrait'); pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, W, H); }
      var nm = (PO.title || 'รายชื่อนักเรียน') + '-' + (PO.scope === 'room' ? rn(RR[0].r).replace('/', '-') : PO.scope === 'grade' ? 'ม.' + RR[0].r.charAt(1) : 'ทุกห้อง') + '-' + D.term + '-' + D.year + '.pdf';
      downloadBlob(pdf.output('blob'), nm.replace(/[\\/:*?"<>|\s]+/g, '-')); showToast('ดาวน์โหลด PDF แล้ว (' + RR.length + ' หน้า)');
    } finally { fr.remove(); }
  }

  // ---------- นำเข้า (Excel / วาง) ----------
  // อ่าน .xlsx เอง (zip + XML) — ไม่ต้องโหลดไลบรารีภายนอก (CSP ของเว็บ)
  async function readXlsx(file) {
    var buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer), td = new TextDecoder();
    var e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('ไฟล์ไม่ใช่ Excel (.xlsx)');
    var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), files = {};
    for (var i = 0; i < n; i++) { var fl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true); files[td.decode(buf.subarray(p + 46, p + 46 + fl))] = { m: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), lo: dv.getUint32(p + 42, true) }; p += 46 + fl + xl + cl; }
    async function get(name) {
      var f = files[name]; if (!f) return null;
      var s0 = f.lo + 30 + dv.getUint16(f.lo + 26, true) + dv.getUint16(f.lo + 28, true), data = buf.subarray(s0, s0 + f.cs);
      if (f.m === 0) return td.decode(data);
      if (typeof DecompressionStream === 'undefined') throw new Error('เบราว์เซอร์นี้อ่าน Excel ไม่ได้ — ใช้วิธีคัดลอกจาก Excel แล้ววางแทน');
      return td.decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    var X = function (t) { return new DOMParser().parseFromString(t, 'application/xml'); };
    var ss = [], sx = await get('xl/sharedStrings.xml');
    if (sx) Array.prototype.forEach.call(X(sx).getElementsByTagName('si'), function (si) { ss.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); });
    var sheet = Object.keys(files).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort(function (a, b) { return parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, '')); })[0];
    if (!sheet) throw new Error('ไม่พบแผ่นงานในไฟล์');
    var out = [];
    Array.prototype.forEach.call(X(await get(sheet)).getElementsByTagName('row'), function (row) {
      var r = [];
      Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
        var ref = c.getAttribute('r') || '', col = 0, m = /^([A-Z]+)/.exec(ref); if (m) for (var k = 0; k < m[1].length; k++) col = col * 26 + (m[1].charCodeAt(k) - 64); col = col ? col - 1 : r.length;
        var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
        if (t === 's') val = ss[+(v && v.textContent)] || ''; else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join(''); else val = v ? v.textContent : '';
        r[col] = String(val).trim();
      });
      out.push(r.map(function (x) { return x == null ? '' : x; }));
    });
    return out;
  }
  // หาคอลัมน์จากหัวตาราง: ห้อง (ม.1/2 · 1/2) · เลขที่ · เลขประจำตัว · ชื่อ (หรือ คำนำหน้า + ชื่อ + นามสกุล)
  function parseRows(grid, defRoom) {
    grid = grid.filter(function (r) { return r.some(function (x) { return String(x || '').trim(); }); });
    var hi = grid.findIndex(function (r) { return r.some(function (x) { return /ชื่อ/.test(x || ''); }); }); if (hi === -1) throw new Error('ไม่พบหัวตาราง (ต้องมีคอลัมน์ "ชื่อ")');
    var H = grid[hi].map(function (x) { return String(x || '').replace(/\s+/g, ''); }), col = function (re) { return H.findIndex(function (x) { return re.test(x); }); };
    var cR = col(/^(ห้อง|ชั้น|ระดับชั้น|ชั้น\/ห้อง|ห้องเรียน)/), cN = col(/^(เลขที่|ที่)$/), cC = col(/(เลขประจำตัว|รหัสนักเรียน|รหัส)/), cT = col(/^คำนำหน้า/), cF = col(/^(ชื่อ-สกุล|ชื่อ-นามสกุล|ชื่อสกุล|ชื่อ)$/), cL = col(/^(นามสกุล|สกุล)$/);
    if (cF === -1) cF = col(/ชื่อ/);
    var rows = [];
    grid.slice(hi + 1).forEach(function (r) {
      var name = [cT !== -1 ? r[cT] : '', r[cF] || '', cL !== -1 && cL !== cF ? r[cL] : ''].join(cT !== -1 ? '' : ' ').replace(/\s+/g, ' ').trim();
      if (cT !== -1) name = (String(r[cT] || '') + String(r[cF] || '') + (cL !== -1 && cL !== cF ? ' ' + (r[cL] || '') : '')).replace(/\s+/g, ' ').trim();
      if (!name) return;
      var room = defRoom;
      if (cR !== -1) { var m = /(\d)\s*\/\s*(\d{1,2})/.exec(String(r[cR] || '')); room = m ? 'm' + m[1] + '_' + (+m[2]) : ''; }
      rows.push({ roomId: room, number: cN !== -1 ? String(r[cN] || '').replace(/\D/g, '') : '', code: cC !== -1 ? String(r[cC] || '').replace(/\D/g, '') : '', name: name });
    });
    return { rows: rows, hasRoom: cR !== -1 };
  }
  function showImport() {
    var h = '<div class="sb-2col"><div class="card"><h3 style="margin-top:0">' + ic('fa-file-import ui-icon') + ' นำเข้ารายชื่อ · ปีการศึกษา ' + esc(st.year) + '</h3>' +
      '<p class="cb-mut" style="margin-top:-4px">ไฟล์ Excel (.xlsx) หรือคัดลอกจาก Excel มาวาง — ต้องมีหัวตาราง: <b>ห้อง</b> (เช่น ม.1/2) · <b>เลขที่</b> · <b>เลขประจำตัว</b> · <b>ชื่อ-สกุล</b> (หรือ คำนำหน้า / ชื่อ / นามสกุล แยกคอลัมน์) · ไม่มีคอลัมน์ห้อง = ใช้ห้องที่เลือก</p>' +
      '<div class="tm-row" style="margin-bottom:8px"><label>ห้อง (ถ้าไฟล์ไม่มีคอลัมน์ห้อง) ' + sel('id="impRoom"', D.rooms.map(function (r) { return [r, rn(r)]; }), st.room) + '</label></div>' +
      '<div class="tm-row" style="margin-bottom:8px"><input type="file" id="impFile" accept=".xlsx" class="sb-in" /><button type="button" class="btn btn-ghost btn-sm" data-imp-tpl>' + ic('fa-download') + ' แบบฟอร์ม Excel</button></div>' +
      '<textarea id="impPaste" class="sb-in st-paste" rows="6" placeholder="หรือคัดลอกตารางจาก Excel (รวมแถวหัวตาราง) แล้ววางที่นี่"></textarea>' +
      '<div class="tm-row" style="margin-top:10px"><label>เทียบกับ ' + sel('id="impScope"', [['rooms', 'เฉพาะห้องที่อยู่ในไฟล์'], ['all', 'ทุกห้อง']], IMP.scope) + '</label>' +
      '<label>นักเรียนเดิมที่ไม่มีในไฟล์ ' + sel('id="impMiss"', [['keep', 'คงไว้เหมือนเดิม'], ['resigned', 'ตั้งเป็น ย้ายออก'], ['hidden', 'ตั้งเป็น ไม่ขึ้นหน้าเช็คชื่อ']], IMP.missing) + '</label></div>' +
      '<div class="tm-row" style="margin-top:12px"><button type="button" class="btn btn-primary btn-sm" data-imp-check>' + ic('fa-magnifying-glass') + ' ตรวจสอบก่อนนำเข้า</button>' + (IMP.rows.length ? '<span class="cb-mut">อ่านได้ ' + IMP.rows.length + ' คน</span>' : '') + '</div>' +
      '<p class="cb-mut" style="font-size:.84rem;margin-bottom:0">จับคู่จากเลขประจำตัวก่อน → ไม่มีเลข = เทียบชื่อ (ไม่สนคำนำหน้า / ช่องว่าง) · ไม่พบ = เพิ่มใหม่ · ดูสรุปก่อนบันทึกทุกครั้ง · เว็บเช็คชื่อสำรองรายชื่อก่อนนำเข้าให้</p></div>' +
      '<div class="card" id="impPv">' + (IMP.pv ? impPvHtml(IMP.pv) : '<h3 style="margin-top:0">' + ic('fa-list-check ui-icon') + ' สรุปก่อนนำเข้า</h3><p class="cb-mut">เลือกไฟล์หรือวางรายชื่อ แล้วกด "ตรวจสอบก่อนนำเข้า"</p>') + '</div></div>';
    body.innerHTML = h;
  }
  function impPvHtml(pv) {
    var li = function (x, k) { return '<li>' + esc(x.name) + ' <small>' + (k === 'move' ? esc(rn(x.from)) + ' → ' + esc(rn(x.to)) : k === 'missing' ? esc(rn(x.from)) : esc(rn(x.to))) + (x.number ? ' · เลขที่ ' + esc(x.number) : '') + '</small></li>'; };
    var sec = function (k, cls, t, n) { var a = (pv.lists || {})[k] || []; if (!n) return ''; return '<div class="tt-pv ' + cls + '"><div class="tt-pvh">' + t + ' ' + n + '</div><ul>' + a.slice(0, 15).map(function (x) { return li(x, k); }).join('') + (n > 15 ? '<li class="cb-mut">และอีก ' + (n - 15) + ' คน</li>' : '') + '</ul></div>'; };
    return '<h3 style="margin-top:0">' + ic('fa-list-check ui-icon') + ' สรุปก่อนนำเข้า</h3><div class="tt-pvn"><span>เพิ่มใหม่ ' + pv.add + '</span><span>ย้ายห้อง ' + pv.move + '</span><span>แก้ข้อมูล ' + pv.update + '</span><span>เหมือนเดิม ' + pv.same + '</span><span>ไม่มีในไฟล์ ' + pv.missing + '</span></div>' +
      sec('add', 'ad', 'เพิ่มใหม่', pv.add) + sec('move', 'mv', 'ย้ายห้อง', pv.move) + sec('update', 'tc', 'แก้เลขที่ / ชื่อ / เลขประจำตัว', pv.update) + sec('missing', 'en', 'นักเรียนเดิมที่ไม่มีในไฟล์ (' + ({ keep: 'คงไว้', resigned: '→ ย้ายออก', hidden: '→ ไม่ขึ้นหน้าเช็คชื่อ' })[pv.missingAction] + ')', pv.missing) +
      '<button type="button" class="btn btn-success" data-imp-go' + (pv.add + pv.move + pv.update + (pv.missingAction !== 'keep' ? pv.missing : 0) ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' นำเข้า</button>';
  }
  async function impRead() {
    var f = document.getElementById('impFile').files[0], txt = document.getElementById('impPaste').value, grid;
    if (f) grid = await readXlsx(f);
    else if (txt.trim()) grid = txt.split(/\r?\n/).map(function (l) { return l.split('\t'); });
    else throw new Error('เลือกไฟล์ หรือวางรายชื่อก่อน');
    var r = parseRows(grid, document.getElementById('impRoom').value);
    if (!r.rows.length) throw new Error('ไม่พบรายชื่อนักเรียน');
    var bad = r.rows.filter(function (x) { return !x.roomId; }); if (bad.length) throw new Error('อ่านห้องไม่ได้ ' + bad.length + ' แถว (เช่น ' + bad[0].name + ') — ใส่ห้องแบบ ม.1/2');
    return r.rows;
  }
  function impTemplate() {
    var rows = []; D.students.filter(function (x) { return x.roomId === st.room && x.status !== 'resigned'; }).sort(function (a, b) { return (+a.number || 0) - (+b.number || 0); }).forEach(function (x) { rows.push([rn(x.roomId), x.number, x.code, x.name]); });
    if (!rows.length) rows.push([rn(st.room), '1', '12345', 'เด็กชายตัวอย่าง นามสกุล']);
    downloadBlob(buildXlsx('รายชื่อ', ['ห้อง', 'เลขที่', 'เลขประจำตัว', 'ชื่อ-สกุล'], rows, [10, 8, 14, 34], 'รายชื่อนักเรียน ปีการศึกษา ' + st.year), 'students-' + st.year + '.xlsx');
  }

  // ---------- เลื่อนชั้น ----------
  function showPromote() {
    var ys = D.years.filter(function (y) { return y.status !== 'archived'; }).map(function (y) { return [y.year, y.year]; });
    if (!PR.from) PR.from = st.year; if (!PR.to) PR.to = String(+PR.from + 1);
    var h = '<div class="sb-2col"><div class="card"><h3 style="margin-top:0">' + ic('fa-arrow-up-wide-short ui-icon') + ' เลื่อนชั้นเมื่อขึ้นปีการศึกษาใหม่</h3>' +
      '<p class="cb-mut" style="margin-top:-4px">สร้างรายชื่อของปีใหม่จากปีเดิม (ปีเดิมไม่เปลี่ยน — ประวัติการเช็คชื่อยังอยู่) · ม.1 → ม.2 · ม.2 → ม.3 · ม.4 → ม.5 · ม.5 → ม.6 ห้องเลขเดิม · ม.6 จบ · ไม่รวมนักเรียนที่ย้ายออก</p>' +
      '<div class="tm-row"><label>จากปี ' + sel('id="prFrom"', ys, PR.from) + '</label><label>ไปปี <input id="prTo" class="sb-num" style="width:90px" maxlength="4" value="' + esc(PR.to) + '" /></label></div>' +
      '<div class="st-m3"><b>ม.3</b>' + sel('id="prM3"', [['grad', 'จบ ม.3 (ไม่เลื่อน — นำเข้า ม.4 ใหม่ทีหลัง)'], ['m4', 'เรียนต่อ ม.4 ที่นี่ ห้องเลขเดียวกัน (จัดห้องใหม่ภายหลังได้)']], PR.m3) + '</div>' +
      '<div class="tm-row" style="margin-top:12px"><button type="button" class="btn btn-primary btn-sm" data-pr-check>' + ic('fa-magnifying-glass') + ' ตรวจสอบ</button></div>' +
      '<p class="cb-mut" style="font-size:.84rem;margin-bottom:0">หลังเลื่อนชั้น: นำเข้า ม.1 (และ ม.4 ใหม่ / ม.4 ที่จัดห้องใหม่) ที่แท็บ "นำเข้า" — ไฟล์ ม.4 ที่มีเลขประจำตัวเดิมของ ม.3 จะจับคู่ให้เอง · ปีปลายทางยังไม่มี = เพิ่มให้เอง (ตั้งเป็นปีที่แสดงได้ที่ จัดตารางเรียน › ภาคเรียน)</p></div>' +
      '<div class="card">' + (PR.pv ? prPvHtml(PR.pv) : '<h3 style="margin-top:0">' + ic('fa-list-check ui-icon') + ' สรุปก่อนเลื่อนชั้น</h3><p class="cb-mut">เลือกปีแล้วกด "ตรวจสอบ"</p>') + '</div></div>';
    body.innerHTML = h;
  }
  function prPvHtml(pv) {
    var g = pv.perGrade || {};
    return '<h3 style="margin-top:0">' + ic('fa-list-check ui-icon') + ' สรุป ' + esc(pv.from) + ' → ' + esc(pv.to) + '</h3><div class="tt-pvn">' + ['m2', 'm3', 'm4', 'm5', 'm6'].map(function (k) { return g[k] ? '<span>ขึ้น ม.' + k[1] + ' · ' + g[k] + ' คน</span>' : ''; }).join('') + '<span>จบ ' + pv.graduating + '</span>' + (pv.dup ? '<span>มีในปีปลายทางแล้ว ' + pv.dup + '</span>' : '') + '</div>' +
      (pv.skipped ? '<div class="st-warn">' + ic('fa-triangle-exclamation') + ' ข้าม ' + pv.skipped + ' คน — ห้องปลายทางไม่มี (เช่น ' + esc(pv.skippedList[0].name) + ' ' + esc(rn(pv.skippedList[0].from)) + ' → ' + esc(rn(pv.skippedList[0].to)) + ') · เพิ่มจำนวนห้องก่อน หรือนำเข้าเองภายหลัง</div>' : '') +
      (!pv.toExists ? '<p class="cb-mut">ปีการศึกษา ' + esc(pv.to) + ' ยังไม่มี — จะเพิ่มให้เอง</p>' : '') +
      '<button type="button" class="btn btn-success" data-pr-go' + (pv.add ? '' : ' disabled') + '>' + ic('fa-arrow-up-wide-short') + ' เลื่อนชั้น ' + pv.add + ' คน</button>' + (pv.add ? '' : '<p class="cb-mut">ไม่มีนักเรียนที่จะเลื่อน (อาจเลื่อนไปแล้ว)</p>');
  }

  // ---------- ห้องและครูที่ปรึกษา ----------
  function showRooms() {
    if (!RS) RS = { rc: Object.assign({}, D.roomCounts), th: Object.assign({}, D.thresholds), adv: JSON.parse(JSON.stringify(D.advisors || {})), staff: Object.assign({}, D.staffs || {}), dirty: {} };
    var tOpts = [['', '—']].concat(D.teachers.map(function (n) { return [n, n]; }));
    var h = '<div class="card"><div class="sb-bar"><h3 style="margin:0">' + ic('fa-chalkboard-user ui-icon') + ' ครูที่ปรึกษา / เจ้าหน้าที่ประจำห้อง</h3>' + sel('id="rsTerm" aria-label="ภาคเรียน"', [['1', 'ภาคเรียนที่ 1/' + st.year], ['2', 'ภาคเรียนที่ 2/' + st.year], ['3', 'ภาคฤดูร้อน/' + st.year]], st.term) + '<span class="sb-sp"></span><button type="button" class="btn btn-success btn-sm" data-rs-adv' + (RS.dirty.adv ? '' : ' disabled') + '>' + ic('fa-floppy-disk') + ' บันทึกครูที่ปรึกษา</button></div>' +
      '<p class="cb-mut" style="margin:6px 0 10px">แยกตามภาคเรียน · ภาคเรียนที่ยังไม่เคยตั้ง = เว็บเช็คชื่อใช้ของภาคก่อนหน้าให้ก่อน · บันทึกแล้วคาบเข้าแถว / เขตพื้นที่ / โฮมรูมของห้องเปลี่ยนเป็นครูที่ปรึกษาใหม่ให้เอง</p>' +
      '<div class="sb-tw"><table class="sb-tb st-tb"><thead><tr><th>ห้อง</th><th>ครูที่ปรึกษาคนที่ 1</th><th>ครูที่ปรึกษาคนที่ 2</th><th>เจ้าหน้าที่ / นายทะเบียน</th></tr></thead><tbody>' +
      D.rooms.map(function (r) { var a = RS.adv[r] || ['', '']; return '<tr data-rr="' + r + '"><td><b>' + rn(r) + '</b></td><td>' + sel('data-av="0"', tOpts, a[0] || '') + '</td><td>' + sel('data-av="1"', tOpts, a[1] || '') + '</td><td><input class="sb-in" data-stf value="' + esc(RS.staff[r] || '') + '" maxlength="100" /></td></tr>'; }).join('') + '</tbody></table></div></div>';
    h += '<div class="sb-2col" style="margin-top:16px"><div class="card"><h3 style="margin-top:0">' + ic('fa-door-open ui-icon') + ' จำนวนห้องต่อระดับชั้น</h3>' + (D.isSuper ? '' : '<p class="cb-mut">เฉพาะผู้ดูแลระบบสูงสุด</p>') + '<div class="st-rc">' +
      [1, 2, 3, 4, 5, 6].map(function (g) { return '<label><span>ม.' + g + '</span><input type="number" class="sb-num" min="0" max="20" data-rc="m' + g + '" value="' + (+RS.rc['m' + g] || 0) + '"' + (D.isSuper ? '' : ' disabled') + ' /> ห้อง</label>'; }).join('') + '</div>' +
      (D.isSuper ? '<button type="button" class="btn btn-success btn-sm" data-rs-rc' + (RS.dirty.rc ? '' : ' disabled') + ' style="margin-top:10px">' + ic('fa-floppy-disk') + ' บันทึกจำนวนห้อง</button>' : '') + '<p class="cb-mut" style="font-size:.84rem;margin-bottom:0">มีผลทุกภาคเรียน · ลดจำนวนห้อง = ห้องที่เกินจะไม่แสดง (ข้อมูลยังอยู่)</p></div>' +
      '<div class="card"><h3 style="margin-top:0">' + ic('fa-bell ui-icon') + ' เกณฑ์ติดตามนักเรียน (เว็บเช็คชื่อ)</h3><div class="st-th">' +
      [['late', 'มาสาย (วัน / เดือน)'], ['absent', 'ขาดเรียน (วัน / เดือน)'], ['incompletePeriods', 'เข้าเรียนไม่ครบ (คาบ / วัน)'], ['incompleteDays', 'เข้าเรียนไม่ครบ (จำนวนวัน)'], ['leaveOverride', 'ลาป่วย / ลากิจ ชนะสาย (คาบ)']].map(function (x) { return '<label><span>' + x[1] + '</span><input type="number" class="sb-num" min="1" max="60" data-th="' + x[0] + '" value="' + (+RS.th[x[0]] || 0) + '" /></label>'; }).join('') + '</div>' +
      '<button type="button" class="btn btn-success btn-sm" data-rs-th' + (RS.dirty.th ? '' : ' disabled') + ' style="margin-top:10px">' + ic('fa-floppy-disk') + ' บันทึกเกณฑ์</button></div></div>';
    body.innerHTML = h;
  }
  async function rsSave(kind) {
    var p = {};
    if (kind === 'rc') p.roomCounts = RS.rc;
    if (kind === 'th') p.thresholds = RS.th;
    if (kind === 'adv') p.adv = { key: st.term + '_' + st.year, map: RS.adv, staff: RS.staff };
    var r = await withProgress('กำลังบันทึกที่เว็บเช็คชื่อ', function () { return apiCall('stuRoomSave', p); }, { successLabel: 'บันทึกแล้ว' });
    if (r.ok) { var keep = st.tab; await load(st.year, st.term); st.tab = keep; show(); }
  }

  // ---------- เหตุการณ์ ----------
  tabsEl.addEventListener('click', async function (e) { var b = e.target.closest('[data-st-tab]'); if (!b) return; st.tab = b.getAttribute('data-st-tab'); show(); });
  barEl.addEventListener('change', async function (e) {
    if (e.target.id !== 'stYear') return;
    if (ed.dirty && !(await askConfirm('รายชื่อที่แก้ยังไม่ได้บันทึก — เปลี่ยนปีเลยไหม?', 'เปลี่ยนปีการศึกษา'))) { e.target.value = st.year; return; }
    PR.from = ''; PR.to = ''; load(e.target.value, '');
  });
  // 2.40.4: ซ่อนปีการศึกษา (เช่น ปีทดลอง) — ข้อมูลยังอยู่ที่เว็บเช็คชื่อ ไม่ลบ · เลิกซ่อนได้ทุกเมื่อ · ปีปัจจุบันซ่อนไม่ได้
  function openHide() {
    var hid = (D.hiddenYears || []).slice(), m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-eye-slash') + ' ซ่อนปีการศึกษา</h3>' +
      '<p class="cb-mut" style="margin:0 0 10px">ปีที่ติ๊กจะไม่แสดงในช่องเลือกปีของหน้านี้ (ทุกบัญชี) · ข้อมูลยังอยู่ ไม่ถูกลบ · เลิกติ๊กเพื่อแสดงอีกครั้ง</p><div class="st-hide-list">' +
      D.yearsAll.map(function (y) { var cur = String(y.year) === String(D.curYear); return '<label class="tt-ck st-hide-it"><input type="checkbox" value="' + esc(y.year) + '"' + (hid.indexOf(String(y.year)) !== -1 && !cur ? ' checked' : '') + (cur ? ' disabled' : '') + ' /> ปีการศึกษา ' + esc(y.year) + (y.status === 'archived' ? ' <span class="cb-mut">(จัดเก็บแล้ว)</span>' : '') + (cur ? ' <span class="cb-mut">· ปีปัจจุบัน ซ่อนไม่ได้</span>' : '') + '</label>'; }).join('') +
      '</div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-hide-save>' + ic('fa-floppy-disk') + ' บันทึก</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', async function (e) {
      if (e.target === m || e.target.closest('[data-x]')) { close(); return; }
      if (!e.target.closest('[data-hide-save]')) return;
      var ys = Array.prototype.map.call(m.querySelectorAll('.st-hide-it input:checked'), function (x) { return x.value; });
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('stuYearsHide', { hidden: ys }); }, { successLabel: 'บันทึกแล้ว' });
      if (r.ok) { close(); load(ys.indexOf(String(st.year)) !== -1 ? '' : st.year, st.term); }
    });
  }
  barEl.addEventListener('click', async function (e) {
    if (e.target.closest('[data-st-hide]')) { openHide(); return; }
    if (!e.target.closest('[data-st-restore]')) return;
    if (!(await askConfirm('ย้อนกลับไปก่อน "<b>' + esc(D.backup.why) + '</b>" (' + esc(formatDateTimeThai(D.backup.at)) + ')?<br>รายชื่อนักเรียน · ห้อง · ครูที่ปรึกษา · เกณฑ์ จะกลับเป็นแบบก่อนการแก้ครั้งนั้น', 'ย้อนกลับ'))) return;
    var r = await withProgress('กำลังย้อนกลับ', function () { return apiCall('stuRestore', {}); }, { successLabel: 'ย้อนกลับแล้ว' });
    if (r.ok) load(st.year, st.term);
  });
  body.addEventListener('change', async function (e) {
    var t = e.target;
    if (st.tab === 'list') {
      if (t.id === 'stRoom') { st.room = t.value; st.q = ''; showList(); roLock(); return; }
      var tr = t.closest('tr[data-sid]'), f = t.getAttribute('data-sf'); if (!tr || !f) return;
      var x = roomRows().filter(function (y) { return y.id === tr.getAttribute('data-sid'); })[0]; if (!x) return;
      x[f] = f === 'number' ? String(t.value).replace(/\D/g, '') : f === 'code' ? String(t.value).replace(/\s+/g, '') : t.value; x._d = true; markDirty();
      if (f === 'roomId' || f === 'status' || f === 'number') showList(); else tr.classList.add('st-dirty');
      return;
    }
    if (st.tab === 'import') { if (t.id === 'impScope') IMP.scope = t.value; if (t.id === 'impMiss') IMP.missing = t.value; if (t.id === 'impRoom') st.room = t.value; IMP.pv = null; var pvb = document.getElementById('impPv'); if (pvb && t.id !== 'impFile') pvb.innerHTML = '<h3 style="margin-top:0">' + ic('fa-list-check ui-icon') + ' สรุปก่อนนำเข้า</h3><p class="cb-mut">กด "ตรวจสอบก่อนนำเข้า" อีกครั้ง</p>'; return; }
    if (st.tab === 'promote') { if (t.id === 'prFrom') PR.from = t.value; if (t.id === 'prM3') PR.m3 = t.value; PR.pv = null; return; }
    if (st.tab === 'rooms') {
      if (t.id === 'rsTerm') { if (RS.dirty.adv && !(await askConfirm('ครูที่ปรึกษาที่แก้ยังไม่ได้บันทึก — เปลี่ยนภาคเรียนเลยไหม?', 'เปลี่ยนภาคเรียน'))) { t.value = st.term; return; } var k = st.tab; await load(st.year, t.value); st.tab = k; show(); return; }
      var rr = t.closest('tr[data-rr]');
      if (rr && t.hasAttribute('data-av')) { var r0 = rr.getAttribute('data-rr'), a = RS.adv[r0] = (RS.adv[r0] || ['', '']).slice(); a[+t.getAttribute('data-av')] = t.value; RS.dirty.adv = 1; }
      else if (rr && t.hasAttribute('data-stf')) { RS.staff[rr.getAttribute('data-rr')] = t.value.trim(); RS.dirty.adv = 1; }
      else if (t.hasAttribute('data-rc')) { RS.rc[t.getAttribute('data-rc')] = Math.max(0, Math.min(20, +t.value || 0)); RS.dirty.rc = 1; }
      else if (t.hasAttribute('data-th')) { RS.th[t.getAttribute('data-th')] = Math.max(1, Math.min(60, +t.value || 1)); RS.dirty.th = 1; }
      ['adv', 'rc', 'th'].forEach(function (k) { var b = body.querySelector('[data-rs-' + k + ']'); if (b && RS.dirty[k]) b.disabled = false; });
    }
  });
  body.addEventListener('input', function (e) {
    if (st.tab === 'promote' && e.target.id === 'prTo') { PR.to = e.target.value.trim(); PR.pv = null; }
    if (st.tab === 'list' && e.target.id === 'stQ') { st.q = e.target.value; var pos = e.target.selectionStart; showList(); roLock(); var q2 = document.getElementById('stQ'); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (x) { /* ข้าม */ } } }
  });
  body.addEventListener('click', async function (e) {
    var t;
    if (e.target.closest('[data-st-print]')) { openPrint(); return; }
    if (st.tab === 'list') {
      if (e.target.closest('[data-st-save]')) { saveList(); return; }
      if (e.target.closest('[data-st-add]')) { // 2.41.0: เลขที่ต่อจากคนสถานะปกติ · โฟกัสแถวใหม่ (เดิมไปโฟกัสแถวสุดท้าย = คนที่ไม่ขึ้นหน้าเช็คชื่อ)
        var L = roomRows().filter(function (x) { return x.roomId === st.room && !ed.del[x.id] && x.status === 'active'; }), mx = L.reduce(function (a, x) { return Math.max(a, +x.number || 0); }, 0), nid = uid();
        if (st.q) { st.q = ''; }
        roomRows().push({ id: nid, _new: true, _d: true, roomId: st.room, number: String(mx + 1), code: '', name: '', status: 'active' }); markDirty(); showList();
        var ntr = body.querySelector('tr[data-sid="' + nid + '"]'); if (ntr) { ntr.classList.add('st-new'); var nin = ntr.querySelector('.st-code'); if (nin) { nin.focus(); ntr.scrollIntoView({ block: 'center', behavior: 'smooth' }); } } return; }
      if ((t = e.target.closest('[data-st-mv]'))) { var tr0 = t.closest('tr[data-sid]'); if (tr0) moveRow(tr0.getAttribute('data-sid'), +t.getAttribute('data-st-mv')); return; }
      if ((t = e.target.closest('[data-st-del]'))) { var id = t.getAttribute('data-st-del'), x = roomRows().filter(function (y) { return y.id === id; })[0]; if (!x._new && !(await askConfirm('ลบ <b>' + esc(x.name) + '</b>?<br>ลบแล้วชื่อหายจากประวัติการเช็คชื่อ — นักเรียนที่ออกแล้วแนะนำให้ตั้งสถานะ "ย้ายออก" แทน', 'ลบนักเรียน'))) return; ed.del[id] = 1; markDirty(); showList(); return; }
      if (e.target.closest('[data-st-renum]')) { if (!(await askConfirm('เรียงเลขที่ของห้อง ' + rn(st.room) + ' ใหม่เป็น 1, 2, 3, ... ตามลำดับที่เห็นอยู่ (ไม่นับคนที่ย้ายออก / ไม่ขึ้นหน้าเช็คชื่อ)?<br><small>ประวัติการเช็คชื่อผูกกับตัวนักเรียน เปลี่ยนเลขที่แล้วข้อมูลเดิมไม่หาย</small>', 'เรียงเลขที่ใหม่'))) return; var LL = roomRows().filter(function (x) { return x.roomId === st.room && !ed.del[x.id] && x.status !== 'resigned' && x.status !== 'hidden'; }).sort(function (a, b) { return (+a.number || 999) - (+b.number || 999) || a.name.localeCompare(b.name, 'th'); }); LL.forEach(function (x, i) { if (x.number !== String(i + 1)) { x.number = String(i + 1); x._d = true; } }); markDirty(); showList(); return; }
    }
    if (st.tab === 'import') {
      if (e.target.closest('[data-imp-tpl]')) { impTemplate(); return; }
      if (e.target.closest('[data-imp-check]')) {
        try { IMP.rows = await impRead(); } catch (er) { showToast(er.message, true); return; }
        try { IMP.pv = await apiCall('stuImport', { year: st.year, rows: IMP.rows, scope: IMP.scope, missing: IMP.missing, dry: true }); } catch (er2) { showToast(er2.message, true); return; }
        document.getElementById('impPv').innerHTML = impPvHtml(IMP.pv); return;
      }
      if (e.target.closest('[data-imp-go]')) {
        if (!(await askConfirm('นำเข้ารายชื่อปีการศึกษา ' + esc(st.year) + '? (เพิ่ม ' + IMP.pv.add + ' · ย้ายห้อง ' + IMP.pv.move + ' · แก้ ' + IMP.pv.update + ')', 'นำเข้า'))) return;
        var r = await withProgress('กำลังนำเข้าที่เว็บเช็คชื่อ', function () { return apiCall('stuImport', { year: st.year, rows: IMP.rows, scope: IMP.scope, missing: IMP.missing }); }, { successLabel: 'นำเข้าแล้ว' });
        if (r.ok) { IMP = { rows: [], scope: IMP.scope, missing: IMP.missing, pv: null }; await load(st.year, st.term); st.tab = 'list'; show(); }
        return;
      }
    }
    if (st.tab === 'promote') {
      if (e.target.closest('[data-pr-check]')) {
        PR.from = document.getElementById('prFrom').value; PR.to = document.getElementById('prTo').value.trim(); PR.m3 = document.getElementById('prM3').value;
        if (!/^\d{4}$/.test(PR.to) || PR.to === PR.from) { showToast('ปีปลายทางไม่ถูกต้อง', true); return; }
        try { PR.pv = await apiCall('stuPromote', { from: PR.from, to: PR.to, m3: PR.m3, dry: true }); } catch (er3) { showToast(er3.message, true); return; }
        showPromote(); return;
      }
      if (e.target.closest('[data-pr-go]')) {
        if (!(await askConfirm('เลื่อนชั้นนักเรียน ' + PR.pv.add + ' คน จากปี ' + esc(PR.from) + ' ไปปี ' + esc(PR.to) + '?', 'เลื่อนชั้น'))) return;
        var rp = await withProgress('กำลังเลื่อนชั้นที่เว็บเช็คชื่อ', function () { return apiCall('stuPromote', { from: PR.from, to: PR.to, m3: PR.m3 }); }, { successLabel: 'เลื่อนชั้นแล้ว' });
        if (rp.ok) { var to = PR.to; PR = { from: '', to: '', m3: PR.m3, pv: null }; await load(to, ''); st.tab = 'list'; show(); }
        return;
      }
    }
    if (st.tab === 'rooms') {
      if (e.target.closest('[data-rs-adv]')) { rsSave('adv'); return; }
      if (e.target.closest('[data-rs-rc]')) { if (await askConfirm('บันทึกจำนวนห้อง? (มีผลทุกภาคเรียน)', 'จำนวนห้อง')) rsSave('rc'); return; }
      if (e.target.closest('[data-rs-th]')) { rsSave('th'); return; }
    }
  });
  load('', '');
})();
