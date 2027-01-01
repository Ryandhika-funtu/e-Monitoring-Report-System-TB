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
  const EXTRA_ROLES = [['msm1', 'MSM Shift 1'], ['msm2', 'MSM Shift 2'], ['planner', 'Planner (penerima PPR)']];
  const LINKS = ['Folder proyek', 'Initialization System / Internal Daily Report', 'Master Tracking', 'Tracking Report', 'MRM', 'CSP', 'Query', 'QP-209-05 (PDF)'];
  /* tautan yang sudah dimiliki e-Monitoring (indeks LINKS) */
  const AUTO_LINK = { 2: 'JOBCARD', 3: 'MDR', 4: 'MRM' };
  const DEF_REF = 'QP 209-05 (nomor form & tempat penyimpanan tidak disebut; Action Log tidak ada di daftar form par. 1.6)';
  const DEF_ARCHIVE = 'QP-209-05 versi yang tersimpan di Drive saat ini adalah Issue 11 Rev. 2 (17 Sep 2021, 52 halaman)';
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
  const S = { loaded: false, at: 0, user: '', docs: [], emp: [], contacts: {}, saving: 0, note: '', key: '', tab: 'list', filter: 'ALL', query: '', find: '', edit: null, info: null, hand: null, dirty: false };
  let pending = null;
  const call = (fn, ...args) => new Promise((ok, no) => google.script.run.withSuccessHandler(r => r && r.status ? ok(r) : no(new Error((r && r.msg) || 'Permintaan gagal.'))).withFailureHandler(no)[fn](...args));
  function fetchData() {
    if (pending) return pending;
    const user = currentEmpid;
    pending = Promise.all([call('pdGetAll'), call('pdGetWO')]).then(([r, w]) => {
      pending = null;
      if (window.tbWo) { tbWo.map = w.wo; tbWo.at = Date.now(); }
      Object.assign(S, { docs: r.docs, emp: r.employees || [], contacts: r.contacts || {}, loaded: true, at: Date.now(), user });
    }, e => { pending = null; throw e; });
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
  const woOf = p => (window.tbWo && tbWo.get(p.key)) || '';
  const empOf = name => norm(name) ? S.emp.find(e => norm(e.name) === norm(name)) : null;
  const contactKey = name => { const e = empOf(name); return (e && e.no) || (norm(name) ? 'N:' + norm(name) : ''); };
  function autoLink(p, i) {
    const kind = AUTO_LINK[i]; if (!kind) return '';
    const base = (p.row[COL.REV] || '') + '_' + (p.row[COL.AC_REG] || '');
    const c = kind === 'MRM' ? materialConfigMap[base] : trackingConfigMap[base + '_' + kind];
    return c && /^https:\/\//.test(c.gsLink || '') ? c.gsLink : '';
  }
  const linkOf = (p, data, i) => autoLink(p, i) || data.info.links[i] || '';
  const missingLinks = (p, data) => LINKS.filter((n, i) => !linkOf(p, data, i)).length;
  const refText = data => data.info.ref === undefined ? DEF_REF : data.info.ref;
  const archiveText = data => data.info.archive === undefined ? DEF_ARCHIVE : data.info.archive;
  /* timeline: tanggal dicatat, lalu setiap perubahan status yang tersimpan */
  function events(it) {
    const list = (it.history || []).slice();
    if (!list.length && it.status !== 'OPEN') list.push({ status: it.status, date: it.done || '' });
    return [{ status: 'DICATAT', date: it.date }].concat(list);
  }
  const firstDate = (it, status) => (events(it).find(e => e.status === status) || {}).date || '';
  const solveDays = it => it.status === 'DONE' && it.done ? diff(it.done, it.date) : null;
  const eventText = e => [dmy(e.date) || 'tanggal tidak tercatat', e.status === 'DICATAT' ? 'Item dicatat' : e.status, e.by, e.note].filter(Boolean).join(' · ');
  const dayNo = (it, p) => { const n = diff(it.date, p.start); return n == null ? '' : n + 1; };
  const aging = it => !it.due ? null : it.done ? diff(it.done, it.due) : it.status === 'DONE' ? 0 : diff(today(), it.due);
  const late = it => it.status !== 'DONE' && aging(it) > 0;
  function value(it, k, p) {
    if (k === 'day') return dayNo(it, p);
    if (k === 'aging') { const a = aging(it); return a == null ? '' : a; }
    if (k === 'date' || k === 'start' || k === 'due' || k === 'done') return dmy(it[k]);
    return it[k] || '';
  }
  const canAccess = p => !isViewOnly && (isSuperAdmin || isEditAll || norm(p.hangar) === norm(currentHangar));
  /* WO Number wajib sudah diisi di Daily Report sebelum Action Log bisa diubah */
  const canEdit = p => canAccess(p) && !!woOf(p);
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
      out.push({ role: label, name: list.map(m => m.name).join(', ') || fallback || '', email: list.map(m => m.email || (empOf(m.name) || {}).email).filter(Boolean).join(', '), phone: list.map(m => S.contacts[contactKey(m.name)] || m.contact).filter(Boolean).join(', '), auto: true });
    };
    from('Project Owner', 'Project Owner', p.owner); from('Project Leader', 'Project Leader'); from('Customer Authorized Representative (CAR)', 'Customer Authorized Representative');
    EXTRA_ROLES.forEach(([k, label]) => {
      if (k === 'planner') { from('Production Control', 'Doc. Controller'); from('Fleet Logistic Controller', 'Mat. Controller'); }
      const m = data.info.roles[k] || {}; const e = empOf(m.name); out.push({ key: k, role: label, name: m.name || '', email: (e && e.email) || m.email || '', phone: (m.name && S.contacts[contactKey(m.name)]) || m.phone || '' });
    });
    return out;
  }
  const who = (p, data, role) => (team(p, data).find(m => m.role === role) || {}).name || '';
  function facts(p, data) {
    const c = charter(p), i = data.info, day = p.start ? diff(today(), p.start) + 1 : '';
    return [['Customer', p.cust, 'Daily Report'], ['A/C Registration', p.reg, 'Daily Report'], ['A/C Type', p.acType, 'Daily Report'], ['Maintenance Type', p.maint, 'Daily Report'],
      ['Revision', p.key, 'Daily Report'], ['Hangar', p.hangar, 'Daily Report'], ['Start Date', dmy(p.start), 'Daily Report'], ['Plan / Revised RTS', dmy(p.finish), 'Daily Report'],
      ['TAT', p.tat ? p.tat + ' hari' : '', 'Daily Report'], ['Hari proyek (Day ke-)', day === '' ? '' : day > 0 ? day : 'Belum mulai', 'Otomatis'], ['Total Job Card', p.jc, 'Daily Report'],
      ['WO Number', woOf(p), 'Daily Report'], ['General Phase', p.phase, 'Daily Report'], ['Total Manhours', (c && c.mhrs) || '', 'Project Charter'],
      ['MSN / FSN', i.msn || '', '', 'msn'], ['Working Team', i.team || '', '', 'team']];
  }

  /* ---------- simpan: selalu diterapkan pada versi terbaru di server ---------- */
  async function commit(p, mutate, retry, contacts) {
    const doc = docOf(TYPE, p.key), data = dataOf(p.key);
    mutate(data);
    try {
      const r = await call('pdSave', TYPE, p.key, p.reg, p.maint, data, doc ? doc.updatedAt : '', contacts || []);
      (contacts || []).forEach(c => { S.contacts[c.key] = c.phone; });
      const rec = { type: TYPE, key: p.key, reg: p.reg, maint: p.maint, updatedAt: r.updatedAt, updatedBy: r.updatedBy, data };
      const i = S.docs.findIndex(d => d.type === TYPE && d.key === p.key);
      if (i < 0) S.docs.push(rec); else S.docs[i] = rec;
    } catch (e) {
      if (retry !== false && /Pengguna lain/i.test(e.message)) { await fetchData(); return commit(p, mutate, false, contacts); }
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
  .al-warn{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px;padding:10px 12px;border-radius:10px;background:#fff4e5;border:1px solid #f3c27a;color:#8a4b08;font-size:13px}.al-warn .btn-small{margin:0}
  .al-f input.al-missing{border-color:#dc2626;background:#fff7f7}input.al-in.al-missing{border-color:#dc2626;background:#fff7f7}
  .al-time{list-style:none;margin:6px 0 0;padding:0}.al-time li{position:relative;padding:0 0 14px 20px;border-left:2px solid var(--line);margin-left:6px;font-size:13px}.al-time li:last-child{border-left-color:transparent;padding-bottom:0}
  .al-time li::before{content:'';position:absolute;left:-7px;top:3px;width:12px;height:12px;border-radius:50%;background:#14335c}.al-time small{display:block;color:var(--muted)}
  .al-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
  .al-f{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted);min-width:0;margin:0}
  .al-f.al-wide{grid-column:1/-1}
  .al-f input,.al-f select,.al-f textarea,.al-in{width:100%;min-width:0;margin:0;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line-2);border-radius:8px;background:#fff;font:inherit;font-size:13px;color:#14233b}
  .al-f textarea{resize:vertical;min-height:74px}
  .al-v{min-height:36px;box-sizing:border-box;padding:8px 10px;border-radius:8px;background:#eef6f0;color:#14233b;font-size:13px;overflow-wrap:anywhere}
  .al-tag{display:inline-block;font-size:10px;font-weight:700;border-radius:99px;padding:0 7px;margin-left:6px;background:#e7f5ec;color:#166534}
  .al-top{display:grid;grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr));gap:14px;margin-bottom:14px}
  .al-hero{grid-row:span 2;background:linear-gradient(135deg,#0b2447,#1b4478);color:#fff;border-radius:18px;padding:22px 24px;box-shadow:0 10px 26px rgba(11,36,71,.22)}
  .al-eyebrow{font-size:12px;font-weight:700;opacity:.75}.al-big{display:flex;align-items:baseline;flex-wrap:wrap;gap:12px;margin:6px 0 14px}.al-big b{font-size:56px;line-height:1;letter-spacing:-2px}.al-big b small{font-size:24px;opacity:.7}.al-big em{font-style:normal;font-size:13px;opacity:.8}
  .al-stack{display:flex;gap:2px;height:14px;border-radius:7px;overflow:hidden;background:rgba(255,255,255,.18)}.al-stack i{display:block}
  .al-key{list-style:none;display:flex;flex-wrap:wrap;gap:8px 20px;margin:14px 0 0;padding:0;font-size:12.5px}.al-key li{display:flex;align-items:center;gap:7px}.al-key i{width:10px;height:10px;border-radius:3px;box-shadow:0 0 0 1.5px rgba(255,255,255,.7)}.al-key b{font-size:15px}
  .al-kpi{background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:4px;box-shadow:0 2px 8px rgba(11,36,71,.05)}
  .al-kpi span{font-size:12px;color:var(--muted);font-weight:600}.al-kpi b{font-size:30px;line-height:1.1;color:var(--navy)}.al-kpi b small{font-size:13px;color:var(--muted);font-weight:600}.al-kpi em{font-style:normal;font-size:11.5px;color:var(--muted)}
  .al-kpi.bad{background:#fdf1f0;border-color:#f0c4c0}.al-kpi.bad b,.al-kpi.bad em{color:#b91c1c}
  .al-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr));gap:14px;margin-bottom:16px}
  .al-panel{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;box-shadow:0 2px 8px rgba(11,36,71,.05)}.al-panel h3{margin:0 0 14px;font-size:15px;color:var(--navy)}
  .al-rank{list-style:none;margin:0;padding:0;display:grid;gap:12px}.al-rank li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;font-size:12.5px}.al-rl{font-weight:600;color:var(--navy)}.al-rv{color:var(--muted)}.al-rv b{color:var(--navy);font-size:14px}
  .al-rt{grid-column:1/-1;height:8px;border-radius:4px;background:#eef1f6;overflow:hidden}.al-rt i{display:block;height:100%;border-radius:4px;background:#7f93b3}.al-rank li.top .al-rt i{background:#14335c}
  .al-foot{margin:14px 0 0;font-size:11.5px;color:var(--muted);line-height:1.5}.al-none{font-size:13px;color:var(--muted)}
  .al-empty{background:#fff;border:1.5px dashed #c7d0dd;border-radius:18px;padding:44px 20px;text-align:center}.al-empty svg{width:44px;height:44px;fill:none;stroke:#14335c;stroke-width:1.6}.al-empty h3{margin:12px 0 6px;color:var(--navy);font-size:17px}.al-empty p{margin:0 auto 16px;max-width:440px;font-size:13px;color:var(--muted)}
  #viewActionlog .al-scroll table.al-t{min-width:100%}
  @media(max-width:900px){.al-top{grid-template-columns:repeat(2,minmax(0,1fr))}.al-hero{grid-column:1/-1;grid-row:auto}}
  .al-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:16px}
  .al-charts svg{display:block;width:100%;height:auto;max-width:680px!important;margin:10px auto 0}
  .al-charts .section-card{margin:0!important;overflow:auto}.al-charts .al-full{grid-column:1/-1}
  .al-bar{position:sticky;bottom:0;z-index:20;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;padding:10px 14px;background:#fff;border:1px solid var(--line);border-radius:12px}
  .al-bar .btn-small{margin:0;min-height:40px}.al-bar .al-state{margin-right:auto;align-self:center;font-size:12px;color:#b45309;font-weight:600}
  .pd-bar .btn-small:disabled{opacity:.45;cursor:not-allowed;box-shadow:none;transform:none}
  .al-pick{max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:10px;margin-top:10px}
  .al-pick button{display:block;width:100%;text-align:left;background:#fff;color:#14233b;border:0;border-bottom:1px solid var(--line);border-radius:0;margin:0;padding:9px 12px;font-weight:400;cursor:pointer}
  .al-pick button:hover{background:#f4f7fb}.al-pick small{display:block;color:var(--muted)}
  @media (max-width:760px){.al-actions .btn-small{flex:1 1 auto;justify-content:center}}
  </style>`);

  const btn = (attr, label, cls) => `<button type="button" class="btn-small ${cls || 'btn-secondary'}" ${attr}>${label}</button>`;
  const card = (title, body, hint) => `<div class="section-card"><div class="section-toolbar"><div><h3 class="section-title">${title}</h3>${hint ? `<span class="section-hint">${hint}</span>` : ''}</div></div>${body}</div>`;
  const view = () => $('viewActionlog');
  // ikon sama dengan Project Charter
  const ico = d => `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
  const IC = {
    back: ico('<path d="M19 12H5M12 19l-7-7 7-7"/>'), save: ico('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    pdf: ico('<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'),
    xls: ico('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'), plus: ico('<path d="M12 5v14M5 12h14"/>')
  };
  const fileIcon = label => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 10V4a2 2 0 0 1 2-2h7l5 5v3M14 2v5h5M5 20a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2"/><rect x="1.5" y="10.5" width="21" height="9" rx="2" fill="currentColor" stroke="none"/><text x="12" y="17.3" font-family="Arial, Helvetica, sans-serif" font-size="6.6" font-weight="bold" text-anchor="middle" fill="#fff" stroke="none">${label}</text></svg>`;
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
        const noWo = ok && !woOf(p) ? '<div class="al-late">WO belum diisi di Daily Report</div>' : '';
        const status = failed ? '<span class="pill pill-late">Gagal dimuat</span>' : !ok ? '<span class="pill pill-open">Memuat...</span>' : d ? `<span class="pill ${x.late ? 'pill-late' : 'pill-closed'}">${x.total} item · ${x.late} overdue</span>` : '<span class="pill pill-pend">Belum dibuat</span>';
        const exp = d ? [['pdf', 'pdf', 'PDF', 'PDF'], ['xlsx', 'xls', 'XLS', 'Excel']].map(([kind, cls, label, name]) => `<button type="button" class="btn-row pd-exp pd-exp-${cls}" data-exp="${kind}" data-key="${h(p.key)}" title="Ekspor ${name}" aria-label="Ekspor ${name} ${h(p.reg)}">${fileIcon(label)}</button>`).join('') : '';
        return `<tr><td data-l="Revision"><b>${h(p.key)}</b></td><td data-l="A/C"><b>${h(p.reg)}</b> ${h(p.acType)}</td><td data-l="Customer">${h(p.cust)}</td><td data-l="Hangar">${h(p.hangar)}</td><td data-l="Maintenance">${h(p.maint)}</td><td data-l="Status">${status}${noWo}</td>
          <td class="pd-act">${exp}<button type="button" class="btn-row" data-open="${h(p.key)}">Buka</button></td></tr>`;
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
      <div class="pd-actions">${canEdit(p) ? btn('data-add', IC.plus + ' Tambah item', 'btn-primary') : ''}</div>
      ${woOf(p) ? '' : `<div class="al-warn">WO Number proyek ini belum diisi. Isi dulu di Daily Report. Sampai terisi, Action Log hanya bisa dilihat. ${btn('data-daily', 'Buka Daily Report', 'btn-primary')}</div>`}
      <div class="al-tabs" role="tablist">${[['info', 'Info Proyek'], ['list', 'Daftar'], ['pica', 'Dashboard PICA'], ['hand', 'Handover PPR & Checklist']].map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>${body}${S.edit ? '' : actionBar(p)}`;
    const v = view();
    const back = v.querySelector('[data-back]'); if (back) back.onclick = () => leave(list);
    const daily = v.querySelector('[data-daily]'); if (daily) daily.onclick = () => leave(() => switchTab('dashboard'));
    v.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportDoc(b.dataset.exp, p.key));
    v.querySelectorAll('[data-add]').forEach(add => add.onclick = () => leave(() => editItem(null)));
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
      ${missingLinks(p, data) ? `<div class="al-warn" style="margin:0 0 16px">${missingLinks(p, data)} tautan wajib belum diisi. Lengkapi di tab Info Proyek.</div>` : ''}
      <div class="section-card"><div class="adm-filters"><input type="text" class="adm-search" id="alFind" placeholder="Cari masalah, PIC, W/O, P/N..." value="${h(S.find)}"></div><div id="alTable"></div></div>
      ${(data.log || []).length ? card('Riwayat item dihapus', `<ul class="al-time">${data.log.slice().reverse().map(e => `<li><b>${h(e.id)} dihapus oleh ${h(e.by)}</b><small>${h(stamp(e.at))}</small><div>${h(e.problem)}</div></li>`).join('')}</ul>`) : ''}`);
    const draw = () => {
      const rows = filtered(data.items);
      $('alTable').innerHTML = rows.length ? `<div class="al-scroll"><table class="al-t"><thead><tr><th style="min-width:150px">Aksi</th>${COLS.map(c => `<th style="min-width:${c[2]}px">${h(c[1])}</th>`).join('')}</tr></thead><tbody>${rows.map(it => `<tr data-item="${h(it.id)}" tabindex="0"><td class="pd-act">${!canEdit(p) ? '' : `<button type="button" class="btn-row" data-edit="${h(it.id)}">Edit</button> <button type="button" class="btn-row" data-remove="${h(it.id)}">Hapus</button>`}</td>${COLS.map(c => `<td style="max-width:${c[2] + 20}px">${cellHtml(it, c[0], p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="section-hint">${rows.length} dari ${data.items.length} item. Klik baris untuk membuka. Geser ke samping untuk melihat semua kolom.</div>`
        : `<div class="table-empty">${data.items.length ? 'Tidak ada item yang cocok.' : 'Belum ada item. ' + (canEdit(p) ? 'Tekan "+ Tambah item" untuk mencatat masalah pertama.' : '')}</div>`;
      view().querySelectorAll('[data-item]').forEach(r => { r.onclick = () => editItem(r.dataset.item); r.onkeydown = e => { if (e.key === 'Enter' && e.target === r) r.onclick(); }; });
      view().querySelectorAll('[data-remove]').forEach(b => b.onclick = async e => {
        e.stopPropagation();
        if (await removeItem(b.dataset.remove, b)) listTab();
      });
    };
    view().querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { S.filter = b.dataset.filter; listTab(); });
    $('alFind').oninput = e => { S.find = e.target.value; draw(); };
    draw();
  }

  /* ---------- riwayat perubahan ---------- */
  const clip = (v, n) => { v = String(v == null ? '' : v); return v.length > n ? v.slice(0, n) + '...' : v; };
  const DATES = ['date', 'start', 'due', 'done'];
  function changesOf(a, b) {
    return COLS.filter(([k]) => !['id', 'day', 'aging'].includes(k) && String(a[k] || '') !== String(b[k] || '')).map(([k, label]) => {
      let from = String(a[k] || ''), to = String(b[k] || '');
      if (DATES.includes(k)) { from = dmy(from); to = dmy(to); }
      // teks panjang: simpan bagian yang berubah saja
      if (from.length > 200 || to.length > 200) {
        let i = 0; while (i < from.length && from[i] === to[i]) i++;
        if (i > 40) { from = '...' + from.slice(i - 30); to = '...' + to.slice(i - 30); }
      }
      return { f: label, a: clip(from, 300), b: clip(to, 300) };
    });
  }
  const stamp = at => { const d = new Date(at); return `${dmy(iso(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const changeLine = c => `${c.f}: "${c.a || '(kosong)'}" menjadi "${c.b || '(kosong)'}"`;
  // satu baris per perubahan, untuk layar, PDF, dan Excel
  function changeRows(data) {
    const out = [];
    data.items.forEach(it => {
      if (it.createdAt) out.push({ at: it.createdAt, by: it.createdBy, id: it.id, text: 'Item dibuat' });
      (it.changes || []).forEach(e => e.list.forEach(c => out.push({ at: e.at, by: e.by, id: it.id, text: changeLine(c) })));
    });
    (data.log || []).forEach(e => out.push({ at: e.at, by: e.by, id: e.id, text: `Item dihapus: "${e.problem}"` }));
    return out.sort((x, y) => x.at - y.at);
  }
  function changeCard(it) {
    const list = (it.changes || []).slice().reverse();
    const li = (title, who, body) => `<li><b>${h(title)}</b><small>${h(who)}</small>${body}</li>`;
    const body = list.map(e => li(e.by || '-', stamp(e.at), e.list.map(c => `<div>${h(changeLine(c))}</div>`).join(''))).join('')
      + (it.createdAt ? li(it.createdBy || '-', stamp(it.createdAt), '<div>Item dibuat</div>') : '');
    return card('Riwayat perubahan', body ? `<ul class="al-time">${body}</ul>` : '<div class="table-empty">Belum ada perubahan.</div>', 'Terbaru di atas.');
  }

  /* ---------- form item ---------- */
  async function removeItem(id, button) {
    const p = proj();
    if (!await tbConfirm({ title: `Hapus ${id}?`, text: 'Item ini akan dihapus dari Action Log dan tidak bisa dikembalikan.', yes: 'Batal', no: 'Hapus item', yesValue: false })) return false;
    button.disabled = true;
    try {
      await commit(p, d => {
        const cur = d.items.find(x => x.id === id);
        if (cur) d.log = (d.log || []).concat({ id, problem: clip(cur.problem, 160), by: currentUser, at: Date.now() }).slice(-200);
        d.seq = Math.max(d.seq || 0, +id.slice(3) || 0); d.items = d.items.filter(x => x.id !== id);
      });
      showToast('Item dihapus.'); return true;
    } catch (e) { showToast('Gagal menghapus: ' + e.message); button.disabled = false; return false; }
  }
  function editItem(id) {
    const p = proj(), data = dataOf(p.key), old = data.items.find(i => i.id === id);
    S.edit = old ? clone(old) : { id: '', stage: 'Harian', date: today(), source: '', ref: '', problem: '', cat: '', detail: '', pic: '', action: '', start: '', due: '', ctrl: 'Belum Masuk', status: 'OPEN', done: '', impact: '', remarks: '', ppr: 'Yes', preventive: '' };
    S.dirty = false; S.tab = 'list'; S.note = ''; S.orig = JSON.stringify(S.edit);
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
        ${f('Impact Status', sel('impact', REF.impact, 'Pilih'))}${f('Include in PPR?', sel('ppr', ['Yes', 'No']))}${ro ? '' : f('Catatan update status (masuk timeline)', `<input type="text" data-note value="${h(S.note)}" placeholder="Apa yang sudah dikerjakan pada update ini">`, true)}${f('Remarks / Bukti', area('remarks', 'Catatan update atau tautan bukti'), true)}${f('Preventive Action / Lesson Learned', area('preventive', 'Pencegahan untuk proyek berikutnya'), true)}</div>`)}
      ${it.id ? card('Timeline status', `<ul class="al-time">${events(data.items.find(i => i.id === it.id) || it).map(e => `<li><b>${h(e.status === 'DICATAT' ? 'Item dicatat' : e.status)}</b><small>${h([dmy(e.date), e.by, e.note].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`, solveDays(it) == null ? `Berjalan ${diff(today(), it.date)} hari` : `Selesai dalam ${solveDays(it)} hari`) : ''}
      ${it.id ? changeCard(data.items.find(i => i.id === it.id) || it) : ''}
      <datalist id="alSources">${['Daily Report', 'MRM', 'MDR', 'Job Card', 'Query', 'CSP', 'Induction Meeting', 'Laporan Lapangan'].map(o => `<option>${o}</option>`).join('')}</datalist>
      <datalist id="alTeam">${names.map(n => `<option>${h(n)}</option>`).join('')}</datalist>
      <div class="pd-bar">${it.id && !ro ? btn('data-del', 'Hapus item', 'btn-ghost') : ''}<span class="pd-state" id="alState"></span>${btn('data-cancel', IC.back + ' Kembali')}${ro ? '' : btn('data-save disabled', IC.save + ' Simpan', 'btn-primary')}</div>`);
    const v = view(), touch = () => {
      S.dirty = JSON.stringify(it) !== S.orig || !!S.note.trim();
      const b = v.querySelector('[data-save]'); if (b) b.disabled = !S.dirty;
      $('alState').textContent = S.dirty ? 'Ada perubahan yang belum disimpan' : '';
    };
    v.querySelectorAll('[data-k]').forEach(el => el.oninput = el.onchange = () => {
      const k = el.dataset.k; if (it[k] === el.value) return;
      it[k] = el.value;
      if (k === 'cat') { it.detail = ''; form(); return; }
      if (k === 'status') { const d = v.querySelector('[data-k="done"]'); if (it.status === 'DONE' && !it.done) it.done = d.value = today(); if (it.status !== 'DONE') it.done = d.value = ''; }
      $('alDay').textContent = dayNo(it, p); const g = aging(it); $('alAging').textContent = g == null ? '' : g;
      touch();
    });
    if (!ro) touch();
    const note = v.querySelector('[data-note]'); if (note) note.oninput = () => { S.note = note.value; touch(); };
    v.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => picker(b.dataset.pick));
    v.querySelector('[data-cancel]').onclick = () => leave(render);
    const save = v.querySelector('[data-save]');
    if (save) save.onclick = async () => {
      if (!it.problem.trim()) { showToast('Problem / Highlight wajib diisi.'); return; }
      if (!it.date) { showToast('Date Raised wajib diisi.'); return; }
      if (it.done && it.done < it.date) { showToast('Actual Done Date tidak boleh sebelum Date Raised.'); return; }
      save.disabled = true; save.textContent = 'Menyimpan...';
      try {
        const before = it.u || 0;
        await commit(p, d => {
          const rec = Object.assign(clone(it), { u: Date.now() });
          const prev = rec.id ? d.items.find(x => x.id === rec.id) : null, note = S.note.trim();
          const history = ((prev && prev.history) || []).slice();
          if (note || (prev ? prev.status !== rec.status : rec.status !== 'OPEN'))
            history.push({ status: rec.status, date: rec.status === 'DONE' && (!prev || prev.status !== 'DONE') ? rec.done : today(), by: currentUser, note, at: Date.now() });
          else if (prev && rec.status === 'DONE' && prev.done !== rec.done) {
            for (let i = history.length - 1; i >= 0; i--) if (history[i].status === 'DONE') { history[i] = Object.assign({}, history[i], { date: rec.done }); break; }
          }
          rec.history = history;
          if (prev) {
            const list = changesOf(prev, rec);
            rec.changes = (prev.changes || []).concat(list.length ? { at: Date.now(), by: currentUser, list } : []).slice(-100);
          }
          if (!rec.id) { rec.createdBy = currentUser; rec.createdAt = Date.now(); rec.changes = []; d.seq = Math.max(d.seq || 0, ...d.items.map(x => +x.id.slice(3) || 0)) + 1; rec.id = 'AL-' + String(d.seq).padStart(3, '0'); d.items.push(rec); return; }
          const i = d.items.findIndex(x => x.id === rec.id);
          if (i < 0 || (d.items[i].u || 0) !== before) throw new Error('Item ini sudah diubah atau dihapus pengguna lain. Batalkan lalu buka lagi.');
          d.items[i] = rec;
        });
        showToast('Item Action Log tersimpan.'); S.dirty = false; S.edit = null; render();
      } catch (e) { showToast('Gagal menyimpan: ' + e.message); save.disabled = false; save.textContent = 'Simpan'; }
    };
    const del = v.querySelector('[data-del]');
    if (del) del.onclick = async () => { if (await removeItem(it.id, del)) { S.dirty = false; S.edit = null; render(); } };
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
        close(); form();
      });
    };
    box.querySelector('[data-q]').oninput = draw;
    draw();
  }

  /* ---------- tab Info Proyek dan Handover ---------- */
  function actionBar(p) {
    const doc = docOf(TYPE, p.key);
    return `<div class="pd-bar"><span class="pd-state" id="alState">${doc ? 'Tersimpan ' + h(doc.updatedAt) : 'Belum pernah disimpan'}</span>
      ${btn('data-exp="pdf"', IC.pdf + ' Ekspor PDF')}${btn('data-exp="xlsx"', IC.xls + ' Ekspor Excel')}${btn('data-back', IC.back + ' Kembali')}${canEdit(p) ? btn((S.tab === 'hand' ? 'data-save' : 'data-flush') + ' disabled', IC.save + ' Simpan', 'btn-primary') : ''}</div>`;
  }
  // bentuk baku isian Handover: kosong, false, dan "Open" dianggap sama dengan belum diisi
  const handNorm = d => JSON.stringify([[0, 1, 2, 3].map(i => { const q = d.qp[i] || {}; return [q.status && q.status !== 'Open' ? q.status : '', q.date || '', q.note || '']; }),
    CHECKS.map((c, i) => !!(d.hand.checks || [])[i]), SIGN.map((r, i) => (d.hand.dates || [])[i] || '')]);
  function bindDraft(p, draft, apply) {
    const v = view(), orig = handNorm(draft), save = v.querySelector('[data-save]');
    v.querySelectorAll('[data-set]').forEach(el => el.oninput = el.onchange = () => {
      const path = el.dataset.set.split('|'), last = path.pop();
      let o = draft; path.forEach(k => o = o[k] || (o[k] = {}));
      const val = el.type === 'checkbox' ? el.checked : el.value;
      if (o[last] === val) return;
      o[last] = val; S.dirty = handNorm(draft) !== orig;
      if (save) save.disabled = !S.dirty;
      $('alState').textContent = S.dirty ? 'Ada perubahan yang belum disimpan' : 'Tidak ada perubahan';
    });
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
  /* setiap isian langsung tersimpan saat pengguna meninggalkan field; antre agar tidak saling menimpa */
  let queue = Promise.resolve();
  function autoSave(p, apply, contacts, done) {
    const say = t => { const el = $('alState'); if (el && S.key === p.key) el.textContent = t; };
    S.saving++; say('Menyimpan...');
    queue = queue.then(() => commit(p, apply, true, contacts)).then(
      () => { S.saving--; if (!S.saving) say('Semua perubahan tersimpan'); if (done) done(true); },
      e => { S.saving--; say('Gagal menyimpan'); showToast('Gagal menyimpan: ' + e.message); if (done) done(false); });
  }
  window.addEventListener('beforeunload', e => { if (S.saving) { e.preventDefault(); e.returnValue = ''; } });
  function infoTab() {
    const p = proj(), data = dataOf(p.key), dis = canEdit(p) ? '' : 'disabled', adm = canEdit(p) && isSuperAdmin ? '' : 'disabled';
    const input = (path, val, extra, lock) => `<input type="text" class="al-in" data-set="${path}" value="${h(val)}" ${lock === undefined ? dis : lock} ${extra || ''}>`;
    const area = (path, val, label) => `<textarea data-set="${path}" aria-label="${label}" ${adm}>${h(val)}</textarea>`;
    const c = charter(p), miss = missingLinks(p, data), lockTag = isSuperAdmin ? '' : '<span class="al-tag">Hanya admin</span>';
    const linkRow = (n, i) => {
      const auto = autoLink(p, i), u = auto || data.info.links[i] || '';
      const open = /^https?:\/\//.test(u) ? ` <a href="${h(u)}" target="_blank" rel="noopener">Buka</a>` : '';
      return `<tr><td>${n}${auto ? '<span class="al-tag">e-Monitoring</span>' : ' <span class="al-late" title="Wajib diisi">*</span>'}${open}</td><td>${auto ? `<div class="al-v">${h(auto)}</div>`
        : input('info|links|' + i, u, `class="al-in ${u ? '' : 'al-missing'}" placeholder="Wajib: tempel tautan https://" aria-label="Tautan ${n}"`).replace('class="al-in" ', '')}</td></tr>`;
    };
    shell(`${card('Data pesawat & proyek', `<div class="al-grid">${facts(p, data).map(([label, val, src, key]) => `<div class="al-f"><span>${label}${src ? `<span class="al-tag">${src}</span>` : ''}</span>${src ? `<div class="al-v">${label === 'WO Number' && !val ? '<span class="al-late">Wajib diisi di Daily Report</span>' : h(val)}</div>` : input('info|' + key, val, `aria-label="${label}"`)}</div>`).join('')}</div>`)}
      ${card('Tim proyek & stakeholder', `<div class="table-container"><table class="adm-table"><thead><tr><th>Peran</th><th>Nama</th><th>Email</th><th>No. HP</th></tr></thead><tbody>${team(p, data).map(m => m.auto ? `<tr><td>${m.role}<span class="al-tag">Charter</span></td><td><b>${h(m.name)}</b></td><td>${h(m.email)}</td><td>${h(m.phone)}</td></tr>`
        : `<tr data-role="${m.key}"><td>${m.role}</td><td>${input(`info|roles|${m.key}|name`, m.name, `list="alEmp" placeholder="Pilih nama" aria-label="Nama ${m.role}"`)}</td><td data-email>${h(m.email)}</td><td>${input(`info|roles|${m.key}|phone`, m.phone, `inputmode="tel" aria-label="No. HP ${m.role}"`)}</td></tr>`).join('')}</tbody></table></div>
        <datalist id="alEmp">${S.emp.map(e => `<option value="${h(e.name)}">${h(e.title || '')}</option>`).join('')}</datalist>`, c ? 'Baris berlabel Charter diambil dari Project Charter. Baris lain dipilih dari database pegawai; email terisi otomatis.' : 'Project Charter proyek ini belum diisi. Isi di menu Project Charter agar tim terisi otomatis.')}
      ${card('Kontrol dokumen (QP 209-05)', `<div class="al-grid"><label class="al-f al-wide"><span>Referensi prosedur${lockTag}</span>${area('info|ref', refText(data), 'Referensi prosedur')}</label><label class="al-f al-wide"><span>Catatan arsip Drive${lockTag}</span>${area('info|archive', archiveText(data), 'Catatan arsip Drive')}</label><div class="al-f"><span>Pemegang dokumen<span class="al-tag">Otomatis</span></span><div class="al-v">${h([who(p, data, 'Project Owner'), who(p, data, 'Project Leader')].filter(Boolean).join(', '))}</div></div></div>`)}
      ${card('Tautan referensi file proyek', `<div class="table-container"><table class="adm-table"><thead><tr><th>Dokumen / folder</th><th>Tautan</th></tr></thead><tbody>${LINKS.map(linkRow).join('')}</tbody></table></div>`, `<span id="alMiss">${miss ? miss + ' tautan wajib belum diisi.' : 'Semua tautan sudah terisi.'}</span>`)}
`);
    // isian tersimpan sendiri saat pindah field; Simpan aktif hanya selama masih ada yang belum terkirim
    const flush = view().querySelector('[data-flush]'), typing = new Set(), invalid = new Set(), failed = new Map();
    const sync = () => {
      if (!flush || !flush.isConnected) return;
      S.dirty = !!(typing.size || invalid.size || failed.size);
      flush.disabled = !S.dirty && !S.saving;
      if (S.dirty && !S.saving) $('alState').textContent = failed.size ? 'Gagal menyimpan' : 'Ada perubahan yang belum disimpan';
    };
    const send = (id, apply, contacts) => {
      failed.delete(id);
      autoSave(p, apply, contacts, ok => { if (!ok) failed.set(id, [apply, contacts]); sync(); });
      sync();
    };
    if (flush) flush.onclick = () => {
      if (document.activeElement && view().contains(document.activeElement)) document.activeElement.blur();
      if (invalid.size) { showToast('Tautan harus diawali https:// dan tanpa spasi.'); return; }
      [...failed].forEach(([id, [apply, contacts]]) => send(id, apply, contacts));
      queue.then(() => { if (!failed.size) showToast('Action Log tersimpan.'); });
    };
    view().querySelectorAll('[data-set]').forEach(el => el.oninput = () => { typing.add(el.dataset.set); sync(); });
    view().querySelectorAll('[data-set]').forEach(el => el.onchange = () => {
      const path = el.dataset.set.split('|'), val = el.value.trim(), contacts = [];
      typing.delete(el.dataset.set); invalid.delete(el.dataset.set);
      let apply;
      if (path[1] === 'links') {
        if (val && !/^https?:\/\/\S+$/.test(val)) { el.classList.add('al-missing'); invalid.add(el.dataset.set); sync(); showToast('Tautan harus diawali https:// dan tanpa spasi.'); return; }
        el.classList.toggle('al-missing', !val);
        data.info.links[path[2]] = val;
        const n = missingLinks(p, data); $('alMiss').textContent = n ? n + ' tautan wajib belum diisi.' : 'Semua tautan sudah terisi.';
        apply = d => { d.info.links[path[2]] = val; };
      } else if (path[1] === 'roles') {
        const key = path[2], tr = el.closest('[data-role]'), nameEl = tr.querySelector('[data-set$="|name"]'), phoneEl = tr.querySelector('[data-set$="|phone"]');
        const name = nameEl.value.trim(), e = empOf(name);
        if (path[3] === 'name') { phoneEl.value = S.contacts[contactKey(name)] || ''; tr.querySelector('[data-email]').textContent = (e && e.email) || ''; }
        const rec = { name: e ? e.name : name, email: (e && e.email) || '', phone: phoneEl.value.trim() };
        if (path[3] === 'phone' && rec.name && rec.phone) contacts.push({ key: contactKey(rec.name), name: rec.name, phone: rec.phone });
        apply = d => { d.info.roles[key] = rec; };
      } else apply = d => { d.info[path[1]] = val; };
      send(el.dataset.set, apply, contacts);
    });
  }
  const solveStats = items => { const n = items.map(solveDays).filter(v => v != null); return { done: n.length, avg: n.length ? (n.reduce((a, b) => a + b, 0) / n.length).toFixed(1) : '-', max: n.length ? Math.max(...n) : '-' }; };
  function solveTable(items) {
    if (!items.length) return '<div class="table-empty">Belum ada item.</div>';
    return `<div class="al-scroll"><table class="al-t"><thead><tr><th>ID</th><th style="min-width:280px">Problem</th><th>Dicatat</th><th>In progress</th><th>Pending</th><th>Selesai</th><th>Lama selesai</th></tr></thead><tbody>${items.map(it => { const n = solveDays(it);
      return `<tr><td>${h(it.id)}</td><td style="max-width:360px"><div class="al-clip">${h(it.problem)}</div></td><td>${dmy(it.date)}</td><td>${dmy(firstDate(it, 'IN PROGRESS'))}</td><td>${dmy(firstDate(it, 'PENDING'))}</td><td>${it.status === 'DONE' ? dmy(it.done) : ''}</td><td>${it.status === 'DONE' && n == null ? 'Selesai, tanggal tidak tercatat' : n == null ? `<span class="${late(it) ? 'al-late' : ''}">Belum selesai (${diff(today(), it.date)} hari berjalan)</span>` : `<b>${n} hari</b>`}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  // batang peringkat: hanya yang ada isinya, sisanya diringkas satu baris
  function rankCard(title, items, keys, field) {
    const all = count(items, keys, field), hit = all.filter(x => x[1]).sort((a, b) => b[1] - a[1]), max = hit.length ? hit[0][1] : 1;
    const none = items.length - all.reduce((a, x) => a + x[1], 0), zero = all.filter(x => !x[1]).map(x => x[0]);
    const note = [none ? `${none} item belum diisi` : '', hit.length && zero.length ? `Tanpa temuan: ${zero.join(', ').toLowerCase()}` : ''].filter(Boolean).join('. ');
    return `<div class="al-panel"><h3>${title}</h3>${hit.length ? `<ol class="al-rank">${hit.map(([k, n], x) => `<li class="${x ? '' : 'top'}" title="${h(k)}: ${n} dari ${items.length} item"><span class="al-rl">${h(k)}</span><span class="al-rv"><b>${n}</b> ${Math.round(n / items.length * 100)}%</span><span class="al-rt"><i style="width:${n / max * 100}%"></i></span></li>`).join('')}</ol>` : '<div class="al-none">Belum ada data.</div>'}${note ? `<p class="al-foot">${h(note)}</p>` : ''}</div>`;
  }
  function overview(items) {
    const x = stats(items), s = solveStats(items), pct = x.total ? Math.round(x.done / x.total * 100) : 0;
    const parts = [['Open', x.open, ST.OPEN[1]], ['In progress', x.prog, ST['IN PROGRESS'][1]], ['Pending', x.pend, ST.PENDING[1]], ['Done', x.done, ST.DONE[1]]];
    const kpi = (label, value, unit, sub, cls) => `<div class="al-kpi ${cls || ''}"><span>${label}</span><b>${value}<small>${unit}</small></b><em>${sub}</em></div>`;
    return `<div class="al-top">
      <div class="al-hero"><span class="al-eyebrow">Penyelesaian action plan</span><div class="al-big"><b>${pct}<small>%</small></b><em>${x.done} dari ${x.total} item selesai</em></div>
        <div class="al-stack" role="img" aria-label="${parts.map(p => `${p[0]} ${p[1]}`).join(', ')}">${parts.filter(p => p[1]).map(p => `<i style="flex:${p[1]};background:${p[2]}" title="${p[0]}: ${p[1]}"></i>`).join('')}</div>
        <ul class="al-key">${parts.map(p => `<li><i style="background:${p[2]}"></i>${p[0]}<b>${p[1]}</b></li>`).join('')}</ul></div>
      ${kpi('Overdue', x.late, ' item', x.late ? 'Lewat due date, belum selesai' : 'Tidak ada yang terlambat', x.late ? 'bad' : '')}
      ${kpi('Rata-rata selesai', s.avg, ' hari', s.done ? `Terlama ${s.max} hari` : 'Belum ada item selesai')}
      ${kpi('Di Activity Plan', x.ctrl, ' item', `dari ${x.total} item`)}
      ${kpi('Masuk PPR', x.ppr, ' item', `dari ${x.total} item`)}</div>`;
  }
  function picaTab() {
    const p = proj(), data = dataOf(p.key), rows = data.items.filter(i => i.ppr === 'Yes'), s = solveStats(data.items);
    const cols = ['id', 'stage', 'source', 'problem', 'cat', 'detail', 'action', 'pic', 'status', 'preventive'].map(k => COLS.find(c => c[0] === k));
    if (!data.items.length) {
      shell(`${overview(data.items)}<div class="al-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg><h3>Belum ada item untuk dianalisis</h3><p>Grafik root cause, impact, dan lama penyelesaian muncul setelah item pertama dicatat.</p>${canEdit(p) ? btn('data-add', '+ Tambah item', 'btn-primary') : ''}</div>`);
      return;
    }
    shell(`${overview(data.items)}<div class="al-two">${rankCard('Root cause category', data.items, Object.keys(REF.cause), 'cat')}${rankCard('Impact status', data.items, REF.impact, 'impact')}</div>
      ${card('Lama penyelesaian masalah', solveTable(data.items), `${s.done} selesai · rata-rata ${s.avg} hari · terlama ${s.max} hari`)}
      ${card(`Rekapitulasi PICA (${rows.length} item masuk PPR)`, rows.length ? `<div class="al-scroll"><table class="al-t"><thead><tr>${cols.map(c => `<th style="min-width:${c[2]}px">${h(c[1])}</th>`).join('')}</tr></thead><tbody>${rows.map(it => `<tr>${cols.map(c => `<td style="max-width:${c[2] + 20}px">${cellHtml(it, c[0], p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="table-empty">Belum ada item yang masuk PPR.</div>')}`);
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
      ${card('Checklist kepatuhan QP 209-05 (4 titik)', `<div class="table-container"><table class="adm-table"><thead><tr><th>Fase</th><th>Ketentuan</th><th>PIC</th><th>Status</th><th>Tanggal</th><th>Bukti / catatan</th></tr></thead><tbody>${QP.map(([fase, par, ket, pic], i) => `<tr><td><b>${fase}</b><div class="section-hint">${par}</div></td><td>${h(ket)}</td><td>${pic}</td><td><select class="al-in" style="min-width:120px" data-set="qp|${i}|status" aria-label="Status ${fase}" ${dis}>${['Open', 'In Progress', 'Done'].map(o => `<option ${data.qp[i].status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></td><td>${input(`qp|${i}|date`, data.qp[i].date, 'date', 'Tanggal ' + fase)}</td><td>${input(`qp|${i}|note`, data.qp[i].note, 'text', 'Bukti ' + fase)}</td></tr>`).join('')}</tbody></table></div>`)}`);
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
    // dua tautan per baris agar ringkasan muat dalam satu halaman
    const linkCell = i => i < LINKS.length ? `<td>${LINKS[i]}</td><td class="br">${h(linkOf(p, data, i)) || '<span class="late">Belum diisi</span>'}</td>` : '<td></td><td></td>';
    const links = Array.from({ length: Math.ceil(LINKS.length / 2) }, (_, r) => `<tr>${linkCell(r * 2)}${linkCell(r * 2 + 1)}</tr>`).join('');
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
        <h2>Kontrol dokumen</h2>${tbl(['Item', 'Keterangan'], `<tr><td>Referensi prosedur</td><td>${h(refText(data))}</td></tr><tr><td>Catatan arsip Drive</td><td>${h(archiveText(data))}</td></tr>`, [28, 72])}<h2>Tautan referensi</h2>${tbl(['Dokumen', 'Tautan', 'Dokumen', 'Tautan'], links, [18, 32, 18, 32])}</div>
      <div class="pg">${head('Analisis PICA')}<div class="charts"><div class="box"><h2>Root cause category</h2>${g.cause}</div><div><div class="box donut"><h2>Status action plan</h2>${g.status}</div><div style="height:10px"></div><div class="box"><h2>Impact status</h2>${g.impact}</div></div></div></div>
      <div class="pg">${head('Action Log')}${tbl(['ID / Stage', 'Source / Ref', 'Problem / Highlight', 'Root Cause', 'Corrective Action Plan', 'PIC', 'Jadwal', 'Status / Impact'], itemRows, [8, 10, 22, 12, 23, 8, 8, 9])}</div>
      <div class="pg">${head('Timeline & Lama Penyelesaian')}<p>Selesai: <b>${solveStats(data.items).done}</b> dari ${data.items.length} item · Rata-rata <b>${solveStats(data.items).avg}</b> hari · Terlama <b>${solveStats(data.items).max}</b> hari</p>${tbl(['ID', 'Problem', 'Timeline status', 'Status', 'Lama selesai'], data.items.map(it => { const n = solveDays(it); return `<tr><td><b>${h(it.id)}</b></td><td class="pre">${h(it.problem)}</td><td class="pre">${h(events(it).map(eventText).join('\n'))}</td><td>${pill(it.status)}</td><td>${it.status === 'DONE' && n == null ? 'Selesai, tanggal tidak tercatat' : n == null ? 'Belum selesai<br>' + diff(today(), it.date) + ' hari berjalan' : '<b>' + n + ' hari</b>'}</td></tr>`; }).join('') || '<tr><td colspan="5">Belum ada item.</td></tr>', [6, 40, 34, 9, 11])}</div>
      <div class="pg">${head('Serah Terima ke Planner (PPR)')}<p>Total issue: <b>${data.items.length}</b> · Masuk PPR: <b>${rows.length}</b></p>
        ${tbl(['ID', 'Problem', 'Root Cause', 'Corrective Action', 'Status', 'Preventive / Lesson Learned'], rows.map(it => `<tr><td><b>${h(it.id)}</b></td><td class="pre">${h(it.problem)}</td><td>${h(it.cat)}</td><td class="pre">${h(it.action)}</td><td>${pill(it.status)}</td><td class="pre">${h(it.preventive)}</td></tr>`).join('') || '<tr><td colspan="6">Belum ada item.</td></tr>', [6, 27, 11, 27, 9, 20])}
        <h2>Checklist kelengkapan (par. 3.2.14)</h2>${tbl(['Item', 'PIC', 'Sudah'], CHECKS.map(([t, pic], i) => `<tr><td>${i + 1}. ${h(t)}</td><td>${pic}</td><td class="ck">${data.hand.checks[i] ? '&#10003;' : ''}</td></tr>`).join(''), [70, 22, 8])}
        <h2>Checklist kepatuhan QP 209-05</h2>${tbl(['Fase', 'Ketentuan', 'PIC', 'Status', 'Tanggal', 'Bukti / catatan'], QP.map(([fase, par, ket, pic], i) => { const q = data.qp[i] || {}; return `<tr><td><b>${fase}</b><br>${par}</td><td>${h(ket)}</td><td>${pic}</td><td>${h(q.status || 'Open')}</td><td>${dmy(q.date)}</td><td>${h(q.note)}</td></tr>`; }).join(''), [14, 34, 13, 9, 10, 20])}
        <div style="break-inside:avoid"><h2>Sign-off</h2><table class="sign"><thead><tr>${SIGN.map(s => `<th>${s}</th>`).join('')}</tr></thead><tbody><tr>${names.map((n, i) => `<td style="vertical-align:bottom;text-align:center"><b>${h(n) || '(                              )'}</b><br>Tanggal: ${dmy(data.hand.dates[i]) || '..................'}</td>`).join('')}</tr></tbody></table></div></div>
      ${changeRows(data).length ? `<div class="pg">${head('Riwayat Perubahan')}${tbl(['Waktu', 'Oleh', 'ID', 'Perubahan'], changeRows(data).map(r => `<tr><td>${h(stamp(r.at))}</td><td>${h(r.by)}</td><td><b>${h(r.id)}</b></td><td class="rm">${h(r.text)}</td></tr>`).join(''), [13, 15, 7, 65])}</div>` : ''}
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
    r++; section(ws, r++, 'Kontrol dokumen'); [['Referensi prosedur', refText(data)], ['Catatan arsip Drive', archiveText(data)]].forEach(([l, v]) => { row(ws, r, [l, safe(v)], [1, 3]); ws.getRow(r).height = 30; r++; });
    r++; section(ws, r++, 'Checklist kepatuhan QP 209-05'); head(ws, r++, ['Fase', 'Ketentuan', 'PIC', 'Status', 'Tanggal', 'Bukti / catatan'], [1, 1, 1, 1, 1, 1]);
    QP.forEach(([fase, par, ket, pic], i) => { const q = data.qp[i] || {}; row(ws, r, [`${fase} (${par})`, ket, pic, q.status || 'Open', d(q.date), safe(q.note || '')]); ws.getCell(r, 5).numFmt = 'dd mmm yyyy'; r++; });
    r++; section(ws, r++, 'Tautan referensi'); head(ws, r++, ['Dokumen / folder', 'Tautan'], [1, 5]);
    LINKS.forEach((n, i) => { const u = linkOf(p, data, i); row(ws, r, [n, /^https:\/\//.test(u) ? { text: u, hyperlink: u } : safe(u)], [1, 5]); r++; });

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

    /* 5. Timeline */
    ws = setup('5. Timeline & Durasi', [9, 50, 13, 56, 13, 13, 13, 14], true);
    title(ws, 'TIMELINE STATUS & LAMA PENYELESAIAN', 8);
    head(ws, 4, ['ID', 'Problem', 'Date Raised', 'Timeline status', 'Status', 'Actual Done Date', 'Lama selesai (hari)', 'Berjalan (hari)']);
    items.forEach((it, i) => { const n = 5 + i, ev = events(it).map(eventText), days = solveDays(it);
      row(ws, n, [it.id, safe(it.problem), d(it.date), safe(ev.join('\n')), it.status, it.status === 'DONE' ? d(it.done) : '',
        { formula: `IF(F${n}="","",F${n}-C${n})`, result: days == null ? '' : days }, { formula: `IF(AND(F${n}="",E${n}<>"DONE"),TODAY()-C${n},"")`, result: days == null && it.status !== 'DONE' ? diff(today(), it.date) : '' }]);
      ws.getCell(n, 3).numFmt = ws.getCell(n, 6).numFmt = 'dd mmm yyyy';
      ws.getRow(n).height = Math.min(220, 13 * Math.max(2, Math.ceil(it.problem.length / 50), ev.reduce((a, t) => a + Math.ceil(t.length / 56), 0)) + 4); });
    ws.views = [{ state: 'frozen', ySplit: 4, showGridLines: false }];
    ws.pageSetup.printTitlesRow = '4:4';

    const hist = changeRows(data);
    ws = setup('6. Riwayat Perubahan', [20, 24, 10, 100], true);
    title(ws, 'RIWAYAT PERUBAHAN ITEM', 4);
    head(ws, 4, ['Waktu', 'Oleh', 'ID', 'Perubahan']);
    hist.forEach((r, i) => { row(ws, 5 + i, [stamp(r.at), safe(r.by || ''), r.id, safe(r.text)]); ws.getRow(5 + i).height = 13 * Math.max(1, Math.ceil(r.text.length / 100)) + 4; });
    ws.views = [{ state: 'frozen', ySplit: 4, showGridLines: false }];
    ws.pageSetup.printTitlesRow = '4:4';

    /* 7. Referensi */
    ws = setup('7. Referensi & Dropdown', [20, 22, 28, 16, 22, 34, 70]);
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
