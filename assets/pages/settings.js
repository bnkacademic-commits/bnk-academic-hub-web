/* ย้ายมาจากสคริปต์ในหน้า settings.html — 2.34.3 (ให้เบราว์เซอร์แคชได้ · รองรับ CSP) */
    // 1.97: หัวข้อสำเร็จรูป (FIELD_PRESETS) ย้ายไป api.js — ใช้ร่วมกันทุกหน้า
    // ตายตัวเหมือนกันทั้งสองฝั่งโดยเจตนา (ไม่ได้ดึงผ่าน API) เพื่อความง่าย เนื่องจากรอบนี้มีงานจำนวนมากอยู่แล้ว
    // รูปแบบการ์ดพรีวิวของ "ประเภทงาน" — ตั้งแต่เวอร์ชันถัดจาก V11.3 กำหนดที่ประเภทงานครั้งเดียว มีผลกับทุกครูอัตโนมัติ
    // (คัดลอกมาจาก DISPLAY_TEMPLATES ฝั่ง Worker — worker/src/handlers/admin.js — ตายตัวเหมือนกันทั้งสองฝั่งโดยเจตนา)
    // ตั้งแต่ V12.0: เพิ่ม 'bookInline' (เล่มหนังสือแสดงไฟล์ในตัวการ์ด ไม่ต้องกดเปิดป๊อปอัป) และ 'compact' (รายการย่อ เหมาะกับ
    // ประเภทงานที่มีผลงานจำนวนมากต่อครู) รวมเป็น 7 รูปแบบ (นับมาตรฐานด้วย) — 'frame' ขยายกรอบรูปให้ใหญ่ขึ้นแล้ว (ดู style.css)
    // 1.71: เหลือ 3 รูปแบบ (ไฟล์ใหญ่/ปานกลาง/เล็ก) — ค่าเดิมในฐานข้อมูลแปลงอัตโนมัติด้วย normalizeTemplate (api.js)
    var TEMPLATE_OPTIONS = [
      { key: 'bookInline', label: 'ไฟล์ใหญ่ — เล่มหนังสือขนาด A4 แสดงไฟล์ในกล่อง' },
      { key: 'frame', label: 'ไฟล์ปานกลาง — กรอบทองแบบเกียรติบัตร (2 ชิ้นต่อแถว)' },
      { key: '', label: 'ไฟล์เล็ก — รายการพร้อมปุ่มพรีวิว' }
    ];
    function renderTemplateOptions(selectEl, selectedKey) {
      selectedKey = normalizeTemplate(selectedKey);
      selectEl.innerHTML = TEMPLATE_OPTIONS.map(function (o) {
        return '<option value="' + o.key + '"' + (o.key === selectedKey ? ' selected' : '') + '>' + o.label + '</option>';
      }).join('');
    }
    // รายชื่อฝ่าย (ตั้งแต่ 1.26.081026) — ใช้ร่วมกันทั้งช่อง "ฝ่ายที่ดูแล" ของประเภทงาน และช่อง "แผนก/ฝ่าย" ตอนสร้าง/แก้ไขบัญชีเจ้าหน้าที่
    // currentDepartments มาจากการ์ด "ฝ่ายของเจ้าหน้าที่" ในแท็บ "ทั่วไป" (โหลดคู่กับ loadCategories ในแท็บเดียวกันเสมอ)
    function renderDepartmentOptions(selectEl, selectedDept, emptyLabel) {
      var opts = '<option value="">' + (emptyLabel || 'ทุกกลุ่มบริหารงาน (ไม่ระบุ)') + '</option>';
      (currentDepartments || []).forEach(function (d) {
        opts += '<option value="' + escapeHtml(d) + '"' + (d === selectedDept ? ' selected' : '') + '>' + escapeHtml(groupLabel(d)) + '</option>';
      });
      selectEl.innerHTML = opts;
    }
    // 1.97: ข้อมูลที่ต้องกรอก — กด "เพิ่มรายการ" แล้วตั้งชื่อหัวข้อ/ชนิดช่องเอง (เดิมเลือกได้แค่ 4 ช่องสำเร็จรูป ซึ่งยังกดเพิ่มได้จากแถว "เพิ่มแบบสำเร็จรูป")
    var CFE_MAX = 30, cfeBoxes = {}; // 1.98: 10 → 30 (แบบสำรวจ)
    function cfeNewId() { return 'f' + Math.random().toString(36).slice(2, 8); }
    function renderFieldCheckboxes(containerId, namePrefix, defs) {
      var box = document.getElementById(containerId);
      cfeBoxes[namePrefix] = box;
      box.__defs = (defs || []).map(function (d) { return Object.assign({}, d, { options: (d.options || []).slice() }); });
      if (!box.__cfeBound) { box.__cfeBound = true; cfeBind(box); }
      cfeRender(box);
    }
    function cfeRowHtml(d, i, n) {
      var types = Object.keys(FIELD_TYPE_LABEL).map(function (t) { return '<option value="' + t + '"' + (t === d.type ? ' selected' : '') + '>' + FIELD_TYPE_LABEL[t] + '</option>'; }).join('');
      var chk = function (k, t) { return '<label><input type="checkbox" data-cfe="' + k + '"' + (d[k] ? ' checked' : '') + ' /> ' + t + '</label>'; };
      var extra = '';
      if (d.type === 'numlist') extra = '<div class="cfe-sub">ชื่อช่องรายละเอียด <input type="text" data-cfe="detailLabel" maxlength="40" style="width:150px" value="' + escapeHtml(d.detailLabel || '') + '" placeholder="เช่น ชื่อวิชา" /> สูงสุด <input type="number" data-cfe="max" min="1" max="30" style="width:70px" value="' + escapeHtml(d.max || 10) + '" /> รายการ</div>';
      if (FIELD_HAS_OPTIONS[d.type]) extra = '<div class="cfe-sub" style="display:block">ตัวเลือก (บรรทัดละ 1 ตัวเลือก)<textarea data-cfe="options" rows="3" placeholder="ม.1&#10;ม.2&#10;ม.3">' + escapeHtml((d.options || []).join('\n')) + '</textarea></div>';
      return '<div class="cfe-row" data-cfe-i="' + i + '"><div class="cfe-top">' +
        '<button type="button" class="cfe-ib" data-cfe-mv="-1" title="เลื่อนขึ้น" aria-label="เลื่อนขึ้น"' + (i === 0 ? ' disabled' : '') + '><i class="fa-solid fa-arrow-up"></i></button>' +
        '<button type="button" class="cfe-ib" data-cfe-mv="1" title="เลื่อนลง" aria-label="เลื่อนลง"' + (i === n - 1 ? ' disabled' : '') + '><i class="fa-solid fa-arrow-down"></i></button>' +
        '<input type="text" data-cfe="label" maxlength="80" placeholder="ชื่อหัวข้อ เช่น วิชา" value="' + escapeHtml(d.label || '') + '" aria-label="ชื่อหัวข้อ" />' +
        '<select data-cfe="type" aria-label="ชนิดช่อง">' + types + '</select>' +
        '<button type="button" class="cfe-ib del" data-cfe-del title="ลบหัวข้อนี้" aria-label="ลบหัวข้อนี้"><i class="fa-solid fa-trash"></i></button></div>' + extra +
        '<div class="cfe-sub">คำอธิบายใต้ช่อง <input type="text" data-cfe="hint" maxlength="120" style="flex:1;min-width:160px" value="' + escapeHtml(d.hint || '') + '" placeholder="(ไม่บังคับ)" /></div>' +
        '<div class="cfe-sub">' + chk('required', 'บังคับกรอก') + chk('excel', 'แสดงใน Excel') + chk('pub', 'แสดงในหน้าผลงานครู') + '</div></div>';
    }
    function cfeRender(box) {
      var defs = box.__defs, n = defs.length;
      var pre = FIELD_PRESETS.map(function (p) { var has = defs.some(function (d) { return d.id === p.id; }); return '<button type="button" data-cfe-pre="' + p.id + '"' + (has || n >= CFE_MAX ? ' disabled' : '') + '>+ ' + escapeHtml(p.label) + '</button>'; }).join('');
      box.innerHTML = '<div class="cfe-list">' + (n ? defs.map(function (d, i) { return cfeRowHtml(d, i, n); }).join('') : '<div class="hint" style="margin:0">ยังไม่มีหัวข้อ — ครูส่งงานได้โดยไม่ต้องกรอกอะไรเพิ่ม</div>') + '</div>' +
        '<button type="button" class="cfe-add" data-cfe-add' + (n >= CFE_MAX ? ' disabled' : '') + '><i class="fa-solid fa-plus"></i> เพิ่มรายการ' + (n >= CFE_MAX ? ' (ครบ ' + CFE_MAX + ' หัวข้อแล้ว)' : '') + '</button>' +
        '<div class="cfe-pre">เพิ่มแบบสำเร็จรูป: ' + pre + '</div>';
    }
    function cfeSync(box) {
      box.querySelectorAll('[data-cfe-i]').forEach(function (row) {
        var d = box.__defs[Number(row.getAttribute('data-cfe-i'))]; if (!d) return;
        row.querySelectorAll('[data-cfe]').forEach(function (el) {
          var k = el.getAttribute('data-cfe');
          if (el.type === 'checkbox') d[k] = el.checked;
          else if (k === 'options') d.options = el.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
          else if (k === 'max') d.max = Number(el.value) || 10;
          else d[k] = el.value;
        });
      });
    }
    function cfeBind(box) {
      box.addEventListener('change', function (e) { if (e.target.getAttribute('data-cfe') === 'type') { cfeSync(box); var d = box.__defs[Number(e.target.closest('[data-cfe-i]').getAttribute('data-cfe-i'))]; if (d.type === 'numlist' && !d.detailLabel) d.detailLabel = 'รายละเอียด'; if (d.type === 'numlist' && !d.max) d.max = 10; cfeRender(box); } });
      box.addEventListener('click', function (e) {
        var t;
        if ((t = e.target.closest('[data-cfe-add]'))) { cfeSync(box); box.__defs.push({ id: cfeNewId(), label: '', type: 'text', required: true, excel: true, pub: false, hint: '' }); cfeRender(box); var ins = box.querySelectorAll('[data-cfe="label"]'); if (ins.length) ins[ins.length - 1].focus(); return; }
        if ((t = e.target.closest('[data-cfe-pre]'))) { cfeSync(box); var p = FIELD_PRESETS.filter(function (x) { return x.id === t.getAttribute('data-cfe-pre'); })[0]; box.__defs.push({ id: p.id, label: p.label, type: p.type, required: true, excel: true, pub: false, hint: p.hint }); cfeRender(box); return; }
        var row = e.target.closest('[data-cfe-i]'); if (!row) return; var i = Number(row.getAttribute('data-cfe-i'));
        if ((t = e.target.closest('[data-cfe-del]'))) { cfeSync(box); box.__defs.splice(i, 1); cfeRender(box); return; }
        if ((t = e.target.closest('[data-cfe-mv]'))) { cfeSync(box); var j = i + Number(t.getAttribute('data-cfe-mv')); if (j < 0 || j >= box.__defs.length) return; var x = box.__defs[i]; box.__defs[i] = box.__defs[j]; box.__defs[j] = x; cfeRender(box); }
      });
    }
    // คืนรายการหัวข้อ (ตัดหัวข้อที่ยังไม่ตั้งชื่อทิ้ง) · โยนข้อผิดพลาดถ้าตั้งไม่ครบ
    function readCheckedFields(namePrefix) {
      var box = cfeBoxes[namePrefix]; if (!box) return [];
      cfeSync(box);
      return box.__defs.filter(function (d) { return String(d.label || '').trim(); }).map(function (d) {
        var o = { id: d.id, label: d.label.trim(), type: d.type, required: !!d.required, excel: !!d.excel, pub: !!d.pub, hint: String(d.hint || '').trim() };
        if (d.type === 'numlist') { o.detailLabel = String(d.detailLabel || '').trim() || 'รายละเอียด'; o.max = Math.min(30, Math.max(1, Math.trunc(Number(d.max) || 10))); }
        if (FIELD_HAS_OPTIONS[d.type]) { o.options = d.options || []; if (!o.options.length) throw new Error('หัวข้อ "' + o.label + '" ต้องมีตัวเลือกอย่างน้อย 1 ตัว'); }
        return o;
      });
    }

    // ---------- 2.02.4: จัดการผู้ดูแล (ชุมนุม / คลังรูปภาพ / การแจ้งลา-ไปราชการ) — งานนิเทศใช้ส่วน supPerm ด้านล่าง ----------
    var MG = { people: [], nm: {}, dep: {}, data: { club: [], gallery: [], leave: [], care: [], guide: [], sp: [], att: [], reqtime: [], stu: [], tt: [], sub: [] }, dirty: {} };
    var MG_TWO = { sp: 1, club: 1, leave: 1, care: 1, guide: 1, reqtime: 1, stu: 1, plan: 1, ev: 1 }; // มี จัดการ / ดูผล · คลังรูปภาพ = เป็นผู้ดูแลหรือไม่
    async function loadMgrAll() {
      try {
        var d = await apiCall('managersGet', {});
        MG.people = d.people || []; MG.nm = {}; MG.dep = {}; MG.people.forEach(function (u) { MG.nm[u.id] = u.name; MG.dep[u.id] = u.department ? groupLabel(u.department) : ''; });
        MG.data.club = (d.club || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; });
        MG.data.leave = (d.leave || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; });
        MG.data.gallery = (d.gallery || []).map(function (id) { return { id: id, manage: true, view: true }; });
        MG.data.care = (d.care || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.03.0
        MG.data.guide = (d.guide || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.09.0
        MG.data.sp = (d.sp || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.50.1: ห้องเรียนพิเศษ
        MG.data.att = (d.att || []).map(function (id) { return { id: id, manage: true, view: true }; }); // 2.11.1
        MG.data.reqtime = (d.reqtime || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.17.0
        MG.data.tt = (d.tt || []).map(function (id) { return { id: id, manage: true, view: true }; }); // 2.38.8
        MG.data.sub = (d.sub || []).map(function (id) { return { id: id, manage: true, view: true }; }); // 2.38.9
        MG.data.stu = (d.stu || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.38.0
        MG.data.plan = (d.plan || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.41.0: โครงการและงบประมาณ
        MG.data.ev = (d.ev || []).map(function (m) { return { id: m.id, manage: !!m.manage, view: !!m.view || !!m.manage }; }); // 2.43.0: กิจกรรมโรงเรียน
        var lvSw = document.getElementById('lvOnSwitch'); if (lvSw) { lvSw.checked = !!d.leaveOn; lvOnPaint(); } // 2.16.0
        var rtSel = document.getElementById('rtModeSel'); if (rtSel) { rtSel.value = d.rtMode || (d.rtOn ? 'approve' : 'off'); rtSel.dataset.cur = rtSel.value; rtModePaint(); } // 2.18.0 · 2.34.0 โหมด
        MG.dirty = {}; ['club', 'gallery', 'leave', 'care', 'guide', 'sp', 'att', 'reqtime', 'stu', 'tt', 'sub', 'plan', 'ev'].forEach(renderMgr);
      } catch (e) { document.querySelectorAll('.mg-card .mg-wrap').forEach(function (w) { w.innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; }); }
    }
    function renderMgr(k) {
      var card = document.querySelector('.mg-card[data-mgk="' + k + '"]'); if (!card) return;
      setTimeout(function () { mgSum(k); mgFilter(); }, 0);
      var list = MG.data[k], two = !!MG_TWO[k];
      var ck = function (i, f, v, dis) { return '<input type="checkbox" class="sup-ck" data-mg-i="' + i + '" data-mg-f="' + f + '"' + (v ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-label="' + (f === 'manage' ? 'จัดการ' : 'ดูผล') + '" />'; };
      var rows = list.map(function (m, i) {
        return '<tr><td><b>' + escapeHtml(MG.nm[m.id] || 'ไม่พบชื่อ (บัญชีถูกปิด)') + '</b><small>' + escapeHtml(MG.dep[m.id] || '') + '</small></td>' + (two ? '<td>' + ck(i, 'manage', m.manage) + '</td><td>' + ck(i, 'view', m.view || m.manage, m.manage) + '</td>' : '') +
          '<td><button type="button" class="modal-close-x sup-del" data-mg-del="' + i + '" aria-label="เอาออก">✕</button></td></tr>';
      }).join('');
      var have = {}; list.forEach(function (m) { have[m.id] = 1; });
      card.querySelector('.mg-wrap').innerHTML = (list.length ? '<div class="sup-ptbl-wrap"><table class="sup-ptbl"><thead><tr><th>ชื่อ</th>' + (two ? '<th>จัดการ</th><th>ดูผล</th>' : '') + '<th>เอาออก</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="hint">ยังไม่มีรายชื่อ — ผู้ดูแลระบบสูงสุดดูแลคนเดียว</p>') +
        '<div class="mg-add"><select data-mg-add aria-label="เพิ่มผู้ดูแล"><option value="">+ เพิ่มคนจากรายชื่อในระบบ</option>' + MG.people.filter(function (u) { return !have[u.id]; }).map(function (u) { return '<option value="' + escapeHtml(u.id) + '">' + escapeHtml(u.name) + (u.department ? ' · ' + escapeHtml(groupLabel(u.department)) : '') + '</option>'; }).join('') + '</select>' +
        (MG.dirty[k] ? '<span class="mg-dirty"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ยังไม่ได้บันทึก</span>' : '') + '</div>';
    }
    // 2.40.2: แต่ละระบบย่อเป็นแถวเดียว (ชื่อระบบ · จำนวน · รายชื่อย่อ) กดค่อยขยายแก้ · ค้นหาชื่อครูดูว่าดูแลอะไรบ้าง
    var MG_OPEN = '';
    (function accInit() {
      var tab = document.getElementById('tab-managers'); if (!tab || tab.querySelector('.mg-search')) return;
      var hint = tab.querySelector(':scope > p.hint');
      var sb = document.createElement('div'); sb.className = 'mg-search';
      sb.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="mgQ" placeholder="ค้นหาชื่อครู — ดูว่าดูแลระบบอะไรบ้าง" aria-label="ค้นหาชื่อครู" /><span class="mg-qn" id="mgQn"></span>';
      if (hint) hint.after(sb); else tab.prepend(sb);
      Array.prototype.forEach.call(tab.querySelectorAll(':scope > .card'), function (card, i) {
        var tt = card.querySelector('.section-title'); if (!tt) return;
        card.classList.add('mg-acc'); if (!card.hasAttribute('data-mgk')) card.setAttribute('data-acc', 'sup');
        var bd = document.createElement('div'); bd.className = 'mg-body';
        while (tt.nextSibling) bd.appendChild(tt.nextSibling);
        card.appendChild(bd);
        var hd = document.createElement('button'); hd.type = 'button'; hd.className = 'mg-hd'; hd.setAttribute('aria-expanded', 'false');
        var ico = tt.querySelector('i'); hd.innerHTML = '<span class="mg-ic">' + (ico ? ico.outerHTML : '') + '</span><b>' + escapeHtml((tt.textContent || '').replace(/\s*\(.*$/, '').trim()) + '</b><span class="mg-sum"></span><i class="fa-solid fa-chevron-down mg-chev" aria-hidden="true"></i>';
        tt.replaceWith(hd);
      });
      tab.addEventListener('click', function (e) {
        var hd = e.target.closest('.mg-hd'); if (!hd) return;
        var card = hd.closest('.mg-acc'), k = card.getAttribute('data-mgk') || 'sup', open = !card.classList.contains('open');
        Array.prototype.forEach.call(tab.querySelectorAll('.mg-acc.open'), function (c) { c.classList.remove('open'); c.querySelector('.mg-hd').setAttribute('aria-expanded', 'false'); });
        if (open) { card.classList.add('open'); hd.setAttribute('aria-expanded', 'true'); MG_OPEN = k; } else MG_OPEN = '';
      });
      document.getElementById('mgQ').addEventListener('input', mgFilter);
      var ss = tab.querySelector('[data-acc="sup"] .mg-sum'); if (ss) ss.innerHTML = '<span class="mg-nm">กำหนดสิทธิ์รายคน (จัดการ / ดูผล)</span>';
    })();
    function mgSum(k) {
      var card = document.querySelector('.mg-card[data-mgk="' + k + '"]'); if (!card) return; var el = card.querySelector('.mg-sum'); if (!el) return;
      var L = MG.data[k] || [], two = !!MG_TWO[k], nm = L.map(function (m) { return MG.nm[m.id] || '?'; });
      var nM = L.filter(function (m) { return m.manage; }).length, nV = L.filter(function (m) { return !m.manage && m.view; }).length;
      el.innerHTML = (L.length ? (two ? '<em class="mg-p">จัดการ ' + nM + '</em>' + (nV ? '<em class="mg-p v">ดูผล ' + nV + '</em>' : '') : '<em class="mg-p">' + L.length + ' คน</em>') : '<em class="mg-p z">ยังไม่มีผู้ดูแล</em>') +
        (MG.dirty[k] ? '<em class="mg-p w">ยังไม่บันทึก</em>' : '') + '<span class="mg-nm">' + escapeHtml(k === 'stu' && !L.length ? 'ครูทุกคนดูรายชื่อ + พิมพ์ได้อยู่แล้ว' : nm.join(' · ')) + '</span>';
      card.classList.toggle('mg-empty', !L.length);
    }
    function mgFilter() {
      var q = String((document.getElementById('mgQ') || {}).value || '').replace(/\s+/g, '').toLowerCase(), n = 0;
      Array.prototype.forEach.call(document.querySelectorAll('#tab-managers .mg-acc'), function (card) {
        var k = card.getAttribute('data-mgk'), hit = !q || (k && (MG.data[k] || []).some(function (m) { return String(MG.nm[m.id] || '').replace(/\s+/g, '').toLowerCase().indexOf(q) !== -1; }));
        card.hidden = !hit; if (hit && q) n++;
      });
      var qn = document.getElementById('mgQn'); if (qn) qn.textContent = q ? (n ? 'ดูแล ' + n + ' ระบบ' : 'ไม่พบ') : '';
    }
    document.getElementById('tab-managers').addEventListener('change', function (e) {
      var card = e.target.closest('.mg-card'); if (!card) return; var k = card.getAttribute('data-mgk'), list = MG.data[k];
      if (e.target.matches('[data-mg-add]') && e.target.value) { list.push({ id: e.target.value, manage: !MG_TWO[k], view: true }); MG.dirty[k] = 1; renderMgr(k); return; }
      var t = e.target.closest('[data-mg-i]'); if (!t) return;
      var m = list[+t.getAttribute('data-mg-i')], f = t.getAttribute('data-mg-f');
      m[f] = t.checked; if (f === 'manage' && m.manage) m.view = true; MG.dirty[k] = 1; renderMgr(k);
    });
    document.getElementById('tab-managers').addEventListener('click', async function (e) {
      var card = e.target.closest('.mg-card'); if (!card) return; var k = card.getAttribute('data-mgk');
      var d = e.target.closest('[data-mg-del]'); if (d) { MG.data[k].splice(+d.getAttribute('data-mg-del'), 1); MG.dirty[k] = 1; renderMgr(k); return; }
      if (!e.target.closest('[data-mg-save]')) return;
      var list = MG.data[k].filter(function (m) { return m.manage || m.view; });
      var call = k === 'gallery' ? function () { return apiCall('galleryMgrSave', { managers: list.map(function (m) { return m.id; }) }); }
        : k === 'club' ? function () { return apiCall('clubCfgSave', { managers: list }); }
        : k === 'care' ? function () { return apiCall('careManagersSave', { managers: list }); }
        : k === 'guide' ? function () { return apiCall('guideCfgSave', { managers: list }); }
        : k === 'sp' ? function () { return apiCall('spCfgSave', { managers: list }); } // 2.50.1
        : k === 'att' ? function () { return apiCall('attViewersSave', { managers: list.map(function (m) { return m.id; }) }); }
        : k === 'reqtime' ? function () { return apiCall('rtCfgSave', { managers: list }); }
        : k === 'stu' ? function () { return apiCall('stuMgrSave', { managers: list }); }
        : k === 'plan' ? function () { return apiCall('planCfgSave', { managers: list }); } // 2.41.0
        : k === 'ev' ? function () { return apiCall('evCfgSave', { managers: list }); } // 2.43.0
        : k === 'sub' ? function () { return apiCall('subCfgSave', { managers: list.map(function (m) { return { id: m.id, manage: true, view: true }; }) }); }
        : k === 'tt' ? function () { return apiCall('ttCfgSave', { managers: list.map(function (m) { return { id: m.id, manage: true, view: true }; }) }); }
        : function () { return apiCall('leaveCfgSave', { managers: list }); };
      var r = await withProgress('กำลังบันทึก', call, { successLabel: 'บันทึกผู้ดูแลแล้ว' });
      if (r.ok) { MG.dirty[k] = 0; renderMgr(k); if (k === 'care' && r.data && r.data.pushed === false) showToast('บันทึกแล้ว แต่ส่งรายชื่อไปที่ BNK Care Center ไม่สำเร็จ: ' + (r.data.warn || ''), true); }
    });

    // 2.18.0: เปิด/ปิดหน้าขอเวลาเรียน ให้ครูทุกคน
    var RT_MODE_TXT = { off: ['ปิด (แอดมินลงข้อมูลเอง)', 'ผู้ดูแลระบบ / แอดมินระบบลงข้อมูลเอง (มีผลทันที) · ครูอื่นไม่เห็นเมนู'], approve: ['เปิดระบบแบบอนุมัติ', 'ครูทุกคนส่งคำขอ แล้วผู้ดูแลด้านล่างกดอนุมัติ · อนุมัติแล้วจึงมีผลกับหน้าเช็คชื่อ'], self: ['เปิดระบบแบบรายงานเอง', 'ครูเดินเอกสารให้ผู้บริหารเซ็นเอง แล้วลงข้อมูลพร้อมแนบหนังสือ (บังคับ) · มีผลทันที · ผู้ดูแลได้กระดิ่งและระงับได้พร้อมเหตุผล · ครูทุกคนเห็นรายการทั้งหมด'] };
    function rtModePaint() { var v = document.getElementById('rtModeSel').value; document.getElementById('rtModeHint').textContent = RT_MODE_TXT[v][1] + ' · รายการเดิมยังอยู่และมีผลกับหน้าเช็คชื่อตามเดิม'; }
    document.getElementById('rtModeSel').addEventListener('change', async function () {
      var sel = this, v = sel.value, old = sel.dataset.cur || 'off';
      if (!(await askConfirm('เปลี่ยนโหมดหน้าขอเวลาเรียนเป็น <b>' + RT_MODE_TXT[v][0] + '</b>?<br>' + RT_MODE_TXT[v][1] + ' (มีผลภายใน 1 นาที)', 'เปลี่ยนโหมด'))) { sel.value = old; rtModePaint(); return; }
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('rtCfgSave', { mode: v }); }, { successLabel: 'ตั้งเป็น ' + RT_MODE_TXT[v][0] + ' แล้ว' });
      if (r.ok) sel.dataset.cur = v; else sel.value = old; rtModePaint();
    });
    // 2.16.0: เปิด/ปิดหน้าแจ้งลา / ไปราชการ ให้ครูทุกคน
    function lvOnPaint() { var on = document.getElementById('lvOnSwitch').checked; document.getElementById('lvOnLabel').textContent = on ? 'เปิดให้ครูทุกคน' : 'ปิดอยู่ (ทดสอบ)'; }
    document.getElementById('lvOnSwitch').addEventListener('change', async function () {
      var on = this.checked, sw = this;
      if (!(await askConfirm(on ? 'เปิดหน้าแจ้งลา / ไปราชการ ให้ครูทุกคน?<br>ครูจะเห็นเมนูและปุ่ม "แจ้งลา / ไปราชการ" ที่หน้าแรก (ภายใน 1 นาที)' : 'ปิดหน้าแจ้งลา / ไปราชการ สำหรับครูทั่วไป?<br>เห็นเฉพาะผู้ดูแลระบบ แอดมินระบบ และผู้ดูแลการแจ้งลา · ข้อมูลเดิมยังอยู่', on ? 'เปิดใช้กับครูทุกคน' : 'กลับเป็นช่วงทดสอบ'))) { sw.checked = !on; return; }
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('leaveCfgSave', { enabled: on }); }, { successLabel: on ? 'เปิดให้ครูทุกคนแล้ว' : 'ปิดแล้ว (ช่วงทดสอบ)' });
      if (!r.ok) sw.checked = !on; lvOnPaint();
    });
    // ---------- 1.98.1: นิเทศการสอน (Super Admin) ----------
    var supPerm = { list: [], people: [] };
    async function loadSupPerms() {
      var wrap = document.getElementById('supPermWrap');
      try {
        var d = await apiCall('supManagersGet', {});
        supPerm.list = d.managers.map(function (m) { return { id: m.id, name: m.name, sub: [m.department ? groupLabel(m.department) : '', m.subjectGroup, m.executive ? 'ผู้บริหาร' : ''].filter(Boolean).join(' · '), manage: !!m.manage, view: !!m.view }; });
        supPerm.people = d.people;
        document.getElementById('supOnSwitch').checked = d.enabled !== false; supOnPaint();
        document.getElementById('supPhSwitch').checked = d.photosEnabled !== false; document.getElementById('supPhLabel').textContent = d.photosEnabled !== false ? 'เปิดใช้งาน' : 'ปิดอยู่';
        renderSupPerms();
      } catch (e) { wrap.innerHTML = '<div class="error-box">' + escapeHtml(e.message) + '</div>'; }
    }
    function renderSupPerms() {
      var ck = function (i, k, v) { return '<input type="checkbox" class="sup-ck" data-sp-i="' + i + '" data-sp-k="' + k + '"' + (v ? ' checked' : '') + ' aria-label="' + (k === 'manage' ? 'จัดการงานนิเทศ' : 'ดูผลการนิเทศ') + '" />'; };
      document.getElementById('supPermWrap').innerHTML = supPerm.list.length ? '<div class="sup-ptbl-wrap"><table class="sup-ptbl"><thead><tr><th>ชื่อ</th><th>จัดการงานนิเทศ</th><th>ดูผลการนิเทศ</th><th>ลบ</th></tr></thead><tbody>' + supPerm.list.map(function (x, i) {
        return '<tr><td><b>' + escapeHtml(x.name) + '</b><small>' + escapeHtml(x.sub || '') + '</small></td><td>' + ck(i, 'manage', x.manage) + '</td><td>' + ck(i, 'view', x.view) + '</td><td><button type="button" class="modal-close-x sup-del" data-sp-del="' + i + '" aria-label="ลบ">✕</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="hint">ยังไม่มีรายชื่อ — ผู้ดูแลระบบจัดการได้คนเดียว</p>';
    }
    function supOnPaint() { var on = document.getElementById('supOnSwitch').checked; document.getElementById('supOnLabel').textContent = on ? 'เปิดใช้งาน' : 'ปิดอยู่'; }
    document.getElementById('supOnSwitch').addEventListener('change', async function () {
      var on = this.checked, sw = this;
      if (!(await askConfirm(on ? 'เปิดใช้งานระบบนิเทศการสอน?' : 'ปิดระบบนิเทศการสอน? (เมนูจะหายจากทุกคน ข้อมูลเดิมยังอยู่)', on ? 'เปิดระบบนิเทศ' : 'ปิดระบบนิเทศ'))) { sw.checked = !on; return; }
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { supEnabled: on }); }, { successLabel: on ? 'เปิดระบบนิเทศแล้ว' : 'ปิดระบบนิเทศแล้ว' });
      if (!r.ok) sw.checked = !on; else { try { resetSettingsCache(); } catch (e) { /* ข้าม */ } applySupVisibility({ supEnabled: on }); }
      supOnPaint();
    });
    document.getElementById('supPhSwitch').addEventListener('change', async function () {
      var on = this.checked, sw = this;
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { supPhotosEnabled: on }); }, { successLabel: on ? 'เปิดการบันทึกรูปแล้ว' : 'ปิดการบันทึกรูปแล้ว' });
      if (!r.ok) sw.checked = !on;
      document.getElementById('supPhLabel').textContent = sw.checked ? 'เปิดใช้งาน' : 'ปิดอยู่';
    });
    document.getElementById('supPermWrap').addEventListener('change', function (e) { var c = e.target.closest('[data-sp-i]'); if (c) supPerm.list[+c.getAttribute('data-sp-i')][c.getAttribute('data-sp-k')] = c.checked; });
    document.getElementById('supPermWrap').addEventListener('click', function (e) { var b = e.target.closest('[data-sp-del]'); if (b) { supPerm.list.splice(+b.getAttribute('data-sp-del'), 1); renderSupPerms(); } });
    createTeacherPicker(document.getElementById('supPermTp'), { // 2.28.0
      placeholder: 'พิมพ์ชื่อครูเพื่อเพิ่ม',
      users: function () { var on = {}; supPerm.list.forEach(function (x) { on[x.id] = 1; }); return supPerm.people.filter(function (p) { return !on[p.id]; }).map(function (p) { return { id: p.id, name: p.name, tag: p.executive ? 'ผู้บริหาร' : '', tagCls: 'ex', sub: [p.department ? groupLabel(p.department) : '', p.subjectGroup].filter(Boolean).join(' · ') }; }); },
      onAdd: function (u) {
        var p = supPerm.people.filter(function (x) { return x.id === u.id; })[0]; if (!p) return;
        if (supPerm.list.some(function (x) { return x.id === p.id; })) { showToast('มีชื่อนี้อยู่แล้ว', true); return; }
        supPerm.list.push({ id: p.id, name: p.name, sub: [p.department ? groupLabel(p.department) : '', p.subjectGroup, p.executive ? 'ผู้บริหาร' : ''].filter(Boolean).join(' · '), manage: !p.executive, view: !!p.executive });
        renderSupPerms();
      }
    });
    document.getElementById('supPermSave').addEventListener('click', async function () {
      var bad = supPerm.list.filter(function (x) { return !x.manage && !x.view; });
      if (bad.length) { showToast('ติ๊กอย่างน้อย 1 สิทธิ์ หรือลบชื่อออก: ' + bad.map(function (x) { return x.name; }).join(', '), true); return; }
      var r = await withProgress('กำลังบันทึกสิทธิ์', function () { return apiCall('supManagersSave', { items: supPerm.list.map(function (x) { return { id: x.id, manage: x.manage, view: x.view }; }) }); }, { successLabel: 'บันทึกสิทธิ์งานนิเทศแล้ว' });
      if (r.ok) loadSupPerms();
    });

    // 1.45.111026: ทุกบัญชีเข้าหน้านี้ได้ (เพื่อดูเครดิต) — 1.46: ครู/ผู้บริหารเห็นเฉพาะแท็บ "ข้อมูลระบบ" (มีแค่การ์ดเครดิต)
    var session = requireLogin();
    if (session) mountChrome('settings');


    // เฉพาะ Super Admin (role=admin, hasHub=false) เท่านั้นที่แก้ "ทั่วไป" (ชื่อเว็บ/โลโก้/ไอคอน) ได้ — เลขเวอร์ชันไม่ใช่ค่าตั้งค่าที่แก้ผ่านหน้าเว็บอีกต่อไป (ดูแถวล่างสุดของหน้านี้)
    var isSuperAdminSession = !!session && session.role === 'admin' && !session.hasHub;
    var isAdminSession = !!session && session.role === 'admin';
    // เครดิต (1.46.121026 — ในแท็บข้อมูลระบบ)
    (function () {
      document.getElementById('creditVersion').textContent = APP_VERSION;
      document.getElementById('creditCopyright').textContent = String(new Date().getFullYear() + 543);
      var m = document.getElementById('creditMail');
      m.textContent = SUPPORT_EMAIL;
      m.href = 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('แจ้งปัญหาการใช้งาน BNKAcademicHub');
    })();
    if (session && !isAdminSession) {
      // ครู/ผู้บริหาร: ซ่อนทุกแท็บ เหลือ "ข้อมูลระบบ" (มีแค่การ์ดเครดิต — การ์ดพื้นที่เป็น super-admin-only ถูกลบไปแล้ว) (ซ่อนแทนการลบ เพราะสคริปต์ด้านล่างผูก event กับองค์ประกอบในแท็บอื่นไว้ — ข้อมูลจริงฝั่ง Worker ป้องกันสิทธิ์อยู่แล้ว)
      document.querySelectorAll('.super-admin-only').forEach(function (el) { el.remove(); });
      document.querySelectorAll('.tab-btn').forEach(function (b) { var t = b.getAttribute('data-tab'), keep = t === 'sysinfo' || t === 'devices' || t === 'tg'; b.hidden = !keep || (t === 'tg' && b.hidden); b.classList.toggle('active', t === 'devices'); });
      document.querySelectorAll('.tab-panel').forEach(function (p) { var keep = p.id === 'tab-sysinfo' || p.id === 'tab-devices' || p.id === 'tab-tg'; p.hidden = !keep; p.classList.toggle('active', p.id === 'tab-devices'); });
      document.getElementById('settingsIntro').textContent = 'อุปกรณ์ที่เข้าสู่ระบบ และข้อมูลเกี่ยวกับระบบ';
      setTimeout(function () { loadTabIfNeeded('devices'); }, 0);
    }
    if (session && !(isSuperAdminSession || session.isSysAdmin)) { ['acadTabBtn', 'tab-acad'].forEach(function (id) { var el = document.getElementById(id); if (el) el.remove(); }); } // 2.42.0
    if (session && isAdminSession && !isSuperAdminSession) {
      // ตั้งแต่ V10.0: "จัดการบัญชี" และ "ประวัติการส่งงานและลบงาน" เป็น super-admin-only ด้วย จึงเหลือแท็บ "ปฏิทิน" เป็นแท็บเริ่มต้นสำหรับเจ้าหน้าที่ฝ่ายวิชาการ
      document.querySelectorAll('.super-admin-only').forEach(function (el) { el.remove(); });
      // เจ้าหน้าที่ฝ่าย (ไม่ใช่ Super Admin): แท็บเริ่มต้นคือ "ข้อมูลหลัก" (ตั้งแต่ 1.32.101026 ปฏิทิน/ประกาศย้ายไปหน้า "ประกาศและปฏิทิน")
      var firstBtn = document.querySelector('.tab-btn[data-tab="website"]');
      if (firstBtn) firstBtn.classList.add('active');
      var firstPanel = document.getElementById('tab-website');
      if (firstPanel) firstPanel.classList.add('active');
    }

    // ---------- Tabs (โหลดข้อมูลของแต่ละแท็บแบบ lazy — เฉพาะตอนเปิดแท็บนั้นครั้งแรก ลดจำนวนคำขอตอนเข้าหน้าครั้งแรกให้เหลือน้อยที่สุด ลดอาการหน่วง) ----------
    // ประกาศไว้ล่วงหน้าตรงนี้ (ตัวจริงถูกกำหนดค่าใน if (isSuperAdminSession) ด้านล่าง) เพราะ async function ที่ประกาศในบล็อก if
    // จะไม่ถูก hoist ออกมาให้ tabLoaders ด้านล่างมองเห็นเหมือน function ปกติ ต้องประกาศ var ไว้นอกบล็อกก่อนแล้วค่อยไป assign ทีหลัง
    var loadCategories;
    var loadDepartments;
    var loadDisplayOrder;
    var loadExtLinks;
    var _tabLoaded = {};
    var _usersPromise = null;
    function ensureUsersLoaded() {
      if (!_usersPromise) _usersPromise = loadUsers();
      return _usersPromise;
    }
    var tabLoaders = {
      general: function () {
        return Promise.all([loadGeneralSettings(), loadCurTermSettings(), loadSupPerms()]); // 2.02.4: + สวิตช์ระบบนิเทศ
      },
      // "ระบบเว็บ" (ตั้งแต่เวอร์ชันถัดไปหลัง 1.21): แท็บนี้ไม่ใช่ super-admin-only เจ้าหน้าที่ฝ่ายวิชาการเปิดได้เช่นกัน
      // ตั้งแต่ 1.25.081026: โหลดข้อมูลสำหรับพิมพ์บันทึกข้อความ + ตำแหน่ง/กลุ่มสาระการเรียนรู้ของครู (ใช้รายชื่อผู้ใช้ร่วมกับแท็บ "จัดการบัญชี") เพิ่มด้วย
      // ตั้งแต่ 1.32.101026: แท็บ "ข้อมูลหลัก" (เดิม "ระบบเว็บ") รวมประเภทงาน / ฝ่ายของเจ้าหน้าที่ / ลำดับการแสดงผลงาน (เฉพาะ Super Admin) + ทำเนียบ
      website: function () {
        var tasks = [loadMemoSettings(), loadTeacherAcademicInfo()];
        if (isSuperAdminSession) { tasks.push(loadCategories()); tasks.push(loadDepartments()); tasks.push(loadDirectoryMode()); } // (loadCategories รีเฟรชการ์ดลำดับการแสดงผลงานให้เอง)
        return Promise.all(tasks);
      },
      // แท็บ "ข้อมูลฝ่าย": ชื่อผู้ลงนามตามฝ่าย + หัวเรื่องบันทึกข้อความ (ทั้ง Super Admin และเจ้าหน้าที่ฝ่าย)
      deptinfo: function () { return Promise.all([loadDeptSigners(), loadMemoSubjects()]); },
      // 1.41.111026: โหลดรายชื่อฝ่ายด้วย — เดิมช่องเลือกฝ่าย (สร้างบัญชี/แก้ฝ่าย/เปลี่ยน Role) จะว่างถ้ายังไม่เคยเปิดแท็บ "ข้อมูลหลัก" ก่อน
      accounts: function () {
        return Promise.all([ensureUsersLoaded(), getSiteSettings().then(function (st) {
          if (!currentDepartments || currentDepartments.length === 0) currentDepartments = ((st && st.departments) || []).slice();
        })]);
      },
      acad: function () { if (isSuperAdminSession) loadTabIfNeeded('general'); if (window.AcadTab) return window.AcadTab.load(); window.__acadPending = true; return null; }, // 2.42.0: ปีการศึกษา (+ การ์ดขั้นสูงที่ย้ายมาจากแท็บทั่วไป)
      extlinks: function () { return loadExtLinks(); },
      managers: function () { return Promise.all([loadSupPerms(), loadMgrAll()]); }, // 2.02.4 (เดิมแท็บนิเทศการสอน)
      log: function () { return loadLog(); },
      systemlog: function () { return loadSystemLog(); },
      sysinfo: function () { return isSuperAdminSession ? loadSysInfo() : Promise.resolve(); },
      devices: function () { return loadDevices(); },
      tg: function () { return window.TgTab ? window.TgTab.load() : null; } // 2.44.0
    };
    // ---------- 2.02.0: อุปกรณ์ที่เข้าสู่ระบบ ----------
    var DV_IC = { mobile: 'fa-mobile-screen', tablet: 'fa-tablet-screen-button', desktop: 'fa-desktop' };
    var DV_KIND = { mobile: 'มือถือ', tablet: 'แท็บเล็ต', desktop: 'คอมพิวเตอร์' };
    // 2.49.0: อุปกรณ์ของทุกเว็บในเครือ — เว็บส่งงาน / เว็บเช็คชื่อ / Care Center (เว็บละไม่เกิน 3 เครื่อง)
    var DV_SITES = [
      { k: 'hub', n: 'เว็บส่งงาน', ic: 'icons/icon-192.png' },
      { k: 'att', n: 'เว็บเช็คชื่อ', ic: 'https://bnkacademic.github.io/bnksa-attendance/icons/icon-192.png' },
      { k: 'care', n: 'Care', full: 'Care Center', ic: 'https://bnkacademic-commits.github.io/bnk-care-center/icons/icon-192.png' }
    ];
    var DV_SEL = 'hub', DV_R = null;
    function dvDots(n, max) { var h = ''; for (var i = 0; i < max; i++) h += '<i class="' + (i < n ? 'f' : '') + '"></i>'; return '<span class="dvs-dots' + (n >= max ? ' full' : '') + '" aria-hidden="true">' + h + '</span>'; }
    function dvItem(d, app, keepTxt) {
      return '<div class="dv-item"><span class="dv-ic"><i class="fa-solid ' + (DV_IC[d.kind] || 'fa-desktop') + '" aria-hidden="true"></i></span><div class="dv-b"><div class="dv-n">' + escapeHtml(d.label) + (d.current ? ' <span class="badge badge-active">เครื่องนี้</span>' : '') + '</div>' +
        '<div class="hint">' + (DV_KIND[d.kind] || '') + ' · ใช้ล่าสุด ' + escapeHtml(formatDateTimeThai(d.last)) + ' · เข้าครั้งแรก ' + escapeHtml(formatDateTimeThai(d.first)) + '</div>' +
        '<div class="hint">' + (d.keep ? '<i class="fa-solid fa-circle-check" style="color:var(--accent)" aria-hidden="true"></i> ' + keepTxt : '<i class="fa-solid fa-clock" aria-hidden="true"></i> ไม่ได้จดจำ — หมดอายุเองเมื่อไม่ได้ใช้งาน') + '</div></div>' +
        (d.current ? '' : '<button type="button" class="btn btn-secondary btn-sm dv-out" data-dv-app="' + app + '" data-dv-out="' + escapeHtml(d.id) + '" data-dv-name="' + escapeHtml(d.label) + '"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> ออกจากเครื่องนี้</button>') + '</div>';
    }
    function dvPaint() {
      var r = DV_R, sum = document.getElementById('dvSum'), list = document.getElementById('dvList'), acts = document.getElementById('dvActs');
      var ext = r.ext || { att: [], care: [] }, emax = r.extMax || 3;
      var cnt = { hub: r.items.length, att: (ext.att || []).length, care: (ext.care || []).length }, mx = { hub: r.max, att: emax, care: emax };
      document.getElementById('dvSites').innerHTML = '<div class="dvs-tabs" role="tablist">' + DV_SITES.map(function (x) {
        return '<button type="button" role="tab" aria-selected="' + (x.k === DV_SEL) + '" class="dvs-t' + (x.k === DV_SEL ? ' on' : '') + '" data-dv-site="' + x.k + '"><img src="' + x.ic + '" alt="" loading="lazy"><span><b>' + x.n + '</b><small>' + dvDots(cnt[x.k], mx[x.k]) + ' ' + cnt[x.k] + '/' + mx[x.k] + ' เครื่อง</small></span></button>';
      }).join('') + '</div>';
      var site = DV_SITES.filter(function (x) { return x.k === DV_SEL; })[0], sn = site.full || site.n, hub = DV_SEL === 'hub';
      var items = hub ? r.items : (ext[DV_SEL] || []), max = mx[DV_SEL];
      sum.innerHTML = '<span class="dv-ic dv-ic-p"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i></span><div><b>' + escapeHtml(sn) + ' · เข้าอยู่ ' + items.length + ' จาก ' + max + ' เครื่อง</b><div class="hint">' +
        (hub && r.superAdmin ? 'บัญชีผู้ดูแลระบบสูงสุดเข้าได้ทีละ 1 เครื่อง และไม่มีเข้าสู่ระบบอัตโนมัติ' : 'เข้าเครื่องที่ ' + (max + 1) + ' = เครื่องที่ไม่ได้ใช้นานที่สุดในเว็บนี้ออกจากระบบอัตโนมัติ') +
        (hub && r.legacy ? '<br>เครื่องนี้เข้าสู่ระบบก่อนอัปเดต — ออกแล้วเข้าใหม่ 1 ครั้งเพื่อให้ขึ้นในรายการ' : '') +
        (!hub ? '<br>เครื่องที่ล็อกอินค้างไว้ก่อนอัปเดตจะยังไม่ขึ้นในรายการ จนกว่าจะเข้าสู่ระบบใหม่ 1 ครั้ง' : '') + '</div></div>';
      var full = document.getElementById('dvFull'), old = items.filter(function (d) { return !d.current; }).slice(-1)[0];
      full.innerHTML = items.length >= max && max > 1 && old ? '<div class="dvs-full"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div>เต็ม ' + max + ' เครื่องแล้ว — ถ้าเข้าจากเครื่องใหม่ เครื่อง <b>' + escapeHtml(old.label) + '</b> (ใช้ล่าสุด ' + escapeHtml(formatDateTimeThai(old.last)) + ') จะถูกออกจากระบบ</div></div>' : '';
      var keepTxt = hub ? 'จดจำเครื่อง (เข้าสู่ระบบอัตโนมัติ 7 วัน)' : null;
      list.innerHTML = items.map(function (d) { return dvItem(d, DV_SEL, keepTxt || ('จดจำการเข้าสู่ระบบ ' + (d.keepDays || '') + ' วัน')); }).join('') || '<div class="empty-state">ยังไม่มีเครื่องในรายการ</div>';
      if (hub) acts.innerHTML = (r.items.filter(function (d) { return !d.current; }).length ? '<button type="button" class="btn btn-secondary" data-dv-app="hub" data-dv-out="others"><i class="fa-solid fa-mobile-screen" aria-hidden="true"></i> ออกจากเครื่องอื่นทั้งหมด</button> ' : '') +
        '<button type="button" class="btn btn-secondary dv-all" data-dv-app="hub" data-dv-out="all"><i class="fa-solid fa-power-off" aria-hidden="true"></i> ออกจากระบบทุกเครื่อง</button>';
      else acts.innerHTML = items.length ? '<button type="button" class="btn btn-secondary" data-dv-app="' + DV_SEL + '" data-dv-out="all" data-dv-name="' + escapeHtml(sn) + '"><i class="fa-solid fa-power-off" aria-hidden="true"></i> ออกจากทุกเครื่องใน' + (/^[A-Za-z]/.test(sn) ? ' ' : '') + escapeHtml(sn) + '</button>' : '';
      document.getElementById('dvAll').innerHTML = '<div class="dvs-all"><div class="hint"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ออกจากเครื่องในเว็บเช็คชื่อ / Care มีผลเมื่อเครื่องนั้นเปิดเว็บหรือบันทึกครั้งถัดไป · เปลี่ยนรหัสผ่าน = ทุกเว็บทุกเครื่องต้องเข้าใหม่</div><button type="button" class="btn btn-danger" data-dv-app="hub" data-dv-out="everything"><i class="fa-solid fa-power-off" aria-hidden="true"></i> ออกจากทุกเว็บ ทุกเครื่อง</button></div>';
    }
    async function loadDevices() {
      var sum = document.getElementById('dvSum'), list = document.getElementById('dvList'), acts = document.getElementById('dvActs');
      try {
        var r = await apiCall('mySessions', {});
        if (!r.sqlReady) { sum.innerHTML = '<div class="hint">ยังใช้ไม่ได้ — ผู้ดูแลระบบต้องรัน SQL ชุดที่สามสิบแปดก่อน</div>'; list.innerHTML = ''; acts.innerHTML = ''; return; }
        DV_R = r; dvPaint();
      } catch (err) { sum.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>'; }
    }
    document.getElementById('tab-devices').addEventListener('click', async function (e) {
      var t = e.target.closest('[data-dv-site]'); if (t) { DV_SEL = t.getAttribute('data-dv-site'); if (DV_R) dvPaint(); return; }
      var b = e.target.closest('[data-dv-out]'); if (!b) return;
      var id = b.getAttribute('data-dv-out'), app = b.getAttribute('data-dv-app') || 'hub';
      var msg = id === 'everything' ? 'ออกจากทุกเว็บ (เว็บส่งงาน · เว็บเช็คชื่อ · Care) ทุกเครื่อง รวมเครื่องนี้? ทุกเครื่องต้องเข้าสู่ระบบใหม่'
        : app !== 'hub' ? (id === 'all' ? 'ออกจากทุกเครื่องใน' + (/^[A-Za-z]/.test(b.getAttribute('data-dv-name')) ? ' ' : '') + b.getAttribute('data-dv-name') + '? ทุกเครื่องต้องเข้าสู่ระบบใหม่' : 'ออกจาก "' + b.getAttribute('data-dv-name') + '"? เครื่องนั้นต้องเข้าสู่ระบบใหม่')
        : id === 'all' ? 'ออกจากระบบทุกเครื่อง รวมเครื่องนี้? ทุกเครื่องต้องเข้าสู่ระบบใหม่' : id === 'others' ? 'ออกจากเครื่องอื่นทั้งหมด? เครื่องนี้ใช้งานต่อได้' : 'ออกจาก "' + b.getAttribute('data-dv-name') + '"? เครื่องนั้นต้องเข้าสู่ระบบใหม่';
      if (!(await askConfirm(msg, 'ออกจากระบบ'))) return;
      var r = await withProgress('กำลังออกจากระบบ', function () { return apiCall('sessionRevoke', app === 'hub' ? { id: id } : { app: app, id: id }); }, { successLabel: 'เรียบร้อยแล้ว' });
      if (!r.ok) return;
      if (app === 'hub' && (id === 'all' || id === 'everything')) { clearSession(); location.href = 'index.html?_=' + Date.now(); return; }
      loadDevices();
    });
    function loadTabIfNeeded(tabKey) {
      if (_tabLoaded[tabKey]) return;
      _tabLoaded[tabKey] = true;
      var fn = tabLoaders[tabKey];
      if (fn) return fn();
    }
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
        document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
        btn.classList.add('active');
        var tabKey = btn.getAttribute('data-tab');
        document.getElementById('tab-' + tabKey).classList.add('active');
        loadTabIfNeeded(tabKey);
      });
    });

    // ---------- General settings (เฉพาะ Super Admin) ----------
    async function loadGeneralSettings() {
      var s = await getSiteSettings();
      document.getElementById('setSiteName').value = s.siteName || '';
      document.getElementById('setSummerEnabled').checked = s.summerEnabled !== false;
      document.getElementById('setMemoEnabled').checked = isMemoEnabled(s);
      var gum = document.getElementById('setGalleryUploadMode');
      if (gum) gum.value = s.galleryUploadMode === 'direct' ? 'direct' : 'auto';
      var gvd = document.getElementById('setGalleryVideo'); // 2.02.4
      if (gvd) { gvd.checked = s.galleryVideo !== false; document.getElementById('setGalleryVideoLbl').textContent = gvd.checked ? 'เปิดใช้งาน' : 'ปิดอยู่'; }
      var fum = document.getElementById('setFileUploadMode'); // 1.86
      if (fum) fum.value = s.fileUploadMode === 'direct' || s.fileUploadMode === 'relay' ? s.fileUploadMode : 'auto';
      var ast = document.getElementById('setAlbumShare'); // 1.87.2
      if (ast) { ast.value = String(s.albumShareTemplate || '').trim() || ALBUM_SHARE_DEFAULT; astPreview(); }
      var arm = document.getElementById('setAttRemind'); // 1.91
      if (arm) arm.checked = s.attRemind !== false;
      var aurl = document.getElementById('setAttendanceUrl');
      if (aurl) aurl.value = s.attendanceUrl || '';
      var fmx = document.getElementById('setFileMaxMB'); // 1.86.1
      if (fmx) fmx.value = ['10', '25', '50', '100'].indexOf(String(s.fileMaxMB)) !== -1 ? String(s.fileMaxMB) : '25';
      var retSel = document.getElementById('setOrderRetention');
      if (retSel) {
        var ry = String(Number(s.orderRetentionYears || 0));
        if (!retSel.querySelector('option[value="' + ry + '"]')) { var oo = document.createElement('option'); oo.value = ry; oo.textContent = ry + ' ปีหลังอัปโหลด'; retSel.appendChild(oo); }
        retSel.value = ry;
      }
      renderAssetPreview('iconPreview', s.iconDataUrl);
      renderAssetPreview('logoPreview', s.logoDataUrl);
      renderAssetPreview('logoWidePreview', s.logoWideDataUrl);
      renderLoginHeroPreview(s.loginHeroDataUrl || '');
      loadThemeCard(s);
      loadNavOrderCard(s);
      loadHmCard(s);
      if (isSuperAdminSession) loadAttWin();
      loadCertNoCard(s);
      document.getElementById('loginHeroRemoveBtn').hidden = !s.loginHeroDataUrl;
      document.getElementById('loginHeroPreviewName').textContent = s.siteName || 'BNKAcademicHub';
      document.getElementById('logoWideRemoveBtn').hidden = !s.logoWideDataUrl;
      document.getElementById('setTopbarShowName').checked = s.topbarShowName !== false;
      document.getElementById('logoWidePreviewName').hidden = s.topbarShowName === false;
      document.getElementById('logoWidePreviewName').textContent = s.siteName || 'BNKAcademicHub';
    }
    // ระยะเวลาเก็บคำสั่ง (1.43.111026) — การ์ดอยู่ในแท็บ "ทั่วไป" ที่ถูกลบออกจาก DOM สำหรับผู้ที่ไม่ใช่ Super Admin จึงต้องกัน null
    (function () {
      var form = document.getElementById('orderRetentionForm');
      if (!form) return;
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('orderRetentionError');
        errBox.hidden = true;
        var y = Number(document.getElementById('setOrderRetention').value);
        var ok = await askConfirm(y ? ('ยืนยันให้เก็บคำสั่งไว้ ' + y + ' ปีหลังอัปโหลด? คำสั่งที่อัปโหลดมานานกว่านี้จะถูกย้ายลงถังขยะของ Google Drive และลบออกจากคลังคำสั่งเมื่อมีคนเปิดหน้าคลังคำสั่งครั้งถัดไป') : 'ยืนยันให้เก็บคำสั่งไว้ตลอดไป (ไม่ลบอัตโนมัติ)?', 'ยืนยันระยะเวลาเก็บคำสั่ง');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { orderRetentionYears: y }); }, { successLabel: 'บันทึกระยะเวลาเก็บคำสั่งแล้ว' });
        if (r.ok) resetSettingsCache(); else { errBox.textContent = r.error.message; errBox.hidden = false; }
      });
    })();
    // 1.82: วิธีอัปรูปในคลังรูปภาพ — บันทึกทันทีเมื่อเปลี่ยน
    (function () {
      var sel = document.getElementById('setGalleryUploadMode');
      if (!sel) return;
      sel.addEventListener('change', async function () {
        var v = sel.value, prev = v === 'direct' ? 'auto' : 'direct';
        var ok = await askConfirm(v === 'direct' ? 'ตั้งเป็น "ส่งตรงเท่านั้น"? ถ้าส่งตรงไม่ได้ ครูจะอัปรูปไม่ได้จนกว่าจะเปลี่ยนกลับเป็น "อัตโนมัติ"' : 'ตั้งเป็น "อัตโนมัติ"? (ส่งตรงไม่ได้จะส่งผ่าน relay แทน)', 'ยืนยันวิธีอัปรูป');
        if (!ok) { sel.value = prev; return; }
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { galleryUploadMode: v }); }, { successLabel: 'บันทึกวิธีอัปรูปแล้ว' });
        if (r.ok) resetSettingsCache(); else sel.value = prev;
      });
    })();
    // 2.02.4: อนุญาตให้อัปวิดีโอ — บันทึกทันทีเมื่อกดสวิตช์
    (function () {
      var sw = document.getElementById('setGalleryVideo');
      if (!sw) return;
      sw.addEventListener('change', async function () {
        var on = sw.checked, lbl = document.getElementById('setGalleryVideoLbl');
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { galleryVideo: on }); }, { successLabel: on ? 'เปิดให้อัปวิดีโอแล้ว' : 'ปิดการอัปวิดีโอแล้ว' });
        if (r.ok) resetSettingsCache(); else sw.checked = !on;
        lbl.textContent = sw.checked ? 'เปิดใช้งาน' : 'ปิดอยู่';
      });
    })();
    // 1.86: วิธีส่งไฟล์ (ส่งงาน/คำสั่ง/เกียรติบัตร) — บันทึกทันทีเมื่อเปลี่ยน
    (function () {
      var sel = document.getElementById('setFileUploadMode');
      if (!sel) return;
      var prev = 'auto';
      sel.addEventListener('focus', function () { prev = sel.value; });
      sel.addEventListener('change', async function () {
        var v = sel.value;
        var msg = { auto: 'ตั้งเป็น "อัตโนมัติ"? (ส่งตรงไม่ได้จะส่งผ่าน relay แทน)', direct: 'ตั้งเป็น "ส่งตรงเท่านั้น"? ถ้าส่งตรงไม่ได้ ครูจะส่งไฟล์ไม่ได้จนกว่าจะเปลี่ยนกลับ', relay: 'ตั้งเป็น "ผ่าน relay เท่านั้น"? ไฟล์ละไม่เกิน 25 MB และส่งช้ากว่าแบบส่งตรง' };
        var ok = await askConfirm(msg[v], 'ยืนยันวิธีส่งไฟล์');
        if (!ok) { sel.value = prev; return; }
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { fileUploadMode: v }); }, { successLabel: 'บันทึกวิธีส่งไฟล์แล้ว' });
        if (r.ok) { resetSettingsCache(); prev = v; } else sel.value = prev;
      });
    })();
    // 1.87.2: ข้อความแชร์อัลบั้ม — กดช่องเพื่อแทรก · ตัวอย่างสด · บันทึก / ค่าเริ่มต้น
    var AST_SAMPLE = { title: 'กีฬาสีภายใน 2569', eventDate: '2026-11-20', endDate: '2026-11-21', semester: '2', academicYear: '2569', department: 'วิชาการ', subjectGroup: 'สุขศึกษาและพลศึกษา', photoCount: 128, url: 'https://drive.google.com/drive/folders/…' };
    function astPreview() {
      var el = document.getElementById('astPreview'), ta = document.getElementById('setAlbumShare');
      if (!el || !ta) return;
      try { el.textContent = fillAlbumShareTemplate(ta.value.trim() || ALBUM_SHARE_DEFAULT, AST_SAMPLE); } catch (e) { el.textContent = ''; }
    }
    (function () {
      var ta = document.getElementById('setAlbumShare');
      if (!ta) return;
      document.getElementById('astChips').innerHTML = ALBUM_SHARE_FIELDS.map(function (k) { return '<button type="button" class="ast-chip" data-ast="' + k + '">{' + k + '}</button>'; }).join('');
      document.getElementById('astChips').addEventListener('click', function (e) {
        var b = e.target.closest('[data-ast]'); if (!b) return;
        var ins = '{' + b.getAttribute('data-ast') + '}', st = ta.selectionStart || ta.value.length, en = ta.selectionEnd || st;
        ta.value = ta.value.slice(0, st) + ins + ta.value.slice(en); ta.focus(); ta.selectionStart = ta.selectionEnd = st + ins.length; astPreview();
      });
      ta.addEventListener('input', astPreview);
      document.getElementById('astReset').addEventListener('click', function () { ta.value = ALBUM_SHARE_DEFAULT; astPreview(); });
      document.getElementById('astSave').addEventListener('click', async function () {
        var v = ta.value.trim();
        if (v.indexOf('{ลิงก์}') === -1) { showToast('ต้องมี {ลิงก์} อย่างน้อย 1 ที่ — ไม่งั้นคนรับเปิดดูรูปไม่ได้', true); return; }
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { albumShareTemplate: v === ALBUM_SHARE_DEFAULT ? '' : v }); }, { successLabel: 'บันทึกข้อความแชร์อัลบั้มแล้ว' });
        if (r.ok) resetSettingsCache();
      });
    })();
    // 1.86.1: ขนาดไฟล์สูงสุดต่อไฟล์ — บันทึกทันทีเมื่อเปลี่ยน
    (function () {
      var sel = document.getElementById('setFileMaxMB');
      if (!sel) return;
      var prev = '25';
      sel.addEventListener('focus', function () { prev = sel.value; });
      sel.addEventListener('change', async function () {
        var v = sel.value;
        var ok = await askConfirm('ตั้งขนาดไฟล์สูงสุดเป็น ' + v + ' MB ต่อไฟล์?' + (Number(v) > 25 ? ' (ไฟล์เกิน 25 MB ส่งได้เฉพาะแบบส่งตรง)' : ''), 'ยืนยันขนาดไฟล์สูงสุด');
        if (!ok) { sel.value = prev; return; }
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { fileMaxMB: Number(v) }); }, { successLabel: 'บันทึกขนาดไฟล์สูงสุดแล้ว' });
        if (r.ok) { resetSettingsCache(); prev = v; } else sel.value = prev;
      });
    })();
    // ---------- 1.91: เตือนเช็คชื่อ (เว็บเช็คชื่อ BNKSA) ----------
    (function () {
      var cb = document.getElementById('setAttRemind'), url = document.getElementById('setAttendanceUrl'), btn = document.getElementById('attUrlSave');
      if (!cb || !url || !btn) return;
      cb.addEventListener('change', async function () {
        var v = cb.checked;
        var ok = await askConfirm(v ? 'เปิดการเตือนเช็คชื่อ/บันทึกโฮมรูมในกระดิ่งของครู?' : 'ปิดการเตือนเช็คชื่อ/บันทึกโฮมรูมในกระดิ่งของครู? (การเตือนส่งสมุดโฮมรูมยังทำงานตามปกติ)', 'ยืนยันการเปลี่ยนแปลง');
        if (!ok) { cb.checked = !v; return; }
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { attRemind: v }); }, { successLabel: 'บันทึกแล้ว' });
        if (r.ok) resetSettingsCache(); else cb.checked = !v;
      });
      btn.addEventListener('click', async function () {
        var v = url.value.trim();
        if (v && !/^https:\/\/\S+$/i.test(v)) { showToast('ลิงก์ต้องขึ้นต้นด้วย https://', 'error'); url.focus(); return; }
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { attendanceUrl: v }); }, { successLabel: v ? 'บันทึกลิงก์เว็บเช็คชื่อแล้ว' : 'ลบลิงก์เว็บเช็คชื่อแล้ว' });
        if (r.ok) resetSettingsCache();
      });
    })();
    // ---------- 1.59: ลำดับเมนูข้าง ----------
    var navOrderState = { order: NAV_DEFAULT_ORDER.slice(), saved: NAV_DEFAULT_ORDER.slice(), who: 'teacher' };
    var NAV_WHO = { teacher: 'ครู', staff: 'เจ้าหน้าที่', exec: 'ผู้บริหาร', super: 'ผู้ดูแลระบบ' };
    function navSlotInfo(k) { return NAV_SLOTS.filter(function (x) { return x.slot === k; })[0]; }
    function navVisibleTo(info, who) { return info.who.indexOf('all') !== -1 || info.who.indexOf(who) !== -1; }
    function renderNavOrder() {
      var list = document.getElementById('navOrderList');
      if (!list) return;
      var n = navOrderState.order.length;
      list.innerHTML = navOrderState.order.map(function (k, i) {
        var info = navSlotInfo(k);
        var chips = info.who.indexOf('all') !== -1 ? '<span class="nav-who all">ทุกบัญชี</span>' : info.who.map(function (w) { return '<span class="nav-who ' + w + '">' + NAV_WHO[w] + '</span>'; }).join('');
        return '<div class="nav-order-item" draggable="true" data-slot="' + k + '">' +
          '<span class="nav-grip" aria-hidden="true"><i class="fas fa-grip-vertical"></i></span>' +
          '<span class="nav-ic">' + icon(info.icon, 15) + '</span>' +
          '<b class="nav-name">' + escapeHtml(info.label) + '</b>' +
          '<span class="nav-whos">' + chips + '</span>' +
          '<span class="nav-ud"><button type="button" class="nav-mv" data-mv="-1" aria-label="เลื่อนขึ้น"' + (i === 0 ? ' disabled' : '') + '><i class="fas fa-chevron-up"></i></button>' +
          '<button type="button" class="nav-mv" data-mv="1" aria-label="เลื่อนลง"' + (i === n - 1 ? ' disabled' : '') + '><i class="fas fa-chevron-down"></i></button></span></div>';
      }).join('');
      document.getElementById('navOrderSave').disabled = navOrderState.order.join() === navOrderState.saved.join();
      renderNavPreview();
    }
    function renderNavPreview() {
      var who = navOrderState.who;
      Array.prototype.forEach.call(document.querySelectorAll('#navPrevTabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-who') === who); });
      document.getElementById('navPrevBox').innerHTML = navOrderState.order.map(navSlotInfo).filter(function (info) { return navVisibleTo(info, who); }).map(function (info, i) {
        return '<div class="nav-prev-item' + (i === 0 ? ' on' : '') + '">' + icon(info.icon, 16) + '<span>' + escapeHtml(info.label) + '</span></div>';
      }).join('');
    }
    function loadNavOrderCard(s) {
      if (!document.getElementById('navOrderCard')) return;
      navOrderState.saved = normalizeNavOrder(s.navOrder);
      navOrderState.order = navOrderState.saved.slice();
      renderNavOrder();
    }
    if (document.getElementById('navOrderCard')) {
      var nol = document.getElementById('navOrderList'), dragSlot = null;
      nol.addEventListener('click', function (e) {
        var b = e.target.closest('.nav-mv'); if (!b) return;
        var k = b.closest('.nav-order-item').getAttribute('data-slot'), i = navOrderState.order.indexOf(k), j = i + Number(b.getAttribute('data-mv'));
        if (j < 0 || j >= navOrderState.order.length) return;
        navOrderState.order.splice(i, 1); navOrderState.order.splice(j, 0, k);
        renderNavOrder();
        var again = nol.querySelector('[data-slot="' + k + '"] .nav-mv[data-mv="' + b.getAttribute('data-mv') + '"]'); if (again && !again.disabled) again.focus();
      });
      nol.addEventListener('dragstart', function (e) { var it = e.target.closest('.nav-order-item'); if (!it) return; dragSlot = it.getAttribute('data-slot'); it.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', dragSlot); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* ไม่เป็นไร */ } });
      nol.addEventListener('dragend', function () { dragSlot = null; renderNavOrder(); });
      nol.addEventListener('dragover', function (e) {
        if (!dragSlot) return; e.preventDefault();
        var over = e.target.closest('.nav-order-item'); if (!over || over.getAttribute('data-slot') === dragSlot) return;
        var r = over.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
        var arr = navOrderState.order.filter(function (x) { return x !== dragSlot; });
        var at = arr.indexOf(over.getAttribute('data-slot')) + (after ? 1 : 0);
        arr.splice(at, 0, dragSlot);
        if (arr.join() !== navOrderState.order.join()) {
          navOrderState.order = arr;
          var dragged = nol.querySelector('[data-slot="' + dragSlot + '"]');
          if (after) over.after(dragged); else over.before(dragged);
          document.getElementById('navOrderSave').disabled = navOrderState.order.join() === navOrderState.saved.join();
          renderNavPreview();
        }
      });
      nol.addEventListener('drop', function (e) { e.preventDefault(); });
      document.getElementById('navPrevTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-who]'); if (!b) return; navOrderState.who = b.getAttribute('data-who'); renderNavPreview(); });
      document.getElementById('navOrderReset').addEventListener('click', function () { navOrderState.order = NAV_DEFAULT_ORDER.slice(); renderNavOrder(); });
      document.getElementById('navOrderSave').addEventListener('click', async function () {
        var ok = await askConfirm('บันทึกลำดับเมนูข้างใหม่? ทุกบัญชีจะเห็นลำดับใหม่ตอนเปิดหน้าถัดไป', 'ยืนยันการเปลี่ยนแปลง');
        if (!ok) return;
        var isDefault = navOrderState.order.join() === NAV_DEFAULT_ORDER.join();
        var r = await withProgress('กำลังบันทึกลำดับเมนู', function () { return apiCall('adminUpdateSettings', { navOrder: isDefault ? [] : navOrderState.order }); }, { successLabel: 'บันทึกลำดับเมนูแล้ว' });
        if (r.ok) { resetSettingsCache(); var st = await applyBranding(); loadNavOrderCard(st); }
        else showToast(r.error.message, true);
      });
    }
    // ---------- 2.12.4: ระยะเวลาการเช็คชื่อ ----------
    var AW = { year: '', data: null };
    function awThai(ds) { if (!ds) return ''; var p = ds.split('-'); return +p[2] + ' ' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][+p[1] - 1] + ' ' + (+p[0] + 543); }
    async function loadAttWin(year) {
      var box = document.getElementById('awTerms'); if (!box) return;
      try { AW.data = await apiCall('attWinGet', year ? { year: year } : {}); } catch (e) { box.innerHTML = '<p class="hint">' + escapeHtml(e.message) + '</p>'; return; }
      AW.year = AW.data.year; document.getElementById('awYear').textContent = 'ปีการศึกษา ' + AW.year; renderAttWin();
    }
    function renderAttWin() {
      var d = AW.data, today = d.today, cur = d.cur || {};
      document.getElementById('awTerms').innerHTML = d.terms.map(function (t) {
        var isCur = cur.year === d.year && cur.term === t.t, inWin = t.from && today >= t.from && (!t.to || today <= t.to);
        var stt = !t.from ? '<span class="aw-st warn"><i class="fas fa-triangle-exclamation"></i> ยังไม่ได้ตั้ง — ใช้วันเริ่มภาคเรียน ' + awThai(t.ts) + '</span>' : (isCur ? (inWin ? '<span class="aw-st ok"><i class="fas fa-circle-check"></i> วันนี้อยู่ในระยะเวลาการเช็คชื่อ</span>' : '<span class="aw-st off"><i class="fas fa-circle-pause"></i> วันนี้อยู่นอกระยะเวลาการเช็คชื่อ — ห้ามเช็คชื่อ</span>') : '');
        return '<div class="aw-t' + (isCur ? ' cur' : '') + '" data-aw-t="' + t.t + '"><div class="aw-h"><b>ภาคเรียนที่ ' + t.t + '/' + escapeHtml(d.year) + '</b>' + (isCur ? '<span class="aw-cur">ภาคเรียนปัจจุบัน</span>' : '') + '<span class="hint" style="margin:0">ช่วงเปิดเทอม ' + awThai(t.ts) + ' – ' + awThai(t.te) + '</span></div>' +
          '<div class="field-row"><div class="field"><label>วันเริ่มเช็คชื่อ (นักเรียนเริ่มมาเรียน)</label><input type="date" data-aw-from aria-label="วันเริ่มเช็คชื่อ ภาคเรียนที่ ' + t.t + '" value="' + escapeHtml(t.from) + '" min="' + t.ts + '" max="' + t.te + '" /></div>' +
          '<div class="field"><label>วันสุดท้าย (ปล่อยว่าง = ยังไม่กำหนด)</label><input type="date" data-aw-to aria-label="วันสุดท้ายของการเช็คชื่อ ภาคเรียนที่ ' + t.t + '" value="' + escapeHtml(t.to) + '" min="' + t.ts + '" max="' + t.te + '" /></div></div>' +
          '<div class="aw-f">' + stt + '<span style="flex:1"></span>' + (t.from ? '<button type="button" class="btn btn-ghost btn-sm" data-aw-clr>ล้าง</button>' : '') + '<button type="button" class="btn btn-success btn-sm" data-aw-save><i class="fas fa-check"></i> บันทึกภาคเรียนที่ ' + t.t + '</button></div>' +
          (t.by ? '<div class="hint" style="margin:6px 0 0">ตั้งโดย ' + escapeHtml(t.by) + '</div>' : '') + '</div>';
      }).join('');
    }
    if (document.getElementById('attWinCard')) {
      document.getElementById('attWinCard').addEventListener('click', async function (e) {
        var b = e.target.closest('[data-aw-yr]'); if (b) { loadAttWin(String(+AW.year + +b.getAttribute('data-aw-yr'))); return; }
        var box = e.target.closest('[data-aw-t]'); if (!box) return;
        var clr = !!e.target.closest('[data-aw-clr]'); if (!clr && !e.target.closest('[data-aw-save]')) return;
        var from = clr ? '' : box.querySelector('[data-aw-from]').value, to = clr ? '' : box.querySelector('[data-aw-to]').value;
        if (!clr && !from) { showToast('กรุณาเลือกวันเริ่มเช็คชื่อ', true); return; }
        if (clr && !(await askConfirm('ล้างระยะเวลาการเช็คชื่อของภาคเรียนนี้? (กลับไปใช้วันเริ่มภาคเรียน)', 'ระยะเวลาการเช็คชื่อ'))) return;
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('attWinSave', { year: AW.year, term: box.getAttribute('data-aw-t'), from: from, to: to }); }, { successLabel: 'บันทึกแล้ว — เว็บเช็คชื่อรับค่าใหม่แล้ว' });
        if (r.ok) { AW.data = r.data; renderAttWin(); }
      });
    }
    // ---------- 2.12.2: เมนูทั้งหมดในหน้าแรก ----------
    var HM_ICON_TH = { sun: 'งานประจำวัน', children: 'นักเรียน', 'chart-line': 'กราฟ', 'box-archive': 'คลัง', 'book-open': 'หนังสือ', users: 'กลุ่มคน', star: 'ดาว', link: 'ลิงก์', 'folder-open': 'แฟ้ม', briefcase: 'กระเป๋า', school: 'โรงเรียน', 'clipboard-list': 'รายการ', 'calendar-days': 'ปฏิทิน', 'graduation-cap': 'หมวกรับปริญญา', heart: 'หัวใจ', gear: 'ฟันเฟือง' };
    var hmState = { on: true, groups: [], saved: '', tab: 0, custom: false };
    function hmSig() { return JSON.stringify({ on: hmState.on, groups: hmState.groups }); }
    function loadHmCard(s) {
      if (!document.getElementById('hmCard')) return;
      var c = homeMenuConf(s); hmState.on = c.on; hmState.groups = JSON.parse(JSON.stringify(c.groups)); hmState.custom = c.custom; hmState.saved = hmSig(); renderHm();
    }
    function hmSlots() { return NAV_SLOTS.filter(function (x) { return x.slot !== 'home' && x.slot !== 'settings'; }); }
    function renderHm() {
      document.getElementById('hmOn').checked = hmState.on;
      var used = {}; hmState.groups.forEach(function (g) { g.items.forEach(function (x) { if (typeof x === 'string') used[x] = 1; }); });
      var n = hmState.groups.length;
      document.getElementById('hmGroups').innerHTML = hmState.groups.map(function (g, gi) {
        var m = g.items.length;
        return '<div class="hm-g" data-g="' + gi + '"><div class="hm-gh">' +
          '<input type="color" value="' + escapeHtml(g.c) + '" data-hm-c aria-label="สีกลุ่ม" />' +
          '<select data-hm-i aria-label="ไอคอนกลุ่ม">' + HOME_MENU_ICONS.map(function (ic) { return '<option value="' + ic + '"' + (ic === g.i ? ' selected' : '') + '>' + (HM_ICON_TH[ic] || ic) + '</option>'; }).join('') + '</select>' +
          '<span class="hm-gic" style="background:' + escapeHtml(g.c) + '"><i class="fa-solid fa-' + escapeHtml(g.i) + '"></i></span>' +
          '<input class="hm-gn" value="' + escapeHtml(g.n) + '" maxlength="40" data-hm-n aria-label="ชื่อกลุ่ม" />' +
          '<button type="button" class="nav-mv" data-hm-gmv="-1" aria-label="เลื่อนกลุ่มขึ้น"' + (gi === 0 ? ' disabled' : '') + '><i class="fas fa-chevron-up"></i></button>' +
          '<button type="button" class="nav-mv" data-hm-gmv="1" aria-label="เลื่อนกลุ่มลง"' + (gi === n - 1 ? ' disabled' : '') + '><i class="fas fa-chevron-down"></i></button>' +
          '<button type="button" class="nav-mv" data-hm-gdel aria-label="ลบกลุ่ม"><i class="fas fa-trash"></i></button></div>' +
          '<div class="hm-chips">' + g.items.map(function (x, ii) {
            var lab = typeof x === 'string' ? escapeHtml(homeMenuSlotLabel(x)) : '<i class="fas fa-link" style="color:' + escapeHtml(x.c) + '"></i> ' + escapeHtml(x.n);
            return '<span class="hm-chip' + (typeof x === 'string' ? '' : ' ext') + '" data-i="' + ii + '"><button type="button" data-hm-imv="-1" aria-label="เลื่อนซ้าย"' + (ii === 0 ? ' disabled' : '') + '>‹</button>' + lab +
              '<button type="button" data-hm-imv="1" aria-label="เลื่อนขวา"' + (ii === m - 1 ? ' disabled' : '') + '>›</button><button type="button" data-hm-idel aria-label="เอาออก">✕</button></span>';
          }).join('') +
          '<select class="hm-add" data-hm-add aria-label="เพิ่มเมนูเข้ากลุ่มนี้"><option value="">+ เมนู</option>' + hmSlots().filter(function (x) { return g.items.indexOf(x.slot) === -1; }).map(function (x) { return '<option value="' + x.slot + '">' + escapeHtml(x.label) + (used[x.slot] ? ' (อยู่กลุ่มอื่นแล้ว)' : '') + '</option>'; }).join('') + '</select>' +
          '<button type="button" class="hm-add" data-hm-addlink><i class="fas fa-link"></i> ลิงก์ภายนอก</button></div>' +
          '<div class="hm-lk" hidden><input data-lk-n maxlength="40" placeholder="ชื่อปุ่ม" aria-label="ชื่อปุ่มลิงก์ภายนอก" /><input data-lk-u maxlength="300" placeholder="https://…" aria-label="ที่อยู่ลิงก์ (URL)" /><input type="color" data-lk-c value="#3457d5" aria-label="สีปุ่ม" /><button type="button" class="btn btn-primary btn-sm" data-lk-ok>เพิ่ม</button><button type="button" class="btn btn-ghost btn-sm" data-lk-x>ยกเลิก</button></div></div>';
      }).join('') || '<p class="hint">ยังไม่มีกลุ่ม — กด "เพิ่มกลุ่ม"</p>';
      var un = hmSlots().filter(function (x) { return !used[x.slot]; });
      document.getElementById('hmUnused').innerHTML = un.length ? '<i class="fas fa-circle-info"></i> เมนูที่ยังไม่อยู่กลุ่มไหน: ' + un.map(function (x) { return '<b>' + escapeHtml(x.label) + '</b>'; }).join(' · ') : '';
      document.getElementById('hmSave').disabled = hmSig() === hmState.saved;
      var groups = homeMenuGroupsFor({ groups: hmState.groups }, null, _settingsCache);
      hmState.tab = Math.min(hmState.tab, Math.max(0, groups.length - 1));
      document.getElementById('hmPrev').innerHTML = hmState.on ? (homeMenuHtml(groups, hmState.tab, true) || '<p class="hint">ไม่มีเมนูให้แสดง</p>') : '<p class="hint">ปิดการ์ดไว้ — หน้าแรกจะไม่แสดงการ์ดนี้</p>';
    }
    if (document.getElementById('hmCard')) {
      var hmc = document.getElementById('hmCard');
      var hmG = function (el) { var b = el.closest('[data-g]'); return b ? hmState.groups[+b.getAttribute('data-g')] : null; };
      hmc.addEventListener('input', function (e) {
        var g = hmG(e.target); if (!g) return;
        if (e.target.matches('[data-hm-n]')) { g.n = e.target.value; document.getElementById('hmSave').disabled = hmSig() === hmState.saved; var pv = document.getElementById('hmPrev'); pv.innerHTML = homeMenuHtml(homeMenuGroupsFor({ groups: hmState.groups }, null, _settingsCache), hmState.tab, true); }
      });
      hmc.addEventListener('change', function (e) {
        if (e.target.id === 'hmOn') { hmState.on = e.target.checked; renderHm(); return; }
        var g = hmG(e.target); if (!g) return;
        if (e.target.matches('[data-hm-c]')) { g.c = e.target.value; renderHm(); }
        else if (e.target.matches('[data-hm-i]')) { g.i = e.target.value; renderHm(); }
        else if (e.target.matches('[data-hm-add]') && e.target.value) { g.items.push(e.target.value); renderHm(); }
      });
      hmc.addEventListener('click', async function (e) {
        var t = e.target, g = hmG(t), gi = g ? hmState.groups.indexOf(g) : -1, ch = t.closest('[data-i]'), ii = ch ? +ch.getAttribute('data-i') : -1, b;
        if ((b = t.closest('[data-hm-tab]')) && t.closest('#hmPrev')) { hmState.tab = +b.getAttribute('data-hm-tab'); renderHm(); return; }
        if (t.closest('#hmPrev a')) { e.preventDefault(); return; }
        if (t.closest('#hmAddGroup')) { hmState.groups.push({ n: 'กลุ่มใหม่', c: '#7c3aed', i: 'star', items: [] }); renderHm(); return; }
        if (t.closest('#hmReset')) { if (await askConfirm('คืนค่าเมนูเป็นกลุ่มเริ่มต้น? (ยังไม่บันทึกจนกว่าจะกด "บันทึกเมนู")', 'คืนค่าเริ่มต้น')) { hmState.groups = JSON.parse(JSON.stringify(HOME_MENU_DEFAULT)); hmState.on = true; hmState.reset = true; renderHm(); document.getElementById('hmSave').disabled = false; } return; }
        if (t.closest('#hmSave')) {
          var empty = hmState.groups.filter(function (x) { return !x.items.length; }).length;
          if (empty && !(await askConfirm('มีกลุ่มที่ยังไม่มีเมนู ' + empty + ' กลุ่ม (จะไม่แสดงในหน้าแรก) — บันทึกเลย?', 'บันทึกเมนู'))) return;
          var isDef = JSON.stringify(hmState.groups) === JSON.stringify(HOME_MENU_DEFAULT) && hmState.on;
          var r = await withProgress('กำลังบันทึกเมนู', function () { return apiCall('adminUpdateSettings', { homeMenu: isDef ? null : { on: hmState.on, groups: hmState.groups } }); }, { successLabel: 'บันทึกเมนูแล้ว' });
          if (r.ok) { hmState.reset = false; resetSettingsCache(); var st = await applyBranding(); loadHmCard(st); }
          return;
        }
        if (!g) return;
        if ((b = t.closest('[data-hm-gmv]'))) { var j = gi + +b.getAttribute('data-hm-gmv'); hmState.groups.splice(gi, 1); hmState.groups.splice(j, 0, g); renderHm(); return; }
        if (t.closest('[data-hm-gdel]')) { if (!g.items.length || await askConfirm('ลบกลุ่ม "' + g.n + '"?', 'ลบกลุ่ม')) { hmState.groups.splice(gi, 1); renderHm(); } return; }
        if ((b = t.closest('[data-hm-imv]'))) { var k = ii + +b.getAttribute('data-hm-imv'), x = g.items.splice(ii, 1)[0]; g.items.splice(k, 0, x); renderHm(); return; }
        if (t.closest('[data-hm-idel]')) { g.items.splice(ii, 1); renderHm(); return; }
        var box = t.closest('.hm-g'), lk = box && box.querySelector('.hm-lk');
        if (t.closest('[data-hm-addlink]')) { lk.hidden = false; lk.querySelector('[data-lk-n]').focus(); return; }
        if (t.closest('[data-lk-x]')) { lk.hidden = true; return; }
        if (t.closest('[data-lk-ok]')) {
          var nm = lk.querySelector('[data-lk-n]').value.trim(), u = lk.querySelector('[data-lk-u]').value.trim();
          if (!nm) { showToast('กรอกชื่อปุ่ม', true); return; }
          if (!/^https:\/\/\S+$/i.test(u)) { showToast('ลิงก์ต้องขึ้นต้นด้วย https://', true); return; }
          g.items.push({ n: nm, u: u, c: lk.querySelector('[data-lk-c]').value }); renderHm(); return;
        }
      });
    }
    // ---------- 1.60: รูปแบบเลขที่เกียรติบัตรภายใน ----------
    var certNoState = { info: null, loadedYear: '', mode: 'academic' };
    function certNoModeLabel() { return certNoState.mode === 'be' ? 'ปี พ.ศ.' : 'ปีการศึกษา'; }
    function certNoSyncMode() {
      Array.prototype.forEach.call(document.querySelectorAll('#certNoMode [data-ynm]'), function (b) { var on = b.getAttribute('data-ynm') === certNoState.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      document.getElementById('certNoModeTxt').textContent = certNoState.mode === 'be' ? 'ปีพุทธศักราช (1 ม.ค.)' : 'ปีการศึกษา';
      document.getElementById('certNoYearLb').textContent = certNoModeLabel();
    }
    async function certNoDefaultYear() {
      if (certNoState.mode === 'be') return String(new Date().getFullYear() + 543);
      try { return String((await currentAcademicTerm()).year || ''); } catch (e) { return ''; }
    }
    function certNoPreview() {
      var y = document.getElementById('certNoYear').value.trim(), n = Number(document.getElementById('certNoNext').value) || 1;
      document.getElementById('certNoPreview').textContent = formatCertNo(document.getElementById('certNoFormat').value || 'บนค. {ปีการศึกษา}/{เลขที่}', document.getElementById('certNoDigits').value, /^\d{4}$/.test(y) ? y : '2569', n, '1', certNoState.mode === 'be' && /^\d{4}$/.test(y) ? y : String(new Date().getFullYear() + 543));
    }
    async function loadCertNoYear() {
      var y = document.getElementById('certNoYear').value.trim(), info = document.getElementById('certNoInfo'), lk = certNoState.mode + ':' + y;
      if (!/^\d{4}$/.test(y) || lk === certNoState.loadedYear) { certNoPreview(); return; }
      certNoState.loadedYear = lk; info.textContent = 'กำลังโหลด...';
      var L = certNoModeLabel();
      try {
        var r = await apiCall('certNumberingInfo', { year: y, mode: certNoState.mode });
        certNoState.info = r;
        document.getElementById('certNoNext').value = r.next;
        info.textContent = r.maxIssued ? L + ' ' + y + ' ออกเลขไปแล้วถึง ' + r.maxIssued + ' — เลขถัดไปต้องมากกว่า ' + r.maxIssued : L + ' ' + y + ' ยังไม่ได้ออกเลข — ถ้าเคยออกเกียรติบัตรกระดาษไปแล้ว ตั้งเลขถัดไปให้ต่อจากเดิมได้';
      } catch (e) { certNoState.info = null; info.textContent = e.message; }
      certNoPreview();
    }
    async function loadCertNoCard(s) {
      if (!document.getElementById('certNoCard')) return;
      document.getElementById('certNoFormat').value = s.certNoFormat || 'บนค. {ปีการศึกษา}/{เลขที่}';
      document.getElementById('certNoDigits').value = String(s.certNoDigits || 4);
      var prevMode = certNoState.mode;
      certNoState.mode = s.certNoYearMode === 'be' ? 'be' : 'academic';
      certNoSyncMode();
      if (!document.getElementById('certNoYear').value || prevMode !== certNoState.mode) document.getElementById('certNoYear').value = await certNoDefaultYear();
      certNoState.loadedYear = '';
      loadCertNoYear();
    }
    if (document.getElementById('certNoCard')) {
      document.getElementById('certNoToks').addEventListener('click', function (e) {
        var b = e.target.closest('[data-tok]'); if (!b) return;
        var inp = document.getElementById('certNoFormat'), t = b.getAttribute('data-tok'), a = inp.selectionStart == null ? inp.value.length : inp.selectionStart, z = inp.selectionEnd == null ? a : inp.selectionEnd;
        inp.value = inp.value.slice(0, a) + t + inp.value.slice(z); inp.focus(); inp.setSelectionRange(a + t.length, a + t.length); certNoPreview();
      });
      ['certNoFormat', 'certNoNext'].forEach(function (id) { document.getElementById(id).addEventListener('input', certNoPreview); });
      document.getElementById('certNoDigits').addEventListener('change', certNoPreview);
      document.getElementById('certNoYear').addEventListener('input', loadCertNoYear);
      // สลับโหมด: เปลี่ยนค่าในรูปแบบ {ปีการศึกษา} <-> {ปี พ.ศ.} ให้ตรงโหมด + ปีตัวอย่างเป็นปีปัจจุบันของโหมดนั้น (บันทึกเมื่อกดปุ่มบันทึก)
      document.getElementById('certNoMode').addEventListener('click', async function (e) {
        var b = e.target.closest('[data-ynm]'); if (!b || b.getAttribute('data-ynm') === certNoState.mode) return;
        certNoState.mode = b.getAttribute('data-ynm');
        var inp = document.getElementById('certNoFormat');
        inp.value = certNoState.mode === 'be' ? inp.value.replace(/\{ปีการศึกษา\}/g, '{ปี พ.ศ.}') : inp.value.replace(/\{ปี พ\.ศ\.\}/g, '{ปีการศึกษา}');
        certNoSyncMode();
        document.getElementById('certNoYear').value = await certNoDefaultYear();
        loadCertNoYear();
      });
      document.getElementById('certNoSave').addEventListener('click', async function () {
        var f = document.getElementById('certNoFormat').value.replace(/\s+/g, ' ').trim(), d = Number(document.getElementById('certNoDigits').value);
        var y = document.getElementById('certNoYear').value.trim(), n = Math.floor(Number(document.getElementById('certNoNext').value));
        if (f.indexOf('{เลขที่}') === -1) return showToast('รูปแบบต้องมี {เลขที่} อยู่ด้วย', true);
        var setNext = /^\d{4}$/.test(y) && certNoState.info && certNoState.info.year === y && certNoState.info.mode === certNoState.mode && n !== Number(certNoState.info.next);
        if (setNext && !(n >= 1)) return showToast('เลขถัดไปต้องเป็นตัวเลข 1 ขึ้นไป', true);
        var ok = await askConfirm('บันทึกรูปแบบเลขที่เกียรติบัตรภายในเป็น "' + document.getElementById('certNoPreview').textContent + '"' + ' · เริ่มนับใหม่ทุก' + (certNoState.mode === 'be' ? 'ปีพุทธศักราช' : 'ปีการศึกษา') + (setNext ? ' และตั้งเลขถัดไปของ' + certNoModeLabel() + ' ' + y + ' เป็น ' + n : '') + '?', 'ยืนยันการเปลี่ยนแปลง');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึก', async function () {
          await apiCall('adminUpdateSettings', { certNoFormat: f, certNoDigits: d, certNoYearMode: certNoState.mode });
          if (setNext) await apiCall('certSetNextNo', { year: y, next: n, mode: certNoState.mode });
          return true;
        }, { successLabel: 'บันทึกรูปแบบเลขที่แล้ว' });
        if (r.ok) { resetSettingsCache(); var st = await applyBranding(); certNoState.loadedYear = ''; loadCertNoCard(st); }
        else showToast(r.error.message, true);
      });
    }
    // ---------- 1.56: ธีมสีของเว็บไซต์ (1.57: สีของแต่ละกลุ่มย้ายไปตั้งในแท็บข้อมูลหลัก → กลุ่มบริหารงาน) ----------
    var themeState = { mode: 'system', color: THEME_DEFAULT_COLOR, login: '' };
    function themeScopeStyle(el, hex) {
      var t = themePalette(hex), dark = document.documentElement.getAttribute('data-theme') === 'dark', v = dark ? t.dark : t.light;
      el.style.setProperty('--primary', v.p); el.style.setProperty('--primary-dark', v.d); el.style.setProperty('--primary-light', v.l);
    }
    // ปุ่มสีสำเร็จรูป + "ไม่เลือก" (allowNone) + เลือกสีเอง — ใช้ทั้งการ์ดธีมสี (แท็บทั่วไป) และการ์ดกลุ่มบริหารงาน (แท็บข้อมูลหลัก)
    function themeSwatchesHtml(key, allowNone, noneTitle) {
      return (allowNone ? '<button type="button" class="theme-sw none" data-k="' + escapeHtml(key) + '" data-c="" title="' + escapeHtml(noneTitle || 'ใช้สีหลัก') + '" aria-label="' + escapeHtml(noneTitle || 'ใช้สีหลัก') + '"></button>' : '') +
        THEME_PRESETS.map(function (p) { return '<button type="button" class="theme-sw" data-k="' + escapeHtml(key) + '" data-c="' + p.c + '" style="background:' + p.c + '" title="' + escapeHtml(p.name) + '" aria-label="' + escapeHtml(p.name) + '"></button>'; }).join('') +
        '<label class="theme-custom" title="เลือกสีเอง"><input type="color" data-k="' + escapeHtml(key) + '" aria-label="เลือกสีเอง" /></label>';
    }
    function themeRowHtml(key, label, sub, allowNone) {
      return '<div class="theme-row" data-row="' + escapeHtml(key) + '"><div class="theme-row-label">' + escapeHtml(label) + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '') + '</div>' +
        '<div class="theme-swatches">' + themeSwatchesHtml(key, allowNone) + '</div>' +
        '<div class="theme-preview"><span class="tp-btn">ปุ่ม</span><span class="tp-tag">ป้าย</span></div>' +
        '<div class="theme-warn" hidden>สีนี้อ่อน ตัวหนังสือสีขาวบนปุ่มอาจอ่านยาก</div></div>';
    }
    // ระบายสถานะของแถวสี (ปุ่มที่เลือก / ช่องเลือกสีเอง / ตัวอย่าง / คำเตือนสีอ่อน)
    function syncSwatchRow(row, c, eff) {
      Array.prototype.forEach.call(row.querySelectorAll('.theme-sw'), function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-c') || '') === (c || ''))); });
      var picker = row.querySelector('input[type="color"]'); if (picker) picker.value = eff;
      var pv = row.querySelector('.theme-preview'); if (pv) themeScopeStyle(pv, eff);
      var w = row.querySelector('.theme-warn'); if (w) w.hidden = themeContrastWithWhite(eff) >= 4.5;
    }
    function themeGet(key) { return key === '__main' ? themeState.color : themeState.login; }
    function themeSet(key, c) { if (key === '__main') themeState.color = c || THEME_DEFAULT_COLOR; else themeState.login = c; }
    function renderThemeRows() {
      var wrap = document.getElementById('themeRows');
      if (!wrap) return;
      document.getElementById(themeState.mode === 'department' ? 'themeModeDept' : 'themeModeSystem').checked = true;
      wrap.innerHTML = themeState.mode === 'department'
        ? themeRowHtml('__main', 'สีหลัก', 'บัญชีที่ไม่สังกัดกลุ่ม และกลุ่มที่ไม่ได้ตั้งสี', false) +
          themeRowHtml('__login', 'หน้าเข้าสู่ระบบ', 'ไม่เลือก = ใช้สีหลัก', true) +
          '<div class="theme-dept-note"><i class="fas fa-circle-info" aria-hidden="true"></i> สีของแต่ละกลุ่มตั้งได้ที่แท็บ <b>ข้อมูลหลัก → กลุ่มบริหารงาน</b> <button type="button" class="btn btn-ghost btn-sm" id="themeGoDeptBtn">ไปตั้งสีของกลุ่ม</button></div>'
        : themeRowHtml('__main', 'สีของทั้งระบบ', '', false);
      Array.prototype.forEach.call(wrap.querySelectorAll('.theme-row'), function (row) { var k = row.getAttribute('data-row'), c = themeGet(k); syncSwatchRow(row, c, c || themeState.color); });
      var go = document.getElementById('themeGoDeptBtn');
      if (go) go.addEventListener('click', function () { var tb = document.querySelector('.tab-btn[data-tab="website"]'); if (tb) { tb.click(); var gc = document.getElementById('groupsCard'); if (gc && window.SAcc) window.SAcc.reveal(gc); if (gc) gc.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
    }
    function loadThemeCard(s) {
      if (!document.getElementById('themeCard')) return;
      themeState = { mode: s.themeMode === 'department' ? 'department' : 'system', color: themeHexOk(s.themeColor) ? s.themeColor.toLowerCase() : THEME_DEFAULT_COLOR, login: themeHexOk(s.themeLoginColor) ? s.themeLoginColor.toLowerCase() : '' };
      renderThemeRows();
    }
    if (document.getElementById('themeCard')) {
      document.getElementById('themeRows').addEventListener('click', function (e) {
        var b = e.target.closest('.theme-sw'); if (!b) return;
        themeSet(b.getAttribute('data-k'), b.getAttribute('data-c') || ''); renderThemeRows();
      });
      document.getElementById('themeRows').addEventListener('input', function (e) {
        if (e.target.type !== 'color') return;
        themeSet(e.target.getAttribute('data-k'), e.target.value.toLowerCase());
        var row = e.target.closest('.theme-row'), k = row.getAttribute('data-row'), c = themeGet(k); syncSwatchRow(row, c, c || themeState.color);
      });
      ['themeModeSystem', 'themeModeDept'].forEach(function (id) {
        document.getElementById(id).addEventListener('change', function () { themeState.mode = this.value; renderThemeRows(); });
      });
      document.getElementById('themeSaveBtn').addEventListener('click', async function () {
        var errBox = document.getElementById('themeError'); errBox.hidden = true;
        var ok = await askConfirm(themeState.mode === 'department'
          ? 'บันทึกธีมสีแบบแยกตามกลุ่มบริหารงาน? ทุกบัญชีจะเห็นสีใหม่ตอนเปิดหน้าถัดไป (สีของแต่ละกลุ่มตั้งที่แท็บข้อมูลหลัก → กลุ่มบริหารงาน)'
          : 'บันทึกธีมสีเดียวทั้งระบบ? ทุกบัญชีจะเห็นสีใหม่ตอนเปิดหน้าถัดไป', 'ยืนยันการเปลี่ยนแปลง');
        if (!ok) return;
        var payload = { themeMode: themeState.mode, themeColor: themeState.color, themeLoginColor: themeState.login };
        var r = await withProgress('กำลังบันทึกธีมสี', function () { return apiCall('adminUpdateSettings', payload); }, { successLabel: 'บันทึกธีมสีเรียบร้อยแล้ว' });
        if (r.ok) {
          resetSettingsCache();
          var st = await applyBranding(); // ใส่สีใหม่ให้หน้านี้ทันที
          loadThemeCard(st);
          if (typeof renderGroups === 'function') { try { renderGroups(); } catch (e2) { /* ยังไม่ได้เปิดแท็บข้อมูลหลัก */ } }
          if (typeof loadCategories === 'function') { try { loadCategories(); } catch (e2) { /* ไม่เป็นไร */ } }
        } else { errBox.textContent = r.error.message; errBox.hidden = false; }
      });
    }
    // 1.92.4.271026: ตัวอย่างรูปหน้าเข้าสู่ระบบ (การ์ดจำลองในแท็บทั่วไป)
    function renderLoginHeroPreview(url) {
      var box = document.getElementById('loginHeroPreview');
      box.classList.toggle('has-image', !!url);
      var def = box.querySelector('.lhp-default'), im = box.querySelector('img');
      if (url) { if (!im) { im = document.createElement('img'); im.alt = 'รูปหน้าเข้าสู่ระบบ'; box.appendChild(im); } im.src = url; def.hidden = true; }
      else { if (im) im.remove(); def.hidden = false; }
    }
    function renderAssetPreview(elId, dataUrl) {
      var el = document.getElementById(elId);
      el.innerHTML = dataUrl ? '<img src="' + dataUrl + '" alt="" />' : '—';
    }

    // ---------- "ระบบเว็บ" → ภาคเรียน/ปีการศึกษาปัจจุบัน (ตั้งแต่เวอร์ชันถัดไปหลัง 1.21: ทั้ง Super Admin และเจ้าหน้าที่ฝ่ายวิชาการตั้งเองได้ ไม่ต้องเช็ค
    // isSuperAdminSession แล้ว เพราะย้ายออกมาจากบล็อก Super Admin เดิม — เซิร์ฟเวอร์ฝั่ง adminUpdateSettings ก็เปิดให้ทั้งสอง role แล้วเช่นกัน) ----------
    // ตั้งแต่ 1.41.111026: เลือกได้ 2 โหมด — "อัตโนมัติตามวันที่" (กำหนดวันเริ่มภาคเรียนที่ 1 / ภาคเรียนที่ 2 / ฤดูร้อน แบบวัน-เดือนซ้ำทุกปี) หรือ "กำหนดเอง" (กรอกปี+ภาคเรียน)
    var TERM_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    var termSummerOn = true;
    function termFillMdSelects(dayId, monthId, mmdd) {
      var dSel = document.getElementById(dayId), mSel = document.getElementById(monthId);
      if (!dSel.options.length) {
        for (var d = 1; d <= 31; d++) { var o = document.createElement('option'); o.value = String(d); o.textContent = String(d); dSel.appendChild(o); }
        TERM_MONTHS.forEach(function (m, i) { var o = document.createElement('option'); o.value = String(i + 1); o.textContent = m; mSel.appendChild(o); });
      }
      var parts = String(mmdd || '').split('-');
      if (parts.length === 2) { mSel.value = String(Number(parts[0])); dSel.value = String(Number(parts[1])); }
    }
    function termReadMd(dayId, monthId) {
      var m = Number(document.getElementById(monthId).value), d = Number(document.getElementById(dayId).value);
      return (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
    }
    function termMdValid(mmdd) {
      var p = mmdd.split('-'), m = Number(p[0]), d = Number(p[1]);
      return d >= 1 && d <= new Date(2024, m, 0).getDate(); // 2024 = ปีอธิกสุรทิน (รับ 29 ก.พ.)
    }
    function termMdLabel(mmdd) { var p = mmdd.split('-'); return Number(p[1]) + ' ' + TERM_MONTHS[Number(p[0]) - 1]; }
    function termCurrentMode() { return document.getElementById('termModeManual').checked ? 'manual' : 'auto'; }
    function termReadSchedule() {
      return {
        term1Start: termReadMd('t1Day', 't1Month'), term2Start: termReadMd('t2Day', 't2Month'),
        summerStart: termSummerOn ? termReadMd('tsDay', 'tsMonth') : ''
      };
    }
    function termSemLabel(t) { return (t.semester === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + t.semester) + ' ปีการศึกษา ' + t.year; }
    function termUpdateView() {
      var manual = termCurrentMode() === 'manual';
      document.getElementById('termAutoPanel').hidden = manual;
      document.getElementById('termManualPanel').hidden = !manual;
      document.getElementById('termSummerField').hidden = !termSummerOn;
      // ตัวเลือก "ภาคฤดูร้อน" ใน select ถูกเพิ่ม/เอาออกให้เองโดย applySummerVisibility() ใน api.js ตามสวิตช์เปิด/ปิดภาคฤดูร้อน
      if (!manual) {
        var sch = termReadSchedule();
        var prev = document.getElementById('termAutoPreview');
        if (!termMdValid(sch.term1Start) || !termMdValid(sch.term2Start) || (termSummerOn && !termMdValid(sch.summerStart))) { prev.textContent = 'วันที่ที่เลือกไม่มีอยู่จริงในเดือนนั้น'; return; }
        if (!(sch.term1Start < sch.term2Start)) { prev.textContent = 'วันเริ่มภาคเรียนที่ 2 ต้องอยู่หลังวันเริ่มภาคเรียนที่ 1'; return; }
        if (termSummerOn && !(sch.summerStart < sch.term1Start)) { prev.textContent = 'วันเริ่มภาคฤดูร้อนต้องอยู่ก่อนวันเริ่มภาคเรียนที่ 1'; return; }
        var now = trueCurrentAcademicTerm({ summerEnabled: termSummerOn, termSchedule: sch });
        prev.textContent = 'ถ้าใช้ตารางนี้ วันนี้จะได้: ' + termSemLabel(now) + ' · ภาคเรียนที่ 1 เริ่ม ' + termMdLabel(sch.term1Start) + ', ภาคเรียนที่ 2 เริ่ม ' + termMdLabel(sch.term2Start) + (termSummerOn ? ', ฤดูร้อนเริ่ม ' + termMdLabel(sch.summerStart) : '');
      }
    }
    async function loadCurTermSettings() {
      if (!document.getElementById('setCurYear')) return; // ตั้งแต่ 1.37: การ์ดนี้อยู่แท็บ "ทั่วไป" (Super Admin เท่านั้น) — ถูกลบจาก DOM ของเจ้าหน้าที่
      var s = await getSiteSettings();
      termSummerOn = s.summerEnabled !== false;
      var sch = termScheduleOf(s);
      var mode = (s.termMode === 'manual' || s.termMode === 'auto') ? s.termMode : ((s.currentAcademicYear && s.currentSemester) ? 'manual' : 'auto');
      document.getElementById('termModeAuto').checked = mode === 'auto';
      document.getElementById('termModeManual').checked = mode === 'manual';
      termFillMdSelects('t1Day', 't1Month', sch.term1Start);
      termFillMdSelects('t2Day', 't2Month', sch.term2Start);
      termFillMdSelects('tsDay', 'tsMonth', sch.summerStart || DEFAULT_TERM_SCHEDULE.summerStart);
      // ช่องกำหนดเอง: ถ้ายังไม่เคยตั้ง ให้เติมค่าตามภาคเรียนที่ระบบคำนวณได้ตอนนี้ไว้ให้แก้ต่อได้เลย
      var seed = (s.currentAcademicYear && s.currentSemester) ? { year: s.currentAcademicYear, semester: s.currentSemester } : trueCurrentAcademicTerm(s);
      document.getElementById('setCurYear').value = seed.year;
      document.getElementById('setCurSemester').value = (seed.semester === 'summer' && !termSummerOn) ? '2' : seed.semester;
      termUpdateView();
    }
    if (document.getElementById('curTermForm')) {
      ['t1Day', 't1Month', 't2Day', 't2Month', 'tsDay', 'tsMonth'].forEach(function (id) { document.getElementById(id).addEventListener('change', termUpdateView); });
      ['termModeAuto', 'termModeManual'].forEach(function (id) { document.getElementById(id).addEventListener('change', termUpdateView); });
      document.getElementById('curTermForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('curTermError');
        errBox.hidden = true;
        var mode = termCurrentMode(), payload, msg, okLabel;
        if (mode === 'manual') {
          var yearVal = document.getElementById('setCurYear').value.trim();
          var semesterVal = document.getElementById('setCurSemester').value;
          if (!/^\d{4}$/.test(yearVal) || !semesterVal) { errBox.textContent = 'กรุณากรอกปีการศึกษา (ตัวเลข 4 หลัก เช่น 2569) และเลือกภาคเรียน'; errBox.hidden = false; return; }
          payload = { termMode: 'manual', currentAcademicYear: yearVal, currentSemester: semesterVal };
          msg = 'ยืนยันตั้งภาคเรียน/ปีการศึกษาปัจจุบันเองเป็น "' + (semesterVal === 'summer' ? 'ภาคฤดูร้อน' : 'ภาคเรียนที่ ' + semesterVal) + ' ปีการศึกษา ' + yearVal + '"? มีผลทั้งระบบทันที และจะไม่เปลี่ยนเองจนกว่าจะแก้ไขหรือสลับไปโหมดอัตโนมัติ';
          okLabel = 'ตั้งภาคเรียน/ปีการศึกษาปัจจุบันแล้ว';
        } else {
          var sch = termReadSchedule();
          if (!termMdValid(sch.term1Start) || !termMdValid(sch.term2Start) || (termSummerOn && !termMdValid(sch.summerStart))) { errBox.textContent = 'วันที่ที่เลือกไม่มีอยู่จริงในเดือนนั้น'; errBox.hidden = false; return; }
          if (!(sch.term1Start < sch.term2Start)) { errBox.textContent = 'วันเริ่มภาคเรียนที่ 2 ต้องอยู่หลังวันเริ่มภาคเรียนที่ 1'; errBox.hidden = false; return; }
          if (termSummerOn && !(sch.summerStart < sch.term1Start)) { errBox.textContent = 'วันเริ่มภาคฤดูร้อนต้องอยู่ก่อนวันเริ่มภาคเรียนที่ 1'; errBox.hidden = false; return; }
          payload = { termMode: 'auto', termSchedule: sch };
          msg = 'ยืนยันให้ระบบเปลี่ยนภาคเรียน/ปีการศึกษาอัตโนมัติตามวันที่? (ภาคเรียนที่ 1 เริ่ม ' + termMdLabel(sch.term1Start) + ', ภาคเรียนที่ 2 เริ่ม ' + termMdLabel(sch.term2Start) + (termSummerOn ? ', ฤดูร้อนเริ่ม ' + termMdLabel(sch.summerStart) : '') + ') — วันนี้จะได้ ' + termSemLabel(trueCurrentAcademicTerm({ summerEnabled: termSummerOn, termSchedule: sch }));
          okLabel = 'ตั้งให้เปลี่ยนภาคเรียนอัตโนมัติแล้ว';
        }
        var ok = await askConfirm(msg, 'ยืนยันการบันทึก');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () { return apiCall('adminUpdateSettings', payload); }, { successLabel: okLabel });
        if (r.ok) { resetSettingsCache(); loadCurTermSettings(); }
        else { errBox.textContent = r.error.message; errBox.hidden = false; }
      });
    }

    // ---------- "ข้อมูลหลัก" → ทำเนียบบุคลากร: เลือกว่าใครดูได้ (login / public / off) — ตั้งแต่ 1.32.101026, เฉพาะ Super Admin ----------
    async function loadDirectoryMode() {
      var sel = document.getElementById('setDirectoryMode');
      if (!sel) return; // การ์ดนี้ถูกลบออกจาก DOM สำหรับเจ้าหน้าที่ฝ่าย (super-admin-only)
      var s = await getSiteSettings();
      sel.value = s.directoryMode || 'login';
    }
    (function () {
      var sel = document.getElementById('setDirectoryMode');
      if (!sel) return;
      sel.addEventListener('change', async function () {
        var errBox = document.getElementById('directoryModeError');
        errBox.hidden = true;
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () {
          return apiCall('adminUpdateSettings', { directoryMode: sel.value });
        }, { successLabel: 'บันทึกแล้ว' });
        if (r.ok) {
          resetSettingsCache();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
          loadDirectoryMode();
        }
      });
    })();

    // ---------- "ระบบเว็บ" → ข้อมูลสำหรับพิมพ์บันทึกข้อความ (ระดับโรงเรียน) — ตั้งแต่ 1.28.091026: เฉพาะ Super Admin ----------
    // การ์ดนี้ถูกลบออกจาก DOM แล้วสำหรับเจ้าหน้าที่ฝ่ายวิชาการ (class="super-admin-only" — ดูบรรทัด 782-784) จึงต้องกัน null ไว้
    // เผื่อ loadMemoSettings() ถูกเรียกจาก tabLoaders.website ของเจ้าหน้าที่ด้วย (ไม่มี element ให้เซ็ตค่าเลย)
    async function loadMemoSettings() {
      if (!document.getElementById('setSchoolName')) return;
      var s = await getSiteSettings();
      document.getElementById('setSchoolName').value = s.schoolName || '';
      document.getElementById('setSchoolDistrict').value = s.schoolDistrict || '';
      document.getElementById('setSchoolProvince').value = s.schoolProvince || '';
      document.getElementById('setMemoDirectorName').value = s.memoDirectorName || '';
      var dah = document.getElementById('dirAutoHint'), da = s.signers && s.signers.director && s.signers.director.auto; // 2.38.2
      if (dah) dah.innerHTML = da ? '<i class="fa-solid fa-user-check" aria-hidden="true"></i> จากบัญชี: <b>' + escapeHtml(da) + '</b>' : '<i class="fa-solid fa-circle-info" aria-hidden="true"></i> ยังไม่มีบัญชีผู้บริหารตำแหน่ง "ผู้อำนวยการ"';
      document.getElementById('setMemoDirectorPosition').value = s.memoDirectorPosition || '';
    }
    if (isSuperAdminSession) {
      document.getElementById('memoSettingsForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('memoSettingsError');
        errBox.hidden = true;
        var ok = await askConfirm('ยืนยันบันทึกข้อมูลสำหรับพิมพ์บันทึกข้อความ?', 'ยืนยันการบันทึก');
        if (!ok) return;
        var payload = {
          schoolName: document.getElementById('setSchoolName').value.trim(),
          schoolDistrict: document.getElementById('setSchoolDistrict').value.trim(),
          schoolProvince: document.getElementById('setSchoolProvince').value.trim(),
          memoDirectorName: document.getElementById('setMemoDirectorName').value.trim(),
          memoDirectorPosition: document.getElementById('setMemoDirectorPosition').value.trim()
        };
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () {
          return apiCall('adminUpdateSettings', payload);
        }, { successLabel: 'บันทึกข้อมูลสำหรับพิมพ์บันทึกข้อความแล้ว' });
        if (r.ok) {
          resetSettingsCache();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
        }
      });
    }

    // ---------- "ระบบเว็บ" → ชื่อผู้ลงนามตามฝ่าย (ตั้งแต่ 1.28.091026) ----------
    // เจ้าหน้าที่ฝ่ายวิชาการ (staff): ล็อกไว้ที่ฝ่ายตัวเอง (session.department) เปลี่ยนฝ่ายไม่ได้ — ถ้ายังไม่ได้ตั้งฝ่ายให้ตัวเอง
    // (department ว่าง) จะปิดฟอร์มไว้พร้อมข้อความแจ้งให้ติดต่อ Super Admin (ตรงกับสิทธิ์จริงฝั่ง Worker — requireDepartmentManager)
    // Super Admin: เลือกฝ่ายจากดรอปดาวน์ได้ทุกฝ่าย เปลี่ยนฝ่ายแล้วโหลดชื่อผู้ลงนามของฝ่ายนั้นมาแสดงใหม่ทันที
    // 2.38.0: เลือกชื่อจากรายชื่อในระบบ (ยังพิมพ์เองได้) + ปุ่มใส่ตำแหน่งตามตัวอย่างของกลุ่มที่เลือก
    var DSG = { people: null };
    async function dsgLoadPeople() {
      if (!DSG.people) { try { DSG.people = (await apiCall('deptSignerPeople', {})).people || []; } catch (e) { DSG.people = []; } }
      var ex = DSG.people.filter(function (p) { return p.exec; }), ot = DSG.people.filter(function (p) { return !p.exec; });
      var og = function (lab, arr) { return arr.length ? '<optgroup label="' + lab + '">' + arr.map(function (p) { return '<option value="' + escapeHtml(p.name) + '">' + escapeHtml(p.name) + '</option>'; }).join('') + '</optgroup>' : ''; };
      document.querySelectorAll('#deptSignersForm .dsg-pick').forEach(function (sel) {
        var dep = /Deputy/.test(sel.getAttribute('data-dsg-for'));
        sel.innerHTML = '<option value="">+ เลือกจากรายชื่อในระบบ</option>' + (dep ? og('ผู้บริหาร', ex) + og('ครูและบุคลากร', ot) : og('ครูและบุคลากร', ot) + og('ผู้บริหาร', ex));
        sel.hidden = !DSG.people.length;
      });
    }
    function dsgPaintSug(dept) {
      var lab = dept ? groupLabel(dept) : '';
      var one = function (k, txt) {
        var box = document.querySelector('#deptSignersForm [data-dsg-sug="' + k + '"]'); if (!box) return;
        box.innerHTML = lab ? '<button type="button" class="dsg-chip" data-dsg-put="' + k + '" data-dsg-val="' + escapeHtml(txt) + '"><i class="fa-solid fa-paste" aria-hidden="true"></i> ใส่ตามตัวอย่าง: ' + escapeHtml(txt) + '</button>' : '';
      };
      one('head', 'หัวหน้า' + lab); one('deputy', 'รองผู้อำนวยการ' + lab);
    }
    document.getElementById('deptSignersForm').addEventListener('change', function (e) {
      var sel = e.target.closest('.dsg-pick'); if (!sel || !sel.value) return;
      var inp = document.getElementById(sel.getAttribute('data-dsg-for')); if (inp && !inp.disabled) inp.value = sel.value; sel.value = '';
    });
    document.getElementById('deptSignersForm').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dsg-put]'); if (!b) return;
      var inp = document.getElementById(b.getAttribute('data-dsg-put') === 'head' ? 'setDeptHeadPosition' : 'setDeptDeputyPosition');
      if (inp && !inp.disabled) { inp.value = b.getAttribute('data-dsg-val'); inp.focus(); }
    });
    function fillDeptSignersFields(dept, s) {
      dsgPaintSug(dept); dsgLoadPeople();
      // 2.38.2: ชื่อจากบัญชีผู้ใช้ (ช่องชื่อ = ผู้ลงนามแทน)
      var A = (s.signers && s.signers.groups && s.signers.groups[dept]) || {};
      var auto = function (k, nm, how) { var el = document.querySelector('#deptSignersForm [data-sg-auto="' + k + '"]'); if (el) el.innerHTML = nm ? '<i class="fa-solid fa-user-check" aria-hidden="true"></i> จากบัญชี: <b>' + escapeHtml(nm) + '</b>' : '<i class="fa-solid fa-circle-info" aria-hidden="true"></i> ยังไม่มีในบัญชี — ' + how; };
      auto('head', A.headAuto, 'ติ๊ก "หัวหน้ากลุ่มบริหารงาน" ในบัญชีครูที่สังกัดกลุ่มนี้');
      auto('deputy', A.depAuto, 'เลือก "ดูแลกลุ่มบริหารงาน" ในบัญชีรองผู้อำนวยการ');
      var signer = (s.departmentSigners && s.departmentSigners[dept]) || {};
      document.getElementById('setDeptHeadName').value = signer.headName || '';
      document.getElementById('setDeptHeadPosition').value = signer.headPosition || '';
      document.getElementById('setDeptDeputyName').value = signer.deputyName || '';
      document.getElementById('setDeptDeputyPosition').value = signer.deputyPosition || '';
    }
    function setDeptSignersFormDisabled(disabled) {
      document.querySelectorAll('#deptSignersForm input, #deptSignersForm select.dsg-pick, #deptSignersForm button[type="submit"], #deptSignersForm .dsg-chip').forEach(function (el) { el.disabled = disabled; });
    }
    async function loadDeptSigners() {
      var s = await getSiteSettings();
      var sel = document.getElementById('deptSignersDept');
      var deptFieldWrap = document.getElementById('deptSignersDeptFieldWrap');
      var errBox = document.getElementById('deptSignersError');
      errBox.hidden = true;
      if (isSuperAdminSession) {
        deptFieldWrap.hidden = false;
        var depts = s.departments || [];
        var current = sel.value;
        sel.innerHTML = depts.length > 0
          ? depts.map(function (d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(groupLabel(d)) + '</option>'; }).join('')
          : '<option value="">— ยังไม่มีกลุ่มบริหารงานในระบบ —</option>';
        if (current && depts.indexOf(current) !== -1) sel.value = current;
        setDeptSignersFormDisabled(depts.length === 0);
        fillDeptSignersFields(sel.value, s);
      } else {
        deptFieldWrap.hidden = true;
        var myDept = session.department || '';
        if (!myDept) {
          setDeptSignersFormDisabled(true);
          errBox.textContent = 'คุณยังไม่ได้ถูกตั้งกลุ่มบริหารงาน กรุณาติดต่อผู้ดูแลระบบ เพื่อตั้งกลุ่มบริหารงานให้บัญชีนี้ก่อน จึงจะตั้งชื่อผู้ลงนามของกลุ่มได้';
          errBox.hidden = false;
          return;
        }
        setDeptSignersFormDisabled(false);
        fillDeptSignersFields(myDept, s);
      }
    }
    if (isSuperAdminSession) {
      document.getElementById('deptSignersDept').addEventListener('change', async function () {
        fillDeptSignersFields(this.value, await getSiteSettings());
      });
    }
    document.getElementById('deptSignersForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errBox = document.getElementById('deptSignersError');
      errBox.hidden = true;
      var dept = isSuperAdminSession ? document.getElementById('deptSignersDept').value : (session.department || '');
      if (!dept) { errBox.textContent = 'ไม่พบกลุ่มบริหารงานที่จะบันทึก'; errBox.hidden = false; return; }
      var ok = await askConfirm('ยืนยันบันทึกชื่อผู้ลงนามของ "' + groupLabel(dept) + '"?', 'ยืนยันการบันทึก');
      if (!ok) return;
      var payload = {
        department: dept,
        headName: document.getElementById('setDeptHeadName').value.trim(),
        headPosition: document.getElementById('setDeptHeadPosition').value.trim(),
        deputyName: document.getElementById('setDeptDeputyName').value.trim(),
        deputyPosition: document.getElementById('setDeptDeputyPosition').value.trim()
      };
      var r = await withProgress('กำลังบันทึก', function () {
        return apiCall('adminSetDepartmentSigners', payload);
      }, { successLabel: 'บันทึกชื่อผู้ลงนามแล้ว' });
      if (r.ok) {
        resetSettingsCache();
      } else {
        errBox.textContent = r.error.message;
        errBox.hidden = false;
      }
    });

    // ---------- "ระบบเว็บ" → หัวเรื่องบันทึกข้อความ (memo_subjects) — ตั้งแต่ 1.28.091026 ----------
    // เจ้าหน้าที่เห็น/จัดการได้เฉพาะหัวเรื่องของฝ่ายตัวเอง (ฝั่ง Worker กรองให้แล้วที่ adminListMemoSubjects) Super Admin เห็นทุกฝ่าย
    var currentMemoSubjects = [];
    var msAllCategories = [];
    async function loadMemoSubjects() {
      var wrap = document.getElementById('memoSubjectListWrap');
      try {
        currentMemoSubjects = await apiCall('adminListMemoSubjects', {});
        renderMemoSubjectList();
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }
    function renderMemoSubjectList() {
      var wrap = document.getElementById('memoSubjectListWrap');
      if (currentMemoSubjects.length === 0) {
        var emptyMsg = isSuperAdminSession
          ? 'ยังไม่มีหัวเรื่องบันทึกข้อความในระบบ'
          : (session.department ? 'กลุ่มบริหารงานของคุณยังไม่มีหัวเรื่องบันทึกข้อความ — กด "เพิ่มหัวเรื่อง" เพื่อสร้างได้เลย' : 'คุณยังไม่ได้ถูกตั้งกลุ่มบริหารงาน กรุณาติดต่อผู้ดูแลระบบ ก่อนจึงจะสร้างหัวเรื่องได้');
        wrap.innerHTML = '<div class="empty-state">' + escapeHtml(emptyMsg) + '</div>';
        return;
      }
      var html = '';
      currentMemoSubjects.forEach(function (m) {
        html += '<div class="event-list-item">' +
          '<div style="flex:1 1 220px; min-width:220px;">' +
            '<div class="sub-item-title">' + escapeHtml(m.subject) + '</div>' +
            '<div class="sub-item-meta">' + escapeHtml(groupLabel(m.department)) + ' · ผูกประเภทงาน ' + m.categoryIds.length + ' รายการ</div>' +
          '</div>' +
          '<button class="btn btn-ghost btn-sm" data-ms-edit="' + m.id + '">แก้ไข</button>' +
          '<button class="btn btn-danger btn-sm" data-ms-delete="' + m.id + '" data-ms-name="' + escapeHtml(m.subject) + '">ลบ</button>' +
        '</div>';
      });
      wrap.innerHTML = html;
      wrap.querySelectorAll('[data-ms-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () { openMemoSubjectModal(btn.getAttribute('data-ms-edit')); });
      });
      wrap.querySelectorAll('[data-ms-delete]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var ok = await askConfirm('ยืนยันลบหัวเรื่องบันทึกข้อความ "' + btn.getAttribute('data-ms-name') + '"? ครูที่เคยใช้หัวเรื่องนี้จะยังพิมพ์บันทึกเดิมที่ปริ้นไปแล้วได้ตามปกติ แค่เลือกหัวเรื่องนี้ใหม่ไม่ได้อีก', 'ยืนยันการลบหัวเรื่อง');
          if (!ok) return;
          var r = await withProgress('กำลังลบ', function () {
            return apiCall('adminDeleteMemoSubject', { subjectId: btn.getAttribute('data-ms-delete') });
          }, { successLabel: 'ลบหัวเรื่องแล้ว' });
          if (r.ok) loadMemoSubjects();
        });
      });
    }
    async function ensureMsCategoriesLoaded() {
      try { msAllCategories = await apiCall(isSuperAdminSession ? 'adminListWorkCategories' : 'hubListWorkCategories', {}); } catch (e) { msAllCategories = []; }
      return msAllCategories;
    }
    // กรองประเภทงานให้เหลือเฉพาะที่ฝ่ายนี้จัดการได้ (ไม่ผูกฝ่ายใด = ทุกฝ่ายเลือกได้, ผูกฝ่ายนี้ = เลือกได้, ผูกฝ่ายอื่น = ไม่แสดง)
    // ตรงกับ categoryVisibleToActor ฝั่ง Worker (util.js) — ป้องกันเจ้าหน้าที่ผูกหัวเรื่องของฝ่ายตัวเองกับประเภทงานฝ่ายอื่น
    function renderMsCategoryCheckboxes(checkedIds) {
      var box = document.getElementById('msCategoryCheckboxes');
      var deptVal = isSuperAdminSession ? document.getElementById('msDepartment').value : (session.department || '');
      var visible = msAllCategories.filter(function (c) { return !c.department || c.department === deptVal; });
      if (visible.length === 0) {
        box.innerHTML = '<div class="hint">ไม่พบประเภทงานที่เลือกได้สำหรับกลุ่มบริหารงานนี้ — ไปเพิ่ม/ผูกกลุ่มบริหารงานของประเภทงานที่แท็บ "ทั่วไป" ก่อน</div>';
        return;
      }
      box.innerHTML = visible.map(function (c) {
        var checked = checkedIds && checkedIds.indexOf(c.id) !== -1 ? ' checked' : '';
        return '<label style="display:flex; align-items:center; gap:8px; font-weight:500; padding:6px 2px;">' +
          '<input type="checkbox" class="ms-cat-cb" value="' + c.id + '" style="width:auto;"' + checked + ' />' +
          '<span>' + escapeHtml(c.name) + (c.department ? ' <span class="cat-dept-badge"' + deptColorAttr(c.department) + '>' + escapeHtml(groupLabel(c.department)) + '</span>' : '') + '</span>' +
        '</label>';
      }).join('');
    }
    var memoSubjectModalEl = document.getElementById('memoSubjectModal');
    var msEditTarget = null;
    async function openMemoSubjectModal(subjectId) {
      document.getElementById('memoSubjectError').hidden = true;
      await ensureMsCategoriesLoaded();
      msEditTarget = subjectId ? currentMemoSubjects.filter(function (m) { return m.id === subjectId; })[0] : null;
      document.getElementById('msEditId').value = subjectId || '';
      document.getElementById('memoSubjectModalTitle').textContent = msEditTarget ? 'แก้ไขหัวเรื่องบันทึกข้อความ' : 'เพิ่มหัวเรื่องบันทึกข้อความ';
      document.getElementById('msSubmitBtn').textContent = msEditTarget ? 'บันทึกการแก้ไข' : 'เพิ่มหัวเรื่อง';
      document.getElementById('msSubject').value = msEditTarget ? msEditTarget.subject : '';
      document.getElementById('msDefaultBody').value = msEditTarget ? msEditTarget.defaultBody : '';
      var deptWrap = document.getElementById('msDeptFieldWrap');
      var deptSel = document.getElementById('msDepartment');
      if (isSuperAdminSession) {
        deptWrap.hidden = false;
        var s = await getSiteSettings();
        var depts = s.departments || [];
        deptSel.innerHTML = depts.length > 0
          ? depts.map(function (d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(groupLabel(d)) + '</option>'; }).join('')
          : '<option value="">— ยังไม่มีกลุ่มบริหารงานในระบบ —</option>';
        deptSel.value = msEditTarget ? msEditTarget.department : (deptSel.options[0] ? deptSel.options[0].value : '');
        // แก้ไขหัวเรื่องเดิมแล้วเปลี่ยนฝ่ายเจ้าของไม่ได้ (เลี่ยงความสับสนเรื่องสิทธิ์จัดการที่เปลี่ยนไปกลางทาง) — จะย้ายฝ่ายต้องลบแล้วสร้างใหม่
        deptSel.disabled = !!msEditTarget;
      } else {
        deptWrap.hidden = true;
      }
      renderMsCategoryCheckboxes(msEditTarget ? msEditTarget.categoryIds : []);
      showModalEl(memoSubjectModalEl);
    }
    document.getElementById('openCreateMemoSubjectBtn').addEventListener('click', function () {
      if (!isSuperAdminSession && !session.department) {
        showToast('คุณยังไม่ได้ถูกตั้งกลุ่มบริหารงาน กรุณาติดต่อผู้ดูแลระบบ ก่อน', true);
        return;
      }
      openMemoSubjectModal(null);
    });
    document.getElementById('memoSubjectModalClose').addEventListener('click', function () { hideModalEl(memoSubjectModalEl); });
    document.getElementById('memoSubjectModalCloseX').addEventListener('click', function () { hideModalEl(memoSubjectModalEl); });
    if (isSuperAdminSession) {
      document.getElementById('msDepartment').addEventListener('change', function () {
        renderMsCategoryCheckboxes(msEditTarget ? msEditTarget.categoryIds : []);
      });
    }
    document.getElementById('memoSubjectForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errBox = document.getElementById('memoSubjectError');
      errBox.hidden = true;
      var subjectId = document.getElementById('msEditId').value;
      var department = isSuperAdminSession ? document.getElementById('msDepartment').value : (session.department || '');
      if (!department) { errBox.textContent = 'ไม่พบกลุ่มบริหารงาน'; errBox.hidden = false; return; }
      var categoryIds = Array.from(document.querySelectorAll('.ms-cat-cb:checked')).map(function (cb) { return cb.value; });
      if (categoryIds.length === 0) { errBox.textContent = 'กรุณาเลือกประเภทงานที่เกี่ยวข้องอย่างน้อย 1 รายการ'; errBox.hidden = false; return; }
      var payload = {
        subject: document.getElementById('msSubject').value.trim(),
        defaultBody: document.getElementById('msDefaultBody').value.trim(),
        categoryIds: categoryIds
      };
      if (!subjectId) payload.department = department; else payload.subjectId = subjectId;
      var ok = await askConfirm(subjectId ? 'ยืนยันบันทึกการแก้ไขหัวเรื่องนี้?' : 'ยืนยันเพิ่มหัวเรื่องบันทึกข้อความนี้?', 'ยืนยันการบันทึก');
      if (!ok) return;
      var r = await withProgress('กำลังบันทึก', function () {
        return apiCall(subjectId ? 'adminUpdateMemoSubject' : 'adminCreateMemoSubject', payload);
      }, { successLabel: subjectId ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มหัวเรื่องแล้ว' });
      if (r.ok) {
        hideModalEl(memoSubjectModalEl);
        loadMemoSubjects();
      } else {
        errBox.textContent = r.error.message;
        errBox.hidden = false;
      }
    });

    // ---------- "ระบบเว็บ" → ตำแหน่ง/กลุ่มสาระการเรียนรู้ของครู (ตั้งแต่ 1.25.081026) ----------
    var teacherInfoModal = document.getElementById('teacherInfoModal');
    var teacherInfoEditTarget = null;
    // ตั้งแต่ 1.31.091026: "ตำแหน่ง" และ "กลุ่มสาระการเรียนรู้" เลือกจากดร็อปดาวน์แทนการพิมพ์เอง (เรียงตามลำดับวิทยฐานะ / 8 กลุ่มสาระฯ ตามหลักสูตรแกนกลาง)
    // ค่าเดิมที่เคยพิมพ์เองไว้ก่อนหน้า (ไม่อยู่ในรายการ) จะถูกเพิ่มเป็นตัวเลือกพิเศษ "(ค่าเดิม) …" เพื่อไม่ให้ค่าหายเงียบๆ ตอนเปิดแก้ไข
    // 1.94: ตัวเลือกตำแหน่งมาจากตั้งค่า (settings.teacherPositions — Super Admin เพิ่ม/ลบ/เรียงได้ในการ์ด "ตัวเลือกตำแหน่ง")
    var TEACHER_POSITIONS = ['ครูผู้ช่วย', 'ครู', 'ครูชำนาญการ', 'ครูชำนาญการพิเศษ', 'ครูเชี่ยวชาญ', 'ครูเชี่ยวชาญพิเศษ'];
    getSiteSettings().then(function (st) { if (st && Array.isArray(st.teacherPositions) && st.teacherPositions.length) TEACHER_POSITIONS = st.teacherPositions.slice(); }).catch(function () {});
    var SUBJECT_GROUPS = ['ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'สุขศึกษาและพลศึกษา', 'ศิลปะ', 'การงานอาชีพ', 'ภาษาต่างประเทศ', 'กิจกรรมพัฒนาผู้เรียน'];
    function fillSelectOptions(selectEl, options, current) {
      var html = '<option value="">— ยังไม่ระบุ —</option>' + options.map(function (o) { return '<option value="' + escapeHtml(o) + '">' + escapeHtml(o) + '</option>'; }).join('');
      if (current && options.indexOf(current) === -1) html += '<option value="' + escapeHtml(current) + '">(ค่าเดิม) ' + escapeHtml(current) + '</option>';
      selectEl.innerHTML = html;
      selectEl.value = current || '';
    }
    // ตั้งแต่ 1.26.081026: เจ้าหน้าที่แก้ "ตำแหน่ง/กลุ่มสาระการเรียนรู้" ของตัวเองได้เองแล้ว (ดู adminSetTeacherAcademicInfo
    // ฝั่ง Worker — self-edit carve-out) แต่ยังแก้ให้เจ้าหน้าที่คนอื่นไม่ได้เหมือนเดิม (สงวนไว้เฉพาะ Super Admin) จึงต้องกรอง
    // ปุ่ม "แก้ไข" ในตารางนี้ให้ตรงกับสิทธิ์จริงฝั่ง Worker ไม่ให้กดแล้วเจอ error เปล่าๆ — ครู (role='teacher') จัดการได้โดย
    // เจ้าหน้าที่ทุกคนเหมือนเดิม (assertManageableTarget อนุญาตอยู่แล้ว)
    // ป้ายหัวหน้ากลุ่มสาระฯ / หัวหน้าฝ่าย (ตั้งแต่ 1.32.101026)
    function headRolesText(u) {
      var hr = u.headRoles || [], out = [];
      if (hr.indexOf('subject') !== -1) out.push('หัวหน้ากลุ่มสาระฯ');
      if (hr.indexOf('dept') !== -1) out.push('หัวหน้ากลุ่มบริหารงาน');
      if (u.role === 'executive') depGroupsOf(u.id).forEach(function (d) { out.push('รองฯ ' + groupLabel(d)); }); // 2.38.2
      return out.length ? out.map(function (x) { return '<span class="badge badge-admin">' + x + '</span>'; }).join(' ') : '<span class="hint">—</span>';
    }
    var EXEC_POSITIONS = ['ผู้อำนวยการ', 'รองผู้อำนวยการ'];
    // 2.38.2: รองผู้อำนวยการดูแลกลุ่มบริหารงาน (settings.deputyGroups = { กลุ่ม: userId })
    var DEPG = null;
    function depGroupsOf(id) { var m = DEPG || ((_settingsCache && _settingsCache.deputyGroups) || {}); return Object.keys(m).filter(function (d) { return m[d] === id; }); }
    async function paintDepGroups(u) {
      var f = document.getElementById('teacherInfoDepGroupsField'), box = document.getElementById('teacherInfoDepGroups');
      var on = u.role === 'executive' && document.getElementById('teacherInfoPosition').value === 'รองผู้อำนวยการ';
      f.hidden = !on; if (!on) return;
      var stc = _settingsCache || await getSiteSettings().catch(function () { return {}; }) || {};
      var m = DEPG || stc.deputyGroups || {}, depts = stc.departments || [], nm = {};
      allUsers.forEach(function (x) { nm[x.id] = x.name; });
      box.innerHTML = depts.length ? depts.map(function (d) {
        var cur = m[d], mine = cur === u.id, other = cur && !mine && nm[cur];
        return '<label class="dep-ck"><input type="checkbox" value="' + escapeHtml(d) + '"' + (mine ? ' checked' : '') + ' data-other="' + escapeHtml(other || '') + '" /> ' + escapeHtml(groupLabel(d)) + (other ? ' <small class="hint">(ตอนนี้: ' + escapeHtml(other) + ')</small>' : '') + '</label>';
      }).join('') : '<p class="hint">ยังไม่มีกลุ่มบริหารงาน</p>';
    }
    document.getElementById('teacherInfoPosition').addEventListener('change', function () { if (teacherInfoEditTarget) paintDepGroups(teacherInfoEditTarget); });
    // ---------- 1.94: การ์ด "ตัวเลือกตำแหน่ง" (Super Admin) ----------
    (function posOptCard() {
      if (!document.getElementById('posOptCard')) return; // ไม่ใช่ Super Admin (การ์ดถูกลบออกจาก DOM)
      var DEF = ['ครูผู้ช่วย', 'ครู', 'ครูชำนาญการ', 'ครูชำนาญการพิเศษ', 'ครูเชี่ยวชาญ', 'ครูเชี่ยวชาญพิเศษ'];
      var saved = DEF.slice(), cur = DEF.slice();
      function inUse(p) { return (allUsers || []).filter(function (u) { return u.position === p && u.role !== 'executive'; }).length; }
      function render() {
        document.getElementById('posOptList').innerHTML = cur.map(function (p, i) {
          var n = inUse(p);
          return '<div class="pos-opt-row"><span class="pos-opt-no">' + (i + 1) + '</span><span class="pos-opt-name">' + escapeHtml(p) + (n ? ' <small class="hint">ใช้อยู่ ' + n + ' คน</small>' : '') + '</span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-pos-mv="-1" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="เลื่อนขึ้น"><i class="fas fa-arrow-up" aria-hidden="true"></i></button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-pos-mv="1" data-i="' + i + '"' + (i === cur.length - 1 ? ' disabled' : '') + ' aria-label="เลื่อนลง"><i class="fas fa-arrow-down" aria-hidden="true"></i></button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-pos-rm="' + i + '" aria-label="ลบ ' + escapeHtml(p) + '"><i class="fas fa-xmark" aria-hidden="true"></i></button></div>';
        }).join('') || '<div class="hint">ยังไม่มีตัวเลือก</div>';
        document.getElementById('posOptSave').disabled = JSON.stringify(cur) === JSON.stringify(saved);
      }
      getSiteSettings().then(function (st) { if (st && Array.isArray(st.teacherPositions) && st.teacherPositions.length) { saved = st.teacherPositions.slice(); cur = saved.slice(); } render(); }).catch(render);
      document.getElementById('posOptList').addEventListener('click', function (e) {
        var mv = e.target.closest('[data-pos-mv]'), rm = e.target.closest('[data-pos-rm]');
        if (mv) { var i = +mv.getAttribute('data-i'), j = i + (+mv.getAttribute('data-pos-mv')); var t = cur[i]; cur[i] = cur[j]; cur[j] = t; render(); }
        if (rm) { cur.splice(+rm.getAttribute('data-pos-rm'), 1); render(); }
      });
      function add() {
        var inp = document.getElementById('posOptNew'), v = inp.value.replace(/\s+/g, ' ').trim(), eb = document.getElementById('posOptError');
        eb.hidden = true;
        if (!v) return;
        if (cur.indexOf(v) !== -1) { eb.textContent = 'มีตำแหน่ง "' + v + '" อยู่แล้ว'; eb.hidden = false; return; }
        cur.push(v); inp.value = ''; render();
      }
      document.getElementById('posOptAdd').addEventListener('click', add);
      document.getElementById('posOptNew').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      document.getElementById('posOptReset').addEventListener('click', function () { cur = DEF.slice(); render(); });
      document.getElementById('posOptSave').addEventListener('click', async function () {
        var eb = document.getElementById('posOptError'); eb.hidden = true;
        if (!cur.length) { eb.textContent = 'ต้องมีตัวเลือกอย่างน้อย 1 รายการ'; eb.hidden = false; return; }
        if (!(await askConfirm('บันทึกตัวเลือกตำแหน่ง ' + cur.length + ' รายการ?<br>' + cur.map(escapeHtml).join(' · '), 'ยืนยันตัวเลือกตำแหน่ง'))) return;
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSettings', { teacherPositions: cur }); }, { successLabel: 'บันทึกตัวเลือกตำแหน่งแล้ว' });
        if (r.ok) { saved = cur.slice(); TEACHER_POSITIONS = cur.slice(); resetSettingsCache(); render(); }
        else { eb.textContent = r.error.message; eb.hidden = false; }
      });
    })();
    function canEditTeacherInfo(u) { return isSuperAdminSession || u.role === 'teacher' || u.id === session.id; }
    function renderTeacherInfoTable() {
      var wrap = document.getElementById('teacherInfoTableWrap');
      var q = (document.getElementById('teacherInfoSearch').value || '').trim().toLowerCase();
      // ตั้งแต่ 1.25.081026 (แก้ตามที่ผู้ใช้แจ้ง): รวมเจ้าหน้าที่ฝ่ายวิชาการที่มีหน้าฮับ (role='admin' + hasHub) ด้วย ไม่ใช่แค่ role==='teacher'
      var teachers = allUsers.filter(function (u) { return (u.role === 'teacher' || u.role === 'executive' || (u.role === 'admin' && u.hasHub)) && u.status === 'active'; });
      if (q) teachers = teachers.filter(function (u) { return u.name.toLowerCase().indexOf(q) !== -1; });
      if (teachers.length === 0) { wrap.innerHTML = '<div class="empty-state">ไม่พบรายชื่อ</div>'; return; }
      // 1.80: มือถือแสดงเป็นการ์ดรายคน (.mtable — ป้ายหัวข้อจาก data-label)
      var html = '<table class="mtable"><thead><tr><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>กลุ่มสาระการเรียนรู้</th><th>หัวหน้า</th><th></th></tr></thead><tbody>';
      teachers.forEach(function (u) {
        html += '<tr>' +
          '<td class="mt-title">' + escapeHtml(u.name) + (u.id === session.id ? ' <span class="hint">(คุณ)</span>' : '') + '</td>' +
          '<td data-label="ตำแหน่ง">' + (u.position ? escapeHtml(u.position) : '<span class="hint">ยังไม่ได้ตั้งค่า</span>') + '</td>' +
          '<td data-label="กลุ่มสาระฯ">' + (u.role === 'executive' ? '<span class="hint">—</span>' : (u.subjectGroup ? escapeHtml(u.subjectGroup) : '<span class="hint">ยังไม่ได้ตั้งค่า</span>')) + '</td>' +
          '<td data-label="หัวหน้า">' + headRolesText(u) + '</td>' +
          '<td class="mt-act">' + (canEditTeacherInfo(u)
            ? '<button class="btn btn-ghost btn-sm" data-edit-teacher-info="' + u.id + '">แก้ไข</button>'
            : '<span class="hint">ไม่มีสิทธิ์จัดการบัญชีนี้</span>') + '</td>' +
        '</tr>';
      });
      html += '</tbody></table>';
      wrap.innerHTML = html;
      wrap.querySelectorAll('[data-edit-teacher-info]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var u = allUsers.filter(function (x) { return x.id === btn.getAttribute('data-edit-teacher-info'); })[0];
          if (!u) return;
          teacherInfoEditTarget = u;
          document.getElementById('teacherInfoTargetName').textContent = u.name;
          var isExec = u.role === 'executive';
          fillSelectOptions(document.getElementById('teacherInfoPosition'), isExec ? EXEC_POSITIONS : TEACHER_POSITIONS, u.position || '');
          fillSelectOptions(document.getElementById('teacherInfoSubjectGroup'), SUBJECT_GROUPS, u.subjectGroup || '');
          // ผู้บริหาร: ไม่มีกลุ่มสาระฯ/หัวหน้า | หัวหน้าฝ่าย: เฉพาะเจ้าหน้าที่ที่มีฝ่าย
          document.getElementById('teacherInfoSubjectGroupField').hidden = isExec;
          document.getElementById('teacherInfoHeadSubjectField').hidden = isExec;
          document.getElementById('teacherInfoHeadDeptField').hidden = !(u.role !== 'executive' && u.hasHub && u.department);
          document.getElementById('teacherInfoHeadSubject').checked = (u.headRoles || []).indexOf('subject') !== -1;
          document.getElementById('teacherInfoHeadDept').checked = (u.headRoles || []).indexOf('dept') !== -1;
          paintDepGroups(u);
          document.getElementById('teacherInfoModalError').hidden = true;
          showModalEl(teacherInfoModal);
        });
      });
    }
    async function loadTeacherAcademicInfo() {
      await ensureUsersLoaded();
      renderTeacherInfoTable();
    }
    document.getElementById('teacherInfoSearch').addEventListener('input', debounce(renderTeacherInfoTable, 200));
    document.getElementById('teacherInfoModalCloseX').addEventListener('click', function () { hideModalEl(teacherInfoModal); });
    document.getElementById('teacherInfoCancel').addEventListener('click', function () { hideModalEl(teacherInfoModal); });
    document.getElementById('teacherInfoForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!teacherInfoEditTarget) return;
      var errBox = document.getElementById('teacherInfoModalError');
      errBox.hidden = true;
      var dgF = document.getElementById('teacherInfoDepGroupsField'), dgSel = null;
      if (!dgF.hidden) {
        dgSel = []; var moves = [];
        dgF.querySelectorAll('input[type=checkbox]').forEach(function (c) { if (c.checked) { dgSel.push(c.value); if (c.getAttribute('data-other')) moves.push(groupLabel(c.value) + ' (เดิม: ' + c.getAttribute('data-other') + ')'); } });
        if (moves.length && !(await askConfirm('ย้ายรองผู้อำนวยการของ ' + moves.join(', ') + ' มาเป็น ' + teacherInfoEditTarget.name + '?', 'ยืนยันย้าย'))) return;
      }
      var r = await withProgress('กำลังบันทึก', function () {
        var pl = {
          userId: teacherInfoEditTarget.id,
          position: document.getElementById('teacherInfoPosition').value,
          subjectGroup: document.getElementById('teacherInfoSubjectGroup').value,
          headSubject: document.getElementById('teacherInfoHeadSubject').checked,
          headDept: document.getElementById('teacherInfoHeadDept').checked
        };
        if (dgSel) pl.depGroups = dgSel;
        return apiCall('adminSetTeacherAcademicInfo', pl);
      }, { successLabel: 'บันทึกแล้ว' });
      if (r.ok) {
        if (teacherInfoEditTarget.role === 'executive') { // 2.38.2: อัปเดตแผนที่รองฯ ในหน้านี้ + โหลดตั้งค่าใหม่ (ผู้ลงนาม)
          var m = Object.assign({}, DEPG || ((_settingsCache && _settingsCache.deputyGroups) || {})), uid = teacherInfoEditTarget.id;
          Object.keys(m).forEach(function (d) { if (m[d] === uid) delete m[d]; }); (r.data.depGroups || []).forEach(function (d) { m[d] = uid; }); DEPG = m;
        }
        resetSettingsCache();
        for (var i = 0; i < allUsers.length; i++) { if (allUsers[i].id === r.data.id) { allUsers[i] = r.data; break; } }
        renderTeacherInfoTable();
        hideModalEl(teacherInfoModal);
      } else {
        errBox.textContent = r.error.message;
        errBox.hidden = false;
      }
    });

    if (isSuperAdminSession) {
      document.getElementById('generalForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('generalError');
        errBox.hidden = true;
        var ok = await askConfirm('ยืนยันบันทึกชื่อเว็บไซต์ใหม่?', 'ยืนยันการบันทึก');
        if (!ok) return;
        var siteNameVal = document.getElementById('setSiteName').value.trim();
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () {
          return apiCall('adminUpdateSettings', { siteName: siteNameVal });
        }, { successLabel: 'บันทึกการตั้งค่าเรียบร้อยแล้ว' });
        if (r.ok) {
          resetSettingsCache();
          applyBranding();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
        }
      });

      var uploadAsset = async function (type, fileInputId, errorBoxId, previewId) {
        var errBox = document.getElementById(errorBoxId);
        errBox.hidden = true;
        var file = document.getElementById(fileInputId).files[0];
        if (!file) { errBox.textContent = 'กรุณาเลือกไฟล์รูปภาพก่อน'; errBox.hidden = false; return; }
        var label = { logo: 'โลโก้เว็บ', icon: 'ไอคอนเว็บ', logoWide: 'Banner เว็บไซต์' }[type];
        var ok = await askConfirm('ยืนยันเปลี่ยน' + label + 'เป็นไฟล์นี้? (ระบบจะปรับขนาดรูปให้อัตโนมัติ)', 'ยืนยันการอัปโหลด');
        if (!ok) return;
        var maxSize = type === 'icon' ? 128 : type === 'logoWide' ? 900 : 480; // ไอคอนย่อเล็กกว่าโลโก้ เพราะแสดงเป็นจุดกลมเล็กๆ · โลโก้แบบยาวด้านยาวสุด 900 px
        var r = await withProgress('กำลังอัปโหลด' + label, async function (p) {
          p.setLabel('กำลังปรับขนาดรูป...');
          var resized = (type === 'logoWide' && logoWidePending) ? logoWidePending : await resizeImageToBase64(file, maxSize);
          p.setLabel('กำลังอัปโหลดขึ้นเซิร์ฟเวอร์...');
          return apiCall('adminUpdateSiteAsset', { type: type, fileBase64: resized.base64, mimeType: resized.mimeType });
        }, { successLabel: 'อัปโหลดสำเร็จ (ปรับขนาดรูปให้อัตโนมัติแล้ว)', retry: true });
        if (r.ok) {
          _settingsCache = r.data;
          renderAssetPreview(previewId, type === 'icon' ? r.data.iconDataUrl : type === 'logoWide' ? r.data.logoWideDataUrl : r.data.logoDataUrl);
          if (type === 'logoWide') { document.getElementById('logoWideRemoveBtn').hidden = false; logoWidePending = null; document.getElementById('setTopbarShowName').checked = r.data.topbarShowName !== false; syncWidePreviewName(); }
          applyBranding();
          document.getElementById(fileInputId).value = '';
          document.getElementById(type + 'UploadBtn').disabled = true;
          document.getElementById(type + 'FileName').textContent = 'อัปโหลดแล้ว — เลือกรูปใหม่ได้ทุกเมื่อ';
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
        }
      };
      document.getElementById('setMemoEnabled').addEventListener('change', async function () {
        var cb = document.getElementById('setMemoEnabled');
        var nextVal = cb.checked;
        var ok = await askConfirm(
          nextVal ? 'ยืนยันเปิดใช้งาน "จัดทำบันทึกข้อความ"? เมนูและแท็บที่เกี่ยวข้องจะกลับมาแสดงสำหรับทุกบัญชี'
                  : 'ยืนยันปิดใช้งาน "จัดทำบันทึกข้อความ"? เมนู/ปุ่มจัดทำบันทึกข้อความ แท็บข้อมูลกลุ่มบริหารงาน และการ์ดข้อมูลพิมพ์บันทึกข้อความจะถูกซ่อนสำหรับทุกบัญชี',
          'ยืนยันการเปลี่ยนแปลง'
        );
        if (!ok) { cb.checked = !nextVal; return; }
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () {
          return apiCall('adminUpdateSettings', { memoEnabled: nextVal });
        }, { successLabel: 'บันทึกการตั้งค่าเรียบร้อยแล้ว' });
        if (r.ok) {
          resetSettingsCache();
          applyMemoFeatureVisibility(await getSiteSettings());
        } else {
          cb.checked = !nextVal;
          showToast(r.error.message, true);
        }
      });
      document.getElementById('setSummerEnabled').addEventListener('change', async function () {
        var cb = document.getElementById('setSummerEnabled');
        var nextVal = cb.checked;
        var ok = await askConfirm(
          nextVal ? 'ยืนยันเปิดใช้งานภาคฤดูร้อนในระบบ?' : 'ยืนยันปิดใช้งานภาคฤดูร้อนในระบบ? ตัวเลือกนี้จะถูกซ่อนออกจากช่องเลือกภาคเรียนทั้งหมด',
          'ยืนยันการเปลี่ยนแปลง'
        );
        if (!ok) { cb.checked = !nextVal; return; }
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () {
          return apiCall('adminUpdateSettings', { summerEnabled: nextVal });
        }, { successLabel: 'บันทึกการตั้งค่าเรียบร้อยแล้ว' });
        if (r.ok) {
          resetSettingsCache();
          applyBranding();
          loadCurTermSettings(); // ช่องวันเริ่มภาคฤดูร้อน/ตัวเลือกภาคฤดูร้อนในการ์ดภาคเรียนปัจจุบัน ขึ้นหรือซ่อนตามที่เพิ่งเปลี่ยน
        } else {
          cb.checked = !nextVal;
          showToast(r.error.message, true);
        }
      });
      // ปุ่มเลือกรูป (1.45.111026): เลือกแล้วแสดงตัวอย่างในกรอบทันที + เปิดปุ่มอัปโหลด
      ['icon', 'logo'].forEach(function (k) {
        var inp = document.getElementById(k + 'File');
        document.getElementById(k + 'PickBtn').addEventListener('click', function () { inp.click(); });
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0];
          document.getElementById(k + 'UploadBtn').disabled = !f;
          document.getElementById(k + 'FileName').textContent = f ? f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + ' KB) — กด "อัปโหลด" เพื่อใช้รูปนี้' : 'ยังไม่ได้เลือกไฟล์';
          if (f && /^image\//.test(f.type)) { var rd = new FileReader(); rd.onload = function () { renderAssetPreview(k + 'Preview', rd.result); }; rd.readAsDataURL(f); }
        });
      });
      document.getElementById('iconUploadBtn').addEventListener('click', function () { uploadAsset('icon', 'iconFile', 'iconError', 'iconPreview'); });
      document.getElementById('logoUploadBtn').addEventListener('click', function () { uploadAsset('logo', 'logoFile', 'logoError', 'logoPreview'); });
      document.getElementById('logoWideUploadBtn').addEventListener('click', function () { uploadAsset('logoWide', 'logoWideFile', 'logoWideError', 'logoWidePreview'); });
      // ---------- โลโก้แบบยาว: ย่อ/ครอปอัตโนมัติ (1.53.121026) ----------
      // อัตราส่วนตรง 6:1 (±4%) -> ย่อเป็น 960×160 ให้เลย · ไม่ตรง -> เปิดหน้าครอป (ลากเลื่อน + ซูม) ผลลัพธ์ PNG 960×160 พื้นหลังโปร่งใส
      var WIDE_W = 960, WIDE_H = 160; // กรอบปัจจุบันของหน้าครอป — 1.55 เปลี่ยนตามโหมด (Banner 960×160 / รูปหน้าเข้าสู่ระบบ 1080×360)
      var cropMode = 'wide';
      var CROP_MODES = {
        wide: { w: 960, h: 160, r: 6, title: 'จัด Banner ให้พอดีกรอบ', name: 'Banner', fill: 'เต็มกรอบ 6:1 (ตัดบน-ล่าง)', result: 'ตัวอย่างในแถบด้านบน (ขนาดจริง)', fileInput: 'logoWideFile' },
        login: { w: 1080, h: 360, r: 3, title: 'จัดรูปหน้าเข้าสู่ระบบให้พอดีกรอบ', name: 'รูปหน้าเข้าสู่ระบบ', fill: 'เต็มกรอบ 3:1', result: 'ตัวอย่างหน้าเข้าสู่ระบบ', fileInput: 'loginHeroFile' }
      };
      function setCropMode(mode) {
        var m = CROP_MODES[mode]; cropMode = mode; WIDE_W = m.w; WIDE_H = m.h;
        document.getElementById('logoCropTitle').textContent = m.title;
        document.getElementById('logoCropFillLabel').textContent = m.fill;
        document.getElementById('logoCropResultLabel').textContent = m.result;
        document.getElementById('logoCropClearBgRow').hidden = mode !== 'wide';
        document.getElementById('logoCropLoginPreview').hidden = mode !== 'login';
        document.querySelectorAll('#logoCropModal .crop-topbar').forEach(function (el) { el.hidden = mode !== 'wide'; });
        document.getElementById('logoCropModal').classList.toggle('crop-mode-login', mode === 'login');
      }
      var loginHeroPending = null;
      var logoWidePending = null; // { base64, mimeType } ที่ครอป/ย่อแล้ว รอกดอัปโหลด
      var crop = { img: null, scale: 1, ox: 0, oy: 0, min: 1, max: 4, name: '' };
      function renderWideCanvas(c, w, h) {
        var ctx = c.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(crop.img, crop.ox * w / WIDE_W, crop.oy * h / WIDE_H, crop.img.naturalWidth * crop.scale * w / WIDE_W, crop.img.naturalHeight * crop.scale * h / WIDE_H);
      }
      function drawCrop() {
        var stage = document.getElementById('logoCropStage'), c = document.getElementById('logoCropCanvas');
        var w = stage.clientWidth || 600, h = Math.round(w * WIDE_H / WIDE_W), dpr = window.devicePixelRatio || 1;
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
        renderWideCanvas(c, c.width, c.height);
      }
      function setCropScale(sc, keepCenter) {
        var cx = WIDE_W / 2, cy = WIDE_H / 2;
        var ix = (cx - crop.ox) / crop.scale, iy = (cy - crop.oy) / crop.scale; // จุดของรูปที่อยู่กลางกรอบ
        crop.scale = Math.max(crop.min, Math.min(crop.max, sc));
        if (keepCenter) { crop.ox = cx - ix * crop.scale; crop.oy = cy - iy * crop.scale; }
        else { crop.ox = (WIDE_W - crop.img.naturalWidth * crop.scale) / 2; crop.oy = (WIDE_H - crop.img.naturalHeight * crop.scale) / 2; }
        document.getElementById('logoCropZoom').value = Math.round(1000 * Math.log(crop.scale / crop.min) / Math.log(crop.max / crop.min));
        drawCrop();
        scheduleCropResult();
      }
      // ตัวอย่างผลลัพธ์จริงในแถบด้านบน (สว่าง/มืด) + ขนาดไฟล์ที่จะได้ — อัปเดตหลังเลื่อน/ซูม/ติ๊กพื้นหลัง
      var _cropResT = null;
      function scheduleCropResult() {
        clearTimeout(_cropResT);
        _cropResT = setTimeout(function () {
          if (!crop.img) return;
          var res = exportWide(), url = 'data:' + res.mimeType + ';base64,' + res.base64;
          document.getElementById('logoCropOutLight').src = url; document.getElementById('logoCropOutDark').src = url; document.getElementById('logoCropOutLogin').src = url;
          var probe = new Image(); probe.onload = function () { document.getElementById('logoCropOutSize').textContent = probe.naturalWidth + ' × ' + probe.naturalHeight + ' px'; }; probe.src = url;
        }, 120);
      }
      // ทำพื้นหลังสีขาว/เกือบขาวที่ "ต่อจากขอบรูป" ให้โปร่งใส (flood fill จากขอบ — สีขาวที่อยู่ข้างในรูป เช่นตัวหนังสือสีขาว ไม่โดน)
      function clearWhiteBg(c) {
        var ctx = c.getContext('2d'), w = c.width, h = c.height, im = ctx.getImageData(0, 0, w, h), d = im.data;
        var seen = new Uint8Array(w * h), stack = [];
        var isBg = function (i) { var o = i * 4; return d[o + 3] > 0 && d[o] >= 232 && d[o + 1] >= 232 && d[o + 2] >= 232 && Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]) < 18; };
        for (var x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
        for (var y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
        while (stack.length) {
          var i = stack.pop();
          if (seen[i]) continue; seen[i] = 1;
          if (!isBg(i)) continue;
          d[i * 4 + 3] = 0;
          var px = i % w, py = (i - px) / w;
          if (px > 0) stack.push(i - 1); if (px < w - 1) stack.push(i + 1);
          if (py > 0) stack.push(i - w); if (py < h - 1) stack.push(i + w);
        }
        ctx.putImageData(im, 0, 0);
      }
      // 1.92.4.271026: โหมดรูปหน้าเข้าสู่ระบบ — พื้นขาว (ใช้ทั้งรูปแล้วมีที่ว่างเป็นสีขาว) ไม่ตัดขอบ ไฟล์ JPEG (รูปภาพประกอบ PNG ใหญ่เกินเพดาน)
      function exportLogin() {
        var c = document.createElement('canvas'); c.width = WIDE_W; c.height = WIDE_H;
        var ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, WIDE_W, WIDE_H);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(crop.img, crop.ox, crop.oy, crop.img.naturalWidth * crop.scale, crop.img.naturalHeight * crop.scale);
        var q = 0.9, url = c.toDataURL('image/jpeg', q);
        while (url.length > 380000 && q > 0.5) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
        return { base64: url.split(',')[1], mimeType: 'image/jpeg' };
      }
      function exportWide() {
        if (cropMode === 'login') return exportLogin();
        var c = document.createElement('canvas'); c.width = WIDE_W; c.height = WIDE_H;
        renderWideCanvas(c, WIDE_W, WIDE_H);
        if (document.getElementById('logoCropClearBg').checked) clearWhiteBg(c);
        // ตัดขอบซ้าย/ขวาที่โปร่งใสทั้งคอลัมน์ออก (เช่นโหมด "พอดีกรอบ") — โลโก้ชิดชื่อเว็บพอดี ไม่มีช่องว่างแปลกๆ ในแถบด้านบน
        var data = c.getContext('2d').getImageData(0, 0, WIDE_W, WIDE_H).data, minX = WIDE_W, maxX = -1;
        for (var x = 0; x < WIDE_W; x++) {
          for (var y = 0; y < WIDE_H; y++) { if (data[(y * WIDE_W + x) * 4 + 3] > 8) { if (x < minX) minX = x; maxX = x; break; } }
        }
        if (maxX >= minX && (minX > 0 || maxX < WIDE_W - 1)) {
          var t = document.createElement('canvas'); t.width = maxX - minX + 1; t.height = WIDE_H;
          t.getContext('2d').drawImage(c, minX, 0, t.width, WIDE_H, 0, 0, t.width, WIDE_H);
          c = t;
        }
        var url = c.toDataURL('image/png');
        if (url.length > 380000) url = c.toDataURL('image/webp', 0.92); // PNG ใหญ่เกิน (รูปถ่าย) -> WebP (ยังโปร่งใสได้)
        return { base64: url.split(',')[1], mimeType: url.slice(5, url.indexOf(';')) };
      }
      function useWide(res, name) {
        logoWidePending = res;
        renderAssetPreview('logoWidePreview', 'data:' + res.mimeType + ';base64,' + res.base64);
        document.getElementById('logoWideUploadBtn').disabled = false;
        var probe = new Image();
        probe.onload = function () { document.getElementById('logoWideFileName').textContent = name + ' — ได้ Banner ขนาด ' + probe.naturalWidth + ' × ' + probe.naturalHeight + ' px แล้ว กด "อัปโหลด" เพื่อใช้รูปนี้'; };
        probe.src = 'data:' + res.mimeType + ';base64,' + res.base64;
      }
      document.getElementById('logoWidePickBtn').addEventListener('click', function () { document.getElementById('logoWideFile').click(); });
      // เลือกรูป -> ตรงสัดส่วน (±4%) ย่อให้เลย · ไม่ตรง -> เปิดหน้าครอป (ใช้ร่วมกันทั้ง Banner และรูปหน้าเข้าสู่ระบบ)
      function pickCropImage(f, mode) {
        if (!f) return;
        if (!/^image\//.test(f.type)) { showToast('กรุณาเลือกไฟล์รูปภาพ', true); return; }
        var rd = new FileReader();
        rd.onload = function () {
          var img = new Image();
          img.onload = function () {
            setCropMode(mode);
            var m = CROP_MODES[mode];
            var w = img.naturalWidth || WIDE_W, h = img.naturalHeight || WIDE_H;
            crop.img = img; crop.name = f.name;
            crop.min = Math.min(WIDE_W / w, WIDE_H / h); // พอดีกรอบ (เห็นทั้งรูป)
            var fill = Math.max(WIDE_W / w, WIDE_H / h);
            crop.max = Math.max(fill * 4, crop.min * 4);
            var clearCb = document.getElementById('logoCropClearBg');
            clearCb.checked = false;
            if (mode === 'wide') {
              // ขอบรูปเป็นสีขาวทึบ -> ติ๊ก "ทำพื้นหลังโปร่งใส" ไว้ให้ก่อน (ดูดีในโหมดกลางคืน)
              var pc = document.createElement('canvas'); pc.width = 40; pc.height = 40; var pctx = pc.getContext('2d'); pctx.drawImage(img, 0, 0, 40, 40);
              var pd = pctx.getImageData(0, 0, 40, 40).data, edgeWhite = 0, edgeN = 0;
              for (var q = 0; q < 40; q++) { [[q, 0], [q, 39], [0, q], [39, q]].forEach(function (pt) { var o = (pt[1] * 40 + pt[0]) * 4; edgeN++; if (pd[o + 3] > 250 && pd[o] > 232 && pd[o + 1] > 232 && pd[o + 2] > 232) edgeWhite++; }); }
              clearCb.checked = edgeWhite / edgeN > 0.6;
            }
            var ratio = (w / h) / (WIDE_W / WIDE_H);
            if (ratio > 0.96 && ratio < 1.04) { // อัตราส่วนตรง -> ย่อ/ขยายให้พอดีเลย ไม่ต้องครอป
              crop.scale = fill; crop.ox = (WIDE_W - w * fill) / 2; crop.oy = (WIDE_H - h * fill) / 2;
              (mode === 'login' ? useLoginHero : useWide)(exportWide(), f.name);
              return;
            }
            var rr = w / h, rTxt = rr >= 1 ? (Math.round(rr * 10) / 10) + ':1' : '1:' + (Math.round(10 / rr) / 10);
            document.getElementById('logoCropInfo').innerHTML = 'ต้องการ <b>' + WIDE_W + ' × ' + WIDE_H + ' px (' + m.r + ':1)</b> · รูปของคุณ <b>' + w + ' × ' + h + ' px (' + escapeHtml(rTxt) + ')</b> — ลากรูปเพื่อเลือกส่วนที่ต้องการ';
            showModalEl(document.getElementById('logoCropModal'));
            // Banner: รูปสูงกว่า 6:1 เริ่มที่ "ใช้ทั้งรูป" · รูปหน้าเข้าสู่ระบบ: เริ่มที่ "เต็มกรอบ" เสมอ (หัวการ์ดต้องเต็ม)
            requestAnimationFrame(function () { setCropScale(mode === 'wide' && rr < m.r ? crop.min : fill, false); });
          };
          img.onerror = function () { showToast('เปิดรูปนี้ไม่ได้ กรุณาใช้ไฟล์ PNG/JPG/WebP', true); };
          img.src = rd.result;
        };
        rd.readAsDataURL(f);
      }
      document.getElementById('logoWideFile').addEventListener('change', function () { pickCropImage(this.files && this.files[0], 'wide'); });
      document.getElementById('loginHeroFile').addEventListener('change', function () { pickCropImage(this.files && this.files[0], 'login'); });
      document.getElementById('loginHeroPickBtn').addEventListener('click', function () { document.getElementById('loginHeroFile').click(); });
      function useLoginHero(res, name) {
        loginHeroPending = res;
        renderLoginHeroPreview('data:' + res.mimeType + ';base64,' + res.base64);
        document.getElementById('loginHeroUploadBtn').disabled = false;
        document.getElementById('loginHeroFileName').textContent = name + ' — ได้รูปขนาด ' + WIDE_W + ' × ' + WIDE_H + ' px แล้ว กด "อัปโหลด" เพื่อใช้รูปนี้';
      }
      document.getElementById('loginHeroUploadBtn').addEventListener('click', async function () {
        var errBox = document.getElementById('loginHeroError'); errBox.hidden = true;
        if (!loginHeroPending) { errBox.textContent = 'กรุณาเลือกรูปก่อน'; errBox.hidden = false; return; }
        var ok = await askConfirm('ยืนยันใช้รูปนี้เป็นรูปหน้าเข้าสู่ระบบ? (แสดงแทนโลโก้ + ชื่อเว็บในหน้าเข้าสู่ระบบ)', 'ยืนยันการอัปโหลด');
        if (!ok) return;
        var pend = loginHeroPending;
        var r = await withProgress('กำลังอัปโหลดรูปหน้าเข้าสู่ระบบ', function () {
          return apiCall('adminUpdateSiteAsset', { type: 'loginHero', fileBase64: pend.base64, mimeType: pend.mimeType });
        }, { successLabel: 'อัปโหลดสำเร็จ', retry: true });
        if (r.ok) {
          _settingsCache = r.data; loginHeroPending = null;
          renderLoginHeroPreview(r.data.loginHeroDataUrl);
          cacheBrand(r.data);
          document.getElementById('loginHeroRemoveBtn').hidden = false;
          document.getElementById('loginHeroFile').value = '';
          document.getElementById('loginHeroUploadBtn').disabled = true;
          document.getElementById('loginHeroFileName').textContent = 'อัปโหลดแล้ว — เลือกรูปใหม่ได้ทุกเมื่อ';
        } else { errBox.textContent = r.error.message; errBox.hidden = false; }
      });
      document.getElementById('loginHeroRemoveBtn').addEventListener('click', async function () {
        var ok = await askConfirm('เอารูปหน้าเข้าสู่ระบบออก? หน้าเข้าสู่ระบบจะกลับไปแสดงโลโก้ + ชื่อเว็บไซต์ตามเดิม', 'ยืนยัน');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSiteAsset', { type: 'loginHero', remove: true }); }, { successLabel: 'เอารูปหน้าเข้าสู่ระบบออกแล้ว' });
        if (r.ok) { _settingsCache = r.data; cacheBrand(r.data); renderLoginHeroPreview(''); document.getElementById('loginHeroRemoveBtn').hidden = true; }
        else showToast(r.error.message, true);
      });
      document.getElementById('logoCropZoom').addEventListener('input', function () {
        var t = Number(this.value) / 1000;
        setCropScale(crop.min * Math.pow(crop.max / crop.min, t), true);
      });
      document.getElementById('logoCropFit').addEventListener('click', function () { setCropScale(crop.min, false); });
      document.getElementById('logoCropFill').addEventListener('click', function () { setCropScale(Math.max(WIDE_W / crop.img.naturalWidth, WIDE_H / crop.img.naturalHeight), false); });
      document.getElementById('logoCropClearBg').addEventListener('change', scheduleCropResult);
      (function () {
        var stage = document.getElementById('logoCropStage'), drag = null;
        stage.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, ox: crop.ox, oy: crop.oy }; stage.setPointerCapture(e.pointerId); stage.classList.add('dragging'); });
        stage.addEventListener('pointermove', function (e) {
          if (!drag) return;
          var k = WIDE_W / stage.clientWidth;
          crop.ox = drag.ox + (e.clientX - drag.x) * k; crop.oy = drag.oy + (e.clientY - drag.y) * k;
          drawCrop(); scheduleCropResult();
        });
        var end = function () { drag = null; stage.classList.remove('dragging'); };
        stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
        stage.addEventListener('wheel', function (e) { e.preventDefault(); setCropScale(crop.scale * (e.deltaY < 0 ? 1.08 : 1 / 1.08), true); }, { passive: false });
      })();
      var closeCrop = function () { hideModalEl(document.getElementById('logoCropModal')); document.getElementById(CROP_MODES[cropMode].fileInput).value = ''; };
      document.getElementById('logoCropOk').addEventListener('click', function () { (cropMode === 'login' ? useLoginHero : useWide)(exportWide(), crop.name); hideModalEl(document.getElementById('logoCropModal')); });
      document.getElementById('logoCropCancel').addEventListener('click', closeCrop);
      document.getElementById('logoCropCloseX').addEventListener('click', closeCrop);
      // ---------- สวิตช์แสดงชื่อเว็บในแถบด้านบน (1.53.121026) ----------
      function syncWidePreviewName() {
        document.getElementById('logoWidePreviewName').hidden = !document.getElementById('setTopbarShowName').checked;
        document.getElementById('logoWidePreviewName').textContent = document.getElementById('setSiteName').value || 'BNKAcademicHub';
      }
      document.getElementById('setTopbarShowName').addEventListener('change', async function () {
        var cb = this, nextVal = cb.checked;
        var ok = await askConfirm(nextVal ? 'แสดงชื่อเว็บไซต์ในแถบด้านบนสุดของทุกหน้า?' : 'ซ่อนชื่อเว็บไซต์ในแถบด้านบนสุดของทุกหน้า? (แสดงเฉพาะโลโก้/Banner)', 'ยืนยันการเปลี่ยนแปลง');
        if (!ok) { cb.checked = !nextVal; return; }
        var r = await withProgress('กำลังบันทึกการตั้งค่า', function () { return apiCall('adminUpdateSettings', { topbarShowName: nextVal }); }, { successLabel: 'บันทึกการตั้งค่าเรียบร้อยแล้ว' });
        if (r.ok) { resetSettingsCache(); applyBranding(); } else { cb.checked = !nextVal; showToast(r.error.message, true); }
        syncWidePreviewName();
      });
      document.getElementById('setSiteName').addEventListener('input', syncWidePreviewName);
      document.getElementById('logoWideRemoveBtn').addEventListener('click', async function () {
        var ok = await askConfirm('เอา Banner เว็บไซต์ออก? แถบด้านบนจะกลับไปแสดงโลโก้ + ชื่อเว็บไซต์ตามเดิม', 'ยืนยัน');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateSiteAsset', { type: 'logoWide', remove: true }); }, { successLabel: 'เอา Banner ออกแล้ว' });
        if (r.ok) { _settingsCache = r.data; renderAssetPreview('logoWidePreview', ''); document.getElementById('logoWideRemoveBtn').hidden = true; document.getElementById('setTopbarShowName').checked = r.data.topbarShowName !== false; syncWidePreviewName(); applyBranding(); }
      });

      // ---------- ประเภทงาน (เฉพาะ Super Admin) — ตั้งแต่ V-ถัดไปหลัง V10.1 เพิ่มเป็นป็อปอัป + เลือกข้อมูลที่ต้องกรอกได้ ----------
      var createCatModalEl = document.getElementById('createCatModal');
      var editCatModalEl = document.getElementById('editCatModal');
      var currentCategoryRows = [];
      var openEditCatModal;
      loadCategories = async function () {
        var wrap = document.getElementById('catListWrap');
        try {
          var rows = await apiCall('adminListWorkCategories', {});
          if (rows.length === 0) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีประเภทงาน</div>'; return; }
          var html = '';
          var rowHtml = {};
          var siteS = await getSiteSettings();
          var deptOrder = (currentDepartments && currentDepartments.length ? currentDepartments : (siteS.departments || [])).slice();
          // ตั้งแต่ 1.41.111026: ป้ายฝ่ายข้างชื่อประเภทงาน
          // ตั้งแต่ 1.29.091026: แถวรายการประเภทงานเหลือแค่ "สรุป + ปุ่มแก้ไข/ลบ" — ตัวเลือกแก้ไขทั้งหมด (สี/รูปแบบการ์ด/ฝ่าย/แจ้งเตือนอย่างเดียว/
          // ไม่แสดงสาธารณะ/ข้อมูลที่ต้องกรอก) ย้ายไปอยู่ในป็อปอัป "แก้ไขประเภทงาน" (editCatModal) ที่เปิดจากปุ่ม "แก้ไข" แทน ตามที่ผู้ใช้ขอ
          // เพราะเดิมแต่ละแถวมี dropdown 2 ตัว + checkbox 2 ตัว + ปุ่ม 2 ปุ่มวางเรียงกันจนดูรก
          rows.forEach(function (c) {
            var fieldsLabel = (c.customFields && c.customFields.length > 0)
              ? c.customFields.map(function (d) { return d.label; }).join(', ')
              : 'ไม่มี';
            var tplDef = TEMPLATE_OPTIONS.filter(function (o) { return o.key === normalizeTemplate(c.displayTemplate); })[0];
            var deptMeta = '';
            rowHtml[c.id] = '<div class="event-list-item" data-cat-row="' + c.id + '">' +
              '<span class="cat-color-swatch" style="display:inline-block; width:26px; height:26px; border-radius:7px; flex-shrink:0; background:' + escapeHtml(categoryColor(c)) + ';" title="สีของกลุ่มบริหารงาน"></span>' +
              '<div style="flex:1 1 220px; min-width:220px;"><div class="sub-item-title">' + escapeHtml(c.name) +
                (c.department ? ' <span class="cat-dept-badge"' + deptColorAttr(c.department) + '>' + escapeHtml(groupLabel(c.department)) + '</span>' : ' <span class="cat-dept-badge cat-dept-none">ยังไม่ผูกกลุ่มบริหารงาน</span>') +
                (c.manualCheck ? ' <span class="notice-badge" style="margin-left:6px; background:#cffafe; color:#0e7490;"><i class="fas fa-clipboard-check ui-icon" aria-hidden="true"></i> แจ้งเตือน + ตรวจรายคน</span>' : (c.noSubmission ? ' <span class="notice-badge" style="margin-left:6px;"><i class="fas fa-bullhorn ui-icon" aria-hidden="true"></i> แจ้งเตือนอย่างเดียว</span>' : '')) +
                (c.roomBased ? ' <span class="notice-badge" style="margin-left:6px; background:#ede9fe; color:#6d28d9;"><i class="fas fa-door-open ui-icon" aria-hidden="true"></i> ' + (['', 'งานตามห้อง · สมุดโฮมรูม', 'งานตามห้อง · ส่งไฟล์', 'งานตามห้อง · ตรวจรายห้อง'][c.roomMode || 1]) + '</span>' : '') + (c.sendPrefix ? ' <span class="notice-badge" style="margin-left:6px;">ขึ้นต้นด้วย "ส่ง"</span>' : '') +
                (c.hideFromPortfolio ? ' <span class="notice-badge" style="margin-left:6px;"><i class="fas fa-eye-slash ui-icon" aria-hidden="true"></i> ไม่แสดงสาธารณะ</span>' : '') +
              '</div>' +
              (c.noSubmission
                ? '<div class="sub-item-meta">' + (c.manualCheck ? 'ครูส่งนอกระบบ เจ้าหน้าที่ตรวจรายคน' : 'ไม่ส่งผ่านระบบ') + ' — ไม่มีรูปแบบการ์ดหรือข้อมูลที่ต้องกรอก</div>'
                : '<div class="sub-item-meta">รูปแบบการ์ด: ' + escapeHtml(tplDef ? tplDef.label.split(' — ')[0] : 'ไฟล์เล็ก') + ' · ข้อมูลที่ต้องกรอก: ' + escapeHtml(fieldsLabel) + '</div>') + deptMeta + '</div>' +
              '<div style="display:flex; gap:6px; flex-shrink:0; align-items:center;">' +
                '<button class="btn btn-secondary btn-sm" data-cat-edit="' + c.id + '">แก้ไข</button>' +
                '<button class="btn btn-danger btn-sm" data-id="' + c.id + '" data-name="' + escapeHtml(c.name) + '">ลบ</button>' +
              '</div></div>';
          });
          // จัดกลุ่มตามฝ่าย (1.41.111026): "ยังไม่ผูกฝ่าย" ขึ้นก่อนพร้อมปุ่มผูกทีเดียว ตามด้วยแต่ละฝ่ายตามลำดับที่ตั้งไว้
          var groups = {}; var order = [];
          rows.forEach(function (c) { var k = c.department || ''; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(c); });
          var keys = [];
          if (groups['']) keys.push('');
          deptOrder.forEach(function (d) { if (groups[d]) keys.push(d); });
          order.forEach(function (k) { if (k && keys.indexOf(k) === -1) keys.push(k); });
          keys.forEach(function (k) {
            var list = groups[k];
            if (k === '') {
              html += '<div class="cat-group-head cat-group-head-none" data-cat-group="none"><div><b>ยังไม่ผูกกลุ่มบริหารงาน (' + list.length + ')</b><div class="hint" style="margin:2px 0 0;">ประเภทงานเหล่านี้ยังไม่ถูกจัดให้อยู่กลุ่มบริหารงานใด (มักเป็นประเภทที่สร้างไว้ก่อนมีระบบกลุ่มบริหารงาน) — เจ้าหน้าที่ทุกกลุ่มเห็นและจัดการได้</div></div>' +
                '<div class="cat-bulk-row"><select id="catBulkDept" aria-label="เลือกกลุ่มบริหารงาน"></select><button type="button" class="btn btn-primary btn-sm" id="catBulkBtn">ผูกทั้งหมดเข้ากลุ่มนี้</button></div></div>';
            } else {
              html += '<div class="cat-group-head" data-cat-group="' + escapeHtml(k) + '"><b>' + escapeHtml(groupLabel(k)) + ' (' + list.length + ')</b></div>';
            }
            list.forEach(function (c) { html += rowHtml[c.id]; });
          });
          wrap.innerHTML = html;
          var bulkSel = document.getElementById('catBulkDept');
          if (bulkSel) {
            bulkSel.innerHTML = '<option value="">— เลือกกลุ่มบริหารงาน —</option>' + deptOrder.map(function (d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(groupLabel(d)) + '</option>'; }).join('');
            document.getElementById('catBulkBtn').addEventListener('click', async function () {
              var dept = bulkSel.value;
              if (!dept) { bulkSel.focus(); bulkSel.classList.add('input-error'); return; }
              var targets = groups[''] || [];
              var ok = await askConfirm('ผูกประเภทงานที่ยังไม่ผูกกลุ่มบริหารงาน ' + targets.length + ' รายการ เข้ากับ "' + groupLabel(dept) + '"? หลังผูกแล้ว เฉพาะเจ้าหน้าที่ของกลุ่มนี้ (และ Super Admin) จะเห็น/จัดการกำหนดการของประเภทงานเหล่านี้ได้', 'ยืนยันการผูกกลุ่มบริหารงาน');
              if (!ok) return;
              var r = await withProgress('กำลังผูกกลุ่มบริหารงานให้ประเภทงาน', async function () {
                for (var i = 0; i < targets.length; i++) {
                  await apiCall('adminSetWorkCategoryDepartment', { categoryId: targets[i].id, department: dept });
                }
                return true;
              }, { successLabel: 'ผูกกลุ่มบริหารงานแล้ว' });
              if (r.ok) loadCategories();
            });
          }
          currentCategoryRows = rows;
          wrap.querySelectorAll('button[data-cat-edit]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              var cat = currentCategoryRows.filter(function (x) { return x.id === btn.getAttribute('data-cat-edit'); })[0];
              if (cat) openEditCatModal(cat);
            });
          });
          wrap.querySelectorAll('button[data-id]').forEach(function (btn) {
            btn.addEventListener('click', async function () {
              var ok = await askConfirm('ลบประเภทงาน "' + btn.getAttribute('data-name') + '"? งานที่เคยส่งไว้ในประเภทนี้จะยังอยู่ตามเดิม แต่จะเลือกประเภทนี้ตอนส่งงานใหม่ไม่ได้อีก', 'ยืนยันการลบประเภทงาน');
              if (!ok) return;
              var catId = btn.getAttribute('data-id');
              var r = await withProgress('กำลังลบประเภทงาน', function () {
                return apiCall('adminDeleteWorkCategory', { categoryId: catId });
              }, { successLabel: 'ลบประเภทงานแล้ว' });
              if (r.ok) loadCategories();
            });
          });
        } catch (err) {
          wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
        }
      };

      // ---------- กลุ่มบริหารงาน (เฉพาะ Super Admin) — ตั้งแต่ 1.41.111026 (เดิม "ฝ่ายของเจ้าหน้าที่" ตั้งแต่ 1.26.081026) ----------
      // รายการกลุ่มเก็บใน settings.departments (ส่วนท้ายของชื่อ เช่น 'วิชาการ') · สมาชิก = users.department · เจ้าหน้าที่ = สมาชิกที่เป็น role 'admin' + hasHub
      // การเพิ่มกลุ่มส่งทั้งชุดผ่าน adminUpdateSettings({departments}) · เปลี่ยนชื่อ/ลบ/สมาชิก/เจ้าหน้าที่ใช้ endpoint เฉพาะ (adminRenameDepartment ฯลฯ)
      var currentDepartments = [];
      var selectedDept = ''; // กลุ่มที่เลือกดูอยู่ในดร็อปดาวน์ (1.45.111026)
      document.getElementById('deptPick').addEventListener('change', function () { selectedDept = this.value; renderGroups(); });
      function isStaffUser(u) { return u.role === 'admin' && u.hasHub; }
      function groupEligibleUsers() {
        return allUsers.filter(function (u) { return u.role !== 'executive' && u.hasHub; })
          .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'th'); });
      }
      loadDepartments = async function () {
        var wrap = document.getElementById('deptListWrap');
        try {
          var s = await getSiteSettings();
          currentDepartments = (s.departments || []).slice();
          await ensureUsersLoaded();
          renderGroups();
        } catch (err) {
          wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
        }
      };
      // โหลดข้อมูลใหม่หลังแก้สมาชิก/เจ้าหน้าที่/ชื่อกลุ่ม แล้ววาดทุกส่วนที่อ้างกลุ่ม/บัญชี
      async function refreshAfterGroupChange(opts) {
        opts = opts || {};
        resetSettingsCache();
        var s = await getSiteSettings();
        currentDepartments = (s.departments || []).slice();
        allUsers = await apiCall('adminListUsers', {});
        renderGroups();
        try { renderUserTable(); } catch (e) { /* ยังไม่ได้เปิดแท็บ จัดการบัญชี */ }
        try { renderTeacherInfoTable(); } catch (e) { /* ยังไม่ได้เปิดการ์ดตำแหน่ง/กลุ่มสาระฯ */ }
        if (opts.renamed) { _tabLoaded.deptinfo = false; try { loadCategories(); } catch (e) { /* ไม่เป็นไร */ } }
      }
      function groupPickerHtml(u) {
        return '<span class="gm-pos hint">' + escapeHtml(u.position || '') + '</span>' + (u.status !== 'active' ? ' <span class="badge" style="background:var(--warn-light); color:var(--warn);">ระงับ</span>' : '');
      }
      // ---- 1.57: สีของกลุ่มบริหารงาน (ใช้เมื่อธีมสีเป็น "แยกสีตามกลุ่มบริหารงาน") ----
      var grpColorPending = {}; // { ชื่อกลุ่ม: '#rrggbb' หรือ '' (ไม่ตั้งสี) } ที่เลือกไว้แต่ยังไม่บันทึก
      function grpSavedColor(d) { var dc = (_settingsCache && _settingsCache.departmentColors) || {}; return themeHexOk(dc[d]) ? dc[d].toLowerCase() : ''; }
      function grpMainColor() { return (_settingsCache && themeHexOk(_settingsCache.themeColor)) ? _settingsCache.themeColor : THEME_DEFAULT_COLOR; }
      function groupColorRowHtml(d) {
        var off = !_settingsCache || _settingsCache.themeMode !== 'department';
        return '<div class="group-color" data-grp-color-row>' +
          '<div class="group-color-label"><i class="fas fa-palette" aria-hidden="true"></i> สีของกลุ่ม<small>' + (off ? 'สีป้ายของกลุ่มนี้ทุกหน้า' : 'สีป้ายของกลุ่ม + ปุ่ม/ตัวหนังสือของสมาชิกในกลุ่ม') + '</small></div>' +
          '<div class="theme-swatches">' + themeSwatchesHtml('grp', true, 'ไม่ตั้งสี (ใช้สีหลัก)') + '</div>' +
          '<div class="theme-preview"><span class="tp-btn">ปุ่ม</span><span class="tp-tag">' + escapeHtml(groupLabel(d)) + '</span></div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-grp-act="save-color" disabled>บันทึกสี</button>' +
          '<div class="theme-warn" hidden>สีนี้อ่อน ตัวหนังสือสีขาวบนปุ่มอาจอ่านยาก</div>' +
          (off ? '<div class="hint group-color-off"><i class="fas fa-circle-info" aria-hidden="true"></i> ธีมของระบบเป็น "สีเดียวทั้งระบบ" — สีนี้ใช้กับป้ายกลุ่มเท่านั้น (ถ้าเลือก "ตามกลุ่มบริหารงาน" ที่แท็บทั่วไป สมาชิกจะเห็นปุ่ม/ตัวหนังสือสีนี้ด้วย)</div>' : '') +
        '</div>';
      }
      function syncGroupColorRow(card) {
        var row = card && card.querySelector('[data-grp-color-row]'); if (!row) return;
        var d = card.getAttribute('data-group');
        var c = Object.prototype.hasOwnProperty.call(grpColorPending, d) ? grpColorPending[d] : grpSavedColor(d);
        syncSwatchRow(row, c, c || grpMainColor());
        row.querySelector('[data-grp-act="save-color"]').disabled = c === grpSavedColor(d);
      }
      function renderGroups() {
        var wrap = document.getElementById('deptListWrap');
        if (!wrap) return;
        var pickRow = document.getElementById('deptPickerRow');
        if (currentDepartments.length === 0) { if (pickRow) pickRow.hidden = true; wrap.innerHTML = '<div class="empty-state">ยังไม่มีกลุ่มบริหารงานในระบบ — กดปุ่ม "เพิ่มกลุ่มบริหารงาน" ด้านบน</div>'; return; }
        var users = groupEligibleUsers();
        // ดร็อปดาวน์เลือกกลุ่ม (1.45.111026) — แสดงการ์ดของกลุ่มที่เลือกกลุ่มเดียว
        if (currentDepartments.indexOf(selectedDept) === -1) selectedDept = currentDepartments[0];
        var pick = document.getElementById('deptPick');
        pick.innerHTML = currentDepartments.map(function (d) {
          var mem = users.filter(function (u) { return u.department === d; });
          return '<option value="' + escapeHtml(d) + '"' + (d === selectedDept ? ' selected' : '') + '>' + escapeHtml(groupLabel(d)) + ' — สมาชิก ' + mem.length + ' คน · เจ้าหน้าที่ ' + mem.filter(isStaffUser).length + ' คน</option>';
        }).join('');
        pickRow.hidden = false;
        var html = '';
        currentDepartments.filter(function (d) { return d === selectedDept; }).forEach(function (d) {
          var members = users.filter(function (u) { return u.department === d; });
          var staffCount = members.filter(isStaffUser).length;
          html += '<div class="group-card" data-group="' + escapeHtml(d) + '">' +
            '<div class="group-head"><div><div class="group-title">' + escapeHtml(groupLabel(d)) + (grpSavedColor(d) ? ' <span class="dept-tag group-color-chip"' + deptColorAttr(d) + '>สีของกลุ่ม</span>' : '') + '</div>' +
            '<div class="hint">สมาชิก ' + members.length + ' คน · เจ้าหน้าที่ ' + staffCount + ' คน</div></div>' +
            '<div class="group-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-grp-act="members">จัดการสมาชิก</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-grp-act="rename">เปลี่ยนชื่อ</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-grp-act="delete">ลบ</button>' +
            '</div></div>';
          html += groupColorRowHtml(d); // 1.57: สีของกลุ่ม (ย้ายมาจากการ์ดธีมสีในแท็บทั่วไป)
          if (members.length === 0) {
            html += '<div class="hint" style="margin-top:10px;">ยังไม่มีสมาชิก — กด "จัดการสมาชิก" เพื่อเลือกครูเข้ากลุ่มนี้</div>';
          } else {
            html += '<div class="group-staff-title">ติ๊กคนที่เป็น <b>เจ้าหน้าที่</b> ของกลุ่ม (ได้สิทธิ์แอดมิน)</div><div class="group-staff-list">' +
              members.map(function (u) {
                if (u.isSysAdmin) return '<label class="group-member" title="แอดมินระบบ — ตั้ง/ถอนที่ป็อปอัปจัดการบัญชี"><input type="checkbox" checked disabled /> <span class="gm-name">' + escapeHtml(u.name) + '</span> <span class="badge badge-sys">แอดมินระบบ</span></label>'; // 1.94
                return '<label class="group-member"><input type="checkbox" data-grp-staff="' + escapeHtml(u.id) + '"' + (isStaffUser(u) ? ' checked data-was="1"' : ' data-was="0"') + ' /> <span class="gm-name">' + escapeHtml(u.name) + '</span> ' + groupPickerHtml(u) + '</label>';
              }).join('') + '</div>' +
              '<div class="group-foot"><span class="group-count hint" data-grp-count></span><button type="button" class="btn btn-primary btn-sm" data-grp-act="save-staff" disabled>บันทึกเจ้าหน้าที่</button></div>';
          }
          html += '</div>';
        });
        var assigned = {}; currentDepartments.forEach(function (d) { assigned[d] = true; });
        var un = users.filter(function (u) { return !u.department || !assigned[u.department]; });
        html += '<div class="hint" style="margin-top:6px;">ยังไม่สังกัดกลุ่มบริหารงานใด: ' + un.length + ' คน' + (un.length ? ' — เพิ่มเข้ากลุ่มได้ที่ปุ่ม "จัดการสมาชิก"' : '') + '</div>';
        wrap.innerHTML = html;
        Array.prototype.forEach.call(wrap.querySelectorAll('.group-card'), syncGroupColorRow);
        wrap.querySelectorAll('.group-card').forEach(updateGroupStaffUi);
      }
      function updateGroupStaffUi(card) {
        var boxes = card.querySelectorAll('input[data-grp-staff]');
        if (!boxes.length) return;
        var checked = 0, changed = false;
        boxes.forEach(function (b) { if (b.checked) checked++; if ((b.checked ? '1' : '0') !== b.getAttribute('data-was')) changed = true; });
        var cnt = card.querySelector('[data-grp-count]');
        cnt.textContent = 'เลือกเป็นเจ้าหน้าที่ ' + checked + ' คน' + (checked === 0 ? ' — ยังไม่มีเจ้าหน้าที่ดูแลกลุ่มนี้' : (checked > 3 ? ' — มากกว่าที่แนะนำ (2-3 คน) แต่บันทึกได้' : ' (แนะนำ 2-3 คน)'));
        cnt.classList.toggle('warn', checked > 3);
        card.querySelector('[data-grp-act="save-staff"]').disabled = !changed;
      }
      (function () {
        var wrap = document.getElementById('deptListWrap');
        wrap.addEventListener('change', function (e) {
          if (e.target && e.target.matches('input[data-grp-staff]')) updateGroupStaffUi(e.target.closest('.group-card'));
        });
        // 1.57: เลือกสีของกลุ่ม
        wrap.addEventListener('input', function (e) {
          if (!e.target || e.target.type !== 'color' || !e.target.closest('[data-grp-color-row]')) return;
          var card = e.target.closest('.group-card'); grpColorPending[card.getAttribute('data-group')] = e.target.value.toLowerCase(); syncGroupColorRow(card);
        });
        wrap.addEventListener('click', function (e) {
          var sw = e.target.closest('[data-grp-color-row] .theme-sw'); if (!sw) return;
          var card = sw.closest('.group-card'); grpColorPending[card.getAttribute('data-group')] = sw.getAttribute('data-c') || ''; syncGroupColorRow(card);
        });
        wrap.addEventListener('click', async function (e) {
          var btn = e.target.closest('[data-grp-act]');
          if (!btn) return;
          var card = btn.closest('.group-card');
          var dept = card.getAttribute('data-group');
          var act = btn.getAttribute('data-grp-act');
          var errBox = document.getElementById('deptError');
          errBox.hidden = true;
          if (act === 'save-color') {
            var cNew = Object.prototype.hasOwnProperty.call(grpColorPending, dept) ? grpColorPending[dept] : grpSavedColor(dept);
            var okC = await askConfirm(cNew ? 'ยืนยันตั้งสีของ "' + groupLabel(dept) + '"? สมาชิกในกลุ่มจะเห็นสีใหม่ตอนเปิดหน้าถัดไป' : 'ยืนยันเอาสีของ "' + groupLabel(dept) + '" ออก? กลุ่มนี้จะใช้สีหลักแทน', 'ยืนยันการเปลี่ยนแปลง');
            if (!okC) return;
            var cur = await getSiteSettings(), dcs = Object.assign({}, cur.departmentColors || {});
            if (cNew) dcs[dept] = cNew; else delete dcs[dept];
            var rC = await withProgress('กำลังบันทึกสีของกลุ่ม', function () { return apiCall('adminUpdateSettings', { departmentColors: dcs }); }, { successLabel: 'บันทึกสีของกลุ่มแล้ว' });
            if (rC.ok) { delete grpColorPending[dept]; resetSettingsCache(); await applyBranding(); renderGroups(); try { loadCategories(); } catch (e3) { /* ไม่เป็นไร */ } }
            else { errBox.textContent = rC.error.message; errBox.hidden = false; }
            return;
          }
          if (act === 'members') { openGroupMembers(dept); return; }
          if (act === 'rename') { openGroupRename(dept); return; }
          if (act === 'delete') {
            var okD = await askConfirm('ยืนยันลบ "' + groupLabel(dept) + '" ออกจากรายการ? (ลบได้เมื่อไม่มีสมาชิก ประเภทงาน หัวเรื่องบันทึกข้อความ หรือคำสั่งในคลังคำสั่งผูกอยู่แล้วเท่านั้น)', 'ยืนยันการลบ');
            if (!okD) return;
            var rD = await withProgress('กำลังลบกลุ่มบริหารงาน', function () { return apiCall('adminDeleteDepartment', { department: dept }); }, { successLabel: 'ลบกลุ่มบริหารงานแล้ว' });
            if (rD.ok) await refreshAfterGroupChange({ renamed: true }); else { errBox.textContent = rD.error.message; errBox.hidden = false; }
            return;
          }
          if (act === 'save-staff') {
            var ids = [], names = [];
            card.querySelectorAll('input[data-grp-staff]').forEach(function (b) { if (b.checked) { ids.push(b.getAttribute('data-grp-staff')); names.push(b.closest('label').querySelector('.gm-name').textContent); } });
            var okS = await askConfirm('ยืนยันให้ ' + (names.length ? names.join(', ') : 'ไม่มีใคร') + ' เป็นเจ้าหน้าที่ของ "' + groupLabel(dept) + '"? เจ้าหน้าที่จะได้สิทธิ์แอดมินของกลุ่ม ส่วนคนที่ไม่ได้ติ๊กจะกลับเป็นครู (ยังเป็นสมาชิกกลุ่ม) — ผู้ที่ถูกเปลี่ยนสิทธิ์ต้องออกจากระบบแล้วเข้าใหม่เพื่อให้เมนูตรงกับสิทธิ์', 'ยืนยันเจ้าหน้าที่ของกลุ่ม');
            if (!okS) return;
            var rS = await withProgress('กำลังบันทึกเจ้าหน้าที่', function () { return apiCall('adminSetDepartmentStaff', { department: dept, staffIds: ids }); }, { successLabel: 'บันทึกเจ้าหน้าที่แล้ว' });
            if (rS.ok) await refreshAfterGroupChange(); else { errBox.textContent = rS.error.message; errBox.hidden = false; }
          }
        });
      })();

      // ---- ป็อปอัป "จัดการสมาชิก" ----
      var gmModal = document.getElementById('groupMembersModal');
      var gmDept = '', gmChecked = {}, gmInitial = {};
      function openGroupMembers(dept) {
        gmDept = dept; gmChecked = {}; gmInitial = {};
        groupEligibleUsers().forEach(function (u) { if (u.department === dept) { gmChecked[u.id] = true; gmInitial[u.id] = true; } });
        document.getElementById('gmTitle').textContent = 'จัดการสมาชิก — ' + groupLabel(dept);
        document.getElementById('gmSearch').value = '';
        document.getElementById('gmFilter').value = 'all';
        document.getElementById('gmError').hidden = true;
        renderGmList();
        showModalEl(gmModal);
      }
      function renderGmList() {
        var q = document.getElementById('gmSearch').value.trim().toLowerCase();
        var f = document.getElementById('gmFilter').value;
        var known = {}; currentDepartments.forEach(function (d) { known[d] = true; });
        var rows = groupEligibleUsers().filter(function (u) {
          if (q && String(u.name).toLowerCase().indexOf(q) === -1) return false;
          if (f === 'none') return !u.department || !known[u.department];
          if (f === 'in') return !!gmChecked[u.id];
          return true;
        });
        var box = document.getElementById('gmList');
        box.innerHTML = rows.length ? rows.map(function (u) {
          var other = u.department && u.department !== gmDept && known[u.department] ? ' <span class="gm-other">อยู่ ' + escapeHtml(groupLabel(u.department)) + (isStaffUser(u) ? ' (เจ้าหน้าที่)' : '') + '</span>' : '';
          return '<label class="group-member"><input type="checkbox" data-gm-id="' + escapeHtml(u.id) + '"' + (gmChecked[u.id] ? ' checked' : '') + ' /> <span class="gm-name">' + escapeHtml(u.name) + '</span> ' + groupPickerHtml(u) + other + '</label>';
        }).join('') : '<div class="empty-state">ไม่พบรายชื่อ</div>';
        var n = 0; for (var k in gmChecked) if (gmChecked[k]) n++;
        document.getElementById('gmCount').textContent = 'เลือกไว้ ' + n + ' คน';
      }
      document.getElementById('gmSearch').addEventListener('input', debounce(renderGmList, 200));
      document.getElementById('gmFilter').addEventListener('change', renderGmList);
      document.getElementById('gmList').addEventListener('change', function (e) {
        var id = e.target.getAttribute && e.target.getAttribute('data-gm-id');
        if (!id) return;
        if (e.target.checked) gmChecked[id] = true; else delete gmChecked[id];
        var n = 0; for (var k in gmChecked) if (gmChecked[k]) n++;
        document.getElementById('gmCount').textContent = 'เลือกไว้ ' + n + ' คน';
      });
      document.getElementById('gmCancel').addEventListener('click', function () { hideModalEl(gmModal); });
      document.getElementById('gmCloseX').addEventListener('click', function () { hideModalEl(gmModal); });
      document.getElementById('gmSave').addEventListener('click', async function () {
        var errBox = document.getElementById('gmError');
        errBox.hidden = true;
        var ids = Object.keys(gmChecked).filter(function (k) { return gmChecked[k]; });
        var users = groupEligibleUsers();
        var byId = {}; users.forEach(function (u) { byId[u.id] = u; });
        var added = ids.filter(function (id) { return !gmInitial[id]; }).length;
        var removed = Object.keys(gmInitial).filter(function (id) { return !gmChecked[id]; }).length;
        var staffMoves = ids.filter(function (id) { return !gmInitial[id] && byId[id] && isStaffUser(byId[id]) && byId[id].department; }).length +
          Object.keys(gmInitial).filter(function (id) { return !gmChecked[id] && byId[id] && isStaffUser(byId[id]); }).length;
        if (added === 0 && removed === 0) { hideModalEl(gmModal); return; }
        var msg = 'ยืนยันบันทึกสมาชิกของ "' + groupLabel(gmDept) + '"? (เพิ่ม/ย้ายเข้า ' + added + ' คน · นำออก ' + removed + ' คน)' +
          (staffMoves ? ' — มีเจ้าหน้าที่ ' + staffMoves + ' คนที่ถูกย้ายหรือนำออก จะกลับเป็นครูธรรมดา (เจ้าหน้าที่เป็นแอดมินของกลุ่มที่สังกัดเท่านั้น)' : '');
        var ok = await askConfirm(msg, 'ยืนยันสมาชิกกลุ่ม');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึกสมาชิก', function () { return apiCall('adminSetDepartmentMembers', { department: gmDept, userIds: ids }); }, { successLabel: 'บันทึกสมาชิกแล้ว' });
        if (r.ok) { hideModalEl(gmModal); await refreshAfterGroupChange(); }
        else { errBox.textContent = r.error.message; errBox.hidden = false; }
      });

      // ---- ป็อปอัป "เปลี่ยนชื่อ" ----
      var grpRenameModal = document.getElementById('groupRenameModal');
      var grpRenameFrom = '';
      function openGroupRename(dept) {
        grpRenameFrom = dept;
        document.getElementById('grpRenameFrom').textContent = 'ชื่อปัจจุบัน: ' + groupLabel(dept);
        document.getElementById('grpRenameInput').value = dept;
        document.getElementById('grpRenameError').hidden = true;
        showModalEl(grpRenameModal);
      }
      document.getElementById('grpRenameCancel').addEventListener('click', function () { hideModalEl(grpRenameModal); });
      document.getElementById('grpRenameCloseX').addEventListener('click', function () { hideModalEl(grpRenameModal); });
      document.getElementById('grpRenameForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('grpRenameError');
        errBox.hidden = true;
        var to = normalizeGroupName(document.getElementById('grpRenameInput').value);
        if (!to) { errBox.textContent = 'กรุณากรอกชื่อกลุ่มบริหารงานใหม่'; errBox.hidden = false; return; }
        if (to === grpRenameFrom) { hideModalEl(grpRenameModal); return; }
        if (currentDepartments.indexOf(to) !== -1) { errBox.textContent = 'มีกลุ่มบริหารงานชื่อนี้อยู่แล้ว'; errBox.hidden = false; return; }
        var ok = await askConfirm('ยืนยันเปลี่ยนชื่อ "' + groupLabel(grpRenameFrom) + '" เป็น "' + groupLabel(to) + '"? สมาชิก ประเภทงาน หัวเรื่องบันทึกข้อความ คำสั่งในคลังคำสั่ง และชื่อผู้ลงนามของกลุ่มจะเปลี่ยนตามให้ทั้งหมด', 'ยืนยันการเปลี่ยนชื่อ');
        if (!ok) return;
        var r = await withProgress('กำลังเปลี่ยนชื่อกลุ่ม', function () { return apiCall('adminRenameDepartment', { from: grpRenameFrom, to: to }); }, { successLabel: 'เปลี่ยนชื่อกลุ่มแล้ว' });
        if (r.ok) { selectedDept = to; hideModalEl(grpRenameModal); await refreshAfterGroupChange({ renamed: true }); }
        else { errBox.textContent = r.error.message; errBox.hidden = false; }
      });

      async function saveDepartments(nextList) {
        var errBox = document.getElementById('deptError');
        errBox.hidden = true;
        var r = await withProgress('กำลังบันทึก', function () {
          return apiCall('adminUpdateSettings', { departments: nextList });
        }, { successLabel: 'เพิ่มกลุ่มบริหารงานแล้ว' });
        if (r.ok) {
          resetSettingsCache();
          currentDepartments = r.data.departments || [];
          renderGroups();
          return true;
        }
        errBox.textContent = r.error.message;
        errBox.hidden = false;
        return false;
      }
      var deptAddModal = document.getElementById('deptAddModal');
      document.getElementById('openDeptAddBtn').addEventListener('click', function () {
        document.getElementById('deptNewName').value = '';
        document.getElementById('deptAddError').hidden = true;
        showModalEl(deptAddModal);
        setTimeout(function () { document.getElementById('deptNewName').focus(); }, 60);
      });
      document.getElementById('deptAddCancel').addEventListener('click', function () { hideModalEl(deptAddModal); });
      document.getElementById('deptAddCloseX').addEventListener('click', function () { hideModalEl(deptAddModal); });
      document.getElementById('deptAddForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('deptAddError');
        errBox.hidden = true;
        var input = document.getElementById('deptNewName');
        var name = normalizeGroupName(input.value);
        if (!name) { errBox.textContent = 'กรุณากรอกชื่อกลุ่มบริหารงาน'; errBox.hidden = false; return; }
        if (currentDepartments.indexOf(name) !== -1) { errBox.textContent = 'มีกลุ่มบริหารงานชื่อนี้อยู่แล้ว'; errBox.hidden = false; return; }
        hideModalEl(deptAddModal);
        selectedDept = name; // เปิดการ์ดของกลุ่มใหม่ทันที
        if (await saveDepartments(currentDepartments.concat([name]))) input.value = '';
      });

      // ---------- ปรับแต่งการแสดงผลงาน: จัดลำดับ "ประเภทงาน" (เฉพาะ Super Admin) — ตั้งแต่ V11.5 ----------
      // แทนที่ระบบเดิม (หน้า "จัดการ Layout" V11.1) ที่ Super Admin ต้องจัดเรียงทีละครู — ตอนนี้จัดลำดับที่ "ประเภทงาน"
      // ครั้งเดียว มีผลกับผลงานทุกชิ้นของทุกครูโดยอัตโนมัติ (เหมือนรูปแบบการ์ดพรีวิว ดู adminSetWorkCategoryTemplate ด้านบน)
      var currentCatOrder = []; // array ของ object ประเภทงาน (จาก adminListWorkCategories) เรียงตามลำดับที่กำลังแก้ไขอยู่บนจอ
      loadDisplayOrder = async function () {
        var wrap = document.getElementById('displayOrderWrap');
        var saveBar = document.getElementById('displayOrderSaveBar');
        try {
          var both = await Promise.all([apiCall('adminListWorkCategories', {}), apiCall('publicGetSettings', {}).catch(function () { return {}; })]); // เรียงตาม display_order มาจาก Worker อยู่แล้ว
          var rows = both[0];
          currentCatOrder = withCertEntry(rows, both[1].certDisplayPos, both[1].stuDisplayPos, both[1].stuFirst);
          if (rows.length === 0) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีประเภทงาน — ไปเพิ่มที่แท็บ "ข้อมูลหลัก" ก่อน</div>'; saveBar.hidden = true; return; }
          saveBar.hidden = false;
          renderDisplayOrder();
        } catch (err) {
          wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
          saveBar.hidden = true;
        }
      };
      // (1.32.101026) การ์ด "ลำดับการแสดงผลงาน" อยู่แท็บเดียวกับ "ประเภทงาน" แล้ว — เพิ่ม/แก้/ลบประเภทงานทุกครั้งต้องรีเฟรชรายการจัดลำดับให้ตรงกันด้วย
      var _loadCategoriesBase = loadCategories;
      loadCategories = async function () { await _loadCategoriesBase(); await loadDisplayOrder(); };
      // 1.71: กล่อง "เกียรติบัตร" ในหน้าแสดงผลงานเป็นรายการหนึ่งในลำดับนี้ด้วย (id '__certs__' — Worker เก็บตำแหน่งที่ settings.certDisplayPos)
      // 2.42.3: + กล่อง "ผลงานนักเรียน" (id '__stu__' — settings.stuDisplayPos · null = ต่อท้ายกล่องเกียรติบัตร)
      function withCertEntry(rows, pos, spos, stuFirst) {
        var list = rows.slice(), n = rows.length;
        var slot = function (p) { if (p === null || p === undefined || p === '') return n; p = Number(p); return (!isFinite(p) || p < 0 || p > n) ? n : Math.trunc(p); };
        var cE = { id: '__certs__', name: 'เกียรติบัตร', isCerts: true, slot: slot(pos) };
        var sE = { id: '__stu__', name: 'ผลงานนักเรียน', isCerts: true, isStu: true, slot: (spos === null || spos === undefined || spos === '') ? cE.slot : slot(spos) };
        var first = (stuFirst && spos !== null && spos !== undefined && spos !== '') ? [sE, cE] : [cE, sE];
        // ใส่จากตำแหน่งท้ายไปหน้า เพื่อไม่ให้ index เลื่อน (ตำแหน่งเท่ากัน = เรียงตาม first)
        var order = first.slice().sort(function (a, b) { return a.slot - b.slot; });
        for (var i = order.length - 1; i >= 0; i--) list.splice(order[i].slot, 0, order[i]);
        return list;
      }
      function renderDisplayOrder() {
        var wrap = document.getElementById('displayOrderWrap');
        var html = '<div class="card" style="padding:0; box-shadow:none; border:none;">';
        currentCatOrder.forEach(function (c, idx) {
          html += '<div class="layout-row' + (c.isCerts ? ' layout-row-certs' : '') + '" data-order-id="' + escapeHtml(c.id) + '">' +
            (c.isCerts ? '<div class="thumb thumb-certs" title="' + (c.isStu ? 'ผลงานนักเรียนที่ครูเป็นผู้ฝึกสอน' : 'เกียรติบัตรที่ครูได้รับ') + '"><i class="fa-solid ' + (c.isStu ? 'fa-medal' : 'fa-award') + '" aria-hidden="true"></i></div>' : '<div class="thumb" title="สีของกลุ่มบริหารงาน" style="background:' + categoryColor(c) + ';"></div>') +
            '<div class="info"><div class="t">' + escapeHtml(c.name) + (c.isCerts ? ' <span class="cat-dept-badge cat-dept-none">' + (c.isStu ? 'ผลงานนักเรียนที่ครูเป็นผู้ฝึกสอน (คลังเกียรติบัตร)' : 'เกียรติบัตรที่ครูได้รับ (คลังเกียรติบัตร)') + '</span>' : '') + (c.department ? ' <span class="cat-dept-badge"' + deptColorAttr(c.department) + '>' + escapeHtml(groupLabel(c.department)) + '</span>' : '') + '</div><div class="s">ลำดับที่ ' + (idx + 1) + '</div></div>' +
            '<div class="arrows">' +
              '<button type="button" class="btn btn-ghost btn-sm cat-move-up" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + ' title="เลื่อนขึ้น">▲</button>' +
              '<button type="button" class="btn btn-ghost btn-sm cat-move-down" data-idx="' + idx + '"' + (idx === currentCatOrder.length - 1 ? ' disabled' : '') + ' title="เลื่อนลง">▼</button>' +
            '</div>' +
          '</div>';
        });
        html += '</div>';
        wrap.innerHTML = html;
        wrap.querySelectorAll('.cat-move-up').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var idx = parseInt(btn.getAttribute('data-idx'), 10);
            if (idx <= 0) return;
            var tmp = currentCatOrder[idx - 1]; currentCatOrder[idx - 1] = currentCatOrder[idx]; currentCatOrder[idx] = tmp;
            renderDisplayOrder();
          });
        });
        wrap.querySelectorAll('.cat-move-down').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var idx = parseInt(btn.getAttribute('data-idx'), 10);
            if (idx >= currentCatOrder.length - 1) return;
            var tmp = currentCatOrder[idx + 1]; currentCatOrder[idx + 1] = currentCatOrder[idx]; currentCatOrder[idx] = tmp;
            renderDisplayOrder();
          });
        });
      }
      document.getElementById('saveDisplayOrderBtn').addEventListener('click', async function () {
        var ok = await askConfirm('ยืนยันบันทึกลำดับการแสดงผลงานตามประเภทงานนี้? การเปลี่ยนแปลงจะมีผลกับหน้าโชว์ผลงานสาธารณะของ<b>ทุกครู</b>ทันที', 'ยืนยันการบันทึกลำดับ');
        if (!ok) return;
        var categoryIds = currentCatOrder.map(function (c) { return c.id; });
        var r = await withProgress('กำลังบันทึกลำดับ', function () {
          return apiCall('adminReorderWorkCategories', { categoryIds: categoryIds });
        }, { successLabel: 'บันทึกลำดับเรียบร้อยแล้ว' });
        if (r.ok) { resetSettingsCache(); try { var ps = await getSiteSettings(); currentCatOrder = withCertEntry(r.data, ps.certDisplayPos, ps.stuDisplayPos, ps.stuFirst); } catch (e) { /* คงลำดับบนจอ */ } renderDisplayOrder(); }
      });

      document.getElementById('openCreateCatBtn').addEventListener('click', function () {
        document.getElementById('createCatForm').reset();
        document.getElementById('catColor').value = '#3457d5';
        renderTemplateOptions(document.getElementById('catTemplate'), '');
        renderDepartmentOptions(document.getElementById('catDepartment'), '');
        document.getElementById('catHideFromPortfolio').checked = false; // ค่าเริ่มต้น: แสดงในหน้าแสดงผลงานครูตามปกติ
        document.getElementById('createCatError').hidden = true;
        renderFieldCheckboxes('catFieldsCheckboxes', 'catFields', []);
        switchCatTab('basic');
        showModalEl(createCatModalEl);
      });
      document.getElementById('createCatClose').addEventListener('click', function () { hideModalEl(createCatModalEl); });
      document.getElementById('createCatModalCloseX').addEventListener('click', function () { hideModalEl(createCatModalEl); });
      // 1.93: วิธีส่งงาน 3 แบบ (system / notice / check)
      function catSubMode(prefix) { var c = document.querySelector('input[name="' + prefix + 'SubMode"]:checked'); return c ? c.value : 'system'; }
      function setCatSubMode(prefix, v) { var c = document.querySelector('input[name="' + prefix + 'SubMode"][value="' + v + '"]'); if (c) c.checked = true; }
      document.getElementById('createCatForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('createCatError');
        errBox.hidden = true;
        var catNameVal = document.getElementById('catName').value.trim();
        var catColorVal = document.getElementById('catColor').value;
        var catTemplateVal = document.getElementById('catTemplate').value;
        var catFieldsVal; try { catFieldsVal = readCheckedFields('catFields'); } catch (fe) { errBox.textContent = fe.message; errBox.hidden = false; return; } // 1.97
        var catModeVal = catSubMode('cat'); // 1.93
        var catNoSubmissionVal = catModeVal !== 'system' && catModeVal !== 'survey'; // 1.98: แบบสำรวจ = ส่งผ่านระบบ
        if (catModeVal === 'survey' && !catFieldsVal.length) { errBox.textContent = 'แบบสำรวจต้องมีคำถามอย่างน้อย 1 ข้อ — ตั้งที่แท็บ "ข้อมูลที่ต้องกรอก"'; errBox.hidden = false; switchCatTab('fields'); return; }
        var catRoomBasedVal = Number(document.getElementById('catRoomMode').value); // 1.90 · 1.96: 0–3
        if (catRoomBasedVal && catNoSubmissionVal) { errBox.textContent = 'งานตามห้องต้องเลือกวิธีส่งงานเป็น "ส่งผ่านระบบ"'; errBox.hidden = false; return; }
        if (catRoomBasedVal && catModeVal === 'survey') { errBox.textContent = 'แบบสำรวจใช้กับงานตามห้องไม่ได้'; errBox.hidden = false; return; }
        var catDepartmentVal = document.getElementById('catDepartment').value;
        var catHideFromPortfolioVal = document.getElementById('catHideFromPortfolio').checked;
        var ok = await askConfirm('ยืนยันเพิ่มประเภทงาน "' + catNameVal + '"?', 'ยืนยันการเพิ่มประเภทงาน');
        if (!ok) return;
        var r = await withProgress('กำลังเพิ่มประเภทงาน', function () {
          return apiCall('adminCreateWorkCategory', { name: catNameVal, color: catColorVal, displayTemplate: catTemplateVal, customFields: catFieldsVal, noSubmission: catNoSubmissionVal, manualCheck: catModeVal === 'check', survey: catModeVal === 'survey', roomMode: catRoomBasedVal, sendPrefix: document.getElementById('catSendPrefix').checked, department: catDepartmentVal, hideFromPortfolio: catHideFromPortfolioVal || catModeVal === 'survey' });
        }, { successLabel: 'เพิ่มประเภทงานแล้ว' });
        if (r.ok) {
          hideModalEl(createCatModalEl);
          loadCategories();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
        }
      });
      // ---------- ป็อปอัป "แก้ไขประเภทงาน" (ตั้งแต่ 1.29.091026) ----------
      // บันทึกเฉพาะค่าที่เปลี่ยนจริง (เทียบกับค่าเดิมตอนเปิดป็อปอัป) โดยเรียก endpoint เดิมทีละตัว — ไม่ต้องเพิ่ม API ฝั่ง Worker
      var editCatOriginal = null;
      function switchEditCatTab(tabName) {
        ['basic', 'fields'].forEach(function (t) {
          document.getElementById('ecTabBtn-' + t).classList.toggle('active', t === tabName);
          document.getElementById('ecTab-' + t).classList.toggle('active', t === tabName);
        });
      }
      document.getElementById('ecTabBtn-basic').addEventListener('click', function () { switchEditCatTab('basic'); });
      document.getElementById('ecTabBtn-fields').addEventListener('click', function () { switchEditCatTab('fields'); });
      openEditCatModal = function (cat) {
        editCatOriginal = {
          color: cat.color || '#3457d5', template: normalizeTemplate(cat.displayTemplate), noSubmission: !!cat.noSubmission, manualCheck: !!cat.manualCheck, survey: !!cat.survey, roomMode: Number(cat.roomMode != null ? cat.roomMode : (cat.roomBased ? 1 : 0)), name: cat.name, sendPrefix: !!cat.sendPrefix,
          department: cat.department || '', hideFromPortfolio: !!cat.hideFromPortfolio,
          fields: JSON.stringify(cat.customFields || [])
        };
        document.getElementById('editCatId').value = cat.id;
        document.getElementById('editCatTitle').textContent = 'แก้ไขประเภทงาน';
        document.getElementById('editCatNameInput').value = cat.name; // 1.96: แก้ชื่อได้
        document.getElementById('editCatSendPrefix').checked = editCatOriginal.sendPrefix;
        document.getElementById('editCatColor').value = editCatOriginal.color;
        renderTemplateOptions(document.getElementById('editCatTemplate'), editCatOriginal.template);
        setCatSubMode('editCat', editCatOriginal.manualCheck ? 'check' : (editCatOriginal.noSubmission ? 'notice' : (editCatOriginal.survey ? 'survey' : 'system'))); // 1.93 · 1.98 survey
        document.getElementById('editCatRoomMode').value = String(editCatOriginal.roomMode); // 1.90 · 1.96: 3 แบบ
        renderDepartmentOptions(document.getElementById('editCatDepartment'), editCatOriginal.department);
        document.getElementById('editCatHideFromPortfolio').checked = editCatOriginal.hideFromPortfolio;
        renderFieldCheckboxes('editCatFieldsCheckboxes', 'editCat', cat.customFields || []);
        document.getElementById('editCatError').hidden = true;
        switchEditCatTab('basic');
        showModalEl(editCatModalEl);
      };
      document.getElementById('editCatClose').addEventListener('click', function () { hideModalEl(editCatModalEl); });
      document.getElementById('editCatModalCloseX').addEventListener('click', function () { hideModalEl(editCatModalEl); });
      document.getElementById('editCatForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('editCatError');
        errBox.hidden = true;
        var catId = document.getElementById('editCatId').value;
        var o = editCatOriginal;
        var nextFields; try { nextFields = readCheckedFields('editCat'); } catch (fe) { errBox.textContent = fe.message; errBox.hidden = false; return; } // 1.97
        var next = {
          color: document.getElementById('editCatColor').value,
          template: document.getElementById('editCatTemplate').value,
          noSubmission: catSubMode('editCat') !== 'system' && catSubMode('editCat') !== 'survey',
          survey: catSubMode('editCat') === 'survey', // 1.98
          manualCheck: catSubMode('editCat') === 'check',
          roomMode: Number(document.getElementById('editCatRoomMode').value),
          name: document.getElementById('editCatNameInput').value.replace(/\s+/g, ' ').trim(),
          sendPrefix: document.getElementById('editCatSendPrefix').checked,
          department: document.getElementById('editCatDepartment').value,
          hideFromPortfolio: document.getElementById('editCatHideFromPortfolio').checked,
          fields: nextFields
        };
        var calls = [];
        if (next.color !== o.color) calls.push(['adminSetWorkCategoryColor', { categoryId: catId, color: next.color }]);
        if (next.template !== o.template) calls.push(['adminSetWorkCategoryTemplate', { categoryId: catId, template: next.template }]);
        if (!next.name) { errBox.textContent = 'กรุณากรอกชื่อประเภทงาน'; errBox.hidden = false; return; }
        if (next.name !== o.name || next.sendPrefix !== o.sendPrefix) calls.unshift(['adminRenameWorkCategory', { categoryId: catId, name: next.name, sendPrefix: next.sendPrefix }]); // 1.96
        if (next.roomMode && next.noSubmission) { errBox.textContent = 'งานตามห้องต้องเป็นงานที่ส่งผ่านระบบ'; errBox.hidden = false; return; }
        if (next.roomMode && next.survey) { errBox.textContent = 'แบบสำรวจใช้กับงานตามห้องไม่ได้'; errBox.hidden = false; return; }
        if (next.survey && !next.fields.length) { errBox.textContent = 'แบบสำรวจต้องมีคำถามอย่างน้อย 1 ข้อ — ตั้งที่แท็บ "ข้อมูลที่ต้องกรอก"'; errBox.hidden = false; switchEditCatTab('fields'); return; }
        if (next.roomMode !== o.roomMode && !next.roomMode) calls.push(['adminSetWorkCategoryRoomBased', { categoryId: catId, roomMode: 0 }]);
        if (next.noSubmission !== o.noSubmission || next.manualCheck !== o.manualCheck) calls.push(['adminSetWorkCategoryNoSubmission', { categoryId: catId, noSubmission: next.noSubmission, manualCheck: next.manualCheck }]);
        if (next.roomMode !== o.roomMode && next.roomMode) calls.push(['adminSetWorkCategoryRoomBased', { categoryId: catId, roomMode: next.roomMode }]);
        if (next.survey !== o.survey) { calls.push(['adminSetWorkCategorySurvey', { categoryId: catId, survey: next.survey }]); if (next.survey && !next.hideFromPortfolio) { next.hideFromPortfolio = true; } } // 1.98: แบบสำรวจไม่ขึ้นหน้าผลงานครู
        if (next.department !== o.department) calls.push(['adminSetWorkCategoryDepartment', { categoryId: catId, department: next.department }]);
        if (next.hideFromPortfolio !== o.hideFromPortfolio) calls.push(['adminSetWorkCategoryPortfolioVisibility', { categoryId: catId, hideFromPortfolio: next.hideFromPortfolio }]);
        if (JSON.stringify(next.fields) !== o.fields) calls.push(['adminUpdateWorkCategoryFields', { categoryId: catId, customFields: next.fields }]);
        if (calls.length === 0) { hideModalEl(editCatModalEl); return; }
        var ok = await askConfirm('ยืนยันบันทึกการแก้ไขประเภทงานนี้? (' + calls.length + ' รายการที่เปลี่ยน)', 'ยืนยันการบันทึก');
        if (!ok) return;
        var r = await withProgress('กำลังบันทึก', async function () {
          for (var i = 0; i < calls.length; i++) { await apiCall(calls[i][0], calls[i][1]); }
          return true;
        }, { successLabel: 'บันทึกแล้ว' });
        if (r.ok) {
          hideModalEl(editCatModalEl);
          loadCategories();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
          loadCategories();
        }
      });
      // หมายเหตุ: ไม่เรียก loadCategories() ตรงนี้ตั้งแต่แรก — ปล่อยให้ tabLoaders.general (ด้านล่าง) เป็นคนเรียกตอนแท็บ "ทั่วไป" ถูกเปิดจริง เพื่อเลี่ยงการโหลดซ้ำซ้อน

      // ---------- เว็บไซต์โรงเรียน (เฉพาะ Super Admin) — ตั้งแต่ V11.9 ----------
      var extLinkModalEl = document.getElementById('extLinkModal');
      var currentExtLinks = [];
      var extLinkPendingImage = null; // { base64, mimeType } — รูปที่เพิ่งเลือกไว้ ยังไม่ได้บันทึกจนกว่าจะกด submit
      var extLinkImageRemoved = false; // ผู้ใช้กด "เอารูปออก" ไว้ — ส่ง removeImage:true ตอนบันทึก

      loadExtLinks = async function () {
        var wrap = document.getElementById('extLinkListWrap');
        try {
          var rows = await apiCall('adminListExternalLinks', {});
          currentExtLinks = rows;
          renderExtLinks();
        } catch (err) {
          wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
        }
      };
      function renderExtLinks() {
        var wrap = document.getElementById('extLinkListWrap');
        if (currentExtLinks.length === 0) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีปุ่มลิงก์เว็บไซต์โรงเรียน</div>'; return; }
        var html = '';
        currentExtLinks.forEach(function (l, idx) {
          var thumb = l.imageDataUrl
            ? '<img src="' + l.imageDataUrl + '" alt="" style="width:44px; height:44px; object-fit:contain; border-radius:22%;" />'
            : '<div title="สีปุ่ม" style="width:44px; height:44px; border-radius:8px; background:' + (l.color || '#3457d5') + '; flex-shrink:0;"></div>';
          html += '<div class="event-list-item">' + thumb +
            '<div style="flex:1; min-width:0;"><div class="sub-item-title">' + escapeHtml(l.name) + '</div>' +
            '<div class="sub-item-meta" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + escapeHtml(l.url) + '</div></div>' +
            '<div style="display:flex; gap:6px; flex-shrink:0; align-items:center;">' +
            '<button type="button" class="btn btn-ghost btn-sm extlink-move-up" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + ' title="เลื่อนขึ้น">▲</button>' +
            '<button type="button" class="btn btn-ghost btn-sm extlink-move-down" data-idx="' + idx + '"' + (idx === currentExtLinks.length - 1 ? ' disabled' : '') + ' title="เลื่อนลง">▼</button>' +
            '<button class="btn btn-secondary btn-sm" data-edit-id="' + l.id + '">แก้ไข</button>' +
            '<button class="btn btn-danger btn-sm" data-del-id="' + l.id + '" data-del-name="' + escapeHtml(l.name) + '">ลบ</button>' +
            '</div></div>';
        });
        wrap.innerHTML = html;
        wrap.querySelectorAll('.extlink-move-up').forEach(function (btn) {
          btn.addEventListener('click', function () { moveExtLink(parseInt(btn.getAttribute('data-idx'), 10), -1); });
        });
        wrap.querySelectorAll('.extlink-move-down').forEach(function (btn) {
          btn.addEventListener('click', function () { moveExtLink(parseInt(btn.getAttribute('data-idx'), 10), 1); });
        });
        wrap.querySelectorAll('button[data-edit-id]').forEach(function (btn) {
          btn.addEventListener('click', function () { openExtLinkModal(btn.getAttribute('data-edit-id')); });
        });
        wrap.querySelectorAll('button[data-del-id]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            var ok = await askConfirm('ลบปุ่มลิงก์ "' + btn.getAttribute('data-del-name') + '"? ปุ่มนี้จะหายไปจากหน้าฮับทันที', 'ยืนยันการลบ');
            if (!ok) return;
            var r = await withProgress('กำลังลบ', function () {
              return apiCall('adminDeleteExternalLink', { linkId: btn.getAttribute('data-del-id') });
            }, { successLabel: 'ลบปุ่มลิงก์แล้ว' });
            if (r.ok) loadExtLinks(); else showToast(r.error.message, true);
          });
        });
      }
      async function moveExtLink(idx, dir) {
        var otherIdx = idx + dir;
        if (otherIdx < 0 || otherIdx >= currentExtLinks.length) return;
        var tmp = currentExtLinks[otherIdx]; currentExtLinks[otherIdx] = currentExtLinks[idx]; currentExtLinks[idx] = tmp;
        renderExtLinks();
        try {
          var linkIds = currentExtLinks.map(function (l) { return l.id; });
          currentExtLinks = await apiCall('adminReorderExternalLinks', { linkIds: linkIds });
          renderExtLinks();
        } catch (err) {
          showToast(err.message, true);
          loadExtLinks();
        }
      }

      function resetExtLinkImageState() {
        extLinkPendingImage = null;
        extLinkImageRemoved = false;
        document.getElementById('extLinkImageFile').value = '';
      }
      // 1.52.121026: ตัวอย่างปุ่มจริง (ใช้ extLinkButtonHtml เดียวกับหน้าแรก) อัปเดตตามชื่อ/สี/รูปที่เลือก
      var extLinkPreviewImage = '';
      function renderExtLinkPreview() {
        var box = document.getElementById('extLinkPreview');
        box.innerHTML = extLinkButtonHtml({ name: document.getElementById('extLinkName').value.trim() || 'ชื่อปุ่ม', url: '#', color: document.getElementById('extLinkColor').value, imageDataUrl: extLinkPreviewImage }, { preview: true });
        enhanceExtLinkImages(box);
      }
      function renderExtLinkImagePreview(dataUrl, name) {
        extLinkPreviewImage = dataUrl || '';
        document.getElementById('extLinkRemoveImageBtn').hidden = !dataUrl;
        document.getElementById('extLinkImageName').textContent = dataUrl ? (name || 'ใช้รูปที่อัปโหลดไว้') : 'ยังไม่ได้เลือกรูป — ใช้ปุ่มสี';
        renderExtLinkPreview();
      }
      var EXT_SWATCHES = ['#3457d5', '#4f46e5', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#d97706', '#16a34a', '#0d9488', '#0284c7', '#475569', '#111827'];
      document.getElementById('extLinkSwatches').innerHTML = EXT_SWATCHES.map(function (c) { return '<button type="button" class="extlink-swatch" data-color="' + c + '" style="background:' + c + '" aria-label="สี ' + c + '"></button>'; }).join('');
      document.getElementById('extLinkSwatches').addEventListener('click', function (e) {
        var b = e.target.closest('[data-color]'); if (!b) return;
        document.getElementById('extLinkColor').value = b.getAttribute('data-color'); renderExtLinkPreview();
      });
      ['extLinkName', 'extLinkColor'].forEach(function (id) { document.getElementById(id).addEventListener('input', renderExtLinkPreview); });
      document.getElementById('extLinkImagePickBtn').addEventListener('click', function () { document.getElementById('extLinkImageFile').click(); });
      function openExtLinkModal(linkId) {
        document.getElementById('createExtLinkError').hidden = true;
        document.getElementById('extLinkForm').reset();
        resetExtLinkImageState();
        var target = linkId ? currentExtLinks.filter(function (l) { return l.id === linkId; })[0] : null;
        document.getElementById('extLinkEditId').value = target ? target.id : '';
        document.getElementById('extLinkModalTitle').textContent = target ? 'แก้ไขปุ่มลิงก์เว็บไซต์โรงเรียน' : 'เพิ่มปุ่มลิงก์เว็บไซต์โรงเรียน';
        document.getElementById('extLinkSubmitBtn').textContent = target ? 'บันทึก' : 'เพิ่มปุ่ม';
        document.getElementById('extLinkName').value = target ? target.name : '';
        document.getElementById('extLinkUrl').value = target ? target.url : '';
        document.getElementById('extLinkColor').value = (target && target.color) || '#3457d5';
        renderExtLinkImagePreview(target ? target.imageDataUrl : '');
        showModalEl(extLinkModalEl);
      }
      document.getElementById('openCreateExtLinkBtn').addEventListener('click', function () { openExtLinkModal(null); });
      document.getElementById('extLinkModalClose').addEventListener('click', function () { hideModalEl(extLinkModalEl); });
      document.getElementById('extLinkModalCloseX').addEventListener('click', function () { hideModalEl(extLinkModalEl); });
      document.getElementById('extLinkImageFile').addEventListener('change', async function (e) {
        var file = e.target.files[0];
        if (!file) return;
        try {
          var resized = await resizeImageToBase64(file, 480);
          extLinkPendingImage = resized;
          extLinkImageRemoved = false;
          renderExtLinkImagePreview('data:' + resized.mimeType + ';base64,' + resized.base64, file.name);
        } catch (err) {
          showToast(err.message, true);
        }
        e.target.value = '';
      });
      document.getElementById('extLinkRemoveImageBtn').addEventListener('click', function () {
        extLinkPendingImage = null;
        extLinkImageRemoved = true;
        renderExtLinkImagePreview('');
      });
      document.getElementById('extLinkForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('createExtLinkError');
        errBox.hidden = true;
        var editId = document.getElementById('extLinkEditId').value;
        var nameVal = document.getElementById('extLinkName').value.trim();
        var urlVal = document.getElementById('extLinkUrl').value.trim();
        var colorVal = document.getElementById('extLinkColor').value;
        var ok = await askConfirm(editId ? ('ยืนยันบันทึกการแก้ไขปุ่ม "' + nameVal + '"?') : ('ยืนยันเพิ่มปุ่มลิงก์ "' + nameVal + '"?'), 'ยืนยันการบันทึก');
        if (!ok) return;
        var payload = { name: nameVal, url: urlVal, color: colorVal };
        if (extLinkPendingImage) { payload.imageBase64 = extLinkPendingImage.base64; payload.mimeType = extLinkPendingImage.mimeType; }
        if (extLinkImageRemoved) payload.removeImage = true;
        var r;
        if (editId) {
          payload.linkId = editId;
          r = await withProgress('กำลังบันทึก', function () { return apiCall('adminUpdateExternalLink', payload); }, { successLabel: 'บันทึกแล้ว' });
        } else {
          r = await withProgress('กำลังเพิ่มปุ่ม', function () { return apiCall('adminCreateExternalLink', payload); }, { successLabel: 'เพิ่มปุ่มลิงก์แล้ว' });
        }
        if (r.ok) {
          hideModalEl(extLinkModalEl);
          loadExtLinks();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
        }
      });
    }

    // ---------- Users ----------
    var allUsers = [];

    // ---------- ฟอร์มสร้างบัญชี: ช่องที่แสดงตามประเภทบัญชี (1.42.111026) ----------
    // ครู → ต้องเลือกกลุ่มบริหารงาน + แต่งตั้งเป็นเจ้าหน้าที่ได้ · ผู้บริหาร → ตำแหน่ง · ผู้ดูแลระบบสูงสุด → ไม่มีช่องเพิ่มเติม
    // (ฟอร์มนี้ถูกลบออกจาก DOM สำหรับผู้ที่ไม่ใช่ Super Admin — class super-admin-only)
    function syncCuDepartmentFieldVisibility() {
      var roleEl = document.getElementById('cuRole');
      if (!roleEl) return;
      var v = roleEl.value;
      document.getElementById('cuDepartmentField').hidden = v !== 'teacher';
      document.getElementById('cuStaffField').hidden = v !== 'teacher';
      document.getElementById('cuJoinField').hidden = v !== 'teacher';
      document.getElementById('cuExecPositionField').hidden = v !== 'executive';
      var inf = document.getElementById('cuInternFields'); if (inf) inf.hidden = v !== 'intern';
      if (v === 'intern') fillMentorSelect(document.getElementById('cuMentor'), '');
    }
    // 2.02.0: รายชื่อครูพี่เลี้ยง (ครู/เจ้าหน้าที่/ผู้บริหารที่ใช้งานอยู่ — ไม่รวมนักศึกษาและ Super Admin)
    function mentorCandidates() { return (allUsers || []).filter(function (u) { return u.status === 'active' && u.role !== 'intern' && !(u.role === 'admin' && !u.hasHub); }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'th'); }); }
    function fillMentorSelect(sel, cur) {
      if (!sel) return;
      sel.innerHTML = '<option value="">— เลือกครูพี่เลี้ยง —</option>' + mentorCandidates().map(function (u) { return '<option value="' + escapeHtml(u.id) + '"' + (u.id === cur ? ' selected' : '') + '>' + escapeHtml(u.name) + (u.subjectGroup ? ' (' + escapeHtml(u.subjectGroup) + ')' : '') + '</option>'; }).join('');
    }
    if (isSuperAdminSession && document.getElementById('cuRole')) {
      document.getElementById('cuRole').addEventListener('change', syncCuDepartmentFieldVisibility);
    }

    // หมายเหตุ (ตั้งแต่ V10.0): loadUsers() ยังถูกเรียกจากแท็บ "ปฏิทิน" ด้วย (ensureUsersLoaded — ใช้เติม dropdown ผู้รับ/ป้ายชื่อผู้รับ)
    // ซึ่งเจ้าหน้าที่ฝ่ายวิชาการก็เข้าแท็บนี้ได้ แต่แท็บ "จัดการบัญชี" (#userTableWrap) เป็น super-admin-only แล้ว จึงอาจไม่มีอยู่ใน DOM — ต้องกัน null ไว้
    async function loadUsers() {
      var wrap = document.getElementById('userTableWrap');
      try {
        allUsers = await apiCall('adminListUsers', {});
        renderUserTable();
        if (typeof renderWelcomeBulk === 'function') renderWelcomeBulk(); // 1.85
      } catch (err) {
        if (wrap) wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }

    // ตั้งแต่ 1.26.081026: ป้ายชื่อเจ้าหน้าที่แสดงฝ่ายที่สังกัดต่อท้าย (ถ้าตั้งไว้) แทนชื่อ "เจ้าหน้าที่ฝ่ายวิชาการ" เดิมที่ hardcode ไว้ตัวเดียว
    // 1.58: ป้ายสถานะบัญชี — ระงับ + มีวันที่ย้ายออก = "ย้ายออก"
    function statusBadgeHtml(u) {
      if (u.status === 'active') return '<span class="badge badge-active">ใช้งานอยู่</span>';
      if (u.leftAt) return '<span class="badge badge-moved" title="ย้ายออกเมื่อ ' + escapeHtml(formatDateThai(u.leftAt)) + '">ย้ายออก ' + escapeHtml(formatDateThai(u.leftAt)) + '</span>';
      return '<span class="badge badge-archived">ระงับ</span>';
    }
    function roleBadge(u) {
      if (u.role === 'intern') { // 2.02.0
        var it = u.intern || {}, mt = (allUsers || []).filter(function (x) { return x.id === u.mentorId; })[0];
        var exp = it.until && it.until < todayYmd();
        return '<span class="badge badge-intern">นักศึกษาฝึกสอน</span>' + (exp ? ' <span class="badge badge-archived">ครบกำหนดแล้ว</span>' : '') +
          '<div class="hint">ครูพี่เลี้ยง: ' + escapeHtml(mt ? mt.name : '-') + (it.until ? ' · ถึง ' + escapeHtml(formatDateThai(it.until)) : '') + '</div>';
      }
      if (u.role === 'executive') return '<span class="badge badge-exec">' + escapeHtml(u.position || 'ผู้บริหาร') + '</span>';
      // ครูที่ยังไม่ระบุกลุ่มบริหารงาน (1.44.111026: ไม่บังคับแล้ว) — ป้ายบอกเฉยๆ ไม่ใช่คำเตือน
      var noGroup = ' <span class="hint">ไม่ระบุกลุ่ม</span>';
      if (u.role === 'teacher') return '<span class="badge badge-teacher">ครู</span>' + (u.department ? ' <span class="hint dept-tag"' + deptColorAttr(u.department) + '>' + escapeHtml(groupLabel(u.department)) + '</span>' : noGroup);
      if (u.isSysAdmin) return '<span class="badge badge-sys">แอดมินระบบ</span>' + (u.department ? ' <span class="hint dept-tag"' + deptColorAttr(u.department) + '>' + escapeHtml(groupLabel(u.department)) + '</span>' : ''); // 1.94
      if (u.hasHub) return '<span class="badge badge-admin"' + deptColorAttr(u.department) + '>เจ้าหน้าที่' + (u.department ? escapeHtml(groupLabel(u.department)) : '') + '</span>' + (u.department ? '' : noGroup);
      return '<span class="badge badge-super">Super Admin</span>';
    }

    // เจ้าหน้าที่ฝ่ายวิชาการจัดการได้เฉพาะบัญชีครู ส่วนบัญชีเจ้าหน้าที่/Super Admin ต้องให้ Super Admin เป็นผู้จัดการ
    function canManageUser(u) { return isSuperAdminSession || u.role === 'teacher' || u.role === 'intern'; }

    function renderUserTable() {
      var wrap = document.getElementById('userTableWrap');
      if (!wrap) return; // แท็บ "จัดการบัญชี" เป็น super-admin-only ตั้งแต่ V10.0 — เจ้าหน้าที่ฝ่ายวิชาการไม่มี element นี้เลย ไม่ต้อง render
      // ซ่อนบัญชี Super Admin ออกจากตารางจัดการบัญชีเสมอ (ทั้งมุมมอง Super Admin เองและเจ้าหน้าที่ฝ่ายวิชาการ)
      var allVisible = allUsers.filter(function (u) { return !(u.role === 'admin' && !u.hasHub); });
      // ค้นหา/กรอง (1.45.111026)
      var qEl = document.getElementById('userSearch'), tEl = document.getElementById('userTypeFilter'), stEl = document.getElementById('userStatusFilter');
      var q = qEl ? qEl.value.trim().toLowerCase() : '', ft = tEl ? tEl.value : '', fs = stEl ? stEl.value : '';
      var visibleUsers = allVisible.filter(function (u) {
        var kind = u.role === 'intern' ? 'intern' : u.role === 'executive' ? 'executive' : (u.role === 'teacher' ? 'teacher' : (u.isSysAdmin ? 'sysadmin' : 'staff'));
        if (ft && kind !== ft) return false;
        if (fs && u.status !== fs) return false;
        if (q && (String(u.name) + ' ' + String(u.username)).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var cntEl = document.getElementById('userCount');
      if (cntEl) cntEl.textContent = (q || ft || fs) ? ('พบ ' + visibleUsers.length + ' จาก ' + allVisible.length + ' บัญชี') : ('ทั้งหมด ' + allVisible.length + ' บัญชี');
      if (allVisible.length === 0) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีผู้ใช้งาน</div>'; return; }
      if (visibleUsers.length === 0) { wrap.innerHTML = '<div class="empty-state">ไม่พบบัญชีที่ตรงกับเงื่อนไข</div>'; return; }
      var html = '<table><thead><tr><th>ชื่อ-สกุล</th><th>Username</th><th>ประเภทบัญชี</th><th>สถานะ</th><th></th></tr></thead><tbody>';
      visibleUsers.forEach(function (u) {
        html += '<tr>' +
          '<td><div class="user-cell"><span class="profile-avatar"' + (canManageUser(u) ? ' data-manage-user="' + u.id + '" title="คลิกเพื่อจัดการบัญชี/เปลี่ยนรูป"' : '') + '>' + avatarInnerHtml(u.avatarUrl) + '</span><span>' + escapeHtml(u.name) + '</span></div></td>' +
          '<td>' + escapeHtml(u.username) + '</td>' +
          '<td>' + roleBadge(u) + '</td>' +
          '<td>' + statusBadgeHtml(u) + (u.joinedAt && u.status === 'active' ? '<div class="hint join-hint">เริ่มงาน ' + escapeHtml(formatDateThai(u.joinedAt)) + '</div>' : '') + '</td>' +
          '<td style="white-space:nowrap;">' +
            (canManageUser(u)
              // ตั้งแต่ 1.29.091026: รวมปุ่มจัดการบัญชี (พักใช้งาน/คืนสิทธิ์/ตั้งรหัสผ่านใหม่/แก้ไขแผนก/ลบถาวร) ไว้ในป็อปอัป "จัดการบัญชี" ที่เปิดจากปุ่มเดียว
              // แทนการวางเรียงหลายปุ่มต่อแถวจนรก — ปุ่มในป็อปอัปยังใช้ data-act เดิมทุกตัว
              ? '<button class="btn btn-secondary btn-sm" data-manage-user="' + u.id + '" data-name="' + escapeHtml(u.name) + '"><i class="fas fa-sliders ui-icon" aria-hidden="true"></i> จัดการ</button>'
              : '<span class="hint">ไม่มีสิทธิ์จัดการบัญชีนี้</span>') +
          '</td>' +
        '</tr>';
      });
      html += '</tbody></table>';
      wrap.innerHTML = html;

      wrap.querySelectorAll('[data-manage-user]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var u = allUsers.filter(function (x) { return x.id === btn.getAttribute('data-manage-user'); })[0];
          if (u) openManageUserModal(u);
        });
      });
    }

    (function () {
      var qEl = document.getElementById('userSearch');
      if (!qEl) return; // แท็บจัดการบัญชีเป็น super-admin-only
      qEl.addEventListener('input', debounce(renderUserTable, 200));
      document.getElementById('userTypeFilter').addEventListener('change', renderUserTable);
      document.getElementById('userStatusFilter').addEventListener('change', renderUserTable);
    })();
    // ---------- ป็อปอัป "จัดการบัญชี" (ตั้งแต่ 1.29.091026; แยกเป็น 3 แท็บตั้งแต่ 1.42.111026) ----------
    // แท็บ "ข้อมูล" (ชื่อ/รูปโปรไฟล์/ตั้งรหัสผ่าน) · "ประเภทบัญชี" (ครู+กลุ่มบริหารงาน+แต่งตั้งเจ้าหน้าที่ / ผู้บริหาร / Super Admin) · "สถานะ" (ระงับ/คืนสิทธิ์/ลบถาวร)
    // ป็อปอัปนี้และป็อปอัปลบถาวรเป็น super-admin-only (ถูกลบออกจาก DOM สำหรับคนอื่น) — ผูก event เฉพาะเมื่อเป็น Super Admin
    var openManageUserModal = function () {};
    function replaceUserInList(nu) {
      for (var i = 0; i < allUsers.length; i++) { if (allUsers[i].id === nu.id) { allUsers[i] = nu; return nu; } }
      return nu;
    }
    if (isSuperAdminSession && document.getElementById('manageUserModal')) {
    var manageUserModalEl = document.getElementById('manageUserModal');
    var muUser = null; // บัญชีที่กำลังเปิดอยู่ (อ้างอิงจาก allUsers ล่าสุดเสมอ)
    var MU_KIND_LABEL = { teacher: 'ครู', staff: 'เจ้าหน้าที่', sysadmin: 'แอดมินระบบ', executive: 'ผู้บริหาร', superadmin: 'Super Admin', intern: 'นักศึกษาฝึกสอน' };
    function muKindOf(u) {
      if (u.role === 'intern') return 'intern';
      if (u.role === 'executive') return 'executive';
      if (u.role === 'teacher') return 'teacher';
      if (u.isSysAdmin) return 'sysadmin'; // 1.94
      return u.hasHub ? 'staff' : 'superadmin';
    }
    function muFresh() { return muUser ? (allUsers.filter(function (x) { return x.id === muUser.id; })[0] || muUser) : null; }
    function switchMuTab(t) {
      ['info', 'type', 'status'].forEach(function (k) {
        document.getElementById('muTabBtn-' + k).classList.toggle('active', k === t);
        document.getElementById('muTab-' + k).classList.toggle('active', k === t);
      });
    }
    ['info', 'type', 'status'].forEach(function (k) {
      document.getElementById('muTabBtn-' + k).addEventListener('click', function () { switchMuTab(k); });
    });
    // 1.85: คำแนะนำครั้งแรก (ป็อปอัปต้อนรับ) — ไม่แสดงกับ Super Admin (ไม่เห็นป็อปอัปนี้อยู่แล้ว)
    function renderMuWelcome() {
      var u = muFresh(), sec = document.getElementById('muWelcomeSec');
      sec.hidden = !u || u.welcomedAt === null || u.welcomedAt === undefined || (u.role === 'admin' && !u.hasHub);
      if (sec.hidden) return;
      document.getElementById('muWelcomeState').innerHTML = u.welcomedAt ? '<i class="fa-solid fa-circle-check" style="color:#16a34a"></i> ดูแล้วเมื่อ ' + escapeHtml(formatDateThai(u.welcomedAt)) : '<i class="fa-solid fa-clock" style="color:#f59e0b"></i> ยังไม่เห็น (จะแสดงเมื่อเข้าระบบครั้งถัดไป)';
      document.getElementById('muWelcomeReset').hidden = !u.welcomedAt;
    }
    document.getElementById('muWelcomeReset').addEventListener('click', async function () {
      var u = muFresh(); if (!u) return;
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminResetWelcome', { userId: u.id }); }, { successLabel: 'ครั้งหน้าที่ ' + u.name + ' เข้าระบบ จะเห็นคำแนะนำอีกครั้ง' });
      if (!r.ok) return;
      allUsers.forEach(function (x) { if (x.id === u.id) x.welcomedAt = ''; });
      renderMuWelcome(); renderWelcomeBulk();
    });
    function welcomeEligible(x) { return x.status === 'active' && !(x.role === 'admin' && !x.hasHub) && x.welcomedAt !== null && x.welcomedAt !== undefined; }
    function renderWelcomeBulk() {
      var box = document.getElementById('welcomeBulk'); if (!box) return;
      var list = (allUsers || []).filter(welcomeEligible);
      box.hidden = !isSuperAdminSession || !list.length;
      if (box.hidden) return;
      var seen = list.filter(function (x) { return !!x.welcomedAt; }).length;
      document.getElementById('welcomeBulkCount').textContent = 'ดูแล้ว ' + seen + ' คน · ยังไม่เห็น ' + (list.length - seen) + ' คน';
      document.getElementById('welcomeBulkBtn').disabled = !seen;
    }
    document.getElementById('welcomeBulkBtn').addEventListener('click', async function () {
      if (!(await askConfirm('แสดงคำแนะนำครั้งแรก (ป็อปอัปต้อนรับ) อีกครั้งให้ <b>ทุกบัญชี</b>?<br>แต่ละคนจะเห็นอีก 1 ครั้งเมื่อเข้าระบบครั้งถัดไป', 'แสดงอีกครั้งให้ทุกคน'))) return;
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminResetWelcome', { all: true }); }, { successLabel: 'ทุกคนจะเห็นคำแนะนำอีกครั้งเมื่อเข้าระบบครั้งถัดไป' });
      if (!r.ok) return;
      allUsers.forEach(function (x) { if (x.welcomedAt) x.welcomedAt = ''; });
      renderWelcomeBulk();
    });
    function renderMuHeader() {
      var u = muFresh();
      document.getElementById('manageUserTarget').innerHTML = '<span class="mu-target-name">' + escapeHtml(u.name) + '</span> <span class="hint">(' + escapeHtml(u.username) + ')</span> ' + roleBadge(u) +
        ' ' + statusBadgeHtml(u);
    }
    // ----- แท็บ "ข้อมูล" -----
    var manageAvatarTarget = null;   // บัญชีที่กำลังเปิดป็อปอัปอยู่
    var manageAvatarPending = null;  // รูปที่เลือกแล้วแต่ยังไม่บันทึก (ผลจาก resizeImageForAvatar)
    function syncManageAvatarUi() {
      var u = manageAvatarTarget;
      document.getElementById('manageAvatarPreview').innerHTML = manageAvatarPending ? '<img src="' + manageAvatarPending.dataUrl + '" alt="" />' : avatarInnerHtml(u ? u.avatarUrl : '');
      document.getElementById('manageAvatarSave').hidden = !manageAvatarPending;
      document.getElementById('manageAvatarRemove').hidden = !(u && u.avatarUrl) || !!manageAvatarPending;
    }
    function patchUserAvatar(userId, url) {
      for (var i = 0; i < allUsers.length; i++) { if (allUsers[i].id === userId) { allUsers[i].avatarUrl = url; break; } }
      renderUserTable();
      renderTeacherInfoTable();
    }
    document.getElementById('manageAvatarPick').addEventListener('click', function () { document.getElementById('manageAvatarFile').click(); });
    document.getElementById('manageAvatarFile').addEventListener('change', async function () {
      var input = this, file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      var errBox = document.getElementById('manageAvatarError');
      errBox.hidden = true;
      try {
        manageAvatarPending = await resizeImageForAvatar(file);
        syncManageAvatarUi();
      } catch (err) { errBox.textContent = err.message; errBox.hidden = false; }
    });
    document.getElementById('manageAvatarSave').addEventListener('click', async function () {
      if (!manageAvatarPending || !manageAvatarTarget) return;
      var target = manageAvatarTarget, errBox = document.getElementById('manageAvatarError');
      errBox.hidden = true;
      var r = await withProgress('กำลังอัปโหลดรูปโปรไฟล์', function () { return uploadResizedAvatar(manageAvatarPending, target.id); }, { successLabel: 'อัปเดตรูปโปรไฟล์แล้ว', upload: true });
      if (r.ok) {
        manageAvatarPending = null;
        target.avatarUrl = r.data.avatarUrl;
        patchUserAvatar(target.id, r.data.avatarUrl);
        syncManageAvatarUi();
      } else { errBox.textContent = r.error.message; errBox.hidden = false; }
    });
    document.getElementById('manageAvatarRemove').addEventListener('click', async function () {
      if (!manageAvatarTarget) return;
      var target = manageAvatarTarget, errBox = document.getElementById('manageAvatarError');
      errBox.hidden = true;
      var ok = await askConfirm('ลบรูปโปรไฟล์ของ "' + target.name + '"? ระบบจะกลับไปใช้ไอคอนเริ่มต้นแทน', 'ยืนยันการลบรูป');
      if (!ok) return;
      var r = await withProgress('กำลังลบรูปโปรไฟล์', function () { return apiCall('adminRemoveUserAvatar', { userId: target.id }); }, { successLabel: 'ลบรูปโปรไฟล์แล้ว' });
      if (r.ok) {
        target.avatarUrl = '';
        patchUserAvatar(target.id, '');
        syncManageAvatarUi();
      } else { errBox.textContent = r.error.message; errBox.hidden = false; }
    });
    document.getElementById('muNameForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var u = muFresh(); if (!u) return;
      var errBox = document.getElementById('muNameError');
      errBox.hidden = true;
      var name = document.getElementById('muName').value.replace(/\s+/g, ' ').trim();
      if (!name) { errBox.textContent = 'กรุณากรอกชื่อ-สกุล'; errBox.hidden = false; return; }
      if (name === u.name) { errBox.textContent = 'ชื่อยังเหมือนเดิม ไม่มีอะไรเปลี่ยน'; errBox.hidden = false; return; }
      var ok = await askConfirm('ยืนยันแก้ชื่อ "' + u.name + '" เป็น "' + name + '"?', 'ยืนยันการแก้ชื่อ');
      if (!ok) return;
      var r = await withProgress('กำลังบันทึกชื่อ', function () { return apiCall('adminRenameUser', { userId: u.id, name: name }); }, { successLabel: 'บันทึกชื่อแล้ว' });
      if (r.ok) {
        replaceUserInList(r.data); manageAvatarTarget = r.data;
        renderUserTable(); try { renderTeacherInfoTable(); } catch (e2) { /* ยังไม่ได้เปิดการ์ด */ }
        renderMuHeader();
      } else { errBox.textContent = r.error.message; errBox.hidden = false; }
    });
    document.getElementById('muPwForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var u = muFresh(); if (!u) return;
      var errBox = document.getElementById('muPwError');
      errBox.hidden = true;
      var pw = document.getElementById('muPw').value, pw2 = document.getElementById('muPwConfirm').value;
      if (String(pw).length < 4) { errBox.textContent = 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร'; errBox.hidden = false; return; }
      if (pw !== pw2) { errBox.textContent = 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง'; errBox.hidden = false; return; }
      var ok = await askConfirm('ยืนยันตั้งรหัสผ่านใหม่ให้บัญชีของ "' + u.name + '"?', 'ยืนยันการตั้งรหัสผ่านใหม่');
      if (!ok) return;
      var r = await withProgress('กำลังตั้งรหัสผ่านใหม่', function () { return apiCall('adminResetUserPassword', { userId: u.id, newPassword: pw }); }, { successLabel: 'ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว' });
      if (r.ok) { document.getElementById('muPw').value = ''; document.getElementById('muPwConfirm').value = ''; }
      else { errBox.textContent = r.error.message; errBox.hidden = false; }
    });
    // ----- แท็บ "ประเภทบัญชี" -----
    function syncMuTypeFields() {
      var v = document.getElementById('muType').value;
      var isTeacher = v === 'teacher';
      document.getElementById('muTeacherFields').hidden = !(isTeacher || v === 'sysadmin'); // 1.94: แอดมินระบบสังกัดกลุ่มได้ (ไม่บังคับ)
      document.querySelector('#muTeacherFields .mu-staff-box').hidden = v === 'sysadmin';
      document.getElementById('muPosField').hidden = v !== 'executive';
      var staff = isTeacher && document.getElementById('muStaff').checked;
      document.getElementById('muTypeHint').textContent =
        v === 'executive' ? 'ผู้บริหารดูสรุป/ปฏิทิน/ประกาศได้อย่างเดียว ไม่ต้องส่งงาน และไม่สังกัดกลุ่มบริหารงาน — ผลงานเดิมของบัญชีนี้ยังอยู่ในระบบ แต่จะไม่แสดง' :
        v === 'sysadmin' ? 'แอดมินระบบมีสิทธิ์เหมือนเจ้าหน้าที่ทุกอย่าง แต่จัดการได้ทุกกลุ่มบริหารงาน (ประเภทงาน กำหนดการ สรุปการส่งงาน/ตรวจงาน ประกาศ เรื่องที่แจ้ง) — สังกัดกลุ่มใดก็ได้ ส่งผลงานของตนเองได้เหมือนครู · ตั้งค่าระบบและจัดการบัญชียังเป็นของ Super Admin' :
        v === 'superadmin' ? 'ระวัง: บัญชี Super Admin จะไม่แสดงในตารางจัดการบัญชีนี้ (เป็นความลับ) จึงเปลี่ยนกลับผ่านหน้านี้ไม่ได้ และไม่มีหน้าฮับส่วนตัว' :
        staff ? 'เจ้าหน้าที่ส่งงานของตนเองได้เหมือนครู และจัดการงานของกลุ่มบริหารงานที่สังกัด' : 'ครูส่งงานและมีหน้าแสดงผลงานของตนเอง';
    }
    function renderMuTypeTab() {
      var u = muFresh();
      var kind = muKindOf(u);
      var known = (currentDepartments || []).indexOf(u.department) !== -1;
      document.getElementById('muTypeCurrent').innerHTML = 'ปัจจุบัน: <b>' + escapeHtml(MU_KIND_LABEL[kind]) + '</b>' +
        ((kind === 'teacher' || kind === 'staff' || kind === 'sysadmin') ? (known ? ' · ' + escapeHtml(groupLabel(u.department)) : ' · ไม่ระบุกลุ่มบริหารงาน') : '');
      document.getElementById('muType').value = (kind === 'staff') ? 'teacher' : kind;
      document.getElementById('muDept').setAttribute('data-sys', kind === 'sysadmin' ? '1' : '');
      renderDepartmentOptions(document.getElementById('muDept'), known ? u.department : '', 'ไม่ระบุ (ยังไม่ได้แต่งตั้งเข้ากลุ่ม)');
      document.getElementById('muStaff').checked = kind === 'staff';
      document.getElementById('muPos').value = kind === 'executive' && u.position ? u.position : 'ผู้อำนวยการ';
      document.getElementById('muTypeError').hidden = true;
      syncMuTypeFields();
    }
    document.getElementById('muType').addEventListener('change', syncMuTypeFields);
    document.getElementById('muStaff').addEventListener('change', syncMuTypeFields);
    document.getElementById('muTypeForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var u = muFresh(); if (!u) return;
      var errBox = document.getElementById('muTypeError');
      errBox.hidden = true;
      var sel = document.getElementById('muType').value;
      var dept = document.getElementById('muDept').value;
      var kind = sel === 'teacher' ? (document.getElementById('muStaff').checked ? 'staff' : 'teacher') : sel; // 1.94: sel 'sysadmin' = แอดมินระบบ
      var pos = document.getElementById('muPos').value;
      if (kind === 'staff' && !dept) { errBox.textContent = 'เจ้าหน้าที่ต้องสังกัดกลุ่มบริหารงาน กรุณาเลือกกลุ่ม (หรือเอาติ๊ก "แต่งตั้งเป็นเจ้าหน้าที่" ออก)'; errBox.hidden = false; return; }
      var curKind = muKindOf(u);
      var same = kind === curKind && ((sel !== 'teacher' && sel !== 'sysadmin') || dept === u.department) && (kind !== 'executive' || pos === u.position);
      if (same) { errBox.textContent = 'ไม่มีอะไรเปลี่ยน — ประเภทบัญชี' + (sel === 'teacher' ? 'และกลุ่มบริหารงาน' : '') + 'ยังเหมือนเดิม'; errBox.hidden = false; return; }
      var label = MU_KIND_LABEL[kind] + ((sel === 'teacher' || sel === 'sysadmin') ? ' ' + (dept ? groupLabel(dept) : '(ไม่ระบุกลุ่มบริหารงาน)') : (kind === 'executive' ? ' (' + pos + ')' : ''));
      var msg = 'ยืนยันตั้งประเภทบัญชีของ "' + u.name + '" เป็น "' + label + '"?' +
        (kind !== curKind ? ' ผู้ใช้ต้องออกจากระบบแล้วเข้าใหม่เพื่อให้เมนูตรงกับประเภทบัญชีใหม่' : '') +
        (kind === 'superadmin' ? ' — บัญชีนี้จะไม่แสดงในตารางจัดการบัญชีอีก และเปลี่ยนกลับผ่านหน้านี้ไม่ได้' : '');
      var ok = await askConfirm(msg, 'ยืนยันการเปลี่ยนประเภทบัญชี');
      if (!ok) return;
      var payload = { userId: u.id, role: kind, department: dept, position: pos };
      var r = await withProgress('กำลังบันทึกประเภทบัญชี', function () { return apiCall('adminSetRole', payload); }, { successLabel: 'บันทึกประเภทบัญชีแล้ว' });
      if (r.ok) {
        replaceUserInList(r.data);
        renderUserTable(); try { renderTeacherInfoTable(); } catch (e2) { /* ยังไม่ได้เปิดการ์ด */ }
        try { renderGroups(); } catch (e3) { /* การ์ดกลุ่มยังไม่ได้โหลด */ }
        if (kind === 'superadmin') { hideModalEl(manageUserModalEl); return; }
        renderMuHeader(); renderMuTypeTab();
      } else { errBox.textContent = r.error.message; errBox.hidden = false; }
    });
    // ----- แท็บ "สถานะ" -----
    function renderMuStatusTab() {
      var u = muFresh();
      var active = u.status === 'active';
      var hub = u.role === 'teacher' || (u.role === 'admin' && u.hasHub); // บัญชีที่ต้องส่งงาน (ไม่ใช่ผู้บริหาร/ผู้ดูแลระบบสูงสุด)
      document.getElementById('muJoinSection').hidden = !hub;
      document.getElementById('muJoinedAt').value = u.joinedAt || '';
      document.getElementById('muJoinError').hidden = true;
      syncDateThai('muJoinedAt', 'muJoinedThai');
      document.getElementById('muJoinSave').disabled = true;
      document.getElementById('muStatusBadge').innerHTML = statusBadgeHtml(u);
      document.getElementById('muStatusText').textContent = active
        ? 'ล็อกอินได้ตามปกติ และหน้าแสดงผลงานสาธารณะเปิดอยู่'
        : u.leftAt
        ? 'ย้ายออกเมื่อ ' + formatDateThai(u.leftAt) + ' — ล็อกอินไม่ได้ · ผลงานเดิมยังอยู่ในสรุปย้อนหลัง และไม่นับงานที่ครบกำหนดหลังวันนั้น'
        : 'ล็อกอินไม่ได้ และหน้าแสดงผลงานสาธารณะถูกซ่อน — ข้อมูลและไฟล์ทั้งหมดยังอยู่ครบ';
      document.getElementById('muStatusAction').innerHTML = active
        ? '<button type="button" class="btn btn-secondary btn-sm" id="muArchiveBtn"><i class="fas fa-ban ui-icon" aria-hidden="true"></i> ระงับบัญชี</button>' +
          (hub ? ' <button type="button" class="btn btn-secondary btn-sm" id="muTransferBtn"><i class="fas fa-person-walking-arrow-right ui-icon" aria-hidden="true"></i> ย้ายออก</button>' +
            '<div class="mu-transfer-box" id="muTransferBox" hidden><label for="muLeftAt">ย้ายออกเมื่อ</label> <input type="date" id="muLeftAt" /> <span class="hint date-thai" id="muLeftThai"></span>' +
            '<div class="hint">ล็อกอินไม่ได้ · ผลงานเดิมยังอยู่ในสรุปย้อนหลัง · ไม่นับงานที่ครบกำหนดหลังวันนี้</div>' +
            '<button type="button" class="btn btn-danger btn-sm" id="muTransferConfirm">ยืนยันย้ายออก</button></div>' : '')
        : '<button type="button" class="btn btn-primary btn-sm" id="muRestoreBtn"><i class="fas fa-rotate-left ui-icon" aria-hidden="true"></i> ' + (u.leftAt ? 'ยกเลิกย้ายออก (คืนสิทธิ์การใช้งาน)' : 'คืนสิทธิ์การใช้งาน') + '</button>';
      var purgeBtn = document.getElementById('muPurgeBtn');
      purgeBtn.disabled = active;
      document.getElementById('muPurgeHint').textContent = active
        ? 'ต้องระงับบัญชีนี้ก่อน จึงจะลบถาวรได้'
        : 'ล้างบัญชีและผลงานทั้งหมดออกจากระบบ (ย้อนกลับไม่ได้) — ต้องพิมพ์ Username ยืนยันอีกครั้ง';
    }
    document.getElementById('muStatusAction').addEventListener('input', function (e) { if (e.target.id === 'muLeftAt') syncDateThai('muLeftAt', 'muLeftThai'); });
    document.getElementById('muJoinedAt').addEventListener('input', function () {
      var u = muFresh(); syncDateThai('muJoinedAt', 'muJoinedThai');
      document.getElementById('muJoinSave').disabled = !u || this.value === (u.joinedAt || '');
    });
    document.getElementById('muJoinSave').addEventListener('click', async function () {
      var u = muFresh(); if (!u) return;
      var v = document.getElementById('muJoinedAt').value;
      var ok = await askConfirm(v ? 'ตั้งวันที่เริ่มปฏิบัติงานของ "' + u.name + '" เป็น ' + formatDateThai(v) + '? งานที่ครบกำหนดก่อนวันนี้จะไม่นับว่า "ยังไม่ส่ง"' : 'ล้างวันที่เริ่มปฏิบัติงานของ "' + u.name + '"? ระบบจะนับทุกงาน', 'ยืนยันการเปลี่ยนแปลง');
      if (!ok) return;
      var r = await withProgress('กำลังบันทึก', function () { return apiCall('adminSetUserJoinDate', { userId: u.id, joinedAt: v }); }, { successLabel: 'บันทึกแล้ว' });
      if (r.ok) { u.joinedAt = r.data.joinedAt; renderUserTable(); renderMuStatusTab(); }
      else { var eb = document.getElementById('muJoinError'); eb.textContent = r.error.message; eb.hidden = false; }
    });
    document.getElementById('muStatusAction').addEventListener('click', async function (e) {
      var u = muFresh(); if (!u) return;
      if (e.target.closest('#muTransferBtn')) {
        var box = document.getElementById('muTransferBox'); box.hidden = !box.hidden;
        if (!box.hidden && !document.getElementById('muLeftAt').value) { document.getElementById('muLeftAt').value = todayYmd(); syncDateThai('muLeftAt', 'muLeftThai'); }
        return;
      }
      if (e.target.closest('#muTransferConfirm')) {
        var lv = document.getElementById('muLeftAt').value;
        if (!lv) { showToast('กรุณาเลือกวันที่ย้ายออก', true); return; }
        var okT = await askConfirm('บันทึกว่า "' + u.name + '" ย้ายออกเมื่อ ' + formatDateThai(lv) + '? บัญชีจะล็อกอินไม่ได้ ผลงานเดิมยังอยู่ในสรุปย้อนหลัง และไม่นับงานที่ครบกำหนดหลังวันนั้น (ยกเลิกได้ภายหลัง)', 'ยืนยันย้ายออก');
        if (!okT) return;
        var rT = await withProgress('กำลังบันทึก', function () { return apiCall('adminArchiveUser', { userId: u.id, leftAt: lv }); }, { successLabel: 'บันทึกย้ายออกแล้ว' });
        if (rT.ok) { u.status = 'archived'; u.leftAt = rT.data.leftAt || lv; renderUserTable(); renderMuHeader(); renderMuStatusTab(); }
        else showToast(rT.error.message, true);
        return;
      }
      if (e.target.closest('#muArchiveBtn')) {
        var ok = await askConfirm('ระงับบัญชีของ "' + u.name + '"? จะล็อกอินไม่ได้ และหน้าแสดงผลงานสาธารณะจะถูกซ่อน แต่ข้อมูลและไฟล์ทั้งหมดยังอยู่ (คืนสิทธิ์ได้ทุกเมื่อ)', 'ยืนยันการระงับบัญชี');
        if (!ok) return;
        var rA = await withProgress('กำลังระงับบัญชี', function () { return apiCall('adminArchiveUser', { userId: u.id }); }, { successLabel: 'ระงับบัญชีแล้ว' });
        if (rA.ok) { u.status = 'archived'; renderUserTable(); renderMuHeader(); renderMuStatusTab(); }
      } else if (e.target.closest('#muRestoreBtn')) {
        var okR = await askConfirm('คืนสิทธิ์การใช้งานบัญชีของ "' + u.name + '"? บัญชีนี้จะล็อกอินได้อีกครั้ง', 'ยืนยันการคืนสิทธิ์');
        if (!okR) return;
        var rR = await withProgress('กำลังคืนสิทธิ์การใช้งาน', function () { return apiCall('adminRestoreUser', { userId: u.id }); }, { successLabel: 'คืนสิทธิ์การใช้งานแล้ว' });
        if (rR.ok) { u.status = 'active'; u.leftAt = ''; renderUserTable(); renderMuHeader(); renderMuStatusTab(); }
      }
    });
    document.getElementById('muPurgeBtn').addEventListener('click', function () {
      var u = muFresh(); if (!u || u.status === 'active') return;
      hideModalEl(manageUserModalEl);
      openPurgeUserModal(u.id, u.name);
    });

    openManageUserModal = function (u, tab) {
      muUser = u;
      manageAvatarTarget = u; manageAvatarPending = null;
      document.getElementById('manageAvatarError').hidden = true;
      syncManageAvatarUi();
      document.getElementById('muName').value = u.name;
      document.getElementById('muNameError').hidden = true;
      document.getElementById('muPw').value = ''; document.getElementById('muPwConfirm').value = '';
      document.getElementById('muPwError').hidden = true;
      renderMuHeader(); renderMuTypeTab(); renderMuStatusTab(); renderMuWelcome(); renderMuIntern(u); loadMuDevices(u);
      switchMuTab(tab || 'info');
      showModalEl(manageUserModalEl);
    };
    // 2.02.0: นักศึกษาฝึกสอน (ข้อมูลการฝึกสอน) + อุปกรณ์ที่เข้าสู่ระบบ
    function renderMuIntern(u) {
      var f = document.getElementById('muInternForm'); if (!f) return;
      f.hidden = u.role !== 'intern'; if (f.hidden) return;
      var it = u.intern || {};
      fillMentorSelect(document.getElementById('muMentor'), u.mentorId || '');
      document.getElementById('muUni').value = it.uni || ''; document.getElementById('muMajor').value = it.major || '';
      document.getElementById('muFrom').value = it.from || ''; document.getElementById('muUntil').value = it.until || '';
      document.getElementById('muInternError').hidden = true;
    }
    document.getElementById('muInternForm').addEventListener('submit', async function (e) {
      e.preventDefault(); var u = muFresh(); if (!u) return;
      var eb = document.getElementById('muInternError'); eb.hidden = true;
      var r = await withProgress('กำลังบันทึกข้อมูลการฝึกสอน', function () { return apiCall('adminInternSave', { userId: u.id, mentorId: document.getElementById('muMentor').value, uni: document.getElementById('muUni').value, major: document.getElementById('muMajor').value, from: document.getElementById('muFrom').value, until: document.getElementById('muUntil').value }); }, { successLabel: 'บันทึกแล้ว' });
      if (r.ok) { await loadUsers(); var nu = allUsers.filter(function (x) { return x.id === u.id; })[0]; if (nu) { muUser = nu; renderMuHeader(); renderMuIntern(nu); } }
      else { eb.textContent = r.error.message; eb.hidden = false; }
    });
    var DEV_IC = { mobile: 'fa-mobile-screen', tablet: 'fa-tablet-screen-button', desktop: 'fa-desktop' };
    async function loadMuDevices(u) {
      var box = document.getElementById('muDevList'); if (!box) return;
      box.innerHTML = 'กำลังโหลด...';
      try {
        var r = await apiCall('adminUserSessions', { userId: u.id });
        if (!r.sqlReady) { box.innerHTML = 'ต้องรัน SQL ชุดที่สามสิบแปดก่อน'; return; }
        box.innerHTML = r.items.length ? r.items.map(function (d) { return '<div class="mu-dev"><i class="fa-solid ' + (DEV_IC[d.kind] || 'fa-desktop') + '" aria-hidden="true"></i> <b>' + escapeHtml(d.label) + '</b> · ใช้ล่าสุด ' + escapeHtml(formatDateTimeThai(d.last)) + (d.keep ? ' · จดจำเครื่อง' : '') + '</div>'; }).join('') : 'ไม่มีเครื่องที่เข้าสู่ระบบอยู่';
      } catch (err) { box.textContent = err.message; }
    }
    document.getElementById('muDevRevoke').addEventListener('click', async function () {
      var u = muFresh(); if (!u) return;
      if (!(await askConfirm('สั่งให้ "' + u.name + '" ออกจากระบบทุกเครื่อง? (ต้องเข้าสู่ระบบใหม่)', 'ออกจากระบบทุกเครื่อง'))) return;
      var r = await withProgress('กำลังสั่งออกจากระบบ', function () { return apiCall('adminRevokeSessions', { userId: u.id }); }, { successLabel: 'สั่งออกจากระบบทุกเครื่องแล้ว' });
      if (r.ok) loadMuDevices(u);
    });
    document.getElementById('manageUserClose').addEventListener('click', function () { hideModalEl(manageUserModalEl); });
    document.getElementById('manageUserModalCloseX').addEventListener('click', function () { hideModalEl(manageUserModalEl); });

    // ---------- ป็อปอัป "ลบบัญชีถาวร" (ตั้งแต่ 1.30.091026) ----------
    var purgeUserModalEl = document.getElementById('purgeUserModal');
    var purgeBusy = false;
    var purgeTarget = null;
    function openPurgeUserModal(id, name) {
      var u = allUsers.filter(function (x) { return x.id === id; })[0];
      if (!u) return;
      purgeTarget = u;
      purgeBusy = false;
      document.getElementById('purgeUserTarget').innerHTML = 'บัญชี: <strong>' + escapeHtml(u.name) + '</strong>';
      document.getElementById('purgeUserNeedName').textContent = u.username;
      var inp = document.getElementById('purgeUserConfirmInput');
      inp.value = '';
      document.getElementById('purgeUserGo').disabled = true;
      document.getElementById('purgeUserForm').hidden = false;
      document.getElementById('purgeUserProgress').hidden = true;
      document.getElementById('purgeUserFailed').hidden = true;
      document.getElementById('purgeUserDone').hidden = true;
      showModalEl(purgeUserModalEl);
    }
    function closePurgeUserModal() {
      if (purgeBusy) return; // ระหว่างลบห้ามปิด — ปิดแล้วงานจะค้างครึ่งๆ กลางๆ
      hideModalEl(purgeUserModalEl);
      loadUsers();
    }
    document.getElementById('purgeUserConfirmInput').addEventListener('input', function () {
      document.getElementById('purgeUserGo').disabled = !(purgeTarget && this.value.trim().toLowerCase() === String(purgeTarget.username).toLowerCase());
    });
    document.getElementById('purgeUserCancel').addEventListener('click', closePurgeUserModal);
    document.getElementById('purgeUserModalCloseX').addEventListener('click', closePurgeUserModal);
    document.getElementById('purgeUserDone').addEventListener('click', closePurgeUserModal);
    document.getElementById('purgeUserGo').addEventListener('click', async function () {
      if (!purgeTarget || purgeBusy) return;
      var typed = document.getElementById('purgeUserConfirmInput').value.trim();
      purgeBusy = true;
      document.getElementById('purgeUserForm').hidden = true;
      document.getElementById('purgeUserProgress').hidden = false;
      var statusEl = document.getElementById('purgeUserStatus');
      var failedBox = document.getElementById('purgeUserFailed');
      var doneBtn = document.getElementById('purgeUserDone');
      statusEl.textContent = 'กำลังลบ...';
      var totalDeleted = 0, failedAll = [], finished = false, errMsg = '';
      try {
        // วนเรียกจนเซิร์ฟเวอร์ตอบ done:true (แต่ละรอบลบผลงานได้จำกัด) — กันวนไม่รู้จบด้วยเพดาน 500 รอบ
        for (var i = 0; i < 500 && !finished; i++) {
          var res = await apiCall('adminPurgeUser', { userId: purgeTarget.id, confirmUsername: typed });
          totalDeleted += res.deleted || 0;
          (res.failedFiles || []).forEach(function (f) { failedAll.push(f); });
          if (res.done) finished = true;
          else statusEl.textContent = 'กำลังลบผลงาน... ลบแล้ว ' + totalDeleted + ' ชิ้น (เหลืออีก ' + res.remaining + ')';
        }
        if (!finished) errMsg = 'ลบไม่ครบในรอบนี้ กรุณาเปิดป็อปอัปนี้แล้วกดลบถาวรอีกครั้งเพื่อทำต่อ';
      } catch (err) {
        errMsg = (err && err.message) || 'เกิดข้อผิดพลาดไม่ทราบสาเหตุ';
      }
      purgeBusy = false;
      if (finished) {
        statusEl.innerHTML = '<strong>ลบบัญชีถาวรเรียบร้อยแล้ว</strong> (ลบผลงาน ' + totalDeleted + ' ชิ้น)';
        if (failedAll.length) {
          failedBox.innerHTML = 'ไฟล์ต่อไปนี้ย้ายลงถังขยะ Drive ไม่สำเร็จ ควรตรวจและลบเองใน Google Drive:<ul style="margin:6px 0 0 18px; padding:0;">' +
            failedAll.map(function (f) { return '<li>' + escapeHtml(f) + '</li>'; }).join('') + '</ul>';
          failedBox.hidden = false;
        }
      } else {
        statusEl.textContent = errMsg + (totalDeleted ? ' (ลบผลงานไปแล้ว ' + totalDeleted + ' ชิ้น — กดลบถาวรอีกครั้งเพื่อทำต่อได้)' : '');
      }
      doneBtn.hidden = false;
    });

    } // end if (isSuperAdminSession) — ป็อปอัปจัดการบัญชี/ลบถาวร

    // ---------- Create user modal ----------
    // ตั้งแต่ V10.0 แท็บ "จัดการบัญชี" (และปุ่ม/ฟอร์มทั้งหมดในนี้) เป็น super-admin-only — ครอบด้วย if (isSuperAdminSession) กัน error ตอนคนอื่นเปิดหน้านี้
    // 1.42.111026: ป็อปอัปย่อย "ตั้งรหัสผ่านใหม่" / "เปลี่ยน Role" / "กลุ่มบริหารงาน" ย้ายไปเป็นแท็บในป็อปอัป "จัดการบัญชี" แล้ว
    if (isSuperAdminSession && document.getElementById('createUserModal')) {
      var createUserModal = document.getElementById('createUserModal');
      document.getElementById('openCreateUserBtn').addEventListener('click', function () {
        document.getElementById('createUserForm').reset();
        document.getElementById('cuJoinedAt').value = todayYmd(); syncDateThai('cuJoinedAt', 'cuJoinedThai'); // 1.58: ค่าเริ่มต้น = วันนี้
        renderDepartmentOptions(document.getElementById('cuDepartment'), '', 'ไม่ระบุ (ยังไม่ได้แต่งตั้งเข้ากลุ่ม)');
        syncCuDepartmentFieldVisibility();
        var errBox0 = document.getElementById('createUserError');
        errBox0.hidden = true;
        showModalEl(createUserModal);
      });
      document.getElementById('createUserClose').addEventListener('click', function () { hideModalEl(createUserModal); });
      document.getElementById('cuJoinedAt').addEventListener('input', function () { syncDateThai('cuJoinedAt', 'cuJoinedThai'); });
      document.getElementById('createUserModalCloseX').addEventListener('click', function () { hideModalEl(createUserModal); });

      document.getElementById('createUserForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('createUserError');
        errBox.hidden = true;
        if (document.getElementById('cuPassword').value !== document.getElementById('cuPasswordConfirm').value) {
          errBox.textContent = 'รหัสผ่านเริ่มต้นทั้งสองช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง';
          errBox.hidden = false;
          return;
        }
        var kind = document.getElementById('cuRole').value;
        var dept = document.getElementById('cuDepartment').value;
        if (kind === 'teacher' && !dept && document.getElementById('cuIsStaff').checked) {
          errBox.textContent = 'เจ้าหน้าที่ต้องสังกัดกลุ่มบริหารงาน กรุณาเลือกกลุ่ม (หรือเอาติ๊ก "แต่งตั้งเป็นเจ้าหน้าที่" ออก)';
          errBox.hidden = false;
          return;
        }
        var cuNameVal = document.getElementById('cuName').value.trim();
        var ok = await askConfirm('ยืนยันสร้างบัญชีใหม่สำหรับ "' + cuNameVal + '"?', 'ยืนยันการสร้างบัญชี');
        if (!ok) return;
        var isStaff = kind === 'teacher' && document.getElementById('cuIsStaff').checked;
        var cuPayload = {
          name: cuNameVal,
          username: document.getElementById('cuUsername').value.trim(),
          password: document.getElementById('cuPassword').value,
          role: kind === 'executive' ? 'executive' : (kind === 'superadmin' || isStaff ? 'admin' : 'teacher'),
          isSuperAdmin: kind === 'superadmin',
          department: kind === 'teacher' ? dept : '',
          joinedAt: kind === 'teacher' ? document.getElementById('cuJoinedAt').value : ''
        };
        if (kind === 'executive') cuPayload.position = document.getElementById('cuExecPosition').value;
        if (kind === 'intern') {
          cuPayload.role = 'intern'; cuPayload.joinedAt = ''; cuPayload.department = '';
          cuPayload.mentorId = document.getElementById('cuMentor').value;
          cuPayload.uni = document.getElementById('cuUni').value.trim(); cuPayload.major = document.getElementById('cuMajor').value.trim();
          cuPayload.from = document.getElementById('cuFrom').value; cuPayload.until = document.getElementById('cuUntil').value;
          if (!cuPayload.mentorId || !cuPayload.until) { errBox.textContent = 'กรุณาเลือกครูพี่เลี้ยงและใส่วันสิ้นสุดการฝึกสอน'; errBox.hidden = false; return; }
        }
        var r = await withProgress('กำลังสร้างบัญชีใหม่', function () {
          return apiCall('adminCreateUser', cuPayload);
        }, { successLabel: 'สร้างบัญชีเรียบร้อยแล้ว' });
        if (r.ok) {
          document.getElementById('createUserForm').reset();
          syncCuDepartmentFieldVisibility();
          hideModalEl(createUserModal);
          loadUsers();
        } else {
          errBox.textContent = r.error.message;
          errBox.hidden = false;
        }
      });
    }

    // (1.32.101026) ปฏิทินและประกาศย้ายไปหน้า "ประกาศและปฏิทิน" (announce.html) แล้ว

    // ---------- แท็บในป็อปอัป "ประเภทงาน" (พื้นฐาน / ข้อมูลที่ต้องกรอก) — ตั้งแต่เวอร์ชันถัดไปหลัง 1.22 ----------
    function switchCatTab(tabName) {
      ['basic', 'fields'].forEach(function (t) {
        document.getElementById('catTabBtn-' + t).classList.toggle('active', t === tabName);
        document.getElementById('catTab-' + t).classList.toggle('active', t === tabName);
      });
    }
    document.getElementById('catTabBtn-basic').addEventListener('click', function () { switchCatTab('basic'); });
    document.getElementById('catTabBtn-fields').addEventListener('click', function () { switchCatTab('fields'); });

    // ---------- ประวัติการส่งงานและลบงาน (เดิมชื่อ "ประวัติการลบ" — ตั้งแต่ V10.0 รวม action='submit' ด้วย และมีปุ่มลบรายการต่อแถว) ----------
    function logActionLabel(a) {
      if (a === 'purge_user') return 'ลบบัญชีถาวร';
      if (a === 'submit') return 'ส่งงาน';
      return 'ลบไฟล์';
    }
    // 1.52.121026: โหลดครั้งเดียวแล้วกรองในหน้าเว็บ (ค้นหาข้อความ / ประเภท / ช่วงวันที่) — วันที่เทียบตามเวลาประเทศไทย
    function localYmd(iso) { var d = new Date(iso); if (isNaN(d)) return ''; return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function filterLogRows(rows, pre, typeOf, textOf) {
      var q = document.getElementById(pre + 'Q').value.trim().toLowerCase();
      var ty = document.getElementById(pre + 'Type').value;
      var from = document.getElementById(pre + 'From').value, to = document.getElementById(pre + 'To').value;
      return rows.filter(function (r) {
        if (ty && typeOf(r) !== ty) return false;
        var d = localYmd(r.at);
        if (from && d < from) return false;
        if (to && d > to) return false;
        if (q && textOf(r).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
    }
    function bindLogFilter(pre, render) {
      ['Q'].forEach(function (k) { document.getElementById(pre + k).addEventListener('input', debounce(render, 200)); });
      ['Type', 'From', 'To'].forEach(function (k) { document.getElementById(pre + k).addEventListener('change', render); });
      document.getElementById(pre + 'Reset').addEventListener('click', function () {
        ['Q', 'Type', 'From', 'To'].forEach(function (k) { document.getElementById(pre + k).value = ''; });
        render();
      });
    }
    function logCountText(shown, total) { return total ? (shown === total ? 'ทั้งหมด ' + total + ' รายการ' : 'พบ ' + shown + ' จาก ' + total + ' รายการ') : ''; }

    var logRows = [];
    function logType(r) { return r.action === 'purge_user' ? 'purge_user' : r.action === 'submit' ? 'submit' : 'delete'; }
    function renderLogTable() {
      var wrap = document.getElementById('logTableWrap');
      var rows = filterLogRows(logRows, 'log', logType, function (r) { return [r.fileName, r.teacherName, r.actorName, logActionLabel(r.action)].join(' '); });
      document.getElementById('logCount').textContent = logCountText(rows.length, logRows.length);
      if (logRows.length === 0) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีประวัติ</div>'; return; }
      if (rows.length === 0) { wrap.innerHTML = '<div class="empty-state">ไม่พบรายการที่ตรงกับตัวกรอง</div>'; return; }
      var html = '<table><thead><tr><th>วันเวลา</th><th>การกระทำ</th><th>ไฟล์/บัญชี</th><th>เจ้าของ</th><th>ผู้ทำรายการ</th><th></th></tr></thead><tbody>';
      rows.forEach(function (r) {
        html += '<tr>' +
          '<td>' + formatDateTimeThai(r.at) + '</td>' +
          '<td>' + logActionLabel(r.action) + '</td>' +
          '<td>' + escapeHtml(r.fileName || '-') + '</td>' +
          '<td>' + escapeHtml(r.teacherName || '-') + '</td>' +
          '<td>' + escapeHtml(r.actorName || '-') + '</td>' +
          '<td><button class="btn btn-danger btn-sm" data-id="' + r.id + '">ลบ</button></td>' +
        '</tr>';
      });
      wrap.innerHTML = html + '</tbody></table>';
    }
    async function loadLog() {
      var wrap = document.getElementById('logTableWrap');
      try {
        logRows = await apiCall('adminListDeleteLog', {});
        renderLogTable();
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }
    if (document.getElementById('logFilter')) {
      bindLogFilter('log', renderLogTable);
      document.getElementById('logTableWrap').addEventListener('click', async function (e) {
        var btn = e.target.closest('button[data-id]');
        if (!btn) return;
        var ok = await askConfirm('ลบรายการประวัตินี้ออกจากระบบ?', 'ยืนยันการลบประวัติ');
        if (!ok) return;
        var logId = btn.getAttribute('data-id');
        var r = await withProgress('กำลังลบรายการประวัติ', function () {
          return apiCall('adminDeleteLogEntry', { logId: logId });
        }, { successLabel: 'ลบรายการประวัติแล้ว' });
        if (r.ok) loadLog();
      });
    }

    // ---------- ประวัติระบบ (ตั้งแต่ V10.0, Super Admin ลบรายการออกได้ตั้งแต่ V-ถัดไปหลัง V10.1) ----------
    var sysLogRows = [];
    var SYSLOG_CAT = { settings: 'ปรับแต่งค่า', announcement: 'ประกาศ', event: 'กำหนดการ/งาน' };
    function renderSystemLogTable() {
      var wrap = document.getElementById('systemLogTableWrap');
      var rows = filterLogRows(sysLogRows, 'slog', function (r) { return r.category; }, function (r) { return [r.detail || r.action, r.actorName, SYSLOG_CAT[r.category] || r.category].join(' '); });
      document.getElementById('slogCount').textContent = logCountText(rows.length, sysLogRows.length);
      if (sysLogRows.length === 0) { wrap.innerHTML = '<div class="empty-state">ยังไม่มีประวัติระบบ</div>'; return; }
      if (rows.length === 0) { wrap.innerHTML = '<div class="empty-state">ไม่พบรายการที่ตรงกับตัวกรอง</div>'; return; }
      var html = '<table class="tb-log"><thead><tr><th>วันเวลา</th><th>หมวด</th><th>รายละเอียด</th><th>ผู้ทำรายการ</th>' + (isSuperAdminSession ? '<th></th>' : '') + '</tr></thead><tbody>';
      rows.forEach(function (r) {
        html += '<tr>' +
          '<td>' + formatDateTimeThai(r.at) + '</td>' +
          '<td>' + (SYSLOG_CAT[r.category] || escapeHtml(r.category)) + '</td>' +
          '<td>' + escapeHtml(r.detail || r.action) + '</td>' +
          '<td>' + escapeHtml(r.actorName) + '</td>' +
          (isSuperAdminSession ? '<td><button class="btn btn-danger btn-sm" data-id="' + r.id + '">ลบ</button></td>' : '') +
        '</tr>';
      });
      wrap.innerHTML = html + '</tbody></table>';
    }
    async function loadSystemLog() {
      var wrap = document.getElementById('systemLogTableWrap');
      try {
        sysLogRows = await apiCall('adminListSystemLog', {});
        renderSystemLogTable();
      } catch (err) {
        wrap.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>';
      }
    }
    bindLogFilter('slog', renderSystemLogTable);
    if (isSuperAdminSession) {
      document.getElementById('systemLogTableWrap').addEventListener('click', async function (e) {
        var btn = e.target.closest('button[data-id]');
        if (!btn) return;
        var ok = await askConfirm('ลบรายการประวัติระบบนี้ออกจากระบบ?', 'ยืนยันการลบประวัติระบบ');
        if (!ok) return;
        var logId = btn.getAttribute('data-id');
        var r = await withProgress('กำลังลบรายการประวัติระบบ', function () {
          return apiCall('adminDeleteSystemLogEntry', { logId: logId });
        }, { successLabel: 'ลบรายการประวัติระบบแล้ว' });
        if (r.ok) loadSystemLog();
      });
    }
    // ปุ่ม "ล้างประวัติทั้งหมด" (ตั้งแต่เวอร์ชันถัดไปหลัง 1.21 — super-admin-only ทั้ง class บน HTML และเช็ค isSuperAdminSession ซ้ำตรงนี้)
    if (isSuperAdminSession) {
      var clearSystemLogBtnEl = document.getElementById('clearSystemLogBtn');
      if (clearSystemLogBtnEl) {
        clearSystemLogBtnEl.addEventListener('click', async function () {
          var ok = await askConfirm('ยืนยันล้างประวัติระบบทั้งหมดถาวร? การกระทำนี้ย้อนกลับไม่ได้', 'ยืนยันการล้างประวัติ');
          if (!ok) return;
          var r = await withProgress('กำลังล้างประวัติระบบ', function () {
            return apiCall('adminClearSystemLog', {});
          }, { successLabel: 'ล้างประวัติระบบทั้งหมดแล้ว' });
          if (r.ok) loadSystemLog();
        });
      }
    }

    // ปุ่ม "ล้างประวัติทั้งหมด" ของแท็บ "ประวัติการส่งงานและลบงาน" (ตั้งแต่ 1.35.101026) — แท็บนี้เป็น super-admin-only อยู่แล้ว (Worker ตรวจสิทธิ์ซ้ำ)
    // ล้างเฉพาะแถวประวัติ ไม่ลบผลงาน/ไฟล์/บัญชี
    var clearLogBtnEl = document.getElementById('clearLogBtn');
    if (clearLogBtnEl) {
      clearLogBtnEl.addEventListener('click', async function () {
        var ok = await askConfirm('ยืนยันล้างประวัติการส่งงานและลบงานทั้งหมดถาวร? (ล้างเฉพาะรายการประวัติ — ไม่ลบผลงาน ไฟล์ หรือบัญชีใดๆ) การกระทำนี้ย้อนกลับไม่ได้', 'ยืนยันการล้างประวัติทั้งหมด');
        if (!ok) return;
        var r = await withProgress('กำลังล้างประวัติ', function () {
          return apiCall('adminClearDeleteLog', {});
        }, { successLabel: 'ล้างประวัติทั้งหมดแล้ว' });
        if (r.ok) loadLog();
      });
    }

    // ---------- ข้อมูลระบบ (ตั้งแต่ 1.41.111026) ----------
    // ขนาดฐานข้อมูล D1 + พื้นที่ Google Drive (ผ่าน Drive relay) + พื้นที่รายบัญชี (หน้าเว็บเรียกทีละโฟลเดอร์ 3 งานพร้อมกัน แล้วเติมตารางไปเรื่อยๆ)
    var _sysInfoRun = 0;
    function sysBarHtml(pct, label) {
      var p = Math.max(0, Math.min(100, pct));
      var cls = p >= 95 ? ' sys-bar-danger' : (p >= 80 ? ' sys-bar-warn' : '');
      return '<div class="sys-bar' + cls + '" role="img" aria-label="' + escapeHtml(label || '') + '"><div class="sys-bar-fill" style="width:' + p.toFixed(1) + '%"></div></div>';
    }
    function sysStatHtml(title, valueText, barHtml, noteHtml) {
      return '<div class="sys-stat"><div class="sys-stat-title">' + title + '</div><div class="sys-stat-value">' + valueText + '</div>' + (barHtml || '') + (noteHtml ? '<div class="hint" style="margin-top:6px;">' + noteHtml + '</div>' : '') + '</div>';
    }
    async function loadSysInfo() {
      var body = document.getElementById('sysInfoBody');
      var run = ++_sysInfoRun;
      body.innerHTML = '<div class="loading">กำลังโหลด</div>';
      var info;
      try { info = await apiCall('adminSystemInfo', { fresh: 1 }); } // 2.34.1: หน้าตั้งค่า = ค่าล่าสุดเสมอ
      catch (err) { body.innerHTML = '<div class="error-box">' + escapeHtml(err.message) + '</div>'; return; }
      if (run !== _sysInfoRun) return;
      var d1 = info.d1 || {}, relay = info.relay || {};
      var html = '<div class="sys-grid">';
      // D1
      var d1Pct = d1.sizeBytes != null ? (d1.sizeBytes / d1.freePlanLimitBytes * 100) : 0;
      var counts = d1.counts || {};
      html += sysStatHtml('ฐานข้อมูล (Cloudflare D1)',
        d1.sizeBytes != null ? '<b>' + formatBytes(d1.sizeBytes) + '</b> <span class="hint">/ ' + formatBytes(d1.freePlanLimitBytes) + ' (เกณฑ์แผนฟรีต่อฐานข้อมูล)</span>' : '<span class="hint">อ่านขนาดไม่ได้ในขณะนี้</span>',
        d1.sizeBytes != null ? sysBarHtml(d1Pct, 'ใช้ไป ' + d1Pct.toFixed(1) + '%') : '',
        d1.sizeBytes != null ? ('ใช้ไป ' + d1Pct.toFixed(d1Pct < 1 ? 2 : 1) + '% ของเกณฑ์แผนฟรี · ถ้าใช้แผนจ่ายเงินของ Cloudflare เพดานคือ 10 GB · ผู้ใช้ ' + (counts.users != null ? counts.users : '-') + ' บัญชี · ผลงาน ' + (counts.submissions != null ? counts.submissions : '-') + ' รายการ') : '');
      // Drive
      if (relay.ok) {
        // เพดาน (1.45.111026): Google Workspace for Education รายงานเพดานเป็น "พื้นที่รวมขององค์กร" (เช่น 100 TB) ไม่ใช่โควตาจริงของบัญชี
        // ให้ Super Admin กรอกเพดานจริงเองได้ (settings.driveQuotaBytes) — ถ้ากรอกไว้ใช้ค่านั้นแทนค่าที่ Google รายงาน
        var siteS = await getSiteSettings().catch(function () { return {}; });
        var manualQuota = Number(siteS.driveQuotaBytes || 0);
        var googleLimit = relay.driveLimitBytes || 0;
        var limitBytes = manualQuota > 0 ? manualQuota : googleLimit;
        var hasLimit = limitBytes > 0 && relay.driveUsedBytes != null;
        var drivePct = hasLimit ? relay.driveUsedBytes / limitBytes * 100 : 0;
        var poolSuspect = !manualQuota && googleLimit >= 10 * 1099511627776; // ≥ 10 TB มักเป็นพื้นที่รวมขององค์กร
        var quotaNote = manualQuota
          ? 'เพดานที่ตั้งเอง ' + formatBytes(manualQuota) + (googleLimit ? ' (Google รายงาน ' + formatBytes(googleLimit) + ')' : '')
          : (poolSuspect ? '<span class="sys-warn">Google รายงานเพดาน ' + formatBytes(googleLimit) + ' ซึ่งมักเป็นพื้นที่รวมของทั้งองค์กร (Google Workspace for Education) ไม่ใช่โควตาจริงของบัญชีนี้ — ตั้งเพดานจริงด้านล่างได้</span>' : 'เพดานตามที่ Google รายงาน');
        html += sysStatHtml('พื้นที่ Google Drive ทั้งบัญชี',
          relay.driveUsedBytes != null ? '<b>' + formatBytes(relay.driveUsedBytes) + '</b>' + (hasLimit ? ' <span class="hint">/ ' + formatBytes(limitBytes) + '</span>' : '') : '<span class="hint">อ่านโควตาไม่ได้</span>',
          hasLimit ? sysBarHtml(drivePct, 'ใช้ไป ' + drivePct.toFixed(1) + '%') : '',
          (hasLimit ? 'ใช้ไป ' + drivePct.toFixed(drivePct < 1 ? 2 : 1) + '% · ' : '') + quotaNote + ' · ตัวเลขนี้รวมทุกอย่างในบัญชี Google ที่ติดตั้ง Drive relay (ไม่ใช่เฉพาะไฟล์ของระบบนี้)' + (relay.rootFolderUrl ? ' · <a href="' + escapeHtml(relay.rootFolderUrl) + '" target="_blank" rel="noopener">เปิดโฟลเดอร์ไฟล์ผลงาน</a>' : '') +
          '<form class="sys-quota-form" id="sysQuotaForm"><label for="sysQuotaVal">เพดานจริงของบัญชี</label>' +
            '<input id="sysQuotaVal" type="number" min="0" step="0.01" placeholder="เช่น 1" value="' + (manualQuota ? (manualQuota >= 1099511627776 ? +(manualQuota / 1099511627776).toFixed(2) : +(manualQuota / 1073741824).toFixed(0)) : '') + '" />' +
            '<select id="sysQuotaUnit"><option value="TB"' + (!manualQuota || manualQuota >= 1099511627776 ? ' selected' : '') + '>TB</option><option value="GB"' + (manualQuota && manualQuota < 1099511627776 ? ' selected' : '') + '>GB</option></select>' +
            '<button type="submit" class="btn btn-primary btn-sm">บันทึก</button>' +
            (manualQuota ? '<button type="button" class="btn btn-ghost btn-sm" id="sysQuotaClear">ใช้ค่าที่ Google รายงาน</button>' : '') +
          '</form>');
        html += sysStatHtml('ไฟล์ของระบบนี้ใน Drive (รวมทุกบัญชี)', '<b id="sysFilesTotal">กำลังคำนวณ…</b>', '', '<span id="sysFilesTotalNote"></span>');
      } else {
        html += '<div class="sys-stat sys-stat-wide"><div class="sys-stat-title">พื้นที่ Google Drive</div><div class="error-box">' + escapeHtml(relay.error || 'อ่านข้อมูลจาก Drive relay ไม่สำเร็จ') + '</div>' +
          (relay.needsUpdate ? '<div class="hint">Drive relay ที่ติดตั้งอยู่ยังเป็นโค้ดเวอร์ชันเก่า (ยังไม่มีคำสั่งอ่านพื้นที่) — เปิดโปรเจกต์ Apps Script ของ relay วางโค้ดจากไฟล์ <code>drive-relay/Code.gs</code> ชุด 1.36 ทับ แล้ว Deploy → Manage deployments → แก้ไข → Version: New version → Deploy (ใช้ Web App URL เดิม ไม่ต้องตั้งค่าใน Cloudflare ใหม่)</div>' : '') + '</div>';
      }
      html += '</div>';
      if (relay.ok) {
        html += '<h3 class="sys-subtitle">พื้นที่ที่แต่ละบัญชีใช้ <span class="hint" id="sysProgress"></span></h3>' +
          '<div class="table-wrap"><table><thead><tr><th>บัญชี</th><th>บทบาท</th><th style="text-align:right;">จำนวนไฟล์</th><th style="text-align:right;">พื้นที่ที่ใช้</th><th style="min-width:140px;">สัดส่วน</th></tr></thead><tbody id="sysAccountsBody"></tbody></table></div>' +
          '<div class="hint" style="margin-top:8px;">นับเฉพาะไฟล์ในโฟลเดอร์ของแต่ละบัญชี (ผลงาน + รูปโปรไฟล์) · ไฟล์ที่ย้ายลงถังขยะของ Drive ไม่นับ · บัญชีที่ยังไม่เคยส่งไฟล์ไม่แสดงในตาราง' +
          (relay.looseFiles ? ' · มีไฟล์อยู่นอกโฟลเดอร์บัญชี ' + relay.looseFiles + ' ไฟล์ (' + formatBytes(relay.looseBytes) + ')' : '') + '</div>';
      }
      if (run !== _sysInfoRun) return;
      body.innerHTML = html;
      if (!relay.ok) return;
      // ตั้งเพดาน Drive เอง (1.45.111026)
      var qf = document.getElementById('sysQuotaForm');
      async function saveQuota(bytes) {
        var r = await withProgress('กำลังบันทึกเพดานพื้นที่', function () { return apiCall('adminUpdateSettings', { driveQuotaBytes: bytes }); }, { successLabel: 'บันทึกแล้ว' });
        if (r.ok) { resetSettingsCache(); loadSysInfo(); }
      }
      if (qf) {
        qf.addEventListener('submit', function (e) {
          e.preventDefault();
          var v = Number(document.getElementById('sysQuotaVal').value);
          if (!(v > 0)) { showToast('กรุณากรอกเพดานพื้นที่ เช่น 1 (TB)', true); return; }
          var unit = document.getElementById('sysQuotaUnit').value;
          saveQuota(Math.round(v * (unit === 'TB' ? 1099511627776 : 1073741824)));
        });
        var qc = document.getElementById('sysQuotaClear');
        if (qc) qc.addEventListener('click', function () { saveQuota(0); });
      }
      var rows = (relay.folders || []).map(function (f) { return { f: f, bytes: null, files: null, partial: false, err: '' }; });
      var tbody = document.getElementById('sysAccountsBody');
      function nameCell(r) {
        var f = r.f;
        if (f.matched) return escapeHtml(f.userName) + (f.username ? ' <span class="hint">(' + escapeHtml(f.username) + ')</span>' : '');
        return escapeHtml(f.name) + ' <span class="hint">— ไม่พบบัญชีนี้ในระบบ (อาจถูกลบถาวรแล้ว)</span>';
      }
      function paint(sorted) {
        var list = sorted ? rows.slice().sort(function (a, b) { return (b.bytes || 0) - (a.bytes || 0); }) : rows;
        var maxBytes = 0; rows.forEach(function (r) { if (r.bytes > maxBytes) maxBytes = r.bytes; });
        if (!list.length) { tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">ยังไม่มีไฟล์ใน Drive</div></td></tr>'; return; }
        tbody.innerHTML = list.map(function (r) {
          var size = r.err ? '<span class="hint" title="' + escapeHtml(r.err) + '">คำนวณไม่สำเร็จ</span>' : (r.bytes == null ? '<span class="hint">รอคำนวณ…</span>' : (r.partial ? '≥ ' : '') + formatBytes(r.bytes));
          var bar = r.bytes != null && maxBytes > 0 ? sysBarHtml(r.bytes / maxBytes * 100, '') : '';
          return '<tr data-folder="' + escapeHtml(r.f.id) + '"><td>' + nameCell(r) + '</td><td>' + escapeHtml(r.f.roleLabel || '-') + '</td>' +
            '<td style="text-align:right;">' + (r.files == null ? '-' : r.files) + '</td><td style="text-align:right; white-space:nowrap;">' + size + '</td><td>' + bar + '</td></tr>';
        }).join('');
      }
      paint(false);
      var done = 0, next = 0, running = 0;
      function updateProgress() {
        var pe = document.getElementById('sysProgress');
        if (pe) pe.textContent = done < rows.length ? '— กำลังคำนวณ ' + done + '/' + rows.length : '— คำนวณครบแล้ว';
      }
      updateProgress();
      await new Promise(function (resolve) {
        if (!rows.length) return resolve();
        function pump() {
          while (running < 3 && next < rows.length) {
            (function (r) {
              running++;
              apiCall('adminFolderUsage', { folderId: r.f.id }).then(function (u) { r.bytes = u.bytes; r.files = u.files; r.partial = !!u.partial; }, function (e) { r.err = e.message || 'ผิดพลาด'; }).then(function () {
                running--; done++;
                if (run !== _sysInfoRun) return resolve();
                updateProgress(); paint(false);
                if (done >= rows.length) resolve(); else pump();
              });
            })(rows[next++]);
          }
        }
        pump();
      });
      if (run !== _sysInfoRun) return;
      paint(true); updateProgress();
      var total = 0, files = 0, anyPartial = false, anyErr = false;
      rows.forEach(function (r) { total += r.bytes || 0; files += r.files || 0; if (r.partial) anyPartial = true; if (r.err) anyErr = true; });
      var te = document.getElementById('sysFilesTotal'); if (te) te.textContent = (anyPartial ? '≥ ' : '') + formatBytes(total + (relay.looseBytes || 0));
      var tn = document.getElementById('sysFilesTotalNote'); if (tn) tn.textContent = (files + (relay.looseFiles || 0)) + ' ไฟล์ จาก ' + rows.length + ' โฟลเดอร์บัญชี' + (anyErr ? ' (บางโฟลเดอร์คำนวณไม่สำเร็จ ตัวเลขอาจต่ำกว่าจริง)' : '');
    }
    var sysInfoRefreshBtnEl = document.getElementById('sysInfoRefreshBtn');
    if (sysInfoRefreshBtnEl) sysInfoRefreshBtnEl.addEventListener('click', function () { loadSysInfo(); });

    // โหลดเฉพาะแท็บที่กำลังแสดงอยู่ตอนแรกเท่านั้น (แท็บอื่นจะโหลดทีหลังตอนผู้ใช้กดเปิดเอง)
    // ตั้งแต่ V10.0: เจ้าหน้าที่ฝ่ายวิชาการ (ไม่ใช่ Super Admin) เห็นแท็บ "ปฏิทิน" เป็นแท็บแรก (accounts ถูกจำกัดเฉพาะ Super Admin แล้ว)
    loadTabIfNeeded(isSuperAdminSession ? 'general' : (isAdminSession ? 'website' : 'sysinfo'));

    // ---------- ปุ่มรีเฟรชข้อมูล (บนแท็บด้านบน) ----------
    window.__refreshPageData = function () {
      var activeBtn = document.querySelector('.tab-btn.active');
      var activeTabKey = activeBtn ? activeBtn.getAttribute('data-tab') : (isSuperAdminSession ? 'general' : 'accounts');
      resetSettingsCache();
      _usersPromise = null; // บังคับให้ดึงรายชื่อผู้ใช้ใหม่เสมอ (แท็บจัดการบัญชี+ปฏิทินใช้ร่วมกัน)
      _tabLoaded = {}; // เคลียร์สถานะทุกแท็บ ให้แท็บอื่นที่เคยเปิดไปแล้วโหลดข้อมูลใหม่ตอนสลับกลับไปดูอีกครั้ง
      return Promise.all([applyBranding(), loadTabIfNeeded(activeTabKey)]);
    };
      // 1.79: เปิดแท็บจากลิงก์ settings.html#<แท็บ> (เช่นจากหน้าภาพรวมระบบ)
    setTimeout(function () { var h = location.hash.slice(1); var b = h && document.querySelector('.tab-btn[data-tab="' + h + '"]'); if (b && !b.hidden) b.click(); }, 0);
  
