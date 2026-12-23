/* ย้ายมาจากสคริปต์ในหน้า summary.html — 2.34.3 (ให้เบราว์เซอร์แคชได้ · รองรับ CSP) */
    var session = requireSummaryAccess(); // 1.87.2: + หัวหน้ากลุ่มบริหารงาน
    if (session) mountChrome('summary');

    // ---------- Tabs (โหลดข้อมูลแบบ lazy — แท็บ "สรุปแยกแต่ละงาน" โหลดข้อมูลเฉพาะตอนเปิดแท็บนั้นครั้งแรก) ----------
    var _tabLoaded = {};
    var tabLoaders = {
      all: function () { return loadData(); },
      byassignment: function () { return loadAssignmentSummary(); },
      history: function () { return loadHistory(); } // 2.54.3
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
        document.getElementById('tab-' + tabKey).classList.add('active');
        loadTabIfNeeded(tabKey);
      });
    });

    var allSubs = [];
    var allUsers = [];
    // ---------- 2.54.3: ประวัติการส่งงาน — ใครส่งงานอะไร เมื่อไร ----------
    // ใช้ข้อมูลชุดเดียวกับแท็บ "ทั้งหมด" (adminListAllSubmissions ปีปัจจุบัน — เห็นเฉพาะงานที่บัญชีนั้นเข้าถึง) ไม่เรียก Worker เพิ่ม
    // ไฟล์ของครูคนเดียวกัน งานเดียวกัน ส่งห่างกันไม่เกิน 10 นาที = การส่ง 1 ครั้ง
    // "ส่งใหม่" = อัปโหลดทับไฟล์เดิม หรือเคยส่งงานนี้ (ปี/ภาคเรียน/รอบเดียวกัน) มาก่อนแล้ว
    var HX_PAGE = 50, hxShown = HX_PAGE, hxEvents = [];
    var HX_DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'], HX_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    function hxDayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function hxDayLabel(d) {
      var today = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
      var base = HX_DOW[d.getDay()] + ' ' + d.getDate() + ' ' + HX_MON[d.getMonth()] + ' ' + (d.getFullYear() + 543);
      return hxDayKey(d) === hxDayKey(today) ? 'วันนี้ · ' + base : hxDayKey(d) === hxDayKey(y) ? 'เมื่อวาน · ' + base : base;
    }
    function hxBuild(rows) {
      var byUserJob = {};
      rows.slice().sort(function (a, b) { return String(a.uploadedAt).localeCompare(String(b.uploadedAt)); }).forEach(function (s) {
        var k = s.teacherId + '|' + (s.categoryId || s.categoryName) + '|' + s.academicYear + '|' + s.semester + '|' + (s.eventId || '');
        var list = byUserJob[k] || (byUserJob[k] = []), last = list[list.length - 1], t = new Date(s.uploadedAt).getTime();
        if (last && t - last.t1 <= 10 * 60 * 1000) { last.files.push(s); last.t1 = t; if (s.replaced) last.again = true; return; }
        list.push({ files: [s], t0: t, t1: t, again: !!s.replaced || list.length > 0, s: s });
      });
      var ev = [];
      Object.keys(byUserJob).forEach(function (k) { ev = ev.concat(byUserJob[k]); });
      return ev.sort(function (a, b) { return b.t1 - a.t1; });
    }
    async function loadHistory() {
      var wrap = document.getElementById('hxWrap');
      try {
        await ensureTerm();
        var y = String((curTerm && curTerm.year) || '');
        var res = await Promise.all([subCache.get(y), allUsers.length ? Promise.resolve(null) : apiCall('adminListUsers', {})]);
        if (res[1]) allUsers = res[1].filter(function (u) { return u.role === 'teacher' || u.hasHub; });
        hxEvents = hxBuild(res[0].items || []);
        var gs = {}; allUsers.forEach(function (u) { if (u.subjectGroup) gs[u.subjectGroup] = 1; });
        var gSel = document.getElementById('hxGroup'), cur = gSel.value;
        gSel.innerHTML = '<option value="">ทุกกลุ่มสาระ</option>' + Object.keys(gs).sort(function (a, b) { return a.localeCompare(b, 'th'); }).map(function (g) { return '<option value="' + escapeHtml(g) + '">' + escapeHtml(g) + '</option>'; }).join('');
        gSel.value = cur;
        hxShown = HX_PAGE; renderHistory();
      } catch (err) { wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>'; }
    }
    function renderHistory() {
      var wrap = document.getElementById('hxWrap'); if (!wrap) return;
      var q = document.getElementById('hxSearch').value.trim().toLowerCase(), rg = document.getElementById('hxRange').value, grp = document.getElementById('hxGroup').value;
      var sg = {}; allUsers.forEach(function (u) { sg[u.id] = u.subjectGroup || ''; });
      var from = 0;
      if (rg !== 'term') { var d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - (Number(rg) - 1)); from = d0.getTime(); }
      var list = hxEvents.filter(function (e) {
        var s = e.s;
        if (rg === 'term') { if (!curTerm || String(s.academicYear) !== String(curTerm.year) || String(s.semester) !== String(curTerm.semester)) return false; }
        else if (e.t1 < from) return false;
        if (grp && sg[s.teacherId] !== grp) return false;
        if (q && (String(s.teacherName) + ' ' + String(s.categoryName) + ' ' + e.files.map(function (f) { return f.title || f.fileName || ''; }).join(' ')).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      var rgLabel = document.getElementById('hxRange').selectedOptions[0].textContent;
      var people = {}; list.forEach(function (e) { people[e.s.teacherId] = 1; });
      if (!list.length) { wrap.innerHTML = '<div class="hx-sum">' + escapeHtml(rgLabel) + '</div><div class="empty-state">ยังไม่มีการส่งงาน' + (q || grp ? 'ที่ตรงกับตัวกรอง' : 'ในช่วงนี้') + '</div>'; return; }
      var html = '<div class="hx-sum">' + escapeHtml(rgLabel) + ' · ส่งงาน ' + list.length + ' ครั้ง · ครู ' + Object.keys(people).length + ' คน</div>', lastDay = '';
      list.slice(0, hxShown).forEach(function (e) {
        var s = e.s, d = new Date(e.t1), dk = hxDayKey(d);
        if (dk !== lastDay) { html += '<div class="hx-day">' + hxDayLabel(d) + '</div>'; lastDay = dk; }
        var nm = String(s.teacherName || ''), ini = nm.replace(/^(นางสาว|นาง|นาย|ว่าที่ร้อยตรี|ว่าที่ ร\.ต\.|ดร\.)\s*/, '').charAt(0) || '?';
        var f0 = e.files[0], ttl = f0.title || f0.fileName || '', more = e.files.length > 1 ? ' และอีก ' + (e.files.length - 1) + ' ไฟล์' : '';
        var term = s.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + s.semester;
        html += '<div class="hx-row"><div class="hx-t">' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '</div><div class="hx-av" aria-hidden="true">' + escapeHtml(ini) + '</div>' +
          '<div class="hx-b"><div><b>' + escapeHtml(nm) + '</b> ' + (e.again ? '<span class="hx-again">ส่งใหม่</span>' : 'ส่ง') + ' <span class="hx-ty">' + categoryDotHtml(categoryColorMap[s.categoryId]) + escapeHtml(s.categoryName || '') + '</span></div>' +
          '<div class="hx-s">' + escapeHtml(ttl) + escapeHtml(more) + ' · ' + term + '/' + escapeHtml(s.academicYear) + (sg[s.teacherId] ? ' · ' + escapeHtml(sg[s.teacherId]) : '') + '</div></div></div>';
      });
      if (list.length > hxShown) html += '<div class="hx-more"><button type="button" class="btn btn-ghost btn-sm" id="hxMore"><i class="fa-solid fa-chevron-down ui-icon" aria-hidden="true"></i> ดูเพิ่มเติม (เหลือ ' + (list.length - hxShown) + ')</button></div>';
      wrap.innerHTML = html;
      var mb = document.getElementById('hxMore'); if (mb) mb.onclick = function () { hxShown += HX_PAGE; renderHistory(); };
    }
    ['hxSearch', 'hxRange', 'hxGroup'].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      el.addEventListener(id === 'hxSearch' ? 'input' : 'change', function () { hxShown = HX_PAGE; renderHistory(); });
    });

    // { categoryId: color } — ใช้แสดงจุดสีหน้าชื่อประเภทงานในตาราง/การ์ดของหน้านี้ (ตั้งแต่ V9.7)
    // ใช้ calendarListWorkCategories แทน adminListWorkCategories เพราะหน้านี้เข้าได้ทั้ง Super Admin และเจ้าหน้าที่ฝ่ายวิชาการ
    // (adminListWorkCategories จำกัดเฉพาะ Super Admin เท่านั้น ใช้ตรงนี้จะพังสำหรับบัญชีเจ้าหน้าที่)
    var categoryColorMap = {};
    var summaryCats = []; function catById(id) { return summaryCats.filter(function (c) { return c.id === id; })[0] || null; } // 1.97
    async function refreshCategoryColors() {
      try {
        var cats = await apiCall('calendarListWorkCategories', {});
        categoryColorMap = buildCategoryColorMap(cats);
        summaryCats = cats; // 1.97
        renderTable();
        renderAssignmentSummary();
      } catch (err) { /* ไม่ต้องแจ้ง error — แค่ตกไปใช้สีเริ่มต้นแทน */ }
    }

    // 1.48.121026: ตัวกรองปีการศึกษา + ภาคเรียน (ทั้ง 2 แท็บ) เริ่มต้นที่ภาคเรียนปัจจุบันตอนเปิดหน้าครั้งแรก — ครั้งต่อไปคงค่าที่ผู้ใช้เลือกไว้
    var curTerm = null;
    var _termDefaulted = {};
    async function ensureTerm() {
      if (curTerm) return;
      try { curTerm = await currentAcademicTerm(); } catch (e) { curTerm = { year: '', semester: '' }; }
    }
    function withCurrentYear(years) {
      if (curTerm && curTerm.year && years.indexOf(String(curTerm.year)) === -1) { years.push(String(curTerm.year)); years.sort().reverse(); }
      return years;
    }
    function applyTermDefault(key, yearSel, semSel) {
      if (_termDefaulted[key] || !curTerm || !curTerm.year) return;
      _termDefaulted[key] = true;
      yearSel.value = String(curTerm.year);
      if (Array.prototype.some.call(semSel.options, function (o) { return o.value === String(curTerm.semester); })) semSel.value = String(curTerm.semester);
    }

    // 1.63: โหลดผลงานทีละปีการศึกษา (ค่าเริ่มต้น = ปีปัจจุบัน) · "ทุกปีการศึกษา" = โหลดทั้งหมด · ปีที่โหลดแล้วจำไว้
    // สถิติด้านบน (จำนวนผลงานทั้งหมด / ครูที่ส่งแล้ว) ยังนับจากทุกปี — Worker ส่งมาแบบสรุป (withMeta)
    var subCache = makeYearCache(function (y) { return apiCall('adminListAllSubmissions', { year: y, withMeta: true }); });
    var subMeta = { total: 0, years: [], teacherIds: [] }, subYear = null;
    async function loadData() { subCache.clear(); await loadSubYear(subYear); }
    async function loadSubYear(y) {
      sumShown = LIST_PAGE;
      var wrap = document.getElementById('subTableWrap');
      try {
        await ensureTerm();
        if (y === null || y === undefined) y = String((curTerm && curTerm.year) || '');
        subYear = y;
        if (!subCache.has(y)) softLoad(wrap, yearLoadingHtml(y));
        var results = await Promise.all([subCache.get(y), allUsers.length ? Promise.resolve(null) : apiCall('adminListUsers', {})]);
        if (subYear !== y) return;
        allSubs = results[0].items || []; subMeta = results[0];
        if (results[1]) allUsers = results[1].filter(function (u) { return u.role === 'teacher' || u.hasHub; });
        fillYearFilter();
        renderStats();
        renderTable();
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }

    function fillYearFilter() {
      var years = withCurrentYear((subMeta.years || []).slice());
      if (subYear && years.indexOf(subYear) === -1) years.push(subYear);
      var sel = document.getElementById('fYear');
      var currentVal = sel.value;
      sel.innerHTML = '<option value="">ทุกปีการศึกษา</option>'; // เคลียร์ตัวเลือกเดิมก่อน กัน option ซ้ำตอนรีเฟรชข้อมูลซ้ำ
      years.forEach(function (y) {
        var opt = document.createElement('option');
        opt.value = y; opt.textContent = 'ปีการศึกษา ' + y;
        sel.appendChild(opt);
      });
      applyTermDefault('all', sel, document.getElementById('fSemester'));
      sel.value = subYear || ''; // 1.63: ปีที่โหลดอยู่
    }

    function renderStats() {
      var submittedIds = new Set(subMeta.teacherIds || []); // 1.63: ทุกปี
      document.getElementById('statTotalUsers').textContent = allUsers.length;
      if (document.getElementById('statSubmittedUsers')) document.getElementById('statSubmittedUsers').textContent = Array.from(submittedIds).filter(function (id) {
        return allUsers.some(function (u) { return u.id === id; });
      }).length;
      document.getElementById('statTotalSubs').textContent = subMeta.total || 0;
    }

    function currentFilters() {
      return {
        search: document.getElementById('fSearch').value.trim().toLowerCase(),
        year: document.getElementById('fYear').value,
        semester: document.getElementById('fSemester').value
      };
    }

    // ---------- รายการผลงานทั้งหมด แบบ C (1.53.121026) — จัดกลุ่มตาม "ประเภทงาน + ปีการศึกษา/ภาคเรียน" ----------
    // แถวย่อ: ป้ายภาคเรียน/ปี + ชื่อประเภทงาน + กลุ่มบริหารงาน + "ส่ง N คน · M ไฟล์" · ขยาย: ตารางรายชื่อครูที่ส่ง (จำนวนไฟล์ / ส่งล่าสุด)
    // กด "ดูไฟล์" ที่ชื่อครูเพื่อดูรายการไฟล์ของคนนั้น (ไอคอนตามชนิดไฟล์ + พรีวิว/ดาวน์โหลด — Word/Excel/PowerPoint ดาวน์โหลดอย่างเดียว)
    var sumExpanded = {}, sumTeacherOpen = {}, _sumGroups = {}, sumShown = LIST_PAGE; // 1.63: แสดงทีละ 50 ประเภทงาน
    function sumGroupKey(s) { return (s.categoryId || ('name:' + (s.categoryName || ''))) + '|' + s.academicYear + '|' + s.semester; }
    function sumTermTile(g) {
      var summer = g.semester === 'summer';
      return '<div class="ordc-date term" aria-hidden="true"><span class="m">ภาคเรียน</span><span class="d' + (summer ? ' long' : '') + '">' + (summer ? 'ฤดูร้อน' : escapeHtml(g.semester)) + '</span><span class="y">' + escapeHtml(g.academicYear) + '</span></div>';
    }
    function sumFileIcon(s) { return fileTypeIconHtml(s.title || s.fileName, s.mimeType, 'sm'); } // 1.85.3
    function buildSumGroups(rows) {
      var map = {}, order = [];
      rows.forEach(function (s) {
        var k = sumGroupKey(s);
        if (!map[k]) { map[k] = { key: k, categoryId: s.categoryId, categoryName: s.categoryName || '', academicYear: s.academicYear, semester: s.semester, teachers: {}, tOrder: [], files: 0, latest: '' }; order.push(k); }
        var g = map[k];
        if (!g.teachers[s.teacherId]) { g.teachers[s.teacherId] = { id: s.teacherId, name: s.teacherName, items: [], latest: '' }; g.tOrder.push(s.teacherId); }
        var t = g.teachers[s.teacherId];
        t.items.push(s); g.files++;
        if (String(s.uploadedAt) > t.latest) t.latest = String(s.uploadedAt);
        if (String(s.uploadedAt) > g.latest) g.latest = String(s.uploadedAt);
      });
      var groups = order.map(function (k) {
        var g = map[k];
        g.list = g.tOrder.map(function (id) { var t = g.teachers[id]; t.items.sort(function (x, y) { return String(x.uploadedAt) < String(y.uploadedAt) ? -1 : 1; }); return t; })
          .sort(function (x, y) { return String(x.name).localeCompare(String(y.name), 'th'); });
        return g;
      });
      groups.sort(function (x, y) {
        var kx = x.academicYear + '|' + x.semester, ky = y.academicYear + '|' + y.semester;
        if (kx !== ky) return kx < ky ? 1 : -1;
        return String(x.categoryName).localeCompare(String(y.categoryName), 'th');
      });
      return groups;
    }
    function sumFilesHtml(g, t) {
      return '<tr class="sum-files-row"><td colspan="4"><table class="sub-files sum-files"><tbody>' + t.items.map(function (s, i) {
        var office = false; // 1.72: ทุกชนิดไฟล์พรีวิวได้
        return '<tr><td class="n">' + (i + 1) + '</td><td><div class="sub-file-name">' + sumFileIcon(s) + '<span class="sub-file-title">' + escapeHtml(s.title || s.fileName) + '</span></div></td>' +
          '<td class="dt">' + escapeHtml(formatDateTimeThai(s.uploadedAt)) + '</td>' +
          '<td class="a">' + (isSurveySub(s) ? '<button type="button" class="icon-btn" data-sum-preview="' + escapeHtml(s.id) + '" title="ดูคำตอบ" aria-label="ดูคำตอบ"><i class="fa-solid fa-eye"></i></button></td></tr>' : (office ? '' : '<button type="button" class="icon-btn" data-sum-preview="' + escapeHtml(s.id) + '" title="พรีวิว" aria-label="พรีวิว ' + escapeHtml(s.title) + '"><i class="fa-solid fa-eye"></i></button>') +
          '<a class="icon-btn" href="' + escapeHtml(driveDownloadUrl(s.fileUrl) || s.fileUrl) + '" target="_blank" rel="noopener" download title="ดาวน์โหลด" aria-label="ดาวน์โหลด ' + escapeHtml(s.title) + '"><i class="fa-solid fa-download"></i></a></td></tr>');
      }).join('') + '</tbody></table></td></tr>';
    }
    function sumGroupHtml(g) {
      _sumGroups[g.key] = g;
      var open = !!sumExpanded[g.key];
      var dept = g.categoryId ? _catDeptMap[g.categoryId] : '';
      return '<li class="ordc-item sum-group' + (open ? ' open' : '') + '" data-sum-group="' + escapeHtml(g.key) + '">' +
        '<div class="ordc-main" data-sum-expand="' + escapeHtml(g.key) + '" role="button" tabindex="0" aria-expanded="' + open + '">' +
          sumTermTile(g) +
          '<div class="ordc-body"><div class="ordc-title" title="' + escapeHtml(g.categoryName || 'ไม่ระบุประเภทงาน') + '">' + (g.categoryId ? categoryDotHtml(categoryColorMap[g.categoryId]) : '') + escapeHtml(g.categoryName || 'ไม่ระบุประเภทงาน') + '</div>' +
            '<div class="ordc-chips">' + (dept ? '<span class="ordc-chip dept-c"' + deptColorAttr(dept) + '>' + escapeHtml(groupLabel(dept)) + '</span>' : '') +
              '<span class="ordc-chip cnt"><i class="fa-solid fa-users"></i> ส่ง ' + g.list.length + ' คน · ' + g.files + ' ไฟล์</span></div></div>' +
          '<i class="fa-solid fa-chevron-down ordc-chev" aria-hidden="true"></i>' +
        '</div>' +
        (open ? '<div class="ordc-detail"><table class="sub-files sum-teachers"><thead><tr><th>ชื่อ-สกุล</th><th>จำนวน</th><th>วันที่ส่ง</th><th><span class="sr-only">ไฟล์</span></th></tr></thead><tbody>' +
          g.list.map(function (t) {
            var tk = g.key + '|' + t.id, to = !!sumTeacherOpen[tk];
            return '<tr class="sum-teacher' + (to ? ' open' : '') + '"><td class="sum-name">' + escapeHtml(t.name) + '</td><td><span class="ordc-chip cnt">' + t.items.length + ' ไฟล์</span></td>' +
              '<td class="dt">ส่งล่าสุด ' + escapeHtml(formatDateTimeThai(t.latest)) + '</td>' +
              '<td class="a"><button type="button" class="btn btn-ghost btn-sm sum-files-btn" data-sum-teacher="' + escapeHtml(tk) + '" aria-expanded="' + to + '">' + (to ? 'ซ่อนไฟล์' : 'ดูไฟล์') + ' <i class="fa-solid fa-chevron-down"></i></button></td></tr>' +
              (to ? sumFilesHtml(g, t) : '');
          }).join('') + '</tbody></table></div>' : '') +
        '</li>';
    }
    function renderTable() {
      var f = currentFilters();
      var rows = allSubs.filter(function (s) {
        if (f.year && s.academicYear !== f.year) return false;
        if (f.semester && s.semester !== f.semester) return false;
        if (f.search) {
          var hay = (s.teacherName + ' ' + s.title + ' ' + (s.categoryName || '') + ' ' + (s.fileName || '')).toLowerCase();
          if (hay.indexOf(f.search) === -1) return false;
        }
        return true;
      });
      var wrap = document.getElementById('subTableWrap');
      if (rows.length === 0) { wrap.innerHTML = '<div class="empty-state">ไม่พบรายการที่ตรงกับเงื่อนไข</div>'; return; }
      var groups = buildSumGroups(rows);
      var people = {}; rows.forEach(function (s) { people[s.teacherId] = 1; });
      wrap.innerHTML = '<div class="ordc-count hint">' + groups.length + ' ประเภทงาน · ' + rows.length + ' ไฟล์ · ' + Object.keys(people).length + ' คน</div>' +
        '<ul class="ordc-list sum-list">' + groups.slice(0, sumShown).map(sumGroupHtml).join('') + '</ul>' + listMoreHtml(sumShown, groups.length);
    }
    (function bindSumList() {
      var wrap = document.getElementById('subTableWrap');
      wrap.addEventListener('click', function (e) {
        if (e.target.closest('a[download]')) return;
        var t = e.target.closest('[data-sum-expand],[data-sum-teacher],[data-sum-preview]');
        if (!t || !wrap.contains(t)) return;
        if (t.hasAttribute('data-sum-expand')) { var k = t.getAttribute('data-sum-expand'); sumExpanded[k] = !sumExpanded[k]; renderTable(); return; }
        if (t.hasAttribute('data-sum-teacher')) { var tk = t.getAttribute('data-sum-teacher'); sumTeacherOpen[tk] = !sumTeacherOpen[tk]; renderTable(); return; }
        var sid = t.getAttribute('data-sum-preview');
        var s0 = allSubs.filter(function (x) { return x.id === sid; })[0];
        if (!s0) return;
        if (isSurveySub(s0)) { showAnswersModal(s0.teacherName + ' — ' + s0.categoryName, s0.customFieldValues, 'ตอบเมื่อ ' + formatDateTimeThai(s0.uploadedAt)); return; } // 1.98
        var g = _sumGroups[sumGroupKey(s0)], tch = g && g.teachers[s0.teacherId];
        var list = (tch ? tch.items : [s0]);
        var show = function (i) {
          var s = list[i];
          openFilePreview(drivePreviewUrl(s.fileUrl), s.teacherName + ' — ' + (s.title || s.fileName), s.fileUrl, undefined,
            list.length > 1 ? { index: i, total: list.length, go: show } : null, fileKindOf(s.title || s.fileName, s.mimeType));
        };
        show(Math.max(0, list.indexOf(s0)));
      });
      wrap.addEventListener('keydown', function (e) {
        var t = e.target.closest && e.target.closest('[data-sum-expand]');
        if (!t || e.target !== t || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        var k = t.getAttribute('data-sum-expand'); sumExpanded[k] = !sumExpanded[k]; renderTable();
        var again = wrap.querySelector('[data-sum-expand="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"]');
        if (again) again.focus();
      });
    })();

    document.getElementById('fSearch').addEventListener('input', debounce(function () { sumShown = LIST_PAGE; renderTable(); }, 200));
    document.getElementById('subTableWrap').addEventListener('click', function (e) { var mb = e.target.closest('[data-more]'); if (mb) { sumShown = mb.hasAttribute('data-more-all') ? 1e9 : sumShown + LIST_PAGE; renderTable(); } });
    document.getElementById('fYear').addEventListener('change', function () { loadSubYear(this.value); });
    document.getElementById('fSemester').addEventListener('change', function () { sumShown = LIST_PAGE; renderTable(); });

    // ---------- สรุปแยกแต่ละงาน ----------
    function statusBadge(status) {
      if (status === 'onTime') return '<span class="badge badge-ontime">ส่งตามกำหนด</span>';
      if (status === 'late') return '<span class="badge badge-late">ส่งหลังกำหนด</span>';
      return '<span class="badge badge-missing">ยังไม่ส่ง</span>';
    }

    var allAssignments = [];

    // เติม dropdown ตัวกรองทั้ง 3 ช่อง (งาน/ปีการศึกษา/ภาคเรียน) จากรายการกำหนดการที่โหลดมาจริง — คงค่าที่เลือกไว้เดิมถ้ายังใช้ได้อยู่หลังรีเฟรชข้อมูล
    function fillAssignmentFilters() {
      var asgSel = document.getElementById('asgFilterAssignment');
      var yearSel = document.getElementById('asgFilterYear');
      var curAsg = asgSel.value, curYear = yearSel.value;

      asgSel.innerHTML = '<option value="">ทุกงาน</option>';
      var seenSeries = {};
      allAssignments.forEach(function (a) {
        if (a.seriesId) { if (seenSeries[a.seriesId]) return; seenSeries[a.seriesId] = 1; } // 1.88: งานแบบหลายรอบ = ตัวเลือกเดียว
        var opt = document.createElement('option');
        opt.value = a.seriesId ? 's:' + a.seriesId : a.eventId; opt.textContent = a.seriesId ? a.categoryName + ' (' + allAssignments.filter(function (x) { return x.seriesId === a.seriesId; }).length + ' รอบ)' : a.title;
        asgSel.appendChild(opt);
      });
      if (Array.prototype.some.call(asgSel.options, function (o) { return o.value === curAsg; })) asgSel.value = curAsg;

      var years = withCurrentYear(Array.from(new Set(allAssignments.map(function (a) { return a.academicYear; }))).filter(Boolean).sort().reverse());
      yearSel.innerHTML = '<option value="">ทุกปีการศึกษา</option>';
      years.forEach(function (y) {
        var opt = document.createElement('option');
        opt.value = y; opt.textContent = 'ปีการศึกษา ' + y;
        yearSel.appendChild(opt);
      });
      if (years.indexOf(curYear) !== -1) yearSel.value = curYear;
      applyTermDefault('asg', yearSel, document.getElementById('asgFilterSemester'));
    }

    // 1.68: รายการตามตัวกรอง + ช่องค้นหา (ตรงชื่องาน/ประเภทงาน = ทั้งงาน · ตรงชื่อครู = เฉพาะแถวของครูคนนั้น)
    function filteredAssignments() {
      var fAsg = document.getElementById('asgFilterAssignment').value;
      var fYear = document.getElementById('asgFilterYear').value;
      var fSem = document.getElementById('asgFilterSemester').value;
      var q = document.getElementById('asgSearch').value.replace(/\s+/g, '').toLowerCase();
      var norm = function (v) { return String(v || '').replace(/\s+/g, '').toLowerCase(); };
      var out = [];
      allAssignments.forEach(function (a) {
        if (fAsg && (fAsg.indexOf('s:') === 0 ? a.seriesId !== fAsg.slice(2) : a.eventId !== fAsg)) return;
        if (fYear && a.academicYear !== fYear) return;
        if (fSem && a.semester !== fSem) return;
        if (!q || norm(a.title).indexOf(q) !== -1 || norm(a.categoryName).indexOf(q) !== -1) { out.push(a); return; }
        var rows = a.rows.filter(function (r) { return norm(r.userName).indexOf(q) !== -1 || norm(r.subjectGroup).indexOf(q) !== -1; });
        if (rows.length) out.push(Object.assign({}, a, { rows: rows }));
      });
      return out;
    }
    function renderAssignmentSummary() {
      var wrap = document.getElementById('assignmentSummaryWrap');
      if (allAssignments.length === 0) {
        wrap.innerHTML = '<div class="empty-state">ยังไม่มีกำหนดการในปฏิทินที่ผูกกับประเภทงานไว้</div>';
        return;
      }
      var filtered = filteredAssignments();
      if (filtered.length === 0) {
        wrap.innerHTML = '<div class="empty-state">ไม่พบงานที่ตรงกับตัวกรองที่เลือก</div>';
        return;
      }
      // 1.68: แสดงทีละ 10 งาน + "แสดงเพิ่ม" (งานละหลายสิบแถว — แสดงพร้อมกันทั้งหมดหน้าเว็บช้ามาก) · รายงานยังรวมทุกงานตามตัวกรอง
      // 1.88: งานแบบหลายรอบรวมเป็นการ์ดเดียว (ตาราง ครู × รอบ)
      var units = [], bySeries = {};
      filtered.forEach(function (a) {
        if (!a.seriesId) { units.push(a); return; }
        if (!bySeries[a.seriesId]) { bySeries[a.seriesId] = { series: [] }; units.push(bySeries[a.seriesId]); }
        bySeries[a.seriesId].series.push(a);
      });
      var html = '<div class="ordc-count hint">' + units.length + ' งาน</div>';
      var total = units.length;
      units.slice(0, asgShown).forEach(function (a) {
        if (a.series) { html += seriesMatrixHtml(a.series); return; }
        var noRv = a.reviewMode === 'none';
        var dateRange = a.endDate && a.endDate !== a.date ? formatDateThai(a.date) + ' – ' + formatDateThai(a.endDate) : formatDateThai(a.date);
        var semLabel = a.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester;
        var onTimeCount = a.rows.filter(function (r) { return r.status === 'onTime'; }).length;
        var lateCount = a.rows.filter(function (r) { return r.status === 'late'; }).length;
        var missingCount = a.rows.filter(function (r) { return r.status === 'missing'; }).length;
        if (a.manual) { html += manualCardHtml(a, dateRange, semLabel); return; } // 1.93: ตรวจรายคน
        html += '<div class="card" style="margin-bottom:16px; box-shadow:none; border:1px solid var(--border);">' +
          '<div class="section-title" style="justify-content:space-between; flex-wrap:wrap;">' +
            '<span>' + icon('tag', 16) + ' ' + escapeHtml(a.title) + '</span>' +
            '<span class="hint" style="margin:0;">กำหนดส่ง: ' + dateRange + '</span>' +
          '</div>' +
          '<div class="sub-item-meta" style="margin-bottom:12px;">ประเภทงาน: <b>' + categoryDotHtml(categoryColorMap[a.categoryId]) + escapeHtml(a.categoryName) + '</b>' + categoryDeptBadgeHtml(a.categoryId) + ' · ปีการศึกษา ' + escapeHtml(a.academicYear) + ' · ' + semLabel +
            ' · <span class="badge badge-ontime">ตามกำหนด ' + onTimeCount + '</span> <span class="badge badge-late">หลังกำหนด ' + lateCount + '</span> <span class="badge badge-missing">ยังไม่ส่ง ' + missingCount + '</span>' +
            (noRv ? ' <span class="badge asg-rvsum">ดูแค่ว่าส่งแล้ว</span>' : reviewSummaryChip(a)) +
          '</div>' + eventLinksHtml(a.links, true) + ajBtnHtml(a) +
          ((canReview || a.respMine) && !noRv ? reviewAllBtnHtml(a) : '') + // 1.94: ผู้รับผิดชอบตรวจได้
          '<div class="table-wrap asg-wrap"><table class="asg-table"><thead><tr><th>' + (a.roomBased ? 'ห้อง' : 'ชื่อ-สกุล') + '</th><th>สถานะ</th><th>วันเวลาที่ส่ง (ครั้งแรก)</th>' + (noRv ? '' : '<th class="asg-rvh">การตรวจ</th>') + '</tr></thead><tbody>';
        a.rows.forEach(function (r) {
          // 1.80: มือถือ = แถวละคน (ชื่อบรรทัดบน · สถานะ/วันที่ส่ง/การตรวจ/ปุ่มบรรทัดล่าง — ดู .asg-table ใน style.css)
          html += '<tr>' +
            '<td class="asg-name">' + escapeHtml(r.userName) + specHtml(r) + (r.room && r.subjectGroup ? '<small class="hint" style="display:block; margin:0;">' + escapeHtml(r.subjectGroup) + '</small>' : '') + '</td>' +
            '<td class="asg-st">' + statusBadge(r.status) + '</td>' +
            '<td class="asg-time">' + (r.submittedAt ? formatDateTimeThai(r.submittedAt) : '<span class="asg-none">-</span>') + '</td>' +
            // 1.85.2: ป้ายการตรวจ + หมายเหตุ + ปุ่ม อยู่ในช่องเดียว (ปุ่มกว้างเท่ากัน ชิดขวา)
            (noRv ? '' : '<td class="asg-rv">' + (r.status === 'missing' ? '<span class="asg-none">—</span>' : '<div class="asg-rvc"><div class="asg-rvs">' + reviewCellHtml(r) + '</div>' +
              ((canReview || a.respMine) ? '<button type="button" class="btn btn-sm rv-btn ' + (r.review && (r.review.status === 'reviewed' || r.review.status === 'revise') ? 'btn-secondary' : 'btn-primary') + '" data-rv-ev="' + escapeHtml(a.eventId) + '" data-rv-u="' + escapeHtml(r.userId) + '">' + (r.review && (r.review.status === 'reviewed' || r.review.status === 'revise') ? 'ดู' : 'ตรวจ') + '</button>' : '') + '</div>') + '</td>') +
          '</tr>';
        });
        html += '</tbody></table></div></div>';
      });
      var left = total - Math.min(total, asgShown);
      wrap.innerHTML = html + (left > 0 ? '<div class="list-more"><button type="button" class="btn btn-secondary btn-sm" data-more="1"><i class="fa-solid fa-chevron-down"></i> แสดงเพิ่ม ' + Math.min(ASG_PAGE, left) + ' งาน (เหลือ ' + left + ')</button></div>' : '');
    }
    // ---------- 1.93: งาน "แจ้งเตือน + เจ้าหน้าที่ตรวจรายคน" ----------
    function manualStatusHtml(r) {
      if (r.status !== 'missing') return '<span class="badge ' + (r.status === 'late' ? 'badge-late' : 'badge-ontime') + '">' + (r.status === 'late' ? 'ส่งหลังกำหนด' : 'ตรวจแล้ว') + '</span>';
      if (r.reported) return '<span class="badge mc-st rep">ครูแจ้งว่าส่งแล้ว</span>';
      return '<span class="badge badge-missing">ยังไม่ตรวจ</span>';
    }
    function manualBtnHtml(a, label) {
      return '<button type="button" class="btn btn-sm ' + (a.canCheck ? 'btn-success' : 'btn-secondary') + '" data-mc-ev="' + escapeHtml(a.eventId) + '"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> ' + escapeHtml(label || (a.canCheck ? 'ตรวจรายคน' : 'ดูรายชื่อ')) + '</button>';
    }
    function manualCardHtml(a, dateRange, semLabel) {
      var got = a.rows.filter(function (r) { return r.status !== 'missing'; }).length, lateN = a.rows.filter(function (r) { return r.status === 'late'; }).length;
      var rep = a.rows.filter(function (r) { return r.status === 'missing' && r.reported; }).length;
      var h = '<div class="card" style="margin-bottom:16px; box-shadow:none; border:1px solid var(--border);">' +
        '<div class="section-title" style="justify-content:space-between; flex-wrap:wrap;">' +
          '<span>' + icon('tag', 16) + ' ' + escapeHtml(a.title) + ' <span class="evl-mc"><i class="fa-solid fa-' + (a.roomBased ? 'door-open' : 'clipboard-check') + '" aria-hidden="true"></i> ' + (a.roomBased ? 'ตรวจรายห้อง' : 'ตรวจรายคน') + '</span></span>' +
          '<span class="hint" style="margin:0;">กำหนดส่ง: ' + dateRange + '</span>' +
        '</div>' +
        '<div class="sub-item-meta" style="margin-bottom:12px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">ประเภทงาน: <b>' + categoryDotHtml(categoryColorMap[a.categoryId]) + escapeHtml(a.categoryName) + '</b>' + categoryDeptBadgeHtml(a.categoryId) + ' · ปีการศึกษา ' + escapeHtml(a.academicYear) + ' · ' + semLabel +
          ' · <span class="badge badge-ontime">ตรวจแล้ว ' + (got - lateN) + '</span>' + (lateN ? ' <span class="badge badge-late">ส่งหลังกำหนด ' + lateN + '</span>' : '') + (rep ? ' <span class="badge mc-st rep">ครูแจ้งแล้ว ' + rep + '</span>' : '') + ' <span class="badge badge-missing">ยังไม่ตรวจ ' + (a.rows.length - got - rep) + '</span>' +
          '<span style="flex:1"></span>' + (a.roomBased ? '' : ajBtnHtml(a, true)) + manualBtnHtml(a) +
        '</div>' +
        '<div class="table-wrap asg-wrap"><table class="asg-table"><thead><tr><th>' + (a.roomBased ? 'ห้อง (ครูที่ปรึกษา)' : 'ชื่อ-สกุล') + '</th><th>สถานะ</th><th>วันที่ตรวจ</th><th>หมายเหตุ</th></tr></thead><tbody>';
      a.rows.forEach(function (r) {
        h += '<tr><td class="asg-name">' + escapeHtml(r.userName) + specHtml(r) + (r.room && r.subjectGroup ? '<small class="hint" style="display:block;margin:0">' + escapeHtml(r.subjectGroup) + '</small>' : '') + '</td><td class="asg-st">' + manualStatusHtml(r) + '</td>' +
          '<td class="asg-time">' + (r.submittedAt ? formatDateTimeThai(r.submittedAt) : (r.reported && r.reportedAt ? '<span class="hint" style="margin:0">แจ้งเมื่อ ' + escapeHtml(formatDateThai(String(r.reportedAt).slice(0, 10))) + '</span>' : '<span class="asg-none">-</span>')) + '</td>' +
          '<td>' + (r.note ? escapeHtml(r.note) : '<span class="asg-none">-</span>') + '</td></tr>';
      });
      return h + '</tbody></table></div></div>';
    }
    // ---------- 2.36.0: ปรับรายชื่อคนที่ต้องส่ง รายรอบงาน ----------
    // ปิดสวิตช์ = ไม่ต้องส่งรอบนี้ (เช่น ครูเพิ่งย้ายมา) · เปิดให้คนที่ระบบไม่ได้ใส่ = ต้องส่งรอบนี้ด้วย
    function ajCountTx(a) { var t = []; if (a.adjAdd) t.push('เพิ่ม ' + a.adjAdd); if (a.adjSkip) t.push('ไม่ต้องส่ง ' + a.adjSkip); if (a.adjNote) t.push('หมายเหตุพิเศษ ' + a.adjNote); return t.join(' · '); }
    // 2.38.7: หมายเหตุพิเศษรายคน (เหตุผล + กำหนดส่งเฉพาะคน) — ป้ายข้างชื่อในตารางสรุป
    function specHtml(r) { var s = r && r.spec; if (!s) return ''; return '<span class="aj-spec" title="' + escapeHtml(s.r) + '"><i class="fa-solid fa-note-sticky" aria-hidden="true"></i> หมายเหตุพิเศษ' + (s.d ? ' · ส่งได้ถึง ' + escapeHtml(formatDateThai(s.d)) : '') + '<small>' + escapeHtml(s.r) + '</small></span>'; }
    function addDays(ymd, n) { return new Date(Date.parse(ymd + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
    function ajBtnHtml(a, inline) {
      if (!a.canAdj) return '';
      var tx = ajCountTx(a);
      var b = '<button type="button" class="btn btn-sm btn-secondary" data-aj-ev="' + escapeHtml(a.eventId) + '"><i class="fa-solid fa-user-pen" aria-hidden="true"></i> ปรับรายชื่อ' + (tx ? ' <span class="aj-cnt">' + escapeHtml(tx) + '</span>' : '') + '</button>';
      return inline ? b + ' ' : '<div class="aj-btnrow">' + b + '</div>';
    }
    function ajSeriesBtnHtml(rounds) {
      var today = todayYmd(), cur = rounds.filter(function (a) { return a.date <= today && (a.endDate || a.date) >= today; })[0] || rounds.filter(function (a) { return a.date > today; })[0] || rounds[rounds.length - 1];
      var n = rounds.filter(function (a) { return a.adjAdd || a.adjSkip || a.adjNote; }).length;
      return '<div class="aj-btnrow"><button type="button" class="btn btn-sm btn-secondary" data-aj-ev="' + escapeHtml(cur.eventId) + '" data-aj-ser="' + escapeHtml(cur.seriesId) + '"><i class="fa-solid fa-user-pen" aria-hidden="true"></i> ปรับรายชื่อรายรอบ' + (n ? ' <span class="aj-cnt">ปรับแล้ว ' + n + ' รอบ</span>' : '') + '</button></div>';
    }
    var _aj = null;
    function ajEnsure() {
      var m = document.getElementById('ajModal'); if (m) return m;
      m = document.createElement('div'); m.className = 'modal-backdrop'; m.id = 'ajModal'; m.hidden = true;
      m.innerHTML = '<div class="modal-box modal-box-wide mc-box"><button type="button" class="modal-close-x" data-aj-x aria-label="ปิด">✕</button>' +
        '<h3 class="mc-title"><i class="fa-solid fa-user-pen" aria-hidden="true"></i> ปรับรายชื่อคนที่ต้องส่ง</h3><div class="mc-sub" id="ajSub"></div>' +
        '<div id="ajRound"></div>' +
        '<div class="aj-note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ปิดสวิตช์ = ไม่ต้องส่งรอบนี้ · เปิดสวิตช์ให้คนที่ระบบไม่ได้ใส่ = ต้องส่งรอบนี้ด้วย · <b>หมายเหตุพิเศษ</b> = ใส่เหตุผล (เห็นเฉพาะเจ้าหน้าที่) และกำหนดส่งเฉพาะคน เช่น ครูย้ายมาใหม่หลังปิดรอบ · มีผลเฉพาะรอบนี้</div>' +
        '<div id="ajHead"></div><div id="ajList" class="mc-list"></div>' +
        '<div class="modal-actions mc-actions"><button type="button" class="btn btn-secondary" id="ajReset"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> คืนค่าตามระบบ</button><span class="mc-gap"></span>' +
        '<button type="button" class="btn btn-ghost btn-close" data-aj-x>ปิด</button><button type="button" class="btn btn-success" id="ajSave"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> บันทึก</button></div></div>';
      document.body.appendChild(m);
      m.addEventListener('click', async function (e) {
        if (e.target.closest('[data-aj-x]')) {
          if (_aj && ajChanged() && !(await askConfirm('ยังไม่ได้บันทึกการปรับรายชื่อ ปิดโดยไม่บันทึก?', 'ปิดหน้าต่างปรับรายชื่อ'))) return;
          hideModalEl(m); _aj = null; return;
        }
        var f = e.target.closest('[data-ajf]'); if (f && _aj) { _aj.filter = f.getAttribute('data-ajf'); ajRender(); return; }
        if (!_aj) return;
        var nb = e.target.closest('[data-aj-ned]'); if (nb) { e.preventDefault(); var uid = nb.getAttribute('data-aj-ned'); _aj.ned = _aj.ned === uid ? '' : uid; ajRenderList(); var ri = document.getElementById('ajNr'); if (ri) ri.focus(); return; }
        if (e.target.closest('[data-aj-nok]')) { // บันทึกหมายเหตุ (ในหน้าต่าง — กด "บันทึก" ด้านล่างเพื่อบันทึกจริง)
          var u2 = _aj.ned, rr = String(document.getElementById('ajNr').value || '').trim(), dd = document.getElementById('ajNd') ? document.getElementById('ajNd').value : '';
          if (!rr) { showToast('ใส่เหตุผลก่อน', true); document.getElementById('ajNr').focus(); return; }
          _aj.notes[u2] = { r: rr.slice(0, 150), d: dd }; if (dd) _aj.on[u2] = true; _aj.ned = ''; ajRender(); return;
        }
        if (e.target.closest('[data-aj-ndel]')) { delete _aj.notes[_aj.ned]; _aj.ned = ''; ajRender(); return; }
        if (e.target.closest('[data-aj-ncancel]')) { _aj.ned = ''; ajRenderList(); return; }
      });
      m.addEventListener('change', async function (e) {
        if (!_aj) return;
        var c = e.target.closest('[data-aju]'); if (c) { _aj.on[c.getAttribute('data-aju')] = c.checked; ajRender(); return; }
        if (e.target.id === 'ajRoundSel') {
          var nid = e.target.value;
          if (ajChanged() && !(await askConfirm('ยังไม่ได้บันทึกรอบนี้ เปลี่ยนรอบโดยไม่บันทึก?', 'เปลี่ยนรอบ'))) { e.target.value = _aj.eventId; return; }
          ajLoad(nid, _aj.seriesId);
        }
      });
      m.addEventListener('input', function (e) { if (e.target.id === 'ajQ' && _aj) { _aj.q = e.target.value; ajRenderList(); } });
      document.getElementById('ajReset').addEventListener('click', function () { if (!_aj) return; _aj.rows.forEach(function (r) { _aj.on[r.id] = r.base; }); ajRender(); });
      document.getElementById('ajSave').addEventListener('click', ajSave);
      return m;
    }
    function ajWant(r) { return !!_aj.on[r.id]; }
    function ajAdjOf() {
      var add = [], skip = [];
      _aj.rows.forEach(function (r) { var w = ajWant(r); if (r.base && !w) skip.push(r.id); else if (!r.base && w) add.push(r.id); });
      return { add: add, skip: skip };
    }
    function ajChanged() {
      if (!_aj || !_aj.canEdit) return false;
      return _aj.rows.some(function (r) { return ajWant(r) !== (r.state === 'add' ? true : r.state === 'skip' ? false : r.base); }) || JSON.stringify(_aj.notes) !== _aj.notes0;
    }
    async function ajLoad(eventId, seriesId) {
      var m = ajEnsure();
      document.getElementById('ajSub').textContent = 'กำลังโหลด…';
      document.getElementById('ajHead').innerHTML = ''; document.getElementById('ajList').innerHTML = '<div class="loading">กำลังโหลด</div>';
      var rounds = seriesId ? allAssignments.filter(function (a) { return a.seriesId === seriesId && a.canAdj; }).sort(function (x, y) { return (x.roundNo || 0) - (y.roundNo || 0); }) : [];
      document.getElementById('ajRound').innerHTML = rounds.length > 1 ? '<label class="aj-rd"><span>รอบ</span><select id="ajRoundSel">' + rounds.map(function (a) { return '<option value="' + escapeHtml(a.eventId) + '"' + (a.eventId === eventId ? ' selected' : '') + '>' + escapeHtml((a.roundLabel ? 'รอบ ' + a.roundLabel : 'รอบที่ ' + a.roundNo) + ' · ส่ง ' + formatDateThai(a.endDate || a.date) + (a.adjAdd || a.adjSkip ? ' (ปรับแล้ว)' : '')) + '</option>'; }).join('') + '</select></label>' : '';
      if (m.hidden) showModalEl(m);
      try {
        var d = await apiCall('eventAudList', { eventId: eventId });
        var on = {};
        d.rows.forEach(function (r) { on[r.id] = r.state === 'add' ? true : r.state === 'skip' ? false : r.base; });
        var notes = {}; d.rows.forEach(function (r) { if (r.spec) notes[r.id] = { r: r.spec.r, d: r.spec.d || '' }; });
        _aj = { eventId: eventId, seriesId: seriesId || '', rows: d.rows, on: on, canEdit: !!d.canEdit, filter: 'in', q: '', notes: notes, notes0: JSON.stringify(notes), ned: '', endDate: d.event.endDate || d.event.date };
        var ev = d.event, range = ev.endDate && ev.endDate !== ev.date ? formatDateThai(ev.date) + ' – ' + formatDateThai(ev.endDate) : formatDateThai(ev.date);
        document.getElementById('ajSub').textContent = ev.title + ' · กำหนดส่ง ' + range;
        document.getElementById('ajSave').hidden = !d.canEdit; document.getElementById('ajReset').hidden = !d.canEdit;
        ajRender();
      } catch (err) {
        document.getElementById('ajSub').textContent = '';
        document.getElementById('ajList').innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
        document.getElementById('ajSave').hidden = true; document.getElementById('ajReset').hidden = true;
      }
    }
    function ajRender() {
      var rows = _aj.rows, nIn = rows.filter(ajWant).length;
      var nChg = rows.filter(function (r) { return ajWant(r) !== r.base || _aj.notes[r.id]; }).length;
      var seg = function (k, t) { return '<button type="button" data-ajf="' + k + '" class="' + (_aj.filter === k ? 'on' : '') + '">' + t + '</button>'; };
      var q = document.getElementById('ajQ'), had = q && document.activeElement === q;
      document.getElementById('ajHead').innerHTML = '<div class="mc-tools"><div class="evk-seg mc-seg">' + seg('in', 'ต้องส่ง ' + nIn) + seg('out', 'ไม่ต้องส่ง ' + (rows.length - nIn)) + seg('chg', 'ปรับจากระบบ ' + nChg) + seg('all', 'ทั้งหมด ' + rows.length) + '</div>' +
        '<input type="search" id="ajQ" class="mc-q" placeholder="ค้นหาชื่อครู / กลุ่มสาระ" aria-label="ค้นหาชื่อครู" value="' + escapeHtml(_aj.q) + '" /></div>';
      if (had) { var nq = document.getElementById('ajQ'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); }
      document.getElementById('ajSave').disabled = !ajChanged();
      ajRenderList();
    }
    function ajWhy(r) {
      if (!r.inAud) return 'ไม่อยู่ในกลุ่มเป้าหมาย';
      if (r.left) return 'ย้ายออกแล้ว';
      if (r.joinedAt) return 'เริ่มงาน ' + formatDateThai(r.joinedAt);
      return '';
    }
    function ajRenderList() {
      var q = String(_aj.q || '').trim().toLowerCase();
      var list = _aj.rows.filter(function (r) {
        var w = ajWant(r);
        if (_aj.filter === 'in' && !w) return false;
        if (_aj.filter === 'out' && w) return false;
        if (_aj.filter === 'chg' && w === r.base && !_aj.notes[r.id]) return false;
        return !q || (r.name + ' ' + r.subjectGroup + ' ' + r.department).toLowerCase().indexOf(q) !== -1;
      });
      var box = document.getElementById('ajList');
      if (!list.length) { box.innerHTML = '<div class="empty-state" style="padding:18px 4px;">' + (_aj.filter === 'chg' && !q ? 'ยังไม่ได้ปรับรายชื่อ — ตรงตามที่ระบบกำหนด' : 'ไม่พบรายชื่อตามตัวกรอง') + '</div>'; return; }
      box.innerHTML = list.map(function (r) {
        var w = ajWant(r), tag = '';
        if (w && !r.base) tag = '<span class="aj-tag add"><i class="fa-solid fa-user-plus" aria-hidden="true"></i> เพิ่มเอง</span>';
        else if (!w && r.base) tag = '<span class="aj-tag skip"><i class="fa-solid fa-user-minus" aria-hidden="true"></i> ไม่ต้องส่งรอบนี้</span>';
        else if (!w) { var why = ajWhy(r); if (why) tag = '<span class="aj-tag why">' + escapeHtml(why) + '</span>'; }
        var sub = [r.subjectGroup ? sgShort(r.subjectGroup) : '', r.department ? groupLabel(r.department) : ''].filter(Boolean).join(' · ');
        var nt = _aj.notes[r.id];
        if (nt) tag += '<span class="aj-tag spec"><i class="fa-solid fa-note-sticky" aria-hidden="true"></i> ' + escapeHtml(nt.r) + (nt.d && w ? ' · ส่งได้ถึง ' + escapeHtml(formatDateThai(nt.d)) : '') + '</span>';
        var nbtn = _aj.canEdit ? '<button type="button" class="aj-nbtn" data-aj-ned="' + escapeHtml(r.id) + '" title="หมายเหตุพิเศษ" aria-label="หมายเหตุพิเศษ: ' + escapeHtml(r.name) + '"><i class="fa-solid fa-' + (nt ? 'pen' : 'note-sticky') + '" aria-hidden="true"></i><span>' + (nt ? 'แก้หมายเหตุ' : 'หมายเหตุพิเศษ') + '</span></button>' : '';
        var ed = '';
        if (_aj.ned === r.id) {
          var dv = nt ? nt.d : (w ? addDays(todayYmd() > _aj.endDate ? todayYmd() : _aj.endDate, 30) : '');
          ed = '<div class="aj-ned"><label><span>เหตุผล (เห็นเฉพาะเจ้าหน้าที่ / ผู้รับผิดชอบ)</span><input type="text" id="ajNr" maxlength="150" placeholder="เช่น ย้ายมาใหม่ 15 พ.ย. 2569 · เพิ่งบรรจุ" value="' + escapeHtml(nt ? nt.r : '') + '" /></label>' +
            (w || !r.base ? '<label><span>กำหนดส่งเฉพาะคน (ว่าง = ตามรอบ)</span><input type="date" id="ajNd" value="' + escapeHtml(dv) + '" /></label>' : '<p class="hint" style="margin:0">ไม่ต้องส่งรอบนี้ — ใส่เหตุผลอย่างเดียว</p>') +
            '<div class="aj-nact">' + (nt ? '<button type="button" class="btn btn-ghost btn-sm" data-aj-ndel><i class="fa-solid fa-trash-can" aria-hidden="true"></i> ลบหมายเหตุ</button>' : '') + '<span class="mc-gap"></span><button type="button" class="btn btn-ghost btn-sm" data-aj-ncancel>ยกเลิก</button><button type="button" class="btn btn-success btn-sm" data-aj-nok><i class="fa-solid fa-check" aria-hidden="true"></i> ใช้หมายเหตุนี้</button></div></div>';
        }
        return '<label class="aj-it' + (w ? '' : ' off') + '"><input type="checkbox" class="switch" role="switch" data-aju="' + escapeHtml(r.id) + '"' + (w ? ' checked' : '') + (_aj.canEdit ? '' : ' disabled') + ' aria-label="ต้องส่ง: ' + escapeHtml(r.name) + '" />' +
          '<span class="aj-nm"><b>' + escapeHtml(r.name) + '</b>' + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '') + '</span>' + tag + nbtn + '</label>' + ed;
      }).join('');
    }
    async function ajSave() {
      if (!_aj || !ajChanged()) return;
      var adj = ajAdjOf(), id = _aj.eventId, sid = _aj.seriesId;
      var notes = _aj.notes;
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('eventAudSave', { eventId: id, add: adj.add, skip: adj.skip, notes: notes }); }, { successLabel: 'บันทึกรายชื่อแล้ว' });
      if (!r.ok) return;
      _aj.rows.forEach(function (x) { var w = ajWant(x); x.state = w === x.base ? '' : w ? 'add' : 'skip'; });
      hideModalEl(document.getElementById('ajModal')); _aj = null;
      loadAssignmentSummary();
    }
    document.getElementById('assignmentSummaryWrap').addEventListener('click', function (e) {
      var aj = e.target.closest('[data-aj-ev]'); if (aj) { ajLoad(aj.getAttribute('data-aj-ev'), aj.getAttribute('data-aj-ser') || ''); return; }
      var b = e.target.closest('[data-mc-ev]'); if (!b) return;
      openManualCheck(b.getAttribute('data-mc-ev'), { onSaved: function () { loadAssignmentSummary(); } });
    });
    // ---------- 1.88: งานแบบหลายรอบ — ตาราง ครู × รอบ ----------
    function asgRoundShort(a) { var l = a.roundLabel || ('รอบ ' + a.roundNo); var m = /^(\S+) \d{4}$/.exec(l); return m ? m[1] : l; }
    function matrixCell(a, r, today) {
      if (!r) return '<span class="mx-c mx-na">—</span>';
      var noRv = a.reviewMode === 'none', v = r.review || { status: 'none' }, cls, txt, ic;
      if (a.manual) { // 1.93: ตรวจรายคน
        if (r.status !== 'missing') return '<span class="mx-c ' + (r.status === 'late' ? 'mx-late' : 'mx-ok') + '" title="ตรวจ ' + escapeHtml(formatDateTimeThai(r.submittedAt)) + '"><i class="fa-solid fa-' + (r.status === 'late' ? 'clock' : 'circle-check') + '" aria-hidden="true"></i> ' + (r.status === 'late' ? 'หลังกำหนด' : 'ตรวจแล้ว') + '</span>';
        if (r.reported) return '<span class="mx-c mx-rv"><i class="fa-solid fa-hand" aria-hidden="true"></i> ครูแจ้งแล้ว</span>';
      }
      if (r.status === 'missing') {
        if (a.date > today) return '<span class="mx-c mx-wait">รอถึงกำหนด</span>';
        var dueR = (r.spec && r.spec.d) || a.endDate || a.date; // 2.38.7: หมายเหตุพิเศษ = กำหนดส่งเฉพาะคน
        if (dueR >= today) return '<span class="mx-c mx-open"' + (r.spec ? ' title="หมายเหตุพิเศษ: ' + escapeHtml(r.spec.r) + '"' : '') + '>' + (r.spec ? '<i class="fa-solid fa-note-sticky" aria-hidden="true"></i> ' : '') + 'รอส่ง</span>';
        return '<span class="mx-c mx-no"' + (r.spec ? ' title="หมายเหตุพิเศษ: ' + escapeHtml(r.spec.r) + '"' : '') + '><i class="fa-solid fa-xmark" aria-hidden="true"></i> ยังไม่ส่ง</span>';
      }
      if (!noRv && v.status === 'reviewed') { cls = 'mx-ok'; ic = 'fa-circle-check'; txt = 'ตรวจแล้ว'; }
      else if (!noRv && v.status === 'revise') { cls = 'mx-fx'; ic = 'fa-pen'; txt = 'แก้ไข'; }
      else if (!noRv && v.status === 'resubmitted') { cls = 'mx-rv'; ic = 'fa-file-arrow-up'; txt = 'ส่งแก้แล้ว'; }
      else if (r.status === 'late') { cls = 'mx-late'; ic = 'fa-clock'; txt = 'เกินกำหนด'; }
      else { cls = 'mx-rv'; ic = 'fa-file-circle-check'; txt = 'ส่งแล้ว'; }
      var inner = '<i class="fa-solid ' + ic + '" aria-hidden="true"></i> ' + txt;
      var tip = (r.submittedAt ? 'ส่งเมื่อ ' + formatDateTimeThai(r.submittedAt) : '');
      if ((canReview || a.respMine) && !noRv) return '<button type="button" class="mx-c ' + cls + ' mx-btn" data-rv-ev="' + escapeHtml(a.eventId) + '" data-rv-u="' + escapeHtml(r.userId) + '" title="' + escapeHtml(tip + ' · กดเพื่อตรวจรอบนี้') + '">' + inner + '</button>';
      return '<span class="mx-c ' + cls + '" title="' + escapeHtml(tip) + '">' + inner + '</span>';
    }
    function seriesMatrixHtml(rounds) {
      rounds = rounds.slice().sort(function (x, y) { return (x.endDate || x.date).localeCompare(y.endDate || y.date) || x.roundNo - y.roundNo; });
      var a0 = rounds[0], today = todayYmd();
      var semLabel = a0.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a0.semester;
      var people = {}, order = [];
      rounds.forEach(function (a) { a.rows.forEach(function (r) { if (!people[r.userId]) { people[r.userId] = { id: r.userId, name: r.userName, sg: r.subjectGroup || '', by: {} }; order.push(r.userId); } people[r.userId].by[a.eventId] = r; }); });
      var list = order.map(function (id) { return people[id]; }).sort(function (x, y) { return String(x.name).localeCompare(String(y.name), 'th'); });
      var opened = rounds.filter(function (a) { return a.date <= today; });
      var allDone = list.filter(function (p) { return opened.length && opened.every(function (a) { var r = p.by[a.eventId]; return !r || r.status !== 'missing'; }); }).length;
      var cur = opened.filter(function (a) { return (a.endDate || a.date) >= today; })[0] || opened[opened.length - 1];
      var curTxt = cur ? ' · รอบ ' + escapeHtml(cur.roundLabel || cur.roundNo) + ' ส่งแล้ว ' + cur.rows.filter(function (r) { return r.status !== 'missing'; }).length + '/' + cur.rows.length : '';
      var noRv = a0.reviewMode === 'none';
      var h = '<div class="card asg-series" style="margin-bottom:16px; box-shadow:none; border:1px solid var(--border);">' +
        '<div class="section-title" style="justify-content:space-between; flex-wrap:wrap;">' +
          '<span>' + icon('tag', 16) + ' ' + escapeHtml(a0.categoryName) + ' · ' + semLabel + '/' + escapeHtml(a0.academicYear) + ' · ' + rounds.length + ' รอบ</span>' +
          '<span class="hint" style="margin:0;">ครบทุกรอบที่ถึงกำหนด ' + allDone + '/' + list.length + (a0.roomBased ? ' ห้อง' : ' คน') + curTxt + '</span>' +
        '</div>' +
        '<div class="sub-item-meta" style="margin-bottom:10px;">' + categoryDotHtml(categoryColorMap[a0.categoryId]) + escapeHtml(a0.categoryName) + categoryDeptBadgeHtml(a0.categoryId) +
          (a0.manual ? ' · <span class="evl-mc"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> ตรวจรายคน</span>' : (noRv ? ' · <span class="badge asg-rvsum">ดูแค่ว่าส่งแล้ว</span>' : ' · <span class="badge asg-rvsum">ตรวจทีละรอบ</span>')) + '</div>' +
        (!a0.roomBased && rounds.some(function (a) { return a.canAdj; }) ? ajSeriesBtnHtml(rounds) : '') +
        (a0.manual ? '<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">' + rounds.map(function (a) { return manualBtnHtml(a, (a.canCheck ? 'ตรวจรายคน ' : 'ดู ') + asgRoundShort(a)); }).join('') + '</div>' : '') +
        '<div class="table-wrap mx-wrap"><table class="mx-table"><thead><tr><th class="mx-name">' + (a0.roomBased ? 'ห้อง (ครูที่ปรึกษา)' : 'ครู') + '</th>' +
          rounds.map(function (a) { return '<th><div>' + escapeHtml(asgRoundShort(a)) + '</div><small>' + escapeHtml(formatDateThai(a.endDate || a.date).replace(/ \d{4}$/, '')) + '</small></th>'; }).join('') +
          '<th>รวม</th></tr></thead><tbody>' +
          list.map(function (p) {
            var n = rounds.filter(function (a) { var r = p.by[a.eventId]; return r && r.status !== 'missing'; }).length;
            var need = rounds.filter(function (a) { return !!p.by[a.eventId]; }).length;
            return '<tr><td class="mx-name">' + escapeHtml(p.name) + (p.sg ? ' <small>· ' + escapeHtml(subjectShort(p.sg)) + '</small>' : '') + '</td>' +
              rounds.map(function (a) { return '<td>' + matrixCell(a, p.by[a.eventId], today) + '</td>'; }).join('') +
              '<td class="mx-tot">' + n + '/' + need + '</td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        ((canReview || a0.respMine) && !noRv ? '<div class="hint" style="margin-top:6px;">กดช่องของรอบเพื่อเปิดหน้าต่างตรวจ (ไฟล์ของรอบนั้น)</div>' : '') +
      '</div>';
      return h;
    }
    // ---------- 1.80: ตรวจผลงาน ----------
    // เจ้าหน้าที่/Super Admin ตรวจได้ · ผู้บริหารเห็นเฉพาะ "ตรวจแล้ว" / "ยังไม่ตรวจ" (Worker ส่งมาแค่นั้น)
    var canReview = !!session && (session.role === 'admin' || isDeptHeadSession(session)); // 1.87.2: หัวหน้ากลุ่มบริหารงานตรวจงานของกลุ่มตัวเองได้
    function reviewCellHtml(r) {
      if (r.status === 'missing') return '<span class="hint" style="margin:0;">-</span>';
      var v = r.review || { status: 'none' };
      if (v.req) return '<span class="badge rvb-fix"><i class="fa-solid fa-hand" aria-hidden="true"></i> ขอแก้ไข</span><div class="rv-note new">รอพิจารณาคำขอ' + (v.req.at ? ' · ' + escapeHtml(formatDateThai(v.req.at)) : '') + '</div>'; // 2.22.0
      if (v.status === 'reviewed') return '<span class="badge rvb-ok"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ตรวจแล้ว</span>' + (v.revised ? '<div class="rv-note">แก้ไขเพิ่มเติมแล้ว</div>' : '');
      if (v.status === 'revise') return '<span class="badge rvb-fix"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> แก้ไขเพิ่มเติม</span><div class="rv-note">รอครูส่งไฟล์แก้ไข</div>';
      if (v.status === 'resubmitted') return '<span class="badge rvb-none">ยังไม่ตรวจ</span><div class="rv-note new">ส่งไฟล์เพิ่มเติมแล้ว' + (v.resubmittedAt ? ' · ' + escapeHtml(formatDateThai(v.resubmittedAt)) : '') + '</div>';
      return '<span class="badge rvb-none">ยังไม่ตรวจ</span>';
    }
    // 1.85.2: สรุปการตรวจของงานนี้ (หัวตาราง)
    function reviewSummaryChip(a) {
      var sent = a.rows.filter(function (r) { return r.status !== 'missing'; });
      if (!sent.length) return '';
      var ok = sent.filter(function (r) { return r.review && r.review.status === 'reviewed'; }).length;
      var fix = sent.filter(function (r) { return r.review && r.review.status === 'revise'; }).length;
      return ' <span class="badge asg-rvsum">ตรวจแล้ว ' + ok + ' · รอตรวจ ' + (sent.length - ok - fix) + (fix ? ' · แก้ไข ' + fix : '') + '</span>';
    }
    function unreviewedRows(a) { return a.rows.filter(function (r) { return r.status !== 'missing' && (!r.review || r.review.status === 'none'); }); }
    // 1.97: ข้อมูลที่ครูกรอกตอนส่ง (ใต้ชื่อไฟล์ในป็อปอัปตรวจ)
    function rvCfHtml(vals) {
      var es = fieldEntries(vals); if (!es.length) return '';
      return '<div class="rv-cf">' + es.map(function (e) {
        if (e.value && typeof e.value === 'object') return '<div>' + escapeHtml(e.label) + ': <b>' + escapeHtml(e.value.n) + '</b><ol>' + (e.value.items || []).map(function (x) { return '<li>' + escapeHtml(x) + '</li>'; }).join('') + '</ol></div>';
        return '<div>' + escapeHtml(e.label) + ': <b>' + escapeHtml(e.text) + '</b></div>';
      }).join('') + '</div>';
    }
    // 1.97: ส่งออก Excel ข้อมูลที่ครูกรอก (เฉพาะประเภทงานที่มีหัวข้อ)
    function fieldsExportBtnHtml(a) {
      var c = (typeof catById === 'function') ? catById(a.categoryId) : null;
      if (!a.rows.some(function (r) { return r.status !== 'missing'; })) return '';
      if (c && !(c.customFields || []).length) return '';
      if (c && c.survey) return '<button type="button" class="btn btn-sm btn-primary" data-sv-sum="' + escapeHtml(a.eventId) + '"><i class="fa-solid fa-chart-pie" aria-hidden="true"></i> สรุปผลแบบสำรวจ</button> <button type="button" class="btn btn-sm btn-secondary" data-cf-export="' + escapeHtml(a.eventId) + '"><i class="fa-solid fa-file-excel" aria-hidden="true"></i> ส่งออก Excel คำตอบ</button>'; // 1.98
      return '<button type="button" class="btn btn-sm btn-secondary" data-cf-export="' + escapeHtml(a.eventId) + '"><i class="fa-solid fa-file-excel" aria-hidden="true"></i> ส่งออก Excel ข้อมูลที่ครูกรอก</button>';
    }
    async function exportFieldsXlsx(a) {
      var r = await withProgress('กำลังเตรียมไฟล์ Excel', function () { return apiCall('reviewFieldsExport', { categoryId: a.categoryId, academicYear: a.academicYear, semester: a.semester, eventId: a.seriesId ? a.eventId : '', respEventId: a.respMine ? a.eventId : '' }); }, { successLabel: 'ดาวน์โหลดแล้ว' });
      if (!r.ok) return;
      var d = r.data, cols = [], seen = {};
      // หัวข้อปัจจุบันก่อน แล้วตามด้วยหัวข้อเดิมที่อยู่ในงานที่ส่งไว้ (เปลี่ยนชื่อ/ลบภายหลัง)
      (d.fields || []).forEach(function (f) { if (f.excel) { seen[f.id] = 1; cols.push({ id: f.id, label: f.label, numlist: f.type === 'numlist', detail: f.detailLabel }); } });
      d.rows.forEach(function (row) { fieldEntries(row.values).forEach(function (e) { if (!seen[e.id] && e.x) { seen[e.id] = 1; cols.push({ id: e.id, label: e.label, numlist: !!(e.value && typeof e.value === 'object') }); } }); });
      var header = ['ลำดับ', 'ชื่อครู', 'ไฟล์', 'วันที่ส่ง'], widths = [7, 28, 34, 14];
      cols.forEach(function (c) { header.push(c.label); widths.push(c.numlist ? 10 : 24); if (c.numlist) { header.push(c.label + ' (' + (c.detail || 'รายละเอียด') + ')'); widths.push(44); } });
      var rows = d.rows.map(function (row, i) {
        var out = [i + 1, row.teacherName + (row.roomId ? ' (' + row.roomId.replace(/^m(\d+)_(\d+)$/, 'ม.$1/$2') + ')' : ''), row.title, formatDateThai(String(row.uploadedAt).slice(0, 10))];
        var es = {}; fieldEntries(row.values).forEach(function (e) { es[e.id] = e; });
        cols.forEach(function (c) { var e = es[c.id]; if (c.numlist) { out.push(e && e.value && typeof e.value === 'object' ? e.value.n : (e ? e.text : '')); out.push(e && e.value && typeof e.value === 'object' ? e.value.items.join(' / ') : ''); } else out.push(e ? e.text : ''); });
        return out;
      });
      var ttl = d.categoryName + (a.seriesId ? ' (รอบ ' + (a.roundLabel || a.roundNo) + ')' : '') + ' · ' + (a.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester) + ' ปีการศึกษา ' + a.academicYear;
      downloadBlob(buildXlsx('ข้อมูลที่ครูกรอก', header, rows, widths, ttl), 'bnk-fields-' + a.academicYear + '-' + a.semester + '.xlsx');
    }
    // 1.98: สรุปผลแบบสำรวจ — จำนวน/ร้อยละของแต่ละตัวเลือก · ค่าเฉลี่ยคะแนน · คำตอบข้อความ
    async function openSurveySummary(a) {
      var r = { ok: true };
      try { r.data = await apiCall('reviewFieldsExport', { categoryId: a.categoryId, academicYear: a.academicYear, semester: a.semester, eventId: a.seriesId ? a.eventId : '', respEventId: a.respMine ? a.eventId : '' }); }
      catch (err) { showToast(err.message, true); return; }
      var d = r.data, rows = d.rows || [], n = rows.length, total = a.rows.length;
      var bar = function (k, cnt, base) { var pc = base ? Math.round(cnt / base * 1000) / 10 : 0; return '<div class="sv-bar"><span class="l">' + escapeHtml(k) + '</span><span class="t"><i style="width:' + pc + '%"></i></span><span class="v">' + cnt + ' (' + pc + '%)</span></div>'; };
      var html = '<p class="hint" style="margin-top:0">ตอบแล้ว ' + n + ' จาก ' + total + ' คน</p>' + (d.fields || []).map(function (f, qi) {
        var vals = rows.map(function (x) { return (x.values || {})[f.id]; }).filter(function (v) { return v != null && v !== '' && !(Array.isArray(v) && !v.length); });
        var body = '';
        if (f.type === 'radio' || f.type === 'select' || f.type === 'checks') {
          var c = {}; (f.options || []).forEach(function (o) { c[o] = 0; });
          vals.forEach(function (v) { (Array.isArray(v) ? v : [v]).forEach(function (o) { c[o] = (c[o] || 0) + 1; }); });
          body = Object.keys(c).map(function (k) { return bar(k, c[k], vals.length); }).join('') + (f.type === 'checks' ? '<div class="hint">เลือกได้หลายข้อ — ร้อยละคิดจากจำนวนผู้ตอบข้อนี้</div>' : '');
        } else if (f.type === 'rating' || f.type === 'number') {
          var nums = vals.map(Number).filter(function (x) { return isFinite(x); }), avg = nums.length ? nums.reduce(function (s, x) { return s + x; }, 0) / nums.length : 0;
          body = '<div class="sv-avg">ค่าเฉลี่ย <b>' + (nums.length ? avg.toFixed(2) : '-') + '</b>' + (f.type === 'rating' ? ' / 5' : '') + ' <span class="hint">(' + nums.length + ' คำตอบ)</span></div>';
          if (f.type === 'rating') { var rc = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }; nums.forEach(function (x) { rc[x] = (rc[x] || 0) + 1; }); body += [5, 4, 3, 2, 1].map(function (k) { return bar(k + ' คะแนน', rc[k], nums.length); }).join(''); }
        } else {
          body = vals.length ? '<ul class="sv-texts">' + vals.slice(0, 200).map(function (v) { return '<li>' + escapeHtml(fieldValueText(v, f.type)) + '</li>'; }).join('') + '</ul>' : '<div class="hint">ยังไม่มีคำตอบ</div>';
        }
        return '<div class="sv-q"><div class="sv-qh">' + (qi + 1) + '. ' + escapeHtml(f.label) + ' <small>' + escapeHtml(FIELD_TYPE_LABEL[f.type] || '') + '</small></div>' + body + '</div>';
      }).join('');
      var m = document.getElementById('svSumModal');
      if (!m) {
        m = document.createElement('div'); m.className = 'modal-backdrop'; m.id = 'svSumModal'; m.hidden = true;
        m.innerHTML = '<div class="modal-box modal-box-wide"><button type="button" class="modal-close-x" data-sv-x aria-label="ปิด">✕</button><h3 id="svSumTitle"></h3><div id="svSumBody" style="text-align:left"></div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-sv-x>ปิด</button></div></div>';
        document.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target.closest('[data-sv-x]')) hideModalEl(m); });
      }
      document.getElementById('svSumTitle').textContent = 'สรุปผลแบบสำรวจ: ' + (d.categoryName || a.title || '');
      document.getElementById('svSumBody').innerHTML = html;
      showModalEl(m);
    }
    function reviewAllBtnHtml(a) {
      var n = unreviewedRows(a).length;
      var ex = fieldsExportBtnHtml(a);
      if (!n) return ex ? '<div class="rv-allrow">' + ex + '</div>' : '';
      return n ? '<div class="rv-allrow">' + ex + ' <button type="button" class="btn btn-sm rv-all" data-rv-all="' + escapeHtml(a.eventId) + '"><i class="fa-solid fa-check-double" aria-hidden="true"></i> ตรวจแล้วทั้งหมด (' + n + ')</button></div>' : '';
    }
    var RV_CHIPS = { reviewed: ['ขอบคุณค่ะ', 'ขอบคุณครับ', 'เรียบร้อยดีมาก'], revise: ['รบกวนเพิ่มลายเซ็น', 'รบกวนแนบไฟล์ให้ครบ', 'รบกวนตรวจสอบภาคเรียนอีกครั้ง'] };
    var rvModal = document.getElementById('reviewModal'), rvCur = null;
    function rvStatus() {
      if (rvCur && rvCur.perFile) return rvCur.files.some(function (f) { return !f.replaced && rvCur.st[f.id] && rvCur.st[f.id].state === 'fix'; }) || (document.getElementById('rvExtraOn').checked && document.getElementById('rvExtra').value.trim()) ? 'revise' : 'reviewed';
      var c = rvModal.querySelector('input[name="rvStatus"]:checked'); return c ? c.value : 'reviewed';
    }
    function rvSync() {
      var st = rvStatus();
      if (rvCur && rvCur.perFile) {
        var cur = rvCur.files.filter(function (f) { return !f.replaced; });
        var nOk = cur.filter(function (f) { return rvCur.st[f.id].state !== 'fix'; }).length, nFix = cur.length - nOk;
        var ex = document.getElementById('rvExtraOn').checked;
        document.getElementById('rvSum').innerHTML = '<span class="p1">ผ่าน ' + nOk + '</span>' + (nFix ? '<span class="p2">ต้องแก้ไข ' + nFix + '</span>' : '') + (ex ? '<span class="p3">ขอไฟล์เพิ่ม</span>' : '') +
          '<span class="rv-sum-st">= ' + (st === 'revise' ? '<b class="fix">แก้ไขเพิ่มเติม</b>' : '<b class="ok">ตรวจแล้ว</b>') + '</span>';
        document.getElementById('rvSaveTxt').textContent = st === 'revise' ? 'บันทึก — แจ้งแก้ไขเพิ่มเติม' : 'บันทึก — ตรวจแล้ว';
      } else document.getElementById('rvSaveTxt').textContent = 'บันทึก';
      rvModal.querySelectorAll('.rv-opt').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); });
      document.getElementById('rvCommentLbl').textContent = st === 'revise' && !(rvCur && rvCur.perFile) ? 'ข้อความถึงครู (บอกว่าต้องเพิ่มเติมอะไร)' : 'ข้อความถึงครู (ไม่บังคับ)';
      document.getElementById('rvComment').placeholder = st === 'revise' ? 'เช่น รบกวนเพิ่มหน้าลายเซ็นผู้บริหาร' : 'เช่น ขอบคุณค่ะ';
      document.getElementById('rvChips').innerHTML = RV_CHIPS[st].map(function (t) { return '<button type="button" data-chip="' + escapeHtml(t) + '">' + escapeHtml(t) + '</button>'; }).join('');
    }
    rvModal.addEventListener('change', function (e) { if (e.target.name === 'rvStatus') rvSync(); });
    document.getElementById('rvChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-chip]'); if (!b) return;
      var ta = document.getElementById('rvComment'); var t = b.getAttribute('data-chip');
      ta.value = ta.value.trim() ? ta.value.trim() + ' ' + t : t; ta.focus();
    });
    async function openReview(a, row) {
      rvCur = { a: a, row: row };
      document.getElementById('rvTitle').textContent = 'ตรวจผลงาน — ' + row.userName;
      document.getElementById('rvSub').textContent = a.categoryName + (a.seriesId ? ' (รอบ ' + (a.roundLabel || a.roundNo) + ')' : '') + ' · ' + (a.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester) + ' ปีการศึกษา ' + a.academicYear;
      var v = row.review || { status: 'none' };
      rvModal.querySelector('input[value="' + (v.status === 'revise' ? 'revise' : 'reviewed') + '"]').checked = true;
      document.getElementById('rvComment').value = v.status === 'revise' || v.status === 'reviewed' ? (v.comment || '') : '';
      rvSync();
      var fw = document.getElementById('rvFiles');
      fw.innerHTML = '<div class="loading">กำลังโหลด</div>';
      document.getElementById('rvExtraBox').hidden = true; document.getElementById('rvSum').hidden = true; document.getElementById('rvChoice').hidden = false;
      showModalEl(rvModal);
      try {
        var d = await apiCall('reviewFiles', { teacherId: row.userId, categoryId: a.categoryId, academicYear: a.academicYear, semester: a.semester, eventId: a.seriesId ? a.eventId : '', respEventId: a.respMine ? a.eventId : '' });
        if (!rvCur || rvCur.row !== row) return;
        rvCur.files = d.files; rvCur.since = d.revisedSince || ''; rvCur.perFile = !!d.perFile; rvCur.req = (d.review && d.review.req) || null;
        // ไฟล์ใหม่ (ยังไม่เคยตรวจ) = ผ่านไว้ก่อน · ไฟล์ที่เคยให้แก้ไข = ต้องแก้ไข + ข้อความเดิม
        rvCur.st = {}; d.files.forEach(function (f) { rvCur.st[f.id] = { state: f.state === 'fix' ? 'fix' : 'ok', note: f.note || '' }; });
        var rv = d.review || {};
        document.getElementById('rvExtraOn').checked = !!rv.extra; document.getElementById('rvExtra').value = rv.extra || ''; document.getElementById('rvExtra').hidden = !rv.extra;
        renderRvFiles();
      } catch (err) { fw.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>'; }
    }
    // 1.85: รายการไฟล์ — ปุ่ม ผ่าน/ต้องแก้ไข ต่อไฟล์ + ข้อความ · ไฟล์เดิมที่ถูกอัปโหลดทับแสดงใต้ไฟล์ใหม่ (ลบเมื่อบันทึกว่าผ่าน)
    function renderRvFiles() {
      var fw = document.getElementById('rvFiles'), files = rvCur.files, pf = rvCur.perFile;
      document.getElementById('rvChoice').hidden = pf;
      document.getElementById('rvExtraBox').hidden = !pf;
      document.getElementById('rvSum').hidden = !pf;
      fw.classList.toggle('pf', pf);
      if (!files.length) { fw.innerHTML = '<div class="hint" style="margin:0;">ไม่พบไฟล์</div>'; rvSync(); return; }
      var byId = {}; files.forEach(function (f) { byId[f.id] = f; });
      var olds = function (f) { var out = [], id = f.replacesId, g = 0; while (id && byId[id] && byId[id].replaced && g++ < 20) { out.push(byId[id]); id = byId[id].replacesId; } return out; };
      var cur = files.filter(function (f) { return !f.replaced; });
      // 2.01.0: เรียงไฟล์ (ชื่อ ก→ฮ / ฮ→ก · เวลาที่ส่ง · ชนิด) + ค้นหาชื่อไฟล์ — ทำในเครื่อง ไม่เรียก Worker · จำการเลือกไว้
      var srt = rvSortMode(), qq = (rvCur.q || '').trim().toLowerCase(), nameOf = function (f) { return String(f.title || f.fileName || ''); }, extOf = function (f) { var m = /\.([a-z0-9]+)$/i.exec(nameOf(f)); return (m ? m[1] : (f.mimeType || '')).toLowerCase(); };
      var coll = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator('th', { numeric: true, sensitivity: 'base' }) : null, cmp = function (a, b) { return coll ? coll.compare(a, b) : String(a).localeCompare(String(b), 'th'); };
      if (srt === 'az') cur.sort(function (a, b) { return cmp(nameOf(a), nameOf(b)); });
      else if (srt === 'za') cur.sort(function (a, b) { return cmp(nameOf(b), nameOf(a)); });
      else if (srt === 'type') cur.sort(function (a, b) { return cmp(extOf(a), extOf(b)) || cmp(nameOf(a), nameOf(b)); });
      else cur.sort(function (a, b) { return String(a.uploadedAt || '').localeCompare(String(b.uploadedAt || '')); });
      var shownCur = qq ? cur.filter(function (f) { return nameOf(f).toLowerCase().indexOf(qq) !== -1; }) : cur;
      var bar = cur.length > 1 ? '<div class="rv-sortbar"><span>เรียงตาม</span>' + [['az', 'ชื่อไฟล์ ก→ฮ / 1→9'], ['za', 'ชื่อไฟล์ ฮ→ก'], ['time', 'เวลาที่ส่ง'], ['type', 'ชนิดไฟล์']].map(function (x) { return '<button type="button" data-rv-sort="' + x[0] + '" class="' + (srt === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') +
        (cur.length > 5 ? '<input type="search" class="rv-fq" id="rvFq" placeholder="ค้นหาชื่อไฟล์" value="' + escapeHtml(rvCur.q || '') + '" />' : '') + '<span class="rv-fcount">' + (qq ? shownCur.length + ' / ' : '') + cur.length + ' ไฟล์</span></div>' : '';
      cur = shownCur;
      fw.innerHTML = rvReqHtml() + bar + (pf && cur.length > 1 ? '<div class="rv-allok"><button type="button" class="linklike" id="rvAllOk"><i class="fa-solid fa-check-double" aria-hidden="true"></i> ผ่านทุกไฟล์</button></div>' : '') + cur.map(function (f) {
        var i = files.indexOf(f), st = rvCur.st[f.id], isNew = rvCur.since && f.uploadedAt > rvCur.since, kind = fileKindOf(f.title || f.fileName, f.mimeType);
        var fid = driveFileId(f.fileUrl);
        var fic = fileTypeIconHtml(f.title || f.fileName, f.mimeType); // 1.85.3
        var th = kind === 'image' && fid ? '<img src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w120" alt="" loading="lazy" referrerpolicy="no-referrer" data-fb="' + escapeHtml(fic) + '" data-err="fb" />' : fic;
        var old = olds(f);
        return '<div class="rv-frow' + (pf ? (st.state === 'fix' ? ' fix' : ' ok') : '') + '">' +
          '<div class="rv-fh"><button type="button" class="rv-file" data-rv-file="' + i + '" title="ดูไฟล์"><span class="rv-th">' + th + '</span><span class="rv-fn">' + escapeHtml(f.title || f.fileName) + (isNew ? ' <em class="rv-new">ใหม่</em>' : '') + '</span><span class="rv-fd">' + escapeHtml(formatDateThai(f.uploadedAt)) + '</span></button>' +
          (pf ? '<span class="rv-seg" role="group" aria-label="ผลการตรวจไฟล์นี้"><button type="button" data-rv-st="ok" data-rv-id="' + escapeHtml(f.id) + '" class="' + (st.state !== 'fix' ? 'on ok' : '') + '"><i class="fa-solid fa-check" aria-hidden="true"></i> ผ่าน</button><button type="button" data-rv-st="fix" data-rv-id="' + escapeHtml(f.id) + '" class="' + (st.state === 'fix' ? 'on fix' : '') + '"><i class="fa-solid fa-pen" aria-hidden="true"></i> ต้องแก้ไข</button></span>' : '') + '</div>' +
          (pf && st.state === 'fix' ? '<input type="text" class="rv-note" data-rv-note="' + escapeHtml(f.id) + '" maxlength="300" placeholder="ต้องแก้ไขอะไร เช่น รบกวนเพิ่มลายเซ็นผู้บริหาร" value="' + escapeHtml(st.note) + '" />' : '') +
          rvCfHtml(f.fields) + // 1.97: ข้อมูลที่ครูกรอก
          old.map(function (o) { return '<div class="rv-old"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> <button type="button" class="linklike" data-rv-file="' + files.indexOf(o) + '">ไฟล์เดิม ' + escapeHtml(formatDateThai(o.uploadedAt)) + '</button>' + (o.note ? ' · เคยแจ้ง: ' + escapeHtml(o.note) : '') + ' · <span>ลบเมื่อบันทึกว่าไฟล์ใหม่ผ่าน</span></div>'; }).join('') +
          '</div>';
      }).join('');
      rvSync();
    }
    // 2.22.0: คำขอแก้ไข / ลบไฟล์จากครู (งานที่ตรวจแล้ว) — อนุญาต = แก้ไขเพิ่มเติม · ไม่อนุญาต = ต้องมีเหตุผล
    function rvReqHtml() {
      var q = rvCur && rvCur.req; if (!q) return '';
      return '<div class="rv-req"><div class="rv-req-h"><i class="fa-solid fa-hand" aria-hidden="true"></i> <b>' + escapeHtml(q.by || 'ครู') + '</b> ขอแก้ไข / ลบ' + (q.file && q.file !== 'ทั้งชุด' ? 'ไฟล์ "' + escapeHtml(q.file) + '"' : 'ทั้งชุด') + (q.at ? ' <small>' + escapeHtml(formatDateTimeThai(q.at)) + '</small>' : '') + '</div>' +
        '<div class="rv-req-r">' + escapeHtml(q.reason || '') + '</div><div class="rv-req-a"><button type="button" class="btn btn-sm btn-success" data-rv-req="1"><i class="fa-solid fa-check" aria-hidden="true"></i> อนุญาต</button><button type="button" class="btn btn-sm btn-danger" data-rv-req="0"><i class="fa-solid fa-xmark" aria-hidden="true"></i> ไม่อนุญาต</button><span class="hint" style="margin:0;">อนุญาต = สถานะเป็น "แก้ไขเพิ่มเติม" ครูลบ / แทนที่ไฟล์ได้</span></div></div>';
    }
    async function rvReqDecide(allow) {
      var cur = rvCur; if (!cur || !cur.req) return;
      var note = allow ? await askText('ข้อความถึงครู (ไม่บังคับ)', 'อนุญาตให้แก้ไข / ลบไฟล์', { placeholder: 'เช่น แก้ไขแล้วส่งใหม่ภายในสัปดาห์นี้', okText: 'อนุญาต', multiline: true })
        : await askText('เหตุผลที่ไม่อนุญาต (ครูจะเห็นข้อความนี้)', 'ไม่อนุญาตให้แก้ไข', { placeholder: 'เช่น ไฟล์ครบถูกต้องแล้ว ไม่ต้องลบ', okText: 'ไม่อนุญาต', required: true, multiline: true });
      if (note === null) return;
      var res = await withProgress('กำลังบันทึก', function () { return apiCall('reviewEditDecide', { teacherId: cur.row.userId, categoryId: cur.a.categoryId, academicYear: cur.a.academicYear, semester: cur.a.semester, eventId: cur.a.seriesId ? cur.a.eventId : '', respEventId: cur.a.respMine ? cur.a.eventId : '', allow: allow, reason: note.trim() }); }, { successLabel: allow ? 'อนุญาตแล้ว' : 'แจ้งครูแล้ว' });
      if (!res.ok) return;
      var rv = cur.row.review || {}; delete rv.req;
      if (allow) applyReviewLocal(cur.a, [cur.row.userId], 'revise', 'อนุญาตให้แก้ไข / ลบไฟล์ตามที่ขอ'); else cur.row.review = rv;
      closeReview(); renderAssignmentSummary();
    }
    function rvSortMode() { try { return localStorage.getItem('bnkah_rv_sort') || 'az'; } catch (e) { return 'az'; } }
    document.getElementById('rvFiles').addEventListener('click', function (e) {
      var rq = e.target.closest('[data-rv-req]'); if (rq && rvCur) { rvReqDecide(rq.getAttribute('data-rv-req') === '1'); return; } // 2.22.0
      var sb = e.target.closest('[data-rv-sort]'); if (sb && rvCur) { try { localStorage.setItem('bnkah_rv_sort', sb.getAttribute('data-rv-sort')); } catch (x) { /* ข้าม */ } renderRvFiles(); return; } // 2.01.0
      if (!rvCur || !rvCur.perFile) return;
      if (e.target.closest('#rvAllOk')) { rvCur.files.forEach(function (f) { rvCur.st[f.id].state = 'ok'; }); renderRvFiles(); return; }
      var b = e.target.closest('[data-rv-st]'); if (!b) return;
      var id = b.getAttribute('data-rv-id'), st = b.getAttribute('data-rv-st');
      rvCur.st[id].state = st; renderRvFiles();
      if (st === 'fix') { var inp = document.querySelector('[data-rv-note="' + id + '"]'); if (inp) inp.focus(); }
    });
    document.getElementById('rvFiles').addEventListener('input', function (e) {
      if (e.target.id === 'rvFq' && rvCur) { rvCur.q = e.target.value; clearTimeout(rvCur.qt); rvCur.qt = setTimeout(function () { var p0 = e.target.selectionStart; renderRvFiles(); var nq = document.getElementById('rvFq'); if (nq) { nq.focus(); try { nq.setSelectionRange(p0, p0); } catch (x) { /* ข้าม */ } } }, 200); return; } // 2.01.0
      var n = e.target.closest('[data-rv-note]'); if (n && rvCur) rvCur.st[n.getAttribute('data-rv-note')].note = n.value;
    });
    document.getElementById('rvExtraOn').addEventListener('change', function () { var x = document.getElementById('rvExtra'); x.hidden = !this.checked; if (this.checked) x.focus(); rvSync(); });
    document.getElementById('rvExtra').addEventListener('input', rvSync);
    document.getElementById('rvFiles').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rv-file]'); if (!b || !rvCur || !rvCur.files) return;
      // 1.85: ส่งชนิดไฟล์ให้พรีวิว (รูปภาพแสดงเป็นรูป — เดิมเปิดผ่านหน้าตัวอย่าง Drive ทำให้รูปไม่ขึ้น) + เลื่อนดูไฟล์ถัดไป
      var files = rvCur.files, who = rvCur.row.userName;
      var f0 = files[Number(b.getAttribute('data-rv-file'))];
      if (f0 && isSurveySub(f0)) { showAnswersModal(who + ' — คำตอบแบบสำรวจ', f0.fields, 'ตอบเมื่อ ' + formatDateTimeThai(f0.uploadedAt)); return; } // 1.98
      var show = function (i) {
        var f = files[i];
        openFilePreview(drivePreviewUrl(f.fileUrl), who + ' — ' + (f.title || f.fileName), f.fileUrl, undefined,
          files.length > 1 ? { index: i, total: files.length, go: show } : null, fileKindOf(f.title || f.fileName, f.mimeType));
      };
      show(Number(b.getAttribute('data-rv-file')));
    });
    function closeReview() { hideModalEl(rvModal); rvCur = null; }
    document.getElementById('rvCancel').addEventListener('click', closeReview);
    document.getElementById('rvCloseX').addEventListener('click', closeReview);
    function applyReviewLocal(a, ids, st, comment) {
      allAssignments.forEach(function (x) {
        if (a.seriesId ? x.eventId !== a.eventId : (x.seriesId || x.categoryId !== a.categoryId || x.academicYear !== a.academicYear || x.semester !== a.semester)) return;
        x.rows.forEach(function (r) {
          if (ids.indexOf(r.userId) === -1) return;
          var old = r.review || {};
          r.review = { status: st, comment: comment, revised: !!old.revised || st === 'revise' || old.status === 'revise' || old.status === 'resubmitted', at: new Date().toISOString(), by: session.name };
        });
      });
    }
    document.getElementById('rvSave').addEventListener('click', async function () {
      if (!rvCur) return;
      var st = rvStatus(), comment = document.getElementById('rvComment').value.trim();
      var cur = rvCur, payload = { teacherIds: [cur.row.userId], categoryId: cur.a.categoryId, academicYear: cur.a.academicYear, semester: cur.a.semester, eventId: cur.a.seriesId ? cur.a.eventId : '', respEventId: cur.a.respMine ? cur.a.eventId : '', status: st, comment: comment };
      if (cur.perFile) {
        var miss = cur.files.filter(function (f) { return !f.replaced && cur.st[f.id].state === 'fix' && !cur.st[f.id].note.trim(); })[0];
        if (miss) { showToast('กรุณาใส่ข้อความว่าต้องแก้ไขอะไรในไฟล์ "' + (miss.title || miss.fileName) + '"', true); var inp = document.querySelector('[data-rv-note="' + miss.id + '"]'); if (inp) inp.focus(); return; }
        if (document.getElementById('rvExtraOn').checked && !document.getElementById('rvExtra').value.trim()) { showToast('กรุณาใส่ว่าขอไฟล์อะไรเพิ่ม', true); document.getElementById('rvExtra').focus(); return; }
        payload.files = cur.files.filter(function (f) { return !f.replaced; }).map(function (f) { return { id: f.id, state: cur.st[f.id].state, note: cur.st[f.id].note.trim() }; });
        payload.extra = document.getElementById('rvExtraOn').checked ? document.getElementById('rvExtra').value.trim() : '';
      } else if (st === 'revise' && !comment) { showToast('กรุณาใส่ข้อความถึงครูว่าต้องแก้ไขเพิ่มเติมอะไร'); document.getElementById('rvComment').focus(); return; }
      try {
        var res = await withProgress('กำลังบันทึกผลการตรวจ', function () { return apiCall('reviewSet', payload); });
        if (!res.ok) return;
        applyReviewLocal(cur.a, [cur.row.userId], st, comment);
        closeReview(); renderAssignmentSummary();
        showToast(st === 'revise' ? 'แจ้งแก้ไขเพิ่มเติมแล้ว' : 'บันทึกว่าตรวจแล้ว');
      } catch (err) { showToast(err.message); }
    });
    document.getElementById('assignmentSummaryWrap').addEventListener('click', async function (e) {
      var b = e.target.closest('[data-rv-ev]'), all = e.target.closest('[data-rv-all]');
      var find = function (id) { return allAssignments.filter(function (x) { return x.eventId === id; })[0]; };
      var cx = e.target.closest('[data-cf-export]'); // 1.97
      if (cx) { var ax = find(cx.getAttribute('data-cf-export')); if (ax) exportFieldsXlsx(ax); return; }
      var sv = e.target.closest('[data-sv-sum]'); // 1.98
      if (sv) { var as = find(sv.getAttribute('data-sv-sum')); if (as) openSurveySummary(as); return; }
      if (b) {
        var a = find(b.getAttribute('data-rv-ev')); if (!a) return;
        var row = a.rows.filter(function (r) { return r.userId === b.getAttribute('data-rv-u'); })[0];
        if (row) openReview(a, row);
        return;
      }
      if (all) {
        var a2 = find(all.getAttribute('data-rv-all')); if (!a2) return;
        var rows = unreviewedRows(a2); if (!rows.length) return;
        if (!(await askConfirm('บันทึกว่า "ตรวจแล้ว" ให้ครู ' + rows.length + ' คนที่ยังไม่ได้ตรวจในงานนี้ (ไม่รวมคนที่แจ้งแก้ไขเพิ่มเติมไว้หรือเพิ่งส่งไฟล์เพิ่มเติม) ครูแต่ละคนจะได้รับแจ้งเตือน', 'ตรวจแล้วทั้งหมด'))) return;
        var ids = rows.map(function (r) { return r.userId; });
        try {
          await withProgress('กำลังบันทึกผลการตรวจ', function () { return apiCall('reviewSet', { teacherIds: ids, categoryId: a2.categoryId, academicYear: a2.academicYear, semester: a2.semester, eventId: a2.seriesId ? a2.eventId : '', respEventId: a2.respMine ? a2.eventId : '', status: 'reviewed', comment: '' }); });
          applyReviewLocal(a2, ids, 'reviewed', ''); renderAssignmentSummary(); showToast('บันทึกว่าตรวจแล้ว ' + ids.length + ' คน');
        } catch (err) { showToast(err.message); }
      }
    });

    var ASG_PAGE = 10, asgShown = ASG_PAGE;
    function rerenderAsg() { asgShown = ASG_PAGE; renderAssignmentSummary(); }
    document.getElementById('assignmentSummaryWrap').addEventListener('click', function (e) { if (e.target.closest('[data-more]')) { asgShown += ASG_PAGE; renderAssignmentSummary(); } });

    async function loadAssignmentSummary() {
      var wrap = document.getElementById('assignmentSummaryWrap');
      try {
        allAssignments = await apiCall('adminGetAssignmentSummary', {});
        await ensureTerm();
        fillAssignmentFilters();
        renderAssignmentSummary();
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }

    document.getElementById('asgFilterAssignment').addEventListener('change', rerenderAsg);
    document.getElementById('asgSearch').addEventListener('input', debounce(rerenderAsg, 200));
    document.getElementById('asgFilterYear').addEventListener('change', rerenderAsg);
    document.getElementById('asgFilterSemester').addEventListener('change', rerenderAsg);

    // ---------- ออกรายงาน (PDF / รูปภาพ) ของรายการที่กำลังแสดงอยู่ในแท็บ "สรุปแยกแต่ละงาน" ----------
    var exportReportModal = document.getElementById('exportReportModal');
    document.getElementById('btnExportReport').addEventListener('click', function () {
      if (!filteredAssignments().length) { showToast('ไม่มีข้อมูลให้ออกรายงานในตอนนี้', true); return; }
      expState.scope = 'all'; expState.picked = {};
      fillExportSummary(); renderExpPick(); syncSerMode(); syncIgMode();
      showModalEl(exportReportModal);
    });
    document.getElementById('exportReportCancelBtn').addEventListener('click', function () { hideModalEl(exportReportModal); });
    document.getElementById('exportReportModalCloseX').addEventListener('click', function () { hideModalEl(exportReportModal); });

    // หัวเรื่องรายงาน (ตั้งแต่เวอร์ชันถัดไปหลัง 1.22 — ผู้ใช้ขอให้ระบุ "งานที่เลือกมารายงาน" ในไฟล์ที่ออก) แทรกไว้บนสุดของ
    // #assignmentSummaryWrap ชั่วคราวแค่ตอน capture แล้วลบออกทันทีหลัง capture เสร็จ ไม่กระทบหน้าจอจริงที่ผู้ใช้เห็น
    function fillExportSummary() {
      var asgSel = document.getElementById('asgFilterAssignment'), yearSel = document.getElementById('asgFilterYear'), semSel = document.getElementById('asgFilterSemester');
      var fl = filteredAssignments(), nu = reportUnits(fl).length, cards = nu + (nu !== fl.length ? ' งาน · ' + fl.length + ' ครั้ง' : ' งาน');
      var items = [
        ['fa-list-check', 'งาน', asgSel.value ? asgSel.options[asgSel.selectedIndex].textContent : 'ทุกงาน'],
        ['fa-calendar', 'ปีการศึกษา', yearSel.value || 'ทุกปีการศึกษา'],
        ['fa-layer-group', 'ภาคเรียน', semSel.value === 'summer' ? 'ภาคฤดูร้อน' : semSel.value ? 'ภาคเรียนที่ ' + semSel.value : 'ทุกภาคเรียน'],
        ['fa-table-list', 'จำนวน', cards]
      ];
      document.getElementById('exportSummary').innerHTML = items.map(function (x) {
        return '<div><dt><i class="fa-solid ' + x[0] + '" aria-hidden="true"></i> ' + x[1] + '</dt><dd>' + escapeHtml(x[2]) + '</dd></div>';
      }).join('');
    }

    var expState = { scope: 'all', picked: {}, merge: false };
    document.getElementById('expSerMode').addEventListener('click', function (e) { var b = e.target.closest('[data-xm]'); if (!b) return; expState.merge = b.getAttribute('data-xm') === 'merge'; syncSerMode(); });
    // 2.35.5: รูปแบบสรุปด้านบนของรูปภาพเมื่อเลือกหลายงาน (card = การ์ดแยกงาน · table = ตาราง + แถวรวม) — จำไว้ในเครื่อง
    try { expState.ig = localStorage.getItem('bnkah_exp_ig') === 'table' ? 'table' : 'card'; } catch (e) { expState.ig = 'card'; }
    document.getElementById('expIgMode').addEventListener('click', function (e) { var b = e.target.closest('[data-xig]'); if (!b) return; expState.ig = b.getAttribute('data-xig'); try { localStorage.setItem('bnkah_exp_ig', expState.ig); } catch (x) { /* ไม่เป็นไร */ } syncIgMode(); });
    function syncIgMode() {
      document.getElementById('expIgSec').hidden = reportAssignments().length < 2;
      Array.prototype.forEach.call(document.querySelectorAll('#expIgMode [data-xig]'), function (b) { var on = b.getAttribute('data-xig') === expState.ig; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    }
    function syncSerMode() {
      var has = reportUnits(filteredAssignments()).some(function (u) { return u.rounds && u.rounds.length > 1; });
      document.getElementById('expSerSec').hidden = !has;
      Array.prototype.forEach.call(document.querySelectorAll('#expSerMode [data-xm]'), function (b) { var on = (b.getAttribute('data-xm') === 'merge') === expState.merge; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    }
    // 2.27.0: งานแบบส่งหลายครั้ง = รวมเป็นกลุ่ม เลือกได้ทีละครั้ง / ทุกครั้ง · ครั้งเรียงจากครั้งแรก → ครั้งสุดท้าย (ทั้งในรายการเลือกและในรายงาน)
    function roundSort(x, y) { return (x.roundNo || 0) - (y.roundNo || 0) || (x.endDate || x.date || '').localeCompare(y.endDate || y.date || ''); }
    function reportUnits(list) { // [{ a } | { sid, name, rounds: [...] }] ตามลำดับที่แสดงบนหน้า
      var units = [], by = {};
      list.forEach(function (a) {
        if (!a.seriesId) { units.push({ a: a }); return; }
        if (!by[a.seriesId]) { by[a.seriesId] = { sid: a.seriesId, name: a.categoryName || a.title, rounds: [] }; units.push(by[a.seriesId]); }
        by[a.seriesId].rounds.push(a);
      });
      units.forEach(function (u) { if (u.rounds) u.rounds.sort(roundSort); });
      return units;
    }
    function notDue(a) { return todayYmd() <= String(a.endDate || a.date || ''); } // วันนี้ยังไม่เลยวันกำหนดส่ง (วันสุดท้ายยังนับว่าไม่เลย)
    function roundName(a) { return 'ครั้งที่ ' + (a.roundNo || '?') + (a.roundLabel && !/^\d+$/.test(String(a.roundLabel)) ? ' (' + a.roundLabel + ')' : ''); }
    function renderExpPick() {
      var list = filteredAssignments(), units = reportUnits(list);
      document.getElementById('expAllLbl').textContent = 'ทั้งหมด (' + units.length + ' งาน' + (units.length !== list.length ? ' · ' + list.length + ' ครั้ง' : '') + ')';
      Array.prototype.forEach.call(document.querySelectorAll('#expScope [data-xs]'), function (b) { var on = b.getAttribute('data-xs') === expState.scope; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      var box = document.getElementById('expPick');
      box.hidden = expState.scope !== 'pick';
      var semOf = function (a) { return (a.semester === 'summer' ? 'ฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester) + ' / ' + a.academicYear; };
      var dueOf = function (a) { return 'กำหนดส่ง ' + (a.endDate && a.endDate !== a.date ? formatDateThai(a.date) + ' – ' + formatDateThai(a.endDate) : formatDateThai(a.date)); };
      box.innerHTML = units.map(function (u) {
        if (!u.rounds) { var a = u.a; return '<label class="aud-p"><input type="checkbox" data-xp="' + escapeHtml(a.eventId) + '"' + (expState.picked[a.eventId] ? ' checked' : '') + ' /><span>' + escapeHtml(a.title) + '</span><small>' + escapeHtml(semOf(a)) + '</small></label>'; }
        var n = u.rounds.filter(function (a) { return expState.picked[a.eventId]; }).length;
        return '<div class="exp-ser"><label class="aud-p"><input type="checkbox" data-xser="' + escapeHtml(u.sid) + '"' + (n && n === u.rounds.length ? ' checked' : '') + (n && n < u.rounds.length ? ' data-ind="1"' : '') + ' /><span>' + escapeHtml(u.name) + ' <b class="exp-n">ส่ง ' + u.rounds.length + ' ครั้ง</b></span><small>' + (n ? 'เลือก ' + n + '/' + u.rounds.length + ' ครั้ง' : escapeHtml(semOf(u.rounds[0]))) + '</small></label>' +
          '<div class="exp-rds">' + u.rounds.map(function (a) { return '<label class="exp-rd"><input type="checkbox" data-xp="' + escapeHtml(a.eventId) + '"' + (expState.picked[a.eventId] ? ' checked' : '') + ' /><span>' + escapeHtml(roundName(a)) + (notDue(a) ? ' <em class="exp-nd">ยังไม่ถึงกำหนด</em>' : '') + '</span><small>' + escapeHtml(dueOf(a)) + '</small></label>'; }).join('') + '</div></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-ind]'), function (c) { c.indeterminate = true; });
    }
    document.getElementById('expScope').addEventListener('click', function (e) { var b = e.target.closest('[data-xs]'); if (!b) return; expState.scope = b.getAttribute('data-xs'); renderExpPick(); syncIgMode(); });
    document.getElementById('expPick').addEventListener('change', function (e) {
      var g = e.target.closest('[data-xser]');
      if (g) { var sid = g.getAttribute('data-xser'), on = g.checked; filteredAssignments().forEach(function (a) { if (a.seriesId === sid) { if (on) expState.picked[a.eventId] = true; else delete expState.picked[a.eventId]; } }); renderExpPick(); return; }
      var c = e.target.closest('[data-xp]'); if (!c) return; if (c.checked) expState.picked[c.getAttribute('data-xp')] = true; else delete expState.picked[c.getAttribute('data-xp')];
      if (c.closest('.exp-ser')) renderExpPick();
      syncIgMode();
    });
    function reportAssignments() { // ลำดับในรายงาน: ตามหน้าเว็บ · งานหลายครั้งเรียงครั้งแรก → ครั้งสุดท้ายต่อกัน
      var out = [];
      reportUnits(filteredAssignments()).forEach(function (u) { (u.rounds || [u.a]).forEach(function (a) { if (expState.scope !== 'pick' || expState.picked[a.eventId]) out.push(a); }); });
      return out;
    }
    function reportTermLabel() {
      var yearSel = document.getElementById('asgFilterYear'), semSel = document.getElementById('asgFilterSemester');
      return (semSel.value === 'summer' ? 'ภาคฤดูร้อน' : semSel.value ? 'ภาคเรียนที่ ' + semSel.value : 'ทุกภาคเรียน') + ' ' + (yearSel.value ? 'ปีการศึกษา ' + yearSel.value : 'ทุกปีการศึกษา');
    }
    function cnt(a, st) { return a.rows.filter(function (r) { return r.status === st; }).length; }
    // PDF (A4): ตารางรายงานแบบเดิม · ไม่แสดงชื่อ = เหลือตัวเลขสรุปของแต่ละงาน
    function reportPdfHtml(list, showNames) {
      return list.map(function (a) {
        var dateRange = a.endDate && a.endDate !== a.date ? formatDateThai(a.date) + ' – ' + formatDateThai(a.endDate) : formatDateThai(a.date);
        var semLabel = a.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester;
        var h = '<div class="rep-card"><div class="rep-t"><b>' + escapeHtml(a.title) + '</b><span>กำหนดส่ง: ' + dateRange + '</span></div>' +
          '<div class="rep-m">' + escapeHtml(semLabel + ' · ปีการศึกษา ' + a.academicYear) + ' · <span class="badge badge-ontime">ตามกำหนด ' + cnt(a, 'onTime') + '</span> <span class="badge badge-late">หลังกำหนด ' + cnt(a, 'late') + '</span> <span class="badge badge-missing">ยังไม่ส่ง ' + cnt(a, 'missing') + '</span> · ทั้งหมด ' + a.rows.length + ' คน</div>';
        if (showNames) {
          h += '<table class="rep-tb"><thead><tr><th>ชื่อ-สกุล</th><th>สถานะ</th><th>วันเวลาที่ส่ง (ครั้งแรก)</th></tr></thead><tbody>' +
            a.rows.map(function (r) { return '<tr><td>' + escapeHtml(r.userName) + (r.spec ? '<div style="font-size:11px;color:#7c3aed">หมายเหตุพิเศษ: ' + escapeHtml(r.spec.r) + (r.spec.d ? ' · ส่งได้ถึง ' + escapeHtml(formatDateThai(r.spec.d)) : '') + '</div>' : '') + '</td><td>' + statusBadge(r.status) + '</td><td>' + (r.submittedAt ? formatDateTimeThai(r.submittedAt) : '-') + '</td></tr>'; }).join('') + '</tbody></table>';
        }
        return h + '</div>';
      }).join('');
    }
    // รูปภาพ: Infographic แบบ A (แถบความคืบหน้า) — ตรงเวลา / หลังกำหนด / ยังไม่ส่ง
    function reportInfographicHtml(list, showNames) {
      var on = 0, lt = 0, ms = 0, users = {};
      list.forEach(function (a) { on += cnt(a, 'onTime'); lt += cnt(a, 'late'); ms += cnt(a, 'missing'); a.rows.forEach(function (r) { users[r.userId] = 1; }); });
      var tt = on + lt + ms || 1, pct = Math.round((on + lt) * 100 / tt);
      var st = _settingsCache || cachedBrand() || {};
      var logo = st.logoDataUrl ? '<img src="' + st.logoDataUrl + '" alt="" />' : '<i class="fa-solid fa-chart-pie"></i>';
      var ringSvg = function (o, l, m, S, W) { // วงกลม 3 สี (ตรงเวลา / หลังกำหนด / ยังไม่ส่ง)
        var t = o + l + m || 1, rr = (S - W) / 2, cc = 2 * Math.PI * rr, of = 0, g = '', hs = S / 2;
        [[o, '#16a34a'], [l, '#f59e0b'], [m, '#ef4444']].forEach(function (x) { var q = cc * x[0] / t; g += '<circle cx="' + hs + '" cy="' + hs + '" r="' + rr + '" fill="none" stroke="' + x[1] + '" stroke-width="' + W + '" stroke-dasharray="' + q.toFixed(2) + ' ' + (cc - q).toFixed(2) + '" stroke-dashoffset="' + (-of).toFixed(2) + '" transform="rotate(-90 ' + hs + ' ' + hs + ')"/>'; of += q; });
        return '<svg width="' + S + '" height="' + S + '" viewBox="0 0 ' + S + ' ' + S + '">' + g + '</svg>';
      };
      var pc = function (o, l, m) { return Math.round((o + l) * 100 / ((o + l + m) || 1)); };
      var gbOf = function (a) { var dept = _catDeptMap[a.categoryId] || ''; return dept ? '<span class="ig-gb" style="background:' + (deptThemeColor(dept) || '#475569') + '">' + escapeHtml(String(dept).replace(/^กลุ่มบริหารงาน/, '')) + '</span>' : ''; };
      var multi = list.length > 1;
      var h = '<div class="ig-hd"><div class="ig-logo">' + logo + '</div><div><h1>รายงานสรุปการส่งงาน</h1><p>' + escapeHtml((st.schoolName || st.siteName || '') ? (st.schoolName || st.siteName) + ' · ' : '') + escapeHtml(reportTermLabel()) + ' · ครู ' + Object.keys(users).length + ' คน' + (multi ? ' · ' + list.length + ' งาน' : '') + '</p></div></div>' +
        '<div class="ig-leg"><span><i style="background:#16a34a"></i>ส่งตรงเวลา</span><span><i style="background:#f59e0b"></i>ส่งหลังกำหนด</span><span><i style="background:#ef4444"></i>ยังไม่ส่ง</span></div>' +
        '';
      if (!multi) { // งานเดียว = แบบเดิม
        h += '<div class="ig-kpis"><div class="ig-kpi big">' + ringSvg(on, lt, ms, 64, 10) + '<div><b>' + pct + '%</b><span>ส่งแล้วภาพรวม</span></div></div>' +
          '<div class="ig-kpi"><b style="color:#16a34a">' + on + '</b><span>ส่งตรงเวลา</span></div><div class="ig-kpi"><b style="color:#d97706">' + lt + '</b><span>ส่งหลังกำหนด</span></div><div class="ig-kpi"><b style="color:#dc2626">' + ms + '</b><span>ยังไม่ส่ง</span></div></div>';
      } else if (expState.ig === 'table') { // 2.35.5: ตารางงานละแถว + แถวรวมทุกงาน
        h += '<table class="ig-tb"><thead><tr><th>งาน</th><th>ส่งแล้ว</th><th style="color:#16a34a">ตรงเวลา</th><th style="color:#d97706">หลังกำหนด</th><th style="color:#dc2626">ยังไม่ส่ง</th></tr></thead><tbody>' +
          list.map(function (a) { var o = cnt(a, 'onTime'), l = cnt(a, 'late'), m = cnt(a, 'missing'); return '<tr><td><span class="ig-name">' + escapeHtml(a.title) + '</span> ' + gbOf(a) + '</td><td><span class="ig-tp">' + ringSvg(o, l, m, 32, 6) + pc(o, l, m) + '%</span></td><td style="color:#16a34a">' + o + '</td><td style="color:#d97706">' + l + '</td><td style="color:#dc2626">' + m + '</td></tr>'; }).join('') +
          '<tr class="ig-all"><td>รวมทุกงาน <small>(ภาพรวม)</small></td><td>' + pct + '%</td><td>' + on + '</td><td>' + lt + '</td><td>' + ms + '</td></tr></tbody></table>';
      } else { // 2.35.5: การ์ดแยกงาน
        h += '<div class="ig-cards' + (list.length === 2 || list.length === 4 ? ' c2' : '') + '">' + list.map(function (a) {
          var o = cnt(a, 'onTime'), l = cnt(a, 'late'), m = cnt(a, 'missing');
          return '<div class="ig-card"><div class="ig-ct"><span>' + escapeHtml(a.title) + '</span>' + gbOf(a) + '</div><div class="ig-cm">' + ringSvg(o, l, m, 54, 9) + '<div><b>' + pc(o, l, m) + '%</b><small>ส่งแล้ว ' + (o + l) + '/' + a.rows.length + '</small></div></div>' +
            '<div class="ig-n3"><div><b style="color:#16a34a">' + o + '</b><span>ตรงเวลา</span></div><div><b style="color:#d97706">' + l + '</b><span>หลังกำหนด</span></div><div><b style="color:#dc2626">' + m + '</b><span>ยังไม่ส่ง</span></div></div></div>';
        }).join('') + '</div>';
      }
      list.forEach(function (a) {
        var o = cnt(a, 'onTime'), l = cnt(a, 'late'), m = cnt(a, 'missing'), t = a.rows.length || 1;
        var dept = _catDeptMap[a.categoryId] || '', col = dept ? (deptThemeColor(dept) || '#475569') : '#475569';
        var dr = a.endDate && a.endDate !== a.date ? formatDateThai(a.date) + ' – ' + formatDateThai(a.endDate) : formatDateThai(a.date);
        var seg = function (n, bg) { return n ? '<i style="width:' + (n * 100 / t).toFixed(2) + '%;background:' + bg + '">' + (n * 100 / t >= 5 ? n : '') + '</i>' : ''; };
        h += '<div class="ig-row"><div class="ig-rt"><span class="ig-name">' + escapeHtml(a.title) + '</span>' + (dept ? '<span class="ig-gb" style="background:' + col + '">' + escapeHtml(String(dept).replace(/^กลุ่มบริหารงาน/, '')) + '</span>' : '') + '<span class="ig-d">' + escapeHtml(dr) + ' · ส่งแล้ว ' + (o + l) + '/' + a.rows.length + '</span></div>' +
          '<div class="ig-bar">' + seg(o, '#16a34a') + seg(l, '#f59e0b') + seg(m, '#ef4444') + '</div>';
        if (showNames && m) {
          var names = a.rows.filter(function (r) { return r.status === 'missing'; }).map(function (r) { return r.userName; });
          h += '<div class="ig-pn"><b>ยังไม่ส่ง:</b> ' + escapeHtml(names.slice(0, 30).join(' · ')) + (names.length > 30 ? ' และอีก ' + (names.length - 30) + ' คน' : '') + '</div>';
        }
        h += '</div>';
      });
      var now = new Date();
      return h + '<div class="ig-foot"><span>ออกรายงานวันที่ ' + escapeHtml(formatDateThai(now.toISOString())) + ' เวลา ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ' น.</span><span>' + escapeHtml(st.siteName || 'BNKAcademicHub') + '</span></div>';
    }
    function buildReportHeadingEl() {
      var asgSel = document.getElementById('asgFilterAssignment');
      var yearSel = document.getElementById('asgFilterYear');
      var semSel = document.getElementById('asgFilterSemester');
      var asgLabel = asgSel.value ? asgSel.options[asgSel.selectedIndex].textContent : 'ทุกงาน';
      if (expState.scope === 'pick') { var pl = reportAssignments().map(function (x) { return x.title; }); asgLabel = pl.length > 3 ? pl.slice(0, 3).join(', ') + ' และอีก ' + (pl.length - 3) + ' งาน' : pl.join(', '); }
      var yearLabel = yearSel.value ? ('ปีการศึกษา ' + yearSel.value) : 'ทุกปีการศึกษา';
      var semLabel = semSel.value === 'summer' ? 'ภาคฤดูร้อน' : semSel.value ? ('ภาคเรียนที่ ' + semSel.value) : 'ทุกภาคเรียน';
      var el = document.createElement('div');
      el.id = '__reportHeadingTmp';
      el.style.textAlign = 'center';
      el.style.marginBottom = '18px';
      el.style.paddingBottom = '14px';
      el.style.borderBottom = '2px solid #334155';
      el.innerHTML =
        '<div style="font-size:1.3rem; font-weight:700; color:#1e293b; margin-bottom:6px;">รายงานสรุปการส่งงาน</div>' +
        '<div style="font-size:1.05rem; color:#334155;">งานที่เลือกมารายงาน: <b>' + escapeHtml(asgLabel) + '</b></div>' +
        '<div style="font-size:0.9rem; color:#64748b; margin-top:4px;">' + escapeHtml(yearLabel) + ' · ' + escapeHtml(semLabel) +
          ' &nbsp;|&nbsp; ออกรายงานวันที่ ' + escapeHtml(formatDateThai(new Date().toISOString())) + '</div>';
      return el;
    }

    // 2.27.0: PDF = หน้า A4 ทีละแผ่น (assets/ccdoc.js) — แถวไม่หาย/ไม่ขาดตอนขึ้นหน้าใหม่ · แต่ละงานเริ่มหน้าใหม่ · หัวตารางซ้ำทุกหน้า
    //   (เดิมจับภาพทั้งรายงานเป็นรูปยาวแล้วตัดเป็นหน้า ๆ — แถวที่อยู่ตรงรอยตัดหายหรือขาดครึ่ง)
    // opt: { time: แสดงวันที่ส่ง (DD/MM/ปปปป), merge: งานส่งหลายครั้ง = ตารางเดียว ช่องละครั้ง }
    function reportPdfDoc(list, showNames, opt) {
      opt = opt || { time: true, merge: false };
      var asgSel = document.getElementById('asgFilterAssignment'), yearSel = document.getElementById('asgFilterYear'), semSel = document.getElementById('asgFilterSemester');
      var asgLabel = asgSel && asgSel.value ? asgSel.options[asgSel.selectedIndex].textContent : 'ทุกงาน';
      if (expState.scope === 'pick') { var pl = list.map(function (x) { return x.seriesId ? (x.categoryName || x.title) + ' ' + roundName(x) : x.title; }); asgLabel = pl.length > 3 ? pl.slice(0, 3).join(', ') + ' และอีก ' + (pl.length - 3) + ' งาน' : pl.join(', '); }
      var yearLabel = yearSel && yearSel.value ? ('ปีการศึกษา ' + yearSel.value) : 'ทุกปีการศึกษา';
      var semLabel = semSel && semSel.value === 'summer' ? 'ภาคฤดูร้อน' : semSel && semSel.value ? ('ภาคเรียนที่ ' + semSel.value) : 'ทุกภาคเรียน';
      // 2.27.0: งาน/ครั้งที่ยังไม่ถึงวันกำหนดส่ง — คนที่ยังไม่ส่งขึ้น "ยังไม่ถึงกำหนด" (สีเทา) แทน "ยังไม่ส่ง" (ผู้ตรวจตัดสินเองว่าเกินกำหนดหรือไม่เมื่อถึงกำหนด)
      var BD = { onTime: ['g', 'ตามกำหนด'], late: ['y', 'หลังกำหนด'], missing: ['r', 'ยังไม่ส่ง'], notyet: ['n', 'ยังไม่ถึงกำหนด'] };
      var stOf = function (a, r) { return r.status === 'missing' && notDue(a) ? 'notyet' : r.status; };
      var bd = function (k, n) { var b = BD[k] || ['', k]; return '<span class="ccd-bd ' + b[0] + '">' + b[1] + (n === undefined ? '' : ' ' + n) + '</span>'; };
      var dr = function (a) { return a.endDate && a.endDate !== a.date ? formatDateThai(a.date) + ' – ' + formatDateThai(a.endDate) : formatDateThai(a.date); };
      var sem = function (a) { return (a.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester) + ' · ปีการศึกษา ' + a.academicYear; };
      var ttl = function (a) { return a.seriesId ? escapeHtml(a.categoryName || a.title) + ' · ' + escapeHtml(roundName(a)) : escapeHtml(a.title); };
      var doc = { title: 'รายงานสรุปการส่งงาน', sub: 'งานที่เลือกมารายงาน: ' + asgLabel + ' · ' + yearLabel + ' · ' + semLabel, footer: (_settingsCache && _settingsCache.siteName) || 'BNKAcademicHub' };
      if (!showNames) { // ไม่แสดงรายชื่อ = ตารางเดียว งานละแถว
        doc.table = { title: 'สรุปรายงาน ' + list.length + ' งาน', cols: [{ t: 'งาน' }, { t: 'กำหนดส่ง', w: '150px' }, { t: 'ตามกำหนด', w: '74px', al: 'c' }, { t: 'หลังกำหนด', w: '74px', al: 'c' }, { t: 'ยังไม่ส่ง', w: '70px', al: 'c' }, { t: 'ทั้งหมด', w: '60px', al: 'c' }],
          rows: list.map(function (a) { var nd = notDue(a); return ['<b>' + ttl(a) + '</b><br><small>' + escapeHtml(sem(a)) + '</small>' + (nd ? ' ' + bd('notyet') : ''), escapeHtml(dr(a)), '<b style="color:#15803d">' + cnt(a, 'onTime') + '</b>', '<b style="color:#b45309">' + cnt(a, 'late') + '</b>', nd ? '<small>ยังไม่ถึงกำหนด ' + cnt(a, 'missing') + '</small>' : '<b style="color:#b91c1c">' + cnt(a, 'missing') + '</b>', a.rows.length]; }) };
        return doc;
      }
      var dShort = function (iso) { var d = new Date(iso); if (isNaN(d)) return ''; return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + (d.getFullYear() + 543); };
      var cell = function (a, r) { return r ? bd(stOf(a, r)) + (opt.time && r.submittedAt ? '<br><small>' + dShort(r.submittedAt) + '</small>' : '') : '<small>-</small>'; };
      // งานส่งหลายครั้งแบบรวม: ครู × ครั้ง (ตารางละไม่เกิน 6 ครั้ง ถ้ามากกว่านั้นต่อตารางถัดไป)
      var mergedSections = function (rounds) {
        var name = escapeHtml(rounds[0].categoryName || rounds[0].title), users = [], byU = {};
        rounds.forEach(function (a) { a.rows.forEach(function (r) { if (!byU[r.userId]) { byU[r.userId] = { name: r.userName, m: {} }; users.push(byU[r.userId]); } byU[r.userId].m[a.eventId] = r; }); });
        var out = [], CH = 6;
        for (var k = 0; k < rounds.length; k += CH) {
          var part = rounds.slice(k, k + CH), multi = rounds.length > CH;
          out.push({ title: name + ' · รวม ' + rounds.length + ' ครั้ง' + (multi ? ' <small>(ครั้งที่ ' + part[0].roundNo + '–' + part[part.length - 1].roundNo + ')</small>' : ''),
            note: escapeHtml(sem(rounds[0])) + ' · ' + users.length + ' คน · ' + bd('onTime') + ' ' + bd('late') + ' ' + bd('missing') + ' ' + bd('notyet'),
            cols: [{ t: '#', w: '34px', al: 'c' }, { t: 'ชื่อ-สกุล', w: part.length > 4 ? '150px' : '190px' }].concat(part.map(function (a) { var e = String(a.endDate || a.date || ''); return { t: 'ครั้งที่ ' + a.roundNo + '<br><small style="font-weight:600">ส่ง ' + (e ? e.slice(8, 10) + '/' + e.slice(5, 7) : '') + '</small>', al: 'c' }; })),
            rows: users.map(function (u, i) { return [i + 1, escapeHtml(u.name)].concat(part.map(function (a) { return cell(a, u.m[a.eventId]); })); }),
            foot: ['', 'ส่งแล้ว'].concat(part.map(function (a) { return (cnt(a, 'onTime') + cnt(a, 'late')) + '/' + a.rows.length + (notDue(a) ? '<br><small>ยังไม่ถึงกำหนด</small>' : ''); })),
            empty: 'ไม่มีผู้ที่ต้องส่งงานนี้' });
        }
        return out;
      };
      var secs = [];
      reportUnits(list).forEach(function (u) {
        if (u.rounds && opt.merge && u.rounds.length > 1) { secs = secs.concat(mergedSections(u.rounds)); return; }
        (u.rounds || [u.a]).forEach(function (a) { secs.push(oneSection(a)); });
      });
      doc.sections = secs;
      return doc;
      function oneSection(a) {
        var nd = notDue(a);
        return { title: ttl(a) + (nd ? ' <span class="ccd-bd n">ยังไม่ถึงกำหนดส่ง</span>' : ''), note: escapeHtml(sem(a)) + ' · กำหนดส่ง ' + escapeHtml(dr(a)) + ' · ' + bd('onTime', cnt(a, 'onTime')) + ' ' + bd('late', cnt(a, 'late')) + ' ' + bd(nd ? 'notyet' : 'missing', cnt(a, 'missing')) + ' · ทั้งหมด ' + a.rows.length + ' คน',
          cols: [{ t: '#', w: '40px', al: 'c' }, { t: 'ชื่อ-สกุล' }, { t: 'สถานะ', w: '120px', al: 'c' }].concat(opt.time ? [{ t: 'วันที่ส่ง (ครั้งแรก)', w: '130px', al: 'c' }] : []),
          rows: a.rows.map(function (r, i) { return [i + 1, escapeHtml(r.userName), bd(stOf(a, r))].concat(opt.time ? [r.submittedAt ? dShort(r.submittedAt) : '-'] : []); }), empty: 'ไม่มีผู้ที่ต้องส่งงานนี้' };
      }
    }
    async function exportReport(kind) {
      var list = reportAssignments(), showNames = document.getElementById('expShowNames').checked;
      if (!list.length) { showToast('กรุณาเลือกงานที่จะรายงานอย่างน้อย 1 งาน', true); return; }
      hideModalEl(exportReportModal);
      if (kind !== 'image') {
        return withProgress('กำลังสร้างไฟล์รายงาน', async function () {
          await loadScriptOnce('assets/ccdoc.js?v=' + APP_VERSION);
          await window.CCDoc.pdf(reportPdfDoc(list, showNames, { time: document.getElementById('expShowTime').checked, merge: expState.merge }), 'bnk-assignment-report-' + new Date().toISOString().slice(0, 10) + '.pdf', async function () { return { h2c: window.html2canvas, jsPDF: window.jspdf.jsPDF }; });
          return { ok: true };
        }, { successLabel: 'สร้างไฟล์รายงานเรียบร้อยแล้ว' });
      }
      // 1.68: สร้างหน้ารายงานแยก (นอกจอ) ตามงานที่เลือก — PDF = ตาราง A4 · รูปภาพ = Infographic
      var target = document.createElement('div');
      target.className = kind === 'image' ? 'rep-ig' : 'rep-pdf';
      target.innerHTML = kind === 'image' ? reportInfographicHtml(list, showNames) : reportPdfHtml(list, showNames);
      document.body.appendChild(target);
      // บังคับออกรายงานเป็นโหมดสว่างเสมอ ไม่ว่าผู้ใช้จะเปิดใช้งาน Dark Mode อยู่หรือไม่ (ตั้งแต่ V9.9)
      // สลับ data-theme ของทั้งหน้าเป็น "light" ชั่วคราวก่อน capture แล้วค่อยคืนค่าเดิมกลับหลัง capture เสร็จ (ไม่แตะ localStorage จึงไม่กระทบธีมที่ผู้ใช้ตั้งไว้)
      var prevTheme = document.documentElement.getAttribute('data-theme');
      var headingEl = buildReportHeadingEl();
      var r = await withProgress('กำลังสร้างไฟล์รายงาน', async function () {
        document.documentElement.setAttribute('data-theme', 'light');
        if (kind !== 'image') target.insertBefore(headingEl, target.firstChild);
        // รอ 2 เฟรมให้เบราว์เซอร์ apply ตัวแปรสี CSS ของโหมดสว่างให้เสร็จก่อนเริ่ม capture + รอให้ไอคอน Font Awesome (เว็บฟอนต์)
        // โหลด/พร้อมเต็มที่ก่อน (document.fonts.ready) กัน html2canvas แคปเจอร์ไปตอนไอคอนยังไม่ขึ้นสมบูรณ์ จะเห็นเป็นสี่เหลี่ยม/จางผิดสี
        await new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); });
        if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* บางเบราว์เซอร์อาจไม่รองรับ ไม่ต้องหยุดทำงาน */ } }
        try {
          // 1.52.121026: รายงานยาวมาก (บุคลากรหลายร้อยคน) เกินขนาด canvas สูงสุดของเบราว์เซอร์ (~32,000 px ต่อด้าน / 250 ล้านพิกเซล)
          // จะได้ภาพว่างเปล่าโดยไม่มี error — ลดความละเอียดลงเองให้พอดีขีดจำกัด
          var tw = target.scrollWidth, th = target.scrollHeight;
          var capScale = Math.max(0.6, Math.min(2, 32000 / Math.max(1, th), Math.sqrt(2.4e8 / Math.max(1, tw * th))));
          var canvas = await html2canvas(target, {
            backgroundColor: '#ffffff',
            scale: capScale,
            useCORS: true,
            // 1.52.121026: แก้ "ไฟล์ที่ส่งออกสีซีดจาง" — html2canvas สร้างสำเนาหน้าเว็บใหม่ แอนิเมชันเข้า (cardIn: opacity 0 -> 1) ของการ์ด
            // จึงเริ่มเล่นใหม่ในสำเนา แล้วถูกจับภาพกลางแอนิเมชัน (โปร่งแสงครึ่งหนึ่ง) — ปิดแอนิเมชัน/ทรานซิชันทั้งหมดในสำเนาก่อนจับภาพ
            onclone: function (doc) {
              var st = doc.createElement('style');
              st.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; } .card, .tab-panel, .tab-panel.active { opacity: 1 !important; transform: none !important; }';
              doc.head.appendChild(st);
            }
          });
          if (!canvas || !canvas.width || !canvas.height || canvas.toDataURL('image/png').length < 100) throw new Error('รายงานยาวเกินกว่าที่เบราว์เซอร์สร้างเป็นไฟล์ได้ — กรุณาเลือกทีละงาน หรือกรองปีการศึกษา/ภาคเรียนให้แคบลง');
          var stamp = new Date().toISOString().slice(0, 10);
          if (kind === 'image') {
            var link = document.createElement('a');
            link.href = canvas.toDataURL('image/png');
            link.download = 'bnk-assignment-report-' + stamp + '.png';
            link.click();
          } else {
            // ---------- ตั้งแต่เวอร์ชันถัดไปหลัง 1.22: ตัดแบ่งเป็นหน้ากระดาษ A4 จริง ----------
            // เดิมสร้าง PDF เป็น "หน้าเดียวยักษ์" ขนาดเท่าภาพที่ capture มาทั้งแผ่น (format: [widthMm, heightMm] ตามขนาดจริง) —
            // ถ้ารายการที่แสดงมีหลายงาน/หลายแถวสะสมมาก (เช่นเลือก "ทุกงาน" ที่มีกำหนดการสะสมมาหลายภาคเรียน) หน้าเดียวนั้นจะสูงมาก
            // (หลักพัน-หมื่น มม.) โปรแกรมอ่าน PDF ส่วนใหญ่จะ auto-fit ภาพยักษ์นี้ให้พอดีจอ ทำให้ของจริงที่มีสีเหลือเป็นแถบเล็กๆ
            // ท่ามกลางพื้นที่ขาวมหาศาล ดูเหมือน "สีซีด/จาง" ทั้งที่สีจริงถูกต้องทุกจุด (ยืนยันด้วยการอ่านค่าพิกเซลเทียบ CSS
            // ตรงกันเป๊ะ) ที่ถูกต้องคือต้องตัดแบ่งเป็นหน้า A4 มาตรฐานหลายหน้าเหมือนรายงานทั่วไป ปริ้นได้ตรงขนาดจริง
            var jsPDFCtor = window.jspdf && window.jspdf.jsPDF;
            if (!jsPDFCtor) throw new Error('โหลดไลบรารี PDF ไม่สำเร็จ');
            var scale = capScale; // ตรงกับ scale ตอน html2canvas ด้านบน
            var pxToMm = 0.264583; // 1 CSS px ที่ 96dpi = 0.264583 มม.
            var canvasPxToMm = pxToMm / scale;
            var marginMm = 10;
            var pageWmm = 210, pageHmm = 297; // A4 แนวตั้ง
            var usableWmm = pageWmm - marginMm * 2;
            var usableHmm = pageHmm - marginMm * 2;
            var fullWmm = canvas.width * canvasPxToMm;
            var renderScale = usableWmm / fullWmm; // ย่อ/ขยายภาพทั้งแผ่นให้พอดีความกว้างหน้า A4 เสมอ
            var sliceHeightPx = usableHmm / renderScale / canvasPxToMm; // ความสูง (px บน canvas ต้นฉบับ) ต่อ 1 หน้า A4
            var totalPages = Math.max(1, Math.ceil(canvas.height / sliceHeightPx));
            var doc = new jsPDFCtor({ orientation: 'p', unit: 'mm', format: 'a4' });
            var sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvas.width;
            var sctx = sliceCanvas.getContext('2d');
            for (var pageI = 0; pageI < totalPages; pageI++) {
              var startPx = Math.round(pageI * sliceHeightPx);
              var thisSliceH = Math.min(Math.round(sliceHeightPx), canvas.height - startPx);
              sliceCanvas.height = thisSliceH;
              sctx.clearRect(0, 0, sliceCanvas.width, thisSliceH);
              sctx.drawImage(canvas, 0, startPx, canvas.width, thisSliceH, 0, 0, canvas.width, thisSliceH);
              var sliceImgData = sliceCanvas.toDataURL('image/jpeg', 0.95); // ใช้ JPEG คุณภาพสูงแทน PNG เฉพาะตอนฝังใน PDF เพื่อลดขนาดไฟล์ (PNG คุณภาพเท่ากันแต่ไฟล์ใหญ่กว่ามาก)
              var sliceHmmOnPage = thisSliceH * canvasPxToMm * renderScale;
              if (pageI > 0) doc.addPage();
              doc.addImage(sliceImgData, 'JPEG', marginMm, marginMm, usableWmm, sliceHmmOnPage);
            }
            doc.save('bnk-assignment-report-' + stamp + '.pdf');
          }
          return { ok: true };
        } finally {
          headingEl.remove();
          target.remove();
          if (prevTheme) document.documentElement.setAttribute('data-theme', prevTheme);
          else document.documentElement.removeAttribute('data-theme');
        }
      }, { successLabel: 'สร้างไฟล์รายงานเรียบร้อยแล้ว' });
    }
    document.getElementById('exportAsPdfBtn').addEventListener('click', function () { exportReport('pdf'); });
    document.getElementById('exportAsImageBtn').addEventListener('click', function () { exportReport('image'); });

    // 1.94: ผู้รับผิดชอบกำหนดการ (ครู) — เห็นเฉพาะแท็บ "สรุปแยกแต่ละงาน" และงานที่ตัวเองรับผิดชอบ
    var respOnly = isRespOnlySession(session);
    if (respOnly) {
      var tAll = document.querySelector('.tab-btn[data-tab="all"]'), tBy = document.querySelector('.tab-btn[data-tab="byassignment"]');
      tAll.hidden = true; tAll.classList.remove('active'); tBy.classList.add('active');
      document.getElementById('tab-all').classList.remove('active'); document.getElementById('tab-byassignment').classList.add('active');
      var sub = document.querySelector('.page-header p'); if (sub) sub.textContent = 'งานที่คุณเป็นผู้รับผิดชอบ — ดูว่าใครส่งแล้ว และตรวจงานได้';
      loadTabIfNeeded('byassignment');
    } else loadTabIfNeeded('all');
    refreshCategoryColors();

    // ---------- ปุ่มรีเฟรชข้อมูล (บนแท็บด้านบน) ----------
    window.__refreshPageData = function () {
      var activeBtn = document.querySelector('.tab-btn.active');
      var activeTabKey = activeBtn ? activeBtn.getAttribute('data-tab') : 'all';
      resetSettingsCache();
      subCache.clear(); // 2.54.3: แท็บประวัติใช้ข้อมูลชุดเดียวกับ "ทั้งหมด"
      _tabLoaded = {}; // เคลียร์สถานะทุกแท็บ ให้แท็บอื่นที่เคยเปิดไปแล้วโหลดข้อมูลใหม่ตอนสลับกลับไปดูอีกครั้ง
      return Promise.all([applyBranding(), loadTabIfNeeded(activeTabKey), refreshCategoryColors()]);
    };
  
