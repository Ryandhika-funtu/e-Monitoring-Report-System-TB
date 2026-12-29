/* Menu Project Charter (GMF/Q-458) dan Project Roster (GMF/Q-459). Dimuat setelah app.js. */
(function () {
  const S = { loaded: false, form: [], docs: [], mhrs: {}, emp: [], type: 'charter', key: '', data: null, dirty: false, found: [] };
  const $ = id => document.getElementById(id);
  const h = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const VIEW = { charter: 'viewCharter', roster: 'viewRoster' }, TAB = { charter: 'tabCharter', roster: 'tabRoster' };
  const TITLE = { charter: 'Project Charter', roster: 'Project Roster' };

  document.head.insertAdjacentHTML('beforeend', `<style>
  .pd{padding:20px}.pd table{width:100%;border-collapse:collapse;margin-bottom:8px}.pd th,.pd td{border:1px solid var(--line,#ddd);padding:5px 7px;font-size:12.5px;text-align:left;vertical-align:top}
  .pd input[type=text],.pd textarea,.pd select{width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid var(--line-2,#ccc);border-radius:6px;font:inherit}
  .pd h3{margin:18px 0 6px;font-size:14px}.pd .resp{white-space:pre-line;font-size:11.5px;color:var(--muted,#666);margin-bottom:6px}
  .pd .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.pd label{font-size:11.5px;font-weight:600;display:block}
  .pd .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.pd .bar select{width:auto;min-width:260px}
  .pd .scroll{overflow:auto;max-height:320px}</style>`);

  /* ---------- navigasi ---------- */
  const baseSwitch = window.switchTab;
  window.switchTab = function (name) {
    Object.values(VIEW).forEach(v => { if ($(v)) $(v).style.display = 'none'; });
    Object.values(TAB).forEach(t => { if ($(t)) $(t).classList.remove('active'); });
    if (!VIEW[name]) return baseSwitch(name);
    baseSwitch('__none__');
    $(TAB[name]).classList.add('active'); $(VIEW[name]).style.display = 'block';
    S.type = name; S.key = ''; S.data = null; S.dirty = false;
    load();
  };

  function load() {
    $(VIEW[S.type]).innerHTML = '<div class="pd">Memuat data...</div>';
    const type = S.type;
    google.script.run.withSuccessHandler(r => {
      if (!r || !r.status) { $(VIEW[type]).innerHTML = `<div class="pd">${h((r && r.msg) || 'Gagal memuat data.')}</div>`; return; }
      Object.assign(S, { form: r.form, docs: r.docs, mhrs: r.mhrs, emp: r.employees, logo: r.logo || '', loaded: true });
      if (S.type === type) list();
    }).withFailureHandler(e => { $(VIEW[type]).innerHTML = `<div class="pd">Gagal memuat: ${h(e && e.message)}</div>`; }).pdGetAll();
  }

  /* ---------- daftar proyek aktif ---------- */
  function projects() {
    return globalData.map(x => x.fullRow).filter(r => r[COL.REV]).map(r => ({
      key: String(r[COL.REV]).trim(), reg: r[COL.AC_REG] || '', acType: r[COL.AC_TYPE] || '', cust: r[COL.CUST] || '',
      maint: String(r[COL.MAINT_TYPE] || '').trim(), owner: r[COL.OWNER] || '', start: r[COL.START_DATE] || '',
      finish: r[COL.REV_RTS] || r[COL.PLAN_RTS] || '', tat: r[COL.TAT] || '', jc: r[COL.TOTAL_JC] || '' }));
  }
  const docOf = (type, key) => S.docs.find(d => d.type === type && d.key === key);
  const proj = () => projects().find(p => p.key === S.key);

  function list() {
    const rows = projects().map(p => {
      const d = docOf(S.type, p.key);
      return `<tr><td>${h(p.key)}</td><td><b>${h(p.reg)}</b> ${h(p.acType)}</td><td>${h(p.cust)}</td><td>${h(p.maint)}</td>
      <td>${d ? 'Tersimpan<br><small>' + h(d.updatedAt) + ' ' + h(d.updatedBy) + '</small>' : 'Belum dibuat'}</td>
      <td><button class="btn-row" data-open="${h(p.key)}">${d ? 'Buka' : 'Buat'}</button></td></tr>`;
    }).join('');
    $(VIEW[S.type]).innerHTML = `<div class="pd"><h2 class="section-title">${TITLE[S.type]}</h2>
      <table><tr><th>Revision</th><th>A/C</th><th>Customer</th><th>Maintenance</th><th>Status</th><th></th></tr>${rows || '<tr><td colspan="6">Belum ada proyek aktif.</td></tr>'}</table></div>`;
    $(VIEW[S.type]).querySelectorAll('[data-open]').forEach(b => b.onclick = () => open(b.dataset.open));
  }

  function blank() {
    return S.type === 'charter'
      ? { wo: '', mhrs: '', roles: {}, meetDaily: false, meetCar: false, days: '', time: '', place: '', risks: [{ a: '', b: '' }], problems: [{ a: '', b: '' }], signPO: '', signGM: '', signVP: '' }
      : { wo: '', members: [] };
  }
  function open(key) {
    S.key = key; const d = docOf(S.type, key);
    S.data = Object.assign(blank(), d ? JSON.parse(JSON.stringify(d.data)) : {});
    if (S.type === 'charter') {
      const p = proj(), cur = (S.data.roles['Project Owner'] || [])[0];
      if (p.owner && !(cur && cur.name)) S.data.roles['Project Owner'] = [person(ownerOf(p.owner), p.owner)];
      if (!d) S.data.signPO = p.owner;
    }
    S.dirty = false; S.found = []; editor();
  }
  const person = (e, name) => ({ no: e ? e.no : '', name: e ? e.name : (name || ''), email: e ? e.email : '', contact: '' });
  /* Project Owner = Line Manager (Data Pegawai TB, kolom Present Title) */
  const managers = () => S.emp.filter(e => /LINE MANAGER/i.test(e.title));
  function ownerOf(name) {
    const words = n => String(n || '').toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    const want = words(name);
    const same = e => norm(e.name) === norm(name);
    const near = e => { const w = words(e.name); return want.length > 1 && w.length > 1 && w[0] === want[0] && w.every((x, i) => !want[i] || want[i].startsWith(x) || x.startsWith(want[i])); };
    const pick = list => { const hit = list.filter(near); return list.find(same) || (hit.length === 1 ? hit[0] : null); };
    return pick(managers()) || pick(S.emp);
  }
  const mhrsValue = () => S.data.mhrs !== '' ? S.data.mhrs : (S.mhrs[S.key] != null ? Math.round(S.mhrs[S.key] * 100) / 100 : '');
  const field = (label, k, ph) => `<div><label>${label}</label><input type="text" data-f="${k}" value="${h(S.data[k])}" placeholder="${h(ph || '')}"></div>`;

  /* ---------- editor ---------- */
  function editor() {
    const p = proj(), d = docOf(S.type, S.key), ro = isViewOnly;
    const others = S.docs.filter(x => x.type === S.type && x.key !== S.key);
    const info = [['Customer', p.cust], ['A/C Reg', p.reg], ['A/C Type', p.acType], ['Start', p.start], ['Finish', p.finish], ['Ground Time (hari)', p.tat], ['Maintenance Type', p.maint], ['Revision', p.key], ['Total JC', p.jc], ['Project Owner', p.owner]];
    $(VIEW[S.type]).innerHTML = `<div class="pd">
      <div class="bar"><button class="btn-secondary" id="pdBack">Kembali</button>
        ${ro ? '' : '<button class="btn-primary" id="pdSave">Simpan</button>'}
        <button class="btn-secondary" id="pdPrint">Ekspor PDF</button>
        <button class="btn-secondary" id="pdXlsx">Ekspor Excel</button>
        ${ro ? '' : `<select id="pdTpl"><option value="">Salin template dari proyek lain...</option>${others.map(x => `<option value="${h(x.key)}">${h(x.reg)} | ${h(x.maint)} | ${h(x.key)}</option>`).join('')}</select>`}
      </div>
      <h2 class="section-title">${TITLE[S.type]} : ${h(p.reg)}</h2>
      <table>${info.map((x, i) => (i % 2 ? '' : '<tr>') + `<th>${x[0]}</th><td>${h(x[1]) || '-'}</td>` + (i % 2 ? '</tr>' : '')).join('')}</table>
      <div class="grid">${field('WO Number', 'wo')}${S.type === 'charter' ? `<div><label>Total Manhour (kosongkan untuk otomatis dari Job Card)</label><input type="text" data-f="mhrs" value="${h(S.data.mhrs)}" placeholder="Otomatis: ${h(S.mhrs[S.key] != null ? Math.round(S.mhrs[S.key] * 100) / 100 : 'belum ada job card')}"></div>` : ''}</div>
      <div id="pdBody"></div>
      <datalist id="pdLM">${managers().map(e => `<option value="${h(e.name)}">${h(e.title)}</option>`).join('')}</datalist>
      <datalist id="pdEmp">${S.emp.map(e => `<option value="${h(e.name)}">${h(e.no)} | ${h(e.unit)}</option>`).join('')}</datalist></div>`;
    (S.type === 'charter' ? charterBody : rosterBody)();
    const root = $(VIEW[S.type]);
    root.querySelectorAll('[data-f]').forEach(i => i.oninput = () => { S.data[i.dataset.f] = i.value; S.dirty = true; });
    $('pdBack').onclick = () => { if (!S.dirty || confirm('Perubahan belum disimpan. Tetap keluar?')) { S.key = ''; list(); } };
    $('pdPrint').onclick = () => print_();
    $('pdXlsx').onclick = excel;
    if ($('pdSave')) $('pdSave').onclick = () => save(d ? d.updatedAt : '');
    if ($('pdTpl')) $('pdTpl').onchange = ev => copyFrom(ev.target.value);
  }

  function copyFrom(key) {
    const src = docOf(S.type, key); if (!src) return;
    if (!confirm('Isian saat ini akan diganti dengan template dari ' + src.reg + '. Lanjutkan?')) { editor(); return; }
    const c = JSON.parse(JSON.stringify(src.data));
    delete c.wo; delete c.mhrs; delete c.signPO;
    const p = proj();
    S.data = Object.assign(blank(), c, { wo: S.data.wo, mhrs: S.data.mhrs || '', signPO: p.owner });
    S.dirty = true; editor(); showToast('Template disalin. Periksa isinya lalu klik Simpan.');
  }

  function save(last) {
    const p = proj(), btn = $('pdSave'), type = S.type, key = S.key, data = JSON.parse(JSON.stringify(S.data));
    btn.disabled = true;
    google.script.run.withSuccessHandler(r => {
      btn.disabled = false;
      if (!r || !r.status) { showToast((r && r.msg) || 'Gagal menyimpan.'); return; }
      S.docs = S.docs.filter(d => !(d.type === type && d.key === key));
      S.docs.push({ type, key, reg: p.reg, maint: p.maint, updatedAt: r.updatedAt, updatedBy: r.updatedBy, data });
      S.dirty = false; showToast('Tersimpan.'); if (S.key === key && S.type === type) editor();
    }).withFailureHandler(e => { btn.disabled = false; showToast('Gagal menyimpan: ' + (e && e.message)); })
      .pdSave(type, key, p.reg, p.maint, data, last);
  }

  /* ---------- charter ---------- */
  const allRoles = () => S.form.flatMap(s => s.roles);
  function charterBody() {
    const D = S.data;
    allRoles().forEach(r => { if (!D.roles[r] || !D.roles[r].length) D.roles[r] = [person()]; });
    const roleRows = r => D.roles[r].map((m, i) => `<tr><td>${i ? '' : h(r)}</td>
      ${['name', 'email', 'contact'].map(k => `<td><input type="text" ${k === 'name' ? `list="${r === 'Project Owner' ? 'pdLM' : 'pdEmp'}"` : ''} data-r="${h(r)}" data-i="${i}" data-k="${k}" value="${h(m[k])}"></td>`).join('')}
      <td>${i ? `<button class="btn-row" data-del="${h(r)}" data-i="${i}">Hapus</button>` : `<button class="btn-row" data-add="${h(r)}">+</button>`}</td></tr>`).join('');
    const pairs = (k, a, b) => `<table><tr><th>${a}</th><th>${b}</th><th></th></tr>${D[k].map((x, i) => `<tr><td><textarea rows="2" data-p="${k}" data-i="${i}" data-k="a">${h(x.a)}</textarea></td><td><textarea rows="2" data-p="${k}" data-i="${i}" data-k="b">${h(x.b)}</textarea></td><td><button class="btn-row" data-pdel="${k}" data-i="${i}">Hapus</button></td></tr>`).join('')}</table><button class="btn-row" data-padd="${k}">Tambah baris</button>`;
    const body = $('pdBody');
    body.innerHTML = S.form.map(s => `<h3>${h(s.title)}</h3><div class="resp">${h(s.resp)}</div><table><tr><th>Function</th><th>Person Incharge</th><th>Email</th><th>Contact No.</th><th></th></tr>${s.roles.map(roleRows).join('')}</table>`).join('') +
      `<h3>PRODUCTION MEETING SCHEDULE</h3>
      <p><label><input type="checkbox" data-c="meetDaily" ${D.meetDaily ? 'checked' : ''}> Meeting 07.30 - 08.00 WIB setiap hari di Job Control Room</label>
      <label><input type="checkbox" data-c="meetCar" ${D.meetCar ? 'checked' : ''}> Progress Report Meeting dengan CAR</label></p>
      <div class="grid">${field('Days', 'days')}${field('Time', 'time')}${field('Place', 'place')}</div>
      <h3>POTENTIAL RISK DURING MAINTENANCE</h3>${pairs('risks', 'Risk', 'Respon Strategies & Preventive Action')}
      <h3>PREVIOUS MAINTENANCE PROBLEM</h3>${pairs('problems', 'Previous Maintenance Problem', 'Preventive/Corrective Action')}
      <h3>Nama penanda tangan</h3><div class="grid">${field('Project Owner', 'signPO')}${field('GM Base Maintenance Production Hangar', 'signGM')}${field('VP Base Maintenance', 'signVP')}</div>`;
    body.querySelectorAll('[data-r]').forEach(i => i.oninput = () => {
      const m = D.roles[i.dataset.r][i.dataset.i]; m[i.dataset.k] = i.value; S.dirty = true;
      if (i.dataset.k === 'name') {
        const e = S.emp.find(x => x.name === i.value); m.no = e ? e.no : '';
        if (e) { m.email = e.email; i.closest('tr').querySelector('[data-k=email]').value = e.email; }
      }
    });
    body.querySelectorAll('[data-p]').forEach(i => i.oninput = () => { D[i.dataset.p][i.dataset.i][i.dataset.k] = i.value; S.dirty = true; });
    body.querySelectorAll('[data-c]').forEach(i => i.onchange = () => { D[i.dataset.c] = i.checked; S.dirty = true; });
    const redraw = () => { S.dirty = true; editor(); };
    body.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { D.roles[b.dataset.add].push(person()); redraw(); });
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { D.roles[b.dataset.del].splice(b.dataset.i, 1); redraw(); });
    body.querySelectorAll('[data-padd]').forEach(b => b.onclick = () => { D[b.dataset.padd].push({ a: '', b: '' }); redraw(); });
    body.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { D[b.dataset.pdel].splice(b.dataset.i, 1); redraw(); });
  }

  /* ---------- roster ---------- */
  const MONTH = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, agu: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11 };
  const lines = s => String(s || '').split('\n').map(x => x.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
  function expired(line) {
    const m = line.match(/s\.d\.\s*(\d{1,2}) (\w{3})\w* (\d{4})/);
    if (!m) return false;
    const t = new Date(+m[3], MONTH[m[2].toLowerCase()], +m[1], 23, 59);
    return t < new Date();
  }
  const valid = s => lines(s).filter(l => !expired(l));
  const firsts = arr => [...new Set(arr.map(l => l.split('|')[0].trim()).filter(Boolean))].join(', ');
  const TYPES = /\b(A3\d0(?:-\d{3}(?:\/\d{3})*)?(?: NEO)?|B7\d7(?:-\d{3}(?:\/\d{3})*)?|DC-?10|MD-?11)/g;
  const rating = arr => [...new Set(arr.flatMap(l => l.match(TYPES) || []))].join(', ');
  const scopes = arr => [...new Set(arr.map(l => (l.split('|')[1] || '').trim()).filter(Boolean))];
  function memberFrom(e, words) {
    const amel = valid(e.amel), comp = valid(e.comp), stamp = valid(e.stamp);
    const hit = arr => words.length ? arr.filter(l => words.some(w => norm(l).includes(w))) : [];
    return { no: e.no, name: e.name, stamp: firsts(stamp), amel: firsts(amel), rating: rating(hit(amel)), auth: firsts(hit(comp).length ? hit(comp) : comp), scope: scopes(hit(comp)).join('; ') };
  }
  const F = { units: [], words: '', q: '', all: false };

  function search() {
    const words = F.words.split(',').map(norm).filter(Boolean), q = norm(F.q), tests = [];
    if (F.units.length) tests.push(e => F.units.includes(e.unit));
    if (words.length) tests.push(e => { const t = norm([e.amel, e.coma, e.comp, e.easa].map(x => valid(x).join(' ')).join(' ')); return words.some(w => t.includes(w)); });
    if (q) tests.push(e => norm(e.name + ' ' + e.no).includes(q));
    const have = new Set(S.data.members.map(m => m.no));
    S.found = tests.length ? S.emp.filter(e => !have.has(e.no) && (F.all ? tests.every(t => t(e)) : tests.some(t => t(e)))) : [];
  }

  function rosterBody() {
    const units = [...new Set(S.emp.map(e => e.unit).filter(Boolean))].sort();
    const body = $('pdBody'), D = S.data, cols = [['stamp', 'Stamp No.'], ['amel', 'AMEL No.'], ['rating', 'Rating'], ['auth', 'Auth. No'], ['scope', 'Scope']];
    body.innerHTML = (isViewOnly ? '' : `<h3>Cari dan tambah anggota</h3>
      <div class="grid"><div><label>Type rating / engine (pisahkan dengan koma)</label><input type="text" id="pdWords" value="${h(F.words)}" placeholder="B777, GE90"></div>
      <div><label>Unit (tahan Ctrl untuk memilih banyak)</label><select id="pdUnits" multiple size="5">${units.map(u => `<option ${F.units.includes(u) ? 'selected' : ''}>${h(u)}</option>`).join('')}</select></div>
      <div><label>Nama / nomor pegawai</label><input type="text" id="pdQ" value="${h(F.q)}"></div></div>
      <p><label><input type="checkbox" id="pdAll" ${F.all ? 'checked' : ''}> Harus memenuhi semua kriteria (tanpa centang: cukup salah satu)</label></p>
      <div id="pdFound"></div>`) +
      `<h3>Anggota roster (${D.members.length})</h3><table><tr><th>No</th><th>Name</th><th>Emp. No</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr>
      ${D.members.map((m, i) => `<tr><td>${i + 1}</td><td>${h(m.name)}</td><td>${h(m.no)}</td>${cols.map(c => `<td><input type="text" data-m="${i}" data-k="${c[0]}" value="${h(m[c[0]])}"></td>`).join('')}<td><button class="btn-row" data-rm="${i}">Hapus</button></td></tr>`).join('')}</table>`;
    body.querySelectorAll('[data-m]').forEach(i => i.oninput = () => { D.members[i.dataset.m][i.dataset.k] = i.value; S.dirty = true; });
    body.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { D.members.splice(b.dataset.rm, 1); S.dirty = true; editor(); });
    if (isViewOnly) return;
    const found = () => {
      search();
      $('pdFound').innerHTML = S.found.length ? `<div class="bar"><b>${S.found.length} pegawai cocok</b><button class="btn-row" id="pdAdd">Tambahkan yang dicentang</button></div>
        <div class="scroll"><table>${S.found.map(e => `<tr><td><input type="checkbox" class="pdPick" value="${h(e.no)}" checked></td><td>${h(e.name)}</td><td>${h(e.no)}</td><td>${h(e.unit)}</td><td>${h(e.title)}</td></tr>`).join('')}</table></div>` : '';
      if ($('pdAdd')) $('pdAdd').onclick = () => {
        const pick = new Set([...body.querySelectorAll('.pdPick:checked')].map(x => x.value));
        const words = F.words.split(',').map(norm).filter(Boolean), p = proj();
        if (!words.length && p.acType) words.push(norm(p.acType));
        S.found.filter(e => pick.has(e.no)).forEach(e => D.members.push(memberFrom(e, words)));
        S.dirty = true; editor();
      };
    };
    $('pdWords').onchange = ev => { F.words = ev.target.value; found(); };
    $('pdQ').onchange = ev => { F.q = ev.target.value; found(); };
    $('pdUnits').onchange = ev => { F.units = [...ev.target.selectedOptions].map(o => o.value); found(); };
    $('pdAll').onchange = ev => { F.all = ev.target.checked; found(); };
    found();
  }

  /* ================= cetak dan ekspor ================= */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(s) {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${+m[3]} ${MON[m[2] - 1]} ${m[1]}` : String(s || '');
  }
  const titles = () => {
    const p = proj(), D = S.data;
    return [`${p.reg}/${p.acType}/${p.maint}/${p.cust}`, `${p.key}/${D.wo}/ (${fmtDate(p.start)} - ${fmtDate(p.finish)})`];
  };
  /* tinggi baris (mm) dari panjang teks, dipakai bersama oleh PDF dan Excel */
  function rowH(cells, widths, min) {
    let col = 0, need = min;
    cells.forEach(c => {
      const w = widths.slice(col, col + (c.s || 1)).reduce((a, b) => a + b, 0); col += c.s || 1;
      const per = Math.max(1, Math.floor((w - 2) / 1.6));
      const n = String(c.v == null ? '' : c.v).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / per)), 0);
      need = Math.max(need, n * 3.7 + 2);
    });
    return need;
  }

  /* ---------- Q-458 ---------- */
  const CW = [49.6, 39.7, 11.2, 53.2, 33.3];
  function charterPages() {
    const p = proj(), D = S.data, pages = [[]], CAP = 232;
    let used = 0, head = null;
    const R = (cells, min, cls) => ({ cells, h: rowH(cells, CW, min), cls: cls || '' });
    const brk = () => { pages.push([]); used = 0; };
    const add = (rows, again) => {
      const h = rows.reduce((a, r) => a + r.h, 0);
      if (used + h > CAP && used) { brk(); if (again && head) { pages[pages.length - 1].push(head); used += head.h; } }
      rows.forEach(r => pages[pages.length - 1].push(r)); used += h;
    };
    const C = (v, s, k) => ({ v: v == null ? '' : v, s: s || 1, k: k || '' });
    const info = (a, b, c) => add([R([C(a), C(b, 2), C(c, 2)], 9.5, 'info')]);
    info(`Customer : ${p.cust}`, `Start Date : ${fmtDate(p.start)}`, `Maintenance Type : ${p.maint}`);
    info(`A/C Reg. : ${p.reg}`, `Finish Date : ${fmtDate(p.finish)}`, `WO Number : ${D.wo}`);
    info(`A/C Type : ${p.acType}`, `Ground Time : ${p.tat} Days`, `Revision Number : ${p.key}`);
    const bar = t => R([C(t, 5, 'blue')], 7.2);
    const year = (String(p.start).match(/\d{4}/) || [''])[0];
    add([bar('STATEMENT OF WORK')]);
    add([R([C(`1. Perform required maintenance ${p.reg}/${p.cust}/${p.maint}/${year} and accomplish in accordance with Operator's Maintenance Program\n\n2. Total job card: ${p.jc} JC, Total Manhour : ${mhrsValue()} Mhrs, with TAT agreed ${p.tat} days\n\n3. Rectification of all defects on scheduled maintenance slot`, 5)], 28)]);
    add([bar('PROJECT ROLES & RESPONSIBILITY')]);
    const green = R([C('FUNCTION', 1, 'green'), C('PERSON INCHARGE', 1, 'green'), C('EMAIL', 2, 'green'), C('CONTACT NO.', 1, 'green')], 7.2);
    const MIN = [27, 20, 30, 20, 17, 22];
    S.form.forEach((s, si) => {
      head = null;
      add([R([C(s.title + '\n\n' + s.resp, 5, 'grey')], MIN[si] || 17)]);
      head = green;
      let first = true;
      s.roles.forEach(role => (D.roles[role] && D.roles[role].length ? D.roles[role] : [{}]).forEach((m, i) => {
        const row = R([C(i ? '' : role), C(m.name), C(m.email, 2), C(m.contact)], 9.2);
        if (role === 'NDT' && !i) { brk(); pages[pages.length - 1].push(green); used = green.h; }
        if (first) { add([green, row]); first = false; } else add([row], true);
      }));
    });
    head = null;
    add([bar('PRODUCTION MEETING SCHEDULE')]);
    const box = b => b ? '\u2611' : '\u2610';
    add([R([C(`${box(D.meetDaily)}  Meeting of Plan Activities & Progress Report to Production at 07.30 \u2013 08.00 WIB o'clock in the morning every days at Job Control Room`, 5)], 13)]);
    add([R([C(`${box(D.meetCar)}  Progress Report Meeting with Customer Authorized Representative every :\n      Days : ${D.days}\n      Time : ${D.time}\n      Place : ${D.place}`, 5)], 19)]);
    const list = (arr, k) => arr.filter(x => x.a || x.b).map((x, i) => `${i + 1}. ${x[k]}`).join('\n');
    const pair = (title, a, b, arr) => add([bar(title), R([C(a, 2, 'green'), C(b, 3, 'green')], 7.2), R([C(list(arr, 'a'), 2), C(list(arr, 'b'), 3)], 80)]);
    pair('POTENTIAL RISK DURING MAINTENANCE', 'RISK', 'RESPON STRATEGIES & PREVENTIVE ACTION', D.risks);
    if (used) brk();
    pair('PREVIOUS MAINTENANCE PROBLEM', 'PREVIOUS MAINTENANCE PROBLEM', 'PREVENTIVE/CORRECTIVE ACTION', D.problems);
    add([R([C(`Prepared by,\nProject Owner\n\n\n\n\n${D.signPO}\n(Name & Sign)`, 2, 'center'), C(`Approved by,\nGM Base Maintenance Production Hangar\n\n\n\n\n${D.signGM}\n(Name & Sign)`, 3, 'center')], 41)]);
    add([R([C('Distribution :\nVP Base Maintenance , VP Quality Assurance & Safety, GM Production, GM Quality System & Audit, GM Base Maintenance Quality Inspection, GM Base Maintenance Planning & Engineering, GM Specific Material & Service Acquisition, Customer Support & Sales Manager', 5)], 23)]);
    return pages;
  }

  /* ---------- bagan struktur (halaman 5), koordinat mengikuti form ---------- */
  const PINK = '#f6cdee', RED = '#e8606c', PALE = '#eef4f8', ORANGE = '#f2a07e', YEL = '#fbf9d5', BLUE = '#6d9fe6', LBLUE = '#cfe7fa', GRN = '#d6f2b4';
  const BOXES = [
    [519, 118, '#fbfaec', 'GM Base Maintenance Production Hangar'], [204, 132, PINK, 'Customer Authorized Representative (CAR)'], [836, 132, RED, 'Customer Support & Sales Manager (CSSM)'],
    [42, 220, PALE, 'Quality Control (A/P)'], [996, 218, PALE, 'Quality Control (E/A)'], [519, 247, ORANGE, 'Project Owner'], [204, 304, YEL, 'Project Leader'],
    [42, 304, YEL, 'Tool & Equipment Support'], [836, 304, YEL, 'Account Manager & Sales (AMS)'], [996, 304, YEL, 'Export/Import'],
    [42, 398, YEL, 'Planning Coordinator'], [204, 398, YEL, 'Planning Engineering'], [367, 398, YEL, 'Production Control'], [672, 398, YEL, 'Fleet Logistic Controller'], [836, 398, YEL, 'Material Purchaser'], [996, 398, YEL, 'Engineering Services'],
    [519, 471, BLUE, 'Production Manager'],
    [42, 551, LBLUE, 'Component Shop'], [204, 551, LBLUE, 'C Category'], [367, 551, LBLUE, 'Airframe / Power Plant (B1)'], [672, 551, LBLUE, 'Electrical / Avionic (B2)'], [836, 551, LBLUE, 'NDT'], [996, 551, LBLUE, 'Engine Shop'],
    [42, 646, GRN, 'Airframe/ Power Plant Supervisor'], [204, 646, GRN, 'Electric/Avionic Supervisor'], [367, 646, GRN, 'Cabin Supervisor'], [519, 646, GRN, 'Structure Supervisor'], [672, 646, GRN, 'Structure Shop'], [836, 646, GRN, 'Cabin Shop'], [996, 646, GRN, 'Painting']
  ];
  const SOLID = 'M591 175V247 M591 304V471 M591 528V632 M114 538H1068 M114 538V551 M276 538V551 M439 538V551 M744 538V551 M908 538V551 M1068 538V551 M114 632H1068 M114 632V646 M276 632V646 M439 632V646 M591 632V646 M744 632V646 M908 632V646 M1068 632V646';
  const DASH = 'M349 138H519 M664 138H836 M187 232H996 M349 321H591 M187 321H204 M591 321H836 M981 321H996 M114 382H1068 M114 382V398 M276 382V398 M439 382V398 M744 382V398 M908 382V398 M1068 382V398';
  function chartSvg() {
    const D = S.data, t = titles();
    const text = (x, y, v, size, extra, max) => {
      v = String(v || '');
      const fs = max ? Math.max(4.5, Math.min(size, max / Math.max(1, v.length * 0.53))) : size;
      return `<text x="${x}" y="${y}" font-size="${fs}" ${extra || ''}>${h(v)}</text>`;
    };
    const boxes = BOXES.map(([x, y, color, role]) => {
      const m = D.roles[role] || [], join = k => m.map(a => a[k]).filter(Boolean).join(', ');
      return `<g><rect x="${x}" y="${y}" width="145" height="57" fill="#fff" stroke="#000" stroke-width=".8"/><rect x="${x}" y="${y}" width="145" height="15" fill="${color}" stroke="#000" stroke-width=".8"/>
        <path d="M${x} ${y + 29}h145M${x} ${y + 43}h145M${x + 17} ${y + 15}v42" stroke="#000" stroke-width=".6" fill="none"/>
        ${text(x + 72.5, y + 11, role, 8.5, 'text-anchor="middle" font-weight="bold"', 140)}
        <g fill="#333"><circle cx="${x + 8.5}" cy="${y + 20}" r="2.6"/><path d="M${x + 3.5} ${y + 27}q5 -7 10 0z"/><rect x="${x + 3.5}" y="${y + 32.5}" width="10" height="7"/><path d="M${x + 3.5} ${y + 32.5}l5 4l5 -4" stroke="#fff" fill="none"/><rect x="${x + 5}" y="${y + 45}" width="7" height="10" rx="1" fill="none" stroke="#333"/></g>
        ${['name', 'email', 'contact'].map((k, i) => text(x + 20, y + 25 + i * 14, join(k), 8, '', 122)).join('')}</g>`;
    }).join('');
    const sign = (x, a, b, n) => `<g text-anchor="middle" font-weight="bold">${text(x, 722, a, 9.5)}${text(x, 735, b, 9.5)}${text(x, 772, n, 10)}${text(x, 790, '(NAME & SIGN)', 8.5, 'font-weight="normal"')}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1169 826" width="297mm" height="209.8mm" font-family="Arial, Helvetica, sans-serif"><rect width="1169" height="826" fill="#fff"/>
      <path d="M14 14H1155V795H14Z M14 55H1155" fill="none" stroke="#000"/>
      ${S.logo ? `<image href="${S.logo}" x="30" y="19" width="180" height="32" preserveAspectRatio="xMinYMid meet"/>` : text(30, 40, 'GMF AeroAsia', 18, 'font-weight="bold" fill="#002240"')}
      ${text(1140, 41, 'AIRCRAFT MAINTENANCE PROJECT CHARTER', 17, 'text-anchor="end" font-weight="bold" fill="#3a3a3a"')}
      <g text-anchor="middle" font-weight="bold">${text(591, 72, 'PROJECT STRUCTURE', 10.5)}${text(591, 86, t[0], 10.5)}${text(591, 100, t[1], 10.5)}</g>
      <path d="${SOLID}" stroke="#000" fill="none"/><path d="${DASH}" stroke="#000" fill="none" stroke-dasharray="5 4"/>${boxes}
      ${sign(299, 'Prepared By,', 'Project Owner', D.signPO)}${sign(591, 'Checked By,', 'GM Base Maintenance Production Hangar', D.signGM)}${sign(869, 'Approved by,', 'VP Base Maintenance', D.signVP)}
      ${text(16, 812, 'Form No.: GMF/Q-458', 10)}</svg>`;
  }

  /* ---------- Q-459 ---------- */
  const RW = [8.2, 34.7, 18, 20.1, 19.6, 36.1, 18.7, 40.2];
  function rosterPages() {
    const pages = [[]], CAP = 225; let used = 0;
    const add = v => {
      const cells = v.map(x => ({ v: x == null ? '' : x }));
      const row = { cells, h: rowH(cells, RW, 9), cls: '' };
      if (used + row.h > CAP && used) { pages.push([]); used = 0; }
      pages[pages.length - 1].push(row); used += row.h;
    };
    S.data.members.forEach((m, i) => add([i + 1, m.name, m.no, m.stamp, m.amel, m.rating, m.auth, m.scope]));
    while (used + 9 <= CAP) add(['', '', '', '', '', '', '', '']);
    return pages;
  }

  const isTitle = l => /[A-Z]/.test(l) && l === l.toUpperCase();

  /* ---------- PDF ---------- */
  function printHtml() {
    const css = `<style>@page{size:A4;margin:0}@page land{size:A4 landscape;margin:0}
      *{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;font-size:9pt;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .pg{width:210mm;height:296.6mm;position:relative;overflow:hidden;page-break-after:always}.pg:last-child{page-break-after:auto}.land{page:land;width:297mm;height:209.8mm}.land svg{display:block}
      .in{position:absolute}table{table-layout:fixed;border-collapse:collapse;width:100%}td{border:.25mm solid #000;padding:.6mm 1.2mm;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.3}
      .logo{display:flex;align-items:center;justify-content:space-between;width:100%;height:100%;padding:0 3mm}.logo img{height:12mm}.logo b{font-size:14pt;color:#3a3a3a}
      .info td{vertical-align:middle}.blue{background:#7fb2e8;text-align:center;font-weight:bold;vertical-align:middle}.green{background:#c9e4a8;text-align:center;font-weight:bold;vertical-align:middle}.grey{background:#e9e9e9}
      .center{text-align:center}.mid{text-align:center;vertical-align:middle;font-weight:bold}.c td{text-align:center;vertical-align:middle}.foot{position:absolute;font-size:9pt;top:284mm}</style>`;
    const cols = w => `<colgroup>${w.map(x => `<col style="width:${x}mm">`).join('')}</colgroup>`;
    const trs = (rows, cls) => rows.map(r => `<tr class="${cls || r.cls}" style="height:${r.h}mm">${r.cells.map(c => `<td colspan="${c.s || 1}" class="${c.k || ''}">${c.k === 'grey' ? String(c.v).split('\n').map(l => isTitle(l) ? '<b>' + h(l) + '</b>' : h(l)).join('\n') : h(c.v)}</td>`).join('')}</tr>`).join('');
    const banner = (n, title, ht) => `<tr style="height:${ht}mm"><td colspan="${n}" style="padding:0"><div class="logo">${S.logo ? `<img src="${S.logo}">` : '<b>GMF AeroAsia</b>'}<b>${title}</b></div></td></tr>`;
    if (S.type === 'roster') {
      const t = titles(), pages = rosterPages();
      const mid = (v, a) => `<td class="mid" ${a || ''}>${v}</td>`;
      return css + pages.map((rows, i) => `<div class="pg"><div class="in" style="left:7mm;top:12mm;width:195.6mm"><table>${cols(RW)}
        ${banner(8, 'AIRCRAFT MAINTENANCE PROJECT ROSTER', 17)}<tr style="height:13mm">${mid(h(t[0]) + '<br>' + h(t[1]), 'colspan="8" style="white-space:normal;line-height:1.9"')}</tr>
        <tr style="height:7mm">${['No', 'Name', 'Employee No.', 'Stamp No.', 'AMEL No.', 'Rating'].map(x => mid(x, 'rowspan="2"')).join('')}${mid('GMF/Customer Authorization', 'colspan="2"')}</tr><tr style="height:7mm">${mid('Auth. No.')}${mid('Scope')}</tr>
        ${trs(rows, 'c')}</table></div><div class="foot" style="left:7.5mm">Form No.: GMF/Q-459</div><div class="foot" style="right:7mm">Page ${i + 1} of ${pages.length}</div></div>`).join('');
    }
    return css + charterPages().map(rows => `<div class="pg"><div class="in" style="left:11.5mm;top:20mm;width:187mm"><table>${cols(CW)}${banner(5, 'AIRCRAFT MAINTENANCE PROJECT CHARTER', 21)}${trs(rows)}</table></div><div class="foot" style="left:12mm">Form No.: GMF/Q-458</div></div>`).join('') +
      `<div class="pg land">${chartSvg()}</div>`;
  }
  function print_() {
    const w = window.open('', '_blank');
    if (!w) { showToast('Izinkan pop-up untuk mencetak.'); return; }
    w.document.write(`<!doctype html><meta charset="utf-8"><title>${h(fileName())}</title>` + printHtml());
    w.document.close(); w.focus(); setTimeout(() => w.print(), 600);
  }
  const fileName = () => `${S.type === 'charter' ? 'Q-458 Project Charter' : 'Q-459 Project Roster'} ${proj().reg} ${proj().key}`.replace(/[\\/:*?"<>|]/g, ' ');

  /* ---------- Excel ---------- */
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const loadExcel = () => window.ExcelJS ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
    s.onload = ok; s.onerror = () => no(new Error('Pustaka Excel gagal dimuat.')); document.head.appendChild(s);
  });
  const thin = { style: 'thin', color: { argb: 'FF000000' } };
  const BOX = { top: thin, left: thin, bottom: thin, right: thin };
  const FILL = { blue: 'FF7FB2E8', green: 'FFC9E4A8', grey: 'FFE9E9E9' };
  function put(ws, r, c, span, rowspan, value, opt) {
    const o = opt || {};
    if (span > 1 || rowspan > 1) ws.mergeCells(r, c, r + rowspan - 1, c + span - 1);
    for (let i = r; i < r + rowspan; i++) for (let j = c; j < c + span; j++) ws.getCell(i, j).border = BOX;
    const cell = ws.getCell(r, c);
    cell.value = value;
    cell.font = { name: 'Arial', size: o.size || 9, bold: !!o.bold };
    cell.alignment = { wrapText: true, vertical: o.v || 'top', horizontal: o.a || 'left' };
    if (o.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: o.fill } };
  }
  const rich = v => ({ richText: String(v).split('\n').map((l, i, a) => ({ text: l + (i < a.length - 1 ? '\n' : ''), font: { name: 'Arial', size: 9, bold: isTitle(l) } })) });
  function sheet(wb, name, widths, margins, footer) {
    const ws = wb.addWorksheet(name, { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins }, views: [{ showGridLines: false }] });
    ws.columns = widths.map(w => ({ width: w * 0.54 }));
    ws.headerFooter.oddFooter = footer;
    return ws;
  }
  async function banner(wb, ws, n, title, mm) {
    put(ws, 1, 1, n, 1, title, { bold: true, size: 13, a: 'right', v: 'middle' });
    ws.getRow(1).height = mm * 2.835;
    if (!S.logo) return;
    const img = await loadImg(S.logo), height = 42;
    ws.addImage(wb.addImage({ base64: S.logo, extension: 'png' }), { tl: { col: 0.08, row: 0.15 }, ext: { width: height * img.naturalWidth / img.naturalHeight, height } });
  }
  async function svgPng(svg) {
    const img = await loadImg(URL.createObjectURL(new Blob([svg.replace('width="297mm" height="209.8mm"', 'width="2338" height="1652"')], { type: 'image/svg+xml;charset=utf-8' })));
    const c = document.createElement('canvas'); c.width = 2338; c.height = 1652;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }
  async function buildWorkbook() {
    const wb = new ExcelJS.Workbook();
    if (S.type === 'roster') {
      const ws = sheet(wb, 'Project Roster', RW, { left: 0.27, right: 0.27, top: 0.45, bottom: 0.55, header: 0.2, footer: 0.3 }, '&L&"Arial"&9Form No.: GMF/Q-459&R&"Arial"&9Page &P of &N');
      await banner(wb, ws, 8, 'AIRCRAFT MAINTENANCE PROJECT ROSTER', 17);
      const mid = { bold: true, a: 'center', v: 'middle' };
      put(ws, 2, 1, 8, 1, titles().join('\n'), mid); ws.getRow(2).height = 37;
      ['No', 'Name', 'Employee No.', 'Stamp No.', 'AMEL No.', 'Rating'].forEach((t, i) => put(ws, 3, i + 1, 1, 2, t, mid));
      put(ws, 3, 7, 2, 1, 'GMF/Customer Authorization', mid); put(ws, 4, 7, 1, 1, 'Auth. No.', mid); put(ws, 4, 8, 1, 1, 'Scope', mid);
      ws.getRow(3).height = ws.getRow(4).height = 20;
      let r = 5;
      rosterPages().forEach((rows, p) => {
        if (p) ws.getRow(r - 1).addPageBreak();
        rows.forEach(row => { row.cells.forEach((c, i) => put(ws, r, i + 1, 1, 1, c.v, { a: 'center', v: 'middle' })); ws.getRow(r++).height = row.h * 2.835; });
      });
      ws.pageSetup.printTitlesRow = '1:4';
      return wb;
    }
    const ws = sheet(wb, 'Project Charter', CW, { left: 0.45, right: 0.45, top: 0.75, bottom: 0.6, header: 0.3, footer: 0.3 }, '&L&"Arial"&9Form No.: GMF/Q-458');
    await banner(wb, ws, 5, 'AIRCRAFT MAINTENANCE PROJECT CHARTER', 21);
    let r = 2;
    charterPages().forEach((rows, p) => {
      if (p) ws.getRow(r - 1).addPageBreak();
      rows.forEach(row => {
        let col = 1;
        row.cells.forEach(c => {
          const bar = c.k === 'blue' || c.k === 'green';
          put(ws, r, col, c.s, 1, c.k === 'grey' ? rich(c.v) : c.v, { bold: bar, fill: FILL[c.k], a: bar || c.k === 'center' ? 'center' : 'left', v: bar || row.cls === 'info' ? 'middle' : 'top' });
          col += c.s;
        });
        ws.getRow(r++).height = row.h * 2.835;
      });
    });
    ws.pageSetup.printTitlesRow = '1:1';
    const st = wb.addWorksheet('Project Structure', { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0, right: 0, top: 0, bottom: 0, header: 0, footer: 0 } }, views: [{ showGridLines: false }] });
    st.addImage(wb.addImage({ base64: await svgPng(chartSvg()), extension: 'png' }), { tl: { col: 0, row: 0 }, ext: { width: 1122, height: 793 } });
    st.pageSetup.printArea = 'A1:R39';
    return wb;
  }
  async function excel() {
    const b = $('pdXlsx'); b.disabled = true;
    try {
      await loadExcel();
      const buf = await (await buildWorkbook()).xlsx.writeBuffer();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      a.download = fileName() + '.xlsx'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { showToast('Ekspor Excel gagal: ' + e.message); }
    b.disabled = false;
  }
})();
