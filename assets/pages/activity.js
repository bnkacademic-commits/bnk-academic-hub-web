/* 2.43.0: หน้าสาธารณะ "กิจกรรมโรงเรียน" (activity.html · ไม่ต้องล็อกอิน)
 * ?e=<id> = หน้างาน · #i=<itemId> = รายละเอียดกิจกรรมย่อย + สมัคร (เลือกห้อง → เลือกชื่อ → ยืนยัน) */
(function () {
  mountFooter({ compact: true });
  applyBranding();
  var root = document.getElementById('acRoot');
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var DW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
  var KIND = { single: 'เดี่ยว', team: 'ทีม', none: 'ไม่ต้องสมัคร' };
  var D = null, FLT = 'all', REG = null, DONE = null, SCHOOL = '';
  var evId = new URLSearchParams(location.search).get('e') || '';
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function d8(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function thD(s, dow) { if (!s) return ''; var d = d8(s); return (dow ? DW[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MS[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  function thShort(s) { if (!s) return ''; var d = d8(s); return d.getDate() + ' ' + MS[d.getMonth()]; }
  function thRange(a, b) { if (!b || b === a) return thD(a, true); var x = d8(a), y = d8(b); return x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? x.getDate() + '–' + y.getDate() + ' ' + MS[y.getMonth()] + ' ' + (y.getFullYear() + 543) : thD(a) + ' – ' + thD(b); }
  function thDT(s) { return s ? thShort(s.slice(0, 10)) + ' ' + (d8(s.slice(0, 10)).getFullYear() + 543) + ' ' + s.slice(11, 16) + ' น.' : ''; }
  function lvTxt(L) { if (!L || !L.length || L.length === 6) return 'ทุกระดับ'; var s = L.join(''); if (s === '123') return 'ม.ต้น'; if (s === '456') return 'ม.ปลาย'; if (L.length > 1 && +L[L.length - 1] - +L[0] === L.length - 1) return 'ม.' + L[0] + '–ม.' + L[L.length - 1]; return L.map(function (x) { return 'ม.' + x; }).join(', '); }
  var RS = ['ชนะเลิศ', 'รองชนะเลิศอันดับ 1', 'รองชนะเลิศอันดับ 2', 'รองชนะเลิศอันดับ 3', 'ชมเชย'];
  function resTag(v) { var i = RS.indexOf(v); return '<span class="ev-res r' + (i < 0 ? 4 : i) + '">' + (i >= 0 && i < 4 ? ic(i === 0 ? 'fa-trophy' : 'fa-medal') + ' ' : '') + esc(v) + '</span>'; }
  function unit(it) { return it.kind === 'team' ? 'ทีม' : 'คน'; }
  function stateTag(it) {
    if (it.state === 'open') return '<span class="ev-sp sp-o">' + (it.regTo ? 'เปิดรับสมัคร ถึง ' + esc(thShort(it.regTo.slice(0, 10))) : 'เปิดรับสมัคร') + '</span>';
    if (it.state === 'soon') return '<span class="ev-sp sp-s">เปิดรับ ' + esc(thShort(it.regFrom.slice(0, 10))) + ' ' + esc(it.regFrom.slice(11, 16)) + ' น.</span>';
    if (it.state === 'full') return '<span class="ev-sp sp-f">เต็มแล้ว</span>';
    if (it.state === 'closed') return '<span class="ev-sp sp-c">ปิดรับสมัครแล้ว</span>';
    return '';
  }
  function quotaTag(it) {
    if (it.kind === 'none') return '';
    if (it.quotaTotal && it.state === 'open') { var left = it.quotaTotal - it.n; if (left <= Math.max(3, Math.ceil(it.quotaTotal * .2))) return '<span class="ev-sp sp-f">เหลือ ' + left + ' ' + unit(it) + '</span>'; }
    if (it.quotaRoom) return '<span class="ev-sp sp-q">ห้องละ ' + it.quotaRoom + ' ' + unit(it) + '</span>';
    return '';
  }

  // ---------- รายการงาน ----------
  async function showList() {
    document.title = 'กิจกรรมโรงเรียน';
    try { var r = await apiCall('publicEvList', {}); } catch (e) { root.innerHTML = '<div class="error-box" style="margin-top:20px">' + esc(e.message) + '</div>'; return; }
    var L = r.events || [], up = L.filter(function (e) { return e.dateTo >= r.today; }), past = L.filter(function (e) { return e.dateTo < r.today; }).reverse();
    function row(e, p) { return '<a class="ac-ev' + (p ? ' past' : '') + '" href="activity.html?e=' + encodeURIComponent(e.id) + '" style="--ec:' + esc(e.color) + '"><span class="bn">' + (e.icon ? esc(e.icon) : ic('fa-calendar-day')) + '</span><span class="t"><b>' + esc(e.title) + '</b><small>' + ic('fa-calendar') + ' ' + esc(thRange(e.dateFrom, e.dateTo)) + (e.place ? ' · ' + esc(e.place) : '') + '</small>' + (e.items ? '<small>' + e.items + ' กิจกรรมย่อย / การแข่งขัน</small>' : '') + '</span></a>'; }
    root.innerHTML = '<div class="ac-pagehead"><h1>' + ic('fa-calendar-day') + ' กิจกรรมโรงเรียน</h1><p>กิจกรรมที่กำลังจะมาถึง · กดเพื่อดูรายละเอียดและสมัคร</p></div>' +
      (up.length ? up.map(function (e) { return row(e); }).join('') : '<div class="ac-empty">' + ic('fa-calendar-xmark') + 'ยังไม่มีกิจกรรมที่กำลังจะมาถึง</div>') +
      (past.length ? '<div class="ac-h"><h2>เพิ่งจบไป</h2></div>' + past.map(function (e) { return row(e, 1); }).join('') : '');
  }

  // ---------- หน้างาน ----------
  async function load() {
    try { D = await apiCall('publicEvGet', { id: evId }); }
    catch (e) { root.innerHTML = '<div class="ac-empty">' + ic('fa-circle-exclamation') + esc(e.message) + '<div style="margin-top:14px"><a href="activity.html">ดูกิจกรรมทั้งหมด</a></div></div>'; return false; }
    document.title = D.ev.title + ' — กิจกรรมโรงเรียน';
    document.documentElement.style.setProperty('--ec', D.ev.color || '#2563eb');
    return true;
  }
  function route() {
    var m = /^#i=([\w-]+)/.exec(location.hash || ''), it = m && D ? D.items.filter(function (x) { return x.id === m[1]; })[0] : null;
    if (it) showItem(it); else showEvent();
  }
  function showEvent() {
    var e = D.ev, its = D.items;
    var open = its.filter(function (x) { return x.state === 'open'; }).length;
    var hasJ = its.some(function (x) { return !x.levels.length || x.levels.some(function (l) { return l <= '3'; }); }), hasS = its.some(function (x) { return !x.levels.length || x.levels.some(function (l) { return l >= '4'; }); });
    var chips = [['all', 'ทั้งหมด']]; if (open) chips.push(['open', 'เปิดรับสมัคร ' + open]); if (hasJ && hasS) { chips.push(['j', 'ม.ต้น']); chips.push(['s', 'ม.ปลาย']); }
    var shown = its.filter(function (x) {
      if (FLT === 'open') return x.state === 'open';
      if (FLT === 'j') return !x.levels.length || x.levels.some(function (l) { return l <= '3'; });
      if (FLT === 's') return !x.levels.length || x.levels.some(function (l) { return l >= '4'; });
      return true;
    });
    root.innerHTML = '<header class="ac-hero"><small>' + esc([SCHOOL, 'กิจกรรมโรงเรียน'].filter(Boolean).join(' · ')) + '</small>' + (e.icon ? '<span class="e">' + esc(e.icon) + '</span>' : '') + '<h1>' + esc(e.title) + '</h1>' + (e.sub ? '<p>' + esc(e.sub) + '</p>' : '') + '</header>' +
      '<div class="ac-card ac-info"><div>' + ic('fa-calendar-days') + '<span>' + esc(thRange(e.dateFrom, e.dateTo)) + (e.timeText ? ' · ' + esc(e.timeText) : '') + '</span></div>' + (e.place ? '<div>' + ic('fa-location-dot') + '<span>' + esc(e.place) + '</span></div>' : '') + (e.host ? '<div>' + ic('fa-user-group') + '<span>' + esc(e.host) + '</span></div>' : '') +
      (e.info ? '<div>' + ic('fa-circle-info') + '<span class="ev-pre" style="margin:0">' + esc(e.info) + '</span></div>' : '') + '</div>' +
      (its.length ? '<div class="ac-h"><h2>กิจกรรมย่อย / การแข่งขัน</h2><small>' + its.length + ' รายการ</small></div>' +
        (chips.length > 1 ? '<div class="ac-chips">' + chips.map(function (c) { return '<button type="button" class="ac-chip' + (FLT === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' : '') +
        shown.map(function (it) {
          var meta = [lvTxt(it.levels), it.kind === 'none' ? 'ไม่ต้องสมัคร' : KIND[it.kind], it.date ? thShort(it.date) + (it.time ? ' ' + it.time : '') : ''].filter(Boolean).join(' · ');
          return '<a class="ac-item" href="#i=' + esc(it.id) + '" style="--ic:' + esc(it.color) + '"><span class="ev-iic">' + ic(it.icon) + '</span><span class="t"><b>' + esc(it.name) + '</b><small>' + esc(meta) + '</small><span class="ac-tags">' + (it.results && it.results.length ? '<span class="ev-sp sp-q">' + ic('fa-trophy') + ' ประกาศผลแล้ว</span>' : stateTag(it) + quotaTag(it)) + '</span></span></a>';
        }).join('') + (shown.length ? '' : '<div class="ac-empty" style="padding:20px">ไม่มีรายการในหมวดนี้</div>') : '') +
      (e.schedule && e.schedule.length ? '<div class="ac-h"><h2>กำหนดการ</h2></div><div class="ac-card ac-sched">' + e.schedule.map(function (s) { return '<div><b>' + esc(s.t) + '</b><span>' + esc(s.x) + '</span></div>'; }).join('') + '</div>' : '') +
      (D.album ? '<div class="ac-h"><h2>อัลบั้มรูป</h2><a href="photos.html">คลังรูปภาพ ' + ic('fa-chevron-right') + '</a></div><a class="ac-card ac-alb" href="' + esc(D.album.url || 'photos.html') + '" target="_blank" rel="noopener">' +
        (D.album.cover ? '<img src="' + esc(D.album.cover) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : '<span class="ph">' + ic('fa-images') + '</span>') + '<span><b>' + esc(D.album.title) + '</b><small>' + (D.album.photos ? D.album.photos + ' รูป' : 'ดูรูปบรรยากาศ') + (D.album.videos ? ' · ' + D.album.videos + ' วิดีโอ' : '') + '</small></span></a>' : '');
  }
  function showItem(it) {
    var reg = it.kind !== 'none', isTeam = it.kind === 'team', ref = REG && REG.id === it.id ? REG : (REG = { id: it.id, room: '', names: [], sel: [], team: '', ans: {}, rooms: null, loading: false });
    var info = [
      it.date ? [ 'fa-clock', thD(it.date, true) + (it.time ? ' · ' + it.time : '') ] : null,
      it.place ? ['fa-location-dot', it.place] : null,
      ['fa-user', (reg ? KIND[it.kind] + (isTeam ? ' ' + (it.teamMin === it.teamMax ? it.teamMin : it.teamMin + '–' + it.teamMax) + ' คน' : '') + ' · ' : '') + lvTxt(it.levels) + (it.quotaRoom ? ' · ห้องละ ' + it.quotaRoom + ' ' + unit(it) : '') + (it.quotaTotal ? ' · รับ ' + it.quotaTotal + ' ' + unit(it) : '')],
      it.teacherNames.length ? ['fa-chalkboard-user', 'ครูผู้รับผิดชอบ: ' + it.teacherNames.join(', ')] : null,
      it.prize ? ['fa-trophy', 'รางวัล: ' + it.prize] : null
    ].filter(Boolean);
    var h = '<button type="button" class="ac-back" data-back>' + ic('fa-chevron-left') + ' ' + esc(D.ev.title) + '</button>' +
      '<div class="ac-dh" style="--ic:' + esc(it.color) + '">' + stateTag(it) + '<h1>' + esc(it.name) + '</h1></div>' +
      '<div class="ac-card ac-dinfo" style="--ic:' + esc(it.color) + '">' + info.map(function (x) { return '<div>' + ic(x[0]) + '<span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
      (it.results && it.results.length ? '<div class="ac-h"><h2>' + ic('fa-trophy') + ' ผลการแข่งขัน</h2></div><div class="ac-card ac-res">' + it.results.map(function (g) { return '<div>' + resTag(g.result) + '<span class="n">' + (g.team ? '<b>' + esc(g.team) + '</b> · ' : '') + g.names.map(esc).join(', ') + '</span><span class="r">' + esc(g.room) + '</span></div>'; }).join('') + '</div>' : '') +
      (it.rules ? '<div class="ac-h"><h2>กติกา / รายละเอียด</h2></div><div class="ac-card ev-pre">' + esc(it.rules) + '</div>' : '');
    if (reg) {
      h += '<div class="ac-h"><h2>' + (it.kind === 'none' ? '' : 'สมัคร' + (isTeam ? 'ทีม' : 'แข่งขัน')) + '</h2></div><div class="ac-card ac-reg" style="--ic:' + esc(it.color) + '" id="acReg">' + regBox(it, ref) + '</div>';
      if (it.list.length) h += '<div class="ac-h"><h2>ผู้สมัครแล้ว</h2><small>' + it.n + ' ' + unit(it) + '</small></div><div class="ac-card"><ul class="ac-list">' + it.list.map(function (g) {
        return '<li><span class="r">' + esc(g.room) + '</span><span class="n">' + (g.team ? '<span class="tm">' + esc(g.team) + '</span> · ' : '') + g.names.map(esc).join(', ') + '</span></li>';
      }).join('') + '</ul></div>';
    }
    root.innerHTML = h; window.scrollTo(0, 0);
    if (reg && it.state === 'open' && !ref.rooms && !ref.loading) loadRooms(it, ref);
  }
  function regBox(it, ref) {
    if (DONE && DONE.id === it.id) return '<div class="ac-done">' + ic('fa-circle-check') + '<b>สมัครเรียบร้อยแล้ว</b><div>' + DONE.names.map(esc).join(', ') + ' · ' + esc(DONE.room) + '</div><div class="ac-note">ถ้าสมัครผิด แจ้งครูผู้รับผิดชอบเพื่อถอนชื่อ</div><button type="button" class="btn btn-ghost" data-again style="margin-top:10px">สมัครอีกคน</button></div>';
    if (it.state !== 'open') return '<div class="ac-closed">' + ic(it.state === 'soon' ? 'fa-hourglass-start' : it.state === 'full' ? 'fa-users-slash' : 'fa-lock') + (it.state === 'soon' ? 'เปิดรับสมัคร ' + esc(thDT(it.regFrom)) : it.state === 'full' ? 'รับสมัครเต็มแล้ว' : 'ปิดรับสมัครแล้ว') + '</div>';
    var taken = {}; it.list.forEach(function (g) { g.names.forEach(function (n) { taken[g.room + '|' + n] = 1; }); });
    var rn = ref.room ? roomName(ref.room) : '', roomFull = ref.room && it.quotaRoom && (it.byRoom[ref.room] || 0) >= it.quotaRoom;
    var h = '<label class="l" for="acRoom">1. เลือกห้อง</label><select id="acRoom"><option value="">' + (ref.rooms ? '— เลือกห้อง —' : 'กำลังโหลดรายชื่อห้อง...') + '</option>' + (ref.rooms || []).map(function (r) { return '<option value="' + esc(r.id) + '"' + (r.id === ref.room ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('') + '</select>';
    if (ref.room) {
      if (roomFull) h += '<div class="ac-closed" style="padding:12px 0 0">' + ic('fa-users-slash') + 'ห้อง ' + esc(rn) + ' สมัครครบ ' + it.quotaRoom + ' ' + unit(it) + ' แล้ว</div>';
      else {
        h += '<label class="l">2. ' + (isTeamOf(it) ? 'เลือกสมาชิกในทีม (' + (it.teamMin === it.teamMax ? it.teamMin : it.teamMin + '–' + it.teamMax) + ' คน)' : 'เลือกชื่อของคุณ') + '</label>';
        h += ref.names === null ? '<div class="pj-mut">กำลังโหลดรายชื่อ...</div>' : '<div class="ac-names">' + ref.names.map(function (n) {
          var t = taken[rn + '|' + n], on = ref.sel.indexOf(n) >= 0;
          return '<label class="ac-nm' + (t ? ' dis' : '') + '"><input type="' + (isTeamOf(it) ? 'checkbox' : 'radio') + '" name="acN" value="' + esc(n) + '"' + (on ? ' checked' : '') + (t ? ' disabled' : '') + '> <span>' + esc(n) + (t ? ' <small>สมัครแล้ว</small>' : '') + '</span></label>';
        }).join('') + '</div>';
        if (isTeamOf(it)) h += '<label class="l" for="acTeam">ชื่อทีม <small style="font-weight:500">(ไม่บังคับ)</small></label><input type="text" id="acTeam" maxlength="80" value="' + esc(ref.team) + '">';
        (it.fields || []).forEach(function (f, i) { h += '<label class="l" for="acF' + i + '">' + esc(f.l) + (f.req ? ' *' : '') + '</label><input type="text" id="acF' + i + '" data-fi="' + i + '" maxlength="300" value="' + esc(ref.ans[i] || '') + '">'; });
      }
    }
    if (it.quotaTotal) { var pct = Math.min(100, Math.round(it.n / it.quotaTotal * 100)); h += '<div class="ac-quota"><span>สมัครแล้ว ' + it.n + ' / ' + it.quotaTotal + ' ' + unit(it) + '</span>' + (ref.room && it.quotaRoom ? '<span>ห้อง ' + esc(rn) + ' ' + ((it.byRoom[ref.room] || 0) >= it.quotaRoom ? 'ครบแล้ว' : 'ยังว่าง') + '</span>' : '') + '</div><div class="ac-bar"><span style="width:' + pct + '%"></span></div>'; }
    else if (ref.room && it.quotaRoom) h += '<div class="ac-quota"><span>ห้อง ' + esc(rn) + ' สมัครแล้ว ' + (it.byRoom[ref.room] || 0) + ' / ' + it.quotaRoom + ' ' + unit(it) + '</span></div>';
    h += '<button type="button" class="ac-go" data-go' + (ref.room && !roomFull && ref.sel.length ? '' : ' disabled') + '>' + ic('fa-paper-plane') + ' ยืนยันการสมัคร</button><div class="ac-note">สมัครแล้วถ้าต้องการแก้ไขหรือถอนชื่อ แจ้งครูผู้รับผิดชอบ</div>';
    return h;
  }
  function isTeamOf(it) { return it.kind === 'team'; }
  function roomName(id) { var m = /^m(\d)_(\d+)$/.exec(id || ''); return m ? 'ม.' + m[1] + '/' + m[2] : id; }
  function curItem() { return D && REG ? D.items.filter(function (x) { return x.id === REG.id; })[0] : null; }
  function repaintReg() { var it = curItem(), box = document.getElementById('acReg'); if (it && box) box.innerHTML = regBox(it, REG); }
  async function loadRooms(it, ref) {
    ref.loading = true;
    try { var r = await apiCall('publicEvRooms', { itemId: it.id }); ref.rooms = r.rooms; }
    catch (e) { ref.rooms = []; showToast(e.message, true); }
    ref.loading = false; repaintReg();
  }
  root.addEventListener('change', async function (ev) {
    var t = ev.target, it = curItem(); if (!it) return;
    if (t.id === 'acRoom') {
      REG.room = t.value; REG.sel = []; REG.names = t.value ? null : []; repaintReg();
      if (!t.value) return;
      try { var r = await apiCall('publicEvRooms', { itemId: it.id, room: t.value }); if (REG.room === t.value) { REG.names = r.names; repaintReg(); } }
      catch (e) { REG.names = []; showToast(e.message, true); repaintReg(); }
      return;
    }
    if (t.name === 'acN') {
      if (isTeamOf(it)) {
        REG.sel = Array.prototype.map.call(root.querySelectorAll('input[name="acN"]:checked'), function (x) { return x.value; });
        if (REG.sel.length > it.teamMax) { t.checked = false; REG.sel = REG.sel.filter(function (x) { return x !== t.value; }); showToast('ทีมมีได้ไม่เกิน ' + it.teamMax + ' คน', true); }
      } else REG.sel = [t.value];
      var go = root.querySelector('[data-go]'); if (go) go.disabled = !REG.sel.length;
    }
  });
  root.addEventListener('input', function (ev) {
    var t = ev.target; if (!REG) return;
    if (t.id === 'acTeam') REG.team = t.value;
    if (t.hasAttribute('data-fi')) REG.ans[t.getAttribute('data-fi')] = t.value;
  });
  root.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-f]'))) { FLT = b.getAttribute('data-f'); showEvent(); return; }
    if (t.closest('[data-back]')) { history.pushState(null, '', location.pathname + location.search); DONE = null; route(); return; }
    if (t.closest('[data-again]')) { DONE = null; REG.sel = []; REG.team = ''; REG.ans = {}; repaintReg(); return; }
    if (!t.closest('[data-go]')) return;
    var it = curItem(); if (!it || !REG.sel.length) return;
    if (isTeamOf(it) && REG.sel.length < it.teamMin) { showToast('ทีมต้องมีอย่างน้อย ' + it.teamMin + ' คน', true); return; }
    var miss = (it.fields || []).filter(function (f, i) { return f.req && !String(REG.ans[i] || '').trim(); })[0];
    if (miss) { showToast('กรุณากรอก "' + miss.l + '"', true); return; }
    var who = REG.sel.map(esc).join('<br>');
    if (!(await askConfirm('<div style="text-align:center"><b>' + esc(it.name) + '</b><br><br>' + who + '<br><span style="color:var(--text-muted)">' + esc(roomName(REG.room)) + (REG.team ? ' · ทีม ' + esc(REG.team) : '') + '</span><br><br>ยืนยันที่จะสมัครใช่ไหม?</div>', 'ยืนยันการสมัคร'))) return;
    var r = await withProgress('กำลังสมัคร', function () { return apiCall('publicEvReg', { itemId: it.id, room: REG.room, names: REG.sel, team: REG.team, answers: REG.ans }); }, { successLabel: 'สมัครเรียบร้อย' });
    if (!r.ok) {
      try { D = await apiCall('publicEvGet', { id: evId }); var n = curItem(); if (n) { REG.sel = []; showItem(n); } } catch (e) { /* ข้าม */ }
      return;
    }
    D = r.data; DONE = { id: it.id, names: REG.sel.slice(), room: roomName(REG.room) }; REG.sel = []; REG.team = ''; REG.ans = {};
    var nit = curItem(); if (nit) showItem(nit);
  });
  window.addEventListener('hashchange', function () { if (D) { DONE = null; route(); } });
  window.addEventListener('popstate', function () { if (D) route(); });
  (async function () {
    if (!evId) return showList();
    try { var ss = await getSiteSettings(); SCHOOL = (ss && ss.schoolName) || ''; } catch (e) { SCHOOL = ''; }
    if (await load()) route();
  })();
})();
