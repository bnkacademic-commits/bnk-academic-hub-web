/* ย้ายมาจากสคริปต์ในหน้า gallery.html — 2.34.3 (ให้เบราว์เซอร์แคชได้ · รองรับ CSP) */
    var session = requireLogin();
    var $ = function (id) { return document.getElementById(id); };
    var albums = [], years = [], subjectGroups = [], shown = GALLERY_PAGE, editId = '', settingsCache = null;
    var curTerm = null;
    var galInfo = { managedReady: false, trashCount: 0, uploadMode: 'auto', trashDays: 7 }, galTab = 'all'; // 1.82
    var fltBar = initFilterBar('galFlt', { unit: 'อัลบั้ม', defaults: function () { return { galYear: curTerm ? String(curTerm.year) : '', galSem: '', galGroup: '', galMine: '' }; } });
    function fillGroupFilter() {
      var g = $('galGroup'), v = g.value;
      g.innerHTML = groupFilterOptions((settingsCache && settingsCache.departments) || [], subjectGroups, false);
      g.value = v; if (g.value !== v) g.value = '';
    }

    function deptOptions(sel, emptyLabel, value) {
      sel.innerHTML = '<option value="">' + emptyLabel + '</option>' + ((settingsCache && settingsCache.departments) || []).map(function (d) {
        return '<option value="' + escapeHtml(d) + '"' + (d === value ? ' selected' : '') + '>' + escapeHtml(groupLabel(d)) + '</option>';
      }).join('');
    }
    function yearOptions(sel, value, withAll) {
      var now = new Date().getFullYear() + 543, ys = [];
      for (var y = now + 1; y >= now - 5; y--) ys.push(String(y));
      years.forEach(function (y) { if (ys.indexOf(y) === -1) ys.push(y); });
      ys.sort().reverse();
      sel.innerHTML = (withAll ? '<option value="">ทุกปีการศึกษา</option>' : '') + ys.map(function (y) { return '<option value="' + y + '"' + (y === value ? ' selected' : '') + '>' + (withAll ? 'ปีการศึกษา ' : '') + y + '</option>'; }).join('');
    }
    async function load(force) {
      var root = $('galRoot');
      if (force || !albums.length) softLoad(root, '<div class="loading">กำลังโหลด</div>');
      try {
        var r = await apiCall('albumList', { year: $('galYear').value || '' });
        albums = r.items || []; years = r.years || []; if (r.subjectGroups) subjectGroups = r.subjectGroups;
        galInfo = { managedReady: !!r.managedReady, trashCount: Number(r.trashCount || 0), uploadMode: r.uploadMode || 'auto', trashDays: r.trashDays || 7, videoOn: r.videoOn !== false };
        $('galMgrBtn').hidden = true; // 2.01.0 · 2.02.4: ผู้ดูแลคลังรูปภาพย้ายไปตั้งค่าระบบ › จัดการผู้ดูแล
        syncGalTabs();
        fillGroupFilter();
      } catch (e) { root.innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; return; }
      var cur = $('galYear').value; yearOptions($('galYear'), cur, true);
      render();
    }
    function render() {
      var list = filterAlbums(albums, { q: $('galSearch').value, semester: $('galSem').value, group: $('galGroup').value, mine: $('galMine').value === 'mine' });
      var root = $('galRoot');
      var q = $('galSearch').value.trim(), hint = $('galYearHint');
      hint.hidden = !(q && $('galYear').value);
      if (!hint.hidden) hint.innerHTML = '<i class="fa-solid fa-circle-info"></i> ค้นหาเฉพาะปีการศึกษา ' + escapeHtml($('galYear').value) + ' — <button type="button" id="galSearchAllYears">ค้นหาทุกปีการศึกษา</button>';
      fltBar.update(list.length);
      if (!list.length) { root.innerHTML = '<div class="card"><div class="empty-state">' + (albums.length ? 'ไม่พบอัลบั้มที่ตรงกับตัวกรอง' : 'ยังไม่มีอัลบั้มรูปภาพ — กด "เพิ่มอัลบั้ม" เพื่อเพิ่มอัลบั้มแรก') + '</div></div>'; return; }
      root.innerHTML = '<div class="alb-grid">' + list.slice(0, shown).map(function (a) { return albumCardHtml(a, { inSystem: true, showOwner: true }); }).join('') + '</div>' +
        (list.length > shown ? '<div class="list-more"><button type="button" class="btn btn-secondary btn-sm" id="galMore">แสดงเพิ่ม (' + (list.length - shown) + ')</button></div>' : '');
      wireAlbumCovers(root);
      loadManagedCovers(root, list.slice(0, shown), false); // 1.82
    }
    ['galSearch'].forEach(function (id) { $(id).addEventListener('input', debounce(function () { shown = GALLERY_PAGE; render(); }, 200)); });
    ['galSem', 'galGroup', 'galMine'].forEach(function (id) { $(id).addEventListener('change', function () { shown = GALLERY_PAGE; render(); }); });
    $('galYear').addEventListener('change', function () { shown = GALLERY_PAGE; load(true); });
    $('galYearHint').addEventListener('click', function (e) { if (e.target.closest('#galSearchAllYears')) { $('galYear').value = ''; shown = GALLERY_PAGE; load(true); } });
    $('galRoot').addEventListener('click', async function (e) {
      if (e.target.closest('#galMore')) { shown += GALLERY_PAGE; render(); return; }
      var card = e.target.closest('[data-alb]'); if (!card) return;
      var a = albums.filter(function (x) { return x.id === card.getAttribute('data-alb'); })[0]; if (!a) return;
      if (e.target.closest('[data-alb-view]')) { e.preventDefault(); openAlbum(a.id); return; }
      if (e.target.closest('[data-alb-upload]')) { openUpload(a); return; }
      if (e.target.closest('[data-alb-copy]')) { copyAlbumText(a); return; }
      if (e.target.closest('[data-alb-edit]')) { openForm(a); return; }
      if (e.target.closest('[data-alb-del]')) {
        if (!(await confirmDeleteAlbum(a))) return;
        var r = await withProgress('กำลังลบ', function () { return apiCall('albumDelete', { id: a.id }); }, { successLabel: galInfo.managedReady ? 'ย้ายไปถังขยะแล้ว' : 'ลบอัลบั้มแล้ว' });
        if (r.ok) { if (r.data && r.data.warn) showToast(r.data.warn, true); load(); }
        return;
      }
      if (e.target.closest('[data-alb-pub]')) {
        var to = !a.isPublic;
        var msg = to ? 'เปิดให้คนนอกระบบดูอัลบั้ม <b>' + escapeHtml(a.title) + '</b> ในหน้าสาธารณะ?' : 'ซ่อนอัลบั้ม <b>' + escapeHtml(a.title) + '</b> จากหน้าสาธารณะ? (คนในระบบยังเห็น)';
        if (!(await askConfirm(msg, 'ยืนยันการเปลี่ยน'))) return;
        try { await apiCall('albumUpdate', { id: a.id, onlyPublic: true, isPublic: to }); a.isPublic = to; render(); showToast(to ? 'แสดงในหน้าสาธารณะแล้ว' : 'ซ่อนจากหน้าสาธารณะแล้ว'); }
        catch (err) { showToast(err.message, true); }
      }
    });
    // ---------- 2.48.5: ลิงก์อัลบั้มหลายแถว (แต่ละลิงก์ = หมวดย่อย) ----------
    var LK = [], lkSeq = 0;
    var DRIVE_RE = /^https:\/\/drive\.google\.com\/(drive\/(u\/\d+\/)?folders\/|open\?id=)[A-Za-z0-9_-]{10,}/, PHOTO_RE = /^https:\/\/(photos\.app\.goo\.gl|photos\.google\.com|goo\.gl\/photos)\//;
    function lkKind(u) { return DRIVE_RE.test(u) ? 'drive' : PHOTO_RE.test(u) ? 'photos' : ''; }
    function lkKey(u) { var m = /folders\/([A-Za-z0-9_-]{10,})|[?&]id=([A-Za-z0-9_-]{10,})/.exec(u); return m ? 'd:' + (m[1] || m[2]) : 'p:' + u; }
    function lkStatus(x) {
      var k = lkKind(x.url);
      if (!x.url) return '';
      if (!k) return '<span class="bad"><i class="fa-solid fa-circle-exclamation"></i> ไม่ใช่ลิงก์โฟลเดอร์ Drive / Google Photos</span>';
      if (x.busy) return '<span><i class="fa-solid fa-spinner fa-spin"></i> กำลังตรวจ</span>';
      if (k === 'photos') return x.info && !x.info.image && x.checked === x.url && x.info.kind ? '<span class="warn"><i class="fa-solid fa-images"></i> Google Photos · ดึงรูปปกไม่ได้ — เปิดอัลบั้ม คลิกขวาที่รูป → "คัดลอกที่อยู่รูปภาพ" แล้ววางที่ช่อง "ลิงก์รูปหน้าปก"</span>' : '<span class="ok"><i class="fa-solid fa-images"></i> Google Photos' + (x.info && x.info.image ? ' · ดึงปกได้' : '') + '</span>';
      if (!x.info) return '<span class="ok"><i class="fa-brands fa-google-drive"></i> Google Drive</span>';
      if (x.info.err) return '<span class="bad"><i class="fa-solid fa-circle-exclamation"></i> เปิดโฟลเดอร์ไม่ได้ — ตรวจลิงก์ / การแชร์</span>';
      return '<span class="' + (x.info.pub != null && !x.info.pub ? 'warn' : 'ok') + '"><i class="fa-brands fa-google-drive"></i> ' + (x.info.count >= 0 ? x.info.count + ' รูป' : 'Google Drive') + (x.info.pub != null && !x.info.pub ? ' · <b>ยังไม่ได้แชร์แบบ "ทุกคนที่มีลิงก์"</b> คนอื่นจะไม่เห็นรูป' : '') + '</span>';
    }
    function lkRow(x, i) {
      return '<div class="gal-lk" data-lk="' + x.id + '"><div class="gal-lk-n">' + (i + 1) + '</div><div class="gal-lk-f">' +
        '<input type="url" class="gal-lk-u" value="' + escapeHtml(x.url) + '" placeholder="https://drive.google.com/drive/folders/..." aria-label="ลิงก์ที่ ' + (i + 1) + '" />' +
        (LK.length > 1 || x.name ? '<input type="text" class="gal-lk-t" value="' + escapeHtml(x.name) + '" maxlength="120" placeholder="ชื่อหมวด (ดึงจากชื่อโฟลเดอร์ให้)" aria-label="ชื่อหมวดที่ ' + (i + 1) + '" />' : '') +
        '<div class="gal-lk-s">' + lkStatus(x) + '</div></div><div class="gal-lk-b">' +
        (LK.length > 1 ? '<button type="button" class="icon-btn" data-lk-up title="เลื่อนขึ้น"' + (i ? '' : ' disabled') + '><i class="fa-solid fa-arrow-up"></i></button><button type="button" class="icon-btn" data-lk-dn title="เลื่อนลง"' + (i < LK.length - 1 ? '' : ' disabled') + '><i class="fa-solid fa-arrow-down"></i></button>' : '') +
        (LK.length > 1 ? '<button type="button" class="icon-btn del" data-lk-rm title="ลบลิงก์นี้"><i class="fa-solid fa-xmark"></i></button>' : '') + '</div></div>';
    }
    var lkT = 0;
    function lkPaintNow() { clearTimeout(lkT); var f = document.activeElement, fr = f && f.closest && f.closest('[data-lk]'), fk = fr ? fr.getAttribute('data-lk') + (f.classList.contains('gal-lk-t') ? 't' : 'u') : '', pos = fk && f.selectionStart; $('galLinks').innerHTML = LK.map(lkRow).join(''); $('galUrlCheck').innerHTML = ''; if (fk) { var el = $('galLinks').querySelector('[data-lk="' + fk.slice(0, -1) + '"] .gal-lk-' + fk.slice(-1)); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* ข้าม */ } } } }
    function lkPaint() { clearTimeout(lkT); lkT = setTimeout(lkPaintNow, 0); } // เลื่อนไปวาดหลัง event (กันวาดทับระหว่าง blur/change)
    function lkAdd(url, name, info) { var x = { id: 'k' + (++lkSeq), url: url || '', name: name || '', info: info || null }; LK.push(x); return x; }
    async function lkCheck(x) {
      if (!lkKind(x.url) || x.checked === x.url) return;
      x.checked = x.url; x.busy = true; lkPaint();
      try {
        var r = await apiCall('albumLinkInfo', { url: x.url });
        x.info = r; if (!x.name && r.name) x.name = r.name;
        if (r.kind === 'photos') { // Google Photos: เติมชื่อ / วันที่ / เครดิต ให้ (ช่องที่ยังว่าง)
          if (r.title && !$('galTitle').value.trim()) $('galTitle').value = r.title;
          if (r.date && !editId && !galDateTouched) { $('galDate').value = r.date; $('galEndDate').min = r.date; }
          if (r.credit && !$('galCredit').value.trim()) $('galCredit').value = r.credit;
        }
      } catch (e) { x.info = { err: 1 }; }
      x.busy = false; lkPaint();
    }
    var galDateTouched = false;
    $('galDate').addEventListener('input', function () { galDateTouched = true; });
    $('galLinks').addEventListener('change', function (e) {
      var row = e.target.closest('[data-lk]'); if (!row) return; var x = LK.filter(function (y) { return y.id === row.getAttribute('data-lk'); })[0]; if (!x) return;
      if (e.target.classList.contains('gal-lk-u')) { x.url = e.target.value.trim(); x.info = null; x.checked = ''; if (LK.length > 1 && !x.name) { /* ชื่อจะเติมหลังตรวจ */ } lkCheck(x); lkPaint(); }
      if (e.target.classList.contains('gal-lk-t')) x.name = e.target.value.trim();
    });
    $('galLinks').addEventListener('input', function (e) {
      var row = e.target.closest('[data-lk]'); if (!row) return; var x = LK.filter(function (y) { return y.id === row.getAttribute('data-lk'); })[0]; if (!x) return;
      if (e.target.classList.contains('gal-lk-u')) { x.url = e.target.value.trim(); var st = row.querySelector('.gal-lk-s'); if (st) st.innerHTML = lkStatus(x); }
      if (e.target.classList.contains('gal-lk-t')) x.name = e.target.value;
    });
    $('galLinks').addEventListener('click', function (e) {
      var row = e.target.closest('[data-lk]'); if (!row) return; var i = LK.findIndex(function (y) { return y.id === row.getAttribute('data-lk'); }); if (i < 0) return;
      if (e.target.closest('[data-lk-rm]')) { LK.splice(i, 1); lkPaint(); }
      else if (e.target.closest('[data-lk-up]') && i > 0) { LK.splice(i - 1, 0, LK.splice(i, 1)[0]); lkPaint(); }
      else if (e.target.closest('[data-lk-dn]') && i < LK.length - 1) { LK.splice(i + 1, 0, LK.splice(i, 1)[0]); lkPaint(); }
    });
    $('galLinkAdd').addEventListener('click', function () { lkAdd(); lkPaintNow(); var ins = $('galLinks').querySelectorAll('.gal-lk-u'); if (ins.length) ins[ins.length - 1].focus(); });
    $('galLinkPaste').addEventListener('click', function () { $('galPasteBox').hidden = false; $('galPasteText').value = ''; $('galPasteText').focus(); });
    $('galPasteCancel').addEventListener('click', function () { $('galPasteBox').hidden = true; });
    $('galPasteGo').addEventListener('click', async function () {
      var urls = ($('galPasteText').value.match(/https:\/\/[^\s<>"']+/g) || []).map(function (u) { return u.replace(/[)\].,;]+$/, ''); }).filter(lkKind);
      var have = {}; LK.forEach(function (x) { if (x.url) have[lkKey(x.url)] = 1; });
      var add = []; urls.forEach(function (u) { var k = lkKey(u); if (have[k]) return; have[k] = 1; add.push(u); });
      if (!add.length) { showToast(urls.length ? 'ลิงก์เหล่านี้มีอยู่แล้ว' : 'ไม่พบลิงก์ Google Drive / Google Photos ในข้อความ', true); return; }
      LK = LK.filter(function (x) { return x.url; });
      var rows = add.map(function (u) { return lkAdd(u); });
      $('galPasteBox').hidden = true; lkPaint(); showToast('เพิ่ม ' + add.length + ' ลิงก์ — กำลังดึงชื่อโฟลเดอร์');
      for (var i = 0; i < rows.length; i += 3) await Promise.all(rows.slice(i, i + 3).map(lkCheck)); // ทีละ 3 ลิงก์
    });
    $('galDate').addEventListener('change', function () { $('galEndDate').min = $('galDate').value; if ($('galEndDate').value && $('galEndDate').value < $('galDate').value) $('galEndDate').value = ''; });
    async function openForm(a) {
      editId = a ? a.id : '';
      $('galModalTitle').innerHTML = '<i class="fa-solid fa-images" aria-hidden="true"></i> ' + (a ? 'แก้ไขอัลบั้มรูปภาพ' : 'เพิ่มอัลบั้มรูปภาพ');
      $('galError').hidden = true;
      var term = await currentAcademicTerm();
      deptOptions($('galDeptIn'), 'ไม่ระบุ', a ? a.department : (session.department || ''));
      yearOptions($('galYearIn'), a ? a.academicYear : term.year, false);
      $('galSemIn').value = a ? a.semester : term.semester;
      $('galTitle').value = a ? a.title : '';
      $('galDate').value = a ? a.eventDate : new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      $('galEndDate').value = a ? (a.endDate || '') : '';
      $('galEndDate').min = $('galDate').value;
      $('galSubjectIn').innerHTML = '<option value="">ไม่มี</option>' + subjectGroups.map(function (g) { return '<option value="' + escapeHtml(g) + '">' + escapeHtml(g) + '</option>'; }).join('');
      $('galSubjectIn').value = a ? (a.subjectGroup || '') : '';
      LK = []; lkSeq = 0; galDateTouched = !!a; $('galPasteBox').hidden = true;
      if (a && a.links && a.links.length) a.links.forEach(function (x) { var r = lkAdd(x.url, x.name, { kind: x.kind, count: x.count, pub: x.pub, image: x.kind === 'photos' ? x.cover : '' }); r.checked = x.url; });
      else if (a && a.url) { var r0 = lkAdd(a.url, ''); r0.checked = a.url; }
      if (!LK.length) lkAdd();
      lkPaintNow();
      $('galCredit').value = a ? (a.credit || '') : '';
      $('galCover').value = a ? a.coverUrl : '';
      $('galPublic').checked = a ? a.isPublic : false;
      // 1.82: เก็บรูปที่ไหน (เพิ่มใหม่เท่านั้น — แก้ไขแล้วเปลี่ยนไม่ได้) · ยังไม่ได้รัน SQL ชุดที่ยี่สิบสอง = แบบลิงก์อย่างเดียว
      $('galStore').hidden = !!a || !galInfo.managedReady;
      setStore(a ? (isManagedAlbum(a) ? 'managed' : 'link') : (galInfo.managedReady ? 'managed' : 'link'));
      showModalEl($('galModal'));
      setTimeout(function () { $('galTitle').focus(); }, 60);
    }
    $('galAddBtn').addEventListener('click', function () { openForm(null); });
    ['galCloseX', 'galCancel'].forEach(function (id) { $(id).addEventListener('click', function () { hideModalEl($('galModal')); if (albReturn) { var rid = albReturn; albReturn = ''; openAlbum(rid); } }); });
    $('galForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var p = { title: $('galTitle').value, eventDate: $('galDate').value, endDate: $('galEndDate').value, subjectGroup: $('galSubjectIn').value, department: $('galDeptIn').value, semester: $('galSemIn').value, academicYear: $('galYearIn').value, coverUrl: $('galCover').value.trim(), isPublic: $('galPublic').checked, credit: $('galCredit').value.trim() };
      var lks = LK.filter(function (x) { return x.url; }); p.links = lks.map(function (x) { return { url: x.url, name: (x.name || '').trim() }; }); p.url = lks.length ? lks[0].url : '';
      var badLk = lks.filter(function (x) { return !lkKind(x.url); })[0];
      var managed = galStoreMode === 'managed';
      if (managed) { p.storage = 'managed'; delete p.url; delete p.coverUrl; delete p.links; }
      var err = !p.title.trim() ? 'กรุณากรอกชื่อกิจกรรม' : !p.eventDate ? 'กรุณาเลือกวันที่จัดกิจกรรม' : (p.endDate && p.endDate < p.eventDate) ? 'วันที่สิ้นสุดต้องไม่อยู่ก่อนวันที่เริ่ม' : (!managed && !p.url) ? 'กรุณาใส่ลิงก์อัลบั้ม' : (!managed && badLk) ? 'ลิงก์ที่ ' + (LK.indexOf(badLk) + 1) + ' ไม่ใช่ลิงก์โฟลเดอร์ Google Drive หรือ Google Photos' : (!managed && lks.length > 20) ? 'ใส่ลิงก์ได้ไม่เกิน 20 ลิงก์' : '';
      if (err) { $('galError').textContent = err; $('galError').hidden = false; return; }
      if (editId) p.id = editId;
      var r = await withProgress(editId ? 'กำลังบันทึก' : (managed ? 'กำลังสร้างอัลบั้มและโฟลเดอร์ใน Google Drive' : 'กำลังเพิ่มอัลบั้ม'), function () { return apiCall(editId ? 'albumUpdate' : 'albumCreate', p); }, { successLabel: editId ? 'บันทึกแล้ว' : 'เพิ่มอัลบั้มแล้ว' });
      if (!r.ok) { $('galError').textContent = r.error.message; $('galError').hidden = false; return; }
      hideModalEl($('galModal'));
      if (managed) {
        if (r.data && r.data.warn) showToast(r.data.warn, true);
        await load();
        if (!editId && r.data && r.data.id) { var na = albums.filter(function (x) { return x.id === r.data.id; })[0]; if (na) { openAlbum(na.id); openUpload(na); } }
        else if (albReturn) { var rid = albReturn; albReturn = ''; openAlbum(rid); }
        return;
      }
      if (!p.coverUrl && /drive\.google\.com/.test(p.url)) showToast(r.data && r.data.coverFileId ? 'ดึงภาพปกจากโฟลเดอร์ให้แล้ว' : 'ดึงภาพปกจากโฟลเดอร์ไม่ได้ — แสดงเป็นไอคอน (ใส่ลิงก์รูปปกเองได้ที่ "แก้ไข")', !(r.data && r.data.coverFileId));
      await load();
      if (albReturn) { var rid2 = albReturn; albReturn = ''; openAlbum(rid2); }
    });
    // แชร์หน้าสาธารณะ
    function publicUrl() { return location.origin + location.pathname.replace(/[^\/]*$/, '') + 'photos.html'; }
    $('galShareBtn').addEventListener('click', function () {
      var u = publicUrl();
      $('galShareLink').textContent = u; $('galShareOpen').href = u;
      var box = $('galShareQr'); box.innerHTML = '';
      try { qrLogo(box, u, 160); } catch (e) { box.textContent = ''; }
      showModalEl($('galShareModal'));
    });
    // 2.45.7: ปรับแต่ง QR / โปสเตอร์ — คลังรวม หรืออัลบั้มเดียว (QrStudio)
    function galStudio(a) {
      var list = albums.slice().sort(function (x, y) { return String(y.eventDate || '').localeCompare(String(x.eventDate || '')); });
      var T = [{ key: 'all', label: 'คลังรูปภาพทั้งหมด', sub: 'หน้าสาธารณะ · อัลบั้มที่เปิดแสดง', icon: 'fa-images', color: '#0891b2', url: publicUrl(), tag: 'คลังรูปภาพกิจกรรม', meta: 'อัลบั้มที่เปิดแสดงในหน้าสาธารณะ', cap: 'สแกนดูรูปกิจกรรม' }];
      if (list.length) T.push({ key: 'alb', label: 'อัลบั้มเดียว', sub: 'สแกนแล้วเปิดอัลบั้มนั้นตรง ๆ', icon: 'fa-image', color: '#db2777', cap: 'สแกนดูรูปงานนี้', hint: 'สแกน QR ดูรูปกิจกรรม ไม่ต้องล็อกอิน',
        items: list.map(function (x) { return { label: x.title, url: cardLink(x), meta: [x.eventDate ? formatDateThai(x.eventDate) : '', x.isPublic ? 'แสดงในหน้าสาธารณะ' : 'เฉพาะคนมีลิงก์'].filter(Boolean).join(' · ') }; }) });
      var o = { title: 'คลังรูปภาพ', webIcon: 'icons/app-gallery-192.png', targets: T, start: a ? 'alb' : 'all', head: { title: 'คลังรูปภาพกิจกรรม', sub: '', emoji: '📸', color: '#0891b2', pat: 'wave', school: 'คลังรูปภาพ' } };
      if (a) { var i = list.indexOf(a); if (i > 0) { list.splice(i, 1); list.unshift(a); T[1].items.unshift(T[1].items.splice(i, 1)[0]); } }
      QrStudio.open(o);
    }
    $('galShareStudio').addEventListener('click', function () { hideModalEl($('galShareModal')); galStudio(null); });
    $('shStudio').addEventListener('click', function () { var a = sh.a; hideModalEl($('shModal')); galStudio(a); });
    ['galShareX', 'galShareClose'].forEach(function (id) { $(id).addEventListener('click', function () { hideModalEl($('galShareModal')); }); });
    $('galShareCopy').addEventListener('click', function () {
      navigator.clipboard.writeText(publicUrl()).then(function () { showToast('คัดลอกลิงก์แล้ว'); }, function () { showToast('คัดลอกไม่สำเร็จ', true); });
    });
    $('galRefreshBtn').addEventListener('click', async function () {
      var b = $('galRefreshBtn'); b.classList.add('spinning');
      try { await load(true); } finally { b.classList.remove('spinning'); }
    });
    window.__refreshPageData = function () { return load(true); };

    // =================================================================
    // 1.82: อัลบั้มแบบระบบสร้างโฟลเดอร์ · อัปรูปผ่านเว็บ · จัดการรูป · ถังขยะอัลบั้ม
    // =================================================================
    var galStoreMode = 'managed';
    function setStore(m) {
      galStoreMode = m === 'link' ? 'link' : 'managed';
      document.querySelectorAll('#galStore [data-store]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-store') === galStoreMode); });
      document.querySelectorAll('#galForm .gal-link-only').forEach(function (el) { el.hidden = galStoreMode !== 'link'; });
      document.querySelectorAll('#galForm .gal-managed-only').forEach(function (el) { el.hidden = galStoreMode !== 'managed'; });
      $('galSave').innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> ' + (editId ? 'บันทึก' : galStoreMode === 'managed' ? 'สร้างอัลบั้มแล้วอัปรูป' : 'บันทึก');
    }
    $('galStore').addEventListener('click', function (e) { var b = e.target.closest('[data-store]'); if (b) setStore(b.getAttribute('data-store')); });
    async function confirmDeleteAlbum(a) {
      if (!galInfo.managedReady) return askConfirm('ลบอัลบั้ม <b>' + escapeHtml(a.title) + '</b> ออกจากคลังรูปภาพ? (รูปใน Google Drive ไม่ถูกลบ)', 'ยืนยันการลบ');
      return askConfirm('ย้ายอัลบั้ม <b>' + escapeHtml(a.title) + '</b>' + (isManagedAlbum(a) && a.photoCount ? ' (' + a.photoCount + ' รูป)' : '') + ' ไปถังขยะ?<br>อัลบั้มจะหายจากคลังรูปภาพ' + (isManagedAlbum(a) ? ' และปิดลิงก์ใน Google Drive' : '') + ' ทันที · กู้คืนได้ภายใน ' + galInfo.trashDays + ' วัน' + (isManagedAlbum(a) ? '' : ' (โฟลเดอร์ของครูใน Google Drive ไม่ถูกลบ)'), 'ยืนยันการลบอัลบั้ม');
    }

    // ---------- แท็บ อัลบั้มทั้งหมด / ถังขยะ ----------
    function syncGalTabs() {
      var show = galInfo.managedReady && (galInfo.trashCount > 0 || galTab === 'trash');
      $('galTabs').hidden = !show;
      $('galTrashN').textContent = galInfo.trashCount;
      $('galTrashN').hidden = !galInfo.trashCount;
    }
    function setGalTab(t) {
      galTab = t === 'trash' ? 'trash' : 'all';
      document.querySelectorAll('#galTabs [data-gtab]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-gtab') === galTab); });
      $('galMainView').hidden = galTab === 'trash';
      $('galTrashView').hidden = galTab !== 'trash';
      syncGalTabs();
      if (galTab === 'trash') loadTrash();
    }
    $('galTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-gtab]'); if (b) { setGalTab(b.getAttribute('data-gtab')); try { history.replaceState(null, '', galTab === 'trash' ? '#trash' : location.pathname + location.search); } catch (er) { /* ข้าม */ } } });
    var trashItems = [], trashCanPurge = false;
    async function loadTrash() {
      var root = $('galTrashRoot');
      root.innerHTML = '<div class="loading">กำลังโหลด</div>';
      try {
        var r = await apiCall('albumTrashList', {});
        trashItems = r.items || []; trashCanPurge = !!r.canPurge;
        galInfo.trashCount = trashItems.length; syncGalTabs();
        $('galTrashHint').innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i> อัลบั้มในถังขยะ ระบบลบถาวรเมื่อครบ ' + (r.trashDays || 7) + ' วัน (รูปย้ายไปถังขยะ Google Drive ต่ออีก 30 วัน)' + (trashCanPurge ? '' : ' · แสดงเฉพาะอัลบั้มที่คุณกู้คืนได้');
      } catch (e) { root.innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; return; }
      if (!trashItems.length) { root.innerHTML = '<div class="card"><div class="empty-state">ถังขยะว่าง</div></div>'; return; }
      root.innerHTML = '<div class="card trash-list">' + trashItems.map(function (a) {
        var left = a.daysLeft <= 1 ? 'พรุ่งนี้' : 'เหลือ ' + a.daysLeft + ' วัน';
        var kind = isManagedAlbum(a) ? '<span class="tr-tag in">ระบบสร้างโฟลเดอร์ · ปิดลิงก์แล้ว</span>' : '<span class="tr-tag link">ลิงก์โฟลเดอร์ของครู</span>';
        return '<div class="tr-item" data-tr="' + escapeHtml(a.id) + '"><span class="tr-ic" style="--ac:' + albumColor(a) + '"><i class="fa-solid fa-images" aria-hidden="true"></i></span>' +
          '<div class="tr-main"><div class="tr-title">' + escapeHtml(a.title) + ' ' + kind + '</div>' +
          '<div class="tr-meta">' + (isManagedAlbum(a) ? a.photoCount + ' รูป · ' : '') + 'ลบโดย ' + escapeHtml(a.deletedByName || '-') + ' · ' + escapeHtml(formatDateTimeThai(a.deletedAt)) + (isManagedAlbum(a) ? '' : ' · ลบแค่รายการในเว็บ ไม่แตะโฟลเดอร์ของครู') + '</div></div>' +
          '<span class="tr-left ' + (a.daysLeft <= 1 ? 'urgent' : '') + '">' + left + '</span>' +
          '<span class="tr-acts"><button type="button" class="btn btn-success btn-sm" data-tr-restore><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> กู้คืน</button>' +
          (trashCanPurge ? '<button type="button" class="btn btn-danger btn-sm" data-tr-purge><i class="fa-solid fa-trash" aria-hidden="true"></i> ลบถาวร</button>' : '') + '</span></div>';
      }).join('') + '</div>';
    }
    $('galTrashRoot').addEventListener('click', async function (e) {
      var it = e.target.closest('[data-tr]'); if (!it) return;
      var a = trashItems.filter(function (x) { return x.id === it.getAttribute('data-tr'); })[0]; if (!a) return;
      if (e.target.closest('[data-tr-restore]')) {
        if (!(await askConfirm('กู้คืนอัลบั้ม <b>' + escapeHtml(a.title) + '</b>?' + (isManagedAlbum(a) ? ' (ลิงก์ใน Google Drive กลับมาเปิดได้)' : ''), 'ยืนยันการกู้คืน'))) return;
        var r = await withProgress('กำลังกู้คืน', function () { return apiCall('albumRestore', { id: a.id }); }, { successLabel: 'กู้คืนอัลบั้มแล้ว' });
        if (r.ok) { if (r.data && r.data.warn) showToast(r.data.warn, true); await load(); loadTrash(); }
        return;
      }
      if (e.target.closest('[data-tr-purge]')) {
        if (!(await askConfirm('ลบอัลบั้ม <b>' + escapeHtml(a.title) + '</b> ถาวรทันที? กู้คืนในเว็บไม่ได้อีก' + (isManagedAlbum(a) ? ' (โฟลเดอร์และรูปเข้าถังขยะ Google Drive 30 วัน)' : ''), 'ยืนยันการลบถาวร'))) return;
        var r2 = await withProgress('กำลังลบถาวร', function () { return apiCall('albumPurge', { id: a.id }); }, { successLabel: 'ลบถาวรแล้ว' });
        if (r2.ok) loadTrash();
      }
    });

    // ---------- หน้าอัลบั้ม (ป็อปอัป) ----------
    var albPage = { id: '', data: null }, albReturn = '';
    async function openAlbum(id) {
      albPage.id = id; if (albPage.lastId !== id) { albPage.li = 0; albPage.lastId = id; }
      var la = albums.filter(function (x) { return x.id === id; })[0];
      if (la && !isManagedAlbum(la)) { albPage.data = { album: la, photos: [], link: true }; renderAlbumPage(); if ($('albModal').hidden) showModalEl($('albModal')); return; } // 1.84: อัลบั้มแบบลิงก์ — ไม่ต้องเรียก API
      $('albBody').innerHTML = '<div class="loading">กำลังโหลด</div>';
      if ($('albModal').hidden) showModalEl($('albModal'));
      try { albPage.data = await apiCall('albumPhotos', { id: id }); }
      catch (e) { $('albBody').innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; return; }
      renderAlbumPage();
    }
    // 1.84: หน้าอัลบั้มแนวตั้ง — ข้อมูล → รูปปก 16:9 → ปุ่มหลักเต็มความกว้าง → ปุ่มรองกว้างเท่ากัน (มือถือ 2×2) · ใช้กับทั้งสองแบบ
    // ---------- 2.48.5: อัลบั้มแบบลิงก์ — ดูรูปในเว็บ (หลายลิงก์ = แถบหมวด) ----------
    function lvLinks(a) { return a.links && a.links.length ? a.links : [{ url: a.url, kind: /photos/.test(a.url || '') ? 'photos' : 'drive', name: '', count: a.photoCount, cover: '' }]; }
    function driveThumb(id, w) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 400); }
    function lvHead(a) {
      var L = lvLinks(a), cur = albPage.li || 0;
      var chips = L.length > 1 ? '<div class="alb-lv-chips" role="tablist">' + L.map(function (x, i) {
        var cv = x.kind === 'drive' && x.cover ? driveThumb(x.cover, 240) : (x.cover || '');
        return '<button type="button" role="tab" class="alb-lv-chip' + (i === cur ? ' on' : '') + '" data-lv="' + i + '"><span class="th"' + (cv ? '' : ' data-ic="1"') + '>' + (cv ? '<img src="' + escapeHtml(cv) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />' : '<i class="fa-solid ' + (x.kind === 'photos' ? 'fa-images' : 'fa-folder') + '"></i>') + '</span><span class="t"><span class="nm">' + escapeHtml(x.name || ('หมวดที่ ' + (i + 1))) + '</span><small>' + (x.kind === 'photos' ? 'Google Photos' : x.count >= 0 ? x.count + ' รูป' : 'Google Drive') + '</small></span></button>';
      }).join('') + '</div>' : '';
      return chips + '<div class="alb-lv" id="albLv"></div>';
    }
    async function lvShow(a, i) {
      var L = lvLinks(a), x = L[i] || L[0], box = $('albLv'); if (!box) return;
      albPage.li = L.indexOf(x);
      $('albBody').querySelectorAll('[data-lv]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-lv') === albPage.li); });
      var head = function (n) { return '<div class="alb-lv-h"><b>' + escapeHtml(x.name || (L.length > 1 ? 'หมวดที่ ' + (albPage.li + 1) : 'รูปทั้งหมด')) + '</b>' + (n != null ? '<span>' + n + '</span>' : '') + '<span class="sp"></span>' +
        (x.kind === 'drive' && a.canEdit ? '<button type="button" class="btn btn-ghost btn-sm" data-lv-fresh title="นับรูปใหม่ (ครูอัปเพิ่มใน Drive)"><i class="fa-solid fa-rotate"></i> อัปเดตจาก Drive</button>' : '') +
        '<a class="btn btn-secondary btn-sm" href="' + escapeHtml(x.url) + '" target="_blank" rel="noopener"><i class="fa-solid ' + (x.kind === 'photos' ? 'fa-images' : 'fa-folder-open') + '"></i> เปิดใน ' + (x.kind === 'photos' ? 'Google Photos' : 'Drive') + '</a></div>'; };
      if (x.kind === 'photos') {
        var cv = (a.coverUrl && a.coverExt) ? a.coverExt : (x.cover || a.coverExt || ''); // ปกที่ใส่เองมาก่อน
        box.innerHTML = (L.length > 1 ? head(null) : '') + '<a class="alb-pg2-cover' + (cv ? '' : ' no-cover') + '" style="--ac:' + albumColor(a) + '" href="' + escapeHtml(x.url) + '" target="_blank" rel="noopener">' + (cv ? '<img src="' + escapeHtml(cv) + '" alt="" referrerpolicy="no-referrer" />' : '<i class="fa-solid fa-images"></i>') + '</a>' +
          '<a class="btn btn-primary alb-pg2-drive" href="' + escapeHtml(x.url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-images"></i> ดูรูปทั้งหมดใน Google Photos</a><div class="hint alb-pg-hint"><i class="fa-solid fa-circle-info"></i> อัลบั้ม Google Photos ของหน่วยงานอื่น — เปิดดูใน Google Photos (ไม่ต้องล็อกอิน)</div>';
        return;
      }
      albPage.lc = albPage.lc || {}; var ck = a.id + ':' + albPage.li, d = albPage.lc[ck];
      if (!d) {
        box.innerHTML = head(null) + '<div class="loading">กำลังโหลดรูป</div>';
        try { d = await apiCall('albumLinkPhotos', { id: a.id, i: albPage.li }); albPage.lc[ck] = d; } catch (e) { d = { files: null, error: e.message }; }
        if (albPage.id !== a.id || albPage.li !== L.indexOf(x)) return;
      }
      if (!d.files) { box.innerHTML = head(null) + '<div class="alb-lv-empty"><i class="fa-solid fa-folder-open"></i><p>' + (d.error === 'relay' ? 'ยังดูรูปในเว็บไม่ได้ (ตัวช่วยใน Google Drive ยังไม่ได้อัปเดต)' : 'เปิดโฟลเดอร์นี้ไม่ได้ — อาจถูกลบ หรือยังไม่ได้แชร์') + '</p><a class="btn btn-primary btn-sm" href="' + escapeHtml(x.url) + '" target="_blank" rel="noopener">เปิดใน Google Drive</a></div>'; return; }
      var F = d.files, nImg = F.filter(function (f) { return !f[1]; }).length, nVid = F.length - nImg;
      if (x.count !== nImg) { x.count = nImg; var ch = $('albBody').querySelector('[data-lv="' + albPage.li + '"] small'); if (ch) ch.textContent = nImg + ' รูป'; }
      albPage.lf = F; albPage.ls = Math.min(F.length, 60);
      var tiles = function () { return F.slice(0, albPage.ls).map(function (f, k) { return '<button type="button" class="alb-th' + (f[1] ? ' vid' : '') + '" data-lv-i="' + k + '"><img src="' + driveThumb(f[0], 400) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />' + (f[1] ? '<i class="fa-solid fa-play"></i>' : '') + '</button>'; }).join(''); };
      box.innerHTML = head(nImg + ' รูป' + (nVid ? ' · ' + nVid + ' วิดีโอ' : '')) + (F.length ? '<div class="alb-grid-th">' + tiles() + '</div>' + (F.length > albPage.ls ? '<div class="list-more"><button type="button" class="btn btn-secondary btn-sm" data-lv-more>แสดงเพิ่ม (' + (F.length - albPage.ls) + ')</button></div>' : '') : '<div class="alb-lv-empty"><i class="fa-solid fa-image"></i><p>ยังไม่มีรูปในโฟลเดอร์นี้</p></div>');
      box.querySelectorAll('.alb-th img').forEach(function (im) { im.addEventListener('error', function () { im.parentNode.classList.add('err'); im.remove(); }, { once: true }); });
    }
    function lvLightbox(k) {
      var F = albPage.lf || [], x = lvLinks(albPage.data.album)[albPage.li || 0]; if (!F.length) return;
      var lb = document.createElement('div'); lb.className = 'alb-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', 'ดูรูป');
      document.body.appendChild(lb);
      var paint = function () {
        var f = F[k], view = 'https://drive.google.com/file/d/' + encodeURIComponent(f[0]) + '/view';
        lb.innerHTML = '<button type="button" class="alb-lb-x" data-lb="x" aria-label="ปิด"><i class="fa-solid fa-xmark"></i></button><div class="alb-lb-top"><span>' + (k + 1) + ' / ' + F.length + '</span><a href="' + view + '" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> ' + (f[1] ? 'เล่นวิดีโอใน Drive' : 'เปิดไฟล์ต้นฉบับ') + '</a></div>' +
          '<div class="alb-lb-im">' + (f[1] ? '<a href="' + view + '" target="_blank" rel="noopener" class="alb-lb-vid"><img src="' + driveThumb(f[0], 1600) + '" alt="" referrerpolicy="no-referrer" /><i class="fa-solid fa-circle-play"></i></a>' : '<img src="' + driveThumb(f[0], 2000) + '" alt="" referrerpolicy="no-referrer" />') + '</div>' +
          (k > 0 ? '<button type="button" class="alb-lb-nav p" data-lb="p" aria-label="รูปก่อนหน้า"><i class="fa-solid fa-chevron-left"></i></button>' : '') + (k < F.length - 1 ? '<button type="button" class="alb-lb-nav n" data-lb="n" aria-label="รูปถัดไป"><i class="fa-solid fa-chevron-right"></i></button>' : '');
        if (k + 1 < F.length) { var pre = new Image(); pre.referrerPolicy = 'no-referrer'; pre.src = driveThumb(F[k + 1][0], 2000); }
      };
      var close = function () { document.removeEventListener('keydown', key); lb.remove(); };
      var go = function (dlt) { var n = k + dlt; if (n < 0 || n >= F.length) return; k = n; paint(); };
      var key = function (e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); };
      document.addEventListener('keydown', key);
      lb.addEventListener('click', function (e) { var b = e.target.closest('[data-lb]'); if (b) { var t = b.getAttribute('data-lb'); if (t === 'x') close(); else go(t === 'p' ? -1 : 1); return; } if (e.target === lb || e.target.classList.contains('alb-lb-im')) close(); });
      var sx = null; lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); });
      paint(); void x;
    }
    $('albBody').addEventListener('click', async function (e) {
      if (!albPage.data || isManagedAlbum(albPage.data.album)) return;
      var a = albPage.data.album, b;
      if ((b = e.target.closest('[data-lv]'))) { lvShow(a, +b.getAttribute('data-lv')); return; }
      if ((b = e.target.closest('[data-lv-i]'))) { lvLightbox(+b.getAttribute('data-lv-i')); return; }
      if (e.target.closest('[data-lv-more]')) { albPage.ls = Math.min((albPage.lf || []).length, (albPage.ls || 60) + 120); var g = $('albBody').querySelector('.alb-grid-th'), F = albPage.lf; g.innerHTML = F.slice(0, albPage.ls).map(function (f, k) { return '<button type="button" class="alb-th' + (f[1] ? ' vid' : '') + '" data-lv-i="' + k + '"><img src="' + driveThumb(f[0], 400) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />' + (f[1] ? '<i class="fa-solid fa-play"></i>' : '') + '</button>'; }).join(''); var mb = e.target.closest('.list-more'); if (F.length <= albPage.ls) mb.remove(); else mb.querySelector('button').textContent = 'แสดงเพิ่ม (' + (F.length - albPage.ls) + ')'; return; }
      if ((b = e.target.closest('[data-lv-fresh]'))) {
        b.disabled = true; b.querySelector('i').classList.add('fa-spin');
        try { var d = await apiCall('albumLinkPhotos', { id: a.id, i: albPage.li || 0, fresh: 1 }); albPage.lc[a.id + ':' + (albPage.li || 0)] = d; showToast('อัปเดตแล้ว'); load(true); } catch (x) { showToast(x.message, true); }
        lvShow(a, albPage.li || 0); return;
      }
    });
    function renderAlbumPage() {
      var a = albPage.data.album, managed = isManagedAlbum(a), cover = albumCoverUrl(a, 1280) || '';
      if (managed) { var listA = albums.filter(function (x) { return x.id === a.id; })[0]; if (listA) Object.assign(listA, a); }
      var isPhotos = !managed && /photos/.test(a.url || '');
      var acts = [];
      if (managed) { if (a.canUpload !== false) acts.push(['upload', 'fa-cloud-arrow-up', 'อัปรูป']); acts.push(['manage', 'fa-list-check', 'จัดการรูป']); }
      if (a.canEdit) acts.push(['edit', 'fa-pen', 'แก้ไข']);
      acts.push(['share', 'fa-share-nodes', 'แชร์']); // 1.84.2: ข้อความ / ลิงก์ + QR / ฝังในเว็บ
      $('albBody').innerHTML = '<div class="alb-pg2">' +
        '<h3>' + escapeHtml(a.title) + '</h3>' +
        '<div class="alb-pg-meta"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> ' + escapeHtml(albumDateLabel(a)) + ' · ' + escapeHtml(albumSemLabel(a)) + ' ปีการศึกษา ' + escapeHtml(a.academicYear) + '</div>' +
        '<div class="alb-pg-meta">' + (a.department ? '<span class="tr-tag in">' + escapeHtml(groupLabel(a.department)) + '</span>' : '') + (a.subjectGroup ? '<span class="tr-tag sub">' + escapeHtml(sgShort(a.subjectGroup)) + '</span>' : '') +
          '<span class="tr-tag ' + (a.isPublic ? 'pub' : 'link') + '"><i class="fa-solid ' + albumPubIcon(a) + '" aria-hidden="true"></i> ' + (a.isPublic ? 'แสดงในหน้าสาธารณะ' : 'เฉพาะในระบบ') + '</span>' +
          (managed ? '' : '<span class="tr-tag link"><i class="fa-solid fa-link" aria-hidden="true"></i> ' + (lvLinks(a).every(function (x) { return x.kind === 'photos'; }) ? 'อัลบั้ม Google Photos' : lvLinks(a).length > 1 ? 'ลิงก์ ' + lvLinks(a).length + ' หมวด' : 'ลิงก์โฟลเดอร์ของครู') + '</span>') + '</div>' +
        (a.credit ? '<div class="alb-pg-meta"><i class="fa-solid fa-camera" aria-hidden="true"></i> ภาพโดย ' + escapeHtml(a.credit) + '</div>' : '') +
        '<div class="alb-pg-meta"><i class="fa-solid fa-user-pen" aria-hidden="true"></i> สร้างโดย ' + escapeHtml(a.createdByName || '-') + (managed ? ' · อัปโดย ' + (a.uploaderCount || 0) + ' คน · ' + escapeHtml(formatBytes(a.totalBytes || 0)) : '') + '</div>' +
        (managed ? '' + 
        '<a class="alb-pg2-cover' + (cover ? '' : ' no-cover') + '" style="--ac:' + albumColor(a) + '" href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener" aria-label="ดูรูปทั้งหมด">' + (cover ? '<img src="' + cover + '" alt="" referrerpolicy="no-referrer" />' : '<i class="fa-solid fa-images" aria-hidden="true"></i>') +
          (a.photoCount > 0 || a.videoCount > 0 ? '<span class="alb-pg-n">' + albumCountTxt(a) + '</span>' : '') + '</a>' +
        '<a class="btn btn-primary alb-pg2-drive" href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener"><i class="fa-solid ' + (isPhotos ? 'fa-images' : 'fa-folder-open') + '" aria-hidden="true"></i> ดูรูปทั้งหมดใน ' + (isPhotos ? 'Google Photos' : 'Google Drive') + '</a>' : lvHead(a)) +
        (managed && a.canEdit ? '<label class="alb-sw"><input type="checkbox" data-ap-sw' + (a.allowUpload !== false ? ' checked' : '') + ' /><span class="alb-sw-t"></span><b>เปิดให้ครูอัปรูปเพิ่ม</b><small>ปิดแล้วครูทั่วไปดูได้อย่างเดียว · ผู้สร้างและผู้ดูแลยังอัปได้</small></label>' : '') + // 2.01.0
        (managed && a.canUpload === false ? '<div class="hint"><i class="fa-solid fa-lock" aria-hidden="true"></i> อัลบั้มนี้ปิดรับรูปจากครูแล้ว</div>' : '') +
        (acts.length ? '<div class="alb-pg2-acts n' + acts.length + '">' + acts.map(function (x) { return '<button type="button" data-ap="' + x[0] + '"><i class="fa-solid ' + x[1] + '" aria-hidden="true"></i><span>' + x[2] + '</span></button>'; }).join('') + '</div>' : '') +
        '<div class="hint alb-pg-hint"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ' + (managed ? 'เปิดดูใน Google Drive ได้ทุกคนที่มีลิงก์ · ไม่ต้องล็อกอิน Google' : 'โฟลเดอร์นี้เป็นของครูผู้สร้าง — เพิ่ม/ลบรูปใน Google Drive โดยตรง · เปิดดูได้ตามสิทธิ์ที่ครูตั้งไว้ในโฟลเดอร์') + '</div>' +
        '</div>';
      if (!managed) lvShow(a, albPage.li || 0);
      var img = $('albBody').querySelector('.alb-pg2-cover img');
      if (img) img.addEventListener('error', function () { var c = img.parentNode; c.classList.add('no-cover'); img.remove(); c.insertAdjacentHTML('afterbegin', '<i class="fa-solid fa-images" aria-hidden="true"></i>'); });
      if (managed && !cover && a.coverFileId) loadManagedCovers(document, [a], false).then(function () { if (ALBUM_COVERS[a.id] && albPage.id === a.id && !$('albModal').hidden) renderAlbumPage(); });
    }
    $('albBody').addEventListener('change', async function (e) { // 2.01.0: เปิด/ปิดการอัปของครู
      var sw = e.target.closest('[data-ap-sw]'); if (!sw || !albPage.data) return;
      var a = albPage.data.album, on = sw.checked;
      try { await apiCall('albumUploadSwitch', { id: a.id, allow: on }); a.allowUpload = on; var la = albums.filter(function (x) { return x.id === a.id; })[0]; if (la) la.allowUpload = on; showToast(on ? 'เปิดให้ครูอัปรูปเพิ่มแล้ว' : 'ปิดการอัปของครูแล้ว'); }
      catch (x) { sw.checked = !on; showToast(x.message, true); }
    });
    // 2.01.0: Super Admin เลือกผู้ดูแลคลังรูปภาพ (แก้ไข / ลบ / เพิ่มรูป ได้ทุกอัลบั้ม)
    $('galMgrBtn').addEventListener('click', async function () {
      var d; try { d = await apiCall('galleryMgrGet', {}); } catch (x) { showToast(x.message, true); return; }
      var sel = {}; (d.managers || []).forEach(function (id) { sel[id] = 1; });
      var m = document.createElement('div'); m.className = 'modal-backdrop'; m.innerHTML = '<div class="modal-box modal-box-wide"><button type="button" class="modal-close-x" data-gm-x aria-label="ปิด">✕</button><h3><i class="fa-solid fa-user-shield"></i> ผู้ดูแลคลังรูปภาพ</h3><p class="hint">ผู้ดูแลแก้ไข ลบ เพิ่มรูป และเปิด/ปิดการอัปของครูได้ทุกอัลบั้ม · ครูทุกคนยังดูอัลบั้มได้ตามปกติ</p><input type="search" class="gm-q" placeholder="ค้นหาชื่อบุคลากร" /><div class="gm-list"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-gm-x>ยกเลิก</button><button type="button" class="btn btn-success" data-gm-save><i class="fa-solid fa-check"></i> บันทึก</button></div></div>';
      document.body.appendChild(m); showModalEl(m);
      var list = m.querySelector('.gm-list'), q = m.querySelector('.gm-q');
      function draw() { var t = q.value.trim(); list.innerHTML = d.people.filter(function (u) { return !t || u.name.indexOf(t) !== -1; }).map(function (u) { return '<label class="gm-it' + (sel[u.id] ? ' on' : '') + '"><input type="checkbox" data-gm="' + escapeHtml(u.id) + '"' + (sel[u.id] ? ' checked' : '') + ' /><b>' + escapeHtml(u.name) + '</b><small>' + escapeHtml(u.department ? groupLabel(u.department) : '') + '</small></label>'; }).join('') || '<div class="hint">ไม่พบรายชื่อ</div>'; }
      draw(); q.addEventListener('input', draw);
      list.addEventListener('change', function (e) { var c = e.target.closest('[data-gm]'); if (!c) return; if (c.checked) sel[c.getAttribute('data-gm')] = 1; else delete sel[c.getAttribute('data-gm')]; c.closest('.gm-it').classList.toggle('on', c.checked); });
      m.addEventListener('click', async function (e) {
        if (e.target.closest('[data-gm-x]')) { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); return; }
        if (e.target.closest('[data-gm-save]')) { try { await apiCall('galleryMgrSave', { managers: Object.keys(sel) }); showToast('บันทึกผู้ดูแลคลังรูปภาพแล้ว'); hideModalEl(m); setTimeout(function () { m.remove(); }, 300); load(true); } catch (x) { showToast(x.message, true); } }
      });
    });
    $('albBody').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ap]'); if (!b || !albPage.data) return;
      var a = albPage.data.album, k = b.getAttribute('data-ap');
      if (k === 'upload') openUpload(a);
      else if (k === 'manage') openManage();
      else if (k === 'edit') { albReturn = a.id; hideModalEl($('albModal')); openForm(albums.filter(function (x) { return x.id === a.id; })[0] || a); } // 1.84: หน้าแก้ไขต้องอยู่บนสุด
      else if (k === 'share') openShare(albums.filter(function (x) { return x.id === a.id; })[0] || a);
    });
    function closeAlbum() { hideModalEl($('albModal')); albPage.id = ''; if (/^#album=/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ข้าม */ } } }
    $('albCloseX').addEventListener('click', closeAlbum);

    // ---------- 1.84.2: แชร์อัลบั้ม ----------
    var sh = { a: null, tab: 'link', style: 'grid' };
    function cardLink(a) { return API_URL.replace(/\/+$/, '') + '/a/' + encodeURIComponent(a.id); }
    function embedSrc(a, st) { return location.href.replace(/[#?].*$/, '').replace(/[^\/]*$/, '') + 'embed.html#a=' + encodeURIComponent(a.id) + (st === 'card' ? '&s=card' : ''); }
    function embedCode(a, st) {
      var card = st === 'card';
      return '<iframe src="' + embedSrc(a, st) + '" width="' + (card ? '340' : '100%') + '" height="' + (card ? '330' : '390') + '" style="border:0;max-width:' + (card ? '100%' : '760px') + '" loading="lazy" title="' + String(a.title).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }) + '"></iframe>';
    }
    function openShare(a) {
      sh.a = a; sh.tab = a.isPublic ? 'link' : 'text'; sh.style = isManagedAlbum(a) ? 'grid' : 'card';
      sh.text = null; renderShare(); showModalEl($('shModal'));
    }
    function copyRow(id, val, label) { return '<div class="sh-row"><label for="' + id + '">' + label + '</label><div class="sh-copy"><input type="text" id="' + id + '" value="' + escapeHtml(val) + '" readonly /><button type="button" class="btn btn-success btn-sm" data-sh-copy="' + id + '"><i class="fa-solid fa-copy" aria-hidden="true"></i> คัดลอก</button></div></div>'; }
    function pubGate(a) {
      return '<div class="sh-gate"><i class="fa-solid fa-lock" aria-hidden="true"></i><div><b>อัลบั้มนี้แสดงเฉพาะในระบบ</b><span>ลิงก์การ์ดรูปปกและการฝังในเว็บใช้ได้เฉพาะอัลบั้มที่ "แสดงในหน้าสาธารณะ"</span>' +
        (a.canEdit ? '<button type="button" class="btn btn-success btn-sm" id="shMakePub"><i class="fa-solid fa-globe" aria-hidden="true"></i> เปิดแสดงในหน้าสาธารณะ</button>' : '<span>— ให้ผู้สร้างอัลบั้ม เจ้าหน้าที่ หรือผู้ดูแลระบบเปิดก่อน</span>') + '</div></div>';
    }
    function renderShare() {
      var a = sh.a; if (!a) return;
      Array.prototype.forEach.call($('shTabs').children, function (b) { var on = b.getAttribute('data-sh') === sh.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      var h = '';
      if (sh.tab === 'text') {
        if (sh.text == null || sh.textFor !== a.id) { sh.text = albumShareText(a); sh.textFor = a.id; } // 1.87.2: แก้ข้อความก่อนคัดลอกได้ (ครั้งนี้เท่านั้น ไม่บันทึก)
        h = '<textarea class="sh-text" id="shText" rows="6" aria-label="ข้อความแชร์ — แก้ได้ก่อนคัดลอก">' + escapeHtml(sh.text) + '</textarea>' +
          '<div class="sh-edit-hint"><i class="fa-solid fa-pen" aria-hidden="true"></i> แก้ข้อความได้ก่อนคัดลอก (ใช้ครั้งนี้เท่านั้น)' + (sh.text !== albumShareText(a) ? ' · <button type="button" class="linklike" id="shTextReset">ใช้ข้อความเดิม</button>' : '') + '</div>' +
          '<div class="sh-acts"><button type="button" class="btn btn-success" data-sh-copy="shText"><i class="fa-solid fa-copy" aria-hidden="true"></i> คัดลอกข้อความ</button>' + (navigator.share ? '<button type="button" class="btn btn-secondary" id="shNative"><i class="fa-solid fa-share-from-square" aria-hidden="true"></i> ส่งต่อ…</button>' : '') + '</div>';
      } else if (sh.tab === 'link') {
        if (a.isPublic) {
          var cl = cardLink(a);
          h = copyRow('shCard', cl, '<i class="fa-solid fa-image" aria-hidden="true"></i> ลิงก์การ์ดรูปปก <em>แนะนำสำหรับ Facebook / LINE — ขึ้นรูปปก ชื่อ และจำนวนรูป</em>') +
            '<div class="sh-soc"><a class="sh-fb" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(cl) + '" target="_blank" rel="noopener"><b>f</b> แชร์ Facebook</a><a class="sh-line" href="https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(cl) + '" target="_blank" rel="noopener"><i class="fa-solid fa-comment" aria-hidden="true"></i> แชร์ LINE</a></div>';
        } else h = pubGate(a);
        h += copyRow('shDrive', a.url, '<i class="fa-solid fa-folder-open" aria-hidden="true"></i> ลิงก์ ' + (/photos/.test(a.url || '') ? 'Google Photos' : 'Google Drive') + ' <em>เปิดโฟลเดอร์ตรง · การ์ดบน Facebook ไม่มีรูปอัลบั้ม</em>');
        if (a.isPublic) h += '<div class="sh-qr"><div id="shQr"></div><span>QR Code ของลิงก์การ์ด — สแกนแล้วเปิดรูปทั้งหมด<br><button type="button" class="linklike" id="shQrSave"><i class="fa-solid fa-download" aria-hidden="true"></i> บันทึกรูป QR</button></span></div>';
      } else {
        if (!a.isPublic) h = pubGate(a);
        else {
          var managed = isManagedAlbum(a);
          if (!managed) sh.style = 'card';
          h = '<div class="sh-style" id="shStyle"><button type="button" data-st="grid"' + (managed ? '' : ' disabled title="อัลบั้มแบบลิงก์โฟลเดอร์ของครู ระบบไม่มีรายการรูป — ใช้แบบการ์ด"') + ' class="' + (sh.style === 'grid' ? 'on' : '') + '"><span class="sh-mini g"><i></i><i></i><i></i><i></i><i></i></span>แบบตารางรูป</button><button type="button" data-st="card" class="' + (sh.style === 'card' ? 'on' : '') + '"><span class="sh-mini c"><i></i></span>แบบการ์ด (รูปปก)</button></div>' +
            '<textarea class="sh-code" id="shCode" readonly rows="5">' + escapeHtml(embedCode(a, sh.style)) + '</textarea>' +
            '<div class="sh-acts sh-acts-sp"><span class="hint">วางในเว็บโรงเรียน, Google Sites (แทรก → ฝัง → ฝังโค้ด), WordPress (บล็อก HTML) · Facebook ฝังไม่ได้ ใช้แท็บ "ลิงก์ + QR"</span><button type="button" class="btn btn-success" data-sh-copy="shCode"><i class="fa-solid fa-copy" aria-hidden="true"></i> คัดลอกโค้ด</button></div>' +
            '<div class="sh-prev-l">ตัวอย่าง</div><div class="sh-prev"><iframe src="' + escapeHtml(embedSrc(a, sh.style)) + '" title="ตัวอย่างอัลบั้มที่ฝัง" loading="lazy" style="border:0;width:' + (sh.style === 'card' ? '340px;max-width:100%' : '100%') + ';height:' + (sh.style === 'card' ? 330 : 390) + 'px"></iframe></div>';
        }
      }
      $('shBody').innerHTML = h;
      var qr = $('shQr');
      if (qr) { try { qrLogo(qr, cardLink(a), 132); } catch (e) { qr.textContent = ''; } }
    }
    $('shTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-sh]'); if (!b) return; sh.tab = b.getAttribute('data-sh'); renderShare(); });
    $('shBody').addEventListener('click', async function (e) {
      var c = e.target.closest('[data-sh-copy]');
      if (c) {
        var el = $(c.getAttribute('data-sh-copy')), v = el.value;
        try { await navigator.clipboard.writeText(v); } catch (er) { el.select(); try { document.execCommand('copy'); } catch (er2) { showToast('คัดลอกไม่สำเร็จ', true); return; } }
        showToast(c.getAttribute('data-sh-copy') === 'shCode' ? 'คัดลอกโค้ดแล้ว — นำไปวางในเว็บได้เลย' : 'คัดลอกแล้ว');
        return;
      }
      var st = e.target.closest('[data-st]');
      if (st && !st.disabled) { sh.style = st.getAttribute('data-st'); renderShare(); return; }
      if (e.target.closest('#shTextReset')) { sh.text = albumShareText(sh.a); renderShare(); return; }
      if (e.target.closest('#shNative')) { try { await navigator.share({ text: ($('shText') && $('shText').value) || albumShareText(sh.a) }); } catch (er) { /* ยกเลิก */ } return; }
      if (e.target.closest('#shQrSave')) {
        var cv = document.querySelector('#shQr canvas'), im = document.querySelector('#shQr img');
        var src = cv ? cv.toDataURL('image/png') : im ? im.src : '';
        if (src) { var dl = document.createElement('a'); dl.href = src; dl.download = 'QR-' + String(sh.a.title).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.png'; document.body.appendChild(dl); dl.click(); dl.remove(); }
        return;
      }
      if (e.target.closest('#shMakePub')) {
        var a = sh.a;
        var r = await withProgress('กำลังเปิดแสดงในหน้าสาธารณะ', function () { return apiCall('albumUpdate', { id: a.id, onlyPublic: true, isPublic: true }); }, { successLabel: 'เปิดแสดงในหน้าสาธารณะแล้ว' });
        if (!r.ok) return;
        a.isPublic = true;
        albums.forEach(function (x) { if (x.id === a.id) x.isPublic = true; });
        if (albPage.data && albPage.data.album && albPage.data.album.id === a.id) { albPage.data.album.isPublic = true; if (!$('albModal').hidden) renderAlbumPage(); }
        render(); renderShare();
      }
    });
    $('shModal').addEventListener('input', function (e) { if (e.target.id === 'shText') sh.text = e.target.value; }); // 1.87.2
    ['shCloseX', 'shClose'].forEach(function (id) { $(id).addEventListener('click', function () { hideModalEl($('shModal')); }); });
    // ---------- อัปรูป ----------
    var UP_CONC = 3, UP_BATCH = 10, RELAY_MAX = 25 * 1024 * 1024;
    var up = null; // { album, items[], paused, mode('auto'|'direct'), directBroken, reason, done[], running }
    var VID_EXT = /\.(mp4|m4v|mov|webm|avi|mkv|3gp|mts|wmv)$/i; // 2.02.4: วิดีโอ
    function isVid(f) { return /^video\//.test(f.type || '') || VID_EXT.test(f.name || ''); }
    function mimeOf(f) {
      if (f.type && /^(image|video)\//.test(f.type)) return f.type;
      var ext = (/\.(\w+)$/.exec(f.name || '') || [0, ''])[1].toLowerCase();
      return { heic: 'image/heic', heif: 'image/heif', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', avi: 'video/x-msvideo', mkv: 'video/x-matroska', '3gp': 'video/3gpp', mts: 'video/mp2t', wmv: 'video/x-ms-wmv' }[ext] || 'image/jpeg';
    }
    function setUpAccept() { // 2.02.4: เปิดวิดีโอ = เลือกวิดีโอได้ด้วย
      var v = galInfo.videoOn !== false;
      $('upInput').setAttribute('accept', 'image/*,.heic,.heif' + (v ? ',video/*,.mp4,.m4v,.mov,.webm,.avi,.mkv,.3gp,.mts,.wmv' : ''));
      $('upDropTxt').innerHTML = v ? '<b>เลือกรูปหรือวิดีโอ</b> หรือ ลากไฟล์มาวางที่นี่' : '<b>เลือกรูป</b> หรือ ลากรูปมาวางที่นี่';
      $('upDropHint').textContent = v ? 'รูปภาพ (JPG, PNG, HEIC) และวิดีโอ (MP4, MOV) · ไฟล์ต้นฉบับเต็มขนาด · เลือกได้ครั้งละหลายไฟล์' : 'รูปภาพทุกชนิด (JPG, PNG, HEIC) · ไฟล์ต้นฉบับเต็มขนาด · เลือกได้ครั้งละหลายรูป';
    }
    function openUpload(a) {
      if (up && up.running && up.album.id !== a.id) { showToast('กำลังอัปรูปเข้าอัลบั้ม "' + up.album.title + '" อยู่ — รอให้เสร็จก่อน', true); showModalEl($('upModal')); return; }
      if (!up || !up.running) up = { album: a, items: [], paused: false, mode: galInfo.uploadMode, reason: '', done: [], running: false, sent: 0 };
      $('upTitle').innerHTML = '<i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> อัปรูปเข้า "' + escapeHtml(a.title) + '"'; setUpAccept();
      renderUpload();
      showModalEl($('upModal'));
    }
    function addFiles(list) {
      if (!up) return;
      var vOn = galInfo.videoOn !== false, nv = 0;
      var imgs = Array.from(list || []).filter(function (f) { if (isVid(f)) { if (vOn) return true; nv++; return false; } return /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name); });
      if (nv) showToast('ผู้ดูแลระบบปิดการอัปวิดีโอไว้ — ข้ามวิดีโอ ' + nv + ' ไฟล์', true);
      if (!imgs.length) { if (!nv) showToast(vOn ? 'ไม่พบไฟล์รูปภาพหรือวิดีโอ' : 'ไม่พบไฟล์รูปภาพ', true); return; }
      if (up.running) { // กำลังอัปอยู่ = ต่อคิวทันที (แบบเดิม)
        imgs.forEach(function (f) { up.items.push({ file: f, name: f.name, size: f.size, mime: mimeOf(f), state: 'wait', pct: 0, mode: '', err: '' }); });
        renderUpload(); startUpload(); return;
      }
      // 1.84.2: ยังไม่อัป — พักไว้ให้ตรวจ แล้วกด "เริ่มอัป" · ตัดไฟล์ที่ชื่อและขนาดซ้ำ (ในที่เลือก / ที่อัปแล้วในอัลบั้ม)
      var have = {};
      var addKey = function (n, z) { have[String(n).toLowerCase() + '|' + z] = 1; };
      (up.stage || []).forEach(function (x) { addKey(x.name, x.size); });
      up.items.forEach(function (x) { if (x.state === 'done') addKey(x.name, x.size); });
      if (albPage.data && albPage.data.album && albPage.data.album.id === up.album.id) (albPage.data.photos || []).forEach(function (x) { addKey(x.name, x.size); });
      var dup = 0;
      up.stage = up.stage || [];
      imgs.forEach(function (f) {
        var k = String(f.name).toLowerCase() + '|' + f.size;
        if (have[k]) { dup++; return; }
        have[k] = 1;
        var prev = /^image\/(jpeg|png|webp|gif)$/.test(f.type) ? URL.createObjectURL(f) : '';
        up.stage.push({ file: f, name: f.name, size: f.size, mime: mimeOf(f), prev: prev });
      });
      up.stageDup = (up.stageDup || 0) + dup;
      renderUpload();
    }
    function clearStage() { if (!up || !up.stage) return; up.stage.forEach(function (x) { if (x.prev) URL.revokeObjectURL(x.prev); }); up.stage = []; up.stageDup = 0; }
    function startStaged() {
      if (!up || !up.stage || !up.stage.length) return;
      up.stage.forEach(function (x) { if (x.prev) URL.revokeObjectURL(x.prev); up.items.push({ file: x.file, name: x.name, size: x.size, mime: x.mime, state: 'wait', pct: 0, mode: '', err: '' }); });
      up.stage = []; up.stageDup = 0;
      renderUpload(); startUpload();
    }
    $('upStart').addEventListener('click', startStaged);
    $('upStageClear').addEventListener('click', function () { clearStage(); renderUpload(); });
    $('upStageList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-st-rm]'); if (!b || !up || !up.stage) return;
      var i = +b.getAttribute('data-st-rm'), x = up.stage[i];
      if (x) { if (x.prev) URL.revokeObjectURL(x.prev); up.stage.splice(i, 1); renderUpload(); }
    });
    $('upInput').addEventListener('change', function () { addFiles($('upInput').files); $('upInput').value = ''; });
    var drop = $('upDrop');
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { addFiles(e.dataTransfer && e.dataTransfer.files); });
    var upRenderTimer = 0;
    function renderUploadSoon() { if (!upRenderTimer) upRenderTimer = setTimeout(function () { upRenderTimer = 0; renderUpload(); }, 200); }
    function renderStage() {
      var st = (up && up.stage) || [], on = st.length > 0 && !up.running;
      $('upStage').hidden = !on;
      $('upStart').hidden = !on;
      $('upClose').textContent = on ? 'ยกเลิก' : 'ปิด';
      $('upDrop').classList.toggle('compact', on);
      $('upDropTxt').innerHTML = on ? '<b>เพิ่มรูปอีก</b> หรือ ลากมาวางเพิ่ม' : '<b>เลือกรูป</b> หรือ ลากรูปมาวางที่นี่';
      if (!on) { $('upStageList').innerHTML = ''; return; }
      var tot = st.reduce(function (s, x) { return s + x.size; }, 0);
      $('upStageN').textContent = st.length + ' รูป';
      $('upStageBytes').textContent = formatBytes(tot);
      $('upStartTxt').textContent = 'เริ่มอัป ' + st.length + ' รูป';
      var LIM = 120;
      $('upStageList').innerHTML = st.slice(0, LIM).map(function (x, i) {
        return '<div class="up-st-it">' + (x.prev ? '<img src="' + x.prev + '" alt="" loading="lazy" />' : '<span class="up-st-ic"><i class="fa-solid ' + (/^video\//.test(x.mime) ? 'fa-film' : 'fa-image') + '" aria-hidden="true"></i></span>') +
          '<div class="up-nm"><b>' + escapeHtml(x.name) + '</b><span class="muted">' + escapeHtml(formatBytes(x.size)) + '</span></div>' +
          '<button type="button" class="up-st-rm" data-st-rm="' + i + '" aria-label="เอา ' + escapeHtml(x.name) + ' ออก" title="เอาออก"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>';
      }).join('') + (st.length > LIM ? '<div class="muted up-more">… และอีก ' + (st.length - LIM) + ' รูป</div>' : '');
      var mode = up.mode === 'relay' ? '<i class="fa-solid fa-route" aria-hidden="true"></i> จะส่งผ่าน relay' : '<i class="fa-solid fa-bolt" aria-hidden="true"></i> จะส่งตรงเข้า Google Drive';
      $('upStageNote').innerHTML = mode + (up.stageDup ? ' · ไฟล์ซ้ำ (ชื่อและขนาดเดียวกัน) ' + up.stageDup + ' รูป ตัดออกให้แล้ว' : '');
    }
    function renderUpload() {
      if (!up) return;
      renderStage();
      var its = up.items, n = its.length, nd = its.filter(function (x) { return x.state === 'done'; }).length, ne = its.filter(function (x) { return x.state === 'err'; }).length;
      var tot = its.reduce(function (s, x) { return s + x.size; }, 0), got = its.reduce(function (s, x) { return s + (x.state === 'done' ? x.size : x.size * x.pct / 100); }, 0);
      $('upTot').hidden = !n;
      $('upCount').innerHTML = escapeHtml('อัปแล้ว ' + nd + ' / ' + n + ' รูป' + (ne ? ' · ไม่สำเร็จ ' + ne : ''));
      $('upPct').textContent = (tot ? Math.floor(got / tot * 100) : 0) + '%'; // 1.85: % รวม
      var eta = '';
      if (up.running && up.t0 && got > 0) { var rate = got / ((Date.now() - up.t0) / 1000); var left = (tot - got) / rate; eta = left > 90 ? ' · เหลือประมาณ ' + Math.ceil(left / 60) + ' นาที' : left > 5 ? ' · เหลือไม่ถึง ' + Math.ceil(left / 60) + ' นาที' : ''; }
      $('upBytes').textContent = formatBytes(got) + ' / ' + formatBytes(tot) + eta;
      $('upBar').style.width = (tot ? Math.round(got / tot * 100) : 0) + '%';
      var relayN = its.filter(function (x) { return x.mode === 'relay'; }).length;
      var directN = its.filter(function (x) { return x.mode === 'direct'; }).length;
      $('upMode').className = 'up-mode ' + (relayN ? 'relay' : 'direct');
      $('upMode').innerHTML = relayN ? '<i class="fa-solid fa-route" aria-hidden="true"></i> ส่งผ่าน relay (สำรอง) ' + relayN + ' ไฟล์' + (directN ? ' · ส่งตรง ' + directN + ' ไฟล์' : '') : '<i class="fa-solid fa-bolt" aria-hidden="true"></i> ส่งตรงเข้า Google Drive';
      $('upMode').setAttribute('data-mode', relayN ? 'relay' : 'direct');
      $('upWhy').hidden = !(up.reason && relayN); $('upWhy').textContent = up.reason && relayN ? 'ส่งตรงไม่สำเร็จ จึงส่งผ่าน relay แทน: ' + up.reason : '';
      $('upPause').hidden = !up.running;
      $('upPause').innerHTML = up.paused ? '<i class="fa-solid fa-play" aria-hidden="true"></i> อัปต่อ' : '<i class="fa-solid fa-pause" aria-hidden="true"></i> หยุดชั่วคราว';
      $('upRetryAll').hidden = !(ne && !up.running);
      $('upWarn').hidden = !up.running;
      var show = its.slice().sort(function (x, y) { var o = { run: 0, err: 1, wait: 2, done: 3 }; return o[x.state] - o[y.state]; }).slice(0, 60);
      $('upList').innerHTML = show.map(function (x) {
        var idx = its.indexOf(x);
        var st = x.state === 'done' ? '<span class="ok"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> เสร็จ' + (x.mode === 'relay' ? ' <em class="relay-tag">relay</em>' : '') + '</span>'
          : x.state === 'err' ? '<span class="bad" title="' + escapeHtml(x.err) + '"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ไม่สำเร็จ</span> <button type="button" class="linklike" data-up-retry="' + idx + '">ลองใหม่</button>'
          : x.state === 'run' ? (x.retry ? 'ลองใหม่ (' + x.retry + ') ' : '') + x.pct + '%' : 'รอคิว';
        return '<div class="up-it ' + x.state + '"><i class="fa-solid fa-image" aria-hidden="true"></i><div class="up-nm"><div><b>' + escapeHtml(x.name) + '</b> <span class="muted">· ' + escapeHtml(formatBytes(x.size)) + '</span></div>' +
          (x.state === 'run' ? '<div class="up-bar sm"><span style="width:' + x.pct + '%"></span></div>' : '') + (x.state === 'err' ? '<div class="up-err">' + escapeHtml(x.err) + '</div>' : '') + '</div><span class="up-st">' + st + '</span></div>';
      }).join('') + (its.length > show.length ? '<div class="muted up-more">… และอีก ' + (its.length - show.length) + ' รูป</div>' : '');
    }
    $('upList').addEventListener('click', function (e) { var b = e.target.closest('[data-up-retry]'); if (!b || !up) return; var x = up.items[+b.getAttribute('data-up-retry')]; if (x) { x.state = 'wait'; x.err = ''; x.pct = 0; startUpload(); renderUpload(); } });
    $('upRetryAll').addEventListener('click', function () { if (!up) return; up.items.forEach(function (x) { if (x.state === 'err') { x.state = 'wait'; x.err = ''; x.pct = 0; } }); startUpload(); renderUpload(); });
    $('upPause').addEventListener('click', function () { if (!up) return; up.paused = !up.paused; renderUpload(); });
    function closeUpload() {
      if (up && !up.running && up.stage && up.stage.length) { clearStage(); renderUpload(); } // 1.84.2: ปิดก่อนกดเริ่ม = ยกเลิก
      if (up && up.running) { showToast('ยังอัปไม่เสร็จ — หน้าต่างนี้ปิดได้ แต่อย่าออกจากหน้านี้', false); }
      hideModalEl($('upModal'));
    }
    ['upCloseX', 'upClose'].forEach(function (id) { $(id).addEventListener('click', closeUpload); });
    window.addEventListener('beforeunload', function (e) { if (up && up.running) { e.preventDefault(); e.returnValue = ''; } });
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    // PUT ไฟล์ (หรือส่วนที่เหลือ) ไปที่ช่องอัปโหลดของ Google — คืน JSON ของไฟล์ · status 308 = ยังไม่ครบ
    function xhrPut(url, body, contentRange, onProg) {
      return new Promise(function (resolve, reject) {
        var x = new XMLHttpRequest();
        x.open('PUT', url);
        if (contentRange) x.setRequestHeader('Content-Range', contentRange);
        if (onProg) x.upload.onprogress = function (ev) { if (ev.lengthComputable) onProg(ev.loaded); };
        x.onload = function () {
          if (x.status === 200 || x.status === 201) { try { resolve({ done: JSON.parse(x.responseText) }); } catch (e) { reject(new Error('Google ตอบกลับไม่ถูกต้อง')); } }
          else if (x.status === 308) { var rg = x.getResponseHeader('Range'); resolve({ got: rg ? Number(rg.split('-')[1]) + 1 : 0 }); }
          else reject(Object.assign(new Error('Google ตอบกลับ HTTP ' + x.status), { http: x.status }));
        };
        x.onerror = function () { reject(Object.assign(new Error('เชื่อมต่อ Google ไม่สำเร็จ (เครือข่ายหรือ CORS)'), { net: true })); };
        x.send(body);
      });
    }
    async function uploadDirect(it) {
      var size = it.size, got = 0, tries = 0;
      while (true) {
        try {
          var r = await xhrPut(it.session, got ? it.file.slice(got) : it.file, got ? 'bytes ' + got + '-' + (size - 1) + '/' + size : '', function (l) { it.pct = Math.min(99, Math.round((got + l) / Math.max(1, size) * 100)); it.sentBytes = got + l; renderUploadSoon(); });
          if (r.done) return { fileId: r.done.id, name: r.done.name || it.name, size: Number(r.done.size) || size };
          got = r.got;
        } catch (e) {
          // ยังไม่ได้ส่งอะไรสักไบต์ + ครั้งแรก = ส่งตรงไม่ได้ (ให้ผู้เรียกตัดสินใจสลับวิธีสำรอง) · ส่งไปแล้วบางส่วน = ถามความคืบหน้าแล้วส่งต่อ
          if (++tries > 4 || (e.http && e.http >= 400 && e.http < 500 && e.http !== 408 && e.http !== 429)) throw e;
          if (!it.sentBytes && tries === 1 && e.net) throw e;
          await sleep(1000 * tries);
          try { var q = await xhrPut(it.session, null, 'bytes */' + size); if (q.done) return { fileId: q.done.id, name: q.done.name || it.name, size: Number(q.done.size) || size }; got = q.got; } catch (e2) { /* ลองส่งใหม่ทั้งไฟล์ */ got = 0; }
        }
      }
    }
    async function uploadRelay(it) {
      if (it.size > RELAY_MAX) throw new Error('ไฟล์ใหญ่เกิน 25 MB — ส่งผ่าน relay ไม่ได้ (ต้องส่งตรงเข้า Google Drive)');
      var t = await apiCall('albumUploadFallback', { id: up.album.id, count: 1 });
      it.pct = 30; renderUploadSoon();
      var res = await fetch(t.relayUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ uploadToken: t.tokens[0], base64: await fileToBase64(it.file), filename: it.name, mimeType: it.mime }) });
      var j = await res.json();
      if (!j.ok) throw new Error(j.error || 'relay ทำงานผิดพลาด');
      return { fileId: j.data.fileId, name: it.name, size: it.size };
    }
    // ขอช่องอัปโหลดล่วงหน้าทีละ UP_BATCH ไฟล์ (relay สร้างพร้อมกันในครั้งเดียว)
    async function ensureSessions(cur) {
      var need = up.items.filter(function (x) { return (x === cur || x.state === 'wait') && !x.session && !x.sessionErr && !x.sessPending; }).slice(0, UP_BATCH);
      if (cur && need.indexOf(cur) === -1 && !cur.session && !cur.sessionErr && !cur.sessPending) need.unshift(cur);
      need.forEach(function (x) { x.sessPending = true; });
      if (!need.length) return;
      var r;
      try {
        // 1.83: relay ตอบช้า/ล้มชั่วคราว (เช่น ครั้งแรกที่ถูกเรียก) = ลองใหม่อีก 2 ครั้ง
        for (var att = 0; ; att++) {
          try { r = await apiCall('albumUploadBegin', { id: up.album.id, origin: location.origin, files: need.map(function (x) { return { name: x.name, size: x.size, mime: x.mime }; }) }); break; }
          catch (e) { if (att >= 2) throw e; await sleep(1500 * (att + 1)); }
        }
      }
      finally { need.forEach(function (x) { x.sessPending = false; }); }
      need.forEach(function (x, i) { var s0 = (r.sessions || [])[i] || {}; if (s0.url) x.session = s0.url; else x.sessionErr = s0.error || 'ขอช่องอัปโหลดไม่สำเร็จ'; });
    }
    async function flushDone(force) {
      if (!up.done.length || (!force && up.done.length < 10)) return;
      var batch = up.done.splice(0, up.done.length);
      try {
        var r = await apiCall('albumUploadDone', { id: up.album.id, items: batch, fallbackReason: up.reason });
        var a = albums.filter(function (x) { return x.id === up.album.id; })[0];
        if (a) { a.photoCount = r.photoCount; if (r.videoCount != null) a.videoCount = r.videoCount; a.totalBytes = r.totalBytes; if (r.coverFileId && r.coverFileId !== a.coverFileId) { a.coverFileId = r.coverFileId; delete ALBUM_COVERS[a.id]; } }
      } catch (e) { up.done = batch.concat(up.done); if (force) showToast('บันทึกรายการรูปไม่สำเร็จ: ' + e.message, true); }
    }
    var sessLock = null;
    async function worker() {
      while (true) {
        while (up.paused) await sleep(400);
        var it = up.items.filter(function (x) { return x.state === 'wait'; })[0];
        if (!it) return;
        it.state = 'run'; it.pct = 0; it.sentBytes = 0; renderUploadSoon();
        try {
          // 1.83: ส่งตรงไม่สำเร็จ = ขอช่องอัปโหลดใหม่แล้วลองอีก 2 ครั้ง · ยังไม่ได้ (โหมดอัตโนมัติ) = ไฟล์นี้ไฟล์เดียวส่งผ่าน relay
          // ไฟล์ถัดไปกลับมาลองส่งตรงก่อนเสมอ (ไม่ค้างโหมดสำรองทั้งรอบ)
          var res = null, lastErr = null;
          for (var att = 0; att < 3 && !res; att++) {
            if (att > 0) { await sleep(1500 * att); it.session = ''; it.sessionErr = ''; it.sentBytes = 0; it.pct = 0; it.retry = att; renderUploadSoon(); }
            if (!it.session && !it.sessionErr) {
              if (sessLock) { try { await sessLock; } catch (e) { /* ขอใหม่ด้านล่าง */ } }
              if (!it.session && !it.sessionErr) { sessLock = ensureSessions(it).finally(function () { sessLock = null; }); try { await sessLock; } catch (e2) { it.sessionErr = e2.message; } }
              if (!it.session && !it.sessionErr) it.sessionErr = 'ขอช่องอัปโหลดไม่สำเร็จ';
            }
            try {
              if (it.sessionErr) throw new Error(it.sessionErr);
              res = await uploadDirect(it); res.mode = 'direct';
            } catch (e) { lastErr = e; if (it.sentBytes) break; } // ส่งไปบางส่วนแล้วหลุด (ลองต่อในตัวแล้ว) — ไม่ลองซ้ำ
          }
          if (!res) {
            var why = (lastErr && lastErr.message) || 'ไม่ทราบสาเหตุ';
            if (it.sentBytes) throw new Error('ส่งตรงไม่สำเร็จกลางทาง: ' + why + ' (กด "ลองใหม่")');
            if (up.mode === 'direct') throw new Error('ส่งตรงไม่สำเร็จ (ลอง 3 ครั้ง): ' + why + ' (ตั้งค่าเป็น "ส่งตรงเท่านั้น")');
            up.reason = why; it.session = '';
            res = await uploadRelay(it); res.mode = 'relay';
          }
          it.state = 'done'; it.pct = 100; it.mode = res.mode;
          up.done.push({ fileId: res.fileId, name: res.name, size: res.size, mime: it.mime, mode: res.mode });
          it.file = null; // ปล่อยหน่วยความจำ
          await flushDone(false);
        } catch (e) { it.state = 'err'; it.err = e.message || String(e); it.session = ''; it.sessionErr = ''; }
        renderUploadSoon();
      }
    }
    async function startUpload() {
      if (!up || up.running) return;
      up.running = true; up.t0 = Date.now(); renderUpload();
      try { await Promise.all(Array.from({ length: UP_CONC }, worker)); }
      finally {
        await flushDone(true);
        up.running = false; renderUpload();
        var nd = up.items.filter(function (x) { return x.state === 'done'; }).length, ne = up.items.filter(function (x) { return x.state === 'err'; }).length;
        showToast(ne ? 'อัปสำเร็จ ' + nd + ' รูป · ไม่สำเร็จ ' + ne + ' รูป (กด "ลองใหม่")' : 'อัปสำเร็จ ' + nd + ' รูป', !!ne);
        render();
        if (albPage.id === up.album.id && !$('albModal').hidden) openAlbum(up.album.id);
        if (up.items.some(function (x) { return x.state === 'wait'; })) startUpload();
      }
    }

    // ---------- จัดการรูป ----------
    var mg = { who: '', sel: {} };
    async function openManage() {
      if (!albPage.data) return;
      mg = { who: '', sel: {} };
      $('mgTitle').innerHTML = '<i class="fa-solid fa-list-check" aria-hidden="true"></i> จัดการรูป — ' + escapeHtml(albPage.data.album.title);
      $('mgSearch').value = '';
      try { albPage.data = await apiCall('albumPhotos', { id: albPage.id }); } catch (e) { showToast(e.message, true); return; }
      renderManage();
      showModalEl($('mgModal'));
    }
    var mgShown = 100;
    function renderManage() {
      var ps = albPage.data.photos, q = $('mgSearch').value.trim().toLowerCase();
      $('mgNAll').textContent = ps.length; $('mgNMine').textContent = albPage.data.mineCount || 0;
      document.querySelectorAll('#mgWho [data-who]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-who') === mg.who); });
      var list = ps.filter(function (p) { return (!mg.who || p.mine) && (!q || p.name.toLowerCase().indexOf(q) !== -1 || String(p.uploadedByName || '').toLowerCase().indexOf(q) !== -1); });
      var nSel = Object.keys(mg.sel).length;
      $('mgSel').hidden = !nSel; $('mgSelN').textContent = nSel;
      var canEditAlb = albPage.data.album.canEdit;
      $('mgList').innerHTML = list.length ? list.slice(0, mgShown).map(function (p) {
        return '<div class="mg-it' + (p.canDelete ? '' : ' ro') + '" data-ph="' + escapeHtml(p.id) + '">' +
          '<input type="checkbox" ' + (p.canDelete ? '' : 'disabled ') + (mg.sel[p.id] ? 'checked ' : '') + 'aria-label="เลือก ' + escapeHtml(p.name) + '" />' +
          '<i class="fa-solid ' + (/^video\//.test(p.mime) ? 'fa-film' : 'fa-image') + '" aria-hidden="true"></i><div class="mg-nm"><div><b>' + escapeHtml(p.name) + '</b> <span class="muted">· ' + escapeHtml(formatBytes(p.size)) + '</span>' + (p.isCover ? ' <span class="tr-tag pub">ปก</span>' : '') + (p.mode === 'relay' ? ' <em class="relay-tag">relay</em>' : '') + '</div>' +
          '<div class="muted mg-by">' + escapeHtml(p.uploadedByName || '-') + ' · ' + escapeHtml(formatDateTimeThai(p.createdAt)) + '</div></div>' +
          '<span class="mg-acts">' + (canEditAlb && !p.isCover && !/^video\//.test(p.mime) ? '<button type="button" class="linklike" data-mg-cover>ตั้งเป็นปก</button>' : '') +
          '<a class="linklike" href="https://drive.google.com/file/d/' + encodeURIComponent(p.fileId) + '/view" target="_blank" rel="noopener">ดู</a></span></div>';
      }).join('') + (list.length > mgShown ? '<div class="list-more"><button type="button" class="btn btn-secondary btn-sm" data-mg-more>แสดงเพิ่ม (อีก ' + (list.length - mgShown) + ' รูป)</button></div>' : '')
        : '<div class="empty-state">' + (ps.length ? 'ไม่พบรูปตามที่ค้นหา' : 'ยังไม่มีรูปที่อัปผ่านเว็บ') + '</div>';
    }
    $('mgSearch').addEventListener('input', debounce(function () { mgShown = 100; renderManage(); }, 200));
    $('mgWho').addEventListener('click', function (e) { var b = e.target.closest('[data-who]'); if (b) { mg.who = b.getAttribute('data-who'); mgShown = 100; renderManage(); } });
    $('mgList').addEventListener('click', async function (e) {
      if (e.target.closest('[data-mg-more]')) { mgShown += 100; renderManage(); return; }
      var row = e.target.closest('[data-ph]'); if (!row) return;
      var id = row.getAttribute('data-ph');
      if (e.target.closest('[data-mg-cover]')) {
        var r = await withProgress('กำลังตั้งรูปปก', function () { return apiCall('albumSetCover', { id: albPage.id, photoId: id }); }, { successLabel: 'ตั้งเป็นรูปปกแล้ว' });
        if (r.ok) { delete ALBUM_COVERS[albPage.id]; var a = albums.filter(function (x) { return x.id === albPage.id; })[0]; if (a) a.coverFileId = r.data.coverFileId; albPage.data = await apiCall('albumPhotos', { id: albPage.id }); renderManage(); renderAlbumPage(); render(); }
        return;
      }
      var cb = e.target.closest('input[type=checkbox]');
      if (cb) { if (cb.checked) mg.sel[id] = 1; else delete mg.sel[id]; renderManage(); }
    });
    $('mgSelClear').addEventListener('click', function () { mg.sel = {}; renderManage(); });
    $('mgDel').addEventListener('click', async function () {
      var ids = Object.keys(mg.sel); if (!ids.length) return;
      if (!(await askConfirm('ลบรูป ' + ids.length + ' รูปที่เลือก? รูปเข้าถังขยะ Google Drive ของผู้ดูแลระบบ (กู้คืนได้ 30 วัน)', 'ยืนยันการลบรูป'))) return;
      var r = await withProgress('กำลังลบรูป', function () { return apiCall('albumPhotosDelete', { id: albPage.id, photoIds: ids }); }, { successLabel: 'ลบรูปแล้ว' });
      if (!r.ok) return;
      mg.sel = {};
      var a = albums.filter(function (x) { return x.id === albPage.id; })[0];
      if (a) { a.photoCount = r.data.photoCount; if (r.data.videoCount != null) a.videoCount = r.data.videoCount; a.totalBytes = r.data.totalBytes; if (r.data.coverFileId !== a.coverFileId) { a.coverFileId = r.data.coverFileId; delete ALBUM_COVERS[a.id]; } }
      albPage.data = await apiCall('albumPhotos', { id: albPage.id });
      renderManage(); renderAlbumPage(); render();
    });
    ['mgCloseX', 'mgClose'].forEach(function (id) { $(id).addEventListener('click', function () { hideModalEl($('mgModal')); }); });

    // ลิงก์ตรง: #trash = แท็บถังขยะ (จากกระดิ่ง) · #album=<id> = เปิดหน้าอัลบั้ม
    function handleHash() {
      var h = location.hash || '';
      if (h === '#trash') setGalTab('trash');
      var m = /^#album=([\w-]+)/.exec(h);
      if (m) openAlbum(m[1]);
    }
    window.addEventListener('hashchange', handleHash);
    window.__onHashTab = handleHash;

    if (session) {
      mountChrome('gallery');
      if (session && session.role === 'intern') { var gab = document.getElementById('galAddBtn'); if (gab) gab.remove(); } // 2.02.0: นักศึกษาฝึกสอนดู/อัปรูปในอัลบั้มที่เปิดให้อัปได้ (สร้างอัลบั้มไม่ได้)
      (async function () {
        // 1.77: เตรียมตัวกรองพลาดตรงไหนก็ต้องโหลดรายการเสมอ (1.76 ค้าง "กำลังโหลด" เมื่อปิดภาคฤดูร้อน — api.js ลบตัวเลือกไปก่อนแล้ว)
        try {
          settingsCache = await getSiteSettings();
          if (settingsCache && settingsCache.summerEnabled === false) ['galSem', 'galSemIn'].forEach(function (id) { var o = $(id).querySelector('[value="summer"]'); if (o) o.remove(); });
          // 1.79: ค่าเริ่มต้นตัวกรอง = ปีการศึกษาปัจจุบัน + ทุกภาคเรียน (เหมือนคลังคำสั่ง/คลังเกียรติบัตร)
          curTerm = await currentAcademicTerm();
          yearOptions($('galYear'), curTerm.year, true);
          $('galYear').value = curTerm.year;
        } catch (e) { /* ใช้ค่าเริ่มต้นของตัวกรอง */ }
        await load(true);
        handleHash(); // 1.82
      })();
    }
  
