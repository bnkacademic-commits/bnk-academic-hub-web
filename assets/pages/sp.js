/* หน้าสาธารณะห้องเรียนพิเศษ (2.50.0) — sp.html · ไม่ต้องล็อกอิน
 * ?p=<id> = หน้าโครงการ · ?p=<id>&v=all = รางวัลและกิจกรรมทั้งหมด · ไม่มี = รายการโครงการ
 * 2.53.0: การ์ดใหญ่แถวละ 2 (แยก ม.ต้น / ม.ปลาย) · คลิปแนะนำ + ปุ่มโซเชียลในส่วนหัว · ผลงานเด่น (กรอบทอง สูงสุด 5) · ข่าวจากเพจ Facebook
 *   · ความภูมิใจของโรงเรียน · หน้ารวม (โหลดครั้งเดียว แสดงทีละชุด) · รูปทั้งหมดโหลดจาก Google Drive / YouTube ตรง ไม่ผ่าน Worker */
(function () {
  if (typeof mountFooter === 'function') mountFooter();
  var root = document.getElementById('spPub'), modal = document.getElementById('sppModal'), mb = document.getElementById('sppModalBody');
  var qs = new URLSearchParams(location.search), id = qs.get('p') || '', view = qs.get('v') === 'all' ? 'all' : '', L = null, D = null, A = null, parTimer = null;
  var AL = { tab: qs.get('t') || '', coh: '', lv: '', n: 0 };
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var LV = { lower: 'ม.ต้น', upper: 'ม.ปลาย', both: 'ม.ต้น และ ม.ปลาย' };
  var LVR = { lower: 'ม.ต้น · ม.1–ม.3', upper: 'ม.ปลาย · ม.4–ม.6', both: 'ม.ต้น และ ม.ปลาย' };
  var SC = { good: 'ดี', fair: 'พอใช้', low: 'ต้องปรับปรุง' };
  var PAGE = { aw: 12, alb: 9, pr: 12 };
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid fa-' + n + '" aria-hidden="true"></i>'; }
  function thD(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + ' ' + MS[+p[1] - 1] + ' ' + (+p[0] + 543) : esc(iso); }
  function initial(n) { var s = String(n || '').replace(/^(นาย|นางสาว|นาง|ครู|Mr\.|Ms\.|Mrs\.|ดร\.)\s*/, '').trim(); return s.charAt(0) || '?'; }
  function cover(u) { var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/.exec(u || ''); return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1400' : u || ''; }
  function dImg(fid, w, alt, cls) { return '<img class="' + (cls || '') + '" src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w' + w + '" data-fallback="https://lh3.googleusercontent.com/d/' + encodeURIComponent(fid) + '=w' + w + '" alt="' + esc(alt || '') + '" referrerpolicy="no-referrer" loading="lazy">'; }
  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
  function setTheme(d) { try { localStorage.setItem('bnkah_theme', d ? 'dark' : 'light'); } catch (e) { /* ข้าม */ } if (d) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme'); var b = document.querySelector('[data-spp-theme]'); if (b) b.innerHTML = ic(d ? 'sun' : 'moon'); }
  function pUrl(pid, extra) { return 'sp.html?p=' + encodeURIComponent(pid) + (extra || ''); }
  function lvOrder(l) { return l === 'lower' ? 0 : l === 'upper' ? 1 : 2; }

  // ---------- โลโก้ช่องทาง (วาดเอง ไม่ใช้ไฟล์จากเว็บอื่น) ----------
  var SO = [['fb', 'Facebook'], ['yt', 'YouTube'], ['line', 'LINE OA'], ['tiktok', 'TikTok'], ['ig', 'Instagram'], ['web', 'เว็บไซต์']];
  function soIco(k) {
    var s = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">';
    if (k === 'fb') return s + '<circle cx="12" cy="12" r="12" fill="#1877f2"/><text x="12.6" y="18.2" text-anchor="middle" font-size="17" font-weight="700" font-family="Arial,sans-serif" fill="#fff">f</text></svg>';
    if (k === 'yt') return s + '<rect x="0" y="3.5" width="24" height="17" rx="5" fill="#ff0000"/><path d="M9.6 8.2v7.6l6.4-3.8z" fill="#fff"/></svg>';
    if (k === 'line') return s + '<rect width="24" height="24" rx="6" fill="#06c755"/><text x="12" y="15.4" text-anchor="middle" font-size="7.4" font-weight="700" font-family="Arial,sans-serif" fill="#fff">LINE</text></svg>';
    if (k === 'tiktok') return s + '<circle cx="12" cy="12" r="12" fill="#111"/><path d="M13.2 5.5h2.2c.2 1.6 1.2 2.7 2.8 2.9v2.2c-1.1 0-2.1-.3-2.9-.9v4.6a3.9 3.9 0 1 1-3.9-3.9h.4v2.3h-.4a1.6 1.6 0 1 0 1.6 1.6z" fill="#fff"/></svg>';
    if (k === 'ig') return s + '<rect width="24" height="24" rx="7" fill="#d62976"/><rect x="5.5" y="5.5" width="13" height="13" rx="4" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="16.2" cy="7.8" r="1" fill="#fff"/></svg>';
    return s + '<circle cx="12" cy="12" r="12" fill="#334155"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M5.5 12h13M12 5.5c-2.6 3.6-2.6 9.4 0 13M12 5.5c2.6 3.6 2.6 9.4 0 13" fill="none" stroke="#fff" stroke-width="1.3"/></svg>';
  }
  function socialRow(so) {
    var ks = SO.filter(function (x) { return so && so[x[0]]; }); if (!ks.length) return '';
    return '<div class="spp-so">' + ks.map(function (x) { return '<a href="' + esc(so[x[0]]) + '" target="_blank" rel="noopener">' + soIco(x[0]) + '<span>' + x[1] + '</span></a>'; }).join('') + '</div>';
  }

  function top() {
    var progs = ((L && L.list) || []).slice().sort(function (a, b) { return lvOrder(a.level) - lvOrder(b.level); });
    return '<header class="spp-top"><div class="spp-in"><a class="spp-brand" href="sp.html"><img src="assets/school-logo.png" alt=""><span><b>ห้องเรียนพิเศษ</b><small>โรงเรียนบุ่งคล้านคร</small></span></a><span class="spp-sp"></span>' +
      '<button type="button" class="spp-btn" data-spp-theme aria-label="สลับธีม">' + ic(isDark() ? 'sun' : 'moon') + '</button>' +
      (D && D.parent ? '<button type="button" class="spp-btn pr" data-spp-par>' + ic('user-shield') + '<span>ผู้ปกครอง</span></button>' : '') + '</div>' +
      (progs.length > 1 || (progs.length && !id) ? '<nav class="spp-tabs"><a href="sp.html" class="' + (id ? '' : 'on') + '">ทั้งหมด</a>' + progs.map(function (p) { return '<a href="' + pUrl(p.id) + '" class="' + (p.id === id ? 'on' : '') + '">' + (p.level !== 'both' ? esc(LV[p.level]) + ' · ' : '') + esc(p.short || p.name) + '</a>'; }).join('') + '</nav>' : '') + '</header>';
  }
  async function boot() {
    try {
      var r = await Promise.all([apiCall('publicSpList', {}), id && !view ? apiCall('publicSpGet', { id: id }) : Promise.resolve(null), id && view ? apiCall('publicSpAll', { id: id }) : Promise.resolve(null)]);
      L = r[0]; D = r[1]; A = r[2];
    } catch (e) { root.innerHTML = top() + '<div class="spp-wrap"><div class="spp-card spp-empty">' + ic('circle-exclamation') + '<p>' + esc(e.message) + '</p><a class="spp-btn" href="sp.html">ดูโครงการทั้งหมด</a></div></div>'; return; }
    if (A) { document.title = 'รางวัลและกิจกรรม — ' + A.name + ' — ห้องเรียนพิเศษ โรงเรียนบุ่งคล้านคร'; renderAll(); }
    else if (D) { document.title = D.name + ' — ห้องเรียนพิเศษ โรงเรียนบุ่งคล้านคร'; renderProg(); if (location.hash) setTimeout(function () { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }, 60); }
    else renderList();
  }

  // ---------- รายการโครงการ: การ์ดใหญ่แถวละ 2 ----------
  function bigCard(p) {
    return '<div class="spp-bx" data-go="' + esc(pUrl(p.id)) + '"><div class="spp-bxc g-' + esc(p.color) + '">' + (p.cover ? '<img src="' + esc(cover(p.cover)) + '" alt="" referrerpolicy="no-referrer">' : '') + '<i class="fa-solid fa-' + esc(p.icon) + ' spp-bxi" aria-hidden="true"></i>' +
      '<span class="spp-lv">' + esc(LVR[p.level]) + '</span>' + (p.status === 'pilot' ? '<span class="spp-pilot">' + ic('flag') + ' มีรุ่นนำร่อง</span>' : '') + '</div>' +
      '<div class="spp-bxb"><h3>' + esc(p.name) + '</h3>' + (p.tagline ? '<p>' + esc(p.tagline) + '</p>' : '') +
      '<div class="spp-bxs">' + (p.cohorts ? '<span>เปิดมาแล้ว ' + p.cohorts + ' รุ่น</span>' : '') + '<span>' + p.rooms + ' ห้อง</span><span>' + p.students + ' นักเรียน</span></div>' +
      (p.top ? '<div class="spp-bxt">' + ic('trophy') + '<div><b>ผลงานเด่นล่าสุด</b><span>' + esc((p.top.award ? p.top.award + ' ' : '') + p.top.title) + (p.top.level ? ' · ' + esc(p.top.level) : '') + '</span></div></div>' : '') +
      '<div class="spp-bxa"><a class="spp-btn pr" href="' + esc(pUrl(p.id)) + '">ดูโครงการ ' + ic('arrow-right') + '</a>' + (p.adm ? '<a class="spp-btn" href="' + esc(pUrl(p.id, '#adm')) + '">' + ic('calendar-check') + ' การรับสมัคร' + (p.admOpen ? ' <span class="spp-badge">เปิดรับ</span>' : '') + '</a>' : '') + '</div></div></div>';
  }
  function renderList() {
    var P = L.list.slice().sort(function (a, b) { return lvOrder(a.level) - lvOrder(b.level); });
    var groups = [['lower', 'ม.ต้น'], ['upper', 'ม.ปลาย'], ['both', 'ม.ต้น และ ม.ปลาย']].map(function (g) { return { t: g[1], list: P.filter(function (p) { return p.level === g[0]; }) }; }).filter(function (g) { return g.list.length; });
    var split = P.length > 2 && groups.length > 1;
    root.innerHTML = top() + '<section class="spp-hero g-a"><div class="spp-in spp-h1"><div><span class="spp-tag">' + ic('school-flag') + ' ปีการศึกษา ' + esc(L.year) + '</span><h1>ห้องเรียนพิเศษ</h1><p>โครงการห้องเรียนพิเศษของโรงเรียนบุ่งคล้านคร เลือกโครงการเพื่อดูจุดเด่น ผลงาน ครูผู้สอน และการรับสมัคร</p></div></div></section>' +
      '<main class="spp-wrap">' + (!P.length ? '<div class="spp-card spp-empty">' + ic('school-flag') + '<p>ยังไม่มีโครงการที่เปิดหน้าสาธารณะ</p></div>' :
        split ? groups.map(function (g) { return '<h2>' + ic('layer-group') + ' ' + g.t + '</h2><div class="spp-bxg">' + g.list.map(bigCard).join('') + '</div>'; }).join('') : '<div class="spp-bxg">' + P.map(bigCard).join('') + '</div>') + '</main>';
  }

  // ---------- หน้าโครงการ ----------
  function sec(icon, title, src, cls) { return '<h2' + (cls ? ' class="' + cls + '"' : '') + '>' + ic(icon) + ' ' + title + (src ? '<span class="spp-src">' + src + '</span>' : '') + '</h2>'; }
  function vidBox(vid, title) {
    return '<button type="button" class="spp-vd" data-yt="' + esc(vid) + '" aria-label="เล่นคลิป ' + esc(title || 'แนะนำโครงการ') + '"><img src="https://i.ytimg.com/vi/' + esc(vid) + '/hqdefault.jpg" alt="" referrerpolicy="no-referrer" loading="lazy"><b>' + ic('play') + '</b><span>' + ic('circle-play') + ' ' + esc(title || 'คลิปแนะนำโครงการ') + '</span></button>';
  }
  function awTitle(a) { return (a.award ? a.award + ' ' : '') + (a.competition || a.activity); }
  function frame(a, i, grp) {
    var meta = [a.level, thD(a.date), a.n > 1 ? a.n + ' คน' : ''].filter(Boolean).join(' · ');
    return '<div class="spp-fr"><button type="button" class="vmf-frame" data-fx="' + grp + '|' + i + '" aria-label="ดูเกียรติบัตร ' + esc(awTitle(a)) + '"' + (a.f ? '' : ' disabled') + '><span class="tpl-frame"><span class="tpl-frame-corner tpl-frame-corner-tl"></span><span class="tpl-frame-corner tpl-frame-corner-tr"></span><span class="tpl-frame-corner tpl-frame-corner-bl"></span><span class="tpl-frame-corner tpl-frame-corner-br"></span>' +
      '<span class="tpl-frame-mat">' + (a.f ? dImg(a.f, 640, awTitle(a), 'vmf-img') : '<span class="no-img">' + ic('award') + '</span>') + '</span></span></button>' +
      '<div class="spp-frt"><b>' + esc(awTitle(a)) + '</b>' + (a.competition && a.activity && a.competition !== a.activity ? '<span>' + esc(a.activity) + '</span>' : '') + '<span>' + esc(meta) + '</span>' + ((a.cohorts || []).length ? '<span class="spp-coh">' + a.cohorts.map(function (c) { return '<em>' + esc(c) + '</em>'; }).join('') + '</span>' : '') + '</div></div>';
  }
  function albCard(a) {
    var cv = typeof albumCoverUrl === 'function' ? albumCoverUrl(a, 640) : '';
    return '<a class="spp-card spp-alb" data-alb="' + esc(a.id) + '" href="photos.html?q=' + encodeURIComponent(a.title) + '"><div class="alb-cover' + (cv ? '' : ' no-cover') + '">' + (cv ? '<img class="alb-img" src="' + esc(cv) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : '') + ic('images') + '</div><div class="spp-at"><b>' + esc(a.title) + '</b><span>' + thD(a.eventDate) + (a.photoCount > 0 ? ' · ' + a.photoCount + ' รูป' : '') + '</span></div></a>';
  }
  function poster(x, i, grp) {
    return '<div class="spp-po"><button type="button" class="spp-poi" data-px="' + grp + '|' + i + '" aria-label="ดูภาพ ' + esc(x.place) + '">' + dImg(x.f, 800, x.place) + '</button><b>' + esc(x.place) + '</b><span>' + esc([x.coh, x.y ? 'ปีการศึกษา ' + x.y : ''].filter(Boolean).join(' · ')) + '</span>' + (x.cap ? '<span>' + esc(x.cap) + '</span>' : '') + '</div>';
  }
  function fbBox(url) {
    return '<div class="spp-fb" data-fb="' + esc(url) + '"><div class="spp-fbw"><div class="spp-fbl">' + ic('spinner fa-spin') + ' กำลังโหลดฟีดจาก Facebook</div></div><a class="spp-btn" href="' + esc(url) + '" target="_blank" rel="noopener">' + soIco('fb') + ' เปิดเพจ Facebook</a></div>';
  }
  function hlGrid(p, cls) { return '<div class="' + cls + '">' + p.highlights.map(function (x) { return '<div class="spp-card spp-hl"><i class="fa-solid fa-' + esc(x.i) + '"></i><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div>'; }).join('') + '</div>'; }
  function renderProg() {
    var p = D, h = '', allUrl = pUrl(p.id, '&v=all'), hasAll = p.awardCount || p.albumCount || p.prideCount;
    h += '<section class="spp-hero g-' + esc(p.color) + '"><div class="spp-in spp-h1"><div><span class="spp-tag">' + ic(p.icon) + ' ห้องเรียนพิเศษ ' + esc(LVR[p.level]) + '</span>' + (p.status === 'pilot' ? ' <span class="spp-tag pl">' + ic('flag') + ' มีรุ่นนำร่อง</span>' : '') +
      '<h1>' + esc(p.name) + '</h1>' + (p.tagline ? '<p>' + esc(p.tagline) + '</p>' : '') +
      '<div class="spp-chips">' + (p.cohorts ? '<span>' + ic('layer-group') + ' เปิดมาแล้ว ' + p.cohorts + ' รุ่น' + (p.activeCohorts ? ' · กำลังเรียน ' + p.activeCohorts + ' รุ่น' : '') + '</span>' : '') + '<span>' + ic('door-open') + ' ' + p.rooms.length + ' ห้อง</span><span>' + ic('user-graduate') + ' ' + p.students + ' นักเรียน</span><span>' + ic('chalkboard-user') + ' ครู ' + p.teachers.length + ' คน</span></div>' +
      '<div class="spp-cta">' + (p.admission ? '<a class="spp-btn w" href="#adm">' + ic('calendar-check') + ' การรับสมัคร</a>' : '') + (hasAll ? '<a class="spp-btn o" href="' + esc(allUrl) + '">' + ic('medal') + ' ดูผลงาน</a>' : '') + '</div>' + socialRow(p.social) + '</div>' +
      (p.video ? '<div class="spp-cv vid">' + vidBox(p.video, p.videoTitle) + '</div>' : '<div class="spp-cv">' + (p.cover ? '<img src="' + esc(cover(p.cover)) + '" alt="" referrerpolicy="no-referrer">' : ic(p.icon)) + '</div>') + '</div></section><main class="spp-wrap">';
    if (p.about) h += '<div class="spp-card spp-about">' + esc(p.about).replace(/\n/g, '<br>') + '</div>';
    if (p.featured.length) h += '<div id="works"></div>' + sec('trophy', 'ผลงานเด่น', 'จากคลังเกียรติบัตร', 'aw') + '<div class="spp-fx n' + p.featured.length + '">' + p.featured.map(function (a, i) { return frame(a, i, 'f'); }).join('') + '</div>';
    if (p.fb) h += sec('newspaper', 'ข่าวจากเพจ', '', 'fbh') + (p.highlights.length ? '<div class="spp-nw">' + fbBox(p.fb) + '<div>' + sec('star', 'จุดเด่นของโครงการ', '', 'in') + hlGrid(p, 'spp-g2h') + '</div></div>' : fbBox(p.fb));
    else if (p.highlights.length) h += sec('star', 'จุดเด่นของโครงการ') + hlGrid(p, 'spp-g4');
    if (p.albums.length) h += (p.featured.length ? '' : '<div id="works"></div>') + sec('images', 'กิจกรรมล่าสุด', 'จากคลังรูปภาพของโรงเรียน') + '<div class="spp-g3">' + p.albums.map(albCard).join('') + '</div>';
    if (hasAll) h += '<div class="spp-allb"><a class="spp-btn tl" href="' + esc(allUrl) + '">' + ic('medal') + ' ดูรางวัลและกิจกรรมทั้งหมด' + [p.awardCount ? p.awardCount + ' รางวัล' : '', p.albumCount ? p.albumCount + ' อัลบั้ม' : '', p.prideCount ? p.prideCount + ' ความภูมิใจ' : ''].filter(Boolean).map(function (x, i) { return (i ? ' · ' : ' (') + x; }).join('') + ')</a></div>';
    if (p.pride.length) h += sec('star', 'ความภูมิใจของโรงเรียน', 'ศิษย์เก่าที่สอบติดและได้รับทุน', 'aw') + '<div class="spp-pog">' + p.pride.map(function (x, i) { return poster(x, i, 'p'); }).join('') + '</div>' +
      (p.prideCount > p.pride.length ? '<div class="spp-allb"><a class="spp-btn" href="' + esc(pUrl(p.id, '&v=all&t=pr')) + '">' + ic('images') + ' ดูทั้งหมด ' + p.prideCount + ' ภาพ</a></div>' : '');
    if (p.alumni) h += sec('graduation-cap', 'ศิษย์เก่าไปไหนต่อ', 'ปีการศึกษา ' + esc(p.alumni.year)) + '<div class="spp-card"><div class="spp-kp"><div><b>' + (p.alumni.pct == null ? '–' : p.alumni.pct + '%') + '</b><span>ศึกษาต่อ</span></div><div><b>' + p.alumni.confirmed + '</b><span>ยืนยันสิทธิ์แล้ว</span></div><div><b>' + p.alumni.unis + '</b><span>สถาบัน</span></div></div>' +
      (function () { var mx = Math.max.apply(null, p.alumni.faculties.map(function (f) { return f.n; }).concat([1])); return p.alumni.faculties.map(function (f) { return '<div class="spp-bar"><span>' + esc(f.name) + '</span><i><s style="width:' + Math.round(f.n / mx * 100) + '%"></s></i><em>' + f.n + '</em></div>'; }).join(''); })() +
      '<div class="spp-note">' + ic('lock') + ' ตัวเลขรวมเท่านั้น ไม่แสดงชื่อนักเรียน</div></div>';
    if (p.teachers.length) {
      var T = p.teachers.slice(0, 7), more = p.teachers.length - T.length;
      h += sec('chalkboard-user', 'ครูผู้สอน') + '<div class="spp-g4" id="sppT">' + T.map(tc).join('') + (more > 0 ? '<button type="button" class="spp-card spp-tc spp-tm" data-spp-more><span class="spp-av">+' + more + '</span><div><b>ดูทั้งหมด ' + p.teachers.length + ' คน</b><span>แตะเพื่อแสดงรายชื่อ</span></div></button>' : '') + '</div>';
    }
    if (p.admission) {
      var a = p.admission;
      h += '<div id="adm"></div>' + (
        sec('calendar-check', 'การรับสมัคร' + (a.open ? ' <span class="spp-badge">เปิดรับ</span>' : a.from && a.from > today() ? ' <span class="spp-badge soon">เร็ว ๆ นี้</span>' : '')) +
        '<div class="spp-card spp-adm"><div><b>คุณสมบัติ</b>' + (a.quals.length ? '<ul>' + a.quals.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' : '<p class="spp-mut">ติดตามประกาศจากโรงเรียน</p>') + '</div>' +
        '<div class="spp-tl">' + (a.from || a.to ? '<div><b>เปิดรับสมัคร</b>' + thD(a.from) + (a.to ? ' – ' + thD(a.to) : '') + '</div>' : '') + a.steps.map(function (s) { return '<div><b>' + esc(s.label) + '</b>' + esc(s.date) + '</div>'; }).join('') +
        '<div class="spp-cta2">' + (a.link ? '<a class="spp-btn gr" href="' + esc(a.link) + '" target="_blank" rel="noopener">' + ic('arrow-up-right-from-square') + ' ไปหน้าสมัคร</a>' : '') + (a.contact ? '<span class="spp-ct">' + ic('phone') + ' ' + esc(a.contact) + '</span>' : '') + '</div></div></div>');
    }
    if (p.parent) h += sec('user-shield', 'สำหรับผู้ปกครอง') + '<div class="spp-card spp-par"><i class="fa-solid fa-child-reaching"></i><div><b>ติดตามบุตรหลาน</b><span>ดูการมาเรียน คะแนนพฤติกรรม และการมาสายของบุตรหลานคนเดียว ด้วยรหัสนักเรียนคู่กับรหัสผู้ปกครองที่ได้รับจากโรงเรียน</span></div><button type="button" class="spp-btn pr" data-spp-par>เข้าดู</button></div>';
    h += '</main>';
    root.innerHTML = top() + h;
    if (typeof loadManagedCovers === 'function') loadManagedCovers(root, p.albums, true);
    watchFb();
  }
  // ฟีด Facebook โหลดเมื่อเลื่อนมาถึงเท่านั้น (ไม่โหลดตั้งแต่เปิดหน้า)
  function watchFb() {
    var el = root.querySelector('[data-fb]'); if (!el) return;
    var load = function () {
      var w = el.querySelector('.spp-fbw'); if (!w || w.getAttribute('data-on')) return; w.setAttribute('data-on', '1');
      var wd = Math.max(180, Math.min(500, Math.floor(w.clientWidth || 340)));
      w.innerHTML = '<iframe title="ฟีดเพจ Facebook" src="https://www.facebook.com/plugins/page.php?href=' + encodeURIComponent(el.getAttribute('data-fb')) + '&tabs=timeline&width=' + wd + '&height=560&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false" width="' + wd + '" height="560" style="border:0;overflow:hidden;max-width:100%" scrolling="no" frameborder="0" loading="lazy" allow="encrypted-media; picture-in-picture; web-share"></iframe>';
    };
    if (!('IntersectionObserver' in window)) { load(); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '200px' }); io.observe(el);
  }
  function today() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
  function tc(x) { return '<div class="spp-card spp-tc">' + (x.avatar ? '<img class="spp-av" src="' + esc(x.avatar) + '" alt="" referrerpolicy="no-referrer">' : '<span class="spp-av">' + esc(initial(x.name)) + '</span>') + '<div><b>' + esc(x.name) + (x.foreign ? ' <span class="spp-fg">ครูต่างชาติ</span>' : '') + '</b><span>' + (x.head ? 'หัวหน้าโครงการ · ' : '') + esc(x.subjects.join(' · ')) + '</span></div></div>'; }

  // ---------- หน้ารวม: รางวัลและกิจกรรมทั้งหมด ----------
  function lvGroup(a) { var t = String(a.level || ''); return /นานาชาติ|โลก/i.test(t) ? 'นานาชาติ' : /ประเทศ|ชาติ/.test(t) ? 'ระดับประเทศ' : /ภาค/.test(t) ? 'ระดับภาค' : /จังหวัด|เขต/.test(t) ? 'ระดับจังหวัด / เขต' : 'ระดับโรงเรียน / อื่น ๆ'; }
  var LVO = ['นานาชาติ', 'ระดับประเทศ', 'ระดับภาค', 'ระดับจังหวัด / เขต', 'ระดับโรงเรียน / อื่น ๆ'];
  function awList() { return A.awards.filter(function (a) { return (!AL.coh || (a.cohorts || []).indexOf(AL.coh) !== -1) && (!AL.lv || lvGroup(a) === AL.lv); }); }
  function renderAll() {
    var p = A, tabs = [['aw', 'award', 'เกียรติบัตร', p.awards.length], ['alb', 'images', 'อัลบั้มรูปภาพ', p.albums.length], ['pr', 'star', 'ความภูมิใจ', p.pride.length]].filter(function (t) { return t[3]; });
    if (!tabs.some(function (t) { return t[0] === AL.tab; })) AL.tab = tabs.length ? tabs[0][0] : 'aw';
    if (!AL.n) AL.n = PAGE[AL.tab];
    var h = '<section class="spp-hero g-' + esc(p.color) + '"><div class="spp-in spp-h1 sm"><div><span class="spp-tag">' + ic(p.icon) + ' ห้องเรียนพิเศษ ' + esc(LVR[p.level]) + '</span><h1>' + esc(p.name) + '</h1></div></div></section><main class="spp-wrap">' +
      '<a class="spp-btn" href="' + esc(pUrl(p.id)) + '">' + ic('arrow-left') + ' กลับหน้าโครงการ</a>' + sec('medal', 'รางวัลและกิจกรรมทั้งหมด', '', 'aw');
    if (!tabs.length) { root.innerHTML = top() + h + '<div class="spp-card spp-empty">' + ic('medal') + '<p>ยังไม่มีรางวัลหรือกิจกรรม</p></div></main>'; return; }
    h += '<div class="spp-pill">' + tabs.map(function (t) { return '<button type="button" data-al-tab="' + t[0] + '" class="' + (AL.tab === t[0] ? 'on' : '') + '">' + ic(t[1]) + ' ' + t[2] + ' ' + t[3] + '</button>'; }).join('') + '</div><div id="sppAll"></div></main>';
    root.innerHTML = top() + h; paintAll();
  }
  function paintAll() {
    var el = document.getElementById('sppAll'), p = A, h = '', list, more;
    if (AL.tab === 'aw') {
      var cohs = (p.cohortLabels || []).filter(function (c) { return p.awards.some(function (a) { return (a.cohorts || []).indexOf(c) !== -1; }); });
      var lvs = LVO.filter(function (l) { return p.awards.some(function (a) { return lvGroup(a) === l; }); });
      if (cohs.length > 1) h += '<div class="spp-pill sm"><button type="button" data-al-coh="" class="' + (AL.coh ? '' : 'on') + '">ทุกรุ่น</button>' + cohs.map(function (c) { return '<button type="button" data-al-coh="' + esc(c) + '" class="' + (AL.coh === c ? 'on' : '') + '">' + esc(c) + '</button>'; }).join('') + '</div>';
      if (lvs.length > 1) h += '<div class="spp-pill sm"><button type="button" data-al-lv="" class="' + (AL.lv ? '' : 'on') + '">ทุกระดับ</button>' + lvs.map(function (l) { return '<button type="button" data-al-lv="' + esc(l) + '" class="' + (AL.lv === l ? 'on' : '') + '">' + esc(l) + '</button>'; }).join('') + '</div>';
      list = awList(); more = list.length - AL.n;
      h += list.length ? '<div class="spp-fx all">' + list.slice(0, AL.n).map(function (a, i) { return frame(a, i, 'a'); }).join('') + '</div>' : '<div class="spp-card spp-empty"><p>ไม่มีรายการในตัวกรองนี้</p></div>';
      h += '<p class="spp-note c">' + ic('circle-info') + ' แสดง ' + Math.min(AL.n, list.length) + ' จาก ' + list.length + ' รายการ</p>';
    } else if (AL.tab === 'alb') {
      list = p.albums; more = list.length - AL.n;
      h += '<div class="spp-g3">' + list.slice(0, AL.n).map(albCard).join('') + '</div>';
    } else {
      list = p.pride; more = list.length - AL.n;
      h += '<div class="spp-pog">' + list.slice(0, AL.n).map(function (x, i) { return poster(x, i, 'a'); }).join('') + '</div>';
    }
    if (more > 0) h += '<button type="button" class="spp-morebtn" data-al-more>แสดงเพิ่ม ' + Math.min(more, PAGE[AL.tab]) + ' รายการ (เหลือ ' + more + ') ' + ic('chevron-down') + '</button>';
    el.innerHTML = h;
    if (AL.tab === 'alb' && typeof loadManagedCovers === 'function') loadManagedCovers(el, p.albums.slice(0, AL.n), true);
  }

  // ---------- ภาพขยาย ----------
  function openImg(fid, title, sub, tall) {
    clearTimeout(parTimer);
    mb.innerHTML = '<div class="spp-lb' + (tall ? ' t' : '') + '">' + dImg(fid, 1600, title) + '</div><h3 style="margin-top:10px">' + esc(title) + '</h3>' + (sub ? '<p class="spp-mut">' + esc(sub) + '</p>' : '');
    showModalEl(modal);
  }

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
  // รูปจาก Drive โหลดไม่ขึ้น = ลองอีกลิงก์ 1 ครั้ง
  root.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.getAttribute('data-fallback')) { var f = t.getAttribute('data-fallback'); t.removeAttribute('data-fallback'); t.src = f; } }, true);
  mb.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.getAttribute('data-fallback')) { var f = t.getAttribute('data-fallback'); t.removeAttribute('data-fallback'); t.src = f; } }, true);
  root.addEventListener('click', function (e) {
    var t;
    if (e.target.closest('[data-spp-theme]')) { setTheme(!isDark()); return; }
    if (e.target.closest('[data-spp-par]')) { openPar(null); return; }
    if (e.target.closest('[data-spp-more]')) { document.getElementById('sppT').innerHTML = D.teachers.map(tc).join(''); return; }
    if ((t = e.target.closest('[data-yt]'))) { var v = t.getAttribute('data-yt'), w = document.createElement('div'); w.className = 'spp-vf'; w.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v) + '?autoplay=1&rel=0" title="คลิปแนะนำโครงการ" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'; t.replaceWith(w); return; }
    if ((t = e.target.closest('[data-fx]'))) { var q = t.getAttribute('data-fx').split('|'), a = q[0] === 'f' ? D.featured[+q[1]] : awList()[+q[1]]; if (a && a.f) openImg(a.f, awTitle(a), [a.activity !== a.competition ? a.activity : '', a.level, thD(a.date)].filter(Boolean).join(' · ')); return; }
    if ((t = e.target.closest('[data-px]'))) { var r = t.getAttribute('data-px').split('|'), x = r[0] === 'p' ? D.pride[+r[1]] : A.pride[+r[1]]; if (x) openImg(x.f, x.place, [x.coh, x.y ? 'ปีการศึกษา ' + x.y : '', x.cap].filter(Boolean).join(' · '), true); return; }
    if ((t = e.target.closest('[data-al-tab]'))) { AL.tab = t.getAttribute('data-al-tab'); AL.n = PAGE[AL.tab]; root.querySelectorAll('[data-al-tab]').forEach(function (b) { b.classList.toggle('on', b === t); }); paintAll(); return; }
    if ((t = e.target.closest('[data-al-coh]'))) { AL.coh = t.getAttribute('data-al-coh'); AL.n = PAGE.aw; paintAll(); return; }
    if ((t = e.target.closest('[data-al-lv]'))) { AL.lv = t.getAttribute('data-al-lv'); AL.n = PAGE.aw; paintAll(); return; }
    if (e.target.closest('[data-al-more]')) { AL.n += PAGE[AL.tab]; paintAll(); return; }
    if (e.target.closest('a,button')) return;
    if ((t = e.target.closest('[data-go]'))) location.href = t.getAttribute('data-go');
  });
  boot();
})();
