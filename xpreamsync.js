/* Sync Xpream: upload massal project aktif lewat ekstensi Chrome "e-Monitoring Sync Xpream". Hanya untuk satu akun. */
(function () {
  const OWNER_EMPID = '583453';
  const LABEL = { JOBCARD: 'Jobcard', MDR: 'MDR', MRM: 'MRM' };
  const isOwner = () => typeof currentEmpid !== 'undefined' && String(currentEmpid) === OWNER_EMPID;
  let running = false, stopped = false, seq = 0;

  function ask(msg, timeoutMs) {
    return new Promise((resolve, reject) => {
      const id = 'x' + (++seq);
      const timer = setTimeout(() => done(() => reject(new Error('Ekstensi tidak menjawab'))), timeoutMs);
      const listen = e => { if (e.source === window && e.data && e.data.source === 'xpsync' && e.data.id === id) done(() => resolve(e.data)); };
      const done = next => { clearTimeout(timer); window.removeEventListener('message', listen); next(); };
      window.addEventListener('message', listen);
      window.postMessage(Object.assign({ source: 'emon', id: id }, msg), location.origin);
    });
  }
  async function pull(kind, rev) {
    const columns = kind === 'INFO' ? [] : [].concat(...Object.values(XPREAM_COLS[kind]));
    const res = await ask({ type: 'PULL', kind: kind, rev: rev, columns: columns }, 240000);
    if (res.error === 'LOGIN') { stopped = true; throw new Error('Belum login di Xpream. Login dulu lalu ulangi Sync.'); }
    if (res.error) throw new Error(res.error);
    return res;
  }
  const save = (action, payload) => new Promise((resolve, reject) => {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[action](payload);
  });

  // Project aktif, beserta jenis data yang bersumber Xpream. Sumber Google Sheet tidak disentuh.
  function plan() {
    const seen = new Set(), list = [];
    globalData.forEach(row => {
      const rev = String(row.fullRow[10] || '').trim(), ac = String(row.fullRow[3] || '').trim(), key = rev + '_' + ac;
      if (!/^\d+$/.test(rev) || !ac || seen.has(key)) return;
      seen.add(key);
      const plat = (map, k) => (map[k] || {}).platform || '';
      const trkOnSheet = ['JOBCARD', 'MDR'].some(t => plat(trackingConfigMap, key + '_' + t) === 'Google Sheet');
      const types = [], skipped = [];
      ['JOBCARD', 'MDR', 'MRM'].forEach(t => {
        const p = t === 'MRM' ? plat(materialConfigMap, key) : plat(trackingConfigMap, key + '_' + t);
        const skip = p === 'Google Sheet' || (t !== 'MRM' && !p && trkOnSheet);
        (skip ? skipped : types).push(t);
      });
      list.push({ rev, ac, key, types, skipped });
    });
    return list;
  }

  function panel() {
    let box = document.getElementById('xpSyncPanel');
    if (box) box.remove();
    box = document.createElement('div');
    box.id = 'xpSyncPanel';
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;width:min(430px,calc(100vw - 32px));background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.2);z-index:99999;padding:12px;font-size:12px;';
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b id="xpTitle">Sync Xpream</b><button type="button" class="btn-small btn-secondary" id="xpStop" style="margin:0">Stop</button></div><div id="xpLog" style="max-height:260px;overflow:auto;margin-top:8px;line-height:1.6"></div>';
    document.body.appendChild(box);
    const title = box.querySelector('#xpTitle'), log = box.querySelector('#xpLog'), btn = box.querySelector('#xpStop');
    btn.onclick = () => {
      if (!running) return box.remove();
      stopped = true; btn.disabled = true; btn.textContent = 'Menghentikan...';
    };
    return {
      title: t => title.textContent = t,
      line: (text, color) => {
        const div = document.createElement('div');
        div.textContent = text; div.style.color = color || '#334155';
        log.appendChild(div); log.scrollTop = log.scrollHeight;
      },
      end: () => { btn.disabled = false; btn.textContent = 'Tutup'; }
    };
  }

  async function run() {
    if (!isOwner() || running) return;
    try { await ask({ type: 'PING' }, 3000); }
    catch (e) { return showToast('Ekstensi "e-Monitoring Sync Xpream" belum terpasang atau halaman belum di-refresh.'); }
    const only = prompt('Sync Xpream\n\nKetik registrasi untuk satu project saja (contoh: PK-GPV), atau kosongkan untuk semua project aktif.', '');
    if (only === null) return;
    const pick = only.trim().toUpperCase();
    const list = plan().filter(p => !pick || p.ac.toUpperCase() === pick);
    if (pick && !list.length) return showToast(`${pick} tidak ada di daftar project aktif.`);
    const total = list.reduce((n, p) => n + p.types.length, 0);
    if (!total) return showToast('Tidak ada project aktif yang bersumber Xpream.');
    if (!confirm(`Sync Xpream: ${total} data dari ${list.filter(p => p.types.length).length} project aktif akan ditimpa. Sumber Google Sheet dilewati.\n\nJangan tutup halaman ini selama proses. Lanjutkan?`)) return;

    running = true; stopped = false;
    const ui = panel(), count = { ok: 0, skip: 0, fail: 0 };
    let n = 0;
    const skip = text => { count.skip++; ui.line('– ' + text, '#b45309'); };
    for (const p of list) {
      if (p.skipped.length) skip(`${p.ac} (${p.rev}) ${p.skipped.map(t => LABEL[t]).join(', ')}: sumber Google Sheet`);
      if (!p.types.length || stopped) continue;
      try {
        const info = await pull('INFO', p.rev);
        const norm = v => String(v).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        if (norm(info.acReg) !== norm(p.ac)) { skip(`${p.ac} (${p.rev}): di Xpream revisi ini milik ${info.acReg || '?'}`); n += p.types.length; continue; }
        ui.line(`${p.ac} (${p.rev}) — ${info.title}`, '#1d5fa8');
      } catch (e) { count.fail++; ui.line(`✗ ${p.ac} (${p.rev}): ${e.message}`, '#b91c1c'); n += p.types.length; continue; }

      for (const type of p.types) {
        if (stopped) break;
        ui.title(`Sync Xpream ${++n}/${total}: ${p.ac} ${LABEL[type]}`);
        try {
          const res = await pull(type, p.rev);
          const rows = res.table.length - 1;
          if (rows < 1) { skip(`  ${LABEL[type]}: kosong di Xpream, data lama dipertahankan`); continue; }
          const st = typeof trackingStats !== 'undefined' && trackingStats[p.key];
          const before = st ? (type === 'JOBCARD' ? st.jcTotal : type === 'MDR' ? st.mdrTotal : 0) : 0;
          if (before && rows < before / 2) { skip(`  ${LABEL[type]}: hanya ${rows} baris, sebelumnya ${before}. Cek manual.`); continue; }
          const payload = { rev: p.rev, acReg: p.ac, platform: 'Xpream', empId: currentEmpid, userName: currentUser, parsedData: parseXpreamRows(res.table, type) };
          if (type !== 'MRM') payload.dataType = type;
          const out = await save(type === 'MRM' ? 'processMrmUpdate' : 'processTrackingUpdate', payload);
          if (!out || !out.status) throw new Error((out && out.msg) || 'Server menolak');
          count.ok++; ui.line(`  ✓ ${LABEL[type]}: ${rows} baris`, '#15803d');
        } catch (e) { count.fail++; ui.line(`  ✗ ${LABEL[type]}: ${e.message}`, '#b91c1c'); }
      }
    }
    await ask({ type: 'DONE' }, 5000).catch(() => {});
    running = false;
    ui.title(`${stopped ? 'Sync dihentikan' : 'Sync selesai'}: ${count.ok} berhasil, ${count.skip} dilewati, ${count.fail} gagal`);
    ui.end();
    if (count.ok) { cachedMaterialData = null; refreshDataLatarBelakang(); }
  }

  const anchor = document.getElementById('btnMassUpdate');
  if (!anchor) return;
  const button = document.createElement('button');
  button.id = 'btnXpreamSync'; button.type = 'button'; button.textContent = 'Sync Xpream';
  button.className = anchor.className; button.style.display = 'none';
  button.onclick = run;
  anchor.insertAdjacentElement('afterend', button);
  const toggle = () => { button.style.display = isOwner() ? '' : 'none'; };
  toggle(); setInterval(toggle, 1000);
  window.addEventListener('beforeunload', e => { if (running) { e.preventDefault(); e.returnValue = ''; } });
})();
