/* 2.54.13: ส่งออกภาพรวมนักเรียน เป็น PDF / รูปภาพ — แบบเบื้องต้น · แบบละเอียด · เลือกเอง */
(function () {
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  var F = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  var CSS = '.sx{background:#fff;color:#0f172a;box-sizing:border-box;overflow:hidden;position:relative;font-family:"Sarabun","TH Sarabun New","Noto Sans Thai",sans-serif;font-size:15px;line-height:1.35}' +
    '.sx.p{width:794px;height:1123px;padding:44px 48px}.sx.l{width:1123px;height:794px;padding:34px 46px}.sx-in{transform-origin:top left}.sx *{box-sizing:border-box}' +
    '.sx-h{display:flex;align-items:center;gap:14px;border-bottom:3px solid #1d4ed8;padding-bottom:12px;margin-bottom:16px}.sx-h img{width:58px;height:58px;object-fit:contain}.sx-h h1{margin:0;font-size:24px;font-weight:800;line-height:1.3;color:#0f172a}.sx-h p{margin:2px 0 0;font-size:15px;color:#475569}' +
    '.sx-k{display:flex;gap:10px;margin-bottom:16px}.sx-k div{flex:1;border-radius:12px;padding:10px 14px;background:#eff6ff;border:1px solid #bfdbfe}.sx-k small{display:block;font-size:14px;color:#475569}.sx-k b{font-size:28px;font-weight:800;line-height:1.25;color:#1e3a8a}.sx-k em{font-style:normal;font-size:14px;color:#475569;margin-left:6px}' +
    '.sx-k .m{background:#e0f2fe;border-color:#bae6fd}.sx-k .m b{color:#075985}.sx-k .f{background:#fce7f3;border-color:#fbcfe8}.sx-k .f b{color:#9d174d}.sx-k .r{background:#f1f5f9;border-color:#cbd5e1}.sx-k .r b{color:#334155}' +
    '.sx h2{font-size:17px;font-weight:800;margin:0 0 8px;color:#0f172a}.sx section{margin-bottom:18px}' +
    '.sx table{width:100%;border-collapse:collapse}.sx th{background:#1e3a8a;color:#fff;font-weight:700;font-size:14px;padding:7px 10px;text-align:left}.sx td{font-size:16px;line-height:1.35;padding:8px 10px;border-bottom:1px solid #cbd5e1}.sx .n{text-align:right;width:74px;font-variant-numeric:tabular-nums}.sx .t{font-weight:800}' +
    '.sx tr.g td{background:#dbeafe;font-weight:800}.sx tr.z td{background:#1e293b;color:#fff;font-weight:800;border:0}.sx tr.s td{background:#f1f5f9;font-weight:700}.sx td.a{font-size:15px;color:#334155}.sx.rm td{font-size:15px;line-height:1.3;padding:3.5px 10px}' +
    '.sx-c .w{display:flex;align-items:center;gap:10px;margin:7px 0}.sx-c .l{width:46px;font-weight:700}.sx-c .b{flex:1;display:flex;gap:2px;height:24px}.sx-c .b i{display:block;background:#0284c7;color:#fff;font-style:normal;font-size:13px;font-weight:700;line-height:24px;text-align:center;border-radius:4px 0 0 4px}.sx-c .b u{display:block;background:#db2777;color:#fff;text-decoration:none;font-size:13px;font-weight:700;line-height:24px;text-align:center;border-radius:0 4px 4px 0}.sx-c .v{width:52px;text-align:right;font-weight:800}' +
    '.sx-lg{display:flex;gap:18px;font-size:14px;color:#334155}.sx-lg span:before{content:"";display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:#0284c7}.sx-lg span+span:before{background:#db2777}' +
    '.sx-sg{display:flex;justify-content:flex-end;margin-top:40px}.sx-sg div{text-align:center;width:300px;line-height:1.9}.sx-ft{position:absolute;left:48px;right:48px;bottom:20px;display:flex;justify-content:space-between;font-size:13px;color:#64748b}';
  var ITEMS = [['kpi', 'กล่องยอดรวม'], ['chart', 'กราฟแยกระดับชั้น'], ['lvl', 'ตารางระดับชั้น'], ['half', 'ยอดรวม ม.ต้น / ม.ปลาย'], ['sign', 'ช่องลงนาม'], ['stamp', 'วันที่ออกเอกสาร']];
  window.openStuExport = function (D, on0, STS, sex, rn) {
    if (!document.getElementById('sxCss')) { var s = document.createElement('style'); s.id = 'sxCss'; s.textContent = CSS; document.head.appendChild(s); }
    var ST = { mode: 'basic', on: Object.assign({}, on0), title: '', orient: 'p', sex: 'y', room: 'y', adv: 'y', plan: 'n', pg: 0, g: {}, it: { kpi: 1, chart: 1, lvl: 1, half: 1, stamp: 1 } };
    var GS = D.rooms.map(function (r) { return r.charAt(1); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(); GS.forEach(function (g) { ST.g[g] = 1; });
    function cfg() { return ST.mode === 'basic' ? { kpi: 1, chart: 1, lvl: 1, half: 1, stamp: 1 } : ST.mode === 'full' ? { kpi: 1, room: 1, adv: ST.adv === 'y' ? 1 : 0, stamp: 1 } : Object.assign({}, ST.it, { room: ST.room === 'y' ? 1 : 0, adv: ST.adv === 'y' ? 1 : 0, plan: ST.plan === 'y' ? 1 : 0, nosex: ST.sex === 'n' ? 1 : 0 }); }
    function data() {
      var known = {}; STS.forEach(function (s) { known[s[0]] = 1; }); var by = {}, z = function () { return { m: 0, f: 0, u: 0 }; }, g = {}, T = z(), rooms = D.rooms.filter(function (r) { return ST.mode !== 'pick' || ST.g[r.charAt(1)]; });
      rooms.forEach(function (r) { by[r] = z(); });
      D.students.forEach(function (x) { if (!ST.on[known[x.status] ? x.status : 'active'] || !by[x.roomId]) return; by[x.roomId][sex(x.name) || 'u']++; });
      rooms.forEach(function (r) { var k = r.charAt(1); g[k] = g[k] || { t: z(), rooms: [] }; g[k].rooms.push(r); ['m', 'f', 'u'].forEach(function (q) { g[k].t[q] += by[r][q]; T[q] += by[r][q]; }); });
      rooms = rooms.filter(function (r) { return D.rooms0.indexOf(r) > -1 || sum(by[r]); }); Object.keys(g).forEach(function (k) { g[k].rooms = g[k].rooms.filter(function (r) { return rooms.indexOf(r) > -1; }); if (!g[k].rooms.length) delete g[k]; });
      return { by: by, g: g, T: T, rooms: rooms };
    }
    var sum = function (o) { return o.m + o.f + o.u; };
    function pages() {
      var c = cfg(), d = data(), all = sum(d.T), ns = !!c.nosex, hu = d.T.u > 0 && !ns, ks = Object.keys(d.g).sort(), pc = function (n) { return all ? (Math.round(n * 1000 / all) / 10) + '%' : ''; };
      var N = function (o) { return (ns ? '' : '<td class="n">' + F(o.m) + '</td><td class="n">' + F(o.f) + '</td>') + (hu ? '<td class="n">' + F(o.u) + '</td>' : '') + '<td class="n t">' + F(sum(o)) + '</td>'; }, H = (ns ? '' : '<th class="n">ชาย</th><th class="n">หญิง</th>') + (hu ? '<th class="n">ไม่ระบุ</th>' : '') + '<th class="n">' + (ns ? 'จำนวน' : 'รวม') + '</th>';
      var sts = STS.filter(function (s) { return ST.on[s[0]]; }).map(function (s) { return s[1]; }).join(' + '), only = ks.length < GS.length ? ' ชั้น ' + ks.map(function (k) { return 'ม.' + k; }).join(', ') : '';
      var head = '<div class="sx-h"><img src="assets/school-logo.png" alt=""><div><h1>' + escapeHtml(ST.title || 'ข้อมูลจำนวนนักเรียน' + only) + '</h1><p>โรงเรียนบุ่งคล้านคร · ภาคเรียนที่ ' + escapeHtml(D.term || '-') + ' ปีการศึกษา ' + escapeHtml(D.year) + (ST.on.active && Object.keys(ST.on).length === 1 ? '' : ' · นับสถานะ ' + escapeHtml(sts)) + '</p></div></div>';
      var A = '', B = '', B2 = '';
      if (c.kpi) A += '<div class="sx-k"><div><small>นักเรียนทั้งหมด</small><b>' + F(all) + '</b><em>คน</em></div>' + (ns ? '' : '<div class="m"><small>ชาย</small><b>' + F(d.T.m) + '</b><em>' + pc(d.T.m) + '</em></div><div class="f"><small>หญิง</small><b>' + F(d.T.f) + '</b><em>' + pc(d.T.f) + '</em></div>') + '<div class="r"><small>ห้องเรียน</small><b>' + d.rooms.length + '</b><em>ห้อง</em></div></div>';
      if (c.chart) { var mx = Math.max.apply(null, ks.map(function (k) { return sum(d.g[k].t); }).concat([1])); A += '<section class="sx-c"><h2>จำนวนนักเรียนแต่ละระดับชั้น</h2>' + ks.map(function (k) { var t = d.g[k].t; return '<div class="w"><span class="l">ม.' + k + '</span><span class="b">' + (ns ? '<i style="border-radius:4px;width:' + sum(t) * 100 / mx + '%"></i>' : '') + (t.m && !ns ? '<i style="width:' + t.m * 100 / mx + '%">' + (t.m / mx > .05 ? t.m : '') + '</i>' : '') + (t.f && !ns ? '<u style="width:' + t.f * 100 / mx + '%">' + (t.f / mx > .05 ? t.f : '') + '</u>' : '') + '</span><span class="v">' + F(sum(t)) + '</span></div>'; }).join('') + (ns ? '' : '<div class="sx-lg"><span>ชาย</span><span>หญิง</span></div>') + '</section>'; }
      if (c.lvl) {
        var hf = function (l, n) { var t = { m: 0, f: 0, u: 0 }, r = 0; ks.forEach(function (k) { if (l.indexOf(k) < 0) return; r += d.g[k].rooms.length; ['m', 'f', 'u'].forEach(function (q) { t[q] += d.g[k].t[q]; }); }); return r && c.half ? '<tr class="s"><td>รวม ' + n + '</td><td class="n">' + r + '</td>' + N(t) + '</tr>' : ''; };
        var row = function (k) { return '<tr><td>มัธยมศึกษาปีที่ ' + k + '</td><td class="n">' + d.g[k].rooms.length + '</td>' + N(d.g[k].t) + '</tr>'; }, lo = ks.filter(function (k) { return k < '4'; }), hi = ks.filter(function (k) { return k > '3'; });
        A += '<section><h2>สรุปตามระดับชั้น</h2><table><thead><tr><th>ระดับชั้น</th><th class="n">ห้อง</th>' + H + '</tr></thead><tbody>' + lo.map(row).join('') + hf('123', 'ม.ต้น') + hi.map(row).join('') + hf('456', 'ม.ปลาย') + '<tr class="z"><td>รวมทั้งหมด</td><td class="n">' + d.rooms.length + '</td>' + N(d.T) + '</tr></tbody></table></section>';
      }
      if (c.room) {
        var ex = (c.adv ? 1 : 0) + (c.plan ? 1 : 0);
        var split = ST.orient === 'l' && d.rooms.length > 14 && ks[0] < '4' && ks[ks.length - 1] > '3'; /* แนวนอน + ห้องเยอะ = แยก ม.ต้น / ม.ปลาย คนละหน้า (ตัวหนังสือไม่เล็กเกินไป) */
        var tb = function (kk, nm, last) { return '<section><h2>รายละเอียดแต่ละห้อง' + nm + '</h2><table><thead><tr><th style="width:88px">ห้อง</th>' + (c.plan ? '<th>แผนการเรียน</th>' : '') + (c.adv ? '<th>ครูที่ปรึกษา</th>' : '') + H + '</tr></thead><tbody>' + kk.map(function (k) {
          return d.g[k].rooms.map(function (r) { return '<tr><td>' + rn(r) + '</td>' + (c.plan ? '<td class="a">' + escapeHtml((D.roomPlan || {})[r] || '–') + '</td>' : '') + (c.adv ? '<td class="a">' + (escapeHtml(((D.advisors || {})[r] || []).filter(Boolean).join(', ')) || '–') + '</td>' : '') + N(d.by[r]) + '</tr>'; }).join('') + '<tr class="g"><td colspan="' + (1 + ex) + '">รวม ม.' + k + ' (' + d.g[k].rooms.length + ' ห้อง)</td>' + N(d.g[k].t) + '</tr>';
        }).join('') + (last ? '<tr class="z"><td colspan="' + (1 + ex) + '">รวมทั้งหมด</td>' + N(d.T) + '</tr>' : '') + '</tbody></table></section>'; };
        if (split) { B = tb(ks.filter(function (k) { return k < '4'; }), ' (ม.ต้น)', false); B2 = tb(ks.filter(function (k) { return k > '3'; }), ' (ม.ปลาย)', true); } else B = tb(ks, '', true);
      }
      var sg = c.sign ? '<div class="sx-sg"><div>ลงชื่อ ........................................<br>(........................................)<br>ตำแหน่ง ........................................</div></div>' : '';
      if (!A && !B) A = '<p style="text-align:center;color:#64748b;padding:60px 0">ยังไม่ได้เลือกหัวข้อ — ติ๊กเลือกอย่างน้อย 1 หัวข้อ</p>';
      var P = (c.chart || c.lvl) && c.room ? [A, B] : [A + B]; if (B2) P.push(B2); P[P.length - 1] += sg;
      return P.map(function (x, i) { return '<div class="sx ' + ST.orient + (x.indexOf('รายละเอียดแต่ละห้อง') > -1 ? ' rm' : '') + '"><div class="sx-in">' + head + x + '</div><div class="sx-ft"><span>' + (c.stamp ? 'ข้อมูล ณ วันที่ ' + escapeHtml(formatDateThai(todayYmd())) : '') + '</span><span>' + (P.length > 1 ? 'หน้า ' + (i + 1) + '/' + P.length : '') + '</span></div></div>'; });
    }
    function fit(root) { root.querySelectorAll('.sx').forEach(function (p) { var i = p.querySelector('.sx-in'), H = p.clientHeight - (p.classList.contains('l') ? 80 : 98); i.style.cssText = ''; for (var k = 1; k > .4 && i.scrollHeight * k > H; ) { k -= .02; i.style.width = 100 / k + '%'; i.style.transform = 'scale(' + k + ')'; } }); }
    var m = document.createElement('div'); m.className = 'modal-backdrop';
    function rd(n, v, l, s) { return '<label class="sx-md' + (ST[n] === v ? ' on' : '') + '"><input type="radio" name="sx_' + n + '" value="' + v + '"' + (ST[n] === v ? ' checked' : '') + '> <span><b>' + l + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span></label>'; }
    function ck(x) { return '<label class="tt-ck"><input type="checkbox" data-it="' + x[0] + '"' + (ST.it[x[0]] ? ' checked' : '') + '> ' + x[1] + '</label>'; }
    function seg(n, L) { return '<div class="sx-seg">' + L.map(function (x) { return '<label><input type="radio" name="sx_' + n + '" value="' + x[0] + '"' + (ST[n] === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div>'; }
    function opts() {
      var advOpt = '<b>ครูที่ปรึกษา</b>' + seg('adv', [['y', 'แสดง'], ['n', 'ไม่แสดง']]);
      return '<div class="sp-opt"><b>รูปแบบ</b>' + rd('mode', 'basic', 'เบื้องต้น', 'ทั้งโรงเรียน + ระดับชั้น') + rd('mode', 'full', 'ละเอียด', 'ทุกห้องเรียน') + rd('mode', 'pick', 'เลือกเอง', 'เลือกหัวข้อและระดับชั้น') +
        (ST.mode === 'full' ? advOpt : '') + (ST.mode === 'pick' ? '<b>ชาย - หญิง</b>' + seg('sex', [['y', 'แยกชาย-หญิง'], ['n', 'ไม่แยก']]) + '<b>ห้องเรียน</b>' + seg('room', [['y', 'แยกรายห้อง'], ['n', 'ไม่แยก']]) + (ST.room === 'y' ? advOpt + '<b>แผนการเรียน</b>' + seg('plan', [['y', 'แสดง'], ['n', 'ไม่แสดง']]) : '') + '<b>หัวข้อที่ต้องการ</b>' + ITEMS.map(ck).join('') + '<b>ระดับชั้น</b><div class="sx-gs">' + GS.map(function (g) { return '<label class="tt-ck"><input type="checkbox" data-g="' + g + '"' + (ST.g[g] ? ' checked' : '') + '> ม.' + g + '</label>'; }).join('') + '</div><b>ชื่อเอกสาร</b><input class="sb-in" data-title maxlength="70" placeholder="ข้อมูลจำนวนนักเรียน" value="' + escapeHtml(ST.title) + '">' : '') +
        '<b>นับสถานะ</b>' + STS.map(function (s) { return '<label class="tt-ck"><input type="checkbox" data-s="' + s[0] + '"' + (ST.on[s[0]] ? ' checked' : '') + '> ' + s[1] + '</label>'; }).join('') +
        '<b>กระดาษ A4</b><div class="sp-row"><label class="tt-ck"><input type="radio" name="sx_orient" value="p"' + (ST.orient === 'p' ? ' checked' : '') + '> แนวตั้ง</label><label class="tt-ck"><input type="radio" name="sx_orient" value="l"' + (ST.orient === 'l' ? ' checked' : '') + '> แนวนอน</label></div></div>';
    }
    function pv() {
      var P = pages(), v = m.querySelector('.sp-pv'); if (ST.pg >= P.length) ST.pg = 0;
      v.innerHTML = '<div class="sp-nav">' + (P.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-pg="-1"' + (ST.pg ? '' : ' disabled') + ' aria-label="หน้าก่อน">' + ic('fa-angle-left') + '</button>' : '') + '<span>หน้า ' + (ST.pg + 1) + ' / ' + P.length + '</span>' + (P.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-pg="1"' + (ST.pg < P.length - 1 ? '' : ' disabled') + ' aria-label="หน้าถัดไป">' + ic('fa-angle-right') + '</button>' : '') + '</div><div class="sp-sheet"><div class="sp-scale" style="transform-origin:top left">' + P[ST.pg] + '</div></div>';
      fit(v); var sh = v.querySelector('.sp-sheet'), pg = v.querySelector('.sx'), k = Math.min(1, (sh.clientWidth - 2) / pg.offsetWidth); v.querySelector('.sp-scale').style.transform = 'scale(' + k + ')'; sh.style.height = Math.ceil(pg.offsetHeight * k) + 'px';
    }
    m.innerHTML = '<div class="modal-box modal-box-wide sp-box" style="text-align:left"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3>' + ic('fa-file-export') + ' ส่งออกภาพรวมนักเรียน</h3><div class="sp-grid"><div class="sp-left">' + opts() + '</div><div class="sp-pv"></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost btn-close" data-x>ปิด</button><button type="button" class="btn btn-secondary" data-out="png">' + ic('fa-image') + ' รูปภาพ</button><button type="button" class="btn btn-success" data-out="pdf">' + ic('fa-file-pdf') + ' PDF</button></div></div>';
    document.body.appendChild(m); showModalEl(m); setTimeout(pv, 30);
    m.addEventListener('input', function (e) { if (e.target.hasAttribute('data-title')) { ST.title = e.target.value; pv(); } });
    m.addEventListener('change', function (e) {
      var t = e.target, k, re = false;
      if (t.name === 'sx_mode') { ST.mode = t.value; ST.pg = 0; re = true; } else if (t.name === 'sx_orient') ST.orient = t.value; else if (t.name === 'sx_sex') ST.sex = t.value; else if (t.name === 'sx_adv') ST.adv = t.value; else if (t.name === 'sx_plan') ST.plan = t.value; else if (t.name === 'sx_room') { ST.room = t.value; re = true; }
      else if ((k = t.getAttribute('data-it'))) { if (t.checked) ST.it[k] = 1; else delete ST.it[k]; } else if ((k = t.getAttribute('data-g'))) { if (t.checked) ST.g[k] = 1; else delete ST.g[k]; if (!Object.keys(ST.g).length) { ST.g[k] = 1; t.checked = true; } }
      else if ((k = t.getAttribute('data-s'))) { if (t.checked) ST.on[k] = 1; else delete ST.on[k]; if (!Object.keys(ST.on).length) { ST.on[k] = 1; t.checked = true; } } else return;
      if (re) { var le = m.querySelector('.sp-left'), y = le.scrollTop; le.innerHTML = opts(); le.scrollTop = y; var fo = t.name && le.querySelector('[name="' + t.name + '"]:checked'); if (fo) fo.focus({ preventScroll: true }); } pv();
    });
    m.addEventListener('click', async function (e) {
      var b; if (e.target.closest('[data-x]')) { hideModalEl(m); setTimeout(function () { m.remove(); }, 300); return; }
      if ((b = e.target.closest('[data-pg]'))) { ST.pg += +b.getAttribute('data-pg'); pv(); return; }
      if (!(b = e.target.closest('[data-out]'))) return;
      if (ST.mode === 'pick' && ST.room !== 'y' && !['kpi', 'chart', 'lvl'].some(function (k) { return ST.it[k]; })) { showToast('เลือกหัวข้อที่ต้องการอย่างน้อย 1 อย่าง', true); return; }
      var bs = m.querySelectorAll('[data-out]'), b0 = b.innerHTML; bs.forEach(function (q) { q.disabled = true; }); b.classList.add('sx-busy'); b.innerHTML = ic('fa-spinner fa-spin') + ' กำลังสร้าง...'; await new Promise(function (r) { setTimeout(r, 60); }); /* ให้ปุ่มเปลี่ยนก่อนเริ่มสร้างไฟล์ */
      var box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-20000px;top:0'; box.innerHTML = pages().join(''); document.body.appendChild(box);
      try {
        await document.fonts.ready; await Promise.all([].map.call(box.querySelectorAll('img'), function (i) { return i.decode().catch(function () {}); })); fit(box);
        await loadScriptOnce('assets/html2canvas.min.js'); var L = ST.orient === 'l', E = box.querySelectorAll('.sx'), nm = ('จำนวนนักเรียน-' + ({ basic: 'เบื้องต้น', full: 'ละเอียด', pick: 'เลือกเอง' })[ST.mode] + '-' + D.term + '-' + D.year), pdf = null;
        if (b.getAttribute('data-out') === 'pdf') { await loadScriptOnce('assets/jspdf.umd.min.js'); pdf = new window.jspdf.jsPDF({ orientation: L ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true }); }
        for (var i = 0; i < E.length; i++) { var cv = await html2canvas(E[i], { scale: 2, backgroundColor: '#ffffff', logging: false }); if (pdf) { if (i) pdf.addPage('a4', L ? 'landscape' : 'portrait'); pdf.addImage(cv.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, L ? 297 : 210, L ? 210 : 297); } else downloadBlob(await new Promise(function (r) { cv.toBlob(r, 'image/png'); }), nm + (E.length > 1 ? '-หน้า' + (i + 1) : '') + '.png'); }
        if (pdf) downloadBlob(pdf.output('blob'), nm + '.pdf'); showToast('ดาวน์โหลดแล้ว');
      } catch (x) { showToast('ส่งออกไม่สำเร็จ: ' + x.message, true); } finally { box.remove(); b.classList.remove('sx-busy'); b.innerHTML = b0; bs.forEach(function (q) { q.disabled = false; }); }
    });
  };
})();
