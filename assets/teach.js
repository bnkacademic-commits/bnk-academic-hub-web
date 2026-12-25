/* วิชาที่สอน (1.99) — หน้า teach.html · แยกไฟล์จาก api.js
 * สรุปการเช็คชื่อรายวิชา (ตั้งแต่ต้นภาคเรียนถึงวันนี้) · คาบที่ยังไม่เช็ค = บันทึกย้อนหลัง · คาบที่เช็คแล้ว = แก้ไขได้ (มีประวัติ)
 * ข้อมูลอยู่ที่เว็บเช็คชื่อ — อ่าน/เขียนผ่าน Worker ↔ Worker · เว็บเช็คชื่อตรวจสิทธิ์ซ้ำอีกชั้น */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('teach'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('cbBody'), tabsEl = document.getElementById('cbTabs');
  var ATT_OK = (session.role === 'admin' && !session.hasHub) || !!session.isSysAdmin || !!session.attView; // 2.10.0: การเช็คชื่อประจำสัปดาห์ = Super Admin + แอดมินระบบ · 2.11.1: + ครูที่ Super Admin ให้สิทธิ์ดู
  var B = null, S = null, st = { sub: '', forUser: '', view: location.hash === '#miss' ? 'miss' : 'slots', page: location.hash === '#subs' ? 'subs' : location.hash === '#week' ? 'week' : location.hash === '#att' && ATT_OK ? 'att' : location.hash === '#interns' ? 'interns' : 'teach', wk: '', ty: '' };
  function TY(o) { return st.ty ? Object.assign(o || {}, { ty: st.ty }) : (o || {}); } // 2.44.0: ภาคเรียนที่เลือกดู
  // 2.02.0: แท็บ "นักศึกษาฝึกสอน" (ครูพี่เลี้ยง) — แสดงเมื่อมีนักศึกษาในความดูแล
  var MENT = null;
  async function mountAtt() { tabsEl.innerHTML = pageTabs(); body.innerHTML = '<div class="card xw-card" id="tcAtt"><div class="loading">กำลังโหลด...</div></div>'; try { if (!window.mountExecWeekly) await loadScriptOnce('assets/weekly.js?v=' + APP_VERSION); window.mountExecWeekly(document.getElementById('tcAtt')); } catch (e) { body.innerHTML = '<div class="card"><div class="error-box">' + esc(e.message) + '</div></div>'; } }
  function mountInterns() { location.href = 'interns.html'; } // 2.11.0: ย้ายไปหน้า "นักศึกษาฝึกสอน" (interns.html)
  if (session.role !== 'intern') apiCall('internMine', {}).then(function (r) { if (r && r.interns && r.interns.length) { MENT = r; if (st.page === 'interns') mountInterns(); else if (!B) tabsEl.innerHTML = pageTabs(); else renderTabs(); } else if (st.page === 'interns') { st.page = 'teach'; boot(); } }, function () { if (st.page === 'interns') { st.page = 'teach'; boot(); } });
  var STATUS = ['มา', 'สาย', 'ลาป่วย', 'ลากิจ', 'ขาด', 'โดดเรียน'], SCOLOR = { 'มา': '#10b981', 'ร่วมกิจกรรม': '#06b6d4', 'สาย': '#f59e0b', 'ลาป่วย': '#3b82f6', 'ลากิจ': '#6366f1', 'ขาด': '#f43f5e', 'โดดเรียน': '#9333ea' };
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], DW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  var TIMES = { '-2': '07.30', '0': '08.00', '1': '08.30', '2': '09.20', '3': '10.20', '4': '11.10', '5': '13.00', '6': '13.50', '7': '14.40', '8': '15.30' };
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function plabel(p) { return Number(p) === -2 ? 'A' : Number(p) === 0 ? 'B' : String(p); }
  function dP(ds) { var p = String(ds || '').split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function thD(ds) { var d = dP(ds); return DW[d.getDay()] + ' ' + d.getDate() + ' ' + MS[d.getMonth()]; }
  function err(m) { return '<div class="cb-err"><i class="fa-solid fa-circle-exclamation"></i> ' + esc(m) + '</div>'; }
  function modal(title, html, actions) { var mb = document.getElementById('cbModalBody'), ma = document.getElementById('cbModalActions'); mb.onclick = null; ma.onclick = null; document.getElementById('cbModalTitle').innerHTML = title; mb.innerHTML = html; ma.innerHTML = (actions || '') + '<button type="button" class="btn btn-ghost btn-close" data-cb-close>ปิด</button>'; showModalEl(document.getElementById('cbModal')); }
  function closeModal() { hideModalEl(document.getElementById('cbModal')); }
  // 2.12.1: กด Back ระหว่างเช็คชื่อที่ยังไม่บันทึก = ถามก่อนปิด
  var tcSig0 = null;
  if (window.BackNav) BackNav.guard(document.getElementById('cbModal'), function () { var mb = document.getElementById('cbModalBody'); return tcSig0 !== null && !!mb.querySelector('#tcRows') && BackNav.sig(mb) !== tcSig0; }, 'ยังไม่ได้บันทึกการเช็คชื่อ ปิดเลยไหม?');
  document.getElementById('cbModal').addEventListener('click', function (e) { if (e.target.closest('[data-cb-close]')) closeModal(); });
  var qs = new URLSearchParams(location.search), deep = qs.get('subject') ? { sub: qs.get('subject'), date: qs.get('date') || '', period: qs.get('period') } : null;

  var cache = {}, loadTok = 0, PAL = ['#2563eb', '#059669', '#db2777', '#ea580c', '#7c3aed', '#0891b2', '#ca8a04', '#dc2626', '#4f46e5', '#0d9488'];
  function thDate(ds) { var d = dP(ds); return d.getDate() + ' ' + MS[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  function lastDay(W, today) { return W.to && W.to < today ? W.to : today; }
  // 2.00.3: เนื้อหาเดิมคงไว้ระหว่างโหลด (ไม่กระพริบ) · "กำลังโหลด" ขึ้นเมื่อเกิน 300 ms
  function slowLoading(el, msg) { return setTimeout(function () { el.innerHTML = '<div class="loading">' + msg + '</div>'; }, 300); }
  function layout() { if (!document.getElementById('tcCards')) body.innerHTML = '<div id="tcCards"></div><div id="tcMain"></div>'; }
  async function boot() {
    layout();
    var main = document.getElementById('tcMain'), tok = ++loadTok, t = slowLoading(main, 'กำลังโหลดวิชาจากเว็บเช็คชื่อ...');
    var nb; try { nb = await apiCall('teachBoot', TY(st.forUser ? { forUser: st.forUser } : {})); } catch (e) { clearTimeout(t); main.innerHTML = err(e.message); return; } clearTimeout(t);
    if (tok !== loadTok) return;
    B = nb; cache = {};
    renderTabs();
    var cards = document.getElementById('tcCards');
    if (!B.linked || !B.term) { cards.innerHTML = ''; main.innerHTML = '<div class="card cb-empty"><i class="fa-solid fa-link-slash"></i><p>' + esc(B.reason || 'บัญชีนี้ยังไม่ได้ผูกกับรายชื่อครูในเว็บเช็คชื่อ — ติดต่อผู้ดูแลเว็บเช็คชื่อ') + '</p></div>'; return; }
    if (!B.subjects.length) { renderCards(); main.innerHTML = '<div class="card cb-empty"><i class="fa-solid fa-book"></i><p>ไม่พบวิชาที่สอนในภาคเรียนนี้</p></div>'; return; }
    var own = B.subjects.filter(function (s) { return !s.substituteOnly; });
    if (deep && B.subjects.some(function (s) { return s.id === deep.sub; })) st.sub = deep.sub;
    if (!st.sub || !B.subjects.some(function (s) { return s.id === st.sub; })) st.sub = (own[0] || B.subjects[0]).id;
    if (st.page === 'subs' && !subsOk()) st.page = 'teach';
    if (!own.length && subsOk() && st.page === 'teach') st.page = 'subs'; // 2.19.0: มีแต่คาบสอนแทน
    if (st.page === 'week') { renderTabs(); renderWeek(); return; }
    if (st.page === 'subs') { renderTabs(); renderSubs(); return; }
    renderCards();
    await loadSub();
  }
  // 2.19.0: แท็บแจ้งไปราชการ / ลา เอาออก (ใช้หน้า "แจ้งลา / ไปราชการ") · แท็บ "คาบสอนแทน" แยกจากวิชาที่สอน
  function subsOk() { return !!(B && B.subs && B.subs.length); }
  function subsWait() { return (B && B.subs || []).filter(function (x) { return !subChecked(x) && x.date <= (B.today || ''); }).length; }
  // 2.01.0: แท็บ "ตารางสอนรายสัปดาห์" (แบบหน้าเช็คชื่อ) — แสดงเมื่อมีวิชาที่สอน
  function pageTabs() { var tabs = [['teach', 'fa-book-open', 'วิชาที่สอน']]; if (!B || (B.subjects && B.subjects.length)) tabs.push(['week', 'fa-table-cells', 'ตารางสอนรายสัปดาห์']); if (subsOk()) { var nw = subsWait(); tabs.splice(1, 0, ['subs', 'fa-people-arrows', 'คาบสอนแทน' + (nw ? ' <span class="tc-badge">' + nw + '</span>' : '')]); } if (MENT && MENT.interns.length) tabs.push(['interns', 'fa-user-graduate', 'นักศึกษาฝึกสอน (' + MENT.interns.length + ')']); if (ATT_OK) tabs.push(['att', 'fa-clipboard-check', 'การเช็คชื่อประจำสัปดาห์']); if (tabs.length < 2) return ''; return '<span class="tc-pages">' + tabs.map(function (x) { return '<button type="button" class="cb-seg' + (st.page === x[0] ? ' on' : '') + '" data-tc-page="' + x[0] + '"><i class="fa-solid ' + x[1] + '"></i> ' + x[2] + '</button>'; }).join('') + '</span>'; }
  function renderTabs() {
    if (st.page === 'week' || st.page === 'subs') { tabsEl.innerHTML = (B && B.admin && B.teachers && B.teachers.length ? '<div class="cb-tools"><span class="cb-mut">ของ ' + esc(B.teacherName || '') + '</span></div>' : '') + pageTabs(); return; }
    var h = (B.admin && B.teachers && B.teachers.length ? '<label class="cb-mut" for="tcFor">ดูวิชาของ</label> <select id="tcFor" class="cb-search">' + (B.isSuper ? '<option value="">— เลือกครู —</option>' : '') + B.teachers.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === B.forUser ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' : '');
    if (B.isSuper && B.term) h += ' <button type="button" class="btn btn-secondary btn-sm" data-tc-win><i class="fa-solid fa-calendar-days"></i> ตั้งระยะเวลาการเช็คชื่อ</button>';
    tabsEl.innerHTML = (h ? '<div class="cb-tools">' + h + '</div>' : '') + pageTabs(); // 2.02.6: ตัวเลือกครู / ปุ่มตั้งค่า = แถวของตัวเอง แยกจากแท็บ
  }
  tabsEl.addEventListener('change', function (e) { if (e.target.id === 'tcFor') { st.forUser = e.target.value; st.sub = ''; boot(); } });
  tabsEl.addEventListener('click', function (e) {
    if (e.target.closest('[data-tc-win]')) { location.href = 'settings.html#attWinCard'; return; } // 2.12.4: ตั้งที่ ตั้งค่าระบบ › ทั่วไป › ระยะเวลาการเช็คชื่อ
    var pg = e.target.closest('[data-tc-page]'); if (!pg || pg.getAttribute('data-tc-page') === st.page) return;
    st.page = pg.getAttribute('data-tc-page'); try { history.replaceState(null, '', st.page === 'subs' ? '#subs' : st.page === 'week' ? '#week' : st.page === 'interns' ? '#interns' : st.page === 'att' ? '#att' : location.pathname + location.search); } catch (x) { /* ข้าม */ }
    if (st.page === 'interns') { mountInterns(); return; }
    if (st.page === 'att') { mountAtt(); return; }
    if (st.page === 'subs') { if (B && B.linked && B.term) { renderTabs(); renderSubs(); } else { body.innerHTML = ''; boot(); } }
    else if (st.page === 'week') { if (B && B.linked && B.term) { renderTabs(); renderWeek(); } else { body.innerHTML = ''; boot(); } }
    else if (B && B.linked && B.term && B.subjects.length) { body.innerHTML = ''; layout(); renderTabs(); renderCards(); loadSub(); } // 2.00.5: วาดจากข้อมูลเดิม ไม่โหลดใหม่ (ไม่กระพริบ)
    else { body.innerHTML = ''; boot(); }
  });
  // ---------- สถานะของแต่ละวิชา (การ์ด) ----------
  function statusOf(sj) {
    var keys = {}; ((B.checked || {})[sj.id] || []).forEach(function (k) { keys[k] = 1; });
    var allowed = null; if (sj.substituteOnly) { allowed = {}; (B.subs || []).forEach(function (x) { if (x.subjectId === sj.id) allowed[x.date + '|' + x.period] = 1; }); }
    var O = buildOccs(sj, function (k) { return keys[k] ? 1 : null; }, B.holidays, B.blocks, B.window.from, lastDay(B.window, B.today), allowed, B.leaves);
    var need = O.filter(function (o) { return !o.off && !o.act; }), miss = need.filter(function (o) { return !o.rec; }).length;
    return need.length ? (miss ? { c: 'wait', t: 'ค้าง ' + miss } : { c: 'ok', t: 'ครบ' }) : { c: 'off', t: 'ยังไม่ถึง' };
  }
  var SYS_IC = { 'เข้าแถว': 'flag', 'โฮมรูม': 'house-user', 'เขตพื้นที่': 'map-location-dot' };
  // 2.44.0: เลือกภาคเรียน (ภาคปัจจุบัน + ย้อนหลังไม่เกิน 1 ปี)
  function termPick() {
    var T = (B && B.terms) || [], v = B.term.year + '-' + B.term.term;
    if (T.length < 2) return 'ภาคเรียนที่ ' + esc(B.term.term) + '/' + esc(B.term.year);
    return '<select class="tc-tysel" data-tc-ty aria-label="ภาคเรียน">' + T.map(function (x) { var k = x.y + '-' + x.t; return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>ภาคเรียนที่ ' + x.t + '/' + x.y + (x.cur ? ' (ปัจจุบัน)' : '') + '</option>'; }).join('') + '</select>';
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.matches || !t.matches('[data-tc-ty]')) return;
    var cur = (B.terms || []).filter(function (x) { return x.cur; })[0];
    st.ty = cur && t.value === cur.y + '-' + cur.t ? '' : t.value; B = null; S = null; st.sub = ''; Object.keys(cache).forEach(function (k) { delete cache[k]; }); boot();
  });
  function renderCards() {
    var el = document.getElementById('tcCards'); if (!el) return;
    var sys = B.subjects.filter(function (s) { return s.system; }), reg = B.subjects.filter(function (s) { return !s.system && !s.substituteOnly; }); // 2.19.0: คาบสอนแทนอยู่แท็บ "คาบสอนแทน"
    var groups = [], gmap = {};
    reg.forEach(function (s) { var k = (s.code || '') + '|' + s.name; if (!gmap[k]) { gmap[k] = { code: s.code, name: s.name, list: [] }; groups.push(gmap[k]); } gmap[k].list.push(s); });
    var W = B.window, h = '<div class="card tc-card"><h3>วิชาที่สอน · ' + termPick() + (B.teacherName ? ' · ' + esc(B.teacherName) : '') + '</h3>' +
      (B.past ? '<div class="tc-past"><i class="fa-solid fa-box-archive"></i> ดูย้อนหลัง ภาคเรียนที่ ' + esc(B.term.term) + '/' + esc(B.term.year) + ' — ดูได้อย่างเดียว แก้ไขไม่ได้</div>' :
      '<p class="cb-mut tc-win"><i class="fa-solid fa-calendar-check"></i> ระยะเวลาการเช็คชื่อ ' + thDate(W.from) + ' – ' + (W.to ? thDate(W.to) : 'วันนี้') + (W.set ? '' : ' (ยังไม่ได้ตั้ง · ใช้วันเริ่มภาคเรียน)') + ' · กดวิชา/ห้องเพื่อดูและบันทึก</p>');
    if (sys.length) {
      var rooms = {}; sys.forEach(function (s) { rooms[s.room] = 1; });
      h += '<div class="tc-sec"><i class="fa-solid fa-user-group"></i> คาบระบบ · ครูที่ปรึกษา ' + esc(Object.keys(rooms).join(', ')) + '</div><div class="tc-sys">' + sys.map(function (s) {
        var x = statusOf(s), photo = (s.system === 'homeroom' && B.features.homeroom) || (s.system === 'zone' && B.features.zone);
        return '<button type="button" class="tc-sc' + (s.id === st.sub ? ' on' : '') + '" data-sub="' + esc(s.id) + '"><span class="ic"><i class="fa-solid fa-' + (SYS_IC[s.name] || 'clipboard-check') + '"></i></span><span class="tx"><b>' + esc(s.name) + (Object.keys(rooms).length > 1 ? ' ' + esc(s.room) : '') + '</b><small>' + s.schedules.length + ' คาบ/สัปดาห์' + (photo ? ' · ต้องมีรูป' : '') + '</small></span><span class="tc-st ' + x.c + '">' + x.t + '</span></button>';
      }).join('') + '</div>';
    }
    if (groups.length) {
      h += '<div class="tc-sec"><i class="fa-solid fa-book-open"></i> รายวิชาที่สอน <small>· ' + groups.length + ' วิชา ' + reg.length + ' ห้อง</small></div><div class="tc-subj">' + groups.map(function (g, i) {
        var per = g.list.map(function (s) { return s.schedules.length; }), same = per.every(function (n) { return n === per[0]; });
        return '<div class="tc-sj" style="--c:' + PAL[i % PAL.length] + '"><div class="hd"><span class="code' + (g.code ? '' : ' none') + '">' + esc(g.code || 'ไม่มีรหัส') + '</span><div class="nm">' + esc(g.name) + '</div></div>' +
          '<div class="meta">' + (same ? per[0] + ' คาบ/สัปดาห์' + (g.list.length > 1 ? 'ต่อห้อง' : '') : 'จำนวนคาบต่างกันตามห้อง') + '</div><div class="rooms">' + g.list.map(function (s) {
            var x = statusOf(s);
            return '<button type="button" class="tc-rm' + (s.id === st.sub ? ' on' : '') + '" data-sub="' + esc(s.id) + '">' + esc(s.room) + ' <span class="tc-st ' + x.c + '">' + x.t + '</span></button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
    }
    el.innerHTML = h + '</div>';
  }
  async function loadSub() {
    var main = document.getElementById('tcMain'), id = st.sub, tok = ++loadTok;
    document.querySelectorAll('#tcCards [data-sub]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-sub') === id); });
    if (cache[id]) { S = cache[id]; _occ = null; render(); return; }
    var t = slowLoading(main, 'กำลังโหลดการเช็คชื่อ...');
    var ns; try { ns = await apiCall('teachSubject', TY(Object.assign({ subjectId: id }, st.forUser ? { forUser: st.forUser } : {}))); } catch (e) { clearTimeout(t); if (tok === loadTok) main.innerHTML = err(e.message); return; }
    clearTimeout(t);
    if (!ns || !ns.subject) { if (tok === loadTok) main.innerHTML = err('ไม่พบข้อมูลวิชานี้ในเว็บเช็คชื่อ — วิชาอาจถูกลบหรือย้ายภาคเรียน ลองกดรีเฟรช หรือเลือกภาคเรียนให้ตรง'); return; } // 2.54.5: กันหน้าพัง
    cache[id] = ns; if (tok !== loadTok) return;
    S = ns; _occ = null; render();
    if (deep && deep.sub === st.sub && deep.date) { var o = occs().filter(function (x) { return x.date === deep.date && String(x.period) === String(deep.period); })[0]; deep = null; if (o) openOcc(o); }
  }
  // ---------- 2.00.3: Super Admin ตั้งช่วงวันที่เช็คย้อนหลัง ----------
  function openWindowCfg() {
    var W = B.window;
    modal('<i class="fa-solid fa-calendar-days"></i> ช่วงวันที่เช็คย้อนหลังได้ · ภาคเรียนที่ ' + esc(B.term.term) + '/' + esc(B.term.year),
      '<p class="cb-mut">ครูบันทึก/แก้การเช็คชื่อย้อนหลังในหน้า "วิชาที่สอน" ได้เฉพาะวันในช่วงนี้ (วันหยุดในปฏิทินไม่นับ) · ไม่ใส่วันปิดเรียน = ถึงวันนี้ · ตั้งภาคเรียนละครั้ง</p>' +
      '<div class="field-row"><div class="field"><label for="tcWFrom">วันเปิดเรียน</label><input type="date" id="tcWFrom" value="' + esc(W.set ? W.from : '') + '" /></div><div class="field"><label for="tcWTo">วันปิดเรียน (ไม่บังคับ)</label><input type="date" id="tcWTo" value="' + esc(W.to || '') + '" /></div></div>' +
      (W.set ? '' : '<p class="cb-mut">ตอนนี้ใช้วันเริ่มภาคเรียนของระบบ (' + thDate(W.from) + ')</p>'),
      (W.set ? '<button type="button" class="btn btn-secondary" data-w-reset>ใช้ค่าเริ่มต้น</button>' : '') + '<button type="button" class="btn btn-success" data-w-save><i class="fa-solid fa-check"></i> บันทึก</button>');
    document.getElementById('cbModalActions').onclick = async function (e) {
      var reset = !!e.target.closest('[data-w-reset]'); if (!reset && !e.target.closest('[data-w-save]')) return;
      var from = reset ? '' : document.getElementById('tcWFrom').value, to = reset ? '' : document.getElementById('tcWTo').value;
      if (!reset && !from) { showToast('กรุณาเลือกวันเปิดเรียน', true); return; }
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('teachCfgSave', { from: from, to: to }); }, { successLabel: 'บันทึกช่วงวันที่แล้ว' });
      if (r.ok) { closeModal(); boot(); }
    };
  }
  // ---------- คาบในช่วงที่เช็คย้อนหลังได้ ----------
  // ---------- 2.01.0: ตารางสอนรายสัปดาห์ (จันทร์–ศุกร์ × คาบ) — ข้อมูลจาก teachBoot ไม่โหลดเพิ่ม ----------
  var WK_ORDER = [-2, 0, 1, 2, 3, 4, 5, 6, 7, 8], WK_ST = { ok: ['#ecfdf5', '#10b981', 'เช็คแล้ว'], no: ['#fef2f2', '#ef4444', 'ยังไม่เช็ค'], off: ['#f8fafc', '#cbd5e1', 'หยุดเรียน'], act: ['#f0f9ff', '#7dd3fc', 'กิจกรรม'], leave: ['#f1f5f9', '#94a3b8', 'ไปราชการ / ลา'], future: ['#ffffff', '#cbd5e1', 'ยังไม่ถึง'] };
  function mondayOf(ds) { var d = dP(ds), dw = d.getDay() || 7; d.setDate(d.getDate() - (dw - 1)); return ymd(d); }
  function addD(ds, n) { var d = dP(ds); d.setDate(d.getDate() + n); return ymd(d); }
  function renderWeek() {
    var today = B.today || ymd(new Date()), from = (B.window && B.window.from) || today, minMon = mondayOf(from), maxMon = mondayOf(today);
    if (!st.wk) st.wk = maxMon; if (st.wk < minMon) st.wk = minMon; if (st.wk > maxMon) st.wk = maxMon;
    var mon = st.wk, fri = addD(mon, 4), days = [0, 1, 2, 3, 4].map(function (i) { return addD(mon, i); }), grid = {}, used = {};
    B.subjects.forEach(function (sj) {
      var keys = {}; ((B.checked || {})[sj.id] || []).forEach(function (k) { keys[k] = 1; });
      var allowed = null; if (sj.substituteOnly) { allowed = {}; (B.subs || []).forEach(function (x) { if (x.subjectId === sj.id) allowed[x.date + '|' + x.period] = 1; }); }
      buildOccs(sj, function (k) { return keys[k] ? 1 : null; }, B.holidays, B.blocks, mon < from ? from : mon, fri, allowed, B.leaves).forEach(function (o) {
        var stt = o.rec ? 'ok' : o.leave ? 'leave' : o.off ? 'off' : o.act ? 'act' : (o.date > today ? 'future' : 'no');
        var k = o.period + '|' + o.date; (grid[k] = grid[k] || []).push({ sj: sj, o: o, st: stt }); used[o.period] = 1;
      });
    });
    var holOf = function (ds) { var h = holIn(B.holidays, ds); return h && (!h.type || h.type === 'holiday') && (!h.duration || h.duration === 'full') ? (h.label || 'วันหยุด') : ''; };
    var per = WK_ORDER.filter(function (p) { return used[p]; });
    var ok = 0, need = 0; Object.keys(grid).forEach(function (k) { grid[k].forEach(function (x) { if (x.st === 'ok') { ok++; need++; } else if (x.st === 'no') need++; }); });
    var pct = need ? Math.round(ok / need * 100) : null, pc = pct == null ? '#64748b' : pct >= 90 ? '#16a34a' : pct >= 75 ? '#d97706' : '#dc2626';
    var h = '<div class="card"><div class="tc-wk-top"><div><h3 style="margin:0">ตารางสอนของ' + (B.forUser && B.admin && B.teacherName ? ' ' + esc(B.teacherName) : 'ฉัน') + '</h3><div class="cb-mut">' + esc('ภาคเรียนที่ ' + B.term.term + '/' + B.term.year) + ' · กดช่องเพื่อเช็คชื่อ / แก้ไข</div></div>' +
      '<div class="tc-wk-nav"><button type="button" class="btn btn-ghost btn-sm" data-wk="-1"' + (mon <= minMon ? ' disabled' : '') + ' aria-label="สัปดาห์ก่อน"><i class="fa-solid fa-chevron-left"></i></button><b>' + thDate(mon).replace(/ \d{4}$/, '') + ' – ' + thDate(fri) + '</b><button type="button" class="btn btn-ghost btn-sm" data-wk="1"' + (mon >= maxMon ? ' disabled' : '') + ' aria-label="สัปดาห์ถัดไป"><i class="fa-solid fa-chevron-right"></i></button>' +
      '<span class="tc-wk-pct" style="color:' + pc + '">' + (pct == null ? '-' : pct + '%') + ' <small class="cb-mut">(' + ok + '/' + need + ' คาบ)</small></span></div></div>';
    if (!per.length) h += '<div class="cb-empty" style="padding:30px"><i class="fa-solid fa-mug-hot"></i><p>สัปดาห์นี้ไม่มีคาบสอน</p></div>';
    else h += '<div class="cb-tbl-wrap"><table class="tc-wk"><thead><tr><th>คาบ</th>' + days.map(function (ds) { var off = holOf(ds); return '<th>' + thD(ds) + (off ? '<div class="tc-wk-off">' + esc(off) + '</div>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      per.map(function (p) { return '<tr><th>' + plabel(p) + '<small>' + (TIMES[String(p)] || '') + '</small></th>' + days.map(function (ds) { var L = grid[p + '|' + ds] || []; if (!L.length) return '<td class="tc-wk-e"></td>'; return '<td>' + L.map(function (x) { var C = WK_ST[x.st]; return '<button type="button" class="tc-wk-c" style="background:' + C[0] + ';border-color:' + C[1] + '" data-wk-open="' + esc(x.sj.id) + '|' + x.o.date + '|' + x.o.period + '"' + (x.st === 'future' ? ' disabled' : '') + '><i style="background:' + C[1] + '"></i><div style="min-width:0"><b>' + esc(x.sj.room || '') + ' ' + esc(x.sj.name) + '</b><span>' + esc(x.st === 'off' || x.st === 'act' ? (x.o.label || C[2]) : x.st === 'leave' ? (x.o.label || C[2]) + ' (ไม่นับ)' : C[2]) + '</span></div></button>'; }).join('') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
      (per.length ? wkMobile(days, per, grid, holOf, today) : '') +
      '<div class="tc-lg" style="margin-top:8px">' + ['ok', 'no', 'off', 'act', 'leave'].map(function (k) { return '<span><i style="background:' + WK_ST[k][1] + '"></i>' + WK_ST[k][2] + '</span>'; }).join('') + '</div>';
    body.innerHTML = h + '</div>';
  }
  // 2.02.0: มือถือ — เลือกวัน แล้วเห็นคาบของวันนั้นเรียงลงมา (แทนตารางกว้าง · ตารางยังอยู่บนจอใหญ่)
  function wkMobile(days, per, grid, holOf, today) {
    var di = st.wkDay; if (di == null || di < 0 || di > 4) { di = days.indexOf(today); if (di < 0) di = 0; }
    st.wkDay = di; var ds = days[di], off = holOf(ds);
    var h = '<div class="tc-wkm"><div class="tc-wkm-days">' + days.map(function (d, i) { var n = 0; per.forEach(function (p) { n += (grid[p + '|' + d] || []).length; });
      return '<button type="button" class="' + (i === di ? 'on' : '') + (d === today ? ' td' : '') + '" data-wkd="' + i + '" aria-pressed="' + (i === di) + '">' + ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.'][i] + '<b>' + Number(d.slice(8)) + '</b><small>' + (n ? n + ' คาบ' : '-') + '</small></button>'; }).join('') + '</div>';
    if (off) h += '<div class="tc-wkm-off"><i class="fa-solid fa-umbrella-beach"></i> ' + esc(off) + '</div>';
    var rows = per.map(function (p) { var L = grid[p + '|' + ds] || []; return { p: p, L: L }; });
    if (!rows.some(function (r) { return r.L.length; })) return h + '<div class="cb-empty" style="padding:22px"><i class="fa-solid fa-mug-hot"></i><p>วันนี้ไม่มีคาบสอน</p></div></div>';
    rows.forEach(function (r) {
      h += '<div class="tc-wkm-r"><div class="tc-wkm-t"><b>' + plabel(r.p) + '</b>' + esc(TIMES[String(r.p)] || '') + '</div><div class="tc-wkm-l">' +
        (r.L.length ? r.L.map(function (x) { var C = WK_ST[x.st]; return '<button type="button" class="tc-wkm-c" style="border-left-color:' + C[1] + '" data-wk-open="' + esc(x.sj.id) + '|' + x.o.date + '|' + x.o.period + '"' + (x.st === 'future' ? ' disabled' : '') + '><b>' + esc((x.sj.code ? x.sj.code + ' ' : '') + x.sj.name) + '</b><span>' + esc(x.sj.room || '') + ' · <i style="background:' + C[1] + '"></i>' + esc(x.st === 'off' || x.st === 'act' ? (x.o.label || C[2]) : x.st === 'leave' ? (x.o.label || C[2]) + ' (ไม่นับ)' : C[2]) + '</span></button>'; }).join('') : '<div class="tc-wkm-e">ว่าง</div>') + '</div></div>';
    });
    return h + '</div>';
  }
  body.addEventListener('click', function (e) {
    if (st.page !== 'week') return;
    var dd = e.target.closest('[data-wkd]'); if (dd) { st.wkDay = Number(dd.getAttribute('data-wkd')); renderWeek(); return; }
    var b = e.target.closest('[data-wk]'); if (b) { st.wk = addD(st.wk, Number(b.getAttribute('data-wk')) * 7); st.wkDay = null; renderWeek(); return; }
    var c = e.target.closest('[data-wk-open]'); if (!c) return;
    var a = c.getAttribute('data-wk-open').split('|'); deep = { sub: a[0], date: a[1], period: a[2] }; st.sub = a[0]; st.page = 'teach';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (x) { /* ข้าม */ }
    body.innerHTML = ''; layout(); renderTabs(); renderCards(); loadSub();
  }, true);
  function holIn(list, ds) { return (list || []).filter(function (h) { return h.date === ds; })[0] || null; }
  function blockIn(list, sj, ds, p) {
    var g = (/^m(\d)_/.exec(sj.roomId) || [])[1] || '', lab = plabel(p);
    return (list || []).filter(function (b) { if (b.date !== ds) return false; if (b.kind === 'holiday') return true; var ok = (!b.grades || !b.grades.length) && (!b.rooms || !b.rooms.length) || (b.grades || []).indexOf(g) !== -1 || (b.rooms || []).indexOf(sj.roomId) !== -1; return ok && (!b.periods || b.periods.indexOf(lab) !== -1 || b.periods.indexOf(String(p)) !== -1); })[0] || null;
  }
  // 2.37.0: เปลี่ยนตารางกลางภาคเรียน — คาบของวันที่ ds (hist = ช่วงก่อนหน้า · from = เริ่มสอน · until = สิ้นสุด · last = ตารางล่าสุด)
  function schedOnDay(sj, ds) {
    if (!sj.hist && !sj.from && !sj.until) return sj.schedules || [];
    if ((sj.from && ds < sj.from) || (sj.until && ds > sj.until)) return [];
    for (var i = 0; i < (sj.hist || []).length; i++) if (ds <= sj.hist[i].to) return sj.hist[i].schedules || [];
    return sj.last || sj.schedules || [];
  }
  function leaveOf(L, ds, p) { return (L || []).filter(function (l) { return l.date === ds && (!l.periods || !l.periods.length || l.periods.indexOf(Number(p)) !== -1); })[0] || null; }
  function buildOccs(sj, recOf, hols, blocks, from, to, allowed, leaves) {
    var out = [], d = dP(from), end = dP(to);
    for (var i = 0; d <= end && i < 400; i++, d.setDate(d.getDate() + 1)) {
      var ds = ymd(d), h = holIn(hols, ds), dow = d.getDay() || 7;
      var eff = h && h.type === 'makeup' && h.useDayOfWeek ? +h.useDayOfWeek : dow;
      if (dow >= 6 && !(h && h.type === 'makeup')) continue;
      var fullOff = h && (!h.type || h.type === 'holiday') && (!h.duration || h.duration === 'full');
      schedOnDay(sj, ds).forEach(function (sc) {
        if (sc.day !== eff) return;
        var key = ds + '|' + sc.period, rec = recOf(key), b = blockIn(blocks, sj, ds, sc.period);
        var half = h && (!h.type || h.type === 'holiday') ? h.duration : '';
        var off = fullOff || (b && b.kind === 'holiday') || (half === 'morning' && sc.period <= 4) || (half === 'afternoon' && sc.period >= 5);
        var act = !off && b && b.kind !== 'holiday';
        if (allowed && !allowed[key]) return;
        var lv = !off && !rec ? leaveOf(leaves, ds, sc.period) : null; // 2.00.4: แจ้งไปราชการ / ลา = ไม่นับ
        if (lv) { out.push({ date: ds, period: sc.period, rec: null, off: true, act: false, leave: true, label: lv.label }); return; }
        out.push({ date: ds, period: sc.period, rec: rec, off: off && !rec, act: act, label: off ? ((h && h.label) || (b && b.title) || 'วันหยุด') : act ? (b.title || 'กิจกรรม') : '' });
      });
    }
    out.sort(function (a, b) { return b.date.localeCompare(a.date) || a.period - b.period; });
    return out;
  }
  var _occ = null;
  function occs() {
    if (_occ && _occ.s === S) return _occ.list;
    var rows = {}; (S.rows || []).forEach(function (r) { rows[r.date + '|' + r.period] = r; });
    var sid = S.subject ? S.subject.id : ''; // 2.13.0: กันข้อมูลวิชายังไม่มา
    var subOnly = B.subjects.filter(function (x) { return x.id === sid; })[0], allowed = null;
    if (subOnly && subOnly.substituteOnly) { allowed = {}; (B.subs || []).forEach(function (x) { if (x.subjectId === sid) allowed[x.date + '|' + x.period] = 1; }); }
    var W = S.window || { from: S.termStart }, list = buildOccs(S.subject, function (k) { return rows[k] || null; }, S.holidays, S.blocks, W.from, lastDay(W, S.today), allowed, S.leaves);
    _occ = { s: S, list: list }; return list;
  }
  // 2.49.2: ประวัติจริง — ข้อมูลเก่าจากเว็บเช็คชื่อ (ก่อน 2.16.7) บันทึก "เช็คครั้งแรก" ของครูที่ล็อกอินไว้เป็นรายการแก้ไข · ตัดออกแล้วใช้เป็นชื่อผู้เช็คแทน
  function firstLog(r) { var l = r && r.editLog && r.editLog[0]; if (!l || l.kind || l.via !== 'teacher') return null; var a = Date.parse(l.at), c = Date.parse(r.createdAt || r.checkedAt || ''); return !isNaN(a) && !isNaN(c) && Math.abs(a - c) < 180000 ? l : null; }
  function realLog(r) { var L = r && r.editLog ? r.editLog : [], f = firstLog(r); return f ? L.slice(1) : L; }
  function firstBy(r) { var f = firstLog(r); return r.substituteTeacher || r.checkedBy || (f ? f.by : '') || 'เว็บเช็คชื่อ'; }
  function render() {
    var O = occs(), need = O.filter(function (o) { return !o.off && !o.act; }), done = need.filter(function (o) { return o.rec; }), miss = need.filter(function (o) { return !o.rec; });
    var edited = O.filter(function (o) { return o.rec && realLog(o.rec).length; }).length;
    var pct = need.length ? Math.round(done.length / need.length * 100) : null;
    var h = '<div class="cb-kp"><div><span>คาบที่ต้องเช็ค (ในช่วงที่ตั้ง)</span><b>' + need.length + '</b></div><div><span>เช็คแล้ว</span><b class="g">' + done.length + '</b></div><div><span>ยังไม่เช็ค</span><b class="r">' + miss.length + '</b></div><div><span>ภาพรวม</span><b>' + (pct == null ? '-' : pct + '%') + '</b></div></div>' +
      '<div class="card"><div class="cb-toolbar"><h3 style="margin:0">' + esc((S.subject.code ? S.subject.code + ' ' : '') + S.subject.name) + ' · ' + esc(S.subject.room) + '</h3><span class="cb-sp"></span>' + [['slots', 'รายคาบ'], ['miss', 'ยังไม่เช็ค (' + miss.length + ')'], ['stu', 'สรุปรายคน']].map(function (x) { return '<button type="button" class="cb-seg' + (st.view === x[0] ? ' on' : '') + '" data-view="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<button type="button" class="cb-seg tc-pdfb" data-tc-pdf><i class="fa-solid fa-file-pdf"></i> ส่งออก PDF</button></div>' +
      '<p class="cb-mut">แตะคาบเพื่อบันทึก/แก้ไข · ทุกการแก้จากหน้านี้มีประวัติ (ใคร เมื่อไร) · ' + edited + ' คาบมีการแก้/บันทึกย้อนหลัง</p>';
    if (st.view === 'stu') h += stuTable(); else h += occTable(st.view === 'miss' ? miss : O);
    document.getElementById('tcMain').innerHTML = h + '</div>';
  }
  function occTable(L) {
    return '<div class="cb-tbl-wrap"><table class="cb-tbl"><thead><tr><th>วันที่</th><th>คาบ</th><th>สถานะ</th><th>มา / ทั้งหมด</th><th>บันทึกโดย</th><th></th></tr></thead><tbody>' + L.map(function (o) {
      var r = o.rec, n = r ? Object.keys(r.records || {}).length : 0, pres = r ? Object.values(r.records || {}).filter(function (v) { return v === 'มา' || v === 'สาย' || v === 'ร่วมกิจกรรม'; }).length : 0;
      var rl = r ? realLog(r) : [], last = rl.length ? rl[rl.length - 1] : null;
      var stH = o.off ? '<span class="cb-tag gr">' + (o.leave ? '<i class="fa-solid fa-user-clock"></i> ครู' : '') + esc(o.label) + ' (ไม่นับ)</span>' : r ? '<span class="cb-tag ok">เช็คแล้ว</span>' + (last ? ' <span class="cb-tag wt">' + (last.kind === 'late' ? 'บันทึกย้อนหลัง' : 'แก้ไข') + '</span>' : '') : o.act ? '<span class="cb-tag gr">' + esc(o.label) + '</span>' : '<span class="cb-tag no">ยังไม่เช็ค</span>';
      return '<tr><td class="nw"><b>' + thD(o.date) + '</b></td><td>' + plabel(o.period) + ' <span class="cb-mut">' + (TIMES[String(o.period)] || '') + '</span></td><td>' + stH + '</td><td>' + (r ? pres + ' / ' + n : '-') + '</td><td class="cb-mut">' + (r ? esc(last ? last.by : firstBy(r)) : '') + '</td><td class="r">' + (o.off ? '' : '<button type="button" class="btn btn-' + (r ? 'secondary' : 'primary') + ' btn-sm" data-occ="' + o.date + '|' + o.period + '"><i class="fa-solid fa-' + (r ? 'pen' : 'plus') + '"></i> ' + (r ? 'แก้ไข' : 'บันทึกย้อนหลัง') + '</button>') + '</td></tr>';
    }).join('') + (L.length ? '' : '<tr><td colspan="6" class="cb-mut">ไม่มีรายการ</td></tr>') + '</tbody></table></div>';
  }
  // 2.00.4: สรุปรายคน — สีเดียวกับเว็บเช็คชื่อ · หลอดสัดส่วนรวม 100% (มา / สาย / ลา / ขาด / โดด) + แจกแจง %
  var SUMK = [['มา', '#10b981'], ['สาย', '#f59e0b'], ['ลา', '#3b82f6'], ['ขาด', '#f43f5e'], ['โดดเรียน', '#9333ea']];
  function pct100(v) { // ปัดเศษให้รวมได้ 100 พอดี (เศษมากได้ก่อน)
    var n = v.reduce(function (a, b) { return a + b; }, 0); if (!n) return v.map(function () { return 0; });
    var raw = v.map(function (x) { return x * 100 / n; }), fl = raw.map(Math.floor), left = 100 - fl.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (x, i) { return { i: i, f: x - fl[i] }; }).sort(function (a, b) { return b.f - a.f; }).slice(0, left).forEach(function (x) { fl[x.i]++; });
    return fl;
  }
  function stuTable() {
    var O = occs().filter(function (o) { return o.rec; });
    return '<div class="tc-lg">' + SUMK.map(function (k) { return '<span><i style="background:' + k[1] + '"></i>' + (k[0] === 'ลา' ? 'ลา (ป่วย + กิจ)' : k[0] === 'โดดเรียน' ? 'โดด' : k[0]) + '</span>'; }).join('') + '<span class="cb-mut">· นับจากคาบที่เช็คแล้ว ' + O.length + ' คาบ · ตัวเลขท้ายหลอด = เข้าเรียน (มา + สาย)</span></div>' +
      '<div class="cb-tbl-wrap"><table class="cb-tbl tc-sum"><thead><tr><th>เลขที่</th><th>ชื่อ – สกุล</th><th>มา</th><th>สาย</th><th>ลา</th><th>ขาด</th><th>โดด</th><th>สัดส่วน · เข้าเรียน</th></tr></thead><tbody>' + (S.students || []).map(function (s) {
      var c = { 'มา': 0, 'สาย': 0, 'ลา': 0, 'ขาด': 0, 'โดดเรียน': 0, n: 0 };
      O.forEach(function (o) { var v = o.rec.records[s.id]; if (!v) return; c.n++; if (v === 'มา' || v === 'ร่วมกิจกรรม') c['มา']++; else if (v === 'ลาป่วย' || v === 'ลากิจ') c['ลา']++; else if (c[v] !== undefined) c[v]++; });
      var vals = SUMK.map(function (k) { return c[k[0]]; }), pc = pct100(vals), p = c.n ? Math.round((c['มา'] + c['สาย']) / c.n * 100) : null, col = p == null ? '#94a3b8' : p >= 80 ? '#16a34a' : '#dc2626';
      return '<tr><td>' + esc(s.number) + '</td><td>' + esc(s.name) + '</td>' + vals.map(function (x, i) { return '<td><span class="tc-n' + (x ? '' : ' z') + '"' + (x ? ' style="--k:' + SUMK[i][1] + '"' : '') + '>' + x + '</span></td>'; }).join('') +
        '<td class="nw">' + (c.n ? '<div class="tc-bw"><span class="tc-bar">' + vals.map(function (x, i) { return x ? '<i style="width:' + (x / c.n * 100) + '%;background:' + SUMK[i][1] + '"></i>' : ''; }).join('') + '</span><b style="color:' + col + '">' + p + '%</b></div>' +
        '<div class="tc-pb">' + pc.map(function (x, i) { return '<span' + (vals[i] ? ' style="color:' + SUMK[i][1] + '"' : ' class="z"') + '>' + x + '%</span>'; }).join('<em>/</em>') + '</div>' : '<span class="cb-mut">-</span>') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  // ---------- 2.53.1: ส่งออก PDF (สรุปรายคน + หลอดสัดส่วน · ตารางรายคาบ · บันทึกและรูปของโฮมรูม / เขตพื้นที่) ----------
  // สร้างบนเบราว์เซอร์จากข้อมูลที่โหลดไว้แล้ว (ไม่เรียก Worker เพิ่ม ยกเว้นรูปบันทึก รูปละ 1 ครั้ง) · ตัวอักษรไทยเป็นภาพ (html2canvas) แสดงถูกทุกเครื่อง
  var PDK = 'bnkah_tcpdf';
  function pdOpts() { var o = {}; try { o = JSON.parse(localStorage.getItem(PDK) || '{}') || {}; } catch (e) { o = {}; } return { ns: o.ns == null ? 0 : +o.ns, nl: o.nl == null ? 0 : +o.nl, mx: o.mx == null ? 0 : +o.mx, grid: o.grid !== false, logs: o.logs !== false }; }
  function openPdf() {
    var W = S.window || { from: S.termStart }, from = W.from, to = lastDay(W, S.today), o = pdOpts(), today = S.today || ymd(new Date()), m1 = today.slice(0, 8) + '01';
    var hasLog = S.recKind === 'homeroom' || S.recKind === 'zone';
    var num = function (id, lab, v, hint) { return '<div class="tcp-n"><label for="' + id + '">' + lab + '</label><input type="number" id="' + id + '" min="0" max="99" step="1" value="' + v + '" /><small>' + hint + '</small></div>'; };
    modal('<i class="fa-solid fa-file-pdf" style="color:#7c3aed"></i> ส่งออกรายงานเป็น PDF',
      '<p class="cb-mut" style="margin-top:0">' + esc((S.subject.code ? S.subject.code + ' ' : '') + S.subject.name) + ' · ' + esc(S.subject.room) + '</p>' +
      '<div class="tcp-h">ช่วงข้อมูล</div>' +
      '<label class="tcp-r"><input type="radio" name="tcpR" value="all" checked /> ทั้งภาคเรียน (' + thDate(from) + ' – ' + thDate(to) + ')</label>' +
      (m1 > from && m1 <= to ? '<label class="tcp-r"><input type="radio" name="tcpR" value="month" /> เดือนนี้ (' + thDate(m1) + ' – ' + thDate(to) + ')</label>' : '') +
      '<label class="tcp-r"><input type="radio" name="tcpR" value="pick" /> เลือกวันที่เอง</label>' +
      '<div class="field-row" id="tcpPick" hidden><div class="field"><label for="tcpF">ตั้งแต่</label><input type="date" id="tcpF" value="' + from + '" min="' + from + '" max="' + to + '" /></div><div class="field"><label for="tcpT">ถึง</label><input type="date" id="tcpT" value="' + to + '" min="' + from + '" max="' + to + '" /></div></div>' +
      '<div class="tcp-h">เกณฑ์การนับ <small>(0 = ไม่ใช้ · เครื่องจำค่าไว้)</small></div>' +
      num('tcpNs', 'สาย กี่ครั้ง = ขาด 1 ครั้ง', o.ns, '0 = สายไม่หัก %') + num('tcpNl', 'ลา กี่ครั้ง = ขาด 1 ครั้ง', o.nl, '0 = ลาไม่หัก %') + num('tcpMx', 'ขาดรวมเกินกี่ครั้ง = ไฮไลต์แดง', o.mx, '0 = ไม่ไฮไลต์') +
      '<div class="tcp-h">ใส่ในเล่ม</div><label class="tcp-r"><input type="checkbox" checked disabled /> หน้าสรุปรายคน (มีหลอดสัดส่วน)</label>' +
      '<label class="tcp-r"><input type="checkbox" id="tcpGrid"' + (o.grid ? ' checked' : '') + ' /> ตารางรายคาบ (นักเรียน × วันที่)</label>' +
      (hasLog ? '<label class="tcp-r"><input type="checkbox" id="tcpLog"' + (o.logs ? ' checked' : '') + ' /> บันทึก' + (S.recKind === 'zone' ? 'เขตพื้นที่' : 'กิจกรรมโฮมรูม') + 'และรูป (หน้าละ 3 วัน)</label>' : ''),
      '<button type="button" class="btn btn-success" data-tcp-go><i class="fa-solid fa-check"></i> สร้าง PDF</button>');
    var mb = document.getElementById('cbModalBody');
    mb.onclick = function (e) { var r = e.target.closest('input[name="tcpR"]'); if (r) document.getElementById('tcpPick').hidden = r.value !== 'pick'; };
    document.getElementById('cbModalActions').onclick = function (e) {
      if (!e.target.closest('[data-tcp-go]')) return;
      var rv = (mb.querySelector('input[name="tcpR"]:checked') || {}).value || 'all', a = from, b = to;
      if (rv === 'month') a = m1; else if (rv === 'pick') { a = document.getElementById('tcpF').value; b = document.getElementById('tcpT').value; if (!a || !b || a > b) { showToast('เลือกช่วงวันที่ให้ถูกต้อง', true); return; } }
      var iv = function (id) { var v = Math.floor(Number(document.getElementById(id).value)); return isFinite(v) && v > 0 ? Math.min(v, 99) : 0; };
      var lg = document.getElementById('tcpLog');
      var op = { ns: iv('tcpNs'), nl: iv('tcpNl'), mx: iv('tcpMx'), grid: document.getElementById('tcpGrid').checked, logs: lg ? lg.checked : o.logs };
      try { localStorage.setItem(PDK, JSON.stringify(op)); } catch (er) { /* ข้าม */ }
      closeModal(); buildPdf(a, b, op, hasLog && op.logs);
    };
  }
  function stuCount(O, s) {
    var c = { m: 0, l: 0, v: 0, a: 0, k: 0, n: 0 };
    O.forEach(function (o) { var v = o.rec.records[s.id]; if (!v) return; c.n++; if (v === 'มา' || v === 'ร่วมกิจกรรม') c.m++; else if (v === 'สาย') c.l++; else if (v === 'ลาป่วย' || v === 'ลากิจ') c.v++; else if (v === 'ขาด') c.a++; else if (v === 'โดดเรียน') c.k++; else c.m++; });
    return c;
  }
  async function buildPdf(from, to, op, withLogs) {
    var all = occs().filter(function (o) { return o.date >= from && o.date <= to; });
    var need = all.filter(function (o) { return !o.off && !o.act; }), O = all.filter(function (o) { return o.rec; }).sort(function (x, y) { return x.date.localeCompare(y.date) || x.period - y.period; });
    var logs = withLogs ? (S.logs || []).filter(function (l) { return l.date >= from && l.date <= to; }).sort(function (x, y) { return x.date.localeCompare(y.date); }) : [];
    if (!O.length && !logs.length) { showToast('ช่วงนี้ยังไม่มีคาบที่เช็คชื่อ', true); return; }
    await withProgress('กำลังสร้าง PDF', async function (pr) {
      pr.setProgress(3, 'กำลังเตรียมข้อมูล');
      await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
      var set = {}; try { set = await apiCall('publicGetSettings', {}); } catch (e) { set = {}; }
      var school = set.schoolName || set.siteName || '', tname = B.teacherName || (session && session.name) || '';
      var subjT = (S.subject.code ? S.subject.code + ' ' : '') + S.subject.name, termT = 'ภาคเรียนที่ ' + (B.term ? B.term.term + '/' + B.term.year : '');
      var rangeT = thDate(from) + ' – ' + thDate(to);
      // ---- คำนวณรายคน ----
      var R = (S.students || []).map(function (s) {
        var c = stuCount(O, s), conv = (op.nl ? Math.floor(c.v / op.nl) : 0) + (op.ns ? Math.floor(c.l / op.ns) : 0), ab = c.a + c.k + conv;
        return { s: s, c: c, conv: conv, ab: ab, p: c.n ? Math.max(0, Math.round((c.n - ab) / c.n * 100)) : null, over: op.mx > 0 && ab > op.mx };
      });
      var withP = R.filter(function (x) { return x.p != null; }), avg = withP.length ? Math.round(withP.reduce(function (a, x) { return a + x.p; }, 0) / withP.length) : null, nOver = R.filter(function (x) { return x.over; }).length;
      var td = 'border:1px solid #64748b; padding:2px 5px; font-size:11px; line-height:1.45;', th = td + ' background:#f1f5f9; font-weight:700; color:#0f172a; white-space:nowrap; letter-spacing:0; text-transform:none;';
      var head = function (title) { return '<div style="text-align:center; border-bottom:2px solid #334155; padding-bottom:10px; margin-bottom:12px;"><div style="font-size:13px; color:#64748b; font-weight:600;">' + esc(school) + '</div><div style="font-size:23px; font-weight:800; line-height:1.7;">' + title + '</div><div style="display:inline-block; font-size:15px; font-weight:700; background:#ede9fe; color:#5b21b6; border:1px solid #c4b5fd; border-radius:999px; padding:3px 16px; line-height:1.7;">' + esc(subjT + ' · ' + S.subject.room + ' · ' + termT) + '</div></div>'; };
      var mini = function (t) { return '<div style="font-size:12px; color:#64748b; font-weight:600; border-bottom:2px solid #334155; padding-bottom:8px; margin-bottom:10px;">รายงานการเข้าเรียนรายวิชา · ' + esc(subjT + ' · ' + S.subject.room + ' · ' + termT) + (t ? ' · ' + t : '') + '</div>'; };
      var tile = function (n, t, c, bg) { return '<div style="border:1px solid #e2e8f0; background:' + bg + '; border-radius:12px; padding:7px; text-align:center;"><div style="font-size:21px; font-weight:800; color:' + c + ';">' + n + '</div><div style="font-size:11px; font-weight:700; color:' + c + ';">' + t + '</div></div>'; };
      var tiles = '<div style="display:grid; grid-template-columns:repeat(5,1fr); gap:8px; margin-bottom:8px;">' + tile(need.length, 'คาบที่ต้องสอน', '#334155', '#fff') + tile(O.length, 'เช็คแล้ว', '#047857', '#ecfdf5') + tile(R.length, 'นักเรียน', '#1d4ed8', '#eff6ff') + tile(avg == null ? '–' : avg + '%', 'เข้าเรียนเฉลี่ย', '#6d28d9', '#f5f3ff') +
        (op.mx ? tile(nOver, 'ขาดเกินเกณฑ์', '#b91c1c', '#fef2f2') : tile(need.length - O.length, 'ยังไม่เช็ค', '#be123c', '#fff1f2')) + '</div>';
      var rule = '<div style="font-size:11.5px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:6px 10px; margin-bottom:6px; color:#334155; line-height:1.55;"><b>เกณฑ์ที่ใช้:</b> ' + (op.ns ? 'สาย ' + op.ns + ' ครั้ง = ขาด 1' : 'สายไม่หัก') + ' · ' + (op.nl ? 'ลา ' + op.nl + ' ครั้ง = ขาด 1' : 'ลาไม่หัก') + ' · ขาดรวม = ขาด + โดด' + (op.ns || op.nl ? ' + ที่แปลงจาก' + (op.ns && op.nl ? 'สาย/ลา' : op.ns ? 'สาย' : 'ลา') : '') +
        (op.mx ? ' · <b style="color:#b91c1c">แถวแดง = ขาดรวมเกิน ' + op.mx + ' ครั้ง</b>' : '') + ' · เข้าเรียน = (คาบที่เช็ค − ขาดรวม) ÷ คาบที่เช็ค (ส้ม &lt; 80% · แดง &lt; 60%)</div>';
      var KC = [['m', '#10b981', 'มา'], ['l', '#f59e0b', 'สาย'], ['v', '#3b82f6', 'ลา (ป่วย + กิจ)'], ['a', '#f43f5e', 'ขาด'], ['k', '#9333ea', 'โดด']];
      var legend = '<div style="display:flex; gap:12px; flex-wrap:wrap; font-size:11.5px; color:#475569; margin-bottom:6px;">' + KC.map(function (k) { return '<span><i style="display:inline-block; width:10px; height:10px; border-radius:3px; background:' + k[1] + '; vertical-align:-1px; margin-right:4px;"></i>' + k[2] + '</span>'; }).join('') + '<span>· ช่วงข้อมูล ' + rangeT + ' · นับจากคาบที่เช็คแล้ว ' + O.length + ' คาบ</span></div>';
      var thead = '<thead><tr><th style="' + th + ' width:6%;">เลขที่</th><th style="' + th + ' text-align:left; width:29%;">ชื่อ – สกุล</th><th style="' + th + ' width:5.5%;">มา</th><th style="' + th + ' width:5.5%;">สาย</th><th style="' + th + ' width:5.5%;">ลา</th><th style="' + th + ' width:5.5%;">ขาด</th><th style="' + th + ' width:5.5%;">โดด</th><th style="' + th + ' width:8%;">ขาดรวม</th><th style="' + th + '">สัดส่วน</th><th style="' + th + ' width:9%;">เข้าเรียน</th></tr></thead>';
      var NC = [['m', '#047857'], ['l', '#b45309'], ['v', '#1d4ed8'], ['a', '#b91c1c'], ['k', '#7e22ce']];
      var rowH = function (x) {
        var c = x.c, bar = c.n ? '<div style="display:flex; height:9px; border-radius:5px; overflow:hidden; background:#e2e8f0;">' + KC.map(function (k) { return c[k[0]] ? '<i style="display:block; width:' + (c[k[0]] / c.n * 100) + '%; background:' + k[1] + ';"></i>' : ''; }).join('') + '</div>' : '<span style="color:#94a3b8;">–</span>';
        var pc = x.p == null ? '#94a3b8' : x.p < 60 ? '#b91c1c' : x.p < 80 ? '#c2410c' : '#047857', pbg = x.p == null ? '' : x.p < 60 ? '#fee2e2' : x.p < 80 ? '#ffedd5' : '';
        return '<tr' + (x.over ? ' style="background:#fecaca;"' : '') + '><td style="' + td + ' text-align:center;">' + esc(x.s.number) + '</td><td style="' + td + ' white-space:nowrap; overflow:hidden;">' + esc(x.s.name) + (x.over ? ' <b style="color:#b91c1c; font-size:10px;">ขาดเกินเกณฑ์</b>' : '') + '</td>' +
          NC.map(function (k) { return '<td style="' + td + ' text-align:center; ' + (c[k[0]] ? 'font-weight:700; color:' + k[1] : 'color:#cbd5e1') + ';">' + c[k[0]] + '</td>'; }).join('') +
          '<td style="' + td + ' text-align:center; font-weight:800; color:' + (x.ab ? '#b91c1c' : '#cbd5e1') + ';">' + x.ab + (x.conv ? '<div style="font-size:9.5px; font-weight:400; color:#64748b;">รวมแปลง ' + x.conv + '</div>' : '') + '</td><td style="' + td + '">' + bar + '</td>' +
          '<td style="' + td + ' text-align:center; font-weight:800; color:' + pc + ';' + (pbg ? ' background:' + pbg + ';' : '') + '">' + (x.p == null ? '–' : x.p + '%') + '</td></tr>';
      };
      var sign = '<div style="display:flex; justify-content:flex-end; margin-top:6px; font-size:13px; line-height:1.5;"><div style="text-align:center; min-width:240px;"><div>ลงชื่อ ......................................................</div><div style="margin-top:2px;">(' + (tname ? esc(tname) : '......................................................') + ')</div><div style="color:#475569;">ครูผู้สอน</div></div></div>';
      var tbl = function (rows) { return '<table style="width:100%; border-collapse:collapse; font-size:11px; table-layout:fixed;">' + thead + '<tbody>' + rows.map(rowH).join('') + '</tbody></table>'; };
      // แบ่งหน้าตามความสูง: แถวปกติ = 1 หน่วย · แถวที่มี "รวมแปลง" = 1.6 · ช่องลงชื่อ = 5 หน่วย
      var pages = [], rest = R.slice(), first = true, U = function (x) { return x.conv ? 1.6 : 1; };
      while (first || rest.length) {
        var cap = first ? 37 : 48, used = 0, chunk = [];
        while (rest.length && used + U(rest[0]) <= cap) { used += U(rest[0]); chunk.push(rest.shift()); }
        var last = !rest.length, signHere = last && used + 3.4 <= cap;
        pages.push({ body: (first ? head('รายงานการเข้าเรียนรายวิชา') + tiles + rule + legend : mini('สรุปรายคน (ต่อ)')) + tbl(chunk), foot: signHere ? sign : '' });
        if (last && !signHere) pages.push({ body: mini('สรุปรายคน'), foot: sign });
        first = false;
      }
      // ---- ตารางรายคาบ ----
      if (op.grid && O.length) {
        var SYM = { 'มา': ['/', '#047857'], 'ร่วมกิจกรรม': ['ก', '#0891b2'], 'สาย': ['ส', '#b45309'], 'ลาป่วย': ['ล', '#1d4ed8'], 'ลากิจ': ['ล', '#1d4ed8'], 'ขาด': ['ข', '#b91c1c'], 'โดดเรียน': ['ด', '#7e22ce'] };
        var COL = 14, ROW = 40, mt = MS;
        for (var ci = 0; ci < O.length; ci += COL) {
          var cols = O.slice(ci, ci + COL);
          for (var ri = 0; ri < R.length; ri += ROW) {
            var rows = R.slice(ri, ri + ROW);
            var gh = '<table style="width:100%; border-collapse:collapse; font-size:11px; table-layout:fixed;"><thead><tr><th style="' + th + ' width:6%;">เลขที่</th><th style="' + th + ' text-align:left; width:' + (cols.length > 8 ? 26 : 32) + '%;">ชื่อ – สกุล</th>' +
              cols.map(function (o) { var d = dP(o.date); return '<th style="' + th + ' font-size:10px;">' + d.getDate() + ' ' + mt[d.getMonth()] + '<div style="font-weight:400; color:#64748b;">คาบ ' + plabel(o.period) + '</div></th>'; }).join('') + '</tr></thead><tbody>' +
              rows.map(function (x) { return '<tr><td style="' + td + ' text-align:center;">' + esc(x.s.number) + '</td><td style="' + td + ' white-space:nowrap; overflow:hidden;">' + esc(x.s.name) + '</td>' + cols.map(function (o) { var v = SYM[o.rec.records[x.s.id]]; return '<td style="' + td + ' text-align:center; font-weight:800; color:' + (v ? v[1] : '#cbd5e1') + ';">' + (v ? v[0] : '–') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
            pages.push({ body: mini('ตารางรายคาบ' + (O.length > COL ? ' ช่วงที่ ' + (ci / COL + 1) : '')) + gh + '<div style="font-size:11.5px; color:#475569; margin-top:8px;">/ มา · ส สาย · ล ลา · ข ขาด · ด โดด · ก ร่วมกิจกรรม · – ไม่มีข้อมูล</div>', foot: '' });
          }
        }
      }
      // ---- บันทึกและรูป (โฮมรูม / เขตพื้นที่) ----
      if (logs.length) {
        var pic = {}, jobs = logs.filter(function (l) { return l.photos && l.photos[0] && (S.recKind === 'zone' || l.held); });
        for (var j = 0; j < jobs.length; j++) {
          pr.setProgress(8 + Math.round(j / jobs.length * 40), 'กำลังโหลดรูป ' + (j + 1) + '/' + jobs.length);
          try { var im = await apiCall('teachPhoto', TY(Object.assign({ subjectId: S.subject.id, id: jobs[j].photos[0].id }, st.forUser ? { forUser: st.forUser } : {}))); pic[jobs[j].date] = await cropCover(im.image); } catch (e) { pic[jobs[j].date] = ''; }
        }
        var DN = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
        var f = function (a, b) { return '<div style="color:#64748b; font-weight:700;">' + a + '</div><div style="line-height:1.6;">' + b + '</div>'; };
        for (var q = 0; q < logs.length; q += 3) {
          var blocks = logs.slice(q, q + 3).map(function (l) {
            var d = dP(l.date), zone = S.recKind === 'zone', ok = zone || l.held, tag = zone ? ['รายงานแล้ว', '#047857', '#d1fae5'] : l.held ? ['จัดกิจกรรม', '#047857', '#d1fae5'] : ['ไม่ได้จัด', '#be123c', '#ffe4e6'];
            var rec = O.filter(function (o) { return o.date === l.date; })[0], cnt = '';
            if (rec) { var cc = { m: 0, l: 0, v: 0, a: 0 }; Object.keys(rec.rec.records || {}).forEach(function (k) { var v = rec.rec.records[k]; if (v === 'สาย') cc.l++; else if (/^ลา/.test(v)) cc.v++; else if (v === 'ขาด' || v === 'โดดเรียน') cc.a++; else cc.m++; }); cnt = 'มา ' + cc.m + ' · สาย ' + cc.l + ' · ลา ' + cc.v + ' · ขาด ' + cc.a; }
            var t = l.recordedAt ? new Date(l.recordedAt) : null;
            var info = '<div style="display:grid; grid-template-columns:78px 1fr; gap:4px 10px; font-size:12.5px;">' + (zone ? f('สภาพ', esc(l.condition || '-')) : l.held ? f('กิจกรรม', '<b>' + esc(l.activity || '-') + '</b>') + f('บันทึก', esc(l.note || '-')) : f('เหตุผล', esc(l.reason || '-'))) +
              f('นักเรียน', cnt || 'ไม่มีข้อมูลเช็คชื่อ') + f('บันทึกโดย', esc(l.recordedBy || '-') + (t && !isNaN(t) ? ' · ' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ' น.' : '')) + '</div>';
            var ph = ok ? (pic[l.date] ? '<div style="width:300px; height:225px; border-radius:10px; overflow:hidden; background:#e2e8f0; flex-shrink:0;"><img src="' + pic[l.date] + '" style="width:100%; height:100%; display:block;"></div>' : '<div style="width:300px; height:225px; border-radius:10px; background:#f1f5f9; color:#94a3b8; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; flex-shrink:0;">' + ((l.photos || []).length ? 'โหลดรูปไม่สำเร็จ' : 'ไม่มีรูป') + '</div>') : '';
            return '<div style="border:1px solid #cbd5e1; border-radius:12px; padding:12px; margin-bottom:12px;"><div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;"><div style="font-size:15px; font-weight:800;">วัน' + DN[d.getDay()] + 'ที่ ' + d.getDate() + ' ' + MS[d.getMonth()] + ' ' + (d.getFullYear() + 543) + '</div><div style="font-size:12px; font-weight:800; padding:3px 12px; border-radius:999px; background:' + tag[2] + '; color:' + tag[1] + ';">' + tag[0] + '</div></div><div style="display:flex; gap:14px; align-items:flex-start;"><div style="flex:1; min-width:0;">' + info + '</div>' + ph + '</div></div>';
          }).join('');
          pages.push({ body: mini('บันทึก' + (S.recKind === 'zone' ? 'เขตพื้นที่' : 'กิจกรรมโฮมรูม')) + blocks, foot: '' });
        }
      }
      // ---- วาดเป็น PDF ----
      var box = document.createElement('div'); box.style.cssText = 'position:fixed; left:-10000px; top:0; z-index:-1;';
      box.innerHTML = pages.map(function (pg, i) { return '<div class="tcp-a4" style="position:relative; width:794px; height:1123px; box-sizing:border-box; padding:36px 42px 30px; background:#fff; color:#0f172a; font-family:\'Noto Sans Thai\', sans-serif; display:flex; flex-direction:column; justify-content:space-between; overflow:hidden;"><div>' + pg.body + '</div><div>' + pg.foot + '<div style="text-align:right; font-size:10.5px; color:#94a3b8; margin-top:6px;">หน้า ' + (i + 1) + '/' + pages.length + '</div></div></div>'; }).join('');
      document.body.appendChild(box);
      try {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        await new Promise(function (r) { setTimeout(r, 250); });
        var pdf = new jspdf.jsPDF('p', 'pt', 'a4'), els = box.querySelectorAll('.tcp-a4');
        for (var n = 0; n < els.length; n++) {
          pr.setProgress(50 + Math.round(n / els.length * 48), 'กำลังสร้างหน้า ' + (n + 1) + '/' + els.length);
          var cv = await html2canvas(els[n], { scale: 1.6, backgroundColor: '#ffffff', logging: false, windowWidth: 794 });
          if (n) pdf.addPage(); pdf.addImage(cv.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, 595.28, 841.89);
        }
        var fn = ('รายงานการเข้าเรียน ' + (S.subject.code || S.subject.name) + ' ' + S.subject.room + ' ' + rangeT).replace(/[\\/:*?"<>|]+/g, '-') + '.pdf';
        downloadBlob(pdf.output('blob'), fn);
      } finally { box.remove(); }
      return { ok: true };
    }, { successLabel: 'ดาวน์โหลด PDF แล้ว' });
  }
  // ตัดกลางภาพเป็น 4:3 (html2canvas ไม่รองรับ object-fit)
  function cropCover(url) {
    return new Promise(function (res) {
      if (!url) { res(''); return; } var im = new Image();
      im.onload = function () { var W = 600, H = 450, c = document.createElement('canvas'); c.width = W; c.height = H; var r = Math.max(W / im.width, H / im.height), w = im.width * r, h = im.height * r; c.getContext('2d').drawImage(im, (W - w) / 2, (H - h) / 2, w, h); try { res(c.toDataURL('image/jpeg', 0.85)); } catch (e) { res(url); } };
      im.onerror = function () { res(''); }; im.src = url;
    });
  }
  // ---------- 2.00.3: รูปที่ต้องมี (โฮมรูม-จัดกิจกรรม / เขตพื้นที่ / สอนแทน) ----------
  function resizeImg(file) {
    return new Promise(function (resolve, reject) {
      var rd = new FileReader(); rd.onerror = function () { reject(new Error('read')); };
      rd.onload = function () { var img = new Image(); img.onerror = function () { reject(new Error('img')); }; img.onload = function () { var k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); resolve(c.toDataURL('image/jpeg', 0.82)); }; img.src = String(rd.result); };
      rd.readAsDataURL(file);
    });
  }
  function photoBox(label, oldId) {
    return '<div class="tc-ph" data-ph><div class="tc-ph-l"><i class="fa-solid fa-camera"></i> ' + label + ' <span class="req">* 1 รูป</span></div><div class="tc-ph-b" data-ph-b>' +
      (oldId ? '<span class="cb-mut" data-ph-old>มีรูปเดิมแล้ว</span> <button type="button" class="btn btn-secondary btn-sm" data-ph-view="' + esc(oldId) + '"><i class="fa-solid fa-eye"></i> ดูรูปเดิม</button> ' : '<span class="cb-mut" data-ph-old>ยังไม่มีรูป</span> ') +
      '<button type="button" class="btn btn-primary btn-sm" data-ph-pick><i class="fa-solid fa-image"></i> ' + (oldId ? 'เปลี่ยนรูป' : 'เลือกรูป') + '</button><input type="file" accept="image/*" hidden data-ph-in /></div><div class="tc-ph-prev" data-ph-prev></div></div>';
  }
  function recSectionHtml(o, r) {
    var h = '', k = S.recKind, lg = k ? (S.logs || []).filter(function (l) { return l.date === o.date; })[0] || null : null;
    if (k === 'homeroom') {
      var held = lg ? lg.held : null;
      h += '<div class="tc-rec" data-rec="homeroom"><div class="tc-rec-h"><i class="fa-solid fa-house-user"></i> บันทึกกิจกรรมโฮมรูม' + (lg && lg.recordedBy ? ' <span class="cb-mut">· ล่าสุดโดย ' + esc(lg.recordedBy) + '</span>' : '') + '</div>' +
        '<div class="cb-seg-row"><button type="button" class="cb-seg' + (held === true ? ' on' : '') + '" data-held="1">จัดกิจกรรม</button><button type="button" class="cb-seg' + (held === false ? ' on' : '') + '" data-held="0">ไม่ได้จัด</button></div>' +
        '<div data-hr-yes' + (held === true ? '' : ' hidden') + '><div class="field"><label>ชื่อกิจกรรม</label><input type="text" maxlength="200" data-hr-act value="' + esc(lg ? lg.activity : '') + '" /></div><div class="field"><label>รายละเอียด (ไม่บังคับ)</label><input type="text" maxlength="500" data-hr-note value="' + esc(lg ? lg.note : '') + '" /></div>' + photoBox('รูปกิจกรรม', lg && lg.photos && lg.photos[0] ? lg.photos[0].id : '') + '</div>' +
        '<div data-hr-no' + (held === false ? '' : ' hidden') + '><div class="field"><label>เหตุผลที่ไม่ได้จัด</label><input type="text" maxlength="300" data-hr-reason value="' + esc(lg ? lg.reason : '') + '" /></div></div></div>';
    } else if (k === 'zone') {
      h += '<div class="tc-rec" data-rec="zone"><div class="tc-rec-h"><i class="fa-solid fa-map-location-dot"></i> รายงานเขตพื้นที่</div><div class="field"><label>สภาพเขตพื้นที่</label><input type="text" maxlength="300" data-zone-cond value="' + esc(lg ? lg.condition : '') + '" /></div>' + photoBox('รูปเขตพื้นที่', lg && lg.photos && lg.photos[0] ? lg.photos[0].id : '') + '</div>';
    }
    var asg = subOf(S.subject.id, o.date, o.period), subBy = r && r.substituteTeacher ? r.substituteTeacher : asg && asg.assigned ? B.teacherName : '';
    if (subBy && S.features && S.features.substitute) h += '<div class="tc-rec" data-rec="substitute"><div class="tc-rec-h"><i class="fa-solid fa-user-clock"></i> สอนแทนโดย ' + esc(subBy) + '</div>' + photoBox('รูปการสอนแทน', r && r.subPhoto ? r.subPhoto.id : '') + '</div>';
    return h;
  }
  function openOcc(o) {
    var r = o.rec, recs = r ? r.records || {} : {}, list = STATUS.slice(); if (o.act) list.unshift('ร่วมกิจกรรม');
    var hist = r && realLog(r).length ? '<div class="cb-log" style="margin-bottom:8px"><i class="fa-solid fa-clock-rotate-left"></i> ' + realLog(r).slice().reverse().slice(0, 5).map(function (l) { return esc(l.by || '-') + ' · ' + (l.kind === 'late' ? 'บันทึกย้อนหลัง' : 'แก้ไข') + (l.via === 'att-admin' ? ' (Super Admin เว็บเช็คชื่อ)' : '') + ' · ' + esc(formatDateTimeThai(l.at)); }).join('<br>') + '</div>' : '';
    var lg = S.recKind ? (S.logs || []).filter(function (l) { return l.date === o.date; })[0] || null : null;
    var ph = {}; // รูปใหม่ของแต่ละส่วน (data URL)
    modal((r ? 'แก้ไขการเช็คชื่อ' : 'บันทึกย้อนหลัง') + ' · ' + thD(o.date) + ' คาบ ' + plabel(o.period),
      '<p class="cb-mut" style="margin-top:-4px">' + esc((S.subject.code ? S.subject.code + ' ' : '') + S.subject.name + ' · ' + S.subject.room) + (r ? ' · เช็คครั้งแรกโดย ' + esc(firstBy(r)) : '') + '</p>' + hist +
      '<div class="cb-toolbar"><button type="button" class="btn btn-secondary btn-sm" data-allp><i class="fa-solid fa-check-double"></i> มาทั้งหมด</button><span class="cb-mut" id="tcCnt"></span></div><div class="cb-pick tall"><table class="cb-tbl"><tbody id="tcRows">' +
      (S.students || []).map(function (s) {
        // 2.33.0: ป้ายขอเวลาเรียน — ผู้อนุมัติตามหนังสือ · กดดูรายละเอียดในหน้าขอเวลาเรียน (ถ้ามีสิทธิ์ดู)
        function grantLine(g) { var m = g.m || {}, ss = getSession() || {}, tip = 'ขอเวลาเรียน: ' + (g.title || '') + (m.appr ? ' · อนุมัติโดย ' + m.appr : m.rec ? ' · บันทึกโดย ' + m.rec : ''), inner = '<i class="fa-solid fa-person-running"></i> ขอเวลาเรียน: ' + esc(g.title) + (g.by ? ' · ' + esc(g.by) : '') + (m.appr ? ' · อนุมัติโดย ' + esc(m.appr) : '');
          return '<div class="cb-mut" style="color:#0e7490;font-size:.78rem" title="' + esc(tip) + '">' + (ss.rt && m.id ? '<a href="reqtime.html#rt=' + encodeURIComponent(m.id) + '" target="_blank" rel="noopener" style="color:inherit">' + inner + ' <i class="fa-solid fa-up-right-from-square" style="font-size:.7rem"></i></a>' : inner) + '</div>'; }
        // 2.17.0: ขอเวลาเรียน (อนุมัติแล้ว) — มีปุ่ม "ร่วมกิจกรรม" + เลือกให้ (ถ้ายังไม่เคยเช็คคาบนี้) · ครูแก้ได้
        var g = (S.grants || []).filter(function (x) { return x.sid === s.id && x.date === o.date && (!(x.periods || []).length || x.periods.map(Number).indexOf(Number(o.period)) !== -1); })[0];
        var L = g && list.indexOf('ร่วมกิจกรรม') === -1 ? ['ร่วมกิจกรรม'].concat(list) : list, cur = recs[s.id] || (g && !r ? 'ร่วมกิจกรรม' : '');
        // 2.34.0: ป้ายเตือนสีส้ม — วันนั้นนักเรียนมีลา (คาบใดก็ได้) หรือขาดคาบอื่นที่ไม่ได้ขอตั้งแต่ 2 คาบ · ยังเลือกร่วมกิจกรรมให้ตามเดิม
        function grantWarn(g) {
          var L = ((S.gday || {})[s.id + '|' + o.date] || []).filter(function (x) { return Number(x[0]) !== Number(o.period); }), inReq = function (p) { return !(g.periods || []).length || g.periods.map(Number).indexOf(Number(p)) !== -1; };
          var lv = L.filter(function (x) { return x[1] === 'ลาป่วย' || x[1] === 'ลากิจ'; }), ab = L.filter(function (x) { return (x[1] === 'ขาด' || x[1] === 'โดดเรียน') && !inReq(x[0]); });
          if (!lv.length && ab.length < 2) return '';
          var by = {}; lv.concat(ab.length ? ab.map(function (x) { return [x[0], 'ขาด']; }) : []).forEach(function (x) { (by[x[1]] = by[x[1]] || []).push(plabel(x[0])); });
          return '<div class="cb-mut tc-gw"><i class="fa-solid fa-triangle-exclamation"></i> วันนั้น' + Object.keys(by).map(function (k) { return k + ' คาบ ' + by[k].join(', '); }).join(' · ') + ' — ตรวจว่าไปร่วมกิจกรรมจริงไหม</div>';
        }
        return '<tr data-sid="' + esc(s.id) + '"><td>' + esc(s.number) + '</td><td>' + esc(s.name) + (g ? grantLine(g) + grantWarn(g) : '') + '</td><td><div class="cb-st">' + L.map(function (x) { return '<button type="button" data-st="' + x + '" class="' + (cur === x ? 'on' : '') + '" style="--c:' + SCOLOR[x] + '">' + x + '</button>'; }).join('') + '</div></td></tr>'; }).join('') + '</tbody></table></div>' + recSectionHtml(o, r),
      '<button type="button" class="btn btn-success" data-tc-save><i class="fa-solid fa-check"></i> บันทึก</button>');
    var mb = document.getElementById('cbModalBody'), held = lg ? lg.held : null;
    tcSig0 = window.BackNav ? BackNav.sig(mb) : null;
    // 2.31.1: ป็อปอัปก่อนบันทึก (เหมือนเว็บเช็คชื่อ) — บันทึกย้อนหลังที่มีโดดเรียน = รายชื่อ + คะแนนที่หัก · แก้คาบที่บันทึกแล้ว = ถามยืนยันแก้ไขเสมอ
    async function skipAsk(records) {
      var W = S.skipWarn || {}, on = !!W.on, old = r ? r.records || {} : {}, L = S.students || [];
      var sk = on ? L.filter(function (s) { return records[s.id] === 'โดดเรียน'; }) : [];
      var back = r && on ? L.filter(function (s) { return old[s.id] === 'โดดเรียน' && records[s.id] && records[s.id] !== 'โดดเรียน'; }) : [];
      var chg = r ? L.filter(function (s) { return records[s.id] && old[s.id] !== records[s.id]; }).length : 0;
      if (!r && !sk.length) return true;
      var nm = function (A) { return A.map(function (s) { return 'เลขที่ ' + escapeHtml(s.number) + ' · ' + escapeHtml(s.name); }).join('<br>'); };
      var m = r ? 'คาบนี้บันทึกการเช็คชื่อไว้แล้ว — ต้องการแก้ไขใช่ไหม?<br>' + (chg ? 'เปลี่ยนสถานะ ' + chg + ' คน' : 'ยังไม่ได้เปลี่ยนสถานะของใคร') : '';
      if (sk.length) m += (m ? '<br><br>' : '') + '<b>โดดเรียน ' + sk.length + ' คน</b><br>' + nm(sk) + '<br><br><b>หักคะแนนพฤติกรรมอัตโนมัติ คนละ ' + (Number(W.pts) || 0) + ' คะแนน (คาบนี้)</b>';
      if (back.length) m += '<br><br><b>ไม่ได้โดดเรียนแล้ว — คืนคะแนนให้เองในรอบถัดไป</b><br>' + nm(back);
      if (sk.length || back.length) m += '<br><br>ระบบส่งข้อมูลให้กิจการนักเรียนรอบ ' + escapeHtml(W.times || '12:30 และ 18:30 น.');
      return askConfirm(m, r ? 'ยืนยันแก้ไขการเช็คชื่อ' : 'มีนักเรียนโดดเรียน ' + sk.length + ' คน');
    }
    function cnt() { var n = 0, e = 0; mb.querySelectorAll('#tcRows tr').forEach(function (tr) { if (tr.querySelector('button.on')) n++; else e++; }); document.getElementById('tcCnt').textContent = 'เลือกแล้ว ' + n + (e ? ' · ยังไม่เลือก ' + e : ''); }
    cnt();
    mb.onclick = async function (e) {
      var t = e.target.closest('[data-st]'); if (t) { t.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); cnt(); return; }
      if (e.target.closest('[data-allp]')) { mb.querySelectorAll('#tcRows tr').forEach(function (tr) { if (!tr.querySelector('button.on')) tr.querySelector('[data-st="' + (o.act ? 'ร่วมกิจกรรม' : 'มา') + '"]').classList.add('on'); }); cnt(); return; }
      if ((t = e.target.closest('[data-held]'))) { held = t.getAttribute('data-held') === '1'; mb.querySelectorAll('[data-held]').forEach(function (b) { b.classList.toggle('on', b === t); }); mb.querySelector('[data-hr-yes]').hidden = !held; mb.querySelector('[data-hr-no]').hidden = held; return; }
      if ((t = e.target.closest('[data-ph-pick]'))) { t.parentNode.querySelector('[data-ph-in]').click(); return; }
      if ((t = e.target.closest('[data-ph-rm]'))) { var bx = t.closest('[data-ph]'); delete ph[bx.closest('[data-rec]').getAttribute('data-rec')]; bx.querySelector('[data-ph-prev]').innerHTML = ''; return; }
      if ((t = e.target.closest('[data-ph-view]'))) {
        var pv = t.closest('[data-ph]').querySelector('[data-ph-prev]'); pv.innerHTML = '<span class="cb-mut"><i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลดรูปเดิม…</span>';
        try { var img = await apiCall('teachPhoto', TY(Object.assign({ subjectId: S.subject.id, id: t.getAttribute('data-ph-view') }, st.forUser ? { forUser: st.forUser } : {}))); pv.innerHTML = '<a href="' + img.image + '" target="_blank" rel="noopener"><img src="' + img.image + '" alt="รูปเดิม" /></a>'; }
        catch (er) { pv.innerHTML = err(er.message); }
      }
    };
    mb.onchange = async function (e) {
      var inp = e.target.closest('[data-ph-in]'); if (!inp) return;
      var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
      if (!/^image\//.test(f.type)) { showToast('แนบได้เฉพาะไฟล์รูปภาพ', true); return; }
      var bx = inp.closest('[data-ph]'), key = bx.closest('[data-rec]').getAttribute('data-rec');
      try { ph[key] = await resizeImg(f); } catch (er) { showToast('อ่านไฟล์รูปนี้ไม่ได้ ลองไฟล์อื่น', true); return; }
      bx.querySelector('[data-ph-prev]').innerHTML = '<div class="tc-ph-new"><img src="' + ph[key] + '" alt="รูปใหม่" /><button type="button" class="tc-ph-x" data-ph-rm aria-label="เอารูปออก"><i class="fa-solid fa-xmark"></i></button><small>รูปใหม่ (แทนรูปเดิมเมื่อบันทึก)</small></div>';
    };
    function hasOld(key) { var b = mb.querySelector('[data-rec="' + key + '"] [data-ph-view]'); return !!b; }
    function recErr() {
      var k = S.recKind;
      if (k === 'homeroom') {
        if (held !== true && held !== false) return 'กรุณาเลือกว่า "จัดกิจกรรม" หรือ "ไม่ได้จัด"';
        if (held && !mb.querySelector('[data-hr-act]').value.trim()) return 'กรุณาพิมพ์ชื่อกิจกรรมโฮมรูมที่จัด';
        if (held && !ph.homeroom && !hasOld('homeroom')) return 'กรุณาแนบรูปกิจกรรม 1 รูปก่อนบันทึก';
        if (!held && !mb.querySelector('[data-hr-reason]').value.trim()) return 'กรุณาพิมพ์เหตุผลที่ไม่ได้จัดกิจกรรมโฮมรูม';
      } else if (k === 'zone') {
        if (!mb.querySelector('[data-zone-cond]').value.trim()) return 'กรุณาระบุสภาพเขตพื้นที่';
        if (!ph.zone && !hasOld('zone')) return 'กรุณาแนบรูปรายงานเขตพื้นที่ 1 รูปก่อนบันทึก';
      }
      if (mb.querySelector('[data-rec="substitute"]') && !ph.substitute && !hasOld('substitute')) return 'กรุณาแนบรูปการสอนแทน 1 รูปก่อนบันทึก';
      return '';
    }
    document.getElementById('cbModalActions').onclick = async function (e) {
      if (!e.target.closest('[data-tc-save]')) return;
      if (B && B.past) { showToast('ภาคเรียนที่ผ่านมาแล้ว ดูได้อย่างเดียว', true); return; }
      var records = {}, empty = 0; mb.querySelectorAll('#tcRows tr').forEach(function (tr) { var on = tr.querySelector('button.on'); if (on) records[tr.getAttribute('data-sid')] = on.getAttribute('data-st'); else empty++; });
      if (!Object.keys(records).length) { showToast('ยังไม่ได้เช็คชื่อนักเรียน', true); return; }
      var re = recErr(); if (re) { showToast(re, true); var sec = mb.querySelector('.tc-rec'); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (empty && !(await askConfirm('ยังไม่ได้เลือกสถานะ ' + empty + ' คน — บันทึกเท่าที่เลือกไว้?', 'บันทึกการเช็คชื่อ'))) return;
      if (!(await skipAsk(records))) return; // 2.31.1: ยืนยันแก้ไข / เตือนโดดเรียน (หักคะแนนอัตโนมัติ)
      var pl = Object.assign({ subjectId: S.subject.id, date: o.date, period: o.period, records: records }, st.forUser ? { forUser: st.forUser } : {});
      if (S.recKind === 'homeroom') pl.hr = { held: held, activity: held ? mb.querySelector('[data-hr-act]').value.trim() : '', note: held ? mb.querySelector('[data-hr-note]').value.trim() : '', reason: held ? '' : mb.querySelector('[data-hr-reason]').value.trim(), photo: held && ph.homeroom ? ph.homeroom.split(',')[1] : '' };
      else if (S.recKind === 'zone') pl.hr = { condition: mb.querySelector('[data-zone-cond]').value.trim(), photo: ph.zone ? ph.zone.split(',')[1] : '' };
      if (ph.substitute) pl.subPhoto = ph.substitute.split(',')[1];
      var res = await withProgress(ph.homeroom || ph.zone || ph.substitute ? 'กำลังส่งรูปและบันทึกการเช็คชื่อ' : 'กำลังบันทึกการเช็คชื่อ', function () { return apiCall('teachSave', pl); }, { successLabel: r ? 'แก้ไขแล้ว (บันทึกประวัติ)' : 'บันทึกย้อนหลังแล้ว (บันทึกประวัติ)' });
      if (res.ok) {
        closeModal(); delete cache[S.subject.id]; _occ = null;
        var ck = (B.checked[S.subject.id] = B.checked[S.subject.id] || []), key = o.date + '|' + o.period; if (ck.indexOf(key) === -1) ck.push(key);
        if (st.page === 'subs') { renderTabs(); renderSubs(); } else { renderCards(); await loadSub(); }
      }
    };
  }
  // ---------- 2.19.0: แท็บ "คาบสอนแทน" — คาบที่เคยสอนแทน (เช็คแล้ว) + คาบที่ระบบสอนแทนมอบหมาย ----------
  function subOf(sid, date, p) { return (B && B.subs || []).filter(function (x) { return x.subjectId === sid && x.date === date && Number(x.period) === Number(p); })[0] || null; }
  function subChecked(x) { return ((B.checked || {})[x.subjectId] || []).indexOf(x.date + '|' + Number(x.period)) !== -1; }
  function subInfoOf(x) { return (B.subInfo || []).filter(function (i) { return i.subjectId === x.subjectId && i.date === x.date && Number(i.period) === Number(x.period); })[0] || null; }
  function monOf(ds) { var d = dP(ds), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return ymd(d); }
  function renderSubs() {
    var list = (B.subs || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date) || a.period - b.period; }), today = B.today || '';
    var done = list.filter(subChecked).length, wait = list.filter(function (x) { return !subChecked(x) && x.date <= today; }).length, soon = list.filter(function (x) { return !subChecked(x) && x.date > today; }).length;
    var thisMon = monOf(today), lastMon = ymd(new Date(dP(thisMon).getTime() - 7 * 864e5)), groups = [], gm = {};
    list.forEach(function (x) { var m = x.date > today && monOf(x.date) > thisMon ? 'next' : monOf(x.date); if (!gm[m]) { gm[m] = []; groups.push(m); } gm[m].push(x); });
    function wkLabel(m) { if (m === 'next') return 'ล่วงหน้า'; var e = ymd(new Date(dP(m).getTime() + 4 * 864e5)), t = dP(m).getDate() + '–' + dP(e).getDate() + ' ' + MS[dP(e).getMonth()]; return (m === thisMon ? 'สัปดาห์นี้ · ' : m === lastMon ? 'สัปดาห์ก่อน · ' : '') + t; }
    var h = '<div class="card"><h3 style="margin-top:0">คาบสอนแทน · ภาคเรียนที่ ' + esc(B.term.term) + '/' + esc(B.term.year) + (B.teacherName ? ' · ' + esc(B.teacherName) : '') + '</h3>' +
      '<div class="tc-skp"><div><span>ทั้งหมด</span><b>' + list.length + ' คาบ</b></div><div class="ok"><span>เช็คแล้ว</span><b>' + done + '</b></div><div class="wt"><span>ยังไม่เช็ค</span><b>' + wait + '</b></div>' + (soon ? '<div><span>ล่วงหน้า</span><b>' + soon + '</b></div>' : '') + '</div>' +
      '<div class="cb-tbl-wrap"><table class="cb-tbl tc-stb"><thead><tr><th>วันที่</th><th>คาบ</th><th>วิชา</th><th>ห้อง</th><th>ครูเจ้าของวิชา</th><th>สถานะ</th><th></th></tr></thead><tbody>';
    groups.forEach(function (m) {
      h += '<tr class="tc-wk"><td colspan="7">' + esc(wkLabel(m)) + '</td></tr>';
      gm[m].forEach(function (x) {
        var sj = B.subjects.filter(function (s) { return s.id === x.subjectId; })[0] || { name: '-', code: '', room: '', teachers: [] }, ck = subChecked(x), info = subInfoOf(x), fut = x.date > today;
        var owner = info && info.absent ? info.absent : (sj.teachers || []).join(', ');
        var stH = ck ? '<span class="cb-tag ok">เช็คแล้ว</span>' : fut ? '<span class="cb-tag gr">ยังไม่ถึง</span>' : '<span class="cb-tag no">ยังไม่เช็ค</span>';
        var btn = fut ? '' : '<button type="button" class="btn btn-' + (ck ? 'secondary' : 'success') + ' btn-sm" data-sub-occ="' + esc(x.subjectId + '|' + x.date + '|' + x.period) + '"><i class="fa-solid fa-' + (ck ? 'eye' : 'clipboard-check') + '"></i> ' + (ck ? 'ดู/แก้' : 'เช็คชื่อ') + '</button>';
        var task = info && (info.evNote || (info.evFiles || []).length) ? '<div class="tc-task"><i class="fa-solid fa-clipboard-list"></i> งานที่ครูสั่ง: ' + esc(info.evNote || '') + (info.evFiles || []).map(function (f) { return ' <a href="' + esc(f.url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-paperclip"></i> ' + esc(f.name) + '</a>'; }).join('') + '</div>' : (info && !ck ? '<div class="tc-task cb-mut"><i class="fa-solid fa-hourglass-half"></i> ครูเจ้าของวิชายังไม่ส่งงานที่สั่ง</div>' : '');
        h += '<tr><td class="nw"><b>' + thD(x.date) + '</b>' + (x.date === today ? ' <span class="tc-today">วันนี้</span>' : '') + '</td><td class="nw">' + plabel(x.period) + ' <span class="cb-mut">(' + (TIMES[String(x.period)] || '') + ')</span></td><td>' + esc((sj.code ? sj.code + ' ' : '') + sj.name) + task + '</td><td class="nw">' + esc(sj.room) + '</td><td class="cb-mut">' + esc(owner) + '</td><td>' + stH + '</td><td class="r">' + btn + '</td></tr>';
      });
    });
    if (!list.length) h += '<tr><td colspan="7" class="cb-mut">ยังไม่มีคาบสอนแทนในภาคเรียนนี้</td></tr>';
    body.innerHTML = h + '</tbody></table></div><p class="cb-mut" style="margin:10px 0 0;font-size:.85rem">คาบที่เช็คชื่อแบบ "มีการสอนแทน" แล้วเลือกชื่อคุณ จะขึ้นในแท็บนี้ · แก้ไขย้อนหลังได้เฉพาะคาบที่สอนแทน</p></div>';
  }
  async function openSubOcc(k, btn) {
    var a = k.split('|'), sid = a[0];
    if (!cache[sid]) {
      var old = btn ? btn.innerHTML : ''; if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลด'; }
      try { cache[sid] = await apiCall('teachSubject', TY(Object.assign({ subjectId: sid }, st.forUser ? { forUser: st.forUser } : {}))); } catch (e) { showToast(e.message, true); return; }
      finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
    }
    S = cache[sid]; st.sub = sid; _occ = null;
    var o = occs().filter(function (x) { return x.date === a[1] && String(x.period) === String(Number(a[2])); })[0];
    if (!o) { showToast('คาบนี้อยู่นอกระยะเวลาการเช็คชื่อ หรือเป็นวันหยุด', true); return; }
    openOcc(o);
  }
  body.addEventListener('click', function (e) {
    var t;
    if (st.page === 'interns' || st.page === 'att') return;
    if (st.page === 'subs') { if ((t = e.target.closest('[data-sub-occ]'))) openSubOcc(t.getAttribute('data-sub-occ'), t); return; }
    if ((t = e.target.closest('[data-sub]'))) { if (st.sub === t.getAttribute('data-sub')) return; st.sub = t.getAttribute('data-sub'); _occ = null; loadSub(); return; }
    if ((t = e.target.closest('[data-view]'))) { st.view = t.getAttribute('data-view'); render(); return; }
    if (e.target.closest('[data-tc-pdf]')) { if (S && S.subject) openPdf(); return; }
    if ((t = e.target.closest('[data-occ]'))) { var k = t.getAttribute('data-occ').split('|'), o = occs().filter(function (x) { return x.date === k[0] && String(x.period) === k[1]; })[0]; if (o) openOcc(o); }
  });
  if (st.page === 'interns') tabsEl.innerHTML = pageTabs(); else if (st.page === 'att') mountAtt(); else boot(); // 'week' วาดใน boot() · 'interns' รอผล internMine
})();
