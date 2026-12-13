/* 2.48.4: ส่งออกตารางเรียน / ตารางสอน — เต็มหน้า A4 หรือการ์ดขนาดบัตรเครดิต (10 ใบต่อหน้า A4) · PDF หรือรูปภาพ PNG
   สร้างไฟล์ในเครื่องผู้ใช้ทั้งหมด (html2canvas + jsPDF) · ไม่ใช้โควต้า Worker
   TTX.open(model) — model = { term, year, school, effDate, kind, rooms:[item], teachers:[item], colors, canColor, saveColors(fn) }
   item = { id, name, short, title2, sub, cells:[{ d, p, len, code, name, who, whoShort, group, act }], sum:[{ code, name, who, n }], tot } */
(function () {
  'use strict';
  var PX = 96 / 25.4; // px ต่อ มม. (96 dpi)
  var PAGE_W = 1123, PAGE_H = 794; // A4 แนวนอน
  var CARD_W = Math.round(85.6 * PX), CARD_H = Math.round(54 * PX); // 324 × 204
  var DAYN = ['', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'], DAYS = ['', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.'];
  var DAYC = ['', '#ca8a04', '#db2777', '#16a34a', '#ea580c', '#0284c7'];
  var TIMES = { 1: '08.30–09.20', 2: '09.20–10.10', 3: '10.20–11.10', 4: '11.10–12.00', 5: '13.00–13.50', 6: '13.50–14.40', 7: '14.40–15.30', 8: '15.30–16.20' };
  var GROUPS = [['ภาษาไทย', /ไทย/], ['คณิตศาสตร์', /คณิต/], ['วิทยาศาสตร์และเทคโนโลยี', /วิทย|เทคโน|คอมพิว/], ['สังคมศึกษา ศาสนา และวัฒนธรรม', /สังคม|ศาสนา/], ['สุขศึกษาและพลศึกษา', /สุขศึกษา|พลศึกษา|พละ/], ['ศิลปะ', /ศิลป|ดนตรี|นาฏ/], ['การงานอาชีพ', /การงาน|อาชีพ/], ['ภาษาต่างประเทศ', /ต่างประเทศ|อังกฤษ|จีน|ญี่ปุ่น|เกาหลี|ฝรั่งเศส/], ['อื่น ๆ', /.*/]];
  var PRESETS = {
    pastel: { n: 'พาสเทล', c: ['#fce7f3', '#fee2e2', '#dcfce7', '#fef3c7', '#e0e7ff', '#f3e8ff', '#ccfbf1', '#dbeafe', '#f1f5f9'] },
    vivid: { n: 'สดใส', c: ['#f9a8d4', '#fca5a5', '#86efac', '#fcd34d', '#a5b4fc', '#d8b4fe', '#5eead4', '#93c5fd', '#cbd5e1'] },
    mono: { n: 'โทนเดียว', c: ['#eff6ff', '#dbeafe', '#bfdbfe', '#e0f2fe', '#c7d2fe', '#e0e7ff', '#cffafe', '#bae6fd', '#f1f5f9'] },
    none: { n: 'ไม่มีพื้นสี', c: ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'] }
  };
  var WMC = [['#dc2626', 'แดง'], ['#2563eb', 'น้ำเงิน'], ['#16a34a', 'เขียว'], ['#7c3aed', 'ม่วง'], ['#475569', 'เทา']];
  var LOGO = 'assets/tt-logo.png';
  var PREF_KEY = 'bnkah_ttx';
  // กันสไตล์ตารางของเว็บ (เส้นขอบ / พื้นหลัง / ขนาดตัวอักษรของ th, td) ไม่ให้ปนเข้าไฟล์ส่งออก — ค่าที่เขียนไว้ในแต่ละช่องยังชนะ
  function ensureCss() {
    if (document.getElementById('ttxReset')) return; var st = document.createElement('style'); st.id = 'ttxReset';
    st.textContent = '.ttx-x.ttx-x table,.ttx-x.ttx-x tr,.ttx-x.ttx-x th,.ttx-x.ttx-x td{border:0;background:none;padding:0;margin:0;font-size:inherit;line-height:1.3;color:inherit;box-shadow:none;text-transform:none;letter-spacing:0;min-width:0;height:auto;vertical-align:middle;font-weight:inherit}.ttx-x.ttx-x img{max-width:none}';
    document.head.appendChild(st);
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cutS(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function rgba(hex, a) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '') || [0, '0', '0', '0']; return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')'; }
  function lum(hex) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''); if (!m) return 1; var f = function (x) { x = parseInt(x, 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[1]) + 0.7152 * f(m[2]) + 0.0722 * f(m[3]); }
  function thDate(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); if (!m) return ''; return parseInt(m[3]) + ' ' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][+m[2] - 1] + ' ' + (+m[1] + 543); }
  function groupIx(g) { g = String(g || ''); for (var i = 0; i < GROUPS.length - 1; i++) if (GROUPS[i][1].test(g)) return i; return GROUPS.length - 1; }
  function loadPref() { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function savePref(o) { try { localStorage.setItem(PREF_KEY, JSON.stringify(o)); } catch (e) { /* ข้าม */ } }

  // ลายทางคาบกิจกรรม (html2canvas ไม่รองรับ repeating-linear-gradient → ใช้รูปเล็ก ๆ ปูพื้นแทน)
  var STRIPE = {};
  function stripe(bw) {
    var k = bw ? 'bw' : 'c'; if (STRIPE[k]) return STRIPE[k];
    var c = document.createElement('canvas'); c.width = c.height = 12; var x = c.getContext('2d');
    x.fillStyle = bw ? '#ffffff' : '#f1f5f9'; x.fillRect(0, 0, 12, 12);
    x.strokeStyle = bw ? '#d4d4d4' : '#e2e8f0'; x.lineWidth = 3;
    for (var i = -12; i <= 24; i += 8) { x.beginPath(); x.moveTo(i, 12); x.lineTo(i + 12, 0); x.stroke(); }
    STRIPE[k] = c.toDataURL('image/png'); return STRIPE[k];
  }

  // ---------- วาด 1 หน้า / 1 การ์ด (HTML ขนาดจริงเป็น px · html2canvas แปลงเป็นรูป) ----------
  function colorOf(o, g) { var p = PRESETS[o.preset] || PRESETS.pastel, ix = groupIx(g), nm = GROUPS[ix][0]; return (o.groups && o.groups[nm]) || p.c[ix]; }
  // 2.48.6: ไม่ตัดชื่อ — เลือกขนาดตัวอักษรให้พอดีช่อง (ไม่เกิน maxL บรรทัด) · กว้างของตัวอักษรไทยโดยประมาณ 0.56 เท่าของขนาด
  function tlen(t) { return String(t || '').replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length; } // นับเฉพาะตัวที่กินที่ (ไม่นับสระบน/ล่าง วรรณยุกต์)
  function fitFs(text, w, sizes, maxL) { var n = tlen(text), W = Math.max(10, w), i; for (i = 0; i < sizes.length; i++) if (n * sizes[i] * 0.6 <= W) return sizes[i]; for (i = 0; i < sizes.length; i++) if (Math.ceil(n * sizes[i] * 0.6 / W) <= maxL) return sizes[i]; return sizes[sizes.length - 1]; } // พอดี 1 บรรทัดก่อน ไม่ได้ค่อยยอม 2 บรรทัด
  // คาบกิจกรรม 2 บรรทัด เช่น พัฒนา/ผู้เรียน · คุณธรรม/จริยธรรม · เพื่อ/สังคม · ต้าน/ทุจริต
  var ACT2 = [[/^พัฒนาผู้เรียน/, 'พัฒนา', 'ผู้เรียน'], [/^คุณธรรมจริยธรรม/, 'คุณธรรม', 'จริยธรรม'], [/^คุณธรรม\s*จริยธรรม/, 'คุณธรรม', 'จริยธรรม'], [/^เพื่อสังคม/, 'เพื่อ', 'สังคม'], [/^ต้านทุจริต/, 'ต้าน', 'ทุจริต'], [/^ลูกเสือ/, 'ลูกเสือ', 'เนตรนารี'], [/^แนะแนว/, 'แนะแนว', '']];
  function actLines(name) {
    var x = String(name || '').replace(/^กิจกรรม\s*/, '').trim() || String(name || '');
    for (var i = 0; i < ACT2.length; i++) if (ACT2[i][0].test(x)) return ACT2[i][2] ? [ACT2[i][1], ACT2[i][2]] : [ACT2[i][1]];
    if (x.length <= 7) return [x];
    var sp = x.indexOf(' '); if (sp > 0) return [x.slice(0, sp), x.slice(sp + 1)];
    var h = Math.ceil(x.length / 2); return [x.slice(0, h), x.slice(h)];
  }
  function covered(cells, d, p) { for (var i = 0; i < cells.length; i++) { var x = cells[i]; if (x.d === d && p > x.p && p < x.p + x.len) return true; } return false; }
  function cellAt(cells, d, p) { for (var i = 0; i < cells.length; i++) { var x = cells[i]; if (x.d === d && x.p === p) return x; } return null; }

  function watermark(o, big) {
    if (o.wm === 'n' || !o.eff) return '';
    var c = o.bw ? '#000000' : o.wmc, t = thDate(o.eff).split(' ');
    if (o.wm === 'a') {
      var fs = big ? 46 : 17;
      return '<div style="position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;pointer-events:none"><div style="transform:rotate(-16deg);font-size:' + fs + 'px;font-weight:700;color:' + rgba(c, o.bw ? 0.16 : 0.2) + ';border:' + (big ? 5 : 2) + 'px solid ' + rgba(c, o.bw ? 0.16 : 0.2) + ';border-radius:' + (fs * 0.35) + 'px;padding:' + (fs * 0.12) + 'px ' + (fs * 0.55) + 'px;white-space:nowrap">เริ่มใช้ ' + esc(thDate(o.eff)) + '</div></div>';
    }
    var sz = big ? 150 : 58, col = rgba(c, o.bw ? 0.55 : 0.75), ring = rgba(c, o.bw ? 0.35 : 0.5);
    return '<div style="position:absolute;right:' + (big ? 26 : 8) + 'px;bottom:' + (big ? 22 : 6) + 'px;width:' + sz + 'px;height:' + sz + 'px;transform:rotate(-12deg);pointer-events:none">' +
      '<div style="position:absolute;inset:0;border:' + (big ? 3 : 1.5) + 'px solid ' + col + ';border-radius:50%"></div>' +
      '<div style="position:absolute;inset:' + (sz * 0.07) + 'px;border:' + (big ? 1.5 : 0.8) + 'px solid ' + ring + ';border-radius:50%"></div>' +
      '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:' + col + ';line-height:1.15;text-align:center;font-weight:700">' +
      '<div style="font-size:' + (sz * 0.13) + 'px">เริ่มใช้</div><div style="font-size:' + (sz * 0.2) + 'px">' + esc(t[0] + ' ' + (t[1] || '')) + '</div><div style="font-size:' + (sz * 0.14) + 'px">' + esc(t[2] || '') + '</div></div></div>';
  }

  function gridHtml(it, o, small) {
    var bw = o.bw, cells = it.cells, H = small ? 25 : rowH(it), gap = small ? 1.5 : 3, CW = small ? 29 : 113; // ความกว้างโดยประมาณของ 1 คาบ (px)
    var h = '<table style="border-collapse:separate;border-spacing:' + gap + 'px;width:100%;table-layout:fixed"><colgroup><col style="width:' + (small ? 22 : 82) + 'px">';
    for (var p = 1; p <= 8; p++) { h += '<col>'; if (p === 4) h += '<col style="width:' + (small ? 8 : 36) + 'px">'; }
    h += '</colgroup><tr><th></th>';
    for (p = 1; p <= 8; p++) {
      h += '<th style="padding:' + (small ? '1px 0' : '5px 0') + ';text-align:center;border-radius:' + (small ? 3 : 7) + 'px;' + (bw ? 'border-bottom:' + (small ? 1 : 1.5) + 'px solid #000;color:#000' : 'background:#1e3a8a;color:#fff') + '"><div style="font-size:' + (small ? 8 : 15) + 'px;font-weight:700;line-height:1.1">' + p + '</div>' + (small ? '' : '<div style="font-size:10.5px;' + (bw ? 'color:#222' : 'color:#c7d2fe') + '">' + TIMES[p] + '</div>') + '</th>';
      if (p === 4) h += '<th></th>';
    }
    h += '</tr>';
    for (var d = 1; d <= 5; d++) {
      h += '<tr><th style="font-size:' + (small ? 8 : 15) + 'px;font-weight:700;text-align:center;border-radius:' + (small ? 3 : 7) + 'px;' + (bw ? 'color:#000;border-right:' + (small ? 1 : 1.5) + 'px solid #000' : 'color:#fff;background:' + DAYC[d]) + '">' + (small ? DAYS[d] : DAYN[d]) + '</th>';
      for (p = 1; p <= 8; p++) {
        if (!covered(cells, d, p)) {
          var x = cellAt(cells, d, p), cs = x ? x.len : 1, base = 'height:' + H + 'px;border-radius:' + (small ? 4 : 8) + 'px;text-align:center;vertical-align:middle;overflow:hidden;padding:' + (small ? '0 1px' : '2px 4px') + ';';
          if (!x) h += '<td style="' + base + (bw ? 'border:1px dashed #bdbdbd' : 'background:#ffffff;border:1px solid #eef2f7') + '"></td>';
          else if (x.hr) { // 2.48.8: คาบโฮมรูมของครูที่ปรึกษา
            h += '<td style="' + base + (bw ? 'border:' + (small ? 1.3 : 2) + 'px solid #000;background:#fff;color:#000' : 'border:1px solid #6ee7b7;background:#d1fae5;color:#065f46') + ';line-height:1.15"><div style="font-size:' + (small ? 7 : 13) + 'px;font-weight:700">โฮมรูม</div><div style="font-size:' + (small ? 6.5 : 12) + 'px;font-weight:700">' + esc(small ? x.whoShort : x.who) + '</div></td>';
          }
          else if (x.act) { var al = actLines(x.name); h += '<td colspan="' + cs + '" style="' + base + 'background:url(' + stripe(bw) + ');' + (bw ? 'border:1px solid #888;color:#000' : 'color:#475569') + ';font-size:' + (small ? fitFs(al[0], CW * cs, [6.5, 6, 5.5], 1) : 12) + 'px;line-height:1.2;font-weight:600;word-break:break-word">' + (small ? al.map(esc).join('<br>') : 'กิจกรรม<br>' + al.map(esc).join(al.length > 1 && cs > 1 ? '' : '<br>')) + '</td>'; }
          else {
            var bg = bw ? '#ffffff' : colorOf(o.colors, x.group), dark = !bw && lum(bg) < 0.4, fg = dark ? '#ffffff' : (bw ? '#000000' : '#0f172a'), fg2 = dark ? 'rgba(255,255,255,.85)' : (bw ? '#222' : '#475569');
            var bd = bw ? 'border:' + (small ? 1 : 1.3) + 'px solid #000;' : (o.colors.preset === 'none' && !(o.colors.groups || {})[GROUPS[groupIx(x.group)][0]] ? 'border:1px solid #94a3b8;' : '');
            var ww = CW * cs, wb = 'word-break:break-word;overflow-wrap:anywhere';
            if (small) { var cf = fitFs(x.code || x.name, ww, [7.5, 7, 6.5], 1), wf = fitFs(x.whoShort, ww, [6.5, 6, 5.5, 5], 2); h += '<td colspan="' + cs + '" style="' + base + bd + 'background:' + bg + ';color:' + fg + ';line-height:1.12"><div style="font-size:' + cf + 'px;font-weight:700">' + esc(x.code || x.name) + '</div><div style="font-size:' + wf + 'px;color:' + fg2 + ';' + wb + '">' + esc(x.whoShort) + '</div></td>'; }
            else { var nf = fitFs(x.name, ww - 8, [11, 10, 9.5, 9], 2), whf = fitFs(x.who, ww - 8, [12.5, 11.5, 10.5, 10], 2), lh = (nf < 10 || whf < 11) ? 1.18 : 1.25; h += '<td colspan="' + cs + '" style="' + base + bd + 'background:' + bg + ';color:' + fg + ';line-height:' + lh + '"><div style="font-size:14px;font-weight:700">' + esc(x.code || '') + '</div><div style="font-size:' + nf + 'px;color:' + fg2 + ';' + wb + '">' + esc(x.name) + '</div><div style="font-size:' + whf + 'px;font-weight:700;margin-top:1px;' + wb + '">' + esc(x.who) + (cs > 1 ? ' <span style="font-weight:400;font-size:10px">(' + cs + ' คาบ)</span>' : '') + '</div></td>'; }
          }
        }
        if (p === 4 && d === 1) h += '<td rowspan="5" style="text-align:center;vertical-align:middle;border-radius:' + (small ? 3 : 8) + 'px;' + (bw ? 'border-left:1px solid #999;border-right:1px solid #999;color:#000' : 'background:#fef3c7;color:#92400e') + ';font-size:' + (small ? 5.5 : 10) + 'px;line-height:1.35;font-weight:600">' + (small ? 'พัก' : 'พัก<br>กลาง<br>วัน<br><br><span style="font-size:8.5px;font-weight:400">12.00<br>–<br>13.00</span>') + '</td>';
      }
      h += '</tr>';
    }
    return h + '</table>';
  }

  function sumCols(it) { var n = (it.sum || []).length; return n > 18 ? 3 : n > 6 ? 2 : 1; }
  function rowH(it) { var n = (it.sum || []).length, per = Math.ceil(n / sumCols(it)); return Math.max(62, Math.min(86, 86 - Math.ceil(Math.max(0, (per + 1) * 21 - 165) / 5))); } // ตารางสรุปยาว = ลดความสูงแถวตารางลงให้พอดีหน้า
  function sumHtml(it, o, kind) {
    var rows = it.sum || []; if (!rows.length) return '';
    var nc = sumCols(it), per = Math.ceil(rows.length / nc), bw = o.bw;
    var tb = function (L) {
      return '<table style="border-collapse:collapse;width:100%;font-size:' + (nc > 2 ? 10 : 10.5) + 'px;line-height:1.3"><tr>' + ['รหัสวิชา', 'ชื่อวิชา', kind === 'room' ? 'ครูผู้สอน' : 'ห้อง', 'คาบ'].map(function (t, i) { return '<th style="white-space:nowrap;font-size:' + (nc > 2 ? 10 : 10.5) + 'px;text-align:' + (i === 3 ? 'right' : 'left') + ';font-weight:700;padding:3px 6px;color:' + (bw ? '#000' : '#475569') + ';border-bottom:1px solid ' + (bw ? '#000' : '#cbd5e1') + '">' + t + '</th>'; }).join('') + '</tr>' +
        L.map(function (r) { return '<tr><td style="white-space:nowrap;padding:2px 6px;font-weight:700;border-bottom:.5px solid ' + (bw ? '#999' : '#e2e8f0') + '">' + esc(r.code || '-') + '</td><td style="padding:2px 6px;border-bottom:.5px solid ' + (bw ? '#999' : '#e2e8f0') + '">' + esc(r.name) + '</td><td style="padding:2px 6px;border-bottom:.5px solid ' + (bw ? '#999' : '#e2e8f0') + '">' + esc(r.who) + '</td><td style="padding:2px 6px;text-align:right;border-bottom:.5px solid ' + (bw ? '#999' : '#e2e8f0') + '">' + r.n + '</td></tr>'; }).join('') + '</table>';
    };
    var parts = []; for (var i = 0; i < nc; i++) parts.push('<div style="flex:1;min-width:0">' + tb(rows.slice(i * per, i * per + per)) + '</div>');
    return '<div style="display:flex;gap:16px;align-items:flex-start;padding:4px 30px 0 28px;width:' + (nc === 1 ? 600 : nc === 2 ? 860 : 900) + 'px">' + parts.join('') + '</div>';
  }

  function pageHtml(it, o, m, kind) {
    var bw = o.bw, title = (kind === 'room' ? 'ตารางเรียน' : 'ตารางสอน') + ' · ภาคเรียนที่ ' + m.term + ' ปีการศึกษา ' + m.year;
    return '<div class="ttx-pg ttx-x" style="position:relative;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;overflow:hidden;background:' + (bw ? '#fff' : '#f8fafc') + ';color:#0f172a;font-family:' + o.font + ';box-sizing:border-box">' +
      '<div style="display:flex;align-items:center;gap:16px;padding:16px 28px 12px;background:#fff;border-bottom:' + (bw ? '2px solid #000' : '4px solid #1e3a8a') + '">' +
      '<img src="' + LOGO + '" style="height:78px;width:auto;' + (bw ? 'filter:grayscale(1) contrast(1.15)' : '') + '">' +
      '<div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700;color:' + (bw ? '#000' : '#1e3a8a') + '">' + esc(title) + '</div>' +
      '<div style="font-size:29px;font-weight:700;line-height:1.3">' + esc(it.title2 || it.name) + '</div>' +
      (it.sub ? '<div style="font-size:13px;color:' + (bw ? '#222' : '#475569') + '">' + esc(it.sub) + '</div>' : '') + '</div>' +
      '<div style="text-align:right;flex:none"><div style="font-size:15px;font-weight:700">' + esc(m.school) + '</div>' + (it.tot ? '<div style="display:inline-block;margin-top:6px;font-size:13px;font-weight:700;padding:4px 14px;border-radius:99px;' + (bw ? 'border:1.5px solid #000' : 'background:#eef2ff;color:#3730a3') + '">' + esc(it.tot) + '</div>' : '') + '</div></div>' +
      '<div style="padding:10px 22px 6px">' + gridHtml(it, o, false) + '</div>' + sumHtml(it, o, kind) + watermark(o, true) + '</div>';
  }

  function cardHtml(it, o, m, kind) {
    var bw = o.bw;
    return '<div class="ttx-cd ttx-x" style="position:relative;width:' + CARD_W + 'px;height:' + CARD_H + 'px;overflow:hidden;box-sizing:border-box;border-radius:12px;background:' + (bw ? '#fff' : '#eef2ff') + ';color:#0f172a;font-family:' + o.font + ';' + (bw ? 'border:1px solid #000' : '') + '">' +
      '<div style="display:flex;align-items:center;gap:6px;padding:6px 9px 3px"><img src="' + LOGO + '" style="height:26px;width:auto;' + (bw ? 'filter:grayscale(1) contrast(1.15)' : '') + '">' +
      '<div style="flex:1;min-width:0;line-height:1.2"><div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden">' + esc(it.short || it.name) + '</div><div style="font-size:7.5px;color:' + (bw ? '#222' : '#64748b') + '">' + (kind === 'room' ? 'ตารางเรียน' : 'ตารางสอน') + ' ' + esc(m.term + '/' + m.year) + ' · ' + esc(m.school) + '</div></div></div>' +
      '<div style="margin:0 5px;background:#fff;border-radius:8px;padding:1px;' + (bw ? 'border:.8px solid #000' : '') + '">' + gridHtml(it, o, true) + '</div>' + watermark(o, false) + '</div>';
  }

  // แผ่น A4 แนวตั้ง 2 × 5 ใบ + เส้นตัดจาง ๆ ยาวสุดขอบกระดาษ
  var SHEET_W = 794, SHEET_H = 1123;
  function sheetHtml(cards) {
    var cw = CARD_W, ch = CARD_H, mx = Math.round((SHEET_W - 2 * cw) / 2), my = Math.round((SHEET_H - 5 * ch) / 2), h = '<div class="ttx-sh ttx-x" style="position:relative;width:' + SHEET_W + 'px;height:' + SHEET_H + 'px;background:#fff;overflow:hidden">';
    var line = function (css) { return '<div style="position:absolute;' + css + '"></div>'; };
    for (var i = 0; i <= 2; i++) h += line('left:' + (mx + i * cw) + 'px;top:0;width:0;height:' + SHEET_H + 'px;border-left:1px dashed #c8c8c8');
    for (var j = 0; j <= 5; j++) h += line('top:' + (my + j * ch) + 'px;left:0;height:0;width:' + SHEET_W + 'px;border-top:1px dashed #c8c8c8');
    cards.forEach(function (c, n) { h += '<div style="position:absolute;left:' + (mx + (n % 2) * cw) + 'px;top:' + (my + Math.floor(n / 2) * ch) + 'px;width:' + cw + 'px;height:' + ch + 'px;padding:3px;box-sizing:border-box"><div style="transform:scale(' + ((cw - 6) / cw) + ');transform-origin:0 0">' + c + '</div></div>'; });
    return h + '</div>';
  }

  // ---------- ZIP (เก็บไฟล์แบบไม่บีบอัด) สำหรับรูปหลายไฟล์ ----------
  var CRC = null;
  function crc32(u8) { if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) x = CRC[(x ^ u8[i]) & 0xFF] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function makeZip(files) {
    var enc = new TextEncoder(), parts = [], cen = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      var lh = new Uint8Array([].concat([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0)));
      parts.push(lh, nm, f.data);
      cen.push(new Uint8Array([].concat([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(sz), u32(sz), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += lh.length + nm.length + sz;
    });
    var cl = cen.reduce(function (a, b) { return a + b.length; }, 0);
    var end = new Uint8Array([].concat([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(cl), u32(off), u16(0)));
    return new Blob(parts.concat(cen, [end]), { type: 'application/zip' });
  }
  function dl(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'ตาราง'; }

  // ---------- แปลง HTML → canvas ----------
  var HOST = null;
  function host() { if (!HOST) { HOST = document.createElement('div'); HOST.style.cssText = 'position:fixed;left:-20000px;top:0;z-index:-1;pointer-events:none'; document.body.appendChild(HOST); } return HOST; }
  async function shot(html, scale) {
    ensureCss(); var h = host(); h.innerHTML = html; var el = h.firstElementChild;
    var imgs = Array.prototype.slice.call(el.querySelectorAll('img'));
    await Promise.all(imgs.map(function (im) { return im.complete ? 0 : new Promise(function (r) { im.onload = im.onerror = r; }); }));
    var cv = await window.html2canvas(el, { scale: scale, backgroundColor: '#ffffff', logging: false, useCORS: true });
    h.innerHTML = ''; return cv;
  }
  function cvBytes(cv) { return new Promise(function (res) { cv.toBlob(function (b) { b.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); }); }, 'image/png'); }); }

  async function runExport(m, o, kind, items, prog) {
    await loadScriptOnce('assets/html2canvas.min.js');
    if (o.fmt === 'pdf') await loadScriptOnce('assets/jspdf.umd.min.js');
    if (document.fonts) { try { await Promise.all(['400', '600', '700'].map(function (w) { return document.fonts.load(w + " 16px 'Sarabun'", 'กขค 0123'); })); await document.fonts.ready; } catch (e) { /* ข้าม */ } }
    var base = (kind === 'room' ? 'ตารางเรียน' : 'ตารางสอน') + ' ' + m.term + '-' + m.year;
    if (o.size === 'page') {
      if (o.fmt === 'pdf') {
        var pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
        for (var i = 0; i < items.length; i++) { prog(i + 1, items.length); var cv = await shot(pageHtml(items[i], o, m, kind), 2); if (i) pdf.addPage('a4', 'landscape'); pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210); }
        pdf.save(safeName(base + (items.length === 1 ? ' ' + items[0].name : '')) + '.pdf'); return;
      }
      var files = [];
      for (var j = 0; j < items.length; j++) { prog(j + 1, items.length); var c2 = await shot(pageHtml(items[j], o, m, kind), 2); files.push({ name: safeName(items[j].name) + '.png', data: await cvBytes(c2) }); }
      if (files.length === 1) dl(new Blob([files[0].data], { type: 'image/png' }), safeName(base + ' ' + items[0].name) + '.png'); else dl(makeZip(files), safeName(base) + '.zip');
      return;
    }
    // การ์ด: PDF = แผ่น A4 แนวตั้ง 10 ใบ/หน้า พร้อมเส้นตัด · รูปภาพ = การ์ดละ 1 ไฟล์
    if (o.fmt === 'pdf') {
      var pdf2 = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true }), pages = Math.ceil(items.length / 10);
      for (var s = 0; s < pages; s++) { prog(s + 1, pages); var grp = items.slice(s * 10, s * 10 + 10).map(function (it) { return cardHtml(it, o, m, kind); }); var c3 = await shot(sheetHtml(grp), 2.5); if (s) pdf2.addPage('a4', 'portrait'); pdf2.addImage(c3.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 210, 297); }
      pdf2.save(safeName(base + ' การ์ด') + '.pdf'); return;
    }
    var f2 = [];
    for (var k = 0; k < items.length; k++) { prog(k + 1, items.length); var c4 = await shot(cardHtml(items[k], o, m, kind), 4); f2.push({ name: safeName(items[k].name) + '.png', data: await cvBytes(c4) }); }
    if (f2.length === 1) dl(new Blob([f2[0].data], { type: 'image/png' }), safeName(base + ' การ์ด ' + items[0].name) + '.png'); else dl(makeZip(f2), safeName(base + ' การ์ด') + '.zip');
  }

  // ---------- หน้าต่างส่งออก ----------
  function open(m) {
    ensureCss(); var pf = loadPref();
    var o = { kind: m.kind || pf.kind || 'room', size: pf.size || 'page', bw: !!pf.bw, wm: pf.wm || 'b', wmc: pf.wmc || '#dc2626', fmt: pf.fmt || 'pdf', eff: m.effDate || '', colors: JSON.parse(JSON.stringify(m.colors || { preset: 'pastel', groups: {} })), font: "'Sarabun', 'Noto Sans Thai', sans-serif" }; // 2.48.6: ฟอนต์ไทยแบบมีหัว อ่านง่ายตอนตัวเล็ก (ท ไม่ดูเป็น n)
    if (!o.colors.groups) o.colors.groups = {};
    var sel = { room: {}, teacher: {} }; (m.rooms || []).forEach(function (x) { sel.room[x.id] = 1; }); (m.teachers || []).forEach(function (x) { sel.teacher[x.id] = 1; });
    var q = '', saveT = 0, busy = false;
    var list = function () { return o.kind === 'room' ? (m.rooms || []) : (m.teachers || []); };
    var chosen = function () { var S = sel[o.kind]; return list().filter(function (x) { return S[x.id]; }); };

    var bk = document.createElement('div'); bk.className = 'modal-backdrop'; bk.id = 'ttxModal';
    bk.innerHTML = '<div class="modal-box modal-box-wide ttx-box"><button type="button" class="modal-close-x" data-x aria-label="ปิด">✕</button><h3><i class="fa-solid fa-file-export"></i> ส่งออกตาราง</h3><div class="ttx-body"><div class="ttx-opts"></div><div class="ttx-prev"><div class="ttx-pnav"><button type="button" class="ttx-pb" data-pv="-1" aria-label="ก่อนหน้า"><i class="fa-solid fa-chevron-left"></i></button><select class="sb-in ttx-psel" aria-label="เลือกรายการที่จะดูตัวอย่าง"></select><button type="button" class="ttx-pb" data-pv="1" aria-label="ถัดไป"><i class="fa-solid fa-chevron-right"></i></button></div><div class="ttx-pv"></div><p class="ttx-pvn"></p></div></div>' +
      '<div class="modal-actions"><span class="ttx-msg"></span><button type="button" class="btn btn-ghost btn-close" data-x>ยกเลิก</button><button type="button" class="btn btn-success" data-go><i class="fa-solid fa-download"></i> ส่งออก</button></div></div>';
    document.body.appendChild(bk); showModalEl(bk);
    var OP = bk.querySelector('.ttx-opts'), PV = bk.querySelector('.ttx-pv'), PN = bk.querySelector('.ttx-pvn'), MSG = bk.querySelector('.ttx-msg');

    function seg(key, opts) { return '<div class="ttx-seg">' + opts.map(function (x) { return '<button type="button" data-k="' + key + '" data-v="' + x[0] + '" class="' + (String(o[key]) === String(x[0]) ? 'on' : '') + '">' + (x[2] ? '<i class="fa-solid ' + x[2] + '"></i> ' : '') + x[1] + '</button>'; }).join('') + '</div>'; }
    function pickHtml() {
      var L = list(), S = sel[o.kind], n = chosen().length, h = '';
      if (o.kind === 'room') {
        var gr = {}; L.forEach(function (x) { var g = (/^m(\d)/.exec(x.id) || [0, '?'])[1]; (gr[g] = gr[g] || []).push(x); });
        h = Object.keys(gr).sort().map(function (g) { var all = gr[g].every(function (x) { return S[x.id]; }); return '<div class="ttx-gr"><label class="ttx-gl"><input type="checkbox" data-grade="' + g + '"' + (all ? ' checked' : '') + '> ม.' + g + '</label><div class="ttx-chips">' + gr[g].map(function (x) { return '<label class="ttx-chip' + (S[x.id] ? ' on' : '') + '"><input type="checkbox" data-id="' + esc(x.id) + '"' + (S[x.id] ? ' checked' : '') + '>' + esc(x.name.replace(/^ม\./, '')) + '</label>'; }).join('') + '</div></div>'; }).join('');
      } else {
        var Lq = L.filter(function (x) { return !q || x.name.indexOf(q) !== -1; });
        h = '<input type="search" class="sb-in ttx-q" placeholder="ค้นหาชื่อครู" value="' + esc(q) + '"><div class="ttx-tl">' + Lq.map(function (x) { return '<label class="ttx-tr"><input type="checkbox" data-id="' + esc(x.id) + '"' + (S[x.id] ? ' checked' : '') + '> ' + esc(x.name) + '</label>'; }).join('') + (Lq.length ? '' : '<p class="cb-mut">ไม่พบ</p>') + '</div>';
      }
      return '<div class="ttx-ph"><b>' + (o.kind === 'room' ? 'ห้อง' : 'ครู') + ' ' + n + '/' + L.length + '</b><button type="button" class="btn btn-ghost btn-sm" data-all="1">เลือกทั้งหมด</button><button type="button" class="btn btn-ghost btn-sm" data-all="0">ล้าง</button></div><div class="ttx-pick">' + h + '</div>';
    }
    function colorHtml() {
      var p = PRESETS[o.colors.preset] || PRESETS.pastel;
      return '<div class="ttx-gc">' + GROUPS.map(function (g, i) { var v = o.colors.groups[g[0]] || p.c[i]; return '<label class="ttx-gci" title="' + esc(g[0]) + '"><input type="color" data-g="' + esc(g[0]) + '" value="' + v + '"' + (m.canColor ? '' : ' disabled') + '><span>' + esc(g[0].split(' ')[0].replace('และเทคโนโลยี', '').replace('และพลศึกษา', '')) + '</span></label>'; }).join('') + '</div>' +
        '<p class="ttx-note">' + (m.canColor ? 'เป็นสีของโรงเรียน — บันทึกให้อัตโนมัติ ใครส่งออกก็ได้สีเดียวกัน' + (Object.keys(o.colors.groups).length ? ' · <a href="#" data-reset>คืนค่าสีของชุด</a>' : '') : 'สีของโรงเรียน (เปลี่ยนได้เฉพาะผู้ดูแลการจัดตาราง)') + ' · โหมดขาวดำไม่ใช้สีเหล่านี้</p>';
    }
    function paintOpts() {
      var presetSeg = '<div class="ttx-seg">' + Object.keys(PRESETS).map(function (k) { return '<button type="button" data-k="preset" data-v="' + k + '" class="' + (o.colors.preset === k ? 'on' : '') + '"' + (m.canColor ? '' : ' disabled') + '>' + PRESETS[k].n + '</button>'; }).join('') + '</div>';
      OP.innerHTML = '<div class="ttx-row"><span class="ttx-lb">ตาราง</span>' + seg('kind', [['room', 'ตารางเรียน', 'fa-door-open'], ['teacher', 'ตารางสอน', 'fa-chalkboard-user']]) + '</div>' +
        pickHtml() + (o.kind === 'teacher' && m.noAdv && m.noAdv.length ? '<p class="ttx-note ttx-warn" style="padding-left:0;margin-top:-4px"><i class="fa-solid fa-circle-info"></i> ' + m.noAdv.length + ' ห้องยังไม่มีครูที่ปรึกษาในเว็บเช็คชื่อ (' + esc(m.noAdv.slice(0, 8).join(', ') + (m.noAdv.length > 8 ? ' …' : '')) + ') — ตารางสอนจะไม่มีคาบโฮมรูมของห้องเหล่านี้</p>' : '') +
        '<div class="ttx-row"><span class="ttx-lb">ขนาด</span>' + seg('size', [['page', 'เต็มหน้า A4'], ['card', 'การ์ด (10 ใบ/หน้า)']]) + '</div>' +
        '<div class="ttx-row"><span class="ttx-lb">พิมพ์</span>' + seg('bw', [[false, 'สี'], [true, 'ขาวดำ']]) + '</div>' +
        '<div class="ttx-row"><span class="ttx-lb">ลายน้ำ</span>' + seg('wm', [['b', 'ตราวงกลม'], ['a', 'ตรายางเอียง'], ['n', 'ไม่ใส่']]) + '</div>' +
        (o.wm !== 'n' ? '<div class="ttx-row ttx-sub"><span class="ttx-lb">เริ่มใช้</span><input type="date" class="sb-in ttx-eff" value="' + esc(o.eff) + '">' + (o.bw ? '<span class="ttx-note">ขาวดำ = ลายน้ำสีเทาดำ</span>' : '<span class="ttx-sws">' + WMC.map(function (c) { return '<button type="button" class="ttx-sw' + (o.wmc === c[0] ? ' on' : '') + '" data-wmc="' + c[0] + '" style="background:' + c[0] + '" aria-label="' + c[1] + '"></button>'; }).join('') + '</span>') + '</div>' + (o.eff ? '' : '<p class="ttx-note ttx-warn">ยังไม่ได้เลือกวันที่เริ่มใช้ — จะไม่มีลายน้ำ</p>') : '') +
        (o.bw ? '' : '<div class="ttx-row"><span class="ttx-lb">สีวิชา</span>' + presetSeg + '</div>' + colorHtml()) +
        '<div class="ttx-row"><span class="ttx-lb">ไฟล์</span>' + seg('fmt', [['pdf', 'PDF', 'fa-file-pdf'], ['png', 'รูปภาพ PNG', 'fa-image']]) + '</div>' +
        '<p class="ttx-note">' + (o.size === 'card' ? (o.fmt === 'pdf' ? 'การ์ดเรียง 10 ใบต่อหน้า A4 แนวตั้ง พร้อมเส้นตัด · <b>ตอนพิมพ์ตั้งขนาด 100% (ไม่ใช่ "พอดีหน้า")</b> การ์ดจะได้ขนาดบัตรเครดิตพอดี' : 'รูปภาพการ์ดละ 1 ไฟล์ (เลือกหลายรายการ = ไฟล์ zip)') : (o.fmt === 'pdf' ? 'PDF รวมทุกรายการในไฟล์เดียว 1 หน้า/รายการ' : 'รูปภาพหน้าละ 1 ไฟล์ (เลือกหลายรายการ = ไฟล์ zip)')) + '</p>';
    }
    var pvId = '';
    function paintPrev() {
      var c = chosen(), L0 = c.length ? c : list(), ix = Math.max(0, L0.findIndex(function (x) { return x.id === pvId; })), it = L0[ix];
      var SEL = bk.querySelector('.ttx-psel'), NAV = bk.querySelector('.ttx-pnav');
      if (!it) { PV.innerHTML = '<p class="cb-mut">ไม่มีข้อมูล</p>'; PN.textContent = ''; NAV.hidden = true; return; }
      pvId = it.id; NAV.hidden = L0.length < 2;
      SEL.innerHTML = L0.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === pvId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      bk.querySelector('[data-pv="-1"]').disabled = ix <= 0; bk.querySelector('[data-pv="1"]').disabled = ix >= L0.length - 1;
      var html = o.size === 'page' ? pageHtml(it, o, m, o.kind) : cardHtml(it, o, m, o.kind), w = o.size === 'page' ? PAGE_W : CARD_W, hh = o.size === 'page' ? PAGE_H : CARD_H;
      var box = PV.clientWidth || 520, sc = Math.min(1, (box - 4) / w) * (o.size === 'page' ? 1 : 1.25); if (o.size === 'card') sc = Math.min(sc, (box - 4) / w);
      PV.innerHTML = '<div class="ttx-sc" style="width:' + Math.round(w * sc) + 'px;height:' + Math.round(hh * sc) + 'px"><div style="transform:scale(' + sc + ');transform-origin:0 0;width:' + w + 'px">' + html + '</div></div>';
      PN.textContent = 'ตัวอย่าง ' + (ix + 1) + ' / ' + L0.length + (c.length ? ' (ที่เลือกส่งออก)' : '') + ' · ใช้ ‹ › หรือเลือกชื่อเพื่อดูรายการอื่น';
    }
    function paint() { paintOpts(); paintPrev(); }
    function remember() { savePref({ kind: o.kind, size: o.size, bw: o.bw, wm: o.wm, wmc: o.wmc, fmt: o.fmt }); }
    function saveColors() { if (!m.canColor || !m.saveColors) return; clearTimeout(saveT); saveT = setTimeout(function () { m.saveColors(JSON.parse(JSON.stringify(o.colors))); }, 900); }

    bk.addEventListener('click', async function (e) {
      var t = e.target;
      if (t.closest('[data-x]')) { if (busy) return; hideModalEl(bk); setTimeout(function () { bk.remove(); }, 300); return; }
      var b = t.closest('[data-k]');
      if (b && !b.disabled) { var k = b.getAttribute('data-k'), v = b.getAttribute('data-v'); if (k === 'preset') { o.colors.preset = v; saveColors(); } else o[k] = k === 'bw' ? v === 'true' : v; if (k !== 'preset') remember(); paint(); return; }
      if ((b = t.closest('[data-pv]')) && !b.disabled) { var c0 = chosen(), L1 = c0.length ? c0 : list(), i0 = L1.findIndex(function (x) { return x.id === pvId; }); var nx = L1[i0 + (+b.getAttribute('data-pv'))]; if (nx) { pvId = nx.id; paintPrev(); } return; }
      if ((b = t.closest('[data-wmc]'))) { o.wmc = b.getAttribute('data-wmc'); remember(); paint(); return; }
      if ((b = t.closest('[data-all]'))) { var on = b.getAttribute('data-all') === '1'; list().forEach(function (x) { if (on) sel[o.kind][x.id] = 1; else delete sel[o.kind][x.id]; }); paint(); return; }
      if (t.closest('[data-reset]')) { e.preventDefault(); o.colors.groups = {}; saveColors(); paint(); return; }
      if (t.closest('[data-go]')) {
        if (busy) return; var items = chosen(); if (!items.length) { MSG.textContent = 'เลือกอย่างน้อย 1 รายการ'; return; }
        busy = true; var gb = t.closest('[data-go]'); gb.disabled = true; MSG.textContent = 'กำลังเตรียม...';
        try { await runExport(m, o, o.kind, items, function (i, n) { MSG.textContent = 'กำลังสร้าง ' + i + '/' + n; }); MSG.textContent = 'ส่งออกแล้ว'; }
        catch (err) { MSG.textContent = 'ส่งออกไม่สำเร็จ: ' + (err && err.message || err); }
        busy = false; gb.disabled = false; return;
      }
    });
    bk.addEventListener('change', function (e) {
      var t = e.target;
      if (t.matches('[data-id]')) { if (t.checked) sel[o.kind][t.getAttribute('data-id')] = 1; else delete sel[o.kind][t.getAttribute('data-id')]; paint(); return; }
      if (t.matches('[data-grade]')) { var g = t.getAttribute('data-grade'); list().forEach(function (x) { if ((/^m(\d)/.exec(x.id) || [])[1] === g) { if (t.checked) sel.room[x.id] = 1; else delete sel.room[x.id]; } }); paint(); return; }
      if (t.matches('.ttx-psel')) { pvId = t.value; paintPrev(); return; }
      if (t.matches('.ttx-eff')) { o.eff = t.value; paint(); return; }
      if (t.matches('[data-g]')) { o.colors.groups[t.getAttribute('data-g')] = t.value; saveColors(); paint(); return; }
    });
    bk.addEventListener('input', function (e) {
      var t = e.target;
      if (t.matches('.ttx-q')) { q = t.value.trim(); var pos = t.selectionStart; paintOpts(); var nq = OP.querySelector('.ttx-q'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (er) { /* ข้าม */ } } }
    });
    paint(); setTimeout(paintPrev, 60);
  }

  window.TTX = { open: open, _page: pageHtml, _card: cardHtml, _sheet: sheetHtml };
})();
