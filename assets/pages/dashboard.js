/* ย้ายมาจากสคริปต์ในหน้า dashboard.html — 2.34.3 (ให้เบราว์เซอร์แคชได้ · รองรับ CSP) */
    // 1.97: ข้อมูลที่ต้องกรอก (ตั้งหัวข้อเองได้) — ตัวช่วยอยู่ใน api.js (fieldsFormHtml / readFieldsForm / fieldEntries)

    var session = requireHubAccess();
    // 2.47.0: กรรมการตัดสิน — มีรายการรอให้คะแนน → การ์ดเด่นใต้ข้อความต้อนรับ (เรียกเฉพาะบัญชีที่เป็นกรรมการ · แคช 3 นาที)
    function dashJudge(u) {
      var box = document.getElementById('judgeDue'); if (!box || !u.evj) return;
      function show(r) {
        if (!r || !r.pending) { box.hidden = true; return; }
        var names = r.items.filter(function (x) { return !x.done && x.n > x.mine; }).map(function (x) { return x.name; });
        box.innerHTML = '<span class="jdd-ic"><i class="fa-solid fa-gavel" aria-hidden="true"></i></span><span class="jdd-t"><b>มีรายการรอตัดสิน ' + r.pending + ' รายการ</b><small>' + escapeHtml(names.slice(0, 3).join(' · ') + (names.length > 3 ? ' ...' : '')) + '</small></span><span class="jdd-go">ไปตัดสิน <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></span>';
        box.hidden = false;
      }
      try { var c = JSON.parse(sessionStorage.getItem('jd:due') || 'null'); if (c && Date.now() - c.at < 180000) return show(c.v); } catch (e) { /* ข้าม */ }
      apiCall('evJudgeBoot', {}).then(function (r) { try { sessionStorage.setItem('jd:due', JSON.stringify({ at: Date.now(), v: r })); } catch (e) { /* ข้าม */ } show(r); }).catch(function () { box.hidden = true; });
    }
    // 1.58: งานที่สิ้นสุดก่อนวันที่เริ่มปฏิบัติงานที่โรงเรียน (ครูย้ายเข้าใหม่) ไม่ต้องส่ง — ไม่ขึ้นในเช็คลิสต์/ค้างส่ง (ยกเว้นส่งไปแล้ว)
    function beforeMyJoin(e) {
      var j = session && session.joinedAt;
      if (!j || e.mustSend) return false; // 2.36.0: เจ้าหน้าที่เพิ่มชื่อให้ส่งรอบนี้ = ต้องส่ง
      var end = String(e.endDate || e.date || '').slice(0, 10);
      return !!end && end < j && !isAssignmentSubmitted(e);
    }
    // ดึงข้อมูลบัญชีล่าสุด (วันที่เริ่มปฏิบัติงานอาจเพิ่งถูกตั้ง) แล้ววาดเช็คลิสต์/ปฏิทินใหม่ถ้าเปลี่ยน
    if (session) refreshSessionUser().then(function (u) {
      if (u && (u.joinedAt || '') !== (session.joinedAt || '')) { session.joinedAt = u.joinedAt || ''; try { renderCalendar(); renderAssignmentChecklist(); } catch (e) { /* ยังไม่โหลด */ } }
      if (u) dashLeaveBtn(u);
      if (u) dashJudge(u); // 2.47.0
      if (u && isDeptHeadSession(u) !== isDeptHeadSession(session)) location.reload(); // 1.87.2: เพิ่งได้/เพิ่งเลิกเป็นหัวหน้ากลุ่มบริหารงาน — วาดเมนูใหม่ (แคชอัปเดตแล้ว โหลดซ้ำครั้งเดียว)
    }).catch(function () {});
    if (session) mountChrome('dashboard');
    if (session) document.getElementById('welcomeHeading').textContent = 'ยินดีต้อนรับ, ' + session.name;
    // 2.16.0: ปุ่มแจ้งลา / ไปราชการ — เฉพาะผู้ดูแลการลา (m) และเมื่อเปิดให้ครูแจ้งเอง (s) · ช่วงทดสอบครูอื่นไม่เห็น
    // 2.18.0: ปุ่มแจ้งลา — เปิดให้ครูทุกคนแล้ว (s / m) · ช่วงทดสอบ (ยังไม่เปิด) เห็นเฉพาะแอดมินระบบ
    function dashLeaveBtn(u) { var b = document.getElementById('btnLeave'); if (!b || !u) return; var f = u.leave || ''; b.hidden = !(f === 's' || (f === 'm' && (u.leaveOn || u.isSysAdmin))); }
    if (session) dashLeaveBtn(session);
    // ปุ่ม "ปริ้นบันทึกข้อความส่งงาน" (ตั้งแต่ 1.25.081026): เดิมจำกัดไว้เฉพาะ role==='teacher' เท่านั้น
    // แก้ตามที่ผู้ใช้แจ้งว่าเจ้าหน้าที่ฝ่ายวิชาการ (role='admin' + hasHub) ก็เป็นครูที่ต้องส่งงานผ่านระบบเหมือนกัน
    // จึงเปิดให้ทุกคนที่เข้าหน้าฮับนี้ได้ (requireHubAccess() ด้านบนกรองให้เหลือแค่ครู/เจ้าหน้าที่ฝ่ายวิชาการอยู่แล้ว)
    // ไม่ต้องซ่อนปุ่มอีกต่อไป

    // ---------- ปีการศึกษา options ----------
    // หมายเหตุ: ช่วงตัวเลือกคำนวณสดจากวันที่จริงทุกครั้งที่เปิดหน้า (ไม่ hardcode) จึงไม่มีวันที่ตัวเลือก "หมด"
    // ตั้งแต่เวอร์ชันถัดจาก V11.2 ขยายช่วงมองไปข้างหน้าจาก +1 เป็น +2 ปี ให้ส่งงาน/ตั้งกำหนดการล่วงหน้าได้กว้างขึ้น
    (function fillYearOptions() {
      var beYear = new Date().getFullYear() + 543;
      var sel = document.getElementById('upYear');
      for (var y = beYear + 2; y >= beYear - 3; y--) {
        var opt = document.createElement('option');
        opt.value = y; opt.textContent = 'ปีการศึกษา ' + y;
        if (y === beYear) opt.selected = true;
        sel.appendChild(opt);
      }
    })();

    // ---------- ประกาศ (1.66: ทุกกลุ่มบริหารงาน) ----------
    // 1.66: ประกาศแบบย่อ/ขยาย — จำสถานะย่อและประกาศที่เคยเห็นแล้วไว้ในเครื่อง (localStorage) · มีประกาศใหม่ที่ยังไม่เคยเห็น = ขยายให้เองเสมอ
    var ANN_COLLAPSE_KEY = 'bnkah_ann_collapsed', ANN_SEEN_KEY = 'bnkah_ann_seen', ANN_SHOW = 3;
    var annState = { rows: [], fresh: {}, collapsed: false, showAll: false };
    function annStore(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ไม่เป็นไร */ } }
    function annRead(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function renderHubAnnouncements() {
      var card = document.getElementById('annCard'), wrap = document.getElementById('hubAnnList');
      var rows = annState.rows;
      var newN = rows.filter(function (a) { return annState.fresh[a.id]; }).length;
      var seenColors = {}, dots = '';
      rows.forEach(function (a) { var gi = annGroupInfo(a.department), k = gi.color || 'primary'; if (!seenColors[k]) { seenColors[k] = true; dots += '<i class="ann-dot"' + (gi.color ? ' style="--g:' + gi.color + '"' : '') + ' title="' + escapeHtml(gi.label) + '"></i>'; } });
      document.getElementById('annSum').innerHTML = '<span class="ann-dots">' + dots + '</span><span>' + rows.length + ' รายการ</span>' + (newN ? '<span class="ann-new-n">ใหม่ ' + newN + '</span>' : '');
      card.classList.toggle('collapsed', annState.collapsed);
      document.getElementById('annToggle').setAttribute('aria-expanded', String(!annState.collapsed));
      wrap.hidden = annState.collapsed;
      if (annState.collapsed) return;
      var list = annState.showAll ? rows : rows.slice(0, ANN_SHOW);
      wrap.innerHTML = list.map(function (a) {
        var gi = annGroupInfo(a.department);
        return '<div class="hub-ann"' + (gi.color ? ' style="--g:' + gi.color + '"' : '') + '><span class="hub-ann-ic"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i></span><div class="hub-ann-b">' +
          '<div class="hub-ann-g">' + escapeHtml(gi.label) + (annState.fresh[a.id] ? ' <span class="ann-new">ใหม่</span>' : '') + '</div>' +
          '<div class="hub-ann-t">' + escapeHtml(a.title) + '</div>' +
          (a.message ? '<div class="hub-ann-d">' + escapeHtml(a.message) + '</div>' : '') +
          eventLinksHtml(evLinksOf(a), false) + // 2.00.2: ไฟล์แนบ + ลิงก์ของประกาศ
          '<div class="hub-ann-m">' + formatDateTimeThai(a.createdAt) + '</div></div></div>';
      }).join('') + (rows.length > ANN_SHOW ? '<button type="button" class="btn btn-ghost btn-sm ann-more" id="annMore">' + (annState.showAll ? '<i class="fa-solid fa-chevron-up"></i> แสดงน้อยลง' : '<i class="fa-solid fa-chevron-down"></i> ดูทั้งหมด (' + rows.length + ')') + '</button>' : '');
    }
    if (typeof showAnnouncementPopups === 'function') showAnnouncementPopups(); // 1.85: ประกาศแบบป็อปอัป · 2.11.1: เริ่มโหลดทันที (เดิมหน่วง 0.6 วิ + 0.9 วิ)
    async function loadHubAnnouncements() {
      var card = document.getElementById('annCard');
      var wrap = document.getElementById('hubAnnList');
      try {
        var rows = await apiCall('hubListAnnouncements', {});
        // ไม่มีประกาศ -> ซ่อนการ์ดนี้ไปเลย ไม่ต้องโชว์กล่องว่างเปล่าค้างไว้ (V9.5)
        if (rows.length === 0) { card.hidden = true; return; }
        card.hidden = false;
        var seen = []; try { seen = JSON.parse(annRead(ANN_SEEN_KEY) || '[]') || []; } catch (e) { seen = []; }
        var seenMap = {}; seen.forEach(function (id) { seenMap[id] = true; });
        annState.rows = rows; annState.fresh = {};
        rows.forEach(function (a) { if (!seenMap[a.id]) annState.fresh[a.id] = true; });
        var hasNew = Object.keys(annState.fresh).length > 0;
        annState.collapsed = !hasNew && annRead(ANN_COLLAPSE_KEY) === '1';
        if (hasNew) annStore(ANN_COLLAPSE_KEY, null);
        renderHubAnnouncements();
        // จำว่าเห็นแล้ว (เก็บล่าสุดไม่เกิน 200 รายการ)
        var ids = rows.map(function (a) { return a.id; });
        seen.forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); });
        annStore(ANN_SEEN_KEY, JSON.stringify(ids.slice(0, 200)));
      } catch (err) {
        card.hidden = false;
        wrap.hidden = false;
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }
    document.getElementById('annToggle').addEventListener('click', function () {
      annState.collapsed = !annState.collapsed;
      annStore(ANN_COLLAPSE_KEY, annState.collapsed ? '1' : null);
      renderHubAnnouncements();
    });
    document.getElementById('hubAnnList').addEventListener('click', function (ev) {
      if (!ev.target.closest('#annMore')) return;
      annState.showAll = !annState.showAll;
      renderHubAnnouncements();
    });
    loadHubAnnouncements();

    // ---------- เว็บภายนอก (ตั้งแต่ V11.9) ----------
    async function loadExternalLinks() {
      var card = document.getElementById('extLinksCard');
      var grid = document.getElementById('extLinksGrid');
      try {
        var rows = await apiCall('hubListExternalLinks', {});
        if (rows.length === 0) { card.hidden = true; return; }
        card.hidden = false;
        // 1.52.121026: ใช้ตัวสร้างปุ่มร่วม (api.js) — รูปจัตุรัสแสดงเป็นไอคอนขอบมน + ชื่อปุ่ม
        grid.innerHTML = rows.map(function (l) { return extLinkButtonHtml(l); }).join('');
        enhanceExtLinkImages(grid);
      } catch (err) {
        card.hidden = false;
        grid.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }
    loadExternalLinks();
    // 2.12.2: เมนูทั้งหมด (ใช้ค่าตั้งค่าที่โหลดแล้ว — ไม่เรียก API เพิ่ม)
    function loadHomeMenu() { return getSiteSettings().then(function (st) { try { mountHomeMenu(document.getElementById('homeMenuCard'), st, getSession() || session); } catch (e) { /* ข้าม */ } }); }
    loadHomeMenu();

    // ---------- QR modal ----------
    var qrModal = document.getElementById('qrModal');
    document.getElementById('btnShowQr').addEventListener('click', function () {
      var url = location.origin + location.pathname.replace(/dashboard\.html$/, '') + 'view.html?u=' + encodeURIComponent(session.username);
      document.getElementById('qrLinkText').textContent = url;
      var box = document.getElementById('qrcode-box');
      box.innerHTML = '';
      qrLogo(box, url, 176);
      showModalEl(qrModal);
    });
    document.getElementById('qrCloseBtn').addEventListener('click', function () { hideModalEl(qrModal); });
    // 2.45.7: ปรับแต่ง QR / โปสเตอร์ / ภาพโพสต์ ของหน้าผลงาน (QrStudio · จำแบบไว้ในเครื่อง)
    document.getElementById('qrStudioBtn').addEventListener('click', function () {
      var url = document.getElementById('qrLinkText').textContent, rl = roleLabel(session); if (rl === 'Super Admin') rl = '';
      hideModalEl(qrModal);
      QrStudio.open({ title: 'หน้าผลงานของฉัน', webIcon: 'icons/icon-192.png', start: 'pf',
        targets: [{ key: 'pf', label: 'หน้าผลงานของฉัน', sub: 'ผลงานที่เผยแพร่ · ไม่ต้องล็อกอิน', icon: 'fa-user', color: '#7c3aed', url: url, tag: 'แฟ้มผลงาน', meta: 'ผลงานที่เผยแพร่ แยกปีการศึกษา / ภาคเรียน', hint: 'สแกน QR ด้วยกล้องมือถือ ไม่ต้องล็อกอิน', cap: 'สแกนดูผลงาน' }],
        head: { title: session.name, sub: [rl, session.department ? groupLabel(session.department) : ''].filter(Boolean).join(' · '), emoji: '📂', color: '#7c3aed', pat: 'dots', school: 'หน้าแสดงผลงาน' } });
    });
    document.getElementById('qrModalCloseX').addEventListener('click', function () { hideModalEl(qrModal); });
    document.getElementById('qrCopyBtn').addEventListener('click', function () {
      var text = document.getElementById('qrLinkText').textContent;
      try { navigator.clipboard.writeText(text); showToast('คัดลอกลิงก์แล้ว'); } catch (e) { showToast('คัดลอกไม่สำเร็จ ลองคัดลอกด้วยตนเอง', true); }
    });
    document.getElementById('qrOpenBtn').addEventListener('click', function () {
      var text = document.getElementById('qrLinkText').textContent;
      window.open(text, '_blank', 'noopener');
    });

    // ---------- ส่งงาน (Upload) modal ----------
    var uploadModal = document.getElementById('uploadModal');
    var selectedFiles = [];
    var MAX_UPLOAD_FILES = 20; // 1.49.121026: เพิ่มจาก 10 เป็น 20 ไฟล์ต่อครั้ง (ส่งทีละไฟล์ตามลำดับ)

    function renderFileChips() {
      var wrap = document.getElementById('fileChipList');
      if (selectedFiles.length === 0) { wrap.innerHTML = ''; return; }
      wrap.innerHTML = '<div class="hint" style="margin:8px 0 2px;">เลือกแล้ว ' + selectedFiles.length + '/' + MAX_UPLOAD_FILES + ' ไฟล์</div>' +
        selectedFiles.map(function (f, i) {
          return '<div class="file-chip"><span class="file-chip-name">' + fileTypeIconHtml(f.name, f.type, 'xs') + '<span>' + escapeHtml(f.name) + '</span></span><button type="button" class="file-chip-remove" data-idx="' + i + '">&times;</button></div>';
        }).join('');
      wrap.querySelectorAll('.file-chip-remove').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedFiles.splice(parseInt(btn.getAttribute('data-idx'), 10), 1);
          renderFileChips();
        });
      });
    }

    function addFiles(fileList) {
      var incoming = Array.from(fileList);
      // 1.86: ตัดไฟล์ที่ใหญ่เกินเพดานตั้งแต่ตอนเลือก (ส่งตรงได้ถึง 100MB · ตั้งค่า "ผ่าน relay เท่านั้น" = 25MB)
      var big = incoming.filter(function (f) { return f.size > maxUploadBytes(); });
      if (big.length) { showToast('ไฟล์ใหญ่เกิน ' + maxUploadLabel() + ': ' + big.map(function (f) { return f.name; }).join(', '), true); incoming = incoming.filter(function (f) { return big.indexOf(f) === -1; }); }
      var room = MAX_UPLOAD_FILES - selectedFiles.length;
      if (incoming.length > room) {
        showToast('ส่งได้สูงสุด ' + MAX_UPLOAD_FILES + ' ไฟล์ต่อครั้ง — ' + (room > 0 ? 'รับไว้ ' + room + ' ไฟล์แรก ส่วนที่เหลือส่งเพิ่มในชุดเดิมได้ภายหลัง' : 'เลือกครบแล้ว ส่งชุดนี้ก่อนแล้วค่อยเพิ่มไฟล์ในชุดเดิมได้'), true);
      }
      incoming.slice(0, room).forEach(function (f) { selectedFiles.push(f); });
      renderFileChips();
    }

    var dropzone = document.getElementById('dropzone');
    dropzone.addEventListener('click', function () { document.getElementById('upFiles').click(); });
    dropzone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') document.getElementById('upFiles').click(); });
    dropzone.addEventListener('dragover', function (e) { e.preventDefault(); dropzone.classList.add('dragover'); });
    dropzone.addEventListener('dragleave', function () { dropzone.classList.remove('dragover'); });
    dropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });
    document.getElementById('upFiles').addEventListener('change', function (e) {
      addFiles(e.target.files);
      e.target.value = '';
    });

    var uploadCategories = []; // เก็บไว้ให้ renderUploadCustomFields ใช้หา customFields ของประเภทงานที่เลือก (ตั้งแต่ V-ถัดไปหลัง V10.1)
    async function loadUploadCategories() {
      var sel = document.getElementById('upCategory');
      try {
        var cats = await apiCall('hubListWorkCategories', {});
        uploadCategories = cats;
        categoryColorMap = buildCategoryColorMap(cats);
        // ตั้งแต่ V12.0: ตัดประเภทงาน "แจ้งเตือนอย่างเดียว" ออกจากตัวเลือกตอนส่งงาน — ไม่รับการส่งงานผ่านระบบอยู่แล้ว (Worker บล็อกไว้ชั้นหลังด้วย)
        var selectableCats = cats.filter(function (c) { return !c.noSubmission && !c.roomBased; }); // 1.90: งานตามห้อง ส่งจากเช็คลิสต์ (ส่งสมุดโฮมรูม)
        if (selectableCats.length === 0) {
          sel.innerHTML = '<option value="">(ยังไม่มีประเภทงาน — ติดต่อกลุ่มบริหารงานวิชาการ)</option>';
          return;
        }
        sel.innerHTML = selectableCats.map(function (c) { return '<option value="' + c.id + '">' + escapeHtml(c.name + (c.department ? ' · ' + groupLabel(c.department) : '')) + '</option>'; }).join('');
      } catch (err) {
        sel.innerHTML = '<option value="">โหลดประเภทงานไม่สำเร็จ</option>';
      }
    }
    // แสดงช่องกรอกข้อมูลเพิ่มเติมตามที่ประเภทงานที่เลือกกำหนดไว้ (ตั้งแต่ V-ถัดไปหลัง V10.1)
    function renderUploadCustomFields() {
      var box = document.getElementById('upCustomFields');
      var catId = document.getElementById('upCategory').value;
      var cat = uploadCategories.filter(function (c) { return c.id === catId; })[0];
      var defs = (cat && cat.customFields) || [];
      // 1.97: ฟอร์ม/ไฟล์ตัวอย่างของกำหนดส่งงานประเภทนี้ (ปี/ภาคเรียนที่เลือก) ขึ้นด้านบน
      var yy = document.getElementById('upYear').value, ss = document.getElementById('upSemester').value, smp = [], seenS = {};
      ((typeof calState !== 'undefined' && calState.events) || []).forEach(function (e) { if (e.categoryId === catId && String(e.academicYear) === String(yy) && String(e.semester) === String(ss)) (e.sampleFiles || []).forEach(function (f) { if (!seenS[f.id]) { seenS[f.id] = 1; smp.push(f); } }); });
      var keep = box.__cat === catId ? readFieldsForm(box) : {}; box.__cat = catId; // เปลี่ยนแค่ปี/ภาคเรียน = คงค่าที่พิมพ์ไว้
      // 1.98: แบบสำรวจ — ไม่แนบไฟล์ · ตอบแล้ว = แก้คำตอบเดิม (ดึงคำตอบเดิมมาใส่)
      var surv = !!(cat && cat.survey);
      document.getElementById('upFileField').hidden = surv;
      document.getElementById('uploadConfirmBtn').textContent = surv ? 'ส่งคำตอบ' : 'ยืนยันส่ง';
      document.querySelector('#uploadModal h3').textContent = surv ? 'ตอบแบบสำรวจ' : 'ส่งงาน';
      var prevAns = surv ? surveyAnswerOf(catId, yy, ss, upRoundCurrent()) : null;
      if (surv && prevAns && !Object.keys(keep).length) keep = prevAns.customFieldValues || {};
      box.innerHTML = samplesListHtml(smp) + (prevAns ? '<div class="hint" style="margin:0 0 8px">ตอบแล้วเมื่อ ' + escapeHtml(formatDateTimeThai(prevAns.uploadedAt)) + ' — ส่งอีกครั้ง = แก้คำตอบเดิม</div>' : '') + fieldsFormHtml(defs, keep); // 1.97
      bindFieldsForm(box);
    }
    function upRoundCurrent() { var f = document.getElementById('upRoundField'); return f && !f.hidden ? document.getElementById('upRound').value : ''; }
    function surveyAnswerOf(catId, year, sem, eventId) {
      return (allSubmissions || []).filter(function (x) { return isSurveySub(x) && x.categoryId === catId && String(x.academicYear) === String(year) && String(x.semester) === String(sem) && (x.eventId || '') === (eventId || ''); })[0] || null;
    }
    function isSurveyCat(catId) { var c = uploadCategories.filter(function (x) { return x.id === catId; })[0]; return !!(c && c.survey); }
    function catFieldDefs(catId) { var c = uploadCategories.filter(function (x) { return x.id === catId; })[0]; return (c && c.customFields) || []; }
    document.getElementById('upCategory').addEventListener('change', renderUploadCustomFields);
    ['upYear', 'upSemester'].forEach(function (id) { document.getElementById(id).addEventListener('change', renderUploadCustomFields); }); // 1.97: ไฟล์ตัวอย่างตามปี/ภาคเรียน

    // 1.88: ค่าเริ่มต้นของป็อปอัปส่งงานจากกำหนดการ (รอบ = ระบุ eventId)
    function evPreset(e) { return e ? { categoryId: e.categoryId, academicYear: e.academicYear, semester: e.semester, eventId: e.seriesId ? e.id : '' } : null; }
    function roundsOf(catId, year, sem) {
      return (calState.events || []).filter(function (e) { return e.seriesId && e.categoryId === catId && String(e.academicYear) === String(year) && String(e.semester) === String(sem); })
        .sort(function (a, b) { return (a.endDate || a.date).localeCompare(b.endDate || b.date) || a.roundNo - b.roundNo; });
    }
    var upRoundWant = '';
    function refreshUploadRounds() {
      var f = document.getElementById('upRoundField'), sel = document.getElementById('upRound');
      var rs = roundsOf(document.getElementById('upCategory').value, document.getElementById('upYear').value, document.getElementById('upSemester').value);
      f.hidden = !rs.length;
      if (!rs.length) { sel.innerHTML = ''; if (isSurveyCat(document.getElementById('upCategory').value)) { document.getElementById('upCustomFields').__cat = ''; renderUploadCustomFields(); } return; }
      var today = todayYmd(), cur = upRoundWant || sel.value;
      sel.innerHTML = rs.map(function (e) {
        var done = isAssignmentSubmitted(e), late = !done && (e.endDate || e.date) < today, wait = e.date > today;
        return '<option value="' + escapeHtml(e.id) + '">' + escapeHtml((e.roundLabel || ('รอบที่ ' + e.roundNo)) + ' · ครบกำหนด ' + formatDateThai(e.endDate || e.date) + (done ? ' · ส่งแล้ว' : late ? ' · เกินกำหนด' : wait ? ' · ยังไม่ถึงรอบ' : '')) + '</option>';
      }).join('');
      if (cur && rs.some(function (e) { return e.id === cur; })) sel.value = cur;
      else { var first = rs.filter(function (e) { return !isAssignmentSubmitted(e) && e.date <= today; })[0] || rs.filter(function (e) { return !isAssignmentSubmitted(e); })[0] || rs[rs.length - 1]; sel.value = first.id; }
      upRoundWant = '';
      if (isSurveyCat(document.getElementById('upCategory').value)) { document.getElementById('upCustomFields').__cat = ''; renderUploadCustomFields(); } // 1.98: คำตอบเดิมของรอบที่เลือก
    }
    document.getElementById('upRound').addEventListener('change', function () { if (isSurveyCat(document.getElementById('upCategory').value)) { document.getElementById('upCustomFields').__cat = ''; renderUploadCustomFields(); } });
    ['upCategory', 'upYear', 'upSemester'].forEach(function (id) { document.getElementById(id).addEventListener('change', refreshUploadRounds); });
    // preset (ไม่บังคับ): { categoryId, academicYear, semester } — ใช้ตอนกดปุ่ม "ส่งงาน" จากรายการแจ้งเตือนกำหนดส่งในปฏิทิน (V9.5)
    // เพื่อเลือกภาคเรียน/ปีการศึกษา/ประเภทงานของกำหนดการนั้นให้อัตโนมัติ ไม่ต้องเลือกเองซ้ำ
    var reopenGroupAfterUpload = null; // 1.49.121026: เปิดมาจากป็อปอัปชุดผลงาน -> ปิด/ส่งเสร็จแล้วกลับไปที่ชุดนั้น
    function openUploadModal(preset) {
      reopenGroupAfterUpload = (preset && preset.reopenGroup) || null;
      selectedFiles = [];
      renderFileChips();
      document.getElementById('uploadError').hidden = true;
      if (preset && preset.academicYear) document.getElementById('upYear').value = preset.academicYear;
      if (preset && preset.semester) document.getElementById('upSemester').value = preset.semester;
      // บั๊กที่ผู้ใช้แจ้ง (ตั้งแต่ 1.28.091026 แก้): ปุ่ม "ส่งงาน (กำหนดเอง)" ไม่มี preset มาให้ — ช่อง "ภาคเรียน" เป็น
      // <select> ธรรมดาที่ไม่มี option ไหนตั้ง selected ไว้เลย เบราว์เซอร์เลยเลือกตัวเลือกแรก ("ภาคเรียนที่ 1") ให้เสมอ
      // ไม่ว่าตอนนี้จะเป็นภาคเรียนไหนจริงๆ ก็ตาม ส่วนช่อง "ปีการศึกษา" แม้จะมีค่าเริ่มต้นอยู่แล้ว (fillYearOptions() ด้านบน)
      // ก็คำนวณจากวันที่ปฏิทินล้วนๆ ไม่รู้จักค่า "ปีการศึกษา/ภาคเรียนปัจจุบัน" ที่ Super Admin อาจตั้ง override ไว้เอง
      // (settings.currentAcademicYear/currentSemester) ทำให้ถ้าไม่ได้ตั้งใจเปลี่ยนช่องเหล่านี้เอง งานจะถูกบันทึกผิดปี/ภาคเรียน
      // ไปจากที่ระบบถือว่าเป็น "ปัจจุบัน" จริงๆ แล้วหายไปจาก "รายการผลงาน" (ค่า filter เริ่มต้น = ปี/ภาคเรียนปัจจุบันจริงเสมอ)
      // เหมือนไม่ถูกบันทึก ทั้งที่จริงถูกบันทึกแล้วแค่ผิดปี/ภาคเรียน — แก้โดยตั้งค่าเริ่มต้นทั้งสองช่องนี้จาก currentAcademicTerm()
      // (ตัวเดียวกับที่ตัวกรอง "รายการผลงาน" ใช้) ทุกครั้งที่เปิดป็อปอัปนี้แบบไม่มี preset มาให้ (ปุ่มจากปฏิทินยังคง preset
      // ของกำหนดการนั้นๆ ไว้เหมือนเดิม ไม่กระทบ)
      if (!preset || !preset.academicYear || !preset.semester) {
        currentAcademicTerm().then(function (term) {
          if (!preset || !preset.academicYear) document.getElementById('upYear').value = term.year;
          if (!preset || !preset.semester) document.getElementById('upSemester').value = term.semester;
          renderUploadCustomFields(); // 1.97: ไฟล์ตัวอย่างตามปี/ภาคเรียน
        });
      }
      document.getElementById('upCustomFields').innerHTML = ''; document.getElementById('upCustomFields').__cat = '';
      upRoundWant = (preset && preset.eventId) || '';
      document.getElementById('upRoundField').hidden = true;
      loadUploadCategories().then(function () {
        if (preset && preset.categoryId) document.getElementById('upCategory').value = preset.categoryId;
        renderUploadCustomFields();
        if (!preset || !preset.academicYear || !preset.semester) currentAcademicTerm().then(refreshUploadRounds); else refreshUploadRounds();
      });
      showModalEl(uploadModal);
    }
    document.getElementById('openUploadBtn').addEventListener('click', function () { openUploadModal(); });
    document.getElementById('uploadModalCloseX').addEventListener('click', function () {
      hideModalEl(uploadModal);
      if (reopenGroupAfterUpload) { var k = reopenGroupAfterUpload; reopenGroupAfterUpload = null; openGroupModal(k); }
    });

    document.getElementById('uploadForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errBox = document.getElementById('uploadError');
      errBox.hidden = true;

      var categoryId = document.getElementById('upCategory').value;
      var academicYear = document.getElementById('upYear').value;
      var semester = document.getElementById('upSemester').value;

      if (!categoryId) { errBox.textContent = 'กรุณาเลือกประเภทงาน'; errBox.hidden = false; return; }
      if (isSurveyCat(categoryId)) { await submitSurvey(categoryId, academicYear, semester, errBox); return; } // 1.98
      if (selectedFiles.length === 0) { errBox.textContent = 'กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์'; errBox.hidden = false; return; }

      // เก็บค่าข้อมูลเพิ่มเติมตามที่ประเภทงานนี้กำหนด (ตั้งแต่ V-ถัดไปหลัง V10.1) — required ที่ input บังคับกรอกไว้แล้วในหน้าเว็บ (HTML5 validation), Worker เช็กซ้ำอีกชั้นด้วย
      var customFieldValues = readFieldsForm(document.getElementById('upCustomFields')); // 1.97
      if (document.querySelector('#upCustomFields [data-cf]')) { var cfErr = checkFieldsForm(catFieldDefs(categoryId), customFieldValues); if (cfErr) { errBox.textContent = cfErr; errBox.hidden = false; return; } }

      var roundId = document.getElementById('upRoundField').hidden ? '' : document.getElementById('upRound').value; // 1.88
      var roundEv = roundId ? (calState.events || []).filter(function (x) { return x.id === roundId; })[0] : null;
      var categoryLabel = document.getElementById('upCategory').selectedOptions[0].textContent + (roundEv ? ' รอบ ' + (roundEv.roundLabel || roundEv.roundNo) : '');
      var semLabel = semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + semester;
      var ok = await askConfirm(
        'ยืนยันส่งงาน ' + selectedFiles.length + ' ไฟล์ ประเภท "' + categoryLabel + '" ปีการศึกษา ' + academicYear + ' ' + semLabel + ' ใช่หรือไม่?',
        'ยืนยันการส่งงาน'
      );
      if (!ok) return;

      var filesToUpload = selectedFiles.slice();
      var sentOk = []; // 1.85: ไฟล์ที่ส่งสำเร็จแล้ว — กด "ส่งใหม่" จะข้ามไฟล์เหล่านี้ (ไม่ส่งซ้ำ)
      var r = await withProgress('กำลังส่งงาน', async function (p) {
        var failed = [];
        for (var i = 0; i < filesToUpload.length; i++) {
          var f = filesToUpload[i];
          if (sentOk.indexOf(f) !== -1) continue;
          // 1.50.121026: แต่ละไฟล์ได้ช่วงของแถบเท่ากัน — เตรียม -> อัปโหลด (ไหลตามเวลาที่ประมาณจากขนาดไฟล์) -> บันทึกรายการ
          var seg = 100 / filesToUpload.length, s0 = i * seg;
          var head = 'ไฟล์ ' + (i + 1) + '/' + filesToUpload.length + ': ' + f.name;
          p.setProgress(s0, 'กำลังเตรียม ' + head);
          try {
            await submitWorkFile(f, {
              academicYear: academicYear,
              semester: semester,
              categoryId: categoryId,
              eventId: roundId,
              customFieldValues: customFieldValues,
              onStage: function (stage) {
                if (stage === 'upload') p.creep(s0 + seg * 0.05, s0 + seg * 0.92, estimateUploadMs(f.size), 'กำลังอัปโหลด ' + head + ' (' + formatBytes(f.size) + ')');
                else if (stage === 'finalize') p.setProgress(s0 + seg * 0.95, 'กำลังบันทึก ' + head);
              },
              onProgress: function (fr) { p.setProgress(s0 + seg * (0.05 + 0.87 * fr)); } // 1.86: ส่งตรง = % จริง
            });
            sentOk.push(f);
          } catch (err) {
            failed.push(f.name + ': ' + err.message);
          }
          p.setProgress(Math.round(((i + 1) / filesToUpload.length) * 100));
        }
        if (failed.length > 0) {
          var er = new Error('ส่งไม่สำเร็จ ' + failed.length + '/' + filesToUpload.length + ' ไฟล์ — ' + failed.join('; ') + (sentOk.length ? ' · ส่งสำเร็จแล้ว ' + sentOk.length + ' ไฟล์ (ไม่ต้องส่งซ้ำ)' : ''));
          er.retryLabel = 'ส่งใหม่ ' + failed.length + ' ไฟล์';
          throw er;
        }
        return { count: filesToUpload.length };
      }, { successLabel: 'ส่งงานทั้งหมด ' + filesToUpload.length + ' ไฟล์เรียบร้อยแล้ว', upload: true });

      if (r.ok) {
        hideModalEl(uploadModal);
        selectedFiles = [];
        renderFileChips();
        document.getElementById('uploadForm').reset();
        if (reopenGroupAfterUpload) { var rk = reopenGroupAfterUpload; reopenGroupAfterUpload = null; openGroupModal(rk); }
        loadCalendar(); // 1.80: ผลการตรวจ (แก้ไขเพิ่มเติม → ส่งแล้ว) ในเช็คลิสต์
      } else {
        // 1.85: เอาไฟล์ที่ส่งสำเร็จแล้วออกจากรายการ — กดส่งอีกครั้งจะส่งเฉพาะไฟล์ที่ยังไม่สำเร็จ
        if (sentOk.length) { selectedFiles = selectedFiles.filter(function (f) { return sentOk.indexOf(f) === -1; }); renderFileChips(); }
        errBox.textContent = r.error.message;
        errBox.hidden = false;
      }
      loadSubmissions();
    });

    // 1.98: ส่งคำตอบแบบสำรวจ
    async function submitSurvey(categoryId, academicYear, semester, errBox) {
      var answers = readFieldsForm(document.getElementById('upCustomFields'));
      var cfErr = checkFieldsForm(catFieldDefs(categoryId), answers);
      if (cfErr) { errBox.textContent = cfErr; errBox.hidden = false; return; }
      var roundId = upRoundCurrent();
      var r = await withProgress('กำลังส่งคำตอบ', function () { return apiCall('teacherSurveySubmit', { categoryId: categoryId, academicYear: academicYear, semester: semester, eventId: roundId, answers: answers }); }, { successLabel: 'ส่งคำตอบแล้ว' });
      if (!r.ok) { errBox.textContent = r.error.message; errBox.hidden = false; return; }
      hideModalEl(uploadModal);
      if (reopenGroupAfterUpload) { var rk = reopenGroupAfterUpload; reopenGroupAfterUpload = null; openGroupModal(rk); }
      loadCalendar(); loadSubmissions();
    }

    // ---------- Submissions list (ค้นหา + กรองปีการศึกษา/ภาคเรียน — ค่าเริ่มต้นคือภาคเรียนปัจจุบันตามเวลาจริง) ----------
    var allSubmissions = [];
    var _subFiltersInitialized = false;
    // { categoryId: color } — ใช้แสดงจุดสีหน้าชื่อประเภทงานในรายการผลงาน/ปฏิทิน (ตั้งแต่ V9.7)
    var categoryColorMap = {};
    async function refreshCategoryColors() {
      try {
        var cats = await apiCall('hubListWorkCategories', {});
        categoryColorMap = buildCategoryColorMap(cats);
        renderSubmissions();
        renderCalendar();
        renderAssignmentChecklist();
      } catch (err) { /* ไม่ต้องแจ้ง error — แค่ตกไปใช้สีเริ่มต้นแทน ไม่ใช่ปัญหาที่ควรขวางผู้ใช้ */ }
    }

    async function fillSubFilters() {
      var yearSel = document.getElementById('subFilterYear');
      var curYear = yearSel.value;
      var years = Array.from(new Set(allSubmissions.map(function (s) { return s.academicYear; }))).filter(Boolean);
      var term = await currentAcademicTerm();
      if (years.indexOf(term.year) === -1) years.push(term.year); // โชว์ปีการศึกษาปัจจุบันเป็นตัวเลือกเสมอ แม้จะยังไม่เคยมีผลงานส่งในปีนี้เลยก็ตาม
      years.sort().reverse();
      yearSel.innerHTML = '<option value="">ทุกปีการศึกษา</option>';
      years.forEach(function (y) {
        var opt = document.createElement('option');
        opt.value = y; opt.textContent = 'ปีการศึกษา ' + y;
        yearSel.appendChild(opt);
      });
      if (!_subFiltersInitialized) {
        // ตั้งค่าเริ่มต้นเป็นภาคเรียนปัจจุบันตามเวลาจริงแค่ตอนโหลดหน้าครั้งแรกเท่านั้น (ครั้งต่อไปคงค่าที่ผู้ใช้เลือกไว้เอง)
        yearSel.value = term.year;
        document.getElementById('subFilterSemester').value = term.semester;
        _subFiltersInitialized = true;
      } else if (years.indexOf(curYear) !== -1) {
        yearSel.value = curYear;
      }
    }

    function renderSubmissions() {
      var el = document.getElementById('submissionList');
      if (allSubmissions.length === 0) {
        el.innerHTML = '<div class="empty-state">ยังไม่มีผลงานที่อัปโหลด</div>';
        return;
      }
      var search = document.getElementById('subSearch').value.trim().toLowerCase();
      var fYear = document.getElementById('subFilterYear').value;
      var fSem = document.getElementById('subFilterSemester').value;
      var subs = allSubmissions.filter(function (s) {
        if (fYear && s.academicYear !== fYear) return false;
        if (fSem && s.semester !== fSem) return false;
        if (search) {
          var hay = (s.title + ' ' + (s.categoryName || '') + ' ' + (s.description || '')).toLowerCase();
          if (hay.indexOf(search) === -1) return false;
        }
        return true;
      });
      if (subs.length === 0) {
        el.innerHTML = '<div class="empty-state">ไม่พบผลงานที่ตรงกับเงื่อนไขที่เลือก</div>';
        return;
      }
      // 1.49.121026: รวมผลงานเป็น "ชุด" = ประเภทงานเดียวกัน + ปีการศึกษา/ภาคเรียนเดียวกัน (ส่งหลายไฟล์/ส่งเพิ่มทีหลังก็รวมอยู่ชุดเดียว)
      // แถวย่อ = ป้ายภาคเรียน/ปีการศึกษา + ชื่อประเภทงาน + จำนวนไฟล์ + กลุ่มบริหารงาน · ขยาย = ข้อมูลชุด + ตารางไฟล์ (ไอคอนตามชนิดไฟล์)
      // + ปุ่มพรีวิวทีละไฟล์ / เพิ่มไฟล์ในชุดนี้ / ลบทั้งชุด
      var groups = buildSubGroups(subs);
      var nFiles = subs.length;
      el.innerHTML = '<div class="ordc-count hint">' + groups.length + ' ประเภทงาน · ' + nFiles + ' ไฟล์</div><ul class="ordc-list sub-list">' + groups.map(groupRowHtml).join('') + '</ul>';
    }

    var subExpanded = {};
    var _groupIndex = {}; // key -> group (ชุดล่าสุดที่ render จากข้อมูลทั้งหมด ไม่ขึ้นกับตัวกรอง)
    function subGroupKey(s) { return (s.categoryId || ('name:' + (s.categoryName || ''))) + '|' + s.academicYear + '|' + s.semester; }
    function buildSubGroups(list) {
      var map = {}, order = [];
      list.forEach(function (s) {
        var k = subGroupKey(s);
        if (!map[k]) { map[k] = { key: k, categoryId: s.categoryId, categoryName: s.categoryName || '', academicYear: s.academicYear, semester: s.semester, items: [] }; order.push(k); }
        map[k].items.push(s);
      });
      var groups = order.map(function (k) {
        var g = map[k];
        g.items.sort(function (x, y) { return String(x.uploadedAt || '') < String(y.uploadedAt || '') ? -1 : 1; }); // ลำดับตามเวลาที่ส่ง
        g.latest = g.items[g.items.length - 1].uploadedAt || '';
        return g;
      });
      groups.sort(function (x, y) {
        var kx = x.academicYear + '|' + x.semester, ky = y.academicYear + '|' + y.semester;
        if (kx !== ky) return kx < ky ? 1 : -1;
        return String(y.latest) < String(x.latest) ? -1 : 1;
      });
      return groups;
    }
    function groupFromAll(key) {
      var items = allSubmissions.filter(function (s) { return subGroupKey(s) === key; });
      return items.length ? buildSubGroups(items)[0] : null;
    }
    function subTermTile(s) {
      var summer = s.semester === 'summer';
      return '<div class="ordc-date term" aria-hidden="true"><span class="m">ภาคเรียน</span>' +
        '<span class="d' + (summer ? ' long' : '') + '">' + (summer ? 'ฤดูร้อน' : escapeHtml(s.semester)) + '</span>' +
        '<span class="y">' + escapeHtml(s.academicYear) + '</span></div>';
    }
    // ไอคอนตามชนิดไฟล์ (ดูจาก mimeType / นามสกุลชื่อไฟล์)
    function fileIconHtml(s) { return fileTypeIconHtml(s.title || s.fileName, s.mimeType, 'sm'); } // 1.85.3
    function groupDeptChip(g) {
      var d = g.categoryId ? _catDeptMap[g.categoryId] : '';
      return d ? '<span class="ordc-chip dept-c"' + deptColorAttr(d) + '>' + escapeHtml(groupLabel(d)) + '</span>' : '';
    }
    // ข้อมูลที่ทุกไฟล์ในชุดเหมือนกัน -> แสดงด้านบน · ข้อมูลที่ต่างกัน -> แสดงใต้ชื่อไฟล์นั้น
    function groupExtras(g) {
      // 1.97: หัวข้อมาจากที่เก็บไว้กับงานแต่ละชิ้น (fieldEntries)
      var keys = [{ key: '__desc', label: 'รายละเอียด' }], seenK = {};
      g.items.forEach(function (s) { fieldEntries(s.customFieldValues).forEach(function (e) { if (!seenK[e.id]) { seenK[e.id] = 1; keys.push({ key: e.id, label: e.label }); } }); });
      var common = [], perFile = {};
      keys.forEach(function (d) {
        var vals = g.items.map(function (s) { if (d.key === '__desc') return s.description || ''; var e = fieldEntries(s.customFieldValues).filter(function (x) { return x.id === d.key; })[0]; return e ? e.text : ''; });
        var uniq = vals.filter(function (v, i) { return vals.indexOf(v) === i; });
        if (uniq.length === 1) { if (uniq[0]) common.push([d.label, uniq[0]]); }
        else g.items.forEach(function (s, i) { if (vals[i]) (perFile[s.id] = perFile[s.id] || []).push(d.label + ': ' + vals[i]); });
      });
      return { common: common, perFile: perFile };
    }
    function groupDetailHtml(g) {
      var semText = g.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + g.semester;
      var ex = groupExtras(g);
      var rows = [
        ['ประเภทงาน', g.categoryName ? categoryDotHtml(categoryColorMap[g.categoryId]) + escapeHtml(g.categoryName) + escapeHtml(g.categoryId ? categoryDeptSuffix(g.categoryId) : '') : '—'],
        ['ปีการศึกษา / ภาคเรียน', escapeHtml(semText + ' ปีการศึกษา ' + g.academicYear)]
      ];
      ex.common.forEach(function (c) { rows.push([escapeHtml(c[0]), escapeHtml(c[1])]); });
      rows.push(['ส่งล่าสุด', escapeHtml(formatDateTimeThai(g.latest))]);
      var k = escapeHtml(g.key);
      return '<table class="sub-info">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
        '<table class="sub-files"><thead><tr><th>#</th><th>ชื่อไฟล์</th><th>วันที่ส่ง</th><th><span class="sr-only">จัดการ</span></th></tr></thead><tbody>' +
        g.items.map(function (s, i) {
          var extra = ex.perFile[s.id] ? '<div class="sub-file-extra">' + escapeHtml(ex.perFile[s.id].join(' · ')) + '</div>' : '';
          return '<tr data-file-row="' + escapeHtml(s.id) + '"><td class="n">' + (i + 1) + '</td>' +
            '<td><div class="sub-file-name">' + fileIconHtml(s) + '<div><span class="sub-file-title">' + escapeHtml(s.title) + '</span>' + extra + '</div></div></td>' +
            '<td class="dt">' + escapeHtml(formatDateTimeThai(s.uploadedAt)) + '</td>' +
            // 1.50.121026: Word/Excel/PowerPoint ไม่พรีวิว (รูปแบบเพี้ยน) — ปุ่มเป็น "ดาวน์โหลด" ตรงๆ แทน
            // 1.51.121026: ทุกไฟล์มีปุ่มดาวน์โหลด (Word/Excel/PowerPoint มีแค่ดาวน์โหลด ไม่มีพรีวิว)
            '<td class="a">' + (isSurveySub(s) ? '<button type="button" class="icon-btn" data-file-preview="' + escapeHtml(s.id) + '" title="ดูคำตอบ" aria-label="ดูคำตอบ"><i class="fa-solid fa-eye"></i></button>' + delBtnHtml(s, 'คำตอบ') + '</td></tr>' : '') + (isSurveySub(s) ? '' : (false ? '' // 1.72: ทุกชนิดไฟล์พรีวิวได้ (Word/Excel/PowerPoint ผ่านตัวพรีวิวของ Drive)
              : '<button type="button" class="icon-btn" data-file-preview="' + escapeHtml(s.id) + '" title="พรีวิว" aria-label="พรีวิว ' + escapeHtml(s.title) + '"><i class="fa-solid fa-eye"></i></button>') +
              '<a class="icon-btn" href="' + escapeHtml(driveDownloadUrl(s.fileUrl) || s.fileUrl) + '" target="_blank" rel="noopener" download title="ดาวน์โหลด" aria-label="ดาวน์โหลด ' + escapeHtml(s.title) + '"><i class="fa-solid fa-download"></i></a>' +
            delBtnHtml(s, s.title) + '</td></tr>');
        }).join('') + '</tbody></table>' +
        '<div class="sub-group-bar">' +
          (g.items.every(isSurveySub) ? '<button type="button" class="btn btn-primary btn-sm" data-grp-add="' + k + '"><i class="fa-solid fa-pen-to-square"></i> แก้คำตอบ</button>' :
          '<button type="button" class="btn btn-primary btn-sm" data-grp-step="' + k + '"><i class="fa-solid fa-images"></i> พรีวิวทีละไฟล์</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-grp-add="' + k + '"><i class="fa-solid fa-plus"></i> เพิ่มไฟล์ในชุดนี้</button>') +
          (catFieldDefs(g.categoryId).length && !g.items.every(isSurveySub) ? '<button type="button" class="btn btn-secondary btn-sm" data-grp-fields="' + k + '"><i class="fa-solid fa-pen-to-square"></i> แก้ไขข้อมูลที่กรอก</button>' : '') + // 1.97
          (grpLocked(g) ? (g.items.some(function (s) { return s.rv && s.rv.req; }) ? '<button type="button" class="btn btn-secondary btn-sm" disabled><i class="fa-solid fa-hourglass-half"></i> รอพิจารณาคำขอแก้ไข</button>' : '<button type="button" class="btn btn-secondary btn-sm" data-grp-req="' + k + '"><i class="fa-solid fa-pen-to-square"></i> ขอแก้ไข / ลบทั้งชุด</button>')
            : '<button type="button" class="btn btn-danger btn-sm" data-grp-delall="' + k + '"><i class="fa-solid fa-trash"></i> ลบทั้งชุด</button>') +
        '</div>' + (grpLocked(g) ? '<p class="hint" style="margin:8px 0 0;"><i class="fa-solid fa-lock" aria-hidden="true"></i> งานที่ตรวจแล้วลบเองไม่ได้ — กด "ขอแก้ไข / ลบไฟล์" เจ้าหน้าที่อนุญาตแล้วจะลบหรือแทนที่ไฟล์ได้ · เพิ่มไฟล์ได้เลยไม่ต้องขอ (สถานะเป็นรอตรวจอีกครั้ง)</p>' : '');
    }
    // 2.22.0: ชุดงานที่ตรวจแล้ว = ลบเองไม่ได้ → ขอแก้ไข / ลบไฟล์ (เจ้าหน้าที่อนุญาตก่อน)
    function isLockedSub(s) { return !!(s.rv && s.rv.st === 'reviewed'); }
    function grpLocked(g) { return g.items.some(isLockedSub); }
    function delBtnHtml(s, label) {
      if (!isLockedSub(s)) return '<button type="button" class="icon-btn del" data-file-del="' + escapeHtml(s.id) + '" title="ลบ" aria-label="ลบ ' + escapeHtml(label) + '"><i class="fa-solid fa-trash"></i></button>';
      if (s.rv.req) return '<button type="button" class="icon-btn" disabled title="ส่งคำขอแล้ว รอเจ้าหน้าที่พิจารณา" aria-label="รอพิจารณาคำขอ"><i class="fa-solid fa-hourglass-half"></i></button>';
      return '<button type="button" class="icon-btn" data-file-req="' + escapeHtml(s.id) + '" title="ขอแก้ไข / ลบไฟล์ (ตรวจแล้ว)" aria-label="ขอแก้ไขหรือลบ ' + escapeHtml(label) + '"><i class="fa-solid fa-pen-to-square"></i></button>';
    }
    async function sendEditReq(subs, whole, label) {
      var reason = await askText('งานนี้ตรวจแล้ว — แจ้งเหตุผลให้เจ้าหน้าที่พิจารณา เมื่ออนุญาตแล้วจะลบหรือแทนที่ไฟล์ได้ (สถานะเป็น "แก้ไขเพิ่มเติม")', 'ขอแก้ไข / ลบ' + (whole ? 'ทั้งชุด' : 'ไฟล์') + (label ? ' — ' + label : ''), { placeholder: 'เช่น ส่งไฟล์ผิดภาคเรียน / ต้องการเปลี่ยนเป็นฉบับแก้ไข', okText: 'ส่งคำขอ', required: true, multiline: true });
      if (reason === null) return;
      var r = await withProgress('กำลังส่งคำขอ', async function () { for (var i = 0; i < subs.length; i++) await apiCall('teacherEditRequest', { submissionId: subs[i].id, reason: reason.trim(), whole: whole }); return true; }, { successLabel: 'ส่งคำขอแล้ว' });
      if (r.ok) loadSubmissions();
    }
    function groupRowHtml(g) {
      _groupIndex[g.key] = g;
      var open = !!subExpanded[g.key];
      var title = g.categoryName || 'ไม่ระบุประเภทงาน';
      return '<li class="ordc-item sub-group-row' + (open ? ' open' : '') + '" data-group="' + escapeHtml(g.key) + '">' +
        '<div class="ordc-main" data-grp-expand="' + escapeHtml(g.key) + '" role="button" tabindex="0" aria-expanded="' + open + '">' +
          subTermTile(g) +
          '<div class="ordc-body"><div class="ordc-title sub-item-title" title="' + escapeHtml(title) + '">' + (g.categoryId ? categoryDotHtml(categoryColorMap[g.categoryId]) : '') + escapeHtml(title) + '</div>' +
            '<div class="ordc-chips"><span class="ordc-chip cnt"><i class="fa-solid fa-copy"></i> ' + g.items.length + ' ไฟล์</span>' + groupDeptChip(g) + (grpLocked(g) ? '<span class="ordc-chip cnt"><i class="fa-solid fa-lock"></i> ตรวจแล้ว</span>' : '') + '</div></div>' +
          '<i class="fa-solid fa-chevron-down ordc-chev" aria-hidden="true"></i>' +
        '</div>' +
        (open ? '<div class="ordc-detail">' + groupDetailHtml(g) + '</div>' : '') +
        '</li>';
    }
    function findSub(id) { return allSubmissions.filter(function (s) { return s.id === id; })[0] || null; }
    function previewGroup(g, startIdx) {
      var list = g.items;
      function show(i) {
        var s = list[i];
        openFilePreview(drivePreviewUrl(s.fileUrl), s.title, s.fileUrl, undefined,
          list.length > 1 ? { index: i, total: list.length, go: show } : null, fileKindOf(s.title || s.fileName, s.mimeType));
      }
      show(Math.max(0, Math.min(startIdx || 0, list.length - 1)));
    }

    // ---------- ป็อปอัปชุดผลงาน (ปุ่ม "ส่งงานเพิ่มหรือแก้ไข" ในกำหนดส่งงาน) — ตั้งแต่ 1.49.121026 ----------
    var groupModal = document.getElementById('groupModal');
    var groupModalKey = null;
    function renderGroupModal() {
      if (!groupModalKey || groupModal.hidden) return;
      var g = groupFromAll(groupModalKey);
      if (!g) { hideModalEl(groupModal); groupModalKey = null; return; }
      _groupIndex[g.key] = g;
      document.getElementById('groupModalTitle').innerHTML = '<span>' + (g.categoryId ? categoryDotHtml(categoryColorMap[g.categoryId]) : '') + escapeHtml(g.categoryName || 'ผลงาน') + '</span>' +
        ' <span class="ordc-chip cnt"><i class="fa-solid fa-copy"></i> ' + g.items.length + ' ไฟล์</span>';
      document.getElementById('groupModalBody').innerHTML = groupDetailHtml(g);
    }
    function openGroupModal(key) {
      groupModalKey = key;
      showModalEl(groupModal);
      renderGroupModal();
    }
    document.getElementById('groupModalCloseX').addEventListener('click', function () { hideModalEl(groupModal); groupModalKey = null; });
    document.getElementById('groupModalCloseBtn').addEventListener('click', function () { hideModalEl(groupModal); groupModalKey = null; });

    async function handleSubAction(t) {
      if (t.hasAttribute('data-file-preview')) {
        var s0 = findSub(t.getAttribute('data-file-preview'));
        if (!s0) return;
        if (isSurveySub(s0)) { showAnswersModal(s0.categoryName, s0.customFieldValues, 'ตอบเมื่อ ' + formatDateTimeThai(s0.uploadedAt)); return; } // 1.98
        var g0 = groupFromAll(subGroupKey(s0));
        previewGroup(g0, g0.items.findIndex(function (x) { return x.id === s0.id; }));
        return;
      }
      if (t.hasAttribute('data-grp-step')) { var gs = groupFromAll(t.getAttribute('data-grp-step')); if (gs) previewGroup(gs, 0); return; }
      if (t.hasAttribute('data-grp-add')) {
        var ga = groupFromAll(t.getAttribute('data-grp-add'));
        if (!ga) return;
        var fromModal = !groupModal.hidden;
        if (fromModal) hideModalEl(groupModal); // ไม่ซ้อนป็อปอัป — ส่งเสร็จ/ปิดแล้วจะกลับมาที่ชุดนี้ถ้ามาจากป็อปอัป
        openUploadModal({ categoryId: ga.categoryId, academicYear: ga.academicYear, semester: ga.semester, eventId: (ga.items[0] && isSurveySub(ga.items[0]) && ga.items[0].eventId) || '', reopenGroup: fromModal ? ga.key : null });
        return;
      }
      if (t.hasAttribute('data-grp-fields')) { var gf = groupFromAll(t.getAttribute('data-grp-fields')); if (gf) openFieldsEdit(gf); return; } // 1.97
      if (t.hasAttribute('data-file-del')) {
        var sd = findSub(t.getAttribute('data-file-del'));
        if (!sd) return;
        var ok = await askConfirm('ต้องการลบไฟล์ "' + sd.title + '" ใช่หรือไม่? การลบไม่สามารถกู้คืนได้', 'ยืนยันการลบไฟล์');
        if (!ok) return;
        var r = await withProgress('กำลังลบไฟล์', function () { return apiCall('teacherDelete', { submissionId: sd.id }); }, { successLabel: 'ลบไฟล์แล้ว' });
        if (r.ok) loadSubmissions();
        return;
      }
      if (t.hasAttribute('data-file-req')) { var sq = findSub(t.getAttribute('data-file-req')); if (sq) sendEditReq([sq], false, sq.title); return; }
      if (t.hasAttribute('data-grp-req')) { // ส่ง 1 คำขอต่อชุดงานที่ตรวจแล้ว (ห้อง / รอบ)
        var gq = groupFromAll(t.getAttribute('data-grp-req')); if (!gq) return;
        var seen = {}, reps = gq.items.filter(function (s) { var kk = (s.roomId || '') + '|' + (s.eventId || ''); if (!isLockedSub(s) || s.rv.req || seen[kk]) return false; seen[kk] = 1; return true; });
        if (reps.length) sendEditReq(reps, true, gq.categoryName || '');
        return;
      }
      if (t.hasAttribute('data-grp-delall')) {
        var gd = groupFromAll(t.getAttribute('data-grp-delall'));
        if (!gd) return;
        var ok2 = await askConfirm('ต้องการลบผลงาน "' + (gd.categoryName || 'ผลงาน') + '" ' + (gd.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + gd.semester) + ' ปีการศึกษา ' + gd.academicYear + ' ทั้งชุด (' + gd.items.length + ' ไฟล์) ใช่หรือไม่? การลบไม่สามารถกู้คืนได้', 'ยืนยันการลบทั้งชุด');
        if (!ok2) return;
        var ids = gd.items.map(function (x) { return x.id; });
        var r2 = await withProgress('กำลังลบผลงานทั้งชุด', async function (p) {
          var failed = [];
          for (var i = 0; i < ids.length; i++) {
            p.setProgress(Math.round((i / ids.length) * 100), 'กำลังลบ ' + (i + 1) + '/' + ids.length);
            try { await apiCall('teacherDelete', { submissionId: ids[i] }); } catch (err) { failed.push(err.message); }
          }
          p.setProgress(100);
          if (failed.length) throw new Error('ลบไม่สำเร็จ ' + failed.length + '/' + ids.length + ' ไฟล์ — ' + failed[0]);
          return true;
        }, { successLabel: 'ลบผลงานทั้งชุดแล้ว' });
        void r2;
        loadSubmissions();
        return;
      }
    }
    function toggleGroup(key, focusAfter) {
      subExpanded[key] = !subExpanded[key];
      renderSubmissions();
      if (focusAfter) {
        var again = document.querySelector('#submissionList [data-grp-expand="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
        if (again) again.focus();
      }
    }
    [document.getElementById('submissionList'), document.getElementById('groupModalBody')].forEach(function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-file-preview],[data-file-del],[data-file-req],[data-grp-req],[data-grp-step],[data-grp-add],[data-grp-fields],[data-grp-delall],[data-grp-expand]');
        if (!t || !el.contains(t)) return;
        if (t.hasAttribute('data-grp-expand')) { toggleGroup(t.getAttribute('data-grp-expand')); return; }
        handleSubAction(t);
      });
    });
    document.getElementById('submissionList').addEventListener('keydown', function (e) {
      var t = e.target.closest && e.target.closest('[data-grp-expand]');
      if (!t || e.target !== t || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      toggleGroup(t.getAttribute('data-grp-expand'), true);
    });

    // 1.97: แก้ "ข้อมูลที่กรอก" ของงานที่ส่งแล้ว (ทุกไฟล์ในชุด) — ใช้หัวข้อปัจจุบันของประเภทงาน (เจ้าหน้าที่เพิ่มหัวข้อภายหลัง ครูมากรอกเพิ่มได้)
    var cfeModal = null, cfeGroup = null;
    function openFieldsEdit(g) {
      if (!cfeModal) {
        cfeModal = document.createElement('div'); cfeModal.className = 'modal-backdrop'; cfeModal.id = 'fieldsEditModal'; cfeModal.hidden = true;
        cfeModal.innerHTML = '<div class="modal-box" style="text-align:left"><button type="button" class="modal-close-x" id="cfeCloseX" aria-label="ปิด">✕</button><h3 id="cfeTitle" style="text-align:center">แก้ไขข้อมูลที่กรอก</h3><div class="hint" id="cfeSub" style="text-align:center"></div><div id="cfeErr" class="error-box" hidden></div><div id="cfeBody"></div><div class="modal-actions"><button type="button" class="btn btn-success" id="cfeSave">บันทึก</button><button type="button" class="btn btn-secondary" id="cfeCancel">ยกเลิก</button></div></div>';
        document.body.appendChild(cfeModal);
        var close = function () { hideModalEl(cfeModal); cfeGroup = null; };
        document.getElementById('cfeCloseX').addEventListener('click', close);
        document.getElementById('cfeCancel').addEventListener('click', close);
        document.getElementById('cfeSave').addEventListener('click', async function () {
          if (!cfeGroup) return;
          var body = document.getElementById('cfeBody'), err = document.getElementById('cfeErr'), vals = readFieldsForm(body);
          var msg = checkFieldsForm(catFieldDefs(cfeGroup.categoryId), vals);
          if (msg) { err.textContent = msg; err.hidden = false; return; }
          err.hidden = true;
          var ids = cfeGroup.items.map(function (x) { return x.id; });
          var r = await withProgress('กำลังบันทึกข้อมูล', function () { return apiCall('teacherUpdateFields', { ids: ids, values: vals }); }, { successLabel: 'บันทึกข้อมูลแล้ว' });
          if (r.ok) { close(); loadSubmissions(); }
        });
      }
      cfeGroup = g;
      document.getElementById('cfeErr').hidden = true;
      document.getElementById('cfeSub').textContent = g.categoryName + ' · ' + (g.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + g.semester) + ' ปีการศึกษา ' + g.academicYear + ' · ' + g.items.length + ' ไฟล์';
      var body = document.getElementById('cfeBody');
      body.innerHTML = fieldsFormHtml(catFieldDefs(g.categoryId), g.items[0].customFieldValues || {});
      bindFieldsForm(body);
      showModalEl(cfeModal);
    }
    async function loadSubmissions() {
      var el = document.getElementById('submissionList');
      try {
        allSubmissions = await apiCall('teacherListMine', {});
        await fillSubFilters();
        renderSubmissions();
        renderGroupModal();
        renderAssignmentChecklist();
        // renderCalendar() อ่านสถานะ "ส่งแล้วหรือยัง" ด้วย (ตั้งแต่เวอร์ชันถัดจาก V11.9.1 เพื่อตัดสินป้าย "เกินกำหนด") ซึ่งต้องใช้ allSubmissions ที่เพิ่งโหลดเสร็จ
        // ตรงนี้ — loadCalendar()/loadSubmissions() ยิงคำขอพร้อมกันตอนเปิดหน้า ลำดับเสร็จก่อนหลังไม่แน่นอน จึงเรียกซ้ำให้ชัวร์ว่าข้อมูลล่าสุดครบทั้งสองฝั่งเสมอ
        renderCalendar();
      } catch (err) {
        el.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }
    document.getElementById('subSearch').addEventListener('input', debounce(renderSubmissions, 200));
    document.getElementById('subFilterYear').addEventListener('change', renderSubmissions);
    document.getElementById('subFilterSemester').addEventListener('change', renderSubmissions);
    loadSubmissions();

    // ---------- Calendar ----------
    var calState = { year: new Date().getFullYear(), month: new Date().getMonth(), events: [] };
    // 2.02.6: กำหนดส่งเล่มชุมนุม — ปุ่มส่งงานทุกจุด (เช็คลิสต์ / ป็อปอัปรายวัน) พาไปหน้าชุมนุม เพราะเล่มสร้างและส่งจากหน้าชุมนุม
    document.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest && ev.target.closest('[data-submit-event], [data-group-event]'); if (!b) return;
      var id = b.getAttribute('data-submit-event') || b.getAttribute('data-group-event');
      var e = calState.events.filter(function (x) { return x.id === id; })[0]; if (!e || !e.clubBook) return;
      ev.preventDefault(); ev.stopPropagation(); location.href = 'club.html';
    }, true);
    var thaiMonths = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
    var thaiDow = ['อา','จ','อ','พ','พฤ','ศ','ส'];

    async function loadCalendar() {
      calState.loadErr = null;
      try { calState.events = await apiCall('teacherListCalendar', {}); } catch (err) { calState.events = []; calState.loadErr = err; } // 2.54.1: จำไว้แสดงแทน "ไม่มีกำหนดการ"
      var supSat = calState.events.filter(function (e) { return e.supervision === 'sat'; }); // 1.98.4: แบบความพึงพอใจพร้อมทำ — แสดงในการ์ดนิเทศเท่านั้น ไม่ลงปฏิทิน
      calState.events = calState.events.filter(function (e) { return e.supervision !== 'sat'; });
      setActPool(calState.events); // 1.96.4
      renderCalendar();
      renderAssignmentChecklist();
      renderSupUpcoming('supUpCard', calState.events.concat(supSat)); // 1.98.2
    }
    // ครอบคลุมทั้งช่วงวันที่ (date ถึง endDate) ไม่ใช่แค่วันเริ่มต้น — เผื่อกำหนดการนี้เป็นช่วงระยะเวลาส่งงานหลายวัน
    function eventsOnDate(dateStr) { return calEvents().filter(function (e) { return dateStr >= e.date && dateStr <= (e.endDate || e.date); }); }
    // 1.65: กรองปฏิทินตามกลุ่มบริหารงาน ('' = ทั้งหมด) — กำหนดการที่ไม่ผูกกลุ่มแสดงเฉพาะในแท็บ "ทั้งหมด" · จำค่าที่เลือกไว้ในเครื่อง
    var CAL_GROUP_KEY = 'bnkah_cal_group';
    var calGroup = ''; // 1.70: เปิดหน้าแรกทุกครั้งเริ่มที่ "ทั้งหมด" เสมอ (ไม่จำกลุ่มที่เลือกไว้ — กันครูลืมกลับมาดูงานทุกกลุ่ม)
    try { localStorage.removeItem(CAL_GROUP_KEY); } catch (e) { /* ไม่เป็นไร */ }
    function evDept(e) { if (isActivityEv(e)) return e.ownerType === 'dept' ? e.ownerGroup : ''; return e && e.categoryId ? (_catDeptMap[e.categoryId] || '') : ''; }
    // 1.96.5: ตัวกรองกลุ่ม = กลุ่มบริหารงาน (d:) หรือกลุ่มสาระการเรียนรู้ (s: — เฉพาะกิจกรรม)
    function evGroupKey(e) { if (isActivityEv(e) && e.ownerType === 'subject' && e.ownerGroup) return 's:' + e.ownerGroup; var d = evDept(e); return d ? 'd:' + d : ''; }
    function calGroupLabel(k) { k = String(k || ''); return k.indexOf('s:') === 0 ? sgLabel(k.slice(2)) : groupLabel(k.slice(2)); }
    function calGroupShort(k) { k = String(k || ''); return k.indexOf('s:') === 0 ? k.slice(2) : k.slice(2).replace(/^กลุ่มบริหารงาน/, ''); }
    // 1.81: กรองชนิด ('' ทั้งหมด / deadline / activity) + กิจกรรม "ทำซ้ำทุกปี" ฉายซ้ำในปีที่ดูอยู่และปีถัดไป
    var calKind = '';
    function calVisible(e) { return (!calGroup || evGroupKey(e) === calGroup) && (!calKind || (calKind === 'activity') === isActivityEv(e)); }
    function calExpanded() {
      var y0 = Math.min(calState.year, new Date().getFullYear()), y1 = Math.max(calState.year, new Date().getFullYear()) + 1;
      return expandRepeatEvents(calState.events, y0 + '-01-01', y1 + '-12-31');
    }
    // จำผลไว้ (ช่องวันที่เรียกซ้ำ 42 ครั้งต่อการวาด) — คำนวณใหม่เมื่อรายการ/ปี/ตัวกรองเปลี่ยน
    var _calMemo = { k: null, ev: null, v: null };
    function calEvents() {
      var k = calState.year + '|' + calKind + '|' + calGroup + '|' + calState.events.length;
      if (_calMemo.ev !== calState.events || _calMemo.k !== k) { _calMemo = { k: k, ev: calState.events, v: calExpanded().filter(calVisible) }; }
      return _calMemo.v;
    }
    function renderCalGroups(monthStartStr, monthEndStr) {
      var box = document.getElementById('calGroups');
      if (!box) return;
      var kb = document.getElementById('calKinds'); if (kb) kb.innerHTML = calKindChipsHtml(calKind);
      // 1.96.5: ดร็อปดาวน์ — แสดงเฉพาะกลุ่มที่มีรายการในเดือนนี้ (กลุ่มบริหารงาน + กลุ่มสาระการเรียนรู้)
      var inMonth = calExpanded().filter(function (e) { return (e.endDate || e.date) >= monthStartStr && e.date <= monthEndStr && (!calKind || (calKind === 'activity') === isActivityEv(e)); });
      var cnt = {}; inMonth.forEach(function (e) { var k = evGroupKey(e); if (k) cnt[k] = (cnt[k] || 0) + 1; });
      if (calGroup && !cnt[calGroup]) cnt[calGroup] = 0;
      var s = (typeof _settingsCache !== 'undefined' && _settingsCache) || cachedBrand() || {};
      var order = (s.departments || []);
      var keys = Object.keys(cnt), dk = keys.filter(function (k) { return k.indexOf('d:') === 0; }), sk = keys.filter(function (k) { return k.indexOf('s:') === 0; });
      dk.sort(function (a, b) { var ia = order.indexOf(a.slice(2)), ib = order.indexOf(b.slice(2)); if (ia === -1) ia = 9999; if (ib === -1) ib = 9999; return ia - ib || a.localeCompare(b, 'th'); });
      sk.sort(function (a, b) { return a.localeCompare(b, 'th'); });
      var color = function (k) { return k.indexOf('s:') === 0 ? (SUBJECT_GROUP_COLORS[k.slice(2)] || '#64748b') : (deptThemeColor(k.slice(2)) || '#64748b'); };
      var opt = function (k, label, n) { return '<button type="button" role="option" class="cgd-o' + (calGroup === k ? ' on' : '') + '" data-cal-group="' + escapeHtml(k) + '" aria-selected="' + (calGroup === k) + '"><span>' + (k ? '<i class="cgd-dot" style="background:' + color(k) + '"></i>' : '') + escapeHtml(label) + '</span><b>' + n + '</b></button>'; };
      var open = box.classList.contains('open');
      box.innerHTML = '<button type="button" class="cgd-btn' + (calGroup ? ' sel' : '') + '" aria-haspopup="listbox" aria-expanded="' + open + '">' + (calGroup ? '<i class="cgd-dot" style="background:' + color(calGroup) + '"></i>' + escapeHtml(calGroupShort(calGroup)) + ' <b>' + cnt[calGroup] + '</b>' : '<i class="fa-solid fa-layer-group" aria-hidden="true"></i> ทั้งหมด <b>' + inMonth.length + '</b>') + ' <i class="fa-solid fa-chevron-down cgd-ch" aria-hidden="true"></i></button>' +
        '<div class="cgd-menu" role="listbox">' + opt('', 'ทั้งหมด', inMonth.length) +
        (dk.length ? '<div class="cgd-h">กลุ่มบริหารงาน</div>' + dk.map(function (k) { return opt(k, calGroupShort(k), cnt[k]); }).join('') : '') +
        (sk.length ? '<div class="cgd-h">กลุ่มสาระการเรียนรู้</div>' + sk.map(function (k) { return opt(k, calGroupShort(k), cnt[k]); }).join('') : '') +
        '<div class="cgd-note">แสดงเฉพาะกลุ่มที่มีรายการในเดือนนี้</div></div>';
      box.hidden = false;
    }
    document.getElementById('calKinds').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-cal-kind]'); if (!b) return;
      calKind = b.getAttribute('data-cal-kind') || '';
      renderCalendar();
    });
    document.addEventListener('click', function (ev) { var bx = document.getElementById('calGroups'); if (bx && bx.classList.contains('open') && !ev.target.closest('#calGroups')) { bx.classList.remove('open'); var bb = bx.querySelector('.cgd-btn'); if (bb) bb.setAttribute('aria-expanded', 'false'); } });
    (function wireCalGroups() {
      var box = document.getElementById('calGroups');
      if (!box) return;
      box.addEventListener('click', function (ev) {
        if (ev.target.closest('.cgd-btn')) { box.classList.toggle('open'); box.querySelector('.cgd-btn').setAttribute('aria-expanded', box.classList.contains('open')); return; }
        var b = ev.target.closest('[data-cal-group]'); if (!b) return;
        box.classList.remove('open');
        calGroup = b.getAttribute('data-cal-group') || '';
        renderCalendar();
        renderAssignmentChecklist();
      });
    })();

    // ---------- จัดเรียง "แถว" (lane) ของแถบสีกำหนดการ ให้กำหนดการเดียวกันอยู่แถวเดิมทุกวันที่มันครอบคลุม (ตั้งแต่ V10.0) ----------
    // ใช้หลักการเดียวกับ Gantt chart แบบง่าย: ไล่กำหนดการที่เกี่ยวข้องกับเดือนที่กำลังแสดงตามวันเริ่มต้น แล้วจัดลงแถวว่างแถวแรกที่ไม่ทับกับกำหนดการอื่นที่ยังไม่จบ
    function computeEventLanes(events, monthStart, monthEnd) {
      var relevant = events.filter(function (e) {
        var s = e.date, en = e.endDate || e.date;
        return en >= monthStart && s <= monthEnd;
      }).slice().sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
      var laneEndDates = [];
      var laneOf = {};
      relevant.forEach(function (e) {
        var s = e.date, en = e.endDate || e.date;
        var placed = false;
        for (var i = 0; i < laneEndDates.length; i++) {
          if (laneEndDates[i] < s) { laneEndDates[i] = en; laneOf[e.id] = i; placed = true; break; }
        }
        if (!placed) { laneEndDates.push(en); laneOf[e.id] = laneEndDates.length - 1; }
      });
      return laneOf;
    }
    var MAX_CALENDAR_LANES = 2; // ช่องปฏิทินเล็ก แสดงแถบสีซ้อนกันได้สูงสุด 2 แถวต่อวัน

    // ---------- เช็คลิสต์สถานะการส่งงาน (ข้างปฏิทิน, ตั้งแต่ V9.9) ----------
    // เทียบกำหนดการในปฏิทินที่ผูกประเภทงานไว้ กับผลงานที่เคยส่งแล้ว (categoryId+ปี+ภาคเรียนตรงกัน = นับว่าส่งแล้ว
    // เป็นเกณฑ์แบบเดียวกับที่หน้าสรุปการส่งงาน "สรุปแยกแต่ละงาน" ใช้ — ไม่ได้ผูกกับ eventId เจาะจง เพราะระบบไม่มีฟิลด์นั้นในตาราง submissions)
    // ย้ายออกมาเป็นฟังก์ชันกลาง (เดิมประกาศซ้อนอยู่ในตัว renderAssignmentChecklist เท่านั้น) เพราะ renderCalendar() ด้านล่าง
    // ก็ต้องใช้เกณฑ์เดียวกันนี้ด้วย เพื่อตัดสินว่ากำหนดการที่เกินกำหนดแล้วควรยังค้างอยู่ใน "กำหนดการ" ใต้ปฏิทินหรือไม่
    // ---------- 1.93: งาน "แจ้งเตือน + เจ้าหน้าที่ตรวจรายคน" ----------
    // received = เจ้าหน้าที่ตรวจแล้ว · reported = ครูกดแจ้งว่าส่งแล้ว (รอตรวจ) · ปุ่มแจ้ง/ยกเลิก เฉพาะกำหนดการที่เปิด "ให้ครูกดแจ้งได้"
    function mcActionHtml(e, compact) {
      var m = e.manual || {}, st = m.status || '';
      var note = m.note ? '<span class="mc-note-t" title="หมายเหตุจากเจ้าหน้าที่"><i class="fa-solid fa-comment" aria-hidden="true"></i> ' + escapeHtml(m.note) + '</span>' : '';
      if (st === 'received' || st === 'late') return '<span class="mc-side"><span class="mc-badge ' + (st === 'late' ? 'late' : 'ok') + '" title="' + escapeHtml((m.by || 'เจ้าหน้าที่') + ' ตรวจ ' + formatDateThai(String(m.checkedAt).slice(0, 10))) + '"><i class="fa-solid fa-' + (st === 'late' ? 'clock' : 'circle-check') + '" aria-hidden="true"></i> ' + (st === 'late' ? 'ตรวจแล้ว (ส่งหลังกำหนด)' : 'เจ้าหน้าที่ตรวจแล้ว') + '</span>' + (compact ? '' : note) + '</span>';
      if (st === 'reported') return '<span class="mc-side"><span class="mc-badge rep"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> แจ้งแล้ว รอตรวจ</span>' + (e.selfReport ? '<button type="button" class="linklike" data-mc-unreport="' + escapeHtml(e.id) + '">ยกเลิกการแจ้ง</button>' : '') + (compact ? '' : note) + '</span>';
      if (e.selfReport && !beforeMyJoin(e)) return '<span class="mc-side"><button type="button" class="btn btn-primary btn-sm event-submit-btn" data-mc-report="' + escapeHtml(e.id) + '"><i class="fa-solid fa-hand" aria-hidden="true"></i> แจ้งว่าส่งแล้ว</button>' + (compact ? '' : note) + '</span>';
      return '<span class="mc-side"><span class="mc-badge no"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> ยังไม่ตรวจ</span>' + (compact ? '' : note) + '</span>';
    }
    function mcChecklistHtml(e) {
      var m = e.manual || {}, st = m.status || '';
      if (st === 'received' || st === 'late') return '<div class="checklist-status ' + (st === 'late' ? 'late' : 'done') + '">' + (st === 'late' ? 'ตรวจแล้ว (ส่งหลังกำหนด)' : 'เจ้าหน้าที่ตรวจแล้ว') + (m.checkedAt ? ' · ' + escapeHtml(formatDateThai(String(m.checkedAt).slice(0, 10))) : '') + '</div>' + (m.note ? '<div class="mc-note-t">' + escapeHtml(m.note) + '</div>' : '');
      return '<div class="checklist-status pending">' + (st === 'reported' ? 'แจ้งแล้ว รอเจ้าหน้าที่ตรวจ' : 'ยังไม่ตรวจ (ส่งนอกระบบ)') + '</div>' + (m.note ? '<div class="mc-note-t">' + escapeHtml(m.note) + '</div>' : '') +
        (e.selfReport && st !== 'reported' && !beforeMyJoin(e) ? '<button type="button" class="btn btn-primary btn-sm cl-round-btn" data-mc-report="' + escapeHtml(e.id) + '"><i class="fa-solid fa-hand" aria-hidden="true"></i> แจ้งว่าส่งแล้ว</button>' : '');
    }
    document.addEventListener('click', async function (ev) {
      var b = ev.target.closest('[data-mc-report],[data-mc-unreport]'); if (!b) return;
      var on = b.hasAttribute('data-mc-report'), id = b.getAttribute(on ? 'data-mc-report' : 'data-mc-unreport');
      var e = calState.events.filter(function (x) { return x.id === id; })[0];
      if (!(await askConfirm(on ? 'แจ้งเจ้าหน้าที่ว่าส่งงาน "' + (e ? e.title : '') + '" แล้ว? (เจ้าหน้าที่จะตรวจอีกครั้ง)' : 'ยกเลิกการแจ้งว่าส่งแล้ว?', on ? 'แจ้งว่าส่งแล้ว' : 'ยกเลิกการแจ้ง'))) return;
      var r = await withProgress(on ? 'กำลังแจ้ง' : 'กำลังยกเลิก', function () { return apiCall('teacherManualReport', { eventId: id, reported: on }); }, { successLabel: on ? 'แจ้งแล้ว' : 'ยกเลิกแล้ว' });
      if (!r.ok) return;
      calState.events.forEach(function (x) { if (x.id === id) x.manual = Object.assign({}, x.manual || {}, { status: on ? 'reported' : '', reportedAt: on ? new Date().toISOString() : '' }); });
      var dm = document.getElementById('dayModal'); if (dm && !dm.hidden) hideModalEl(dm);
      var sm = document.getElementById('seriesModal'); if (sm && !sm.hidden && typeof renderSeriesModal === 'function') renderSeriesModal();
      renderCalendar(); renderAssignmentChecklist();
    });
    function isAssignmentSubmitted(e) {
      if (e.task) return false; // 2.02.6: งานอัตโนมัติ (เลือกคาบนิเทศ) — เสร็จแล้วระบบเอาออกเอง
      if (e.clubBook && e.clubBook.state === 'fix') return false; // 2.02.6: เล่มชุมนุมถูกส่งกลับแก้ไข = ยังค้าง
      if (e.manualCheck) return !!(e.manual && (e.manual.status === 'received' || e.manual.status === 'late')); // 1.93: ตรวจรายคน = เจ้าหน้าที่ตรวจแล้ว
      if (e.roomBased) return !!(e.rooms && e.rooms.length) && e.rooms.every(function (r) { return !!r.submitted; }); // 1.90: งานตามห้อง = ทุกห้องที่เป็นครูที่ปรึกษาส่งแล้ว
      if (e.seriesId) return allSubmissions.some(function (s) { return s.eventId === e.id; }); // 1.88: รอบ = ไฟล์ที่ผูกรอบนี้
      return allSubmissions.some(function (s) {
        return s.categoryId === e.categoryId && s.academicYear === e.academicYear && s.semester === e.semester;
      });
    }
    // ตั้งแต่ V-ถัดไปหลัง V10.1: แสดงทุกภาคเรียน/ปีการศึกษา จัดเป็นหมวดใหญ่ "ภาคเรียน ปีการศึกษา" ก่อน แล้วค่อยลิสงานในภาคเรียนนั้นลงมา (เดิมกรองแสดงแค่ภาคเรียนปัจจุบันภาคเรียนเดียว)
    // ตั้งแต่ 1.41.111026: เช็คลิสต์ย่อ/ขยายได้เหมือนดร็อปดาวน์ต่อ "ภาคเรียน ปีการศึกษา" — ค่าเริ่มต้นขยายเฉพาะภาคเรียนปัจจุบัน (ตาม currentAcademicTerm()
    // ที่ Super Admin ตั้งไว้หรืออัตโนมัติ) · มีช่องเลือกปีการศึกษา (ค่าเริ่มต้น = ปีปัจจุบัน) · ปุ่ม ↻ = กลับไปปีปัจจุบัน + ย่อ/ขยายกลับค่าเริ่มต้น
    // 1.61: เช็คลิสต์แยกเป็นแท็บย่อย "ภาคเรียนที่ 1 / ภาคเรียนที่ 2" (+ "ภาคฤดูร้อน" เมื่อเปิดใช้) อยู่แถวเดียวกันใต้ช่องเลือกปีการศึกษา — แทนการย่อ/ขยายเดิม
    // ค่าเริ่มต้น = ภาคเรียนปัจจุบัน (ถ้าดูปีปัจจุบัน) ไม่งั้นภาคเรียนที่ 1 · แต่ละแท็บมีตัวเลขงานที่ยังไม่ส่ง · ปุ่ม ↻ = กลับไปปี/ภาคเรียนปัจจุบัน
    // 1.88.2: ลิงก์แนบอยู่ใต้ปุ่มส่งงาน/ป้ายแจ้งเตือน (คอลัมน์ขวา) ให้มองเห็นง่าย
    // 1.97.3: สีช่องวันที่ของกำหนดส่งงาน = สีกลุ่มบริหารงานเจ้าของประเภทงาน (เกินกำหนดยังเป็นสีแดง)
    function chipDeptAttr(catId) { var d = catId && typeof _catDeptMap !== 'undefined' ? _catDeptMap[catId] : ''; return d ? deptColorAttr(d) : ''; }
    function evSideHtml(action, links) {
      if (!links || !links.length) return action;
      return '<div class="ev-side">' + (action || '') + eventLinksHtml(links, false) + '</div>';
    }
    var checklistState = { term: null, loading: false, year: '', sem: '', summerOn: true };
    // 1.93.1: เช็คลิสต์การส่งงานเป็นป็อปอัป (ปุ่มข้างปุ่มเลื่อนเดือน)
    (function wireChecklistModal() {
      var m = document.getElementById('clModal');
      var close = function () { hideModalEl(m); };
      document.getElementById('clOpenBtn').addEventListener('click', function () { renderAssignmentChecklist(); showModalEl(m); });
      document.getElementById('clModalX').addEventListener('click', close);
      document.getElementById('clModalClose').addEventListener('click', close);
      // กดส่งงาน/ดูรอบจากในเช็คลิสต์ → ปิดป็อปอัปเช็คลิสต์ก่อนเปิดหน้าต่างถัดไป
      document.getElementById('assignmentChecklistBody').addEventListener('click', function (e) { if (e.target.closest('button[data-cl-fix], button[data-hr-send], button[data-submit-event], button[data-group-event]')) close(); }, true);
    })();
    function renderAssignmentChecklist() {
      var wrap = document.getElementById('assignmentChecklistBody');
      if (!wrap) return;
      if (!checklistState.term) {
        if (!checklistState.loading) {
          checklistState.loading = true;
          Promise.all([currentAcademicTerm(), getSiteSettings().catch(function () { return {}; })]).then(function (r) {
            var t = r[0];
            checklistState.term = t; checklistState.year = String(t.year); checklistState.sem = String(t.semester || '1');
            checklistState.summerOn = !(r[1] && r[1].summerEnabled === false);
            checklistState.loading = false;
            renderAssignmentChecklist();
          });
        }
        return;
      }
      var yearSel = document.getElementById('clYear');
      // ตั้งแต่ V12.0: ตัดงานประเภท "แจ้งเตือนอย่างเดียว ไม่ส่งผ่านระบบ" (e.noSubmission) ออกจากเช็คลิสต์เสมอ
      var assignments = calState.events.filter(function (e) { return !!e.categoryId && (!e.noSubmission || e.manualCheck) && !beforeMyJoin(e) && (!calGroup || evGroupKey(e) === calGroup) && hrApplies(e); });
      // 1.93.1: ตัวเลขบนปุ่ม "เช็คลิสต์การส่งงาน" = งานที่ยังไม่ส่งของภาคเรียนปัจจุบัน
      var clPendOf = function (r) { return r.roomItem ? hrItemPending(r.series) : (r.series ? seriesPending(r.series) : !r.done); };
      var curPend = clItems(assignments.filter(function (e) { return String(e.academicYear) === String(checklistState.term.year) && String(e.semester) === String(checklistState.term.semester || '1'); })).filter(clPendOf).length;
      var nEl = document.getElementById('clOpenN');
      if (nEl) { nEl.hidden = !curPend; nEl.textContent = curPend > 99 ? '99+' : curPend; document.getElementById('clOpenBtn').title = curPend ? 'ยังไม่ส่ง ' + curPend + ' งานในภาคเรียนนี้' : 'ส่งครบแล้วในภาคเรียนนี้'; }
      var years = {};
      assignments.forEach(function (e) { years[String(e.academicYear)] = true; });
      years[String(checklistState.term.year)] = true;
      var yearList = Object.keys(years).sort(function (a, b) { return String(b).localeCompare(String(a)); });
      if (!years[checklistState.year]) checklistState.year = String(checklistState.term.year);
      if (yearSel) {
        yearSel.innerHTML = yearList.map(function (y) {
          return '<option value="' + escapeHtml(y) + '"' + (y === checklistState.year ? ' selected' : '') + '>ปี ' + escapeHtml(y) + (y === String(checklistState.term.year) ? ' (ปัจจุบัน)' : '') + '</option>';
        }).join('');
      }
      var inYear = assignments.filter(function (e) { return String(e.academicYear) === checklistState.year; });
      var sems = ['1', '2'];
      if (checklistState.summerOn || inYear.some(function (e) { return e.semester === 'summer'; })) sems.push('summer');
      if (sems.indexOf(checklistState.sem) === -1) checklistState.sem = '1';
      var isCurYear = checklistState.year === String(checklistState.term.year);
      var tabs = document.getElementById('clTabs');
      if (tabs) {
        tabs.innerHTML = sems.map(function (sm) {
          var pend = clItems(inYear.filter(function (e) { return e.semester === sm; })).filter(function (r) { return r.roomItem ? hrItemPending(r.series) : (r.series ? seriesPending(r.series) : !r.done); }).length;
          var on = sm === checklistState.sem;
          var cur = isCurYear && sm === String(checklistState.term.semester);
          return '<button type="button" role="tab" data-cl-sem="' + sm + '" class="' + (on ? 'on' : '') + (cur ? ' cur' : '') + '" aria-selected="' + on + '"' + (cur ? ' title="ภาคเรียนปัจจุบัน"' : '') + '>' +
            (sm === 'summer' ? 'ฤดูร้อน' : 'ภาคเรียน ' + sm) + (pend ? '<span class="cl-tab-n" title="ยังไม่ส่ง ' + pend + ' งาน">' + (pend > 99 ? '99+' : pend) + '</span>' : '') + '</button>';
        }).join('');
      }
      var rows = clItems(inYear.filter(function (e) { return e.semester === checklistState.sem; }));
      if (!rows.length) {
        wrap.innerHTML = '<div class="empty-state" style="padding:16px 4px;">ไม่มีงานที่ต้องส่งใน' + (checklistState.sem === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + checklistState.sem) + ' ปีการศึกษา ' + escapeHtml(checklistState.year) + '</div>';
        return;
      }
      rows.sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1; // ยังไม่ส่งขึ้นก่อนเสมอ
        return new Date(a.ev.date) - new Date(b.ev.date);
      });
      wrap.innerHTML = rows.map(function (r) {
        if (r.roomItem) return hrChecklistHtml(r); // 1.90
        if (r.series) return seriesChecklistHtml(r);
        var dotColor = categoryColorMap[r.ev.categoryId] || '';
        return '<div class="checklist-item">' +
          '<div class="checklist-mark ' + (r.done ? 'done' : 'pending') + '">' + (r.done ? '<i class="fas fa-check" aria-hidden="true"></i>' : '<i class="fas fa-exclamation" aria-hidden="true"></i>') + '</div>' +
          '<div class="checklist-text">' +
            '<div class="checklist-title">' + categoryDotHtml(dotColor) + escapeHtml(r.ev.title) + (r.ev.categoryId ? categoryDeptBadgeHtml(r.ev.categoryId) : '') + '</div>' +
            (r.ev.manualCheck ? mcChecklistHtml(r.ev) : (r.done ? checklistReviewHtml(r.ev) : '<div class="checklist-status pending">ยังไม่ส่ง</div>')) +
          '</div>' +
        '</div>';
      }).join('');
    }
    // ---------- 1.88: งานแบบหลายรอบในเช็คลิสต์ — 1 รายการต่อชุด + ป้ายรายรอบ ----------
    function clItems(evs) {
      var out = [], bySeries = {};
      var byRoomSeries = {};
      evs.forEach(function (e) {
        if (e.roomBased) { var k = e.seriesId || e.id; if (!byRoomSeries[k]) { byRoomSeries[k] = { roomItem: true, series: [], ev: e, done: false }; out.push(byRoomSeries[k]); } byRoomSeries[k].series.push(e); return; } // 1.90
        if (!e.seriesId) { out.push({ ev: e, done: isAssignmentSubmitted(e) }); return; }
        if (!bySeries[e.seriesId]) { bySeries[e.seriesId] = { series: [], ev: null, done: false }; out.push(bySeries[e.seriesId]); }
        bySeries[e.seriesId].series.push(e);
      });
      out.forEach(function (r) {
        if (r.roomItem) { r.series.sort(function (a, b) { return (a.endDate || a.date).localeCompare(b.endDate || b.date) || a.roundNo - b.roundNo; }); r.done = r.series.every(isAssignmentSubmitted); r.ev = r.series[0]; return; }
        if (!r.series) return;
        r.series.sort(function (a, b) { return (a.endDate || a.date).localeCompare(b.endDate || b.date) || a.roundNo - b.roundNo; });
        r.done = r.series.every(isAssignmentSubmitted);
        r.focus = seriesFocus(r.series);
        r.ev = r.focus || r.series[0];
      });
      return out;
    }
    function seriesPending(rounds) { var t = todayYmd(); return rounds.some(function (e) { return e.date <= t && !isAssignmentSubmitted(e); }); }
    // รอบที่ควรส่งตอนนี้: รอบที่เปิดแล้วแต่ยังไม่ส่ง (เก่าสุดก่อน) → ไม่มีก็รอบถัดไปที่ยังไม่ส่ง
    function seriesFocus(rounds) {
      var t = todayYmd();
      return rounds.filter(function (e) { return e.date <= t && !isAssignmentSubmitted(e); })[0] || rounds.filter(function (e) { return !isAssignmentSubmitted(e); })[0] || null;
    }
    function roundFirstSent(e) { var at = ''; allSubmissions.forEach(function (s) { if (s.eventId === e.id && (!at || s.uploadedAt < at)) at = s.uploadedAt; }); return at; }
    function roundShort(e) { var l = e.roundLabel || ('รอบ ' + e.roundNo); var m = /^(\S+) \d{4}$/.exec(l); return m ? m[1] : l; }
    function seriesChecklistHtml(r) {
      var t = todayYmd(), rounds = r.series, f = r.focus, sent = rounds.filter(isAssignmentSubmitted).length;
      var name = rounds[0].categoryName || rounds[0].title.replace(/\s*\([^()]*\)\s*$/, '');
      var chips = rounds.map(function (e) {
        var done = isAssignmentSubmitted(e), end = e.endDate || e.date, cls, txt = roundShort(e), ic = '';
        var rv = e.review && e.review.status;
        if (done) {
          var late = String(roundFirstSent(e)).slice(0, 10) > end;
          cls = rv === 'revise' ? 'fx' : (late ? 'late' : 'ok');
          if (e.manualCheck) { late = !!(e.manual && e.manual.status === 'late'); rv = ''; cls = late ? 'late' : 'ok'; } // 2.51.0: ตามที่ผู้ตรวจเลือก
          ic = rv === 'revise' ? ' แก้ไข <i class="fa-solid fa-pen" aria-hidden="true"></i>' : (late ? ' เกินกำหนด <i class="fa-solid fa-check" aria-hidden="true"></i>' : (rv === 'reviewed' ? ' ตรวจแล้ว <i class="fa-solid fa-check-double" aria-hidden="true"></i>' : ' ส่งแล้ว <i class="fa-solid fa-check" aria-hidden="true"></i>'));
        } else if (e.date > t) { cls = 'wait'; }
        else if (end < t) { cls = 'no'; ic = ' ยังไม่ส่ง'; }
        else { cls = 'open'; ic = ' รอส่ง'; }
        return '<span class="cl-rchip ' + cls + '" title="' + escapeHtml((e.roundLabel || '') + ' · ครบกำหนด ' + formatDateThai(end)) + '">' + escapeHtml(txt) + ic + '</span>';
      }).join('');
      var meta = '';
      if (f) { var dl = daysLeftInfo(f.endDate || f.date); meta = 'รอบ ' + escapeHtml(f.roundLabel || f.roundNo) + ' ครบกำหนด ' + escapeHtml(formatDateThai(f.endDate || f.date)) + (dl ? ' · <span class="days-left ' + dl.cls + '">' + escapeHtml(dl.text) + '</span>' : ''); }
      var btn = f && f.manualCheck ? '<div class="cl-round-mc">' + mcActionHtml(f) + '</div>' : f && !beforeMyJoin(f) ? '<button type="button" class="btn ' + ((f.endDate || f.date) < t ? 'btn-danger' : 'btn-primary') + ' btn-sm cl-round-btn" data-cl-fix="' + escapeHtml(f.id) + '"><i class="fa-solid fa-upload" aria-hidden="true"></i> ส่งงานรอบ ' + escapeHtml(roundShort(f)) + '</button>' : '';
      var rvBlocks = rounds.filter(function (e) { return e.review && e.review.status === 'revise'; }).map(function (e) {
        return '<div class="cl-round-rv"><div class="cl-round-rv-h">รอบ ' + escapeHtml(e.roundLabel || e.roundNo) + '</div>' + checklistReviewHtml(e) + '</div>';
      }).join('');
      var dotColor = categoryColorMap[rounds[0].categoryId] || '';
      return '<div class="checklist-item cl-series">' +
        '<div class="checklist-mark ' + (r.done ? 'done' : 'pending') + '">' + (r.done ? '<i class="fas fa-check" aria-hidden="true"></i>' : '<i class="fas fa-exclamation" aria-hidden="true"></i>') + '</div>' +
        '<div class="checklist-text">' +
          '<div class="checklist-title">' + categoryDotHtml(dotColor) + escapeHtml(name) + categoryDeptBadgeHtml(rounds[0].categoryId) + '</div>' +
          (meta ? '<div class="cl-round-meta">' + meta + '</div>' : '') +
          '<div class="cl-rchips">' + chips + '</div>' +
          '<div class="checklist-status ' + (r.done ? 'done' : 'pending') + '">ส่งแล้ว ' + sent + '/' + rounds.length + ' รอบ</div>' +
          eventLinksHtml(evLinksOf(rounds[0]), false) + rvBlocks + btn +
        '</div>' +
      '</div>';
    }
    // ---------- 1.90: งานตามห้อง (สมุดโฮมรูมจากเว็บเช็คชื่อ) ----------
    // แสดงเฉพาะครูที่ปรึกษา (มีห้อง) · เว็บเช็คชื่อติดต่อไม่ได้ = แสดงพร้อมข้อความ · 1 รายการต่อชุด → แถวละห้อง + ป้ายรายรอบ + ปุ่ม "ส่งสมุดรอบ …"
    function hrApplies(e) { return !e.roomBased || (e.rooms && e.rooms.length > 0) || !!e.roomError; }
    function hrRoomOf(e, roomId) { return (e.rooms || []).filter(function (r) { return r.roomId === roomId; })[0] || null; }
    // 1.92: สมุดต้องรอจบเดือน — ส่งได้ตั้งแต่วันที่ 1 ของเดือนถัดไป · เตือน 3 วันก่อนครบกำหนด ถึง 7 วันหลังสิ้นเดือน (ตรงกับ bookWindow ใน Worker)
    function hrWin(e) {
      if (e.roomMode === 1 && e.bookFrom) { var o0 = String(e.date || e.endDate), en0 = String(e.endDate || e.date); return { open: o0, grace: en0, remindFrom: o0 < en0 ? o0 : en0 }; } // 2.38.4: ตั้งช่วงของเล่มไว้ = ส่งได้ตามช่วงวันที่ของรอบ · เกินกำหนดหลังวันสิ้นสุด
      if (e.roomMode >= 2) { var en = String(e.endDate || e.date); return { open: String(e.date), grace: en, remindFrom: new Date(Date.parse(en + 'T00:00:00Z') - 3 * 864e5).toISOString().slice(0, 10) }; } // 1.96: ส่งไฟล์/ตรวจรายห้อง = ตามช่วงกำหนดส่ง
      var end = String(e.endDate || e.date), y = Number(end.slice(0, 4)), mo = Number(end.slice(5, 7));
      var d = function (t) { return new Date(t).toISOString().slice(0, 10); }, endT = Date.parse(end + 'T00:00:00Z'), last = Date.UTC(y, mo, 0);
      return { open: d(Date.UTC(y, mo, 1)), grace: d(Math.max(endT, last) + 7 * 864e5), remindFrom: d(endT - 3 * 864e5) };
    }
    function hrRoundState(e, roomId) {
      var t = todayYmd(), rs = hrRoomOf(e, roomId), w = hrWin(e), rv = rs && rs.review && rs.review.status;
      if (rs && rs.submitted) return rs.submitted.checked ? (rs.submitted.late ? 'late' : 'ok') : rv === 'revise' ? 'fx' : (rv === 'reviewed' ? 'rv' : (String(rs.submitted.at).slice(0, 10) > w.grace ? 'late' : 'ok'));
      if (t < w.open) return t >= w.remindFrom ? 'soon' : 'wait';
      return t > w.grace ? 'no' : 'open';
    }
    function hrSoonBtn(e, cls) { return '<button type="button" class="btn btn-secondary btn-sm ' + cls + '" disabled title="ยังไม่ถึงช่วงส่ง"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> ส่งได้ตั้งแต่ ' + escapeHtml(formatDateThai(hrWin(e).open)) + '</button>'; }
    function hrNeedsAction(st) { return st === 'fx' || st === 'no' || st === 'open'; }
    function hrItemPending(rounds) { var rooms = (rounds[0].rooms || []); return rooms.some(function (r) { return rounds.some(function (e) { return hrNeedsAction(hrRoundState(e, r.roomId)) && e.date <= todayYmd(); }); }); }
    function hrChecklistHtml(r) {
      var rounds = r.series, first = rounds[0], name = first.categoryName || first.title.replace(/\s*\([^()]*\)\s*$/, '');
      var dotColor = categoryColorMap[first.categoryId] || '';
      var body;
      if (first.roomError) body = '<div class="cl-msg fix"><b>เชื่อมเว็บเช็คชื่อไม่ได้</b>' + escapeHtml(first.roomError) + '</div>';
      else body = (first.rooms || []).map(function (room) {
        var focus = rounds.filter(function (e) { return hrRoundState(e, room.roomId) === 'fx'; })[0] || rounds.filter(function (e) { var s2 = hrRoundState(e, room.roomId); return (s2 === 'no' || s2 === 'open'); })[0] || null;
        var sent = rounds.filter(function (e) { var rs = hrRoomOf(e, room.roomId); return rs && rs.submitted; }).length;
        var chips = rounds.map(function (e) {
          var st2 = hrRoundState(e, room.roomId), lab = rounds.length > 1 ? roundShort(e) : 'รอบนี้';
          var txt = { ok: ' ส่งแล้ว <i class="fa-solid fa-check" aria-hidden="true"></i>', rv: ' ตรวจแล้ว <i class="fa-solid fa-check-double" aria-hidden="true"></i>', late: ' เกินกำหนด <i class="fa-solid fa-check" aria-hidden="true"></i>', fx: ' แก้ไข <i class="fa-solid fa-pen" aria-hidden="true"></i>', no: ' ยังไม่ส่ง', open: ' รอส่ง', soon: ' ยังส่งไม่ได้', wait: '' }[st2];
          var rs = hrRoomOf(e, room.roomId);
          var tip = (e.roundLabel || '') + ' · ครบกำหนด ' + formatDateThai(e.endDate || e.date) + (rs && rs.submitted ? ' · ส่งโดย ' + rs.submitted.by + ' ' + formatDateThai(rs.submitted.at) : '');
          return '<span class="cl-rchip ' + ({ ok: 'ok', rv: 'ok', late: 'late', fx: 'fx', no: 'no', open: 'open', wait: 'wait' }[st2]) + '" title="' + escapeHtml(tip) + '">' + escapeHtml(lab) + txt + '</span>';
        }).join('');
        var fixMsg = rounds.map(function (e) { var rs = hrRoomOf(e, room.roomId); return rs && rs.review && rs.review.status === 'revise' && rs.review.comment ? '<div class="cl-msg fix"><b>' + (rounds.length > 1 ? 'รอบ ' + escapeHtml(e.roundLabel || e.roundNo) + ' · ' : '') + 'ข้อความจาก ' + escapeHtml(rs.review.by || 'เจ้าหน้าที่') + '</b>' + escapeHtml(rs.review.comment) + '</div>' : ''; }).join('');
        var btn = focus && first.roomMode !== 3 ? '<button type="button" class="btn ' + (hrRoundState(focus, room.roomId) === 'open' ? 'btn-primary' : 'btn-danger') + ' btn-sm cl-round-btn" data-hr-send="' + escapeHtml(focus.id + '|' + room.roomId) + '"><i class="fa-solid fa-' + (first.roomMode === 2 ? 'file-arrow-up' : 'book-open') + '" aria-hidden="true"></i> ' + hrVerb(first) + (rounds.length > 1 ? 'รอบ ' + escapeHtml(roundShort(focus)) : '') + '</button>' : '';
        if (!focus) { var soonR = rounds.filter(function (e) { return hrRoundState(e, room.roomId) === 'soon'; })[0]; if (soonR) btn = hrSoonBtn(soonR, 'cl-round-btn'); } // 1.92
        var co = (room.advisors || []).filter(function (n) { return n !== (session && session.name); });
        return '<div class="hr-room"><div class="hr-room-h"><b>ห้อง ' + escapeHtml(room.roomName) + '</b>' + (co.length ? '<small> · ร่วมกับ ' + escapeHtml(co.join(', ')) + '</small>' : '') + '</div>' +
          '<div class="cl-rchips">' + chips + '</div>' + (rounds.length > 1 ? '<div class="checklist-status ' + (sent === rounds.length ? 'done' : 'pending') + '">ส่งแล้ว ' + sent + '/' + rounds.length + ' รอบ</div>' : '') + fixMsg + btn + '</div>';
      }).join('');
      return '<div class="checklist-item cl-series cl-hr">' +
        '<div class="checklist-mark ' + (r.done ? 'done' : 'pending') + '">' + (r.done ? '<i class="fas fa-check" aria-hidden="true"></i>' : '<i class="fas fa-exclamation" aria-hidden="true"></i>') + '</div>' +
        '<div class="checklist-text"><div class="checklist-title">' + categoryDotHtml(dotColor) + escapeHtml(name) + ' <span class="hr-tag"><i class="fa-solid fa-door-open" aria-hidden="true"></i> ' + hrModeTag(first) + '</span>' + categoryDeptBadgeHtml(first.categoryId) + '</div>' +
        body + eventLinksHtml(evLinksOf(first), false) + '</div></div>';
    }
    // ป็อปอัป "ส่งสมุดโฮมรูม": ดึงบันทึกจากเว็บเช็คชื่อ → สรุป → ดูตัวอย่าง PDF / ส่งเข้าระบบ
    var hrState = null;
    function hrMonthOf(e) { return String(e.endDate || e.date).slice(0, 7); }
    // 2.38.4: ช่วงของเล่ม — ตั้งไว้ในรอบ > ชื่อรอบเป็นเดือน (เช่น "พ.ย. 2569") > เดือนของวันสิ้นสุด
    function hrLabelMonth(lb) {
      var m = /^\s*(\S+)\s+(\d{4})\s*$/.exec(String(lb || '')); if (!m) return '';
      var i = TH_MONTHS_SHORT.indexOf(m[1]); if (i === -1 && typeof HR_TH_MONTHS !== 'undefined') i = HR_TH_MONTHS.indexOf(m[1]); if (i === -1) return '';
      var y = Number(m[2]); if (y > 2400) y -= 543; return y + '-' + String(i + 1).padStart(2, '0');
    }
    function hrMonthRange(mo) { var y = Number(mo.slice(0, 4)), m = Number(mo.slice(5, 7)); return { from: mo + '-01', to: mo + '-' + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0') }; }
    function hrRangeOf(e) { if (e.bookFrom && e.bookTo) return { from: e.bookFrom, to: e.bookTo }; return hrMonthRange(hrLabelMonth(e.roundLabel) || hrMonthOf(e)); }
    function hrMonthsIn(a, b) { var out = [], y = Number(a.slice(0, 4)), m = Number(a.slice(5, 7)); while (out.length < 4) { var k = y + '-' + String(m).padStart(2, '0'); out.push(k); if (k >= b.slice(0, 7)) break; m++; if (m > 12) { m = 1; y++; } } return out; }
    // 1.96: งานตามห้อง 3 แบบ — 1 สมุดโฮมรูม (ดึงจากเว็บเช็คชื่อ) · 2 ส่งไฟล์รายห้อง · 3 ตรวจรายห้อง (ส่งนอกระบบ เจ้าหน้าที่ตรวจ)
    function hrVerb(e) { return e.roomMode === 2 ? 'ส่งไฟล์' : e.roomMode === 3 ? 'ดูสถานะ' : 'ส่งสมุด'; }
    function hrModeTag(e) { return e.roomMode === 2 ? 'งานตามห้อง · ส่งไฟล์' : e.roomMode === 3 ? 'งานตามห้อง · เจ้าหน้าที่ตรวจ' : 'งานตามห้อง'; }
    function hrSetupModal(ev, room) {
      var m3 = ev.roomMode === 3, m2 = ev.roomMode === 2, rs = hrRoomOf(ev, room.roomId);
      document.getElementById('hrMonthField').hidden = m2 || m3;
      document.getElementById('hrSendHint').hidden = m2 || m3;
      document.querySelectorAll('#hrSendModal [data-hr-act]').forEach(function (b) { var a = b.getAttribute('data-hr-act'); b.hidden = m3 || (m2 && a !== 'send'); b.disabled = m2; });
      var sendB = document.querySelector('#hrSendModal [data-hr-act="send"]'); sendB.innerHTML = '<i class="fa-solid fa-paper-plane" aria-hidden="true"></i> ' + (m2 ? 'ส่งไฟล์เข้าระบบ' : 'ส่งสมุดเข้าระบบ');
      document.getElementById('hrSendTitle').textContent = (m2 ? 'ส่งไฟล์ ' : m3 ? '' : 'ส่งสมุดโฮมรูม ') + 'ห้อง ' + room.roomName + ' · ' + (ev.categoryName || ev.title) + (ev.seriesId ? ' · รอบ ' + (ev.roundLabel || ev.roundNo) : '');
      var box = document.getElementById('hrSendBody'), w = hrWin(ev), st = hrRoundState(ev, room.roomId);
      var due = 'กำหนดส่ง ' + escapeHtml(ev.endDate && ev.endDate !== ev.date ? formatDateThai(ev.date) + ' – ' + formatDateThai(ev.endDate) : formatDateThai(ev.endDate || ev.date));
      if (m3) {
        var s3 = rs && rs.submitted ? '<span class="mc-badge ' + (rs.submitted.late ? 'late' : 'ok') + '"><i class="fa-solid fa-' + (rs.submitted.late ? 'clock' : 'circle-check') + '" aria-hidden="true"></i> ' + (rs.submitted.late ? 'ตรวจแล้ว (ส่งหลังกำหนด)' : 'เจ้าหน้าที่ตรวจแล้ว') + '</span> <small>' + escapeHtml(formatDateThai(String(rs.submitted.at).slice(0, 10)) + (rs.submitted.by ? ' · ' + rs.submitted.by : '')) + '</small>' : '<span class="mc-badge no">ยังไม่ตรวจ</span>';
        box.innerHTML = '<p style="margin:0 0 8px;">' + due + '</p><p style="margin:0 0 8px;">' + s3 + '</p>' + (rs && rs.note ? '<div class="cl-msg"><b>หมายเหตุจากเจ้าหน้าที่</b>' + escapeHtml(rs.note) + '</div>' : '') + '<p class="hint">งานนี้ส่งนอกระบบ (เช่น ส่งเอกสารที่ห้องกลุ่มบริหารงาน) — เจ้าหน้าที่จะบันทึกว่าห้องไหนส่งแล้วในระบบเอง</p>';
      } else if (m2) {
        box.innerHTML = '<p style="margin:0 0 8px;">' + due + '</p><div class="field"><label for="hrFile">ไฟล์ของห้อง ' + escapeHtml(room.roomName) + '</label><input type="file" id="hrFile" /></div>' +
          (rs && rs.submitted ? '<div class="hr-warn info"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ห้องนี้ส่งแล้วโดย ' + escapeHtml(rs.submitted.by) + ' (' + escapeHtml(formatDateThai(rs.submitted.at)) + ') — ส่งใหม่จะแทนฉบับเดิม</div>' : '') +
          (todayYmd() < w.open ? '<div class="hr-warn info"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> ส่งได้ตั้งแต่ ' + escapeHtml(formatDateThai(w.open)) + '</div>' : '') +
          '<p class="hint">ครูที่ปรึกษาของห้องคนใดคนหนึ่งส่งก็ได้ · ส่งใหม่ = แทนฉบับเดิมจนกว่าเจ้าหน้าที่จะตรวจ</p>';
        document.getElementById('hrFile').addEventListener('change', function () { sendB.disabled = !this.files.length; });
      }
    }
    async function openHrSend(eventId, roomId) {
      var ev = calState.events.filter(function (x) { return x.id === eventId; })[0]; if (!ev) return;
      var room = hrRoomOf(ev, roomId) || { roomId: roomId, roomName: roomId };
      var rg0 = hrRangeOf(ev);
      hrState = { ev: ev, room: room, month: rg0.from.slice(0, 7), from: rg0.from, to: rg0.to, model: null, blob: null };
      if (ev.roomMode >= 2) { document.getElementById('hrSendErr').hidden = true; hrSetupModal(ev, room); showModalEl(document.getElementById('hrSendModal')); return; }
      hrSetupModal(ev, room);
      document.getElementById('hrSendTitle').textContent = 'ส่งสมุดโฮมรูม ห้อง ' + room.roomName + (ev.seriesId ? ' · รอบ ' + (ev.roundLabel || ev.roundNo) : '');
      document.getElementById('hrFrom').value = hrState.from; document.getElementById('hrTo').value = hrState.to;
      document.getElementById('hrSendErr').hidden = true;
      showModalEl(document.getElementById('hrSendModal'));
      await hrLoadModel();
    }
    async function hrLoadModel() {
      var box = document.getElementById('hrSendBody'), btns = document.querySelectorAll('#hrSendModal [data-hr-act]');
      hrState.model = null; hrState.blob = null; btns.forEach(function (b) { b.disabled = true; });
      box.innerHTML = '<div class="loading">กำลังดึงบันทึกโฮมรูมจากเว็บเช็คชื่อ</div>';
      try { // 2.38.4: ช่วงของเล่ม (อาจคร่อมเดือน) — ดึงทีละเดือนแล้วตัดเฉพาะวันในช่วง
        var ms = hrMonthsIn(hrState.from, hrState.to), parts = [], lastErr = null;
        for (var mi = 0; mi < ms.length; mi++) { try { parts.push(await apiCall('hrMonthData', { roomId: hrState.room.roomId, month: ms[mi] })); } catch (e1) { lastErr = e1; } }
        if (!parts.length) throw lastErr || new Error('ไม่พบข้อมูล');
        var md = Object.assign({}, parts[0], { month: hrState.from.slice(0, 7), from: hrState.from, to: hrState.to });
        md.rows = [].concat.apply([], parts.map(function (x) { return x.rows || []; })).filter(function (r) { return r.date >= hrState.from && r.date <= hrState.to; });
        hrState.model = md;
      }
      catch (err) { box.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>'; return; }
      hrApplyActs(hrState.model); hrRenderBody();
    }
    // 2.38.6: คาบกิจกรรมที่ตั้งในปฏิทิน (เว็บเช็คชื่อ) = กิจกรรมโรงเรียน · วันที่ยังไม่บันทึก = ปุ่มบันทึกย้อนหลัง (หน้าวิชาที่สอน) · ครูที่ปรึกษาลาทุกคน = ไม่ได้จัด (Worker)
    function hrApplyActs(md) {
      (md.rows || []).forEach(function (r) {
        if (r.kind === 'override' && /มีกิจกรรม:/.test(r.text || '')) { r.kind = 'activity'; r.text = 'กิจกรรมโรงเรียน: ' + String(r.text).split('มีกิจกรรม:').pop().trim(); }
      });
      try { localStorage.removeItem('bnkah_hract_' + hrState.room.roomId); } catch (e) { /* ข้าม — ล้างค่าที่จำไว้จาก 2.38.5 */ }
    }
    function hrNoneBox() {
      var rows = hrState.model.rows.filter(function (r) { return r.kind === 'none'; }), lv = hrState.model.rows.filter(function (r) { return r.leaveAuto; });
      var sid = hrState.model.subjectId || '';
      var h = '';
      if (rows.length) h += '<div class="hr-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ยังไม่ได้บันทึกโฮมรูม ' + rows.length + ' วัน — กด "บันทึกย้อนหลัง" (เปิดหน้าวิชาที่สอนในแท็บใหม่) บันทึกเสร็จแล้วกลับมากด "ดึงข้อมูลใหม่"' +
        rows.map(function (r) {
          var href = 'teach.html' + (sid ? '?subject=' + encodeURIComponent(sid) + '&date=' + encodeURIComponent(r.date) + (r.period != null && !isNaN(r.period) ? '&period=' + encodeURIComponent(r.period) : '') : '');
          return '<div class="hr-act-row"><b>' + escapeHtml(formatDateThai(r.date)) + '</b>' + (r.leaveNote ? '<span class="hr-lv-note"><i class="fa-solid fa-plane-departure" aria-hidden="true"></i> ' + escapeHtml(r.leaveNote) + '</span>' : '') +
            '<a class="btn btn-primary btn-sm" href="' + escapeHtml(href) + '" target="_blank" rel="noopener"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> บันทึกย้อนหลัง</a></div>';
        }).join('') + '</div>';
      if (lv.length) h += '<div class="hr-warn info"><i class="fa-solid fa-plane-departure" aria-hidden="true"></i> นับเป็นไม่ได้จัด (ครูที่ปรึกษาแจ้งลา / ไปราชการในระบบ): ' + lv.map(function (r) { return escapeHtml(formatDateThai(r.date)) + ' ' + escapeHtml(String(r.text).replace(/\s*\(แจ้งในระบบ\)$/, '')); }).join(' · ') + '</div>';
      return h;
    }
    function hrRenderBody() {
      var box = document.getElementById('hrSendBody'), btns = document.querySelectorAll('#hrSendModal [data-hr-act]'); hrState.blob = null;
      var st = hrModelStats(hrState.model), rs = hrRoomOf(hrState.ev, hrState.room.roomId);
      var tile = function (n, t, cls) { return '<div class="hr-tile ' + cls + '"><b>' + n + '</b><span>' + t + '</span></div>'; };
      box.innerHTML = '<div class="hr-tiles">' + tile(st.days, 'คาบตามตาราง', '') + tile(st.held, 'จัดกิจกรรม', 'ok') + tile(st.not, 'ไม่ได้จัด', 'no') + tile(st.override, st.act ? 'วิชาอื่น / กิจกรรม' : 'สอนวิชาอื่นแทน', 'ov') + tile(st.none, 'ยังไม่บันทึก', 'wt') + '</div>' +
        '<p class="hint" style="margin:8px 0 0;">ห้อง ' + escapeHtml(hrState.model.roomName) + ' · ' + escapeHtml(hrPeriodLabel(hrState.model)) + ' · ภาคเรียนที่ ' + escapeHtml(hrState.model.term) + '/' + escapeHtml(hrState.model.year) + ' · รูปกิจกรรม ' + st.photos + ' รูป · ครูที่ปรึกษา: ' + escapeHtml(hrState.model.advisors.join(', ') || '-') + '</p>' +
        hrNoneBox() +
        (rs && rs.submitted ? '<div class="hr-warn info"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ห้องนี้ส่งรอบนี้แล้วโดย ' + escapeHtml(rs.submitted.by) + ' (' + escapeHtml(formatDateThai(rs.submitted.at)) + ') — ส่งใหม่จะแทนฉบับเดิม</div>' : '');
      var w0 = hrWin(hrState.ev), early = todayYmd() < w0.open;
      if (early) box.insertAdjacentHTML('beforeend', '<div class="hr-warn info"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> สมุดรอบนี้ส่งได้ตั้งแต่ ' + escapeHtml(formatDateThai(w0.open)) + (hrState.ev.bookFrom ? '' : ' (รอให้จบเดือนก่อน)') + ' — ตอนนี้ดูตัวอย่าง PDF ได้</div>');
      btns.forEach(function (b) { b.disabled = early && b.getAttribute('data-hr-act') === 'send'; });
    }
    async function hrMakePdf(p) {
      if (hrState.blob) return hrState.blob;
      var s0 = await getSiteSettings().catch(function () { return {}; });
      hrState.blob = await hrBuildBookletPdf(hrState.model, { schoolName: s0.siteName || '', onProgress: function (pct, txt) { if (p) p.setProgress(pct * 0.6, txt); } });
      return hrState.blob;
    }
    function hrFileName() { var m = hrState.model, full = hrPeriodLabel(m) === hrMonthLabel(m.from.slice(0, 7)); return 'สมุดโฮมรูม_' + m.roomName.replace(/\//g, '-') + '_' + (full ? m.from.slice(0, 7) : m.from + '_' + m.to) + '.pdf'; }
    (function wireHrSend() {
      var m = document.getElementById('hrSendModal'); if (!m) return;
      document.getElementById('hrSendCloseX').addEventListener('click', function () { hideModalEl(m); });
      ['hrFrom', 'hrTo'].forEach(function (id) { document.getElementById(id).addEventListener('change', function () {
        var a = document.getElementById('hrFrom').value, b = document.getElementById('hrTo').value; if (!a || !b) return;
        if (a > b) { showToast('วันเริ่มต้องไม่หลังวันสุดท้าย', true); return; }
        hrState.from = a; hrState.to = b; hrState.month = a.slice(0, 7); hrLoadModel();
      }); });
      m.addEventListener('click', async function (e) {
        var b = e.target.closest('[data-hr-act]'); if (!b || b.disabled || !hrState) return;
        var act = b.getAttribute('data-hr-act'), err = document.getElementById('hrSendErr'); err.hidden = true;
        if (hrState.ev.roomMode === 2 && act === 'send') { // 1.96: ส่งไฟล์รายห้อง
          var f2 = document.getElementById('hrFile').files[0]; if (!f2) return;
          var ev2 = hrState.ev;
          if (!(await askConfirm('ส่งไฟล์ "' + escapeHtml(f2.name) + '" ของห้อง ' + escapeHtml(hrState.room.roomName) + ' เข้าระบบ?', 'ยืนยันการส่งงานตามห้อง'))) return;
          var r2 = await withProgress('กำลังส่งไฟล์', async function (p) {
            await submitWorkFile(f2, { academicYear: ev2.academicYear, semester: ev2.semester, categoryId: ev2.categoryId, eventId: ev2.seriesId ? ev2.id : '', roomId: hrState.room.roomId, title: (ev2.categoryName || ev2.title) + ' ห้อง ' + hrState.room.roomName,
              onStage: function (stage) { if (stage === 'upload') p.setProgress(10, 'กำลังอัปโหลด'); else if (stage === 'finalize') p.setProgress(95, 'กำลังบันทึก'); },
              onProgress: function (fr) { p.setProgress(10 + 83 * fr); } });
            return true;
          }, { successLabel: 'ส่งไฟล์แล้ว', upload: true });
          if (r2.ok) { hideModalEl(m); loadCalendar(); loadSubmissions(); } else { err.textContent = r2.error.message; err.hidden = false; }
          return;
        }
        if (!hrState.model) return;
        if (act === 'reload') { hrLoadModel(); return; }
        if (act === 'preview') {
          var w = window.open('', '_blank');
          var r0 = await withProgress('กำลังสร้างตัวอย่าง PDF', async function (p) { var bl = await hrMakePdf(p); p.setProgress(100, 'เสร็จแล้ว'); return bl; }, { successLabel: 'สร้างตัวอย่างแล้ว' });
          if (r0.ok) { var url = URL.createObjectURL(r0.data || hrState.blob); if (w) w.location.href = url; else downloadBlob(hrState.blob, hrFileName()); }
          else if (w) w.close();
          return;
        }
        if (act === 'send') {
          var ok = await askConfirm('ส่งสมุดโฮมรูมห้อง ' + hrState.room.roomName + ' (' + hrPeriodLabel(hrState.model) + ') เข้าระบบ?', 'ยืนยันการส่งสมุดโฮมรูม');
          if (!ok) return;
          var ev = hrState.ev;
          var r = await withProgress('กำลังส่งสมุดโฮมรูม', async function (p) {
            var blob = await hrMakePdf(p);
            var file = new File([blob], hrFileName(), { type: 'application/pdf' });
            await submitWorkFile(file, { academicYear: ev.academicYear, semester: ev.semester, categoryId: ev.categoryId, eventId: ev.seriesId ? ev.id : '', roomId: hrState.room.roomId, title: 'สมุดโฮมรูม ห้อง ' + hrState.room.roomName + ' ' + hrPeriodLabel(hrState.model),
              onStage: function (stage) { if (stage === 'upload') p.setProgress(65, 'กำลังอัปโหลด'); else if (stage === 'finalize') p.setProgress(95, 'กำลังบันทึก'); },
              onProgress: function (fr) { p.setProgress(65 + 28 * fr); } });
            return true;
          }, { successLabel: 'ส่งสมุดโฮมรูมแล้ว', upload: true });
          if (r.ok) { hideModalEl(m); loadCalendar(); loadSubmissions(); }
          else { err.textContent = r.error.message; err.hidden = false; }
        }
      });
    })();
    // 1.80: ผลการตรวจผลงาน — ไม่มีคำว่าผ่าน/ไม่ผ่าน · ยังไม่ตรวจ = "ส่งแล้ว" ตามปกติ (ไม่มีป้ายรอตรวจ)
    // ส่งไฟล์เพิ่มเติมหลัง "แก้ไขเพิ่มเติม" = "ส่งแล้ว" เหมือนงานปกติ · ตรวจแล้วหลังแก้ไข = หมายเหตุเล็ก "แก้ไขเพิ่มเติมแล้ว"
    function checklistReviewHtml(ev) {
      var v = ev.review;
      var msg = function (cls) {
        if (!v.comment) return '';
        return '<div class="cl-msg' + cls + '"><b>ข้อความจาก ' + escapeHtml(v.by || 'เจ้าหน้าที่') + (v.at ? ' · ' + escapeHtml(formatDateThai(v.at)) : '') + '</b>' + escapeHtml(v.comment) + '</div>';
      };
      if (v && v.status === 'reviewed') {
        return '<div class="cl-review"><span class="badge rvb-ok"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ตรวจแล้ว</span>' + (v.revised ? '<span class="rv-note" style="margin:0;">แก้ไขเพิ่มเติมแล้ว</span>' : '') + (v.req ? '<span class="rv-note" style="margin:0;"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> ส่งคำขอแก้ไขแล้ว รอเจ้าหน้าที่พิจารณา</span>' : '') + '</div>' + msg('');
      }
      if (v && v.status === 'revise') {
        var head = '<div class="cl-review"><span class="badge rvb-fix"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> แก้ไขเพิ่มเติม</span></div>' + msg(' fix');
        // 1.85: ตรวจทีละไฟล์ — ไฟล์ที่ต้องแก้ (อัปโหลดทับ) · ขอไฟล์เพิ่ม (เพิ่มไฟล์) · ผ่านแล้ว N ไฟล์
        if ((v.fix && v.fix.length) || v.extra) {
          var h = (v.fix || []).map(function (f) {
            return '<div class="cl-ffix">' + fileTypeIconHtml(f.name, f.mimeType, 'sm') + '<span class="cl-ffn"><b>' + escapeHtml(f.name) + '</b><small>' + escapeHtml(f.note) + '</small></span>' +
              '<button type="button" class="btn btn-sm cl-rep-btn" data-cl-rep="' + escapeHtml(f.id) + '"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> อัปโหลดทับ</button></div>';
          }).join('');
          if (v.extra) h += '<div class="cl-ffix extra"><i class="fa-solid fa-plus" aria-hidden="true"></i><span class="cl-ffn"><b>ขอไฟล์เพิ่ม</b><small>' + escapeHtml(v.extra) + (v.added ? ' · ส่งเพิ่มแล้ว ' + v.added + ' ไฟล์' : '') + '</small></span>' +
            '<button type="button" class="btn btn-sm cl-rep-btn" data-cl-fix="' + escapeHtml(ev.id) + '"><i class="fa-solid fa-plus" aria-hidden="true"></i> เพิ่มไฟล์</button></div>';
          var foot = [];
          if (v.fixed) foot.push('<i class="fa-solid fa-clock" aria-hidden="true"></i> ส่งไฟล์แก้ไขแล้ว ' + v.fixed + ' ไฟล์ (รอตรวจ)');
          if (v.okCount) foot.push('<i class="fa-solid fa-circle-check" aria-hidden="true"></i> ผ่านแล้ว ' + v.okCount + ' ไฟล์');
          return head + '<div class="cl-files">' + h + '</div>' + (foot.length ? '<div class="cl-ffoot">' + foot.join(' · ') + '</div>' : '');
        }
        return head + '<button type="button" class="btn btn-primary btn-sm cl-fix-btn" data-cl-fix="' + escapeHtml(ev.id) + '"><i class="fa-solid fa-upload" aria-hidden="true"></i> ส่งไฟล์ที่แก้ไข</button>';
      }
      return '<div class="checklist-status done">ส่งแล้ว</div>';
    }
    // 1.85: อัปโหลดทับไฟล์ที่ต้องแก้ไข (ไฟล์เดิมเก็บไว้จนเจ้าหน้าที่ตรวจว่าไฟล์ใหม่ผ่าน)
    var clReplaceId = '';
    document.getElementById('clReplaceFile').addEventListener('change', async function () {
      var f = this.files && this.files[0], id = clReplaceId; this.value = ''; clReplaceId = '';
      if (!f || !id) return;
      if (f.size > maxUploadBytes()) { showToast('ไฟล์มีขนาดใหญ่เกิน ' + maxUploadLabel(), true); return; } // 1.86
      var r = await withProgress('กำลังส่งไฟล์ที่แก้ไข', async function (p) {
        await submitWorkFile(f, {
          replacesId: id,
          onStage: function (stage) {
            if (stage === 'upload') p.creep(5, 92, estimateUploadMs(f.size), 'กำลังอัปโหลด ' + f.name + ' (' + formatBytes(f.size) + ')');
            else if (stage === 'finalize') p.setProgress(95, 'กำลังบันทึก');
          },
          onProgress: function (fr) { p.setProgress(5 + 87 * fr); } // 1.86
        });
        return true;
      }, { successLabel: 'ส่งไฟล์ที่แก้ไขแล้ว — รอเจ้าหน้าที่ตรวจอีกครั้ง', upload: true });
      if (r.ok) { loadCalendar(); loadSubmissions(); }
    });
    document.getElementById('assignmentChecklistBody').addEventListener('click', function (e) {
      var hs = e.target.closest('[data-hr-send]'); if (hs) { var hp = hs.getAttribute('data-hr-send').split('|'); openHrSend(hp[0], hp[1]); return; } // 1.90
      var rp = e.target.closest('[data-cl-rep]');
      if (rp) { clReplaceId = rp.getAttribute('data-cl-rep'); document.getElementById('clReplaceFile').click(); return; }
      var b = e.target.closest('[data-cl-fix]'); if (!b) return;
      var ev = (calState.events || []).filter(function (x) { return x.id === b.getAttribute('data-cl-fix'); })[0];
      if (ev) openUploadModal(evPreset(ev));
    });
    (function wireChecklistControls() {
      var tabs = document.getElementById('clTabs');
      if (!tabs) return;
      tabs.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-cl-sem]'); if (!b) return;
        checklistState.sem = b.getAttribute('data-cl-sem');
        renderAssignmentChecklist();
      });
      document.getElementById('clYear').addEventListener('change', function () {
        checklistState.year = this.value;
        // ปีปัจจุบัน -> ภาคเรียนปัจจุบัน · ปีอื่น -> ภาคเรียนที่ 1
        checklistState.sem = this.value === String(checklistState.term.year) ? String(checklistState.term.semester || '1') : '1';
        renderAssignmentChecklist();
      });
      document.getElementById('clReset').addEventListener('click', async function () {
        var b = this;
        b.classList.remove('spin-once'); void b.offsetWidth; b.classList.add('spin-once');
        setTimeout(function () { b.classList.remove('spin-once'); }, 700);
        resetSettingsCache();
        var t = await currentAcademicTerm();
        checklistState.term = t; checklistState.year = String(t.year); checklistState.sem = String(t.semester || '1');
        renderAssignmentChecklist();
      });
    })();

    /* ปฏิทิน 2 สัปดาห์ (สัปดาห์นี้ + สัปดาห์หน้า) / ทั้งเดือน — เครื่องจำแบบที่เลือก */
    var CAL_VIEW_KEY = 'bnkah_cal_view';
    var calView = (function () { try { return localStorage.getItem(CAL_VIEW_KEY) === 'month' ? 'month' : '2w'; } catch (e) { return '2w'; } })();
    function calSunday(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()); }
    function calGo(d) { calState.year = d.getFullYear(); calState.month = d.getMonth(); calState.start = calSunday(d); }
    calGo(new Date());
    function calRange() {
      if (calView === '2w') { var s = calState.start; return { from: s, n: 14, pad: 0 }; }
      var f = new Date(calState.year, calState.month, 1); return { from: f, n: new Date(calState.year, calState.month + 1, 0).getDate(), pad: f.getDay() };
    }
    function calMove(k) {
      if (calView === '2w') { var s = calState.start; calGo(new Date(s.getFullYear(), s.getMonth(), s.getDate() + 14 * k)); } else calGo(new Date(calState.year, calState.month + k, 1));
      renderCalendar();
    }
    function calYmd(x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
    document.getElementById('calViewBtn').addEventListener('click', function () {
      var r = calRange(), t = new Date(), has = calYmd(t) >= calYmd(r.from) && calYmd(t) <= calYmd(new Date(r.from.getFullYear(), r.from.getMonth(), r.from.getDate() + r.n - 1));
      calView = calView === '2w' ? 'month' : '2w'; try { localStorage.setItem(CAL_VIEW_KEY, calView); } catch (e) { /* ข้าม */ }
      calGo(has ? t : r.from); renderCalendar();
    });
    function renderCalendar() {
      var RG = calRange(), CM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], RE = new Date(RG.from.getFullYear(), RG.from.getMonth(), RG.from.getDate() + RG.n - 1), two = calView === '2w';
      document.querySelector('.dash-cal-layout').classList.toggle('cal-2w', two);
      document.getElementById('calViewBtn').innerHTML = two ? '<i class="fa-solid fa-up-right-and-down-left-from-center" aria-hidden="true"></i> ดูทั้งเดือน' : '<i class="fa-solid fa-down-left-and-up-right-to-center" aria-hidden="true"></i> ดู 2 สัปดาห์';
      document.getElementById('calLabel').textContent = two ? RG.from.getDate() + (RG.from.getMonth() !== RE.getMonth() ? ' ' + CM[RG.from.getMonth()] : '') + ' – ' + RE.getDate() + ' ' + CM[RE.getMonth()] + ' ' + (RE.getFullYear() + 543) : thaiMonths[calState.month] + ' ' + (calState.year + 543);
      var grid = document.getElementById('calGrid');
      grid.innerHTML = '';
      thaiDow.forEach(function (d) {
        var el = document.createElement('div'); el.className = 'dow d' + thaiDow.indexOf(d); el.textContent = d; grid.appendChild(el);
      });
      var firstDay = RG.pad;
      var daysInMonth = RG.n;
      var todayStr = todayYmd(); // 1.58: วันที่ตามเวลาเครื่อง (เดิม toISOString เป็นเวลา UTC — ช่วง 00:00-07:00 ไฮไลต์ผิดวัน)
      var pad2 = function (n) { return String(n).padStart(2, '0'); };
      var monthStartStr = calYmd(RG.from);
      var monthEndStr = calYmd(RE);
      var laneOf = computeEventLanes(calState.events, monthStartStr, monthEndStr);
      renderCalGroups(monthStartStr, monthEndStr);

      var legendCats = {}; // 1.58: คำอธิบายสีของงานที่มีในเดือนนี้
      var hasActs = false;
      for (var i = 0; i < firstDay; i++) {
        var pad = document.createElement('div'); pad.className = 'calendar-cell empty'; grid.appendChild(pad);
      }
      for (var di = 1; di <= daysInMonth; di++) {
        var DD = new Date(RG.from.getFullYear(), RG.from.getMonth(), RG.from.getDate() + di - 1), d = DD.getDate(), dateStr = calYmd(DD);
        var isToday = dateStr === todayStr;
        var cell = document.createElement('div');
        cell.className = 'calendar-cell' + (isToday ? ' is-today' : '');
        // 1.58: กดวันได้ทุกวัน -> ป็อปอัปรายละเอียดงานของวันนั้น
        cell.setAttribute('data-date', dateStr); cell.setAttribute('role', 'button'); cell.tabIndex = 0;
        cell.setAttribute('aria-label', d + ' ' + thaiMonths[DD.getMonth()] + (isToday ? ' (วันนี้)' : ''));
        var evs = eventsOnDate(dateStr);
        if (evs.length > 0) { cell.className += ' has-event'; cell.title = evs.map(function (e) { return e.title; }).join(', '); }
        // ตำแหน่งคอลัมน์ (0=อาทิตย์...6=เสาร์) ของวันนี้ในกริด — ใช้ตัดสินว่าต้องแสดงชื่อกำหนดการซ้ำในแถบหรือไม่ (ดูด้านล่าง)
        var colIndex = (firstDay + di - 1) % 7;
        // แถบสีของกำหนดการ (ตั้งแต่ V10.0, ปรับสไตล์ให้เหมือนปฏิทินทั่วไปอีกครั้งตามที่ผู้ใช้ขอ): ลากยาวเต็มความกว้างช่องแบบไร้ขอบ (ชิดขอบซ้าย-ขวาของช่อง)
        // ต่อเนื่องข้ามวันตามช่วงวันที่ (date-endDate) มนหัวเฉพาะวันเริ่ม/วันจบจริงเพื่อให้ดูเป็นแท่งเดียวยาวต่อกัน และแสดง "ชื่อกำหนดการ" เป็นตัวหนังสือในแถบด้วย
        // (แสดงชื่อเฉพาะวันเริ่มต้นจริง หรือวันแรกของแถวใหม่ที่แถบยังลากต่อเนื่องมา ไม่งั้นจะซ้ำทุกวัน) ไม่ผูกประเภทงาน (กำหนดการทั่วไป) ใช้สีเทาอ่อนแทนสีประเภทงาน
        // 1.58: แสดงงานเป็นจุดสี (แบบ A ที่ผู้ใช้เลือก) แทนแถบสีลากยาว — สูงสุด 4 จุด + "+N" · กดวันเพื่อดูรายละเอียด
        // 1.81: กิจกรรม = แถบชื่อ (สีตามกลุ่มเจ้าของ) · กำหนดส่งงาน = จุดสีเหมือนเดิม
        var acts = evs.filter(isActivityEv), dls = evs.filter(function (e) { return !isActivityEv(e); });
        if (acts.length) hasActs = true;
        var dotsHtml = dls.slice(0, 4).map(function (e) {
          var c = e.categoryId ? (categoryColorMap[e.categoryId] || '#3457d5') : '#9aa4b8';
          return '<i class="cal-dot" style="background:' + c + ';" title="' + escapeHtml(e.title) + '"></i>';
        }).join('') + (dls.length > 4 ? '<span class="cal-dot-more">+' + (dls.length - 4) + '</span>' : '');
        dls.forEach(function (e) { if (e.categoryId) legendCats[e.categoryId] = e.categoryName || e.title; else legendCats['__none'] = 'กำหนดการทั่วไป'; });
var cc = calCellC(d, dateStr, acts); cell.className += cc.cls + (calSelDate === dateStr ? ' is-sel' : ''); if (cc.style) cell.style.cssText = cc.style; // 1.96.2: แบบ C + วันหยุด
if (two && dateStr < todayStr) cell.className += ' cal-past';
cell.innerHTML = cc.num + (two && (di === 1 || d === 1) ? '<span class="cal-mtag">' + CM[DD.getMonth()] + '</span>' : '') + (isToday ? '<span class="cal-today-label">วันนี้</span>' : '') + cc.label + (dotsHtml ? '<div class="cal-dots">' + dotsHtml + '</div>' : '');
        grid.appendChild(cell);
      }
      var legend = document.getElementById('calLegend');
      var lk = Object.keys(legendCats);
      if (legend) legend.innerHTML = lk.slice(0, 8).map(function (k) {
        var c = k === '__none' ? '#9aa4b8' : (categoryColorMap[k] || '#3457d5');
        return '<span><i class="cal-dot" style="background:' + c + ';"></i>' + escapeHtml(legendCats[k]) + '</span>';
      }).join('') + (lk.length > 8 ? '<span>และอีก ' + (lk.length - 8) + ' ประเภท (กดที่วันเพื่อดู)</span>' : '') // แสดงสูงสุด 8 ประเภท
        + (hasActs ? CAL_C_LEGEND : '');

      // 1.81: "กิจกรรมที่จะถึง" แยกจาก "กำหนดส่งงาน"
      renderActSide(); // 1.96.3: กิจกรรมที่จะถึง = แผงข้างปฏิทิน
      renderTodayBox(); // 2.33.2
      var actsBox = null;
      if (actsBox) {
        var hasAnyAct = calState.events.some(isActivityEv);
        actsBox.hidden = calKind === 'deadline' || (!hasAnyAct && calKind !== 'activity');
        if (!actsBox.hidden) actsBox.innerHTML = activityUpcomingHtml(calEvents().filter(isActivityEv), calGroup ? 'ไม่มีกิจกรรมของ' + calGroupLabel(calGroup) + 'ในช่วงนี้' : '');
      }
      var upcomingBox = document.getElementById('calEventsUpcoming');
      upcomingBox.hidden = calKind === 'activity';
      var now = new Date();
      var upcoming = calEvents().filter(function (e) {
        if (isActivityEv(e)) return false;
        if (!hrApplies(e)) return false; // 1.90: งานตามห้อง — เฉพาะครูที่ปรึกษา
        var ed = new Date(e.endDate || e.date); // ใช้วันสิ้นสุดตัดสินว่ายังไม่ผ่านไป เผื่อเป็นกำหนดการช่วงหลายวัน
        var diffDays = (ed - now) / 86400000;
        // 1.88.1: งานช่วงยาว (เช่น 2 พ.ย. – 26 ก.พ.) ขึ้นตั้งแต่วันเริ่มเข้าช่วง 60 วัน จนถึงวันสุดท้าย — เดิมดูแค่วันสุดท้าย งานที่จบเกิน 60 วันจึงไม่ขึ้นเลย
        var startDays = (new Date(e.date) - now) / 86400000;
        if (diffDays > -1 && Math.min(diffDays, startDays) < 60) return true;
        // ตั้งแต่เวอร์ชันถัดจาก V11.9.1: งานที่ผูกประเภทงานไว้ (ส่งได้จริง) แต่ "ยังไม่ส่ง" ให้ค้างอยู่ในรายการนี้ต่อไปแม้เกินกำหนดส่งแล้ว
        // (ไม่มีเพดาน 60 วันเหมือนกำหนดการทั่วไป) เพื่อให้ยังกดปุ่ม "ส่งงาน" ได้จากตรงนี้เสมอ — เคยหายไปจากรายการทันทีที่เกินกำหนดเกิน 1 วัน
        // ซึ่งผู้ใช้แจ้งว่าไม่สะดวก เพราะหาไม่เจอว่าจะกดส่งงานที่ค้างได้จากไหน พองานถูกส่งแล้วจะหลุดออกจากรายการตามปกติเหมือนเดิม
        // ตั้งแต่ V12.0: ไม่ใช้กับ e.noSubmission (แจ้งเตือนอย่างเดียว ไม่มีอะไรให้ "ส่ง" จริง) ให้ตกไปใช้เพดาน 60 วันปกติเหมือนกำหนดการทั่วไปแทน
        if (diffDays <= -1 && e.categoryId && (!e.noSubmission || e.manualCheck) && !isAssignmentSubmitted(e) && !beforeMyJoin(e)) return true;
        return false;
      });
      upcoming = groupSeriesUpcoming(upcoming); // 1.92.4: งานส่งเป็นรอบ = แถวเดียว (รอบที่ใกล้ครบกำหนดที่สุด) + ปุ่มดูรอบทั้งหมด
      calUpState.all = upcoming; calUpState.now = now;
      var upcomingHeadingHtml = '<div class="cal-upcoming-heading"><i class="fas fa-bell ui-icon" aria-hidden="true"></i> กำหนดส่งงาน</div>';
      if (calState.loadErr) { // 2.54.1: โหลดไม่สำเร็จ ≠ ไม่มีงาน
        var le = calState.loadErr, gone = le && le.code === 'SESSION_REPLACED';
        upcomingBox.innerHTML = upcomingHeadingHtml + '<div class="load-err" role="alert"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div><b>' + (gone ? 'เครื่องนี้ออกจากระบบแล้ว' : 'โหลดข้อมูลไม่สำเร็จ') + '</b><span>' + escapeHtml(/failed to fetch|networkerror|load failed|network/i.test(String(le && le.message)) ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจอินเทอร์เน็ต แล้วกดลองใหม่' : String((le && le.message) || 'ตรวจการเชื่อมต่ออินเทอร์เน็ต')) + '</span></div>' +
          (gone ? '<a class="btn btn-primary btn-sm" href="index.html"><i class="fa-solid fa-right-to-bracket ui-icon" aria-hidden="true"></i> เข้าสู่ระบบใหม่</a>' : '<button type="button" class="btn btn-primary btn-sm" id="calRetry"><i class="fa-solid fa-rotate-right ui-icon" aria-hidden="true"></i> ลองใหม่</button>') + '</div>';
        var rb = document.getElementById('calRetry'); if (rb) rb.onclick = function () { rb.disabled = true; rb.innerHTML = '<i class="fa-solid fa-spinner fa-spin ui-icon" aria-hidden="true"></i> กำลังโหลด…'; loadCalendar(); };
        return;
      }
      if (upcoming.length === 0) {
        upcomingBox.innerHTML = upcomingHeadingHtml + '<div class="empty-state">' + (calGroup ? 'ไม่มีกำหนดการของ' + escapeHtml(calGroupLabel(calGroup)) + 'ในช่วงนี้' : 'ไม่มีกำหนดการในช่วงนี้') + '</div>';
        return;
      }
      // 1.92: แถบค้นหา/กรอง/เรียง (ค่าที่เลือกคงไว้เมื่อปฏิทินวาดใหม่ · พิมพ์ค้นหาแล้ววาดเฉพาะรายการ)
      upcomingBox.innerHTML = upcomingHeadingHtml + upToolbarHtml() + '<div id="calUpList"></div>';
      bindUpToolbar(upcomingBox);
      renderUpList();
    }
    // ---------- 1.96.3: แผงกิจกรรมที่จะถึง (ข้างปฏิทิน) ----------
    var calSelDate = ''; // วันที่เลือกจากแผง (ไม่จำข้ามการเข้าหน้า — เข้าใหม่ = เดือนปัจจุบัน)
    function renderActSide() {
      var side = document.getElementById('calActSide'); if (!side) return;
      var today = todayYmd(), lim = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
      var list = calEvents().filter(function (e) { return isActivityEv(e) && (e.endDate || e.date) >= today && e.date <= lim; })
        .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).slice(0, 12);
      side.hidden = calKind === 'deadline';
      var TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], DW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
      document.getElementById('calActN').textContent = list.length;
      document.getElementById('calActMini').innerHTML = list.slice(0, 6).map(function (e) { return '<button type="button" class="cas-mini" data-cas="' + escapeHtml(e.id) + '" data-cas-open="1" style="background:' + (isHolidayEv(e) ? '#dc2626' : activityColor(e)) + '" title="' + escapeHtml(e.title) + '">' + (+e.date.slice(8)) + '</button>'; }).join('');
      side.classList.toggle('collapsed', casCollapsed());
      document.getElementById('calActList').innerHTML = list.length ? list.map(function (e) {
        var c = isHolidayEv(e) ? '#dc2626' : activityColor(e), dw = DW[new Date(e.date + 'T00:00:00').getDay()];
        var sub = [dw + (e.endDate && e.endDate !== e.date ? ' ' + eventRangeText(e) : '')]; if (isHolidayEv(e)) sub.push('วันหยุด'); else { if (activityTimeText(e)) sub.push(activityTimeText(e)); if (e.location) sub.push(e.location); }
        var tl = String(e.title || ''), fs = tl.length > 44 ? ' style="font-size:.72rem"' : tl.length > 30 ? ' style="font-size:.78rem"' : '';
        return '<button type="button" class="cas-item' + (calSelDate && calSelDate === e.date ? ' on' : '') + '" data-cas="' + escapeHtml(e.id) + '" title="' + escapeHtml(tl) + '"><span class="cas-dt" style="background:' + c + '">' + (+e.date.slice(8)) + '<small>' + TM[+e.date.slice(5, 7) - 1] + '</small></span><span class="cas-t2"' + fs + '>' + escapeHtml(tl) + (isHolidayEv(e) ? ' <span class="cas-hb">หยุด</span>' : '') + '</span></button>'; // 1.96.5: แบบ A + ป้ายหยุด
      }).join('') : '<div class="empty-state" style="padding:12px 4px">' + (calGroup ? 'ไม่มีกิจกรรมของ' + escapeHtml(calGroupLabel(calGroup)) + 'ในช่วงนี้' : 'ไม่มีกิจกรรมใน 90 วันข้างหน้า') + '</div>';
    }
    // ---------- 2.33.2: กล่อง "วันนี้" — กิจกรรมที่ตรงกับวันนี้ (รวมกิจกรรมหลายวันที่กำลังดำเนินอยู่) การ์ดเรียงแนวยาว 2 รายการแรก + ปุ่มดูเพิ่ม ----------
    var tdOpen = false;
    function renderTodayBox() {
      var box = document.getElementById('calTodayBox'); if (!box) return;
      var T = todayYmd();
      var list = calKind === 'deadline' ? [] : calEvents().filter(function (e) { return isActivityEv(e) && e.date <= T && (e.endDate || e.date) >= T; })
        .sort(function (a, b) { var x = a.endDate && a.endDate !== a.date ? 1 : 0, y = b.endDate && b.endDate !== b.date ? 1 : 0; return x - y || String(activityTimeText(a, T) || '99').replace(/^คาบ.*· /, '').localeCompare(String(activityTimeText(b, T) || '99').replace(/^คาบ.*· /, '')) || (a.date < b.date ? -1 : 1); });
      if (!list.length) { box.innerHTML = ''; return; }
      var DW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
      function fpAttr(f) { return ' data-fp="' + escapeHtml(f.url) + '" data-fp-name="' + escapeHtml(f.name || '') + '" data-fp-mime="' + escapeHtml(f.mime || '') + '"'; }
      function card(e, i) {
        var hol = isHolidayEv(e), c = hol ? '#dc2626' : activityColor(e), multi = e.endDate && e.endDate !== e.date;
        var tt = hol ? '' : activityTimeText(e, T), tag = hol ? 'วันหยุด' : multi ? 'กำลังดำเนินอยู่' : tt || 'ทั้งวัน';
        var m = [];
        if (multi) m.push('<span><i class="fa-solid fa-calendar-days" aria-hidden="true"></i>' + escapeHtml(eventRangeText(e)) + (tt ? ' · วันนี้ ' + escapeHtml(tt) : '') + '</span>');
        if (e.location) m.push('<span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>' + escapeHtml(e.location) + '</span>');
        var rs = typeof responsibleText === 'function' ? responsibleText(e, '') : '', us = e.responsible && e.responsible.users ? e.responsible.users.map(function (u) { return u.name; }) : [];
        var rr = [rs].concat(us).filter(Boolean).join(', '); if (rr) m.push('<span><i class="fa-solid fa-user" aria-hidden="true"></i>' + escapeHtml(rr) + '</span>');
        var sf = (e.sampleFiles || []).filter(function (f) { return f && f.url && driveFileId(f.url); });
        var imgs = sf.filter(function (f) { return fileKindOf(f.name, f.mime) === 'image'; }), others = sf.length - imgs.length;
        if (others) m.push('<span><i class="fa-solid fa-paperclip" aria-hidden="true"></i>ไฟล์แนบ ' + others + ' ไฟล์</span>');
        var th = imgs.length ? '<div class="td-thumbs" data-fp-group>' + imgs.map(function (f, k) {
          if (k > 3) return '<span hidden' + fpAttr(f) + '></span>';
          if (k === 3 && imgs.length > 4) return '<button type="button" class="td-th more"' + fpAttr(f) + ' title="ดูรูปทั้งหมด">+' + (imgs.length - 3) + '</button>';
          return '<button type="button" class="td-th"' + fpAttr(f) + ' title="' + escapeHtml(f.note || f.name || 'รูปภาพ') + '"><img src="https://lh3.googleusercontent.com/d/' + encodeURIComponent(driveFileId(f.url)) + '=w240" alt="" referrerpolicy="no-referrer" loading="lazy" data-err="remove"><i class="fa-solid fa-image" aria-hidden="true"></i></button>';
        }).join('') + '</div>' : '';
        return '<div class="td-c" role="button" tabindex="0" data-td-act="' + escapeHtml(e.id) + '" style="--cc:' + c + '"' + (i >= 2 && !tdOpen ? ' hidden' : '') + '><div class="td-b"><span class="td-tag">' + escapeHtml(tag) + '</span><div class="td-t">' + escapeHtml(e.title) + '</div>' + (m.length ? '<div class="td-meta">' + m.join('') + '</div>' : '') + '</div>' + th + '</div>';
      }
      box.innerHTML = '<div class="td-wrap"><div class="td-h"><span class="td-pill"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> วันนี้</span>วัน' + DW[new Date(T + 'T00:00:00').getDay()] + 'ที่ ' + escapeHtml(formatDateThai(T)) + '<span class="td-n">· ' + list.length + ' กิจกรรม</span></div><div class="td-list">' +
        list.map(card).join('') + (list.length > 2 ? '<button type="button" class="td-more" data-td-more><i class="fa-solid fa-chevron-' + (tdOpen ? 'up' : 'down') + '" aria-hidden="true"></i> ' + (tdOpen ? 'ย่อ' : 'ดูอีก ' + (list.length - 2) + ' กิจกรรม') + '</button>' : '') + '</div></div>';
    }
    // 2.33.3: ป็อปอัปรายละเอียดกิจกรรม
    function openActPopup(e) {
      var m = document.getElementById('actModal'); if (!m || !e) return;
      var T = todayYmd(), hol = isHolidayEv(e), c = hol ? '#dc2626' : activityColor(e);
      var dd = Math.round((Date.parse(e.date + 'T00:00:00') - Date.parse(T + 'T00:00:00')) / 864e5), de = Math.round((Date.parse((e.endDate || e.date) + 'T00:00:00') - Date.parse(T + 'T00:00:00')) / 864e5);
      var cd = dd > 0 ? 'อีก ' + dd + ' วัน' : dd === 0 ? 'วันนี้' : de >= 0 ? 'กำลังดำเนินอยู่' : 'ผ่านมาแล้ว ' + (-de) + ' วัน';
      var rs = typeof responsibleText === 'function' ? responsibleText(e, '') : '', us = e.responsible && e.responsible.users ? e.responsible.users.map(function (u) { return u.name; }) : [];
      var rr = [rs].concat(us).filter(Boolean).join(', '), tt = hol ? '' : activityTimeText(e, dd <= 0 && de >= 0 && !isNoClassDay(T) ? T : ''); // 2.34.6: วันหยุด = แสดงคาบของวันเรียน
      var row = function (ic, html) { return '<div class="act-pop-r"><i class="fa-solid ' + ic + '" aria-hidden="true"></i><div>' + html + '</div></div>'; };
      document.getElementById('actModalBody').innerHTML = '<div class="act-pop" style="--cc:' + c + '"><div class="act-pop-h"><span class="cas-ddt">' + (+e.date.slice(8)) + '<small>' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][+e.date.slice(5, 7) - 1] + '</small></span>' +
        '<div class="act-pop-tw"><div class="act-pop-t" id="actModalT">' + escapeHtml(e.title) + '</div><span class="cas-cd' + (dd === 0 || (dd < 0 && de >= 0) ? ' now' : '') + '">' + cd + '</span>' + (hol ? ' <span class="cas-hol">วันหยุด</span>' : '') + '</div></div>' +
        row('fa-calendar-days', escapeHtml(eventRangeText(e)) + (e.repeatYearly ? ' · ทุกปี' : '')) +
        (tt ? row('fa-clock', escapeHtml(tt)) : '') +
        (e.location ? row('fa-location-dot', escapeHtml(e.location)) : '') +
        (rr ? row('fa-user', 'ผู้รับผิดชอบ: ' + escapeHtml(rr)) : '') +
        (attTagHtml(e) ? '<div class="act-pop-r">' + attTagHtml(e) + '</div>' : '') +
        (e.message ? '<div class="act-pop-msg">' + escapeHtml(e.message) + '</div>' : '') + eventLinksHtml(evLinksOf(e), false, true) + '</div>';
      showModalEl(m);
    }
    document.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-act-close]')) { hideModalEl(document.getElementById('actModal')); return; }
      var b = ev.target.closest('[data-td-act]'); if (!b) return;
      var e = calState.events.filter(function (x) { return x.id === b.getAttribute('data-td-act'); })[0]; if (e) openActPopup(e);
    });
    document.addEventListener('keydown', function (ev) { var m = document.getElementById('actModal'); if (ev.key === 'Escape' && m && !m.hidden && !document.getElementById('filePreviewOverlay')) hideModalEl(m); });
    document.addEventListener('click', function (ev) { if (ev.target.closest('[data-td-more]')) { tdOpen = !tdOpen; renderTodayBox(); } });
    document.addEventListener('keydown', function (ev) { var c = ev.target.closest && ev.target.closest('.td-c'); if (c && ev.target === c && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); c.click(); } });
    var CAS_KEY = 'bnkah_cas_collapsed'; // 1.96.4: ย่อ/ขยายแผง (จำไว้เหมือนเมนูหลัก)
    function casCollapsed() { try { return localStorage.getItem(CAS_KEY) === '1'; } catch (e) { return false; } }
    function casSet(v) { try { localStorage.setItem(CAS_KEY, v ? '1' : '0'); } catch (e) { /* ข้าม */ } var sd = document.getElementById('calActSide'); if (sd) sd.classList.toggle('collapsed', v); }
    document.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cas-tg]')) { casSet(!casCollapsed()); return; }
      if (ev.target.closest('[data-cas-open]')) casSet(false);
    }, true);
    document.getElementById('calToday').addEventListener('click', function () { // 1.96.4: ปุ่มวันนี้
      calSelDate = ''; showActDetail(null); calGo(new Date()); renderCalendar();
    });
    function showActDetail(e) {
      var box = document.getElementById('calActDetail');
      if (!e) { box.innerHTML = ''; return; }
      var rs = typeof responsibleText === 'function' ? responsibleText(e, '') : '', us = e.responsible && e.responsible.users ? e.responsible.users.map(function (u) { return u.name; }) : [];
      var dd = Math.round((Date.parse(e.date + 'T00:00:00') - Date.parse(todayYmd() + 'T00:00:00')) / 864e5), de = Math.round((Date.parse((e.endDate || e.date) + 'T00:00:00') - Date.parse(todayYmd() + 'T00:00:00')) / 864e5);
      var cdTxt = dd > 0 ? 'อีก ' + dd + ' วัน' : dd === 0 ? 'วันนี้' : de >= 0 ? 'กำลังดำเนินอยู่' : 'ผ่านมาแล้ว ' + (-de) + ' วัน';
      box.innerHTML = '<div class="cas-det"' + (isHolidayEv(e) ? ' style="--cc:#dc2626"' : ' style="--cc:' + activityColor(e) + '"') + '><button type="button" class="cas-x" aria-label="ปิด">✕</button><span class="cas-ddt">' + (+e.date.slice(8)) + '<small>' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][+e.date.slice(5, 7) - 1] + '</small></span><div class="cas-dbody"><b>' + escapeHtml(e.title) + ' <span class="cas-cd' + (dd === 0 || (dd < 0 && de >= 0) ? ' now' : '') + '">' + cdTxt + '</span></b>' +
        '<div>' + escapeHtml(eventRangeText(e)) + (activityTimeText(e) ? ' · ' + escapeHtml(activityTimeText(e)) : '') + '</div>' + (isHolidayEv(e) ? '<div class="cas-hol">วันหยุด</div>' : '') +
        (e.location ? '<div><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ' + escapeHtml(e.location) + '</div>' : '') +
        (rs || us.length ? '<div>ผู้รับผิดชอบ: ' + escapeHtml([rs].concat(us).filter(Boolean).join(', ')) + '</div>' : '') +
        (e.message ? '<div class="cas-msg">' + escapeHtml(e.message) + '</div>' : '') + eventLinksHtml(evLinksOf(e), false) + '</div></div>'; // 2.00.1: ไฟล์แนบ/ลิงก์
      box.querySelector('.cas-x').addEventListener('click', function () { calSelDate = ''; showActDetail(null); renderCalendar(); });
    }
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-cas]'); if (!b) return;
      var e = calState.events.filter(function (x) { return x.id === b.getAttribute('data-cas'); })[0]; if (!e) return;
      calSelDate = e.date; calGo(new Date(e.date + 'T00:00:00'));
      renderCalendar(); showActDetail(null); openActPopup(e); // 2.33.3: เลื่อนปฏิทินไปวันนั้น + ป็อปอัป (ไม่ใช้แถบเหนือปฏิทินแล้ว)
      var cell = document.querySelector('#calGrid [data-date="' + e.date + '"]'); if (cell && cell.scrollIntoView) cell.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    // ---------- 1.92.4: งานที่ส่งเป็นรอบ (สมุดโฮมรูม / บันทึกรายเดือน ฯลฯ) — แถวเดียวในรายการกำหนดส่งงาน ----------
    // แถวแสดงรอบที่ใกล้ครบกำหนดที่สุดที่ยังต้องทำ (เกินกำหนดก่อน) + ความคืบหน้า "ส่งแล้ว x/n รอบ" · ปุ่ม "ดูรอบทั้งหมด" → ป็อปอัปเส้นเวลา
    function seriesRoundsOf(seriesId) {
      return calState.events.filter(function (x) { return x.seriesId === seriesId && hrApplies(x) && !beforeMyJoin(x); })
        .sort(function (a, b) { return (a.endDate || a.date).localeCompare(b.endDate || b.date) || a.roundNo - b.roundNo; });
    }
    function seriesRoundOpen(e) { // ยังต้องทำ: 0 = เกินกำหนด/แก้ไข · 1 = เปิดส่ง · 2 = ใกล้ถึง/ยังไม่ถึง · -1 = เสร็จแล้ว
      var t = todayYmd();
      if (e.roomBased) {
        var sts = (e.rooms || []).map(function (r) { return hrRoundState(e, r.roomId); });
        if (sts.some(function (x) { return x === 'no' || x === 'fx'; })) return 0;
        if (sts.indexOf('open') !== -1) return 1;
        if (sts.some(function (x) { return x === 'soon' || x === 'wait'; })) return 2;
        return -1;
      }
      if (isAssignmentSubmitted(e)) return (e.review && e.review.status === 'revise') ? 0 : -1;
      if (e.date > t) return 2;
      return (e.endDate || e.date) < t ? 0 : 1;
    }
    function seriesRep(rounds) {
      for (var lv = 0; lv <= 2; lv++) { var f = rounds.filter(function (e) { return seriesRoundOpen(e) === lv; })[0]; if (f) return f; }
      return rounds[rounds.length - 1];
    }
    function groupSeriesUpcoming(list) {
      var out = [], seen = {};
      list.forEach(function (e) {
        if (!e.seriesId) { out.push(e); return; }
        if (seen[e.seriesId]) return;
        seen[e.seriesId] = true;
        var rounds = seriesRoundsOf(e.seriesId); if (!rounds.length) rounds = [e];
        var rep = seriesRep(rounds), lv = seriesRoundOpen(rep);
        var g = Object.assign({}, rep, { __series: rounds, __rep: rep, id: 'series:' + e.seriesId });
        g.__status = lv === -1 ? 'submitted' : (lv === 0 ? 'overdue' : 'pending');
        out.push(g);
      });
      return out;
    }
    function seriesName(e) { return e.categoryName || String(e.title || '').replace(/\s*\([^()]*\)\s*$/, ''); }
    function seriesRowHtml(g, now, stK, dlK) {
      var rep = g.__rep, rounds = g.__series, sent = rounds.filter(isAssignmentSubmitted).length, lv = seriesRoundOpen(rep);
      var end = rep.endDate || rep.date, dl = daysLeftInfo(end, now);
      var dateChip = evDateChipInner(rep.date, rep.endDate, 'due') + (dl && lv !== -1 ? '<span class="days-left ' + (lv === 0 ? 'late' : dl.cls) + '">(' + dl.text + ')</span>' : '');
      var pct = Math.round(sent / rounds.length * 100);
      var badge = lv === -1 ? '<span class="submitted-badge"><i class="fas fa-circle-check" aria-hidden="true"></i> ส่งครบแล้ว</span>' : (lv === 0 ? '<span class="overdue-badge"><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> ' + (rep.review && rep.review.status === 'revise' ? 'ต้องแก้ไข' : 'เกินกำหนด') + '</span>' : '');
      var rooms = rep.roomBased && rep.rooms && rep.rooms.length ? ' · ห้อง ' + rep.rooms.map(function (r) { return escapeHtml(r.roomName); }).join(', ') : '';
      var btn = '<button class="btn ' + (lv === 0 ? 'btn-danger' : 'btn-primary') + ' btn-sm event-submit-btn" data-series-open="' + escapeHtml(rep.seriesId) + '"><i class="fa-solid fa-list-check ui-icon" aria-hidden="true"></i> ดูรอบทั้งหมด</button>';
      return '<div class="event-list-item upi ups">' + upTileHtml(end, lv === -1 ? 'done' : upTileCls(dlK || dl, lv === 0 ? 'overdue' : stK)) + '<div class="event-date-chip evd' + (lv === 0 ? ' overdue' : '') + '"' + (lv === 0 ? '' : chipDeptAttr(rep.categoryId)) + '>' + dateChip + '</div>' +
        '<div style="flex:1 1 220px; min-width:220px;"><div class="sub-item-title">' + evLinkMark(rep) + escapeHtml(seriesName(rep)) +
          (rep.roomBased ? ' <span class="hr-tag"><i class="fa-solid fa-door-open" aria-hidden="true"></i> ' + hrModeTag(rep) + '</span>' : '') + categoryDeptBadgeHtml(rep.categoryId) + badge + '</div>' +
          '<div class="sub-item-meta">' + (lv === -1 ? 'ทุกรอบ' : 'รอบ ' + escapeHtml(roundShort(rep))) + rooms +
            ' <span class="up-prog"><span class="up-bar"><i style="width:' + pct + '%"></i></span> ส่งแล้ว ' + sent + '/' + rounds.length + ' รอบ</span></div>' +
          (rep.message ? '<div class="sub-item-desc">' + escapeHtml(rep.message) + '</div>' : '') + upMetaHtml(rep, dlK || dl, lv === -1 ? 'submitted' : lv === 0 ? 'overdue' : 'pending', (lv === -1 ? 'ทุกรอบ' : 'รอบ ' + escapeHtml(roundShort(rep))) + ' · ส่งแล้ว ' + sent + '/' + rounds.length) + '</div>' + evSideHtml(btn, evLinksOf(rep)) + '</div>';
    }
    var seriesModalState = { id: '', room: '' };
    function ensureSeriesModal() {
      var m = document.getElementById('seriesModal'); if (m) return m;
      var w = document.createElement('div');
      w.innerHTML = '<div class="modal-backdrop" id="seriesModal" hidden><div class="modal-box series-box"><button type="button" class="modal-close-x" id="seriesModalX" aria-label="ปิด">✕</button><div id="seriesModalBody"></div></div></div>';
      m = w.firstChild; document.body.appendChild(m);
      document.getElementById('seriesModalX').addEventListener('click', function () { hideModalEl(m); });
      m.addEventListener('click', function (ev) {
        var rt = ev.target.closest('[data-sr-room]'); if (rt) { seriesModalState.room = rt.getAttribute('data-sr-room'); renderSeriesModal(); return; }
        var hs = ev.target.closest('[data-hr-send]'); if (hs && !hs.disabled) { var hp = hs.getAttribute('data-hr-send').split('|'); hideModalEl(m); openHrSend(hp[0], hp[1]); return; }
        var sb = ev.target.closest('[data-submit-event]'); if (sb) { var e = calState.events.filter(function (x) { return x.id === sb.getAttribute('data-submit-event'); })[0]; if (e) { hideModalEl(m); openUploadModal(evPreset(e)); } }
      });
      return m;
    }
    function openSeriesModal(seriesId) {
      var m = ensureSeriesModal(), rounds = seriesRoundsOf(seriesId); if (!rounds.length) return;
      seriesModalState = { id: seriesId, room: (rounds[0].rooms && rounds[0].rooms[0] && rounds[0].rooms[0].roomId) || '' };
      renderSeriesModal(); showModalEl(m);
    }
    function renderSeriesModal() {
      var rounds = seriesRoundsOf(seriesModalState.id); if (!rounds.length) return;
      var first = rounds[0], rep = seriesRep(rounds), t = todayYmd(), roomId = seriesModalState.room;
      var tabs = first.roomBased && (first.rooms || []).length > 1 ? '<div class="tt-seg sr-tabs">' + first.rooms.map(function (r) { return '<button type="button" data-sr-room="' + escapeHtml(r.roomId) + '" class="' + (r.roomId === roomId ? 'on' : '') + '">ห้อง ' + escapeHtml(r.roomName) + '</button>'; }).join('') + '</div>' : '';
      var room = first.roomBased ? ((first.rooms || []).filter(function (r) { return r.roomId === roomId; })[0] || null) : null;
      var items = rounds.map(function (e) {
        var end = e.endDate || e.date, chip = '', cls = '', small = 'ครบกำหนด ' + formatDateThai(end), act = '';
        if (e.roomBased) {
          var st = hrRoundState(e, roomId), rs = hrRoomOf(e, roomId);
          chip = { ok: ['ok', 'ส่งแล้ว ✓'], rv: ['ok', 'ตรวจแล้ว ✓'], late: ['late', 'ส่งช้า ✓'], fx: ['fx', 'ต้องแก้ไข'], no: ['no', 'ยังไม่ส่ง (เกินกำหนด)'], open: ['open', 'ส่งได้แล้ว'], soon: ['wait', 'ยังส่งไม่ได้'], wait: ['wait', 'ยังไม่ถึง'] }[st];
          cls = st === 'ok' || st === 'rv' || st === 'late' ? 'ok' : '';
          if (rs && rs.submitted) small += (e.roomMode === 3 ? ' · ตรวจโดย ' : ' · ส่งโดย ') + escapeHtml(rs.submitted.by) + ' ' + formatDateThai(String(rs.submitted.at).slice(0, 10));
          else if (e.roomMode !== 3) small += ' · ส่งได้ตั้งแต่ ' + formatDateThai(hrWin(e).open);
          if (st === 'open' || st === 'no' || st === 'fx') act = '<button type="button" class="btn ' + (st === 'open' ? 'btn-primary' : 'btn-danger') + ' btn-sm" data-hr-send="' + escapeHtml(e.id + '|' + roomId) + '"><i class="fa-solid fa-book-open ui-icon" aria-hidden="true"></i> ' + (st === 'fx' ? 'ส่งใหม่' : hrVerb(e)) + '</button>';
          if (e.roomMode === 3) act = '<span class="mc-badge ' + (st === 'ok' ? 'ok' : st === 'late' ? 'late' : 'no') + '">' + (st === 'ok' ? 'เจ้าหน้าที่ตรวจแล้ว' : st === 'late' ? 'ตรวจแล้ว (หลังกำหนด)' : 'รอเจ้าหน้าที่ตรวจ') + '</span>'; // 1.96
          else if (st === 'soon') act = hrSoonBtn(e, '');
          else if ((st === 'ok' || st === 'late') && e.roomMode !== 3) act = '<button type="button" class="btn btn-secondary btn-sm" data-hr-send="' + escapeHtml(e.id + '|' + roomId) + '"><i class="fa-solid fa-rotate ui-icon" aria-hidden="true"></i> ส่งแทนฉบับเดิม</button>';
        } else if (e.manualCheck) { // 1.93: ตรวจรายคน
          var mst = (e.manual && e.manual.status) || '', lvm = seriesRoundOpen(e);
          chip = mst === 'received' ? ['ok', 'ตรวจแล้ว ✓'] : mst === 'late' ? ['fx', 'ตรวจแล้ว (หลังกำหนด)'] : mst === 'reported' ? ['open', 'แจ้งแล้ว รอตรวจ'] : (lvm === 2 ? ['wait', 'ยังไม่ถึง'] : (lvm === 0 ? ['no', 'ยังไม่ตรวจ (เกินกำหนด)'] : ['open', 'ยังไม่ตรวจ']));
          cls = mst === 'received' || mst === 'late' ? 'ok' : '';
          if ((mst === 'received' || mst === 'late') && e.manual.checkedAt) small += ' · ตรวจ ' + formatDateThai(String(e.manual.checkedAt).slice(0, 10));
          if (lvm !== 2) act = mcActionHtml(e, true);
        } else {
          var done = isAssignmentSubmitted(e), rv = e.review && e.review.status, lv = seriesRoundOpen(e);
          if (done) { var sentAt = roundFirstSent(e), late = String(sentAt).slice(0, 10) > end; chip = rv === 'revise' ? ['fx', 'ต้องแก้ไข'] : (rv === 'reviewed' ? ['ok', 'ตรวจแล้ว ✓'] : [late ? 'late' : 'ok', late ? 'ส่งช้า ✓' : 'ส่งแล้ว ✓']); cls = 'ok'; if (sentAt) small += ' · ส่งเมื่อ ' + formatDateThai(String(sentAt).slice(0, 10)); }
          else chip = lv === 2 ? ['wait', 'ยังไม่ถึง'] : (lv === 0 ? ['no', 'ยังไม่ส่ง (เกินกำหนด)'] : ['open', 'รอส่ง']);
          if (!done && lv !== 2) act = '<button type="button" class="btn ' + (lv === 0 ? 'btn-danger' : 'btn-primary') + ' btn-sm" data-submit-event="' + escapeHtml(e.id) + '"><i class="fa-solid fa-paper-plane ui-icon" aria-hidden="true"></i> ส่งงาน</button>';
          else if (done) act = '<button type="button" class="btn btn-secondary btn-sm" data-submit-event="' + escapeHtml(e.id) + '"><i class="fa-solid fa-pen-to-square ui-icon" aria-hidden="true"></i> ' + (rv === 'revise' ? 'ส่งงานที่แก้ไข' : 'ส่งไฟล์เพิ่ม') + '</button>';
        }
        if (e.id === rep.id && cls !== 'ok') cls = 'next';
        return '<li class="' + cls + '"><div class="h"><b>' + escapeHtml(roundShort(e)) + '</b><span class="cl-rchip ' + chip[0] + '">' + chip[1] + '</span>' + (e.id === rep.id && cls === 'next' ? '<span class="sr-next">รอบถัดไป</span>' : '') + act + '</div><small>' + small + '</small></li>';
      }).join('');
      var sent = rounds.filter(isAssignmentSubmitted).length;
      document.getElementById('seriesModalBody').innerHTML = '<h3 class="sr-title">' + (first.roomBased ? '<i class="fa-solid fa-book-open" aria-hidden="true"></i> ' : '<i class="fa-solid fa-layer-group" aria-hidden="true"></i> ') + escapeHtml(seriesName(first)) + (room && !tabs ? ' · ห้อง ' + escapeHtml(room.roomName) : '') + '</h3>' +
        '<div class="sr-sub">' + (first.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + escapeHtml(first.semester)) + '/' + escapeHtml(first.academicYear) + ' · ส่งแล้ว ' + sent + '/' + rounds.length + ' รอบ' + (first.roomBased ? ' · ส่งได้ตั้งแต่วันที่ 1 ของเดือนถัดไป' : '') + '</div>' +
        tabs + '<ul class="sr-tl">' + items + '</ul>';
    }

    // ---------- 1.92: รายการกำหนดส่งงานใต้ปฏิทิน — ค้นหา / กรองประเภท / กรองสถานะ / เรียงตามวันครบกำหนด ----------
    var calUpState = { all: [], now: new Date(), q: '', type: 'all', status: 'all', sort: 'asc', group: '' }; // 1.93.1: + group = กลุ่มบริหารงาน
    function upTypeOf(e) { if (e.task) return 'submit'; return e.roomBased ? 'room' : (e.categoryId && (!e.noSubmission || e.manualCheck) ? 'submit' : (e.categoryId && e.noSubmission ? 'notice' : 'general')); }
    function upStatusOf(e, now) {
      if (e.__series) return e.__status; // 1.92.4
      if (e.task) return new Date(e.endDate || e.date) < now && todayYmd() > (e.endDate || e.date) ? 'overdue' : 'pending';
      if (upTypeOf(e) === 'notice' || upTypeOf(e) === 'general') return 'none';
      if (e.roomBased) { var pend = (e.rooms || []).some(function (r) { return hrNeedsAction(hrRoundState(e, r.roomId)) || hrRoundState(e, r.roomId) === 'wait'; }); return !pend ? 'submitted' : (todayYmd() > hrWin(e).grace ? 'overdue' : 'pending'); }
      if (isAssignmentSubmitted(e)) return 'submitted';
      return new Date(e.endDate || e.date) < now ? 'overdue' : 'pending';
    }
    function upToolbarHtml() {
      var o = function (v, cur, t) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + t + '</option>'; };
      return '<div class="up-toolbar' + (calUpState.panel ? ' open' : '') + '" role="search">' +
        '<label class="up-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="upQ" placeholder="ค้นหาชื่องาน" value="' + escapeHtml(calUpState.q) + '" aria-label="ค้นหาชื่องาน" /></label>' +
        '<button type="button" class="up-fbtn" id="upFiltBtn" aria-label="ตัวกรองและการเรียง"><i class="fa-solid fa-sliders" aria-hidden="true"></i><b id="upFiltN" hidden></b></button>' + // 2.02.6: มือถือ
        '<div class="up-chips" id="upChips"></div>' +
        '<div class="up-panel-h"><i class="fa-solid fa-sliders" aria-hidden="true"></i> ตัวกรองและการเรียง<button type="button" class="up-px" id="upPanelX" aria-label="ปิด"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>' +
        upGroupSelectHtml() +
        '<select id="upType" aria-label="ประเภท">' + o('all', calUpState.type, 'ทุกประเภท') + o('submit', calUpState.type, 'งานที่ต้องส่ง') + o('room', calUpState.type, 'งานตามห้อง') + o('notice', calUpState.type, 'แจ้งเตือนอย่างเดียว') + o('general', calUpState.type, 'กำหนดการทั่วไป') + '</select>' +
        '<select id="upStatus" aria-label="สถานะ">' + o('all', calUpState.status, 'ทุกสถานะ') + o('pending', calUpState.status, 'ยังไม่ส่ง') + o('overdue', calUpState.status, 'เกินกำหนด') + o('submitted', calUpState.status, 'ส่งแล้ว') + '</select>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="upSort" aria-label="สลับการเรียง"><i class="fa-solid ' + (calUpState.sort === 'asc' ? 'fa-arrow-down-short-wide' : 'fa-arrow-down-wide-short') + ' ui-icon" aria-hidden="true"></i> ' + (calUpState.sort === 'asc' ? 'ครบกำหนดใกล้สุดก่อน' : 'ครบกำหนดไกลสุดก่อน') + '</button>' +
        '<button type="button" class="btn btn-success up-pok" id="upPanelOk"><i class="fa-solid fa-check ui-icon" aria-hidden="true"></i> ตกลง</button>' +
        '<span class="up-count" id="upCount"></span></div>';
    }
    // 1.93.1: กรองตามกลุ่มบริหารงาน (กลุ่มที่มีงานในรายการเท่านั้น · งานที่ไม่ผูกกลุ่ม = "ไม่ระบุกลุ่ม")
    function upGroupSelectHtml() {
      var gs = {}, none = false;
      calUpState.all.forEach(function (e) { var d = evDept(e); if (d) gs[d] = 1; else none = true; });
      var keys = Object.keys(gs).sort(function (a, b) { return a.localeCompare(b, 'th'); });
      if (calUpState.group && calUpState.group !== '__none' && !gs[calUpState.group]) keys.push(calUpState.group);
      var o = function (v, t) { return '<option value="' + escapeHtml(v) + '"' + (v === calUpState.group ? ' selected' : '') + '>' + escapeHtml(t) + '</option>'; };
      return '<select id="upGroup" aria-label="กลุ่มบริหารงาน">' + o('', 'ทุกกลุ่มบริหารงาน') + keys.map(function (k) { return o(k, String(k).replace(/^กลุ่มบริหารงาน/, '')); }).join('') + (none ? o('__none', 'ไม่ระบุกลุ่ม') : '') + '</select>';
    }
    function bindUpToolbar(box) {
      var tb = box.querySelector('.up-toolbar');
      var pnl = function (on) { calUpState.panel = on; tb.classList.toggle('open', on); };
      box.querySelector('#upFiltBtn').addEventListener('click', function () { pnl(!calUpState.panel); });
      box.querySelector('#upPanelX').addEventListener('click', function () { pnl(false); });
      box.querySelector('#upPanelOk').addEventListener('click', function () { pnl(false); });
      box.querySelector('#upChips').addEventListener('click', function (ev) { var b = ev.target.closest('[data-up-st]'); if (!b) return; calUpState.status = b.getAttribute('data-up-st'); var sel = box.querySelector('#upStatus'); if (sel) sel.value = calUpState.status; renderUpList(); });
      box.querySelector('#upGroup').addEventListener('change', function (ev) { calUpState.group = ev.target.value; renderUpList(); });
      var q = box.querySelector('#upQ');
      q.addEventListener('input', debounce(function () { calUpState.q = q.value; renderUpList(); }, 200));
      box.querySelector('#upType').addEventListener('change', function (ev) { calUpState.type = ev.target.value; renderUpList(); });
      box.querySelector('#upStatus').addEventListener('change', function (ev) { calUpState.status = ev.target.value; renderUpList(); });
      box.querySelector('#upSort').addEventListener('click', function (ev) {
        calUpState.sort = calUpState.sort === 'asc' ? 'desc' : 'asc';
        var b = ev.currentTarget; b.innerHTML = '<i class="fa-solid ' + (calUpState.sort === 'asc' ? 'fa-arrow-down-short-wide' : 'fa-arrow-down-wide-short') + ' ui-icon" aria-hidden="true"></i> ' + (calUpState.sort === 'asc' ? 'ครบกำหนดใกล้สุดก่อน' : 'ครบกำหนดไกลสุดก่อน');
        renderUpList();
      });
    }
    // ---------- 2.02.6: มือถือ — ช่องวันที่แบบปฏิทิน + บรรทัดสรุปบรรทัดเดียว + หัวข้อตามความใกล้ (คอมพิวเตอร์แสดงแบบเดิม) ----------
    var UP_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    function upTileHtml(end, cls) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(end || '')); return m ? '<div class="up-tile ' + (cls || '') + '"><b>' + (+m[3]) + '</b><small>' + UP_MON[+m[2] - 1] + '</small></div>' : ''; }
    function upLeftTxt(dl, st) {
      if (st === 'submitted') return '<span class="lf ok"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ส่งแล้ว</span>';
      if (!dl) return '';
      if (dl.days < 0) return '<span class="lf red">' + (st === 'overdue' ? 'เกินกำหนด ' + (-dl.days) + ' วัน' : 'ผ่านไปแล้ว') + '</span>';
      return '<span class="lf ' + (dl.days <= 1 ? 'red' : dl.days <= 7 ? 'or' : '') + '">' + (dl.days === 0 ? 'วันนี้วันสุดท้าย' : dl.days === 1 ? 'พรุ่งนี้' : 'เหลือ ' + dl.days + ' วัน') + '</span>';
    }
    function upMetaHtml(e, dl, st, extra) {
      var d = (e.task && e.task.dept) || String(evDept(e) || '').replace(/^กลุ่มบริหารงาน/, ''), parts = [upLeftTxt(dl, st)];
      if (d) parts.push(escapeHtml(d));
      var cur = calUpState.cur; if (cur && e.academicYear && (String(e.academicYear) !== cur.year || String(e.semester) !== cur.semester)) parts.push(escapeHtml((e.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + e.semester) + '/' + e.academicYear));
      if (extra) parts.push(extra);
      return '<div class="up-meta">' + parts.filter(Boolean).join(' · ') + '</div>';
    }
    function upTileCls(dl, st) { return st === 'submitted' ? 'done' : (st === 'overdue' || (dl && dl.days <= 1) ? 'red' : ''); }
    function upBucket(dl, st) { if (st === 'overdue') return 'เกินกำหนด'; if (!dl || dl.days <= 7) return 'ภายใน 7 วัน'; if (dl.days <= 31) return 'ภายใน 1 เดือน'; return 'ถัดไป'; }
    if (typeof currentAcademicTerm === 'function') currentAcademicTerm().then(function (t) { calUpState.cur = t; try { renderUpList(); } catch (e) { /* ยังไม่วาด */ } }).catch(function () {});
    function renderUpList() {
      var listBox = document.getElementById('calUpList'); if (!listBox) return;
      var now = calUpState.now, q = calUpState.q.trim().toLowerCase();
      var stCnt = { all: 0, pending: 0, overdue: 0, submitted: 0 };
      var list = calUpState.all.filter(function (e) {
        if (calUpState.type !== 'all' && upTypeOf(e) !== calUpState.type) return false;
        if (calUpState.group && (calUpState.group === '__none' ? !!evDept(e) : evDept(e) !== calUpState.group)) return false;
        if (q && (String(e.title || '') + ' ' + String(e.categoryName || '') + ' ' + String(e.message || '')).toLowerCase().indexOf(q) === -1) return false;
        var st0 = upStatusOf(e, now); stCnt.all++; if (stCnt[st0] != null) stCnt[st0]++; // 2.02.6: ตัวเลขบนปุ่มสถานะ (มือถือ)
        if (calUpState.status !== 'all' && st0 !== calUpState.status) return false;
        if (q && (String(e.title || '') + ' ' + String(e.categoryName || '') + ' ' + String(e.message || '')).toLowerCase().indexOf(q) === -1) return false;
        return true;
      }).sort(function (a, b) { var d = String(a.endDate || a.date).localeCompare(String(b.endDate || b.date)) || String(a.date).localeCompare(String(b.date)); return calUpState.sort === 'asc' ? d : -d; });
      var chips = document.getElementById('upChips');
      if (chips) chips.innerHTML = [['all', 'ทั้งหมด'], ['pending', 'ยังไม่ส่ง'], ['overdue', 'เกินกำหนด'], ['submitted', 'ส่งแล้ว']].map(function (c) { return '<button type="button" data-up-st="' + c[0] + '" class="' + (calUpState.status === c[0] ? 'on' : '') + (c[0] === 'overdue' ? ' r' : '') + '">' + c[1] + '<em>' + stCnt[c[0]] + '</em></button>'; }).join('');
      var fn = (calUpState.group ? 1 : 0) + (calUpState.type !== 'all' ? 1 : 0) + (calUpState.sort !== 'asc' ? 1 : 0), fb = document.getElementById('upFiltN'), fbtn = document.getElementById('upFiltBtn');
      if (fb) { fb.hidden = !fn; fb.textContent = fn; } if (fbtn) fbtn.classList.toggle('on', !!fn);
      var cnt = document.getElementById('upCount'); if (cnt) cnt.textContent = list.length === calUpState.all.length ? list.length + ' รายการ' : list.length + ' จาก ' + calUpState.all.length + ' รายการ';
      if (!list.length) { listBox.innerHTML = '<div class="empty-state">ไม่พบรายการที่ตรงกับตัวกรอง</div>'; return; }
      var upcomingBox = listBox;
      var lastB = '';
      listBox.innerHTML = '<div class="cal-upcoming-grid">' + list.map(function (e) {
          var stK = upStatusOf(e, now), dlK = daysLeftInfo(e.__series ? (e.__rep.endDate || e.__rep.date) : (e.endDate || e.date), now), bk = calUpState.sort === 'asc' ? upBucket(dlK, stK) : '';
          var gh = bk && bk !== lastB ? '<div class="up-gh">' + bk + '</div>' : ''; if (bk) lastB = bk;
          return gh + upItemHtml(e, stK, dlK);
        }).join('') + '</div>';
      bindUpListButtons(listBox);
    }
    function upItemHtml(e, stK, dlK) {
          var now = calUpState.now;
          if (e.__series) return seriesRowHtml(e, now, stK, dlK); // 1.92.4
          var dateChip = evDateChipInner(e.date, e.endDate, 'due'); // 2.02.5: วันส่งขึ้นก่อน + เริ่ม … (ช่องกว้างคงที่)
          // 1.57: (เหลือ N วัน) นับถึงวันสุดท้ายของกำหนดส่ง · ส่งแล้วแสดงสีปกติ · เลยกำหนดแสดงเฉพาะงานที่ยังไม่ส่ง
          var trk = e.categoryId && (!e.noSubmission || e.manualCheck); // 1.93: งานตรวจรายคนนับเหมือนงานที่ต้องส่ง
          var dl = daysLeftInfo(e.endDate || e.date, now), submittedNow = trk && isAssignmentSubmitted(e);
          if (dl && (dl.days >= 0 || (trk && !submittedNow))) dateChip += '<span class="days-left ' + (submittedNow ? 'done' : dl.cls) + '">(' + dl.text + ')</span>';
          // เกินกำหนดส่งแล้ว + ยังไม่ส่ง (ตั้งแต่เวอร์ชันถัดจาก V11.9.1) — แสดงป้าย "เกินกำหนด" สีแดงให้เห็นชัดเจน ไม่ใช่แค่หายเงียบๆ ไปจากรายการ
          // ตั้งแต่ V12.0: ไม่มีสถานะเกินกำหนดสำหรับ e.noSubmission เพราะไม่มีอะไรให้ "ส่ง" จริง
          var isOverdue = trk && !isAssignmentSubmitted(e) && (e.roomBased ? todayYmd() > hrWin(e).grace : new Date(e.endDate || e.date) < now); // 1.92: สมุดโฮมรูมนับเกินเมื่อพ้น 7 วันหลังสิ้นเดือน
          // ปุ่ม "ส่งงาน" ทางขวาสุด เฉพาะกำหนดการที่ผูกกับประเภทงานไว้ (มีอะไรให้ส่งจริง) — กดแล้วเปิดป็อปอัปส่งงานพร้อมเลือกปี/ภาคเรียน/ประเภทงานให้อัตโนมัติ
          // ยังกดได้ตามปกติแม้เกินกำหนดแล้ว (ระบบไม่เคยบล็อกการส่งงานย้อนหลังอยู่แล้ว เพียงแต่เดิมรายการหายไปก่อนจะมีโอกาสกด)
          // ตั้งแต่ V12.0: ถ้าเป็นประเภทงาน "แจ้งเตือนอย่างเดียว" ไม่มีปุ่มส่งงานเลย ขึ้นป้ายแจ้งเตือนเฉยๆ แทน
          // 1.49.121026: ส่งแล้ว (มีผลงานประเภทนี้ในภาคเรียน/ปีนี้) -> ปุ่มเปลี่ยนเป็น "ส่งงานเพิ่มหรือแก้ไข" เปิดป็อปอัปชุดผลงาน (ดู/พรีวิว/ลบ/เพิ่มไฟล์)
          var isSubmitted = trk && isAssignmentSubmitted(e);
          var cb = e.clubBook; // 2.02.6: กำหนดส่งเล่มชุมนุม = ไปหน้าชุมนุม
          if (cb && cb.state === 'fix') isOverdue = false;
          var submitBtn = e.task ? '<a class="btn ' + (stK === 'overdue' ? 'btn-danger' : 'btn-primary') + ' btn-sm event-submit-btn" href="' + escapeHtml(e.task.href) + '"><i class="fa-solid ' + escapeHtml(e.task.icon || 'fa-arrow-right') + ' ui-icon" aria-hidden="true"></i> ' + escapeHtml(e.task.label) + '</a>'
            : cb ? (cb.state === 'none' || cb.state === 'fix' ? '<a class="btn ' + (cb.state === 'fix' || (dl && dl.days < 0) ? 'btn-danger' : 'btn-primary') + ' btn-sm event-submit-btn" href="club.html"><i class="fa-solid ' + (cb.state === 'fix' ? 'fa-pen-to-square' : 'fa-paper-plane') + ' ui-icon" aria-hidden="true"></i> ' + (cb.state === 'fix' ? 'ไปแก้เล่ม' : 'ไปส่งเล่ม') + '</a>' : '<a class="btn btn-secondary btn-sm event-submit-btn" href="club.html"><i class="fa-solid fa-book ui-icon" aria-hidden="true"></i> ดูเล่ม</a>')
            : e.manualCheck ? mcActionHtml(e) : e.roomBased ? hrUpcomingBtn(e, isOverdue) : isSubmitted
            ? '<button class="btn btn-secondary btn-sm event-submit-btn" data-group-event="' + e.id + '"><i class="fas fa-pen-to-square ui-icon" aria-hidden="true"></i> ' + (e.seriesId ? 'ส่งไฟล์เพิ่มในรอบนี้' : 'ส่งงานเพิ่มหรือแก้ไข') + '</button>'
            : (e.categoryId && !e.noSubmission)
            ? '<button class="btn ' + (isOverdue ? 'btn-danger' : 'btn-primary') + ' btn-sm event-submit-btn" data-submit-event="' + e.id + '"><i class="fas fa-paper-plane ui-icon" aria-hidden="true"></i> ส่งงาน</button>'
            : (e.categoryId && e.noSubmission ? '<span class="notice-badge"><i class="fas fa-bullhorn ui-icon" aria-hidden="true"></i> แจ้งเตือน</span>' : '');
          var termLabel = e.categoryId ? termTagsHtml(e.semester, e.academicYear) : ''; // 1.57: ป้ายแทนตัวหนังสือจางๆ
          // ตั้งแต่เวอร์ชันถัดจาก V11.1 หัวข้อกำหนดการที่ผูกประเภทงานจะเป็นชื่อประเภทงานเป๊ะๆ อยู่แล้ว (กรอกเองไม่ได้อีกต่อไป) — ไม่ต้องต่อท้าย "(ชื่อประเภทงาน)" ซ้ำอีกถ้าซ้ำกับหัวข้ออยู่แล้ว (กำหนดการเก่าก่อนอัปเดตที่หัวข้อเคยพิมพ์เองไว้ต่างจากชื่อประเภทงาน ยังโชว์วงเล็บต่อท้ายตามเดิม)
          var showCategorySuffix = e.categoryName && e.categoryName !== e.title && !e.clubBook;
          var overdueBadge = isOverdue ? '<span class="overdue-badge"><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> เกินกำหนด</span>' : '';
          if (isSubmitted) overdueBadge = e.manualCheck ? '' : '<span class="submitted-badge"><i class="fas fa-circle-check" aria-hidden="true"></i> ' + (cb && cb.state === 'ok' ? 'ผ่านการตรวจ' : 'ส่งแล้ว') + '</span>';
          if (cb && cb.state === 'fix') overdueBadge = '<span class="overdue-badge"><i class="fas fa-rotate-left" aria-hidden="true"></i> ส่งกลับแก้ไข</span>';
          var mExtra = cb && cb.state === 'fix' ? '<span class="lf red">ส่งกลับแก้ไข</span>' : (e.message ? escapeHtml(e.message) : '');
          return '<div class="event-list-item upi">' + upTileHtml(e.endDate || e.date, cb && cb.state === 'fix' ? 'red' : upTileCls(dlK, stK)) + '<div class="event-date-chip evd' + (isOverdue ? ' overdue' : '') + '"' + (isOverdue ? '' : chipDeptAttr(e.categoryId)) + '>' + dateChip + '</div>' +
            '<div style="flex:1 1 220px; min-width:220px;"><div class="sub-item-title">' + evLinkMark(e) + escapeHtml(e.title) +
              (showCategorySuffix ? ' <span style="font-weight:400; color:var(--text-muted); font-size:0.92em;">(' + escapeHtml(e.categoryName) + ')</span>' : '') +
              (e.categoryId ? categoryDeptBadgeHtml(e.categoryId) : '') + overdueBadge + '</div>' +
            (termLabel ? '<div class="sub-item-meta term-tags-row">' + categoryDotHtml(categoryColorMap[e.categoryId]) + termLabel + '</div>' : '') +
            (e.message ? '<div class="sub-item-desc">' + escapeHtml(e.message) + '</div>' : '') + upMetaHtml(e, dlK, stK, mExtra) + '</div>' + evSideHtml(submitBtn, evLinksOf(e)) + '</div>';
    }
    function bindUpListButtons(upcomingBox) {
        upcomingBox.querySelectorAll('button[data-group-event]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var ev = calState.events.filter(function (x) { return x.id === btn.getAttribute('data-group-event'); })[0];
            if (!ev) return;
            if (ev.seriesId) { openUploadModal(evPreset(ev)); return; } // 1.88: รอบ = ส่งไฟล์เพิ่มในรอบนั้น
            var s0 = allSubmissions.filter(function (s) { return s.categoryId === ev.categoryId && s.academicYear === ev.academicYear && s.semester === ev.semester; })[0];
            if (s0) openGroupModal(subGroupKey(s0)); else openUploadModal(evPreset(ev));
          });
        });
        upcomingBox.querySelectorAll('button[data-hr-send]').forEach(function (btn) { btn.addEventListener('click', function () { var hp = btn.getAttribute('data-hr-send').split('|'); openHrSend(hp[0], hp[1]); }); }); // 1.90
        upcomingBox.querySelectorAll('button[data-series-open]').forEach(function (btn) { btn.addEventListener('click', function () { openSeriesModal(btn.getAttribute('data-series-open')); }); }); // 1.92.4
        upcomingBox.querySelectorAll('button[data-submit-event]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var evId = btn.getAttribute('data-submit-event');
            var ev = calState.events.filter(function (e) { return e.id === evId; })[0];
            openUploadModal(evPreset(ev));
          });
        });
    }

    // ---------- 1.58: ป็อปอัปรายละเอียดวัน ----------
    var THAI_DOW_FULL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    // 1.90: ปุ่มของงานตามห้องในกำหนดส่งงาน/ป็อปอัปรายวัน — ห้องแรกที่ยังต้องส่ง (ส่งครบ = ป้ายส่งแล้ว)
    function hrUpcomingBtn(e, overdue) {
      if (e.roomError) return '<span class="hint day-ev-note">เชื่อมเว็บเช็คชื่อไม่ได้</span>';
      var room = (e.rooms || []).filter(function (r) { var st3 = hrRoundState(e, r.roomId); return hrNeedsAction(st3) || st3 === 'wait' || st3 === 'soon'; })[0];
      if (!room) return '<span class="submitted-badge"><i class="fas fa-circle-check" aria-hidden="true"></i> ' + (e.roomMode === 3 ? 'ตรวจครบแล้ว' : e.roomMode === 2 ? 'ส่งครบทุกห้องแล้ว' : 'ส่งสมุดครบแล้ว') + '</span>';
      if (e.roomMode === 3) return '<span class="mc-badge no">รอเจ้าหน้าที่ตรวจ ห้อง ' + escapeHtml(room.roomName) + '</span>'; // 1.96
      var st4 = hrRoundState(e, room.roomId); if (st4 === 'wait' || st4 === 'soon') return hrSoonBtn(e, 'event-submit-btn'); // 1.92: ยังไม่จบเดือน
      return '<button class="btn ' + (hrRoundState(e, room.roomId) === 'no' ? 'btn-danger' : 'btn-primary') + ' btn-sm event-submit-btn" data-hr-send="' + escapeHtml(e.id + '|' + room.roomId) + '"><i class="fa-solid fa-' + (e.roomMode === 2 ? 'file-arrow-up' : 'book-open') + ' ui-icon" aria-hidden="true"></i> ' + hrVerb(e) + ' ' + escapeHtml(room.roomName) + '</button>';
    }
    function eventActionHtml(e) {
      if (!e.categoryId) return '';
      if (e.roomBased) return hrApplies(e) ? hrUpcomingBtn(e, false) : '<span class="hint day-ev-note">สำหรับครูที่ปรึกษา</span>';
      if (e.manualCheck) return mcActionHtml(e); // 1.93
      if (e.noSubmission) return '<span class="notice-badge"><i class="fas fa-bullhorn ui-icon" aria-hidden="true"></i> แจ้งเตือน</span>';
      if (beforeMyJoin(e)) return '<span class="hint day-ev-note">ก่อนเริ่มปฏิบัติงาน</span>';
      if (isAssignmentSubmitted(e)) return '<button class="btn btn-secondary btn-sm event-submit-btn" data-group-event="' + e.id + '"><i class="fas fa-pen-to-square ui-icon" aria-hidden="true"></i> ' + (e.seriesId ? 'ส่งไฟล์เพิ่มในรอบนี้' : 'ส่งงานเพิ่มหรือแก้ไข') + '</button>';
      var late = new Date(e.endDate || e.date) < new Date() && (daysLeftInfo(e.endDate || e.date) || {}).days < 0;
      return '<button class="btn ' + (late ? 'btn-danger' : 'btn-primary') + ' btn-sm event-submit-btn" data-submit-event="' + e.id + '"><i class="fas fa-paper-plane ui-icon" aria-hidden="true"></i> ส่งงาน</button>';
    }
    function openDayModal(dateStr) {
      var p = dateStr.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]);
      document.getElementById('dayModalTitle').textContent = 'วัน' + THAI_DOW_FULL[dt.getDay()] + 'ที่ ' + dt.getDate() + ' ' + thaiMonths[dt.getMonth()] + ' ' + (dt.getFullYear() + 543) + (dateStr === todayYmd() ? ' (วันนี้)' : '');
      var evs = eventsOnDate(dateStr).sort(function (a, b) { return String(a.endDate || a.date).localeCompare(String(b.endDate || b.date)); });
      document.getElementById('dayModalSub').textContent = evs.length ? 'งานในวันนี้ ' + evs.length + ' รายการ' : '';
      evs = evs.filter(isActivityEv).concat(evs.filter(function (e) { return !isActivityEv(e); })); // 1.81: กิจกรรมก่อน
      var body = document.getElementById('dayModalBody');
      body.innerHTML = evs.length ? evs.map(function (e) {
        if (isActivityEv(e)) return activityDayHtml(e);
        var color = e.categoryId ? (categoryColorMap[e.categoryId] || '#3457d5') : '#9aa4b8';
        var range = e.endDate && e.endDate !== e.date ? formatDateThai(e.date) + ' – ' + formatDateThai(e.endDate) : formatDateThai(e.date);
        var trk2 = e.categoryId && (!e.noSubmission || e.manualCheck);
        var dl = daysLeftInfo(e.endDate || e.date), done = trk2 && isAssignmentSubmitted(e);
        var dlHtml = dl && (dl.days >= 0 || (trk2 && !done && !beforeMyJoin(e))) ? ' <span class="days-left ' + (done ? 'done' : dl.cls) + '">(' + escapeHtml(dl.text) + ')</span>' : '';
        var isEnd = (e.endDate || e.date) === dateStr;
        return '<div class="day-ev">' +
          '<span class="day-ev-bar" style="background:' + color + '"></span>' +
          '<div class="day-ev-main">' +
            '<div class="day-ev-title">' + escapeHtml(e.title) + (e.categoryId ? categoryDeptBadgeHtml(e.categoryId) : '') + (isEnd && trk2 ? ' <span class="day-ev-end"><i class="fas fa-flag" aria-hidden="true"></i> ครบกำหนดวันนี้</span>' : '') + (done && !e.manualCheck ? ' <span class="submitted-badge"><i class="fas fa-circle-check" aria-hidden="true"></i> ส่งแล้ว</span>' : '') + '</div>' +
            '<div class="day-ev-meta"><i class="fas fa-calendar-days" aria-hidden="true"></i> ' + escapeHtml(range) + dlHtml + '</div>' +
            (e.categoryId ? '<div class="term-tags-row">' + termTagsHtml(e.semester, e.academicYear) + '</div>' : '') +
            (e.message ? '<div class="sub-item-desc">' + escapeHtml(e.message) + '</div>' : '') +
          '</div>' + evSideHtml(eventActionHtml(e), evLinksOf(e)) + '</div>';
      }).join('') : '<div class="empty-state">ไม่มีงานหรือกำหนดการในวันนี้</div>';
      showModalEl(document.getElementById('dayModal'));
    }
    (function wireDayModal() {
      var grid = document.getElementById('calGrid'), modal = document.getElementById('dayModal');
      var openFromCell = function (cell) { if (cell && cell.getAttribute('data-date')) openDayModal(cell.getAttribute('data-date')); };
      grid.addEventListener('click', function (ev) { openFromCell(ev.target.closest('.calendar-cell[data-date]')); });
      grid.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { var c = ev.target.closest('.calendar-cell[data-date]'); if (c) { ev.preventDefault(); openFromCell(c); } } });
      var close = function () { hideModalEl(modal); };
      document.getElementById('dayModalCloseX').addEventListener('click', close);
      document.getElementById('dayModalCloseBtn').addEventListener('click', close);
      document.getElementById('dayModalBody').addEventListener('click', function (ev) {
        var hsd = ev.target.closest('[data-hr-send]'); if (hsd) { var hpd = hsd.getAttribute('data-hr-send').split('|'); hideModalEl(document.getElementById('dayModal')); openHrSend(hpd[0], hpd[1]); return; } // 1.90
        var g = ev.target.closest('button[data-group-event]'), sbt = ev.target.closest('button[data-submit-event]');
        var id = (g || sbt) && (g || sbt).getAttribute(g ? 'data-group-event' : 'data-submit-event');
        if (!id) return;
        var e = calState.events.filter(function (x) { return x.id === id; })[0];
        if (!e) return;
        close();
        if (g && !e.seriesId) {
          var s0 = allSubmissions.filter(function (s) { return s.categoryId === e.categoryId && s.academicYear === e.academicYear && s.semester === e.semester; })[0];
          if (s0) openGroupModal(subGroupKey(s0)); else openUploadModal(evPreset(e));
        } else openUploadModal(evPreset(e));
      });
    })();

    // 1.68: ตัวเลือกเดือน (กดที่ "เดือน ปี") — ปี พ.ศ. แถบบน + 12 เดือนเป็นช่อง 4×3
    (function wireMonthPicker() {
      var btn = document.getElementById('calLabel'), box = document.getElementById('calMonthPicker'), mpYear = 0;
      var SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
      function draw() {
        var now = new Date();
        document.getElementById('calMpYear').textContent = 'พ.ศ. ' + (mpYear + 543);
        document.getElementById('calMpGrid').innerHTML = SHORT.map(function (m, i) {
          var sel = mpYear === calState.year && i === calState.month, cur = mpYear === now.getFullYear() && i === now.getMonth();
          return '<button type="button" data-mp-month="' + i + '" class="' + (sel ? 'on' : '') + (cur ? ' cur' : '') + '" title="' + thaiMonths[i] + ' ' + (mpYear + 543) + '">' + m + '</button>';
        }).join('');
      }
      function open() { mpYear = calState.year; draw(); box.hidden = false; btn.setAttribute('aria-expanded', 'true'); var f = box.querySelector('[data-mp-month].on') || box.querySelector('[data-mp-month]'); if (f) f.focus(); }
      function close() { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
      function go(y, m) { var n = new Date(); calGo(calView === '2w' && y === n.getFullYear() && m === n.getMonth() ? n : new Date(y, m, 1)); renderCalendar(); close(); }
      btn.addEventListener('click', function (e) { e.stopPropagation(); if (box.hidden) open(); else close(); });
      box.addEventListener('click', function (e) {
        e.stopPropagation();
        var y = e.target.closest('[data-mp-year]'); if (y) { mpYear += Number(y.getAttribute('data-mp-year')); draw(); return; }
        var m = e.target.closest('[data-mp-month]'); if (m) { go(mpYear, Number(m.getAttribute('data-mp-month'))); return; }
        if (e.target.closest('#calMpToday')) { var n = new Date(); go(n.getFullYear(), n.getMonth()); }
      });
      document.addEventListener('click', function () { if (!box.hidden) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) { close(); btn.focus(); } });
    })();
    document.getElementById('calPrev').addEventListener('click', function () {
      calMove(-1);
    });
    document.getElementById('calNext').addEventListener('click', function () {
      calMove(1);
    });

    currentTermLabel().then(function (label) { document.getElementById('currentTermBadge').textContent = label; });
    loadCalendar();
    refreshCategoryColors();

    // ---------- ปุ่มรีเฟรชข้อมูล (บนแท็บด้านบน) ----------
    window.__refreshPageData = function () {
      resetSettingsCache();
      currentTermLabel().then(function (label) { document.getElementById('currentTermBadge').textContent = label; });
      return Promise.all([applyBranding(), loadHubAnnouncements(), loadExternalLinks(), loadHomeMenu(), loadSubmissions(), loadCalendar(), refreshCategoryColors()]);
    };
  
