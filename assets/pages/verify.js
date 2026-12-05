/* 2.45.0: ตรวจสอบเกียรติบัตรจาก QR (verify.html?t=<รหัสสุ่มต่อใบ> · ไม่ต้องล็อกอิน)
 * แสดงข้อมูลจริงจากระบบ + ไฟล์เกียรติบัตรฉบับในระบบให้เทียบ · ใบที่ยกเลิกแล้วขึ้น "ยกเลิกแล้ว" · ไม่แสดงเลขประจำตัวนักเรียน */
(function () {
  if (typeof mountFooter === 'function') mountFooter({ compact: true });
  var root = document.getElementById('vfRoot'), t = new URLSearchParams(location.search).get('t') || '';
  var TM = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  function esc(s) { return escapeHtml(s == null ? '' : String(s)); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function thD(s) { var p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + ' ' + TM[+p[1] - 1] + ' ' + (+p[0] + 543) : ''; }
  function bad(msg) { root.innerHTML = '<div class="vf-card"><div class="vf-top bad">' + ic('fa-circle-xmark') + '<b>ไม่พบเกียรติบัตรนี้</b><small>' + esc(msg || 'รหัสไม่ตรงกับในระบบ · อาจไม่ได้ออกโดยโรงเรียน') + '</small></div></div><p class="vf-help">สแกน QR บนเกียรติบัตรอีกครั้ง หรือสอบถามโรงเรียนผู้ออกเกียรติบัตร</p>'; }
  (async function () {
    if (t.length < 10) return bad('ลิงก์ไม่ถูกต้อง');
    var r; try { r = await apiCall('publicCertVerify', { t: t }); } catch (e) { return bad(e.message); }
    if (!r.ok) return bad();
    var it = r.item, res = [it.place, it.award].filter(Boolean).join(' ');
    var rows = [['ผู้ได้รับ', it.name], it.cls ? ['ชั้น', it.cls] : null, it.role ? ['บทบาท', it.role] : null, res ? ['ผล / รางวัล', res + (it.awardLevel ? ' (' + it.awardLevel + ')' : '')] : null, it.competition ? ['รายการ', it.competition] : null,
      ['กิจกรรม', it.activity], it.agency && it.scope === 'external' ? ['หน่วยงาน', it.agency] : null, ['เลขที่', it.certNo || '—'], ['วันที่', thD(it.certDate)]].filter(Boolean);
    var f = it.file, prev = f && !r.cancelled ? (/^image\//.test(f.mimeType) ? '<img src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(f.fileId) + '&sz=w1200" alt="ภาพเกียรติบัตร" referrerpolicy="no-referrer">' : '<iframe src="' + esc(f.previewUrl) + '" title="เกียรติบัตร" loading="lazy"></iframe>') : '';
    document.title = 'ตรวจสอบเกียรติบัตร — ' + it.name;
    root.innerHTML = '<div class="vf-card"><div class="vf-top ' + (r.cancelled ? 'cx' : 'ok') + '">' + ic(r.cancelled ? 'fa-ban' : 'fa-circle-check') + '<b>' + (r.cancelled ? 'เกียรติบัตรนี้ถูกยกเลิกแล้ว' : 'เกียรติบัตรนี้ถูกต้อง') + '</b><small>ออกโดย' + esc(r.school || 'โรงเรียน') + ' · ตรวจสอบเมื่อ ' + esc(new Date(r.checkedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })) + '</small></div>' +
      '<div class="vf-rows">' + rows.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>' +
      (prev ? '<div class="vf-file"><div class="pj-mut" style="margin-bottom:6px">ภาพเกียรติบัตรในระบบ (เทียบกับฉบับที่ถืออยู่)</div>' + prev + '</div>' : '') + '</div>' +
      '<p class="vf-help">' + ic('fa-shield-halved') + ' ข้อมูลจากระบบของโรงเรียนโดยตรง · หากข้อมูลไม่ตรงกับเกียรติบัตรที่ถืออยู่ โปรดติดต่อโรงเรียน</p>';
  })();
})();
