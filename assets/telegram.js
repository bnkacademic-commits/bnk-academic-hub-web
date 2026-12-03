/* 2.44.0: แจ้งเตือนผ่าน Telegram — แท็บ "แจ้งเตือน Telegram" ในหน้าตั้งค่าระบบ
 * ครู: เชื่อมต่อ (เปิด Telegram กด Start) · เลือกหัวข้อ · ส่งทดสอบ · ยกเลิก
 * ผู้ดูแลระบบสูงสุด: ใส่ Bot token จาก @BotFather + เปิด/ปิดระบบ (Worker ตั้ง webhook ให้เอง) */
(function () {
  var S = (typeof getSession === 'function' ? getSession() : null) || {}, isSup = S.role === 'admin' && !S.hasHub;
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  var D = null, poll = null;
  (async function () { try { var s = await getSiteSettings(); var b = document.getElementById('tgTabBtn'); if (b && (s.tgOn || isSup)) b.hidden = false; } catch (e) { /* ข้าม */ } })();
  async function load() {
    var box = document.getElementById('tgBody'); if (!box) return;
    try { D = await apiCall('tgMe', {}); } catch (e) { box.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; return; }
    paint();
  }
  function paint() {
    var box = document.getElementById('tgBody'), h = '';
    if (D.admin) {
      var a = D.admin;
      h += '<div class="card"><div class="section-title"><span>' + ic('fa-robot ui-icon') + ' ตั้งค่าบอท Telegram (ผู้ดูแลระบบสูงสุด)</span></div>' +
        '<ol class="tg-steps"><li>เปิด Telegram ค้นหา <b>@BotFather</b> พิมพ์ <code>/newbot</code> ตั้งชื่อบอท (เช่น BNK Hub แจ้งเตือน) แล้วคัดลอก <b>token</b></li><li>วาง token ด้านล่าง กด "บันทึกและเชื่อมบอท"</li><li>เปิดระบบ — ครูจะเห็นแท็บนี้และกดเชื่อมต่อเองได้ (ไม่บังคับ)</li></ol>' +
        '<div class="tg-row"><label>Bot token</label><input type="password" id="tgTok" placeholder="' + (a.hasToken ? 'บันทึกไว้แล้ว (@' + esc(a.bot) + ') — ใส่ใหม่เพื่อเปลี่ยน' : '123456789:AAH...') + '" autocomplete="off"></div>' +
        '<div class="tg-row"><label>ลิงก์เว็บ <small>(ปุ่ม "เปิดในเว็บ" ในข้อความ)</small></label><input type="text" id="tgSite" value="' + esc(a.site || location.origin + location.pathname.replace(/\/[^\/]*$/, '')) + '"></div>' +
        '<label class="sup-switch" style="margin:10px 0"><input type="checkbox" id="tgOnSw"' + (a.on ? ' checked' : '') + (a.hasToken ? '' : ' disabled') + '><i></i><span>เปิดระบบแจ้งเตือน Telegram</span></label>' +
        '<div class="tg-stat">' + (a.hasToken ? ic('fa-circle-check') + ' บอท <b>@' + esc(a.bot) + '</b>' + (a.hookErr ? ' · <span class="tg-err">webhook ผิดพลาด: ' + esc(a.hookErr) + '</span>' : a.hookAt ? ' · webhook พร้อม' : '') : ic('fa-circle-info') + ' ยังไม่ได้ใส่ token') + ' · เชื่อมต่อแล้ว <b>' + a.linked + '</b> คน</div>' +
        '<div class="tg-acts"><button type="button" class="btn btn-primary btn-sm" data-tg-save>' + ic('fa-floppy-disk') + ' บันทึกและเชื่อมบอท</button>' + (a.hasToken ? '<button type="button" class="btn btn-ghost btn-sm" data-tg-rehook>' + ic('fa-rotate') + ' ตั้ง webhook ใหม่</button><button type="button" class="btn btn-ghost btn-sm" data-tg-clear style="color:#dc2626">' + ic('fa-trash-can') + ' ลบบอท</button>' : '') + '</div></div>';
    }
    if (!D.on) h += '<div class="card"><div class="hint">' + ic('fa-circle-info') + ' ระบบแจ้งเตือน Telegram ยังไม่เปิดใช้' + (D.admin ? ' — ตั้งค่าบอทด้านบนก่อน' : '') + '</div></div>';
    else {
      h += '<div class="card"><div class="section-title"><span>' + ic('fa-paper-plane ui-icon') + ' แจ้งเตือนของฉันผ่าน Telegram</span></div>' +
        '<p class="hint">ไม่บังคับ — เปิดแล้วการแจ้งเตือน (กระดิ่ง) ในหัวข้อที่เลือกจะส่งเข้าแชต Telegram ของคุณด้วย จากบอท <b>@' + esc(D.bot) + '</b></p>' +
        (D.linked ? '<div class="tg-ok">' + ic('fa-circle-check') + ' เชื่อมต่อแล้ว' + (D.tgName ? ' — Telegram: <b>' + esc(D.tgName) + '</b>' : '') + '</div>' +
          '<div class="tg-topics"><b>รับแจ้งเตือนเรื่อง</b>' + D.all.map(function (t) { return '<label><input type="checkbox" data-tp="' + t.k + '"' + (D.topics.indexOf(t.k) >= 0 ? ' checked' : '') + '> ' + esc(t.n) + '</label>'; }).join('') + '</div>' +
          '<div class="tg-acts"><button type="button" class="btn btn-secondary btn-sm" data-tg-test>' + ic('fa-vial') + ' ส่งข้อความทดสอบ</button><button type="button" class="btn btn-ghost btn-sm" data-tg-unlink style="color:#dc2626">' + ic('fa-link-slash') + ' ยกเลิกการเชื่อมต่อ</button></div>'
        : '<ol class="tg-steps"><li>ติดตั้งแอป Telegram ในมือถือ (ถ้ายังไม่มี)</li><li>กดปุ่มด้านล่าง → เปิดแชตกับบอท → กด <b>Start / เริ่ม</b></li><li>กลับมาหน้านี้ ระบบจะขึ้นว่า "เชื่อมต่อแล้ว"</li></ol>' +
          '<div class="tg-acts"><button type="button" class="btn btn-primary" data-tg-link>' + ic('fa-paper-plane') + ' เชื่อมต่อ Telegram</button></div><div id="tgWait"></div>') + '</div>';
    }
    box.innerHTML = h;
  }
  async function act(fn, label, ok) { var r = await withProgress(label, fn, { successLabel: ok }); if (r.ok && r.data && r.data.all) { D = r.data; paint(); } return r; }
  document.addEventListener('click', async function (ev) {
    var t = ev.target; if (!t.closest || !t.closest('#tgBody')) return;
    if (t.closest('[data-tg-save]')) {
      var tok = document.getElementById('tgTok').value.trim(), site = document.getElementById('tgSite').value.trim();
      await act(function () { return apiCall('tgAdminSave', { botToken: tok, site: site, hook: API_URL }); }, 'กำลังบันทึก', 'บันทึกแล้ว'); return;
    }
    if (t.closest('[data-tg-rehook]')) { await act(function () { return apiCall('tgAdminSave', { rehook: true, hook: API_URL }); }, 'กำลังตั้ง webhook', 'ตั้ง webhook แล้ว'); return; }
    if (t.closest('[data-tg-clear]')) { if (!(await askConfirm('ลบบอทและปิดระบบแจ้งเตือน Telegram? (ครูที่เชื่อมต่อไว้ต้องเชื่อมใหม่เมื่อใส่บอทใหม่)', 'ลบบอท'))) return; await act(function () { return apiCall('tgAdminSave', { clearToken: true }); }, 'กำลังลบ', 'ลบบอทแล้ว'); return; }
    if (t.closest('[data-tg-test]')) { await withProgress('กำลังส่ง', function () { return apiCall('tgTest', {}); }, { successLabel: 'ส่งแล้ว — ดูใน Telegram' }); return; }
    if (t.closest('[data-tg-unlink]')) { if (!(await askConfirm('ยกเลิกการแจ้งเตือนผ่าน Telegram?', 'ยกเลิกการเชื่อมต่อ'))) return; await act(function () { return apiCall('tgUnlink', {}); }, 'กำลังยกเลิก', 'ยกเลิกแล้ว'); return; }
    if (t.closest('[data-tg-link]')) {
      var w = window.open('about:blank', '_blank');
      try { var r = await apiCall('tgLinkStart', {}); if (w) w.location.href = r.url; else location.href = r.url; }
      catch (e) { if (w) w.close(); showToast(e.message, true); return; }
      var box = document.getElementById('tgWait'); if (box) box.innerHTML = '<div class="hint" style="margin-top:10px">' + ic('fa-spinner fa-spin') + ' รอกด Start ใน Telegram... (รหัสใช้ได้ 15 นาที)</div>';
      clearInterval(poll); var n = 0;
      poll = setInterval(async function () { n++; if (n > 60) { clearInterval(poll); return; } try { var d = await apiCall('tgMe', {}); if (d.linked) { clearInterval(poll); D = d; paint(); showToast('เชื่อมต่อ Telegram แล้ว'); } } catch (e) { /* ลองใหม่ */ } }, 4000);
    }
  });
  document.addEventListener('change', async function (ev) {
    var t = ev.target; if (!t.closest || !t.closest('#tgBody')) return;
    if (t.id === 'tgOnSw') { var on = t.checked, r = await act(function () { return apiCall('tgAdminSave', { on: on }); }, on ? 'กำลังเปิด' : 'กำลังปิด', on ? 'เปิดระบบแล้ว' : 'ปิดระบบแล้ว'); if (!r.ok) t.checked = !on; else resetSettingsCache(); return; }
    if (t.hasAttribute('data-tp')) { var list = Array.prototype.filter.call(document.querySelectorAll('[data-tp]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-tp'); }); try { D = await apiCall('tgTopics', { topics: list }); showToast('บันทึกหัวข้อแล้ว'); } catch (e) { showToast(e.message, true); } }
  });
  window.TgTab = { load: load };
})();
