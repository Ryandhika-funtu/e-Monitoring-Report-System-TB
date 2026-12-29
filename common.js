/* Dipakai semua menu: dialog konfirmasi, peringatan isian belum disimpan, dan WO Number terpusat. */
(function () {
  const $ = id => document.getElementById(id);
  const h = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loggedIn = () => typeof currentEmpid !== 'undefined' && !!currentEmpid;

  document.head.insertAdjacentHTML('beforeend', `<style>
  .tb-ask{z-index:100000!important;padding:16px}
  .tb-ask .modal-box{max-width:420px;width:100%;text-align:center}
  .tb-ask h3{margin:0 0 8px;color:var(--navy)}.tb-ask p{margin:0 0 20px;color:var(--muted);line-height:1.6}
  .tb-ask .tb-ask-btn{display:flex;flex-wrap:wrap-reverse;gap:10px}
  .tb-ask button{flex:1 1 160px;margin:0;justify-content:center;min-height:42px}
  </style>`);

  /* ---------- dialog ---------- */
  let asking = null;
  window.tbConfirm = o => {
    if (asking) return asking;
    asking = new Promise(done => {
      const box = document.createElement('div');
      box.className = 'modal-overlay tb-ask';
      box.innerHTML = `<div class="modal-box" role="alertdialog" aria-modal="true"><h3>${h(o.title)}</h3><p>${h(o.text)}</p>
        <div class="tb-ask-btn"><button type="button" class="btn-small btn-secondary" data-no>${h(o.no)}</button><button type="button" class="btn-small btn-primary" data-yes>${h(o.yes)}</button></div></div>`;
      const close = v => { box.remove(); asking = null; done(v); };
      box.querySelector('[data-yes]').onclick = () => close(!!o.yesValue);
      box.querySelector('[data-no]').onclick = () => close(!o.yesValue);
      box.onkeydown = e => { if (e.key === 'Escape') close(false); };
      document.body.appendChild(box);
      box.querySelector('[data-yes]').focus();
    });
    return asking;
  };
  /* tombol utama selalu pilihan yang aman: tetap di halaman */
  const askLeave = () => window.tbConfirm({ title: 'Tinggalkan halaman isian ini?', text: 'Perubahan yang belum Anda simpan akan hilang.', yes: 'Tetap di Halaman', no: 'Tinggalkan Halaman', yesValue: false });

  /* ---------- form yang dipantau ---------- */
  const hide = id => () => { $(id).style.display = 'none'; };
  const closePage = () => confirmCancel();
  const FORMS = {
    inputPage: closePage, dailyMenuFormPage: closePage, ganttFormContainer: closePage,
    mrmUpdateModal: hide('mrmUpdateModal'), trackingUpdateModal: hide('trackingUpdateModal'),
    defineStatusModal: hide('defineStatusModal'), defineMaterialStatusModal: hide('defineMaterialStatusModal'),
    missingPricesModal: hide('missingPricesModal'), admAccessModal: hide('admAccessModal'), admResetModal: hide('admResetModal')
  };
  const dirty = new Set();
  const shown = id => { const el = $(id); return !!el && el.getClientRects().length > 0; };
  const openForms = () => Object.keys(FORMS).filter(shown);
  const isDirty = () => openForms().some(id => dirty.has(id)) || !!(window.pdDirty && window.pdDirty());
  window.tbDirty = isDirty;
  function discard() {
    openForms().forEach(id => { dirty.delete(id); FORMS[id](); });
    if (window.pdDiscard) window.pdDiscard();
  }
  const formOf = t => t && t.closest && Object.keys(FORMS).find(id => t.closest('#' + id));
  const mark = e => {
    const t = e.target, id = formOf(t);
    if (!id || !e.isTrusted || t.type === 'search' || t.id === 'g_revision_dropdown' || t.readOnly) return;
    dirty.add(id);
  };
  ['input', 'change', 'drop'].forEach(n => document.addEventListener(n, mark, true));
  /* tombol yang mengubah isi (tambah, hapus, salin, reset baris) */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'), id = formOf(b);
    if (id && e.isTrusted && /(^\s*[+×✕🗑])|add|tambah|hapus|delete|remove|salin|copy today|reset/i.test((b.textContent || '') + ' ' + (b.title || ''))
      && !/clipboard/i.test(b.textContent)) dirty.add(id);
  }, true);
  /* form yang sudah ditutup (tersimpan atau dibatalkan) tidak lagi dianggap berubah */
  const watch = new MutationObserver(list => list.forEach(m => { if (m.target.style.display === 'none') dirty.delete(m.target.id); }));
  Object.keys(FORMS).forEach(id => { if ($(id)) watch.observe($(id), { attributes: true, attributeFilter: ['style'] }); });

  /* ---------- menu sidebar dan logout ---------- */
  let passing = false;
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.app-sidebar .nav-btn, #btnLogout');
    if (!b || passing || !isDirty()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    askLeave().then(leave => {
      if (!leave) return;
      discard(); passing = true; b.click(); passing = false;
    });
  }, true);

  window.addEventListener('beforeunload', e => { if (loggedIn() && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- tombol Back browser ---------- */
  const arm = () => { if (loggedIn() && !(history.state && history.state.tb)) history.pushState({ tb: 1 }, ''); };
  document.addEventListener('pointerdown', arm, true);
  document.addEventListener('keydown', arm, true);
  window.addEventListener('popstate', () => {
    if (!loggedIn() || (history.state && history.state.tb)) return;
    const stay = () => history.pushState({ tb: 1 }, '');
    const open = openForms().length || (window.pdOpen && window.pdOpen());
    if (isDirty()) { stay(); askLeave().then(leave => { if (leave) discard(); }); return; }
    if (open) { stay(); discard(); return; }
    const active = document.querySelector('.app-sidebar .nav-btn.active');
    if (active && active.id !== 'tabDashboard') { stay(); switchTab('dashboard'); return; }
    history.back();
  });

  /* ---------- WO Number: satu nilai per Revision, diisi di Daily Report ---------- */
  const WO = { map: null, at: 0, busy: false };
  WO.get = rev => { const x = WO.map && WO.map[String(rev || '').trim()]; return x ? x.wo : ''; };
  WO.tag = rev => WO.get(rev) ? `<div class="ac-sub">WO ${h(WO.get(rev))}</div>` : '';
  WO.load = force => {
    if (!loggedIn() || WO.busy || (!force && Date.now() - WO.at < 60000)) return;
    WO.busy = true;
    google.script.run.withSuccessHandler(r => {
      WO.busy = false;
      if (!r || !r.status) return;
      WO.map = r.wo; WO.at = Date.now(); WO.refresh();
    }).withFailureHandler(() => { WO.busy = false; }).pdGetWO();
  };
  WO.refresh = () => {
    const f = $('f_WO Number'), rev = $('f_Revision');
    if (f && rev && !f.dataset.touched) f.value = WO.get(rev.value);
    const g = $('g_wo');
    if (g && WO.get($('g_revision').value)) g.value = WO.get($('g_revision').value);
    if (shown('dashboardBody')) renderDashboardTable();
    if (shown('ganttTableBody')) renderGanttTable();
  };
  WO.save = (rev, ac, wo) => {
    rev = String(rev || '').trim(); wo = String(wo || '').trim();
    if (!rev || wo === WO.get(rev)) return;
    const old = WO.map && WO.map[rev];
    google.script.run.withSuccessHandler(r => {
      if (!r || !r.status) { showToast('WO Number gagal disimpan: ' + ((r && r.msg) || 'coba lagi.')); return; }
      WO.map = WO.map || {}; WO.map[rev] = { wo, at: r.updatedAt }; WO.refresh();
    }).withFailureHandler(e => showToast('WO Number gagal disimpan: ' + (e && e.message)))
      .pdSave('wo', rev, ac, '', { wo }, old ? old.at : '', []);
  };
  document.addEventListener('input', e => { if (e.target.id === 'f_WO Number') e.target.dataset.touched = '1'; });
  window.tbWo = WO;
  const first = setInterval(() => {
    if (WO.map) return clearInterval(first);
    if (loggedIn() && typeof globalData !== 'undefined' && globalData.length) WO.load();
  }, 3000);
})();
