/* ย้ายมาจากสคริปต์ในหน้า certs.html — 2.34.3 (ให้เบราว์เซอร์แคชได้ · รองรับ CSP) */
    var session = requireLogin();
    var certDepts = [], certSubjs = [], myDept = '', respSel = []; // 2.06.0
    var tagSug = [], fTags = []; // 2.48.9: แท็ก
    var allYears = [], pendingMine = [], selYear = null, shownN = LIST_PAGE, agencies = [], levels = [], certs = [], activities = [], people = [], me = null, canAdd = false, canMerge = false, schoolName = '', summerOn = true;
    (function () { try { var u = new URLSearchParams(location.search); if (/^\d{4}$/.test(u.get('y') || '')) selYear = u.get('y'); if (u.get('q')) $('certSearch').value = u.get('q').slice(0, 80); if (u.get('y') || u.get('q')) history.replaceState(null, '', location.pathname); } catch (e) { /* ข้าม */ } })(); // 2.14.0: มาจากช่องค้นหา (แถบด้านบน)
    var numbering = { format: 'บนค. {ปีการศึกษา}/{เลขที่}', digits: 4, counters: {} };
    var scope = 'internal', kindFilter = '', expanded = {}, curTerm = null, yearDefaulted = false;
    var fltBar = initFilterBar('certFlt', { unit: 'รายการ', defaults: function () { return { certYear: curTerm ? String(curTerm.year || '') : '', certSem: '', certActivity: '', certTag: '', certMine: '' }; } });
    var TAB_KEY = 'bnkah_cert_tab';
    var AWARD_SUGG = ['เหรียญทอง', 'เหรียญเงิน', 'เหรียญทองแดง', 'เข้าร่วม']; // 2.42.0: อันดับย้ายไปช่องอันดับ
    // 2.42.0: อันดับ (ต่อรายการแข่งขัน) แยกจากรางวัล (เหรียญ) · บทบาทครู
    var RANK_SUGG = ['ชนะเลิศ', 'รองชนะเลิศอันดับ 1', 'รองชนะเลิศอันดับ 2', 'รองชนะเลิศอันดับ 3', 'ชมเชย'], RANK_RE = /^(ชนะเลิศ|รองชนะเลิศ(อันดับ)?\s*[1-9]?|ชมเชย)$/;
    var ROLE_OPT = [['', 'ผู้ได้รับรางวัล'], ['ครูผู้ฝึกสอน', 'ครูผู้ฝึกสอน'], ['กรรมการตัดสิน', 'กรรมการตัดสิน'], ['__other', 'อื่น ๆ (พิมพ์เอง)']];
    function splitRank(o) { if (o && !o.place && RANK_RE.test(String(o.award || '').trim())) { o.place = String(o.award).trim(); o.award = ''; } return o; }
    var KIND_LABEL = { teacher: 'ครู', student: 'นักเรียน', school: 'โรงเรียน', room: 'ห้องเรียน' };
    function kUnit(k) { return k === 'school' ? 'แห่ง' : k === 'room' ? 'ห้อง' : 'คน'; } // 2.54.11
    var TYPE_LABEL = { training: 'การอบรมหรือพัฒนาตนเอง', award: 'ผลงานหรือรางวัล' };
    var MODE_LABEL = { online: 'Online', onsite: 'On-site', hybrid: 'Hybrid' };
    var KIND_ICON = { teacher: 'fa-chalkboard-user', student: 'fa-user-graduate', school: 'fa-school', room: 'fa-door-open' };
    var TH_MONTH_ABBR = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    function $(id) { return document.getElementById(id); }
    function semText(s) { return s === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + s; }
    function showErr(msg) { var e = $('certError'); e.textContent = msg || ''; e.hidden = !msg; if (msg) e.scrollIntoView({ block: 'nearest' }); }
    function publicBase() { return location.origin + location.pathname.replace(/[^\/]*$/, '') + 'certificate.html'; }
    try { var savedTab = localStorage.getItem(TAB_KEY); if (savedTab === 'external' || savedTab === 'internal' || savedTab === 'register') scope = savedTab; } catch (e) { /* ใช้ค่าเริ่มต้น */ }

    // ---------- ชื่อกิจกรรมคล้ายกัน (กันพิมพ์ต่างกัน) ----------
    function normName(s) { return String(s || '').toLowerCase().replace(/[\s.,\-_()"'“”:;\/]+/g, ''); }
    function editDistance(a, b) {
      if (a === b) return 0;
      var m = a.length, n = b.length, prev = [], cur = [], i, j;
      for (j = 0; j <= n; j++) prev[j] = j;
      for (i = 1; i <= m; i++) {
        cur = [i];
        for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
        prev = cur;
      }
      return prev[n];
    }
    function similarActivities(typed) {
      var t = normName(typed);
      if (t.length < 4) return [];
      if (activities.some(function (a) { return a.name === typed.replace(/\s+/g, ' ').trim(); })) return [];
      return activities.map(function (a) {
        var n = normName(a.name);
        if (n === t) return { a: a, score: 1 };
        var d = editDistance(t, n), score = 1 - d / Math.max(t.length, n.length);
        if ((n.indexOf(t) !== -1 || t.indexOf(n) !== -1) && Math.min(t.length, n.length) / Math.max(t.length, n.length) >= 0.6) score = Math.max(score, 0.85);
        return { a: a, score: score };
      }).filter(function (x) { return x.score >= 0.7; }).sort(function (x, y) { return y.score - x.score || y.a.count - x.a.count; }).slice(0, 3).map(function (x) { return x.a; });
    }

    // ---------- ข้อมูลช่วย ----------
    function activeItems(c) { return (c.items || []).filter(function (it) { return it.status === 'active'; }); }
    function missingCount(c) { return c.status === 'cancelled' ? 0 : activeItems(c).filter(function (it) { return !it.file; }).length; }
    function groupsOf(c, includeCancelled) {
      var gs = [], by = {};
      (c.items || []).forEach(function (it) {
        if (!includeCancelled && it.status !== 'active') return;
        if (!by[it.grp]) { by[it.grp] = splitRank({ grp: it.grp, competition: it.competition, award: it.award, place: it.place || '', items: [] }); gs.push(by[it.grp]); }
        by[it.grp].items.push(it);
      });
      return gs.sort(function (a, b) { return a.grp - b.grp; });
    }
    function itemsText(c) { return (c.items || []).map(function (it) { return it.name + ' ' + it.cls + ' ' + it.certNo + ' ' + it.competition + ' ' + it.award + ' ' + (it.place || '') + ' ' + (it.role || '') + ' ' + (it.awardLevel || ''); }).join(' '); }

    // ---------- ตัวกรอง ----------
    function fillFilters() {
      var a = $('certActivity'), y = $('certYear'), s = $('certSem');
      var av = a.value, yv = y.value, sv = s.value;
      yv = selYear || ''; // 1.63: ปีที่โหลดอยู่
      var acts = {};
      certs.filter(function (c) { return c.scope === scope && c.status !== 'cancelled'; }).forEach(function (c) { acts[c.activity] = (acts[c.activity] || 0) + 1; });
      a.innerHTML = '<option value="">ทุกกิจกรรม</option>' + Object.keys(acts).sort(function (p, q) { return acts[q] - acts[p] || p.localeCompare(q, 'th'); })
        .map(function (k) { return '<option value="' + escapeHtml(k) + '">' + escapeHtml(k) + ' (' + acts[k] + ')</option>'; }).join('');
      var tg = {}, tv = $('certTag').value; // 2.48.9
      certs.filter(function (c) { return c.scope === scope && c.status !== 'cancelled'; }).forEach(function (c) { (c.tags || []).forEach(function (t) { tg[t] = (tg[t] || 0) + 1; }); });
      $('certTag').innerHTML = '<option value="">ทุกแท็ก</option>' + Object.keys(tg).sort(function (p, q) { return tg[q] - tg[p] || p.localeCompare(q, 'th'); })
        .map(function (k) { return '<option value="' + escapeHtml(k) + '">' + escapeHtml(k) + ' (' + tg[k] + ')</option>'; }).join('');
      if (tv && tg[tv]) $('certTag').value = tv;
      var years = {};
      allYears.forEach(function (x) { years[x] = 1; });
      if (curTerm && curTerm.year) years[curTerm.year] = 1;
      if (selYear) years[selYear] = 1;
      y.innerHTML = '<option value="">ทุกปีการศึกษา</option>' + Object.keys(years).filter(Boolean).sort(function (p, q) { return q - p; }).map(function (k) { return '<option value="' + k + '">ปีการศึกษา ' + k + '</option>'; }).join('');
      s.innerHTML = '<option value="">ทุกภาคเรียน</option><option value="1">ภาคเรียนที่ 1</option><option value="2">ภาคเรียนที่ 2</option>' + (summerOn ? '<option value="summer">ภาคฤดูร้อน</option>' : '');
      a.value = av; if (a.value !== av) a.value = '';
      y.value = yv; if (y.value !== yv) y.value = '';
      s.value = sv; if (s.value !== sv) s.value = '';
    }
    function renderTabs() {
      Array.prototype.forEach.call(document.querySelectorAll('#certTabs button'), function (b) { var on = b.getAttribute('data-scope') === scope; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
      $('certCntInternal').textContent = certs.filter(function (c) { return c.scope === 'internal' && c.status !== 'cancelled'; }).length;
      $('certCntExternal').textContent = certs.filter(function (c) { return c.scope === 'external' && c.status !== 'cancelled'; }).length;
      Array.prototype.forEach.call(document.querySelectorAll('#certKindSeg button'), function (b) { b.classList.toggle('on', b.getAttribute('data-kind') === kindFilter); });
    }
    // แจ้งเตือน: เกียรติบัตรของฉันที่จองเลข/บันทึกแล้วแต่ยังอัปไฟล์ไม่ครบ
    function renderPendingAlert() {
      var mine = pendingMine; // 1.63: นับจากทุกปี (Worker ส่งมาเป็นรายการเบาๆ)
      var el = $('certPendingAlert');
      if (!mine.length) { el.hidden = true; el.innerHTML = ''; return; }
      var n = mine.reduce(function (s, c) { return s + c.missing; }, 0), nn = mine.reduce(function (s, c) { return s + (c.unnamed || 0); }, 0);
      el.innerHTML = '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div><b>มี ' + mine.length + ' รายการของคุณที่ยังไม่ครบ</b> (' + [n ? 'ขาดไฟล์ ' + n + ' ใบ' : '', nn ? 'รอใส่ชื่อ ' + nn + ' คน' : ''].filter(Boolean).join(' · ') + ') — กด "อัปไฟล์" / "ใส่ชื่อ" ที่รายการ</div>' +
        '<button type="button" class="btn btn-sm cert-alert-btn" id="certPendingShow">ดูเฉพาะรายการนี้</button>';
      el.hidden = false;
    }

    // ---------- 1.87: ทะเบียนเกียรติบัตร ----------
    var reg = { key: null, data: {}, loading: null };
    var RG_STATE = { file: ['มีไฟล์แล้ว', 'ok', 'fa-circle-check'], nofile: ['ยังไม่มีไฟล์', 'miss', 'fa-clock'], cancelled: ['ยกเลิก', 'can', 'fa-ban'], reserved: ['จองไว้', 'res', 'fa-user-clock'] };
    function rgKeyLabel(k) { return /^BE/.test(k) ? 'ปี พ.ศ. ' + k.slice(2) : 'ปีการศึกษา ' + k; }
    async function showRegister(force) {
      var k = reg.key;
      if (!force && k !== null && reg.data[k]) return renderRegister();
      $('rgWrap').innerHTML = '<div class="loading">กำลังโหลด...</div>';
      try {
        var d = await apiCall('certRegister', { key: k || '' });
        reg.key = d.key; reg.data[d.key] = d; reg.keys = d.keys || [];
      } catch (e) { $('rgWrap').innerHTML = '<div class="error-box">' + escapeHtml(e.message || 'โหลดทะเบียนไม่สำเร็จ') + '</div>'; return; }
      renderRegister();
    }
    function rgRows() {
      var d = reg.data[reg.key] || { rows: [] }, kind = $('rgKind').value, showC = $('rgShowCancel').checked, q = $('rgQ').value.trim().toLowerCase();
      return d.rows.filter(function (r) {
        if (kind && r.kind !== kind) return false;
        if (!showC && r.state === 'cancelled') return false;
        if (q && (r.certNo + ' ' + r.name + ' ' + r.cls + ' ' + r.activity + ' ' + r.award + ' ' + r.by).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
    }
    function rgActivity(r) { return r.activity + (r.award ? ' — ' + r.award : ''); }
    function rgRange(rows) { var ns = rows.map(function (r) { return r.certNo; }).filter(Boolean); return ns.length ? (ns.length > 1 ? ns[0] + ' – ' + ns[ns.length - 1] : ns[0]) : ''; }
    function renderRegister() {
      var sel = $('rgKey');
      sel.innerHTML = (reg.keys || []).map(function (k) { return '<option value="' + escapeHtml(k.key) + '">' + escapeHtml(rgKeyLabel(k.key)) + ' (' + k.n + ' เลข)</option>'; }).join('') || '<option value="">ยังไม่มีเลขที่</option>';
      sel.value = reg.key || '';
      var all = (reg.data[reg.key] || { rows: [] }).rows, rows = rgRows();
      var cnt = function (st) { return all.filter(function (r) { return r.state === st; }).length; };
      $('rgSum').innerHTML = all.length ? '<span>ทั้งหมด <b>' + all.length + '</b> เลข' + (rgRange(all) ? ' (' + escapeHtml(rgRange(all)) + ')' : '') + '</span><span>ใช้อยู่ <b>' + (all.length - cnt('cancelled')) + '</b></span><span>มีไฟล์แล้ว <b>' + cnt('file') + '</b></span><span>ยังไม่มีไฟล์ <b>' + cnt('nofile') + '</b></span><span>ยกเลิก <b>' + cnt('cancelled') + '</b></span><span>จองไว้ <b>' + cnt('reserved') + '</b></span>' + (rows.length !== all.length ? '<span class="rg-shown">แสดง ' + rows.length + ' รายการ</span>' : '') : '';
      ['rgPdf', 'rgXlsx', 'rgPrint'].forEach(function (id) { $(id).disabled = !rows.length; });
      if (!all.length) { $('rgWrap').innerHTML = '<div class="orders-empty"><i class="fa-solid fa-book" aria-hidden="true"></i> ยังไม่มีเกียรติบัตรภายในที่ออกเลขที่</div>'; return; }
      if (!rows.length) { $('rgWrap').innerHTML = '<div class="orders-empty">ไม่พบรายการที่ตรงกับเงื่อนไข</div>'; return; }
      $('rgWrap').innerHTML = '<table class="rg-tbl"><thead><tr><th>เลขที่</th><th>ชื่อ - นามสกุล</th><th>ชั้น/ห้อง</th><th>กิจกรรม / รางวัล</th><th>วันที่</th><th>ผู้รับ</th><th>ผู้บันทึก</th><th>สถานะ</th></tr></thead><tbody>' +
        rows.map(function (r) { var s = RG_STATE[r.state]; return '<tr class="' + (r.state === 'cancelled' ? 'off' : '') + '"><td class="no">' + escapeHtml(r.certNo) + '</td><td class="nm">' + (r.name ? escapeHtml(r.name) : '—') + '</td><td class="cl">' + escapeHtml(r.cls) + '</td><td>' + escapeHtml(rgActivity(r)) + '</td><td class="dt">' + escapeHtml(formatDateThai(r.certDate)) + '</td><td class="kd">' + escapeHtml(KIND_LABEL[r.kind] || '') + '</td><td class="kd">' + escapeHtml(r.by) + '</td><td><span class="rg-st ' + s[1] + '"><i class="fa-solid ' + s[2] + '" aria-hidden="true"></i> ' + s[0] + '</span></td></tr>'; }).join('') + '</tbody></table>';
    }
    function rgDocTitle() { return 'ทะเบียนคุมเกียรติบัตร' + (schoolName ? ' ' + schoolName : ''); }
    function rgDocSub(rows) { return rgKeyLabel(reg.key) + (rgRange(rows) ? ' · เลขที่ ' + rgRange(rows) : '') + ' · ข้อมูล ณ วันที่ ' + formatDateThai(new Date().toISOString()); }
    function rgFileBase() { return 'bnk-cert-register-' + String(reg.key || '').toLowerCase(); } // ชื่อไฟล์ภาษาอังกฤษ (แบบเดียวกับไฟล์ส่งออกหน้าสรุป — บางเครื่องตัดชื่อไทยเป็น download)
    function rgPlainState(r) { return RG_STATE[r.state][0]; }
    function rgPrintTable(rows) {
      return '<table class="rgp-tbl"><thead><tr><th style="width:13%">เลขที่</th><th style="width:17%">ชื่อ - นามสกุล</th><th style="width:7%">ชั้น/ห้อง</th><th>กิจกรรม / รางวัล</th><th style="width:9%">วันที่</th><th style="width:6%">ผู้รับ</th><th style="width:14%">ผู้บันทึก</th><th style="width:8%">สถานะ</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr' + (r.state === 'cancelled' ? ' class="off"' : '') + '><td class="c">' + escapeHtml(r.certNo) + '</td><td>' + (r.name ? escapeHtml(r.name) : '—') + '</td><td class="c">' + escapeHtml(r.cls) + '</td><td>' + escapeHtml(rgActivity(r)) + '</td><td class="c">' + escapeHtml(formatDateThai(r.certDate)) + '</td><td class="c">' + escapeHtml(KIND_LABEL[r.kind] || '') + '</td><td>' + escapeHtml(r.by) + '</td><td class="c">' + rgPlainState(r) + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    function rgExportXlsx() {
      var rows = rgRows();
      var blob = buildXlsx('ทะเบียนเกียรติบัตร', ['เลขที่', 'ชื่อ - นามสกุล', 'ชั้น/ห้อง', 'กิจกรรม', 'รางวัล / รายการ', 'วันที่', 'ผู้รับ', 'ผู้บันทึก', 'สถานะ'],
        rows.map(function (r) { return [r.certNo, r.name || '', r.cls, r.activity, r.award, formatDateThai(r.certDate), KIND_LABEL[r.kind] || '', r.by, rgPlainState(r)]; }),
        [18, 28, 10, 44, 28, 14, 10, 26, 13], rgDocTitle() + ' — ' + rgDocSub(rows));
      downloadBlob(blob, rgFileBase() + '.xlsx');
    }
    function rgPrint() {
      var rows = rgRows(), box = document.createElement('div');
      box.id = 'rgPrintArea';
      box.innerHTML = '<h2>' + escapeHtml(rgDocTitle()) + '</h2><div class="rgp-sub">' + escapeHtml(rgDocSub(rows)) + '</div>' + rgPrintTable(rows) + '<div class="rgp-by">BNKAcademicHub · พิมพ์โดย ' + escapeHtml((session && session.name) || '') + '</div>';
      document.body.appendChild(box); document.body.classList.add('rg-printing');
      var done = function () { document.body.classList.remove('rg-printing'); box.remove(); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      setTimeout(function () { window.print(); setTimeout(done, 1500); }, 100);
    }
    // PDF: แบ่งหน้า A4 แนวนอน (1123×794 px) ตามความสูงจริงของแถว → html2canvas ทีละหน้า → jsPDF (ภาพความละเอียดสูง — วางสระ/วรรณยุกต์ไทยถูกต้องเสมอ)
    async function rgExportPdf() {
      var rows = rgRows();
      await withProgress('กำลังสร้าง PDF', async function (p) {
        p.setProgress(5, 'กำลังเตรียม');
        await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        var stage = document.createElement('div'); stage.className = 'rgp-stage'; document.body.appendChild(stage);
        var pages = [], i = 0;
        try {
          while (i < rows.length || !pages.length) {
            var pg = document.createElement('div'); pg.className = 'rgp-page';
            pg.innerHTML = '<h2>' + escapeHtml(rgDocTitle()) + '</h2><div class="rgp-sub">' + escapeHtml(rgDocSub(rows)) + '</div>' + rgPrintTable([]) + '<div class="rgp-foot"><span>BNKAcademicHub · พิมพ์โดย ' + escapeHtml((session && session.name) || '') + '</span><span class="rgp-pn"></span></div>';
            stage.appendChild(pg);
            var tb = pg.querySelector('tbody'), limit = pg.querySelector('.rgp-foot').offsetTop - 8, added = 0;
            while (i < rows.length) {
              tb.insertAdjacentHTML('beforeend', rgPrintTable([rows[i]]).replace(/^[\s\S]*<tbody>|<\/tbody>[\s\S]*$/g, ''));
              var tr = tb.lastElementChild;
              if (tr.offsetTop + tr.offsetHeight + pg.querySelector('table').offsetTop > limit && added > 0) { tr.remove(); break; }
              i++; added++;
            }
            pages.push(pg);
            if (!rows.length) break;
          }
          var pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
          for (var k = 0; k < pages.length; k++) {
            pages[k].querySelector('.rgp-pn').textContent = 'หน้า ' + (k + 1) + ' / ' + pages.length;
            p.setProgress(10 + 85 * k / pages.length, 'กำลังสร้างหน้า ' + (k + 1) + ' / ' + pages.length);
            var canvas = await html2canvas(pages[k], { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true });
            if (k) pdf.addPage();
            pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210);
          }
          pdf.save(rgFileBase() + '.pdf');
        } finally { stage.remove(); }
        return true;
      }, { successLabel: 'ดาวน์โหลด PDF แล้ว' });
    }

    // ---------- รายการ ----------
    function iReceived(c) { return c.kind === 'teacher' && activeItems(c).some(function (it) { return it.userId === session.id; }); }
    function rerender() { shownN = LIST_PAGE; render(); }
    function render() {
      renderTabs(); renderPendingAlert();
      document.body.classList.toggle('cert-reg-on', scope === 'register'); $('certReg').hidden = scope !== 'register';
      if (scope === 'register') { showRegister(); return; }
      var q = $('certSearch').value.trim().toLowerCase();
      var hint = $('certYearHint');
      hint.hidden = !(q && selYear);
      if (!hint.hidden) hint.innerHTML = '<i class="fa-solid fa-circle-info"></i> ค้นหาเฉพาะปีการศึกษา ' + escapeHtml(selYear) + ' — <button type="button" id="certSearchAllYears">ค้นหาทุกปีการศึกษา</button>';
      var ftag = $('certTag').value, fa = $('certActivity').value, fy = $('certYear').value, fsem = $('certSem').value, fm = $('certMine').value;
      var list = certs.filter(function (c) {
        if (c.scope !== scope) return false;
        if (fm === 'cancelled' ? c.status !== 'cancelled' : c.status === 'cancelled') return false;
        if (kindFilter && c.kind !== kindFilter) return false;
        if (fa && c.activity !== fa) return false;
        if (ftag && (c.tags || []).indexOf(ftag) === -1) return false;
        if (fy && c.academicYear !== fy) return false;
        if (fsem && c.semester !== fsem) return false;
        if (fm === 'mine' && !c.isOwner) return false;
        if (fm === 'recv' && !iReceived(c)) return false;
        if (fm === 'pending' && !missingCount(c) && !activeItems(c).some(function (it) { return it.unnamed; })) return false;
        if (q && (c.activity + ' ' + itemsText(c) + ' ' + KIND_LABEL[c.kind] + ' ' + (c.agency || '') + ' ' + (c.tags || []).join(' ')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var root = $('certRoot');
      var inScope = certs.filter(function (c) { return c.scope === scope && c.status !== 'cancelled'; }).length;
      fltBar.update(list.length, '· ' + list.reduce(function (s, c) { return s + (c.status === 'cancelled' ? (c.items || []).length : activeItems(c).length); }, 0).toLocaleString('th-TH') + ' ใบ');
      if (!inScope && fm !== 'cancelled') { root.innerHTML = '<div class="orders-empty"><i class="fa-solid fa-award" aria-hidden="true"></i> ยังไม่มีเกียรติบัตร' + (scope === 'internal' ? 'ภายใน' : 'ภายนอก') + 'โรงเรียน</div>'; return; }
      if (!list.length) { root.innerHTML = '<div class="orders-empty">ไม่พบเกียรติบัตรที่ตรงกับเงื่อนไข</div>'; return; }
      root.innerHTML = '<ul class="ordc-list">' + list.slice(0, shownN).map(rowHtml).join('') + '</ul>' + listMoreHtml(shownN, list.length);
    }
    function dateTile(iso) {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
      if (!m) return '<div class="ordc-date"><span class="m">—</span><span class="d">?</span><span class="y"></span></div>';
      return '<div class="ordc-date" aria-hidden="true"><span class="m">' + TH_MONTH_ABBR[Number(m[2]) - 1] + '</span><span class="d">' + Number(m[3]) + '</span><span class="y">' + (Number(m[1]) + 543) + '</span></div>';
    }
    function fileIcon(f) { return fileTypeIconHtml(f.name, f.mimeType, 'xs'); } // 1.85.3
    function noRange(its) {
      var nos = its.map(function (it) { return it.certNo; }).filter(Boolean);
      if (!nos.length) return '';
      return nos.length === 1 ? nos[0] : nos[0] + ' – ' + (nos[nos.length - 1].split(/[\/\s]/).pop());
    }
    function recvChip(c, its) {
      if (!its.length) return '';
      var named = its.filter(function (it) { return !it.unnamed; });
      if (named.length < its.length) return '<span class="ordc-chip cert-recv">' + escapeHtml(KIND_LABEL[c.kind] + ' ' + its.length + ' ' + kUnit(c.kind)) + '</span>';
      if (c.kind === 'school') return '<span class="ordc-chip cert-recv">' + escapeHtml(its[0].name) + '</span>';
      var txt = its.length <= 2 ? its.map(function (it) { return it.name + (it.cls ? ' (' + it.cls + ')' : ''); }).join(', ') : KIND_LABEL[c.kind] + ' ' + its.length + ' ' + kUnit(c.kind);
      return '<span class="ordc-chip cert-recv" title="' + escapeHtml(its.map(function (it) { return it.name; }).join(', ')) + '">' + escapeHtml(txt) + '</span>';
    }
    function previewItems(c, startId) {
      var fs = activeItems(c).filter(function (it) { return it.file; });
      if (!fs.length) return;
      var start = Math.max(0, fs.findIndex(function (it) { return it.id === startId; }));
      function show(i) {
        var it = fs[i], f = it.file;
        openFilePreview(f.previewUrl || drivePreviewUrl(f.fileUrl), c.activity + ' — ' + it.name + (it.certNo ? ' (' + it.certNo + ')' : ''), f.fileUrl, undefined,
          fs.length > 1 ? { index: i, total: fs.length, go: show } : null, fileKindOf(f.name, f.mimeType));
      }
      show(start);
    }
    function dlLink(f, cls, label, name) {
      var u = driveDownloadUrl(f.fileUrl) || f.fileUrl;
      return '<a class="' + cls + '" href="' + escapeHtml(u) + '" target="_blank" rel="noopener" download title="ดาวน์โหลด" aria-label="ดาวน์โหลด ' + escapeHtml(name || f.name) + '">' + label + '</a>';
    }
    function itemsTableHtml(c) {
      var cancelled = c.status === 'cancelled', internal = c.scope === 'internal';
      return groupsOf(c, true).map(function (g, gi) {
        var multi = groupsOf(c, true).length > 1;
        var chips = (g.award ? ' <span class="ordc-chip cert-award"><i class="fa-solid fa-medal"></i> ' + escapeHtml(g.award) + '</span>' : '') + (g.place ? ' <span class="ordc-chip cert-place"><i class="fa-solid fa-trophy"></i> ' + escapeHtml(g.place) + '</span>' : '') + (g.items[0] && g.items[0].awardLevel ? ' <span class="ordc-chip cert-level"><i class="fa-solid fa-layer-group"></i> ' + escapeHtml(g.items[0].awardLevel) + '</span>' : '');
        // 1.62: ชุดเดียวไม่มีรายการแข่งขัน = แสดงเฉพาะชิปรางวัล/ระดับ (ไม่มีเลขลำดับ)
        var head = (g.competition || multi) ? '<div class="cert-dgrp-h"><span class="cert-grp-num">' + (gi + 1) + '</span>' + escapeHtml(g.competition || 'ไม่ระบุรายการ') + chips + '</div>'
          : (chips ? '<div class="cert-dgrp-h">' + chips + '</div>' : '');
        return head + '<table class="sub-files cert-items"><tbody>' + g.items.map(function (it) {
          var off = it.status !== 'active';
          var act;
          if (off || cancelled) act = '<span class="hint">ยกเลิกแล้ว</span>' + (it.canPurge && !cancelled ? ' <button type="button" class="btn btn-danger btn-sm cert-it-purge" data-it-purge="' + escapeHtml(c.id) + '" data-it="' + escapeHtml(it.id) + '" title="ผู้ดูแลระบบ: ลบเลขท้ายสุดที่ยกเลิกแล้วออกถาวร — เลขถัดไปย้อนกลับ"><i class="fa-solid fa-trash-can"></i> ลบถาวร</button>' : ''); // 1.87.1
          else if (it.file) act = '<button type="button" class="icon-btn" data-it-view="' + escapeHtml(c.id) + '" data-it="' + escapeHtml(it.id) + '" title="พรีวิว" aria-label="พรีวิว ' + escapeHtml(it.name) + '"><i class="fa-solid fa-eye"></i></button>' +
            dlLink(it.file, 'icon-btn', '<i class="fa-solid fa-download"></i>', it.name) +
            (c.canManage && it.hasPrev ? '<button type="button" class="icon-btn" data-it-revert="' + escapeHtml(c.id) + '" data-it="' + escapeHtml(it.id) + '" title="ย้อนกลับเป็นไฟล์เดิม (ก่อนใส่ QR)" aria-label="ย้อนกลับไฟล์เดิมของ ' + escapeHtml(it.name) + '"><i class="fa-solid fa-rotate-left"></i></button>' : '') +
            (c.canManage ? '<button type="button" class="icon-btn" data-it-up="' + escapeHtml(c.id) + '" data-it="' + escapeHtml(it.id) + '" title="เปลี่ยนไฟล์" aria-label="เปลี่ยนไฟล์ของ ' + escapeHtml(it.name) + '"><i class="fa-solid fa-arrow-right-arrow-left"></i></button>' : '');
          else act = c.canManage ? '<button type="button" class="btn btn-primary btn-sm" data-it-up="' + escapeHtml(c.id) + '" data-it="' + escapeHtml(it.id) + '"><i class="fa-solid fa-upload"></i> อัปไฟล์</button>' : '<span class="hint">ยังไม่มีไฟล์</span>';
          return '<tr class="' + (off || cancelled ? 'off' : (!it.file ? 'miss' : '')) + '">' +
            (internal ? '<td class="cert-no-cell">' + (it.certNo ? '<span class="cert-no">' + escapeHtml(it.certNo) + '</span>' : '') + '</td>' : '') +
            '<td class="cert-nm">' + (it.unnamed ? '<span class="cert-blank-tag"><i class="fa-solid fa-user-clock"></i> ยังไม่ระบุชื่อ</span>' + (c.canManage && !off && !cancelled ? ' <button type="button" class="btn btn-secondary btn-sm" data-edit="' + escapeHtml(c.id) + '"><i class="fa-solid fa-user-pen"></i> ใส่ชื่อ</button>' : '') : '<span class="cert-it-name">' + escapeHtml(it.name) + '</span>') + (it.role ? ' <span class="cert-role-tag">' + escapeHtml(it.role) + '</span>' : '') + (it.cls ? ' <span class="hint">' + escapeHtml(it.cls) + '</span>' : '') + (it.file && !off ? ' <span class="cert-it-file">' + fileIcon(it.file) + '</span>' : '') + '</td>' +
            '<td class="a">' + act + '</td></tr>';
        }).join('') + '</tbody></table>';
      }).join('');
    }
    // 2.45.0: สร้างไฟล์เกียรติบัตรจากเทมเพลต (ภายใน) — เลือกเทมเพลต · JPG/PDF · QR ตรวจสอบ · ข้ามคนที่มีไฟล์แล้ว
    var TPLSEL = null;
    async function tplGen(c) {
      if (!window.CertTpl) { showToast('โหลดตัวสร้างเทมเพลตไม่สำเร็จ', true); return; }
      var its = activeItems(c).filter(function (x) { return !x.unnamed; }), have = its.filter(function (x) { return x.file; }).length;
      var ss = {}; try { ss = await getSiteSettings(); } catch (e) { ss = {}; }
      var sg = {}; try { sg = JSON.parse(localStorage.getItem('bnkah_ctpl_sign') || '{}') || {}; } catch (e) { sg = {}; }
      if (c.tplId && (!TPLSEL || TPLSEL.id !== c.tplId)) { try { var L0 = await CertTpl.list(); TPLSEL = (L0.items || []).concat(CertTpl.PRESETS).filter(function (x) { return x.id === c.tplId; })[0] || TPLSEL; } catch (e) { /* ใช้ตัวเดิม */ } } // 2.45.1: เทมเพลตของชุด
      if (!TPLSEL) TPLSEL = CertTpl.PRESETS[0];
      var m = document.createElement('div'); m.className = 'modal-backdrop';
      m.innerHTML = '<div class="modal-box" style="text-align:left;max-width:720px;max-height:92vh;overflow-y:auto"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3><i class="fa-solid fa-swatchbook"></i> สร้างไฟล์เกียรติบัตร — ' + escapeHtml(c.activity) + ' · ' + its.length + ' ใบ</h3>' +
        '<div class="ev-tplrow" style="display:flex;gap:10px;align-items:center;border:1px dashed var(--border);border-radius:10px;padding:8px 12px"><span id="tgName" style="flex:1"><b>' + escapeHtml(TPLSEL.name) + '</b></span><button type="button" class="btn btn-ghost btn-sm" data-tp><i class="fa-solid fa-swatchbook"></i> เลือก / สร้างเทมเพลต</button></div>' +
        '<div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px"><label>ผู้ลงนาม<input type="text" id="tgSign" maxlength="120" value="' + escapeHtml(sg.n || '') + '"></label><label>ตำแหน่ง<input type="text" id="tgRole" maxlength="160" value="' + escapeHtml(sg.r || '') + '"></label></div>' +
        '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:10px"><label><input type="radio" name="tgF" value="jpg" checked> JPG (ไฟล์เล็ก)</label><label><input type="radio" name="tgF" value="pdf"> PDF (คมกว่า)</label><label><input type="checkbox" id="tgQr" checked> ใส่ QR ตรวจสอบ</label>' + (have ? '<label><input type="checkbox" id="tgSkip" checked> ข้ามคนที่มีไฟล์แล้ว (' + have + ' คน)</label>' : '') + '</div>' +
        '<div id="tgPrev" style="margin-top:10px"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-pv><i class="fa-solid fa-eye"></i> ดูตัวอย่าง</button><span style="flex:1"></span><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-go><i class="fa-solid fa-wand-magic-sparkles"></i> สร้างและอัปเข้าคลัง</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
      function grpOfItem(it) { var g = groupsOf(c, false).filter(function (x) { return x.items.indexOf(it) >= 0; })[0] || {}; return g; }
      function dataOf(it) { var g = grpOfItem(it); return { name: it.name, cls: it.cls || '', award: it.award || g.award || '', place: it.place || g.place || '', comp: it.competition || g.competition || '', act: c.activity, date: c.certDate, role: it.role || '', agency: c.agency || '', level: it.awardLevel || '', school: ss.schoolName || '', signName: m.querySelector('#tgSign').value.trim(), signRole: m.querySelector('#tgRole').value.trim() }; }
      m.addEventListener('click', async function (ev) {
        var t = ev.target;
        if (t.closest('[data-x]') || t === m) return close();
        if (t.closest('[data-tp]')) { var tp = await CertTpl.pick(); if (tp) { TPLSEL = tp; if (tp.id !== c.tplId) apiCall('certSetTpl', { certId: c.id, tplId: tp.id }).then(function () { c.tplId = tp.id; }).catch(function () { /* ข้าม */ }); m.querySelector('#tgName').innerHTML = '<b>' + escapeHtml(tp.name) + '</b>'; m.querySelector('#tgPrev').innerHTML = ''; } return; }
        if (t.closest('[data-pv]')) { var box = m.querySelector('#tgPrev'); box.innerHTML = '<div class="loading">กำลังวาด...</div>'; try { var A = await CertTpl.assets(TPLSEL), cv = await CertTpl.render(TPLSEL, A, Object.assign(dataOf(its[0]), { no: its[0].certNo || '', qr: m.querySelector('#tgQr').checked ? location.origin + '/verify.html?t=preview' : '' }), { scale: 0.5 }); cv.style.width = '100%'; cv.style.height = 'auto'; box.innerHTML = ''; box.appendChild(cv); } catch (e) { box.innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; } return; }
        if (!t.closest('[data-go]')) return;
        var skip = m.querySelector('#tgSkip') && m.querySelector('#tgSkip').checked, list = its.filter(function (x) { return !(skip && x.file); });
        if (!list.length) { showToast('ทุกคนมีไฟล์แล้ว', true); return; }
        try { localStorage.setItem('bnkah_ctpl_sign', JSON.stringify({ n: m.querySelector('#tgSign').value.trim(), r: m.querySelector('#tgRole').value.trim() })); } catch (e) { /* ข้าม */ }
        var fmt = m.querySelector('input[name="tgF"]:checked').value, qr = m.querySelector('#tgQr').checked, rows = list.map(function (x) { return { itemId: x.id, certNo: x.certNo, data: dataOf(x) }; }), tpl = TPLSEL;
        if (!(await askConfirm('สร้างไฟล์เกียรติบัตร <b>' + list.length + ' ใบ</b>' + (have && !skip ? ' (แทนไฟล์เดิม)' : '') + '?', 'สร้างไฟล์'))) return;
        close();
        var r = await withProgress('กำลังสร้างเกียรติบัตร', function (pr) { return CertTpl.generate({ certId: c.id, tpl: tpl, fmt: fmt, qr: qr, pr: pr, rows: rows, from: 3, to: 98 }); }, { successLabel: 'สร้างไฟล์แล้ว', upload: true });
        if (r.ok && r.data.fails.length) showToast('ไม่สำเร็จ ' + r.data.fails.length + ' ใบ: ' + r.data.fails[0], true);
        load();
      });
    }
    // 2.48.9: แท็ก — ชื่อเดียวกันได้สีเดียวกันทุกที่ (CTAG จาก ctag.js)
    var TAG_PRESET = [['บทบาท', ['ครูผู้ฝึกสอน', 'กรรมการตัดสิน', 'ผู้ควบคุม', 'ผู้เข้าร่วม']], ['ระดับ', ['ระดับโรงเรียน', 'เขตพื้นที่', 'จังหวัด', 'ภาค', 'ประเทศ']]];
    function ctagsHtml(tags) { return window.CTAG ? CTAG.html(tags) : ''; }
    function cleanTag(t) { return String(t || '').replace(/[,|#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24); }
    function addTag(t) { t = cleanTag(t); if (!t || fTags.indexOf(t) !== -1) return; if (fTags.length >= 5) { showToast('ใส่แท็กได้ไม่เกิน 5 แท็ก', true); return; } fTags.push(t); paintTags(); }
    function addTagFromInput() { var i = $('certTagIn'); if (i && i.value.trim()) { addTag(i.value); i.value = ''; } }
    function paintTags() {
      $('certTagChips').innerHTML = fTags.map(function (t, i) { return '<span class="ctag ' + CTAG.cls(t) + '">' + escapeHtml(t) + '<button type="button" class="ctag-x" data-tag-del="' + i + '" aria-label="เอาแท็ก ' + escapeHtml(t) + ' ออก"><i class="fa-solid fa-xmark"></i></button></span>'; }).join('');
      $('certTagIn').hidden = fTags.length >= 5;
      var used = tagSug.map(function (x) { return x.name; }), pre = [];
      TAG_PRESET.forEach(function (g) { pre = pre.concat(g[1]); });
      var rows = TAG_PRESET.map(function (g) { return [g[0], g[1]]; });
      var mine = used.filter(function (t) { return pre.indexOf(t) === -1; }).slice(0, 12);
      if (mine.length) rows.push(['ใช้ในโรงเรียน', mine]);
      $('certTagSug').innerHTML = rows.map(function (r) {
        var ts = r[1].filter(function (t) { return fTags.indexOf(t) === -1; });
        return ts.length ? '<div class="ctag-sr"><span class="ctag-sl">' + escapeHtml(r[0]) + '</span>' + ts.map(function (t) { return '<button type="button" class="ctag ctag-add ' + CTAG.cls(t) + '" data-tag-add="' + escapeHtml(t) + '"><i class="fa-solid fa-plus"></i> ' + escapeHtml(t) + '</button>'; }).join('') + '</div>' : '';
      }).join('');
    }
    function rowHtml(c) {
      var open = !!expanded[c.id], its = activeItems(c), cancelled = c.status === 'cancelled';
      var nameless = cancelled ? 0 : its.filter(function (it) { return it.unnamed; }).length;
      var gs = groupsOf(c, cancelled), miss = missingCount(c), files = its.filter(function (it) { return it.file; });
      var shown = cancelled ? (c.items || []) : its;
      var oneAward = gs.length && gs.every(function (g) { return g.award === gs[0].award; }) ? gs[0].award : '';
      var titleComp = gs.length === 1 && gs[0].competition ? gs[0].competition : '';
      var rows = [
        [c.certType === 'award' ? 'ชื่อผลงาน/รางวัล' : 'ชื่อกิจกรรม/โครงการ/หลักสูตร', escapeHtml(c.activity)],
        ['ประเภทเกียรติบัตร', escapeHtml(TYPE_LABEL[c.certType] || TYPE_LABEL.training) + ' · ' + (c.scope === 'internal' ? 'ภายในโรงเรียน' : 'ภายนอกโรงเรียน')],
        ['ผู้รับเกียรติบัตร', escapeHtml(KIND_LABEL[c.kind])],
        ['หน่วยงาน', c.agency ? escapeHtml(c.agency) : '—'],
        ['รูปแบบการเข้าร่วม', c.attendMode ? escapeHtml(MODE_LABEL[c.attendMode] || c.attendMode) : '—'],
        ['วันที่ตามเกียรติบัตร', escapeHtml(formatDateThai(c.certDate))],
        ['ภาคเรียน / ปีการศึกษา', escapeHtml(semText(c.semester) + ' ปีการศึกษา ' + c.academicYear)],
        ['เพิ่มโดย', c.createdByName ? escapeHtml(c.createdByName) : '—']
      ];
      if (c.scope === 'internal' && (c.department || c.subjectGroup || (c.responsible || []).length)) rows.splice(4, 0, // 2.06.0
        ['กลุ่มบริหารงาน', c.department ? escapeHtml(groupLabel(c.department)) : '—'],
        ['กลุ่มสาระการเรียนรู้', c.subjectGroup ? escapeHtml(c.subjectGroup) : '—'],
        ['ผู้รับผิดชอบ', (c.responsible || []).length ? c.responsible.map(function (x) { return escapeHtml(x.name); }).join(', ') : '—']);
      var canShare = (c.kind === 'student' || c.kind === 'room') && !cancelled;
      return '<li class="ordc-item orders-row cert-row' + (open ? ' open' : '') + (miss ? ' pending' : '') + (cancelled ? ' cancelled' : '') + '" data-id="' + escapeHtml(c.id) + '">' +
        '<div class="ordc-main" data-expand="' + escapeHtml(c.id) + '" role="button" tabindex="0" aria-expanded="' + open + '">' +
          dateTile(c.certDate) +
          '<div class="ordc-body">' +
            '<div class="ordc-title" title="' + escapeHtml(c.activity + (titleComp ? ' · ' + titleComp : '')) + '">' + escapeHtml(c.activity) + (titleComp ? ' <span class="cert-comp">· ' + escapeHtml(titleComp) + '</span>' : '') + '</div>' +
            '<div class="ordc-chips">' + ctagsHtml(c.tags) + termTagsHtml(c.semester, c.academicYear) +
              '<span class="ordc-chip cert-type ' + (c.certType || 'training') + '"><i class="fa-solid ' + (c.certType === 'award' ? 'fa-trophy' : 'fa-chalkboard') + '"></i> ' + (c.certType === 'award' ? 'ผลงาน/รางวัล' : 'อบรม/พัฒนาตนเอง') + '</span>' +
              '<span class="ordc-chip cert-kind ' + c.kind + '"><i class="fa-solid ' + KIND_ICON[c.kind] + '"></i> ' + KIND_LABEL[c.kind] + '</span>' +
              (c.scope === 'internal' && noRange(shown) ? '<span class="ordc-chip cert-nochip"><i class="fa-solid fa-hashtag"></i> ' + escapeHtml(noRange(shown)) + '</span>' : '') +
              (gs.length > 1 ? '<span class="ordc-chip cnt"><i class="fa-solid fa-list-ol"></i> ' + gs.length + ' รายการ</span>' : '') +
              (oneAward ? '<span class="ordc-chip cert-award"><i class="fa-solid fa-trophy"></i> ' + escapeHtml(oneAward) + '</span>' : '') +
              recvChip(c, shown) +
              (nameless ? '<span class="ordc-chip cert-noname"><i class="fa-solid fa-user-clock"></i> รอใส่ชื่อ ' + nameless + '</span>' : '') +
              (miss ? '<span class="ordc-chip cert-miss"><i class="fa-solid fa-clock"></i> ยังไม่อัปไฟล์ ' + miss + '/' + its.length + '</span>' : '') +
              (cancelled ? '<span class="ordc-chip cert-cancel"><i class="fa-solid fa-ban"></i> ยกเลิกแล้ว</span>' : '') +
              (c.isOwner ? '<span class="ordc-chip own">ของฉัน</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="ordc-btns orders-actions">' +
            (nameless && c.canManage ? '<button type="button" class="btn btn-secondary btn-sm cert-up-btn" data-edit="' + escapeHtml(c.id) + '"><i class="fa-solid fa-user-pen"></i> ใส่ชื่อ</button>' : '') +
            (miss && c.canManage ? '<button type="button" class="btn btn-primary btn-sm cert-up-btn" data-expand-up="' + escapeHtml(c.id) + '"><i class="fa-solid fa-upload"></i> อัปไฟล์</button>' : '') +
            (files.length ? '<button type="button" class="icon-btn ord-ic" data-preview="' + escapeHtml(c.id) + '" title="' + (files.length > 1 ? 'พรีวิวทีละไฟล์' : 'พรีวิว') + '" aria-label="พรีวิว ' + escapeHtml(c.activity) + '"><i class="fa-solid fa-eye"></i></button>' : '') +
            (files.length === 1 ? dlLink(files[0].file, 'icon-btn ord-ic ord-dl', '<i class="fa-solid fa-download"></i>', files[0].name) : '') +
          '</div>' +
          '<i class="fa-solid fa-chevron-down ordc-chev" aria-hidden="true"></i>' +
        '</div>' +
        (open ? '<div class="ordc-detail"><table>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
          itemsTableHtml(c) +
          ((canShare || c.canManage || c.canPurge || c.canRestore || coachBtnOk(c)) ? '<div class="ordc-acts">' +
            (c.canRestore ? '<button type="button" class="btn btn-success btn-sm" data-restore="' + escapeHtml(c.id) + '"><i class="fa-solid fa-rotate-left"></i> นำกลับมาใช้ทั้งชุด</button>' : '') + // 1.87.1
            (c.canPurge ? '<button type="button" class="btn btn-danger btn-sm" data-purge="' + escapeHtml(c.id) + '"><i class="fa-solid fa-trash-can"></i> ลบถาวร (คืนเลขที่)</button>' : '') + // 1.86.2
            (coachBtnOk(c) ? '<button type="button" class="btn btn-secondary btn-sm" data-coach="' + escapeHtml(c.id) + '"><i class="fa-solid fa-link"></i> จับคู่ผลงานนักเรียน</button>' : '') + // 2.44.2
            (c.canManage && !cancelled && c.scope === 'internal' && its.length ? '<button type="button" class="btn btn-secondary btn-sm" data-tplgen="' + escapeHtml(c.id) + '"><i class="fa-solid fa-swatchbook"></i> สร้างไฟล์จากเทมเพลต</button>' : '') + // 2.45.0
            (c.canManage && !cancelled && files.length ? '<button type="button" class="btn btn-secondary btn-sm" data-qrstamp="' + escapeHtml(c.id) + '"><i class="fa-solid fa-qrcode"></i> ใส่ QR ลงไฟล์ที่อัปแล้ว</button>' : '') +
            (canShare ? '<button type="button" class="btn btn-secondary btn-sm" data-share="' + escapeHtml(c.id) + '"><i class="fa-solid fa-share-nodes"></i> แชร์ลิงก์กิจกรรม</button>' : '') +
            (c.canManage ? '<button type="button" class="btn btn-ghost btn-sm" data-edit="' + escapeHtml(c.id) + '"><i class="fa-solid fa-pen"></i> แก้ไข / เพิ่มคน</button><button type="button" class="btn btn-danger btn-sm" data-del="' + escapeHtml(c.id) + '"><i class="fa-solid fa-trash"></i> ' + (c.scope === 'internal' ? 'ยกเลิกเกียรติบัตรชุดนี้' : 'ลบเกียรติบัตร') + '</button>' : '') +
          '</div>' : '') +
        '</div>' : '') +
      '</li>';
    }

    // 1.63: โหลดทีละปีการศึกษา (ค่าเริ่มต้น = ปีปัจจุบัน) · เลือก "ทุกปีการศึกษา" จึงโหลดทั้งหมด · ปีที่โหลดแล้วจำไว้ (certCache)
    var certCache = makeYearCache(function (y) { return apiCall('certList', { year: y }); });
    async function load() { certCache.clear(); reg.data = {}; await loadYear(selYear, true); } // 1.87: ทะเบียนโหลดใหม่ด้วย
    // 1.68: จำรายการล่าสุดของแต่ละปีไว้ในแท็บเบราว์เซอร์นี้ (sessionStorage — ปิดเบราว์เซอร์แล้วหาย) เปิดหน้าครั้งถัดไปแสดงทันที แล้วค่อยอัปเดตเป็นข้อมูลล่าสุด
    function certSnapKey(y) { return 'bnkah_certs_snap_' + ((session && (session.id || session.username)) || '') + '_' + y; }
    function readCertSnap(y) { try { var v = sessionStorage.getItem(certSnapKey(y)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
    function writeCertSnap(y, res) { try { var t = JSON.stringify(res); if (t.length < 1500000) sessionStorage.setItem(certSnapKey(y), t); } catch (e) { /* เต็ม/ปิดไว้ — ไม่เป็นไร */ } }
    function applyCertRes(res) {
      certs = res.certs || []; tagSug = res.tagSug || []; activities = res.activities || []; agencies = res.agencies || []; levels = res.levels || []; people = res.people || []; me = res.me;
      allYears = res.years || []; pendingMine = res.pendingMine || [];
      canAdd = !!res.canAdd; canMerge = !!res.canMergeActivities; schoolName = res.schoolName || ''; certDepts = res.departments || []; certSubjs = res.subjectGroups || []; myDept = res.myDepartment || ''; summerOn = res.summerEnabled !== false;
      if (res.numbering) numbering = res.numbering;
      $('certAddIntBtn').hidden = !canAdd; $('certAddExtBtn').hidden = !canAdd;
      $('certMergeBtn').hidden = !canMerge || !(activities.length || agencies.length || levels.length);
      $('certSubtitle').textContent = 'เกียรติบัตรของครู นักเรียน และโรงเรียน' + (canAdd ? '' : ' (ดูได้อย่างเดียว)');
      $('certSubtitle').title = canAdd ? 'ครูและเจ้าหน้าที่เพิ่มได้ · แก้ไข/ลบได้เฉพาะผู้เพิ่มและเจ้าหน้าที่' : '';
      fillFilters();
      rerender();
    }
    async function loadYear(y, force) {
      if (!curTerm) { try { curTerm = await currentAcademicTerm(); } catch (e) { curTerm = { year: '' }; } }
      if (y === null || y === undefined) y = String(curTerm.year || '');
      selYear = y;
      var snap = null;
      if (!certCache.has(y)) {
        snap = force ? null : readCertSnap(y);
        if (snap) applyCertRes(snap); else softLoad($('certRoot'), yearLoadingHtml(y));
      }
      var res;
      try {
        res = await certCache.get(y);
        if (selYear !== y) return; // เปลี่ยนปีอีกครั้งระหว่างรอ
        writeCertSnap(y, res);
      } catch (err) {
        if (!snap) $('certRoot').innerHTML = '<div class="error-box">' + escapeHtml(err.message || 'โหลดข้อมูลไม่สำเร็จ') + '</div>';
        return;
      }
      applyCertRes(res);
    }

    // ================= ป็อปอัป เพิ่ม/แก้ไข =================
    // groups = [{competition, award, people:[{id, name, cls, userId, certNo, file (ไฟล์เดิม), newFile (File ที่เลือกใหม่)}]}]
    var mType = 'training', mMode = 'onsite', hasComp = false, mScope = 'internal', mKind = 'student', editing = null, groups = [], simDecision = null, tried = false, pickTarget = null, pasteOpen = -1;
    function newPerson() {
      if (mKind === 'teacher') return { userId: '', name: '', cls: '' };
      if (mKind === 'school') return { name: schoolName || 'โรงเรียน', cls: '' };
      return { name: '', cls: '' };
    }
    function setKind(k) {
      mKind = k;
      Array.prototype.forEach.call(document.querySelectorAll('#certFKind button'), function (b) { var on = b.getAttribute('data-kind') === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.disabled = !!editing && !on; });
      if (!editing) {
        groups = [{ competition: '', award: '', people: [newPerson()] }];
        if (k === 'teacher' && me) { groups[0].people[0].userId = me.id; groups[0].people[0]._auto = true; } // 2.44.1: แถวตั้งต้น (ตัวเอง) — นำเข้า Excel แทนที่ได้
      }
      roomOpen = !editing && k === 'room' ? 0 : -1;
      renderGroups();
    }
    function personOptions(sel, typed) {
      var opts = people.slice();
      // 2.05.2: เกียรติบัตรภายใน — ไม่มีชื่อในระบบ (ครูย้ายเข้า/ออก) พิมพ์ชื่อเองได้
      var tOpt = mScope === 'internal' ? '<option value="__typed"' + (typed ? ' selected' : '') + '>✏️ ไม่มีในรายชื่อ — พิมพ์ชื่อเอง</option>' : '';
      if (typed) return '<option value="">— เลือกครู —</option>' + tOpt + opts.map(function (p) { return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name + (me && p.id === me.id ? ' (ฉัน)' : '')) + '</option>'; }).join('');
      if (sel && !opts.some(function (p) { return p.id === sel; })) opts.unshift({ id: sel, name: 'บัญชีที่ถูกระงับ/ลบ' });
      return '<option value="">— เลือกครู —</option>' + tOpt + opts.map(function (p) { return '<option value="' + escapeHtml(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + escapeHtml(p.name + (me && p.id === me.id ? ' (ฉัน)' : '')) + '</option>'; }).join('');
    }
    function previewNumbers() {
      // เลขที่ตัวอย่างของคนใหม่ (ภายใน) — เลขจริงออกตอนบันทึก
      // 1.67: รันเลขตามปีการศึกษา หรือปี พ.ศ. ของวันที่ในเกียรติบัตร (ยังไม่เลือกวันที่ = ปีปัจจุบัน) · แก้ไขชุดเดิม = ตัวนับเดิมของชุด
      var out = {}, year = $('certFYear').value.trim();
      if (mScope !== 'internal' || !/^\d{4}$/.test(year)) return out;
      var dm = /^(\d{4})-/.exec($('certFDate').value || ''), be = String((dm ? Number(dm[1]) : new Date().getFullYear()) + 543);
      var key = (editing && editing.noKey) || (numbering.yearMode === 'be' ? 'BE' + be : year);
      var next = Number((numbering.counters || {})[key]) || 1;
      groups.forEach(function (g, gi) { g.people.forEach(function (p, pi) { if (personFilled(p) && !p.certNo) out[gi + ':' + pi] = formatCertNo(numbering.format, numbering.digits, year, next++, $('certFSem').value, be); }); });
      return out;
    }
    function personFilled(p) { if (p.cancelled) return false; if (p.blank) return mScope === 'internal'; return mKind === 'teacher' ? (!!p.userId || (!!p.typed && mScope === 'internal' && !!String(p.name || '').trim())) : mKind === 'school' ? true : !!String(p.name || '').trim(); }
    // ---- 1.64: วางรายชื่อครูจาก Excel -> จับคู่กับบัญชีในระบบ (ไม่สนคำนำหน้า/ช่องว่าง/จุด) ----
    var pasteMatch = null; // [{raw, userId, status: ok|q|no|set}]
    var NAME_PREFIX = /^(ว่าที่\s*(ร\.?\s*ต\.?|ร้อยตรี)(\s*หญิง)?|นางสาว|น\.\s*ส\.|นาง|นาย|ครู|ดร\.|ผศ\.|รศ\.|ศ\.|mr\.?|mrs\.?|ms\.?|miss)\s*/i;
    function personKey(n) {
      var x = String(n || '').trim(), prev;
      do { prev = x; x = x.replace(NAME_PREFIX, ''); } while (x !== prev);
      return x.toLowerCase().replace(/[\s.]+/g, '');
    }
    function matchTeacher(raw) {
      var k = personKey(raw);
      var exact = people.filter(function (p) { return personKey(p.name) === k; });
      if (exact.length === 1) return { raw: raw, userId: exact[0].id, status: 'ok' };
      var best = null, bestScore = 0;
      people.forEach(function (p) {
        var pk = personKey(p.name); if (!pk || !k) return;
        var sc = 1 - editDistance(k, pk) / Math.max(k.length, pk.length);
        if ((pk.indexOf(k) !== -1 || k.indexOf(pk) !== -1) && Math.min(k.length, pk.length) >= 4) sc = Math.max(sc, 0.8);
        if (sc > bestScore) { bestScore = sc; best = p; }
      });
      if (best && bestScore >= 0.72) return { raw: raw, userId: best.id, status: 'q' };
      return { raw: raw, userId: '', status: 'no' };
    }
    function pasteMatchHtml(gi, internal) {
      var nOk = 0, nQ = 0, nNo = 0;
      var rows = pasteMatch.map(function (m, i) {
        if (m.status === 'ok') nOk++; else if (m.status === 'q') nQ++; else if (!m.userId) nNo++;
        var badge = m.status === 'ok' ? '<span class="cm-st ok"><i class="fa-solid fa-circle-check"></i> ตรงกัน</span>' : m.status === 'q' ? '<span class="cm-st q"><i class="fa-solid fa-circle-question"></i> ใกล้เคียง</span>' : m.userId ? '<span class="cm-st ok"><i class="fa-solid fa-user-check"></i> เลือกแล้ว</span>' : '<span class="cm-st no"><i class="fa-solid fa-circle-xmark"></i> ไม่พบ</span>';
        var opts = '<option value="">' + (internal ? '— เว้นว่างไว้ก่อน (จองเลข) —' : '— ไม่เพิ่มคนนี้ —') + '</option>' + (internal ? '<option value="__typed"' + (m.typed ? ' selected' : '') + '>✏️ ใช้ชื่อตามที่วาง (ไม่มีในระบบ)</option>' : '') + people.map(function (p) { return '<option value="' + escapeHtml(p.id) + '"' + (p.id === m.userId ? ' selected' : '') + '>' + escapeHtml(p.name) + '</option>'; }).join('');
        return '<div class="cm-row"><span class="cm-raw">' + escapeHtml(m.raw) + '</span><i class="fa-solid fa-arrow-right cm-ar"></i>' + badge + '<select data-match-sel="' + i + '" aria-label="บัญชีของ ' + escapeHtml(m.raw) + '">' + opts + '</select></div>';
      }).join('');
      return '<div class="cert-paste cert-match"><div class="cm-sum">ตรงกัน ' + nOk + ' · ใกล้เคียง ' + nQ + ' (ตรวจก่อน) · ไม่พบ ' + nNo + (internal ? ' — คนที่ไม่พบเลือกเองได้ หรือเว้นว่างไว้ (จองเลขไว้ก่อน)' : ' — คนที่ไม่พบเลือกเองได้ ไม่เลือก = ไม่เพิ่ม') + '</div>' + rows +
        '<div><button type="button" class="btn btn-primary btn-sm" data-match-ok="' + gi + '"><i class="fa-solid fa-user-plus"></i> เพิ่มรายชื่อ</button> <button type="button" class="btn btn-ghost btn-sm" data-paste-cancel>ยกเลิก</button></div></div>';
    }
    function blankCount() { var n = 0; groups.forEach(function (g) { g.people.forEach(function (p) { if (p.blank) n++; }); }); return n; }
    function fileSlotHtml(p, gi, pi) {
      var at = ' data-g="' + gi + '" data-p="' + pi + '"';
      if (p.newFile) return '<span class="cert-fslot has" title="' + escapeHtml(p.newFile.name) + '">' + fileIcon({ name: p.newFile.name, mimeType: p.newFile.type }) + '<span>' + escapeHtml(p.newFile.name) + '</span><button type="button" class="cert-fx" data-f-clear' + at + ' aria-label="เอาไฟล์ออก">&times;</button></span>';
      if (p.file) return '<span class="cert-fslot old" title="' + escapeHtml(p.file.name) + '">' + fileIcon(p.file) + '<span>ไฟล์เดิม</span><button type="button" class="cert-fx" data-f-pick' + at + ' title="เปลี่ยนไฟล์" aria-label="เปลี่ยนไฟล์"><i class="fa-solid fa-arrow-right-arrow-left"></i></button></span>';
      var miss = tried && mScope === 'external' && personFilled(p);
      return '<button type="button" class="cert-fslot pick' + (miss ? ' miss' : '') + '" data-f-pick' + at + '>' + (miss ? '<i class="fa-solid fa-circle-exclamation"></i> ยังไม่มีไฟล์' : '<i class="fa-solid fa-upload"></i> เลือกไฟล์') + '</button>';
    }
    function hasLevel() { return mType === 'award' && mScope === 'external'; }
    function renderTypeMode() {
      Array.prototype.forEach.call(document.querySelectorAll('#certFType [data-type]'), function (b) { var on = b.getAttribute('data-type') === mType; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      Array.prototype.forEach.call(document.querySelectorAll('#certFMode [data-mode]'), function (b) { var on = b.getAttribute('data-mode') === mMode; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      $('certFActivityLb').textContent = mType === 'award' ? 'ชื่อผลงาน/รางวัล' : 'ชื่อกิจกรรม/โครงการ/หลักสูตร';
      $('certFActivity').placeholder = mType === 'award' ? 'เช่น การแข่งขันศิลปหัตถกรรมนักเรียน ครั้งที่ 72' : 'เช่น ค่ายวิชาการภาษาอังกฤษ English Camp 2569';
      $('certCompTg').hidden = mType !== 'award';
    }
    // เปลี่ยนประเภท — การอบรม: ไม่มีรายการแข่งขัน/รางวัล (รวมรายชื่อเป็นชุดเดียวถ้ามีหลายรายการ)
    async function setType(t) {
      if (t === mType) return;
      if (t === 'training' && hasComp) {
        var prev = mType; mType = t;
        await setHasComp(false);
        if (hasComp) { mType = prev; renderTypeMode(); return; } // ยกเลิก
      }
      mType = t;
      if (t === 'training') groups.forEach(function (g) { g.award = ''; g.awardLevel = ''; g.competition = ''; g.place = ''; });
      renderTypeMode(); renderGroups();
    }
    function renderCompToggle() {
      Array.prototype.forEach.call(document.querySelectorAll('#certCompTg [data-comp]'), function (b) { var on = (b.getAttribute('data-comp') === '1') === hasComp; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    }
    // ---- 1.86.3: ชั้น/ห้อง — 51 / 5/1 / 5-1 / 5 1 / 510 / ม.5/1 → "ม.5/1" · 5 → "ม.5" · อื่นๆ (เช่น ป.6) คงเดิม ----
    // ---- 2.42.0: รายชื่อนักเรียนจากฐานข้อมูล (ปีการศึกษาตามเกียรติบัตร) ----
    var STU = { year: null, list: [], busy: false, ok: false }, AC = { el: null, gi: -1, pi: -1, L: [], i: 0 };
    var nmKey = function (x) { return String(x || '').replace(/^(ด\.?\s*ช\.?|ด\.?\s*ญ\.?|เด็กชาย|เด็กหญิง|นางสาว|น\.?\s*ส\.?|นาย|นาง)\s*/, '').replace(/\s+/g, ''); };
    function roomCls(r) { var m = /^m(\d)_(\d+)$/.exec(r || ''); return m ? 'ม.' + m[1] + '/' + m[2] : ''; }
    function stuTag(p) { if (!STU.ok || !STU.list.length || !p.name || p.blank) return ''; return p.code ? '<span class="cert-indb" title="จากฐานข้อมูล (' + escapeHtml(p.code) + ')"><i class="fa-solid fa-circle-check" aria-hidden="true"></i></span>' : '<span class="cert-nodb" title="พิมพ์เอง — ไม่พบในรายชื่อนักเรียนปีนี้">นอกฐานข้อมูล</span>'; } // 2.42.1: ป้ายอยู่ในช่องชื่อ (แถวไม่สูงขึ้น)
    function updTags() { Array.prototype.forEach.call($('certGroups').querySelectorAll('.cert-sw'), function (w) { var i = w.querySelector('[data-p-name]'); if (!i) return; var p = (groups[+i.getAttribute('data-g')] || { people: [] }).people[+i.getAttribute('data-p')]; if (!p) return; var o = w.querySelector('.cert-nodb, .cert-indb'); if (o) o.remove(); var h = stuTag(p); if (h) i.insertAdjacentHTML('afterend', h); }); }
    async function ensureStu() {
      var y = ($('certFYear') && $('certFYear').value.trim()) || ''; if (!/^\d{4}$/.test(y) || STU.busy || STU.year === y) return;
      STU.busy = true; try { var r = await apiCall('certStudents', { year: y }); STU.list = (r && r.list) || []; STU.ok = !!(r && r.linked); } catch (e) { STU.list = []; STU.ok = false; } STU.year = y; STU.busy = false;
      if (mKind === 'student') { autoMatch(); updTags(); }
      if (mKind === 'room') roomRefresh();
    }
    function findStu(name) { var k = nmKey(name); if (!k) return null; var L = STU.list.filter(function (x) { return nmKey(x.n) === k; }); return L.length === 1 ? L[0] : null; }
    function autoMatch() { groups.forEach(function (g) { g.people.forEach(function (p) { if (p.name && !p.code) { var x = findStu(p.name); if (x) { p.code = x.c || ''; p.name = x.n; if (!p.cls) p.cls = roomCls(x.r); } } }); }); }
    function acSearch(q) {
      q = String(q || '').trim(); if (q.length < 1) return [];
      var k = nmKey(q), rm = /^(?:ม\.?)?\s*([1-6])\s*[\/\-.]?\s*(\d{1,2})$/.exec(q), out = [];
      for (var i = 0; i < STU.list.length && out.length < 8; i++) { var x = STU.list[i]; if ((rm && x.r === 'm' + rm[1] + '_' + Number(rm[2])) || (k && nmKey(x.n).indexOf(k) >= 0) || (/^\d{3,}$/.test(q) && x.c.indexOf(q) === 0)) out.push(x); }
      return out;
    }
    function acClose() { if (AC.el) AC.el.remove(); AC.el = null; AC.L = []; }
    function acOpen(inp) {
      acClose(); if (!STU.ok || !STU.list.length) return;
      var L = acSearch(inp.value), w = inp.closest('.cert-sw'); if (!w) return;
      AC.gi = +inp.getAttribute('data-g'); AC.pi = +inp.getAttribute('data-p'); AC.L = L; AC.i = 0;
      var d = document.createElement('div'); d.className = 'cert-ac'; d.setAttribute('role', 'listbox');
      d.innerHTML = L.length ? L.map(function (x, i) { return '<button type="button" role="option" data-ac-i="' + i + '" class="' + (i === 0 ? 'on' : '') + '"><b>' + escapeHtml(x.n) + '</b><small>' + escapeHtml(roomCls(x.r)) + (x.c ? ' · ' + escapeHtml(x.c) : '') + (x.s ? ' · ' + (x.s === 'resigned' ? 'ย้ายออก' : 'ไม่ขึ้นหน้าเช็คชื่อ') : '') + '</small></button>'; }).join('') : '<div class="x">ไม่พบในรายชื่อนักเรียนปี ' + escapeHtml(STU.year || '') + ' — พิมพ์ชื่อเองได้</div>';
      d.addEventListener('mousedown', function (e) { var b = e.target.closest('[data-ac-i]'); if (!b) return; e.preventDefault(); acPick(+b.getAttribute('data-ac-i')); });
      var rc = inp.getBoundingClientRect(), below = window.innerHeight - rc.bottom > 220; // ลอยเหนือกรอบ (กรอบรายการแข่งขันตัดส่วนเกิน)
      d.style.left = rc.left + 'px'; d.style.width = rc.width + 'px'; if (below) d.style.top = (rc.bottom + 4) + 'px'; else d.style.bottom = (window.innerHeight - rc.top + 4) + 'px';
      document.body.appendChild(d); AC.el = d;
    }
    function acPick(i) {
      var x = AC.L[i], p = (groups[AC.gi] || { people: [] }).people[AC.pi]; if (!x || !p) return;
      var gi = AC.gi, pi = AC.pi; p.name = x.n; p.code = x.c || ''; p.cls = roomCls(x.r) || p.cls; acClose(); renderGroups();
      var nx = $('certGroups').querySelector('[data-p-name][data-g="' + gi + '"][data-p="' + (pi + 1) + '"]'); if (nx && !nx.value) nx.focus();
    }
    function normCls(v) {
      var s = String(v || '').trim().replace(/\s+/g, ' ');
      if (!s) return '';
      var t = s.replace(/^ม\s*\.?\s*/, '');
      var m = /^([1-6])\s*[\/\-.\s]\s*(\d{1,2})$/.exec(t) || /^([1-6])(\d{1,2})$/.exec(t);
      if (m) return 'ม.' + m[1] + '/' + Number(m[2]);
      if (/^[1-6]$/.test(t)) return 'ม.' + t;
      return s;
    }
    function clsHasPrefix(v) { return !v || /^ม\.[1-6](\/\d{1,2})?$/.test(v); }
    function clsShow(v) { return clsHasPrefix(v) ? String(v || '').replace(/^ม\./, '') : v; }
    // ---- 2.54.11: ผู้รับเป็น "ห้องเรียน" — พิมพ์ 51 หรือ 5/1 = นักเรียนชั้นมัธยมศึกษาปีที่ 5/1 · กดเลือกทีละหลายห้องได้ ----
    var roomOpen = -1, ROOM_PRE = 'นักเรียนชั้นมัธยมศึกษาปีที่ ';
    function roomName(v) { var s = String(v || '').replace(/\s+/g, ' ').trim(), c = normCls(s); return /^ม\.[1-6](\/\d{1,2})?$/.test(c) ? ROOM_PRE + c.slice(2) : s; }
    function roomList() { // ห้องจากรายชื่อนักเรียนปีนั้น · ไม่มีข้อมูล = ม.ต้น 4 ห้อง ม.ปลาย 3 ห้อง (ห้องอื่นพิมพ์เองได้)
      var m = {}; STU.list.forEach(function (x) { var k = /^m([1-6])_(\d+)$/.exec(x.r || ''); if (k && !x.s) (m[k[1]] = m[k[1]] || {})[Number(k[2])] = 1; });
      return [1, 2, 3, 4, 5, 6].map(function (y) { var L = Object.keys(m[y] || {}).map(Number).sort(function (a, b) { return a - b; }); if (!Object.keys(m).length) L = y < 4 ? [1, 2, 3, 4] : [1, 2, 3]; return { y: y, L: L }; }).filter(function (r) { return r.L.length; });
    }
    function roomPanel(gi) {
      var g = groups[gi]; if (!g) return '';
      return '<div class="cert-rooms" data-rooms="' + gi + '"><div class="h">กดเลือกห้องที่ได้รับ (กดซ้ำ = เอาออก)</div>' + roomList().map(function (r) {
        return '<div class="r"><b>ม.' + r.y + '</b>' + r.L.map(function (n) {
          var nm = ROOM_PRE + r.y + '/' + n, p = g.people.filter(function (q) { return q.name === nm; })[0], on = !!p;
          return '<button type="button" data-room-g="' + gi + '" data-room="' + r.y + '/' + n + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '"' + (p && p.id ? ' disabled title="บันทึกแล้ว — ใช้ปุ่มยกเลิกท้ายแถวแทน"' : '') + '>' + r.y + '/' + n + '</button>';
        }).join('') + '</div>';
      }).join('') + '<button type="button" class="btn btn-success btn-sm" data-room-done><i class="fa-solid fa-check"></i> เสร็จแล้ว</button></div>';
    }
    function roomRefresh() {
      var w = document.querySelector('#certGroups [data-rooms]'); if (w) w.outerHTML = roomPanel(Number(w.getAttribute('data-rooms')));
    }
    function peopleHtml(g, gi, cols, pn, internal) {
      return g.people.map(function (p, pi) {
        var at = ' data-g="' + gi + '" data-p="' + pi + '"';
        var who;
        if (p.blank) who = '<button type="button" class="cert-blank' + (mKind === 'student' ? ' wide' : '') + '" data-p-unblank' + at + ' title="กดเพื่อใส่ชื่อ"><i class="fa-solid fa-user-clock"></i> ยังไม่ระบุชื่อ <span>— กดเพื่อใส่ชื่อ</span></button>';
        else if (mKind === 'teacher') who = p.typed && mScope === 'internal'
          ? '<div style="display:flex;flex-direction:column;gap:6px;min-width:0"><select data-p-user' + at + ' aria-label="ครูผู้ได้รับ">' + personOptions(p.userId, true) + '</select><input data-p-tname' + at + ' maxlength="120" placeholder="พิมพ์ชื่อ-สกุลครู เช่น นายสมชาย ใจดี" value="' + escapeHtml(p.name) + '" aria-label="ชื่อครู (พิมพ์เอง)" /></div>'
          : '<select data-p-user' + at + ' aria-label="ครูผู้ได้รับ">' + personOptions(p.userId, false) + '</select>';
        else if (mKind === 'school') who = '<div class="cert-school-box"><i class="fa-solid fa-school" aria-hidden="true"></i> ' + escapeHtml(p.name || schoolName || 'โรงเรียน') + '</div>';
        else if (mKind === 'room') who = '<div class="cert-sw cert-rm"><input data-p-name' + at + ' maxlength="120" autocomplete="off" placeholder="พิมพ์ 51 หรือ 5/1 หรือชื่อห้อง" value="' + escapeHtml(p.name) + '" aria-label="ห้องเรียนที่ได้รับ" /></div>';
        else who = '<div class="cert-sw"><input data-p-name' + at + ' maxlength="120" autocomplete="off" placeholder="พิมพ์ชื่อ / เลขประจำตัว / ห้อง แล้วเลือก" value="' + escapeHtml(p.name) + '" aria-label="ชื่อนักเรียน" />' + stuTag(p) + '</div>' + // 2.42.0: เลือกจากฐานข้อมูล
          // 1.86.3: ช่องชั้น/ห้องมี "ม." ให้แล้ว — พิมพ์ 51 หรือ 5/1 ระบบจัดเป็น ม.5/1 (ค่าอื่นเช่น ป.6 คงตามที่พิมพ์ ไม่แสดง ม.)
          '<span class="cls-in' + (clsHasPrefix(p.cls) ? '' : ' raw') + '"><b aria-hidden="true">ม.</b><input class="cls" data-p-cls' + at + ' maxlength="30" placeholder="' + (gi === 0 && pi === 0 ? '5/1' : '') + '" value="' + escapeHtml(clsShow(p.cls)) + '" aria-label="ชั้น/ห้อง (มัธยม)" /></span>';
        if (mKind === 'teacher' && mType === 'award' && !p.blank) { // 2.42.0: บทบาทครู
          var rv = p.role || '', std = ROLE_OPT.some(function (o) { return o[0] === rv && o[0] !== '__other'; }), oth = !!p.roleOther || !std;
          who = '<div class="cert-tw">' + who + '<div class="cert-role"><span>บทบาท</span><select data-p-role' + at + ' aria-label="บทบาท">' + ROLE_OPT.map(function (o) { return '<option value="' + o[0] + '"' + ((oth ? o[0] === '__other' : o[0] === rv) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
            (oth ? '<input data-p-roletx' + at + ' maxlength="80" placeholder="เช่น ผู้ควบคุมทีม" value="' + escapeHtml(std ? '' : rv) + '" aria-label="บทบาท (พิมพ์เอง)" />' : '') + '</div></div>';
        }
        var no = internal ? (p.certNo ? '<span class="cert-no">' + escapeHtml(p.certNo) + '</span>' : (pn[gi + ':' + pi] ? '<span class="cert-no preview" title="เลขตัวอย่าง — เลขจริงออกตอนบันทึก">' + escapeHtml(pn[gi + ':' + pi]) + '</span>' : '<span class="cert-no empty">—</span>')) : '';
        var canRm = mKind !== 'school' && (g.people.length > 1 || groups.length > 1);
        // 1.87: ภายใน — คนที่บันทึกแล้ว = "ยกเลิก" (นำกลับมาใช้ได้ เลขที่เดิม) · แถวใหม่ / ภายนอก = ✕ ลบ
        var saved = internal && !!p.id, act;
        if (p.cancelled) {
          who = who.replace(/<(input|select|button)\b/g, '<$1 disabled');
          act = '<button type="button" class="cert-act-btn restore" data-p-restore' + at + '><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> นำกลับมาใช้</button>';
        } else if (saved && mKind !== 'school') act = '<button type="button" class="cert-act-btn cancel" data-p-cancel' + at + '><i class="fa-solid fa-ban" aria-hidden="true"></i> ยกเลิก</button>';
        else act = canRm ? '<button type="button" class="icon-btn del" data-p-rm' + at + ' aria-label="เอาออก"><i class="fa-solid fa-xmark"></i></button>' : '<span></span>';
        var fslot = p.cancelled ? '<span class="cert-can-tag" title="ไฟล์ของคนนี้ย้ายลงถังขยะแล้ว — นำกลับมาใช้แล้วต้องอัปไฟล์ใหม่"><i class="fa-solid fa-ban" aria-hidden="true"></i> ยกเลิกแล้ว</span>' : fileSlotHtml(p, gi, pi);
        return '<div class="cert-prow c-' + cols + (p.cancelled ? ' off' : '') + '">' + no + who + fslot + act + '</div>';
      }).join('');
    }
    function peopleBlock(g, gi, cols, pn, internal) {
      var head = '<div class="cert-prow head c-' + cols + '">' + (internal ? '<span>เลขที่</span>' : '') +
        (mKind === 'student' ? '<span>ชื่อ - นามสกุล</span><span>ชั้น/ห้อง</span>' : '<span>' + (mKind === 'teacher' ? 'ครูผู้ได้รับ' : mKind === 'room' ? 'ห้องเรียนที่ได้รับ' : 'ผู้ได้รับ') + '</span>') + '<span>ไฟล์ · ลากมาวางได้</span><span></span></div>';
      var links = '';
      if (mKind !== 'school') links += '<button type="button" class="cert-add-link" data-p-add="' + gi + '"><i class="fa-solid fa-plus"></i> เพิ่ม' + (mKind === 'teacher' ? 'ครู' : mKind === 'room' ? 'ห้องเรียน' : 'นักเรียน') + '</button>';
      if (mKind === 'room') links += '<button type="button" class="cert-add-link" data-room-open="' + gi + '"><i class="fa-solid fa-door-open"></i> เลือกหลายห้อง</button>';
      if (mKind !== 'school' && mKind !== 'room') links += '<button type="button" class="cert-add-link" data-p-paste="' + gi + '"><i class="fa-solid fa-paste"></i> วางรายชื่อจาก Excel</button>';
      // 1.97.2: ยกเลิก "จองเลขไว้ก่อน (ยังไม่ใส่ชื่อ)" — ต้องใส่ชื่อก่อนจองเลขเสมอ
      if (g.people.length > 1) links += '<button type="button" class="cert-add-link" data-f-multi="' + gi + '"><i class="fa-solid fa-folder-open"></i> เลือกไฟล์ทีเดียวหลายไฟล์ (เรียงตามลำดับรายชื่อ)</button>';
      if (mKind === 'student' && gi === 0) links += '<span class="cls-hint">ชั้น/ห้อง พิมพ์ 51 หรือ 5/1 ก็ได้</span>'; // 1.86.3
      var paste = mKind === 'room' && roomOpen === gi ? roomPanel(gi) : '';
      if (pasteOpen === gi && pasteMatch) paste = pasteMatchHtml(gi, internal);
      else if (pasteOpen === gi) paste = '<div class="cert-paste"><textarea id="certPasteText" rows="5" placeholder="' + (mKind === 'teacher' ? 'วางรายชื่อครู บรรทัดละ 1 คน — ระบบจะจับคู่กับชื่อในระบบให้อัตโนมัติ (ไม่สนคำนำหน้า)' : 'วางรายชื่อ บรรทัดละ 1 คน — คัดลอก 2 คอลัมน์ (ชื่อ-สกุล | ชั้น/ห้อง) จาก Excel มาวางได้เลย') + '"></textarea>' +
        '<div><button type="button" class="btn btn-primary btn-sm" data-paste-ok="' + gi + '">' + (mKind === 'teacher' ? 'จับคู่รายชื่อ' : 'เพิ่มรายชื่อ') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-paste-cancel>ยกเลิก</button></div></div>';
      var acts = internal && mKind !== 'school' && groups.some(function (gg) { return gg.people.some(function (pp) { return !!pp.id; }); });
      return '<div class="cert-plist' + (acts ? ' acts' : '') + '">' + head + peopleHtml(g, gi, cols, pn, internal) + '</div><div class="cert-grp-links">' + links + '</div>' + paste;
    }
    // ---- 2.42.2: ครูผู้ฝึกสอน (ต่อรายการ · ไม่ต้องมีเกียรติบัตรของครู) → หน้าผลงานครู "ผลงานนักเรียน" ----
    function coachOn() { return (mKind === 'student' || mKind === 'room') && mType === 'award'; }
    function coachWord() { return mKind === 'room' ? 'ครูที่ปรึกษา' : 'ครูผู้ฝึกสอน'; }
    function coachName(id) { var u = people.filter(function (p) { return p.id === id; })[0]; return u ? u.name : 'บัญชีที่ถูกระงับ/ลบ'; }
    function coachHtml(g, gi) {
      if (!coachOn()) return '';
      var C = g.coaches || [];
      return '<div class="cert-coaches"><span class="l"><i class="fa-solid fa-chalkboard-user" aria-hidden="true"></i> ' + coachWord() + '</span>' +
        C.map(function (id) { return '<span class="cert-coach">' + escapeHtml(coachName(id)) + '<button type="button" data-g-coachrm="' + gi + '" data-id="' + escapeHtml(id) + '" aria-label="เอาออก">×</button></span>'; }).join('') +
        '<select data-g-coach="' + gi + '" aria-label="เพิ่ม' + coachWord() + '"><option value="">+ เพิ่ม' + coachWord() + '</option>' + people.filter(function (p) { return C.indexOf(p.id) < 0; }).map(function (p) { return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + '</option>'; }).join('') + '</select>' +
        '<small class="h">ไม่มีเกียรติบัตรของครูก็ใส่ได้ · ขึ้นในหน้าผลงานของครู หัวข้อ "ผลงานนักเรียน"</small></div>';
    }
    // ---- 2.42.2 → 2.44.1: นำเข้าจาก Excel — ทุกแบบของเกียรติบัตร (นักเรียน / ครู / โรงเรียน × การอบรม / ผลงานหรือรางวัล × ภายใน / ภายนอก)
    //      คอลัมน์ในแบบฟอร์มเปลี่ยนตามที่เลือกในฟอร์ม · อ่านคอลัมน์จากชื่อหัวตาราง (สลับลำดับ / ลบคอลัมน์ที่ไม่ใช้ได้) · รายการซ้ำรวมให้เอง
    function xCols() {
      var aw = mType === 'award', C = [];
      if (aw) { C.push(['comp', 'รายการแข่งขัน', 40], ['award', 'รางวัล', 16], ['place', 'อันดับ', 22]); if (hasLevel()) C.push(['level', 'ระดับรางวัล', 26]); }
      if (mKind === 'student') { C.push(['name', 'ชื่อ-สกุลนักเรียน', 32], ['cls', 'ชั้น/ห้อง (ถ้ามี)', 15]); if (aw) C.push(['coach', 'ครูผู้ฝึกสอน (ถ้ามี · หลายคนคั่นด้วย ,)', 34]); }
      else if (mKind === 'teacher') { C.push(['name', 'ชื่อ-สกุลครู', 32]); if (aw) C.push(['role', 'บทบาท (ว่าง = ผู้ได้รับรางวัล)', 30]); }
      return C;
    }
    function xlsOn() { return mKind !== 'room' && !(mKind === 'school' && mType !== 'award'); }
    function xKindTx() { return (mKind === 'student' ? 'นักเรียน' : mKind === 'teacher' ? 'ครู' : 'โรงเรียน') + ' · ' + (mType === 'award' ? 'ผลงาน/รางวัล' : 'การอบรม') + ' · ' + (mScope === 'internal' ? 'ภายใน' : 'ภายนอก'); }
    function xSample() {
      var aw = mType === 'award', lv = hasLevel(), R = [];
      var row = function (o) { return xCols().map(function (c) { return o[c[0]] || ''; }); };
      var tn = (people[0] && people[0].name) || 'นายตัวอย่าง ใจดี', tn2 = (people[1] && people[1].name) || 'นางสาวตัวอย่าง สอนดี';
      if (mKind === 'student') {
        if (aw) { R.push(row({ comp: 'ร้องเพลงสากล ม.1-3', award: 'เหรียญทอง', place: 'ชนะเลิศ', level: lv ? 'ระดับเขตพื้นที่การศึกษา' : '', name: 'ด.ญ.ตัวอย่าง ใจดี', cls: '2/3', coach: tn })); R.push(row({ comp: 'ร้องเพลงสากล ม.1-3', award: 'เหรียญทอง', place: 'ชนะเลิศ', level: lv ? 'ระดับเขตพื้นที่การศึกษา' : '', name: 'ด.ช.ตัวอย่าง รักเรียน', cls: '' })); R.push(row({ comp: 'วาดภาพระบายสี ม.4-6', award: 'เหรียญเงิน', place: '', level: lv ? 'ระดับเขตพื้นที่การศึกษา' : '', name: 'นายตัวอย่าง ศิลปิน', cls: '5/1', coach: tn + ', ' + tn2 })); }
        else { R.push(row({ name: 'ด.ญ.ตัวอย่าง ใจดี', cls: '2/3' })); R.push(row({ name: 'ด.ช.ตัวอย่าง รักเรียน', cls: '1/1' })); }
      } else if (mKind === 'teacher') {
        if (aw) { R.push(row({ comp: 'การสร้างเกมสร้างสรรค์ ม.4-6', award: 'เหรียญทอง', place: 'ชนะเลิศ', level: lv ? 'ระดับภาค' : '', name: tn, role: 'ครูผู้ฝึกสอน' })); R.push(row({ comp: 'การสร้างเกมสร้างสรรค์ ม.4-6', award: 'เหรียญทอง', place: 'ชนะเลิศ', level: lv ? 'ระดับภาค' : '', name: tn2, role: 'ครูผู้ฝึกสอน' })); R.push(row({ comp: 'ประกวดสื่อการสอน', award: 'เหรียญเงิน', place: '', level: lv ? 'ระดับเขตพื้นที่การศึกษา' : '', name: tn, role: '' })); }
        else { R.push(row({ name: tn })); R.push(row({ name: tn2 })); }
      } else { R.push(row({ comp: 'โรงเรียนต้นแบบการจัดการขยะ', award: 'รางวัลดีเด่น', place: '', level: lv ? 'ระดับจังหวัด' : '' })); R.push(row({ comp: 'สถานศึกษาปลอดบุหรี่', award: 'รางวัลระดับเพชร', place: '', level: lv ? 'ระดับประเทศ' : '' })); }
      return R;
    }
    function xNote() {
      var n = ['1 แถว = 1 ' + (mKind === 'school' ? 'รายการ' : 'คน')];
      if (mType === 'award') n.push('รายการ/รางวัล/อันดับ' + (hasLevel() ? '/ระดับ' : '') + ' ที่เหมือนกัน = รายการเดียวกัน', 'อันดับไม่มีให้เว้นว่าง', 'ผสานเซลล์หรือเว้นช่องรายการ = ใช้ค่าบรรทัดบน');
      if (mKind === 'student') n.push('ชั้น/ห้องเว้นได้ ระบบเติมจากฐานข้อมูล');
      if (mKind === 'teacher') n.push('ชื่อครูต้องตรงกับบัญชีในระบบ' + (mScope === 'internal' ? ' (ไม่พบ = ใส่เป็นชื่อพิมพ์เอง)' : ''), 'บทบาท: ผู้ได้รับรางวัล / ครูผู้ฝึกสอน / กรรมการตัดสิน หรือพิมพ์เอง');
      return 'แบบฟอร์มนำเข้าเกียรติบัตร ' + xKindTx() + ' — ' + n.join(' · ');
    }
    function xBar() {
      var bar = $('certXBar');
      if (!bar) {
        bar = document.createElement('div'); bar.id = 'certXBar'; bar.className = 'cert-xbar';
        bar.innerHTML = '<span><i class="fa-solid fa-file-excel" aria-hidden="true"></i> <b>นำเข้าจาก Excel</b> <small id="certXSub"></small></span><span class="sp"></span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-x-tpl><i class="fa-solid fa-download"></i> แบบฟอร์ม Excel</button><button type="button" class="btn btn-primary btn-sm" data-x-imp><i class="fa-solid fa-file-import"></i> นำเข้าไฟล์</button><input type="file" id="certXFile" accept=".xlsx" hidden />';
        $('certGroups').parentNode.insertBefore(bar, $('certGBar') || $('certGroups'));
        bar.addEventListener('click', function (e) {
          if (e.target.closest('[data-x-tpl]')) { var C = xCols(); downloadBlob(buildXlsx('เกียรติบัตร', C.map(function (c) { return c[1]; }), xSample(), C.map(function (c) { return c[2]; }), xNote()), 'แบบฟอร์มนำเข้าเกียรติบัตร ' + xKindTx().replace(/ · /g, '-') + '.xlsx'); return; }
          if (e.target.closest('[data-x-imp]')) $('certXFile').click();
        });
        $('certXFile').addEventListener('change', async function (e) { var f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) await xImport(f); });
      }
      bar.hidden = !xlsOn();
      var sub = $('certXSub'); if (sub) sub.textContent = xKindTx() + ' — ' + xCols().map(function (c) { return c[1].replace(/ \(.*\)$/, ''); }).join(' · ');
    }
    // ชื่อครู: ตัดคำนำหน้าแล้วเทียบกับบัญชีในระบบ
    function tKey(s) { return String(s || '').replace(/\s+/g, '').replace(/^(ว่าที่ร้อยตรีหญิง|ว่าที่ร้อยตรี|ว่าที่ร\.ต\.หญิง|ว่าที่ร\.ต\.|นางสาว|น\.ส\.|นาย|นาง|ดร\.|ครู)+/, '').toLowerCase(); }
    function findTeacher(s) { var k = tKey(s); if (!k) return null; return people.filter(function (p) { return tKey(p.name) === k; })[0] || null; }
    function roleOf(s) { s = String(s || '').trim(); if (!s || /ผู้ได้รับรางวัล|ผู้รับรางวัล/.test(s)) return ''; if (/ฝึกสอน|ผู้สอน|โค้ช/.test(s)) return 'ครูผู้ฝึกสอน'; if (/กรรมการ/.test(s)) return 'กรรมการตัดสิน'; return s.slice(0, 80); }
    async function xImport(file) {
      var rows; try { rows = await readXlsxRows(file); } catch (er) { return showErr('อ่านไฟล์ไม่ได้: ' + er.message); }
      var aw = mType === 'award', needName = mKind !== 'school';
      // 2.44.3: หาแถวหัวตาราง = แถวที่มีหัวคอลัมน์สั้น ๆ ที่รู้จักอย่างน้อย 2 ช่อง (ไม่หลงไปจับแถวชื่อเรื่อง/คำอธิบาย)
      var HRE = [/รายการ|การแข่งขัน/, /^\s*รางวัล/, /อันดับ/, /ระดับ/, /ชื่อ/, /ชั้น|ห้อง/, /ผู้ฝึกสอน|ผู้ควบคุม|โค้ช/, /บทบาท|หน้าที่/];
      var hscore = function (r) { return r.filter(function (c) { c = String(c == null ? '' : c).trim(); return c && c.length <= 60 && HRE.some(function (re) { return re.test(c); }); }).length; };
      var need = xCols().length > 1 ? 2 : 1, hi = rows.findIndex(function (r) { return hscore(r) >= need; });
      var H = hi >= 0 ? rows[hi] : [], def = {}; xCols().forEach(function (c, i) { def[c[0]] = i; });
      var hs = function (h) { return String(h == null ? '' : h); };
      var col = function (re, k, not) { var i = H.findIndex(function (h) { return re.test(hs(h)) && !(not && not.test(hs(h))); }); return i >= 0 ? i : (hi >= 0 ? -1 : (def[k] !== undefined ? def[k] : -1)); };
      // คอลัมน์ชื่อผู้รับ: ไม่ใช่ "ชื่อรายการ/ชื่อทีม/ชื่อกิจกรรม" · ครู = ไม่ใช่คอลัมน์นักเรียน/ครูผู้ฝึกสอน
      var NOTNAME = /รายการ|การแข่งขัน|กิจกรรม|ทีม|ผลงาน|ผู้ฝึกสอน|ผู้ควบคุม|โค้ช/;
      var nameCol = mKind === 'teacher' ? col(/ชื่อ/, 'name', /นักเรียน|รายการ|การแข่งขัน|กิจกรรม|ทีม|ผลงาน|ผู้ฝึกสอน|ผู้ควบคุม|โค้ช/)
        : (function () { var i = col(/ชื่อ.*นักเรียน|นักเรียน/, 'name', NOTNAME); return i >= 0 ? i : col(/ชื่อ/, 'name', NOTNAME); })();
      var C = { comp: col(/รายการ|การแข่งขัน|กิจกรรม/, 'comp'), award: col(/^\s*รางวัล/, 'award'), place: col(/อันดับ/, 'place'), level: col(/ระดับ/, 'level'), name: nameCol, cls: col(/ชั้น|ห้อง/, 'cls'), coach: col(/ผู้ฝึกสอน|ผู้ควบคุม|ครูที่ปรึกษา|โค้ช/, 'coach'), role: col(/บทบาท|หน้าที่/, 'role') };
      // 2.44.3: เกียรติบัตรครู + ไฟล์รายชื่อนักเรียน (มีคอลัมน์ครูผู้ฝึกสอน) = ดึงชื่อครูผู้ฝึกสอนมาเป็นผู้รับ บทบาท "ครูผู้ฝึกสอน"
      var fromCoach = mKind === 'teacher' && aw && C.coach >= 0 && (C.name < 0 || /นักเรียน/.test(hs(H[C.name])) || nameCol < 0);
      if (mKind === 'teacher' && !fromCoach && hi >= 0 && C.name >= 0 && /นักเรียน/.test(hs(H[C.name]))) C.name = -1;
      if (fromCoach) C.name = C.coach;
      if (needName && C.name < 0) return showErr(mKind === 'teacher' ? 'ไม่พบคอลัมน์ชื่อครูในไฟล์ — ใช้แบบฟอร์มเกียรติบัตรครู หรือไฟล์รายชื่อนักเรียนที่มีคอลัมน์ "ครูผู้ฝึกสอน" (ระบบจะดึงชื่อครูผู้ฝึกสอนมาให้)' : 'ไม่พบคอลัมน์ชื่อ-สกุลในไฟล์ — กด "แบบฟอร์ม Excel" (' + xKindTx() + ') แล้วกรอกตามนั้น');
      if (!needName && C.comp < 0 && C.award < 0) return showErr('ไม่พบคอลัมน์รายการแข่งขัน / รางวัล ในไฟล์');
      if (mKind === 'student') await ensureStu();
      var key4 = function (o) { return [o.comp, o.award, o.place, o.level].join('|'); };
      var v = function (r, k) { return C[k] >= 0 ? String(r[C[k]] == null ? '' : r[C[k]]).replace(/\s+/g, ' ').trim() : ''; }, last = null, recs = [];
      rows.slice(hi + 1).forEach(function (r) {
        var o = { comp: aw ? v(r, 'comp') : '', award: aw ? v(r, 'award') : '', place: aw ? v(r, 'place') : '', level: aw && hasLevel() ? v(r, 'level') : '', name: v(r, 'name'), cls: v(r, 'cls'), coach: v(r, 'coach'), role: v(r, 'role') };
        if (needName && !o.name && !(fromCoach && last)) return;
        if (!needName && !o.comp && !o.award && !o.place) return;
        if (fromCoach && !o.name && last && key4(o) === key4(last)) o.name = last.name; // ครูผู้ฝึกสอนใส่ไว้แถวแรกของรายการ
        if (aw && needName && !o.comp && !o.award && !o.place && !o.level && last) { o.comp = last.comp; o.award = last.award; o.place = last.place; o.level = last.level; if (!o.coach) o.coach = last.coach; if (fromCoach && !o.name) o.name = last.name; }
        if (fromCoach && !o.name) return; // เซลล์ผสาน = ใช้ค่าบรรทัดบน
        if (!o.place && RANK_RE.test(o.award)) { o.place = o.award; o.award = ''; }
        last = o;
        if (fromCoach) { o.name.split(/[,;\/\n]|และ/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (cn) { recs.push(Object.assign({}, o, { name: cn, role: 'ครูผู้ฝึกสอน', coach: '' })); }); return; }
        recs.push(o);
      });
      if (!recs.length) return showErr('ไม่พบข้อมูลในไฟล์ (เริ่มกรอกใต้แถวหัวตาราง)');
      if (aw && recs.some(function (x) { return x.comp; }) && !hasComp) { hasComp = true; renderCompToggle(); }
      var key = function (c, a, p, l) { return [c, a, p, l].map(function (x) { return String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(); }).join('|'); };
      if (groups.length === 1 && !(groups[0].competition || '').trim() && groups[0].people.length === 1 && groups[0].people[0]._auto && !groups[0].people[0].id) groups = []; // แถวตั้งต้น (ตัวเอง) ที่ยังไม่ได้แก้
      groups = groups.filter(function (g) { return (g.competition || '').trim() || g.people.some(function (p) { return mKind === 'school' ? false : personFilled(p); }); });
      var nNew = 0, nMerge = 0, nAdd = 0, nDup = 0, nDb = 0, nTyped = 0, miss = [], coachMiss = {}, touched = {};
      recs.forEach(function (x) {
        var k = aw ? key(x.comp, x.award, x.place, x.level) : '', g = groups.filter(function (q) { return (aw ? key(q.competition, q.award, q.place, q.awardLevel) : '') === k; })[0];
        if (!g) { g = { competition: x.comp, award: x.award, place: x.place, awardLevel: x.level, coaches: [], people: [] }; groups.push(g); nNew++; touched[k] = 1; }
        else if (!touched[k]) { touched[k] = 1; nMerge++; }
        if (coachOn() && x.coach) x.coach.split(/[,;\/\n]|และ/).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (cn) { var t = findTeacher(cn); if (!t) { coachMiss[cn] = 1; return; } g.coaches = g.coaches || []; if (g.coaches.indexOf(t.id) < 0) g.coaches.push(t.id); });
        if (mKind === 'school') { if (!g.people.length) { g.people = [newPerson()]; nAdd++; } else nDup++; return; }
        g.people = g.people.filter(personFilled);
        if (mKind === 'teacher') {
          var t = findTeacher(x.name), p = newPerson();
          if (t) { if (g.people.some(function (q) { return q.userId === t.id; })) { nDup++; return; } p.userId = t.id; p.name = t.name; nDb++; }
          else if (mScope === 'internal') { if (g.people.some(function (q) { return q.typed && tKey(q.name) === tKey(x.name); })) { nDup++; return; } p.typed = true; p.name = x.name; nTyped++; }
          else { miss.push(x.name); return; }
          if (aw) { p.role = roleOf(x.role); p.roleOther = !!p.role && !ROLE_OPT.some(function (o) { return o[0] === p.role; }); }
          g.people.push(p); nAdd++; return;
        }
        if (g.people.some(function (p) { return nmKey(p.name) === nmKey(x.name); })) { nDup++; return; }
        var ps = newPerson(), f = findStu(x.name); ps.name = f ? f.n : x.name; ps.code = f ? f.c || '' : ''; ps.cls = x.cls ? normCls(x.cls) : (f ? roomCls(f.r) : ''); if (f) nDb++;
        g.people.push(ps); nAdd++;
      });
      groups = groups.filter(function (g) { return g.people.length; });
      if (!groups.length) groups = [{ competition: '', award: '', place: '', coaches: [], people: [newPerson()] }];
      if (!aw && groups.length > 1) { var all = []; groups.forEach(function (g) { all = all.concat(g.people); }); groups = [{ competition: '', award: '', place: '', coaches: [], people: all }]; }
      if (aw && !hasComp && groups.length > 1) { hasComp = true; renderCompToggle(); }
      if (groups.length > 3) groups.forEach(function (g) { g._min = true; });
      var nAll = 0; groups.forEach(function (g) { nAll += g.people.filter(personFilled).length; });
      var warn = [];
      if (miss.length) warn.push('ไม่พบบัญชีครู ' + miss.length + ' คน (เกียรติบัตรภายนอกต้องเลือกจากบัญชี): ' + miss.slice(0, 5).join(', ') + (miss.length > 5 ? ' …' : ''));
      var cm = Object.keys(coachMiss); if (cm.length) warn.push('ไม่พบบัญชีครูผู้ฝึกสอน: ' + cm.slice(0, 5).join(', ') + (cm.length > 5 ? ' …' : ''));
      if (groups.length > 150 || nAll > 200) warn.push('ชุดนี้มี ' + groups.length + ' รายการ · ' + nAll + ' คน — เกินที่บันทึกได้ (150 รายการ · 200 คนต่อชุด) แบ่งไฟล์เป็น 2 ชุด');
      showErr(warn.join(' · ')); renderGroups();
      if (fromCoach) showToast('ดึงชื่อครูผู้ฝึกสอนจากไฟล์รายชื่อนักเรียน: ' + nAdd + ' คน ใน ' + groups.length + ' รายการ (บทบาท "ครูผู้ฝึกสอน")' + (miss.length ? ' · ไม่พบบัญชี ' + miss.length : '')); else
      showToast('นำเข้า ' + nAdd + (mKind === 'school' ? ' รายการ' : ' คน') + (aw && mKind !== 'school' ? ' · รายการใหม่ ' + nNew + (nMerge ? ' · รวมกับรายการเดิม ' + nMerge : '') : '') + (nDup ? ' · ซ้ำข้าม ' + nDup : '') +
        (mKind === 'student' && STU.ok && STU.list.length ? ' · พบในฐานข้อมูล ' + nDb + '/' + nAdd : '') + (mKind === 'teacher' ? ' · ตรงกับบัญชี ' + nDb + (nTyped ? ' · ชื่อพิมพ์เอง ' + nTyped : '') : ''));
    }
    // ---- 2.42.1: ย่อ/ขยาย + ค้นหารายการแข่งขัน ----
    var GQ = '';
    function gMatch(g) { if (!GQ) return true; var q = GQ.toLowerCase(), t = [g.competition, g.award, g.place, g.awardLevel].concat(g.people.map(function (p) { return p.name || ''; })).join(' ').toLowerCase(); return t.indexOf(q) >= 0; }
    function gBar() {
      var bar = $('certGBar');
      if (!bar) { bar = document.createElement('div'); bar.id = 'certGBar'; bar.className = 'cert-gbar'; $('certGroups').parentNode.insertBefore(bar, $('certGroups')); bar.innerHTML = '<span class="n" id="certGBarN"></span><span class="sp"></span><span class="q"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="certGq" type="search" placeholder="ค้นหารายการ / ชื่อนักเรียน" aria-label="ค้นหารายการแข่งขัน" /></span><button type="button" class="btn btn-secondary btn-sm" data-g-all="1"><i class="fa-solid fa-compress"></i> ย่อทั้งหมด</button><button type="button" class="btn btn-secondary btn-sm" data-g-all="0"><i class="fa-solid fa-expand"></i> ขยายทั้งหมด</button>';
        bar.addEventListener('click', function (e) { var b = e.target.closest('[data-g-all]'); if (!b) return; var on = b.getAttribute('data-g-all') === '1'; groups.forEach(function (g) { g._min = on; }); renderGroups(); });
        $('certGq').addEventListener('input', debounce(function () { GQ = $('certGq').value.replace(/\s+/g, ' ').trim(); renderGroups(); }, 200)); }
      var show = hasComp && groups.length >= 3; bar.hidden = !show; if (!show && GQ) { GQ = ''; $('certGq').value = ''; }
      var nP = 0, miss = 0; groups.forEach(function (g) { g.people.forEach(function (p) { if (personFilled(p)) { nP++; if (mScope === 'external' && !p.newFile && !p.file) miss++; } }); });
      var vis = groups.filter(gMatch).length;
      $('certGBarN').innerHTML = '<b>' + groups.length + '</b> รายการ · <b>' + nP + '</b> ' + kUnit(mKind) + (miss ? ' · <span class="miss">ขาดไฟล์ ' + miss + '</span>' : '') + (GQ ? ' · พบ ' + vis + ' รายการ' : '');
    }
    function renderGroups() {
      var pn = previewNumbers(), internal = mScope === 'internal';
      var cols = ((internal ? 'n ' : '') + (mKind === 'student' ? 'sc' : 's')).replace(' ', '-');
      renderCompToggle();
      if (!hasComp) {
        // 1.61: ไม่มีรายการแข่งขัน = ไม่มีกรอบ — รางวัลช่องเดียว + ตารางรายชื่อเดียว
        var g0 = groups[0], n = g0.people.filter(personFilled).length;
        $('certGroups').innerHTML = '<div class="cert-flat">' +
          (mType === 'award' ? '<div class="cert-flat-award rk' + (hasLevel() ? ' two' : '') + '"><div class="field"><label>รางวัล <span class="hint-inline">(ถ้ามี)</span></label><input data-g-award="0" list="certAwardDL" maxlength="120" placeholder="เช่น เหรียญทอง" value="' + escapeHtml(g0.award) + '" /></div>' +
            '<div class="field"><label>อันดับ <span class="hint-inline">(ถ้ามี)</span></label><input data-g-place="0" list="certRankDL" maxlength="60" placeholder="เช่น ชนะเลิศ" value="' + escapeHtml(g0.place || '') + '" /></div>' +
            (hasLevel() ? '<div class="field"><label>ระดับรางวัล <span class="hint-inline">(ถ้ามี)</span></label><input data-g-level="0" list="certLevelDL" maxlength="120" placeholder="เช่น ระดับเขตพื้นที่การศึกษา" value="' + escapeHtml(g0.awardLevel || '') + '" /></div>' : '') + '</div>' : '') +
          '<label class="cert-flat-lb">ผู้รับเกียรติบัตร <span class="hint-inline">· ' + n + ' ' + kUnit(mKind) + '</span></label>' +
          coachHtml(g0, 0) + '<div class="cert-flat-box">' + peopleBlock(g0, 0, cols, pn, internal) + '</div></div>';
        $('certAddGroup').hidden = true; gBar(); xBar();
        updateNote(); if (mKind === 'student' || mKind === 'room') ensureStu();
        return;
      }
      gBar(); xBar();
      $('certGroups').innerHTML = groups.map(function (g, gi) {
        var hide = !gMatch(g) ? ' hidden' : '';
        if (g._min) { // 2.42.1: ย่อรายการแข่งขัน (รายการเยอะ เช่น ศิลปหัตถกรรม)
          var nP = g.people.filter(personFilled).length, miss = mScope === 'external' ? g.people.filter(function (p) { return personFilled(p) && !p.newFile && !p.file; }).length : 0;
          var sub = [g.award, g.place, g.awardLevel].map(function (x) { return String(x || '').trim(); }).filter(Boolean).concat(coachOn() && (g.coaches || []).length ? [coachWord() + ' ' + g.coaches.map(coachName).join(', ')] : []).join(' · ');
          return '<div class="cert-grp min" data-grp="' + gi + '"' + hide + '><div class="cert-gmin" data-g-tog="' + gi + '" role="button" tabindex="0" aria-expanded="false" title="กดเพื่อขยาย"><span class="cert-grp-num">' + (gi + 1) + '</span>' +
            '<span class="t"><b>' + escapeHtml(g.competition.trim() || 'ยังไม่ระบุรายการแข่งขัน') + '</b>' + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '') + '</span>' +
            '<span class="m"><span>' + nP + ' ' + kUnit(mKind) + '</span>' + (mScope === 'external' && nP ? (miss ? '<span class="miss"><i class="fa-solid fa-circle-exclamation"></i> ขาดไฟล์ ' + miss + '</span>' : '<span class="ok"><i class="fa-solid fa-circle-check"></i> ไฟล์ครบ</span>') : '') + '</span>' +
            '<i class="fa-solid fa-chevron-down ch" aria-hidden="true"></i></div>' +
            (groups.length > 1 ? '<button type="button" class="icon-btn del" data-g-rm="' + gi + '" title="ลบรายการแข่งขันนี้" aria-label="ลบรายการแข่งขันที่ ' + (gi + 1) + '"><i class="fa-solid fa-trash"></i></button>' : '') + '</div>';
        }
        return '<div class="cert-grp" data-grp="' + gi + '"' + hide + '>' +
          '<div class="cert-grp-h rk' + (hasLevel() ? ' lv' : '') + '">' + (groups.length > 1 ? '<button type="button" class="cert-grp-tg" data-g-tog="' + gi + '" title="ย่อรายการนี้" aria-expanded="true"><span class="cert-grp-num">' + (gi + 1) + '</span><i class="fa-solid fa-chevron-up" aria-hidden="true"></i></button>' : '<span class="cert-grp-num">' + (gi + 1) + '</span>') +
            '<div class="field"><label>รายการแข่งขัน</label><input data-g-comp="' + gi + '" list="certCompDL" maxlength="200" placeholder="เช่น A-Math ระดับชั้น ม.ต้น" value="' + escapeHtml(g.competition) + '" /></div>' +
            '<div class="field"><label>รางวัล <span class="hint-inline">(ถ้ามี)</span></label><input data-g-award="' + gi + '" list="certAwardDL" maxlength="120" placeholder="เช่น เหรียญทอง" value="' + escapeHtml(g.award) + '" /></div>' +
            '<div class="field"><label>อันดับ <span class="hint-inline">(ถ้ามี)</span></label><input data-g-place="' + gi + '" list="certRankDL" maxlength="60" placeholder="เช่น ชนะเลิศ" value="' + escapeHtml(g.place || '') + '" /></div>' +
            (hasLevel() ? '<div class="field"><label>ระดับรางวัล <span class="hint-inline">(ถ้ามี)</span></label><input data-g-level="' + gi + '" list="certLevelDL" maxlength="120" placeholder="เช่น ระดับเขต" value="' + escapeHtml(g.awardLevel || '') + '" /></div>' : '') +
            (groups.length > 1 ? '<button type="button" class="icon-btn del" data-g-rm="' + gi + '" title="ลบรายการแข่งขันนี้" aria-label="ลบรายการแข่งขันที่ ' + (gi + 1) + '"><i class="fa-solid fa-trash"></i></button>' : '<span></span>') +
          '</div>' + coachHtml(g, gi) + peopleBlock(g, gi, cols, pn, internal) +
        '</div>';
      }).join('');
      $('certAddGroup').hidden = false;
      updateNote(); if (mKind === 'student' || mKind === 'room') ensureStu();
    }
    // สลับ ไม่มี/มี รายการแข่งขัน — รายชื่อเดิมย้ายเข้ารายการที่ 1 · กลับเป็น "ไม่มี" ตอนมีหลายรายการ = ถามก่อนรวมรายชื่อเป็นชุดเดียว
    async function setHasComp(on) {
      if (on === hasComp) return;
      if (!on) {
        var named = groups.filter(function (g) { return g.competition.trim(); }).length;
        if (groups.length > 1 || named) {
          var awards = groups.map(function (g) { return g.award.trim(); }).filter(function (a, i, arr) { return a && arr.indexOf(a) === i; });
          var ok = await askConfirm('เปลี่ยนเป็น "ไม่มีรายการแข่งขัน"? ' + (groups.length > 1 ? 'รายชื่อจากทั้ง ' + groups.length + ' รายการจะรวมเป็นชุดเดียว ' : '') + 'ชื่อรายการแข่งขันที่กรอกไว้จะถูกลบ' + (awards.length > 1 ? ' และใช้รางวัล "' + awards[0] + '" ร่วมกันทุกคน' : ''), 'เปลี่ยนเป็นไม่มีรายการแข่งขัน');
          if (!ok) return;
        }
        var all = [];
        groups.forEach(function (g) { g.people.forEach(function (p) { if (personFilled(p) || all.length === 0) all.push(p); }); });
        if (mKind === 'school') all = all.slice(0, 1);
        groups = [{ competition: '', award: groups[0].award, awardLevel: groups[0].awardLevel || '', people: all.length ? all : [newPerson()] }];
      }
      hasComp = on; pasteOpen = -1;
      renderGroups();
      if (on) { var c0 = $('certGroups').querySelector('[data-g-comp="0"]'); if (c0) c0.focus(); }
    }
    function updateNote() {
      var all = [], missing = 0;
      groups.forEach(function (g) { g.people.forEach(function (p) { if (personFilled(p)) { all.push(p); if (!p.newFile && !p.file) missing++; } }); });
      var nb = blankCount();
      var flatN = document.querySelector('#certGroups .cert-flat-lb .hint-inline'); if (flatN) flatN.textContent = '· ' + all.length + ' ' + kUnit(mKind) + (nb && mScope === 'internal' ? ' (ยังไม่ระบุชื่อ ' + nb + ')' : '');
      var note = $('certModalNote');
      if (mScope === 'internal') {
        var nNew = all.filter(function (p) { return !p.certNo; }).length;
        note.innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i><div>รวม ' + all.length + ' ' + kUnit(mKind) + (nNew ? ' · เลขที่ใหม่ ' + nNew + ' ใบเป็น <b>ตัวอย่าง</b> เลขจริงออกตอนกดบันทึก' : '') +
          ' · ยังไม่มีไฟล์ก็บันทึกได้ (รายการจะขึ้นป้าย "ยังไม่อัปไฟล์" จนกว่าจะอัปครบ)</div>';
      } else {
        note.innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i><div>รวม ' + all.length + ' ' + kUnit(mKind) + ' · เกียรติบัตรภายนอกต้องแนบไฟล์ให้ครบทุกใบ · ไฟล์จะถูกตั้งชื่อใหม่ตามชื่อผู้ได้รับอัตโนมัติ</div>';
      }
      var ms = $('certMissing');
      ms.hidden = !(mScope === 'external' && tried && missing);
      ms.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> ยังขาดไฟล์ ' + missing + ' ใบ';
    }
    function fillDatalists() {
      var dl = function (list) { return list.map(function (x) { return '<option value="' + escapeHtml(x.name) + '"></option>'; }).join(''); };
      $('certAgencyDL').innerHTML = dl(agencies);
      $('certLevelDL').innerHTML = dl(levels.concat(['ระดับโรงเรียน', 'ระดับเขตพื้นที่การศึกษา', 'ระดับจังหวัด', 'ระดับภาค', 'ระดับชาติ', 'ระดับนานาชาติ'].filter(function (n) { return !levels.some(function (x) { return x.name === n; }); }).map(function (n) { return { name: n }; })));
      $('certAwardDL').innerHTML = AWARD_SUGG.map(function (a) { return '<option value="' + escapeHtml(a) + '"></option>'; }).join('');
      $('certRankDL').innerHTML = RANK_SUGG.map(function (a) { return '<option value="' + escapeHtml(a) + '"></option>'; }).join('');
      var act = activities.filter(function (a) { return a.name === $('certFActivity').value.replace(/\s+/g, ' ').trim(); })[0];
      $('certCompDL').innerHTML = act ? (act.competitions || []).map(function (c) { return '<option value="' + escapeHtml(c.name) + '"></option>'; }).join('') : '';
    }
    // 2.45.1: เทมเพลตของชุด (ภายใน · ไม่บังคับ)
    var mTpl = { id: '', name: '' };
    function renderTplPick() {
      var el = $('certTplPick'); if (!el) return;
      el.innerHTML = mTpl.id ? '<span class="cert-tplname"><i class="fa-solid fa-swatchbook"></i> ' + escapeHtml(mTpl.name || 'เทมเพลตที่เลือก') + '</span><button type="button" class="btn btn-ghost btn-sm" data-tpk>เปลี่ยน</button><button type="button" class="btn btn-ghost btn-sm" data-tpc>ไม่ใช้</button>'
        : '<span class="cert-tplname none">ยังไม่เลือก — เลือกตอนสร้างไฟล์ก็ได้</span><button type="button" class="btn btn-secondary btn-sm" data-tpk><i class="fa-solid fa-swatchbook"></i> เลือกเทมเพลต</button>';
    }
    async function tplNameOf(id) { if (!id || !window.CertTpl) return ''; if (/^p:/.test(id)) { var pz = CertTpl.PRESETS.filter(function (x) { return x.id === id; })[0]; return pz ? pz.name : ''; } try { var L = await CertTpl.list(); var t = (L.items || []).concat(CertTpl.PRESETS).filter(function (x) { return x.id === id; })[0]; return t ? t.name : '(เทมเพลตที่ถูกลบ / ไม่ได้แชร์)'; } catch (e) { return ''; } }
    function openModal(sc, c) {
      mTpl = { id: c && c.tplId || '', name: '' }; renderTplPick(); if (mTpl.id) tplNameOf(mTpl.id).then(function (n) { mTpl.name = n; renderTplPick(); });
      editing = c || null; mScope = c ? c.scope : sc; tried = false; pasteOpen = -1; pasteMatch = null;
      showErr(''); hideSimilar(); simDecision = c ? c.activity : null;
      var internal = mScope === 'internal';
      document.querySelector('#certModal .cert-modal').classList.toggle('m-int', internal);
      document.querySelector('#certModal .cert-modal').classList.toggle('m-ext', !internal);
      $('certModalTitle').innerHTML = '<i class="fa-solid ' + (internal ? 'fa-school' : 'fa-earth-asia') + '" aria-hidden="true"></i> ' + (c ? 'แก้ไขเกียรติบัตร' : 'เพิ่มเกียรติบัตร') + (internal ? 'ภายใน' : 'ภายนอก');
      $('certModalSub').textContent = internal ? 'ระบบออกเลขที่ให้อัตโนมัติ · บันทึกเพื่อจองเลขได้เลย แล้วค่อยอัปไฟล์ทีหลัง · 1 คน = 1 ไฟล์' : 'เกียรติบัตรจากหน่วยงานภายนอก · ต้องแนบไฟล์ให้ครบทุกคนจึงจะบันทึกได้ · 1 คน = 1 ไฟล์';
      $('certSaveBtn').innerHTML = internal && !c ? '<i class="fa-solid fa-hashtag"></i> จองเลขและบันทึก' : '<i class="fa-solid fa-floppy-disk"></i> บันทึก';
      $('certFSem').innerHTML = '<option value="1">ภาคเรียนที่ 1</option><option value="2">ภาคเรียนที่ 2</option>' + (summerOn ? '<option value="summer">ภาคฤดูร้อน</option>' : '');
      var term = curTerm || { year: '', semester: '1' };
      $('certFYear').value = c ? c.academicYear : (term.year || '');
      $('certFYear').disabled = !!c && internal && !/^BE/.test(c.noKey || ''); // เลขที่ผูกกับปีการศึกษาแล้ว (โหมดปี พ.ศ. เปลี่ยนปีการศึกษาได้)
      $('certFSem').value = c ? c.semester : (term.semester || '1');
      if (!$('certFSem').value) $('certFSem').value = '1';
      $('certFActivity').value = c ? c.activity : '';
      $('certFDate').value = c ? c.certDate : '';
      syncCertDate();
      if (c) {
        groups = groupsOf(c, c.scope === 'internal').map(function (g) { // 1.87: ภายใน — แสดงคนที่ยกเลิกไว้ด้วย (นำกลับมาใช้ได้)
          return { competition: g.competition, award: g.award, place: g.place || '', coaches: (g.items[0] && g.items[0].coaches) || [], awardLevel: (g.items[0] && g.items[0].awardLevel) || '', people: g.items.map(function (it) { var off = it.status !== 'active'; return { id: it.id, name: it.name, cls: it.cls, userId: it.userId, role: it.role || '', code: it.code || '', typed: c.kind === 'teacher' && !it.userId && !it.unnamed, certNo: it.certNo, file: off ? null : it.file, blank: !!it.unnamed, cancelled: off, wasCancelled: off }; }) };
        });
        mKind = c.kind;
      }
      mType = c ? (c.certType || 'training') : 'training';
      mMode = c ? (c.attendMode || 'onsite') : 'onsite';
      $('certFAgency').value = c ? (c.agency || '') : (internal ? (schoolName || '') : '');
      fTags = c ? (c.tags || []).slice(0, 5) : []; $('certTagIn').value = ''; paintTags(); // 2.48.9
      // 2.06.0: กลุ่มบริหารงาน / กลุ่มสาระฯ / ผู้รับผิดชอบ (เฉพาะภายใน)
      $('certIntMeta').hidden = !internal;
      var dv = c ? (c.department || '') : (certDepts.indexOf(myDept) !== -1 ? myDept : '');
      $('certFDept').innerHTML = '<option value="">— เลือกกลุ่มบริหารงาน —</option>' + certDepts.map(function (x) { return '<option value="' + escapeHtml(x) + '">' + escapeHtml(groupLabel(x)) + '</option>'; }).join('');
      $('certFDept').value = dv;
      $('certFSubj').innerHTML = '<option value="">— ไม่ระบุ —</option>' + certSubjs.map(function (x) { return '<option value="' + escapeHtml(x) + '">' + escapeHtml(x) + '</option>'; }).join('');
      $('certFSubj').value = c ? (c.subjectGroup || '') : '';
      respSel = c ? (c.responsible || []).map(function (x) { return x.id; }) : (me ? [me.id] : []);
      respNames = {}; (c ? c.responsible || [] : []).forEach(function (x) { respNames[x.id] = x.name; });
      renderCertResp();
      hasComp = !!c && mType === 'award' && (groups.length > 1 || groups.some(function (g) { return !!g.competition; }));
      if (groups.length > 3) groups.forEach(function (g) { g._min = true; }); GQ = ''; if ($('certGq')) $('certGq').value = ''; // 2.42.1
      renderTypeMode();
      // 1.67: เกียรติบัตรภายใน โรงเรียนเป็นผู้ออก — ไม่มีผู้รับ "โรงเรียน"
      $('certFKind').querySelector('[data-kind="school"]').hidden = internal && !(c && c.kind === 'school');
      setKind(c ? c.kind : 'student');
      fillDatalists();
      $('certActList').hidden = true;
      showModalEl($('certModal'));
    }
    function closeModal() { hideModalEl($('certModal')); }
    var respNames = {};
    function renderCertResp() {
      var nm = function (id) { var p = people.filter(function (x) { return x.id === id; })[0]; return p ? p.name : (respNames[id] || 'บัญชีที่ถูกระงับ/ลบ'); };
      if (!certRespTp) certRespTp = createTeacherPicker($('certRespPick'), { label: 'ผู้รับผิดชอบ', max: 20, users: function () { return people.map(function (p) { return { id: p.id, name: p.name }; }); }, onChange: function (L) { respSel = L.map(function (u) { return u.id; }); } });
      certRespTp.set(respSel.map(function (id) { return { id: id, name: nm(id) }; }));
    }
    var certRespTp = null; // 2.28.0
    function syncCertDate() { var v = $('certFDate').value; $('certFDateThai').textContent = v ? '(' + formatDateThai(v) + ')' : ''; }

    // ----- ชื่อกิจกรรม: รายการแนะนำ + เตือนชื่อคล้าย -----
    function acRender(listEl, items, onPick) {
      if (!items.length) { listEl.hidden = true; listEl.innerHTML = ''; return; }
      listEl.innerHTML = '<div class="cert-ac-h">ที่มีในระบบ (กดเลือกให้ชื่อตรงกัน)</div>' + items.map(function (it, i) {
        return '<button type="button" role="option" data-ac="' + i + '"><i class="fa-solid fa-flag" aria-hidden="true"></i><span>' + escapeHtml(it.name) + '</span><small>' + it.count + ' ใบ</small></button>';
      }).join('');
      listEl.hidden = false;
      listEl._pick = function (i) { onPick(items[i]); };
    }
    function actMatches(q) { var nq = normName(q); return activities.filter(function (a) { return !nq || normName(a.name).indexOf(nq) !== -1; }).slice(0, 8); }
    function showActList() { acRender($('certActList'), actMatches($('certFActivity').value), function (a) { $('certFActivity').value = a.name; simDecision = null; hideSimilar(); $('certActList').hidden = true; fillDatalists(); }); $('certFActivity').setAttribute('aria-expanded', String(!$('certActList').hidden)); }
    function hideSimilar() { $('certSimilar').hidden = true; $('certSimilar').innerHTML = ''; }
    function checkSimilar() {
      var typed = $('certFActivity').value.replace(/\s+/g, ' ').trim();
      if (simDecision === typed) { hideSimilar(); return false; }
      var sims = similarActivities(typed);
      if (!sims.length) { hideSimilar(); return false; }
      var el = $('certSimilar');
      el.innerHTML = '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div>มีชื่อคล้ายกันอยู่แล้ว:' + sims.map(function (a, i) {
        return '<div class="cert-sim-item"><b>' + escapeHtml(a.name) + '</b> <span class="hint">(' + a.count + ' ใบ)</span> <button type="button" class="cert-add-link" data-sim-use="' + i + '"><i class="fa-solid fa-check"></i> ใช้ชื่อนี้แทน</button></div>';
      }).join('') + '<button type="button" class="cert-keep" id="certSimKeep">ใช้ชื่อที่พิมพ์ "' + escapeHtml(typed) + '"</button></div>';
      el.hidden = false;
      el._sims = sims;
      return true;
    }

    // ----- ไฟล์ -----
    function okFile(f) { return /\.(pdf|jpe?g|png|webp)$/i.test(f.name) && (!f.type || /^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.type)); }
    function checkFile(f) {
      if (!okFile(f)) return '"' + f.name + '" ไม่ใช่ไฟล์ PDF/รูปภาพ (JPG/PNG/WEBP)';
      if (f.size > maxUploadBytes()) return '"' + f.name + '" ใหญ่เกิน ' + maxUploadLabel(); // 1.86
      return '';
    }
    function mimeOf(f) { return f.type || (/\.png$/i.test(f.name) ? 'image/png' : /\.webp$/i.test(f.name) ? 'image/webp' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : 'application/pdf'); }
    // jobs = [{itemId, file, label}] — อัปทีละไฟล์ คืนรายการที่ไม่สำเร็จ
    async function uploadJobs(certId, jobs, p, log, from) {
      var failed = [], base = from || 0, seg = (100 - base) / Math.max(1, jobs.length);
      for (var i = 0; i < jobs.length; i++) {
        var j = jobs[i], s0 = base + i * seg, head = (jobs.length > 1 ? (i + 1) + '/' + jobs.length + ': ' : '') + j.label;
        if (j.done) continue; // 1.85: ส่งใหม่ — ข้ามไฟล์ที่สำเร็จแล้ว
        try {
          p.setProgress(s0 + seg * 0.02, 'กำลังเตรียม ' + head);
          var fp = await apiCall('certItemFilePrepare', Object.assign({ certId: certId, itemId: j.itemId, fileName: j.file.name, mimeType: mimeOf(j.file), fileSize: j.file.size }, directUploadParams()));
          var u = await sendPreparedFileProgress(fp, j.file, p, s0 + seg * 0.08, s0 + seg * 0.9, 'กำลังอัปโหลดไฟล์ของ ' + head + ' (' + formatBytes(j.file.size) + ')', { mimeType: mimeOf(j.file) }); // 1.86
          p.setProgress(s0 + seg * 0.94, 'กำลังบันทึก ' + head);
          await apiCall('certItemFileFinalize', { certId: certId, itemId: j.itemId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, originalName: j.file.name, mimeType: mimeOf(j.file), log: !!log, via: u.via, fallbackReason: u.fallbackReason || '' });
          j.done = true;
        } catch (err) { failed.push(j.label + ': ' + (err && err.message)); }
        p.setProgress(s0 + seg);
      }
      return failed;
    }

    // ----- บันทึก -----
    function payloadGroups() {
      // ตัดแถวว่าง (ลำดับต้องตรงกับที่ Worker สร้างรายการ) และเก็บคู่ (คน -> ไฟล์ใหม่) ไว้อัปหลังบันทึก
      var flat = [];
      var gs = groups.filter(function (g) { return !(g.people.some(function (p) { return p.cancelled; }) && !g.people.some(personFilled)); }).map(function (g) { // 1.87: รายการที่เหลือแต่คนที่ยกเลิก = ไม่ส่ง
        var ps = g.people.filter(personFilled);
        ps.forEach(function (p) { flat.push(p); });
        return { competition: g.competition.replace(/\s+/g, ' ').trim(), award: g.award.replace(/\s+/g, ' ').trim(), place: String(g.place || '').replace(/\s+/g, ' ').trim(), coaches: coachOn() ? (g.coaches || []) : [], awardLevel: String(g.awardLevel || '').replace(/\s+/g, ' ').trim(),
          people: ps.map(function (p) { return p.blank ? { id: p.id || '', blank: true } : { id: p.id || '', name: (p.name || '').trim(), cls: (p.cls || '').trim(), userId: p.typed ? '' : (p.userId || ''), typed: !!p.typed, role: String(p.role || '').trim(), code: p.code || '' }; }) };
      });
      return { groups: gs, flat: flat };
    }
    async function onSubmit(ev) {
      ev.preventDefault();
      showErr(''); tried = true;
      $('certActList').hidden = true;
      var head = { academicYear: $('certFYear').value.trim(), semester: $('certFSem').value, activity: $('certFActivity').value.replace(/\s+/g, ' ').trim(), certDate: $('certFDate').value,
        certType: mType, agency: $('certFAgency').value.replace(/\s+/g, ' ').trim(), attendMode: mMode };
      if (mKind === 'room') groups.forEach(function (g) { g.people.forEach(function (p) { p.name = roomName(p.name); }); });
      var pg = payloadGroups();
      renderGroups();
      if (!/^\d{4}$/.test(head.academicYear)) return showErr('กรุณากรอกปีการศึกษา (พ.ศ. 4 หลัก เช่น 2569)');
      if (!head.activity) return showErr(mType === 'award' ? 'กรุณากรอกชื่อผลงาน/รางวัล' : 'กรุณากรอกชื่อกิจกรรม/โครงการ/หลักสูตร');
      if (!head.agency) { $('certFAgency').focus(); return showErr('กรุณากรอกหน่วยงาน'); }
      if (mScope === 'internal') { // 2.06.0
        head.department = $('certFDept').value; head.subjectGroup = $('certFSubj').value; head.responsibleIds = respSel.slice();
        if (!head.department && !(editing && !editing.department)) { $('certFDept').focus(); return showErr('กรุณาเลือกกลุ่มบริหารงาน'); }
      }
      if (!head.certDate) return showErr('กรุณาเลือกวันที่ตามเกียรติบัตร');
      if (!pg.groups.length) return showErr('ยกเลิกผู้รับครบทุกคนแล้ว — ถ้าไม่ใช้เกียรติบัตรชุดนี้ ให้ปิดหน้าต่างแล้วกด "ยกเลิก" ทั้งชุดในรายการ'); // 1.87
      var newCancel = []; groups.forEach(function (g) { g.people.forEach(function (p) { if (p.cancelled && !p.wasCancelled) newCancel.push(p); }); });
      if (newCancel.some(function (p) { return !!p.file; }) && !(await askConfirm('ยกเลิก ' + newCancel.length + ' คน — ไฟล์เกียรติบัตรของคนที่ยกเลิกจะย้ายลงถังขยะ (นำกลับมาใช้ภายหลังได้ เลขที่เดิม แต่ต้องอัปไฟล์ใหม่)', 'ยืนยันการยกเลิก'))) return;
      for (var gi = 0; gi < pg.groups.length; gi++) if (!pg.groups[gi].people.length) return showErr('รายการแข่งขันที่ ' + (gi + 1) + ' ยังไม่มีผู้รับเกียรติบัตร' + (mKind === 'teacher' ? ' (เลือกครู)' : mKind === 'student' ? ' (กรอกชื่อนักเรียน)' : mKind === 'room' ? ' (เลือกห้องเรียน)' : ''));
      if (mScope === 'external') {
        var miss = pg.flat.filter(function (p) { return !p.newFile && !p.file; }).length;
        if (miss) return showErr('เกียรติบัตรภายนอกต้องแนบไฟล์ให้ครบทุกคน — ยังขาด ' + miss + ' คน (กด "เลือกไฟล์" ท้ายชื่อ)');
      }
      if (checkSimilar()) { $('certSimilar').scrollIntoView({ block: 'nearest' }); return showErr('มีชื่อกิจกรรมคล้ายกันอยู่แล้ว — กรุณาเลือก "ใช้ชื่อนี้แทน" หรือ "ใช้ชื่อที่พิมพ์" ก่อนบันทึก'); }
      addTagFromInput(); var payload = Object.assign({ scope: mScope, kind: mKind, groups: pg.groups, tags: fTags.slice() }, head);
      var nUp = pg.flat.filter(function (p) { return p.newFile; }).length;
      var wasEdit = !!editing, sc = mScope;
      var run = null; // 1.85: ส่งใหม่ — ใช้รายการที่บันทึกแล้ว ไม่สร้างเกียรติบัตรซ้ำ · อัปเฉพาะไฟล์ที่ยังไม่สำเร็จ
      var r = await withProgress(wasEdit ? 'กำลังบันทึก...' : (sc === 'internal' ? 'กำลังจองเลขและบันทึก...' : 'กำลังเพิ่มเกียรติบัตร...'), async function (p) {
        if (!run) {
          p.setProgress(1, sc === 'internal' && !wasEdit ? 'กำลังจองเลขที่เกียรติบัตร' : 'กำลังบันทึกข้อมูล');
          var res0 = wasEdit ? await apiCall('certUpdate', Object.assign({ certId: editing.id }, payload)) : await apiCall('certCreate', payload);
          var jobs0 = [];
          (res0.items || []).forEach(function (it, i) { var pp = pg.flat[i]; if (pp && pp.newFile) jobs0.push({ itemId: it.id, file: pp.newFile, label: (pp.name || (people.filter(function (x) { return x.id === pp.userId; })[0] || {}).name || it.certNo || 'ยังไม่ระบุชื่อ') }); });
          run = { res: res0, certId: wasEdit ? editing.id : res0.certId, jobs: jobs0, published: false };
        }
        var res = run.res, certId = run.certId, jobs = run.jobs;
        var failed = jobs.length ? await uploadJobs(certId, jobs, p, wasEdit, 5) : [];
        if (!wasEdit && sc === 'external' && !run.published) {
          if (failed.length === jobs.length) {
            try { await apiCall('certDelete', { certId: certId }); } catch (e) { /* รายการค้างถูกลบเองภายใน 1 ชั่วโมง */ }
            run = null; // ส่งใหม่ = สร้างรายการใหม่
            throw Object.assign(new Error('อัปโหลดไฟล์ไม่สำเร็จ — ' + failed.join('; ')), { retryLabel: 'ส่งใหม่' });
          }
          await apiCall('certPublish', { certId: certId });
          run.published = true;
        }
        expanded[certId] = true;
        if (failed.length) throw Object.assign(new Error('บันทึกแล้ว แต่อัปไฟล์ไม่สำเร็จ ' + failed.length + '/' + jobs.length + ' ไฟล์ — ' + failed.join('; ')), { retryLabel: 'ส่งใหม่ ' + failed.length + ' ไฟล์' });
        if (sc === 'internal' && mTpl.id !== ((editing && editing.tplId) || '')) { try { await apiCall('certSetTpl', { certId: certId, tplId: mTpl.id }); } catch (e) { /* เลือกใหม่ตอนสร้างไฟล์ได้ */ } }
        if (res.metaSkipped) showToast('บันทึกแล้ว แต่ยังไม่ได้เก็บกลุ่มบริหารงาน/ผู้รับผิดชอบ — ผู้ดูแลต้องรัน SQL ชุดที่ 41 ก่อน', true);
        if (res.driveSynced === false) showToast('บันทึกข้อมูลแล้ว แต่ยังเปลี่ยนชื่อไฟล์ใน Google Drive ไม่ครบ', true);
        return res;
      }, { successLabel: wasEdit ? 'บันทึกแล้ว' : (sc === 'internal' ? 'จองเลขและบันทึกแล้ว' : 'เพิ่มเกียรติบัตรแล้ว'), upload: nUp > 0 });
      if (scope !== sc) { scope = sc; try { localStorage.setItem(TAB_KEY, scope); } catch (e) { /* ไม่เป็นไร */ } }
      closeModal();
      await load();
      if (!r.ok) showToast(r.error && r.error.message, true);
    }

    // ----- อัป/เปลี่ยนไฟล์ทีละคนจากรายการ -----
    var itemTarget = null;
    async function uploadOne(file) {
      var t = itemTarget; itemTarget = null;
      if (!t) return;
      var err = checkFile(file); if (err) return showToast(err, true);
      var r = await withProgress('กำลังอัปไฟล์...', async function (p) {
        var failed = await uploadJobs(t.c.id, [{ itemId: t.it.id, file: file, label: t.it.name }], p, true, 0);
        if (failed.length) throw new Error(failed[0]);
        return true;
      }, { successLabel: 'อัปไฟล์ของ ' + t.it.name + ' แล้ว', upload: true });
      expanded[t.c.id] = true;
      if (r.ok) await load();
    }

    // ================= แชร์ลิงก์ =================
    var shareUrl = '';
    function openShare(c) {
      var base = publicBase(); shareCert = c || null;
      if (c) shareUrl = base + '?a=' + encodeURIComponent(c.activity) + '&y=' + encodeURIComponent(c.academicYear);
      else shareUrl = base;
      var n = c ? certs.filter(function (x) { return (x.kind === 'student' || x.kind === 'room') && x.status === 'complete' && x.activity === c.activity && x.academicYear === c.academicYear; }).reduce(function (s, x) { return s + activeItems(x).length; }, 0) : 0;
      $('certShareTitle').innerHTML = '<i class="fa-solid ' + (c ? 'fa-share-nodes' : 'fa-magnifying-glass') + '" aria-hidden="true"></i> ' + (c ? 'แชร์ลิงก์ดาวน์โหลดเกียรติบัตรของกิจกรรม' : 'ลิงก์หน้าค้นหาเกียรติบัตร');
      $('certShareSub').textContent = c ? c.activity + ' · ปีการศึกษา ' + c.academicYear + ' · ' + n + ' ใบ' : 'หน้าสาธารณะ ไม่ต้องล็อกอิน — นักเรียนพิมพ์ชื่อหรือเลขที่เกียรติบัตรเพื่อค้นหาและดาวน์โหลด';
      $('certShareHint').textContent = c ? 'เปิดลิงก์แล้วเห็นรายชื่อนักเรียนและห้องเรียนที่ได้รับในกิจกรรมนี้ จัดตามรายการแข่งขัน · ไม่แสดงเกียรติบัตรครู' : 'แสดงเฉพาะเกียรติบัตรนักเรียนที่อัปไฟล์แล้ว · ไม่มีรายการทั้งหมดให้เลื่อนดู ต้องค้นหาเท่านั้น';
      var shown; try { shown = decodeURI(shareUrl); } catch (e) { shown = shareUrl; }
      $('certShareLink').textContent = shown; $('certShareLink').title = shown;
      $('certShareOpen').href = shareUrl;
      var box = $('certShareQr'); box.innerHTML = '';
      try { qrLogo(box, shareUrl, 168); } catch (e) { box.textContent = 'สร้าง QR ไม่ได้'; }
      showModalEl($('certShareModal'));
    }
    // 2.45.7: ปรับแต่ง QR / โปสเตอร์ — หน้าค้นหาเกียรติบัตร หรือดาวน์โหลดของกิจกรรมนี้ (QrStudio)
    var shareCert = null;
    $('certShareStudio').addEventListener('click', function () {
      var c = shareCert, base = publicBase(), T = [{ key: 'search', label: 'หน้าค้นหาเกียรติบัตร', sub: 'นักเรียน / ครู ค้นชื่อแล้วดาวน์โหลด', icon: 'fa-magnifying-glass', color: '#d97706', url: base, tag: 'ค้นหา / ดาวน์โหลดเกียรติบัตร', meta: 'พิมพ์ชื่อ-สกุล แล้วกดดาวน์โหลด', hint: 'สแกน QR ด้วยกล้องมือถือ ไม่ต้องล็อกอิน', cap: 'สแกนค้นหาเกียรติบัตร' }];
      if (c) T.push({ key: 'act', label: 'เกียรติบัตรกิจกรรมนี้', sub: c.activity + ' · ปีการศึกษา ' + c.academicYear, icon: 'fa-award', color: '#7c3aed', url: shareUrl, title: c.activity, tag: 'ดาวน์โหลดเกียรติบัตร', meta: c.activity + ' · ปีการศึกษา ' + c.academicYear, hint: 'สแกน QR → หาชื่อตัวเอง → ดาวน์โหลด', cap: 'สแกนรับเกียรติบัตร' });
      hideModalEl($('certShareModal'));
      QrStudio.open({ title: c ? c.activity : 'คลังเกียรติบัตร', webIcon: 'icons/app-certs-192.png', targets: T, start: c ? 'act' : 'search', head: { title: c ? c.activity : 'เกียรติบัตรออนไลน์', sub: c ? 'ปีการศึกษา ' + c.academicYear : 'ค้นหาและดาวน์โหลดเกียรติบัตร', emoji: '🏅', color: c ? '#7c3aed' : '#d97706', pat: 'confetti', school: 'คลังเกียรติบัตร' } });
    });
    function copyText(t, okMsg) {
      try { navigator.clipboard.writeText(t).then(function () { showToast(okMsg); }, function () { showToast('คัดลอกไม่สำเร็จ ลองคัดลอกด้วยตนเอง', true); }); }
      catch (e) { showToast('คัดลอกไม่สำเร็จ ลองคัดลอกด้วยตนเอง', true); }
    }
    function embedCode() { return '<iframe src="' + shareUrl + (shareUrl.indexOf('?') === -1 ? '?' : '&') + 'embed=1" width="100%" height="640" style="border:0;" title="เกียรติบัตร" loading="lazy"></iframe>'; }
    function downloadQr() {
      var box = $('certShareQr'), cv = box.querySelector('canvas'), img = box.querySelector('img');
      var src = cv ? cv.toDataURL('image/png') : (img ? img.src : '');
      if (!src) return;
      var a = document.createElement('a'); a.href = src; a.download = 'qr-เกียรติบัตร.png'; document.body.appendChild(a); a.click(); a.remove();
    }

    // ================= 2.44.2: จับคู่ครูผู้ฝึกสอน ↔ ผลงานนักเรียน =================
    var CO = null;
    function coachBtnOk(c) { return c.kind === 'teacher' && c.certType === 'award' && c.status === 'complete' && (c.items || []).some(function (it) { return it.status === 'active' && /ฝึกสอน|ผู้สอน|โค้ช/.test(it.role || '') && (canMerge || (me && it.userId === me.id)); }); }
    function coachModal() {
      var m = $('certCoachModal');
      if (!m) {
        m = document.createElement('div'); m.className = 'modal-backdrop'; m.id = 'certCoachModal'; m.hidden = true;
        m.innerHTML = '<div class="modal-box modal-box-wide" style="text-align:left"><button type="button" class="modal-close-x" data-co-x aria-label="ปิด">✕</button><h3><i class="fa-solid fa-link" aria-hidden="true"></i> จับคู่ครูผู้ฝึกสอนกับผลงานนักเรียน</h3>' +
          '<p class="hint" style="margin-top:-6px">เทียบเกียรติบัตรครูบทบาท "ครูผู้ฝึกสอน" กับรายการแข่งขันในเกียรติบัตรนักเรียนของกิจกรรมเดียวกัน · ติ๊กคู่ที่ถูกแล้วกดบันทึก → ผลงานไปขึ้นในหน้าผลงานครู หัวข้อ "ผลงานนักเรียน"</p>' +
          '<div id="coTop" class="co-top"></div><div id="coErr" class="error-box" hidden></div><div id="coBody" class="co-body"></div>' +
          '<div class="modal-actions"><button type="button" class="btn btn-primary" data-co-save disabled><i class="fa-solid fa-link"></i> บันทึกการจับคู่</button><button type="button" class="btn btn-ghost btn-close" data-co-x>ปิด</button></div></div>';
        document.body.appendChild(m);
        m.addEventListener('click', async function (e) {
          var t = e.target;
          if (t.closest('[data-co-x]') || t === m) { hideModalEl(m); return; }
          if (t.closest('[data-co-scan]')) { coachScan(); return; }
          var rm = t.closest('[data-co-rm]');
          if (rm) {
            if (!(await askConfirm('เอา ' + escapeHtml(rm.getAttribute('data-n')) + ' ออกจากครูผู้ฝึกสอนของรายการนี้?', 'เอาออก'))) return;
            var r = await withProgress('กำลังบันทึก', function () { return apiCall('certCoachLink', { links: [{ key: rm.getAttribute('data-co-rm'), userId: rm.getAttribute('data-u'), remove: true }] }); }, { successLabel: 'เอาออกแล้ว' });
            if (r.ok) { CO.dirty = true; coachScan(); } return;
          }
          if (t.closest('[data-co-save]')) {
            var links = Array.prototype.filter.call(m.querySelectorAll('[data-co-k]:checked:not(:disabled)'), function () { return true; }).map(function (x) { return { key: x.getAttribute('data-co-k'), userId: x.getAttribute('data-u') }; });
            if (!links.length) return;
            var r2 = await withProgress('กำลังบันทึกการจับคู่', function () { return apiCall('certCoachLink', { links: links }); }, { successLabel: 'จับคู่แล้ว ' + links.length + ' รายการ' });
            if (r2.ok) { CO.dirty = true; coachScan(); }
          }
        });
        m.addEventListener('change', function (e) {
          if (e.target.id === 'coSAct') { CO.sAct = e.target.value; coachScan(); return; }
          if (e.target.id === 'coAct' || e.target.id === 'coYear') { CO.act = $('coAct').value; CO.year = $('coYear').value; CO.sAct = ''; coachScan(); return; }
          coSaveState();
        });
      }
      return m;
    }
    function coSaveState() { var m = $('certCoachModal'), n = m.querySelectorAll('[data-co-k]:checked:not(:disabled)').length, b = m.querySelector('[data-co-save]'); b.disabled = !n; b.innerHTML = '<i class="fa-solid fa-link"></i> บันทึกการจับคู่' + (n ? ' (' + n + ')' : ''); }
    function openCoach(c) {
      var m = coachModal();
      CO = { certId: c ? c.id : '', act: c ? c.activity : '', year: c ? c.academicYear : (selYear || (curTerm ? String(curTerm.year) : '')), sAct: '', dirty: false };
      if (!c) { // เจ้าหน้าที่: เลือกกิจกรรมของเกียรติบัตรครู (ผลงาน/รางวัล)
        var acts = {}; certs.forEach(function (x) { if (x.kind === 'teacher' && x.certType === 'award' && x.status === 'complete') acts[x.activity] = 1; });
        var L = Object.keys(acts).sort(); if (!CO.act) CO.act = L[0] || '';
        $('coTop').innerHTML = '<label>กิจกรรม (เกียรติบัตรครู)<select id="coAct">' + (L.length ? L.map(function (a) { return '<option' + (a === CO.act ? ' selected' : '') + '>' + escapeHtml(a) + '</option>'; }).join('') : '<option value="">— ยังไม่มีเกียรติบัตรครูประเภทผลงาน/รางวัล —</option>') + '</select></label>' +
          '<label>ปีการศึกษา<input id="coYear" maxlength="4" value="' + escapeHtml(CO.year) + '" style="width:90px"></label><span id="coS"></span>';
      } else $('coTop').innerHTML = '<div><b>' + escapeHtml(c.activity) + '</b> <span class="hint">ปีการศึกษา ' + escapeHtml(c.academicYear) + '</span></div><span id="coS"></span>';
      showModalEl(m); coachScan();
    }
    async function coachScan() {
      var b = $('coBody'); b.innerHTML = '<div class="loading">กำลังเทียบรายการ...</div>'; $('coErr').hidden = true;
      if (!CO.certId && !CO.act) { b.innerHTML = '<div class="hint">เลือกกิจกรรมก่อน</div>'; return; }
      var d; try { d = await apiCall('certCoachScan', CO.certId ? { certId: CO.certId, sActivity: CO.sAct } : { activity: CO.act, year: CO.year, sActivity: CO.sAct }); }
      catch (e) { b.innerHTML = ''; $('coErr').textContent = e.message; $('coErr').hidden = false; return; }
      CO.sAct = d.sActivity;
      $('coS').innerHTML = '<label>เทียบกับเกียรติบัตรนักเรียน<select id="coSAct">' + (d.sActivities.length ? '' : '<option value="">— ไม่มีเกียรติบัตรนักเรียนปีนี้ —</option>') + d.sActivities.map(function (a) { return '<option' + (a === d.sActivity ? ' selected' : '') + '>' + escapeHtml(a) + '</option>'; }).join('') + '</select></label>';
      if (!d.sActivity) { b.innerHTML = '<div class="hint co-empty">ไม่พบเกียรติบัตรนักเรียน (ผลงาน/รางวัล) ของกิจกรรมนี้ในปีการศึกษา ' + escapeHtml(d.year) + ' — ลงเกียรติบัตรนักเรียนก่อน หรือเลือกชื่อกิจกรรมฝั่งนักเรียนเอง</div>'; coSaveState(); return; }
      var grp = { exact: [], near: [], none: [] }; d.teachers.forEach(function (t) { grp[t.status].push(t); });
      var cand = function (t, c, auto) {
        var lab = escapeHtml(c.comp || '(ไม่มีชื่อรายการ)') + (c.award || c.place ? ' <span class="hint">' + escapeHtml([c.award, c.place].filter(Boolean).join(' · ')) + '</span>' : '') + ' <span class="hint">· ' + c.n + ' คน</span>' + (c.score < 100 ? ' <span class="co-sc">' + c.score + '%</span>' : '');
        return '<label class="co-c' + (c.linked ? ' on' : '') + '"><input type="checkbox" data-co-k="' + escapeHtml(c.key) + '" data-u="' + escapeHtml(t.userId) + '"' + (c.linked ? ' checked disabled' : auto ? ' checked' : '') + '> <span>' + lab +
          (c.linked ? ' <span class="co-ok"><i class="fa-solid fa-circle-check"></i> จับคู่แล้ว</span> <button type="button" class="cert-add-link" data-co-rm="' + escapeHtml(c.key) + '" data-u="' + escapeHtml(t.userId) + '" data-n="' + escapeHtml(t.name) + '">เอาออก</button>' : '') + '</span></label>';
      };
      var row = function (t, auto) { return '<div class="co-t"><div class="co-h"><b>' + escapeHtml(t.name) + '</b> <span class="hint">ครูผู้ฝึกสอน · ' + escapeHtml(t.comp || '(ไม่มีชื่อรายการ)') + '</span></div>' + (t.cands.length ? t.cands.map(function (c) { return cand(t, c, auto); }).join('') : '') + '</div>'; };
      var sec = function (cls, ic, title, hint, body) { return '<div class="co-sec ' + cls + '"><div class="co-st"><i class="fa-solid ' + ic + '"></i> ' + title + ' <small>' + hint + '</small></div>' + body + '</div>'; };
      var h = '';
      if (!d.teachers.length) h += '<div class="hint co-empty">ไม่พบเกียรติบัตรครูบทบาท "ครูผู้ฝึกสอน" ' + (d.staff ? 'ของกิจกรรมนี้' : 'ในชื่อของคุณ ในกิจกรรมนี้') + '</div>';
      if (grp.exact.length) h += sec('ex', 'fa-circle-check', 'ตรงกัน ' + grp.exact.length, 'ชื่อรายการเหมือนกัน — ติ๊กไว้ให้แล้ว', grp.exact.map(function (t) { return row(t, true); }).join(''));
      if (grp.near.length) h += sec('nr', 'fa-circle-question', 'ใกล้เคียง ' + grp.near.length, 'ชื่อคล้ายกัน — ตรวจแล้วติ๊กเอง', grp.near.map(function (t) { return row(t, false); }).join(''));
      if (grp.none.length) h += sec('no', 'fa-circle-minus', 'ไม่พบคู่ ' + grp.none.length, 'ไม่มีรายการนักเรียนที่ชื่อคล้ายกัน — ตรวจชื่อรายการทั้งสองฝั่ง', grp.none.map(function (t) { return '<div class="co-t"><b>' + escapeHtml(t.name) + '</b> <span class="hint">· ' + escapeHtml(t.comp || '(ไม่มีชื่อรายการ)') + '</span></div>'; }).join(''));
      if (d.orphan.length) h += sec('or', 'fa-user-graduate', 'รายการนักเรียนที่ยังไม่มีครูผู้ฝึกสอน ' + d.orphan.length, 'ใส่เองได้ที่ "แก้ไข / เพิ่มคน" ของเกียรติบัตรนักเรียน', '<div class="co-or">' + d.orphan.map(function (g) { return '<div>' + escapeHtml(g.comp || '(ไม่มีชื่อรายการ)') + ' <span class="hint">' + escapeHtml([g.award, g.place].filter(Boolean).join(' · ')) + ' · ' + g.n + ' คน</span></div>'; }).join('') + '</div>');
      b.innerHTML = h; coSaveState();
    }
    // ================= จัดการชื่อกิจกรรม (รวมชื่อ) =================
    var mergePicked = {}, mergeField = 'activity';
    var MERGE_LABEL = { activity: 'ชื่อกิจกรรม/ผลงาน', agency: 'หน่วยงาน', level: 'ระดับรางวัล' };
    function mergeSource() { return mergeField === 'agency' ? agencies : mergeField === 'level' ? levels : activities; }
    function renderMerge() {
      var q = normName($('certMergeSearch').value);
      Array.prototype.forEach.call(document.querySelectorAll('#certMergeTabs [data-mf]'), function (b) { var on = b.getAttribute('data-mf') === mergeField; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
      $('certMergeList').innerHTML = mergeSource().filter(function (a) { return !q || normName(a.name).indexOf(q) !== -1; }).map(function (a) {
        return '<div class="cert-merge-item"><label><input type="checkbox" data-merge="' + escapeHtml(a.name) + '"' + (mergePicked[a.name] ? ' checked' : '') + ' /> <span>' + escapeHtml(a.name) + '</span></label><small>' + a.count + (mergeField === 'agency' ? ' ชุด' : ' ใบ') + '</small>' +
          '<button type="button" class="cert-add-link" data-merge-to="' + escapeHtml(a.name) + '">ใช้เป็นชื่อหลัก</button></div>';
      }).join('') || '<div class="hint" style="padding:8px;">ไม่พบ' + MERGE_LABEL[mergeField] + '</div>';
      var from = Object.keys(mergePicked).filter(function (k) { return mergePicked[k] && k !== $('certMergeTo').value.trim(); });
      $('certMergeSave').disabled = !from.length || !$('certMergeTo').value.trim();
    }
    function openMerge() { mergeField = 'activity'; mergePicked = {}; $('certMergeSearch').value = ''; $('certMergeTo').value = ''; $('certMergeError').hidden = true; renderMerge(); showModalEl($('certMergeModal')); }
    async function saveMerge() {
      var to = $('certMergeTo').value.replace(/\s+/g, ' ').trim();
      var from = Object.keys(mergePicked).filter(function (k) { return mergePicked[k] && k !== to; });
      if (!from.length || !to) return;
      var n = mergeSource().filter(function (a) { return from.indexOf(a.name) !== -1; }).reduce(function (s, a) { return s + a.count; }, 0);
      var ok = await askConfirm('รวม' + MERGE_LABEL[mergeField] + ' ' + from.length + ' ชื่อ (' + n + ' ' + (mergeField === 'agency' ? 'ชุด' : 'ใบ') + ') เป็น "' + to + '"?', 'ยืนยันการรวมชื่อ');
      if (!ok) return;
      var r = await withProgress('กำลังรวมชื่อ...', function () { return apiCall('certRenameActivity', { field: mergeField, from: from, to: to }); }, { successLabel: 'รวม' + MERGE_LABEL[mergeField] + 'แล้ว' });
      if (r.ok) { hideModalEl($('certMergeModal')); await load(); }
      else { $('certMergeError').textContent = r.error.message; $('certMergeError').hidden = false; }
    }

    if (session) {
      mountChrome('certs');
      $('certAddIntBtn').addEventListener('click', function () { openModal('internal', null); });
      $('certAddExtBtn').addEventListener('click', function () { openModal('external', null); });
      $('certShareAllBtn').addEventListener('click', function () { openShare(null); });
      $('certStudioBtn').addEventListener('click', function () { if (window.CertTpl) CertTpl.pick({ studio: true, title: 'สตูดิโอเกียรติบัตร' }); else showToast('โหลดตัวสร้างเทมเพลตไม่สำเร็จ', true); }); // 2.45.1
      $('certTplPick').addEventListener('click', async function (ev) { if (ev.target.closest('[data-tpk]')) { var tp = await CertTpl.pick({ title: 'เทมเพลตของชุดนี้' }); if (tp) { mTpl = { id: tp.id, name: tp.name }; renderTplPick(); } } else if (ev.target.closest('[data-tpc]')) { mTpl = { id: '', name: '' }; renderTplPick(); } });
      $('certMergeBtn').addEventListener('click', openMerge);
      $('certPendingAlert').addEventListener('click', function (e) {
        if (!e.target.closest('#certPendingShow')) return;
        $('certMine').value = 'pending';
        var first = pendingMine[0];
        if (first && first.scope !== scope) scope = first.scope;
        var ys = pendingMine.map(function (x) { return x.academicYear; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        $('certActivity').value = ''; $('certSem').value = ''; $('certTag').value = ''; kindFilter = '';
        loadYear(ys.length === 1 ? ys[0] : '');
      });
      $('certTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-scope]'); if (!b) return; scope = b.getAttribute('data-scope'); try { localStorage.setItem(TAB_KEY, scope); } catch (x) { /* ไม่เป็นไร */ } fillFilters(); rerender(); });
      // 1.87: ทะเบียนเกียรติบัตร
      $('rgKey').addEventListener('change', function () { reg.key = this.value; showRegister(); });
      ['rgKind', 'rgShowCancel'].forEach(function (id) { $(id).addEventListener('change', renderRegister); });
      $('rgQ').addEventListener('input', debounce(renderRegister, 200));
      $('rgXlsx').addEventListener('click', rgExportXlsx);
      $('rgPrint').addEventListener('click', rgPrint);
      $('rgPdf').addEventListener('click', rgExportPdf);
      $('certKindSeg').addEventListener('click', function (e) { var b = e.target.closest('button[data-kind]'); if (!b) return; kindFilter = b.getAttribute('data-kind'); rerender(); });
      $('certSearch').addEventListener('input', debounce(rerender, 200));
      ['certActivity', 'certSem', 'certTag', 'certMine'].forEach(function (id) { $(id).addEventListener('change', rerender); });
      // 2.48.9: แท็กในฟอร์ม
      $('certTagIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTagFromInput(); } else if (e.key === 'Backspace' && !this.value && fTags.length) { fTags.pop(); paintTags(); } });
      $('certTagIn').addEventListener('blur', addTagFromInput);
      $('certTagBox').addEventListener('click', function (e) { var d = e.target.closest('[data-tag-del]'); if (d) { fTags.splice(+d.getAttribute('data-tag-del'), 1); paintTags(); return; } if (e.target === this || e.target.id === 'certTagChips') $('certTagIn').focus(); });
      $('certTagSug').addEventListener('click', function (e) { var b = e.target.closest('[data-tag-add]'); if (b) addTag(b.getAttribute('data-tag-add')); });
      $('certRoot').addEventListener('click', function (e) { var t = e.target.closest('[data-ctag]'); if (!t) return; e.stopPropagation(); var v = t.getAttribute('data-ctag'); var sel = $('certTag'); if (![].some.call(sel.options, function (o) { return o.value === v; })) return; sel.value = sel.value === v ? '' : v; rerender(); }, true);
      $('certYear').addEventListener('change', function () { loadYear(this.value); });
      $('certYearHint').addEventListener('click', function (e) { if (e.target.closest('#certSearchAllYears')) { $('certYear').value = ''; loadYear(''); } });
      // ----- ฟอร์ม -----
      $('certForm').addEventListener('submit', onSubmit);
      $('certCancel').addEventListener('click', closeModal);
      $('certCloseX').addEventListener('click', closeModal);
      $('certFKind').addEventListener('click', function (e) { var b = e.target.closest('button[data-kind]'); if (b && !b.disabled && !editing) setKind(b.getAttribute('data-kind')); });
      $('certFActivity').addEventListener('input', function () { simDecision = null; hideSimilar(); showActList(); });
      $('certFActivity').addEventListener('focus', showActList);
      $('certFActivity').addEventListener('blur', function () { setTimeout(function () { $('certActList').hidden = true; $('certFActivity').setAttribute('aria-expanded', 'false'); checkSimilar(); fillDatalists(); }, 180); });
      $('certActList').addEventListener('mousedown', function (e) { e.preventDefault(); });
      $('certActList').addEventListener('click', function (e) { var b = e.target.closest('[data-ac]'); if (b && $('certActList')._pick) $('certActList')._pick(Number(b.getAttribute('data-ac'))); });
      $('certSimilar').addEventListener('click', function (e) {
        var u = e.target.closest('[data-sim-use]');
        if (u) { var a = $('certSimilar')._sims[Number(u.getAttribute('data-sim-use'))]; $('certFActivity').value = a.name; simDecision = a.name; hideSimilar(); showErr(''); fillDatalists(); return; }
        if (e.target.closest('#certSimKeep')) { simDecision = $('certFActivity').value.replace(/\s+/g, ' ').trim(); hideSimilar(); showErr(''); }
      });
      $('certFYear').addEventListener('input', debounce(renderGroups, 200));
      $('certFSem').addEventListener('change', renderGroups);
      $('certFDate').addEventListener('input', function () { syncCertDate(); if (mScope === 'internal' && numbering.yearMode === 'be') refreshNumbers(); });
      $('certFType').addEventListener('click', function (e) { var b = e.target.closest('[data-type]'); if (b) setType(b.getAttribute('data-type')); });
      // 2.06.0: ผู้รับผิดชอบ
      $('certFMode').addEventListener('click', function (e) { var b = e.target.closest('[data-mode]'); if (b) { mMode = b.getAttribute('data-mode'); renderTypeMode(); } });
      $('certCompTg').addEventListener('click', function (e) { var b = e.target.closest('[data-comp]'); if (b) setHasComp(b.getAttribute('data-comp') === '1'); });
      $('certAddGroup').addEventListener('click', function () {
        var p = newPerson(); if (mKind === 'teacher' && me) p.userId = me.id;
        if (groups.length >= 3) groups.forEach(function (g) { g._min = true; }); groups.push({ competition: '', award: '', place: '', people: [p] }); renderGroups(); // 2.42.1: รายการใหม่ขยาย · ที่เหลือย่อ
        var gEl = $('certGroups').querySelector('[data-g-comp="' + (groups.length - 1) + '"]'); if (gEl) gEl.focus();
      });
      var G = $('certGroups');
      // 1.86.3: ออกจากช่องชั้น/ห้อง = แสดงตามรูปแบบที่จัดแล้ว (51 → 5/1) · ค่าที่ไม่ใช่ชั้นมัธยม (เช่น ป.6) ซ่อน "ม."
      G.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('cert-gmin')) { e.preventDefault(); e.target.click(); } });
      G.addEventListener('keydown', function (e) { // 2.42.0: เลือกนักเรียนด้วยคีย์บอร์ด
        if (!AC.el || !e.target.hasAttribute('data-p-name')) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!AC.L.length) return; AC.i = (AC.i + (e.key === 'ArrowDown' ? 1 : -1) + AC.L.length) % AC.L.length; Array.prototype.forEach.call(AC.el.querySelectorAll('[data-ac-i]'), function (b, i) { b.classList.toggle('on', i === AC.i); if (i === AC.i) b.scrollIntoView({ block: 'nearest' }); }); }
        else if (e.key === 'Enter') { if (AC.L.length) { e.preventDefault(); acPick(AC.i); } }
        else if (e.key === 'Escape') acClose();
      });
      document.addEventListener('scroll', function (e) { if (AC.el && !AC.el.contains(e.target)) acClose(); }, true); window.addEventListener('resize', function () { acClose(); });
      G.addEventListener('focusin', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-p-name') && mKind === 'student') ensureStu(); });
      G.addEventListener('focusout', function (e) {
        if (e.target.hasAttribute && e.target.hasAttribute('data-p-name')) { setTimeout(function () { if (AC.el && !AC.el.contains(document.activeElement)) { acClose(); if (mKind === 'student') { var t0 = e.target, p0 = (groups[+t0.getAttribute('data-g')] || { people: [] }).people[+t0.getAttribute('data-p')]; if (p0 && p0.name && !p0.code) { var x0 = findStu(p0.name); if (x0) { p0.code = x0.c || ''; if (!p0.cls) { p0.cls = roomCls(x0.r); } renderGroups(); return; } } updTags(); } } }, 120); }
      });
      G.addEventListener('focusout', function (e) { // 2.54.11: ช่องห้องเรียน 51 → นักเรียนชั้นมัธยมศึกษาปีที่ 5/1
        var t = e.target; if (mKind !== 'room' || !t.hasAttribute || !t.hasAttribute('data-p-name')) return;
        var rp = (groups[Number(t.getAttribute('data-g'))] || { people: [] }).people[Number(t.getAttribute('data-p'))]; if (!rp) return;
        rp.name = roomName(t.value); if (t.value !== rp.name) t.value = rp.name; roomRefresh();
      });
      G.addEventListener('focusout', function (e) {
        var t = e.target; if (!t.hasAttribute || !t.hasAttribute('data-p-cls')) return;
        var pp = groups[Number(t.getAttribute('data-g'))].people[Number(t.getAttribute('data-p'))]; if (!pp) return;
        pp.cls = normCls(t.value); t.value = clsShow(pp.cls);
        var w = t.closest('.cls-in'); if (w) w.classList.toggle('raw', !clsHasPrefix(pp.cls));
      });
      // 2.42.2: ลากไฟล์มาวางที่แถวรายชื่อ (1 ไฟล์ = คนนั้น · หลายไฟล์ = คนนั้นและคนถัดไปที่ยังไม่มีไฟล์) หรือวางที่รายการ (เรียงตามชื่อไฟล์)
      var dropEl = null;
      function dropTarget(e) { return e.target.closest('.cert-prow:not(.head)') || e.target.closest('.cert-grp'); }
      function isFileDrag(e) { return mScope === 'external' && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
      G.addEventListener('dragover', function (e) {
        if (!isFileDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
        var el = dropTarget(e); if (el !== dropEl) { if (dropEl) dropEl.classList.remove('drop-on'); dropEl = el; if (el) el.classList.add('drop-on'); }
      });
      G.addEventListener('dragleave', function (e) { if (dropEl && !G.contains(e.relatedTarget)) { dropEl.classList.remove('drop-on'); dropEl = null; } });
      G.addEventListener('drop', function (e) {
        if (!isFileDrag(e)) return; e.preventDefault();
        if (dropEl) dropEl.classList.remove('drop-on'); dropEl = null;
        var fs = Array.from(e.dataTransfer.files || []); if (!fs.length) return;
        var errs = fs.map(checkFile).filter(Boolean); if (errs.length) return showErr(errs.join(' · '));
        showErr('');
        var row = e.target.closest('.cert-prow:not(.head)'), ref = row && row.querySelector('[data-g][data-p]'), grpEl = e.target.closest('[data-grp]');
        var gi = ref ? +ref.getAttribute('data-g') : grpEl ? +grpEl.getAttribute('data-grp') : 0, g = groups[gi]; if (!g) return;
        if (ref && fs.length === 1) { var pp = g.people[+ref.getAttribute('data-p')]; if (!pp) return; pp.newFile = fs[0]; renderGroups(); showToast('ใส่ไฟล์ให้ ' + (pp.name || 'แถวนี้') + ' แล้ว'); return; }
        fs.sort(function (a, b) { return a.name.localeCompare(b.name, 'th', { numeric: true }); });
        var from = ref ? +ref.getAttribute('data-p') : 0;
        var slots = g.people.filter(function (p, i) { return i >= from && personFilled(p) && (i === from && ref ? true : !p.newFile && !p.file); });
        var n = Math.min(slots.length, fs.length); for (var i = 0; i < n; i++) slots[i].newFile = fs[i];
        g._min = false; renderGroups();
        if (fs.length > slots.length) showErr('วางมา ' + fs.length + ' ไฟล์ แต่มีคนที่ยังไม่มีไฟล์ ' + slots.length + ' คน — ใส่ให้ ' + n + ' ไฟล์แรก (เรียงตามชื่อไฟล์)');
        if (n) showToast('ใส่ไฟล์ให้ ' + n + ' คนตามลำดับรายชื่อ (เรียงตามชื่อไฟล์)');
      });
      $('certModal').addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) e.preventDefault(); }); // วางพลาดนอกช่อง = ไม่เปิดไฟล์ทับหน้าเว็บ
      $('certModal').addEventListener('drop', function (e) { if (!G.contains(e.target)) e.preventDefault(); });
      var gBarLater = debounce(gBar, 300);
      G.addEventListener('input', function (e) {
        var t = e.target, gi = t.getAttribute('data-g'), pi = t.getAttribute('data-p'); gBarLater(); // 2.42.1
        if (t.hasAttribute('data-g-comp')) groups[Number(t.getAttribute('data-g-comp'))].competition = t.value;
        else if (t.hasAttribute('data-g-award')) groups[Number(t.getAttribute('data-g-award'))].award = t.value;
        else if (t.hasAttribute('data-g-level')) groups[Number(t.getAttribute('data-g-level'))].awardLevel = t.value;
        else if (t.hasAttribute('data-g-place')) groups[Number(t.getAttribute('data-g-place'))].place = t.value; // 2.42.0
        else if (t.hasAttribute('data-p-tname')) { groups[Number(gi)].people[Number(pi)].name = t.value; if (mScope === 'internal') refreshNumbers(); else updateNote(); }
        else if (t.hasAttribute('data-p-name')) { var pn0 = groups[Number(gi)].people[Number(pi)]; pn0.name = t.value; pn0.code = ''; if (mScope === 'internal') refreshNumbers(); else updateNote(); if (mKind === 'student') { acOpen(t); var tg = t.parentNode.querySelector('.cert-indb'); if (tg) tg.remove(); } }
        else if (t.hasAttribute('data-p-roletx')) groups[Number(gi)].people[Number(pi)].role = t.value; // 2.42.0
        else if (t.hasAttribute('data-p-cls')) groups[Number(gi)].people[Number(pi)].cls = normCls(t.value); // 1.86.3
      });
      G.addEventListener('change', function (e) {
        var t = e.target;
        if (t.hasAttribute('data-g-coach')) { if (t.value) { var gc = groups[Number(t.getAttribute('data-g-coach'))]; gc.coaches = (gc.coaches || []).concat([t.value]); renderGroups(); } return; } // 2.42.2
        if (t.hasAttribute('data-p-role')) { var pr = groups[Number(t.getAttribute('data-g'))].people[Number(t.getAttribute('data-p'))]; if (t.value === '__other') { pr.roleOther = true; pr.role = ''; renderGroups(); var rx = G.querySelector('[data-p-roletx][data-g="' + t.getAttribute('data-g') + '"][data-p="' + t.getAttribute('data-p') + '"]'); if (rx) rx.focus(); } else { pr.roleOther = false; pr.role = t.value; renderGroups(); } return; } // 2.42.0
        if (t.hasAttribute('data-match-sel')) { var mi = Number(t.getAttribute('data-match-sel')); pasteMatch[mi].typed = t.value === '__typed'; if (pasteMatch[mi].typed) { pasteMatch[mi].status = 'set'; pasteMatch[mi].userId = ''; return; } pasteMatch[mi].userId = t.value; pasteMatch[mi].status = t.value ? (pasteMatch[mi].status === 'no' ? 'set' : pasteMatch[mi].status) : 'no'; return; }
        if (t.hasAttribute('data-p-user')) { var pu = groups[Number(t.getAttribute('data-g'))].people[Number(t.getAttribute('data-p'))]; if (t.value === '__typed') { pu.typed = true; pu.userId = ''; pu.name = ''; } else { pu.typed = false; pu.userId = t.value; } renderGroups(); if (pu.typed) { var tn = G.querySelector('[data-g="' + t.getAttribute('data-g') + '"][data-p="' + t.getAttribute('data-p') + '"][data-p-tname]'); if (tn) tn.focus(); } }
      });
      // อัปเดตเฉพาะป้ายเลขที่ตัวอย่าง (ไม่วาดช่องพิมพ์ใหม่ ช่องพิมพ์ไม่หลุดโฟกัส)
      function refreshNumbers() {
        var pn = previewNumbers();
        groups.forEach(function (g, gi) { g.people.forEach(function (p, pi) {
          if (p.certNo) return;
          var row = G.querySelector('[data-p-name][data-g="' + gi + '"][data-p="' + pi + '"]'); if (!row) return;
          var no = row.parentNode.querySelector('.cert-no'); if (!no) return;
          var v = pn[gi + ':' + pi];
          no.className = 'cert-no ' + (v ? 'preview' : 'empty'); no.textContent = v || '—';
        }); });
        updateNote();
      }
      G.addEventListener('click', function (e) {
        var crm = e.target.closest('[data-g-coachrm]'); if (crm) { var gq = groups[Number(crm.getAttribute('data-g-coachrm'))]; gq.coaches = (gq.coaches || []).filter(function (x) { return x !== crm.getAttribute('data-id'); }); renderGroups(); return; } // 2.42.2
        var tg = e.target.closest('[data-g-tog]'); if (tg && !e.target.closest('[data-g-rm]')) { var gt = groups[Number(tg.getAttribute('data-g-tog'))]; gt._min = !gt._min; renderGroups(); if (!gt._min) { var ge = G.querySelector('[data-grp="' + tg.getAttribute('data-g-tog') + '"]'); if (ge) ge.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } return; } // 2.42.1
        var rb = e.target.closest('[data-room]'); // 2.54.11
        if (rb) {
          var rg = groups[Number(rb.getAttribute('data-room-g'))], rn = ROOM_PRE + rb.getAttribute('data-room'), had = rg.people.some(function (p) { return p.name === rn; });
          rg.people = had ? rg.people.filter(function (p) { return p.name !== rn || p.id; }) : rg.people.filter(function (p) { return personFilled(p) || p.cancelled; }).concat([{ name: rn, cls: '' }]);
          if (!rg.people.length) rg.people = [newPerson()];
          renderGroups(); var rf = G.querySelector('[data-room="' + rb.getAttribute('data-room') + '"]'); if (rf) rf.focus({ preventScroll: true }); return;
        }
        var ro = e.target.closest('[data-room-open]'); if (ro) { var rgi = Number(ro.getAttribute('data-room-open')); roomOpen = roomOpen === rgi ? -1 : rgi; renderGroups(); return; }
        if (e.target.closest('[data-room-done]')) { roomOpen = -1; renderGroups(); return; }
        var t = e.target.closest('[data-match-ok],[data-res-add],[data-p-unblank],[data-p-add],[data-p-rm],[data-p-cancel],[data-p-restore],[data-g-rm],[data-f-pick],[data-f-clear],[data-f-multi],[data-p-paste],[data-paste-ok],[data-paste-cancel]');
        if (!t) return;
        var gi = Number(t.getAttribute('data-g')), pi = Number(t.getAttribute('data-p'));
        if (t.hasAttribute('data-p-add')) { var g0 = Number(t.getAttribute('data-p-add')); var np = newPerson(); var lastP = groups[g0].people[groups[g0].people.length - 1]; if (mKind === 'student' && lastP && lastP.cls) np.cls = lastP.cls; /* 1.86.3: ใช้ชั้นเดียวกับแถวบน */ groups[g0].people.push(np); renderGroups(); var ins = G.querySelectorAll('[data-g="' + g0 + '"][data-p-name], [data-g="' + g0 + '"][data-p-user]'); if (ins.length) ins[ins.length - 1].focus(); return; }
        if (t.hasAttribute('data-p-cancel')) { var pc = groups[gi].people[pi]; pc.cancelled = true; renderGroups(); return; } // 1.87: มีผลเมื่อกดบันทึก
        if (t.hasAttribute('data-p-restore')) { var pr = groups[gi].people[pi]; pr.cancelled = false; if (pr.wasCancelled) pr.file = null; renderGroups(); return; }
        if (t.hasAttribute('data-p-rm')) {
          groups[gi].people.splice(pi, 1);
          if (!groups[gi].people.length) groups.splice(gi, 1);
          renderGroups(); return;
        }
        if (t.hasAttribute('data-g-rm')) { groups.splice(Number(t.getAttribute('data-g-rm')), 1); renderGroups(); return; }
        if (t.hasAttribute('data-f-pick')) { pickTarget = { g: gi, p: pi }; $('certPickFile').click(); return; }
        if (t.hasAttribute('data-f-clear')) { groups[gi].people[pi].newFile = null; renderGroups(); return; }
        if (t.hasAttribute('data-f-multi')) { pickTarget = { g: Number(t.getAttribute('data-f-multi')) }; $('certPickMulti').click(); return; }
        if (t.hasAttribute('data-p-paste')) { pasteOpen = Number(t.getAttribute('data-p-paste')); renderGroups(); var ta = $('certPasteText'); if (ta) ta.focus(); return; }
        if (t.hasAttribute('data-paste-cancel')) { pasteOpen = -1; pasteMatch = null; renderGroups(); return; }
        if (t.hasAttribute('data-res-add')) {
          var gr = Number(t.getAttribute('data-res-add')), inp = G.querySelector('[data-res-n="' + gr + '"]'), nr = Math.max(1, Math.min(100, Math.floor(Number(inp && inp.value) || 1)));
          var keep = groups[gr].people.filter(personFilled);
          for (var k = 0; k < nr; k++) keep.push({ blank: true, name: '', cls: '', userId: '' });
          groups[gr].people = keep; renderGroups();
          showToast('เพิ่มแถวว่าง ' + nr + ' แถว — จองเลขไว้ก่อน ใส่ชื่อทีหลังได้');
          return;
        }
        if (t.hasAttribute('data-p-unblank')) { var pb = groups[gi].people[pi]; pb.blank = false; renderGroups(); var f0 = G.querySelector('[data-g="' + gi + '"][data-p="' + pi + '"][data-p-name], [data-g="' + gi + '"][data-p="' + pi + '"][data-p-user]'); if (f0) f0.focus(); return; }
        if (t.hasAttribute('data-match-ok')) {
          var gm = Number(t.getAttribute('data-match-ok')), addM = [], dup = 0;
          var have = {}; groups[gm].people.forEach(function (x) { if (x.userId && !x.blank) have[x.userId] = 1; });
          pasteMatch.forEach(function (m) {
            if (m.userId && have[m.userId]) { dup++; return; } // มีในรายการแล้ว — ไม่เพิ่มซ้ำ
            if (m.typed && mScope === 'internal') { addM.push({ userId: '', typed: true, name: m.raw, cls: '' }); return; } // 2.05.2
            if (m.userId) { have[m.userId] = 1; addM.push({ userId: m.userId, name: '', cls: '' }); }
          });
          groups[gm].people = groups[gm].people.filter(personFilled).concat(addM);
          if (!groups[gm].people.length) groups[gm].people = [newPerson()];
          var skipped = pasteMatch.length - addM.length - dup;
          pasteOpen = -1; pasteMatch = null; renderGroups();
          showToast('เพิ่มครู ' + addM.length + ' คน' + (skipped ? ' (ข้าม ' + skipped + ' คนที่ไม่ได้เลือก)' : '') + (dup ? ' · มีในรายการแล้ว ' + dup + ' คน' : ''));
          return;
        }
        if (t.hasAttribute('data-paste-ok') && mKind === 'teacher') {
          var rawLines = ($('certPasteText').value || '').split(/\r?\n/).map(function (x) { return x.split('\t')[0].replace(/\s+/g, ' ').trim(); }).filter(Boolean);
          if (!rawLines.length) return;
          pasteMatch = rawLines.map(matchTeacher);
          renderGroups();
          return;
        }
        if (t.hasAttribute('data-paste-ok')) {
          var g1 = Number(t.getAttribute('data-paste-ok')), lines = ($('certPasteText').value || '').split(/\r?\n/);
          var add = lines.map(function (ln) {
            var cols = ln.split('\t').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
            if (!cols.length) return null;
            var cls = cols.length > 1 ? cols[cols.length - 1] : '';
            return { name: cols.length > 1 ? cols.slice(0, -1).join(' ') : cols[0], cls: normCls(cls) }; // 1.86.3
          }).filter(Boolean);
          var ps = groups[g1].people.filter(personFilled).concat(add);
          groups[g1].people = ps.length ? ps : [newPerson()];
          var mt = 0; if (STU.ok) add.forEach(function (x) { var f = findStu(x.name); if (f) { x.code = f.c || ''; x.name = f.n; if (!x.cls) x.cls = roomCls(f.r); mt++; } }); // 2.42.0
          pasteOpen = -1; renderGroups();
          showToast('เพิ่มรายชื่อ ' + add.length + ' คน' + (STU.ok && STU.list.length ? ' · พบในฐานข้อมูล ' + mt + ' คน' + (add.length - mt ? ' · ไม่พบ ' + (add.length - mt) + ' คน (ตรวจชื่ออีกครั้ง)' : '') : ''));
        }
      });
      $('certPickFile').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0]; e.target.value = '';
        if (!f || !pickTarget) return;
        var err = checkFile(f); if (err) return showErr(err);
        showErr('');
        groups[pickTarget.g].people[pickTarget.p].newFile = f; pickTarget = null; renderGroups();
      });
      $('certPickMulti').addEventListener('change', function (e) {
        var fs = Array.from(e.target.files || []); e.target.value = '';
        if (!fs.length || !pickTarget) return;
        var errs = fs.map(checkFile).filter(Boolean); if (errs.length) return showErr(errs.join(' · '));
        fs.sort(function (a, b) { return a.name.localeCompare(b.name, 'th', { numeric: true }); });
        var slots = groups[pickTarget.g].people.filter(function (p) { return personFilled(p) && !p.newFile && !p.file; });
        var n = Math.min(slots.length, fs.length);
        for (var i = 0; i < n; i++) slots[i].newFile = fs[i];
        showErr(fs.length > slots.length ? 'เลือกมา ' + fs.length + ' ไฟล์ แต่มีคนที่ยังไม่มีไฟล์ ' + slots.length + ' คน — ใส่ให้ ' + n + ' ไฟล์แรก (เรียงตามชื่อไฟล์)' : '');
        if (n) showToast('ใส่ไฟล์ให้ ' + n + ' คนตามลำดับรายชื่อ (เรียงตามชื่อไฟล์) — ตรวจชื่อไฟล์ท้ายแต่ละคนอีกครั้ง');
        pickTarget = null; renderGroups();
      });
      // ----- แชร์ -----
      $('certShareCopy').addEventListener('click', function () { copyText(shareUrl, 'คัดลอกลิงก์แล้ว'); });
      $('certShareEmbed').addEventListener('click', function () { copyText(embedCode(), 'คัดลอกโค้ดฝังเว็บไซต์แล้ว — นำไปวางในช่อง "ฝัง/Embed" ของเว็บไซต์'); });
      $('certShareQrDl').addEventListener('click', downloadQr);
      ['certShareClose', 'certShareCloseX'].forEach(function (id) { $(id).addEventListener('click', function () { hideModalEl($('certShareModal')); }); });
      // ----- รวมชื่อกิจกรรม -----
      $('certMergeSearch').addEventListener('input', debounce(renderMerge, 200));
      $('certMergeTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-mf]'); if (!b) return; if (b.getAttribute('data-mf') === 'coach') { hideModalEl($('certMergeModal')); openCoach(null); return; } mergeField = b.getAttribute('data-mf'); mergePicked = {}; $('certMergeTo').value = ''; $('certMergeSearch').value = ''; renderMerge(); });
      $('certMergeTo').addEventListener('input', debounce(renderMerge, 200));
      $('certMergeList').addEventListener('change', function (e) { var k = e.target.getAttribute('data-merge'); if (k !== null) { mergePicked[k] = e.target.checked; renderMerge(); } });
      $('certMergeList').addEventListener('click', function (e) { var b = e.target.closest('[data-merge-to]'); if (!b) return; $('certMergeTo').value = b.getAttribute('data-merge-to'); renderMerge(); });
      $('certMergeSave').addEventListener('click', saveMerge);
      $('certMergeCancel').addEventListener('click', function () { hideModalEl($('certMergeModal')); });
      $('certMergeCloseX').addEventListener('click', function () { hideModalEl($('certMergeModal')); });
      // ----- รายการ -----
      $('certItemFile').addEventListener('change', function (e) { var f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) uploadOne(f); });
      $('certRoot').addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('[data-expand]')) { ev.preventDefault(); ev.target.click(); } });
      $('certRoot').addEventListener('click', async function (ev) {
        if (ev.target.closest('a[download]')) return;
        var mb = ev.target.closest('[data-more]'); if (mb) { shownN = mb.hasAttribute('data-more-all') ? 1e9 : shownN + LIST_PAGE; render(); return; }
        var t = ev.target.closest('[data-edit],[data-del],[data-purge],[data-restore],[data-it-purge],[data-preview],[data-expand-up],[data-expand],[data-it-view],[data-it-up],[data-share],[data-coach],[data-tplgen],[data-qrstamp],[data-it-revert]');
        if (!t) return;
        var byId = function (attr) { var v = t.getAttribute(attr); return certs.filter(function (x) { return x.id === v; })[0]; };
        if (t.hasAttribute('data-expand-up')) { expanded[t.getAttribute('data-expand-up')] = true; render(); return; }
        if (t.hasAttribute('data-expand')) { var k = t.getAttribute('data-expand'); expanded[k] = !expanded[k]; render(); return; }
        if (t.hasAttribute('data-preview')) { var cp = byId('data-preview'); if (cp) previewItems(cp, ''); return; }
        if (t.hasAttribute('data-it-view')) { var cv = byId('data-it-view'); if (cv) previewItems(cv, t.getAttribute('data-it')); return; }
        if (t.hasAttribute('data-it-up')) {
          var cu = byId('data-it-up'); if (!cu) return;
          var it = (cu.items || []).filter(function (x) { return x.id === t.getAttribute('data-it'); })[0]; if (!it) return;
          itemTarget = { c: cu, it: it }; $('certItemFile').click(); return;
        }
        if (t.hasAttribute('data-share')) { var cs = byId('data-share'); if (cs) openShare(cs); return; }
        if (t.hasAttribute('data-coach')) { var cc = byId('data-coach'); if (cc) openCoach(cc); return; } // 2.44.2
        if (t.hasAttribute('data-tplgen')) { var cg = byId('data-tplgen'); if (cg) tplGen(cg); return; } // 2.45.0
        if (t.hasAttribute('data-qrstamp')) { var cq = byId('data-qrstamp'); if (cq && window.CertTpl) { var done = await CertTpl.stampModal({ certId: cq.id, items: activeItems(cq).filter(function (x) { return x.file; }).map(function (x) { return { id: x.id, name: x.name, certNo: x.certNo, file: x.file, hasPrev: x.hasPrev }; }) }); if (done) load(); } return; }
        if (t.hasAttribute('data-it-revert')) { var cr = byId('data-it-revert'); if (!cr) return; if (!(await askConfirm('ย้อนกลับเป็นไฟล์เดิม (ก่อนใส่ QR)? ไฟล์ที่มี QR จะย้ายไปถังขยะ Drive', 'ย้อนกลับ'))) return; var rv = await withProgress('กำลังย้อนกลับ', function () { return apiCall('certItemFileRevert', { certId: cr.id, itemId: t.getAttribute('data-it') }); }, { successLabel: 'ย้อนกลับแล้ว' }); if (rv.ok) load(); return; }
        if (t.hasAttribute('data-edit')) { var ce = byId('data-edit'); if (ce) openModal(ce.scope, ce); return; }
        if (t.hasAttribute('data-restore')) { // 1.87.1: นำกลับมาใช้ทั้งชุด
          var cr = byId('data-restore'); if (!cr) return;
          if (!(await askConfirm('นำเกียรติบัตร "' + cr.activity + '" กลับมาใช้ทั้งชุด? ทุกคนได้เลขที่เดิม แต่ต้องอัปไฟล์ใหม่ทุกใบ (ไฟล์เดิมลงถังขยะไปแล้ว) — คนที่ไม่ใช้แล้วกด "ยกเลิก" รายคนในหน้าแก้ไขได้', 'นำกลับมาใช้ทั้งชุด'))) return;
          var rr = await withProgress('กำลังนำกลับมาใช้...', function () { return apiCall('certRestore', { certId: cr.id }); }, { successLabel: 'นำกลับมาใช้แล้ว — อัปไฟล์ใหม่ได้เลย' });
          if (rr.ok) { $('certMine').value = ''; expanded[cr.id] = true; await load(); }
          return;
        }
        if (t.hasAttribute('data-it-purge')) { // 1.87.1: ลบถาวรรายคน (เลขท้ายสุดที่ยกเลิกแล้ว)
          var cip = byId('data-it-purge'); if (!cip) return;
          var itp = (cip.items || []).filter(function (x) { return x.id === t.getAttribute('data-it'); })[0]; if (!itp) return;
          if (!(await askConfirm('ลบเลขที่ ' + itp.certNo + (itp.name ? ' (' + itp.name + ')' : '') + ' ที่ยกเลิกแล้วออกถาวร? เป็นเลขท้ายสุด — ลบแล้วเลขถัดไปจะย้อนกลับมาเป็นเลขนี้ และกู้คืนไม่ได้', 'ลบถาวร'))) return;
          var rp2 = await withProgress('กำลังลบถาวร...', function () { return apiCall('certItemPurge', { certId: cip.id, itemId: itp.id }); }, { successLabel: 'ลบถาวรแล้ว' });
          if (rp2.ok) await load();
          return;
        }
        if (t.hasAttribute('data-purge')) { // 1.86.2: ผู้ดูแลระบบ — ลบชุดที่ยกเลิกแล้วออกถาวร เลขที่กลับมาใช้ได้
          var cpg = byId('data-purge'); if (!cpg) return; var cp = cpg;
          var nos = noRange(cp.items || []);
          var midWarn = cp.purgeMiddle ? ' ⚠ ชุดนี้อยู่กลางทะเบียน (มีเลขที่ออกต่อจากชุดนี้แล้ว) — ลบแล้วเลขที่ของชุดนี้จะไม่แสดงในทะเบียนและไม่นำกลับมาใช้' : ''; // 1.87.1
          if (!(await askConfirm('ลบเกียรติบัตร "' + cp.activity + '" ที่ยกเลิกแล้วออกถาวร?' + (nos ? ' เลขที่ ' + nos + ' จะไม่ถูกนับว่าออกไปแล้ว' : '') + ' — ใช้กับชุดที่ทดลองหรือออกผิดเท่านั้น ลบแล้วกู้คืนไม่ได้' + midWarn, 'ลบถาวร'))) return;
          var rp = await withProgress('กำลังลบถาวร...', function () { return apiCall('certPurge', { certId: cp.id }); }, { successLabel: 'ลบถาวรแล้ว' });
          if (!rp.ok) return;
          var cs2 = (rp.data && rp.data.counters) || [];
          for (var k = 0; k < cs2.length; k++) {
            var cn = cs2[k], want = cn.maxIssued + 1;
            if (cn.next <= want) continue;
            var lbl = (cn.mode === 'be' ? 'ปี พ.ศ. ' : 'ปีการศึกษา ') + cn.year;
            if (!(await askConfirm('ตั้งเลขที่ถัดไปของ' + lbl + ' กลับเป็น ' + want + '? (ตอนนี้ ' + cn.next + ' · ' + (cn.maxIssued ? 'เลขล่าสุดที่ยังใช้อยู่ ' + cn.maxIssued : 'ยังไม่มีเลขที่ใช้อยู่') + ')', 'ตั้งเลขถัดไป'))) continue;
            await withProgress('กำลังบันทึก', function () { return apiCall('certSetNextNo', { year: cn.year, next: want, mode: cn.mode }); }, { successLabel: 'เลขถัดไปของ' + lbl + ' = ' + want });
          }
          await load(); return;
        }
        if (t.hasAttribute('data-del')) {
          var cd = byId('data-del'); if (!cd) return;
          var n = activeItems(cd).length, internal = cd.scope === 'internal';
          var msg = internal
            ? 'ยกเลิกเกียรติบัตรภายใน "' + cd.activity + '" ทั้ง ' + n + ' ใบ? เลขที่ ' + noRange(activeItems(cd)) + ' จะไม่ถูกนำกลับมาใช้ใหม่ (ดูย้อนหลังได้ที่ตัวกรอง "ที่ยกเลิกแล้ว") และไฟล์จะถูกย้ายลงถังขยะของ Google Drive'
            : 'ลบเกียรติบัตร "' + cd.activity + '" (' + n + ' ใบ)? ไฟล์จะถูกย้ายลงถังขยะของ Google Drive';
          if (!(await askConfirm(msg, internal ? 'ยกเลิกเกียรติบัตร' : 'ลบเกียรติบัตร'))) return;
          var r = await withProgress(internal ? 'กำลังยกเลิก...' : 'กำลังลบ...', function () { return apiCall('certDelete', { certId: cd.id }); }, { successLabel: internal ? 'ยกเลิกแล้ว' : 'ลบแล้ว' });
          if (r.ok) await load();
        }
      });
      // 1.68: ปุ่มเพิ่มขึ้นทันทีตามประเภทบัญชี (ครู/เจ้าหน้าที่) ไม่ต้องรอรายการโหลดเสร็จ — Worker ยังตรวจสิทธิ์ตอนบันทึกเหมือนเดิม
      if (session && (session.role === 'teacher' || session.role === 'admin')) { $('certAddIntBtn').hidden = false; $('certAddExtBtn').hidden = false; }
      $('certRefreshBtn').addEventListener('click', async function () {
        var b = this; b.classList.add('spinning'); b.disabled = true;
        try { await load(); } finally { b.classList.remove('spinning'); b.disabled = false; }
      });
      loadYear(); // เปิดหน้า = แสดงรายการที่จำไว้ก่อน (ถ้ามี) แล้วอัปเดต · load() = โหลดใหม่ทั้งหมด (หลังบันทึก/รีเฟรช)
    }
  
