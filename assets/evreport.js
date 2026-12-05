/* 2.45.0: รายงานสรุปผลโครงการ (หน้ากิจกรรมโรงเรียน) — window.EvReport.make(ctx, 'pdf'|'docx', ctl) → Blob
 *  ตามแบบโรงเรียน: บันทึกข้อความ + แบบรายงานสรุปผลการดำเนินงานตามโครงการตามแผนปฏิบัติการ + ภาคผนวก
 *  ภาคผนวก: แปลผลแบบประเมิน (ตาราง + แผนภูมิ) · ภาพกิจกรรม · รายชื่อผู้เข้าร่วม · เอกสารที่อัปโหลด (ลงนามแล้ว)
 *  PDF: ทำหน้า HTML (A4 794×1123) → html2canvas → jsPDF แล้วต่อท้ายด้วยไฟล์แนบ (pdf-lib) · Word: เขียน WordprocessingML เอง */
(function () {
  var TM = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var PROBS = ['งาน /โครงการ /กิจกรรม ไม่สอดคล้องกับความต้องการหรือปัญหาของโรงเรียน', 'งาน /โครงการ /กิจกรรม ไม่ตอบสนองนโยบายตามที่ระบุไว้ในแผน', 'ขาดการประสานงานระหว่างคณะดำเนินงานหรือผู้ที่เกี่ยวข้อง',
    'ขั้นตอนในการปฏิบัติงาน /โครงการ /กิจกรรม ไม่เหมาะสมเท่าที่ควร', 'ขั้นตอนในการปฏิบัติงาน /โครงการ /กิจกรรม บางขั้นตอนไม่เป็นไปตามเวลาที่กำหนด', 'งบประมาณที่ใช้ในการดำเนินงาน /โครงการ /กิจกรรม ขัดต่อระเบียบของทางราชการ',
    'ทำให้ต้องเปลี่ยนประเภทของงบประมาณไปใช้เงินอื่น', 'เกิดผลกระทบข้างเคียงจากการดำเนินงาน /โครงการ /กิจกรรม', 'กิจกรรมของงาน /โครงการ /กิจกรรม ไม่สามารถปฏิบัติได้', 'ปัญหาและอุปสรรคอื่นๆ', 'ไม่มีปัญหาและอุปสรรค'];
  function thD(s) { var d = String(s || '').split('-'); return d.length === 3 ? (+d[2]) + ' ' + TM[+d[1] - 1] + ' ' + (+d[0] + 543) : ''; }
  function thRange(a, b) { if (!a) return ''; if (!b || a === b) return thD(a); var x = a.split('-'), y = b.split('-'); return x[0] === y[0] && x[1] === y[1] ? (+x[2]) + '-' + (+y[2]) + ' ' + TM[+y[1] - 1] + ' ' + (+y[0] + 543) : thD(a) + ' - ' + thD(b); }
  function num(v) { return (Number(v) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function h(s) { return escapeHtml(s == null ? '' : String(s)); }
  var CK = function (on) { return on ? '☑' : '☐'; };

  // ---------- โครงเอกสาร (ใช้ร่วมกัน PDF / Word) ----------
  // {k:'p', t, b, jc:'l|c|r|j', ind (ระดับย่อหน้า 0–4), first (ย่อบรรทัดแรก), sz (pt), sp (เว้นบน)} · {k:'memo'} · {k:'tbl', w:[สัดส่วน], rows:[[cell]], hd:n} cell = string | {t, b, jc, span, img}
  // {k:'img', src, w (สัดส่วนความกว้าง), ar (h/w)} · {k:'imgs', list:[{src, ar}]} (2 รูปต่อแถว) · {k:'pb'} · {k:'sign', name, role, lead}
  function build(c) {
    var e = c.ev, R = c.report, S = c.survey, sg = R.signers || [], o = [], dots = '..........................................................................................';
    var P = function (t, x) { o.push(Object.assign({ k: 'p', t: t }, x || {})); };
    var proj = R.projName || '', act = R.actName || e.title, grp = R.grp || (c.plan && c.plan.grp) || '', school = c.school || 'โรงเรียน';
    var year = R.fiscal || e.year || String(new Date().getFullYear() + 543);
    var subject = proj ? 'รายงานสรุปผลการดำเนินงานตามโครงการ' + proj.replace(/^โครงการ\s*/, '') + ' กิจกรรม “' + act + '”' : 'รายงานสรุปผลการดำเนินกิจกรรม “' + act + '”';
    // --- บันทึกข้อความ ---
    o.push({ k: 'memo' });
    P('ส่วนราชการ   ' + school, { b0: 'ส่วนราชการ' });
    P('ที่   ......................./ ' + (+(R.memoDate || e.dateTo || e.dateFrom || '').slice(0, 4) + 543 || '') + '\t\tวันที่ ' + (thD(R.memoDate) || '..........................'), { b0: 'ที่' });
    P('เรื่อง   ' + subject, { b0: 'เรื่อง' });
    P('เรียน   ' + (R.to || 'ผู้อำนวยการ' + school), { b0: 'เรียน', sp: 6 });
    P('ตามที่อนุมัติให้' + (grp || '....................') + 'ได้ดำเนินงาน' + (proj ? 'ตามโครงการ' + proj.replace(/^โครงการ\s*/, '') + ' กิจกรรม “' + act + '”' : 'กิจกรรม “' + act + '”') + ' ในวันที่ ' + thRange(e.dateFrom, e.dateTo) + (e.place ? ' ณ ' + e.place : '') +
      ' บัดนี้การดำเนินงานเสร็จสิ้นเป็นที่เรียบร้อยแล้ว จึงขอรายงานผลการดำเนินงานและผลการประเมิน ตามโครงการดังกล่าว ดังเอกสารที่แนบมาพร้อมนี้', { first: 1, sp: 6 });
    P('จึงเรียนมาเพื่อโปรดทราบและพิจารณา', { first: 1, sp: 6 });
    o.push({ k: 'sign', name: R.reporter || c.me || '', role: 'ตำแหน่ง ' + (R.reporterRole || 'ครู'), lead: 'ลงชื่อ' });
    sg.forEach(function (s, i) {
      if (!s || (!s.n && !s.t)) return;
      P(s.t || (i === sg.length - 1 ? 'ความคิดเห็นของผู้อำนวยการโรงเรียน' : 'ความเห็น'), { b: 1, sp: 8 });
      P(dots, { jc: 'c' });
      o.push({ k: 'sign', name: s.n, role: s.r, lead: 'ลงชื่อ' });
    });
    // --- แบบรายงาน ---
    o.push({ k: 'pb' });
    P('แบบรายงานสรุปผลการดำเนินงานตามโครงการตามแผนปฏิบัติการ', { b: 1, jc: 'c', sz: 18 });
    P(grp || school, { b: 1, jc: 'c' }); P('ประจำปีงบประมาณ ' + year, { b: 1, jc: 'c' });
    [['โครงการ', proj || '–'], ['งาน/ กิจกรรม', act], ['กลุ่มบริหาร/กลุ่มงาน/กลุ่มสาระการเรียนรู้', grp || '–'], ['ระยะเวลาดำเนินการ', 'วันที่ ' + thRange(e.dateFrom, e.dateTo)], ['ผู้รับผิดชอบโครงการ / กิจกรรม', (R.reporter || c.me || '') + '   สรุปรายงานประเมินผลการปฏิบัติงาน เมื่อวันที่ ' + (thD(R.memoDate) || '................')]]
      .forEach(function (x) { P(x[0] + '  ' + x[1], { b0: x[0], sp: 2 }); });
    P('คำชี้แจง    โปรดใส่เครื่องหมาย / หรือเติมตัวเลข หรือข้อความตามความเป็นจริงแล้วแต่กรณี', { b0: 'คำชี้แจง', sp: 6 });
    var H = function (n, t) { P(n + '. ' + t, { b: 1, sp: 6, keep: 1 }); };
    var C3 = function (val, L) { L.forEach(function (x) { P(CK(val === x[0]) + ' ' + x[1], { ind: 1 }); }); };
    H(1, 'การดำเนินการ'); C3(R.status, [['done', 'ดำเนินการเสร็จแล้ว'], ['doing', 'กำลังดำเนินการ'], ['not', 'ยังไม่ได้ดำเนินการ']]);
    H(2, 'ผลการประเมินการดำเนินงานตามโครงการ/กิจกรรม');
    var rows = [[{ t: 'ผลการดำเนินงานตามโครงการ/งาน/กิจกรรม', b: 1, jc: 'c' }, { t: 'ค่าเฉลี่ย', b: 1, jc: 'c' }, { t: 'การแปลผล', b: 1, jc: 'c' }]];
    if (S && S.n) { S.per.forEach(function (q, i) { rows.push([(i + 1) + '. ' + q.q, { t: q.mean.toFixed(2), jc: 'c' }, { t: 'ระดับ' + q.lv, jc: 'c' }]); }); rows.push([{ t: 'ผลการดำเนินงานตามโครงการโดยรวม', b: 1, jc: 'c' }, { t: S.mean.toFixed(2), b: 1, jc: 'c' }, { t: 'ระดับ' + S.lv, b: 1, jc: 'c' }]); }
    else rows.push(['(ยังไม่มีผลแบบประเมินความพึงพอใจ)', { t: '–', jc: 'c' }, { t: '–', jc: 'c' }]);
    o.push({ k: 'tbl', w: [0.64, 0.16, 0.2], rows: rows, hd: 1 });
    if (S && S.n) P('(จากผู้ตอบแบบประเมิน ' + S.n + ' คน · เกณฑ์ 4.51–5.00 มากที่สุด · 3.51–4.50 มาก · 2.51–3.50 ปานกลาง · 1.51–2.50 น้อย · 1.00–1.50 น้อยที่สุด)', { sz: 13, ind: 1 });
    H(3, 'ผลการดำเนินการเปรียบเทียบกับเป้าหมายด้านปริมาณ' + (R.qtyTarget ? ' (เป้าหมาย ' + R.qtyTarget + ' คน · เข้าร่วมจริง ' + c.actual + ' คน)' : ''));
    C3(R.qtyCmp, [['hi', 'สูงกว่าเป้าหมาย'], ['eq', 'เท่ากับเป้าหมาย'], ['lo', 'ต่ำกว่าเป้าหมาย']]);
    H(4, 'ผลการดำเนินการเปรียบเทียบกับเป้าหมายด้านคุณภาพ'); C3(R.qual, [['vgood', 'เป็นที่น่าพอใจมาก'], ['good', 'เป็นที่น่าพอใจ'], ['improve', 'ยังต้องปรับปรุง']]);
    H(5, 'ความร่วมมือในการทำงานของผู้ร่วมงาน/คณะทำงาน/ผู้ที่เกี่ยวข้อง'); C3(R.coop, [['vgood', 'ได้รับความร่วมมือดีมาก'], ['fair', 'ได้รับความร่วมมือพอสมควร'], ['low', 'ได้รับความร่วมมือน้อย']]);
    H(6, 'สถานที่ที่ใช้ในการดำเนินการมีความเหมาะสมเพียงใด'); C3(R.place, [['high', 'มาก'], ['mid', 'ปานกลาง'], ['low', 'น้อย เพราะ' + (R.place === 'low' && R.placeWhy ? ' ' + R.placeWhy : '............................................................')]]);
    H(7, 'ระยะเวลาดำเนินการ'); C3(R.time, [['ontime', 'ตรงตามที่ระบุตามแผน'], ['early', 'เร็วกว่าที่ระบุตามแผน'], ['late', 'ช้ากว่าที่ระบุตามแผน']]);
    H(8, 'วัสดุและอุปกรณ์ที่ใช้ในการดำเนินงานมีความเหมาะสมเพียงใด'); C3(R.mat, [['over', 'จำนวนมากเกินไป'], ['ok', 'จำนวนพอดี'], ['under', 'จำนวนน้อยเกินไป']]);
    var rem = (Number(R.budget) || 0) - (Number(R.spent) || 0), bk = !R.budget && !R.spent ? '' : rem < 0 ? 'over' : rem === 0 ? 'eq' : 'under';
    H(9, 'งบประมาณ'); P('วงเงินงบประมาณที่ได้รับจัดสรร ' + num(R.budget) + ' บาท   วงเงินงบประมาณที่ใช้จริง ' + num(R.spent) + ' บาท', { ind: 1 });
    P('วงเงินงบประมาณ' + (rem < 0 ? 'ไม่เพียงพอ ' : 'คงเหลือ ') + num(Math.abs(rem)) + ' บาท', { ind: 1 });
    C3(bk, [['over', 'เกินวงเงินงบประมาณ'], ['eq', 'พอดีกับงบประมาณ'], ['under', 'น้อยกว่างบประมาณ']]);
    H(10, 'ปัญหาและอุปสรรค (ตอบได้มากกว่า 1 ข้อ)');
    var pr = R.probs || [], none = !pr.length || (pr.length === 1 && pr[0] === 10);
    PROBS.forEach(function (t, i) { var on = i === 10 ? none : pr.indexOf(i) >= 0; P(CK(on) + ' ' + t, { ind: 1 }); });
    if (R.probWhy && !none) P('เพราะ ' + R.probWhy, { ind: 2 });
    H(11, 'โครงการนี้มีความเหมาะสมสอดคล้องกับสภาพของโรงเรียนและเมื่อพิจารณาถึงประสิทธิภาพและประสิทธิผลในการดำเนินงานของโครงการ /กิจกรรมแล้ว');
    P(CK(R.again !== false) + ' ควรดำเนินโครงการนี้อีกในปีงบประมาณต่อไป', { ind: 1 }); if (R.again !== false && R.againWhy) P('เพราะ ' + R.againWhy, { ind: 2 });
    P(CK(R.again === false) + ' ไม่ควรดำเนินอีกในปีงบประมาณต่อไป', { ind: 1 }); if (R.again === false && R.againWhy) P('เพราะ ' + R.againWhy, { ind: 2 });
    var satL = [['5', 'มากที่สุด'], ['4', 'มาก'], ['3', 'ปานกลาง'], ['2', 'น้อย'], ['1', 'น้อยที่สุด']], sat = R.sat || (S && S.n ? String(Math.max(1, Math.min(5, Math.round(S.mean)))) : '');
    H(12, 'ความพึงพอใจในผลงานที่เกิดขึ้น'); P(satL.map(function (x) { return CK(sat === x[0]) + ' ' + x[1]; }).join('     '), { ind: 1 });
    H(13, 'ข้อเสนอแนะ แนวทางการปรับปรุงแก้ไข (ถ้ามี)'); P(R.suggest || '–', { ind: 1 });
    o.push({ k: 'sign', name: R.reporter || c.me || '', role: 'ผู้รายงาน/ ผู้ประเมิน', lead: 'ลงชื่อ' });
    // --- ภาคผนวก ---
    o.push({ k: 'pb' }); P('ภาคผนวก', { b: 1, jc: 'c', sz: 24, sp: 200 });
    var ap = [];
    (R.files || []).forEach(function (f) { ap.push(f.kind || f.name); });
    if ((c.photos || []).length) ap.push('ภาพการดำเนินกิจกรรม');
    if ((c.people || []).length) ap.push('แบบลงทะเบียนผู้เข้าร่วม');
    if (S && S.n) ap.push('แบบประเมินความพึงพอใจ');
    ap.forEach(function (t) { P('- ' + t, { jc: 'c', sz: 18 }); });
    if (S && S.n) {
      o.push({ k: 'pb' }); P('การแปลผลแบบประเมินความพึงพอใจ', { b: 1, jc: 'c' }); P(act, { b: 1, jc: 'c' });
      var r2 = [[{ t: 'ที่', b: 1, jc: 'c' }, { t: 'ผลการดำเนินงานตามโครงการ', b: 1, jc: 'c' }, { t: 'แผนภูมิ', b: 1, jc: 'c' }, { t: 'ค่าเฉลี่ย', b: 1, jc: 'c' }, { t: 'การแปลผล', b: 1, jc: 'c' }]];
      S.per.forEach(function (q, i) { r2.push([{ t: String(i + 1), jc: 'c' }, q.q, { img: c.bars[i], ar: 0.22 }, { t: q.mean.toFixed(2), jc: 'c' }, { t: 'ระดับ' + q.lv, jc: 'c' }]); });
      r2.push([{ t: 'ภาพรวม', b: 1, jc: 'c', span: 2 }, { img: c.bars[S.per.length], ar: 0.22 }, { t: S.mean.toFixed(2), b: 1, jc: 'c' }, { t: 'ระดับ' + S.lv, b: 1, jc: 'c' }]);
      o.push({ k: 'tbl', w: [0.07, 0.45, 0.2, 0.12, 0.16], rows: r2, hd: 1 });
      P('ผู้ตอบแบบประเมิน ' + S.n + ' คน (' + (S.cfg && S.cfg.who || '') + ')', { sz: 14, sp: 4 });
      if (c.chart) o.push({ k: 'img', src: c.chart, w: 0.9, ar: 0.5 });
      P('ข้อเสนอแนะ', { b: 1, sp: 8 }); (S.notes && S.notes.length ? S.notes : ['ไม่มี']).forEach(function (t) { P('- ' + t, { ind: 1 }); });
    }
    if ((c.photos || []).length) { o.push({ k: 'pb' }); P('ภาพการดำเนินกิจกรรม', { b: 1, jc: 'c', sp: 0 }); o.push({ k: 'imgs', list: c.photos }); }
    if ((c.people || []).length) {
      o.push({ k: 'pb' }); P('แบบลงทะเบียนผู้เข้าร่วม', { b: 1, jc: 'c' }); P(act + ' · ' + thRange(e.dateFrom, e.dateTo), { jc: 'c' });
      var hdr = [{ t: 'ที่', b: 1, jc: 'c' }, { t: 'ชื่อ-สกุล', b: 1, jc: 'c' }, { t: 'ชั้น', b: 1, jc: 'c' }, { t: c.peopleCol || 'หมายเหตุ', b: 1, jc: 'c' }];
      o.push({ k: 'tbl', w: [0.08, 0.5, 0.14, 0.28], rows: [hdr].concat(c.people.map(function (p, i) { return [{ t: String(i + 1), jc: 'c' }, p.name, { t: p.cls, jc: 'c' }, { t: p.note || '', jc: 'c' }]; })), hd: 1, sm: 1 });
    }
    return o;
  }

  // ---------- PDF ----------
  var PW = 794, PH = 1123, PAD = [68, 64, 64, 90];
  function cellHtml(x) { if (x == null) return '<td></td>'; if (typeof x === 'string') return '<td>' + h(x) + '</td>'; return '<td' + (x.span ? ' colspan="' + x.span + '"' : '') + ' style="text-align:' + ({ c: 'center', r: 'right' }[x.jc] || 'left') + (x.b ? ';font-weight:700' : '') + '">' + (x.img ? '<img src="' + x.img + '" style="width:100%;display:block">' : h(x.t)) + '</td>'; }
  function blockHtml(b, c) {
    if (b.k === 'memo') return '<div class="er-memo"><img src="assets/garuda-emblem.png" alt=""><b>บันทึกข้อความ</b></div>';
    if (b.k === 'p') {
      var t = h(b.t).replace(/\t+/g, '&emsp;&emsp;&emsp;'); if (b.b0) t = '<b>' + h(b.b0) + '</b>' + t.slice(h(b.b0).length);
      return '<p class="er-p" style="' + (b.jc ? 'text-align:' + ({ c: 'center', r: 'right', j: 'justify' }[b.jc] || 'left') + ';' : '') + (b.b ? 'font-weight:700;' : '') + (b.sz ? 'font-size:' + (b.sz * 1.333).toFixed(1) + 'px;' : '') + (b.ind ? 'padding-left:' + b.ind * 28 + 'px;' : '') + (b.first ? 'text-indent:56px;' : '') + (b.sp ? 'margin-top:' + b.sp + 'px;' : '') + '">' + t + '</p>';
    }
    if (b.k === 'sign') return '<div class="er-sign"><div>' + h(b.lead || '') + ' ..........................................</div><div>( ' + h(b.name || '..........................................') + ' )</div><div>' + h(b.role || '') + '</div></div>';
    if (b.k === 'img') return '<div style="text-align:center;margin:8px 0"><img src="' + b.src + '" style="width:' + b.w * 100 + '%"></div>';
    if (b.k === 'imgs') return '<div class="er-imgs">' + b.list.map(function (p) { return '<img src="' + p + '">'; }).join('') + '</div>';
    return '';
  }
  function tblHead(b) { return '<table class="er-t' + (b.sm ? ' sm' : '') + '"><colgroup>' + b.w.map(function (w) { return '<col style="width:' + w * 100 + '%">'; }).join('') + '</colgroup>'; }
  function rowHtml(r) { return '<tr>' + r.map(cellHtml).join('') + '</tr>'; }
  async function paginate(B) {
    var box = document.createElement('div'); box.className = 'er-root'; box.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + (PW - PAD[1] - PAD[3]) + 'px';
    document.body.appendChild(box);
    try {
      await new Promise(function (r) { setTimeout(r, 60); });
      var meas = function (html) { box.innerHTML = html; var imgs = box.querySelectorAll('img'); return Promise.all(Array.prototype.map.call(imgs, function (im) { return im.complete ? 0 : new Promise(function (ok) { im.onload = im.onerror = ok; }); })).then(function () { return box.scrollHeight; }); };
      var avail = PH - PAD[0] - PAD[2], pages = [[]], used = 0;
      for (var i = 0; i < B.length; i++) {
        var b = B[i];
        if (b.k === 'pb') { if (used > 0) { pages.push([]); used = 0; } continue; }
        if (b.k === 'tbl') {
          var hd = b.rows.slice(0, b.hd || 0).map(rowHtml).join(''), th = await meas(tblHead(b) + hd + '</table>'), k = b.hd || 0;
          while (k < b.rows.length) {
            if (used + th + 40 > avail && used > 0) { pages.push([]); used = 0; }
            var part = [], hh = th;
            while (k < b.rows.length) { var rh = await meas(tblHead(b) + rowHtml(b.rows[k]) + '</table>'); if (part.length && used + hh + rh > avail) break; part.push(rowHtml(b.rows[k])); hh += rh; k++; }
            pages[pages.length - 1].push(tblHead(b) + hd + part.join('') + '</table>'); used += hh + 6;
            if (k < b.rows.length) { pages.push([]); used = 0; }
          }
          continue;
        }
        if (b.k === 'imgs') {
          for (var j = 0; j < b.list.length; j += 2) { var pair = { k: 'imgs', list: b.list.slice(j, j + 2) }, ph = await meas(blockHtml(pair)); if (used + ph > avail && used > 0) { pages.push([]); used = 0; } pages[pages.length - 1].push(blockHtml(pair)); used += ph; }
          continue;
        }
        var html = blockHtml(b), hb = await meas(html);
        if (b.keep && B[i + 1] && B[i + 1].k === 'p') hb += 30;
        if (used + hb > avail && used > 0) { pages.push([]); used = 0; }
        pages[pages.length - 1].push(html); used += b.keep && B[i + 1] ? hb - 30 : hb;
      }
      return pages.filter(function (p) { return p.length; });
    } finally { box.remove(); }
  }
  async function makePdf(c, ctl) {
    await loadScriptOnce('assets/html2canvas.min.js'); await loadScriptOnce('assets/jspdf.umd.min.js');
    var pages = await paginate(build(c)), box = document.createElement('div');
    box.className = 'er-root'; box.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + PW + 'px';
    box.innerHTML = pages.map(function (p, i) { return '<div class="er-page">' + (i > 0 ? '<div class="er-pno">- ' + (i + 1) + ' -</div>' : '') + '<div class="er-in">' + p.join('') + '</div></div>'; }).join('');
    document.body.appendChild(box);
    try {
      await new Promise(function (r) { setTimeout(r, 150); });
      var pdf = new window.jspdf.jsPDF('p', 'pt', 'a4'), els = box.querySelectorAll('.er-page');
      for (var i = 0; i < els.length; i++) {
        if (ctl) ctl.setProgress(10 + i / els.length * 70, 'กำลังสร้างหน้าที่ ' + (i + 1) + ' จาก ' + els.length);
        var cv = await html2canvas(els[i], { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: PW });
        if (i > 0) pdf.addPage(); pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 595.28, 841.89);
      }
      var out = pdf.output('arraybuffer');
      if (!(c.attach || []).length) return new Blob([out], { type: 'application/pdf' });
      // ต่อท้ายด้วยเอกสารที่อัปโหลด (PDF ทั้งไฟล์ · ภาพ = 1 หน้า)
      await loadScriptOnce('assets/pdf-lib.min.js');
      var doc = await PDFLib.PDFDocument.load(out);
      for (var k = 0; k < c.attach.length; k++) {
        var a = c.attach[k]; if (ctl) ctl.setProgress(82 + k / c.attach.length * 15, 'แนบเอกสาร: ' + a.name);
        try {
          if (/pdf/.test(a.mime)) { var src = await PDFLib.PDFDocument.load(a.bytes, { ignoreEncryption: true }), pp = await doc.copyPages(src, src.getPageIndices()); pp.forEach(function (p) { doc.addPage(p); }); }
          else if (/image\/(jpeg|png)/.test(a.mime)) { var im = /png/.test(a.mime) ? await doc.embedPng(a.bytes) : await doc.embedJpg(a.bytes), pg = doc.addPage([595.28, 841.89]), s = Math.min(555 / im.width, 800 / im.height); pg.drawImage(im, { x: (595.28 - im.width * s) / 2, y: (841.89 - im.height * s) / 2, width: im.width * s, height: im.height * s }); }
        } catch (e) { if (ctl) showToast('แนบ "' + a.name + '" ไม่ได้: ' + e.message, true); }
      }
      return new Blob([await doc.save()], { type: 'application/pdf' });
    } finally { box.remove(); }
  }

  // ---------- Word ----------
  var x = function (s) { return _xmlEsc(s); };
  function wRun(t, o) { o = o || {}; return '<w:r><w:rPr>' + (o.b ? '<w:b/><w:bCs/>' : '') + '<w:sz w:val="' + (o.sz || 32) + '"/><w:szCs w:val="' + (o.sz || 32) + '"/></w:rPr>' + String(t).split('\t').map(function (s, i) { return (i ? '<w:tab/>' : '') + '<w:t xml:space="preserve">' + x(s) + '</w:t>'; }).join('') + '</w:r>'; }
  function wP(runs, o) { o = o || {}; return '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + (o.pb ? '<w:pageBreakBefore/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '" w:line="240" w:lineRule="auto"/>' + (o.ind || o.first ? '<w:ind' + (o.ind ? ' w:left="' + o.ind + '"' : '') + (o.first ? ' w:firstLine="' + o.first + '"' : '') + '/>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>' + runs + '</w:p>'; }
  var imgN = 0;
  function wImg(rid, cx, cy) { imgN++; return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + imgN + '" name="img' + imgN + '"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + imgN + '" name="img' + imgN + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'; }
  function d2b(u) { var s = atob(u.split(',')[1]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  async function makeDocx(c) {
    var B = build(c), out = [], media = [], W = 9638, EMU = 6120000, pb = false; imgN = 0;
    function addImg(src) { var id = 'rIdM' + (media.length + 1), png = /^data:image\/png/.test(src); media.push({ id: id, name: 'm' + (media.length + 1) + (png ? '.png' : '.jpg'), data: d2b(src) }); return id; }
    function jc(v) { return { c: 'center', r: 'right', j: 'thaiDistribute' }[v] || ''; }
    function para(t, o) { var r = o.b0 && t.indexOf(o.b0) === 0 ? wRun(o.b0, { b: 1, sz: (o.sz || 16) * 2 }) + wRun(t.slice(o.b0.length), { b: o.b, sz: (o.sz || 16) * 2 }) : wRun(t, { b: o.b, sz: (o.sz || 16) * 2 }); return wP(r, { jc: jc(o.jc), ind: o.ind ? o.ind * 425 : 0, first: o.first ? 1134 : 0, before: (o.sp || 0) * 15, keep: o.keep, pb: o.pb }); }
    function cell(v, w) {
      var o = typeof v === 'string' ? { t: v } : (v || { t: '' }), inner;
      if (o.img) { var rid = addImg(o.img), cx = Math.round(w / W * EMU * 0.92); inner = wP(wImg(rid, cx, Math.round(cx * (o.ar || 0.25))), { jc: 'center' }); }
      else inner = wP(wRun(o.t || '', { b: o.b, sz: 28 }), { jc: jc(o.jc) });
      return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.span ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' + inner + '</w:tc>';
    }
    for (var i = 0; i < B.length; i++) {
      var b = B[i], o2 = Object.assign({}, b, { pb: pb }); if (b.k !== 'pb') pb = false;
      if (b.k === 'pb') { pb = true; continue; }
      if (b.k === 'memo') { var g = addImg(await toDataUrl('assets/garuda-emblem.png')); out.push(wP(wImg(g, 540000, 590000) + wRun('\t\t\tบันทึกข้อความ', { b: 1, sz: 58 }), { pb: o2.pb })); continue; }
      if (b.k === 'p') { out.push(para(b.t, o2)); continue; }
      if (b.k === 'sign') { out.push(wP(wRun((b.lead || '') + ' ..........................................'), { jc: 'center', before: 240, ind: 3400, pb: o2.pb }) + wP(wRun('( ' + (b.name || '..........................................') + ' )'), { jc: 'center', ind: 3400 }) + wP(wRun(b.role || ''), { jc: 'center', ind: 3400 })); continue; }
      if (b.k === 'img') { var r1 = addImg(b.src), cx1 = Math.round(EMU * b.w); out.push(wP(wImg(r1, cx1, Math.round(cx1 * b.ar)), { jc: 'center', pb: o2.pb })); continue; }
      if (b.k === 'imgs') { var runs = []; for (var j = 0; j < b.list.length; j++) { var im = await imgSize(b.list[j]), cx2 = Math.round(EMU * 0.47); runs.push(wP(wImg(addImg(b.list[j]), cx2, Math.round(cx2 * im.h / im.w)), { jc: 'center', after: 120, pb: o2.pb && j === 0 })); } out.push(runs.join('')); continue; }
      if (b.k === 'tbl') {
        var ws = b.w.map(function (f) { return Math.round(W * f); });
        if (o2.pb) out.push(wP('', { pb: true }));
        out.push('<w:tbl><w:tblPr><w:tblW w:w="' + W + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (k) { return '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>'; }).join('') + '</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + ws.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' +
          b.rows.map(function (r, ri) { var ci = 0; return '<w:tr>' + (ri < (b.hd || 0) ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>') + r.map(function (v) { var sp = (v && v.span) || 1, w = ws.slice(ci, ci + sp).reduce(function (a, z) { return a + z; }, 0); ci += sp; return cell(v, w); }).join('') + '</w:tr>'; }).join('') + '</w:tbl>');
        out.push(wP('', {}));
      }
    }
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>' + out.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1417" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:eastAsia="TH Sarabun New" w:cs="TH Sarabun New"/><w:sz w:val="32"/><w:szCs w:val="32"/><w:lang w:val="th-TH" w:bidi="th-TH"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
    var enc = new TextEncoder();
    var files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + media.map(function (m) { return '<Relationship Id="' + m.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + m.name + '"/>'; }).join('') + '</Relationships>'],
      ['word/document.xml', doc], ['word/styles.xml', styles]
    ].map(function (z) { return { name: z[0], data: enc.encode(z[1]) }; });
    media.forEach(function (m) { files.push({ name: 'word/media/' + m.name, data: m.data }); });
    return new Blob([_zipStore(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function imgSize(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok({ w: i.naturalWidth || 4, h: i.naturalHeight || 3 }); }; i.onerror = function () { ok({ w: 4, h: 3 }); }; i.src = src; }); }
  async function toDataUrl(u) { var b = await (await fetch(u)).blob(); return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.readAsDataURL(b); }); }

  // ---------- แผนภูมิแบบประเมิน (canvas → PNG) ----------
  var BAR = ['#16a34a', '#65a30d', '#ca8a04', '#ea580c', '#dc2626'];
  function barImg(mean) {
    var cv = document.createElement('canvas'); cv.width = 400; cv.height = 88; var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 88); g.fillStyle = '#e5e7eb'; g.fillRect(6, 26, 388, 36);
    g.fillStyle = mean >= 4.51 ? BAR[0] : mean >= 3.51 ? BAR[1] : mean >= 2.51 ? BAR[2] : mean >= 1.51 ? BAR[3] : BAR[4]; g.fillRect(6, 26, 388 * Math.max(0, Math.min(5, mean)) / 5, 36);
    return cv.toDataURL('image/png');
  }
  function chartImg(S) {
    var n = S.per.length, cv = document.createElement('canvas'), w = 1400, hh = 700; cv.width = w; cv.height = hh; var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); var L = 90, T = 60, Bm = 110, ph = hh - T - Bm, bw = (w - L - 40) / n;
    g.font = '700 30px "Sarabun", "Noto Sans Thai", sans-serif'; g.fillStyle = '#0f172a'; g.textAlign = 'center'; g.fillText('ค่าเฉลี่ยความพึงพอใจรายข้อ (เต็ม 5)', w / 2, 38);
    g.strokeStyle = '#cbd5e1'; g.lineWidth = 2; g.font = '24px "Sarabun", sans-serif'; g.textAlign = 'right'; g.fillStyle = '#475569';
    for (var v = 0; v <= 5; v++) { var y = T + ph - ph * v / 5; g.beginPath(); g.moveTo(L, y); g.lineTo(w - 30, y); g.stroke(); g.fillText(String(v), L - 12, y + 8); }
    S.per.forEach(function (q, i) {
      var bh = ph * q.mean / 5, x0 = L + i * bw + bw * 0.18, ww = bw * 0.64; g.fillStyle = '#2563eb'; g.fillRect(x0, T + ph - bh, ww, bh);
      g.fillStyle = '#0f172a'; g.textAlign = 'center'; g.font = '700 26px "Sarabun", sans-serif'; g.fillText(q.mean.toFixed(2), x0 + ww / 2, T + ph - bh - 10);
      g.font = '26px "Sarabun", sans-serif'; g.fillText('ข้อ ' + (i + 1), x0 + ww / 2, T + ph + 36);
    });
    return cv.toDataURL('image/png');
  }
  async function make(c, fmt, ctl) {
    try { await document.fonts.load('400 20px "Sarabun"'); await document.fonts.load('700 20px "Sarabun"'); } catch (e) { /* ข้าม */ }
    var S = c.survey;
    if (S && S.n) { c.bars = S.per.map(function (q) { return barImg(q.mean); }).concat([barImg(S.mean)]); c.chart = chartImg(S); }
    return fmt === 'docx' ? makeDocx(c) : makePdf(c, ctl);
  }
  window.EvReport = { make: make, build: build, PROBS: PROBS, thD: thD };
})();
