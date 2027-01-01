/* Menu Action Log (QP 209-05). Dimuat setelah app.js, common.js, dan projectdocs.js.
   Data tersimpan di sheet PROJECT_DOCS, jenis 'actionlog', satu baris per Revision. */
(function () {
  const REF = {"stage": ["Persiapan", "Harian", "PPR", "Setelah Proyek"], "status": ["OPEN", "IN PROGRESS", "PENDING", "DONE"], "ctrl": ["Belum Masuk", "Controlled in Activity Plan", "Escalated", "N/A"], "impact": ["TAT", "WORK LOAD", "MANHOUR", "SLOTS", "MATERIALS", "TOOLS & EQUIPMENT", "MANPOWER"], "cause": {"CUSTOMER": ["AC Document Delay or Not Current", "ADDITIONAL JOBS NOT CLEAR", "Contract Issues", "Material Supply Delay / Shortage", "Schedule Change", "SOA Approval Sign Delay", "Work Scope / Work Package Delay or Incomplete"], "ENGINEERING": ["MDR late review / issue RO", "Waiting M'facturer Input / Feedback"], "EQUIPMENT & TOOLS": ["Expired / Unserviceable", "Hangar Facility Problem", "Required Items Not Stocked", "Required Items delay when required"], "FINANCE": ["Insufficient Credit Limit"], "INVENTORY": ["Material Not Stocked", "Material Shortage (In Stock)"], "LOGISTICS": ["Custom Clearance Delay", "Material Delivered with variance in QUALITY", "Material Delivered with variance in QUANTITY", "Material NOT DELIVERED When Required"], "MANPOWER": ["Shortage Qty of MPWR", "Lack of Required Qualification", "Lack of Required Skills / Experience", "Not Well Planned / Deployed"], "PLANNING": ["Daily Menu Delay / Incomplete", "Job Card Not Clear / Not Valid / Incomplete", "Planning Check Not Accurate"], "PROCUREMENT": ["Component / Engine Delay in Workshop", "Items Not Yet Ordered", "Items Ordered, Not Delivered On Time", "Items Received but with variance in QUALITY", "Items Received but with variance in QUANTITY", "Items Received but with variance of Type/PN/SN", "Material can Not Search in the Market", "Material Shortage (Items Robbed)"], "PRODUCTION": ["Daily Menu Not Done / Completed as Planned", "Late Findings", "Work Quality Variance / Issues", "Item Priority"], "WORKSHOP": ["No Capability", "Overload", "Waiting BDP"], "AUTHORITIES / MANAGEMENT": ["Bureaucracy at Authority Side", "Slot / Hangar Allocation"]}};
  const TYPE = 'actionlog';
  const $ = id => document.getElementById(id);
  const h = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const clone = o => JSON.parse(JSON.stringify(o));

  const ST = { 'OPEN': ['pill-late', '#c0392b'], 'IN PROGRESS': ['pill-prog', '#2d6da8'], 'PENDING': ['pill-pend', '#d08b1a'], 'DONE': ['pill-closed', '#3c8d5a'] };
  const QP = [
    ['1. Persiapan', 'par. 3.1.9 & 3.2.2.2', 'Project Owner membuat Action Log sebelum proyek mulai', 'Project Owner'],
    ['2. Harian', 'par. 3.1.12', 'Highlight dari daily report dipindahkan ke action log, lalu dikontrol di activity plan', 'Project Owner / Leader'],
    ['3. PPR', 'par. 3.1.21', 'PICA disusun berdasarkan action log', 'Project Owner'],
    ['4. Setelah proyek', 'par. 3.2.14', 'Daftar masalah dan tindakan korektif diserahkan ke Planner untuk PPR', 'Project Owner ke Planner']];
  const CHECKS = [
    ['Seluruh highlight Daily Report, MRM, Query & CSP telah dicatat di Action Log', 'Project Owner / Leader'],
    ['Seluruh item terbuka telah ditindaklanjuti atau memiliki status akhir yang jelas', 'Project Owner'],
    ['Root Cause Category & Detail standar GMF telah terisi lengkap', 'Project Leader'],
    ['Corrective action & preventive action (lesson learned) telah dirumuskan', 'Project Owner'],
    ['Rekapitulasi PICA & grafik analisis telah diverifikasi untuk bahan PPR', 'Project Owner'],
    ['Daftar masalah & tindakan korektif diserahkan resmi ke Planner untuk rapat PPR', 'Project Owner ke Planner']];
  const EXTRA_ROLES = [['msm1', 'MSM Shift 1'], ['msm2', 'MSM Shift 2'], ['doc', 'Doc. Controller'], ['mat', 'Mat. Controller'], ['planner', 'Planner (penerima PPR)']];
  const LINKS = ['Folder proyek', 'Initialization System / Internal Daily Report', 'Master Tracking', 'Tracking Report', 'MRM', 'CSP', 'Query', 'QP-209-05 (PDF)'];
  const SIGN = ['Diserahkan oleh (Project Owner)', 'Didampingi oleh (Project Leader)', 'Diterima oleh (Planner PIC PPR)'];
  /* [kunci, judul, lebar layar, lebar Excel] urutan 21 kolom sama dengan formulir Excel */
  const COLS = [['id', 'ID', 70, 9], ['stage', 'Stage QP 209-05', 96, 14], ['day', 'Day #', 52, 7], ['date', 'Date Raised', 86, 12], ['source', 'Source', 170, 22], ['ref', 'Ref (W/O / P/N)', 160, 22],
    ['problem', 'Problem / Highlight', 300, 48], ['cat', 'Root Cause Category', 130, 18], ['detail', 'Root Cause Detail', 190, 28], ['pic', 'PIC / Unit', 150, 18], ['action', 'Corrective Action Plan', 300, 48],
    ['start', 'Start Date', 86, 12], ['due', 'Due Date', 86, 12], ['ctrl', 'Activity Plan Control', 140, 20], ['status', 'Status', 100, 13], ['done', 'Actual Done Date', 96, 13], ['aging', 'Aging / Delay (Days)', 76, 10],
    ['impact', 'Impact Status', 130, 18], ['remarks', 'Remarks / Bukti', 260, 40], ['ppr', 'PPR?', 56, 8], ['preventive', 'Preventive Action / Lesson Learned', 280, 44]];

  /* ---------- tanggal ---------- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => iso(new Date());
  const toDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const diff = (a, b) => toDate(a) && toDate(b) ? Math.round((toDate(a) - toDate(b)) / 864e5) : null;
  const dmy = s => { const d = toDate(s); return d ? d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : ''; };
  const anyDate = v => { if (!v) return ''; if (/^\d{4}-\d{2}-\d{2}/.test(v)) return String(v).slice(0, 10); try { return formatDateForInput(v) || ''; } catch (e) { return ''; } };

  /* ---------- data ---------- */
  const S = { loaded: false, at: 0, user: '', docs: [], emp: [], key: '', tab: 'list', filter: 'ALL', query: '', find: '', edit: null, info: null, hand: null, dirty: false };
  let pending = null;
  const call = (fn, ...args) => new Promise((ok, no) => google.script.run.withSuccessHandler(r => r && r.status ? ok(r) : no(new Error((r && r.msg) || 'Permintaan gagal.'))).withFailureHandler(no)[fn](...args));
  function fetchData() {
    if (pending) return pending;
    const user = currentEmpid;
    pending = call('pdGetAll').then(r => { pending = null; Object.assign(S, { docs: r.docs, emp: r.employees || [], loaded: true, at: Date.now(), user }); }, e => { pending = null; throw e; });
    return pending;
  }
  const ready = () => S.loaded && S.user === currentEmpid;
  function projects() {
    return globalData.map(x => x.fullRow).filter(r => r[COL.REV]).map(r => ({
      key: String(r[COL.REV]).trim(), hangar: String(r[COL.HANGAR] || ''), reg: r[COL.AC_REG] || '', acType: r[COL.AC_TYPE] || '', cust: r[COL.CUST] || '',
      maint: String(r[COL.MAINT_TYPE] || '').trim(), owner: r[COL.OWNER] || '', start: anyDate(r[COL.START_DATE]), finish: anyDate(r[COL.REV_RTS] || r[COL.PLAN_RTS]),
      tat: r[COL.TAT] || '', jc: r[COL.TOTAL_JC] || '', phase: r[COL.PHASE] || '', row: r }));
  }
  const proj = () => projects().find(p => p.key === S.key);
  const docOf = (type, key) => S.docs.find(d => d.type === type && d.key === key);
  const blank = () => ({ seq: 0, items: [], info: { roles: {}, links: {} }, qp: [{}, {}, {}, {}], hand: { checks: [], dates: [] } });
  function dataOf(key) {
    const d = docOf(TYPE, key), base = blank();
    if (!d) return base;
    const x = Object.assign(base, clone(d.data));
    x.info = Object.assign({ roles: {}, links: {} }, x.info); x.hand = Object.assign({ checks: [], dates: [] }, x.hand);
    return x;
  }
  const dayNo = (it, p) => { const n = diff(it.date, p.start); return n == null ? '' : n + 1; };
  const aging = it => !it.due ? null : it.done ? diff(it.done, it.due) : it.status === 'DONE' ? 0 : diff(today(), it.due);
  const late = it => it.status !== 'DONE' && aging(it) > 0;
  function value(it, k, p) {
    if (k === 'day') return dayNo(it, p);
    if (k === 'aging') { const a = aging(it); return a == null ? '' : a; }
    if (k === 'date' || k === 'start' || k === 'due' || k === 'done') return dmy(it[k]);
    return it[k] || '';
  }
  const canEdit = p => !isViewOnly && (isSuperAdmin || isEditAll || norm(p.hangar) === norm(currentHangar));
  function stats(items) {
    const n = s => items.filter(i => i.status === s).length;
    return { total: items.length, open: n('OPEN'), prog: n('IN PROGRESS'), pend: n('PENDING'), done: n('DONE'), late: items.filter(late).length,
      ctrl: items.filter(i => String(i.ctrl).startsWith('Controlled')).length, ppr: items.filter(i => i.ppr === 'Yes').length };
  }
  const count = (items, keys, field) => keys.map(k => [k, items.filter(i => i[field] === k).length]);
  function charter(p) { const d = docOf('charter', p.key); return d ? d.data : null; }
  /* tim: Project Charter yang tersimpan, ditambah peran yang hanya ada di Action Log */
  function team(p, data) {
    const c = charter(p), roles = (c && c.roles) || {}, out = [];
    const from = (role, label, fallback) => {
      const list = (roles[role] || []).filter(m => m.name);
      out.push({ role: label, name: list.map(m => m.name).join(', ') || fallback || '', email: list.map(m => m.email).filter(Boolean).join(', '), phone: list.map(m => m.contact).filter(Boolean).join(', '), auto: true });
    };
    from('Project Owner', 'Project Owner', p.owner); from('Project Leader', 'Project Leader'); from('Customer Authorized Representative (CAR)', 'Customer Authorized Representative');
    EXTRA_ROLES.forEach(([k, label]) => { const m = data.info.roles[k] || {}; out.push({ key: k, role: label, name: m.name || '', email: m.email || '', phone: m.phone || '' }); });
    return out;
  }
  const who = (p, data, role) => (team(p, data).find(m => m.role === role) || {}).name || '';
  function facts(p, data) {
    const c = charter(p), i = data.info, day = p.start ? diff(today(), p.start) + 1 : '';
    return [['Customer', p.cust, 'Daily Report'], ['A/C Registration', p.reg, 'Daily Report'], ['A/C Type', p.acType, 'Daily Report'], ['Maintenance Type', p.maint, 'Daily Report'],
      ['Revision', p.key, 'Daily Report'], ['Hangar', p.hangar, 'Daily Report'], ['Start Date', dmy(p.start), 'Daily Report'], ['Plan / Revised RTS', dmy(p.finish), 'Daily Report'],
      ['TAT', p.tat ? p.tat + ' hari' : '', 'Daily Report'], ['Hari proyek (Day ke-)', day === '' ? '' : day > 0 ? day : 'Belum mulai', 'Otomatis'], ['Total Job Card', p.jc, 'Daily Report'],
      ['WO Number', (window.tbWo && tbWo.get(p.key)) || (c && c.wo) || '', 'Daily Report'], ['General Phase', p.phase, 'Daily Report'], ['Total Manhours', (c && c.mhrs) || '', 'Project Charter'],
      ['MSN / FSN', i.msn || '', '', 'msn'], ['Working Team', i.team || '', '', 'team']];
  }

  /* ---------- simpan: selalu diterapkan pada versi terbaru di server ---------- */
  async function commit(p, mutate, retry) {
    const doc = docOf(TYPE, p.key), data = dataOf(p.key);
    mutate(data);
    try {
      const r = await call('pdSave', TYPE, p.key, p.reg, p.maint, data, doc ? doc.updatedAt : '', []);
      const rec = { type: TYPE, key: p.key, reg: p.reg, maint: p.maint, updatedAt: r.updatedAt, updatedBy: r.updatedBy, data };
      const i = S.docs.findIndex(d => d.type === TYPE && d.key === p.key);
      if (i < 0) S.docs.push(rec); else S.docs[i] = rec;
    } catch (e) {
      if (retry !== false && /Pengguna lain/i.test(e.message)) { await fetchData(); return commit(p, mutate, false); }
      if (/tidak valid/i.test(e.message)) throw new Error('Server belum mengenali Action Log. Hubungi admin untuk deploy versi terbaru.');
      throw e;
    }
  }

  /* ---------- grafik SVG, dipakai di layar, PDF, dan Excel ---------- */
  function bars(rows, color, width) {
    const W = width || 520, L = 200, H = 24, total = rows.reduce((a, r) => a + r[1], 0), max = Math.max(1, ...rows.map(r => r[1])), span = W - L - 90;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${rows.length * H + 6}" width="${W}" height="${rows.length * H + 6}" style="max-width:100%;height:auto" font-family="Arial,sans-serif" font-size="12">` +
      rows.map(([k, n], i) => `<text x="${L - 8}" y="${i * H + 18}" text-anchor="end" fill="#33435c">${h(k)}</text><rect x="${L}" y="${i * H + 8}" width="${span}" height="12" rx="3" fill="#eef1f6"/>` +
        (n ? `<rect x="${L}" y="${i * H + 8}" width="${Math.max(4, n / max * span)}" height="12" rx="3" fill="${color}"/>` : '') +
        `<text x="${W - 4}" y="${i * H + 18}" text-anchor="end" fill="#14233b" font-weight="bold">${n}<tspan fill="#7a889d" font-weight="normal">  ${total ? Math.round(n / total * 100) : 0}%</tspan></text>`).join('') + '</svg>';
  }
  function donut(rows) {
    const total = rows.reduce((a, r) => a + r[1], 0), R = 62, C = 2 * Math.PI * R;
    let off = 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 170" width="360" height="170" style="max-width:100%;height:auto" font-family="Arial,sans-serif" font-size="12"><circle cx="85" cy="85" r="${R}" fill="none" stroke="#eef1f6" stroke-width="26"/>` +
      rows.map(([k, n]) => { if (!n) return ''; const len = n / total * C, s = `<circle cx="85" cy="85" r="${R}" fill="none" stroke="${ST[k][1]}" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 85 85)"/>`; off += len; return s; }).join('') +
      `<text x="85" y="84" text-anchor="middle" font-size="26" font-weight="bold" fill="#14233b">${total}</text><text x="85" y="102" text-anchor="middle" fill="#7a889d">item</text>` +
      rows.map(([k, n], i) => `<rect x="190" y="${38 + i * 26}" width="12" height="12" rx="2" fill="${ST[k][1]}"/><text x="210" y="${49 + i * 26}" fill="#33435c">${k}</text><text x="352" y="${49 + i * 26}" text-anchor="end" font-weight="bold" fill="#14233b">${n}</text>`).join('') + '</svg>';
  }
  const charts = items => ({
    cause: bars(count(items, Object.keys(REF.cause), 'cat'), '#14335c', 560),
    status: donut(count(items, REF.status, 'status')),
    impact: bars(count(items, REF.impact, 'impact'), '#c9441f', 440)
  });

  /* ---------- tampilan ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
  #viewActionlog .section-card{margin-bottom:16px}
  #viewActionlog .section-card table{min-width:0;width:100%}
  .al-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.al-actions .btn-small{margin:0;min-height:38px}
  .al-tabs{display:flex;flex-wrap:wrap;gap:22px;border-bottom:1px solid var(--line);margin:12px 0 0}
  .al-tabs button{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--muted);padding:10px 0;margin:0;font-weight:600;cursor:pointer}
  .al-tabs button.on{color:var(--navy);border-bottom-color:#e8542b}
  .al-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px}
  button.al-tile{display:block;text-align:left;background:#fff;color:var(--navy);border:2px solid var(--line);border-radius:12px;padding:10px 14px;margin:0;cursor:pointer}
  button.al-tile.on{border-color:var(--navy)}.al-tile span{display:block;font-size:11.5px;color:var(--muted)}.al-tile b{font-size:26px}
  .al-scroll{overflow:auto;max-height:68vh;border:1px solid var(--line);border-radius:10px}
  table.al-t{border-collapse:separate;border-spacing:0;width:max-content!important}
  .al-t th{position:sticky;top:0;z-index:2;background:#f4f7fb;text-align:left;font-size:10.5px;text-transform:uppercase;color:var(--muted);padding:9px 10px;border-bottom:1px solid var(--line)}
  .al-t td{padding:8px 10px;font-size:12px;border-bottom:1px solid var(--line);vertical-align:top;background:#fff}
  .al-t th:first-child,.al-t td:first-child{position:sticky;left:0;z-index:1;font-weight:700}.al-t th:first-child{z-index:3}
  .al-t tr[data-item]{cursor:pointer}.al-t tr[data-item]:hover td{background:#f6f9ff}
  .al-clip{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}
  .al-late{color:#b91c1c;font-weight:700}
  .al-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
  .al-f{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted);min-width:0;margin:0}
  .al-f.al-wide{grid-column:1/-1}
  .al-f input,.al-f select,.al-f textarea,.al-in{width:100%;min-width:0;margin:0;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line-2);border-radius:8px;background:#fff;font:inherit;font-size:13px;color:#14233b}
  .al-f textarea{resize:vertical;min-height:74px}
  .al-v{min-height:36px;box-sizing:border-box;padding:8px 10px;border-radius:8px;background:#eef6f0;color:#14233b;font-size:13px;overflow-wrap:anywhere}
  .al-tag{display:inline-block;font-size:10px;font-weight:700;border-radius:99px;padding:0 7px;margin-left:6px;background:#e7f5ec;color:#166534}
  .al-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:16px}
  .al-charts svg{display:block;width:100%;height:auto;max-width:680px!important;margin:10px auto 0}
  .al-charts .section-card{margin:0!important;overflow:auto}.al-charts .al-full{grid-column:1/-1}
  .al-bar{position:sticky;bottom:0;z-index:20;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;padding:10px 14px;background:#fff;border:1px solid var(--line);border-radius:12px}
  .al-bar .btn-small{margin:0;min-height:40px}.al-bar .al-state{margin-right:auto;align-self:center;font-size:12px;color:#b45309;font-weight:600}
  .al-pick{max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:10px;margin-top:10px}
  .al-pick button{display:block;width:100%;text-align:left;background:#fff;color:#14233b;border:0;border-bottom:1px solid var(--line);border-radius:0;margin:0;padding:9px 12px;font-weight:400;cursor:pointer}
  .al-pick button:hover{background:#f4f7fb}.al-pick small{display:block;color:var(--muted)}
  @media (max-width:760px){.al-actions .btn-small{flex:1 1 auto;justify-content:center}}
  </style>`);

  const btn = (attr, label, cls) => `<button type="button" class="btn-small ${cls || 'btn-secondary'}" ${attr}>${label}</button>`;
  const card = (title, body, hint) => `<div class="section-card"><div class="section-toolbar"><div><h3 class="section-title">${title}</h3>${hint ? `<span class="section-hint">${hint}</span>` : ''}</div></div>${body}</div>`;
  const view = () => $('viewActionlog');
  const loading = t => `<div class="pd-loading" role="status"><span class="pd-spin"></span>${t}</div>`;

  function list() {
    S.key = ''; S.edit = null; S.dirty = false;
    view().innerHTML = card('Action Log', `<div class="adm-filters"><input type="text" class="adm-search" id="alSearch" placeholder="Cari registrasi, customer, atau revision..." value="${h(S.query)}"></div>
      <div class="table-container"><table class="adm-table pd-t pd-list-t"><thead><tr><th>Revision</th><th>A/C</th><th>Customer</th><th>Hangar</th><th>Maintenance</th><th>Status</th><th></th></tr></thead><tbody id="alRows"></tbody></table></div>`,
      'Daftar proyek aktif dari Daily Report. Proyek belum ada? Tambahkan dulu di Daily Report.');
    let failed = '';
    const draw = () => {
      const box = $('alRows'); if (!box || S.key) return;
      const ok = ready(), q = norm(S.query);
      box.innerHTML = projects().filter(p => norm([p.key, p.reg, p.cust, p.maint, p.acType].join('')).includes(q)).map(p => {
        const d = ok && docOf(TYPE, p.key), x = d && stats(d.data.items || []);
        const status = failed ? '<span class="pill pill-late">Gagal dimuat</span>' : !ok ? '<span class="pill pill-open">Memuat...</span>' : d ? `<span class="pill ${x.late ? 'pill-late' : 'pill-closed'}">${x.total} item · ${x.late} overdue</span>` : '<span class="pill pill-pend">Belum dibuat</span>';
        const exp = d ? `<button type="button" class="btn-row" data-exp="pdf" data-key="${h(p.key)}">PDF</button> <button type="button" class="btn-row" data-exp="xlsx" data-key="${h(p.key)}">Excel</button> ` : '';
        return `<tr><td data-l="Revision"><b>${h(p.key)}</b></td><td data-l="A/C"><b>${h(p.reg)}</b> ${h(p.acType)}</td><td data-l="Customer">${h(p.cust)}</td><td data-l="Hangar">${h(p.hangar)}</td><td data-l="Maintenance">${h(p.maint)}</td><td data-l="Status">${status}</td>
          <td class="pd-act">${exp}<button type="button" class="btn-row ${ok && !d && canEdit(p) ? 'btn-row-primary' : ''}" data-open="${h(p.key)}">${ok && !d && canEdit(p) ? 'Buat' : 'Buka'}</button></td></tr>`;
      }).join('') || '<tr><td colspan="7" class="table-empty">Tidak ada proyek aktif.</td></tr>';
      box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => open(b.dataset.open));
      box.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportDoc(b.dataset.exp, b.dataset.key));
    };
    $('alSearch').oninput = e => { S.query = e.target.value; draw(); };
    draw();
    fetchData().then(draw).catch(e => { failed = e.message; draw(); showToast('Gagal memuat Action Log: ' + e.message); });
  }

  async function open(key) {
    S.key = key; S.tab = 'list'; S.filter = 'ALL'; S.find = ''; S.edit = null; S.dirty = false;
    const p = proj();
    view().innerHTML = card(`Action Log : ${h(p.reg)}`, loading('Memuat data proyek...'));
    try { await fetchData(); }
    catch (e) {
      if (S.key !== key) return;
      view().innerHTML = card(`Action Log : ${h(p.reg)}`, `<div class="pd-loading">Gagal memuat data: ${h(e.message)} ${btn('data-retry', 'Coba lagi', 'btn-primary')} ${btn('data-back', 'Kembali')}</div>`);
      view().querySelector('[data-retry]').onclick = () => open(key); view().querySelector('[data-back]').onclick = list;
      return;
    }
    if (S.key !== key) return;
    if (!docOf(TYPE, key)) S.tab = 'info';
    render();
  }

  /* pindah tab atau kembali saat ada isian yang belum disimpan */
  async function leave(go) {
    if (S.dirty && window.tbConfirm && !await tbConfirm({ title: 'Tinggalkan halaman isian ini?', text: 'Perubahan yang belum Anda simpan akan hilang.', yes: 'Tetap di Halaman', no: 'Tinggalkan Halaman', yesValue: false })) return;
    S.dirty = false; S.edit = null; go();
  }
  function shell(body) {
    const p = proj(), exists = docOf(TYPE, p.key);
    view().innerHTML = `<div class="section-card"><div class="section-toolbar"><div><h2 class="section-title">Action Log : ${h(p.reg)}</h2>
        <span class="section-hint">${h(p.cust)} | ${h(p.maint)} | Revision ${h(p.key)}${exists ? ` | Diubah ${h(exists.updatedBy)}, ${h(exists.updatedAt)}` : ' | Belum dibuat'}</span></div></div>
      <div class="al-actions">${btn('data-back', 'Kembali')}${btn('data-exp="pdf"', 'Ekspor PDF')}${btn('data-exp="xlsx"', 'Ekspor Excel')}${canEdit(p) ? btn('data-add', '+ Tambah item', 'btn-primary') : ''}</div>
      <div class="al-tabs" role="tablist">${[['info', 'Info Proyek'], ['list', 'Daftar'], ['pica', 'Dashboard PICA'], ['hand', 'Handover PPR & Checklist']].map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>${body}`;
    const v = view();
    v.querySelector('[data-back]').onclick = () => leave(list);
    v.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportDoc(b.dataset.exp, p.key));
    const add = v.querySelector('[data-add]'); if (add) add.onclick = () => leave(() => editItem(null));
    v.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => leave(() => { S.tab = b.dataset.tab; render(); }));
  }
  function render() {
    if (S.edit) return form();
    ({ info: infoTab, list: listTab, pica: picaTab, hand: handTab })[S.tab]();
  }

  /* ---------- tab Daftar ---------- */
  function filtered(items) {
    const q = S.find.toLowerCase();
    return items.filter(i => (S.filter === 'ALL' || (S.filter === 'LATE' ? late(i) : S.filter === 'CTRL' ? String(i.ctrl).startsWith('Controlled') : S.filter === 'PPR' ? i.ppr === 'Yes' : i.status === S.filter))
      && (!q || Object.values(i).join(' ').toLowerCase().includes(q)));
  }
  const cellHtml = (it, k, p) => {
    const v = value(it, k, p);
    if (k === 'status') return `<span class="pill ${(ST[v] || ['pill-open'])[0]}">${h(v)}</span>`;
    if (k === 'aging') return v === '' ? '' : `<span class="${late(it) ? 'al-late' : ''}">${v > 0 ? '+' : ''}${v}</span>`;
    return `<div class="al-clip">${h(v)}</div>`;
  };
  function listTab() {
    const p = proj(), data = dataOf(p.key), x = stats(data.items);
    const tiles = [['ALL', 'Total', x.total], ['OPEN', 'Open', x.open], ['IN PROGRESS', 'In progress', x.prog], ['PENDING', 'Pending', x.pend], ['DONE', 'Done', x.done], ['LATE', 'Overdue', x.late], ['CTRL', 'Terkontrol di Activity Plan', x.ctrl], ['PPR', 'Masuk PPR', x.ppr]];
    shell(`<div class="al-tiles">${tiles.map(([k, t, n]) => `<button type="button" class="al-tile ${S.filter === k ? 'on' : ''}" data-filter="${k}"><span>${t}</span><b>${n}</b></button>`).join('')}</div>
      <div class="section-card"><div class="adm-filters"><input type="text" class="adm-search" id="alFind" placeholder="Cari masalah, PIC, W/O, P/N..." value="${h(S.find)}"></div><div id="alTable"></div></div>`);
    const draw = () => {
      const rows = filtered(data.items);
      $('alTable').innerHTML = rows.length ? `<div class="al-scroll"><table class="al-t"><thead><tr>${COLS.map(c => `<th style="min-width:${c[2]}px">${h(c[1])}</th>`).join('')}</tr></thead><tbody>${rows.map(it => `<tr data-item="${h(it.id)}" tabindex="0">${COLS.map(c => `<td style="max-width:${c[2] + 20}px">${cellHtml(it, c[0], p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="section-hint">${rows.length} dari ${data.items.length} item. Klik baris untuk ${canEdit(p) ? 'mengubah' : 'melihat'}. Geser ke samping untuk melihat semua kolom.</div>`
        : `<div class="table-empty">${data.items.length ? 'Tidak ada item yang cocok.' : 'Belum ada item. ' + (canEdit(p) ? 'Tekan "+ Tambah item" untuk mencatat masalah pertama.' : '')}</div>`;
      view().querySelectorAll('[data-item]').forEach(r => { r.onclick = () => editItem(r.dataset.item); r.onkeydown = e => { if (e.key === 'Enter') r.onclick(); }; });
    };
    view().querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { S.filter = b.dataset.filter; listTab(); });
    $('alFind').oninput = e => { S.find = e.target.value; draw(); };
    draw();
  }

  /* ---------- form item ---------- */
  function editItem(id) {
    const p = proj(), data = dataOf(p.key), old = data.items.find(i => i.id === id);
    S.edit = old ? clone(old) : { id: '', stage: 'Harian', date: today(), source: '', ref: '', problem: '', cat: '', detail: '', pic: '', action: '', start: '', due: '', ctrl: 'Belum Masuk', status: 'OPEN', done: '', impact: '', remarks: '', ppr: 'Yes', preventive: '' };
    S.dirty = false; S.tab = 'list';
    form();
    window.scrollTo(0, 0);
  }
  function form() {
    const p = proj(), it = S.edit, ro = !canEdit(p), data = dataOf(p.key), dis = ro ? 'disabled' : '';
    const f = (label, html, wide, auto) => `<label class="al-f ${wide ? 'al-wide' : ''}"><span>${label}${auto ? '<span class="al-tag">Otomatis</span>' : ''}</span>${html}</label>`;
    const inp = (k, type, extra) => `<input type="${type || 'text'}" data-k="${k}" value="${h(it[k])}" ${dis} ${extra || ''}>`;
    const area = (k, ph) => `<textarea data-k="${k}" placeholder="${ph}" ${dis}>${h(it[k])}</textarea>`;
    const sel = (k, opts, first) => `<select data-k="${k}" ${dis}>${first === undefined ? '' : `<option value="">${first}</option>`}${opts.concat(it[k] && !opts.includes(it[k]) ? [it[k]] : []).map(o => `<option ${it[k] === o ? 'selected' : ''}>${h(o)}</option>`).join('')}</select>`;
    const names = [...new Set(team(p, data).map(m => m.name).filter(Boolean))];
    const a = aging(it);
    shell(`${ro ? '' : card('Ambil dari data e-monitoring (opsional)', `<div class="al-actions">${btn('data-pick="hl"', 'Dari highlight Daily Report')}${btn('data-pick="mdr"', 'Dari MDR')}${btn('data-pick="jc"', 'Dari Job Card')}${btn('data-pick="mrm"', 'Dari MRM (material)')}</div>`, 'Mengisi Source, Ref, dan Problem sesuai proyek ini.')}
      ${card(it.id ? `Item ${h(it.id)}` : 'Item baru', `<div class="al-grid">${f('ID', `<div class="al-v">${h(it.id) || 'Dibuat saat disimpan'}</div>`, false, true)}${f('Stage QP 209-05', sel('stage', REF.stage))}${f('Date Raised', inp('date', 'date'))}${f('Day #', `<div class="al-v" id="alDay">${h(dayNo(it, p))}</div>`, false, true)}
        ${f('Source', inp('source', 'text', 'list="alSources" placeholder="Daily Report, MRM, Query, CSP..."'))}${f('Ref (W/O / P/N)', inp('ref'))}${f('Problem / Highlight *', area('problem', 'Uraian masalah'), true)}</div>`)}
      ${card('Root cause & tindakan', `<div class="al-grid">${f('Root Cause Category', sel('cat', Object.keys(REF.cause), 'Pilih'))}${f('Root Cause Detail', sel('detail', REF.cause[it.cat] || [], it.cat ? 'Pilih' : 'Pilih category dulu'))}${f('PIC / Unit', inp('pic', 'text', 'list="alTeam" placeholder="Nama atau unit"'))}
        ${f('Corrective Action Plan', area('action', 'Rencana tindakan korektif'), true)}${f('Start Date', inp('start', 'date'))}${f('Due Date', inp('due', 'date'))}</div>`)}
      ${card('Kontrol & hasil', `<div class="al-grid">${f('Activity Plan Control', sel('ctrl', REF.ctrl))}${f('Status', sel('status', REF.status))}${f('Actual Done Date', inp('done', 'date'))}${f('Aging / Delay (hari)', `<div class="al-v" id="alAging">${a == null ? '' : a}</div>`, false, true)}
        ${f('Impact Status', sel('impact', REF.impact, 'Pilih'))}${f('Include in PPR?', sel('ppr', ['Yes', 'No']))}${f('Remarks / Bukti', area('remarks', 'Catatan update atau tautan bukti'), true)}${f('Preventive Action / Lesson Learned', area('preventive', 'Pencegahan untuk proyek berikutnya'), true)}</div>`)}
      <datalist id="alSources">${['Daily Report', 'MRM', 'MDR', 'Job Card', 'Query', 'CSP', 'Induction Meeting', 'Laporan Lapangan'].map(o => `<option>${o}</option>`).join('')}</datalist>
      <datalist id="alTeam">${names.map(n => `<option>${h(n)}</option>`).join('')}</datalist>
      <div class="al-bar">${it.id && !ro ? btn('data-del', 'Hapus item', 'btn-ghost') : ''}<span class="al-state" id="alState"></span>${btn('data-cancel', ro ? 'Tutup' : 'Batal')}${ro ? '' : btn('data-save', 'Simpan', 'btn-primary')}</div>`);
    const v = view(), touch = () => { S.dirty = true; $('alState').textContent = 'Ada perubahan yang belum disimpan'; };
    v.querySelectorAll('[data-k]').forEach(el => el.oninput = el.onchange = () => {
      const k = el.dataset.k; if (it[k] === el.value) return;
      it[k] = el.value; touch();
      if (k === 'cat') { it.detail = ''; form(); $('alState').textContent = 'Ada perubahan yang belum disimpan'; return; }
      if (k === 'status') { const d = v.querySelector('[data-k="done"]'); if (it.status === 'DONE' && !it.done) it.done = d.value = today(); if (it.status !== 'DONE') it.done = d.value = ''; }
      $('alDay').textContent = dayNo(it, p); const g = aging(it); $('alAging').textContent = g == null ? '' : g;
    });
    v.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => picker(b.dataset.pick));
    v.querySelector('[data-cancel]').onclick = () => leave(render);
    const save = v.querySelector('[data-save]');
    if (save) save.onclick = async () => {
      if (!it.problem.trim()) { showToast('Problem / Highlight wajib diisi.'); return; }
      if (!it.date) { showToast('Date Raised wajib diisi.'); return; }
      save.disabled = true; save.textContent = 'Menyimpan...';
      try {
        const before = it.u || 0;
        await commit(p, d => {
          const rec = Object.assign(clone(it), { u: Date.now() });
          if (!rec.id) { d.seq = Math.max(d.seq || 0, ...d.items.map(x => +x.id.slice(3) || 0)) + 1; rec.id = 'AL-' + String(d.seq).padStart(3, '0'); d.items.push(rec); return; }
          const i = d.items.findIndex(x => x.id === rec.id);
          if (i < 0 || (d.items[i].u || 0) !== before) throw new Error('Item ini sudah diubah atau dihapus pengguna lain. Batalkan lalu buka lagi.');
          d.items[i] = rec;
        });
        showToast('Item Action Log tersimpan.'); S.dirty = false; S.edit = null; render();
      } catch (e) { showToast('Gagal menyimpan: ' + e.message); save.disabled = false; save.textContent = 'Simpan'; }
    };
    const del = v.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      if (!await tbConfirm({ title: `Hapus ${it.id}?`, text: 'Item ini akan dihapus dari Action Log dan tidak bisa dikembalikan.', yes: 'Batal', no: 'Hapus item', yesValue: false })) return;
      del.disabled = true;
      try { await commit(p, d => { d.seq = Math.max(d.seq || 0, +it.id.slice(3) || 0); d.items = d.items.filter(x => x.id !== it.id); }); showToast('Item dihapus.'); S.dirty = false; S.edit = null; render(); }
      catch (e) { showToast('Gagal menghapus: ' + e.message); del.disabled = false; }
    };
  }

  /* ---------- ambil dari data e-monitoring ---------- */
  function rowsFromTable(table) {
    const head = (table && table[0]) || [];
    return ((table && table.slice(1)) || []).map(r => { const o = {}; head.forEach((k, i) => o[String(k).trim()] = r[i] == null ? '' : String(r[i])); return o; });
  }
  async function picker(kind) {
    const p = proj(), it = S.edit;
    const box = document.createElement('div');
    box.className = 'modal-overlay'; box.style.display = 'flex';
    const title = { hl: 'Highlight Daily Report', mdr: 'MDR', jc: 'Job Card', mrm: 'Material MRM' }[kind];
    box.innerHTML = `<div class="modal-box modal-box-lg pd-modal"><h3>Ambil dari ${title}</h3><input type="text" class="adm-search" style="width:100%" placeholder="Cari..." data-q><div class="al-pick" data-list>${loading('Memuat...')}</div><div class="pd-foot">${btn('data-close', 'Tutup')}</div></div>`;
    document.body.appendChild(box);
    const close = () => box.remove();
    box.querySelector('[data-close]').onclick = close;
    box.onclick = e => { if (e.target === box) close(); };
    let items = [];
    try {
      if (kind === 'hl') {
        formSchema.filter(c => c.type === 'highlight').forEach((c, n) => String(p.row[COL.PHASE + 1 + n] || '').split('\n').map(s => s.trim()).filter(Boolean)
          .forEach(t => items.push({ source: 'Daily Report (' + c.name.replace(' Highlight', '') + ')', ref: '', problem: t, sub: c.name })));
      } else if (kind === 'mrm') {
        const r = await call('getMaterialDetails', p.key, p.reg);
        items = rowsFromTable(r.data).map(o => ({ source: 'MRM', ref: [o['Order'], o['Part Number']].filter(Boolean).join(' / '), problem: [o['Material Description'], o['Define Material Status'] || o['Material Fulfillment Status']].filter(Boolean).join(' : '), sub: o['Define Material Status'] || o['Material Fulfillment Status'] }));
      } else {
        const r = await call('getTrackingDetails', p.key, p.reg);
        items = rowsFromTable(kind === 'mdr' ? r.mdr : r.jc).map(o => ({ source: kind === 'mdr' ? 'MDR' : 'Job Card', ref: o['Order No'], problem: o['Description'], sub: [o['Area'], o['Define Tracking Status'] || o['Raw Status']].filter(Boolean).join(' · ') }));
      }
    } catch (e) { box.querySelector('[data-list]').innerHTML = `<div class="table-empty">Gagal memuat: ${h(e.message)}</div>`; return; }
    const draw = () => {
      const q = box.querySelector('[data-q]').value.toLowerCase();
      const hit = items.map((x, i) => [x, i]).filter(([x]) => !q || [x.ref, x.problem, x.sub].join(' ').toLowerCase().includes(q));
      box.querySelector('[data-list]').innerHTML = hit.slice(0, 150).map(([x, i]) => `<button type="button" data-i="${i}">${h(x.problem || x.ref)}<small>${h([x.ref, x.sub].filter(Boolean).join(' · '))}</small></button>`).join('')
        + (hit.length > 150 ? `<div class="table-empty">Menampilkan 150 dari ${hit.length}. Persempit pencarian.</div>` : '') || '<div class="table-empty">Tidak ada data untuk proyek ini.</div>';
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const x = items[b.dataset.i];
        Object.assign(it, { source: x.source, ref: x.ref || it.ref, problem: x.problem });
        S.dirty = true; close(); form(); $('alState').textContent = 'Ada perubahan yang belum disimpan';
      });
    };
    box.querySelector('[data-q]').oninput = draw;
    draw();
  }

  /* ---------- tab Info Proyek dan Handover ---------- */
  function saveBar(p) { return canEdit(p) ? `<div class="al-bar"><span class="al-state" id="alState"></span>${btn('data-save', docOf(TYPE, p.key) ? 'Simpan' : 'Buat Action Log', 'btn-primary')}</div>` : ''; }
  function bindDraft(p, draft, apply) {
    const v = view();
    v.querySelectorAll('[data-set]').forEach(el => el.oninput = el.onchange = () => {
      const path = el.dataset.set.split('|'), last = path.pop();
      let o = draft; path.forEach(k => o = o[k] || (o[k] = {}));
      const val = el.type === 'checkbox' ? el.checked : el.value;
      if (o[last] === val) return;
      o[last] = val; S.dirty = true; $('alState').textContent = 'Ada perubahan yang belum disimpan';
    });
    const save = v.querySelector('[data-save]');
    if (save) save.onclick = async () => {
      save.disabled = true; save.textContent = 'Menyimpan...';
      const doc = docOf(TYPE, p.key), at = doc ? doc.updatedAt : '';
      try {
        await fetchData();
        const now = docOf(TYPE, p.key), same = JSON.stringify(apply(now ? dataOf(p.key) : blank())) === S.base;
        if ((now ? now.updatedAt : '') !== at && !same) throw new Error('Bagian ini sudah diubah pengguna lain. Muat ulang tab ini dulu.');
        await commit(p, d => { const src = clone(draft); apply(d, src); });
        showToast('Action Log tersimpan.'); S.dirty = false; render();
      } catch (e) { showToast('Gagal menyimpan: ' + e.message); save.disabled = false; save.textContent = 'Simpan'; }
    };
  }
  function infoTab() {
    const p = proj(), data = dataOf(p.key), dis = canEdit(p) ? '' : 'disabled';
    const pick = d => [d.info];
    S.base = JSON.stringify(pick(data));
    const input = (path, val, extra) => `<input type="text" class="al-in" data-set="${path}" value="${h(val)}" ${dis} ${extra || ''}>`;
    const c = charter(p);
    shell(`${card('Data pesawat & proyek', `<div class="al-grid">${facts(p, data).map(([label, val, src, key]) => `<div class="al-f"><span>${label}${src ? `<span class="al-tag">${src}</span>` : ''}</span>${src ? `<div class="al-v">${h(val)}</div>` : input('info|' + key, val, `aria-label="${label}"`)}</div>`).join('')}</div>`)}
      ${card('Tim proyek & stakeholder', `<div class="table-container"><table class="adm-table"><thead><tr><th>Peran</th><th>Nama</th><th>Email</th><th>Kontak</th></tr></thead><tbody>${team(p, data).map(m => m.auto ? `<tr><td>${m.role}<span class="al-tag">Charter</span></td><td><b>${h(m.name)}</b></td><td>${h(m.email)}</td><td>${h(m.phone)}</td></tr>`
        : `<tr><td>${m.role}</td><td>${input(`info|roles|${m.key}|name`, m.name, 'list="alEmp" aria-label="Nama ' + m.role + '"')}</td><td>${input(`info|roles|${m.key}|email`, m.email, 'aria-label="Email ' + m.role + '"')}</td><td>${input(`info|roles|${m.key}|phone`, m.phone, 'aria-label="Kontak ' + m.role + '"')}</td></tr>`).join('')}</tbody></table></div>
        <datalist id="alEmp">${S.emp.map(e => `<option value="${h(e.name)}">`).join('')}</datalist>`, c ? 'Baris berlabel Charter diambil dari Project Charter proyek ini.' : 'Project Charter proyek ini belum diisi. Isi di menu Project Charter agar tim terisi otomatis.')}
      ${card('Kontrol dokumen (QP 209-05)', `<div class="al-grid"><div class="al-f"><span>Referensi prosedur<span class="al-tag">Otomatis</span></span><div class="al-v">QP 209-05</div></div><div class="al-f"><span>Pemegang dokumen<span class="al-tag">Otomatis</span></span><div class="al-v">${h([who(p, data, 'Project Owner'), who(p, data, 'Project Leader')].filter(Boolean).join(', '))}</div></div><div class="al-f"><span>Catatan arsip / penyimpanan</span>${input('info|archive', data.info.archive, 'aria-label="Catatan arsip"')}</div></div>`)}
      ${card('Tautan referensi file proyek', `<div class="table-container"><table class="adm-table"><thead><tr><th>Dokumen / folder</th><th>Tautan</th></tr></thead><tbody>${LINKS.map((n, i) => { const u = data.info.links[i] || ''; return `<tr><td>${n}${/^https:\/\//.test(u) ? ` <a href="${h(u)}" target="_blank" rel="noopener">Buka</a>` : ''}</td><td>${input('info|links|' + i, u, `placeholder="Tempel tautan" aria-label="Tautan ${n}"`)}</td></tr>`; }).join('')}</tbody></table></div>`)}
      ${saveBar(p)}`);
    bindDraft(p, data, (d, src) => { if (src) d.info = src.info; return pick(d); });
  }
  function picaTab() {
    const p = proj(), data = dataOf(p.key), g = charts(data.items), rows = data.items.filter(i => i.ppr === 'Yes');
    const cols = ['id', 'stage', 'source', 'problem', 'cat', 'detail', 'action', 'pic', 'status', 'preventive'].map(k => COLS.find(c => c[0] === k));
    shell(`<div class="al-charts"><div class="section-card al-full"><h3 class="section-title">Root cause category</h3>${g.cause}</div><div class="section-card"><h3 class="section-title">Status action plan</h3>${g.status}</div><div class="section-card"><h3 class="section-title">Impact status</h3>${g.impact}</div></div>
      <div style="height:16px"></div>${card(`Rekapitulasi PICA (${rows.length} item masuk PPR)`, rows.length ? `<div class="al-scroll"><table class="al-t"><thead><tr>${cols.map(c => `<th style="min-width:${c[2]}px">${h(c[1])}</th>`).join('')}</tr></thead><tbody>${rows.map(it => `<tr>${cols.map(c => `<td style="max-width:${c[2] + 20}px">${cellHtml(it, c[0], p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="table-empty">Belum ada item yang masuk PPR.</div>')}`);
  }
  function handTab() {
    const p = proj(), data = dataOf(p.key), dis = canEdit(p) ? '' : 'disabled', rows = data.items.filter(i => i.ppr === 'Yes');
    const pick = d => [d.qp, d.hand];
    S.base = JSON.stringify(pick(data));
    while (data.qp.length < 4) data.qp.push({});
    const input = (path, val, type, label) => `<input type="${type}" class="al-in" data-set="${path}" value="${h(val)}" aria-label="${label}" ${dis}>`;
    const head = [['A/C Registration & Type', `${p.reg} (${p.acType})`], ['Customer / Owner', p.cust], ['WO No / Revision', [(window.tbWo && tbWo.get(p.key)) || '', p.key].filter(Boolean).join(' / ')], ['Maintenance Type', p.maint], ['Project Owner (penyerah)', who(p, data, 'Project Owner')], ['Planner (penerima)', who(p, data, 'Planner (penerima PPR)')], ['Total issue', data.items.length], ['Total masuk PPR', rows.length]];
    const cols = ['id', 'date', 'problem', 'cat', 'action', 'status', 'impact', 'preventive'].map(k => COLS.find(c => c[0] === k));
    const names = [who(p, data, 'Project Owner'), who(p, data, 'Project Leader'), who(p, data, 'Planner (penerima PPR)')];
    shell(`${card('Header serah terima', `<div class="al-grid">${head.map(([l, v]) => `<div class="al-f"><span>${l}<span class="al-tag">Otomatis</span></span><div class="al-v">${h(v)}</div></div>`).join('')}</div>`)}
      ${card('Daftar masalah & tindakan korektif yang diserahkan', rows.length ? `<div class="al-scroll" style="max-height:420px"><table class="al-t"><thead><tr>${cols.map(c => `<th style="min-width:${c[2]}px">${h(c[1])}</th>`).join('')}</tr></thead><tbody>${rows.map(it => `<tr>${cols.map(c => `<td style="max-width:${c[2] + 20}px">${cellHtml(it, c[0], p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="table-empty">Belum ada item yang masuk PPR.</div>')}
      ${card('Checklist kelengkapan serah terima (par. 3.2.14)', `<div class="table-container"><table class="adm-table"><thead><tr><th>Item kelengkapan</th><th>PIC</th><th>Sudah</th></tr></thead><tbody>${CHECKS.map(([t, pic], i) => `<tr><td>${i + 1}. ${h(t)}</td><td>${pic}</td><td><input type="checkbox" data-set="hand|checks|${i}" aria-label="Item ${i + 1}" ${data.hand.checks[i] ? 'checked' : ''} ${dis}></td></tr>`).join('')}</tbody></table></div>`)}
      ${card('Sign-off serah terima', `<div class="table-container"><table class="adm-table"><thead><tr><th>Peran</th><th>Nama</th><th>Tanggal serah terima</th></tr></thead><tbody>${SIGN.map((r, i) => `<tr><td>${r}</td><td><b>${h(names[i])}</b></td><td>${input('hand|dates|' + i, data.hand.dates[i], 'date', 'Tanggal ' + r)}</td></tr>`).join('')}</tbody></table></div>`, 'Tanda tangan dibubuhkan pada hasil cetak PDF.')}
      ${card('Checklist kepatuhan QP 209-05 (4 titik)', `<div class="table-container"><table class="adm-table"><thead><tr><th>Fase</th><th>Ketentuan</th><th>PIC</th><th>Status</th><th>Tanggal</th><th>Bukti / catatan</th></tr></thead><tbody>${QP.map(([fase, par, ket, pic], i) => `<tr><td><b>${fase}</b><div class="section-hint">${par}</div></td><td>${h(ket)}</td><td>${pic}</td><td><select class="al-in" style="min-width:120px" data-set="qp|${i}|status" aria-label="Status ${fase}" ${dis}>${['Open', 'In Progress', 'Done'].map(o => `<option ${data.qp[i].status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></td><td>${input(`qp|${i}|date`, data.qp[i].date, 'date', 'Tanggal ' + fase)}</td><td>${input(`qp|${i}|note`, data.qp[i].note, 'text', 'Bukti ' + fase)}</td></tr>`).join('')}</tbody></table></div>`)}
      ${saveBar(p)}`);
    bindDraft(p, data, (d, src) => { if (src) { d.qp = src.qp; d.hand = src.hand; } return pick(d); });
  }

  /* ---------- ekspor ---------- */
  const fileName = p => `Action Log ${p.reg} ${p.key}`.replace(/[\\/:*?"<>|]/g, ' ');
  async function exportDoc(kind, key) {
    if (S.dirty) { showToast('Simpan dulu perubahan sebelum ekspor.'); return; }
    /* jendela cetak harus dibuka saat tombol ditekan */
    const w = kind === 'pdf' ? window.open('', '_blank') : null;
    if (kind === 'pdf' && !w) { showToast('Izinkan pop-up untuk mencetak.'); return; }
    if (w) w.document.write('<p style="font-family:Arial">Menyiapkan dokumen...</p>');
    showToast('Menyiapkan file...', 'busy');
    try {
      await fetchData();
      const p = projects().find(x => x.key === key), data = dataOf(key);
      if (!docOf(TYPE, key)) throw new Error('Action Log proyek ini belum dibuat.');
      if (kind === 'pdf') {
        w.document.open(); w.document.write(printHtml(p, data)); w.document.close(); w.focus();
        setTimeout(() => w.print(), 600);
      } else await excel(p, data);
      showToast(kind === 'pdf' ? 'Dokumen siap. Pilih "Simpan sebagai PDF" di dialog cetak.' : 'File Excel diunduh.');
    } catch (e) { if (w) w.close(); showToast('Ekspor gagal: ' + e.message); }
  }
  const logo = () => window.tbLogoSvg ? tbLogoSvg('style="height:30px;width:auto"') : '<b>GMF AeroAsia</b>';
  function printHtml(p, data) {
    const x = stats(data.items), g = charts(data.items), rows = data.items.filter(i => i.ppr === 'Yes');
    const head = title => `<div class="top">${logo()}<div><h1>${title}</h1><p>${h(p.reg)} · ${h(p.cust)} · ${h(p.maint)} · Revision ${h(p.key)}</p></div></div>`;
    const tbl = (heads, body, widths) => `<table>${widths ? `<colgroup>${widths.map(w => `<col style="width:${w}%">`).join('')}</colgroup>` : ''}<thead><tr>${heads.map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
    const pill = s => `<span class="st" style="background:${(ST[s] || [0, '#777'])[1]}">${h(s)}</span>`;
    const itemRows = data.items.map(it => { const a = aging(it); return `<tr>
      <td><b>${h(it.id)}</b><br>${h(it.stage)}<br>Day ${h(dayNo(it, p))}<br>${dmy(it.date)}</td>
      <td>${h(it.source)}<br><i>${h(it.ref)}</i></td><td class="pre">${h(it.problem)}</td>
      <td><b>${h(it.cat)}</b><br>${h(it.detail)}</td><td class="pre">${h(it.action)}${it.preventive ? `<div class="sub"><b>Preventive:</b> ${h(it.preventive)}</div>` : ''}</td>
      <td>${h(it.pic)}</td><td>${it.start ? 'Start ' + dmy(it.start) + '<br>' : ''}Due ${dmy(it.due) || '-'}<br>${it.done ? 'Done ' + dmy(it.done) + '<br>' : ''}${a == null ? '' : `<span class="${late(it) ? 'late' : ''}">Aging ${a > 0 ? '+' : ''}${a} hari</span>`}</td>
      <td>${pill(it.status)}<br>${h(it.ctrl)}<br>${h(it.impact)}<br>PPR: ${h(it.ppr)}</td></tr>`; }).join('') || '<tr><td colspan="8">Belum ada item.</td></tr>';
    const links = LINKS.map((n, i) => data.info.links[i] ? `<tr><td>${n}</td><td class="br">${h(data.info.links[i])}</td></tr>` : '').join('');
    const names = [who(p, data, 'Project Owner'), who(p, data, 'Project Leader'), who(p, data, 'Planner (penerima PPR)')];
    return `<!doctype html><html><head><meta charset="utf-8"><title>${h(fileName(p))}</title><style>
      @page{size:A4 landscape;margin:10mm 9mm 12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font-family:Arial,sans-serif;font-size:8.5pt;color:#14233b;margin:0}
      .pg{break-after:page}.pg:last-child{break-after:auto}
      .top{display:flex;align-items:center;gap:14px;border-bottom:3px solid #14335c;padding-bottom:6px;margin-bottom:9px}.top h1{margin:0;font-size:14pt;color:#14335c}.top p{margin:2px 0 0;color:#5b6b80}
      h2{font-size:10pt;color:#14335c;margin:10px 0 5px;break-after:avoid}
      table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}.rm{break-inside:auto}
      th{background:#14335c;color:#fff;font-size:7.5pt;text-align:left;padding:4px 5px;border:1px solid #14335c}td{border:1px solid #c7d0dd;padding:4px 5px;vertical-align:top;overflow-wrap:anywhere}
      tbody tr:nth-child(even) td{background:#f7f9fc}
      .facts{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #c7d0dd;border-left:1px solid #c7d0dd}.facts div{border-right:1px solid #c7d0dd;border-bottom:1px solid #c7d0dd;padding:4px 7px;min-height:30px}.facts span{display:block;font-size:6.5pt;color:#6b7a90;text-transform:uppercase}
      .tiles{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:10px 0}.tiles div{border:1px solid #c7d0dd;border-radius:6px;padding:6px}.tiles span{display:block;font-size:6.5pt;color:#6b7a90}.tiles b{font-size:15pt}
      .charts{display:grid;grid-template-columns:1.3fr 1fr;gap:10px}.box{border:1px solid #c7d0dd;border-radius:6px;padding:8px;break-inside:avoid}.box h2{margin:0 0 6px}.box svg{width:100%;height:auto}.box.donut svg{max-height:46mm}
      .pre{white-space:pre-line}.sub{margin-top:4px;padding-top:3px;border-top:1px dashed #c7d0dd}.br{word-break:break-all;font-size:7pt}
      .st{display:inline-block;color:#fff;border-radius:8px;padding:1px 6px;font-size:7pt;font-weight:bold}.late{color:#b91c1c;font-weight:bold}
      .ck{text-align:center;font-size:11pt}.rm{font-size:7.5pt;line-height:1.35}.sign td{height:24mm}
      @media screen{body{padding:16px;max-width:1120px;margin:auto}.pg{margin-bottom:28px}}
      </style></head><body>
      <div class="pg">${head('ACTION LOG · Ringkasan Proyek (QP 209-05)')}
        <div class="facts">${facts(p, data).map(([l, v]) => `<div><span>${l}</span><b>${h(v) || '-'}</b></div>`).join('')}</div>
        <div class="tiles">${[['Total', x.total], ['Open', x.open], ['In progress', x.prog], ['Pending', x.pend], ['Done', x.done], ['Overdue', x.late], ['Di Activity Plan', x.ctrl], ['Masuk PPR', x.ppr]].map(([l, n]) => `<div><span>${l}</span><b>${n}</b></div>`).join('')}</div>
        <h2>Tim proyek</h2>${tbl(['Peran', 'Nama', 'Email', 'Kontak'], team(p, data).map(m => `<tr><td>${m.role}</td><td><b>${h(m.name)}</b></td><td>${h(m.email)}</td><td>${h(m.phone)}</td></tr>`).join(''), [20, 30, 35, 15])}
        ${data.info.archive ? `<p><b>Catatan arsip:</b> ${h(data.info.archive)}</p>` : ''}${links ? `<h2>Tautan referensi</h2>${tbl(['Dokumen', 'Tautan'], links, [28, 72])}` : ''}</div>
      <div class="pg">${head('Analisis PICA')}<div class="charts"><div class="box"><h2>Root cause category</h2>${g.cause}</div><div><div class="box donut"><h2>Status action plan</h2>${g.status}</div><div style="height:10px"></div><div class="box"><h2>Impact status</h2>${g.impact}</div></div></div></div>
      <div class="pg">${head('Action Log')}${tbl(['ID / Stage', 'Source / Ref', 'Problem / Highlight', 'Root Cause', 'Corrective Action Plan', 'PIC', 'Jadwal', 'Status / Impact'], itemRows, [8, 10, 22, 12, 23, 8, 8, 9])}</div>
      <div class="pg">${head('Serah Terima ke Planner (PPR)')}<p>Total issue: <b>${data.items.length}</b> · Masuk PPR: <b>${rows.length}</b></p>
        ${tbl(['ID', 'Problem', 'Root Cause', 'Corrective Action', 'Status', 'Preventive / Lesson Learned'], rows.map(it => `<tr><td><b>${h(it.id)}</b></td><td class="pre">${h(it.problem)}</td><td>${h(it.cat)}</td><td class="pre">${h(it.action)}</td><td>${pill(it.status)}</td><td class="pre">${h(it.preventive)}</td></tr>`).join('') || '<tr><td colspan="6">Belum ada item.</td></tr>', [6, 27, 11, 27, 9, 20])}
        <h2>Checklist kelengkapan (par. 3.2.14)</h2>${tbl(['Item', 'PIC', 'Sudah'], CHECKS.map(([t, pic], i) => `<tr><td>${i + 1}. ${h(t)}</td><td>${pic}</td><td class="ck">${data.hand.checks[i] ? '&#10003;' : ''}</td></tr>`).join(''), [70, 22, 8])}
        <h2>Checklist kepatuhan QP 209-05</h2>${tbl(['Fase', 'Ketentuan', 'PIC', 'Status', 'Tanggal', 'Bukti / catatan'], QP.map(([fase, par, ket, pic], i) => { const q = data.qp[i] || {}; return `<tr><td><b>${fase}</b><br>${par}</td><td>${h(ket)}</td><td>${pic}</td><td>${h(q.status || 'Open')}</td><td>${dmy(q.date)}</td><td>${h(q.note)}</td></tr>`; }).join(''), [14, 34, 13, 9, 10, 20])}
        <div style="break-inside:avoid"><h2>Sign-off</h2><table class="sign"><thead><tr>${SIGN.map(s => `<th>${s}</th>`).join('')}</tr></thead><tbody><tr>${names.map((n, i) => `<td style="vertical-align:bottom;text-align:center"><b>${h(n) || '(                              )'}</b><br>Tanggal: ${dmy(data.hand.dates[i]) || '..................'}</td>`).join('')}</tr></tbody></table></div></div>
      ${data.items.some(i => i.remarks) ? `<div class="pg">${head('Lampiran · Remarks / Bukti')}${tbl(['ID', 'Remarks / Bukti'], data.items.filter(i => i.remarks).map(i => `<tr><td><b>${h(i.id)}</b></td><td class="pre rm">${h(i.remarks).replace(/ \| /g, '\n')}</td></tr>`).join(''), [7, 93])}</div>` : ''}
      </body></html>`;
  }

  const loadExcel = () => window.ExcelJS ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
    s.onload = ok; s.onerror = () => no(new Error('Pustaka Excel gagal dimuat.')); document.head.appendChild(s);
  });
  const svgPng = svg => new Promise((ok, no) => {
    const w = +/width="(\d+)"/.exec(svg)[1], ht = +/height="(\d+)"/.exec(svg)[1], img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * 2; c.height = ht * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); ok({ png: c.toDataURL('image/png'), w, h: ht }); };
    img.onerror = () => no(new Error('Grafik gagal dibuat.'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('style="max-width:100%;height:auto" ', ''));
  });
  async function buildWorkbook(p, data) {
    const wb = new ExcelJS.Workbook();
    const thin = { style: 'thin', color: { argb: 'FFC7D0DD' } }, box = { top: thin, left: thin, bottom: thin, right: thin };
    const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
    const NAVY = 'FF14335C';
    const setup = (name, widths, landscape) => {
      const ws = wb.addWorksheet(name, { pageSetup: { paperSize: 9, orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.5, header: 0.2, footer: 0.2 } }, views: [{ showGridLines: false }] });
      ws.columns = widths.map(w => ({ width: w }));
      ws.headerFooter.oddFooter = '&LAction Log ' + p.reg + '&RHalaman &P dari &N';
      return ws;
    };
    const title = (ws, text, n) => {
      ws.mergeCells(1, 1, 1, n); const c = ws.getCell(1, 1);
      c.value = text; c.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = fill(NAVY); c.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(1).height = 28;
      ws.mergeCells(2, 1, 2, n); const s = ws.getCell(2, 1);
      s.value = `${p.reg} | ${p.cust} | ${p.maint} | Revision ${p.key}`; s.font = { name: 'Arial', size: 10, color: { argb: 'FF5B6B80' } };
    };
    const put = (ws, r, c, v, o = {}) => {
      if (o.span > 1) ws.mergeCells(r, c, r, c + o.span - 1);
      for (let j = c; j < c + (o.span || 1); j++) ws.getCell(r, j).border = box;
      const cell = ws.getCell(r, c); cell.value = v;
      cell.font = { name: 'Arial', size: 9, bold: !!o.bold, color: { argb: o.color || 'FF14233B' } };
      cell.alignment = { wrapText: true, vertical: 'top', horizontal: o.a || 'left' };
      if (o.fill) cell.fill = fill(o.fill);
      return cell;
    };
    const head = (ws, r, labels, spans) => { let c = 1; labels.forEach((t, i) => { const s = (spans && spans[i]) || 1; put(ws, r, c, t, { bold: true, color: 'FFFFFFFF', fill: NAVY, span: s }); c += s; }); };
    const row = (ws, r, values, spans, o) => { let c = 1; values.forEach((v, i) => { const s = (spans && spans[i]) || 1; put(ws, r, c, v, Object.assign({ span: s }, o)); c += s; }); };
    const section = (ws, r, t) => { const c = ws.getCell(r, 1); c.value = t; c.font = { name: 'Arial', size: 11, bold: true, color: { argb: NAVY } }; };
    const d = s => { const x = toDate(s); return x ? new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) : ''; };
    const safe = v => typeof v === 'string' && /^[=+\-@]/.test(v) ? '\u200b' + v : v;

    /* 1. Setup & Compliance */
    let ws = setup('1. Setup & Compliance', [30, 34, 38, 24, 16, 34]), r = 4;
    title(ws, 'SETUP & COMPLIANCE PROYEK (QP 209-05)', 6);
    section(ws, r++, 'Data pesawat & proyek');
    facts(p, data).forEach(([l, v]) => { put(ws, r, 1, l, { bold: true, fill: 'FFEEF2F7' }); put(ws, r, 2, safe(String(v)), { span: 2 }); r++; });
    r++; section(ws, r++, 'Tim proyek'); head(ws, r++, ['Peran', 'Nama', 'Email', 'Kontak'], [1, 1, 2, 2]);
    team(p, data).forEach(m => row(ws, r++, [m.role, safe(m.name), safe(m.email), safe(m.phone)], [1, 1, 2, 2]));
    r++; section(ws, r++, 'Kontrol dokumen'); row(ws, r++, ['Referensi prosedur', 'QP 209-05'], [1, 2]); row(ws, r++, ['Catatan arsip', safe(data.info.archive || '')], [1, 2]);
    r++; section(ws, r++, 'Checklist kepatuhan QP 209-05'); head(ws, r++, ['Fase', 'Ketentuan', 'PIC', 'Status', 'Tanggal', 'Bukti / catatan'], [1, 1, 1, 1, 1, 1]);
    QP.forEach(([fase, par, ket, pic], i) => { const q = data.qp[i] || {}; row(ws, r, [`${fase} (${par})`, ket, pic, q.status || 'Open', d(q.date), safe(q.note || '')]); ws.getCell(r, 5).numFmt = 'dd mmm yyyy'; r++; });
    r++; section(ws, r++, 'Tautan referensi'); head(ws, r++, ['Dokumen / folder', 'Tautan'], [1, 5]);
    LINKS.forEach((n, i) => { const u = data.info.links[i] || ''; row(ws, r, [n, /^https:\/\//.test(u) ? { text: u, hyperlink: u } : safe(u)], [1, 5]); r++; });

    /* 5 dibuat sebelum dipakai rumus dan dropdown, tetapi ditaruh di urutan terakhir */
    const items = data.items, N = Math.max(items.length, 1), first = 5, last = first + N - 1;
    /* 2. Action Log */
    ws = setup('2. Action Log', COLS.map(c => c[3]), true);
    ws.pageSetup.paperSize = 8;
    title(ws, 'ACTION LOG', COLS.length);
    head(ws, 4, COLS.map(c => c[1]));
    const colL = k => ws.getColumn(COLS.findIndex(c => c[0] === k) + 1).letter;
    for (let i = 0; i < N; i++) {
      const it = items[i] || {}, n = first + i;
      COLS.forEach((c, j) => {
        const k = c[0];
        let v = it.id ? (k === 'day' ? dayNo(it, p) : ['date', 'start', 'due', 'done'].includes(k) ? d(it[k]) : safe(it[k] || '')) : '';
        if (k === 'aging' && it.id) v = { formula: `IF(${colL('due')}${n}="","",IF(${colL('done')}${n}<>"",${colL('done')}${n}-${colL('due')}${n},IF(${colL('status')}${n}="DONE",0,TODAY()-${colL('due')}${n})))`, result: aging(it) == null ? '' : aging(it) };
        const cell = put(ws, n, j + 1, v, { a: ['day', 'aging', 'ppr'].includes(k) ? 'center' : 'left', bold: k === 'id', fill: i % 2 ? 'FFF7F9FC' : undefined });
        if (['date', 'start', 'due', 'done'].includes(k)) cell.numFmt = 'dd mmm yyyy';
      });
      const list = (k, opts) => { ws.getCell(`${colL(k)}${n}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${opts.join(',')}"`] }; };
      list('stage', REF.stage); list('status', REF.status); list('ctrl', REF.ctrl); list('impact', REF.impact); list('ppr', ['Yes', 'No']);
    }
    const sc = colL('status');
    ws.addConditionalFormatting({ ref: `${sc}${first}:${sc}${last}`, rules: REF.status.map((s, i) => ({ type: 'cellIs', operator: 'equal', priority: i + 1, formulae: [`"${s}"`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: ['FFFBEAE8', 'FFE6EFF8', 'FFFBF1DE', 'FFE8F3EC'][i] } }, font: { bold: true } } })) });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: COLS.length } };
    ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 4, showGridLines: false }];
    ws.pageSetup.printTitlesRow = '4:4';

    /* 3. PICA: angka berupa rumus ke tab 2, grafik berupa gambar */
    ws = setup('3. PICA & PPR Analysis', [34, 10, 10, 28, 40, 18, 13, 36]);
    title(ws, 'PICA & PPR ANALYSIS', 8);
    r = 4;
    const g = charts(items);
    const block = async (label, keys, field, svg) => {
      section(ws, r++, label); const start = r; head(ws, r++, [label, 'Jumlah', '%']);
      const rng = `'2. Action Log'!$${colL2(field)}$${first}:$${colL2(field)}$${last}`, a = r, b = r + keys.length - 1;
      keys.forEach(k => { const n = items.filter(i => i[field] === k).length; put(ws, r, 1, k); put(ws, r, 2, { formula: `COUNTIF(${rng},"${k}")`, result: n }, { a: 'center' });
        put(ws, r, 3, { formula: `IFERROR(B${r}/SUM($B$${a}:$B$${b}),0)`, result: items.length ? n / items.length : 0 }, { a: 'center' }).numFmt = '0%'; r++; });
      const img = await svgPng(svg), w = Math.min(470, img.w);
      ws.addImage(wb.addImage({ base64: img.png, extension: 'png' }), { tl: { col: 3, row: start - 1 }, ext: { width: w, height: img.h * w / img.w } });
      r = Math.max(r, start + Math.ceil(img.h * w / img.w / 20)) + 1;
    };
    const al = wb.getWorksheet('2. Action Log');
    const colL2 = k => al.getColumn(COLS.findIndex(c => c[0] === k) + 1).letter;
    await block('Root cause category', Object.keys(REF.cause), 'cat', g.cause);
    await block('Status action plan', REF.status, 'status', g.status);
    await block('Impact status', REF.impact, 'impact', g.impact);
    const rows = items.filter(i => i.ppr === 'Yes');
    r++; section(ws, r++, 'Rekapitulasi PICA (item masuk PPR)');
    head(ws, r++, ['Problem', 'ID', 'Stage', 'Root Cause', 'Corrective Action', 'PIC', 'Status', 'Preventive']);
    rows.forEach(it => { row(ws, r, [safe(it.problem), it.id, it.stage, safe([it.cat, it.detail].filter(Boolean).join(' : ')), safe(it.action), safe(it.pic), it.status, safe(it.preventive)]);
      ws.getRow(r).height = Math.min(220, 13 * Math.max(2, Math.ceil(Math.max(it.problem.length / 36, (it.action || '').length / 44, (it.preventive || '').length / 38, String(it.pic || '').length / 13)) + 1)); r++; });

    /* 4. Handover */
    ws = setup('4. Handover ke Planner', [9, 12, 46, 18, 46, 13, 16, 42], true);
    title(ws, 'SERAH TERIMA ACTION LOG KE PLANNER (PPR)', 8);
    r = 4;
    [['A/C Registration & Type', `${p.reg} (${p.acType})`], ['Customer / Owner', p.cust], ['Revision', p.key], ['Maintenance Type', p.maint], ['Project Owner (penyerah)', who(p, data, 'Project Owner')], ['Planner (penerima)', who(p, data, 'Planner (penerima PPR)')], ['Total issue', items.length], ['Total masuk PPR', rows.length]]
      .forEach(([l, v]) => { put(ws, r, 1, l, { bold: true, fill: 'FFEEF2F7', span: 2 }); put(ws, r, 3, typeof v === 'string' ? safe(v) : v, { span: 2 }); r++; });
    r++; head(ws, r++, ['ID', 'Date Raised', 'Problem', 'Root Cause', 'Corrective Action', 'Status', 'Impact', 'Preventive / Lesson Learned']);
    rows.forEach(it => { row(ws, r, [it.id, d(it.date), safe(it.problem), it.cat, safe(it.action), it.status, it.impact, safe(it.preventive)]); ws.getCell(r, 2).numFmt = 'dd mmm yyyy'; r++; });
    r++; section(ws, r++, 'Checklist kelengkapan serah terima (par. 3.2.14)'); head(ws, r++, ['No', 'Item kelengkapan', 'PIC', 'Status'], [1, 4, 2, 1]);
    CHECKS.forEach(([t, pic], i) => row(ws, r++, [i + 1, t, pic, data.hand.checks[i] ? 'Sudah' : 'Belum'], [1, 4, 2, 1]));
    r++; section(ws, r++, 'Sign-off'); head(ws, r++, ['Peran', 'Nama', 'Tanggal', 'Tanda tangan'], [3, 2, 1, 2]);
    [who(p, data, 'Project Owner'), who(p, data, 'Project Leader'), who(p, data, 'Planner (penerima PPR)')].forEach((n, i) => { row(ws, r, [SIGN[i], safe(n), d(data.hand.dates[i]), ''], [3, 2, 1, 2]); ws.getCell(r, 6).numFmt = 'dd mmm yyyy'; ws.getRow(r).height = 46; r++; });

    /* 5. Referensi */
    ws = setup('5. Referensi & Dropdown', [20, 22, 28, 16, 22, 34, 70]);
    title(ws, 'REFERENSI & DROPDOWN', 7);
    head(ws, 4, ['Stage QP 209-05', 'Action Plan Status', 'Activity Plan Control', 'Include in PPR?', 'Impact Status', 'Root Cause Category', 'Root Cause Detail']);
    const details = Object.entries(REF.cause).flatMap(([c, l]) => l.map(x => [c, x]));
    const cols = [REF.stage, REF.status, REF.ctrl, ['Yes', 'No'], REF.impact, details.map(x => x[0]), details.map(x => x[1])];
    details.forEach((_, i) => row(ws, 5 + i, cols.map(c => c[i] || '')));
    return wb;
  }
  async function excel(p, data) {
    await loadExcel();
    const buf = await (await buildWorkbook(p, data)).xlsx.writeBuffer();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = fileName(p) + '.xlsx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------- navigasi, dan penjagaan isian belum disimpan (dipakai common.js) ---------- */
  const baseSwitch = window.switchTab;
  window.switchTab = function (name) {
    const v = view();
    v.style.display = 'none'; v.innerHTML = ''; $('tabActionlog').classList.remove('active');
    S.key = ''; S.edit = null; S.dirty = false;
    if (name !== 'actionlog') return baseSwitch(name);
    baseSwitch('__none__');
    $('tabActionlog').classList.add('active'); v.style.display = 'block';
    list();
  };
  const shown = () => view().getClientRects().length > 0;
  const prevDirty = window.pdDirty, prevOpen = window.pdOpen, prevDiscard = window.pdDiscard;
  window.pdDirty = () => (S.dirty && shown()) || !!(prevDirty && prevDirty());
  window.pdOpen = () => (!!S.key && shown()) || !!(prevOpen && prevOpen());
  window.pdDiscard = () => { if (S.key && shown()) { list(); return; } if (prevDiscard) prevDiscard(); };
})();
