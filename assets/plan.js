/* โครงการและงบประมาณ (2.41.0) — หน้า plan.html
 * แท็บ: โครงการของฉัน · รออนุมัติ (หัวหน้ากลุ่มบริหารงาน) · ทุกโครงการ / ภาพรวมงบประมาณ / ตั้งค่า (งานแผน)
 * ฟอร์มตามแบบ "แผนการดำเนินโครงการโรงเรียนบุ่งคล้านคร" ปี 2570 — ทุกกิจกรรมอยู่ในฟอร์มเดียว · PDF (หลัก) / Word (.docx)
 * ปิดระบบอยู่ = ใช้ได้เฉพาะแอดมิน / ผู้ดูแลโครงการและงบประมาณ (ทดลอง) */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('plan'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('pjBody'), tabsEl = document.getElementById('pjTabs'), offEl = document.getElementById('pjOff');
  var B = null, st = { tab: '', year: '', q: '', fs: '', fg: '' }, LIST = null, ED = null, SET = null;
  var GOPEN = {}; try { GOPEN = JSON.parse(sessionStorage.getItem('pj:gopen') || '{}') || {}; } catch (e) { GOPEN = {}; } // 2.46.0: กลุ่มที่ขยายอยู่ (จำระหว่างใช้งาน)
  function saveGOpen() { try { sessionStorage.setItem('pj:gopen', JSON.stringify(GOPEN)); } catch (e) { /* ข้าม */ } }
  var MF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var MG = ['ต.ค.', 'พ.ย.', 'ธ.ค.', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.'];
  var STL = { draft: ['d', 'ร่าง'], wait_gh: ['g', 'รอหัวหน้ากลุ่ม'], wait_plan: ['s', 'รองานแผนตรวจ'], returned: ['r', 'ส่งกลับแก้'], approved: ['a', 'อนุมัติแล้ว'] };
  var LISTS = [['std', 'มาตรฐานการศึกษา สพฐ.'], ['pol', 'นโยบายและจุดเน้น สพฐ.'], ['dist', 'กลยุทธ์ สพม.บึงกาฬ'], ['sch', 'กลยุทธ์โรงเรียน']];
  var SECS = [['h', 'หัวโครงการ'], ['reason', '1. หลักการและเหตุผล'], ['obj', '2. วัตถุประสงค์'], ['goal', '3. เป้าหมาย'], ['steps', '4. ขั้นตอนและระยะเวลา'], ['time', '5. ระยะเวลาดำเนินการ'], ['bud', '6. งบประมาณ'], ['org', '7. หน่วยงานที่เกี่ยวข้อง'], ['expect', '8. ผลที่คาดว่าจะได้รับ'], ['evalm', '9. การติดตามประเมินผล'], ['kpi', '10. ตัวชี้วัดความสำเร็จ'], ['tools', '11. เครื่องมือที่ใช้'], ['sign', 'ผู้ลงนาม']];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function err(m) { return '<div class="error-box">' + esc(m) + '</div>'; }
  function num(n) { n = Number(n) || 0; return n ? n.toLocaleString('th-TH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) : '–'; }
  function sum(a) { return (a || []).reduce(function (t, x) { return t + (Number(x) || 0); }, 0); }
  function add4(L) { return L.reduce(function (t, a) { return t.map(function (x, i) { return Math.round((x + (Number(a && a[i]) || 0)) * 100) / 100; }); }, [0, 0, 0, 0]); }
  function thDate(s) { if (!s) return ''; var p = s.split('-'); return +p[2] + ' ' + MF[+p[1] - 1] + ' ' + (+p[0] + 543); }
  function stPill(s) { var x = STL[s] || STL.draft; return '<span class="pj-st st-' + x[0] + '">' + x[1] + '</span>'; }
  function grpOf(k) { return (B.cfg.groups || []).filter(function (g) { return g.k === k; })[0] || null; }
  function sel(attr, opts, v) { return '<select ' + attr + '>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  function R() { return B.rights || {}; }
  async function quietCall(fn) { try { return { ok: true, data: await fn() }; } catch (e) { showToast(e.message, true); return { ok: false, error: e }; } }
  function fiscalLabel(y) { return 'ปีงบประมาณ ' + y; }

  async function boot(year) {
    try { B = await apiCall('planBoot', { year: year || st.year || '' }); } catch (e) { tabsEl.innerHTML = ''; body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    st.year = B.year; LIST = null;
    var T = tabs(); if (!st.tab || !T.some(function (t) { return t[0] === st.tab; })) st.tab = T[0] ? T[0][0] : '';
    offEl.innerHTML = B.cfg.enabled ? '' : '<div class="pj-off">' + ic('fa-flask') + ' <span><b>ระบบโครงการและงบประมาณยังไม่เปิดใช้</b> · ตอนนี้ใช้ได้เฉพาะแอดมินและผู้ดูแลโครงการและงบประมาณ (ทดลอง / เตรียมข้อมูล) · ครูยังไม่เห็นเมนูนี้' + (R().sup ? ' · เปิดได้ที่แท็บ "ตั้งค่า"' : '') + '</span></div>';
    show();
  }
  function tabs() {
    var r = R(), T = [];
    if (r.write || (B.mine || []).length) T.push(['mine', 'fa-folder-open', 'โครงการของฉัน']);
    if ((r.gh || []).length) T.push(['gh', 'fa-user-check', 'รออนุมัติ' + (B.gh.filter(function (x) { return x.status === 'wait_gh'; }).length ? ' <span class="pj-badge">' + B.gh.filter(function (x) { return x.status === 'wait_gh'; }).length + '</span>' : '')]);
    if (r.view) { T.push(['all', 'fa-list-check', 'ทุกโครงการ']); T.push(['bud', 'fa-coins', 'ภาพรวมงบประมาณ']); }
    if (r.manage) T.push(['set', 'fa-gear', 'ตั้งค่า']);
    return T;
  }
  function paintTabs() { tabsEl.innerHTML = ED ? '' : tabs().map(function (t) { return '<button type="button" class="tab-btn' + (t[0] === st.tab ? ' active' : '') + '" data-pj-tab="' + t[0] + '" role="tab">' + ic(t[1] + ' ui-icon') + ' ' + t[2] + '</button>'; }).join(''); }
  function yearSel() { return B.years.length > 1 ? sel('id="pjYear" aria-label="ปีงบประมาณ" style="width:auto"', B.years.map(function (y) { return [y, fiscalLabel(y) + (y === B.cfg.year ? ' (ปีปัจจุบัน)' : '')]; }), st.year) : '<span class="pj-chip">' + fiscalLabel(st.year) + '</span>'; }
  async function show() {
    paintTabs();
    if (ED) { paintEditor(); return; }
    if (st.tab === 'mine') showMine(); else if (st.tab === 'gh') showGh(); else if (st.tab === 'all') await showAll(); else if (st.tab === 'bud') await showBud(); else if (st.tab === 'set') showSet();
    else body.innerHTML = '<div class="card">' + err('บัญชีนี้ไม่มีสิทธิ์ใช้งานโครงการและงบประมาณ') + '</div>';
  }

  // ---------- การ์ดโครงการ ----------
  function card(p, acts) {
    var g = grpOf(p.grp), al = sum(p.alloc), rq = sum(p.req);
    return '<div class="pj-card" data-pj-open="' + esc(p.id) + '"><div class="pj-ic">' + ic(p.src === 'extra' ? 'fa-file-circle-plus' : 'fa-file-lines') + '</div><div class="t">' +
      '<h4>' + (p.code ? '<span class="pj-code">' + esc(p.code) + '</span> ' : '') + esc(p.name) + (p.src === 'extra' ? ' <span class="pj-tag">โครงการเพิ่มเติม</span>' : '') + '</h4>' +
      '<div class="pj-meta"><span>' + ic('fa-sitemap') + esc(g ? g.n : 'ยังไม่ระบุกลุ่ม') + '</span>' + (acts ? '<span>' + ic('fa-user') + esc(p.owner || 'ยังไม่ระบุผู้รับผิดชอบ') + '</span>' : '') + '<span>' + ic('fa-layer-group') + p.acts + ' กิจกรรม</span>' +
      (al ? '<span>' + ic('fa-coins') + 'จัดสรร ' + num(al) + '</span>' : '') + (rq ? '<span class="' + (al && rq > al ? 'pj-over' : '') + '">' + ic('fa-receipt') + 'ขอใช้ ' + num(rq) + '</span>' : '') + '</div>' +
      (p.status === 'returned' && p.note ? '<div class="pj-note">' + ic('fa-comment-dots') + ' ' + esc(p.note) + '</div>' : '') +
      (p.status === 'draft' && p.src === 'plan' && !p.filled ? '<div class="pj-hint">' + ic('fa-pen') + ' ได้รับมอบหมายจากงานแผน — ยังไม่ได้เขียนฟอร์ม</div>' : '') + '</div>' + stPill(p.status) + '<span class="pj-go">' + ic('fa-chevron-right') + '</span></div>';
  }
  function showMine() {
    var L = B.mine || [];
    body.innerHTML = '<div class="pj-tool">' + yearSel() + '<span class="pj-sp"></span>' + (R().write && st.year === B.cfg.year ? '<button type="button" class="btn btn-secondary btn-sm" data-pj-prev>' + ic('fa-copy') + ' คัดลอกจากปีที่แล้ว</button><button type="button" class="btn btn-primary btn-sm" data-pj-new>' + ic('fa-plus') + ' เขียนโครงการเพิ่มเติม</button>' : '') + '</div>' +
      (L.length ? L.map(function (p) { return card(p); }).join('') : '<div class="card pj-empty">' + ic('fa-folder-open') + '<p>ยังไม่มีโครงการของคุณใน' + fiscalLabel(st.year) + '</p><small>โครงการที่งานแผนมอบหมายให้จะขึ้นที่นี่ · ถ้าต้องการทำโครงการที่ไม่มีในแผน กด "เขียนโครงการเพิ่มเติม" (ต้องผ่านหัวหน้ากลุ่มบริหารงานและงานแผน)</small></div>');
  }
  function showGh() {
    var L = B.gh || [], w = L.filter(function (x) { return x.status === 'wait_gh'; }), o = L.filter(function (x) { return x.status !== 'wait_gh'; });
    body.innerHTML = '<p class="pj-lead">' + ic('fa-circle-info') + ' โครงการเพิ่มเติม (ไม่มีในแผนปฏิบัติการ) ของกลุ่มที่คุณเป็นหัวหน้า — เห็นชอบแล้วจะส่งต่อให้งานแผนตรวจ</p>' +
      '<h3 class="pj-h">รอคุณพิจารณา (' + w.length + ')</h3>' + (w.length ? w.map(function (p) { return card(p, 1); }).join('') : '<div class="card pj-empty"><p>ไม่มีโครงการรอพิจารณา</p></div>') +
      (o.length ? '<h3 class="pj-h">ที่ผ่านมา</h3>' + o.map(function (p) { return card(p, 1); }).join('') : '');
  }
  async function loadList() { if (LIST && LIST.year === st.year) return LIST; LIST = await apiCall('planList', { year: st.year }); return LIST; }
  async function showAll() {
    if (!LIST) body.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { await loadList(); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    var L = LIST.items, cnt = {}; L.forEach(function (p) { cnt[p.status] = (cnt[p.status] || 0) + 1; });
    var q = st.q.replace(/\s+/g, '').toLowerCase();
    var V = L.filter(function (p) { return (!st.fs || p.status === st.fs) && (!st.fg || p.grp === st.fg) && (!q || (p.name + p.code + p.owner).replace(/\s+/g, '').toLowerCase().indexOf(q) !== -1); });
    var req = add4(L.map(function (p) { return p.req; })), al = add4(L.map(function (p) { return p.alloc; }));
    body.innerHTML = '<div class="pj-kpi"><div><b>' + L.length + '</b><span>โครงการ · ' + sum(L.map(function (p) { return p.acts; })) + ' กิจกรรม</span></div><div><b class="c-s">' + ((cnt.wait_plan || 0) + (cnt.wait_gh || 0)) + '</b><span>รอตรวจ / รออนุมัติ</span></div><div><b class="c-r">' + (cnt.returned || 0) + '</b><span>ส่งกลับแก้</span></div><div><b class="c-a">' + (cnt.approved || 0) + '</b><span>อนุมัติแล้ว</span></div><div><b>' + num(sum(al)) + '</b><span>ยอดจัดสรร · ขอใช้ ' + num(sum(req)) + '</span></div></div>' +
      '<div class="pj-tool">' + yearSel() + '<div class="pj-chips">' + [['', 'ทุกสถานะ', L.length]].concat(Object.keys(STL).map(function (k) { return [k, STL[k][1], cnt[k] || 0]; })).map(function (c) { return '<button type="button" class="pj-chip' + (st.fs === c[0] ? ' on' : '') + '" data-pj-fs="' + c[0] + '">' + c[1] + ' <small>' + c[2] + '</small></button>'; }).join('') + '</div>' +
      sel('id="pjFg" aria-label="กลุ่ม" style="width:auto"', [['', 'ทุกกลุ่มบริหารงาน']].concat(B.cfg.groups.map(function (g) { return [g.k, g.n]; })), st.fg) +
      '<input type="search" id="pjQ" class="pj-q" placeholder="ค้นชื่อโครงการ / รหัส / ผู้รับผิดชอบ" value="' + esc(st.q) + '" /><span class="pj-sp"></span><button type="button" class="btn btn-secondary btn-sm" data-pj-xlsx="list">' + ic('fa-file-excel') + ' Excel</button></div>' +
      '<div class="card pj-tw"><table class="pj-t"><thead><tr><th>รหัส</th><th>โครงการ</th><th>กลุ่ม</th><th class="r">จัดสรร</th><th class="r">ขอใช้</th><th>สถานะ</th></tr></thead><tbody>' +
      (V.length ? V.map(function (p) { var a = sum(p.alloc), r = sum(p.req); return '<tr data-pj-open="' + esc(p.id) + '"><td class="nw">' + esc(p.code || '–') + '</td><td><b>' + esc(p.name) + '</b>' + (p.src === 'extra' ? ' <span class="pj-tag">เพิ่มเติม</span>' : '') + '<br><small>' + esc(p.owner || 'ยังไม่ระบุผู้รับผิดชอบ') + '</small></td><td><small>' + esc(p.grpName) + '</small></td><td class="r">' + num(a) + '</td><td class="r' + (a && r > a ? ' pj-over' : '') + '">' + num(r) + '</td><td>' + stPill(p.status) + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="pj-mut">ไม่มีโครงการตามเงื่อนไข</td></tr>') + '</tbody></table></div>';
  }

  // 2.46.0: ล้างแผนปฏิบัติการของปีงบประมาณที่เลือก (พิมพ์ "ล้าง" ยืนยัน) — ไม่ลบโครงการที่ครูเริ่มเขียนฟอร์ม / โครงการเพิ่มเติม / ยอดการจัดสรร
  function clearPlan() {
    var L = (LIST && LIST.items || []).filter(function (p) { return p.src !== 'extra'; }), nA = sum(L.map(function (p) { return (p.allocActs || []).length; }));
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box pj-clrm" style="max-width:470px;text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-triangle-exclamation') + ' ล้างข้อมูลแผนทั้งหมด?</h3>' +
      '<p>จะลบ <b>' + L.length + ' โครงการ · ' + nA + ' กิจกรรมย่อย</b> ของ' + esc(fiscalLabel(st.year)) + ' ออกจากภาพรวมงบประมาณ เพื่อนำเข้าใหม่</p>' +
      '<ul><li>ยอดการจัดสรร (ตารางด้านบน) ไม่ถูกล้าง</li><li><b>ไม่ลบ</b> โครงการที่ครูเริ่มเขียนฟอร์มหรือส่งแล้ว และโครงการเพิ่มเติมที่ครูเขียนเอง</li><li>ปีงบประมาณอื่นไม่ถูกแตะ</li></ul>' +
      '<label class="pj-clrl" for="pjClrIn">พิมพ์คำว่า <b>ล้าง</b> เพื่อยืนยัน</label><input type="text" id="pjClrIn" autocomplete="off">' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-x>ยกเลิก</button><button type="button" class="btn btn-danger" data-go disabled>' + ic('fa-trash-can') + ' ล้างข้อมูล</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var inp = m.querySelector('#pjClrIn'), go = m.querySelector('[data-go]');
    function close() { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); }
    inp.addEventListener('input', function () { go.disabled = inp.value.trim() !== 'ล้าง'; });
    setTimeout(function () { try { inp.focus(); } catch (e) { /* ข้าม */ } }, 200);
    m.addEventListener('click', async function (e) {
      if (e.target.closest('[data-x]') || e.target === m) return close();
      if (e.target.closest('[data-go]') && !go.disabled) {
        close();
        var r = await withProgress('กำลังล้างข้อมูลแผน', function () { return apiCall('planClear', { year: st.year, confirm: 'ล้าง' }); }, { successLabel: 'ล้างแล้ว' });
        if (r.ok) { showToast('ลบ ' + r.data.deleted + ' โครงการ' + (r.data.kept ? ' · เก็บไว้ ' + r.data.kept + ' โครงการที่ครูเริ่มเขียนแล้ว' : '')); LIST = null; showBud(); }
      }
    });
  }
  // 2.46.0: ลากเรียงในกลุ่ม (เมาส์ / นิ้ว) — โครงการ (ย้ายพร้อมกิจกรรมย่อย) หรือกิจกรรมย่อยในโครงการเดียวกัน · ปล่อยแล้วบันทึกทันที
  var DRAG = null;
  function dragUnits(tb, kind, pid, el) {
    if (el && el.tagName !== 'TR') return Array.prototype.filter.call(tb.children, function (x) { return x.tagName === el.tagName && (!el.classList.length || x.classList.contains(el.classList[0])); }).map(function (x) { return [x]; }); /* 2.46.2: การ์ด / รายการในการ์ด */
    if (kind === 'a') return Array.prototype.filter.call(tb.querySelectorAll('tr.ac'), function (r) { return r.getAttribute('data-pj-of') === pid; }).map(function (r) { return [r]; });
    return Array.prototype.map.call(tb.querySelectorAll('tr.pr'), function (r) { var u = [r], n = r.nextElementSibling; while (n && n.classList.contains('ac')) { u.push(n); n = n.nextElementSibling; } return u; });
  }
  body.addEventListener('pointerdown', function (e) {
    var h = e.target.closest('[data-pj-drag]'); if (!h || e.button > 0) return;
    var kind = h.getAttribute('data-pj-drag'), tr = h.closest(kind === 'a' ? 'tr, li' : 'tr, .pj-cc'), tb = tr.parentNode, pid = kind === 'a' ? tr.getAttribute('data-pj-of') : tr.getAttribute('data-pj-row');
    var U = dragUnits(tb, kind, pid, tr); if (U.length < 2) return;
    var from = U.findIndex(function (u) { return u[0] === tr; }); if (from < 0) return;
    e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch (x) { /* ข้าม */ }
    DRAG = { h: h, tb: tb, kind: kind, pid: pid, U: U, from: from, to: from, grid: tr.classList.contains('pj-cc'), tr: tr.tagName === 'TR' };
    U[from].forEach(function (r) { r.classList.add('pj-drag'); }); document.body.classList.add('pj-noselect');
  });
  body.addEventListener('pointermove', function (e) {
    if (!DRAG) return; e.preventDefault();
    var y = e.clientY, U = DRAG.U, to = 0;
    if (DRAG.grid) { var bd = 1e9; U.forEach(function (u, i) { var r = u[0].getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = y - (r.top + r.height / 2), d = dx * dx + dy * dy; if (d < bd) { bd = d; to = i; } }); }
    else U.forEach(function (u, i) { if (i === DRAG.from) return; var a = u[0].getBoundingClientRect(), z = u[u.length - 1].getBoundingClientRect(); if (y > (a.top + z.bottom) / 2) to++; });
    DRAG.to = to;
    DRAG.tb.querySelectorAll('.pj-dropb, .pj-dropa').forEach(function (r) { r.classList.remove('pj-dropb', 'pj-dropa'); });
    if (to !== DRAG.from) { if (to < DRAG.from) U[to][0].classList.add('pj-dropb'); else U[to][U[to].length - 1].classList.add('pj-dropa'); }
    var vh = window.innerHeight; if (y < 80) window.scrollBy(0, -12); else if (y > vh - 60) window.scrollBy(0, 12);
  });
  async function dragEnd() {
    if (!DRAG) return; var D = DRAG; DRAG = null; document.body.classList.remove('pj-noselect');
    D.tb.querySelectorAll('.pj-drag, .pj-dropb, .pj-dropa').forEach(function (r) { r.classList.remove('pj-drag', 'pj-dropb', 'pj-dropa'); });
    if (D.to === D.from) return;
    var idx = D.U.map(function (u, i) { return i; }); idx.splice(D.to, 0, idx.splice(D.from, 1)[0]);
    var anchor = !D.tr ? null : D.kind === 'a' ? D.U[D.U.length - 1][0].nextElementSibling : D.tb.querySelector('tr.tot');
    idx.forEach(function (i) { D.U[i].forEach(function (r) { D.tb.insertBefore(r, anchor); }); }); /* ย้ายในหน้าก่อน (ไม่ต้องรอ) */
    try {
      if (D.kind === 'a') {
        var res = await apiCall('planOrder', { id: D.pid, order: idx }), P = LIST.items.filter(function (p) { return p.id === D.pid; })[0]; if (P) P.allocActs = res.allocActs;
      } else {
        var ids = idx.map(function (i) { return D.U[i][0].getAttribute('data-pj-row'); }); await apiCall('planOrder', { year: st.year, ids: ids });
        var pos = {}; ids.forEach(function (id, i) { pos[id] = i; }); var grpItems = LIST.items.filter(function (p) { return pos[p.id] !== undefined; }), slots = LIST.items.map(function (p, i) { return pos[p.id] !== undefined ? i : -1; }).filter(function (i) { return i >= 0; });
        grpItems.sort(function (a, b) { return pos[a.id] - pos[b.id]; }); slots.forEach(function (si, k) { LIST.items[si] = grpItems[k]; });
      }
      showToast('บันทึกลำดับแล้ว');
    } catch (x) { showToast(x.message, true); LIST = null; }
    showBud();
  }
  body.addEventListener('pointerup', dragEnd);
  body.addEventListener('pointercancel', dragEnd);

  // 2.46.2: มุมมอง / สีกลุ่ม
  function budView() { var v = ''; try { v = localStorage.getItem('pj:view') || ''; } catch (e) { v = ''; } return /^[ABC]$/.test(v) ? v : (window.innerWidth < 720 ? 'C' : 'B'); }
  function pSum(p) { var A = p.allocActs || []; return A.length ? add4(A.map(function (a) { return a.s; })) : p.alloc; }
  function grpColor(g) {
    var st = (typeof _settingsCache !== 'undefined' && _settingsCache) || (typeof cachedBrand === 'function' && cachedBrand()) || {}, dc = st.departmentColors || {};
    var nk = function (x) { return String(x || '').replace(/\s+/g, '').replace(/^กลุ่ม/, '').replace(/^บริหาร/, '').replace(/^งาน/, ''); }, want = nk(g.n);
    var k = want && Object.keys(dc).filter(function (x) { return nk(x) === want; })[0];
    var c = k ? dc[k] : ''; return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#64748b';
  }
  // ---------- ภาพรวมงบประมาณ ----------
  async function showBud() {
    if (!LIST) body.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { await loadList(); } catch (e) { body.innerHTML = '<div class="card">' + err(e.message) + '</div>'; return; }
    try { if (typeof getSiteSettings === 'function') await getSiteSettings(); } catch (e) { /* ใช้สีเทา */ }
    var L = LIST.items, src = B.cfg.sources, tot = B.cfg.total || [0, 0, 0, 0], al = add4(L.map(function (p) { return p.alloc; })), rq = add4(L.map(function (p) { return p.req; }));
    var ap = add4(L.filter(function (p) { return p.status === 'approved'; }).map(function (p) { return p.req; })), m = R().manage;
    var h = '<div class="pj-tool">' + yearSel() + '<span class="pj-sp"></span>' + (m ? '<button type="button" class="btn btn-ghost btn-sm" data-pj-tpl>' + ic('fa-download') + ' แบบฟอร์มนำเข้า</button><label class="btn btn-secondary btn-sm">' + ic('fa-file-import') + ' นำเข้าแผนจาก Excel<input type="file" id="pjImp" accept=".xlsx" hidden /></label><button type="button" class="btn btn-primary btn-sm" data-pj-alloc="">' + ic('fa-plus') + ' เพิ่มโครงการในแผน</button>' : '') + '<button type="button" class="btn btn-secondary btn-sm" data-pj-xlsx="bud">' + ic('fa-file-excel') + ' Excel</button>' + (m && L.some(function (p) { return p.src !== 'extra'; }) ? '<button type="button" class="btn btn-sm pj-clr" data-pj-clear>' + ic('fa-trash-can') + ' ล้างข้อมูลทั้งหมด</button>' : '') + '</div>';
    h += '<div class="card"><h3 class="pj-h0">' + ic('fa-coins') + ' งบประมาณ' + fiscalLabel(st.year).replace('ปีงบประมาณ', 'ปี') + (m ? ' <button type="button" class="btn btn-ghost btn-sm" data-pj-total>' + ic('fa-pen') + ' แก้ยอดการจัดสรร</button>' : '') + '</h3><div class="pj-tw"><table class="pj-t pj-bt"><thead><tr><th></th>' + src.map(function (s) { return '<th class="r">' + esc(s) + '</th>'; }).join('') + '<th class="r">รวม</th></tr></thead><tbody>' +
      [['การจัดสรร', tot, ''], ['ยอดจัดสรรตามโครงการ', al, ''], ['คงเหลือ', tot.map(function (x, i) { return Math.round((x - al[i]) * 100) / 100; }), 'rem'], ['ขอใช้ตามฟอร์ม (ทุกสถานะ)', rq, 'sub'], ['ขอใช้ (อนุมัติแล้ว)', ap, 'sub']].map(function (r) {
        return '<tr class="' + r[2] + '"><td><b>' + r[0] + '</b></td>' + r[1].map(function (x) { return '<td class="r' + (r[2] === 'rem' && x < 0 ? ' pj-over' : '') + '">' + num(x) + '</td>'; }).join('') + '<td class="r"><b>' + num(sum(r[1])) + '</b></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    // 2.46.0: แต่ละกลุ่มย่อ/ขยายได้ (ย่อเป็นค่าเริ่มต้น · หัวกลุ่มบอกจำนวนโครงการ/กิจกรรมย่อย/ยอด) · งานแผนลากเรียงในกลุ่มได้
    var GS = B.cfg.groups.concat([{ k: '', n: 'ยังไม่ระบุกลุ่ม' }]).filter(function (g) { return L.some(function (p) { return (p.grp || '') === g.k; }); });
    // 2.46.2: มุมมอง A ตารางเต็ม · B ตารางกระชับ · C การ์ด (จำในเครื่อง · คอม = B · มือถือ = C) + สีตามกลุ่มบริหารงาน
    var VW = budView();
    if (GS.length) h += '<div class="pj-gall"><span class="pj-vw" role="group" aria-label="มุมมอง">' + [['A', 'fa-table', 'ตารางเต็ม'], ['B', 'fa-table-list', 'ตารางกระชับ'], ['C', 'fa-grip', 'การ์ด']].map(function (x) { return '<button type="button" class="' + (VW === x[0] ? 'on' : '') + '" data-pj-vw="' + x[0] + '" title="' + x[2] + '">' + ic(x[1]) + '<span> ' + x[2] + '</span></button>'; }).join('') + '</span><span class="pj-sp"></span>' + (GS.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-pj-gall="1">' + ic('fa-angles-down') + ' ขยายทั้งหมด</button><button type="button" class="btn btn-ghost btn-sm" data-pj-gall="0">' + ic('fa-angles-up') + ' ย่อทั้งหมด</button>' : '') + '</div>';
    var SS = src.map(function (x) { return String(x).replace(/\s*\(.*\)\s*$/, '').replace(/^การจัดการ/, ''); });
    var kp = function (k) { return k ? ' <span class="pj-kp ' + (k === 'งานประจำ' ? 'k1' : k === 'ต่อเนื่อง' ? 'k2' : k === 'ใหม่' ? 'k3' : '') + '">' + esc(k) + '</span>' : ''; };
    var schip = function (v) { return v.map(function (x, i) { return x ? '<span class="pj-sc s' + i + '">' + esc(SS[i]) + '</span>' : ''; }).join(''); };
    var cell = function (x, mu) { return '<td class="r' + (mu ? ' mu' : '') + '">' + (x ? num(x) : '<span class="z">·</span>') + '</td>'; };
    var dgP = function () { return m ? '<td class="pj-dg" data-pj-drag="p" title="ลากเพื่อย้ายโครงการ">' + ic('fa-grip-vertical') + '</td>' : ''; };
    var dgA = function (A) { return m ? '<td class="pj-dg" data-pj-drag="a" title="ลากเพื่อเรียงกิจกรรมย่อย">' + (A.length > 1 ? ic('fa-grip-lines') : '') + '</td>' : ''; };
    GS.forEach(function (g) {
      var G = L.filter(function (p) { return (p.grp || '') === g.k; });
      var ga = add4(G.map(function (p) { return pSum(p); })), nA = sum(G.map(function (p) { return (p.allocActs || []).length; })), open = !!GOPEN[g.k], gc = grpColor(g);
      h += '<div class="card pj-tw pj-grp' + (open ? ' open' : '') + '" data-pj-g="' + esc(g.k) + '" style="--gc:' + gc + '"><button type="button" class="pj-gh" data-pj-gt="' + esc(g.k) + '" aria-expanded="' + open + '"><span class="chev">' + ic('fa-chevron-right') + '</span><span class="nm">' + esc(g.n) + '</span><span class="pj-sp"></span><span class="pj-gchips"><span>' + G.length + ' โครงการ</span><span>' + nA + ' กิจกรรมย่อย</span><span class="m">จัดสรร ' + num(sum(ga)) + ' บาท</span></span></button>';
      if (!open) { h += '</div>'; return; }
      var sumBar = '<div class="pj-gsum">รวมกลุ่ม <b>' + num(sum(ga)) + ' บาท</b>' + ga.map(function (x, i) { return x ? '<span class="pj-sc s' + i + '">' + esc(SS[i]) + ' ' + num(x) + '</span>' : ''; }).join('') + '</div>';
      if (VW === 'C') {
        h += '<div class="pj-cg"' + (m ? ' data-pj-cg="1"' : '') + '>' + G.map(function (p) {
          var A = p.allocActs || [], ps = pSum(p);
          return '<div class="pj-cc" data-pj-row="' + esc(p.id) + '"' + (m ? ' data-pj-alloc="' + esc(p.id) + '"' : '') + '><div class="hd">' + (m ? '<span class="pj-dg" data-pj-drag="p" title="ลากเพื่อย้ายโครงการ">' + ic('fa-grip-vertical') + '</span>' : '') + (p.code ? '<span class="cd">' + esc(p.code) + '</span>' : '') + '<div class="tt"><b>' + esc(p.name) + '</b>' + (p.src === 'extra' ? '<span class="pj-tag">เพิ่มเติม</span>' : '') + '</div><div class="am"><b>' + num(sum(ps)) + '</b><small>บาท</small></div></div>' +
            '<div class="ft">' + kp(p.kind) + schip(ps) + '<span class="ow">' + ic('fa-user') + ' ' + esc(p.owner || '–') + '</span></div>' +
            (A.length ? '<ul>' + A.map(function (a, ai) { return '<li data-pj-of="' + esc(p.id) + '" data-pj-ai="' + ai + '">' + (m && A.length > 1 ? '<span class="pj-dg" data-pj-drag="a" title="ลากเพื่อเรียงกิจกรรมย่อย">' + ic('fa-grip-lines') + '</span>' : '') + '<span class="n">' + esc(a.n) + '</span><span class="a">' + num(sum(a.s)) + '</span></li>'; }).join('') + '</ul>' : '') + '</div>';
        }).join('') + '</div>' + sumBar;
      } else if (VW === 'B') {
        h += '<div class="pj-tw2"><table class="pj-t pj-at pj-vb' + (m ? ' pj-dd' : '') + '"><thead><tr>' + (m ? '<th class="pj-dg"></th>' : '') + '<th>รหัส</th><th>โครงการ / กิจกรรม</th><th class="r">งบประมาณ</th><th>ผู้รับผิดชอบ</th></tr></thead><tbody>' +
          G.map(function (p) {
            var A = p.allocActs || [], ps = pSum(p);
            return '<tr class="pr" data-pj-row="' + esc(p.id) + '"' + (m ? ' data-pj-alloc="' + esc(p.id) + '"' : '') + '>' + dgP() + '<td class="cd">' + esc(p.code || '–') + '</td><td><b>' + esc(p.name) + '</b>' + kp(p.kind) + (p.src === 'extra' ? ' <span class="pj-tag">เพิ่มเติม</span>' : '') + '</td><td class="r"><b>' + num(sum(ps)) + '</b><br>' + schip(ps) + '</td><td><small class="ow">' + esc(p.owner || '–') + '</small></td></tr>' +
              A.map(function (a, ai) { return '<tr class="ac" data-pj-of="' + esc(p.id) + '" data-pj-ai="' + ai + '">' + dgA(A) + '<td></td><td class="nm2">' + esc(a.n) + kp(a.kind) + '</td><td class="r">' + num(sum(a.s)) + schip(a.s) + '</td><td><small class="ow">' + esc(a.who || '') + '</small></td></tr>'; }).join('');
          }).join('') + '<tr class="tot">' + (m ? '<td></td>' : '') + '<td></td><td>รวมกลุ่ม</td><td class="r">' + num(sum(ga)) + '</td><td></td></tr></tbody></table></div>' + sumBar;
      } else {
        h += '<div class="pj-tw2"><table class="pj-t pj-at pj-va' + (m ? ' pj-dd' : '') + '"><thead><tr>' + (m ? '<th class="pj-dg"></th>' : '') + '<th>รหัส</th><th class="nmc">โครงการ / กิจกรรม</th>' + src.map(function (s, i) { return '<th class="r" title="' + esc(s) + '">' + esc(SS[i]) + '</th>'; }).join('') + '<th class="r">รวม</th></tr></thead><tbody>' +
          G.map(function (p) {
            var A = p.allocActs || [], ps = pSum(p);
            return '<tr class="pr" data-pj-row="' + esc(p.id) + '"' + (m ? ' data-pj-alloc="' + esc(p.id) + '"' : '') + '>' + dgP() + '<td class="cd">' + esc(p.code || '–') + '</td><td><b>' + esc(p.name) + '</b>' + kp(p.kind) + (p.src === 'extra' ? ' <span class="pj-tag">เพิ่มเติม</span>' : '') + '<small class="ow">' + ic('fa-user') + ' ' + esc(p.owner || '–') + '</small></td>' + ps.map(function (x) { return cell(x, A.length); }).join('') + '<td class="r"><b>' + num(sum(ps)) + '</b></td></tr>' +
              A.map(function (a, ai) { return '<tr class="ac" data-pj-of="' + esc(p.id) + '" data-pj-ai="' + ai + '">' + dgA(A) + '<td></td><td class="nm2">' + esc(a.n) + kp(a.kind) + (a.who && a.who !== p.owner ? '<small class="ow">' + esc(a.who) + '</small>' : '') + '</td>' + a.s.map(function (x) { return cell(x); }).join('') + '<td class="r">' + num(sum(a.s)) + '</td></tr>'; }).join('');
          }).join('') + '<tr class="tot">' + (m ? '<td></td>' : '') + '<td></td><td>รวมกลุ่ม</td>' + ga.map(function (x) { return '<td class="r">' + num(x) + '</td>'; }).join('') + '<td class="r">' + num(sum(ga)) + '</td></tr></tbody></table></div>';
      }
      h += (m && G.length > 1 ? '<p class="pj-ddtip">' + ic('fa-hand-pointer') + ' ลาก ' + ic('fa-grip-vertical') + ' เพื่อย้ายโครงการ (กิจกรรมย่อยย้ายตาม) · ลาก ' + ic('fa-grip-lines') + ' เพื่อเรียงกิจกรรมย่อยในโครงการเดียวกัน · บันทึกทันที</p>' : '') + '</div>';
    });
    if (!L.length) h += '<div class="card pj-empty">' + ic('fa-table-list') + '<p>ยังไม่มีโครงการใน' + fiscalLabel(st.year) + '</p>' + (m ? '<small>เพิ่มทีละโครงการ หรือดาวน์โหลด "แบบฟอร์มนำเข้า" กรอกใน Excel แล้วนำเข้า</small>' : '') + '</div>';
    body.innerHTML = h;
  }
  function allocModal(p) {
    var src = B.cfg.sources, acts = p && p.allocActs && p.allocActs.length ? JSON.parse(JSON.stringify(p.allocActs)) : [{ n: '', s: p ? p.alloc.slice() : [0, 0, 0, 0], who: '' }];
    if (p && !(p.allocActs || []).length && !sum(p.alloc)) acts = [];
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    var people = (B.people || []).map(function (u) { return [u.id, u.name]; });
    function actRows() {
      return acts.map(function (a, i) { return '<tr data-i="' + i + '"><td><input class="pj-in" data-af="n" value="' + esc(a.n) + '" placeholder="ชื่อกิจกรรม" /></td>' + [0, 1, 2, 3].map(function (k) { return '<td><input class="pj-in r" data-af="s' + k + '" value="' + (a.s[k] || '') + '" inputmode="decimal" /></td>'; }).join('') + '<td><input class="pj-in" data-af="who" value="' + esc(a.who || '') + '" placeholder="ผู้รับผิดชอบ" /></td><td><button type="button" class="pj-x" data-adel="' + i + '" aria-label="ลบ">✕</button></td></tr>'; }).join('');
    }
    m.innerHTML = '<div class="modal-box pj-mbox" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-table-list') + ' ' + (p ? 'แก้โครงการในแผน' : 'เพิ่มโครงการในแผน') + '</h3>' +
      '<div class="pj-fg"><label>รหัสโครงการ<input class="pj-in" id="aCode" value="' + esc(p ? p.code : '') + '" placeholder="เช่น วช16" maxlength="20" /></label><label class="w2">ชื่อโครงการ<input class="pj-in" id="aName" value="' + esc(p ? p.name : '') + '" maxlength="300" /></label>' +
      '<label>กลุ่มบริหารงาน' + sel('id="aGrp" class="pj-in"', [['', '— เลือก —']].concat(B.cfg.groups.map(function (g) { return [g.k, g.n]; })), p ? p.grp : '') + '</label><label>ลักษณะโครงการ' + sel('id="aKind" class="pj-in"', [['', '—']].concat(B.cfg.kinds.map(function (k) { return [k, k]; })), p ? p.kind : '') + '</label>' +
      '<label>ผู้รับผิดชอบ (เขียนฟอร์ม)' + sel('id="aOwner" class="pj-in"', [['', '— ยังไม่ระบุ —']].concat(people), p ? p.ownerId : '') + '</label></div>' +
      '<h4 class="pj-h4">กิจกรรมย่อยและยอดจัดสรร <small>(ไม่มีกิจกรรมย่อย = ใส่แถวเดียว)</small></h4><div class="pj-tw"><table class="pj-t pj-et"><thead><tr><th>กิจกรรม</th>' + src.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '<th>ผู้รับผิดชอบ</th><th></th></tr></thead><tbody id="aActs">' + actRows() + '</tbody></table></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-aadd>' + ic('fa-plus') + ' เพิ่มกิจกรรม</button>' +
      '<div class="modal-actions">' + (p ? '<button type="button" class="btn btn-ghost pj-danger" data-adel-p>' + ic('fa-trash-can') + ' ลบโครงการ</button><span class="pj-sp"></span>' : '') + '<button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-asave>' + ic('fa-floppy-disk') + ' บันทึก</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    function pull() { Array.prototype.forEach.call(m.querySelectorAll('#aActs tr'), function (tr) { var a = acts[+tr.getAttribute('data-i')]; a.n = tr.querySelector('[data-af="n"]').value.trim(); a.who = tr.querySelector('[data-af="who"]').value.trim(); a.s = [0, 1, 2, 3].map(function (k) { return Number(String(tr.querySelector('[data-af="s' + k + '"]').value).replace(/[,\s]/g, '')) || 0; }); }); }
    m.addEventListener('click', async function (e) {
      if (e.target === m || e.target.closest('[data-x]')) { close(); return; }
      if (e.target.closest('[data-aadd]')) { pull(); acts.push({ n: '', s: [0, 0, 0, 0], who: '' }); m.querySelector('#aActs').innerHTML = actRows(); return; }
      var d = e.target.closest('[data-adel]'); if (d) { pull(); acts.splice(+d.getAttribute('data-adel'), 1); m.querySelector('#aActs').innerHTML = actRows(); return; }
      if (e.target.closest('[data-adel-p]')) {
        if (!(await askConfirm('ลบโครงการ <b>' + esc(p.name) + '</b> ออกจากแผน?<br>ฟอร์มที่ผู้รับผิดชอบเขียนไว้จะหายไปด้วย', 'ลบโครงการ'))) return;
        var rd = await withProgress('กำลังลบ', function () { return apiCall('planDelete', { id: p.id }); }, { successLabel: 'ลบแล้ว' }); if (rd.ok) { close(); LIST = null; await boot(st.year); } return;
      }
      if (!e.target.closest('[data-asave]')) return;
      pull(); var name = m.querySelector('#aName').value.trim(); if (!name) { showToast('กรุณาใส่ชื่อโครงการ', true); return; }
      var it = { id: p ? p.id : '', code: m.querySelector('#aCode').value.trim(), name: name, grp: m.querySelector('#aGrp').value, kind: m.querySelector('#aKind').value, ownerId: m.querySelector('#aOwner').value, alloc: { acts: acts.filter(function (a) { return a.n || sum(a.s); }) }, seq: p ? p.seq : (LIST ? LIST.items.length : 0) };
      if (it.alloc.acts.length === 1 && !it.alloc.acts[0].n) it.alloc = { acts: [], s: it.alloc.acts[0].s };
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('planAllocSave', { year: st.year, items: [it] }); }, { successLabel: 'บันทึกแล้ว' });
      if (r.ok) { close(); LIST = null; await boot(st.year); }
    });
  }
  // นำเข้า: กลุ่ม | รหัส | โครงการ / กิจกรรม (ขึ้นต้น "-" = กิจกรรมย่อย) | ลักษณะ | แหล่งงบ 1-4 | ผู้รับผิดชอบ
  var IMP_HEAD = ['กลุ่มบริหารงาน', 'รหัสโครงการ', 'โครงการ / กิจกรรม (กิจกรรมย่อยขึ้นต้นด้วย -)', 'ลักษณะโครงการ'];
  function tplXlsx() {
    var h = IMP_HEAD.concat(B.cfg.sources, ['ผู้รับผิดชอบ']), g = B.cfg.groups[0] || { code: 'วช' };
    var rows = [[g.code || g.n, (g.code || '') + '01', 'พัฒนาหลักสูตรสถานศึกษา', 'ต่อเนื่อง', 7000, '', '', '', 'นายจีรศักดิ์ ชมภูวัฒนา'], [g.code || g.n, (g.code || '') + '02', 'พัฒนาคุณภาพการเรียนการสอนภาษาต่างประเทศ', 'ต่อเนื่อง', '', '', '', '', 'นางสาวปัณณวีร์ แสนท้าว'], ['', '', '- ปรับปรุงห้องภาษาต่างประเทศ', 'ต่อเนื่อง', 10000, '', '', '', ''], ['', '', '- วันตรุษจีน', 'ต่อเนื่อง', '', 10000, '', '', '']];
    downloadBlob(buildXlsx('แผนปฏิบัติการ', h, rows, [16, 12, 60, 12, 16, 16, 16, 16, 28], 'แผนปฏิบัติการ ' + fiscalLabel(st.year) + ' (ลบแถวตัวอย่างก่อนนำเข้า · ชื่อกลุ่มใช้รหัสย่อ ' + B.cfg.groups.map(function (x) { return x.code || x.n; }).join(' / ') + ' หรือชื่อเต็มก็ได้)'), 'แบบฟอร์มนำเข้าแผนปฏิบัติการ-' + st.year + '.xlsx');
  }
  async function readXlsx(file) { // อ่าน .xlsx เอง (เหมือนหน้าข้อมูลนักเรียน) — CSP ไม่ให้โหลดไลบรารีภายนอก
    var buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer), td = new TextDecoder();
    var e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('ไฟล์ไม่ใช่ Excel (.xlsx)');
    var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), files = {};
    for (var i = 0; i < n; i++) { var fl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true); files[td.decode(buf.subarray(p + 46, p + 46 + fl))] = { m: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), lo: dv.getUint32(p + 42, true) }; p += 46 + fl + xl + cl; }
    async function get(name) {
      var f = files[name]; if (!f) return null;
      var s0 = f.lo + 30 + dv.getUint16(f.lo + 26, true) + dv.getUint16(f.lo + 28, true), data = buf.subarray(s0, s0 + f.cs);
      if (f.m === 0) return td.decode(data);
      if (typeof DecompressionStream === 'undefined') throw new Error('เบราว์เซอร์นี้อ่าน Excel ไม่ได้');
      return td.decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    var X = function (t) { return new DOMParser().parseFromString(t, 'application/xml'); };
    var ss = [], sx = await get('xl/sharedStrings.xml');
    if (sx) Array.prototype.forEach.call(X(sx).getElementsByTagName('si'), function (si) { ss.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); });
    var sheet = Object.keys(files).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort(function (a, b) { return parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, '')); })[0];
    if (!sheet) throw new Error('ไม่พบแผ่นงานในไฟล์');
    var out = [];
    Array.prototype.forEach.call(X(await get(sheet)).getElementsByTagName('row'), function (row) {
      var r = [];
      Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
        var ref = c.getAttribute('r') || '', col = 0, mm = /^([A-Z]+)/.exec(ref); if (mm) for (var k = 0; k < mm[1].length; k++) col = col * 26 + (mm[1].charCodeAt(k) - 64); col = col ? col - 1 : r.length;
        var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
        if (t === 's') val = ss[+(v && v.textContent)] || ''; else if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join(''); else val = v ? v.textContent : '';
        r[col] = String(val).trim();
      });
      out.push(Array.from(r, function (x) { return x == null ? '' : x; }));
    });
    return out;
  }
  function parseImport(rows) {
    var hi = rows.findIndex(function (r) { return r.some(function (c) { return /โครงการ/.test(c); }) && r.some(function (c) { return /ผู้รับผิดชอบ/.test(c); }); });
    if (hi === -1) throw new Error('ไม่พบหัวตาราง — ใช้ "แบบฟอร์มนำเข้า" (ต้องมีคอลัมน์ โครงการ / กิจกรรม และ ผู้รับผิดชอบ)');
    var H = rows[hi], ci = function (re) { return H.findIndex(function (c) { return re.test(c); }); };
    var cC = ci(/รหัส/), cK = ci(/ลักษณะ/), cW = ci(/ผู้รับผิดชอบ/), cG = H.findIndex(function (c, i) { return /กลุ่ม/.test(c) && i !== cC && i !== cK && i !== cW; }), cN = H.findIndex(function (c, i) { return /โครงการ|กิจกรรม/.test(c) && i !== cC && i !== cK && i !== cG && i !== cW; }), cS = [];
    for (var k = 0; k < H.length && cS.length < 4; k++) if (k !== cG && k !== cC && k !== cN && k !== cK && k !== cW && k > cN) cS.push(k);
    var gOf = function (v) { v = String(v || '').trim(); if (!v) return ''; var g = B.cfg.groups.filter(function (x) { return x.code === v || x.n === v || x.k === v || (x.n && x.n.indexOf(v) !== -1) || (v.length > 2 && v.indexOf(x.n.replace('กลุ่มบริหารงาน', '').replace('กลุ่มบริหาร', '')) !== -1); })[0]; return g ? g.k : ''; };
    var items = [], cur = null, lastG = '', data = rows.slice(hi + 1);
    // 2.46.0: ไฟล์ที่ไม่มีคอลัมน์กลุ่ม (รหัสอยู่คอลัมน์แรก · ข้อมูลเลื่อนซ้าย 1 ช่อง · ชื่อกลุ่มเป็นแถวคั่น) — ดูจากข้อมูลว่าคำ "งานประจำ / ต่อเนื่อง / ใหม่" อยู่ช่องไหน
    var isKind = function (v) { v = String(v || '').trim(); return !!v && (B.cfg.kinds || []).concat(['งานประจำ', 'ต่อเนื่อง', 'ใหม่']).some(function (k) { return v === k; }); };
    var shift = cG === 0 && cN > 0 && data.filter(function (r) { return isKind(r[cN]); }).length > Math.max(1, data.filter(function (r) { return isKind(r[cK]); }).length);
    var xC = shift ? cG : cC, xN = shift ? cC : cN, xK = shift ? cN : cK, xS = shift ? cS.map(function (c) { return c - 1; }) : cS;
    data.forEach(function (r) {
      var name = String(r[xN] || '').trim();
      if (!name) { var hg = gOf(shift ? r[0] : r[cG]) || (shift ? gOf(String(r[0] || '').replace(/^กลุ่ม(บริหาร)?(งาน)?/, '')) : ''); if (hg && !String(r[xC] || '').match(/\d/)) lastG = hg; return; } // แถวคั่นชื่อกลุ่ม
      var s = xS.map(function (c) { return Number(String(r[c] || '').replace(/[,\s]/g, '')) || 0; }), code = String(xC !== -1 ? r[xC] || '' : '').trim();
      var g = (shift ? '' : gOf(r[cG])) || (code ? gOf(code.replace(/\d+$/, '')) : '') || lastG;
      if (/^[-–•·]/.test(name)) { if (!cur) return; cur.alloc.acts.push({ n: name.replace(/^[-–•·]\s*/, ''), s: s, who: String(r[cW] || '').trim(), kind: String(r[xK] || '').trim() }); return; }
      if (/^(รวม|หมายเหตุ)/.test(name)) return;
      cur = { code: code, name: name, grp: g, kind: String(r[xK] || '').trim(), owner: String(r[cW] || '').trim(), alloc: { acts: [], s: s }, seq: items.length };
      lastG = g; items.push(cur);
    });
    items.forEach(function (it) { if (it.alloc.acts.length) { if (!it.owner) it.owner = (it.alloc.acts.filter(function (a) { return a.who; })[0] || {}).who || ''; } });
    return items;
  }
  async function doImport(file) {
    var items;
    try { items = parseImport(await readXlsx(file)); } catch (e) { showToast(e.message, true); return; }
    if (!items.length) { showToast('ไม่พบรายการโครงการในไฟล์', true); return; }
    var nAct = sum(items.map(function (x) { return x.alloc.acts.length; })), tot = add4(items.map(function (x) { return x.alloc.acts.length ? add4(x.alloc.acts.map(function (a) { return a.s; })) : x.alloc.s; }));
    var noG = items.filter(function (x) { return !x.grp; }).length;
    if (!(await askConfirm('พบ <b>' + items.length + '</b> โครงการ · ' + nAct + ' กิจกรรมย่อย · ยอดจัดสรรรวม <b>' + num(sum(tot)) + '</b> บาท' + (noG ? '<br>' + noG + ' โครงการไม่รู้กลุ่ม (แก้ทีหลังได้)' : '') + '<br>นำเข้าเป็นโครงการใหม่ใน' + fiscalLabel(st.year) + '?<br>ผู้รับผิดชอบจับคู่กับชื่อบัญชีในระบบให้เอง · โครงการเดิมไม่ถูกแก้', 'นำเข้าแผนปฏิบัติการ'))) return;
    var r = await withProgress('กำลังนำเข้า', function () { return apiCall('planAllocSave', { year: st.year, items: items }); }, { successLabel: 'นำเข้าแล้ว' });
    if (r.ok) { if (r.data.unmatched && r.data.unmatched.length) showToast('ไม่พบบัญชีของ: ' + r.data.unmatched.slice(0, 6).join(', ') + (r.data.unmatched.length > 6 ? ' …' : '') + ' — เลือกผู้รับผิดชอบเองในโครงการนั้น', true); LIST = null; await boot(st.year); }
  }
  function exportXlsx(kind) {
    var L = LIST ? LIST.items : [], src = B.cfg.sources;
    if (kind === 'list') {
      downloadBlob(buildXlsx('โครงการ', ['รหัส', 'โครงการ', 'กลุ่ม', 'ลักษณะ', 'ผู้รับผิดชอบ', 'ประเภท', 'จัดสรร', 'ขอใช้', 'สถานะ', 'หมายเหตุ'], L.map(function (p) { return [p.code, p.name, p.grpName, p.kind, p.owner, p.src === 'extra' ? 'เพิ่มเติม' : 'ตามแผน', sum(p.alloc), sum(p.req), (STL[p.status] || STL.draft)[1], p.note || '']; }), [10, 50, 26, 12, 26, 10, 14, 14, 16, 30], 'โครงการ ' + fiscalLabel(st.year)), 'โครงการ-' + st.year + '.xlsx');
      return;
    }
    var rows = [];
    B.cfg.groups.concat([{ k: '', n: 'ยังไม่ระบุกลุ่ม' }]).forEach(function (g) {
      var G = L.filter(function (p) { return (p.grp || '') === g.k; }); if (!G.length) return;
      rows.push([g.n, '', '', '', '', '', '', '', '', '']);
      G.forEach(function (p) {
        var A = p.allocActs || [];
        rows.push([p.code, p.name, p.kind].concat(A.length ? ['', '', '', '', ''] : p.alloc.concat([sum(p.alloc)]), [p.owner, sum(p.req)]));
        A.forEach(function (a) { rows.push(['', '- ' + a.n, a.kind || ''].concat(a.s, [sum(a.s), a.who || '', ''])); });
      });
    });
    var al = add4(L.map(function (p) { return p.alloc; })), tot = B.cfg.total || [0, 0, 0, 0];
    rows.push(['', 'ยอดจัดสรรตามโครงการ', ''].concat(al, [sum(al), '', ''])); rows.push(['', 'การจัดสรร', ''].concat(tot, [sum(tot), '', ''])); rows.push(['', 'คงเหลือ', ''].concat(tot.map(function (x, i) { return Math.round((x - al[i]) * 100) / 100; }), [sum(tot) - sum(al), '', '']));
    downloadBlob(buildXlsx('แผนปฏิบัติการ', ['รหัสโครงการ', 'โครงการ / กิจกรรม', 'ลักษณะ'].concat(src, ['รวม', 'ผู้รับผิดชอบ', 'ขอใช้ตามฟอร์ม']), rows, [12, 60, 12, 16, 16, 16, 16, 16, 28, 14], 'โครงการเพื่อจัดทำแผนปฏิบัติการประจำปีงบประมาณ ' + st.year), 'แผนปฏิบัติการ-' + st.year + '.xlsx');
  }

  // ---------- ตั้งค่า (งานแผน) ----------
  function showSet() {
    var c = SET || (SET = JSON.parse(JSON.stringify(B.cfg))), r = R(), people = [['', '— ไม่มี (ไม่ต้องผ่านหัวหน้ากลุ่ม) —']].concat((B.people || []).map(function (u) { return [u.id, u.name]; }));
    // 2.41.1: ผู้ลงนามเลือกจากบัญชี (ไม่ต้องพิมพ์ชื่อ) · รองผอ. / ผอ. = บัญชีผู้บริหาร · ชื่อเก่าที่พิมพ์ไว้ (ยังไม่เลือกบัญชี) ยังใช้ได้
    var P = B.people || [], EX = P.filter(function (u) { return u.ex; });
    var opts = function (list, o, none) { var L = [['', none]].concat(list.map(function (u) { return [u.id, u.name + (u.pos ? ' · ' + u.pos : '')]; })); if (!o.id && o.name) L.splice(1, 0, ['~', o.name + ' (พิมพ์ไว้เดิม)']); return L; };
    var cur = function (o) { return o.id || (o.name ? '~' : ''); };
    var per = function (k, o, lbl, list) { return '<div class="pj-fg"><label>' + lbl + sel('class="pj-in" data-sp="' + k + '.id"', opts(list, o, '— เลือกบัญชี —'), cur(o)) + '</label><label class="w2">ตำแหน่ง (บรรทัดใต้ชื่อ)<input class="pj-in" data-sp="' + k + '.title" value="' + esc(o.title) + '" /></label></div>'; };
    body.innerHTML = (r.sup ? '<div class="card pj-onoff"><label class="pj-sw"><input type="checkbox" id="pjOn"' + (c.enabled ? ' checked' : '') + ' /> <b>เปิดใช้ระบบโครงการและงบประมาณ</b></label><p class="pj-mut">ปิดอยู่ = ใช้ได้เฉพาะแอดมิน / ผู้ดูแลโครงการและงบประมาณ (เตรียมข้อมูล) · เปิด = ครูทุกคนเห็นเมนู เขียนโครงการที่ได้รับมอบหมาย และขอโครงการเพิ่มเติมได้ · มีแจ้งเตือนเมื่อส่ง / อนุมัติ / ส่งกลับ (เปิด/ปิดได้เฉพาะผู้ดูแลระบบสูงสุด · ผู้ดูแลตั้งที่ ตั้งค่าระบบ › จัดการผู้ดูแล)</p></div>' : '') +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-calendar') + ' ปีงบประมาณและกติกา</h3><div class="pj-fg"><label>ปีงบประมาณปัจจุบัน (พ.ศ.)<input class="pj-in" data-sv="year" value="' + esc(c.year) + '" inputmode="numeric" maxlength="4" /></label><label>วันสิ้นสุดโครงการไม่เกิน<input type="date" class="pj-in" data-sv="endDate" value="' + esc(c.endDate) + '" /></label><label>ชื่อโรงเรียน (หัวฟอร์ม)<input class="pj-in" data-sv="school" value="' + esc(c.school) + '" /></label></div>' +
      '<p class="pj-mut">วันสิ้นสุด: ระบบเตือนเมื่อโครงการจบเกินวันนี้ (ยกเว้นลักษณะ "งานประจำ") · ปีงบประมาณใหม่ = เปลี่ยนเลขปี แล้วนำเข้าแผนของปีนั้น (โครงการปีเก่ายังดูได้ และคัดลอกเนื้อหามาใช้ได้)</p>' +
      '<div class="pj-fg"><label class="w3">ลักษณะโครงการ (คั่นด้วย ,)<input class="pj-in" data-sv="kinds" value="' + esc(c.kinds.join(', ')) + '" /></label></div>' +
      '<h4 class="pj-h4">แหล่งงบประมาณ (หัวตารางข้อ 6)</h4><div class="pj-fg">' + c.sources.map(function (s, i) { return '<label>แหล่งที่ ' + (i + 1) + '<input class="pj-in" data-ss="' + i + '" value="' + esc(s) + '" /></label>'; }).join('') + '</div></div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-sitemap') + ' กลุ่มบริหารงานและผู้ลงนาม</h3><p class="pj-mut">หัวหน้ากลุ่ม (บัญชี) = คนอนุมัติต่อที่ 1 ของโครงการเพิ่มเติม · ชื่อ / ตำแหน่ง = ช่องลงนามในฟอร์ม · โครงการของกลุ่มสาระให้อยู่ในกลุ่มบริหารงานวิชาการ</p>' +
      c.groups.map(function (g, i) {
        return '<div class="pj-gbox" data-gi="' + i + '"><div class="pj-fg"><label class="w2">ชื่อกลุ่ม<input class="pj-in" data-sg="n" value="' + esc(g.n) + '" /></label><label>รหัสย่อ<input class="pj-in" data-sg="code" value="' + esc(g.code) + '" maxlength="6" /></label><label>หัวหน้ากลุ่ม (บัญชีที่อนุมัติ)' + sel('class="pj-in" data-sg="headId"', people, g.headId) + '</label></div>' +
          '<div class="pj-fg"><label class="w3">ตำแหน่งหัวหน้ากลุ่ม (ช่อง 2 · ชื่อตามบัญชีหัวหน้ากลุ่มที่เลือกด้านบน)<input class="pj-in" data-sg="head.title" value="' + esc(g.head.title) + '" /></label></div>' +
          '<div class="pj-fg"><label>รองผู้อำนวยการ (ช่อง 4)' + sel('class="pj-in" data-sg="vice.id"', opts(EX.length ? EX : P, g.vice, '— เลือกผู้บริหาร —'), cur(g.vice)) + '</label><label class="w2">ตำแหน่ง<input class="pj-in" data-sg="vice.title" value="' + esc(g.vice.title) + '" /></label></div>' +
          '<button type="button" class="btn btn-ghost btn-sm pj-danger" data-gdel="' + i + '">' + ic('fa-trash-can') + ' ลบกลุ่มนี้</button></div>';
      }).join('') + '<button type="button" class="btn btn-ghost btn-sm" data-gadd>' + ic('fa-plus') + ' เพิ่มกลุ่ม</button>' +
      '<h4 class="pj-h4">ผู้ลงนามที่ใช้ทุกโครงการ</h4>' + per('planHead', c.planHead, 'งานแผน (ช่อง 3)', P) + per('director', c.director, 'ผู้อนุมัติ (ผู้อำนวยการ)', EX.length ? EX : P) + '</div>' +
      '<div class="card"><h3 class="pj-h0">' + ic('fa-list-ul') + ' ตัวเลือกในหัวฟอร์ม</h3><p class="pj-mut">หนึ่งบรรทัด = หนึ่งตัวเลือก (ครูติ๊กเลือก · เลขข้อและข้อความตรงกันทุกโครงการ)</p><div class="pj-lists">' +
      LISTS.map(function (l) { return '<label>' + l[1] + '<textarea class="pj-in" rows="6" data-sl="' + l[0] + '">' + esc(c.lists[l[0]].join('\n')) + '</textarea></label>'; }).join('') + '</div></div>' +
      '<div class="pj-bar"><button type="button" class="btn btn-success" data-set-save>' + ic('fa-floppy-disk') + ' บันทึกการตั้งค่า</button></div>';
  }
  function pullSet() {
    var c = SET; if (!c) return;
    body.querySelectorAll('[data-sv]').forEach(function (el) { var k = el.getAttribute('data-sv'); c[k] = k === 'kinds' ? el.value.split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean) : el.value.trim(); });
    body.querySelectorAll('[data-ss]').forEach(function (el) { c.sources[+el.getAttribute('data-ss')] = el.value.trim(); });
    var setP = function (o, k, v) { if (k !== 'id') { o[k] = v; return; } if (v === '~') return; o.id = v; o.name = v ? ((B.people || []).filter(function (u) { return u.id === v; })[0] || {}).name || '' : ''; };
    body.querySelectorAll('[data-sp]').forEach(function (el) { var k = el.getAttribute('data-sp').split('.'); setP(c[k[0]], k[1], el.value.trim()); });
    body.querySelectorAll('[data-sl]').forEach(function (el) { c.lists[el.getAttribute('data-sl')] = el.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); });
    body.querySelectorAll('.pj-gbox').forEach(function (bx) { var g = c.groups[+bx.getAttribute('data-gi')]; bx.querySelectorAll('[data-sg]').forEach(function (el) { var k = el.getAttribute('data-sg').split('.'); if (k.length > 1) setP(g[k[0]], k[1], el.value.trim()); else g[k[0]] = el.value.trim(); }); g.head.name = g.headId ? ((B.people || []).filter(function (u) { return u.id === g.headId; })[0] || {}).name || '' : ''; });
  }

  // ---------- ตัวแก้ฟอร์ม ----------
  async function openProject(id) {
    var r = await quietCall(function () { return apiCall('planGet', { id: id }); });
    if (!r.ok) return;
    ED = { p: r.data, f: r.data.form, dirty: false, sec: 'h' };
    if (!ED.f.resp) ED.f.resp = r.data.owner || '';
    ['obj', 'qty', 'qual', 'org', 'expect', 'evalm', 'kpi', 'tools'].forEach(function (k) { if (!ED.f[k].length && ED.p.can.edit) ED.f[k] = ['']; });
    if (!ED.f.acts.length && ED.p.can.edit) ED.f.acts = [{ n: '', rows: [] }];
    ED.f.acts.forEach(function (a) { if (!a.rows.length && ED.p.can.edit) a.rows.push({ t: '', a: [0, 0, 0, 0] }); });
    if (!ED.f.steps.length && ED.p.can.edit) ED.f.steps = [{ t: '', m: [], who: '' }];
    window.scrollTo(0, 0); show();
  }
  function closeEditor() { ED = null; show(); }
  if (window.BackNav) { BackNav.dirty(function () { return !!(ED && ED.dirty); }, 'โครงการที่แก้ยังไม่ได้บันทึก ออกเลยไหม?', function () { return saveProject(); }); BackNav.sub(function () { return !!ED; }, async function () { if (ED && ED.dirty && !(await askConfirm('โครงการที่แก้ยังไม่ได้บันทึก ออกเลยไหม?', 'ยังไม่ได้บันทึก'))) return; closeEditor(); boot(st.year); }); }
  function lst(k, ph, ro) {
    var L = ED.f[k] || [];
    if (ro) return L.length ? '<ol class="pj-ro">' + L.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : '<p class="pj-mut">—</p>';
    return '<div class="pj-list" data-lk="' + k + '">' + L.map(function (x, i) { return '<div class="pj-li"><span class="n">' + (i + 1) + '</span><textarea class="pj-in" rows="1" data-li="' + i + '" placeholder="' + esc(ph || '') + '">' + esc(x) + '</textarea><button type="button" class="pj-x" data-ldel="' + i + '" aria-label="ลบข้อนี้">✕</button></div>'; }).join('') + '<button type="button" class="btn btn-ghost btn-sm" data-ladd>' + ic('fa-plus') + ' เพิ่มข้อ</button></div>';
  }
  function allocFor() { return ED.p.allocFull || { acts: [], s: [0, 0, 0, 0] }; }
  function warnings() {
    var f = ED.f, W = [], c = B.cfg;
    if (f.start && f.end && f.end < f.start) W.push('วันสิ้นสุดอยู่ก่อนวันเริ่มต้น');
    if (c.endDate && f.end && f.end > c.endDate && ED.p.kind !== 'งานประจำ') W.push('วันสิ้นสุดเกิน ' + thDate(c.endDate) + ' (กำหนดของโรงเรียน ยกเว้นงานประจำ)');
    var req = add4(f.acts.map(function (a) { return add4(a.rows.map(function (r) { return r.a; })); })), al = allocFor().s || [0, 0, 0, 0];
    if (sum(al)) [0, 1, 2, 3].forEach(function (i) { if (req[i] > al[i]) W.push('ขอใช้ "' + c.sources[i] + '" ' + num(req[i]) + ' บาท เกินยอดจัดสรร ' + num(al[i]) + ' บาท'); });
    return W;
  }
  function paintEditor() {
    var p = ED.p, f = ED.f, ro = !p.can.edit, c = B.cfg, g = grpOf(p.grp), lockHead = p.src === 'plan' && !R().manage;
    var h = '<div class="pj-edtop"><button type="button" class="btn btn-ghost btn-sm" data-pj-back>' + ic('fa-arrow-left') + ' กลับ</button><h2>' + (p.code ? '<span class="pj-code">' + esc(p.code) + '</span> ' : '') + esc(p.name) + '</h2>' + stPill(p.status) + (p.src === 'extra' ? '<span class="pj-tag">โครงการเพิ่มเติม</span>' : '') + '<span class="pj-sp"></span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-pj-pdf>' + ic('fa-file-pdf') + ' PDF</button><button type="button" class="btn btn-ghost btn-sm" data-pj-word title="Word (.docx)">' + ic('fa-file-word') + ' Word</button></div>';
    if (p.status === 'returned' && p.note) h += '<div class="pj-note big">' + ic('fa-comment-dots') + ' <b>ส่งกลับแก้:</b> ' + esc(p.note) + '</div>';
    if (p.status === 'wait_gh' || p.status === 'wait_plan') h += '<div class="pj-hint big">' + ic('fa-hourglass-half') + ' ' + (p.status === 'wait_gh' ? 'รอหัวหน้ากลุ่มบริหารงานพิจารณา' : 'รองานแผนตรวจ') + (p.can.edit ? '' : ' — แก้ไม่ได้จนกว่าจะถูกส่งกลับ') + '</div>';
    if (ro) { body.innerHTML = h + '<div class="pj-doc-wrap"><div class="pj-docv">' + docBlocks().map(function (b) { return b.html; }).join('') + '</div></div>' + actBar(); return; }
    var W = warnings();
    h += '<div class="pj-ed"><nav class="pj-nav">' + SECS.map(function (s) { return '<a href="#pjs-' + s[0] + '" data-pj-sec="' + s[0] + '"' + (ED.sec === s[0] ? ' class="on"' : '') + '>' + esc(s[1]) + '</a>'; }).join('') + '</nav><div class="pj-form">';
    h += '<section class="card pj-sec" id="pjs-h"><h3>หัวโครงการ</h3><div class="pj-fg"><label class="w3">ชื่อโครงการ<input class="pj-in" data-ef="name" value="' + esc(p.name) + '"' + (lockHead ? ' disabled' : '') + ' /></label>' +
      '<label>กลุ่มบริหารงาน' + sel('class="pj-in" data-ef="grp"' + (lockHead ? ' disabled' : ''), c.groups.map(function (x) { return [x.k, x.n]; }), p.grp) + '</label><label>ลักษณะโครงการ' + sel('class="pj-in" data-ef="kind"' + (lockHead ? ' disabled' : ''), [['', '—']].concat(c.kinds.map(function (k) { return [k, k]; })), p.kind) + '</label><label>ผู้รับผิดชอบ<input class="pj-in" data-ff="resp" value="' + esc(f.resp) + '" /></label></div>' +
      (lockHead ? '<p class="pj-mut">' + ic('fa-lock') + ' ชื่อโครงการ / กลุ่ม / ลักษณะ ตามแผนปฏิบัติการ — แก้ได้เฉพาะงานแผน</p>' : '') +
      '<h4 class="pj-h4">กิจกรรม <small>(ทุกกิจกรรมอยู่ในฟอร์มเดียว · งบประมาณกรอกแยกในข้อ 6)</small></h4><div class="pj-list" data-ak>' + f.acts.map(function (a, i) { return '<div class="pj-li"><span class="n">' + (i + 1) + '</span><input class="pj-in" data-an="' + i + '" value="' + esc(a.n) + '" placeholder="ชื่อกิจกรรม" /><button type="button" class="pj-x" data-adel="' + i + '" aria-label="ลบกิจกรรม">✕</button></div>'; }).join('') + '<button type="button" class="btn btn-ghost btn-sm" data-aadd>' + ic('fa-plus') + ' เพิ่มกิจกรรม</button></div>' +
      LISTS.map(function (l) {
        var opts = c.lists[l[0]].slice(); (f[l[0]] || []).forEach(function (x) { if (opts.indexOf(x) === -1) opts.push(x); });
        return '<h4 class="pj-h4">' + l[1] + '</h4>' + (opts.length ? '<div class="pj-cks">' + opts.map(function (o) { return '<label><input type="checkbox" data-ck="' + l[0] + '" value="' + esc(o) + '"' + ((f[l[0]] || []).indexOf(o) !== -1 ? ' checked' : '') + ' /> ' + esc(o) + '</label>'; }).join('') + '</div>' : '<p class="pj-mut">งานแผนยังไม่ได้ใส่ตัวเลือก (ตั้งค่า › ตัวเลือกในหัวฟอร์ม)</p>');
      }).join('') + '</section>';
    h += '<section class="card pj-sec" id="pjs-reason"><h3><span class="n">1</span> หลักการและเหตุผล</h3><textarea class="pj-in pj-long" data-ff="reason" rows="8" placeholder="ขึ้นย่อหน้าใหม่ด้วยการกด Enter">' + esc(f.reason) + '</textarea></section>';
    h += '<section class="card pj-sec" id="pjs-obj"><h3><span class="n">2</span> วัตถุประสงค์</h3>' + lst('obj', 'เพื่อ...') + '</section>';
    h += '<section class="card pj-sec" id="pjs-goal"><h3><span class="n">3</span> เป้าหมาย</h3><h4 class="pj-h4">3.1 เชิงปริมาณ</h4>' + lst('qty', 'เช่น ครูและบุคลากร จำนวน 46 คน เข้าร่วม...') + '<h4 class="pj-h4">3.2 เชิงคุณภาพ</h4>' + lst('qual') + '</section>';
    h += '<section class="card pj-sec" id="pjs-steps"><h3><span class="n">4</span> ขั้นตอนและระยะเวลาในการดำเนินงาน <small>แตะช่องเดือนเพื่อระบาย</small></h3>' + gantt(false) + '<button type="button" class="btn btn-ghost btn-sm" data-sadd>' + ic('fa-plus') + ' เพิ่มขั้นตอน</button></section>';
    h += '<section class="card pj-sec" id="pjs-time"><h3><span class="n">5</span> ระยะเวลาดำเนินการ</h3><div class="pj-fg"><label>วันเริ่มต้นโครงการ<input type="date" class="pj-in" data-ff="start" value="' + esc(f.start) + '" /></label><label>วันสิ้นสุดโครงการ<input type="date" class="pj-in" data-ff="end" value="' + esc(f.end) + '" /></label></div>' + (c.endDate ? '<p class="pj-mut">ต้องสิ้นสุดภายใน ' + thDate(c.endDate) + ' (ยกเว้นงานประจำ)</p>' : '') + '</section>';
    h += '<section class="card pj-sec" id="pjs-bud"><h3><span class="n">6</span> รายละเอียดการใช้งบประมาณ</h3>' + budTable(false) + '</section>';
    [['org', '7', 'หน่วยงานที่เกี่ยวข้อง', 'เช่น ภายในโรงเรียน กลุ่มสาระการเรียนรู้ทุกกลุ่มสาระ'], ['expect', '8', 'ผลที่คาดว่าจะได้รับ'], ['evalm', '9', 'การติดตามประเมินผล', 'เช่น รายงานผลการดำเนินงาน'], ['kpi', '10', 'ตัวชี้วัดความสำเร็จ'], ['tools', '11', 'เครื่องมือที่ใช้', 'เช่น แบบประเมินความพึงพอใจ']].forEach(function (s) { h += '<section class="card pj-sec" id="pjs-' + s[0] + '"><h3><span class="n">' + s[1] + '</span> ' + s[2] + '</h3>' + lst(s[0], s[3]) + '</section>'; });
    var sg = signers();
    h += '<section class="card pj-sec" id="pjs-sign"><h3>ผู้ลงนาม <small>ตั้งโดยงานแผน · เปลี่ยนตามกลุ่มบริหารงาน</small></h3><div class="pj-signs">' + sg.map(function (s) { return '<div><small>' + esc(s.role) + '</small><b>' + esc(s.name || '(……………………………)') + '</b><span>' + esc(s.title) + '</span></div>'; }).join('') + '</div></section>';
    h += '</div></div>' + (W.length ? '<div class="pj-warn">' + ic('fa-triangle-exclamation') + ' ' + W.map(esc).join(' · ') + '</div>' : '') + actBar();
    body.innerHTML = h;
    autoGrow(body);
  }
  function actBar() {
    var p = ED.p, c = p.can, b = '';
    if (c.del) b += '<button type="button" class="btn btn-ghost pj-danger" data-pj-del>' + ic('fa-trash-can') + ' ลบ</button>';
    b += '<span class="pj-sp"></span><span class="pj-dirty" id="pjDirty">' + (ED.dirty ? ic('fa-circle-exclamation') + ' ยังไม่ได้บันทึก' : '') + '</span>';
    if (c.edit) b += '<button type="button" class="btn btn-secondary" data-pj-save>' + ic('fa-floppy-disk') + ' บันทึก</button>';
    if (c.submit) b += '<button type="button" class="btn btn-primary" data-pj-submit>' + ic('fa-paper-plane') + ' ' + (p.src === 'extra' && !p.ghOk && (grpOf(p.grp) || {}).headId ? 'ส่งหัวหน้ากลุ่มบริหารงาน' : 'ส่งให้งานแผนตรวจ') + '</button>';
    if (c.ghDecide || (c.planDecide && p.status === 'wait_plan')) b += '<button type="button" class="btn btn-ghost pj-danger" data-pj-dec="0">' + ic('fa-rotate-left') + ' ส่งกลับแก้</button><button type="button" class="btn btn-success" data-pj-dec="1">' + ic('fa-check') + ' ' + (c.ghDecide && p.status === 'wait_gh' ? 'เห็นชอบ (ส่งต่องานแผน)' : 'อนุมัติ') + '</button>';
    if (c.planDecide && p.status === 'approved') b += '<button type="button" class="btn btn-ghost pj-danger" data-pj-dec="0">' + ic('fa-rotate-left') + ' ยกเลิกอนุมัติ / ส่งกลับแก้</button>';
    var log = (p.log || []).slice(-6).reverse();
    return '<div class="pj-bar">' + b + '</div>' + (log.length ? '<details class="pj-log"><summary>' + ic('fa-clock-rotate-left') + ' ประวัติ</summary>' + log.map(function (l) { return '<div><small>' + esc(formatDateTimeThai(l.at)) + '</small> <b>' + esc(l.act) + '</b> · ' + esc(l.name) + (l.note ? ' — ' + esc(l.note) : '') + '</div>'; }).join('') + '</details>' : '');
  }
  function signers() {
    var c = B.cfg, g = grpOf(ED.p.grp) || { head: {}, vice: {} };
    return [{ role: 'ผู้เสนอ', name: ED.f.resp || ED.p.owner, title: 'ผู้รับผิดชอบโครงการ' }, { role: 'ผู้เห็นชอบ', name: g.head.name, title: g.head.title }, { role: 'ผู้เห็นชอบ', name: c.planHead.name, title: c.planHead.title }, { role: 'ผู้เห็นชอบ', name: g.vice.name, title: g.vice.title }, { role: 'ผู้อนุมัติ', name: c.director.name, title: c.director.title }];
  }
  function gantt(doc) {
    var y = +st.year || +B.cfg.year, S = ED.f.steps;
    var head = '<tr><th rowspan="2" class="c">ที่</th><th rowspan="2">ขั้นตอน / การดำเนินการ</th><th colspan="3">พ.ศ. ' + (y - 1) + '</th><th colspan="9">พ.ศ. ' + y + '</th><th rowspan="2">ผู้รับผิดชอบ</th>' + (doc ? '' : '<th rowspan="2"></th>') + '</tr><tr>' + MG.map(function (m) { return '<th class="m">' + m + '</th>'; }).join('') + '</tr>';
    if (doc) return { head: '<table class="dc-g"><colgroup><col style="width:5%"><col style="width:33%">' + MG.map(function () { return '<col style="width:3.8%">'; }).join('') + '<col style="width:16.4%"></colgroup><thead>' + head + '</thead>', rows: S.map(function (s, i) { return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(s.t) + '</td>' + MG.map(function (m, j) { return '<td class="' + (s.m.indexOf(j) !== -1 ? 'on' : '') + '"></td>'; }).join('') + '<td>' + esc(s.who) + '</td></tr>'; }) };
    return '<div class="pj-tw"><table class="pj-gantt"><colgroup><col style="width:34px"><col style="width:230px">' + MG.map(function () { return '<col>'; }).join('') + '<col style="width:120px"><col style="width:34px"></colgroup><thead>' + head + '</thead><tbody>' +
      S.map(function (s, i) { return '<tr data-si="' + i + '"><td class="c">' + (i + 1) + '</td><td><textarea class="pj-in" rows="1" data-sf="t" placeholder="ขั้นตอน / การดำเนินการ">' + esc(s.t) + '</textarea></td>' + MG.map(function (m, j) { return '<td class="m' + (s.m.indexOf(j) !== -1 ? ' on' : '') + '" data-sm="' + j + '" title="' + m + '"></td>'; }).join('') + '<td><input class="pj-in" data-sf="who" value="' + esc(s.who) + '" /></td><td><button type="button" class="pj-x" data-sdel="' + i + '" aria-label="ลบขั้นตอน">✕</button></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function budTable(doc) {
    var c = B.cfg, A = ED.f.acts, tot = add4(A.map(function (a) { return add4(a.rows.map(function (r) { return r.a; })); })), al = allocFor();
    if (doc) {
      var rows = [], n = 0;
      A.forEach(function (a, ai) {
        if (A.length > 1 || a.n) rows.push('<tr class="ah"><td class="c">' + (ai + 1) + '</td><td colspan="6"><b>' + esc(a.n || 'กิจกรรมที่ ' + (ai + 1)) + '</b></td></tr>');
        a.rows.forEach(function (r, ri) { n++; rows.push('<tr><td class="c">' + (A.length > 1 || a.n ? (ai + 1) + '.' + (ri + 1) : n) + '</td><td>' + esc(r.t) + (r.o && r.a[3] ? ' <small>(' + esc(r.o) + ')</small>' : '') + '</td>' + r.a.map(function (x) { return '<td class="r">' + (x ? num(x) : '') + '</td>'; }).join('') + '<td class="r">' + num(sum(r.a)) + '</td></tr>'); });
      });
      rows.push('<tr class="tot"><td colspan="2" class="c"><b>รวมทั้งสิ้น</b></td>' + tot.map(function (x) { return '<td class="r"><b>' + num(x) + '</b></td>'; }).join('') + '<td class="r"><b>' + num(sum(tot)) + '</b></td></tr>');
      return { head: '<table class="dc-b"><colgroup><col style="width:7%"><col style="width:37%"><col style="width:11%"><col style="width:11%"><col style="width:11%"><col style="width:10%"><col style="width:13%"></colgroup><thead><tr><th rowspan="2">ที่</th><th rowspan="2">รายละเอียดการใช้งบประมาณ</th><th colspan="4">แหล่งที่มางบประมาณ</th><th rowspan="2">รวมทั้งสิ้น</th></tr><tr>' + c.sources.map(function (s) { return '<th class="s">' + esc(s) + '</th>'; }).join('') + '</tr></thead>', rows: rows };
    }
    var h = sum(al.s) ? '<div class="pj-alloc">' + allocLine(tot) + '</div>' : '';
    h += A.map(function (a, ai) {
      var aa = (al.acts || [])[ai];
      return '<div class="pj-ba" data-ai="' + ai + '"><div class="pj-bah"><b>กิจกรรมที่ ' + (ai + 1) + '</b> ' + esc(a.n || '(ยังไม่ตั้งชื่อ — ใส่ที่หัวโครงการ)') + (aa && sum(aa.s) ? ' <small>· จัดสรร ' + num(sum(aa.s)) + ' บาท</small>' : '') + '</div><div class="pj-tw"><table class="pj-bud"><colgroup><col><col style="width:110px"><col style="width:110px"><col style="width:110px"><col style="width:110px"><col style="width:100px"><col style="width:34px"></colgroup><thead><tr><th>รายละเอียดการใช้งบประมาณ</th>' + c.sources.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '<th>รวม</th><th></th></tr></thead><tbody>' +
        a.rows.map(function (r, ri) { return '<tr data-ri="' + ri + '"><td><textarea class="pj-in" rows="1" data-bt placeholder="เช่น ค่าอาหารว่างและเครื่องดื่ม 46 คน × 2 มื้อ × 35 บาท">' + esc(r.t) + '</textarea>' + (r.a[3] ? '<input class="pj-in pj-oth" data-bo value="' + esc(r.o || '') + '" placeholder="อื่น ๆ ระบุแหล่ง" />' : '') + '</td>' + [0, 1, 2, 3].map(function (k) { return '<td><input class="pj-in r" data-ba="' + k + '" value="' + (r.a[k] || '') + '" inputmode="decimal" /></td>'; }).join('') + '<td class="r"><b>' + num(sum(r.a)) + '</b></td><td><button type="button" class="pj-x" data-bdel="' + ri + '" aria-label="ลบแถว">✕</button></td></tr>'; }).join('') +
        '</tbody></table></div><button type="button" class="btn btn-ghost btn-sm" data-badd>' + ic('fa-plus') + ' เพิ่มรายการ</button></div>';
    }).join('');
    return h + '<div class="pj-btot">' + totLine(tot) + '</div>';
  }
  function budTot() { return add4(ED.f.acts.map(function (a) { return add4(a.rows.map(function (r) { return r.a; })); })); }
  function allocLine(tot) { var al = allocFor(); return ic('fa-coins') + ' ยอดจัดสรรจากงานแผน: ' + B.cfg.sources.map(function (s, i) { return al.s[i] ? '<span>' + esc(s) + ' <b>' + num(al.s[i]) + '</b> · ขอใช้ <b class="' + (tot[i] > al.s[i] ? 'pj-over' : '') + '">' + num(tot[i]) + '</b></span>' : ''; }).join(''); }
  function totLine(tot) { return 'รวมทั้งสิ้น ' + B.cfg.sources.map(function (s, i) { return tot[i] ? '<span>' + esc(s) + ' <b>' + num(tot[i]) + '</b></span>' : ''; }).join('') + '<span class="all">' + num(sum(tot)) + ' บาท</span>'; }
  function refreshBud() { var tot = budTot(), a = body.querySelector('.pj-alloc'), t = body.querySelector('.pj-btot'), w = body.querySelector('.pj-warn'), W = warnings(); if (a) a.innerHTML = allocLine(tot); if (t) t.innerHTML = totLine(tot); if (w) { if (W.length) w.innerHTML = ic('fa-triangle-exclamation') + ' ' + W.map(esc).join(' · '); else w.remove(); } else if (W.length) { var bar = body.querySelector('.pj-bar'); if (bar) bar.insertAdjacentHTML('beforebegin', '<div class="pj-warn">' + ic('fa-triangle-exclamation') + ' ' + W.map(esc).join(' · ') + '</div>'); } }
  function autoGrow(root) { Array.prototype.forEach.call(root.querySelectorAll('textarea.pj-in:not(.pj-long)'), function (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }); }
  function markDirty() { if (!ED) return; ED.dirty = true; var d = document.getElementById('pjDirty'); if (d) d.innerHTML = ic('fa-circle-exclamation') + ' ยังไม่ได้บันทึก'; }
  function cleanForm(f) {
    var o = JSON.parse(JSON.stringify(f));
    ['obj', 'qty', 'qual', 'org', 'expect', 'evalm', 'kpi', 'tools'].forEach(function (k) { o[k] = o[k].map(function (x) { return x.trim(); }).filter(Boolean); });
    o.steps = o.steps.filter(function (s) { return s.t.trim() || s.m.length; });
    o.acts = o.acts.map(function (a) { return { n: a.n.trim(), rows: a.rows.filter(function (r) { return r.t.trim() || sum(r.a); }) }; }).filter(function (a) { return a.n || a.rows.length; });
    return o;
  }
  async function saveProject(quiet) {
    if (!ED) return true;
    var p = ED.p, fn = function () { return apiCall('planSave', { id: p.id, name: p.name, grp: p.grp, kind: p.kind, form: cleanForm(ED.f), updatedAt: p.updated }); };
    var r = quiet ? await quietCall(fn) : await withProgress('กำลังบันทึก', fn, { successLabel: 'บันทึกแล้ว' });
    if (!r.ok) return false;
    p.updated = r.data.updatedAt; ED.dirty = false; markClean(); return true;
  }
  function markClean() { var d = document.getElementById('pjDirty'); if (d) d.innerHTML = ''; }

  // ---------- เอกสาร (PDF / ดูอย่างเดียว / Word) ----------
  function docBlocks() {
    var p = ED.p, f = ED.f, c = B.cfg, g = grpOf(p.grp) || { n: '' }, B2 = [];
    var add = function (html, o) { B2.push(Object.assign({ html: html }, o || {})); };
    var listOf = function (L, pre) { return (L || []).filter(Boolean).map(function (x, i) { return '<div class="dc-li"><span>' + pre + (i + 1) + '</span><div>' + esc(x) + '</div></div>'; }).join('') || '<div class="dc-li"><span></span><div>–</div></div>'; };
    var acts = f.acts.filter(function (a) { return a.n; });
    var hd = [['ชื่อโครงการ', esc(p.name)]];
    if (acts.length) hd.push(['กิจกรรม', acts.map(function (a, i) { return (acts.length > 1 ? (i + 1) + '. ' : '') + esc(a.n); }).join('<br>')]);
    hd.push(['ลักษณะโครงการ', esc(p.kind)], ['ผู้รับผิดชอบ', esc(f.resp || p.owner)]);
    LISTS.forEach(function (l) { hd.push([l[1], (f[l[0]] || []).map(esc).join('<br>') || '–']); });
    add('<div class="dc-hd"><img src="' + LOGO_SRC() + '" alt="" class="dc-logo" /><div class="dc-t1">แผนการดำเนินโครงการ' + esc(c.school) + '</div><div class="dc-t2">' + esc(g.n) + '</div>' + (p.code ? '<div class="dc-code">รหัสโครงการ ' + esc(p.code) + '</div>' : '') + '</div>');
    add('<table class="dc-kv">' + hd.map(function (r) { return '<tr><td class="k">' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table><hr class="dc-hr" />');
    add('<h4 class="dc-h">1. หลักการและเหตุผล</h4>', { keep: 1 });
    String(f.reason || '–').split(/\n+/).filter(Boolean).forEach(function (para) { add('<p class="dc-p">' + esc(para) + '</p>'); });
    add('<h4 class="dc-h">2. วัตถุประสงค์</h4>', { keep: 1 }); add(listOf(f.obj, '2.'));
    add('<h4 class="dc-h">3. เป้าหมาย</h4><div class="dc-sub">3.1 เชิงปริมาณ</div>', { keep: 1 }); add(listOf(f.qty, '3.1.'), { ind: 1 });
    add('<div class="dc-sub">3.2 เชิงคุณภาพ</div>', { keep: 1 }); add(listOf(f.qual, '3.2.'), { ind: 1 });
    var gt = gantt(true); add('<h4 class="dc-h">4. ขั้นตอนและระยะเวลาในการดำเนินงาน</h4>', { keep: 1 }); add('', { table: gt });
    add('<h4 class="dc-h">5. ระยะเวลาดำเนินการ</h4><div class="dc-kv2"><span>วันเริ่มต้นโครงการ</span> ' + esc(thDate(f.start) || '–') + '<br><span>วันสิ้นสุดโครงการ</span> ' + esc(thDate(f.end) || '–') + '</div>');
    add('<h4 class="dc-h">6. รายละเอียดการใช้งบประมาณของกิจกรรม</h4>', { keep: 1 }); add('', { table: budTable(true) });
    [['org', '7. หน่วยงานที่เกี่ยวข้อง', '7.'], ['expect', '8. ผลที่คาดว่าจะได้รับ', '8.'], ['evalm', '9. การติดตามประเมินผล', '9.'], ['kpi', '10. ตัวชี้วัดความสำเร็จ', '10.'], ['tools', '11. เครื่องมือที่ใช้', '11.']].forEach(function (s) { add('<h4 class="dc-h">' + s[1] + '</h4>', { keep: 1 }); add(listOf(f[s[0]], s[2])); });
    var sg = signers(), sb = function (s) { return '<div class="dc-sg"><div>ลงชื่อ.......................................................' + s.role + '</div><div>(' + esc(s.name || '..................................................') + ')</div><div>' + esc(s.title) + '</div></div>'; };
    add('<div class="dc-signs"><div class="dc-sgrow">' + sb(sg[0]) + sb(sg[1]) + '</div><div class="dc-sgrow">' + sb(sg[2]) + sb(sg[3]) + '</div><div class="dc-sgrow one">' + sb(sg[4]) + '</div></div>', { sign: 1 });
    B2.forEach(function (b) { if (b.table) b.html = b.table.head + '<tbody>' + b.table.rows.join('') + '</tbody></table>'; });
    return B2;
  }
  var LOGO_DATA = '';
  function LOGO_SRC() { return LOGO_DATA || 'assets/school-logo.png'; }
  async function logoData() { if (LOGO_DATA) return LOGO_DATA; try { var bl = await (await fetch('assets/school-logo.png')).blob(); LOGO_DATA = await new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { res(''); }; r.readAsDataURL(bl); }); } catch (e) { LOGO_DATA = ''; } return LOGO_DATA; }
  var PW = 794, PH = 1123, PT = 68, PB = 64, PL = 90, PR = 64; // A4 ที่ 96 dpi · ขอบซ้าย 2.4 ซม.
  async function paginate() {
    await logoData();
    var blocks = docBlocks(), box = document.createElement('div');
    box.className = 'dc-root'; box.style.cssText = 'position:fixed;left:-20000px;top:0;display:flow-root;width:' + (PW - PL - PR) + 'px';
    document.body.appendChild(box);
    try {
      try { await Promise.all(['15px Sarabun', 'bold 15px Sarabun'].map(function (f) { return document.fonts.load(f, 'กขค abc'); })); } catch (x) { /* ข้าม */ }
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      var avail = PH - PT - PB, pages = [[]], used = 0;
      var meas = function (html) { box.innerHTML = html; var e = box.firstElementChild; if (!e) return 0; var s = getComputedStyle(e); return box.getBoundingClientRect().height + 0 * parseFloat(s.marginTop); };
      var put = function (html, hgt) { if (used + hgt > avail && used > 0) { pages.push([]); used = 0; } pages[pages.length - 1].push(html); used += hgt; };
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (b.table) {
          box.innerHTML = b.table.head + '<tbody>' + b.table.rows.join('') + '</tbody></table>';
          var th = box.querySelector('thead').getBoundingClientRect().height, trs = box.querySelectorAll('tbody > tr'), hs = Array.prototype.map.call(trs, function (t) { return t.getBoundingClientRect().height; });
          var k = 0;
          while (k < hs.length || k === 0) {
            if (used + th + (hs[k] || 0) > avail && used > 0) { pages.push([]); used = 0; }
            var part = [], hh = th;
            while (k < hs.length && (used + hh + hs[k] <= avail || !part.length)) { part.push(b.table.rows[k]); hh += hs[k]; k++; }
            pages[pages.length - 1].push(b.table.head + '<tbody>' + part.join('') + '</tbody></table>'); used += hh + 6;
            if (!hs.length) break;
          }
          continue;
        }
        var hb = meas(b.html);
        if (b.keep && blocks[i + 1]) { var nx = blocks[i + 1], hn = nx.table ? 90 : Math.min(meas(nx.html), 70); if (used + hb + hn > avail && used > 0) { pages.push([]); used = 0; } }
        if (hb > avail) { // ย่อหน้ายาวเกินหน้า — แบ่งตามบรรทัดโดยประมาณ (ตัดที่ช่องว่าง)
          var txt = b.html; put(txt, avail - used); continue;
        }
        put(b.html, hb);
      }
      return pages.filter(function (p) { return p.length; });
    } finally { box.remove(); }
  }
  function pageHtml(parts, i, n) { return '<div class="dc-page">' + (i > 0 ? '<div class="dc-pno">- ' + (i + 1) + ' -</div>' : '') + '<div class="dc-in">' + parts.join('') + '</div></div>'; }
  function fileBase() { return ('โครงการ ' + (ED.p.code ? ED.p.code + ' ' : '') + ED.p.name + ' ' + st.year).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); }
  async function makePdf(ctl) {
    await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
    var pages = await paginate(), box = document.createElement('div');
    box.className = 'dc-root'; box.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + PW + 'px;z-index:-1';
    box.innerHTML = pages.map(function (p, i) { return pageHtml(p, i, pages.length); }).join('');
    document.body.appendChild(box);
    try {
      await new Promise(function (r) { setTimeout(r, 150); });
      var pdf = new window.jspdf.jsPDF('p', 'pt', 'a4'), els = box.querySelectorAll('.dc-page');
      for (var i = 0; i < els.length; i++) {
        if (ctl && ctl.setLabel) ctl.setLabel('กำลังสร้างหน้าที่ ' + (i + 1) + ' จาก ' + els.length);
        if (ctl && ctl.setProgress) ctl.setProgress(10 + i / els.length * 85);
        var cv = await html2canvas(els[i], { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, windowWidth: PW });
        if (i > 0) pdf.addPage(); pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 595.28, 841.89);
      }
      return pdf;
    } finally { box.remove(); }
  }
  async function doPdf() {
    if (ED.p.can.edit && ED.dirty && !(await saveProject(true))) return;
    var r = await withProgress('กำลังสร้าง PDF', async function (ctl) { var pdf = await makePdf(ctl); downloadBlob(pdf.output('blob'), fileBase() + '.pdf'); return true; }, { successLabel: 'ดาวน์โหลด PDF แล้ว' });
    void r;
  }
  // Word (.docx) — เขียน WordprocessingML เอง (ไม่โหลดไลบรารีภายนอก) · ฟอนต์ TH Sarabun New 16 pt
  function x(s) { return _xmlEsc(s); }
  function wRun(t, o) { o = o || {}; return '<w:r><w:rPr>' + (o.b ? '<w:b/><w:bCs/>' : '') + '<w:sz w:val="' + (o.sz || 32) + '"/><w:szCs w:val="' + (o.sz || 32) + '"/></w:rPr><w:t xml:space="preserve">' + x(t) + '</w:t></w:r>'; }
  function wP(runs, o) { o = o || {}; return '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '" w:line="240" w:lineRule="auto"/>' + (o.ind ? '<w:ind w:left="' + o.ind + '"' + (o.hang ? ' w:hanging="' + o.hang + '"' : '') + (o.first ? ' w:firstLine="' + o.first + '"' : '') + '/>' : o.first ? '<w:ind w:firstLine="' + o.first + '"/>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>' + (typeof runs === 'string' ? runs : runs.join('')) + '</w:p>'; }
  function wCell(content, o) { o = o || {}; return '<w:tc><w:tcPr><w:tcW w:w="' + (o.w || 1000) + '" w:type="dxa"/>' + (o.span ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + (o.vm ? '<w:vMerge' + (o.vm === 'r' ? ' w:val="restart"' : '') + '/>' : '') + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' + (content || wP(wRun(''))) + '</w:tc>'; }
  function wTbl(widths, rows, border, hdrRows) {
    var b = border === false ? 'none' : 'single';
    return '<w:tbl><w:tblPr><w:tblW w:w="' + widths.reduce(function (a, v) { return a + v; }, 0) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (k) { return '<w:' + k + ' w:val="' + b + '" w:sz="4" w:space="0" w:color="000000"/>'; }).join('') + '</w:tblBorders><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' +
      rows.map(function (r, i) { return '<w:tr>' + (hdrRows && i < hdrRows ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>') + r + '</w:tr>'; }).join('') + '</w:tbl>';
  }
  async function makeDocx() {
    var p = ED.p, f = ED.f, c = B.cfg, g = grpOf(p.grp) || { n: '' }, out = [], W = 9638; // ความกว้างเนื้อหา (twip) A4 ขอบ 1 นิ้ว / 1.5 ซม.
    var P = function (t, o) { out.push(wP(wRun(t, o), o)); };
    var H = function (t) { out.push(wP(wRun(t, { b: 1 }), { keep: 1, before: 120 })); };
    var LI = function (L, pre, ind) { (L || []).filter(Boolean).forEach(function (t, i) { out.push(wP(wRun(pre + (i + 1) + '  ' + t), { ind: ind || 720, hang: 360 })); }); if (!(L || []).filter(Boolean).length) out.push(wP(wRun('–'), { ind: ind || 720 })); };
    out.push(wP('<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="720000" cy="925714"/><wp:docPr id="1" name="logo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="720000" cy="925714"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>', { jc: 'center' }));
    P('แผนการดำเนินโครงการ' + c.school, { b: 1, sz: 36, jc: 'center' }); P(g.n, { b: 1, jc: 'center', after: 120 });
    var acts = f.acts.filter(function (a) { return a.n; });
    var kv = [['ชื่อโครงการ', [p.name]]];
    if (p.code) kv.unshift(['รหัสโครงการ', [p.code]]);
    if (acts.length) kv.push(['กิจกรรม', acts.map(function (a, i) { return (acts.length > 1 ? (i + 1) + '. ' : '') + a.n; })]);
    kv.push(['ลักษณะโครงการ', [p.kind || '–']], ['ผู้รับผิดชอบ', [f.resp || p.owner || '–']]);
    LISTS.forEach(function (l) { kv.push([l[1], (f[l[0]] || []).length ? f[l[0]] : ['–']]); });
    out.push(wTbl([3300, W - 3300], kv.map(function (r) { return wCell(wP(wRun(r[0], { b: 1 })), { w: 3300 }) + wCell(r[1].map(function (t) { return wP(wRun(t)); }).join(''), { w: W - 3300 }); }), false));
    out.push(wP(wRun('', { sz: 12 }), { after: 60 }).replace('<w:pPr>', '<w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr>'));
    H('1. หลักการและเหตุผล'); String(f.reason || '–').split(/\n+/).filter(Boolean).forEach(function (t) { out.push(wP(wRun(t), { first: 1134, jc: 'thaiDistribute' })); });
    H('2. วัตถุประสงค์'); LI(f.obj, '2.'); H('3. เป้าหมาย'); P('3.1 เชิงปริมาณ', { ind: 360 }); LI(f.qty, '3.1.', 1080); P('3.2 เชิงคุณภาพ', { ind: 360 }); LI(f.qual, '3.2.', 1080);
    H('4. ขั้นตอนและระยะเวลาในการดำเนินงาน');
    var y = +st.year, gw = [450, 3000].concat(MG.map(function () { return 360; }), [W - 450 - 3000 - 360 * 12]), sm = { sz: 24 };
    var gr = [wCell(wP(wRun('ที่', { b: 1, sz: 24 }), { jc: 'center' }), { w: gw[0], vm: 'r', fill: 'F2F2F2' }) + wCell(wP(wRun('ขั้นตอน / การดำเนินการ', { b: 1, sz: 24 }), { jc: 'center' }), { w: gw[1], vm: 'r', fill: 'F2F2F2' }) + wCell(wP(wRun('พ.ศ. ' + (y - 1), { b: 1, sz: 24 }), { jc: 'center' }), { w: 1080, span: 3, fill: 'F2F2F2' }) + wCell(wP(wRun('พ.ศ. ' + y, { b: 1, sz: 24 }), { jc: 'center' }), { w: 3240, span: 9, fill: 'F2F2F2' }) + wCell(wP(wRun('ผู้รับผิดชอบ', { b: 1, sz: 24 }), { jc: 'center' }), { w: gw[14], vm: 'r', fill: 'F2F2F2' }),
      wCell('', { w: gw[0], vm: 'c', fill: 'F2F2F2' }) + wCell('', { w: gw[1], vm: 'c', fill: 'F2F2F2' }) + MG.map(function (m) { return wCell(wP(wRun(m, { sz: 20 }), { jc: 'center' }), { w: 360, fill: 'F2F2F2' }); }).join('') + wCell('', { w: gw[14], vm: 'c', fill: 'F2F2F2' })];
    f.steps.forEach(function (s, i) { gr.push(wCell(wP(wRun(String(i + 1), sm), { jc: 'center' }), { w: gw[0] }) + wCell(wP(wRun(s.t, sm)), { w: gw[1] }) + MG.map(function (m, j) { return wCell('', { w: 360, fill: s.m.indexOf(j) !== -1 ? '7F7F7F' : '' }); }).join('') + wCell(wP(wRun(s.who, sm)), { w: gw[14] })); });
    out.push(wTbl(gw, gr, true, 2));
    H('5. ระยะเวลาดำเนินการ'); P('วันเริ่มต้นโครงการ   ' + (thDate(f.start) || '–'), { ind: 360 }); P('วันสิ้นสุดโครงการ    ' + (thDate(f.end) || '–'), { ind: 360 });
    H('6. รายละเอียดการใช้งบประมาณของกิจกรรม');
    var bw = [700, 3300, 1100, 1100, 1100, 1000], tot = add4(f.acts.map(function (a) { return add4(a.rows.map(function (r) { return r.a; })); }));
    bw.push(W - bw.reduce(function (a, v) { return a + v; }, 0));
    var C = function (t, o) { return wP(wRun(t, Object.assign({ sz: 26 }, o)), { jc: (o && o.jc) || 'left' }); };
    var br = [wCell(C('ที่', { b: 1, jc: 'center' }), { w: bw[0], vm: 'r', fill: 'F2F2F2' }) + wCell(C('รายละเอียดการใช้งบประมาณ', { b: 1, jc: 'center' }), { w: bw[1], vm: 'r', fill: 'F2F2F2' }) + wCell(C('แหล่งที่มางบประมาณ', { b: 1, jc: 'center' }), { w: bw[2] + bw[3] + bw[4] + bw[5], span: 4, fill: 'F2F2F2' }) + wCell(C('รวมทั้งสิ้น', { b: 1, jc: 'center' }), { w: bw[6], vm: 'r', fill: 'F2F2F2' }),
      wCell('', { w: bw[0], vm: 'c', fill: 'F2F2F2' }) + wCell('', { w: bw[1], vm: 'c', fill: 'F2F2F2' }) + c.sources.map(function (s, i) { return wCell(wP(wRun(s, { sz: 22, b: 1 }), { jc: 'center' }), { w: bw[2 + i], fill: 'F2F2F2' }); }).join('') + wCell('', { w: bw[6], vm: 'c', fill: 'F2F2F2' })];
    var multi = f.acts.length > 1 || (f.acts[0] && f.acts[0].n), n = 0;
    f.acts.forEach(function (a, ai) {
      if (multi) br.push(wCell(C(String(ai + 1), { jc: 'center', b: 1 }), { w: bw[0] }) + wCell(C(a.n || 'กิจกรรมที่ ' + (ai + 1), { b: 1 }), { w: W - bw[0], span: 6 }));
      a.rows.forEach(function (r, ri) { n++; br.push(wCell(C(multi ? (ai + 1) + '.' + (ri + 1) : String(n), { jc: 'center' }), { w: bw[0] }) + wCell(C(r.t + (r.o && r.a[3] ? ' (' + r.o + ')' : '')), { w: bw[1] }) + r.a.map(function (v, k) { return wCell(C(v ? num(v) : '', { jc: 'right' }), { w: bw[2 + k] }); }).join('') + wCell(C(num(sum(r.a)), { jc: 'right' }), { w: bw[6] })); });
    });
    br.push(wCell(C('รวมทั้งสิ้น', { b: 1, jc: 'center' }), { w: bw[0] + bw[1], span: 2, fill: 'F2F2F2' }) + tot.map(function (v, k) { return wCell(C(num(v), { b: 1, jc: 'right' }), { w: bw[2 + k], fill: 'F2F2F2' }); }).join('') + wCell(C(num(sum(tot)), { b: 1, jc: 'right' }), { w: bw[6], fill: 'F2F2F2' }));
    out.push(wTbl(bw, br, true, 2));
    [['org', '7. หน่วยงานที่เกี่ยวข้อง', '7.'], ['expect', '8. ผลที่คาดว่าจะได้รับ', '8.'], ['evalm', '9. การติดตามประเมินผล', '9.'], ['kpi', '10. ตัวชี้วัดความสำเร็จ', '10.'], ['tools', '11. เครื่องมือที่ใช้', '11.']].forEach(function (s) { H(s[1]); LI(f[s[0]], s[2]); });
    out.push(wP(wRun(''), { after: 240 }));
    var sg = signers(), half = Math.floor(W / 2), sc = function (s, w) { return wCell(wP(wRun('ลงชื่อ..............................' + s.role), { jc: 'center', before: 240 }) + wP(wRun('(' + (s.name || '.......................................') + ')'), { jc: 'center' }) + wP(wRun(s.title), { jc: 'center' }), { w: w }); };
    out.push(wTbl([half, W - half], [sc(sg[0], half) + sc(sg[1], W - half), sc(sg[2], half) + sc(sg[3], W - half), wCell(wP(wRun('ลงชื่อ..............................ผู้อนุมัติ'), { jc: 'center', before: 360 }) + wP(wRun('(' + (sg[4].name || '.......................................') + ')'), { jc: 'center' }) + wP(wRun(sg[4].title), { jc: 'center' }), { w: W, span: 2 })], false));
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>' + out.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1417" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:eastAsia="TH Sarabun New" w:cs="TH Sarabun New"/><w:sz w:val="32"/><w:szCs w:val="32"/><w:lang w:val="th-TH" w:bidi="th-TH"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
    var logo = new Uint8Array(await (await fetch('assets/school-logo.png')).arrayBuffer()), enc = new TextEncoder();
    var files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/></Relationships>'],
      ['word/document.xml', doc], ['word/styles.xml', styles]
    ].map(function (z) { return { name: z[0], data: enc.encode(z[1]) }; });
    files.push({ name: 'word/media/logo.png', data: logo });
    var blob = _zipStore(files);
    return new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  async function doWord() {
    if (ED.p.can.edit && ED.dirty && !(await saveProject(true))) return;
    try { downloadBlob(await makeDocx(), fileBase() + '.docx'); showToast('ดาวน์โหลดไฟล์ Word แล้ว (ฟอนต์ TH Sarabun New)'); } catch (e) { showToast('สร้างไฟล์ Word ไม่สำเร็จ: ' + e.message, true); }
  }
  async function copyPrev() {
    var r = await quietCall(function () { return apiCall('planPrev', {}); }); if (!r.ok) return;
    var L = r.data.items; if (!L.length) { showToast('ไม่พบโครงการปีก่อนที่คัดลอกได้'); return; }
    var targets = (B.mine || []).filter(function (p) { return p.status === 'draft' || p.status === 'returned'; });
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box" style="text-align:left;max-width:640px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-copy') + ' คัดลอกเนื้อหาจากโครงการปีก่อน</h3><p class="pj-mut">คัดลอกหลักการ วัตถุประสงค์ เป้าหมาย ขั้นตอน งบ (รายการ) ฯลฯ — วันที่ต้องใส่ใหม่</p>' +
      '<label class="pj-lb">โครงการต้นทาง' + sel('id="cpFrom" class="pj-in"', L.map(function (p) { return [p.id, fiscalLabel(p.year) + ' · ' + (p.code ? p.code + ' ' : '') + p.name]; }), L[0].id) + '</label>' +
      '<label class="pj-lb">ใส่ลงใน' + sel('id="cpTo" class="pj-in"', targets.map(function (p) { return [p.id, (p.code ? p.code + ' ' : '') + p.name + ' (ทับเนื้อหาเดิม)']; }).concat([['', '+ สร้างเป็นโครงการเพิ่มเติมใหม่']]), targets[0] ? targets[0].id : '') + '</label>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-cp>' + ic('fa-copy') + ' คัดลอก</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', async function (e) {
      if (e.target === m || e.target.closest('[data-x]')) { close(); return; }
      if (!e.target.closest('[data-cp]')) return;
      var from = m.querySelector('#cpFrom').value, to = m.querySelector('#cpTo').value;
      var rr = await withProgress('กำลังคัดลอก', function () { return apiCall('planCopy', { fromId: from, toId: to }); }, { successLabel: 'คัดลอกแล้ว' });
      if (rr.ok) { close(); await boot(st.year); openProject(rr.data.id); }
    });
  }

  // ---------- เหตุการณ์ ----------
  tabsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-pj-tab]'); if (!b) return; st.tab = b.getAttribute('data-pj-tab'); if (st.tab !== 'set') SET = null; show(); });
  body.addEventListener('change', async function (e) {
    var t = e.target;
    if (t.id === 'pjYear') { await boot(t.value); return; }
    if (t.id === 'pjFg') { st.fg = t.value; showAll(); return; }
    if (t.id === 'pjImp') { var fl = t.files && t.files[0]; t.value = ''; if (fl) doImport(fl); return; }
    if (t.id === 'pjOn') {
      var on = t.checked;
      if (!(await askConfirm(on ? 'เปิดใช้ระบบโครงการและงบประมาณ?<br>ครูทุกคนจะเห็นเมนู "โครงการและงบประมาณ" และเริ่มได้รับแจ้งเตือน' : 'ปิดระบบโครงการและงบประมาณ?<br>ครูจะไม่เห็นเมนู (ข้อมูลยังอยู่) · ใช้ได้เฉพาะแอดมิน / ผู้ดูแล', on ? 'เปิดระบบ' : 'ปิดระบบ'))) { t.checked = !on; return; }
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('planCfgSave', { enabled: on }); }, { successLabel: on ? 'เปิดระบบแล้ว' : 'ปิดระบบแล้ว' }); if (r.ok) { SET = null; await boot(st.year); } else t.checked = !on; return;
    }
    if (!ED) return;
    if (t.matches('[data-ck]')) { var k = t.getAttribute('data-ck'), L = ED.f[k] = ED.f[k] || []; if (t.checked) { if (L.indexOf(t.value) === -1) L.push(t.value); } else ED.f[k] = L.filter(function (v) { return v !== t.value; }); markDirty(); return; }
    if (t.matches('[data-ef]')) { ED.p[t.getAttribute('data-ef')] = t.value; markDirty(); if (t.getAttribute('data-ef') === 'grp') paintKeep(); return; }
    if (t.matches('[data-ff="start"], [data-ff="end"]')) { ED.f[t.getAttribute('data-ff')] = t.value; markDirty(); paintKeep(); }
  });
  function paintKeep() { var y = window.scrollY, a = document.activeElement && document.activeElement.getAttribute ? document.activeElement : null; paintEditor(); window.scrollTo(0, y); void a; }
  body.addEventListener('input', function (e) {
    var t = e.target; if (!ED || !t.closest) return;
    if (t.tagName === 'TEXTAREA' && !t.classList.contains('pj-long')) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
    var lw = t.closest('[data-lk]');
    if (lw && t.matches('[data-li]')) { ED.f[lw.getAttribute('data-lk')][+t.getAttribute('data-li')] = t.value; markDirty(); return; }
    if (t.matches('[data-an]')) { ED.f.acts[+t.getAttribute('data-an')].n = t.value; markDirty(); return; }
    if (t.matches('[data-ff]') && t.type !== 'date') { ED.f[t.getAttribute('data-ff')] = t.value; markDirty(); return; }
    if (t.matches('[data-ef="name"]')) { ED.p.name = t.value; markDirty(); return; }
    var sr = t.closest('tr[data-si]'); if (sr && t.matches('[data-sf]')) { ED.f.steps[+sr.getAttribute('data-si')][t.getAttribute('data-sf')] = t.value; markDirty(); return; }
    var br = t.closest('tr[data-ri]'), ba = t.closest('[data-ai]');
    if (br && ba) {
      var row = ED.f.acts[+ba.getAttribute('data-ai')].rows[+br.getAttribute('data-ri')];
      if (t.matches('[data-bt]')) row.t = t.value; else if (t.matches('[data-bo]')) row.o = t.value;
      else if (t.matches('[data-ba]')) { var had = !!row.a[3]; row.a[+t.getAttribute('data-ba')] = Number(String(t.value).replace(/[,\s]/g, '')) || 0; var cell = br.querySelector('td.r b'); if (cell) cell.textContent = num(sum(row.a)); refreshBud(); if (!!row.a[3] !== had) { markDirty(); paintKeepFocus(t); return; } }
      markDirty(); return;
    }
  });
  function paintKeepFocus(t) { var ai = t.closest('[data-ai]').getAttribute('data-ai'), ri = t.closest('tr[data-ri]').getAttribute('data-ri'), k = t.getAttribute('data-ba'); paintKeep(); var n = body.querySelector('[data-ai="' + ai + '"] tr[data-ri="' + ri + '"] [data-ba="' + k + '"]'); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (x) { /* ข้าม */ } } }
  body.addEventListener('keyup', function (e) { if (st.tab === 'all' && !ED && e.target.id === 'pjQ') { var v = e.target.value; if (v !== st.q) { st.q = v; deb(); } } });
  var deb = debounce(function () { var y = window.scrollY, pos = document.getElementById('pjQ').selectionStart; showAll(); var q = document.getElementById('pjQ'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) { /* ข้าม */ } } window.scrollTo(0, y); }, 250);
  body.addEventListener('click', async function (e) {
    var t = e.target, b;
    // 2.46.0: ภาพรวมงบประมาณ — ย่อ/ขยายกลุ่ม · ล้างข้อมูลทั้งหมด · ช่องลาก (ไม่เปิดหน้าต่างแก้)
    if (t.closest('[data-pj-drag]')) return;
    if ((b = t.closest('[data-pj-gt]'))) { var gk = b.getAttribute('data-pj-gt'); if (GOPEN[gk]) delete GOPEN[gk]; else GOPEN[gk] = 1; saveGOpen(); showBud(); return; }
    if ((b = t.closest('[data-pj-vw]'))) { try { localStorage.setItem('pj:view', b.getAttribute('data-pj-vw')); } catch (x) { /* ข้าม */ } showBud(); return; }
    if ((b = t.closest('[data-pj-gall]'))) { var on = b.getAttribute('data-pj-gall') === '1'; GOPEN = {}; if (on) B.cfg.groups.concat([{ k: '' }]).forEach(function (g) { GOPEN[g.k] = 1; }); saveGOpen(); showBud(); return; }
    if (t.closest('[data-pj-clear]')) { clearPlan(); return; }
    if ((b = t.closest('[data-pj-open]'))) { openProject(b.getAttribute('data-pj-open')); return; }
    if ((b = t.closest('[data-pj-fs]'))) { st.fs = b.getAttribute('data-pj-fs'); showAll(); return; }
    if (t.closest('[data-pj-new]')) { newExtra(); return; }
    if (t.closest('[data-pj-prev]')) { copyPrev(); return; }
    if ((b = t.closest('[data-pj-xlsx]'))) { exportXlsx(b.getAttribute('data-pj-xlsx')); return; }
    if (t.closest('[data-pj-tpl]')) { tplXlsx(); return; }
    if ((b = t.closest('[data-pj-alloc]'))) { var id = b.getAttribute('data-pj-alloc'); allocModal(id ? LIST.items.filter(function (p) { return p.id === id; })[0] : null); return; }
    if (t.closest('[data-pj-total]')) { editTotal(); return; }
    if (t.closest('[data-set-save]')) { pullSet(); var c = SET; var r = await withProgress('กำลังบันทึก', function () { return apiCall('planCfgSave', { year: c.year, endDate: c.endDate, school: c.school, kinds: c.kinds, sources: c.sources, groups: c.groups, planHead: c.planHead, director: c.director, lists: c.lists }); }, { successLabel: 'บันทึกการตั้งค่าแล้ว' }); if (r.ok) { SET = null; await boot(r.data.cfg.year); } return; }
    if (t.closest('[data-gadd]')) { pullSet(); SET.groups.push({ k: 'g' + Date.now().toString(36), n: '', code: '', headId: '', head: { name: '', title: '' }, vice: { name: '', title: 'รองผู้อำนวยการโรงเรียนบุ่งคล้านคร' } }); showSet(); return; }
    if ((b = t.closest('[data-gdel]'))) { pullSet(); SET.groups.splice(+b.getAttribute('data-gdel'), 1); showSet(); return; }
    if (!ED) return;
    if (t.closest('[data-pj-back]')) { if (ED.dirty && !(await askConfirm('โครงการที่แก้ยังไม่ได้บันทึก ออกเลยไหม?', 'ยังไม่ได้บันทึก'))) return; closeEditor(); await boot(st.year); return; }
    if ((b = t.closest('[data-pj-sec]'))) { e.preventDefault(); ED.sec = b.getAttribute('data-pj-sec'); body.querySelectorAll('[data-pj-sec]').forEach(function (a) { a.classList.toggle('on', a === b); }); var s = document.getElementById('pjs-' + ED.sec); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (t.closest('[data-pj-pdf]')) { doPdf(); return; }
    if (t.closest('[data-pj-word]')) { doWord(); return; }
    if (t.closest('[data-pj-save]')) { await saveProject(); return; }
    if (t.closest('[data-pj-submit]')) {
      if (ED.dirty && !(await saveProject(true))) return;
      var W = warnings(); if (!(await askConfirm((W.length ? '' + W.map(esc).join('<br>') + '<br>' : '') + 'ส่งโครงการ <b>' + esc(ED.p.name) + '</b> ให้ตรวจ?<br>ส่งแล้วแก้ไม่ได้จนกว่าจะถูกส่งกลับ', 'ส่งโครงการ'))) return;
      var rs = await withProgress('กำลังส่ง', function () { return apiCall('planSubmit', { id: ED.p.id }); }, { successLabel: 'ส่งแล้ว' }); if (rs.ok) { var id1 = ED.p.id; ED = null; await boot(st.year); openProject(id1); } return;
    }
    if ((b = t.closest('[data-pj-dec]'))) {
      var ok = b.getAttribute('data-pj-dec') === '1', note = '';
      if (!ok) { note = await askText('บอกสิ่งที่ต้องแก้ (ผู้รับผิดชอบจะเห็นข้อความนี้)', 'ส่งกลับแก้', { multiline: true, required: true, maxLength: 500 }); if (note == null) return; }
      else if (!(await askConfirm((ED.p.status === 'wait_gh' ? 'เห็นชอบโครงการ <b>' + esc(ED.p.name) + '</b> แล้วส่งต่อให้งานแผนตรวจ?' : 'อนุมัติโครงการ <b>' + esc(ED.p.name) + '</b>?') + (warnings().length ? '<br>' + warnings().map(esc).join('<br>') + '' : ''), ok ? 'ยืนยัน' : 'ส่งกลับ'))) return;
      var rd = await withProgress('กำลังบันทึก', function () { return apiCall('planDecide', { id: ED.p.id, ok: ok, note: note }); }, { successLabel: ok ? 'บันทึกแล้ว' : 'ส่งกลับแล้ว' }); if (rd.ok) { var id2 = ED.p.id; ED = null; LIST = null; await boot(st.year); openProject(id2); } return;
    }
    if (t.closest('[data-pj-del]')) { if (!(await askConfirm('ลบโครงการ <b>' + esc(ED.p.name) + '</b>?', 'ลบโครงการ'))) return; var rx = await withProgress('กำลังลบ', function () { return apiCall('planDelete', { id: ED.p.id }); }, { successLabel: 'ลบแล้ว' }); if (rx.ok) { ED = null; LIST = null; await boot(st.year); } return; }
    var lw = t.closest('[data-lk]');
    if (lw && t.closest('[data-ladd]')) { ED.f[lw.getAttribute('data-lk')].push(''); markDirty(); paintKeep(); var tas = body.querySelectorAll('[data-lk="' + lw.getAttribute('data-lk') + '"] textarea'); if (tas.length) tas[tas.length - 1].focus(); return; }
    if (lw && (b = t.closest('[data-ldel]'))) { ED.f[lw.getAttribute('data-lk')].splice(+b.getAttribute('data-ldel'), 1); markDirty(); paintKeep(); return; }
    if (t.closest('[data-aadd]')) { ED.f.acts.push({ n: '', rows: [{ t: '', a: [0, 0, 0, 0] }] }); markDirty(); paintKeep(); return; }
    if ((b = t.closest('[data-ak] [data-adel]'))) { var ai = +b.getAttribute('data-adel'); if (ED.f.acts[ai].rows.some(function (r) { return r.t || sum(r.a); }) && !(await askConfirm('ลบกิจกรรมนี้พร้อมรายการงบประมาณของกิจกรรม?', 'ลบกิจกรรม'))) return; ED.f.acts.splice(ai, 1); markDirty(); paintKeep(); return; }
    if (t.closest('[data-sadd]')) { ED.f.steps.push({ t: '', m: [], who: '' }); markDirty(); paintKeep(); return; }
    if ((b = t.closest('[data-sdel]'))) { ED.f.steps.splice(+b.getAttribute('data-sdel'), 1); markDirty(); paintKeep(); return; }
    if ((b = t.closest('td[data-sm]'))) { var s0 = ED.f.steps[+b.closest('tr').getAttribute('data-si')], mo = +b.getAttribute('data-sm'), ix = s0.m.indexOf(mo); if (ix === -1) s0.m.push(mo); else s0.m.splice(ix, 1); s0.m.sort(function (x1, x2) { return x1 - x2; }); b.classList.toggle('on', ix === -1); markDirty(); return; }
    var ba = t.closest('[data-ai]');
    if (ba && t.closest('[data-badd]')) { ED.f.acts[+ba.getAttribute('data-ai')].rows.push({ t: '', a: [0, 0, 0, 0] }); markDirty(); paintKeep(); return; }
    if (ba && (b = t.closest('[data-bdel]'))) { ED.f.acts[+ba.getAttribute('data-ai')].rows.splice(+b.getAttribute('data-bdel'), 1); markDirty(); paintKeep(); return; }
  });
  async function newExtra() {
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box" style="text-align:left;max-width:560px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-file-circle-plus') + ' เขียนโครงการเพิ่มเติม</h3><p class="pj-mut">โครงการที่ไม่มีในแผนปฏิบัติการ — ส่งแล้วต้องผ่านหัวหน้ากลุ่มบริหารงาน แล้วงานแผนตรวจอีกครั้ง</p>' +
      '<label class="pj-lb">ชื่อโครงการ<input class="pj-in" id="nxName" maxlength="300" /></label><label class="pj-lb">กลุ่มบริหารงาน' + sel('id="nxGrp" class="pj-in"', [['', '— เลือก —']].concat(B.cfg.groups.map(function (g) { return [g.k, g.n]; })), '') + '</label><label class="pj-lb">ลักษณะโครงการ' + sel('id="nxKind" class="pj-in"', B.cfg.kinds.map(function (k) { return [k, k]; }), B.cfg.kinds[B.cfg.kinds.length - 1]) + '</label>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-nx>' + ic('fa-arrow-right') + ' เริ่มเขียน</button></div></div>';
    document.body.appendChild(m); showModalEl(m); setTimeout(function () { var n = m.querySelector('#nxName'); if (n) n.focus(); }, 80);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', async function (e) {
      if (e.target === m || e.target.closest('[data-x]')) { close(); return; }
      if (!e.target.closest('[data-nx]')) return;
      var name = m.querySelector('#nxName').value.trim(), grp = m.querySelector('#nxGrp').value;
      if (!name || !grp) { showToast('กรุณาใส่ชื่อโครงการและเลือกกลุ่ม', true); return; }
      var r = await quietCall(function () { return apiCall('planSave', { name: name, grp: grp, kind: m.querySelector('#nxKind').value, year: st.year, form: { resp: B.me.name } }); });
      if (r.ok) { close(); await boot(st.year); openProject(r.data.id); }
    });
  }
  async function editTotal() {
    var tot = (B.cfg.total || [0, 0, 0, 0]).slice(), m = document.createElement('div'); m.className = 'modal-backdrop';
    m.innerHTML = '<div class="modal-box" style="text-align:left;max-width:520px"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-coins') + ' ยอดการจัดสรร ' + fiscalLabel(st.year) + '</h3><p class="pj-mut">งบทั้งหมดของแต่ละแหล่ง (รวมเงินคงเหลือปีก่อน) — ใช้คำนวณ "คงเหลือ"</p>' +
      B.cfg.sources.map(function (s, i) { return '<label class="pj-lb">' + esc(s) + '<input class="pj-in r" data-tt="' + i + '" value="' + (tot[i] || '') + '" inputmode="decimal" /></label>'; }).join('') +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-primary" data-tsave>' + ic('fa-floppy-disk') + ' บันทึก</button></div></div>';
    document.body.appendChild(m); showModalEl(m);
    var close = function () { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); };
    m.addEventListener('click', async function (e) {
      if (e.target === m || e.target.closest('[data-x]')) { close(); return; }
      if (!e.target.closest('[data-tsave]')) return;
      var v = [0, 1, 2, 3].map(function (i) { return Number(String(m.querySelector('[data-tt="' + i + '"]').value).replace(/[,\s]/g, '')) || 0; });
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('planCfgSave', { total: v }); }, { successLabel: 'บันทึกแล้ว' }); if (r.ok) { close(); B.cfg.total = r.data.cfg.total; showBud(); }
    });
  }
  boot('');
})();
