/* 2.47.0: งานตัดสินของฉัน — กรรมการให้คะแนนทีละผลงาน (ออกแบบสำหรับมือถือ)
 * รายการที่เป็นกรรมการ → รายชื่อผลงาน → ให้คะแนน (แถบเลื่อนตามเกณฑ์ / คะแนนเดียว) · ถ่ายรูปผลงาน (Google Drive) · ลิงก์ YouTube
 * กรรมการเห็นเฉพาะคะแนนของตัวเอง · ให้ครบทุกผลงานแล้วเห็นคะแนนเฉลี่ยรวม (ไม่เห็นคะแนนรายกรรมการคนอื่น) */
(function () {
  var session = requireLogin();
  if (!session) return;
  mountChrome('judge'); if (typeof mountFooter === 'function') mountFooter();
  var body = document.getElementById('jdBody');
  var MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var L = null, D = null, cur = -1, vals = [], ytv = '', dirty = false, phIdx = 0;
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function err(m) { return '<div class="error-box">' + esc(m) + '</div>'; }
  function thD(s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return +p[2] + ' ' + MS[+p[1] - 1] + ' ' + (+p[0] + 543); }
  function img(id, w) { return 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=w' + (w || 1200); }
  function who(g) { return g.members.map(function (m) { return esc(m.n); }).join(' · '); }
  function title(g) { return esc(g.roomName) + (g.team ? ' · ' + esc(g.team) : g.members[0] ? ' · ' + esc(g.members[0].n) : ''); }
  function lim() { return D.judge.mode === 'crit' ? D.judge.crit.map(function (c) { return c.m; }) : [100]; }
  function sum(a) { return Math.round(a.reduce(function (t, v) { return t + (Number(v) || 0); }, 0) * 10) / 10; }

  // ---------- หน้ารวม ----------
  async function list() {
    D = null; cur = -1; body.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { L = await apiCall('evJudgeBoot', {}); } catch (e) { body.innerHTML = err(e.message); return; }
    if (!L.items.length) { body.innerHTML = '<div class="card jd-empty">' + ic('fa-gavel') + '<b>ยังไม่มีรายการที่คุณเป็นกรรมการ</b><small>เมื่อเจ้าของงานใส่ชื่อคุณเป็นกรรมการ จะแจ้งเตือนและแสดงที่นี่</small></div>'; return; }
    body.innerHTML = (L.pending ? '<div class="jd-due">' + ic('fa-gavel') + '<span><b>มีรายการรอตัดสิน ' + L.pending + ' รายการ</b><small>แตะรายการเพื่อเริ่มให้คะแนน</small></span></div>' : '') +
      L.items.map(function (x) {
        var pc = x.n ? Math.round(x.mine / x.n * 100) : 0, full = x.n && x.mine >= x.n;
        return '<button type="button" class="card jd-it" data-it="' + esc(x.itemId) + '" style="--ic:' + esc(x.color) + '"><span class="ic">' + ic(x.icon) + '</span><span class="t"><b>' + esc(x.name) + '</b><small>' + esc(x.title) + ' · ' + esc(thD(x.date)) + '</small>' +
          (x.done ? '<span class="jd-tag ok">' + ic('fa-circle-check') + ' ยืนยันผลแล้ว</span>' : !x.n ? '<span class="jd-tag">ยังไม่มีผู้สมัคร</span>' : '<span class="jd-bar"><i style="width:' + pc + '%"></i></span><small>ให้คะแนนแล้ว ' + x.mine + ' / ' + x.n + ' ผลงาน' + (full ? ' · ครบแล้ว' : '') + '</small>') + '</span>' + ic('fa-chevron-right') + '</button>';
      }).join('');
  }

  // ---------- รายการเดียว ----------
  async function openItem(id, keepIdx) {
    body.innerHTML = '<div class="loading">กำลังโหลด...</div>';
    try { D = await apiCall('evJudgeItem', { itemId: id }); } catch (e) { body.innerHTML = '<button type="button" class="btn btn-ghost" data-back>' + ic('fa-chevron-left') + ' กลับ</button>' + err(e.message); return; }
    if (keepIdx != null && keepIdx >= 0) return score(keepIdx);
    paintItem();
  }
  function paintItem() {
    cur = -1; var n = D.regs.length, mine = D.regs.filter(function (g) { return D.mine[g.id]; }).length, J = D.judge;
    body.innerHTML = '<button type="button" class="btn btn-ghost jd-back" data-back>' + ic('fa-chevron-left') + ' งานตัดสินทั้งหมด</button>' +
      '<div class="card jd-head" style="--ic:' + esc(D.item.color) + '"><b>' + ic(D.item.icon) + ' ' + esc(D.item.name) + '</b><small>' + esc(D.event.title) + ' · ' + esc(thD(D.item.date)) + ' · ' + (J.mode === 'crit' ? J.crit.length + ' เกณฑ์ เต็ม ' + J.max : 'คะแนนเดียว เต็ม 100') + '</small>' +
        '<span class="jd-bar"><i style="width:' + (n ? Math.round(mine / n * 100) : 0) + '%"></i></span><small>ให้คะแนนแล้ว ' + mine + ' / ' + n + ' ผลงาน</small>' +
        (D.locked ? '<div class="jd-note ok">' + ic('fa-lock') + ' เจ้าของงานยืนยันผลแล้ว — แก้คะแนนไม่ได้</div>' : D.isJudge ? '' : '<div class="jd-note">' + ic('fa-circle-info') + ' คุณไม่ได้เป็นกรรมการรายการนี้ (ดู / ถ่ายรูปผลงานได้)</div>') +
        (D.avg ? '<div class="jd-note ok">' + ic('fa-chart-simple') + ' ให้ครบแล้ว — แสดงคะแนนเฉลี่ยของกรรมการทุกคน (ไม่แสดงคะแนนรายคน)</div>' : (D.waitOthers ? '<div class="jd-note">' + ic('fa-hourglass-half') + ' คุณให้ครบแล้ว — คะแนนเฉลี่ยจะแสดงเมื่อกรรมการทุกคนให้ครบ</div>' : '')) + '</div>' +
      (!n ? '<div class="card jd-empty"><b>ยังไม่มีผู้สมัคร</b></div>' : '<div class="jd-list">' + D.regs.map(function (g, i) {
        var s = D.mine[g.id], av = D.avg && D.avg[g.id] != null ? D.avg[g.id] : null;
        return '<button type="button" class="card jd-row" data-sc="' + i + '"><span class="th">' + (g.photos.length ? '<img src="' + esc(img(g.photos[0], 200)) + '" alt="" loading="lazy">' : ic('fa-image')) + '</span><span class="t"><b>' + title(g) + '</b><small>' + g.members.length + ' คน' + (g.yt ? ' · ' + ic('fa-video') + ' มีคลิป' : '') + (g.photos.length ? ' · ' + g.photos.length + ' รูป' : '') + '</small></span>' +
          '<span class="jd-scs">' + (s ? '<span class="jd-sc ok" title="คะแนนของฉัน">' + s.total + '</span>' : D.isJudge ? '<span class="jd-sc no">ยังไม่ให้</span>' : '') + (av != null ? '<span class="jd-sc av" title="คะแนนเฉลี่ยกรรมการทุกคน">เฉลี่ย ' + av + '</span>' : '') + '</span></button>';
      }).join('') + '</div>' + (D.isJudge && !D.locked ? '<button type="button" class="btn btn-primary jd-start" data-start>' + ic('fa-play') + ' ' + (mine >= n ? 'ทบทวนคะแนน' : mine ? 'ให้คะแนนต่อ' : 'เริ่มให้คะแนน') + '</button>' : ''));
  }

  // ---------- ให้คะแนนทีละผลงาน ----------
  function score(i) {
    cur = Math.max(0, Math.min(D.regs.length - 1, i)); var g = D.regs[cur], s = D.mine[g.id], lm = lim();
    vals = s ? s.vals.slice() : lm.map(function () { return 0; }); ytv = g.yt || ''; dirty = false; phIdx = 0;
    paintScore();
  }
  function photoBox(g) {
    var J = D.judge, ph = g.photos, can = D.canPhoto && J.photos > 0 && ph.length < J.photos;
    if (!J.photos && !ph.length) return '';
    return '<div class="jd-ph">' + (ph.length ? '<img src="' + esc(img(ph[phIdx] || ph[0])) + '" alt="รูปผลงาน" data-phv>' + (D.canPhoto ? '<button type="button" class="jd-phx" data-phdel="' + esc(ph[phIdx] || ph[0]) + '" aria-label="ลบรูปนี้">' + ic('fa-xmark') + '</button>' : '') : '<div class="jd-ph0">' + ic('fa-image') + '<small>ยังไม่มีรูปผลงาน</small></div>') +
      '<span class="jd-phn">' + (cur + 1) + ' / ' + D.regs.length + '</span>' +
      (ph.length > 1 ? '<span class="jd-dots">' + ph.map(function (x, k) { return '<button type="button" class="' + (k === phIdx ? 'on' : '') + '" data-phi="' + k + '" aria-label="รูปที่ ' + (k + 1) + '"></button>'; }).join('') + '</span>' : '') +
      (can ? '<label class="jd-cam">' + ic('fa-camera') + ' ถ่ายรูป' + (J.photos > 1 ? ' <small>' + ph.length + '/' + J.photos + '</small>' : '') + '<input type="file" accept="image/*" capture="environment" data-cam hidden></label>' : '') + '</div>';
  }
  function paintScore() {
    var g = D.regs[cur], J = D.judge, lm = lim(), ro = D.locked || !D.isJudge, last = cur >= D.regs.length - 1;
    var rows = (J.mode === 'crit' ? J.crit : [{ n: 'คะแนน', m: 100 }]).map(function (c, k) {
      return '<div class="jd-cr"><div class="h"><span>' + esc(c.n) + '</span><b><span data-vv="' + k + '">' + vals[k] + '</span> / ' + c.m + '</b></div><input type="range" min="0" max="' + c.m + '" step="1" value="' + vals[k] + '" data-v="' + k + '"' + (ro ? ' disabled' : '') + ' aria-label="' + esc(c.n) + '"></div>';
    }).join('') + (J.mode !== 'crit' && !ro ? '<div class="jd-q">' + [60, 70, 75, 80, 85, 90, 95].map(function (v) { return '<button type="button" class="' + (vals[0] === v ? 'on' : '') + '" data-q="' + v + '">' + v + '</button>'; }).join('') + '</div>' : '');
    body.innerHTML = '<div class="jd-top"><button type="button" class="btn btn-ghost jd-back" data-list>' + ic('fa-chevron-left') + ' ' + esc(D.item.name) + '</button></div>' +
      '<div class="card jd-card">' + photoBox(g) +
        '<div class="jd-who"><b>' + title(g) + '</b>' + (g.team || g.members.length > 1 ? '<small>' + who(g) + '</small>' : '') + '</div>' +
        (D.isJudge ? rows + '<div class="jd-tot"><span>คะแนนของฉัน</span><b data-tot>' + sum(vals) + '</b></div>' : '') +
        (J.yt ? '<div class="jd-yt">' + ic('fa-link') + '<input type="url" data-yt value="' + esc(ytv) + '" maxlength="200" placeholder="ลิงก์ YouTube (ถ้ามี · ใส่ทีหลังได้)"' + (D.canPhoto ? '' : ' disabled') + '>' + (ytv ? '<a href="' + esc(ytv) + '" target="_blank" rel="noopener" aria-label="เปิดคลิป">' + ic('fa-arrow-up-right-from-square') + '</a>' : '') + '</div>' : '') +
        '<div class="jd-nav"><button type="button" class="btn btn-ghost" data-prev' + (cur ? '' : ' disabled') + '>' + ic('fa-chevron-left') + ' ก่อนหน้า</button>' +
          (ro ? '<button type="button" class="btn btn-secondary" data-next' + (last ? ' disabled' : '') + '>ถัดไป ' + ic('fa-chevron-right') + '</button>' : '<button type="button" class="btn btn-success" data-save>' + (last ? 'บันทึก · เสร็จ' : 'บันทึก · ถัดไป') + ' ' + ic(last ? 'fa-check' : 'fa-chevron-right') + '</button>') + '</div>' +
        (ro && D.locked ? '<div class="jd-note ok">' + ic('fa-lock') + ' ยืนยันผลแล้ว — แก้คะแนนไม่ได้</div>' : '') + '</div>';
    window.scrollTo(0, 0);
  }
  async function saveYt(g) {
    if (!D.judge.yt || (ytv || '') === (g.yt || '')) return true;
    try { var r = await apiCall('evWorkYt', { itemId: D.item.id, regId: g.id, url: ytv }); g.yt = r.yt; return true; } catch (e) { showToast(e.message, true); return false; }
  }
  async function save() {
    var g = D.regs[cur], tot = sum(vals);
    if (!tot && !(await askConfirm('ผลงานนี้ได้ 0 คะแนน — บันทึกเลยไหม?', 'ยืนยันคะแนน'))) return;
    var r = await withProgress('กำลังบันทึกคะแนน', async function () {
      if (!(await saveYt(g))) throw new Error('ลิงก์ YouTube ไม่ถูกต้อง');
      return apiCall('evJudgeScore', { itemId: D.item.id, regId: g.id, vals: vals });
    }, { successLabel: 'บันทึกแล้ว', quiet: true });
    if (!r.ok) return;
    D.mine[g.id] = { vals: vals.slice(), total: r.data.total }; dirty = false;
    if (cur >= D.regs.length - 1) { await openItem(D.item.id); return; }
    var nx = -1; for (var k = cur + 1; k < D.regs.length; k++) { if (!D.mine[D.regs[k].id]) { nx = k; break; } }
    score(nx >= 0 ? nx : cur + 1);
  }
  function shrink(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var mx = 1600, w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, mx / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(new File([b], 'work.jpg', { type: 'image/jpeg' })) : rej(new Error('ย่อรูปไม่ได้')); }, 'image/jpeg', 0.82); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('เปิดรูปนี้ไม่ได้')); }; im.src = u;
    });
  }
  async function upPhoto(file) {
    var g = D.regs[cur];
    var r = await withProgress('กำลังอัปรูปผลงานลง Google Drive', async function (pr) {
      var f = await shrink(file);
      var fp = await apiCall('evWorkPhotoPrepare', Object.assign({ itemId: D.item.id, regId: g.id, fileName: f.name, mimeType: f.type, fileSize: f.size }, directUploadParams()));
      var u = await sendPreparedFileProgress(fp, f, pr, 5, 92, 'กำลังอัปรูป', { mimeType: f.type });
      return apiCall('evWorkPhotoFinalize', { itemId: D.item.id, regId: g.id, fileRefId: fp.fileRefId, fileId: u.fileId, fileUrl: u.url, directUrl: u.directUrl, via: u.via, fallbackReason: u.fallbackReason || '' });
    }, { successLabel: 'อัปรูปแล้ว', upload: true });
    if (r.ok) { g.photos = r.data.photos; phIdx = g.photos.length - 1; paintScore(); }
  }

  // ---------- เหตุการณ์ ----------
  body.addEventListener('input', function (ev) {
    var x = ev.target;
    if (x.matches('[data-v]')) { var k = +x.getAttribute('data-v'); vals[k] = Number(x.value) || 0; dirty = true; body.querySelector('[data-vv="' + k + '"]').textContent = vals[k]; body.querySelector('[data-tot]').textContent = sum(vals); body.querySelectorAll('[data-q]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-q') === vals[0]); }); }
    if (x.matches('[data-yt]')) { ytv = x.value.trim(); dirty = true; }
  });
  body.addEventListener('change', function (ev) { var x = ev.target; if (x.matches('[data-cam]') && x.files[0]) { var f = x.files[0]; x.value = ''; upPhoto(f); } });
  body.addEventListener('click', async function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('[data-it]'))) { location.hash = 'i=' + b.getAttribute('data-it'); return; }
    if (t.closest('[data-back]')) { location.hash = ''; return; }
    if (t.closest('[data-list]')) { if (dirty && D.isJudge && !D.locked && !(await askConfirm('ยังไม่ได้บันทึกคะแนนผลงานนี้ — ออกเลยไหม?', 'ยังไม่บันทึก'))) return; dirty = false; paintItem(); return; }
    if ((b = t.closest('[data-sc]'))) { score(+b.getAttribute('data-sc')); return; }
    if (t.closest('[data-start]')) { var f = D.regs.findIndex(function (g) { return !D.mine[g.id]; }); score(f < 0 ? 0 : f); return; }
    if ((b = t.closest('[data-q]'))) { vals[0] = +b.getAttribute('data-q'); dirty = true; paintScore(); return; }
    if ((b = t.closest('[data-phi]'))) { phIdx = +b.getAttribute('data-phi'); paintScore(); return; }
    if ((b = t.closest('[data-phdel]'))) {
      if (!(await askConfirm('ลบรูปผลงานนี้? (ลบจาก Google Drive ด้วย)', 'ลบรูป'))) return;
      var g = D.regs[cur], r = await withProgress('กำลังลบรูป', function () { return apiCall('evWorkPhotoDel', { itemId: D.item.id, regId: g.id, fileId: b.getAttribute('data-phdel') }); }, { successLabel: 'ลบแล้ว' });
      if (r.ok) { g.photos = r.data.photos; phIdx = 0; paintScore(); } return;
    }
    if (t.closest('[data-save]')) { save(); return; }
    if (t.closest('[data-prev]') || t.closest('[data-next]')) {
      var dn = t.closest('[data-next]') ? 1 : -1;
      if (dirty && D.isJudge && !D.locked && !(await askConfirm('ยังไม่ได้บันทึกคะแนนผลงานนี้ — ไปต่อเลยไหม?', 'ยังไม่บันทึก'))) return;
      if (!D.isJudge && dirty) await saveYt(D.regs[cur]);
      score(cur + dn); return;
    }
  });
  function route() { var m = /i=([\w-]+)/.exec(location.hash); if (m) openItem(m[1]); else list(); }
  window.addEventListener('hashchange', route);
  route();
})();
