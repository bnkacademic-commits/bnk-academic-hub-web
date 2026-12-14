/* หน้าสาธารณะห้องเรียนพิเศษ (2.50.0) — sp.html · ไม่ต้องล็อกอิน
 * ?p=<id> = หน้าโครงการ (จุดเด่น · กิจกรรม · ผลงาน · ศิษย์เก่า · ครู · การรับสมัคร · ผู้ปกครอง) · ไม่มี = รายการโครงการ */
(function () {
  if (typeof mountFooter === 'function') mountFooter();
  var root = document.getElementById('spPub'), modal = document.getElementById('sppModal'), mb = document.getElementById('sppModalBody');
  var id = new URLSearchParams(location.search).get('p') || '', L = null, D = null, parTimer = null;
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var LV = { lower: 'ม.ต้น', upper: 'ม.ปลาย', both: 'ม.ต้น และ ม.ปลาย' };
  var SC = { good: 'ดี', fair: 'พอใช้', low: 'ต้องปรับปรุง' };
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid fa-' + n + '" aria-hidden="true"></i>'; }
  function thD(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + ' ' + MS[+p[1] - 1] + ' ' + (+p[0] + 543) : esc(iso); }
  function initial(n) { var s = String(n || '').replace(/^(นาย|นางสาว|นาง|ครู|Mr\.|Ms\.|Mrs\.|ดร\.)\s*/, '').trim(); return s.charAt(0) || '?'; }
  function cover(u) { var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/.exec(u || ''); return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1400' : u || ''; }
  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
  function setTheme(d) { try { localStorage.setItem('bnkah_theme', d ? 'dark' : 'light'); } catch (e) { /* ข้าม */ } if (d) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme'); var b = document.querySelector('[data-spp-theme]'); if (b) b.innerHTML = ic(d ? 'sun' : 'moon'); }

  function top() {
    var progs = (L && L.list) || [];
    return '<header class="spp-top"><div class="spp-in"><a class="spp-brand" href="sp.html"><img src="assets/school-logo.png" alt=""><span><b>ห้องเรียนพิเศษ</b><small>โรงเรียนบุ่งคล้านคร</small></span></a><span class="spp-sp"></span>' +
      '<button type="button" class="spp-btn" data-spp-theme aria-label="สลับธีม">' + ic(isDark() ? 'sun' : 'moon') + '</button>' +
      (D && D.parent ? '<button type="button" class="spp-btn pr" data-spp-par>' + ic('user-shield') + '<span>ผู้ปกครอง</span></button>' : '') + '</div>' +
      (progs.length > 1 || (progs.length && !id) ? '<nav class="spp-tabs"><a href="sp.html" class="' + (id ? '' : 'on') + '">ทั้งหมด</a>' + progs.map(function (p) { return '<a href="sp.html?p=' + encodeURIComponent(p.id) + '" class="' + (p.id === id ? 'on' : '') + '">' + esc(p.short || p.name) + '</a>'; }).join('') + '</nav>' : '') + '</header>';
  }
  async function boot() {
    try {
      var r = await Promise.all([apiCall('publicSpList', {}), id ? apiCall('publicSpGet', { id: id }) : Promise.resolve(null)]);
      L = r[0]; D = r[1];
    } catch (e) { root.innerHTML = top() + '<div class="spp-wrap"><div class="spp-card spp-empty">' + ic('circle-exclamation') + '<p>' + esc(e.message) + '</p><a class="spp-btn" href="sp.html">ดูโครงการทั้งหมด</a></div></div>'; return; }
    if (D) { document.title = D.name + ' — ห้องเรียนพิเศษ โรงเรียนบุ่งคล้านคร'; renderProg(); } else renderList();
  }
  function renderList() {
    var P = L.list;
    root.innerHTML = top() + '<section class="spp-hero g-a"><div class="spp-in spp-h1"><div><span class="spp-tag">' + ic('school-flag') + ' ปีการศึกษา ' + esc(L.year) + '</span><h1>ห้องเรียนพิเศษ</h1><p>โครงการห้องเรียนพิเศษของโรงเรียนบุ่งคล้านคร เลือกโครงการเพื่อดูจุดเด่น ผลงาน ครูผู้สอน และการรับสมัคร</p></div></div></section>' +
      '<main class="spp-wrap">' + (P.length ? '<div class="spp-grid">' + P.map(function (p) {
        return '<a class="spp-pc" href="sp.html?p=' + encodeURIComponent(p.id) + '"><div class="spp-pct g-' + esc(p.color) + '">' + (p.cover ? '<img src="' + esc(cover(p.cover)) + '" alt="" referrerpolicy="no-referrer">' : '') + '<span class="spp-ico">' + ic(p.icon) + '</span>' + (p.status === 'pilot' ? '<span class="spp-pilot">' + ic('flag') + ' โครงการนำร่อง</span>' : '') + '</div>' +
          '<div class="spp-pcb"><b>' + esc(p.name) + '</b><small>' + esc(LV[p.level]) + ' · ' + p.rooms + ' ห้อง · ' + p.students + ' คน</small>' + (p.tagline ? '<p>' + esc(p.tagline) + '</p>' : '') + '<span class="spp-more">ดูรายละเอียด ' + ic('arrow-right') + '</span></div></a>';
      }).join('') + '</div>' : '<div class="spp-card spp-empty">' + ic('school-flag') + '<p>ยังไม่มีโครงการที่เปิดหน้าสาธารณะ</p></div>') + '</main>';
  }
  function sec(icon, title, src) { return '<h2>' + ic(icon) + ' ' + title + (src ? '<span class="spp-src">' + src + '</span>' : '') + '</h2>'; }
  function renderProg() {
    var p = D, h = '';
    h += '<section class="spp-hero g-' + esc(p.color) + '"><div class="spp-in spp-h1"><div><span class="spp-tag">' + ic(p.icon) + ' ห้องเรียนพิเศษ ' + esc(LV[p.level]) + '</span>' + (p.status === 'pilot' ? ' <span class="spp-tag pl">' + ic('flag') + ' โครงการนำร่อง</span>' : '') +
      '<h1>' + esc(p.name) + '</h1>' + (p.tagline ? '<p>' + esc(p.tagline) + '</p>' : '') +
      '<div class="spp-chips"><span>' + ic('door-open') + ' ' + p.rooms.length + ' ห้อง</span><span>' + ic('user-graduate') + ' ' + p.students + ' นักเรียน</span><span>' + ic('chalkboard-user') + ' ครู ' + p.teachers.length + ' คน</span></div>' +
      '<div class="spp-cta">' + (p.admission && !p.admission.pilot ? '<a class="spp-btn w" href="#adm">' + ic('calendar-check') + ' การรับสมัคร</a>' : '') + (p.albums.length || p.awards.length ? '<a class="spp-btn o" href="#works">' + ic('images') + ' ดูผลงาน</a>' : '') + '</div></div>' +
      '<div class="spp-cv">' + (p.cover ? '<img src="' + esc(cover(p.cover)) + '" alt="" referrerpolicy="no-referrer">' : ic(p.icon)) + '</div></div></section><main class="spp-wrap">';
    if (p.status === 'pilot') h += '<div class="spp-pnote">' + ic('flag') + '<div><b>ห้องโครงการนำร่อง</b> — ยังไม่เปิดเป็นโครงการจริงและยังไม่เปิดรับสมัคร' + (p.pilotNote ? '<br><span>' + esc(p.pilotNote) + '</span>' : '') + '</div></div>';
    if (p.about) h += '<div class="spp-card spp-about">' + esc(p.about).replace(/\n/g, '<br>') + '</div>';
    if (p.highlights.length) h += sec('star', 'จุดเด่นของโครงการ') + '<div class="spp-g4">' + p.highlights.map(function (x) { return '<div class="spp-card spp-hl"><i class="fa-solid fa-' + esc(x.i) + '"></i><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div>'; }).join('') + '</div>';
    if (p.albums.length) h += '<div id="works"></div>' + sec('images', 'กิจกรรมล่าสุด', 'จากคลังรูปภาพของโรงเรียน') + '<div class="spp-g3">' + p.albums.map(function (a) {
      var cv = typeof albumCoverUrl === 'function' ? albumCoverUrl(a, 640) : '';
      return '<a class="spp-card spp-alb" data-alb="' + esc(a.id) + '" href="photos.html?q=' + encodeURIComponent(a.title) + '"><div class="alb-cover' + (cv ? '' : ' no-cover') + '">' + (cv ? '<img class="alb-img" src="' + esc(cv) + '" alt="" referrerpolicy="no-referrer">' : '') + ic('images') + '</div><div class="spp-at"><b>' + esc(a.title) + '</b><span>' + thD(a.eventDate) + (a.photoCount > 0 ? ' · ' + a.photoCount + ' รูป' : '') + '</span></div></a>';
    }).join('') + '</div>';
    var aw = p.awards.length ? '<div>' + (p.albums.length ? '' : '<div id="works"></div>') + sec('award', 'ผลงานและรางวัล', 'จากคลังเกียรติบัตร') + '<div class="spp-card">' + p.awards.map(function (a) { return '<div class="spp-aw">' + ic('medal') + '<div><b>' + esc(a.award ? a.award + ' ' : '') + esc(a.competition || a.activity) + '</b><span>' + esc(a.activity) + (a.level ? ' · ' + esc(a.level) : '') + ' · ' + thD(a.date) + (a.n > 1 ? ' · นักเรียน ' + a.n + ' คน' : '') + '</span></div></div>'; }).join('') + '<div class="spp-note">' + ic('circle-info') + ' ไม่แสดงชื่อนักเรียน</div></div></div>' : '';
    var al = p.alumni ? '<div>' + sec('graduation-cap', 'ศิษย์เก่าไปไหนต่อ', 'ปีการศึกษา ' + esc(p.alumni.year)) + '<div class="spp-card"><div class="spp-kp"><div><b>' + (p.alumni.pct == null ? '–' : p.alumni.pct + '%') + '</b><span>ศึกษาต่อ</span></div><div><b>' + p.alumni.confirmed + '</b><span>ยืนยันสิทธิ์แล้ว</span></div><div><b>' + p.alumni.unis + '</b><span>สถาบัน</span></div></div>' +
      (function () { var mx = Math.max.apply(null, p.alumni.faculties.map(function (f) { return f.n; }).concat([1])); return p.alumni.faculties.map(function (f) { return '<div class="spp-bar"><span>' + esc(f.name) + '</span><i><s style="width:' + Math.round(f.n / mx * 100) + '%"></s></i><em>' + f.n + '</em></div>'; }).join(''); })() +
      '<div class="spp-note">' + ic('lock') + ' ตัวเลขรวมเท่านั้น ไม่แสดงชื่อนักเรียน</div></div></div>' : '';
    if (aw || al) h += '<div class="spp-g2">' + aw + al + '</div>';
    if (p.teachers.length) {
      var T = p.teachers.slice(0, 7), more = p.teachers.length - T.length;
      h += sec('chalkboard-user', 'ครูผู้สอน') + '<div class="spp-g4" id="sppT">' + T.map(tc).join('') + (more > 0 ? '<button type="button" class="spp-card spp-tc spp-tm" data-spp-more><span class="spp-av">+' + more + '</span><div><b>ดูทั้งหมด ' + p.teachers.length + ' คน</b><span>แตะเพื่อแสดงรายชื่อ</span></div></button>' : '') + '</div>';
    }
    if (p.admission) {
      var a = p.admission;
      h += '<div id="adm"></div>' + (a.pilot ? sec('calendar-check', 'การรับสมัคร') + '<div class="spp-card spp-adm1">' + ic('flag') + ' <div><b>ยังไม่เปิดรับสมัคร</b><span>โครงการนี้เป็นห้องโครงการนำร่อง ติดตามประกาศรับสมัครจากโรงเรียน</span></div></div>' :
        sec('calendar-check', 'การรับสมัคร' + (a.open ? ' <span class="spp-badge">เปิดรับ</span>' : a.from && a.from > today() ? ' <span class="spp-badge soon">เร็ว ๆ นี้</span>' : '')) +
        '<div class="spp-card spp-adm"><div><b>คุณสมบัติ</b>' + (a.quals.length ? '<ul>' + a.quals.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' : '<p class="spp-mut">ติดตามประกาศจากโรงเรียน</p>') + '</div>' +
        '<div class="spp-tl">' + (a.from || a.to ? '<div><b>เปิดรับสมัคร</b>' + thD(a.from) + (a.to ? ' – ' + thD(a.to) : '') + '</div>' : '') + a.steps.map(function (s) { return '<div><b>' + esc(s.label) + '</b>' + esc(s.date) + '</div>'; }).join('') +
        '<div class="spp-cta2">' + (a.link ? '<a class="spp-btn gr" href="' + esc(a.link) + '" target="_blank" rel="noopener">' + ic('arrow-up-right-from-square') + ' ไปหน้าสมัคร</a>' : '') + (a.contact ? '<span class="spp-ct">' + ic('phone') + ' ' + esc(a.contact) + '</span>' : '') + '</div></div></div>');
    }
    if (p.parent) h += sec('user-shield', 'สำหรับผู้ปกครอง') + '<div class="spp-card spp-par"><i class="fa-solid fa-child-reaching"></i><div><b>ติดตามบุตรหลาน</b><span>ดูการมาเรียน คะแนนพฤติกรรม และการมาสายของบุตรหลานคนเดียว ด้วยรหัสนักเรียนคู่กับรหัสผู้ปกครองที่ได้รับจากโรงเรียน</span></div><button type="button" class="spp-btn pr" data-spp-par>เข้าดู</button></div>';
    h += '</main>';
    root.innerHTML = top() + h;
    if (typeof loadManagedCovers === 'function') loadManagedCovers(root, p.albums, true);
  }
  function today() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
  function tc(x) { return '<div class="spp-card spp-tc">' + (x.avatar ? '<img class="spp-av" src="' + esc(x.avatar) + '" alt="" referrerpolicy="no-referrer">' : '<span class="spp-av">' + esc(initial(x.name)) + '</span>') + '<div><b>' + esc(x.name) + (x.foreign ? ' <span class="spp-fg">ครูต่างชาติ</span>' : '') + '</b><span>' + (x.head ? 'หัวหน้าโครงการ · ' : '') + esc(x.subjects.join(' · ')) + '</span></div></div>'; }

  // ---------- ผู้ปกครอง ----------
  function openPar(res, errMsg) {
    clearTimeout(parTimer);
    if (!res) {
      mb.innerHTML = '<h3>ติดตามบุตรหลาน</h3><p class="spp-mut">เห็นเฉพาะข้อมูลของบุตรหลานคนเดียว ระบบไม่แสดงข้อมูลนักเรียนคนอื่น</p>' +
        '<form id="sppParF" autocomplete="off"><label>รหัสนักเรียน<input id="sppCode" inputmode="numeric" maxlength="20" required></label><label>รหัสผู้ปกครอง (6 ตัว)<input id="sppPc" maxlength="8" required style="text-transform:uppercase;letter-spacing:2px"></label>' +
        (errMsg ? '<div class="spp-err">' + ic('circle-exclamation') + ' ' + esc(errMsg) + '</div>' : '') +
        '<button type="submit" class="spp-btn gr spp-full">' + ic('check') + ' เข้าดู</button></form><div class="spp-note">' + ic('shield-halved') + ' กรอกผิด 5 ครั้ง ระบบพัก 15 นาที · ไม่มีรหัส ติดต่อครูที่ปรึกษาหรือหัวหน้าโครงการ</div>';
      showModalEl(modal); setTimeout(function () { var i = document.getElementById('sppCode'); if (i) i.focus(); }, 60); return;
    }
    var a = res.att, s = res.score;
    mb.innerHTML = '<h3>' + esc(res.name) + '</h3><p class="spp-mut">' + esc(res.room) + ' เลขที่ ' + esc(res.no) + ' · ' + esc(res.program) + '<br>ภาคเรียนที่ ' + esc(res.term) + '/' + esc(res.year) + ' (' + thD(res.from) + ' – ' + thD(res.to) + ')</p>' +
      '<div class="spp-res"><div><b class="ok">' + (a ? a.pct + '%' : '–') + '</b><span>มาเรียน (คาบสอน)</span></div><div><b class="pr">' + (s ? s.score : '–') + '</b><span>คะแนนพฤติกรรม' + (s && SC[s.level] ? ' · ' + SC[s.level] : '') + '</span></div>' +
      '<div><b>' + (a ? a.abs : '–') + '</b><span>ขาดเรียน (คาบ)</span></div><div><b>' + (s ? s.late : '–') + '</b><span>มาสาย (ครั้ง)</span></div></div>' +
      (a ? '<p class="spp-mut">ลา ' + a.leave + ' คาบ · สายเข้าคาบ ' + a.late + ' คาบ · จากทั้งหมด ' + a.tot + ' คาบ</p>' : '') +
      '<div class="spp-note">' + ic('clock') + ' ปิดเองอัตโนมัติหลัง 10 นาที · ข้อมูลอาจยังไม่รวมวันนี้</div>';
    showModalEl(modal);
    parTimer = setTimeout(function () { hideModalEl(modal); mb.innerHTML = ''; }, 600000);
  }
  mb.addEventListener('submit', async function (e) {
    if (e.target.id !== 'sppParF') return; e.preventDefault();
    var b = e.target.querySelector('button'); b.disabled = true; b.innerHTML = ic('spinner fa-spin') + ' กำลังตรวจสอบ';
    try { openPar(await apiCall('publicSpParent', { code: document.getElementById('sppCode').value, pcode: document.getElementById('sppPc').value })); }
    catch (er) { var c = document.getElementById('sppCode').value; openPar(null, er.message); document.getElementById('sppCode').value = c; }
  });
  modal.addEventListener('click', function (e) { if (e.target.closest('[data-spp-close]') || e.target === modal) { clearTimeout(parTimer); hideModalEl(modal); mb.innerHTML = ''; } });
  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-spp-theme]')) { setTheme(!isDark()); return; }
    if (e.target.closest('[data-spp-par]')) { openPar(null); return; }
    var m = e.target.closest('[data-spp-more]'); if (m) { document.getElementById('sppT').innerHTML = D.teachers.map(tc).join(''); }
  });
  boot();
})();
