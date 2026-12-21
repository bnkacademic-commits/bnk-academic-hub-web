/* 2.54.0: ตั้งค่าระบบ › ควบคุมฟีเจอร์ (Super Admin)
 *  · เปิด/ปิดการเชื่อมต่อเว็บเช็คชื่อ / BNK Care Center — กดปิดแล้วแสดงหน้าที่กระทบ และปิดหน้าที่ใช้ไม่ได้พร้อมกัน
 *  · สถานะรายหน้า เปิด / อ่านอย่างเดียว / ปิด (แสดงว่าปิดใช้ หรือ ซ่อน) · ข้อความแจ้งบนหน้าแรก */
(function () {
  var panel = document.getElementById('tab-feat'); if (!panel) return;
  var D = null, loaded = false, draft = null;
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  var SYS = { att: ['เว็บเช็คชื่อ (BNKSA)', 'fa-clipboard-user', 'background:#dbeafe;color:#1d4ed8'], care: ['BNK Care Center', 'fa-heart-pulse', 'background:#dcfce7;color:#15803d'] };
  var md = document.createElement('div');
  md.className = 'modal-backdrop'; md.hidden = true;
  md.innerHTML = '<div class="modal-box modal-box-wide"><button type="button" class="modal-close-x" data-fc-x aria-label="ปิด">✕</button><h3 id="fcMt"></h3><div id="fcMb" style="text-align:left"></div><div class="modal-actions" id="fcMa"></div></div>';
  document.body.appendChild(md);
  md.addEventListener('click', function (e) { if (e.target.closest('[data-fc-x]')) hideModalEl(md); });
  function modal(t, b, a) { document.getElementById('fcMt').innerHTML = t; document.getElementById('fcMb').innerHTML = b; document.getElementById('fcMa').innerHTML = a; showModalEl(md); }

  async function load() {
    panel.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { D = await apiCall('featGet', {}); } catch (e) { panel.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; return; }
    draft = { pages: Object.assign({}, D.cfg.pages), offMode: Object.assign({}, D.cfg.offMode) };
    render();
  }
  function used(dep) { return D.pages.filter(function (p) { return p.dep.indexOf(dep) !== -1; }).length; }
  function sysCard(k) {
    var on = D.cfg[k], b = D.bound[k], S = SYS[k];
    var tag = !b ? '<span class="fc-tag mut">ยังไม่ได้ผูก Service binding</span>' : on ? '<span class="fc-tag ok">' + ic('fa-circle-check') + ' เชื่อมต่ออยู่</span>' : '<span class="fc-tag off">' + ic('fa-power-off') + ' ปิดการเชื่อมต่อแล้ว</span>';
    return '<div class="card"><div class="fc-sys"><div class="fc-ic" style="' + S[2] + '">' + ic(S[1]) + '</div><div class="fc-t"><b style="font-size:1.05rem">' + S[0] + '</b><div>' + tag + ' <span class="hint" style="margin:0">ใช้ใน ' + used(k) + ' หน้า/ฟีเจอร์</span></div></div>' +
      (on ? '<button type="button" class="btn btn-danger" data-fc-off="' + k + '">' + ic('fa-power-off') + ' ปิดการเชื่อมต่อ</button>' : '<button type="button" class="btn btn-success" data-fc-on="' + k + '">' + ic('fa-plug') + ' เปิดการเชื่อมต่อ</button>') + '</div></div>';
  }
  function seg(k) {
    var v = draft.pages[k] || 'on';
    return '<div class="fc-seg" role="group">' + [['on', 'เปิด', 'on1'], ['ro', 'อ่านอย่างเดียว', 'on2'], ['off', 'ปิด', 'on3']].map(function (x) { return '<button type="button" data-fc-st="' + k + '|' + x[0] + '" class="' + (v === x[0] ? x[2] : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (v === 'off' ? '<div class="fc-om"><label><input type="radio" name="om_' + k + '" data-fc-om="' + k + '|show"' + (draft.offMode[k] !== 'hide' ? ' checked' : '') + '> แสดงว่าปิดใช้</label><label><input type="radio" name="om_' + k + '" data-fc-om="' + k + '|hide"' + (draft.offMode[k] === 'hide' ? ' checked' : '') + '> ซ่อนจากเมนู</label></div>' : '');
  }
  function depTags(d) { return (d.indexOf('att') !== -1 ? '<span class="fc-tag att">เว็บเช็คชื่อ</span> ' : '') + (d.indexOf('care') !== -1 ? '<span class="fc-tag care">Care</span>' : '') || '<span class="hint" style="margin:0">Hub</span>'; }
  function render() {
    var dirty = JSON.stringify(draft.pages) !== JSON.stringify(D.cfg.pages) || JSON.stringify(draft.offMode) !== JSON.stringify(D.cfg.offMode);
    panel.innerHTML = '<div class="card"><h2 style="margin:0 0 4px">' + ic('fa-toggle-on') + ' ควบคุมฟีเจอร์</h2><p class="hint" style="margin:0">เปิด/ปิดการเชื่อมต่อกับเว็บอื่น และเปิด/ปิดแต่ละหน้า โดยไม่ต้องแก้โค้ด · ข้อมูลไม่หาย เปิดกลับได้ทุกเมื่อ · ผู้ดูแลระบบสูงสุดเข้าได้ทุกหน้าเสมอ' + (D.cfg.at ? ' · แก้ล่าสุด ' + esc(D.cfg.by) : '') + '</p></div>' +
      '<div class="fc-grid" style="margin-top:14px">' + sysCard('att') + sysCard('care') + '</div>' +
      '<div class="card" style="margin-top:14px"><b>สถานะรายหน้า</b><p class="hint">อ่านอย่างเดียว = ดูข้อมูลเดิมได้ แต่เพิ่ม/แก้/ลบไม่ได้ · ปิด = เลือกได้ว่าจะแสดงในเมนูว่าปิดใช้ หรือซ่อนไปเลย</p><div style="overflow-x:auto"><table class="fc-tbl"><thead><tr><th>หน้า / ฟีเจอร์</th><th class="fc-dep">ใช้ข้อมูลจาก</th><th>สถานะ</th></tr></thead><tbody>' +
      D.pages.map(function (p) { return '<tr><td><b>' + esc(p.label) + '</b></td><td class="fc-dep">' + depTags(p.dep) + '</td><td>' + seg(p.key) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">' + (dirty ? '<button type="button" class="btn btn-ghost" data-fc-reset>ยกเลิกการเปลี่ยนแปลง</button>' : '') + '<button type="button" class="btn btn-success" data-fc-save' + (dirty ? '' : ' disabled') + '>' + ic('fa-check') + ' บันทึกสถานะรายหน้า</button></div></div>' +
      '<div class="card" style="margin-top:14px"><b>ข้อความแจ้งบนหน้าแรก</b> <span class="hint">(ไม่บังคับ · แสดงบนหน้าแรกทุกบัญชี และบนหน้าที่ปิดใช้)</span><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><input type="text" id="fcBanner" maxlength="300" style="flex:1;min-width:220px" value="' + esc(D.cfg.banner) + '" placeholder="เช่น ตั้งแต่ภาคเรียนที่ 1/2570 ส่งงานที่เว็บใหม่"><button type="button" class="btn btn-success" data-fc-bn>' + ic('fa-check') + ' บันทึก</button></div></div>';
  }
  async function save(body, msg) {
    try { var r = await apiCall('featSave', body); D.cfg = r.cfg; draft = { pages: Object.assign({}, r.cfg.pages), offMode: Object.assign({}, r.cfg.offMode) }; render(); showToast(msg || 'บันทึกแล้ว'); try { if (typeof _settingsCache !== 'undefined') _settingsCache = null; } catch (e) { /* ข้าม */ } return true; }
    catch (e) { showToast(e.message, true); return false; }
  }
  function offFlow(k) {
    var P = D.pages.filter(function (p) { return p.dep.indexOf(k) !== -1; });
    var close = P.filter(function (p) { return k === 'att' ? p.grp === 'close' : p.key === 'care'; });
    var typed = k === 'att' ? P.filter(function (p) { return p.grp === 'typed'; }) : [];
    var part = k === 'att' ? P.filter(function (p) { return p.grp === 'part'; }) : [];
    var ex = (D.extras[k] || []);
    var n = P.length;
    var h = '<p class="hint" style="margin-top:0">ระบบตรวจแล้วว่ามี ' + n + ' หน้า/ฟีเจอร์ที่ใช้ข้อมูลจาก' + SYS[k][0] + ' เลือกว่าจะทำอย่างไรกับแต่ละหน้า แล้วกดปิดพร้อมกันครั้งเดียว จะได้ไม่มีหน้า error</p>' +
      '<div class="fc-grp g-close"><b>' + ic('fa-ban') + ' ทำงานไม่ได้เลย · ปิดพร้อมกัน (' + close.length + ')</b>' + close.map(function (p) { return '<label><input type="checkbox" checked disabled> <span><b>' + esc(p.label) + '</b><small>' + esc(p.note) + '</small></span></label>'; }).join('') + '</div>' +
      (typed.length ? '<div class="fc-grp g-typed"><b>' + ic('fa-keyboard') + ' ใช้ต่อได้ · เปลี่ยนเป็นพิมพ์ชื่อแทน (' + typed.length + ')</b>' + typed.map(function (p) { return '<label><input type="checkbox" data-fc-keep="' + p.key + '" checked> <span><b>' + esc(p.label) + '</b><small>' + esc(p.note) + ' · เอาติ๊กออก = ปิดหน้านี้ด้วย</small></span></label>'; }).join('') + '</div>' : '') +
      ((part.length || ex.length) ? '<div class="fc-grp g-part"><b>' + ic('fa-circle-info') + ' ใช้ได้ตามเดิม · บางส่วนหายไป (' + (part.length + ex.length) + ')</b>' + part.map(function (p) { return '<div class="fc-li"><span><b>' + esc(p.label) + '</b><small>' + esc(p.note) + '</small></span></div>'; }).join('') + ex.map(function (x) { return '<div class="fc-li"><span><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></span></div>'; }).join('') + '</div>' : '') +
      '<div style="margin-top:12px"><b>หน้าที่ปิด:</b> <label style="margin-left:8px"><input type="radio" name="fcOm" value="show" checked> แสดงในเมนูว่าปิดใช้</label> <label style="margin-left:8px"><input type="radio" name="fcOm" value="hide"> ซ่อนจากเมนู</label></div>' +
      '<p class="hint" style="margin-bottom:0">' + ic('fa-rotate-left') + ' เปิดการเชื่อมต่อกลับได้ทุกเมื่อ ข้อมูลไม่หาย</p>';
    modal(ic('fa-power-off') + ' ปิดการเชื่อมต่อ' + SYS[k][0], h, '<button type="button" class="btn btn-ghost" data-fc-x>ยกเลิก</button><button type="button" class="btn btn-danger" id="fcGo">' + ic('fa-power-off') + ' ปิด' + (k === 'att' ? 'เว็บเช็คชื่อ' : ' Care Center') + ' + <span id="fcN"></span> หน้า</button>');
    function cnt() { var off = close.length + typed.filter(function (p) { var c = md.querySelector('[data-fc-keep="' + p.key + '"]'); return c && !c.checked; }).length; document.getElementById('fcN').textContent = off; return off; }
    cnt(); md.querySelectorAll('[data-fc-keep]').forEach(function (c) { c.onchange = cnt; });
    document.getElementById('fcGo').onclick = async function () {
      var pages = Object.assign({}, D.cfg.pages), om = Object.assign({}, D.cfg.offMode), mode = (md.querySelector('input[name="fcOm"]:checked') || {}).value;
      var offs = close.map(function (p) { return p.key; }).concat(typed.filter(function (p) { var c = md.querySelector('[data-fc-keep="' + p.key + '"]'); return c && !c.checked; }).map(function (p) { return p.key; }));
      offs.forEach(function (key) { pages[key] = 'off'; if (mode === 'hide') om[key] = 'hide'; else delete om[key]; });
      var b = {}; b[k] = false; b.pages = pages; b.offMode = om;
      this.disabled = true;
      if (await save(b, 'ปิดการเชื่อมต่อ' + SYS[k][0] + ' และ ' + offs.length + ' หน้าแล้ว')) hideModalEl(md); else this.disabled = false;
    };
  }
  function onFlow(k) {
    var P = D.pages.filter(function (p) { return p.dep.indexOf(k) !== -1 && (D.cfg.pages[p.key] || 'on') === 'off'; });
    modal(ic('fa-plug') + ' เปิดการเชื่อมต่อ' + SYS[k][0], '<p>ทุกหน้าที่ใช้ข้อมูลจาก' + SYS[k][0] + 'จะกลับมาดึงข้อมูลเหมือนเดิม</p>' + (P.length ? '<label><input type="checkbox" id="fcReopen" checked> เปิดหน้าที่ปิดไว้กลับด้วย (' + P.length + ' หน้า: ' + P.map(function (p) { return esc(p.label); }).join(', ') + ')</label>' : ''),
      '<button type="button" class="btn btn-ghost" data-fc-x>ยกเลิก</button><button type="button" class="btn btn-success" id="fcGo">' + ic('fa-check') + ' เปิดการเชื่อมต่อ</button>');
    document.getElementById('fcGo').onclick = async function () {
      var pages = Object.assign({}, D.cfg.pages), re = document.getElementById('fcReopen');
      if (re && re.checked) P.forEach(function (p) { delete pages[p.key]; });
      var b = {}; b[k] = true; b.pages = pages;
      this.disabled = true;
      if (await save(b, 'เปิดการเชื่อมต่อ' + SYS[k][0] + 'แล้ว')) hideModalEl(md); else this.disabled = false;
    };
  }
  panel.addEventListener('click', function (e) {
    var t = e.target.closest('[data-fc-st],[data-fc-off],[data-fc-on],[data-fc-save],[data-fc-reset],[data-fc-bn]'); if (!t) return;
    if (t.hasAttribute('data-fc-st')) { var a = t.getAttribute('data-fc-st').split('|'); if (a[1] === 'on') delete draft.pages[a[0]]; else draft.pages[a[0]] = a[1]; render(); }
    else if (t.hasAttribute('data-fc-off')) offFlow(t.getAttribute('data-fc-off'));
    else if (t.hasAttribute('data-fc-on')) onFlow(t.getAttribute('data-fc-on'));
    else if (t.hasAttribute('data-fc-save')) save({ pages: draft.pages, offMode: draft.offMode }, 'บันทึกสถานะรายหน้าแล้ว');
    else if (t.hasAttribute('data-fc-reset')) { draft = { pages: Object.assign({}, D.cfg.pages), offMode: Object.assign({}, D.cfg.offMode) }; render(); }
    else if (t.hasAttribute('data-fc-bn')) save({ banner: document.getElementById('fcBanner').value.trim() }, 'บันทึกข้อความแจ้งแล้ว');
  });
  panel.addEventListener('change', function (e) {
    var t = e.target.closest('[data-fc-om]'); if (!t) return;
    var a = t.getAttribute('data-fc-om').split('|'); if (a[1] === 'hide') draft.offMode[a[0]] = 'hide'; else delete draft.offMode[a[0]]; render();
  });
  var btn = document.querySelector('.tab-btn[data-tab="feat"]');
  if (btn) btn.addEventListener('click', function () { if (!loaded) { loaded = true; load(); } });
  if (location.hash === '#feat') setTimeout(function () { if (!loaded && btn && !btn.hidden) { loaded = true; load(); } }, 50);
})();
