/* ย้ายมาจากสคริปต์ในหน้า announce.html — 2.34.3 (ให้เบราว์เซอร์แคชได้ · รองรับ CSP) */
    var session = requireViewerAccess();
    if (session) mountChrome('announce');

    // เจ้าหน้าที่/Super Admin จัดการได้ ผู้บริหารดูอย่างเดียว
    var canManage = !!session && session.role === 'admin';
    if (!canManage) {
      document.getElementById('openCreateEventBtn').hidden = true;
      document.getElementById('openCreateAnnBtn').hidden = true;
      document.getElementById('announcePageSub').textContent = 'ดูประกาศและกำหนดการ/กำหนดส่งงานของโรงเรียน (ดูได้อย่างเดียว)';
      document.querySelectorAll('#tab-calendar .hint, #tab-announcements .hint').forEach(function (h) { h.hidden = true; });
    }

    // ---------- Tabs (โหลดข้อมูลแบบ lazy เฉพาะตอนเปิดแท็บ) ----------
    var _tabLoaded = {};
    var _usersPromise = null;
    var _eventCategoriesPromise = null;
    var allUsers = [];
    async function loadUsers() {
      try {
        allUsers = await apiCall('adminListUsers', {});
        renderAudienceOptions();
      } catch (err) { /* ไม่ต้องแจ้ง — ป้ายชื่อผู้รับจะตกไปแสดงเป็น "ผู้ใช้เฉพาะราย" แทน */ }
    }
    function ensureUsersLoaded() {
      if (!_usersPromise) _usersPromise = loadUsers();
      return _usersPromise;
    }
    function ensureEventCategoriesLoaded() {
      if (!_eventCategoriesPromise) _eventCategoriesPromise = loadEventCategories();
      return _eventCategoriesPromise;
    }
    var tabLoaders = {
      // 1.68: แสดงรายการทันที แล้วค่อยเติมชื่อในป้าย "สำหรับ" เมื่อรายชื่อบุคลากรโหลดเสร็จ (เฉพาะถ้ามีประกาศแบบรายบุคคล)
      announcements: function () {
        var p = loadAnnouncements();
        ensureUsersLoaded().then(function () { if (lastAnnouncements.some(function (a) { return parseAudienceStr(a.audience).type === 'people'; })) loadAnnouncements(); });
        return p;
      },
      popups: function () { return tabLoaders.announcements(); }, // 1.85.2
      calendar: function () { return Promise.all([ensureUsersLoaded(), ensureEventCategoriesLoaded()]).then(function () { return loadEvents(); }); },
      archive: function () { return Promise.all([ensureUsersLoaded(), ensureEventCategoriesLoaded()]).then(function () { if (arcSub === 'ann') return lastAnnLoaded ? renderAnnArchive() : loadAnnouncements(); return loadArchive(false); }); }, // 2.02.5 · 2.22.4 แท็บย่อยประกาศ
      reports: function () { return loadReportsManage(); }
    };
    function loadTabIfNeeded(tabKey) {
      if (_tabLoaded[tabKey]) return;
      _tabLoaded[tabKey] = true;
      var fn = tabLoaders[tabKey];
      if (fn) return fn();
    }
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
        document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
        btn.classList.add('active');
        var tabKey = btn.getAttribute('data-tab');
        var panelKey = tabKey === 'calact' ? 'calendar' : tabKey; // 1.92: ปฏิทินกิจกรรมใช้แผงเดียวกับปฏิทินส่งงาน
        if (panelKey === 'calendar') setCalMode(tabKey === 'calact' ? 'activity' : 'deadline');
        document.getElementById('tab-' + panelKey).classList.add('active');
        loadTabIfNeeded(panelKey);
      });
    });

    // ---------- Calendar ----------
    // ปีการศึกษา options ของฟอร์มเพิ่มกำหนดการ (รูปแบบเดียวกับ fillYearOptions ในหน้าแดชบอร์ดครู)
    // หมายเหตุ: ช่วงตัวเลือกคำนวณสดจากวันที่จริงทุกครั้งที่เปิดหน้า (ไม่ hardcode) จึงไม่มีวันที่ตัวเลือก "หมด" — ขยับตามปีปัจจุบันเองอัตโนมัติ
    // ตั้งแต่เวอร์ชันถัดจาก V11.2 ขยายช่วงมองไปข้างหน้าจาก +1 เป็น +2 ปี ให้ตั้งกำหนดการล่วงหน้าได้กว้างขึ้น
    (function fillEvYearOptions() {
      var beYear = new Date().getFullYear() + 543;
      var sel = document.getElementById('evYear');
      for (var y = beYear + 2; y >= beYear - 3; y--) {
        var opt = document.createElement('option');
        opt.value = y; opt.textContent = 'ปีการศึกษา ' + y;
        if (y === beYear) opt.selected = true;
        sel.appendChild(opt);
      }
    })();

    // ตั้งแต่เวอร์ชันถัดจาก V11.2: "ประเภทงาน" บังคับเลือกเสมอ (เลิกมี "กำหนดการทั่วไป" ที่ไม่ผูกประเภทงาน) —
    // dropdown จึงไม่มี option ว่างให้เลือกอีกต่อไป ถ้ายังไม่มีประเภทงานในระบบเลยจะโชว์คำแนะนำแทน (evNoCategoryHint)
    var eventCategories = [];
    async function loadEventCategories() {
      var sel = document.getElementById('evCategory');
      var hintEl = document.getElementById('evNoCategoryHint');
      try {
        eventCategories = await apiCall('calendarListWorkCategories', {});
        buildCategoryColorMap(eventCategories); // เก็บฝ่ายของประเภทงานไว้แสดงป้ายฝ่าย (1.41.111026)
        var current = sel.value;
        sel.innerHTML = '';
        if (eventCategories.length === 0) {
          sel.innerHTML = '<option value="">— ยังไม่มีประเภทงาน —</option>';
          hintEl.hidden = false;
        } else {
          sel.innerHTML = '<option value="" disabled' + (current ? '' : ' selected') + '>— เลือกประเภทงาน —</option>';
          hintEl.hidden = true;
        }
        eventCategories.forEach(function (c) {
          var opt = document.createElement('option');
          opt.value = c.id; opt.textContent = c.name + (c.department ? ' · ' + groupLabel(c.department) : '');
          sel.appendChild(opt);
        });
        sel.value = current || '';
      } catch (err) {
        // ถ้าโหลดรายชื่อประเภทงานไม่สำเร็จ ปล่อยให้ error ตอน submit จัดการแทน (ประเภทงานบังคับเลือกอยู่แล้ว)
      }
    }

    // ---------- แท็บในป็อปอัปกำหนดการ (ระยะเวลา / ประเภทงาน) ----------
    // 1.81.1: ไม่แยกแท็บแล้ว — เหลือไว้ให้จุดเรียกเดิม (ตรวจข้อมูลไม่ผ่าน) เลื่อนไปที่ข้อความแจ้งเตือน
    function switchEvTab() {
      var e = document.getElementById('createEventError'); if (e) setTimeout(function () { e.scrollIntoView({ block: 'nearest' }); }, 0);
    }
    function syncEvDatesTh() {
      var a = document.getElementById('evDate').value, b = document.getElementById('evEndDate').value;
      document.getElementById('evDateTh').textContent = a ? '(' + formatDateThai(a) + ')' : '';
      document.getElementById('evEndDateTh').textContent = b ? '(' + formatDateThai(b) + ')' : '(ไม่บังคับ)';
    }
    ['evDate', 'evEndDate'].forEach(function (id) { ['change', 'input'].forEach(function (t) { document.getElementById(id).addEventListener(t, syncEvDatesTh); }); });

    // 1.68: ตัวเลือก "สำหรับ" (api.js createAudiencePicker) — รายชื่อ = ครู/เจ้าหน้าที่ที่มีหน้าฮับ · กลุ่ม = รายชื่อกลุ่มบริหารงานในตั้งค่า
    var audDepts = [];
    getSiteSettings().then(function (st) { audDepts = (st && st.departments) || []; if (evAud) evAud.refresh(); if (annAud) annAud.refresh(); }).catch(function () {});
    function audUsers() { return allUsers.filter(function (u) { return (u.role === 'teacher' || u.hasHub) && u.status !== 'archived' && u.status !== 'suspended'; }); }
    var evAud = createAudiencePicker(document.getElementById('evAudPick'), { users: audUsers, departments: function () { return audDepts; } });
    var annAud = createAudiencePicker(document.getElementById('annAudPick'), { users: audUsers, departments: function () { return audDepts; } });
    function renderAudienceOptions() { evAud.refresh(); annAud.refresh(); }

    var lastEvents = []; // เก็บรายการล่าสุดไว้ให้ปุ่ม "แก้ไข" ดึงข้อมูลเต็มมาเติมฟอร์ม (ตั้งแต่ V10.0)
    // ---------- 1.81: รายการกำหนดการ แยก ทั้งหมด / กำหนดส่งงาน / กิจกรรม + ตัวกรอง ----------
    var SUBJECT_GROUPS = ['ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'สุขศึกษาและพลศึกษา', 'ศิลปะ', 'การงานอาชีพ', 'ภาษาต่างประเทศ', 'กิจกรรมพัฒนาผู้เรียน'];
    var evlKind = 'deadline', evlShown = LIST_PAGE, evlTerm = null; // 1.92: แท็บปฏิทินส่งงาน = deadline · ปฏิทินกิจกรรม = activity
    function setCalMode(kind) {
      evlKind = kind === 'activity' ? 'activity' : 'deadline'; evlShown = LIST_PAGE; evlHidOnly = false;
      var act = evlKind === 'activity';
      document.getElementById('calPanelTitle').innerHTML = '<i class="fas ' + (act ? 'fa-flag' : 'fa-calendar-days') + ' ui-icon" style="font-size:17px" aria-hidden="true"></i> ' + (act ? 'ปฏิทินกิจกรรม' : 'ปฏิทินส่งงาน');
      document.getElementById('calAddLabel').textContent = act ? 'เพิ่มกิจกรรม' : 'เพิ่มกำหนดส่งงาน';
      if (typeof lastEvents !== 'undefined' && lastEvents && document.getElementById('eventListWrap')) { try { renderEvents(); } catch (e) { /* ยังไม่โหลด */ } }
    }
    document.getElementById('evlFltHost').innerHTML = filterBarHtml({
      id: 'evlFlt', search: { id: 'evlQ', placeholder: 'ค้นหาชื่อกำหนดการ / สถานที่ / ผู้เพิ่ม' },
      fields: [
        { id: 'evlYear', label: 'ปีการศึกษา', html: '<select id="evlYear"></select>' },
        { id: 'evlSem', label: 'ภาคเรียน', html: '<select id="evlSem"><option value="">ทุกภาคเรียน</option><option value="1">ภาคเรียนที่ 1</option><option value="2">ภาคเรียนที่ 2</option><option value="summer">ภาคฤดูร้อน</option></select>' },
        { id: 'evlMonth', label: 'เดือน', html: '<select id="evlMonth"><option value="">ทุกเดือน</option></select>' }, // 2.21.0
        { id: 'evlGroup', label: 'กลุ่ม', html: '<select id="evlGroup"><option value="">ทุกกลุ่ม</option></select>' },
        { id: 'evlMine', label: 'ผู้เพิ่ม', html: '<select id="evlMine"><option value="">ทั้งหมด</option><option value="mine">ที่ฉันเพิ่ม</option></select>' }
      ]
    });
    var evlBar = initFilterBar('evlFlt', { unit: 'รายการ', defaults: function () { return { evlYear: evlTerm ? String(evlTerm.year || '') : '', evlSem: '', evlMonth: '', evlGroup: '', evlMine: '' }; } });
    if (!canManage) { var _m = document.getElementById('evlMine'); _m.closest('.flt-f').hidden = true; }
    function evlFillYears() {
      var sel = document.getElementById('evlYear'), cur = sel.value || (evlTerm ? String(evlTerm.year) : '');
      var ys = {};
      lastEvents.forEach(function (e) { if (e.academicYear) ys[e.academicYear] = 1; });
      if (evlTerm && evlTerm.year) ys[evlTerm.year] = 1;
      sel.innerHTML = '<option value="">ทุกปีการศึกษา</option>' + Object.keys(ys).sort().reverse().map(function (y) { return '<option value="' + escapeHtml(y) + '">ปีการศึกษา ' + escapeHtml(y) + '</option>'; }).join('');
      sel.value = cur; if (sel.value !== cur) sel.value = '';
      var g = document.getElementById('evlGroup'), gv = g.value;
      g.innerHTML = groupFilterOptions(audDepts, SUBJECT_GROUPS, false);
      g.value = gv; if (g.value !== gv) g.value = '';
    }
    function evGroupOf(ev) {
      if (ev.kind === 'activity') return ev.ownerType === 'subject' ? { dept: '', subject: ev.ownerGroup } : { dept: ev.ownerGroup, subject: '' };
      return { dept: ev.categoryDepartment || '', subject: '' };
    }
    var evlHidOnly = false; // 2.51.0: ตัวกรอง "ซ่อนอยู่"
    function evlFiltered() {
      var q = document.getElementById('evlQ').value.trim().toLowerCase();
      var y = document.getElementById('evlYear').value, sm = document.getElementById('evlSem').value;
      var gv = document.getElementById('evlGroup').value, mine = document.getElementById('evlMine').value === 'mine';
      var base0 = lastEvents.filter(function (ev) {
        // ทำซ้ำทุกปี = แสดงในทุกปีการศึกษา
        if (y && ev.academicYear !== y && !(ev.kind === 'activity' && ev.repeatYearly)) return false;
        if (sm && ev.semester !== sm) return false;
        var g = evGroupOf(ev);
        if (gv && !groupFilterMatch(gv, g.dept, g.subject)) return false;
        if (mine && ev.createdBy !== session.id) return false;
        if (evlHidOnly && !ev.hiddenAt) return false;
        if (q && (ev.title + ' ' + (ev.location || '') + ' ' + (ev.createdByName || '') + ' ' + (ev.message || '')).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      evlFillMonths(evlKind === 'all' ? base0 : base0.filter(function (ev) { return (ev.kind === 'activity' ? 'activity' : 'deadline') === evlKind; }), y, sm);
      var mo = evlMonthVal();
      var base = mo ? base0.filter(function (ev) { return evInMonth(ev, mo); }) : base0;
      var counts = { all: base.length, deadline: 0, activity: 0 };
      base.forEach(function (ev) { counts[ev.kind === 'activity' ? 'activity' : 'deadline']++; });
      ['all', 'deadline', 'activity'].forEach(function (k) { document.getElementById('evlN-' + k).textContent = counts[k]; });
      return evlKind === 'all' ? base : base.filter(function (ev) { return (ev.kind === 'activity' ? 'activity' : 'deadline') === evlKind; });
    }
    // ---------- 2.21.0: กรองตามเดือน (ปีการศึกษา พ.ค.–เม.ย. · กิจกรรมคร่อมเดือน = นับทุกเดือนที่คร่อม · จำเดือนที่เลือกไว้ในเครื่อง) ----------
    var EVL_MONTH_KEY = 'bnkah_evl_month', TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], evlMonthSaved = '';
    try { evlMonthSaved = localStorage.getItem(EVL_MONTH_KEY) || ''; } catch (e) { /* ข้าม */ }
    function thisMonth() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7); }
    function evlMonthVal() { var v = document.getElementById('evlMonth').value || ''; return v === 'cur' ? thisMonth() : v; }
    function evInMonth(ev, ym) {
      var a = String(ev.date || '').slice(0, 7), b = String(ev.endDate || ev.date || '').slice(0, 7);
      if (ev.kind === 'activity' && ev.repeatYearly) { // ทำซ้ำทุกปี = เทียบเฉพาะเดือน
        var m = +ym.slice(5), ma = +a.slice(5), mb = +b.slice(5);
        return ma <= mb ? m >= ma && m <= mb : (m >= ma || m <= mb);
      }
      return a <= ym && b >= ym;
    }
    function evlMonthList(y) { // เดือนของปีการศึกษา (พ.ค. ปีนั้น – เม.ย. ปีถัดไป)
      var ce = (+y || (new Date().getFullYear() + 543)) - 543, out = [];
      for (var i = 0; i < 12; i++) { var m = (4 + i) % 12, yy = ce + (4 + i >= 12 ? 1 : 0); out.push(yy + '-' + ('0' + (m + 1)).slice(-2)); }
      return out;
    }
    function evlFillMonths(base, y, sm) {
      var sel = document.getElementById('evlMonth'), cur = sel.value || '', ms;
      if (y) ms = evlMonthList(y);
      else { var set = {}; base.forEach(function (ev) { var a = String(ev.date || '').slice(0, 7), b = String(ev.endDate || ev.date || '').slice(0, 7); if (a) set[a] = 1; if (b) set[b] = 1; }); ms = Object.keys(set).sort(); }
      var cnt = {}; ms.forEach(function (m) { cnt[m] = base.filter(function (ev) { return evInMonth(ev, m); }).length; });
      if (sm) ms = ms.filter(function (m) { return cnt[m]; }); // เลือกภาคเรียนไว้ = เหลือเฉพาะเดือนที่มีกิจกรรมในภาคเรียนนั้น
      var tm = thisMonth(), html = '<option value="">ทุกเดือน</option><option value="cur">เดือนนี้ · ' + TH_M[+tm.slice(5) - 1] + ' ' + (+tm.slice(0, 4) + 543) + ' (' + base.filter(function (ev) { return evInMonth(ev, tm); }).length + ')</option>' +
        ms.map(function (m) { return '<option value="' + m + '">' + TH_M[+m.slice(5) - 1] + ' ' + (+m.slice(0, 4) + 543) + ' (' + cnt[m] + ')</option>'; }).join('');
      if (sel._h !== html) { sel.innerHTML = html; sel._h = html; }
      if (!sel._touched && evlMonthSaved) cur = evlMonthSaved; // ใช้เดือนที่จำไว้ จนกว่าผู้ใช้จะเลือกเอง (รายการอาจยังโหลดไม่เสร็จในรอบแรก)
      sel.value = cur; if (sel.value !== cur) sel.value = '';
    }
    document.getElementById('evlMonth').addEventListener('change', function (e) { e.target._touched = 1; evlMonthSaved = e.target.value || ''; try { localStorage.setItem(EVL_MONTH_KEY, e.target.value || ''); } catch (x) { /* ข้าม */ } });
    // 2.01.0: สีตามกลุ่มบริหารงาน (วิชาการ น้ำเงิน · บุคคล เขียว · งบประมาณ ส้ม · ทั่วไป ม่วง) · กลุ่มสาระได้สีแยกของแต่ละกลุ่ม
    var EVG_DEPT = [[/วิชาการ/, '#2563eb'], [/บุคคล/, '#16a34a'], [/งบประมาณ|การเงิน/, '#ea580c'], [/ทั่วไป/, '#9333ea']], EVG_SUB = ['#0d9488', '#db2777', '#ca8a04', '#0891b2', '#65a30d', '#e11d48', '#4f46e5', '#a16207', '#7c3aed', '#0e7490'];
    function evgHash(t) { var h = 0; t = String(t || ''); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
    // 2.22.4: กลุ่มบริหารงาน = สีที่ตั้งไว้ในตั้งค่าระบบ (ยังไม่ตั้ง = สีเดิม) · กลุ่มสาระ = ระบบเลือกให้ ไม่ซ้ำกัน และไม่ใกล้สีของกลุ่มบริหารงาน
    var EVG_SUB_ALL = ['#0d9488', '#db2777', '#ca8a04', '#0891b2', '#65a30d', '#7c3aed', '#c2410c', '#be185d', '#4d7c0f', '#0369a1', '#a16207', '#6d28d9', '#0f766e', '#9d174d', '#4338ca', '#15803d'];
    function evgHue(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return -1;
      var n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (!d) return -1; var h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h;
    }
    function evgDeptColor(dept) {
      var c = typeof deptThemeColor === 'function' ? deptThemeColor(dept) : ''; if (c) return c;
      for (var k = 0; k < EVG_DEPT.length; k++) if (EVG_DEPT[k][0].test(dept)) return EVG_DEPT[k][1];
      return ['#475569', '#0369a1', '#b45309'][evgHash(dept) % 3];
    }
    function evgSubPalette() {
      var st = (typeof _settingsCache !== 'undefined' && _settingsCache) || {}, deps = st.departments || Object.keys(st.departmentColors || {});
      var dh = deps.map(evgDeptColor).concat(EVG_DEPT.map(function (x) { return x[1]; })).map(evgHue).filter(function (h) { return h >= 0; });
      var far = EVG_SUB_ALL.filter(function (c) { var h = evgHue(c); return dh.every(function (x) { var dd = Math.abs(h - x); return Math.min(dd, 360 - dd) > 16; }); });
      return far.length >= Math.min(8, (SUBJECT_GROUPS || []).length || 8) ? far : EVG_SUB_ALL;
    }
    function evGroupColor(g) {
      if (g.subject) { var pal = evgSubPalette(), i = (SUBJECT_GROUPS || []).indexOf(g.subject); return pal[(i >= 0 ? i : evgHash(g.subject)) % pal.length]; }
      if (g.dept) return evgDeptColor(g.dept);
      return '#94a3b8';
    }
    function evGroupKey(g) { return g.subject ? g.subject : g.dept ? 'd:' + g.dept : ''; }
    function evOwnerBadge(ev) {
      var g = evGroupOf(ev), c = evGroupColor(g);
      if (g.subject) return '<span class="evl-gb sub" style="background:' + c + ';color:#fff;border-color:' + c + '">' + escapeHtml(sgShort(g.subject)) + '</span>';
      if (g.dept) return '<span class="evl-gb" style="background:' + c + ';color:#fff;border-color:' + c + '">' + escapeHtml(groupLabel(g.dept)) + '</span>';
      return '';
    }
    // 2.01.0: ปุ่มกรองตามกลุ่มงาน (สี + จำนวน) — ใช้ตัวกรอง "กลุ่ม" เดิม
    function renderEvlGChips() {
      var host = document.getElementById('evlGChips'); if (!host) { var w = document.getElementById('eventListWrap'); if (!w) return; w.insertAdjacentHTML('beforebegin', '<div id="evlGChips" class="evl-gchips"></div>'); host = document.getElementById('evlGChips'); }
      var cnt = {}, lbl = {}, col = {}, gv = document.getElementById('evlGroup').value, sv = document.getElementById('evlGroup');
      lastEvents.forEach(function (ev) { var g = evGroupOf(ev), k = evGroupKey(g); if (!k) return; cnt[k] = (cnt[k] || 0) + 1; lbl[k] = g.subject ? sgShort(g.subject) : groupLabel(g.dept); col[k] = evGroupColor(g); });
      var keys = Object.keys(cnt).filter(function (k) { return Array.prototype.some.call(sv.options, function (o) { return o.value === k; }); }).sort(function (a, b) { return (a.indexOf('d:') === 0 ? 0 : 1) - (b.indexOf('d:') === 0 ? 0 : 1) || cnt[b] - cnt[a]; });
      var nHid = lastEvents.filter(function (ev) { return ev.hiddenAt && (evlKind === 'all' || (ev.kind === 'activity' ? 'activity' : 'deadline') === evlKind); }).length; if (!nHid) evlHidOnly = false;
      var hidChip = nHid ? '<button type="button" class="evl-gc evl-gc-hid' + (evlHidOnly ? ' on' : '') + '" data-evhid style="--c:#6b7280"><span class="fa-solid fa-eye-slash" aria-hidden="true"></span> ซ่อนอยู่ <b>' + nHid + '</b></button>' : ''; // 2.51.0
      if (keys.length < 2) { host.innerHTML = hidChip; return; }
      host.innerHTML = hidChip + '<button type="button" class="evl-gc' + (!gv ? ' on' : '') + '" data-evg="" style="--c:#1e293b">ทุกกลุ่มงาน</button>' + keys.map(function (k) { return '<button type="button" class="evl-gc' + (gv === k ? ' on' : '') + '" data-evg="' + escapeHtml(k) + '" style="--c:' + col[k] + '"><i></i>' + escapeHtml(lbl[k]) + ' <b>' + cnt[k] + '</b></button>'; }).join('');
    }
    document.getElementById('tab-calendar').addEventListener('click', function (e) {
      var hb = e.target.closest('[data-evhid]'); if (hb) { evlHidOnly = !evlHidOnly; evlShown = LIST_PAGE; renderEvents(); return; } // 2.51.0
      var b = e.target.closest('[data-evg]'); if (!b) return;
      var sel = document.getElementById('evlGroup'); sel.value = b.getAttribute('data-evg'); sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    // ---------- 2.02.5: เรียงลำดับรายการ (จำไว้ในเครื่อง) ----------
    var EVL_SORT_KEY = 'bnkah_evl_sort', evlSort = 'near';
    try { evlSort = localStorage.getItem(EVL_SORT_KEY) || 'near'; } catch (e) { /* ข้าม */ }
    if (['near', 'far', 'new'].indexOf(evlSort) === -1) evlSort = 'near';
    function evlSorted(list, today) {
      var a = list.slice(), endOf = function (e) { return e.endDate || e.date; };
      if (evlSort === 'new') return a.sort(function (x, y) { return String(y.createdAt || '').localeCompare(String(x.createdAt || '')); });
      if (evlSort === 'far') return a.sort(function (x, y) { return String(y.date).localeCompare(String(x.date)) || String(endOf(y)).localeCompare(String(endOf(x))); });
      // ใกล้ → ไกล: ยังไม่จบ (รวมกำลังดำเนินอยู่) เรียงวันเริ่มจากใกล้ไปไกล · ผ่านไปแล้วไว้ท้าย (ล่าสุดก่อน)
      return a.sort(function (x, y) {
        var px = endOf(x) < today, py = endOf(y) < today;
        if (px !== py) return px ? 1 : -1;
        if (!px) return String(x.date).localeCompare(String(y.date)) || String(endOf(x)).localeCompare(String(endOf(y)));
        return String(endOf(y)).localeCompare(String(endOf(x)));
      });
    }
    function renderEvlSort() {
      var host = document.getElementById('evlSortBar');
      if (!host) { var g = document.getElementById('evlGChips') || document.getElementById('eventListWrap'); if (!g) return; g.insertAdjacentHTML('beforebegin', '<div id="evlSortBar" class="evl-sort"></div>'); host = document.getElementById('evlSortBar'); }
      host.innerHTML = '<span class="evl-sort-l"><i class="fa-solid fa-arrow-down-wide-short" aria-hidden="true"></i> เรียงตาม</span><span class="evl-seg" role="group" aria-label="เรียงตาม">' +
        [['near', 'วันที่จะถึง (ใกล้ → ไกล)'], ['far', 'ไกล → ใกล้'], ['new', 'เพิ่มล่าสุด']].map(function (o) { return '<button type="button" data-evl-sort="' + o[0] + '" class="' + (evlSort === o[0] ? 'on' : '') + '" aria-pressed="' + (evlSort === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</span>';
    }
    document.getElementById('tab-calendar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-evl-sort]'); if (!b) return;
      evlSort = b.getAttribute('data-evl-sort'); try { localStorage.setItem(EVL_SORT_KEY, evlSort); } catch (x) { /* ข้าม */ }
      evlShown = LIST_PAGE; renderEvents();
    });
    function evTimeText(ev) { return ev.timeStart ? (ev.timeStart + (ev.timeEnd ? '–' + ev.timeEnd : '') + ' น.') : ''; }
    function renderEvents() {
      var wrap = document.getElementById('eventListWrap');
      var list = evlFiltered();
      // 1.92.6: งานที่ส่งเป็นรอบ (ทุกเดือน/กำหนดเอง) รวมเป็น 1 รายการ — แสดงรอบที่ยังไม่ครบกำหนดที่ใกล้ที่สุด กด "ดูทุกรอบ" เพื่อแก้ไขทีละรอบ
      var srToday = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), srSeen = {};
      list = list.filter(function (ev) { if (!ev.seriesId) return true; if (srSeen[ev.seriesId]) return false; srSeen[ev.seriesId] = 1; return true; }).map(function (ev) {
        if (!ev.seriesId) return ev;
        var rs = srRounds(ev.seriesId);
        return rs.filter(function (r) { return (r.endDate || r.date) >= srToday; })[0] || rs[rs.length - 1];
      });
      evlBar.update(list.length);
      renderEvlGChips(); // 2.01.0
      renderEvlSort(); // 2.02.5
      if (!lastEvents.length) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีกำหนดการ</div>'; return; }
      if (!list.length) { wrap.innerHTML = '<div class="empty-state">ไม่พบกำหนดการตามตัวกรอง</div>'; return; }
      var html = '';
      list = evlSorted(list, srToday); // 2.02.5: เรียงลำดับ
      var pastAll = canManage && archReady ? list.filter(function (ev) { return ev.canEdit && (ev.endDate || ev.date) < srToday; }) : [];
      evlPastIds = { ids: pastAll.filter(function (ev) { return !ev.seriesId; }).map(function (ev) { return ev.id; }), sids: pastAll.filter(function (ev) { return ev.seriesId; }).map(function (ev) { return ev.seriesId; }) };
      if (pastAll.length) html += '<div class="arc-ban"><i class="fa-solid fa-box-archive" aria-hidden="true"></i><span>มี <b>' + pastAll.length + ' รายการ</b> ที่' + (evlKind === 'activity' ? 'ผ่านช่วงไปแล้ว' : 'ครบกำหนดแล้ว') + ' (ตามตัวกรองที่เลือก)</span><button type="button" class="btn btn-secondary btn-sm" data-arch-all><i class="fa-solid fa-box-archive" aria-hidden="true"></i> จัดเก็บทั้งหมด ' + pastAll.length + ' รายการ</button></div>';
      list.slice(0, evlShown).forEach(function (ev) {
        var isAct = ev.kind === 'activity', isPast = (ev.endDate || ev.date) < srToday;
        var dateChip = evDateChipInner(ev.date, ev.endDate, 'range'); // 2.02.5: ช่องวันที่กว้างคงที่ 2 บรรทัด
        var meta = [];
        if (isAct) {
          if (ev.timeStart) meta.push('<i class="fa-solid fa-clock" aria-hidden="true"></i> ' + escapeHtml(evTimeText(ev)));
          if (ev.location) meta.push('<i class="fa-solid fa-location-dot" aria-hidden="true"></i> ' + escapeHtml(ev.location));
          meta.push('สำหรับ: ' + escapeHtml(audienceLabel_(ev.audience)));
          if (ev.repeatYearly) meta.push('<i class="fa-solid fa-rotate" aria-hidden="true"></i> ทุกปี');
          if (attTagHtml(ev)) meta.push(attTagHtml(ev)); // 1.89 หยุดเรียน · 1.92 วันหยุด/หยุดเรียนบางคาบ/กิจกรรม
          if (ev.notify) meta.push('<i class="fa-solid fa-bell" aria-hidden="true"></i> แจ้งเตือน');
          if (ev.sampleFiles && ev.sampleFiles.length) meta.push('<i class="fa-solid fa-paperclip" aria-hidden="true"></i> ไฟล์แนบ ' + ev.sampleFiles.length); // 2.02.4
          if (ev.links && ev.links.length) meta.push('<i class="fa-solid fa-link" aria-hidden="true"></i> ลิงก์ ' + ev.links.length); // 2.02.4
        } else {
          meta.push((ev.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + escapeHtml(ev.semester)) + ' ปีการศึกษา ' + escapeHtml(ev.academicYear));
          meta.push('สำหรับ: ' + escapeHtml(audienceLabel_(ev.audience)));
          if (ev.manualCheck) meta.push('<i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> เจ้าหน้าที่ตรวจรายคน' + (ev.selfReport ? ' · ครูกดแจ้งได้' : ''));
          else if (ev.reviewMode === 'none') meta.push('<i class="fa-solid fa-check" aria-hidden="true"></i> ดูแค่ว่าส่งแล้ว');
          if (ev.links && ev.links.length) meta.push('<i class="fa-solid fa-link" aria-hidden="true"></i> ลิงก์ ' + ev.links.length);
        }
        if (ev.responsible && ev.responsible.users && ev.responsible.users.length) meta.push('<i class="fa-solid fa-user-check" aria-hidden="true"></i> ผู้รับผิดชอบ: ' + ev.responsible.users.map(function (u) { return escapeHtml(u.name); }).join(', ')); // 1.94
        if (!isAct && ev.sampleFiles && ev.sampleFiles.length) meta.push('<i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i> ไฟล์ตัวอย่าง ' + ev.sampleFiles.length); // 1.97 · 2.02.4 กิจกรรมแสดงเป็น "ไฟล์แนบ" ด้านบน
        if (ev.calOnly) meta.push('<i class="fa-solid fa-calendar-check" aria-hidden="true"></i> แสดงเฉพาะปฏิทินโรงเรียน'); // 1.97
        if (ev.calShow === 'none') meta.push('<i class="fa-solid fa-calendar-xmark" aria-hidden="true"></i> ไม่แสดงในปฏิทินโรงเรียน');
        var nSeries = ev.seriesId ? lastEvents.filter(function (x) { return x.seriesId === ev.seriesId; }).length : 0;
        var roundBadge = ev.seriesId ? '<span class="evl-round"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> รอบ ' + ev.roundNo + '/' + nSeries + '</span>' : '';
        var seriesActs = ev.seriesId ? '<button class="btn btn-primary btn-sm" data-series-view="' + ev.seriesId + '"><i class="fa-solid fa-list" aria-hidden="true"></i> ดูทุกรอบ (' + nSeries + ')</button><button class="btn btn-secondary btn-sm" data-add-round="' + ev.seriesId + '"><i class="fa-solid fa-plus" aria-hidden="true"></i> เพิ่มรอบ</button><button class="btn btn-danger btn-sm" data-del-series="' + ev.seriesId + '">ลบทั้งชุด</button>' : '';
        var by = ev.createdByName ? '<div class="evl-by"><i class="fa-solid fa-user-pen" aria-hidden="true"></i> เพิ่มโดย ' + escapeHtml(ev.createdByName) + (ev.createdAt ? ' · ' + formatDateThai(String(ev.createdAt).slice(0, 10)) : '') + '</div>' : '';
        var mcBtn = ev.manualCheck && !ev.seriesId ? '<button class="btn btn-success btn-sm" data-mc-ev="' + ev.id + '"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> ตรวจรายคน</button>' : ''; // 1.93
        var archBtn = canManage && ev.canEdit && isPast && archReady ? '<button class="btn btn-sm btn-arch" ' + (ev.seriesId ? 'data-arch-sid="' + ev.seriesId + '"' : 'data-arch-id="' + ev.id + '"') + '><i class="fa-solid fa-box-archive" aria-hidden="true"></i> จัดเก็บ</button>' : ''; // 2.02.5
        var hidBtn = canManage && ev.canEdit && !ev.seriesId ? (ev.hiddenAt ? '<button class="btn btn-sm btn-unhide" data-unhide-id="' + ev.id + '"><i class="fa-solid fa-eye" aria-hidden="true"></i> แสดง</button>' : '<button class="btn btn-sm btn-hide" data-hide-id="' + ev.id + '"><i class="fa-solid fa-eye-slash" aria-hidden="true"></i> ซ่อน</button>') : ''; // 2.51.0
        var acts = canManage && ev.canEdit
          ? '<div class="evl-acts">' + archBtn + mcBtn + (ev.seriesId ? seriesActs : hidBtn + '<button class="btn btn-secondary btn-sm" data-edit-id="' + ev.id + '">แก้ไข</button><button class="btn btn-danger btn-sm" data-id="' + ev.id + '">ลบ</button>') + '</div>'
          : (ev.seriesId ? '<div class="evl-acts"><button class="btn btn-secondary btn-sm" data-series-view="' + ev.seriesId + '"><i class="fa-solid fa-list" aria-hidden="true"></i> ดูทุกรอบ (' + nSeries + ')</button></div>' : '') + (canManage ? '<div class="evl-lock" title="แก้ไขได้เฉพาะผู้เพิ่ม เจ้าหน้าที่กลุ่มเจ้าของ และผู้ดูแลระบบ"><i class="fa-solid fa-lock" aria-hidden="true"></i> ดูได้อย่างเดียว</div>' : '');
        var gC = evGroupColor(evGroupOf(ev));
        var hidNote = ev.hiddenAt ? '<div class="evl-hidnote">' + (ev.hiddenNote ? '<b>' + escapeHtml(ev.hiddenNote) + '</b> · ' : '') + 'ซ่อนโดย ' + escapeHtml(ev.hiddenBy || '') + ' · ' + escapeHtml(hidWhen(ev.hiddenAt)) +
          '<br><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ระหว่างซ่อน: ครูไม่เห็นรายการนี้ในปฏิทิน หน้าแรก และการแจ้งเตือน' + (ev.attMode ? ' · เว็บเช็คชื่อเช็คได้ตามปกติ (ยกเลิกการงดชั่วคราว)' : '') + '</div>' : '';
        html += '<div class="event-list-item evl-item' + (ev.hiddenAt ? ' evl-hid' : '') + '" style="border-left:6px solid ' + (ev.hiddenAt ? '#9ca3af' : gC) + '">' +
          '<div class="event-date-chip evd' + (isAct ? ' act' : '') + (isPast ? ' past' : '') + '">' + dateChip + (isPast ? '<span class="evd-p">ผ่านไปแล้ว</span>' : '') + '</div>' +
          '<div class="evl-body">' +
            '<div class="sub-item-title"><span class="evl-tp ' + (isAct ? 'ac' : 'dl') + '"><i class="fa-solid ' + (isAct ? 'fa-flag' : 'fa-file-arrow-up') + '" aria-hidden="true"></i> ' + (isAct ? 'กิจกรรม' : 'กำหนดส่งงาน') + '</span>' + escapeHtml(ev.title) + roundBadge + (ev.hiddenAt ? ' <span class="evl-hidtag"><i class="fa-solid fa-eye-slash" aria-hidden="true"></i> ซ่อนอยู่</span>' : '') + ' ' + evOwnerBadge(ev) + '</div>' +
            (ev.message ? '<div class="sub-item-desc">' + escapeHtml(ev.message) + '</div>' : '') +
            '<div class="sub-item-meta evl-meta">' + meta.join(' · ') + '</div>' + by + hidNote +
          '</div>' + acts + '</div>';
      });
      html += listMoreHtml(Math.min(evlShown, list.length), list.length);
      wrap.innerHTML = html;
      if (srOpenId) renderSeriesAdm();
    }
    // ---- 1.92.6 ป็อปอัปรายการรอบของงานชุดเดียวกัน (แก้ไข/ลบทีละรอบ) ----
    var srOpenId = '', srModalEl = null;
    function srRounds(sid) { return lastEvents.filter(function (x) { return x.seriesId === sid; }).sort(function (a, b) { return a.roundNo - b.roundNo; }); }
    function openSeriesAdm(sid) {
      if (!srModalEl) {
        srModalEl = document.createElement('div'); srModalEl.className = 'modal-backdrop'; srModalEl.id = 'seriesAdmModal'; srModalEl.hidden = true;
        srModalEl.innerHTML = '<div class="modal-box sra-box"><button type="button" class="modal-close-x" id="sraCloseX" aria-label="ปิด">✕</button><h3 id="sraTitle"></h3><div id="sraList"></div></div>';
        document.body.appendChild(srModalEl);
        document.getElementById('sraCloseX').addEventListener('click', closeSeriesAdm);
        document.getElementById('sraList').addEventListener('click', evListClick);
      }
      srOpenId = sid; renderSeriesAdm(); showModalEl(srModalEl);
    }
    function closeSeriesAdm() { srOpenId = ''; if (srModalEl) hideModalEl(srModalEl); }
    function renderSeriesAdm() {
      var rs = srRounds(srOpenId);
      if (!rs.length) { closeSeriesAdm(); return; }
      var today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
      document.getElementById('sraTitle').textContent = rs[0].title + ' · ' + rs.length + ' รอบ';
      document.getElementById('sraList').innerHTML = rs.map(function (r) {
        var d = r.endDate && r.endDate !== r.date ? formatDateThai(r.date) + ' – ' + formatDateThai(r.endDate) : formatDateThai(r.date);
        var past = (r.endDate || r.date) < today;
        var b = canManage && r.canEdit ? '<div class="evl-acts">' + (r.manualCheck ? '<button class="btn btn-success btn-sm" data-mc-ev="' + r.id + '"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> ตรวจรายคน</button>' : '') + (r.hiddenAt ? '<button class="btn btn-sm btn-unhide" data-unhide-id="' + r.id + '"><i class="fa-solid fa-eye" aria-hidden="true"></i> แสดง</button>' : '<button class="btn btn-sm btn-hide" data-hide-id="' + r.id + '"><i class="fa-solid fa-eye-slash" aria-hidden="true"></i> ซ่อน</button>') + '<button class="btn btn-secondary btn-sm" data-edit-id="' + r.id + '">แก้ไข</button><button class="btn btn-danger btn-sm" data-id="' + r.id + '">ลบรอบนี้</button></div>' : '';
        return '<div class="event-list-item evl-item"' + (past ? ' style="opacity:.6"' : '') + '><div class="event-date-chip">' + d + '</div><div class="evl-body"><div class="sub-item-title">รอบ ' + r.roundNo + (r.roundLabel ? ' · ' + escapeHtml(r.roundLabel) : '') + (past ? ' <span class="evl-gb">ครบกำหนดแล้ว</span>' : '') + (r.hiddenAt ? ' <span class="evl-hidtag"><i class="fa-solid fa-eye-slash" aria-hidden="true"></i> ซ่อนอยู่' + (r.hiddenNote ? ' · ' + escapeHtml(r.hiddenNote) : '') + '</span>' : '') + '</div></div>' + b + '</div>';
      }).join('');
    }
    document.getElementById('evlTabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-evl]'); if (!b) return;
      evlKind = b.getAttribute('data-evl'); evlShown = LIST_PAGE;
      document.querySelectorAll('#evlTabs [data-evl]').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderEvents();
    });
    document.getElementById('evlFlt').addEventListener('change', function (e) { if (e.target.id === 'evlQ') return; evlShown = LIST_PAGE; renderEvents(); }); // 1.88: ช่องค้นหาแสดงผลตอนพิมพ์แล้ว — ไม่วาดใหม่ตอนออกจากช่อง (กดปุ่มในรายการครั้งแรกไม่ติด)
    document.getElementById('evlFlt').addEventListener('input', function (e) { if (e.target.id === 'evlQ') { clearTimeout(window.__evlQT); window.__evlQT = setTimeout(function () { evlShown = LIST_PAGE; renderEvents(); }, 220); } }); // 2.01.0: พิมพ์ค้นหาไม่วาดใหม่ทุกตัวอักษร
    document.getElementById('eventListWrap').addEventListener('click', evListClick);
    // ---- 2.51.0: ซ่อนชั่วคราว (ยังไม่มีหนังสือ / กำหนดการยังไม่แน่นอน) ----
    function hidWhen(iso) { var d = new Date(iso); if (isNaN(d)) return ''; var t = new Date(d.getTime() + 7 * 3600e3).toISOString(); return formatDateThai(t.slice(0, 10)) + ' ' + t.slice(11, 16) + ' น.'; }
    var hzModal = null, hzEv = null, hzOn = true;
    function openHideModal(ev, on) {
      if (!hzModal) {
        hzModal = document.createElement('div'); hzModal.className = 'modal-backdrop'; hzModal.id = 'evHideModal'; hzModal.hidden = true;
        hzModal.innerHTML = '<div class="modal-box"><button type="button" class="modal-close-x" data-hz-close aria-label="ปิด">✕</button><h3 id="hzTitle"></h3><div id="hzBody" style="text-align:left"></div>' +
          '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-hz-close>ยกเลิก</button><button type="button" class="btn btn-success" id="hzGo"></button></div></div>';
        document.body.appendChild(hzModal);
        hzModal.addEventListener('click', function (e) {
          if (e.target.closest('[data-hz-close]')) { hideModalEl(hzModal); return; }
          var rb = e.target.closest('input[name="hzR"]'); if (rb) { var o = document.getElementById('hzOther'); o.disabled = rb.value !== 'o'; if (!o.disabled) o.focus(); hzModal.querySelectorAll('.hz-r').forEach(function (l) { l.classList.toggle('on', l.contains(e.target.closest('label'))); }); }
        });
        document.getElementById('hzGo').addEventListener('click', hideGo);
      }
      hzEv = ev; hzOn = on;
      var when = ev.endDate && ev.endDate !== ev.date ? formatDateThai(ev.date) + ' – ' + formatDateThai(ev.endDate) : formatDateThai(ev.date);
      var sub = '<div class="hz-sub">' + escapeHtml(ev.title) + (ev.roundNo ? ' · รอบ ' + ev.roundNo : '') + ' · ' + when + '</div>';
      document.getElementById('hzTitle').innerHTML = '<i class="fa-solid fa-' + (on ? 'eye-slash' : 'eye') + '" aria-hidden="true"></i> ' + (on ? 'ซ่อน' : 'แสดง') + (ev.kind === 'activity' ? 'กิจกรรม' : 'กำหนดการ') + 'นี้';
      document.getElementById('hzGo').innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> ' + (on ? 'ซ่อน' : 'แสดง');
      document.getElementById('hzBody').innerHTML = on ? sub +
        '<div class="hz-rs"><label class="hz-r on"><input type="radio" name="hzR" value="รอหนังสือ" checked> รอหนังสือ</label><label class="hz-r"><input type="radio" name="hzR" value="รอยืนยันวันที่"> รอยืนยันวันที่</label>' +
        '<label class="hz-r"><input type="radio" name="hzR" value="o"> อื่น ๆ <input id="hzOther" maxlength="120" placeholder="พิมพ์เหตุผล" disabled></label></div>' +
        (ev.attMode ? '<div class="hz-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div>รายการนี้<b>งดการเรียนการสอน / มีผลกับการเช็คชื่อ</b> — ระหว่างซ่อน เว็บเช็คชื่อจะกลับมาเช็คได้ตามปกติ</div></div>' : '') +
        '<p class="hz-mut">ครูทั่วไปจะไม่เห็นในปฏิทิน หน้าแรก และกระดิ่ง · ข้อมูลไม่ถูกลบ กดแสดงกลับได้ทุกเมื่อ</p>'
        : sub + (ev.hiddenNote ? '<p class="hz-mut">ซ่อนไว้เพราะ: ' + escapeHtml(ev.hiddenNote) + '</p>' : '') +
        '<label class="hz-ck"><input type="checkbox" id="hzNotify" checked><span><b>แจ้งเตือนครู "' + (ev.kind === 'activity' ? 'กิจกรรม' : 'กำหนดการ') + 'ยืนยันแล้ว"</b><small>ส่งเข้ากระดิ่งของครูกลุ่มเป้าหมาย</small></span></label>' +
        '<p class="hz-mut">ถ้าวันที่เปลี่ยน กด "แก้ไข" ก่อนแล้วค่อยแสดง' + (ev.attMode ? ' · การงดเรียนกลับมาตามเดิม' : '') + '</p>';
      showModalEl(hzModal);
    }
    async function hideGo() {
      if (!hzEv) return;
      var pl = { id: hzEv.id };
      if (hzOn) { var rv = (hzModal.querySelector('input[name="hzR"]:checked') || {}).value || ''; pl.reason = rv === 'o' ? document.getElementById('hzOther').value.trim() : rv; }
      else { pl.undo = true; pl.notify = !!document.getElementById('hzNotify').checked; }
      hideModalEl(hzModal);
      var rr = await withProgress(hzOn ? 'กำลังซ่อน' : 'กำลังแสดง', function () { return apiCall('adminHideEvent', pl); }, { successLabel: hzOn ? 'ซ่อนแล้ว' : 'แสดงแล้ว' + (pl.notify ? ' · แจ้งเตือนครูแล้ว' : '') });
      if (rr.ok) loadEvents();
    }
    async function evListClick(e) {
      var abtn = e.target.closest('[data-arch-id], [data-arch-sid], [data-arch-all]'); // 2.02.5: จัดเก็บ
      if (abtn) {
        var pl = abtn.hasAttribute('data-arch-all') ? { ids: evlPastIds.ids, seriesIds: evlPastIds.sids } : abtn.hasAttribute('data-arch-sid') ? { seriesIds: [abtn.getAttribute('data-arch-sid')] } : { ids: [abtn.getAttribute('data-arch-id')] };
        var n = (pl.ids || []).length + (pl.seriesIds || []).length;
        if (abtn.hasAttribute('data-arch-all') && !(await askConfirm('จัดเก็บ ' + n + ' รายการที่ผ่านไปแล้ว?\nย้ายไปแท็บ "จัดเก็บ" · ครูยังเห็นในปฏิทินโรงเรียนและประวัติการส่งงานเหมือนเดิม · นำกลับได้ทุกเมื่อ', 'จัดเก็บรายการ'))) return;
        var ra = await withProgress('กำลังจัดเก็บ', function () { return apiCall('adminArchiveEvents', pl); }, { successLabel: 'จัดเก็บแล้ว' });
        if (ra.ok) { _tabLoaded.archive = false; loadEvents(); }
        return;
      }
      var hz = e.target.closest('button[data-hide-id], button[data-unhide-id]'); // 2.51.0: ซ่อน / แสดง
      if (hz) { var hev = lastEvents.filter(function (x) { return x.id === (hz.getAttribute('data-hide-id') || hz.getAttribute('data-unhide-id')); })[0]; if (hev) openHideModal(hev, hz.hasAttribute('data-hide-id')); return; }
      var mcb = e.target.closest('button[data-mc-ev]'); // 1.93: ตรวจรายคน
      if (mcb) { openManualCheck(mcb.getAttribute('data-mc-ev')); return; }
      var sv = e.target.closest('button[data-series-view]');
      if (sv) { openSeriesAdm(sv.getAttribute('data-series-view')); return; }
      var more = e.target.closest('[data-more]');
      if (more) { evlShown = more.getAttribute('data-more') === 'all' ? 1e9 : evlShown + LIST_PAGE; renderEvents(); return; }
      var eb = e.target.closest('button[data-edit-id]');
      if (eb) { var ev = lastEvents.filter(function (x) { return x.id === eb.getAttribute('data-edit-id'); })[0]; if (ev) { closeSeriesAdm(); startEditEvent(ev); } return; }
      var ar = e.target.closest('button[data-add-round]');
      if (ar) { openAddRound(ar.getAttribute('data-add-round')); return; }
      var ds = e.target.closest('button[data-del-series]');
      if (ds) {
        var sid = ds.getAttribute('data-del-series');
        var okS = await askConfirm('ลบทุกรอบของงานนี้? (รอบที่ครูส่งไฟล์แล้วจะไม่ถูกลบ)', 'ยืนยันการลบทั้งชุด');
        if (!okS) return;
        var rs = await withProgress('กำลังลบกำหนดการ', function () { return apiCall('adminDeleteEventSeries', { seriesId: sid }); }, { successLabel: 'ลบแล้ว' });
        if (rs.ok) { if (rs.data && rs.data.kept) showToast('ลบแล้ว ' + rs.data.deleted + ' รอบ · คงไว้ ' + rs.data.kept + ' รอบที่มีไฟล์แล้ว'); loadEvents(); }
        return;
      }
      var db = e.target.closest('button[data-id]');
      if (db) {
        var ok = await askConfirm('ลบกำหนดการนี้?', 'ยืนยันการลบกำหนดการ');
        if (!ok) return;
        var evId = db.getAttribute('data-id');
        var r = await withProgress('กำลังลบกำหนดการ', function () { return apiCall('adminDeleteEvent', { eventId: evId }); }, { successLabel: 'ลบกำหนดการแล้ว' });
        if (r.ok) { loadEvents(); }
      }
    }
    // ---------- 2.02.5: จัดเก็บ ----------
    var archReady = false, evlPastIds = { ids: [], sids: [] }, arc = { year: '', sem: '', kind: 'activity', q: '', items: [], next: 0, more: false };
    function setArchCount(n) {
      n = Number(n) || 0;
      var b = document.getElementById('archTabBtn'), c = document.getElementById('archTabCount');
      b.hidden = false; c.hidden = !n; c.textContent = n; // 2.22.4: แท็บจัดเก็บแสดงตลอด
    }
    // ---------- 2.22.4: จัดเก็บ › ประกาศ (หมดเวลาแสดงแล้ว) ----------
    var arcSub = 'cal', lastAnnLoaded = false, arcA = { year: '', kind: '', q: '' };
    function annAY(a) { var d = new Date(a.showUntil || a.createdAt); var y = d.getFullYear() + 543; return String(d.getMonth() + 1 >= 5 ? y : y - 1); } // ปีการศึกษา (เริ่ม พ.ค.)
    function annArchived() { return lastAnnouncements.filter(annEnded); }
    function updAnnArchive() {
      var n = annArchived().length; document.getElementById('arcNAnn').textContent = n;
      if (arcSub === 'ann' && document.getElementById('tab-archive').classList.contains('active')) renderAnnArchive();
    }
    function renderAnnArchive() {
      var all = annArchived(), ys = {}; all.forEach(function (a) { ys[annAY(a)] = 1; });
      var yl = Object.keys(ys).sort().reverse(), sel = document.getElementById('arcAYear');
      if (arcA.year && !ys[arcA.year]) arcA.year = '';
      if (!arcA.year && yl.length) arcA.year = yl[0];
      sel.innerHTML = yl.map(function (y) { return '<option value="' + y + '"' + (y === arcA.year ? ' selected' : '') + '>ปีการศึกษา ' + y + '</option>'; }).join('') || '<option value="">ยังไม่มีประกาศที่หมดเวลา</option>';
      document.querySelectorAll('[data-arca-kind]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-arca-kind') === arcA.kind); });
      var q = arcA.q.toLowerCase(), L = all.filter(function (a) { return annAY(a) === arcA.year && (!arcA.kind || (arcA.kind === 'pop') === !!a.popup) && (!q || (String(a.title) + ' ' + String(a.message || '')).toLowerCase().indexOf(q) !== -1); })
        .sort(function (x, y) { return String(y.showUntil).localeCompare(String(x.showUntil)); });
      document.getElementById('arcASum').textContent = arcA.year ? 'ปีการศึกษา ' + arcA.year + ' · ' + L.length + ' รายการ' : '';
      var box = document.getElementById('arcAList');
      if (!L.length) { box.innerHTML = '<div class="empty-state">' + (all.length ? 'ไม่พบประกาศตามตัวกรอง' : 'ยังไม่มีประกาศที่หมดเวลาแสดง') + '</div>'; return; }
      box.innerHTML = L.map(function (a) {
        var gi = annGroupInfo(a.department);
        return '<div class="event-list-item arc-ann" data-arca="' + escapeHtml(a.id) + '">' +
          (a.popup ? '<div class="pop-pv' + (a.hasImage ? '' : ' no') + '" data-pop-img="' + escapeHtml(a.id) + '">' + (a.hasImage && _popImgs[a.id] ? '<img src="' + _popImgs[a.id] + '" alt="" />' : '<i class="fa-solid fa-' + (a.hasImage ? 'image' : 'window-restore') + '" aria-hidden="true"></i>') + '</div>' : '') +
          '<div style="flex:1 1 220px; min-width:200px;"><div class="ann-gchip-row"><span class="ann-gchip"' + (gi.color ? ' style="--g:' + gi.color + '"' : '') + '><i class="fa-solid fa-' + (a.popup ? 'window-restore' : 'bullhorn') + '" aria-hidden="true"></i> ' + escapeHtml(gi.label) + '</span> <span class="pop-st off">' + (a.popup ? 'ป็อปอัป' : 'ส่วนบน') + ' · หมดเวลาแสดง</span></div>' +
          '<div class="sub-item-title">' + escapeHtml(a.title) + '</div>' + (a.message ? '<div class="sub-item-desc">' + escapeHtml(a.message) + '</div>' : '') +
          '<div class="sub-item-meta">' + (a.createdByName ? 'โดย ' + escapeHtml(a.createdByName) + ' · ' : '') + formatDateTimeThai(a.createdAt) + ' · สำหรับ: ' + escapeHtml(audienceLabel_(a.audience)) + '</div>' + annScheduleMeta(a) + annAttachMeta(a) + '</div>' +
          (canManage && a.canEdit ? '<div style="display:flex; gap:6px; flex-shrink:0; flex-wrap:wrap;"><button class="btn btn-secondary btn-sm" data-edit-id="' + a.id + '"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> แสดงอีกครั้ง</button><button class="btn btn-danger btn-sm" data-id="' + a.id + '">ลบ</button></div>' : '') +
          '</div>';
      }).join('');
      L.forEach(function (a) {
        if (!a.popup || !a.hasImage || _popImgs[a.id]) return;
        apiCall('adminAnnouncementImage', { id: a.id }).then(function (r) { if (!r.image) return; _popImgs[a.id] = r.image; var el = box.querySelector('[data-pop-img="' + a.id + '"]'); if (el) el.innerHTML = '<img src="' + r.image + '" alt="" />'; }).catch(function () {});
      });
      wireAnnButtons(box);
    }
    document.getElementById('arcSub').addEventListener('click', function (e) {
      var b = e.target.closest('[data-arc-sub]'); if (!b) return;
      arcSub = b.getAttribute('data-arc-sub');
      document.querySelectorAll('[data-arc-sub]').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.getElementById('arcCal').hidden = arcSub !== 'cal'; document.getElementById('arcAnn').hidden = arcSub !== 'ann';
      if (arcSub === 'ann') { if (lastAnnLoaded) renderAnnArchive(); else { document.getElementById('arcAList').innerHTML = '<div class="loading">กำลังโหลด</div>'; loadAnnouncements(); } }
      else if (!arc.items.length) loadArchive(false);
    });
    document.getElementById('arcAYear').addEventListener('change', function () { arcA.year = this.value; renderAnnArchive(); });
    document.getElementById('arcAQ').addEventListener('input', function () { var v = this.value.trim(); clearTimeout(window.__arcAQT); window.__arcAQT = setTimeout(function () { arcA.q = v; renderAnnArchive(); }, 250); });
    document.getElementById('arcAnn').addEventListener('click', function (e) { var k = e.target.closest('[data-arca-kind]'); if (k) { arcA.kind = k.getAttribute('data-arca-kind'); renderAnnArchive(); } });
    async function loadArchive(append) {
      var box = document.getElementById('arcList');
      if (!append) { arc.next = 0; box.innerHTML = '<div class="loading">กำลังโหลด</div>'; }
      try {
        var d = await apiCall('adminListArchived', { year: arc.year, semester: arc.sem, kind: arc.kind, q: arc.q, offset: arc.next });
        var ys = document.getElementById('arcYear');
        ys.innerHTML = (d.years || []).map(function (y) { return '<option value="' + escapeHtml(y) + '">ปีการศึกษา ' + escapeHtml(y) + '</option>'; }).join('') || '<option value="">ยังไม่มีรายการที่จัดเก็บ</option>';
        arc.year = d.year || ''; ys.value = arc.year;
        document.getElementById('arcNAct').textContent = (d.counts || {}).activity || 0; document.getElementById('arcNDl').textContent = (d.counts || {}).deadline || 0;
        document.querySelectorAll('[data-arc-kind]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-arc-kind') === arc.kind); });
        arc.items = append ? arc.items.concat(d.items || []) : (d.items || []); arc.next = d.nextOffset || 0; arc.more = !!d.more;
        document.getElementById('arcSum').textContent = arc.year ? 'ปีการศึกษา ' + arc.year + ' · ' + (arc.kind === 'activity' ? 'กิจกรรม' : 'กำหนดส่งงาน') + 'ที่จัดเก็บ ' + (d.total || 0) + ' รายการ' : '';
        renderArchive();
      } catch (err) { box.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>'; }
    }
    function renderArchive() {
      var box = document.getElementById('arcList');
      if (!arc.items.length) { box.innerHTML = '<div class="empty-state">' + (arc.year ? 'ไม่พบรายการที่จัดเก็บตามตัวกรอง' : 'ยังไม่มีรายการที่จัดเก็บ — กดปุ่ม "จัดเก็บ" ที่รายการที่ผ่านไปแล้วในแท็บปฏิทินส่งงาน / ปฏิทินกิจกรรม') + '</div>'; document.getElementById('arcMoreWrap').innerHTML = ''; return; }
      box.innerHTML = arc.items.map(function (ev) {
        var isAct = ev.kind === 'activity', gC = evGroupColor(evGroupOf(ev));
        var meta = [isAct ? 'สำหรับ: ' + escapeHtml(audienceLabel_(ev.audience)) : (ev.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + escapeHtml(ev.semester)) + ' ปีการศึกษา ' + escapeHtml(ev.academicYear)];
        if (ev.sampleFiles && ev.sampleFiles.length) meta.push('<i class="fa-solid fa-paperclip" aria-hidden="true"></i> ไฟล์แนบ ' + ev.sampleFiles.length);
        if (ev.links && ev.links.length) meta.push('<i class="fa-solid fa-link" aria-hidden="true"></i> ลิงก์ ' + ev.links.length);
        var acts = canManage && ev.canEdit ? '<div class="evl-acts"><button class="btn btn-secondary btn-sm" data-arc-undo="' + ev.id + '"' + (ev.seriesId ? ' data-arc-sid="' + ev.seriesId + '"' : '') + '><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> นำกลับ</button>' + (ev.seriesId ? '' : '<button class="btn btn-secondary btn-sm" data-arc-edit="' + ev.id + '">แก้ไข</button><button class="btn btn-danger btn-sm" data-arc-del="' + ev.id + '">ลบ</button>') + '</div>' : '';
        return '<div class="event-list-item evl-item" style="border-left:6px solid ' + gC + '"><div class="event-date-chip evd past' + (isAct ? ' act' : '') + '">' + evDateChipInner(ev.date, ev.endDate, 'range') + '</div>' +
          '<div class="evl-body"><div class="sub-item-title"><span class="evl-tp ' + (isAct ? 'ac' : 'dl') + '"><i class="fa-solid ' + (isAct ? 'fa-flag' : 'fa-file-arrow-up') + '" aria-hidden="true"></i> ' + (isAct ? 'กิจกรรม' : 'กำหนดส่งงาน') + '</span>' + escapeHtml(ev.title) + ' ' + evOwnerBadge(ev) + '</div>' +
          '<div class="sub-item-meta evl-meta">' + meta.join(' · ') + '</div><div class="evl-by"><i class="fa-solid fa-box-archive" aria-hidden="true"></i> จัดเก็บเมื่อ ' + escapeHtml(ev.archivedAt ? formatDateThai(ev.archivedAt) : '-') + (ev.archivedByName ? ' โดย ' + escapeHtml(ev.archivedByName) : '') + '</div></div>' + acts + '</div>';
      }).join('');
      document.getElementById('arcMoreWrap').innerHTML = arc.more ? '<button type="button" class="btn btn-secondary" data-arc-more>แสดงเพิ่มอีก 20 รายการ</button>' : '';
    }
    document.getElementById('arcYear').addEventListener('change', function () { arc.year = this.value; loadArchive(false); });
    document.getElementById('arcSem').addEventListener('change', function () { arc.sem = this.value; loadArchive(false); });
    document.getElementById('arcQ').addEventListener('input', function () { var v = this.value.trim(); clearTimeout(window.__arcQT); window.__arcQT = setTimeout(function () { arc.q = v; loadArchive(false); }, 300); });
    document.getElementById('tab-archive').addEventListener('click', async function (e) {
      var k = e.target.closest('[data-arc-kind]'); if (k) { arc.kind = k.getAttribute('data-arc-kind'); loadArchive(false); return; }
      if (e.target.closest('[data-arc-more]')) { loadArchive(true); return; }
      var u = e.target.closest('[data-arc-undo]');
      if (u) {
        var pl = u.getAttribute('data-arc-sid') ? { seriesIds: [u.getAttribute('data-arc-sid')], undo: 1 } : { ids: [u.getAttribute('data-arc-undo')], undo: 1 };
        var r = await withProgress('กำลังนำกลับ', function () { return apiCall('adminArchiveEvents', pl); }, { successLabel: 'นำกลับไปที่ปฏิทินแล้ว' });
        if (r.ok) { _tabLoaded.calendar = false; loadArchive(false); loadEvents(); }
        return;
      }
      var ed = e.target.closest('[data-arc-edit]');
      if (ed) { var ev = arc.items.filter(function (x) { return x.id === ed.getAttribute('data-arc-edit'); })[0]; if (ev) startEditEvent(ev); return; }
      var dl = e.target.closest('[data-arc-del]');
      if (dl) {
        if (!(await askConfirm('ลบกำหนดการนี้?', 'ยืนยันการลบกำหนดการ'))) return;
        var id = dl.getAttribute('data-arc-del');
        var rd = await withProgress('กำลังลบกำหนดการ', function () { return apiCall('adminDeleteEvent', { eventId: id }); }, { successLabel: 'ลบกำหนดการแล้ว' });
        if (rd.ok) loadArchive(false);
      }
    });
    async function loadEvents() {
      var wrap = document.getElementById('eventListWrap');
      try {
        var res = await Promise.all([apiCall('adminListEvents', { active: 1 }), evlTerm ? Promise.resolve(evlTerm) : currentAcademicTerm().catch(function () { return null; })]);
        var firstTime = !evlTerm;
        var d0 = res[0]; // 2.02.5: { events, archivedCount, archiveReady } (Worker รุ่นเก่า = array)
        lastEvents = Array.isArray(d0) ? d0 : (d0.events || []); evlTerm = res[1] || { year: '' };
        archReady = !Array.isArray(d0) && !!d0.archiveReady; setArchCount(Array.isArray(d0) ? 0 : d0.archivedCount);
        evlFillYears();
        if (firstTime && evlTerm.year) document.getElementById('evlYear').value = String(evlTerm.year);
        renderEvents();
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }

    // 1.61: ค่าเริ่มต้นปีการศึกษา/ภาคเรียนของกำหนดการใหม่ = ภาคเรียนปัจจุบัน (currentAcademicTerm — ตั้งเองหรืออัตโนมัติตามที่ Super Admin กำหนด)
    async function setEvCurrentTerm() {
      try {
        var t = await currentAcademicTerm();
        if (document.getElementById('evEditId').value) return; // เปิดแก้ไขอยู่ — ไม่ทับค่าเดิม
        var ys = document.getElementById('evYear'), ss = document.getElementById('evSemester');
        if (t.year && !Array.prototype.some.call(ys.options, function (o) { return o.value === String(t.year); })) {
          var o = document.createElement('option'); o.value = t.year; o.textContent = 'ปีการศึกษา ' + t.year; ys.appendChild(o);
        }
        if (t.year) ys.value = String(t.year);
        if (t.semester && Array.prototype.some.call(ss.options, function (o) { return o.value === String(t.semester); })) ss.value = String(t.semester);
      } catch (e) { /* ใช้ค่าเริ่มต้นของฟอร์ม */ }
    }
    // ---------- เพิ่ม/แก้ไขกำหนดการเป็นป็อปอัป (ตั้งแต่ V11.0 — เดิมเป็นฟอร์มฝังอยู่ในหน้า) ----------
    var eventModalEl = document.getElementById('eventModal');
    function audienceLabel_(a) { var t = audienceLabel(a, allUsers); return t === 'ทั้งหมด' ? 'ครูทุกคน' : t; }
    // ---------- 1.81: ชนิดกำหนดการ (กำหนดส่งงาน / กิจกรรม) + ฟอร์มกิจกรรม ----------
    var evActAud = createAudiencePicker(document.getElementById('evActAudPick'), { users: audUsers, departments: function () { return audDepts; } });
    var evActOwnerType = 'dept';
    function setEvKind(k) {
      document.getElementById('evKind').value = k;
      document.querySelectorAll('#evKindPick .evk-card').forEach(function (b) { var on = b.getAttribute('data-kind') === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      document.getElementById('evActivityWrap').hidden = k !== 'activity';
      document.getElementById('evDeadlineWrap').hidden = k === 'activity';
      (function () { var sf = document.getElementById('evSamplesField'), lf = document.getElementById('evLinksField'), box = document.getElementById('evActAttach'), rv = document.getElementById('evReviewField'); // 2.00.1
        if (k === 'activity') { box.appendChild(sf); box.appendChild(lf); } else if (sf.parentNode === box) { rv.parentNode.insertBefore(sf, rv); rv.parentNode.insertBefore(lf, rv); }
        var h = sf.querySelector('.hint'); if (h) { if (!h.__orig) h.__orig = h.innerHTML; h.innerHTML = k === 'activity' ? 'เช่น หนังสือเชิญ กำหนดการ หรือเอกสารที่ผู้เข้าร่วมต้องใช้ · ครูเปิดดู/ดาวน์โหลดได้จากปฏิทิน' : h.__orig; }
        var lb = sf.querySelector('label'); if (lb) lb.innerHTML = (k === 'activity' ? 'ไฟล์แนบ' : 'ฟอร์ม / ไฟล์ตัวอย่าง') + ' <span class="opt">(ไม่บังคับ · เลือกหลายไฟล์พร้อมกันได้ · สูงสุด 100 ไฟล์ · เก็บในโฟลเดอร์ของรายการนี้ใน Drive)</span>'; })();
      var editing = !!document.getElementById('evEditId').value;
      document.getElementById('evSubmitBtn').innerHTML = editing ? 'บันทึกการแก้ไข' : (k === 'activity' ? '<i class="fa-solid fa-check" aria-hidden="true"></i> เพิ่มกิจกรรม' : 'เพิ่มกำหนดการ');
      document.getElementById('createEventError').hidden = true;
    }
    document.getElementById('evKindPick').addEventListener('click', function (e) {
      var b = e.target.closest('.evk-card'); if (!b || document.getElementById('evEditId').value) return;
      setEvKind(b.getAttribute('data-kind'));
    });
    function fillActOwnerGroups(value) {
      var sel = document.getElementById('evActOwnerGroup');
      var list = evActOwnerType === 'subject' ? SUBJECT_GROUPS : audDepts;
      sel.innerHTML = '<option value="" disabled>— เลือก' + (evActOwnerType === 'subject' ? 'กลุ่มสาระการเรียนรู้' : 'กลุ่มบริหารงาน') + ' —</option>' + list.map(function (g) {
        return '<option value="' + escapeHtml(g) + '">' + escapeHtml(evActOwnerType === 'subject' ? sgLabel(g) : groupLabel(g)) + '</option>';
      }).join('');
      var def = value || (evActOwnerType === 'dept' && session && session.department && audDepts.indexOf(session.department) !== -1 ? session.department : '');
      sel.value = def; if (sel.value !== def) sel.value = '';
    }
    function setActOwnerType(t, value) {
      evActOwnerType = t === 'subject' ? 'subject' : 'dept';
      document.querySelectorAll('#evActOwnerSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-owner') === evActOwnerType); });
      fillActOwnerGroups(value);
    }
    document.getElementById('evActOwnerSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-owner]'); if (b) setActOwnerType(b.getAttribute('data-owner'));
    });
    function fillActYears(value) {
      var sel = document.getElementById('evActYear'), now = new Date().getFullYear() + 543, ys = [];
      for (var y = now + 1; y >= now - 3; y--) ys.push(String(y));
      if (value && ys.indexOf(String(value)) === -1) ys.push(String(value));
      sel.innerHTML = ys.map(function (y) { return '<option value="' + y + '">ปีการศึกษา ' + y + '</option>'; }).join('');
      if (value) sel.value = String(value);
    }
    // ปีการศึกษา/ภาคเรียนคำนวณจากวันที่เริ่มตามตารางวันเริ่มภาคเรียนในตั้งค่า (แก้เองได้)
    async function syncActTermFromDate() {
      var d = document.getElementById('evActDate').value; if (!d) return;
      var st = null; try { st = await getSiteSettings(); } catch (e) { /* ค่าเริ่มต้น */ }
      var t = trueCurrentAcademicTerm(st, new Date(d + 'T12:00:00'));
      fillActYears(t.year);
      var ss = document.getElementById('evActSem'); ss.value = t.semester; if (ss.value !== t.semester) ss.value = '2';
    }
    function syncActDatesTh() {
      var a = document.getElementById('evActDate').value, b = document.getElementById('evActEndDate').value;
      document.getElementById('evActDateTh').textContent = a ? '(' + formatDateThai(a) + ')' : '';
      document.getElementById('evActEndDateTh').textContent = b ? '(' + formatDateThai(b) + ')' : '(ไม่บังคับ)';
    }
    document.getElementById('evActDate').addEventListener('change', syncActTermFromDate);
    ['evActDate', 'evActEndDate'].forEach(function (id) { ['change', 'input'].forEach(function (t) { document.getElementById(id).addEventListener(t, syncActDatesTh); }); });
    function resetActivityForm() {
      ['evActTitle', 'evActDate', 'evActEndDate', 'evActTimeStart', 'evActTimeEnd', 'evActLocation', 'evActMessage'].forEach(function (id) { document.getElementById(id).value = ''; });
      document.getElementById('evActNotify').checked = true;
      document.getElementById('evActRepeat').checked = false;
      setAttFromEvent(null); // 1.92
      syncActDatesTh();
      evActAud.set('all');
      setActOwnerType('dept');
      currentAcademicTerm().then(function (t) { if (!document.getElementById('evEditId').value) { fillActYears(t.year); document.getElementById('evActSem').value = t.semester; } }).catch(function () { fillActYears(''); });
    }
    // ---------- 1.92: กิจกรรมกับเว็บเช็คชื่อ — วันหยุด / หยุดเรียนบางคาบ / จัดกิจกรรม (เลือกคาบรายวัน + ระดับชั้น/ห้อง) ----------
    var ATT_P = ['A', 'B', '1', '2', '3', '4', '5', '6', '7', '8'], ATT_MAX = 31;
    var evAtt = { mode: '', all: true, grades: [], rooms: [], days: {} }, attRooms = null;
    var ATT_HINT = {
      '': 'ไม่มีผลกับเว็บเช็คชื่อ',
      holiday: 'เว็บเช็คชื่อถือเป็นวันหยุดทั้งวัน (ทุกวันในช่วงที่เลือก) — ไม่ต้องเช็คชื่อ',
      noclass: 'คาบที่เลือกหยุดเรียน ไม่ต้องเช็คชื่อ (ครูเช็คได้ถ้ามีการเรียนการสอน) · ไม่ขึ้นเตือนในกระดิ่ง',
      activity: 'คาบที่เลือก ครูประจำวิชาเห็นป้ายกิจกรรม และปุ่ม "มา" เปลี่ยนเป็น "ร่วมกิจกรรม" · เช็คหรือไม่ก็ได้ (ไม่บังคับ) · ไม่ขึ้นเตือนในกระดิ่ง'
    };
    function attRangeDates() {
      var a = document.getElementById('evActDate').value, b = document.getElementById('evActEndDate').value || a;
      if (!a || b < a) return [];
      var out = [], t = Date.parse(a + 'T00:00:00Z'), e = Date.parse(b + 'T00:00:00Z');
      for (var i = 0; t <= e && i <= ATT_MAX; t += 864e5, i++) out.push(new Date(t).toISOString().slice(0, 10));
      return out;
    }
    function attDayLabel(d) { var x = new Date(d + 'T12:00:00'); return ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][x.getDay()] + ' ' + formatDateThai(d); }
    function renderAttDays() {
      var box = document.getElementById('evAttDays'); if (!box) return;
      var ds = attRangeDates();
      if (!ds.length) { box.innerHTML = '<div class="hint">เลือกวันที่เริ่มก่อน</div>'; return; }
      if (ds.length > ATT_MAX) { box.innerHTML = '<div class="hint" style="color:#be123c;">ช่วงวันยาวเกิน ' + ATT_MAX + ' วัน — เลือกคาบได้ไม่เกิน ' + ATT_MAX + ' วันต่อกิจกรรม</div>'; return; }
      box.innerHTML = ds.map(function (d, i) {
        var set = evAtt.days[d] || [], wk = [0, 6].indexOf(new Date(d + 'T12:00:00').getDay()) !== -1;
        return '<div class="att-day" data-day="' + d + '"><span class="att-dlabel' + (wk ? ' wknd' : '') + '">' + attDayLabel(d) + '</span><div class="att-chips">' +
          ATT_P.map(function (p) { return '<button type="button" class="att-chip' + (set.indexOf(p) !== -1 ? ' on' : '') + '" data-ap="' + p + '" aria-pressed="' + (set.indexOf(p) !== -1) + '">' + p + '</button>'; }).join('') +
          '</div><span class="att-tools"><button type="button" data-aday="all">ทั้งวัน</button><button type="button" data-aday="none">ล้าง</button>' + (i === 0 && ds.length > 1 ? '<button type="button" data-aday="copy" title="ข้ามเสาร์-อาทิตย์และวันหยุด">ใช้กับทุกวันเรียน</button>' : '') + '</span></div>';
      }).join('');
    }
    async function renderAttPick() {
      var box = document.getElementById('evAttPick'); box.hidden = evAtt.all; if (evAtt.all) return;
      var gChips = ['1', '2', '3', '4', '5', '6'].map(function (g) { return '<button type="button" class="att-chip' + (evAtt.grades.indexOf(g) !== -1 ? ' on' : '') + '" data-ag="' + g + '">ม.' + g + ' ทั้งระดับ</button>'; }).join('');
      box.innerHTML = '<div class="att-chips" style="margin-top:8px;">' + gChips + '</div><div id="evAttRooms" style="margin-top:6px;"><div class="hint">กำลังโหลดรายชื่อห้องจากเว็บเช็คชื่อ</div></div>';
      if (!attRooms) { try { var r = await apiCall('attRoomList', {}); attRooms = r.rooms || []; } catch (e) { attRooms = []; } }
      var rb = document.getElementById('evAttRooms'); if (!rb) return;
      if (!attRooms.length) { rb.innerHTML = '<div class="hint">เลือกรายห้องไม่ได้ (ยังไม่ได้เชื่อมเว็บเช็คชื่อ) — เลือกเป็นระดับชั้นได้</div>'; return; }
      var byG = {}; attRooms.forEach(function (r) { var g = (/^m(\d)_/.exec(r.roomId) || [])[1] || '?'; (byG[g] = byG[g] || []).push(r); });
      rb.innerHTML = Object.keys(byG).sort().map(function (g) {
        var whole = evAtt.grades.indexOf(g) !== -1;
        return '<div class="att-grade-row"><span>ม.' + g + '</span>' + byG[g].map(function (r) { var on = whole || evAtt.rooms.indexOf(r.roomId) !== -1; return '<button type="button" class="att-chip' + (on ? ' on' : '') + '" data-ar="' + r.roomId + '"' + (whole ? ' disabled' : '') + '>' + escapeHtml(r.roomName) + '</button>'; }).join('') + '</div>';
      }).join('');
    }
    function renderAtt() {
      var of = document.getElementById('evActOwnerField'); if (of) of.hidden = evAtt.mode === 'holiday'; // 1.96.4
      document.querySelectorAll('#evAttMode [data-att]').forEach(function (b) { var on = b.getAttribute('data-att') === evAtt.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      document.querySelectorAll('#evAttScope [data-scope]').forEach(function (b) { var on = (b.getAttribute('data-scope') === 'all') === evAtt.all; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      document.getElementById('evAttHint').textContent = ATT_HINT[evAtt.mode];
      document.getElementById('evAttDetail').hidden = !evAtt.mode;
      document.getElementById('evAttDaysBox').hidden = evAtt.mode !== 'noclass' && evAtt.mode !== 'activity';
      document.getElementById('evAttDaysWord').textContent = evAtt.mode === 'noclass' ? 'หยุดเรียน' : 'จัดกิจกรรม';
      if (evAtt.mode) { renderAttPick(); renderAttDays(); }
    }
    function setAttFromEvent(ev) {
      var mode = ev ? (ev.attMode || (ev.noClass ? 'holiday' : '')) : '', pl = (ev && ev.attPlan) || {};
      evAtt = { mode: mode, all: !(pl.grades || []).length && !(pl.rooms || []).length, grades: (pl.grades || []).slice(), rooms: (pl.rooms || []).slice(), days: {} };
      if (ev && Array.isArray(pl.days)) { var t0 = Date.parse(ev.date + 'T00:00:00Z'); pl.days.forEach(function (d, i) { evAtt.days[new Date(t0 + i * 864e5).toISOString().slice(0, 10)] = (d || []).slice(); }); }
      renderAtt();
    }
    function attPlanPayload() {
      if (!evAtt.mode) return null;
      var plan = { grades: evAtt.all ? [] : evAtt.grades.slice(), rooms: evAtt.all ? [] : evAtt.rooms.filter(function (r) { return evAtt.grades.indexOf((/^m(\d)_/.exec(r) || [])[1]) === -1; }) };
      if (evAtt.mode !== 'holiday') plan.days = attRangeDates().map(function (d) { return (evAtt.days[d] || []).slice(); });
      return plan;
    }
    function attCheck() {
      if (!evAtt.mode) return '';
      if (!evAtt.all && !evAtt.grades.length && !evAtt.rooms.length) return 'กรุณาเลือกระดับชั้นหรือห้องที่เกี่ยวข้อง (หรือเลือก "ทั้งโรงเรียน")';
      if (evAtt.mode === 'holiday') return '';
      var ds = attRangeDates();
      if (ds.length > ATT_MAX) return 'เลือกคาบได้ไม่เกิน ' + ATT_MAX + ' วันต่อกิจกรรม — แบ่งเป็นหลายกิจกรรม';
      if (!ds.some(function (d) { return (evAtt.days[d] || []).length; })) return 'กรุณาเลือกคาบที่' + (evAtt.mode === 'activity' ? 'จัดกิจกรรม' : 'หยุดเรียน') + 'อย่างน้อย 1 คาบ';
      return '';
    }
    document.getElementById('evAttMode').addEventListener('click', function (e) { var b = e.target.closest('[data-att]'); if (!b) return; evAtt.mode = b.getAttribute('data-att'); renderAtt(); });
    document.getElementById('evAttScope').addEventListener('click', function (e) { var b = e.target.closest('[data-scope]'); if (!b) return; evAtt.all = b.getAttribute('data-scope') === 'all'; renderAtt(); });
    document.getElementById('evAttPick').addEventListener('click', function (e) {
      var g = e.target.closest('[data-ag]'), r = e.target.closest('[data-ar]');
      if (g) { var gv = g.getAttribute('data-ag'), i = evAtt.grades.indexOf(gv); if (i === -1) evAtt.grades.push(gv); else evAtt.grades.splice(i, 1); renderAttPick(); }
      else if (r && !r.disabled) { var rv = r.getAttribute('data-ar'), j = evAtt.rooms.indexOf(rv); if (j === -1) evAtt.rooms.push(rv); else evAtt.rooms.splice(j, 1); r.classList.toggle('on', j === -1); }
    });
    document.getElementById('evAttDays').addEventListener('click', function (e) {
      var row = e.target.closest('[data-day]'); if (!row) return;
      var d = row.getAttribute('data-day'), set = evAtt.days[d] = evAtt.days[d] || [];
      var c = e.target.closest('[data-ap]'), t = e.target.closest('[data-aday]');
      if (c) { var p = c.getAttribute('data-ap'), k = set.indexOf(p); if (k === -1) set.push(p); else set.splice(k, 1); c.classList.toggle('on', k === -1); c.setAttribute('aria-pressed', k === -1 ? 'true' : 'false'); return; }
      if (!t) return;
      var a = t.getAttribute('data-aday');
      if (a === 'all') evAtt.days[d] = ATT_P.slice();
      else if (a === 'none') evAtt.days[d] = [];
      else if (a === 'copy') attRangeDates().forEach(function (x) { evAtt.days[x] = x !== d && isNoClassDay(x) ? [] : set.slice(); }); // 2.34.6: ข้ามเสาร์-อาทิตย์ / วันหยุด
      renderAttDays();
    });
    ['evActDate', 'evActEndDate'].forEach(function (id) { document.getElementById(id).addEventListener('change', function () { if (evAtt.mode === 'noclass' || evAtt.mode === 'activity') renderAttDays(); }); });

    // ---------- 1.88: ส่งกี่รอบ / การตรวจ / ลิงก์แนบ ----------
    var evRMode = 'once', evRvMode = '', evEditing = null;
    function ymNow(off) { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
    (function fillMonthSelects() {
      var opts = '';
      for (var i = -12; i <= 24; i++) { var ym = ymNow(i), y = Number(ym.slice(0, 4)), m = Number(ym.slice(5)); opts += '<option value="' + ym + '">' + TH_MONTHS_FULL[m - 1] + ' ' + (y + 543) + '</option>'; }
      document.getElementById('evMFrom').innerHTML = opts; document.getElementById('evMTo').innerHTML = opts;
      var due = '<option value="last">วันสุดท้ายของเดือน</option>';
      for (var d = 1; d <= 31; d++) due += '<option value="' + d + '">วันที่ ' + d + ' ของเดือน</option>';
      document.getElementById('evMDue').innerHTML = due;
    })();
    function evCat() { var id = document.getElementById('evCategory').value; return eventCategories.filter(function (c) { return c.id === id; })[0] || null; }
    function custRow(v) { return '<div class="ev-cust-row"><b></b><input type="date" value="' + escapeHtml(v || '') + '" /><button type="button" class="ev-x" data-cust-rm aria-label="ลบรอบนี้"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'; }
    function custNumber() { Array.prototype.forEach.call(document.querySelectorAll('#evCustomList .ev-cust-row b'), function (b, i) { b.textContent = 'รอบ ' + (i + 1); }); }
    function evRoundsSpec() {
      if (evRMode === 'monthly') return { mode: 'monthly', fromMonth: document.getElementById('evMFrom').value, toMonth: document.getElementById('evMTo').value, dueDay: document.getElementById('evMDue').value };
      if (evRMode === 'custom') return { mode: 'custom', dates: Array.prototype.map.call(document.querySelectorAll('#evCustomList input'), function (x) { return x.value; }).filter(Boolean) };
      return { mode: 'once' };
    }
    function renderEvRounds() {
      document.querySelectorAll('#evRoundSeg [data-rmode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rmode') === evRMode); });
      document.getElementById('evMonthly').hidden = evRMode !== 'monthly';
      document.getElementById('evCustom').hidden = evRMode !== 'custom';
      document.getElementById('evOnceDates').hidden = evRMode === 'monthly';
      document.getElementById('evEndDateField').hidden = evRMode === 'custom';
      document.getElementById('evDateLbl').textContent = evRMode === 'custom' ? 'เริ่มส่งรอบแรกได้ตั้งแต่ (ไม่บังคับ)' : (evEditing && evEditing.seriesId ? 'เริ่มส่งได้' : 'วันที่เริ่มต้น');
      var pv = document.getElementById('evRoundPreview');
      var rs = previewRounds(evRoundsSpec(), document.getElementById('evDate').value);
      if (evRMode === 'once' || !rs.length) { pv.hidden = true; pv.innerHTML = ''; }
      else {
        var c = evCat(), nm = c ? c.name : 'ชื่องาน';
        pv.hidden = false;
        pv.innerHTML = rs.map(function (r, i) { return '<span class="ev-rd"><b>รอบ ' + (i + 1) + '</b> ' + escapeHtml(formatDateThai(r.endDate)) + '</span>'; }).join('') +
          '<div class="hint">รวม ' + rs.length + ' รอบ' + (rs.length > 24 ? ' (เกิน 24 รอบ — ลดช่วงเดือนลง)' : '') + ' · ในปฏิทินแสดงเป็น "' + escapeHtml(nm + ' (' + rs[0].label + ')') + '" … · ส่งหลังกำหนดได้ (ขึ้น "เกินกำหนด")</div>';
      }
      var multi = evRMode !== 'once' || (evEditing && evEditing.seriesId);
      document.getElementById('evRvLbl').textContent = multi ? 'ตรวจทีละรอบ' : 'ตรวจงาน';
      var c2 = evCat();
      document.getElementById('evReviewField').hidden = !!(c2 && c2.noSubmission);
      paintBookRange();
      document.querySelectorAll('#evReviewSeg [data-rvmode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rvmode') === evRvMode); });
    }
    // 2.38.4: สมุดโฮมรูม (งานตามห้องแบบที่ 1) — ช่วงของเล่ม แยกจากช่วงส่ง (วันที่เริ่มต้น – วันที่สิ้นสุด)
    function paintBookRange() {
      var c = evCat(), w = document.getElementById('evBookWrap'), on = !!(c && c.roomMode === 1 && evRMode === 'once');
      w.hidden = !on; if (!on) return;
      var a = document.getElementById('evBookFrom').value, b = document.getElementById('evBookTo').value;
      document.getElementById('evBookHint').innerHTML = a && b
        ? '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> เล่มรวมบันทึก ' + escapeHtml(formatDateThai(a)) + ' – ' + escapeHtml(formatDateThai(b)) + ' · ครูส่งได้ตามช่วงวันที่ด้านบน (เริ่มส่งได้ – วันที่สิ้นสุด) · ส่งหลังวันที่สิ้นสุด = เกินกำหนด'
        : 'ว่าง = แบบเดิม: เล่มทั้งเดือน (ตามชื่อรอบ หรือเดือนของวันที่สิ้นสุด) · ส่งได้ตั้งแต่วันที่ 1 ของเดือนถัดไป ถึง 7 วันหลังสิ้นเดือน';
    }
    ['evBookFrom', 'evBookTo'].forEach(function (id) { document.getElementById(id).addEventListener('change', paintBookRange); });
    document.getElementById('evRoundSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rmode]'); if (!b) return;
      evRMode = b.getAttribute('data-rmode');
      if (evRMode === 'custom' && !document.querySelector('#evCustomList .ev-cust-row')) { document.getElementById('evCustomList').innerHTML = custRow('') + custRow(''); custNumber(); }
      renderEvRounds();
    });
    document.getElementById('evReviewSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-rvmode]'); if (!b) return; evRvMode = b.getAttribute('data-rvmode'); renderEvRounds(); });
    ['evMFrom', 'evMTo', 'evMDue', 'evCategory', 'evDate'].forEach(function (id) { document.getElementById(id).addEventListener('change', renderEvRounds); });
    document.getElementById('evCustomList').addEventListener('change', renderEvRounds);
    document.getElementById('evCustomList').addEventListener('click', function (e) { var b = e.target.closest('[data-cust-rm]'); if (!b) return; b.closest('.ev-cust-row').remove(); custNumber(); renderEvRounds(); });
    document.getElementById('evCustomAdd').addEventListener('click', function () {
      if (document.querySelectorAll('#evCustomList .ev-cust-row').length >= 24) { showToast('ตั้งได้ไม่เกิน 24 รอบ', true); return; }
      document.getElementById('evCustomList').insertAdjacentHTML('beforeend', custRow('')); custNumber();
    });
    // ลิงก์แนบ
    function linkRow(l) { return '<div class="ev-link-row"><input type="url" class="ev-link-url" placeholder="https://… (วางลิงก์ยาวได้)" value="' + escapeHtml((l && l.url) || '') + '" aria-label="ลิงก์" /><input type="text" class="ev-link-lbl" maxlength="60" placeholder="ข้อความบนปุ่ม เช่น ตอบแบบฟอร์ม" value="' + escapeHtml((l && l.label) || '') + '" aria-label="ข้อความบนปุ่ม" /><button type="button" class="ev-x" data-link-rm aria-label="ลบลิงก์"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'; }
    function setEvLinks(list) { document.getElementById('evLinks').innerHTML = (list || []).map(linkRow).join(''); syncLinkAdd(); }
    function syncLinkAdd() { document.getElementById('evLinkAdd').hidden = document.querySelectorAll('#evLinks .ev-link-row').length >= 3; }
    function getEvLinks() { return Array.prototype.map.call(document.querySelectorAll('#evLinks .ev-link-row'), function (r) { return { url: r.querySelector('.ev-link-url').value.trim(), label: r.querySelector('.ev-link-lbl').value.trim() }; }).filter(function (l) { return l.url || l.label; }); }
    document.getElementById('evLinkAdd').addEventListener('click', function () { document.getElementById('evLinks').insertAdjacentHTML('beforeend', linkRow(null)); syncLinkAdd(); var ins = document.querySelectorAll('#evLinks .ev-link-url'); ins[ins.length - 1].focus(); });
    document.getElementById('evLinks').addEventListener('click', function (e) { var b = e.target.closest('[data-link-rm]'); if (!b) return; b.closest('.ev-link-row').remove(); syncLinkAdd(); });
    function resetEvRounds(ev) {
      evEditing = ev || null;
      evRMode = 'once'; evRvMode = ev && ev.reviewMode === 'none' ? 'none' : '';
      document.getElementById('evMFrom').value = ymNow(0); document.getElementById('evMTo').value = ymNow(4); document.getElementById('evMDue').value = 'last';
      document.getElementById('evCustomList').innerHTML = '';
      setEvLinks(ev ? ev.links : []);
      var series = !!(ev && ev.seriesId);
      document.getElementById('evRoundsField').hidden = !!ev; // แก้ไขแล้วเปลี่ยนจำนวนรอบไม่ได้ (เพิ่มรอบได้จากรายการ)
      var info = document.getElementById('evRoundInfo');
      info.hidden = !series;
      document.getElementById('evApplySeriesWrap').hidden = !series;
      document.getElementById('evApplySeries').checked = false;
      ['evCategory', 'evYear', 'evSemester'].forEach(function (id) { document.getElementById(id).disabled = series; });
      if (series) {
        var n = lastEvents.filter(function (x) { return x.seriesId === ev.seriesId; }).length;
        info.innerHTML = '<i class="fa-solid fa-layer-group" aria-hidden="true"></i> <b>รอบที่ ' + ev.roundNo + '</b> ของงานนี้ (ทั้งหมด ' + n + ' รอบ) — เพิ่ม/ลบรอบได้จากรายการกำหนดการ' +
          '<div class="field"><label for="evRoundLabel">ชื่อรอบ</label><input id="evRoundLabel" type="text" maxlength="40" value="' + escapeHtml(ev.roundLabel || '') + '" /></div>';
      } else info.innerHTML = '';
      renderEvRounds();
    }
    // 1.88: เพิ่มรอบ
    var roundModalEl = document.getElementById('roundModal'), addRoundSeries = '';
    function openAddRound(sid) {
      addRoundSeries = sid;
      var rounds = lastEvents.filter(function (x) { return x.seriesId === sid; }).sort(function (a, b) { return a.roundNo - b.roundNo; });
      var last = rounds[rounds.length - 1];
      var monthly = rounds.length && rounds.every(function (r) { return /^[^\s]+ \d{4}$/.test(r.roundLabel || '') && r.date.slice(8) === '01'; });
      var start = '', end = '', label = 'ครั้งที่ ' + (rounds.length + 1);
      if (last) {
        if (monthly) {
          var d = new Date(Date.parse(last.endDate.slice(0, 7) + '-01T00:00:00Z')); d.setUTCMonth(d.getUTCMonth() + 1);
          var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, ld = new Date(Date.UTC(y, m, 0)).getUTCDate(), dueD = Math.min(Number(last.endDate.slice(8)), ld);
          if (Number(last.endDate.slice(8)) === new Date(Date.UTC(Number(last.endDate.slice(0, 4)), Number(last.endDate.slice(5, 7)), 0)).getUTCDate()) dueD = ld;
          start = y + '-' + String(m).padStart(2, '0') + '-01'; end = y + '-' + String(m).padStart(2, '0') + '-' + String(dueD).padStart(2, '0'); label = monthLabelTh(end);
        } else { start = new Date(Date.parse(last.endDate + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10); }
      }
      document.getElementById('rdLabel').value = label; document.getElementById('rdDate').value = start; document.getElementById('rdEnd').value = end;
      document.getElementById('roundModalTitle').textContent = 'เพิ่มรอบ: ' + (last ? last.categoryName : '');
      document.getElementById('roundModalError').hidden = true;
      showModalEl(roundModalEl);
    }
    function closeAddRound() { hideModalEl(roundModalEl); }
    document.getElementById('roundModalCloseX').addEventListener('click', closeAddRound);
    document.getElementById('roundModalClose').addEventListener('click', closeAddRound);
    document.getElementById('roundModalOk').addEventListener('click', async function () {
      var eb = document.getElementById('roundModalError'); eb.hidden = true;
      var pl = { seriesId: addRoundSeries, label: document.getElementById('rdLabel').value.trim(), date: document.getElementById('rdDate').value, endDate: document.getElementById('rdEnd').value };
      if (!pl.endDate) { eb.textContent = 'กรุณาเลือกวันครบกำหนด'; eb.hidden = false; return; }
      if (pl.date && pl.endDate < pl.date) { eb.textContent = 'วันครบกำหนดต้องไม่อยู่ก่อนวันเริ่มส่ง'; eb.hidden = false; return; }
      var r = await withProgress('กำลังเพิ่มรอบ', function () { return apiCall('adminAddEventRound', pl); }, { successLabel: 'เพิ่มรอบแล้ว' });
      if (r.ok) { closeAddRound(); loadEvents(); } else { eb.textContent = r.error.message; eb.hidden = false; }
    });
    // ---------- 1.93: ปฏิทินโรงเรียน (การแสดง + ผู้รับผิดชอบ) + งานตรวจรายคน ----------
    var evScMode = 'last';
    var evResp = createResponsiblePicker(document.getElementById('evRespPick'), { users: audUsers, placeholder: function () { return 'ว่าง = ' + (evRespDefault() || 'กลุ่มเจ้าของงาน'); } });
    function evIsAct() { return document.getElementById('evKind').value === 'activity'; }
    function evRespDefault() {
      if (evIsAct()) { var g = document.getElementById('evActOwnerGroup').value; return g ? (evActOwnerType === 'subject' ? sgLabel(g) : groupLabel(g)) : ''; }
      var c = evCat(); return c && c.department ? groupLabel(c.department) : '';
    }
    function evScRange() {
      if (evIsAct()) return { a: document.getElementById('evActDate').value, b: document.getElementById('evActEndDate').value || document.getElementById('evActDate').value };
      return { a: document.getElementById('evDate').value, b: document.getElementById('evEndDate').value || document.getElementById('evDate').value };
    }
    function renderEvSc() {
      document.querySelectorAll('#evScSeg [data-sc]').forEach(function (b) { var on = b.getAttribute('data-sc') === evScMode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      var r = evScRange(), h = '';
      var multi = !evIsAct() && (evRMode !== 'once' || (evEditing && evEditing.seriesId));
      if (evScMode === 'none') h = 'ไม่แสดงรายการนี้ในหน้าปฏิทินโรงเรียน (ยังแสดงในปฏิทินหน้าแรกตามเดิม)';
      else if (multi) h = { first: 'แต่ละรอบแสดงในวันแรกที่ส่งได้', last: 'แต่ละรอบแสดงในวันครบกำหนด', ends: 'แต่ละรอบแสดงทั้งวันแรกที่ส่งได้และวันครบกำหนด', range: 'แต่ละรอบแสดงเป็นช่วงวันที่ส่งได้' }[evScMode];
      else if (!r.a) h = { first: 'แสดงเฉพาะวันแรก', last: 'แสดงเฉพาะวันสุดท้าย', ends: 'แสดงวันแรกและวันสุดท้าย (2 แถวในตาราง)', range: 'แสดงทุกวันในช่วง (แถวเดียวในตาราง)' }[evScMode];
      else if (r.b === r.a) h = 'แสดงวันที่ ' + formatDateThai(r.a);
      else h = evScMode === 'first' ? 'แสดงวันที่ ' + formatDateThai(r.a) + ' (ช่วง ' + formatDateThai(r.a) + ' – ' + formatDateThai(r.b) + ')' : evScMode === 'last' ? 'แสดงวันที่ ' + formatDateThai(r.b) + ' พร้อมวงเล็บบอกช่วง ' + formatDateThai(r.a) + ' – ' + formatDateThai(r.b) : evScMode === 'ends' ? 'แสดง 2 วัน: ' + formatDateThai(r.a) + ' (วันแรก) และ ' + formatDateThai(r.b) + ' (วันสุดท้าย)' : 'แสดงเป็นช่วง ' + formatDateThai(r.a) + ' – ' + formatDateThai(r.b);
      document.getElementById('evScHint').textContent = h;
      document.getElementById('evRespHint').textContent = evIsAct() ? 'แสดงในคอลัมน์ผู้รับผิดชอบของปฏิทินโรงเรียน (ว่าง = กลุ่มเจ้าของกิจกรรม)' : 'ครูที่เลือกจากรายชื่อจะเห็นงานนี้ในหน้า "สรุปการส่งงาน" (เฉพาะงานที่รับผิดชอบ) และตรวจงาน/ตรวจรับได้ · ช่องข้อความใช้แสดงในปฏิทินโรงเรียน (ว่าง = กลุ่มเจ้าของงาน)';
      var c = evCat();
      document.getElementById('evSelfReportWrap').hidden = evIsAct() || !(c && c.manualCheck);
      evResp.refresh();
    }
    // 1.95: สีของกิจกรรม — '' = สุ่ม (Worker สุ่มจากชุดสีเดียวกันตอนบันทึก)
    var EV_COLORS = ['#0891b2', '#ea580c', '#ca8a04', '#16a34a', '#0d9488', '#0284c7', '#4f46e5', '#9333ea', '#db2777', '#64748b'], evColor = '';
    function renderEvColor() {
      var cs = EV_COLORS.slice(); if (evColor && cs.indexOf(evColor) === -1) cs.push(evColor);
      document.getElementById('evActColor').innerHTML = '<button type="button" class="ev-col-rnd' + (evColor ? '' : ' on') + '" data-evc="" role="radio" aria-checked="' + !evColor + '"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> อัตโนมัติ</button>' +
        cs.map(function (c) { return '<button type="button" class="ev-col-sw' + (c === evColor ? ' on' : '') + '" data-evc="' + c + '" style="--c:' + c + '" role="radio" aria-checked="' + (c === evColor) + '" aria-label="สี ' + c + '"></button>'; }).join('') +
        '<label class="ev-col-own" title="เลือกสีเอง"><i class="fa-solid fa-eye-dropper" aria-hidden="true"></i><input type="color" id="evColorOwn" value="' + (evColor || '#4f46e5') + '" aria-label="เลือกสีเอง" /></label>';
    }
    document.getElementById('evActColor').addEventListener('click', function (e) { var b = e.target.closest('[data-evc]'); if (!b) return; evColor = b.getAttribute('data-evc'); renderEvColor(); });
    document.getElementById('evActColor').addEventListener('change', function (e) { if (e.target.id === 'evColorOwn') { evColor = e.target.value.toLowerCase(); if (isReddish(evColor)) { evColor = '#b45309'; showToast('สีแดงสงวนไว้สำหรับวันหยุด — เปลี่ยนเป็นสีส้มอิฐแทน'); } renderEvColor(); } });
    document.getElementById('evScSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-sc]'); if (!b) return; evScMode = b.getAttribute('data-sc'); renderEvSc(); });
    ['evDate', 'evEndDate', 'evActDate', 'evActEndDate', 'evCategory', 'evActOwnerGroup'].forEach(function (id) { ['change', 'input'].forEach(function (t) { document.getElementById(id).addEventListener(t, renderEvSc); }); });
    document.getElementById('evActOwnerSeg').addEventListener('click', function () { setTimeout(renderEvSc, 0); });
    document.getElementById('evRoundSeg').addEventListener('click', function () { setTimeout(renderEvSc, 0); });
    function setEvExtras(ev, kind) {
      evScMode = (ev && ev.calShow) || (kind === 'activity' ? 'range' : 'last');
      evColor = (ev && ev.color) || ''; renderEvColor();
      evResp.set(ev && ev.responsible ? ev.responsible : null);
      document.getElementById('evSelfReport').checked = !!(ev && ev.selfReport);
      document.getElementById('evCalOnly').checked = !!(ev && ev.calOnly); // 1.97
      evQ = []; evSamples = ev && ev.sampleFiles ? ev.sampleFiles.map(function (f) { return Object.assign({}, f); }) : []; evSfTag = (evSamples.filter(function (f) { return f.tag; })[0] || {}).tag || Math.random().toString(36).slice(2, 8); renderEvSamples(); evCalOnlySync();
      renderEvSc();
    }
    // ---- 1.97: ฟอร์ม/ไฟล์ตัวอย่าง ----
    var evSamples = [], evSampleBusy = false, evSfTag = ''; // 2.01.0: evSfTag = รหัสโฟลเดอร์ของรายการนี้
    function sampleIcon(f) { return fileTypeIconHtml(f.name, f.mime, 'sm'); }
    // 2.02.4: อัปหลายไฟล์พร้อมกัน (สูงสุด 100) — ทยอยส่งครั้งละ 2 ไฟล์ · ไม่สำเร็จกดลองใหม่ได้ · ลากไฟล์มาวางได้
    var EV_SMP_MAX = 100, evQ = [];
    function renderEvSamples() {
      var box = document.getElementById('evSamples');
      var many = evSamples.length > 12;
      var rows = evSamples.map(function (f, i) {
        return '<div class="ev-sample">' + sampleIcon(f) + '<div class="ev-sample-t"><a href="' + escapeHtml(f.url) + '" target="_blank" rel="noopener">' + escapeHtml(f.name) + '</a>' +
          (many ? '' : '<input type="text" maxlength="80" data-smp-note="' + i + '" placeholder="คำอธิบายสั้น เช่น ฟอร์มให้ดาวน์โหลดไปกรอก (ไม่บังคับ)" value="' + escapeHtml(f.note || '') + '" />') + '</div>' +
          '<button type="button" class="ev-x" data-smp-del="' + i + '" title="เอาไฟล์นี้ออก" aria-label="เอาไฟล์นี้ออก"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>';
      }).join('');
      var q = evQ.filter(function (x) { return x.st !== 'done'; });
      var qh = q.map(function (x, i) {
        return '<div class="ev-sample ev-q ' + x.st + '"><i class="fa-solid ' + (x.st === 'err' ? 'fa-circle-exclamation' : x.st === 'run' ? 'fa-spinner fa-spin' : 'fa-clock') + '" aria-hidden="true"></i><div class="ev-sample-t"><b>' + escapeHtml(x.file.name) + '</b><small>' + (x.st === 'err' ? escapeHtml(x.err || 'ไม่สำเร็จ') : x.st === 'run' ? 'กำลังอัปโหลด…' : 'รอคิว') + '</small></div>' +
          (x.st === 'err' ? '<button type="button" class="linklike" data-smp-retry="' + evQ.indexOf(x) + '">ลองใหม่</button>' : '') + '</div>';
      }).join('');
      var nRun = evQ.filter(function (x) { return x.st === 'run' || x.st === 'wait'; }).length;
      box.innerHTML = (evSamples.length ? '<div class="ev-smp-sum"><i class="fa-solid fa-paperclip" aria-hidden="true"></i> ไฟล์แนบ ' + evSamples.length + ' ไฟล์' + (nRun ? ' · กำลังอัปอีก ' + nRun + ' ไฟล์' : '') + (many ? '<small>ไฟล์เยอะ — ช่องคำอธิบายรายไฟล์ซ่อนไว้</small>' : '') + '</div>' : '') +
        '<div class="ev-smp-list' + (many ? ' scroll' : '') + '">' + rows + '</div>' + qh;
      evSampleBusy = nRun > 0;
      var add = document.getElementById('evSampleAdd');
      add.hidden = evSamples.length + nRun >= EV_SMP_MAX;
      add.innerHTML = '<i class="fa-solid fa-upload" aria-hidden="true"></i> ' + (evSamples.length ? 'เพิ่มไฟล์' : 'อัปโหลดไฟล์') + ' <small>(เลือกได้หลายไฟล์)</small>';
    }
    document.getElementById('evSamples').addEventListener('input', function (e) { var n = e.target.closest('[data-smp-note]'); if (n) evSamples[Number(n.getAttribute('data-smp-note'))].note = n.value; });
    document.getElementById('evSamples').addEventListener('click', function (e) {
      var r = e.target.closest('[data-smp-retry]'); if (r) { var x = evQ[Number(r.getAttribute('data-smp-retry'))]; if (x) { x.st = 'wait'; x.err = ''; evPump(); } return; }
      var d = e.target.closest('[data-smp-del]'); if (!d) return; evSamples.splice(Number(d.getAttribute('data-smp-del')), 1); renderEvSamples();
    });
    document.getElementById('evSampleAdd').addEventListener('click', function () { document.getElementById('evSampleInput').click(); });
    function evQueueFiles(list) {
      var files = Array.from(list || []); if (!files.length) return;
      var room = EV_SMP_MAX - evSamples.length - evQ.filter(function (x) { return x.st === 'run' || x.st === 'wait'; }).length;
      if (files.length > room) { showToast('แนบได้สูงสุด ' + EV_SMP_MAX + ' ไฟล์ต่อรายการ — เพิ่มได้อีก ' + Math.max(0, room) + ' ไฟล์', true); files = files.slice(0, Math.max(0, room)); }
      files.forEach(function (f) { evQ.push({ file: f, st: 'wait', err: '' }); });
      evPump();
    }
    var evPumping = 0;
    function evPump() {
      renderEvSamples();
      while (evPumping < 2) {
        var x = evQ.filter(function (y) { return y.st === 'wait'; })[0]; if (!x) break;
        x.st = 'run'; evPumping++;
        evUploadOne(x).then(function (it) { it.st = 'done'; }, function (err) { this.st = 'err'; this.err = err.message; }.bind(x)).then(function () { evPumping--; evPump(); });
      }
      if (!evPumping && evQ.length && evQ.every(function (y) { return y.st === 'done'; })) evQ = [];
      renderEvSamples();
    }
    async function evUploadOne(x) {
      var file = x.file;
      var prep = await apiCall('sampleUploadPrepare', { fileName: file.name, mimeType: file.type, fileSize: file.size, academicYear: document.getElementById(evIsAct() ? 'evActYear' : 'evYear').value, folderTag: evSfTag, folderTitle: (document.getElementById(evIsAct() ? 'evActTitle' : 'evTitle') || {}).value || '', direct: 1, origin: location.origin });
      var res = await sendPreparedFile(prep, file, { filename: prep.uploadFileName || file.name, mimeType: file.type });
      var f = await apiCall('sampleUploadFinalize', { sampleId: prep.sampleId, fileId: res.fileId, fileUrl: res.url, directUrl: res.directUrl, fileName: prep.uploadFileName || file.name, mimeType: file.type, via: res.via, fallbackReason: res.fallbackReason || '' });
      f.tag = prep.folderTag || evSfTag; evSamples.push(f);
      return x;
    }
    document.getElementById('evSampleInput').addEventListener('change', function (e) { var fs = e.target.files; evQueueFiles(fs); e.target.value = ''; });
    (function () { // ลากไฟล์มาวางในช่องไฟล์แนบ
      var fld = document.getElementById('evSamplesField');
      fld.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) { e.preventDefault(); fld.classList.add('drop-on'); } });
      fld.addEventListener('dragleave', function () { fld.classList.remove('drop-on'); });
      fld.addEventListener('drop', function (e) { e.preventDefault(); fld.classList.remove('drop-on'); if (e.dataTransfer) evQueueFiles(e.dataTransfer.files); });
    })();
    function evCalOnlySync() { var on = document.getElementById('evCalOnly').checked, n = document.getElementById('evActNotify'); if (n) { if (on) n.checked = false; n.disabled = on; } }
    document.getElementById('evCalOnly').addEventListener('change', evCalOnlySync);
    function evExtrasPayload() {
      var c = evCat();
      return { color: evIsAct() ? evColor : '', calShow: evScMode, responsible: evResp.get(), selfReport: !evIsAct() && !!(c && c.manualCheck) && document.getElementById('evSelfReport').checked,
        calOnly: document.getElementById('evCalOnly').checked, sampleFiles: evSamples.map(function (f) { return { id: f.id, note: f.note || '', tag: f.tag || '' }; }) }; // 1.97 · 2.01.0 tag = โฟลเดอร์
    }
    function openCreateEvent() {
      document.getElementById('evEditId').value = '';
      document.getElementById('createEventForm').reset();
      evAud.set('all');
      syncEvDatesTh();
      setEvCurrentTerm(); // 1.61: ปีการศึกษา/ภาคเรียนเริ่มต้น = ภาคเรียนปัจจุบันของระบบ
      loadEventCategories(); // รีเฟรชรายชื่อประเภทงานทุกครั้งที่เปิด เผื่อเพิ่ม/ลบประเภทงานที่แท็บ "ทั่วไป" มาระหว่างนี้
      resetActivityForm();
      document.getElementById('evKindPick').hidden = true; // 1.92: ชนิดตามแท็บ (ปฏิทินส่งงาน / ปฏิทินกิจกรรม)
      setEvKind(evlKind === 'activity' ? 'activity' : 'deadline');
      resetEvRounds(null); // 1.88
      setEvExtras(null, evlKind === 'activity' ? 'activity' : 'deadline'); // 1.93
      document.getElementById('eventModalTitle').textContent = evlKind === 'activity' ? 'เพิ่มกิจกรรม' : 'เพิ่มกำหนดส่งงาน';
      showModalEl(eventModalEl);
    }
    function startEditEvent(ev) {
      document.getElementById('evEditId').value = ev.id;
      document.getElementById('evKindPick').hidden = true; // แก้ไขแล้วเปลี่ยนชนิดไม่ได้
      if (ev.kind === 'activity') {
        setEvKind('activity');
        document.getElementById('evActTitle').value = ev.title || '';
        document.getElementById('evActDate').value = ev.date;
        document.getElementById('evActEndDate').value = (ev.endDate && ev.endDate !== ev.date) ? ev.endDate : '';
        document.getElementById('evActTimeStart').value = ev.timeStart || '';
        document.getElementById('evActTimeEnd').value = ev.timeEnd || '';
        document.getElementById('evActLocation').value = ev.location || '';
        document.getElementById('evActMessage').value = ev.message || '';
        document.getElementById('evActNotify').checked = !!ev.notify;
        document.getElementById('evActRepeat').checked = !!ev.repeatYearly;
        setAttFromEvent(ev); // 1.92
        syncActDatesTh();
        evActAud.set(ev.audience);
        setActOwnerType(ev.ownerType, ev.ownerGroup);
        fillActYears(ev.academicYear);
        document.getElementById('evActSem').value = ev.semester || '1';
        setEvExtras(ev, 'activity'); // 1.93
        setEvLinks(ev.links || []); // 2.02.5: โหลดลิงก์เดิมขึ้นฟอร์ม (เดิมไม่โหลด = ดูเหมือนไม่มีลิงก์ แก้/ลบไม่ได้ และบันทึกแล้วลิงก์หาย)
        document.getElementById('eventModalTitle').textContent = 'แก้ไขกิจกรรม: ' + ev.title;
        showModalEl(eventModalEl);
        return;
      }
      setEvKind('deadline');
      resetEvRounds(ev); // 1.88
      setEvExtras(ev, 'deadline'); // 1.93
      document.getElementById('evDate').value = ev.date;
      document.getElementById('evEndDate').value = (ev.endDate && ev.endDate !== ev.date) ? ev.endDate : '';
      document.getElementById('evBookFrom').value = ev.bookFrom || ''; document.getElementById('evBookTo').value = ev.bookTo || ''; // 2.38.4
      evAud.set(ev.audience);
      document.getElementById('evMessage').value = ev.message || '';
      syncEvDatesTh();
      loadEventCategories().then(function () {
        document.getElementById('evCategory').value = ev.categoryId || '';
        if (ev.categoryId) {
          document.getElementById('evYear').value = ev.academicYear;
          document.getElementById('evSemester').value = ev.semester;
        }
        renderEvRounds();
        setEvExtras(ev, 'deadline'); // 1.93 (หลังโหลดประเภทงาน — รู้ว่าเป็นงานตรวจรายคนหรือไม่)
        // กำหนดการเก่าก่อนอัปเดต (ทั่วไป ไม่ผูกประเภทงาน) จะไม่มี categoryId ให้ตั้งไว้ — ต้องเลือกประเภทงานใหม่ก่อนถึงจะบันทึกได้
      });
      document.getElementById('evSubmitBtn').textContent = 'บันทึกการแก้ไข';
      document.getElementById('eventModalTitle').textContent = 'แก้ไขกำหนดการ: ' + ev.title;
      document.getElementById('createEventError').hidden = true;
      showModalEl(eventModalEl);
    }
    function cancelEditEvent() {
      hideModalEl(eventModalEl);
      ['evCategory', 'evYear', 'evSemester'].forEach(function (id) { document.getElementById(id).disabled = false; });
      document.getElementById('evEditId').value = '';
      document.getElementById('createEventForm').reset();
      document.getElementById('evSubmitBtn').textContent = 'เพิ่มกำหนดการ';
    }
    document.getElementById('openCreateEventBtn').addEventListener('click', openCreateEvent);
    document.getElementById('eventModalClose').addEventListener('click', cancelEditEvent);
    document.getElementById('eventModalCloseX').addEventListener('click', cancelEditEvent);

    document.getElementById('createEventForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errBox = document.getElementById('createEventError');
      errBox.hidden = true;
      if (evSampleBusy) { errBox.textContent = 'กรุณารอให้อัปโหลดไฟล์แนบเสร็จก่อน'; errBox.hidden = false; return; } // 2.02.4
      if (evQ.some(function (x) { return x.st === 'err'; })) { errBox.textContent = 'มีไฟล์แนบที่อัปไม่สำเร็จ — กด "ลองใหม่" หรือเอาออกก่อนบันทึก'; errBox.hidden = false; return; }
      if (document.getElementById('evKind').value === 'activity') return submitActivity(errBox);
      var evDateVal = document.getElementById('evDate').value;
      var evEndDateVal = document.getElementById('evEndDate').value;
      var evCategoryVal = document.getElementById('evCategory').value;
      var editId0 = document.getElementById('evEditId').value;
      var rspec = editId0 ? { mode: 'once' } : evRoundsSpec(); // 1.88
      if (rspec.mode === 'monthly') { var nR = previewRounds(rspec).length; if (!nR) { errBox.textContent = 'เดือนสุดท้ายต้องไม่อยู่ก่อนเดือนเริ่มต้น'; errBox.hidden = false; switchEvTab(); return; } if (nR > 24) { errBox.textContent = 'ตั้งได้ไม่เกิน 24 รอบต่อครั้ง'; errBox.hidden = false; switchEvTab(); return; } }
      if (rspec.mode === 'custom' && previewRounds(rspec).length < 2) { errBox.textContent = 'กำหนดเองต้องมีวันครบกำหนดอย่างน้อย 2 รอบ (ถ้ารอบเดียวให้เลือก "ครั้งเดียว")'; errBox.hidden = false; switchEvTab(); return; }
      var badLink = getEvLinks().filter(function (l) { return !/^https:\/\/\S+$/i.test(l.url); })[0];
      if (badLink) { errBox.textContent = 'ลิงก์ต้องขึ้นต้นด้วย https:// และไม่มีช่องว่าง' + (badLink.label ? ' (ปุ่ม "' + badLink.label + '")' : ''); errBox.hidden = false; switchEvTab(); return; }
      if (!evDateVal && rspec.mode === 'once') { errBox.textContent = 'กรุณาเลือกวันที่เริ่มต้น'; switchEvTab('period'); errBox.hidden = false; return; }
      if (rspec.mode === 'once' && evEndDateVal && evEndDateVal < evDateVal) {
        errBox.textContent = 'วันที่สิ้นสุดต้องไม่อยู่ก่อนวันที่เริ่มต้น';
        switchEvTab('period');
        errBox.hidden = false;
        return;
      }
      // ประเภทงานบังคับเลือกเสมอตั้งแต่เวอร์ชันถัดจาก V11.2 (ไม่มี "กำหนดการทั่วไป" อีกต่อไป)
      if (!evCategoryVal) {
        errBox.textContent = 'กรุณาเลือกประเภทงาน';
        switchEvTab('category');
        errBox.hidden = false;
        return;
      }
      var audErr = evAud.check();
      if (audErr) { errBox.textContent = audErr; switchEvTab('period'); errBox.hidden = false; return; }
      var editId = document.getElementById('evEditId').value;
      var bk = null;
      if (!document.getElementById('evBookWrap').hidden) { // 2.38.4: ตรวจช่วงของเล่มก่อนถามยืนยัน
        var bkA = document.getElementById('evBookFrom').value, bkB = document.getElementById('evBookTo').value;
        if (!!bkA !== !!bkB) { errBox.textContent = 'ช่วงของเล่ม: ใส่ให้ครบทั้ง "ตั้งแต่" และ "ถึง" (หรือเว้นว่างทั้งคู่)'; errBox.hidden = false; return; }
        if (bkA && bkA > bkB) { errBox.textContent = 'ช่วงของเล่ม: วันเริ่มต้องไม่หลังวันสุดท้าย'; errBox.hidden = false; return; }
        bk = [bkA, bkB];
      }
      var okEv = await askConfirm(
        editId ? 'ยืนยันบันทึกการแก้ไขกำหนดการนี้?' : (rspec.mode !== 'once' ? 'ยืนยันเพิ่มกำหนดการ ' + previewRounds(rspec, evDateVal).length + ' รอบในปฏิทิน?' : 'ยืนยันเพิ่มกำหนดการนี้ในปฏิทิน?'),
        editId ? 'ยืนยันการแก้ไขกำหนดการ' : 'ยืนยันการเพิ่มกำหนดการ'
      );
      if (!okEv) return;
      var evPayload = {
        date: evDateVal,
        endDate: evEndDateVal,
        audience: evAud.get(),
        message: document.getElementById('evMessage').value.trim(),
        categoryId: evCategoryVal,
        academicYear: document.getElementById('evYear').value,
        semester: document.getElementById('evSemester').value,
        links: getEvLinks(), reviewMode: evRvMode // 1.88
      };
      Object.assign(evPayload, evExtrasPayload()); // 1.93
      if (bk) { evPayload.bookFrom = bk[0]; evPayload.bookTo = bk[1]; } // 2.38.4: ช่วงของเล่ม (สมุดโฮมรูม)
      if (rspec.mode !== 'once') { evPayload.rounds = rspec; if (rspec.mode === 'monthly') evPayload.date = ''; evPayload.endDate = ''; }
      if (editId) {
        evPayload.eventId = editId;
        if (evEditing && evEditing.seriesId) { var rl = document.getElementById('evRoundLabel'); evPayload.roundLabel = rl ? rl.value.trim() : ''; evPayload.applySeries = document.getElementById('evApplySeries').checked; }
      }
      var r = await withProgress(editId ? 'กำลังบันทึกการแก้ไข' : 'กำลังเพิ่มกำหนดการ', function () {
        return apiCall(editId ? 'adminUpdateEvent' : 'adminCreateEvent', evPayload);
      }, { successLabel: editId ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มกำหนดการแล้ว' });
      if (r.ok) {
        cancelEditEvent();
        loadEvents();
      } else {
        errBox.textContent = r.error.message;
        errBox.hidden = false;
      }
    });

    async function submitActivity(errBox) {
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var fail = function (m) { errBox.textContent = m; errBox.hidden = false; errBox.scrollIntoView({ block: 'nearest' }); };
      if (!v('evActTitle')) return fail('กรุณากรอกชื่อกิจกรรม');
      if (!v('evActDate')) return fail('กรุณาเลือกวันที่เริ่ม');
      if (v('evActEndDate') && v('evActEndDate') < v('evActDate')) return fail('วันที่สิ้นสุดต้องไม่อยู่ก่อนวันที่เริ่ม');
      if (!v('evActTimeStart') && v('evActTimeEnd')) return fail('กรุณาใส่เวลาเริ่มด้วย');
      if (v('evActTimeStart') && v('evActTimeEnd') && v('evActTimeEnd') < v('evActTimeStart')) return fail('เวลาสิ้นสุดต้องไม่อยู่ก่อนเวลาเริ่ม');
      if (!v('evActOwnerGroup') && evAtt.mode !== 'holiday') return fail('กรุณาเลือกเจ้าของกิจกรรม'); // 1.96.4: วันหยุดเป็นของระบบ ไม่ต้องมีเจ้าของ
      var audErr = evActAud.check(); if (audErr) return fail(audErr);
      var attErr = attCheck(); if (attErr) return fail(attErr); // 1.92
      var editId = document.getElementById('evEditId').value;
      var ok = await askConfirm(editId ? 'ยืนยันบันทึกการแก้ไขกิจกรรมนี้?' : 'ยืนยันเพิ่มกิจกรรมนี้ในปฏิทิน?', editId ? 'ยืนยันการแก้ไขกิจกรรม' : 'ยืนยันการเพิ่มกิจกรรม');
      if (!ok) return;
      var payload = {
        kind: 'activity', title: v('evActTitle'), date: v('evActDate'), endDate: v('evActEndDate'),
        timeStart: v('evActTimeStart'), timeEnd: v('evActTimeEnd'), location: v('evActLocation'),
        ownerType: evActOwnerType, ownerGroup: evAtt.mode === 'holiday' ? '' : v('evActOwnerGroup'), audience: evActAud.get(), message: v('evActMessage'),
        academicYear: v('evActYear'), semester: v('evActSem'),
        notify: document.getElementById('evActNotify').checked, repeatYearly: document.getElementById('evActRepeat').checked,
        attMode: evAtt.mode, attPlan: attPlanPayload(), // 1.92: เว็บเช็คชื่อ (วันหยุด / หยุดเรียนบางคาบ / จัดกิจกรรม)
        links: getEvLinks() // 2.00.1: ลิงก์แนบของกิจกรรม
      };
      Object.assign(payload, evExtrasPayload()); // 1.93
      if (editId) payload.eventId = editId;
      var r = await withProgress(editId ? 'กำลังบันทึกการแก้ไข' : 'กำลังเพิ่มกิจกรรม', function () {
        return apiCall(editId ? 'adminUpdateEvent' : 'adminCreateEvent', payload);
      }, { successLabel: editId ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มกิจกรรมแล้ว' });
      if (r.ok) { cancelEditEvent(); loadEvents(); }
      else fail(r.error.message);
    }

    // ---------- Announcements ----------
    // ป้ายบอกช่วงเวลาแสดงผล (ถ้าตั้งไว้) — ใช้ในแท็บนี้เท่านั้น (แท็บนี้ยังคงบอกชื่อผู้แจ้งประกาศไว้เหมือนเดิม ต่างจากหน้าฮับที่บอกแค่ "จากฝ่ายวิชาการ" ตั้งแต่ V10.0)
    function annScheduleMeta(a) {
      if (!a.showFrom && !a.showUntil) return '';
      var parts = [];
      if (a.showFrom) parts.push('เริ่ม ' + formatDateTimeThai(a.showFrom));
      if (a.showUntil) parts.push('ถึง ' + formatDateTimeThai(a.showUntil));
      return '<div class="sub-item-meta" style="display:flex; align-items:center; gap:4px;">' + icon('clock', 13) + ' ' + parts.join(' · ') + '</div>';
    }
    var lastAnnouncements = []; // เก็บรายการล่าสุดไว้ให้ปุ่ม "แก้ไข" ดึงข้อมูลเต็มมาเติมฟอร์ม (ตั้งแต่เวอร์ชันถัดจาก V11.2)
    // 1.85: ป้ายป็อปอัป + จำนวนคนที่เห็น/ติ๊กไม่แสดงอีก
    function annPopMeta(a) {
      if (!a.popup) return '';
      var st = a.popupStats;
      var n = st ? (a.popup === 'once' ? '<span class="ann-pop-stat"><i class="fa-solid fa-eye" aria-hidden="true"></i> เห็นแล้ว ' + st.seen + ' / ' + st.total + ' คน</span>' : '<span class="ann-pop-stat"><i class="fa-solid fa-eye-slash" aria-hidden="true"></i> ไม่แสดงอีกแล้ว ' + st.dismissed + ' / ' + st.total + ' คน · เห็นแล้ว ' + st.seen + ' คน</span>') : '';
      return '<div class="ann-pop-meta"><span class="ann-pop-tag"><i class="fa-solid fa-window-restore" aria-hidden="true"></i> ป็อปอัป' + (a.popup === 'once' ? ' · ครั้งเดียว' : '') + (a.popupAuto ? ' · ปิดเอง ' + a.popupAuto + ' วิ' : '') + (a.popupAtt ? ' · เว็บเช็คชื่อด้วย' : '') + (a.hasImage ? ' · มีรูป' : '') + '</span>' + n + '</div>';
    }
    // 1.85.2: รายการประกาศแบบป็อปอัป — รูป · สถานะ · การแสดง · จำนวนคน
    var _popImgs = {};
    function popActive(a) { var now = new Date().toISOString(); return (!a.showFrom || a.showFrom <= now) && (!a.showUntil || a.showUntil >= now); }
    function annEnded(a) { return !!a.showUntil && a.showUntil < new Date().toISOString(); } // 2.22.4: หมดเวลาแสดง = ย้ายไปแท็บจัดเก็บ
    function renderPopups(list) {
      var wrap = document.getElementById('popListWrap');
      var act = list.filter(popActive).length, cnt = document.getElementById('popTabCount');
      cnt.textContent = act ? act + ' กำลังแสดง' : ''; cnt.hidden = !act;
      if (!list.length) { wrap.innerHTML = '<div class="empty-state">ไม่มีป็อปอัปที่กำลังแสดง / รอแสดง' + (lastAnnouncements.some(function (a) { return a.popup && annEnded(a); }) ? ' · ป็อปอัปที่หมดเวลาแล้วดูได้ที่แท็บ "จัดเก็บ"' : '') + '</div>'; return; }
      list = list.slice().sort(function (x, y) { return (popActive(y) - popActive(x)) || String(y.createdAt).localeCompare(String(x.createdAt)); });
      wrap.innerHTML = list.map(function (a) {
        var gi = annGroupInfo(a.department), on = popActive(a), st = a.popupStats;
        var pct = st && st.total ? Math.round((a.popup === 'once' ? st.seen : st.dismissed) / st.total * 100) : 0;
        var now = new Date().toISOString(), wait = a.showFrom && a.showFrom > now;
        return '<div class="pop-card' + (on ? '' : ' off') + '" data-pop="' + escapeHtml(a.id) + '">' +
          '<div class="pop-pv' + (a.hasImage ? '' : ' no') + '" data-pop-img="' + escapeHtml(a.id) + '">' + (a.hasImage && _popImgs[a.id] ? '<img src="' + _popImgs[a.id] + '" alt="" />' : '<i class="fa-solid fa-' + (a.hasImage ? 'image' : 'window-restore') + '" aria-hidden="true"></i>') + '</div>' +
          '<div class="pop-in"><div class="pop-t"><b>' + escapeHtml(a.title) + '</b> <span class="pop-st ' + (on ? 'on' : 'off') + '">' + (on ? 'กำลังแสดง' : wait ? 'ยังไม่ถึงเวลาแสดง' : 'หมดเวลาแสดง') + '</span>' + (a.popupAtt ? ' <span class="pop-st on" style="background:color-mix(in srgb,#4f46e5 14%,transparent);color:#6366f1"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> เว็บเช็คชื่อด้วย' + (a.popupAttAuto > 0 ? ' · ปิดเอง ' + a.popupAttAuto + ' วิ' : a.popupAttAuto === 0 ? ' · ไม่ปิดเอง' : '') + '</span>' : '') + (a.popupAuto ? ' <span class="pop-st off"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i> ปิดเอง ' + a.popupAuto + ' วิ</span>' : '') + ' <span class="pop-st md">' + (a.popup === 'once' ? 'ครั้งเดียวต่อคน' : 'ทุกครั้งจนกว่าจะติ๊ก') + '</span></div>' +
            '<div class="pop-m">' + escapeHtml(gi.label) + ' · ' + escapeHtml(audienceLabel_(a.audience)) + (a.showUntil ? ' · ถึง ' + escapeHtml(formatDateTimeThai(a.showUntil)) : '') + '</div>' + annAttachMeta(a) +
            (st ? '<div class="pop-m">' + (a.popup === 'once' ? 'เห็นแล้ว ' + st.seen + ' / ' + st.total + ' คน' : 'ไม่แสดงอีกแล้ว ' + st.dismissed + ' / ' + st.total + ' คน · เห็นแล้ว ' + st.seen + ' คน') + '</div><div class="pop-bar"><i style="width:' + pct + '%"></i></div>' : '') +
          '</div>' +
          (canManage && a.canEdit ? '<div class="pop-acts"><button class="btn btn-secondary btn-sm" data-edit-id="' + a.id + '">แก้ไข</button><button class="btn btn-danger btn-sm" data-id="' + a.id + '">ลบ</button></div>' : '') +
        '</div>';
      }).join('');
      list.forEach(function (a) {
        if (!a.hasImage || _popImgs[a.id]) return;
        apiCall('adminAnnouncementImage', { id: a.id }).then(function (r) {
          if (!r.image) return; _popImgs[a.id] = r.image;
          var el = wrap.querySelector('[data-pop-img="' + a.id + '"]'); if (el) el.innerHTML = '<img src="' + r.image + '" alt="" />';
        }).catch(function () {});
      });
      wireAnnButtons(wrap);
    }
    function wireAnnButtons(wrap) {
      wrap.querySelectorAll('button[data-edit-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var a = lastAnnouncements.filter(function (x) { return x.id === btn.getAttribute('data-edit-id'); })[0];
          if (a) startEditAnn(a);
        });
      });
      wrap.querySelectorAll('button[data-id]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await askConfirm('ลบประกาศนี้? ทุกบัญชีจะไม่เห็นประกาศนี้อีกต่อไป', 'ยืนยันการลบประกาศ');
          if (!ok) return;
          var annId = btn.getAttribute('data-id');
          var r = await withProgress('กำลังลบประกาศ', function () { return apiCall('adminDeleteAnnouncement', { announcementId: annId }); }, { successLabel: 'ลบประกาศแล้ว' });
          if (r.ok) { loadAnnouncements(); }
        });
      });
    }
    async function loadAnnouncements() {
      var wrap = document.getElementById('annListWrap');
      try {
        var all = await apiCall('adminListAnnouncements', {});
        lastAnnouncements = all; lastAnnLoaded = true;
        renderPopups(all.filter(function (a) { return a.popup && !annEnded(a); }));
        var rows = all.filter(function (a) { return !a.popup && !annEnded(a); }); // 1.85.2: ส่วนบนเท่านั้น · 2.22.4: หมดเวลาแล้วอยู่ในแท็บจัดเก็บ
        updAnnArchive();
        _tabLoaded.popups = _tabLoaded.announcements = true;
        if (rows.length === 0) { wrap.innerHTML = '<div class="empty-state">ไม่มีประกาศส่วนบนที่กำลังแสดง / รอแสดง' + (all.some(function (a) { return !a.popup && annEnded(a); }) ? ' · ประกาศที่หมดเวลาแล้วดูได้ที่แท็บ "จัดเก็บ"' : '') + '</div>'; return; }
        var html = '';
        rows.forEach(function (a) {
          var gi = annGroupInfo(a.department);
          html += '<div class="event-list-item">' +
            '<div style="flex:1 1 220px; min-width:220px;"><div class="ann-gchip-row"><span class="ann-gchip"' + (gi.color ? ' style="--g:' + gi.color + '"' : '') + '><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> ' + escapeHtml(gi.label) + '</span></div><div class="sub-item-title">' + escapeHtml(a.title) + '</div>' +
            (a.message ? '<div class="sub-item-desc">' + escapeHtml(a.message) + '</div>' : '') +
            '<div class="sub-item-meta">' + (a.createdByName ? 'โดย ' + escapeHtml(a.createdByName) + ' · ' : '') + formatDateTimeThai(a.createdAt) + ' · สำหรับ: ' + escapeHtml(audienceLabel_(a.audience)) + '</div>' +
            annScheduleMeta(a) + annPopMeta(a) + annAttachMeta(a) + '</div>' +
            (canManage && a.canEdit ? '<div style="display:flex; gap:6px; flex-shrink:0;">' +
            '<button class="btn btn-secondary btn-sm" data-edit-id="' + a.id + '">แก้ไข</button>' +
            '<button class="btn btn-danger btn-sm" data-id="' + a.id + '">ลบ</button>' +
            '</div>' : '') +
          '</div>';
        });
        wrap.innerHTML = html;
        wireAnnButtons(wrap);
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }

    // ---------- เพิ่ม/แก้ไขประกาศเป็นป็อปอัป (ตั้งแต่เวอร์ชันถัดจาก V11.2 — เดิมเป็นฟอร์มฝังอยู่ในหน้า และแก้ไขประกาศที่เผยแพร่ไปแล้วไม่ได้เลย) ----------
    var annModalEl = document.getElementById('annModal');
    // แปลง ISO (UTC) ที่เก็บไว้ กลับเป็นรูปแบบเวลาท้องถิ่นสำหรับช่อง input type="datetime-local" (YYYY-MM-DDTHH:mm)
    function isoToLocalDatetimeInput(iso) {
      if (!iso) return '';
      var d = new Date(iso);
      var pad = function (n) { return String(n).padStart(2, '0'); };
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    // 1.66: กลุ่มที่ประกาศในนาม
    var annIsTop = !!session && session.role === 'admin' && (!session.hasHub || !!session.isSysAdmin); // 1.94: แอดมินระบบเลือกกลุ่มของประกาศได้เหมือน Super Admin
    async function setAnnGroup(dept) {
      var box = document.getElementById('annFromBox'), field = document.getElementById('annDeptField'), sel = document.getElementById('annDept');
      if (annIsTop) {
        var st = await getSiteSettings().catch(function () { return {}; });
        var deps = (st && st.departments) || [];
        sel.innerHTML = '<option value="">ไม่ระบุกลุ่ม (ประกาศจากโรงเรียน)</option>' + deps.map(function (d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(groupLabel(d)) + '</option>'; }).join('');
        sel.value = dept || '';
        field.hidden = false; box.hidden = true;
      } else {
        var gi = annGroupInfo(dept);
        box.innerHTML = '<i class="fa-solid fa-bullhorn" aria-hidden="true"></i><span><small>ประกาศจาก</small>' + escapeHtml(gi.label) + '</span>';
        if (gi.color) box.style.setProperty('--g', gi.color); else box.style.removeProperty('--g');
        box.hidden = false; field.hidden = true;
      }
    }
    // ---------- 1.85: ประกาศแบบป็อปอัป ----------
    var annPop = { image: '', changed: false };
    function setAnnPop(a, popupMode) {
      var on = !!popupMode;
      document.getElementById('annPopOn').checked = on;
      document.getElementById('annPopBox').hidden = !on;
      var lbl = on ? 'ประกาศ (ป็อปอัป)' : 'ประกาศ (ส่วนบน)';
      document.getElementById('annModalTitle').textContent = (a ? 'แก้ไข' : 'เพิ่ม') + lbl + (a ? ': ' + a.title : '');
      document.getElementById('annSubmitBtn').textContent = a ? 'บันทึกการแก้ไข' : 'เพิ่ม' + lbl;
      var m = (a && a.popup) || 'until';
      document.querySelectorAll('input[name="annPopMode"]').forEach(function (x) { x.checked = x.value === m; });
      document.getElementById('annPopReset').checked = false;
      document.getElementById('annPopResetRow').hidden = !(a && a.popup);
      document.getElementById('annPreviewBtn').hidden = !on; // 2.35.0: พรีวิวป็อปอัป
      document.getElementById('annPopAtt').checked = !!(a && a.popupAtt); // 2.35.1
      document.getElementById('annPopAttAuto').value = String(a && a.popupAttAuto != null ? a.popupAttAuto : -1); if (!document.getElementById('annPopAttAuto').value) document.getElementById('annPopAttAuto').value = '-1';
      document.getElementById('annPopAttAutoRow').hidden = !document.getElementById('annPopAtt').checked; // 2.35.2
      var au = document.getElementById('annPopAuto'); au.value = String((a && a.popupAuto) || 0); if (!au.value) au.value = '0'; // 2.35.0: ปิดเองอัตโนมัติ
      annPop = { image: '', changed: false };
      showAnnPopImg('');
      if (a && a.hasImage) apiCall('adminAnnouncementImage', { id: a.id }).then(function (r) { if (!annPop.changed) { annPop.image = r.image || ''; showAnnPopImg(annPop.image); } }).catch(function () {});
    }
    function showAnnPopImg(src) {
      document.getElementById('annPopPrev').hidden = !src;
      document.getElementById('annPopImg').src = src || '';
      document.getElementById('annPopPick').innerHTML = src ? '<i class="fa-solid fa-image" aria-hidden="true"></i> เปลี่ยนรูป' : '<i class="fa-solid fa-image" aria-hidden="true"></i> แนบรูปในป็อปอัป (ไม่บังคับ) เช่น โปสเตอร์';
    }
    document.getElementById('annPopPick').addEventListener('click', function () { document.getElementById('annPopFile').click(); });
    document.getElementById('annPopRm').addEventListener('click', function () { annPop.image = ''; annPop.changed = true; showAnnPopImg(''); });
    document.getElementById('annPopFile').addEventListener('change', function () {
      var f = this.files && this.files[0]; this.value = '';
      if (!f) return;
      if (!/^image\//.test(f.type)) { showToast('แนบได้เฉพาะไฟล์รูปภาพ', true); return; }
      var rd = new FileReader();
      rd.onload = function () {
        var img = new Image();
        img.onload = function () {
          var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
          var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          var q = 0.85, url = c.toDataURL('image/jpeg', q);
          while (url.length * 0.75 > 850 * 1024 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
          annPop.image = url; annPop.changed = true; showAnnPopImg(url);
        };
        img.onerror = function () { showToast('อ่านไฟล์รูปนี้ไม่ได้ ลองไฟล์อื่น', true); };
        img.src = String(rd.result);
      };
      rd.readAsDataURL(f);
    });
    document.getElementById('annPopAtt').addEventListener('change', function () { document.getElementById('annPopAttAutoRow').hidden = !this.checked; }); // 2.35.2
    // 2.35.0: พรีวิว — แสดงป็อปอัปจากค่าในฟอร์มตอนนี้ (ไม่บันทึก ไม่นับว่ามีคนเห็น)
    document.getElementById('annPreviewBtn').addEventListener('click', function () {
      var title = document.getElementById('annTitle').value.trim(), dept = document.getElementById('annDept');
      var a = { id: '__preview', _preview: true, title: title || '(ยังไม่ได้ใส่หัวข้อ)', message: document.getElementById('annMessage').value.trim(), department: dept && !document.getElementById('annDeptField').hidden ? dept.value : '',
        createdAt: new Date().toISOString(), popup: (document.querySelector('input[name="annPopMode"]:checked') || {}).value || 'until', popupAuto: +document.getElementById('annPopAuto').value || 0,
        image: annPop.image || '', links: getAnnLinks().filter(function (l) { return /^https:\/\/\S+$/i.test(l.url); }), sampleFiles: annSamples.filter(function (f) { return f && f.url; }) };
      _showAnnPopup(a, 0, 1);
    });
    function annPopPayload(pl, editing) {
      var on = document.getElementById('annPopOn').checked;
      pl.popup = on ? (document.querySelector('input[name="annPopMode"]:checked') || {}).value || 'until' : '';
      if (on) pl.popupAuto = +document.getElementById('annPopAuto').value || 0; // 2.35.0
      if (on) { pl.popupAtt = document.getElementById('annPopAtt').checked; if (pl.popupAtt) { pl.apiBase = String(typeof API_URL !== 'undefined' ? API_URL : '').replace(/\/+$/, ''); pl.popupAttAuto = +document.getElementById('annPopAttAuto').value; } } // 2.35.1: แสดงที่เว็บเช็คชื่อด้วย
      if (annPop.changed) { if (annPop.image) { pl.imageBase64 = annPop.image.split(',')[1]; pl.imageMime = 'image/jpeg'; } else if (editing) pl.removeImage = true; }
      if (editing && on && document.getElementById('annPopReset').checked) pl.resetPopup = true;
      return pl;
    }
    // ---------- 2.00.2: ไฟล์แนบ + ลิงก์แนบของประกาศ (ใช้ระบบอัปโหลดเดียวกับปฏิทิน) ----------
    var annSamples = [], annSampleBusy = false;
    function renderAnnSamples() {
      document.getElementById('annSamples').innerHTML = annSamples.map(function (f, i) {
        return '<div class="ev-sample">' + fileTypeIconHtml(f.name, f.mime, 'sm') + '<div class="ev-sample-t"><a href="' + escapeHtml(f.url) + '" target="_blank" rel="noopener">' + escapeHtml(f.name) + '</a>' +
          '<input type="text" maxlength="80" data-asmp-note="' + i + '" placeholder="ข้อความบนปุ่ม เช่น แบบฟอร์มให้ดาวน์โหลด (ไม่ใส่ = ชื่อไฟล์)" value="' + escapeHtml(f.note || '') + '" /></div>' +
          '<button type="button" class="ev-x" data-asmp-del="' + i + '" title="เอาไฟล์นี้ออก" aria-label="เอาไฟล์นี้ออก"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>';
      }).join('') + (annSampleBusy ? '<div class="hint"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> กำลังอัปโหลด…</div>' : '');
      document.getElementById('annSampleAdd').hidden = annSamples.length >= 3 || annSampleBusy;
    }
    document.getElementById('annSamples').addEventListener('input', function (e) { var n = e.target.closest('[data-asmp-note]'); if (n) annSamples[Number(n.getAttribute('data-asmp-note'))].note = n.value; });
    document.getElementById('annSamples').addEventListener('click', function (e) { var d = e.target.closest('[data-asmp-del]'); if (!d) return; annSamples.splice(Number(d.getAttribute('data-asmp-del')), 1); renderAnnSamples(); });
    document.getElementById('annSampleAdd').addEventListener('click', function () { document.getElementById('annSampleInput').click(); });
    document.getElementById('annSampleInput').addEventListener('change', async function (e) {
      var file = e.target.files && e.target.files[0]; e.target.value = '';
      if (!file) return;
      annSampleBusy = true; renderAnnSamples();
      try {
        var prep = await apiCall('sampleUploadPrepare', { fileName: file.name, mimeType: file.type, fileSize: file.size, scope: 'ann', direct: 1, origin: location.origin });
        var res = await sendPreparedFile(prep, file, { filename: prep.uploadFileName || file.name, mimeType: file.type });
        var f = await apiCall('sampleUploadFinalize', { sampleId: prep.sampleId, fileId: res.fileId, fileUrl: res.url, directUrl: res.directUrl, fileName: prep.uploadFileName || file.name, mimeType: file.type, via: res.via, fallbackReason: res.fallbackReason || '' });
        annSamples.push(f);
      } catch (err) { showToast('อัปโหลดไม่สำเร็จ: ' + err.message, true); }
      annSampleBusy = false; renderAnnSamples();
    });
    function syncAnnLinkAdd() { document.getElementById('annLinkAdd').hidden = document.querySelectorAll('#annLinks .ev-link-row').length >= 3; }
    function getAnnLinks() { return Array.prototype.map.call(document.querySelectorAll('#annLinks .ev-link-row'), function (r) { return { url: r.querySelector('.ev-link-url').value.trim(), label: r.querySelector('.ev-link-lbl').value.trim() }; }).filter(function (l) { return l.url || l.label; }); }
    document.getElementById('annLinkAdd').addEventListener('click', function () { document.getElementById('annLinks').insertAdjacentHTML('beforeend', linkRow(null)); syncAnnLinkAdd(); var ins = document.querySelectorAll('#annLinks .ev-link-url'); ins[ins.length - 1].focus(); });
    document.getElementById('annLinks').addEventListener('click', function (e) { var b = e.target.closest('[data-link-rm]'); if (!b) return; b.closest('.ev-link-row').remove(); syncAnnLinkAdd(); });
    function setAnnAttach(a) {
      annSamples = ((a && a.sampleFiles) || []).map(function (f) { return Object.assign({}, f); }); annSampleBusy = false; renderAnnSamples();
      document.getElementById('annLinks').innerHTML = ((a && a.links) || []).map(linkRow).join(''); syncAnnLinkAdd();
    }
    function annAttachMeta(a) {
      var nf = (a.sampleFiles || []).length, nl = (a.links || []).length;
      if (!nf && !nl) return '';
      return '<div class="ann-att-meta">' + (nf ? '<span><i class="fa-solid fa-paperclip" aria-hidden="true"></i> ไฟล์แนบ ' + nf + '</span>' : '') + (nl ? '<span><i class="fa-solid fa-link" aria-hidden="true"></i> ลิงก์ ' + nl + '</span>' : '') + '</div>';
    }
    function openCreateAnn(popupMode) {
      document.getElementById('annEditId').value = '';
      document.getElementById('createAnnForm').reset();
      setAnnGroup(annIsTop ? '' : (session.department || ''));
      annAud.set('all');
      setAnnPop(null, popupMode === true);
      setAnnAttach(null); // 2.00.2
      document.getElementById('createAnnError').hidden = true;
      showModalEl(annModalEl);
    }
    function startEditAnn(a) {
      document.getElementById('annEditId').value = a.id;
      document.getElementById('annTitle').value = a.title;
      document.getElementById('annMessage').value = a.message || '';
      document.getElementById('annShowFrom').value = isoToLocalDatetimeInput(a.showFrom);
      document.getElementById('annShowUntil').value = isoToLocalDatetimeInput(a.showUntil);
      setAnnGroup(a.department || '');
      annAud.set(a.audience || 'all');
      setAnnPop(a, !!a.popup);
      setAnnAttach(a); // 2.00.2
      document.getElementById('createAnnError').hidden = true;
      showModalEl(annModalEl);
    }
    function cancelEditAnn() {
      hideModalEl(annModalEl);
      document.getElementById('annEditId').value = '';
      document.getElementById('createAnnForm').reset();
      document.getElementById('annSubmitBtn').textContent = 'เพิ่มประกาศ';
    }
    document.getElementById('openCreateAnnBtn').addEventListener('click', function () { openCreateAnn(false); });
    document.getElementById('openCreatePopBtn').addEventListener('click', function () { openCreateAnn(true); });
    document.getElementById('annModalClose').addEventListener('click', cancelEditAnn);
    document.getElementById('annModalCloseX').addEventListener('click', cancelEditAnn);

    document.getElementById('createAnnForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errBox = document.getElementById('createAnnError');
      errBox.hidden = true;
      var showFromRaw = document.getElementById('annShowFrom').value;
      var showUntilRaw = document.getElementById('annShowUntil').value;
      if (showFromRaw && showUntilRaw && new Date(showUntilRaw) < new Date(showFromRaw)) {
        errBox.textContent = 'เวลาสิ้นสุดการแสดงต้องไม่อยู่ก่อนเวลาเริ่มแสดง';
        errBox.hidden = false;
        return;
      }
      var annAudErr = annAud.check();
      if (annAudErr) { errBox.textContent = annAudErr; errBox.hidden = false; return; }
      if (annSampleBusy) { errBox.textContent = 'กรุณารอให้อัปโหลดไฟล์แนบเสร็จก่อน'; errBox.hidden = false; return; }
      var annLinks = getAnnLinks(), badAnnLink = annLinks.filter(function (l) { return !/^https:\/\/\S+$/i.test(l.url); })[0];
      if (badAnnLink) { errBox.textContent = badAnnLink.url ? 'ลิงก์ต้องขึ้นต้นด้วย https:// และไม่มีช่องว่าง' : 'กรุณาใส่ลิงก์ของปุ่ม "' + badAnnLink.label + '"'; errBox.hidden = false; return; }
      var editId = document.getElementById('annEditId').value;
      var okAnn = await askConfirm(
        editId ? 'ยืนยันบันทึกการแก้ไขประกาศนี้?' : (document.getElementById('annPopOn').checked ? 'ยืนยันเผยแพร่ประกาศแบบป็อปอัปนี้? (เด้งเมื่อผู้รับเปิดหน้าแรก)' : 'ยืนยันเผยแพร่ประกาศนี้ไปยังหน้าฮับของทุกบัญชี?'),
        editId ? 'ยืนยันการแก้ไขประกาศ' : 'ยืนยันการเผยแพร่ประกาศ'
      );
      if (!okAnn) return;
      var annPayload = {
        title: document.getElementById('annTitle').value.trim(),
        message: document.getElementById('annMessage').value.trim(),
        // datetime-local เป็นเวลาท้องถิ่นของเครื่องที่ตั้งค่า แปลงเป็น ISO (UTC) ก่อนส่ง ให้เทียบกับเวลาจริงฝั่ง backend ได้ตรง
        showFrom: showFromRaw ? new Date(showFromRaw).toISOString() : '',
        showUntil: showUntilRaw ? new Date(showUntilRaw).toISOString() : ''
      };
      annPayload.audience = annAud.get();
      annPayload.links = annLinks; annPayload.sampleFiles = annSamples.map(function (f) { return { id: f.id, note: (f.note || '').trim() }; }); // 2.00.2
      if (annIsTop) annPayload.department = document.getElementById('annDept').value;
      if (editId) annPayload.announcementId = editId;
      annPopPayload(annPayload, !!editId);
      var r = await withProgress(editId ? 'กำลังบันทึกการแก้ไข' : 'กำลังเผยแพร่ประกาศ', function () {
        return apiCall(editId ? 'adminUpdateAnnouncement' : 'adminCreateAnnouncement', annPayload);
      }, { successLabel: editId ? 'บันทึกการแก้ไขแล้ว' : 'เผยแพร่ประกาศแล้ว' });
      if (r.ok) {
        cancelEditAnn();
        loadAnnouncements();
      } else {
        errBox.textContent = r.error.message;
        errBox.hidden = false;
      }
    });


    // ---------- 1.75: เรื่องที่แจ้ง ----------
    var rpm = { items: [], filter: 'all', scope: '', sel: '', data: null };
    if (session && session.role === 'admin') document.getElementById('reportsTabBtn').hidden = false;
    function setReportsTabCount(n) { var c = document.getElementById('reportsTabCount'); c.textContent = n; c.hidden = !n; }
    window.__onReportOpenCount = setReportsTabCount;
    if (typeof window.__reportOpenCount === 'number') setReportsTabCount(window.__reportOpenCount);
    async function loadReportsManage() {
      var wrap = document.getElementById('rpmWrap');
      try { rpm.data = await apiCall('reportListManage', { scope: rpm.scope }); }
      catch (e) { wrap.innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; return; }
      rpm.items = rpm.data.items || [];
      setReportsTabCount(rpm.items.filter(function (r) { return r.status !== 'done'; }).length);
      var sc = document.getElementById('rpmScope');
      if ((rpm.data.isSuper || (session && session.isSysAdmin)) && !sc.options.length) { // 1.94: แอดมินระบบเห็นเรื่องของทุกกลุ่ม
        sc.innerHTML = '<option value="">ทุกเรื่อง</option><option value="system">การใช้งานระบบ</option>' + (rpm.data.departments || []).map(function (d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(groupLabel(d)) + '</option>'; }).join('');
        sc.hidden = false;
      }
      renderReportsManage();
    }
    function renderReportsManage() {
      var counts = { all: rpm.items.length, open: 0, progress: 0, done: 0 };
      rpm.items.forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
      document.getElementById('rpmChips').innerHTML = [['all', 'ทั้งหมด'], ['open', 'รอรับเรื่อง'], ['progress', 'กำลังดำเนินการ'], ['done', 'เสร็จแล้ว']].map(function (c) {
        return '<button type="button" data-rpm-f="' + c[0] + '" class="' + (rpm.filter === c[0] ? 'on' : '') + '">' + c[1] + ' ' + (counts[c[0]] || 0) + '</button>';
      }).join('');
      var list = rpm.items.filter(function (r) { return rpm.filter === 'all' || r.status === rpm.filter; });
      var wrap = document.getElementById('rpmWrap');
      if (!list.length) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีเรื่องที่แจ้ง' + (rpm.filter !== 'all' ? 'ในสถานะนี้' : '') + '</div>'; return; }
      if (!list.some(function (r) { return r.id === rpm.sel; })) rpm.sel = list[0].id;
      var sel = list.filter(function (r) { return r.id === rpm.sel; })[0];
      wrap.innerHTML = '<div class="rpm-grid"><div class="rpm-list">' + list.map(function (r) {
        return '<button type="button" class="rpm-row' + (r.id === rpm.sel ? ' on' : '') + '" data-rpm-id="' + escapeHtml(r.id) + '"><div class="h"><b>' + escapeHtml(r.subject) + '</b>' + reportStatusChip(r.status) + '</div>' +
          '<div class="m">' + escapeHtml(r.createdByName) + ' · ' + escapeHtml(formatDateTimeThai(r.createdAt)) + (rpm.data.isSuper ? ' · ' + escapeHtml(r.targetLabel) : '') + '</div></button>';
      }).join('') + '</div>' + reportDetailHtml(sel) + '</div>';
    }
    function reportDetailHtml(r) {
      var deps = (rpm.data.departments || []);
      var fwd = '<option value="">ส่งต่อ…</option>' + (r.target !== 'system' ? '<option value="system">ผู้ดูแลระบบ (การใช้งานระบบ)</option>' : '') +
        deps.filter(function (d) { return !(r.target === 'dept' && r.department === d); }).map(function (d) { return '<option value="dept:' + escapeHtml(d) + '">' + escapeHtml(groupLabel(d)) + '</option>'; }).join('');
      return '<div class="rpm-det" data-rpm-det="' + escapeHtml(r.id) + '"><div>' + reportStatusChip(r.status) + ' ' + reportTargetChip(r) + '</div>' +
        '<h3>' + escapeHtml(r.subject) + '</h3>' +
        '<div class="rpm-meta">' + escapeHtml(r.createdByName) + ' · ' + escapeHtml(formatDateTimeThai(r.createdAt)) + (r.page ? ' · หน้า ' + escapeHtml(r.page) : '') + (r.ua ? ' · ' + escapeHtml(r.ua) : '') + '</div>' +
        reportFilesHtml(r.files) + '<div class="rp-thread" style="border-top:0;padding-top:0;margin-top:0">' + reportThreadHtml(r.messages) + '</div>' +
        (r.canManage ? '<textarea id="rpmReply" rows="3" maxlength="3000" placeholder="พิมพ์ตอบกลับผู้แจ้ง..."></textarea>' +
          '<div class="rpm-acts"><select id="rpmStatus" aria-label="สถานะ">' + ['open', 'progress', 'done'].map(function (s) { return '<option value="' + s + '"' + (r.status === s ? ' selected' : '') + '>สถานะ: ' + REPORT_STATUS[s][0] + '</option>'; }).join('') + '</select>' +
          '<select id="rpmForward" aria-label="ส่งต่อ">' + fwd + '</select><span class="grow"></span>' +
          '<button type="button" class="btn btn-success btn-sm rpm-send" id="rpmSend"><i class="fa-solid fa-reply" aria-hidden="true"></i> ส่งคำตอบ</button></div>' : '') +
        '</div>';
    }
    document.getElementById('rpmScope').addEventListener('change', function (e) { rpm.scope = e.target.value; rpm.sel = ''; document.getElementById('rpmWrap').innerHTML = '<div class="loading">กำลังโหลด</div>'; loadReportsManage(); });
    document.getElementById('tab-reports').addEventListener('click', async function (e) {
      var b;
      if ((b = e.target.closest('[data-rpm-f]'))) { rpm.filter = b.getAttribute('data-rpm-f'); renderReportsManage(); return; }
      if ((b = e.target.closest('[data-rpm-id]'))) { rpm.sel = b.getAttribute('data-rpm-id'); renderReportsManage(); return; }
      if ((b = e.target.closest('[data-rp-img]'))) { var r0 = rpm.items.filter(function (x) { return x.id === rpm.sel; })[0]; if (r0) openReportImages(r0.files, Number(b.getAttribute('data-rp-img'))); return; }
      if (e.target.closest('#rpmSend')) {
        var t = document.getElementById('rpmReply'); if (!t.value.trim()) { t.focus(); return; }
        var r = await withProgress('กำลังส่งคำตอบ', function () { return apiCall('reportReply', { id: rpm.sel, body: t.value }); }, { successLabel: 'ส่งคำตอบแล้ว' });
        if (r.ok) loadReportsManage();
      }
    });
    document.getElementById('tab-reports').addEventListener('change', async function (e) {
      if (e.target.id === 'rpmStatus') {
        var r = await withProgress('กำลังเปลี่ยนสถานะ', function () { return apiCall('reportSetStatus', { id: rpm.sel, status: e.target.value }); }, { successLabel: 'เปลี่ยนสถานะแล้ว' });
        loadReportsManage();
      } else if (e.target.id === 'rpmForward' && e.target.value) {
        var v = e.target.value, label = e.target.options[e.target.selectedIndex].textContent;
        var ok = await askConfirm('ส่งต่อเรื่องนี้ถึง <b>' + escapeHtml(label) + '</b>? ผู้รับใหม่จะได้รับแจ้งเตือน', 'ยืนยันการส่งต่อ');
        if (!ok) { e.target.value = ''; return; }
        var r2 = await withProgress('กำลังส่งต่อ', function () { return apiCall('reportForward', { id: rpm.sel, target: v === 'system' ? 'system' : 'dept', department: v === 'system' ? '' : v.slice(5) }); }, { successLabel: 'ส่งต่อเรื่องแล้ว' });
        loadReportsManage();
      }
    });
    // ---------- 2.35.0: ตารางเวลาเรียนเฉพาะกิจ (ส่งให้เว็บเช็คชื่อ) ----------
    var TM_ROWS = [['A', 'คาบ A (เขตพื้นที่)', '07:30', '08:00'], ['B', 'คาบ B (เข้าแถว / โฮมรูม)', '08:00', '08:30'], ['1', 'คาบ 1', '08:30', '09:20'], ['2', 'คาบ 2', '09:20', '10:10'], ['3', 'คาบ 3', '10:20', '11:10'], ['4', 'คาบ 4', '11:10', '12:00'],
      ['L', 'พักกลางวัน', '12:00', '13:00'], ['5', 'คาบ 5', '13:00', '13:50'], ['6', 'คาบ 6', '13:50', '14:40'], ['7', 'คาบ 7', '14:40', '15:30'], ['8', 'คาบ 8', '15:30', '16:20']];
    var tmData = { items: [], today: '' };
    function tmSlotsText(sl) {
      return TM_ROWS.filter(function (r) { return sl[r[0]]; }).map(function (r) { var v = sl[r[0]]; return '<span class="tm-chip' + (r[0] === 'L' ? ' l' : '') + '"><b>' + (r[0] === 'L' ? 'พัก' : r[0]) + '</b> ' + v[0] + '–' + v[1] + '</span>'; }).join('');
    }
    async function loadTimes() {
      var box = document.getElementById('tmList');
      try { tmData = await apiCall('attTimesGet', {}); } catch (e) { box.innerHTML = '<div class="empty-state">' + escapeHtml(e.message) + '</div>'; return; }
      renderTimes();
    }
    tabLoaders.times = loadTimes;
    function renderTimes() {
      var box = document.getElementById('tmList'), T = tmData.today || todayYmd();
      if (!tmData.items.length) { box.innerHTML = '<div class="empty-state">ยังไม่มีตารางเวลาเฉพาะกิจ — ทุกวันใช้เวลาปกติ</div>'; return; }
      box.innerHTML = tmData.items.slice().reverse().map(function (t) {
        var st = t.to < T ? ['off', 'ผ่านแล้ว'] : t.from > T ? ['wait', 'รอเริ่ม'] : ['on', 'กำลังใช้'];
        return '<div class="tm-it"><div class="tm-hd"><b>' + escapeHtml(t.title) + '</b> <span class="tm-st ' + st[0] + '">' + st[1] + '</span></div>' +
          '<div class="tm-sub"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> ' + escapeHtml(eventRangeText({ date: t.from, endDate: t.to })) + (t.by ? ' · ตั้งโดย ' + escapeHtml(t.by) : '') + '</div>' +
          '<div class="tm-chips">' + tmSlotsText(t.slots || {}) + '</div>' +
          '<div class="tm-act"><button type="button" class="btn btn-secondary btn-sm" data-tm-edit="' + escapeHtml(t.id) + '"><i class="fa-solid fa-pen" aria-hidden="true"></i> แก้ไข</button><button type="button" class="btn btn-danger btn-sm" data-tm-del="' + escapeHtml(t.id) + '"><i class="fa-solid fa-trash" aria-hidden="true"></i> ลบ</button></div></div>';
      }).join('');
    }
    document.getElementById('tmList').addEventListener('click', async function (e) {
      var ed = e.target.closest('[data-tm-edit]'), dl = e.target.closest('[data-tm-del]');
      if (ed) { tmOpen(tmData.items.filter(function (x) { return x.id === ed.getAttribute('data-tm-edit'); })[0]); return; }
      if (dl) {
        var t = tmData.items.filter(function (x) { return x.id === dl.getAttribute('data-tm-del'); })[0]; if (!t) return;
        if (!(await askConfirm('ลบ "' + t.title + '"? วันเหล่านั้นกลับไปใช้เวลาปกติ', 'ยืนยันการลบ'))) return;
        var r0 = await withProgress('กำลังลบ', function () { return apiCall('attTimesSave', { del: t.id }); }, { successLabel: 'ลบแล้ว' });
        if (r0.ok) { tmData = r0.data; renderTimes(); }
      }
    });
    document.getElementById('tmAddBtn').addEventListener('click', function () { tmOpen(null); });
    var _tmEl = null;
    function tmOpen(t) {
      if (!_tmEl) {
        _tmEl = document.createElement('div'); _tmEl.className = 'modal-backdrop'; _tmEl.id = 'tmModal'; _tmEl.hidden = true;
        _tmEl.innerHTML = '<div class="modal-box tm-box" role="dialog" aria-modal="true" aria-labelledby="tmTitle"><button type="button" class="modal-close-x" data-tm-x aria-label="ปิด">✕</button>' +
          '<h3 id="tmTitle"></h3>' +
          '<div class="field"><label for="tmName">ชื่อ</label><input type="text" id="tmName" maxlength="120" placeholder="เช่น สัปดาห์เตรียมกีฬาสี (คาบละ 40 นาที)" /></div>' +
          '<div class="tm-2"><div class="field"><label for="tmFrom">ตั้งแต่วันที่</label><input type="date" id="tmFrom" /></div><div class="field"><label for="tmTo">ถึงวันที่</label><input type="date" id="tmTo" /></div></div>' +
          '<div class="tm-gen"><span><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> เติมเวลาให้อัตโนมัติ:</span> คาบ 1 เริ่ม <input type="time" id="tmG1" value="08:30" /> คาบละ <input type="number" id="tmGm" value="40" min="20" max="90" /> นาที · พักกลางวัน <input type="number" id="tmGl" value="40" min="0" max="90" /> นาที (หลังคาบ 4) <button type="button" class="btn btn-secondary btn-sm" id="tmGen">เติมเวลา</button></div>' +
          '<div class="tm-tbl" id="tmRows"></div>' +
          '<p class="hint" style="margin:6px 0 0">เว้นว่าง = ใช้เวลาปกติของคาบนั้น · แก้เวลาเองได้ทุกช่อง (เช่น คาบ 8 = 13:50–16:00)</p>' +
          '<div class="form-error" id="tmErr" hidden></div>' +
          '<div class="modal-actions"><button type="button" class="btn btn-success" id="tmSave"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> บันทึก</button><button type="button" class="btn btn-ghost" data-tm-x>ยกเลิก</button></div></div>';
        document.body.appendChild(_tmEl);
        _tmEl.addEventListener('click', function (e) { if (e.target.closest('[data-tm-x]')) hideModalEl(_tmEl); });
        _tmEl.querySelector('#tmGen').addEventListener('click', function () {
          var s = _tmEl.querySelector('#tmG1').value || '08:30', m = Math.max(20, Math.min(90, +_tmEl.querySelector('#tmGm').value || 40)), l = Math.max(0, Math.min(90, +_tmEl.querySelector('#tmGl').value || 0));
          var cur = (+s.slice(0, 2)) * 60 + (+s.slice(3, 5)), hm = function (x) { return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
          ['1', '2', '3', '4', 'L', '5', '6', '7', '8'].forEach(function (k) { var d = k === 'L' ? l : m; if (k === 'L' && !l) return; tmSet(k, hm(cur), hm(cur + d)); cur += d; });
        });
        _tmEl.querySelector('#tmSave').addEventListener('click', tmSave);
      }
      _tmEl._id = t ? t.id : '';
      _tmEl.querySelector('#tmTitle').textContent = t ? 'แก้ไขตารางเวลาเฉพาะกิจ' : 'เพิ่มตารางเวลาเฉพาะกิจ';
      _tmEl.querySelector('#tmName').value = t ? t.title : '';
      _tmEl.querySelector('#tmFrom').value = t ? t.from : '';
      _tmEl.querySelector('#tmTo').value = t ? t.to : '';
      _tmEl.querySelector('#tmErr').hidden = true;
      var sl = (t && t.slots) || {};
      _tmEl.querySelector('#tmRows').innerHTML = '<div class="tm-r h"><span>คาบ</span><span>เวลาปกติ</span><span>เริ่ม</span><span>ถึง</span></div>' + TM_ROWS.map(function (r) {
        var v = sl[r[0]] || ['', ''];
        return '<div class="tm-r' + (r[0] === 'L' ? ' l' : '') + '" data-k="' + r[0] + '"><span>' + r[1] + '</span><span class="tm-def">' + r[2] + '–' + r[3] + '</span><input type="time" aria-label="' + r[1] + ' เริ่ม" value="' + v[0] + '" /><input type="time" aria-label="' + r[1] + ' ถึง" value="' + v[1] + '" /></div>';
      }).join('');
      showModalEl(_tmEl);
    }
    function tmSet(k, a, b) { var row = _tmEl.querySelector('.tm-r[data-k="' + k + '"]'); if (!row) return; var i = row.querySelectorAll('input'); i[0].value = a; i[1].value = b; }
    async function tmSave() {
      var err = _tmEl.querySelector('#tmErr'), fail = function (m) { err.textContent = m; err.hidden = false; };
      err.hidden = true;
      var slots = {}, bad = '';
      _tmEl.querySelectorAll('.tm-r[data-k]').forEach(function (row) {
        var i = row.querySelectorAll('input'), a = i[0].value, b = i[1].value, k = row.getAttribute('data-k');
        if (!a && !b) return;
        if (!a || !b) { bad = bad || 'กรุณาใส่เวลาให้ครบทั้งเริ่มและถึง (' + row.firstChild.textContent + ')'; return; }
        if (b <= a) { bad = bad || 'เวลาถึงต้องหลังเวลาเริ่ม (' + row.firstChild.textContent + ')'; return; }
        slots[k] = [a, b];
      });
      if (bad) return fail(bad);
      var p = { id: _tmEl._id || undefined, title: _tmEl.querySelector('#tmName').value.trim(), from: _tmEl.querySelector('#tmFrom').value, to: _tmEl.querySelector('#tmTo').value || _tmEl.querySelector('#tmFrom').value, slots: slots };
      if (!p.title) return fail('กรุณาใส่ชื่อ');
      if (!p.from) return fail('กรุณาเลือกวันที่');
      if (!Object.keys(slots).length) return fail('กรุณาใส่เวลาอย่างน้อย 1 คาบ (หรือกด "เติมเวลา")');
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('attTimesSave', p); }, { successLabel: 'บันทึกแล้ว — เว็บเช็คชื่อใช้เวลานี้ในช่วงวันที่ที่ตั้ง' });
      if (r.ok) { tmData = r.data; hideModalEl(_tmEl); renderTimes(); }
    }

    // เปิดแท็บตาม #hash (เช่น กดแจ้งเตือน "เรื่องใหม่" -> announce.html#reports)
    function openTabFromHash() {
      var key = (location.hash || '').replace('#', '');
      var btn = key && document.querySelector('.tab-btn[data-tab="' + key + '"]:not([hidden])');
      if (btn) { if (key === 'reports') _tabLoaded.reports = false; btn.click(); }
    }
    window.__onHashTab = openTabFromHash;

    loadTabIfNeeded('popups');
    openTabFromHash();

    // ---------- ปุ่มรีเฟรชข้อมูล (บนแถบเมนู) ----------
    window.__refreshPageData = function () {
      var activeBtn = document.querySelector('.tab-btn.active');
      var activeTabKey = activeBtn ? activeBtn.getAttribute('data-tab') : 'popups';
      resetSettingsCache();
      _usersPromise = null;
      _eventCategoriesPromise = null;
      _tabLoaded = {};
      return Promise.all([applyBranding(), loadTabIfNeeded(activeTabKey)]);
    };
  
