/* 2.45.0: แบบประเมินความพึงพอใจ (survey.html?e=<id> · ไม่ต้องล็อกอิน)
 * หน้าตา: a เรียบง่าย (ตัวเลข 1–5) · b สดใส (อีโมจิ) · c ทางการ (ทีละข้อ) — 1 เครื่องตอบได้ 1 ครั้ง (รหัสเครื่องสุ่มเก็บใน localStorage) */
(function () {
  if (typeof mountFooter === 'function') mountFooter({ compact: true });
  var root = document.getElementById('svRoot'), id = new URLSearchParams(location.search).get('e') || '', S = null, ans = [], note = '', cur = 0;
  var LV = ['น้อยที่สุด', 'น้อย', 'ปานกลาง', 'มาก', 'มากที่สุด'], EMO = ['😞', '😕', '😐', '🙂', '🤩'];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function dev() { var k = 'bnk_sv_dev', v = ''; try { v = localStorage.getItem(k) || ''; if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(12))).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); localStorage.setItem(k, v); } } catch (e) { v = 'nostore-' + Math.random().toString(36).slice(2); } return v; }
  function thD(s) { var M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], p = String(s || '').split('-'); return p.length === 3 ? (+p[2]) + ' ' + M[+p[1] - 1] + ' ' + (+p[0] + 543) : ''; }
  function head() { return '<header class="sv-hd"><small>' + esc(S.school || '') + '</small>' + (S.icon ? '<span class="e">' + esc(S.icon) + '</span>' : '') + '<h1>แบบประเมินความพึงพอใจ</h1><h2>' + esc(S.title) + '</h2><p>' + esc(thD(S.date)) + ' · ผู้ตอบ: ' + esc(S.who) + '</p></header>'; }
  function scale(i) {
    var v = ans[i] || 0;
    if (S.theme === 'b') return '<div class="sv-emo">' + [1, 2, 3, 4, 5].map(function (k) { return '<button type="button" data-q="' + i + '" data-v="' + k + '" class="' + (v === k ? 'on' : '') + '" aria-label="' + LV[k - 1] + '"><span>' + EMO[k - 1] + '</span><small>' + LV[k - 1] + '</small></button>'; }).join('') + '</div>';
    return '<div class="sv-num">' + [5, 4, 3, 2, 1].map(function (k) { return '<button type="button" data-q="' + i + '" data-v="' + k + '" class="' + (v === k ? 'on' : '') + '"><b>' + k + '</b><small>' + LV[k - 1] + '</small></button>'; }).join('') + '</div>';
  }
  function paint() {
    if (!S.open) { root.innerHTML = head() + '<div class="sv-card sv-msg">' + ic('fa-lock') + '<b>แบบประเมินนี้ปิดรับคำตอบแล้ว</b><p>ขอบคุณที่ให้ความสนใจ</p></div>'; return; }
    if (S.done) { root.innerHTML = head() + '<div class="sv-card sv-msg ok">' + ic('fa-circle-check') + '<b>ขอบคุณที่ตอบแบบประเมิน</b><p>เครื่องนี้ส่งคำตอบแล้ว</p></div>'; return; }
    var n = S.qs.length, done = ans.filter(Boolean).length;
    var bar = '<div class="sv-prog"><i style="width:' + Math.round(done / n * 100) + '%"></i></div><div class="sv-pt">ตอบแล้ว ' + done + ' / ' + n + ' ข้อ</div>';
    var noteH = S.note ? '<div class="sv-card"><label class="sv-ql" for="svNote">ข้อเสนอแนะ <small>(ไม่บังคับ)</small></label><textarea id="svNote" rows="3" maxlength="500">' + esc(note) + '</textarea></div>' : '';
    var send = '<button type="button" class="sv-send" data-send' + (done === n ? '' : ' disabled') + '>' + ic('fa-paper-plane') + ' ส่งแบบประเมิน</button>';
    if (S.theme === 'c') {
      var last = cur >= n;
      root.innerHTML = head() + '<div class="sv-c">' + bar + (last ? noteH + '<div class="sv-card sv-msg">' + ic('fa-list-check') + '<b>ตอบครบ ' + done + ' ข้อแล้ว</b><p>ตรวจสอบแล้วกดส่ง</p></div>' :
        '<div class="sv-card sv-one"><div class="sv-qn">ข้อที่ ' + (cur + 1) + ' จาก ' + n + '</div><div class="sv-qt">' + esc(S.qs[cur]) + '</div>' + scale(cur) + '</div>') +
        '<div class="sv-nav"><button type="button" class="sv-btn" data-prev' + (cur ? '' : ' disabled') + '>' + ic('fa-chevron-left') + ' ก่อนหน้า</button>' + (last ? send : '<button type="button" class="sv-btn p" data-next' + (ans[cur] ? '' : ' disabled') + '>ถัดไป ' + ic('fa-chevron-right') + '</button>') + '</div></div>';
      return;
    }
    root.innerHTML = head() + '<div class="sv-list">' + bar + S.qs.map(function (q, i) { return '<div class="sv-card sv-q' + (ans[i] ? ' ok' : '') + '" id="q' + i + '"><div class="sv-qt"><span>' + (i + 1) + '</span>' + esc(q) + '</div>' + scale(i) + '</div>'; }).join('') + noteH + send + '</div>';
  }
  root.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-q]'))) {
      var i = +b.getAttribute('data-q'); ans[i] = +b.getAttribute('data-v'); var y = window.scrollY; paint(); window.scrollTo(0, y);
      if (S.theme === 'c') { setTimeout(function () { if (cur === i && cur < S.qs.length) { cur++; paint(); } }, 260); }
      else { var nx = document.getElementById('q' + (i + 1)); if (nx && !ans[i + 1] && S.theme === 'b') nx.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      return;
    }
    if (t.closest('[data-next]')) { cur++; paint(); return; }
    if (t.closest('[data-prev]')) { cur = Math.max(0, cur - 1); paint(); return; }
    if (t.closest('[data-send]')) {
      var nt = document.getElementById('svNote'); if (nt) note = nt.value;
      var r = await withProgress('กำลังส่ง', function () { return apiCall('publicSurveySubmit', { id: id, dev: dev(), ans: ans.slice(0, S.qs.length), note: note }); }, { successLabel: 'ส่งแล้ว ขอบคุณครับ' });
      if (r.ok) { S.done = true; paint(); window.scrollTo(0, 0); }
    }
  });
  root.addEventListener('input', function (ev) { if (ev.target.id === 'svNote') note = ev.target.value; });
  (async function () {
    if (!id) { root.innerHTML = '<div class="sv-card sv-msg">' + ic('fa-circle-exclamation') + '<b>ลิงก์ไม่ถูกต้อง</b></div>'; return; }
    try { S = await apiCall('publicSurveyGet', { id: id, dev: dev() }); } catch (e) { root.innerHTML = '<div class="sv-card sv-msg">' + ic('fa-circle-exclamation') + '<b>' + esc(e.message) + '</b></div>'; return; }
    document.title = 'แบบประเมิน — ' + S.title;
    document.body.classList.add('sv-' + S.theme); document.documentElement.style.setProperty('--ec', S.color || '#2563eb');
    ans = S.qs.map(function () { return 0; }); paint();
  })();
})();
