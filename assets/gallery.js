// gallery.js (ตั้งแต่ 1.76) — การ์ดอัลบั้มของคลังรูปภาพ ใช้ร่วมกันระหว่าง gallery.html (ในระบบ) และ photos.html (หน้าสาธารณะ)
// ต้องโหลดหลัง api.js (ใช้ escapeHtml, formatDateThai, groupLabel, deptThemeColor, showToast)
var GALLERY_PAGE = 40;
function albumSemLabel(a) { return a.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + a.semester; }
// 1.78: วันที่จัดกิจกรรม "เริ่ม – ถึง" (ถึงวันที่ว่าง = วันเดียว) เช่น 8–10 ต.ค. 2569 · 28 ก.ย. – 2 ต.ค. 2569
function albumDateLabel(a) {
  var f1 = formatDateThai(a.eventDate);
  if (!a.endDate || a.endDate === a.eventDate) return f1;
  var f2 = formatDateThai(a.endDate), p1 = f1.split(' '), p2 = f2.split(' ');
  if (p1.length === 3 && p2.length === 3) {
    if (p1[1] === p2[1] && p1[2] === p2[2]) return p1[0] + '–' + f2;
    if (p1[2] === p2[2]) return p1[0] + ' ' + p1[1] + ' – ' + f2;
  }
  return f1 + ' – ' + f2;
}
// 1.82: อัลบั้มแบบระบบสร้างโฟลเดอร์ (managed) — ปกเก็บในระบบ โหลดทีหลังด้วย loadManagedCovers() (ขึ้นทุกเครื่อง ไม่ต้องล็อกอิน Google)
var ALBUM_COVERS = {}, ALBUM_INDEX = {};
function isManagedAlbum(a) { return a && a.storage === 'managed'; }
function albumCoverUrl(a, w) {
  if (isManagedAlbum(a)) return ALBUM_COVERS[a.id] || '';
  return a.coverFileId ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(a.coverFileId) + '&sz=w' + (w || 640) : (a.coverExt || ''); // 2.48.5: ปกจาก Google Photos
}
function albumPubLabel(a) { return a.isPublic ? 'สาธารณะ' : 'เฉพาะในระบบ'; } // 1.84: ทั้งสองแบบ = แสดง/ไม่แสดงในหน้าสาธารณะ
function albumPubIcon(a) { return a.isPublic ? 'fa-globe' : 'fa-lock'; }
// โหลดปกของอัลบั้ม managed ที่ยังไม่มีในหน่วยความจำ (ครั้งละไม่เกิน 60) แล้วใส่ในการ์ดที่แสดงอยู่
async function loadManagedCovers(root, list, isPublic) {
  var need = list.filter(function (a) { return isManagedAlbum(a) && a.coverFileId && !ALBUM_COVERS[a.id]; }).map(function (a) { return a.id; }).slice(0, 60);
  if (!need.length) return;
  try {
    var r = await apiCall(isPublic ? 'publicAlbumCovers' : 'albumCovers', { ids: need });
    Object.keys(r.covers || {}).forEach(function (id) { ALBUM_COVERS[id] = r.covers[id]; });
  } catch (e) { return; }
  need.forEach(function (id) {
    var url = ALBUM_COVERS[id]; if (!url) return;
    root.querySelectorAll('[data-alb="' + id + '"] .alb-cover').forEach(function (c) {
      if (c.querySelector('img')) return;
      c.classList.remove('no-cover');
      var img = document.createElement('img'); img.className = 'alb-img'; img.alt = ''; img.src = url;
      c.insertBefore(img, c.firstChild);
    });
  });
}
// 2.02.4: จำนวนรูป + วิดีโอ บนการ์ด/หน้าอัลบั้ม
function albumCountTxt(a) {
  var h = a.photoCount > 0 ? '<span><i class="fa-solid fa-images" aria-hidden="true"></i> ' + a.photoCount + ' รูป</span>' : '';
  if (a.videoCount > 0) h += '<span><i class="fa-solid fa-play" aria-hidden="true"></i> ' + a.videoCount + ' วิดีโอ</span>';
  return h;
}
function albumColor(a) { return (a.department && deptThemeColor(a.department)) || 'var(--primary)'; }
function albumCardHtml(a, opts) {
  opts = opts || {};
  var cover = albumCoverUrl(a);
  // 1.82: อัลบั้ม managed ในระบบ = กดแล้วเปิดหน้าอัลบั้ม (ป็อปอัป) · หน้าสาธารณะ/แบบลิงก์ = เปิด Google Drive
  // 1.84: ในระบบ = เปิดหน้าอัลบั้มทั้งสองแบบ · หน้าสาธารณะ = เปิด Google Drive / Google Photos
  var multi = !opts.inSystem && a.links && a.links.length > 1; // 2.48.5: หน้าสาธารณะ — อัลบั้มหลายลิงก์ = เลือกหมวดก่อน
  if (multi) ALBUM_INDEX[a.id] = a;
  var openAttr = opts.inSystem ? ' href="#album=' + escapeHtml(a.id) + '" data-alb-view' : multi ? ' href="#" data-alb-multi="' + escapeHtml(a.id) + '"' : ' href="' + escapeHtml(a.url) + '" target="_blank" rel="noopener"';
  var coverHtml = cover
    ? '<img class="alb-img" src="' + cover + '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
    : '';
  return '<article class="alb-card" data-alb="' + escapeHtml(a.id) + '" style="--ac:' + albumColor(a) + '">' +
    '<a class="alb-cover' + (cover ? '' : ' no-cover') + '"' + openAttr + ' aria-label="เปิดอัลบั้ม ' + escapeHtml(a.title) + '">' +
      coverHtml + '<span class="alb-icon"><i class="fa-solid fa-images" aria-hidden="true"></i></span>' +
      '<span class="alb-date">' + escapeHtml(albumDateLabel(a)) + '</span>' +
      (a.photoCount > 0 || a.videoCount > 0 ? '<span class="alb-count">' + albumCountTxt(a) + '</span>' : '') +
    '</a>' +
    '<div class="alb-body"><div class="alb-title">' + escapeHtml(a.title) + '</div>' +
      '<div class="alb-meta">' + escapeHtml(albumSemLabel(a)) + ' ปีการศึกษา ' + escapeHtml(a.academicYear) +
        (a.department ? ' · <span class="alb-dept">' + escapeHtml(groupLabel(a.department)) + '</span>' : '') + '</div>' +
      (a.subjectGroup ? '<div class="alb-subj"><i class="fa-solid fa-book" aria-hidden="true"></i> ' + escapeHtml(typeof sgLabel === 'function' ? sgLabel(a.subjectGroup) : 'กลุ่มสาระการเรียนรู้' + a.subjectGroup) + '</div>' : '') +
      (opts.showOwner && a.createdByName ? '<div class="alb-owner"><i class="fa-solid fa-user" aria-hidden="true"></i> ' + escapeHtml(a.createdByName) + '</div>' : '') +
      '<div class="alb-foot">' +
        (opts.inSystem ? (a.canEdit
          ? '<button type="button" class="alb-pub ' + (a.isPublic ? 'on' : '') + '" data-alb-pub title="กดเพื่อเปลี่ยน"><i class="fa-solid ' + albumPubIcon(a) + '" aria-hidden="true"></i> ' + albumPubLabel(a) + '</button>'
          : '<span class="alb-pub ' + (a.isPublic ? 'on' : '') + '"><i class="fa-solid ' + albumPubIcon(a) + '" aria-hidden="true"></i> ' + albumPubLabel(a) + '</span>') : '') +
        '<span class="alb-acts">' +
          (opts.inSystem && a.canEdit ? '<button type="button" class="icon-btn" data-alb-edit title="แก้ไข" aria-label="แก้ไข ' + escapeHtml(a.title) + '"><i class="fa-solid fa-pen"></i></button>' +
            '<button type="button" class="icon-btn del" data-alb-del title="ลบ" aria-label="ลบ ' + escapeHtml(a.title) + '"><i class="fa-solid fa-trash"></i></button>' : '') +
          // 1.78: คัดลอกข้อความไปส่งในกลุ่มได้เฉพาะเจ้าของอัลบั้ม (ในระบบ)
          (opts.inSystem && a.mine ? '<button type="button" class="icon-btn" data-alb-copy title="คัดลอกข้อความไปส่งในกลุ่ม" aria-label="คัดลอกข้อความ ' + escapeHtml(a.title) + '"><i class="fa-solid fa-copy"></i></button>' : '') +
          (opts.inSystem && isManagedAlbum(a) ? '<button type="button" class="icon-btn" data-alb-upload title="อัปรูป" aria-label="อัปรูปเข้า ' + escapeHtml(a.title) + '"><i class="fa-solid fa-cloud-arrow-up"></i></button>' : '') +
          '<a class="alb-open"' + openAttr + ' title="เปิดอัลบั้ม" aria-label="เปิดอัลบั้ม ' + escapeHtml(a.title) + '"><i class="fa-solid ' + (opts.inSystem ? 'fa-images' : 'fa-up-right-from-square') + '" aria-hidden="true"></i></a>' +
        '</span></div></div></article>';
}
// รูปปกโหลดไม่ได้ (เช่น เจ้าของเลิกแชร์) = ใช้ไอคอน
function wireAlbumCovers(root) {
  root.querySelectorAll('img.alb-img:not([data-w])').forEach(function (img) {
    img.setAttribute('data-w', '1');
    img.addEventListener('error', function () { var c = img.closest('.alb-cover'); if (c) c.classList.add('no-cover'); img.remove(); });
  });
}
// ข้อความสำหรับส่งในกลุ่ม LINE/กลุ่มโรงเรียน
// 1.87.2: ผู้ดูแลระบบสูงสุดตั้งแม่แบบได้ (ตั้งค่าระบบ → ทั่วไป · settings.albumShareTemplate — ว่าง = ค่าเริ่มต้น)
// ช่องที่ระบบเติมให้: {ชื่ออัลบั้ม} {วันที่} {ภาคเรียน} {ปีการศึกษา} {กลุ่มบริหารงาน} {กลุ่มสาระ} {จำนวนรูป} {ลิงก์}
// บรรทัดที่มีช่องซึ่งอัลบั้มนั้นไม่มีค่า (เช่น ไม่ได้ระบุกลุ่มสาระ) = ตัดทั้งบรรทัด
var ALBUM_SHARE_DEFAULT = 'ภาพกิจกรรม: {ชื่ออัลบั้ม}\nวันที่ {วันที่} · {ภาคเรียน} ปีการศึกษา {ปีการศึกษา}\n{กลุ่มบริหารงาน}\nกลุ่มสาระการเรียนรู้{กลุ่มสาระ}\nดูภาพทั้งหมด: {ลิงก์}';
var ALBUM_SHARE_FIELDS = ['ชื่ออัลบั้ม', 'วันที่', 'ภาคเรียน', 'ปีการศึกษา', 'กลุ่มบริหารงาน', 'กลุ่มสาระ', 'จำนวนรูป', 'ลิงก์'];
function albumShareValues(a) {
  return { 'ชื่ออัลบั้ม': a.title || '', 'วันที่': albumDateLabel(a), 'ภาคเรียน': albumSemLabel(a), 'ปีการศึกษา': a.academicYear || '',
    'กลุ่มบริหารงาน': a.department ? groupLabel(a.department) : '', 'กลุ่มสาระ': a.subjectGroup || '', 'จำนวนรูป': a.photoCount > 0 ? a.photoCount + ' รูป' : '', 'ลิงก์': a.links && a.links.length > 1 ? a.links.map(function (x, i) { return (x.name || 'หมวดที่ ' + (i + 1)) + '\n' + x.url; }).join('\n') : (a.url || '') };
}
function fillAlbumShareTemplate(tpl, a) {
  var v = albumShareValues(a);
  return String(tpl || ALBUM_SHARE_DEFAULT).split('\n').map(function (line) {
    var empty = false;
    var out = line.replace(/\{([^{}]+)\}/g, function (m, k) { if (!(k in v)) return m; if (!v[k]) empty = true; return v[k]; });
    return empty ? null : out;
  }).filter(function (l) { return l !== null; }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function albumShareText(a) {
  var s = (typeof _settingsCache !== 'undefined' && _settingsCache && !_settingsCache.__fallback) ? _settingsCache : {};
  return fillAlbumShareTemplate(String(s.albumShareTemplate || '').trim() || ALBUM_SHARE_DEFAULT, a);
}
async function copyAlbumText(a) {
  var text = albumShareText(a);
  // มือถือ: ใช้หน้าต่างแชร์ของเครื่อง (ส่งเข้า LINE ได้ทันที) · คอมพิวเตอร์: คัดลอก
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try { await navigator.share({ text: text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); showToast('คัดลอกข้อความแล้ว — นำไปวางในกลุ่มได้เลย'); }
  catch (e) {
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast('คัดลอกข้อความแล้ว — นำไปวางในกลุ่มได้เลย'); } catch (e2) { showToast('คัดลอกไม่สำเร็จ', true); }
    ta.remove();
  }
}
// กรอง: ค้นหา + ภาคเรียน + กลุ่ม (+ ของฉัน)
function filterAlbums(list, f) {
  var q = String(f.q || '').trim().toLowerCase();
  return list.filter(function (a) {
    if (f.semester && a.semester !== f.semester) return false;
    if (f.group && !groupFilterMatch(f.group, a.department, a.subjectGroup)) return false; // 1.79: กลุ่มบริหารงาน ('d:…') หรือกลุ่มสาระฯ
    if (f.mine && !a.mine) return false;
    if (q && (a.title + ' ' + (a.department || '') + ' ' + (a.subjectGroup || '') + ' ' + (a.createdByName || '')).toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
}

// 2.48.5: หน้าสาธารณะ — อัลบั้มที่มีหลายลิงก์ (หมวดย่อย) กดแล้วให้เลือกหมวดที่จะเปิด
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-alb-multi]'); if (!t) return;
  e.preventDefault();
  var a = ALBUM_INDEX[t.getAttribute('data-alb-multi')]; if (!a) return;
  var m = document.createElement('div'); m.className = 'modal-backdrop';
  m.innerHTML = '<div class="modal-box alb-mpick"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3><i class="fa-solid fa-images"></i> ' + escapeHtml(a.title) + '</h3>' +
    '<p class="hint">' + escapeHtml(albumDateLabel(a)) + (a.credit ? ' · ภาพโดย ' + escapeHtml(a.credit) : '') + ' — เลือกหมวดที่จะดู</p><div class="alb-mpick-l">' +
    a.links.map(function (x, i) { var cv = x.kind === 'drive' && x.cover ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(x.cover) + '&sz=w240' : (x.cover || ''); return '<a href="' + escapeHtml(x.url) + '" target="_blank" rel="noopener"><span class="th">' + (cv ? '<img src="' + escapeHtml(cv) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />' : '<i class="fa-solid ' + (x.kind === 'photos' ? 'fa-images' : 'fa-folder') + '"></i>') + '</span><span class="t"><b>' + escapeHtml(x.name || ('หมวดที่ ' + (i + 1))) + '</b><small>' + (x.kind === 'photos' ? 'Google Photos' : (x.count >= 0 ? x.count + ' รูป · ' : '') + 'Google Drive') + '</small></span><i class="fa-solid fa-up-right-from-square"></i></a>'; }).join('') + '</div></div>';
  document.body.appendChild(m); if (typeof showModalEl === 'function') showModalEl(m); else m.hidden = false;
  m.addEventListener('click', function (ev) { if (ev.target.closest('[data-x]') || ev.target === m) { if (typeof hideModalEl === 'function') hideModalEl(m); setTimeout(function () { m.remove(); }, 300); } });
});
