/* 2.54.12: แถบจำนวนนักเรียนบนหน้าแรก (ครู / ผู้บริหาร) — เฉพาะสถานะปกติ ปีปัจจุบัน · เครื่องจำไว้ 1 ชั่วโมง (ลดจำนวนครั้งที่เรียก Worker) */
(function () {
  var el = document.getElementById('stuStrip'), KEY = 'bnkah_stucnt'; if (!el) return;
  function f(n) { return Number(n || 0).toLocaleString('en-US'); }
  function ic(n) { return '<i class="fa-solid ' + n + '" aria-hidden="true"></i>'; }
  function draw(r) {
    if (!r || !r.total) return;
    el.innerHTML = '<span class="ss-ic">' + ic('fa-users') + '</span><span class="ss-t">นักเรียน <b>' + f(r.total) + '</b> คน</span>' +
      '<span class="ss-m" title="ชาย">' + ic('fa-mars') + ' <span class="ss-w">ชาย </span><b>' + f(r.m) + '</b></span><span class="ss-f" title="หญิง">' + ic('fa-venus') + ' <span class="ss-w">หญิง </span><b>' + f(r.f) + '</b></span>' +
      (r.u ? '<span class="ss-w">ไม่ระบุ <b>' + f(r.u) + '</b></span>' : '') + '<span class="ss-r">' + ic('fa-door-open') + ' <b>' + f(r.rooms) + '</b> ห้อง</span><span class="ss-go"><span class="ss-w">ดูรายห้อง </span>' + ic('fa-chevron-right') + '</span>';
    el.setAttribute('aria-label', 'นักเรียน ' + f(r.total) + ' คน ชาย ' + f(r.m) + ' หญิง ' + f(r.f) + ' ' + f(r.rooms) + ' ห้อง ดูรายห้อง'); el.hidden = false;
  }
  var c = null; try { c = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { c = null; }
  if (c && c.d && Date.now() - c.t < 3600000 && c.t <= Date.now()) { draw(c.d); return; }
  apiCall('stuCount', {}).then(function (r) { if (!r) return; draw(r); try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: r })); } catch (e) { /* ข้าม */ } }).catch(function () { /* โหลดไม่ได้ / ปิดฟีเจอร์ = ไม่แสดงแถบ */ });
})();
