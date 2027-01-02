const GAS_API_URL = "https://script.google.com/macros/s/AKfycbwLj2F2_B7jUPiR28_iln9CgA7vDg8MHQnhzRE0yHsTEB5Lqp1COGtK9RA5-5X2yd6b/exec";

/* ==========================================================================
   Lapisan API
   Meniru google.script.run agar seluruh pemanggilan lama tetap jalan, tetapi:
   - menyertakan token sesi pada setiap permintaan,
   - menyimpan token yang diperbarui server,
   - bila sesi hilang: kembali ke halaman login SATU kali (tanpa memuat ulang halaman,
     sehingga tidak ada kemungkinan loop kedip-kedip).
   ========================================================================== */
const SESSION_KEY = 'tb_session';
const PUBLIC_ACTIONS = new Set(['checkUserExists', 'loginUser', 'setupUserAccount']);
const API_TIMEOUT_MS = 180000;
let authLossHandled = false;

function readSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}
function getSessionToken() { const s = readSession(); return (s && s.token) || ''; }
function saveSessionToken(t) {
  const s = readSession();
  if (!s || !t) return;
  s.token = t;
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
}
function tokenExpired(t) {
  try {
    const p = JSON.parse(atob(String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/')));
    return !p.x || p.x * 1000 < Date.now();
  } catch (e) { return true; }
}

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// Nilai yang dimasukkan ke dalam onclick="fn('...')": escape untuk JS lalu untuk atribut HTML.
function jsq(v) {
  return esc(String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\r\n]+/g, ' '));
}

function resetBusyUi() {
  document.querySelectorAll('.spinner').forEach(s => { if (s.closest('button')) s.style.display = 'none'; });
  document.querySelectorAll('button:disabled').forEach(b => { b.disabled = false; });
  const lo = document.getElementById('loadingOverlay'); if (lo) lo.style.display = 'none';
  closeAlertModal();
}

function handleSessionLost(msg) {
  if (authLossHandled) return;
  authLossHandled = true;
  resetBusyUi();
  showLoginScreen();
  showToast(msg || 'Sesi Anda berakhir. Silakan masuk kembali.', 'warn');
}

// v10.3: antrean server penuh. Server menolak sebelum menulis apa pun, jadi aman diulang otomatis.
const BUSY_RETRY_ACTIONS = new Set(['processTrackingUpdate', 'processMrmUpdate', 'executeMassUpdate', 'moveParking', 'saveParkingStatus']);
const BUSY_RETRY_MAX = 12;          // tiap percobaan: server menunggu 30 dtk + jeda 10 dtk
const BUSY_RETRY_DELAY_MS = 10000;

function isServerBusy(data) {
  return !!data && data.status === false && /server sedang (sibuk|memproses)/i.test(String(data.msg || ''));
}

function apiDispatch(action, args, ok, fail, attempt) {
  attempt = attempt || 0;
  const isPublic = PUBLIC_ACTIONS.has(action);
  const token = getSessionToken();
  // Tanpa sesi (belum login, atau sesi sudah hilang) tidak ada gunanya mengirim aksi non-publik.
  // Panggilan seperti ini dulu memicu loop muat-ulang saat halaman dibuka tanpa login.
  if (!isPublic && (authLossHandled || !token)) { if (typeof fail === 'function') fail(new Error('NO_SESSION')); return; }
  const ctrl = ('AbortController' in window) ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), API_TIMEOUT_MS) : null;

  fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // tanpa preflight CORS
    body: JSON.stringify({ action: action, args: args, token: token }),
    signal: ctrl ? ctrl.signal : undefined
  })
    .then(res => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then(data => {
      if (timer) clearTimeout(timer);
      if (data && (data.code === 'AUTH_REQUIRED' || data.code === 'SESSION_EXPIRED')) {
        if (!isPublic) { handleSessionLost(data.code === 'SESSION_EXPIRED' ? 'Sesi Anda berakhir. Silakan masuk kembali.' : 'Silakan masuk terlebih dahulu.'); return; }
      }
      if (data && typeof data === 'object' && data._renewToken) { saveSessionToken(data._renewToken); delete data._renewToken; }
      if (BUSY_RETRY_ACTIONS.has(action) && isServerBusy(data)) {
        if (attempt < BUSY_RETRY_MAX) {
          showToast('Menunggu antrean server. Aplikasi mencoba lagi otomatis (' + (attempt + 1) + '/' + BUSY_RETRY_MAX + '), jangan tutup halaman ini.', 'warn');
          setTimeout(() => apiDispatch(action, args, ok, fail, attempt + 1), BUSY_RETRY_DELAY_MS);
          return;
        }
        data.msg = 'Server masih sibuk setelah ' + BUSY_RETRY_MAX + ' percobaan. Data belum tersimpan, silakan coba lagi beberapa menit lagi.';
      }
      if (typeof ok === 'function') ok(data);
    })
    .catch(err => {
      if (timer) clearTimeout(timer);
      if (typeof fail === 'function') fail(err);
      else console.warn('API ' + action + ' gagal:', err && err.message);
    });
}

function makeRunner() {
  let ok = null, fail = null;
  const runner = new Proxy({}, {
    get(_, name) {
      if (name === 'withSuccessHandler') return cb => { ok = cb; return runner; };
      if (name === 'withFailureHandler') return cb => { fail = cb; return runner; };
      if (name === 'withUserObject') return () => runner;
      if (typeof name !== 'string' || name === 'then') return undefined;
      return (...args) => apiDispatch(name, args, ok, fail);
    }
  });
  return runner;
}

window.google = window.google || {};
window.google.script = { run: new Proxy({}, { get(_, name) { return makeRunner()[name]; } }) };


// --- CONFIG CUSTOM COLOR PALETTE ---
const APP_PALETTE = [
  '#FFFFFF', '#F2F2F2', '#D1D5DB', '#9CA3AF', '#4B5563', // Greys
  '#A7F3D0', '#FDE68A', '#FBCFE8', '#BFDBFE', '#DDD6FE', // Pastels
  '#3f8f5f', '#c58b2a', '#b4443b', '#2f6fa8', '#7a6aa8'  // Muted
];

const COL = {
  HANGAR: 2, AC_REG: 3, CUST: 4, LOC: 6, AC_TYPE: 7, OWNER: 8, MAINT_TYPE: 9, REV: 10,
  TAT: 11, START_DATE: 12, PLAN_RTS: 13, REV_RTS: 14, REMAIN_DAYS: 15, TOTAL_JC: 16,
  JC_CLOSE: 18, PCT_JC: 19, TOTAL_MDR: 20, MDR_CLOSE: 22, PCT_MDR: 23, TOTAL_TASK: 24,
  TASK_CLOSE: 25, PCT_TASK: 26, PHASE: 31, NEXT_MILESTONE: 48, FREE_TEXT: 49, PIC_MAT: 51
};

const SVG_CHECK = `<svg class="check-icon" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`;
let currentTargetSwatch = null;

const formSchema = [
  { name: "Hangar", type: "select", options: ["HANGAR 1", "HANGAR 3"], group: "General Info" },
  { name: "AC Reg", type: "text", group: "General Info" },
  { name: "Customer", type: "text", group: "General Info" },
  { name: "GA/NON GA", type: "select", options: ["GARUDA", "NON GARUDA"], group: "General Info" },
  { name: "Location", type: "select", options: ["Hangar 1 - Line 1 - A", "Hangar 1 - Line 1 - B", "Hangar 1 - Line 2 - A", "Hangar 1 - Line 2 - B", "Hangar 3 - Line 1 - A", "Hangar 3 - Line 1 - B", "Hangar 3 - Line 2 - A", "Hangar 3 - Line 2 - B", "Hangar 3 - Line 3 - A", "Hangar 3 - Line 3 - B", "Showroom - Hangar 1 - A", "Showroom - Hangar 1 - B", "Showroom - Hangar 1 - C", "Showroom - Hangar 1 - D", "Showroom - Hangar 1 - E", "Showroom - Hangar 1 - F", "Showroom - Hangar 1 - G", "Showroom - Hangar 1 - H", "Showroom - Hangar 1 - I", "Showroom - Hangar 3 - A", "Showroom - Hangar 3 - B", "Showroom - Hangar 3 - C", "Showroom - Hangar 3 - D", "Washing Bay - A", "Washing Bay - B", "Washing Bay - C", "Hangar 2 - Line 1 - A", "Hangar 2 - Line 2 - A", "Hangar 2 - Line 3 - A", "Hangar 2 - Line 4 - A", "Hangar 2 - Line 5 - A", "Hangar 2 - Line 6 - A", "Hangar 2 - Line 7 - A", "Hangar 2 - Line 8 - A", "Runway Hangar 3 Line 1", "Runway Hangar 3 Line 2", "Runway Hangar 3 Line 3", "Run Up Bay", "Not Yet Arrived at GMF"], group: "General Info" },
  { name: "Aircraft Type", type: "select", options: ["A330", "B777", "B747"], group: "General Info" },
  { name: "Project Owner", type: "datalist", listId: "ownerList", group: "Project Details" },
  { name: "Maintenance Type", type: "text", group: "Project Details" },
  { name: "Revision", type: "text", group: "Project Details" },
  { name: "WO Number", type: "text", group: "Project Details", ignoreSave: true },
  { name: "TAT", type: "calc", group: "Schedule" },
  { name: "Start Date", type: "date", group: "Schedule" },
  { name: "Plan RTS", type: "date", group: "Schedule" },
  { name: "Revised RTS", type: "date", group: "Schedule" },
  { name: "Remaining Day RTS", type: "calc", group: "Schedule" },
  { name: "Total JC", type: "number", group: "Task Progress", cssClass: "col-span-3" },
  { name: "JC Open", type: "calc", group: "Task Progress", cssClass: "col-span-3" },
  { name: "JC Close", type: "number", group: "Task Progress", cssClass: "col-span-3" },
  { name: "% JC Close", type: "calc", group: "Task Progress", cssClass: "col-span-3" },
  { name: "Total MDR", type: "number", group: "Task Progress", cssClass: "col-span-3" },
  { name: "MDR Open", type: "calc", group: "Task Progress", cssClass: "col-span-3" },
  { name: "MDR Close", type: "number", group: "Task Progress", cssClass: "col-span-3" },
  { name: "% MDR Close", type: "calc", group: "Task Progress", cssClass: "col-span-3" },
  { name: "Total Task", type: "calc", group: "Task Progress", cssClass: "col-span-3" },
  { name: "Task Closed", type: "calc", group: "Task Progress", cssClass: "col-span-3", uiOrder: 232 }, 
  { name: "% Closed", type: "calc", group: "Task Progress", cssClass: "col-span-3", uiOrder: 233 },
  { name: "Task Open", type: "calc", group: "Task Progress", cssClass: "col-span-3", uiOrder: 231 },
  { name: "% Open", type: "calc", group: "Task Progress", cssClass: "col-span-6", uiOrder: 234 },
  { name: "Status", type: "text", group: "Task Progress", cssClass: "col-span-6", uiOrder: 235 },
  { name: "MHRS Workscope", type: "number", group: "Manhours", cssClass: "col-span-3" },
  { name: "General Phase", type: "datalist", listId: "phaseList", group: "Status Update" },
  { name: "Barchart Revision", type: "text", group: "Status Update", ignoreSave: true },
  { name: "Next Milestone", type: "text", group: "Status Update", ignoreSave: true },
  { name: "ENGINE Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "WING Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "TAIL Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "HYD/LG Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "AVIONIC Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "STRUCTURE Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "CABIN Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "CARGO Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "PAINTING Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "OTHER Highlight", type: "highlight", group: "Highlights", cssClass: "col-span-6" },
  { name: "MHRS Capacity", type: "number", group: "MHRS Daily Update", cssClass: "col-span-3" },
  { name: "MHRS Avail", type: "number", group: "MHRS Daily Update", cssClass: "col-span-3" },
  { name: "MHRS Burn", type: "number", group: "MHRS Daily Update", cssClass: "col-span-3" },
  { name: "MHRS Utilization", type: "calc", group: "MHRS Daily Update", cssClass: "col-span-3" },
  { name: "Free Text", type: "textarea", group: "MHRS Daily Update", cssClass: "col-span-6", ignoreSave: true },
  { name: "PIC Material", type: "text", group: "MHRS Daily Update", cssClass: "col-span-6", ignoreSave: true }
];

let globalData = [];
let materialConfigMap = {};
let trackingConfigMap = {};
let trackingStats = {};
let dailyMenuStatsMap = {};
let globalDefinedStatuses = [];
let currentUndefinedCount = 0;
let currentJobOrders = { jc: [], mdr: [] };
let activeFormKey = ""; 

let currentEmpid = "", currentUser = "", currentRole = "", currentHangar = "", isSuperAdmin = false, isViewOnly = false, isEditAll = false, currentAuthEmpId = "";
let currentYesterdayData = null, currentSortCol = -1, currentSortAsc = true;
let materialChartInstance = null, drilldownChartInstance = null;
let cachedMaterialData = null, cachedMaterialStatuses = [];

// ==========================================
// MASTER MANAGERS & DAILY MENU STATES
// ==========================================
const MASTER_MANAGERS = [
  "SEBASTIANUS WENDRA", "EDI BUDHI HARTONO", "MASAD", "MARYADI",
  "ANDIK SARWONO", "SETYOKO NGESTHI WALUYO", "TRIYANTO", "NOVIA MARDIANI",
  "YULI SETIYAWAN", "AGUNG DANI SUPRAPTO", "ERWANTO", "PRASTYAWAN",
  "ARIF FABYANTO", "SANDI RAMDANI", "HANDOKO", "SHOOHIBUS ZUHRY",
  "WAHYU WIJAYANTO", "AHMAD ABRARI KHOLIQ", "JEFRI YURISTIANTO", "FAHREZAH IGI SUROHMAN"
];
let isDmEditMode = false; // Kontrol View vs Edit di Daily Menu
let currentDmHistory = [];
let todayDmDay = 0;

document.addEventListener("DOMContentLoaded", function() {
  buildDynamicForm();
  document.getElementById("mainFormGrid").addEventListener("input", runCalculations);
  checkSavedSession();
  setupEnterKeyListener();
});

// Order close tetap tampil (kebutuhan reporting), hanya diberi tanda.
function isClosedOrder(order) {
  const no = String(order || '').trim();
  if (!no) return false;
  return [...(currentJobOrders.jc || []), ...(currentJobOrders.mdr || [])].some(o =>
    String(o.order).trim() === no && /^CLOSED?$/.test(String(o.status || '').trim().toUpperCase()));
}

function markClosedRows() {
  document.querySelectorAll('.hl-row, #dm_job_container tr').forEach(row => {
    const input = row.querySelector('.order-input, .job-order-input');
    if (input) row.classList.toggle('is-closed', isClosedOrder(input.value));
  });
}

function rebuildDatalists(jcList, mdrList) {
  const orderList = document.getElementById('order-list');
  const descList = document.getElementById('desc-list');
  if(!orderList || !descList) return;

  let orderHTML = '';
  let descHTML = '';

  let allTasks = [...(jcList || []), ...(mdrList || [])];
  let uniqueOrders = new Set();
  let uniqueDescs = new Set();

  allTasks.forEach(item => {
    if(item.order && !uniqueOrders.has(item.order)) {
        uniqueOrders.add(item.order);
        orderHTML += `<option value="${esc(item.order)}"${isClosedOrder(item.order) ? ' label="CLOSED"' : ''}></option>`;
    }
    if(item.desc && !uniqueDescs.has(item.desc)) {
        uniqueDescs.add(item.desc);
        descHTML += `<option value="${esc(item.desc)}"${isClosedOrder(item.order) ? ' label="CLOSED"' : ''}></option>`;
    }
  });

  orderList.innerHTML = orderHTML;
  descList.innerHTML = descHTML;
}

// ==========================================
// DRAG AND DROP HANDLERS UNTUK HIGHLIGHT
// ==========================================
let draggedHlRow = null;

function handleHlDragStart(e) {
  draggedHlRow = this;
  e.dataTransfer.effectAllowed = "move";
  this.style.opacity = "0.5";
  this.style.background = "#f8f9fa";
}

function handleHlDragOver(e) {
  e.preventDefault(); 
  e.dataTransfer.dropEffect = "move";
  let target = this;
  if (target && target !== draggedHlRow && target.classList.contains('hl-row')) {
      let bounding = target.getBoundingClientRect();
      let offset = bounding.y + (bounding.height / 2);
      if (e.clientY - offset > 0) {
          target.style.borderBottom = "2px solid #1d5fa8";
          target.style.borderTop = "";
      } else {
          target.style.borderTop = "2px solid #1d5fa8";
          target.style.borderBottom = "";
      }
  }
  return false;
}

function handleHlDrop(e) {
  e.preventDefault();
  if (draggedHlRow !== this && this.classList.contains('hl-row')) {
      let bounding = this.getBoundingClientRect();
      let offset = bounding.y + (bounding.height / 2);
      let wrapper = this.parentNode;
      
      if (e.clientY - offset > 0) {
          wrapper.insertBefore(draggedHlRow, this.nextSibling);
      } else {
          wrapper.insertBefore(draggedHlRow, this);
      }
      runCalculations(); // Update auto-summary text
  }
  this.style.borderTop = "";
  this.style.borderBottom = "";
}

function handleHlDragEnd(e) {
  this.style.opacity = "1";
  this.style.background = "transparent";
  document.querySelectorAll('.hl-row').forEach(row => {
      row.style.borderTop = "";
      row.style.borderBottom = "";
  });
  draggedHlRow = null;
}

function buildDynamicForm() {
  const grid = document.getElementById("mainFormGrid");
  let currentGroup = "";
  let htmlBuffer = "";

  formSchema.forEach((col, idx) => {
    let currentOrder = col.uiOrder || (idx * 10); 
    if(col.group !== currentGroup) {
      htmlBuffer += `<div class="form-section-title" style="order: ${currentOrder - 5}">${col.group}</div>`;
      currentGroup = col.group;
    }
    
    let inputHTML = "";
    
    if(col.type === "select") {
      inputHTML = `<select id="f_${col.name}">${col.options.map(o => `<option value="${o}">${o}</option>`).join("")}</select>`;
    } else if (col.type === "datalist") {
      inputHTML = `<input type="text" id="f_${col.name}" list="${col.listId}" placeholder="Select or type ${col.name}">`;
    } else if (col.type === "calc") {
      inputHTML = `<input type="text" id="f_${col.name}" readonly placeholder="Auto Calculated">`;
    } else if (col.type === "highlight") {
      // LOGIKA CUSTOM AREA UNTUK 'OTHER Highlight'
      let customAreaHTML = col.name === 'OTHER Highlight' ? `<input type="text" class="custom-area-input" style="width:25%" placeholder="Area Name">` : '';
      
      inputHTML = `
        <div id="wrapper_${col.name}">
          <div class="hl-row" draggable="true" style="display:flex; gap:8px; align-items:center;">
            <span class="drag-handle" style="cursor: grab; font-size: 18px; color: #aaa; padding-right: 5px;">☰</span>
            <div style="display:flex; flex:1; gap:8px;">
              ${customAreaHTML}
              <input type="text" class="order-input" style="width:25%" list="order-list" placeholder="Order No" onchange="handleHighlightAutofill(this, 'order')">
              <input type="text" class="desc-input" style="width:50%" list="desc-list" placeholder="Enter highlight" onchange="handleHighlightAutofill(this, 'desc')">
              <input type="text" class="remark-input" style="width:25%" placeholder="Remark (Opt)">
            </div>
            <select onchange="updateTypeColor(this)" style="color:#1d5fa8; font-weight:bold;">
              <option value="Daily Menu" selected style="color:#1d5fa8">Daily Menu</option>
              <option value="Hilite" style="color:#b91c1c">Hilite</option>
            </select>
            <button class="hl-btn" type="button" onclick="addHlRow('${col.name}')">+</button>
          </div>
        </div>`;
    } else if (col.type === "textarea") {
      inputHTML = `<textarea id="f_${col.name}" placeholder="Enter ${col.name}" rows="3" style="width:100%; box-sizing:border-box; padding:8px; border:1px solid #ccc; border-radius:4px; resize:vertical; font-family:inherit;"></textarea>`;
    } else {
      inputHTML = `<input type="${col.type}" id="f_${col.name}" placeholder="Enter ${col.name}">`;
    }
    
    htmlBuffer += `<div class="form-group ${col.cssClass || ""}" style="order: ${currentOrder}"><label>${col.name}</label>${inputHTML}</div>`;
  });

  grid.innerHTML = htmlBuffer;

  // Pasang Event Listeners Drag & Drop setelah di-render
  document.querySelectorAll('.hl-row').forEach(row => {
      row.addEventListener('dragstart', handleHlDragStart);
      row.addEventListener('dragover', handleHlDragOver);
      row.addEventListener('drop', handleHlDrop);
      row.addEventListener('dragend', handleHlDragEnd);
  });
}

function checkSavedSession() {
  const s = readSession();
  if (!s) { document.documentElement.classList.remove('has-session'); return; }
  // Sesi lama (tanpa token) atau token yang sudah lewat masa berlaku tidak dipulihkan.
  if (!s.token || tokenExpired(s.token)) {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    document.documentElement.classList.remove('has-session');
    if (s.token) showToast('Sesi Anda sudah berakhir. Silakan masuk kembali.', 'warn');
    return;
  }
  currentEmpid = s.empid; currentUser = s.name; currentRole = s.role; currentHangar = s.hangar; isSuperAdmin = s.isAdmin;
  isViewOnly = s.isViewOnly || false;
  isEditAll = s.isEditAll || false;
  updateGreetings(); document.getElementById('loginPage').style.display = 'none'; showMainWorkspace();
}

function setupEnterKeyListener() {
  document.addEventListener("keydown", function(e) {
    if (e.key === "Enter") {
      let alertModal = document.getElementById("generalAlertModal");
      let alertBtn = document.getElementById("alertBtn");
      
      if (alertModal && alertModal.style.display === "flex") {
        if (alertBtn && alertBtn.style.display !== "none") {
          closeAlertModal();
          e.preventDefault();
          return;
        }
      }

      if (document.getElementById("loginPage").style.display !== "none") {
        if(document.getElementById("stepEmpId").style.display !== "none") checkEmp();
        else if(document.getElementById("stepLogin").style.display !== "none") login();
        else if(document.getElementById("stepSetup").style.display !== "none") setupAccount();
      }
    }
  });
}

function updateGreetings() {
  const hangarLabel = (isSuperAdmin || isEditAll) ? "Semua Hangar" : currentHangar;
  let adminBadge = isSuperAdmin ?  "  [ADMIN]" : (isViewOnly ? "  [VIEW ONLY]" : "");
  document.getElementById("workspaceGreeting").innerText = `Welcome, ${currentUser} (${currentRole} - ${hangarLabel})${adminBadge}`;
  document.getElementById("inputGreeting").innerText = `Welcome, ${currentUser} (${currentRole} - ${hangarLabel})${adminBadge}`;
  
  if(isSuperAdmin) {
    if(document.getElementById("tabAdmin")) document.getElementById("tabAdmin").style.display = "flex";
    if(document.getElementById("viewLogsBtn")) document.getElementById("viewLogsBtn").style.display = "flex";
  } else {
    if(document.getElementById("tabAdmin")) document.getElementById("tabAdmin").style.display = "none";
  }

  
  if(isViewOnly) {
    if(document.getElementById("btnAddAircraft")) document.getElementById("btnAddAircraft").style.display = "none";
    if(document.getElementById("defineStatusBtn")) document.getElementById("defineStatusBtn").style.display = "none";
    if(document.getElementById("defineMaterialWrapper")) document.getElementById("defineMaterialWrapper").style.display = "none";
  } else {
    if(document.getElementById("btnAddAircraft")) document.getElementById("btnAddAircraft").style.display = "inline-block";
  }
}

function checkEmp() {
  let emp = document.getElementById("loginEmp").value.trim();
  if(!emp) return showToast("PLEASE ENTER EMP ID"); 
  setLoading("checkEmpBtn", "checkEmpSpin", true);
  google.script.run
    .withSuccessHandler(res => {
      setLoading("checkEmpBtn", "checkEmpSpin", false);
      if(res.status) {
        currentAuthEmpId = res.empid; 
        document.getElementById("stepEmpId").style.display = "none";
        if(res.hasPassword) { 
          document.getElementById("welcomeLogin").innerText = `Welcome, ${res.empid} - ${res.name}`; 
          document.getElementById("stepLogin").style.display = "block"; 
          setTimeout(() => document.getElementById("loginPass").focus(), 100); 
        } else { 
          document.getElementById("welcomeSetup").innerText = `Welcome, ${res.empid} - ${res.name}`; 
          document.getElementById("stepSetup").style.display = "block";
          const cw = document.getElementById("setupCodeWrap"); if (cw) cw.style.display = res.needsSetupCode ? "block" : "none";
        }
      } else {
        showToast(res.msg); 
      }
    })
    .withFailureHandler(err => {
      setLoading("checkEmpBtn", "checkEmpSpin", false);
      showToast(" Koneksi terputus atau server sibuk. Silakan coba lagi.");
    })
    .checkUserExists(emp);
}

function backToEmpId() { 
  document.getElementById("stepLogin").style.display = "none"; document.getElementById("stepSetup").style.display = "none";
  document.getElementById("stepEmpId").style.display = "block"; 
  document.getElementById("loginPass").value = ""; document.getElementById("setupPass").value = "";
  document.getElementById("setupPass2").value = ""; currentAuthEmpId = "";
  { const sc = document.getElementById("setupCode"); if (sc) sc.value = ""; const cw = document.getElementById("setupCodeWrap"); if (cw) cw.style.display = "none"; }
}

function setupAccount() {
  let emp = currentAuthEmpId, hang = document.getElementById("setupHangar").value, p = document.getElementById("setupPass").value, p2 = document.getElementById("setupPass2").value;
  if(!p || !p2) return showToast("PLEASE FILL ALL FIELDS CORRECTLY"); 
  if(p !== p2) return showToast("PASSWORD NOT MATCH");
  if(!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?#&]).{8,}$/.test(p)) return showToast("PASSWORD MUST BE 8+ CHAR WITH UPPERCASE, LOWERCASE, NUMBER AND SPECIAL CHARACTER");
  
  setLoading("setupBtn", "setupSpin", true);
  google.script.run
    .withSuccessHandler(res => { 
      setLoading("setupBtn", "setupSpin", false); 
      if(res.status){ 
        showToast(res.msg); 
        processLoginSuccess(res); 
      } else { 
        showToast(res.msg); 
      }
    })
    .withFailureHandler(err => {
      setLoading("setupBtn", "setupSpin", false);
      showToast(" Gagal menyimpan akun. Koneksi terputus.");
    })
    .setupUserAccount({ empid: emp, hangar: hang, password: p, setupCode: (document.getElementById("setupCode") || {}).value || "" });
}

function login() {
  let emp = currentAuthEmpId, p = document.getElementById("loginPass").value;
  if(!emp || !p) return showToast("PLEASE FILL ALL FIELDS CORRECTLY");
  setLoading("loginBtn", "loginSpin", true);
  
  google.script.run
    .withSuccessHandler(res => { 
      setLoading("loginBtn", "loginSpin", false); 
      if(res.status) { 
        processLoginSuccess(res); 
      } else { 
        showToast(res.msg); 
      }
    })
    .withFailureHandler(err => {
      setLoading("loginBtn", "loginSpin", false);
      showToast(" Koneksi login terputus. Periksa internet Anda.");
    })
    .loginUser(emp, p);
}

function processLoginSuccess(res) {
  currentEmpid = res.empid; currentUser = res.name; currentRole = res.role; currentHangar = res.hangar; isSuperAdmin = res.isAdmin;
  isViewOnly = res.isViewOnly || false;
  isEditAll = res.isEditAll || false;
  authLossHandled = false;
  { const tr = document.getElementById('toastRoot'); if (tr) tr.innerHTML = ''; }
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ empid: res.empid, name: res.name, role: res.role, hangar: res.hangar, isAdmin: res.isAdmin, isViewOnly: isViewOnly, isEditAll: isEditAll, token: res.token || '' }));
  } catch (e) {}
  document.documentElement.classList.add('has-session');
  updateGreetings(); document.getElementById('loginPage').style.display = 'none'; showMainWorkspace();
}

function logout() {
  try { if (currentEmpid && getSessionToken()) google.script.run.withSuccessHandler(() => {}).withFailureHandler(() => {}).logUserOut(currentEmpid, currentUser); } catch (e) {}
  showLoginScreen();
}

function showLoginScreen() {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  document.documentElement.classList.remove('has-session');
  ['mainWorkspacePage', 'inputPage', 'dailyMenuFormPage'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  document.getElementById('loginPage').style.display = 'block';
  document.getElementById('stepEmpId').style.display = 'block';
  document.getElementById('stepLogin').style.display = 'none';
  document.getElementById('stepSetup').style.display = 'none';
  ['loginEmp', 'loginPass', 'setupPass', 'setupPass2', 'setupCode'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  const cw = document.getElementById('setupCodeWrap'); if (cw) cw.style.display = 'none';
  orderMasterLoaded = false; lastLiveSig = '';
  currentAuthEmpId = ''; globalData = []; currentUser = ''; currentRole = ''; currentEmpid = ''; currentHangar = '';
  isSuperAdmin = false; isViewOnly = false; isEditAll = false;
  { const ta = document.getElementById('tabAdmin'); if (ta) ta.style.display = 'none'; }
  adminUserList = []; admState.loadedAt = 0; admState.target = null;
  document.getElementById('viewLogsBtn').style.display = 'none';
  if (document.getElementById('defineStatusWrapper')) document.getElementById('defineStatusWrapper').style.display = 'none';
}

function showForgotPassword() { document.getElementById('forgotPassModal').style.display = 'flex'; }
function closeForgotPassModal() { document.getElementById('forgotPassModal').style.display = 'none'; }
function togglePass(id, btn) {
  const x = document.getElementById(id);
  if (!x) return;
  const show = x.type === 'password';
  x.type = show ? 'text' : 'password';
  if (btn) btn.textContent = show ? 'Sembunyi' : 'Lihat';
}

function switchTab(tabName) {
  if(typeof isTvScrolling !== 'undefined' && isTvScrolling) {
      toggleTvScroll();
  }

  // Matikan semua tombol dan sembunyikan semua halaman
  ['tabDashboard', 'tabAnalytics', 'tabParking', 'tabMaterial', 'tabTracking', 'tabDaily', 'tabReporting', 'tabGantt', 'tabTv', 'tabAdmin'].forEach(t => {
      let el = document.getElementById(t);
      if(el) el.classList.remove('active');
  });

  ['viewDashboard', 'viewAnalytics', 'viewParking', 'viewMaterial', 'viewTracking', 'viewDaily', 'viewReporting', 'viewGantt', 'viewTvDashboard', 'viewAdmin'].forEach(v => {
      let el = document.getElementById(v);
      if(el) el.style.display = 'none';
  });


  let defineWrapper = document.getElementById('defineStatusWrapper');
  let defineNotif = document.getElementById('defineNotif');
  let defineMatWrapper = document.getElementById('defineMaterialWrapper');

  if (tabName === 'tracking') {
    if(defineWrapper && !isViewOnly) defineWrapper.style.display = 'flex';
    if (typeof currentUndefinedCount !== 'undefined' && currentUndefinedCount > 0) {
      if(defineNotif) { defineNotif.style.display = 'block'; document.getElementById('undefinedCountText').innerText = currentUndefinedCount; }
    } else {
      if(defineNotif) defineNotif.style.display = 'none';
    }
  } else {
    if(defineWrapper) defineWrapper.style.display = 'none';
  }

  // Buka halaman sesuai tombol yang diklik
  if(tabName === 'dashboard') {
    document.getElementById('tabDashboard').classList.add('active');
    document.getElementById('viewDashboard').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    renderDashboardTable(); 

  } else if(tabName === 'analytics') {
    document.getElementById('tabAnalytics').classList.add('active');
    document.getElementById('viewAnalytics').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    loadAnalytics(false);

  } else if(tabName === 'parking') {
    document.getElementById('tabParking').classList.add('active');
    document.getElementById('viewParking').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    if(typeof refreshParkingLayout === 'function') refreshParkingLayout();
    setTimeout(() => { if(typeof autoScaleLayout === 'function') autoScaleLayout(); }, 150);

  } else if(tabName === 'material') {

        document.getElementById('tabMaterial').classList.add('active');
        document.getElementById('viewMaterial').style.display = 'block';
        if(defineMatWrapper && !isViewOnly) defineMatWrapper.style.display = 'flex';
        if(typeof closeChart === 'function') closeChart();
        
        renderMaterialTable();
        
        // Fetch background data dan Re-render table agar "Loading..." langsung hilang
        google.script.run.withSuccessHandler(res => { 
            if(res.status) { 
                cachedMaterialData = res.data; 
                cachedMaterialStatuses = res.statuses; 
                renderMaterialTable(); 
            } 
        }).getMaterialChartData();

      } else if(tabName === 'tracking') {
    document.getElementById('tabTracking').classList.add('active'); 
    document.getElementById('viewTracking').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    if(typeof closeTrackingChart === 'function') closeTrackingChart();
    renderTrackingTable();

  } else if(tabName === 'daily') {
    document.getElementById('tabDaily').classList.add('active'); 
    document.getElementById('viewDaily').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    if (typeof renderDailyDashboardTable === 'function') renderDailyDashboardTable();
    
  } else if(tabName === 'reporting') {
    document.getElementById('tabReporting').classList.add('active');
    document.getElementById('viewReporting').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    if(typeof populateRepProjectDropdown === 'function') populateRepProjectDropdown();

  } else if(tabName === 'gantt') {
    document.getElementById('tabGantt').classList.add('active');
    document.getElementById('viewGantt').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    
    document.getElementById('ganttTableContainer').style.display = 'block';
    if (document.getElementById('ganttFormContainer')) {
        document.getElementById('ganttFormContainer').style.display = 'none';
    }
    
    if(typeof renderGanttTable === 'function') renderGanttTable();

  } else if(tabName === 'tv') {
    document.getElementById('tabTv').classList.add('active');
    document.getElementById('viewTvDashboard').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    renderTvDashboard();

  } else if(tabName === 'admin') {
    if(!isSuperAdmin) { showToast("Akses Ditolak: Hanya Admin yang dapat membuka menu ini."); return; }
    if(document.getElementById('tabAdmin')) document.getElementById('tabAdmin').classList.add('active');
    if(document.getElementById('viewAdmin')) document.getElementById('viewAdmin').style.display = 'block';
    if(defineMatWrapper) defineMatWrapper.style.display = 'none';
    loadAdminData();
  }
}


function showMainWorkspace() {
  document.getElementById("inputPage").style.display = "none";
  document.getElementById("dailyMenuFormPage").style.display = "none";
  if (document.getElementById("ganttFormContainer")) {
      document.getElementById("ganttFormContainer").style.display = "none";
      document.getElementById("ganttTableContainer").style.display = "block";
  }
  
  let mainHeader = document.querySelector('#mainWorkspacePage > .header-bar');
  if (mainHeader) mainHeader.style.display = 'block'; 
  let mainNav = document.querySelector('#mainWorkspacePage > .top-nav');
  if (mainNav) mainNav.style.display = '';

  document.getElementById("mainWorkspacePage").style.display = "block";
  loadOrderMaster();
  if (typeof refreshParkingLayout === "function") {
    refreshParkingLayout();
  }

  switchTab('dashboard');
  
  document.getElementById("dashboardBody").innerHTML = "<tr><td colspan='10' style='text-align:center; padding: 20px; font-weight:bold; color:#b45309;'> Sedang memuat data, mohon tunggu...</td></tr>";
  document.getElementById("materialBody").innerHTML = "<tr><td colspan='15' style='text-align:center; padding: 20px; font-weight:bold; color:#b45309;'> Sedang memuat data, mohon tunggu...</td></tr>";
  document.getElementById("trackingBody").innerHTML = "<tr><td colspan='15' style='text-align:center; padding: 20px; font-weight:bold; color:#b45309;'> Sedang memuat data, mohon tunggu...</td></tr>";
  document.getElementById("dailyMenuBody").innerHTML = "<tr><td colspan='15' style='text-align:center; padding: 20px; font-weight:bold; color:#b45309;'> Sedang memuat data, mohon tunggu...</td></tr>";

  showToast(" Sedang memuat seluruh data Dashboard. Mohon tunggu sebentar...");
  
  google.script.run
    .withSuccessHandler(res => {
      closeAlertModal();
      
      if(res.status) {
        materialConfigMap = res.materialConfig;
        trackingConfigMap = res.trackingConfig;
        trackingStats = res.trackingStats;
        currentUndefinedCount = res.undefinedCount || 0;
        dailyMenuStatsMap = res.dailyMenuLatest || {}; 
          globalDefinedStatuses = res.definedStatuses || []; 
          ganttHistoryMap = res.ganttHistoryMap || {}; 
          cachedMaterialData = res.matData || null;
          cachedMaterialStatuses = res.matStatuses || [];
          
          if(document.getElementById('lastSyncLabel')) {
          document.getElementById('lastSyncLabel').innerText = res.syncLabel;
        }
        
        if(isSuperAdmin || isEditAll) {
          globalData = res.dashboardData; 
        } else { 
          globalData = res.dashboardData.filter(row => row.fullRow[2] === currentHangar); 
        }
        
        currentSortCol = -1;
        switchTab('dashboard');
        renderTvDashboard();
        let defaultTh = document.querySelector('th[onclick="sortTable(10, this, false, \'dashboard\')"]');
        if(defaultTh) sortTable(10, defaultTh, false, 'dashboard'); 
        
        // LAZY LOADING: Menarik Chart Material secara asinkron "di belakang layar" 
        // setelah UI dashboard sukses terbuka agar pengguna tidak perlu menunggu lama.
        if (!cachedMaterialData) {
            google.script.run.withSuccessHandler(matRes => {
                if(matRes.status) {
                    cachedMaterialData = matRes.data;
                    cachedMaterialStatuses = matRes.statuses;
                    // Auto-update dashboard TV jika sedang terbuka
                    let tvView = document.getElementById("viewTvDashboard");
                    if (tvView && tvView.style.display !== "none") {
                        renderTvDashboard(true, matRes.data);
                    }
                }
            }).getMaterialChartData();
        }
        
      } else {
        showToast(" Gagal memuat data: " + res.msg);
      }
    })
    .withFailureHandler(err => {
      closeAlertModal();
      showToast(" Gagal terhubung ke Server Google. Mohon periksa koneksi internet Anda dan Refresh halaman.");
      document.getElementById("dashboardBody").innerHTML = `<tr><td colspan='8' style='text-align:center; color:red; font-weight:bold;'>Koneksi Gagal: ${esc(err.message)}</td></tr>`;
    })
    .getAllInitialData();
}

const tvHeaderPalette = [
  '#1f3a5f', '#3f8f5f', '#2f6fa8', '#6b5b95', '#a8372f', '#3f8f8b', '#a8681f', '#2c3e55', '#7a6aa8', '#2f6fa8'
];

function getRandomHeaderColor() {
  return '#0a365c'; // warna tetap; sebelumnya acak setiap render sehingga kartu berganti warna
}


function initCustomTooltip() {
  if (document.getElementById("customTooltip")) return; 

  let tooltip = document.createElement("div");
  tooltip.id = "customTooltip";
  
  let dashboardContainer = document.getElementById("viewTvDashboard") || document.body;
  dashboardContainer.appendChild(tooltip);

  document.addEventListener("mouseover", (e) => {
    let target = e.target.closest("[data-tooltip]");
    if (target) {
      tooltip.innerHTML = target.getAttribute("data-tooltip");
      tooltip.style.opacity = "1"; 
    }
  });

  document.addEventListener("mousemove", (e) => {
    let target = e.target.closest("[data-tooltip]");
    if (target) {
      let tooltipWidth = tooltip.offsetWidth;
      let tooltipHeight = tooltip.offsetHeight;
      let windowWidth = window.innerWidth;
      let windowHeight = window.innerHeight;

      let leftPos = e.clientX + 15;
      let topPos = e.clientY + 15;

      if (leftPos + tooltipWidth > windowWidth) {
        leftPos = e.clientX - 15 - tooltipWidth;
      }

      if (topPos + tooltipHeight > windowHeight) {
        topPos = e.clientY - 15 - tooltipHeight;
      }

      tooltip.style.left = leftPos + "px"; 
      tooltip.style.top = topPos + "px";
    }
  });

  document.addEventListener("mouseout", (e) => {
    let target = e.target.closest("[data-tooltip]");
    if (target) {
      tooltip.style.opacity = "0"; 
    }
  });
}

initCustomTooltip();

function getActionButtonsHTML(rev, ac, type = 'dashboard') {
  if (isViewOnly) return '<span class="readonly-tag">Read only</span>';
  if (type === 'dashboard') {
    return `<div class="row-actions">
      <button class="btn-small btn-row" onclick="showInputFormByAc('${jsq(rev)}', '${jsq(ac)}')">Edit</button>
      <button class="btn-small btn-row btn-row-danger" onclick="confirmDeleteByAc('${jsq(rev)}', '${jsq(ac)}')">Delete</button>
    </div>`;
  }
  return '';
}

const dashView = { hangar: '', q: '' };

function parsePct(v) {
  const n = parseFloat(String(v == null ? '' : v).replace('%', '').replace(',', '.'));
  return isNaN(n) ? 0 : Math.max(0, Math.min(100, n));
}

function remainBadge(d) {
  if (d === '' || d == null || isNaN(d)) return '<span class="badge">-</span>';
  d = Number(d);
  if (d < 0) return `<span class="badge badge-danger">Overdue ${Math.abs(d)} days</span>`;
  if (d <= 7) return `<span class="badge badge-warn">${d} days</span>`;
  return `<span class="badge badge-info">${d} days</span>`;
}

/* tanda di Daily Report untuk proyek yang belum memasuki Day One */
function notStartedBadge(r) {
  const s = String(r[COL.START_DATE] || '').trim(), m = s.match(/^(\d{4})-(\d\d)-(\d\d)/);
  const start = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(s), today = new Date();
  today.setHours(0, 0, 0, 0); start.setHours(0, 0, 0, 0);
  const n = Math.round((start - today) / 86400000);
  return s && n > 0 ? `<div><span class="badge badge-danger">Not started · in ${n} day${n > 1 ? 's' : ''}</span></div>` : '';
}

function renderDashKpis() {
  const box = document.getElementById('dashKpis');
  if (!box) return;
  const rows = globalData.map(x => x.fullRow);
  const n = rows.length;
  const avg = n ? rows.reduce((s, r) => s + parsePct(r[COL.PCT_TASK]), 0) / n : 0;
  const rem = rows.map(r => r[COL.REMAIN_DAYS]).filter(v => v !== '' && v != null && !isNaN(v)).map(Number);
  const soon = rem.filter(d => d >= 0 && d <= 7).length;
  const late = rem.filter(d => d < 0).length;
  const card = (cls, label, value, sub) => `<div class="kpi ${cls}"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-sub">${sub}</div></div>`;
  box.innerHTML =
    card('k-navy', 'Active projects', n, 'aircraft in the hangars you can view') +
    card('k-green', 'Average % Closed', avg.toFixed(1) + '%', 'of all tasks') +
    card('k-amber', 'RTS within 7 days', soon, 'needs attention') +
    card('k-red', 'Past RTS', late, 'beyond target date');
}

function renderDashboardTable() {
  applyLiveRemainingDays();
  renderDashKpis();
  const tbody = document.getElementById('dashboardBody');
  const q = dashView.q.trim().toLowerCase();
  const rows = globalData.filter(row => {
    const r = row.fullRow;
    if (dashView.hangar && String(r[COL.HANGAR] || '').toUpperCase() !== dashView.hangar) return false;
    if (!q) return true;
    return [r[COL.REV], r[COL.AC_REG], r[COL.CUST], r[COL.MAINT_TYPE], r[COL.LOC]].join(' ').toLowerCase().includes(q);
  });
  const cnt = document.getElementById('dashCount');
  if (cnt) cnt.textContent = rows.length === globalData.length ? `${rows.length} projects` : `${rows.length} of ${globalData.length} projects`;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="table-empty">${globalData.length === 0 ? 'No data yet.' : 'No projects match the filter.'}</td></tr>`;
    return;
  }
  let html = '';
  rows.forEach(row => {
    const r = row.fullRow;
    const pct = parsePct(r[COL.PCT_TASK]);
    const fill = pct >= 100 ? 'is-done' : (pct < 30 ? 'is-low' : '');
    const pctLabel = r[COL.PCT_TASK] ? esc(r[COL.PCT_TASK]) : '0%';
    const hg = String(r[COL.HANGAR] || ''), lc = String(r[COL.LOC] || '');
    const hangarSub = (hg && !lc.toUpperCase().includes(hg.toUpperCase())) ? `<div class="ac-sub">${esc(hg)}</div>` : '';
    html += `<tr>
      <td><span class="rev-pill">${esc(r[COL.REV] || '-')}</span>${window.tbWo ? tbWo.tag(r[COL.REV]) : ''}</td>
      <td><div class="ac-cell">${esc(r[COL.AC_REG] || '-')}</div><div class="ac-sub">${esc(r[COL.AC_TYPE] || '')}</div></td>
      <td>${esc(r[COL.CUST] || '-')}</td>
      <td class="nw">${esc(r[COL.MAINT_TYPE] || '-')}</td>
      <td class="nw">${esc(r[COL.LOC] || '-')}${hangarSub}${window.parkingBadge ? parkingBadge(r[COL.AC_REG]) : ''}${notStartedBadge(r)}</td>
      <td>${remainBadge(r[COL.REMAIN_DAYS])}</td>
      <td><div class="progress"><div class="progress-track"><div class="progress-fill ${fill}" style="width:${pct}%"></div></div><span class="progress-num">${pctLabel}</span></div></td>
      <td style="text-align:center;"><div class="upd-cell"><div class="upd-time">${esc(r[0] || '-')}</div><div class="upd-by">by ${esc(r[1] || 'Unknown')}</div></div></td>
      <td style="text-align:center;">${getActionButtonsHTML(r[COL.REV], r[COL.AC_REG], 'dashboard')}</td>
    </tr>`;
  });
  tbody.innerHTML = html;
}

function renderMaterialTable() {
  let tbody = document.getElementById("materialBody"); tbody.innerHTML = "";
  if(globalData.length === 0) { tbody.innerHTML = "<tr><td colspan='8' style='text-align:center;'>No Data Available</td></tr>"; return; }
  
  let headerTh = document.querySelector("#viewMaterial table thead tr");
  if(headerTh && headerTh.children.length === 6) {
    headerTh.innerHTML = `
      <th>Revision</th>
      <th>AC Reg</th>
      <th>Maintenance Type</th>
      <th>Platform</th> 
      <th>Total Material Value</th>
      <th>Cost Avoidance</th>
      <th>Last Update Material</th>
      <th style="text-align:center;">Action</th>
    `;
  }

  globalData.forEach((row, i) => {
    let rev = row.fullRow[10] || "-", ac = row.fullRow[3] || "-", type = row.fullRow[9] || "-", key = rev + "_" + ac;
    let chartKey = rev + " (" + ac + ")";
    let lastUpdate = materialConfigMap[key] ? materialConfigMap[key].lastUpdate : "Not Updated Yet";
    let platform = materialConfigMap[key] ? (materialConfigMap[key].platform || "-") : "-"; 
    
    let colorText = isOlderThan6Hours(lastUpdate, platform) ? "color:#b91c1c;" : "color:#15803d;";
    
    let allMatValue = 0;
    let costAvoid = 0;
    if (cachedMaterialData && cachedMaterialData[chartKey] && cachedMaterialData[chartKey]._FIN) {
        allMatValue = cachedMaterialData[chartKey]._FIN.allMaterialValue || 0;
        costAvoid = cachedMaterialData[chartKey]._FIN.total || 0;
    }
    
    const fmtUsd = (num) => "$ " + (parseFloat(num)||0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let allMatStr = cachedMaterialData ? fmtUsd(allMatValue) : "Loading...";
    let costAvoidStr = cachedMaterialData ? fmtUsd(costAvoid) : "Loading...";

    let tr = document.createElement("tr");
    tr.innerHTML = `<td><b>${esc(rev)}</b></td><td>${esc(ac)}</td><td>${esc(type)}</td><td><b>${esc(platform)}</b></td>
    <td style="color:#1d5fa8; font-weight:bold;">${allMatStr}</td>
    <td style="color:#a8681f; font-weight:bold;">${costAvoidStr}</td>
    <td><span style="font-weight:bold; ${colorText}">${esc(lastUpdate)}</span></td>
    <td style="text-align:center; white-space:nowrap;">
      <button class="btn-small btn-row"  onclick="viewChartByAc('${jsq(rev)}', '${jsq(ac)}')">Chart</button> 
      <button class="btn-small btn-row"  onclick="viewMaterialDataByAc('${jsq(rev)}', '${jsq(ac)}')">Detail</button> 
      ${isViewOnly ? '' : `<button class="btn-small btn-row btn-row-primary"  onclick="openMrmModalByAc('${jsq(rev)}', '${jsq(ac)}')">Update MRM</button>`}
    </td>`;
    tbody.appendChild(tr);
  });
}

function renderTrackingTable() {
  applyLiveRemainingDays();
  let tbody = document.getElementById("trackingBody"); 
  if(globalData.length === 0) { 
      tbody.innerHTML = "<tr><td colspan='8' style='text-align:center;'>No Data Available</td></tr>"; 
      return; 
  }
  
  let htmlBuffer = "";
  
  globalData.forEach((row, i) => {
    let rev = row.fullRow[10] || "-", ac = row.fullRow[3] || "-", type = row.fullRow[9] || "-";
    let keyJc = rev + "_" + ac + "_JOBCARD", keyMdr = rev + "_" + ac + "_MDR";
    let platJc = trackingConfigMap[keyJc] ? trackingConfigMap[keyJc].platform : null, platMdr = trackingConfigMap[keyMdr] ? trackingConfigMap[keyMdr].platform : null;
    let platformStr = (platJc && platMdr && platJc === platMdr) ? platJc : (platJc || platMdr || "-");
    if(platJc && platMdr && platJc !== platMdr) platformStr = "Mixed";

    let lastUpdJc = trackingConfigMap[keyJc] ? trackingConfigMap[keyJc].lastUpdate : "";
    let lastUpdMdr = trackingConfigMap[keyMdr] ? trackingConfigMap[keyMdr].lastUpdate : "";
    let lastUpdArr = [];
    
    if (lastUpdJc) {
      let colJc = isOlderThan6Hours(lastUpdJc, platJc) ? '#b91c1c' : '#15803d';
      lastUpdArr.push(`<span style="color:${colJc}">${esc(lastUpdJc)} (Jobcard)</span>`);
    }
    if (lastUpdMdr) {
      let colMdr = isOlderThan6Hours(lastUpdMdr, platMdr) ? '#b91c1c' : '#15803d';
      lastUpdArr.push(`<span style="color:${colMdr}">${esc(lastUpdMdr)} (MDR)</span>`);
    }
    
    let lastUpdStr = lastUpdArr.length > 0 ? lastUpdArr.join("<br>") : `<span style="color:#b91c1c">Not Updated Yet</span>`;

    let statsKey = rev + "_" + ac, st = trackingStats[statsKey];
    let jcPct = st && st.jcTotal > 0 ? ((st.jcClose/st.jcTotal)*100).toFixed(2)+"%" : "0.00%";
    let mdrPct = st && st.mdrTotal > 0 ? ((st.mdrClose/st.mdrTotal)*100).toFixed(2)+"%" : "0.00%";

    htmlBuffer += `<tr><td><b>${esc(rev)}</b></td><td>${esc(ac)}</td><td>${esc(type)}</td><td><b>${esc(platformStr)}</b></td>
    <td><span style="color:#1d5fa8; font-weight:bold;">${esc(jcPct)} Closed</span></td><td><span style="color:#b45309; font-weight:bold;">${esc(mdrPct)} Closed</span></td>
    <td><span style="font-size:10px; font-weight:bold; display:block; line-height:1.4;">${lastUpdStr}</span></td>
    <td style="text-align:center; white-space:nowrap;">
      <button class="btn-small btn-row"  onclick="viewTrackingChartByAc('${jsq(rev)}', '${jsq(ac)}')">Chart</button>
      <button class="btn-small btn-row"  onclick="viewTrackingDataByAc('${jsq(rev)}', '${jsq(ac)}')">Detail</button> 
      ${isViewOnly ? '' : `<button class="btn-small btn-row btn-row-primary"  onclick="openTrackingModalByAc('${jsq(rev)}', '${jsq(ac)}')">Update</button>`}
    </td></tr>`;
  });
  
  tbody.innerHTML = htmlBuffer;
}

function renderDailyDashboardTable() {
  let tbody = document.getElementById("dailyMenuBody");
  if(globalData.length === 0) { 
      tbody.innerHTML = "<tr><td colspan='13' style='text-align:center;'>No Data Available</td></tr>"; 
      return; 
  }
  
  let htmlBuffer = "";
  
  globalData.forEach((row, i) => {
    let rev = row.fullRow[10] || "-"; let ac = row.fullRow[3] || "-"; let type = row.fullRow[9] || "-";
    let sDate = row.fullRow[12] || "";
    
    let dayStr = "-";
    if(sDate) {
      let sd = new Date(sDate); sd.setHours(0,0,0,0); let td = new Date(); td.setHours(0,0,0,0);
      dayStr = Math.floor((td - sd) / (1000 * 60 * 60 * 24)) + 1;
    }
    
    let key = rev + "_" + ac; let dm = dailyMenuStatsMap[key] || {};
    let lastShift = dm.shift || "-"; let lastUpd = dm.lastUpdateStr || "Not Updated Yet";
    
    let isRed = true;
    if(dm.timestampDate) { let diffHrs = (new Date().getTime() - dm.timestampDate) / (1000 * 60 * 60); if(diffHrs <= 7) isRed = false; }
    let colText = isRed ? "#b91c1c" : "#15803d";
    
    let capMh = dm.capMh || "0", availMh = dm.availMh || "0", burned = dm.burned || "0", util = dm.util || "0%";
    let upName = dm.updateByName || "-";
    let upRole = dm.updateByRole || "-";
    
    let hasHistory = dailyMenuStatsMap && dailyMenuStatsMap[key];
    let actionButtonHtml = "";
    if (hasHistory) {
        actionButtonHtml = `<button class="btn-small btn-row"  onclick="openDailyMenuFormByAc('${jsq(rev)}', '${jsq(ac)}', 'view')" title="Lihat data terakhir">View Last</button>`;
    } else {
        actionButtonHtml = isViewOnly ? `<span style="color:#999; font-style:italic;"> No Data</span>` : `<button class="btn-small btn-row btn-row-primary" onclick="openDailyMenuFormByAc('${jsq(rev)}', '${jsq(ac)}', 'create')">Create</button>`;
    }

    htmlBuffer += `<tr>
    <td><b>${esc(rev)}</b></td><td>${esc(ac)}</td><td>${esc(type)}</td>
    <td>${sDate ? formatDateDDMMMYYYY(sDate) : "-"}</td><td><b>${dayStr}</b></td><td>${esc(lastShift)}</td>
    <td><span style="font-weight:bold; color:${colText};">${esc(lastUpd)}</span></td>
    <td>${esc(capMh)}</td><td>${esc(availMh)}</td><td>${esc(burned)}</td><td><b>${esc(util)}</b></td>
    <td style="text-align:center; line-height:1.2;"><b>${esc(upName)}</b><br><span style="font-size:10px; color:#555;">${esc(upRole)}</span></td>
    <td style="text-align:center;">
        <div style="display:flex; gap:5px; justify-content:center;">
            ${actionButtonHtml}
        </div>
    </td></tr>`;
  });
  
  tbody.innerHTML = htmlBuffer;
}

function sortTable(colIndex, thElement, isNumeric = false, viewType = 'dashboard') {
  if (currentSortCol === colIndex) {
    currentSortAsc = !currentSortAsc;
  } else { 
    currentSortCol = colIndex; 
    currentSortAsc = true;
  }
  
  document.querySelectorAll('.sort-icon').forEach(el => el.innerHTML = '');
  if (thElement && thElement.querySelector('.sort-icon')) {
    thElement.querySelector('.sort-icon').innerHTML = currentSortAsc ? '▲' : '▼';
  }
  
  globalData.sort((a, b) => {
    let valA = a.fullRow[colIndex] || "";
    let valB = b.fullRow[colIndex] || "";
    if (isNumeric) { 
      valA = parseFloat(valA.toString().replace(/%/g, '').replace(/,/g, '')) || 0; 
      valB = parseFloat(valB.toString().replace(/%/g, '').replace(/,/g, '')) || 0; 
      return currentSortAsc ? valA - valB : valB - valA; 
    } else { 
      valA = valA.toString().toLowerCase(); 
      valB = valB.toString().toLowerCase(); 
      if (valA < valB) return currentSortAsc ? -1 : 1; 
      if (valA > valB) return currentSortAsc ? 1 : -1; 
      return 0; 
    }
  });

  if (viewType === 'dashboard') renderDashboardTable();
  else if (viewType === 'material') renderMaterialTable();
  else if (viewType === 'tracking') renderTrackingTable();
  else if (viewType === 'daily' && typeof renderDailyDashboardTable === 'function') renderDailyDashboardTable();

  let tvView = document.getElementById('viewTvDashboard');
  if (tvView && tvView.style.display === 'block') {
      renderTvDashboard(true);
  }
}

function showInputForm(dataIndex = null) {
  document.getElementById("mainWorkspacePage").style.display = "none";
  document.getElementById("inputPage").style.display = "block"; 
  document.getElementById("editRowIndex").value = dataIndex !== null ? globalData[dataIndex].rowIndex : ""; 
  localStorage.setItem("tb_page", "input");
  
  let hangarSelect = document.getElementById("f_Hangar");
  if (isSuperAdmin || isEditAll) hangarSelect.innerHTML = '<option value="HANGAR 1">HANGAR 1</option><option value="HANGAR 3">HANGAR 3</option>'; 
  else hangarSelect.innerHTML = `<option value="${esc(currentHangar)}">${esc(currentHangar)}</option>`;

  if(dataIndex !== null) { 
    currentYesterdayData = globalData[dataIndex].yesterday; 
    document.getElementById("formTitle").innerText = `UPDATE REPORT: ${globalData[dataIndex].fullRow[10] || 'N/A'} ( ${globalData[dataIndex].fullRow[3] || 'N/A'} - ${globalData[dataIndex].fullRow[9] || 'N/A'} )`; 
  } else { 
    currentYesterdayData = null;
    document.getElementById("formTitle").innerText = "ADD NEW AIRCRAFT"; 
  }

  let colIndexForData = 2;
  formSchema.forEach((col) => {
    if (col.ignoreSave) { 
        let field = document.getElementById("f_" + col.name);
        field.value = ""; 
        if (col.name === "WO Number") {
            delete field.dataset.touched;
            field.placeholder = "Contoh: WO-ATC-CHK-24-0170";
            if (window.tbWo) { field.value = dataIndex !== null ? tbWo.get(globalData[dataIndex].fullRow[10]) : ""; tbWo.load(true); }
        }
        if (col.name === "Barchart Revision" && dataIndex !== null) {
            field.readOnly = true;
            field.style.backgroundColor = "#e9ecef";
            field.style.fontWeight = "bold";
            field.placeholder = "Auto-Sync dari Gantt";
            let ac = globalData[dataIndex].fullRow[3];
            let rev = globalData[dataIndex].fullRow[10];
            let key = rev + "_" + ac;
            field.value = ganttHistoryMap[key] ? ganttHistoryMap[key].counter : "0";
        }
        if (col.name === "Next Milestone" && dataIndex !== null) {
             field.value = globalData[dataIndex].fullRow[48] || ""; 
        }
        if (col.name === "Free Text" && dataIndex !== null) {
             field.value = globalData[dataIndex].fullRow[49] || ""; 
        }
        if (col.name === "PIC Material" && dataIndex !== null) {
             field.value = globalData[dataIndex].fullRow[51] || ""; 
        }
        return;
    }
    
    let val = dataIndex !== null ? (globalData[dataIndex].fullRow[colIndexForData] || "") : "";
    if(col.type === "highlight") { 
        setHighlightData(col.name, val);
    } else { 
        if (col.type === "date") val = formatDateForInput(val);
        if (col.name === "Hangar" && dataIndex === null && !isSuperAdmin && !isEditAll) { val = currentHangar; } 
        document.getElementById("f_" + col.name).value = val === "Belum Tiba di GMF" ? "Not Yet Arrived at GMF" : val; 
    }
    colIndexForData++;
  });

  if (dataIndex !== null) {
      let revVal = document.getElementById("f_Revision").value.trim();
      let acVal = document.getElementById("f_AC Reg").value.trim();
      let key = revVal + "_" + acVal;
      let targetInputs = {
          totalJc: document.getElementById("f_Total JC"),
          jcClose: document.getElementById("f_JC Close"),
          totalMdr: document.getElementById("f_Total MDR"),
          mdrClose: document.getElementById("f_MDR Close"),
          cap: document.getElementById("f_MHRS Capacity"),
          avail: document.getElementById("f_MHRS Avail"),
          burn: document.getElementById("f_MHRS Burn"),
          util: document.getElementById("f_MHRS Utilization")
      };

      if(trackingStats && trackingStats[key]) {
         if(targetInputs.totalJc) targetInputs.totalJc.value = trackingStats[key].jcTotal || 0;
         if(targetInputs.jcClose) targetInputs.jcClose.value = trackingStats[key].jcClose || 0;
         if(targetInputs.totalMdr) targetInputs.totalMdr.value = trackingStats[key].mdrTotal || 0;
         if(targetInputs.mdrClose) targetInputs.mdrClose.value = trackingStats[key].mdrClose || 0;
      }

      if(dailyMenuStatsMap && dailyMenuStatsMap[key]) {
         let dm = dailyMenuStatsMap[key];
         if(targetInputs.cap) targetInputs.cap.value = dm.capMh || 0;
         if(targetInputs.avail) targetInputs.avail.value = dm.availMh || 0;
         if(targetInputs.burn) targetInputs.burn.value = dm.burned || 0;
         if(targetInputs.util) targetInputs.util.value = dm.util || "0%"; 
      }
      
      activeFormKey = key;
      currentJobOrders = { jc: [], mdr: [] }; 
      rebuildDatalists([], []);

      google.script.run.withSuccessHandler(res => {
          if (activeFormKey !== key) return; 
          if(res.status) {
              currentJobOrders.jc = res.jc;
              currentJobOrders.mdr = res.mdr;
              rebuildDatalists(res.jc, res.mdr); 
              runCalculations(); // tandai order close setelah data order tiba
          }
      }).getOrdersForDailyMenu(revVal, acVal);
  } else {
      activeFormKey = "";
      currentJobOrders = { jc: [], mdr: [] };
      rebuildDatalists([], []); 
  }
  runCalculations();
}

function applyLiveRemainingDays() {
    let today = new Date();
    today.setHours(0,0,0,0);

    globalData.forEach(row => {
        let r = row.fullRow;
        let planD = r[13]; 
        let revD = r[14];  
        
        let targetStr = (revD && revD.toString().trim() !== "") ? revD : planD;
        
        if (targetStr && targetStr.toString().trim() !== "") {
            let targetDate = new Date(targetStr);
            if (!isNaN(targetDate)) {
                targetDate.setHours(0,0,0,0);
                let diffDays = Math.round((targetDate - today) / (1000 * 60 * 60 * 24));
                r[15] = diffDays; 
            }
        }
    });
}

function runCalculations() {
  const getVal = (id) => document.getElementById("f_"+id).value, 
        setVal = (id, val) => document.getElementById("f_"+id).value = val, 
        getNum = (id) => parseFloat(String(getVal(id)).replace(/,/g, '')) || 0;
        
  let startD = new Date(getVal("Start Date")), 
      planD = new Date(getVal("Plan RTS")), 
      revD = new Date(getVal("Revised RTS")), 
      targetRTS = isNaN(revD) ? planD : revD;
  
  if(!isNaN(startD) && !isNaN(targetRTS)) {
      setVal("TAT", Math.ceil(Math.abs(targetRTS - startD) / (1000 * 60 * 60 * 24)) + 1);
  } else {
      setVal("TAT", "");
  }
  
  if(!isNaN(targetRTS)) { 
      let today = new Date();
      today.setHours(0,0,0,0); 
      let targetZero = new Date(targetRTS); 
      targetZero.setHours(0,0,0,0);
      let diffDays = Math.round((targetZero - today) / (1000 * 60 * 60 * 24));
      setVal("Remaining Day RTS", diffDays);
  } else {
      setVal("Remaining Day RTS", "");
  }

  let tJC = getNum("Total JC"), cJC = getNum("JC Close"), 
      tMDR = getNum("Total MDR"), cMDR = getNum("MDR Close");
  setVal("JC Open", tJC - cJC); 
  setVal("% JC Close", tJC > 0 ? ((cJC/tJC)*100).toFixed(2) + "%" : "0%");
  setVal("MDR Open", tMDR - cMDR); 
  setVal("% MDR Close", tMDR > 0 ? ((cMDR/tMDR)*100).toFixed(2) + "%" : "0%");
  let totalT = tJC + tMDR, closeT = cJC + cMDR, openT = totalT - closeT;
  setVal("Total Task", totalT);
  setVal("Task Closed", closeT); 
  setVal("Task Open", openT);
  
  let valPctJc = tJC > 0 ? (cJC / tJC) * 100 : 0;
let valPctMdr = tMDR > 0 ? (cMDR / tMDR) * 100 : 0;

if(tJC > 0 || tMDR > 0) { 
    let avgClosed = (valPctJc + valPctMdr) / 2;
    setVal("% Closed", avgClosed.toFixed(2) + "%");
    setVal("% Open", (100 - avgClosed).toFixed(2) + "%");
} else { 
    setVal("% Closed", "0%"); 
    setVal("% Open", "0%");
}
  
  let mAvail = getNum("MHRS Avail"), mBurn = getNum("MHRS Burn");
  if(mAvail > 0) {
      setVal("MHRS Utilization", ((mBurn/mAvail)*100).toFixed(2) + "%");
  } else {
      setVal("MHRS Utilization", "0%");
  }
  
  buildLiveSummary(startD, planD, targetRTS);
}

function buildLiveSummary(startD, planD, targetRTS) {
  markClosedRows();
  const getVal = (id) => document.getElementById("f_"+id).value;
  let maintDayStr = "-", agreedTatStr = "-", initialTatStr = "-";
  
  if(!isNaN(startD)) {
    let today = new Date();
    today.setHours(0,0,0,0); let startZero = new Date(startD); startZero.setHours(0,0,0,0);
    let diffMaint = Math.floor((today - startZero) / (1000 * 60 * 60 * 24)) + 1;
    if(!isNaN(planD)) initialTatStr = Math.floor((planD - startZero) / (1000 * 60 * 60 * 24)) + 1;
    if(!isNaN(targetRTS)) { agreedTatStr = Math.floor((targetRTS - startZero) / (1000 * 60 * 60 * 24)) + 1;
    maintDayStr = `${diffMaint} of ${agreedTatStr}`; } else maintDayStr = `${diffMaint} of -`;
  }
  
  let yesterdayStr = currentYesterdayData ? `YESTERDAY\nJC : ${currentYesterdayData.jcPct || "0%"} (${currentYesterdayData.jcClose || "0"} of ${currentYesterdayData.totalJc || "0"})\nMDR : ${currentYesterdayData.mdrPct || "0%"} (${currentYesterdayData.mdrClose || "0"} of ${currentYesterdayData.totalMdr || "0"})` : `YESTERDAY\nJC : - (- of -)\nMDR : - (- of -)`;
  let freeTextVal = getVal("Free Text") ? getVal("Free Text").trim() : "";
  let freeTextDisplay = freeTextVal ? `${freeTextVal}\n\n` : "";
  let text = `*MAINTENANCE REPORT ${getVal("AC Reg")||"-"}*\n*${formatSummaryDate(new Date()).toUpperCase()}*\n*${getVal("Maintenance Type")||"-"}*\n\n*PROJECT STATUS :*\n· Start Maint Date : ${formatSummaryDate(getVal("Start Date"))}\n· Maint. Day : ${maintDayStr}\n· TAT Initial : ${initialTatStr}\n· Agreed TAT : ${agreedTatStr}\n· Initial RTS Date : ${formatSummaryDate(getVal("Plan RTS"))}\n· Agreed RTS Date : ${formatSummaryDate(getVal("Revised RTS"))}\n· Barchart Revision : ${getVal("Barchart Revision")||"-"}\n· Phase : ${getVal("General Phase")||"-"}\n· Next Milestone : ${getVal("Next Milestone")||"-"}\n· PIC Material : ${getVal("PIC Material")||"-"}\n\nTODAY\nJC : ${getVal("% JC Close")||"0%"} (${getVal("JC Close")||"0"} of ${getVal("Total JC")||"0"})\nMDR : ${getVal("% MDR Close")||"0%"} (${getVal("MDR Close")||"0"} of ${getVal("Total MDR")||"0"})\n\n${yesterdayStr}\n\n${freeTextDisplay}`;
  let dailyMenuItems = [];
  let hiliteItems = [];
  
  ["ENGINE", "WING", "TAIL", "HYD/LG", "CARGO", "AVIONIC", "STRUCTURE", "CABIN", "PAINTING", "OTHER"].forEach(k => {
    let arr = getHighlightData(k + " Highlight");
    if(arr.length > 0) { 
      let catName = k === "HYD/LG" ? "HYDRAULIC & LANDING GEAR" : (k === "STRUCTURE" ? "STRUCTURE & NDT" : k.toUpperCase()); 
      let dmForArea = [];
      let hlForArea = [];

      arr.forEach(item => { 
        let parts = item.split(" | ");
        let mainText = parts[0] || "";
        let typeVal = parts[1] || "Daily Menu";
        let remarkVal = parts[2] || ""; 
        let formattedLine = "";
        let customAreaTag = "";
        
        let matchArea = mainText.match(/^\[(.*?)\]\s*(.*)$/);
        if (matchArea) {
            customAreaTag = `*[${matchArea[1]}]* `;
            mainText = matchArea[2];
        }
        
        if (mainText.includes(" - ")) {
          let dashIdx = mainText.indexOf(" - ");
          let orderNo = mainText.substring(0, dashIdx).trim();
          let desc = mainText.substring(dashIdx + 3).trim();
          formattedLine = `> ${customAreaTag}*${orderNo}* - ${desc}`;
        } else {
          formattedLine = `> ${customAreaTag}${mainText.trim()}`;
        }

        if (remarkVal) {
          formattedLine += ` (${remarkVal})`;
        }

        if (isClosedOrder(mainText.split(' - ')[0])) {
          formattedLine += ` (CLOSE)`;
        }

        if (typeVal === "Hilite") {
            hlForArea.push(formattedLine);
        } else {
            dmForArea.push(formattedLine);
        }
      }); 
      
      let finalCatName = `*${catName}*`;
      if (k === "OTHER") finalCatName = "*OTHER AREA*";

      if (dmForArea.length > 0) {
          dailyMenuItems.push(finalCatName);
          dailyMenuItems.push(...dmForArea);
          dailyMenuItems.push(""); 
      }

      if (hlForArea.length > 0) {
          hiliteItems.push(finalCatName);
          hiliteItems.push(...hlForArea);
          hiliteItems.push(""); 
      }
    }
  });

  if (dailyMenuItems.length > 0) {
      text += `*DAILY MENU :*\n`;
      text += dailyMenuItems.join('\n').trim() + `\n\n`;
  }

  if (hiliteItems.length > 0) {
      text += `*HIGHLIGHT :*\n`;
      text += hiliteItems.join('\n').trim();
  }
  
  document.getElementById("summaryText").value = text; 
  document.getElementById("Join Text").value = text;
}

function saveReport() {
          setLoading("saveBtn","saveSpin",true);
          let rowIndex = document.getElementById("editRowIndex").value, recordData = [];
          
          formSchema.forEach((col) => { 
            if(col.ignoreSave) return; 
            if(col.type === "highlight") {
              recordData.push(getHighlightData(col.name).join("\n")); 
            } else {
              recordData.push(document.getElementById("f_" + col.name).value); 
            }
          });

          while(recordData.length < 50) { recordData.push(""); }
          recordData[44] = document.getElementById("Join Text").value || "";  
          recordData[46] = document.getElementById("f_Next Milestone").value || ""; 
          recordData[47] = document.getElementById("f_Free Text").value || "";
          recordData[49] = document.getElementById("f_PIC Material").value || "";

          // MENCARI ORIGINAL AC REG & REV DARI GLOBAL DATA UNTUK KUNCI PENCARIAN BACKEND
          let oldAcReg = document.getElementById("f_AC Reg").value || "N/A";
          let oldRev = document.getElementById("f_Revision").value || "N/A";
          if (rowIndex) {
              let rIndex = parseInt(rowIndex);
              let oldData = globalData.find(r => r.rowIndex === rIndex);
              if (oldData) {
                  oldAcReg = oldData.fullRow[3] || oldAcReg;
                  oldRev = oldData.fullRow[10] || oldRev;
              }
          }

          google.script.run.withSuccessHandler(res => { 
            setLoading("saveBtn","saveSpin",false); 
            if(res.status) { 
                const woField = document.getElementById("f_WO Number");
                if (window.tbWo && woField.dataset.touched) tbWo.save(document.getElementById("f_Revision").value, document.getElementById("f_AC Reg").value, woField.value);
                document.getElementById("inputPage").style.display = "none";
                document.getElementById("mainWorkspacePage").style.display = "block";
                if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('dashboard');
            } else {
                showToast(res.msg); 
            }
          }).saveReportData(recordData, rowIndex ? parseInt(rowIndex) : null, currentUser, currentEmpid, oldAcReg, oldRev);
        }

function updateTypeColor(sel) { 
  sel.style.color = sel.value === 'Hilite' ? '#b91c1c' : '#1d5fa8';
}
function addHlRow(name, isFirst = false) {
  let wrapper = document.getElementById("wrapper_" + name);
  let div = document.createElement("div"); 
  div.className = "hl-row";
  div.draggable = true; 
  div.style.display = "flex";
  div.style.gap = "8px";
  div.style.alignItems = "center";
  div.style.marginTop = "8px";

  // Pasang Event Listeners
  div.addEventListener('dragstart', handleHlDragStart);
  div.addEventListener('dragover', handleHlDragOver);
  div.addEventListener('drop', handleHlDrop);
  div.addEventListener('dragend', handleHlDragEnd);

  let btnHTML = isFirst 
    ? `<button class="hl-btn" type="button" onclick="addHlRow('${name}')">+</button>` 
    : `<button class="hl-btn remove" type="button" onclick="this.parentElement.remove(); runCalculations();">-</button>`;
    
  let customAreaHTML = name === 'OTHER Highlight' ? `<input type="text" class="custom-area-input" style="width:25%" placeholder="Area Name">` : '';

  div.innerHTML = `
    <span class="drag-handle" style="cursor: grab; font-size: 18px; color: #aaa; padding-right: 5px;">☰</span>
    <div style="display:flex; flex:1; gap:8px;">
      ${customAreaHTML}
      <input type="text" class="order-input" style="width:25%" list="order-list" placeholder="Order No" onchange="handleHighlightAutofill(this, 'order')">
      <input type="text" class="desc-input" style="width:50%" list="desc-list" placeholder="Enter highlight" onchange="handleHighlightAutofill(this, 'desc')">
      <input type="text" class="remark-input" style="width:25%" placeholder="Remark (Opt)">
    </div>
    <select onchange="updateTypeColor(this)" style="color:#1d5fa8; font-weight:bold;">
      <option value="Daily Menu" selected style="color:#1d5fa8">Daily Menu</option>
      <option value="Hilite" style="color:#b91c1c">Hilite</option>
    </select>
    ${btnHTML}`;

  if (isFirst) {
    wrapper.appendChild(div);
  } else {
    if (wrapper.children.length > 1) {
      wrapper.insertBefore(div, wrapper.children[1]);
    } else {
      wrapper.appendChild(div);
    }
    setTimeout(() => { div.querySelector('.order-input').focus(); }, 50);
  }
}

function getHighlightData(name) {
  let wrapper = document.getElementById("wrapper_" + name);
  let data = [];
  if (!wrapper) return data;

  let rows = wrapper.querySelectorAll(".hl-row");
  rows.forEach(row => {
    let orderInput = row.querySelector(".order-input");
    let descInput = row.querySelector(".desc-input");
    let remarkInput = row.querySelector(".remark-input");
    let customAreaInput = row.querySelector(".custom-area-input");
    let typeSelect = row.querySelector("select");
    
    let typeVal = typeSelect ? typeSelect.value : "Daily Menu";
    let areaVal = customAreaInput ? customAreaInput.value.trim() : "";
    
    if (orderInput && descInput) {
      let orderVal = orderInput.value.trim();
      let descVal = descInput.value.trim();
      let remarkVal = remarkInput ? remarkInput.value.trim() : "";
      
      let baseText = "";
      if (orderVal && descVal) {
        baseText = `${orderVal} - ${descVal}`;
      } else if (descVal) {
        baseText = descVal;
      } else if (orderVal) {
        baseText = orderVal;
      }

      if (baseText || areaVal) {
          if (areaVal) baseText = `[${areaVal}] ${baseText}`.trim();
          data.push(`${baseText} | ${typeVal} | ${remarkVal}`);
      }
    }
  });
  return data;
}

function setHighlightData(name, rawString) {
  let wrapper = document.getElementById("wrapper_" + name); 
  wrapper.innerHTML = "";

  if (!rawString) { 
    addHlRow(name, true);
    return;
  }
  
  rawString.split("\n").forEach((line, index) => {
    if (!line.trim()) return;

    let parts = line.split(" | ");
    let typeVal = "Daily Menu"; 
    let remarkVal = "";
    let mainText = parts[0] || "";

    if (parts.length === 2) {
        let oldPri = parts[1].trim(); 
        if (oldPri === "High" || oldPri === "Hilite") typeVal = "Hilite";
        else typeVal = "Daily Menu";
    } else if (parts.length >= 3) {
        typeVal = parts[1].trim();
        remarkVal = parts[2].trim();
    }

    let areaVal = "";
    let match = mainText.match(/^\[(.*?)\]\s*(.*)$/);
    if (match) {
        areaVal = match[1].trim();
        mainText = match[2].trim();
    }

    let orderVal = "";
    let descVal = "";
    let dashIndex = mainText.indexOf(" - "); 
    
    if (dashIndex !== -1) {
      orderVal = mainText.substring(0, dashIndex).trim();
      descVal = mainText.substring(dashIndex + 3).trim();
    } else {
      descVal = mainText;
    }

    let div = document.createElement("div");
    div.className = "hl-row";
    div.draggable = true; 
    div.style.display = "flex";
    div.style.gap = "8px";
    div.style.alignItems = "center";
    div.style.marginTop = "8px";
    
    div.addEventListener('dragstart', handleHlDragStart);
    div.addEventListener('dragover', handleHlDragOver);
    div.addEventListener('drop', handleHlDrop);
    div.addEventListener('dragend', handleHlDragEnd);
    
    let btnHTML = index === 0 
      ? `<button class="hl-btn" type="button" onclick="addHlRow('${name}')">+</button>` 
      : `<button class="hl-btn remove" type="button" onclick="this.parentElement.remove(); runCalculations();">-</button>`;
      
    let colHex = typeVal === 'Hilite' ? '#b91c1c' : '#1d5fa8';
    let customAreaHTML = name === 'OTHER Highlight' ? `<input type="text" class="custom-area-input" style="width:25%" placeholder="Area Name" value="${escapeHTML(areaVal)}">` : '';

    div.innerHTML = `
      <span class="drag-handle" style="cursor: grab; font-size: 18px; color: #aaa; padding-right: 5px;">☰</span>
      <div style="display:flex; flex:1; gap:8px;">
        ${customAreaHTML}
        <input type="text" class="order-input" style="width:25%" list="order-list" placeholder="Order No" onchange="handleHighlightAutofill(this, 'order')" value="${escapeHTML(orderVal)}">
        <input type="text" class="desc-input" style="width:50%" list="desc-list" placeholder="Enter highlight" onchange="handleHighlightAutofill(this, 'desc')" value="${escapeHTML(descVal)}">
        <input type="text" class="remark-input" style="width:25%" placeholder="Remark (Opt)" value="${escapeHTML(remarkVal)}">
      </div>
      <select onchange="updateTypeColor(this)" style="color:${colHex}; font-weight:bold;">
        <option value="Daily Menu" style="color:#1d5fa8" ${typeVal === "Daily Menu" ? "selected" : ""}>Daily Menu</option>
        <option value="Hilite" style="color:#b91c1c" ${typeVal === "Hilite" ? "selected" : ""}>Hilite</option>
      </select>
      ${btnHTML}
    `;
    wrapper.appendChild(div);
  }); 
  
  if (wrapper.innerHTML === "") { addHlRow(name, true); }
}

function createAddBtn(name) { let b = document.createElement("button"); b.className="hl-btn"; b.type="button"; b.innerText="+"; b.onclick = function(){addHlRow(name)}; return b; }
// ==========================================
// 6. MRM / MATERIAL DATA & CHART LOGIC
// ==========================================
// Kosongkan pilihan file Excel supaya file project sebelumnya tidak terbawa. Isian Google Sheet sengaja dibiarkan.
function resetUploadModal(modalId) {
  document.getElementById(modalId).querySelectorAll('input[type="file"]').forEach(input => {
    input.value = "";
    const label = document.getElementById((input.getAttribute("onchange").match(/'([^']+)'/) || [])[1]);
    if (!label) return;
    if (label.dataset.defaultText === undefined) label.dataset.defaultText = label.innerText;
    label.innerText = label.dataset.defaultText; label.style.color = "";
  });
}

// Isi file Xpream tidak memuat nomor revisi, jadi kecocokan project dicek dari nama file aslinya.
function checkXpreamFileName(file, type, rev) {
  const tag = type === "JOBCARD" ? "JC" : type;
  const m = file.name.match(/_(JC|MDR|MRM)_TRACKING_(\d+)/i);
  if (!m) return `Nama file "${file.name}" bukan nama asli export Xpream. Gunakan file hasil download tanpa mengganti namanya.`;
  if (m[1].toUpperCase() !== tag) return `File "${file.name}" adalah file ${m[1].toUpperCase()}, bukan ${tag}.`;
  if (Number(m[2]) !== Number(rev)) return `File "${file.name}" milik revisi ${Number(m[2])}, bukan revisi ${rev}.`;
  return "";
}

// Notifikasi di bawah field link jika spreadsheet yang sama sudah dipakai project lain (tidak memblokir).
function showGsLinkNotice(inputId, configMap, rev, acReg) {
  const input = document.getElementById(inputId);
  let note = document.getElementById(inputId + "Note");
  if (!note) {
    note = document.createElement("div"); note.id = inputId + "Note";
    note.style.cssText = "color:#b45309; font-size:12px; margin-top:4px;";
    input.insertAdjacentElement("afterend", note);
    input.addEventListener("input", () => input.refreshNotice());
  }
  input.refreshNotice = () => {
    const sheetId = link => (String(link || "").match(/\/d\/([\w-]+)/) || [])[1];
    const id = sheetId(input.value), own = rev + "_" + acReg;
    const others = !id ? [] : Object.keys(configMap).filter(key => {
      const c = configMap[key];
      return key.split("_").slice(0, 2).join("_") !== own && c.platform === "Google Sheet" && sheetId(c.gsLink) === id;
    }).map(key => { const parts = key.split("_"); return `${parts[1]} (${parts[0]})`; });
    note.textContent = others.length ? `Perhatian: link ini sudah digunakan oleh ${[...new Set(others)].join(", ")}.` : "";
  };
  input.refreshNotice();
}

function openMrmModal(index) {
  let row = globalData[index].fullRow;
  resetUploadModal("mrmUpdateModal");
  document.getElementById("mrmRev").value = row[10] || ""; 
  document.getElementById("mrmAcReg").value = row[3] || ""; 
  document.getElementById("mrmType").value = row[9] || "";
  document.getElementById("mrmPlatform").value = ""; 
  toggleMrmFields();

  let key = (row[10]||"") + "_" + (row[3]||"");
  if(materialConfigMap[key] && materialConfigMap[key].platform === "Google Sheet") {
      let cfg = materialConfigMap[key];
      document.getElementById("mrmPlatform").value = "Google Sheet"; 
      document.getElementById("mrmGsLink").value = cfg.gsLink; 
      document.getElementById("mrmGsSheet").value = cfg.gsSheet;
      
      document.getElementById("mrmColPn").value = cfg.c_pn; 
      document.getElementById("mrmColAltPn").value = cfg.c_altpn; 
      document.getElementById("mrmColDesc").value = cfg.c_desc;
      document.getElementById("mrmColType").value = cfg.c_type; 
      document.getElementById("mrmColQty").value = cfg.c_qty; 
      document.getElementById("mrmColUom").value = cfg.c_uom; 
      document.getElementById("mrmColStatus").value = cfg.c_status;
      document.getElementById("mrmColOrder").value = cfg.c_order || "";
      document.getElementById("mrmColSto").value = cfg.c_sto || "";
      document.getElementById("mrmColDn").value = cfg.c_dn || "";
      document.getElementById("mrmColToBatch").value = cfg.c_toBatch || "";
      document.getElementById("mrmColPoNum").value = cfg.c_poNum || "";
      document.getElementById("mrmColPoDate").value = cfg.c_poDate || "";
      document.getElementById("mrmColPoVal").value = cfg.c_poVal || "";
      document.getElementById("mrmColAwb").value = cfg.c_awb || "";
      document.getElementById("mrmColEta").value = cfg.c_eta || "";

      toggleMrmFields();
  }
  showGsLinkNotice("mrmGsLink", materialConfigMap, row[10] || "", row[3] || "");
  document.getElementById("mrmUpdateModal").style.display = "flex";
}

function closeMrmModal() { document.getElementById("mrmUpdateModal").style.display = "none"; }

function toggleMrmFields() {
  let plat = document.getElementById("mrmPlatform").value;
  document.getElementById("mrmGsFields").style.display = plat === "Google Sheet" ? "grid" : "none";
  document.getElementById("mrmXpreamFields").style.display = plat === "Xpream" ? "block" : "none";
  document.getElementById("btnProcessMrm").style.display = plat ? "block" : "none";
}

// Kolom Xpream dicari berdasarkan NAMA di baris judul, bukan urutan, karena susunan export bisa berbeda.
const XPREAM_COLS = {
  JOBCARD: { seq: "Seq", seqGa: "Seq GA", order: "Order No", desc: "Description", planMh: "Pmhrs", skill: "Skill", area: "Zone / Area", phase: "Phase", status: "Jobcard Track", dateClose: "Date Done", remark: "Remark", free: "Shop Remark" },
  MDR: { seq: "Seq", order: "Order No", orig: "Originating", desc: "Description", planMh: "Pmhrs", skill: "Skill", area: "Zone / Area", status: "MDR Track", dateClose: "Date Done", remark: "Remark", free: "Shop Remark" },
  MRM: { order: "Order", pn: "Part Number", altPn: "Alternate Part Number", desc: "Material Description", type: "Type", qty: "Qty Req", uom: "UOM", status: ["Material Fullfilment Status", "Material Fulfillment Status"], sto: "STO Number", dn: "DN Number", toBatch: "TO Number", poNum: "Purchase Order", poDate: "Date of PO", poVal: "PO Net Value", awb: "AWB Number", eta: "ETA" }
};
// Kolom yang boleh tidak ada (misalnya disembunyikan untuk akun tertentu); selain ini file ditolak.
const XPREAM_OPTIONAL = ["free", "altPn", "sto", "dn", "toBatch", "poNum", "poDate", "poVal", "awb", "eta"];

function parseXpreamRows(json, type) {
  const norm = v => String(v == null ? "" : v).trim().replace(/\s+/g, " ").toUpperCase();
  const header = Array.from(json[0] || [], norm);
  const cols = XPREAM_COLS[type], idx = {}, missing = [];
  Object.keys(cols).forEach(key => {
    const names = [].concat(cols[key]);
    const found = names.map(n => header.indexOf(norm(n))).find(i => i >= 0);
    if (found !== undefined) idx[key] = found;
    else if (!XPREAM_OPTIONAL.includes(key)) missing.push(names[0]);
  });
  if (missing.length) throw new Error(`File ${type} tidak sesuai. Kolom tidak ditemukan: ${missing.join(", ")}`);

  return json.slice(1).filter(row => row && row.length).map(row => {
    const item = {};
    Object.keys(cols).forEach(key => item[key] = (key in idx && row[idx[key]]) || "");
    if (type === "JOBCARD") item.interval = "DATA NOT HANDLED ON XPREAM";
    return item;
  });
}

function processMrmUpdate() {
  let platform = document.getElementById("mrmPlatform").value;
  let payload = { 
      rev: document.getElementById("mrmRev").value, 
      acReg: document.getElementById("mrmAcReg").value, 
      platform: platform, 
      empId: currentEmpid, 
      userName: currentUser 
  };

  if(!platform) return showToast("Please select MRM Platform first!");

  if(platform === "Google Sheet") {
      payload.gsLink = document.getElementById("mrmGsLink").value.trim();
      payload.gsSheet = document.getElementById("mrmGsSheet").value.trim();
      if(!payload.gsLink || !payload.gsSheet) return showToast("Please fill Link and Sheet Name!");
      
      payload.c_pn = document.getElementById("mrmColPn").value.trim(); 
      payload.c_altpn = document.getElementById("mrmColAltPn").value.trim();
      payload.c_desc = document.getElementById("mrmColDesc").value.trim();
      payload.c_type = document.getElementById("mrmColType").value.trim(); 
      payload.c_qty = document.getElementById("mrmColQty").value.trim(); 
      payload.c_uom = document.getElementById("mrmColUom").value.trim(); 
      payload.c_status = document.getElementById("mrmColStatus").value.trim();
      payload.c_order = document.getElementById("mrmColOrder").value.trim();
      payload.c_sto = document.getElementById("mrmColSto").value.trim();
      payload.c_dn = document.getElementById("mrmColDn").value.trim();
      payload.c_toBatch = document.getElementById("mrmColToBatch").value.trim();
      payload.c_poNum = document.getElementById("mrmColPoNum").value.trim();
      payload.c_poDate = document.getElementById("mrmColPoDate").value.trim();
      payload.c_poVal = document.getElementById("mrmColPoVal").value.trim();
      payload.c_awb = document.getElementById("mrmColAwb").value.trim();
      payload.c_eta = document.getElementById("mrmColEta").value.trim();

      sendMrmToBackend(payload);
  } else { 
      let fileInput = document.getElementById("mrmExcelFile");
      if(!fileInput.files || fileInput.files.length === 0) return showToast("Please upload Excel!");
      const nameError = checkXpreamFileName(fileInput.files[0], "MRM", payload.rev);
      if(nameError) return showToast(nameError);
      
      setLoading("btnProcessMrm", "mrmSpin", true); 
      showToast("Reading Excel file...");
      
      const reader = new FileReader();
      reader.onload = function(e) {
          try {
              const workbook = XLSX.read(new Uint8Array(e.target.result), {type: 'array'});
              const worksheet = workbook.Sheets[workbook.SheetNames.includes("MRM Tracking") ? "MRM Tracking" : workbook.SheetNames[0]];
              const json = XLSX.utils.sheet_to_json(worksheet, {header: 1});
              payload.parsedData = parseXpreamRows(json, "MRM");
              sendMrmToBackend(payload);
          } catch(err) { 
              setLoading("btnProcessMrm", "mrmSpin", false);
              showToast("Error parsing: " + err.message); 
          }
      }; 
      reader.readAsArrayBuffer(fileInput.files[0]);
  }
}

function sendMrmToBackend(payload) {
  setLoading("btnProcessMrm", "mrmSpin", true);
  showToast(" Processing & Saving Material Data...");
  
  google.script.run.withSuccessHandler(res => {
      setLoading("btnProcessMrm", "mrmSpin", false);
      if(res.status) {
          cachedMaterialData = null; 
          
          let key = payload.rev + "_" + payload.acReg;
          if (!materialConfigMap[key]) { materialConfigMap[key] = {}; }
          
          materialConfigMap[key].lastUpdate = res.timestamp;
          materialConfigMap[key].platform = payload.platform;
          
          if (payload.platform === "Google Sheet") {
              materialConfigMap[key].gsLink = payload.gsLink;
              materialConfigMap[key].gsSheet = payload.gsSheet;
              materialConfigMap[key].c_order = payload.c_order;
              materialConfigMap[key].c_pn = payload.c_pn;
              materialConfigMap[key].c_altpn = payload.c_altpn;
              materialConfigMap[key].c_desc = payload.c_desc;
              materialConfigMap[key].c_type = payload.c_type;
              materialConfigMap[key].c_qty = payload.c_qty;
              materialConfigMap[key].c_uom = payload.c_uom;
              materialConfigMap[key].c_status = payload.c_status;
              materialConfigMap[key].c_sto = payload.c_sto;
              materialConfigMap[key].c_dn = payload.c_dn;
              materialConfigMap[key].c_toBatch = payload.c_toBatch;
              materialConfigMap[key].c_poNum = payload.c_poNum;
              materialConfigMap[key].c_poDate = payload.c_poDate;
              materialConfigMap[key].c_poVal = payload.c_poVal;
              materialConfigMap[key].c_awb = payload.c_awb;
              materialConfigMap[key].c_eta = payload.c_eta;
          }
          
          renderMaterialTable();
          closeMrmModal();
          
          showToast(" " + res.msg);
          setTimeout(() => {
              closeAlertModal();
              if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('material');
          }, 1500);
          
      } else {
          showToast(res.msg);
      }
  }).withFailureHandler(err => {
      setLoading("btnProcessMrm", "mrmSpin", false);
      showToast(" Error koneksi: " + err.message);
  }).processMrmUpdate(payload);
}

function viewChart(index) {
  let row = globalData[index].fullRow, rev = row[10] || "-", ac = row[3] || "-", key = rev + " (" + ac + ")";

  if (!cachedMaterialData) {
    showToast("Memuat data material, harap tunggu...");
    google.script.run.withSuccessHandler(res => {
      if (typeof closeAlertModal === "function") closeAlertModal();
      
      if(res.status) { 
          cachedMaterialData = res.data; 
          cachedMaterialStatuses = res.statuses; 
          window.materialColorMap = res.colorMap || {}; 
          
          if (!cachedMaterialData[key]) return showToast("Belum ada Data untuk pesawat ini."); 
          openChartPanel(ac, rev, key); 
      }
    }).getMaterialChartData();
  } else {
    if (!cachedMaterialData[key]) return showToast("Belum ada Data untuk pesawat ini."); 
    openChartPanel(ac, rev, key);
  }
}

function openChartPanel(ac, rev, key) {
  document.getElementById('chartTitle').innerText = `MATERIAL STATUS: ${ac} (${rev})`; 
  document.getElementById('drilldownContainer').style.display = 'none'; 
  
  let container = document.getElementById('materialChartContainer');
  container.style.display = 'block'; 
  container.scrollIntoView({ behavior: 'smooth' });
  
  if (typeof materialChartInstance !== 'undefined' && materialChartInstance) {
      materialChartInstance.destroy();
  }
  
  let acData = cachedMaterialData[key] || {};
  let totalParts = 0;

  cachedMaterialStatuses.forEach(status => { 
      if (acData[status] !== undefined) {
          totalParts += (typeof acData[status] === 'object') ? (acData[status].count || 0) : acData[status]; 
      }
  });

  if (totalParts === 0) totalParts = 1; 
  
  let barHtml = "";
  let legendHtml = "";
  let localColorMap = typeof materialColorMap !== "undefined" ? materialColorMap : {};

  cachedMaterialStatuses.forEach((status, index) => {
    if (acData[status] !== undefined) {
      let count = (typeof acData[status] === 'object') ? (acData[status].count || 0) : acData[status];
      let details = (typeof acData[status] === 'object') ? (acData[status].details || {}) : {"Rincian": count};
      
      if (count > 0) {
        let pct = parseFloat(((count / totalParts) * 100).toFixed(1));
        let bgColor = localColorMap[status];
  
        if (!bgColor) {
            bgColor = ['#1f3a5f', '#3f8f8b', '#c58b2a', '#7a6aa8', '#b4443b', '#8a97a8', '#2f6fa8', '#3f8f5f', '#9bbbd9', '#a8743a'][index % 9];
            if (status.includes("Fulfilled") || status.includes("TBS-5")) bgColor = '#15803d'; 
            if (status.includes("NO ACTION")) bgColor = '#bdc3c7'; 
        }
        
        let detailsEscaped = JSON.stringify(details).replace(/"/g, '&quot;');
        
        barHtml += `<div title="${esc(status)}: ${count} Parts (${pct}%)" 
             style="width: ${pct}%; background-color: ${bgColor}; height: 100%; cursor: pointer; border-right: 1px solid rgba(255,255,255,0.3);"
             onclick="showDrilldownChart('${jsq(status)}', ${detailsEscaped})">
        </div>`;
        
        legendHtml += `
        <div style="display: inline-flex; align-items: center; margin-right: 15px; margin-bottom: 8px; cursor: pointer;"
             onclick="showDrilldownChart('${jsq(status)}', ${detailsEscaped})">
            <span style="display:inline-block; width:12px; height:12px; background-color:${bgColor}; margin-right:6px; border-radius:2px;"></span>
            <span style="font-size:11px; color:#555;">${esc(status)}: <strong>${count}</strong> (${pct}%)</span>
        </div>`;
      }
    }
  });

  let chartCanvas = document.getElementById('mrmChart');
  if (chartCanvas) {
      chartCanvas.style.display = 'none'; 
      let oldFlex = document.getElementById('mrmFlexChartContainer');
      if (oldFlex) { oldFlex.remove(); }
      
      let flexContainer = document.createElement('div');
      flexContainer.id = 'mrmFlexChartContainer';
      flexContainer.style.width = '100%';
      flexContainer.style.clear = 'both';
      flexContainer.style.marginBottom = '20px'; 
      
      flexContainer.innerHTML = `
          <div style="padding: 10px 0; width: 100%; box-sizing: border-box; position: relative; z-index: 1;">
              <div style="display: flex; overflow: hidden; height: 28px; width: 100%; background: #eee; border-radius: 8px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 12px;">
                  ${barHtml}
              </div>
              <div style="display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 6px 12px; padding-top: 5px; max-height: 180px; overflow-y: auto;">
                  ${legendHtml}
              </div>
          </div>
      `;
      chartCanvas.parentNode.insertBefore(flexContainer, chartCanvas.nextSibling);
  }
}

function showDrilldownChart(mainStatus, detailsData) {
  let container = document.getElementById('drilldownContainer'); 
  container.style.display = 'block'; 
  document.getElementById('drilldownTitle').innerText = `BREAKDOWN: ${mainStatus}`;
  
  let canvasContainer = document.getElementById('drilldownChart').parentElement;
  canvasContainer.style.height = '120px';
  
  const ctx = document.getElementById('drilldownChart').getContext('2d'); 

  if (drilldownChartInstance) drilldownChartInstance.destroy();
  
  let subStatuses = Object.keys(detailsData), totalParts = 0, datasets = [];
  subStatuses.forEach(sub => totalParts += detailsData[sub]); 
  if (totalParts === 0) totalParts = 1;
  
  subStatuses.forEach((subStatus, idx) => {
    let count = detailsData[subStatus], pct = parseFloat(((count / totalParts) * 100).toFixed(2));
    datasets.push({ 
      label: subStatus, 
      data: [pct], 
      rawCount: [count], 
      backgroundColor: ['#1f3a5f', '#3f8f8b', '#c58b2a', '#7a6aa8', '#b4443b', '#8a97a8', '#2f6fa8', '#3f8f5f', '#9bbbd9', '#a8743a'][idx % 10], 
      borderWidth: 1 
    });
  });

  drilldownChartInstance = new Chart(ctx, {
    type: 'bar', 
    data: { labels: [mainStatus], datasets: datasets },
    options: { 
      indexAxis: 'y', 
      responsive: true, 
      maintainAspectRatio: false, 
      scales: { 
        x: { stacked: true, max: 100, ticks: { callback: v => v + '%' } }, 
        y: { stacked: true, display: false } 
      },
      plugins: { 
        legend: { 
          position: 'bottom', 
          labels: { 
            font: { size: 10 }, 
            boxWidth: 12,
            generateLabels: function(chart) {
              const datasets = chart.data.datasets;
              return datasets.map(function(dataset, i) {
                const meta = chart.getDatasetMeta(i);
                const isHidden = meta.hidden;
                const rawVal = dataset.rawCount ? dataset.rawCount[0] : 0;
                return {
                  text: dataset.label + ' : ' + rawVal,
                  fillStyle: dataset.backgroundColor,
                  strokeStyle: dataset.borderColor || dataset.backgroundColor,
                  lineWidth: dataset.borderWidth || 1,
                  hidden: isHidden,
                  datasetIndex: i
                };
              });
            }
          } 
        }, 
        tooltip: { 
          callbacks: { 
            label: function(c) { 
              return ` ${c.dataset.label}: ${c.dataset.rawCount[0]} Parts (${c.parsed.x}%)`;
            } 
          } 
        } 
      }
    }
  });
  container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeChart() { 
  document.getElementById('materialChartContainer').style.display = 'none'; 
  document.getElementById('drilldownContainer').style.display = 'none';
}

// ==========================================
// 7. MASTER TRACKING DATA OPERATIONS
// ==========================================
function openTrackingModal(index) {
  let row = globalData[index].fullRow;
  resetUploadModal("trackingUpdateModal");
  document.getElementById("trkRev").value = row[10] || "";
  document.getElementById("trkAcReg").value = row[3] || ""; 
  document.getElementById("trkType").value = row[9] || "";
  document.getElementById("trkPlatform").value = ""; 
  toggleTrackingFields();
  document.getElementById("trackingUpdateModal").style.display = "flex";
}
function closeTrackingModal() { document.getElementById("trackingUpdateModal").style.display = "none"; }

function toggleTrackingFields() {
  let plat = document.getElementById("trkPlatform").value;
  document.getElementById("trkGsFields").style.display = plat === "Google Sheet" ? "block" : "none";
  document.getElementById("trkXpreamFields").style.display = plat === "Xpream" ? "block" : "none";
  document.getElementById("btnProcessTracking").style.display = plat ? "block" : "none";
  if(plat === "Google Sheet") toggleTrackingGsDataType();
}

function toggleTrackingGsDataType() {
  setTimeout(() => showGsLinkNotice("trkGsLink", trackingConfigMap, document.getElementById("trkRev").value, document.getElementById("trkAcReg").value), 0);
  let dt = document.getElementById("trkGsDataType").value;
  document.getElementById("trkGsJobcardFields").style.display = dt === "JOBCARD" ? "grid" : "none";
  document.getElementById("trkGsMdrFields").style.display = dt === "MDR" ? "grid" : "none";

  if(dt) {
    let key = document.getElementById("trkRev").value + "_" + document.getElementById("trkAcReg").value + "_" + dt;
    if(trackingConfigMap[key] && trackingConfigMap[key].platform === "Google Sheet") {
      let c = trackingConfigMap[key]; 
      document.getElementById("trkGsLink").value = c.gsLink;
      let map = JSON.parse(c.mapJson || "{}");
      if(dt === "JOBCARD") {
        document.getElementById("trkJcSheet").value = c.gsSheet;
        document.getElementById("trkJcSeq").value = map.seq||""; 
        document.getElementById("trkJcSeqGa").value = map.seqGa||""; 
        document.getElementById("trkJcOrder").value = map.order||""; 
        document.getElementById("trkJcDesc").value = map.desc||""; 
        document.getElementById("trkJcMh").value = map.planMh||""; 
        document.getElementById("trkJcSkill").value = map.skill||"";
        document.getElementById("trkJcArea").value = map.area||""; 
        document.getElementById("trkJcPhase").value = map.phase||""; 
        document.getElementById("trkJcInt").value = map.interval||""; 
        document.getElementById("trkJcStatus").value = map.status||""; 
        document.getElementById("trkJcDate").value = map.dateClose||""; 
        document.getElementById("trkJcRem").value = map.remark||"";
        document.getElementById("trkJcFree").value = map.free||"";
        document.getElementById("trkJcDay").value = map.day||"";
      } else {
        document.getElementById("trkMdrSheet").value = c.gsSheet;
        document.getElementById("trkMdrSeq").value = map.seq||"";
        document.getElementById("trkMdrOrder").value = map.order||""; 
        document.getElementById("trkMdrOrig").value = map.orig||""; 
        document.getElementById("trkMdrDesc").value = map.desc||""; 
        document.getElementById("trkMdrMh").value = map.planMh||""; 
        document.getElementById("trkMdrSkill").value = map.skill||""; 
        document.getElementById("trkMdrArea").value = map.area||"";
        document.getElementById("trkMdrStatus").value = map.status||""; 
        document.getElementById("trkMdrDate").value = map.dateClose||""; 
        document.getElementById("trkMdrRem").value = map.remark||""; 
        document.getElementById("trkMdrFree").value = map.free||"";
        document.getElementById("trkMdrDay").value = map.day||"";
      }
    }
  }
}

function processTrackingUpdate() {
  let platform = document.getElementById("trkPlatform").value;
  if(!platform) return showToast("Please select Platform!");
  let payload = { rev: document.getElementById("trkRev").value, acReg: document.getElementById("trkAcReg").value, platform: platform, empId: currentEmpid, userName: currentUser };
  
  if(platform === "Google Sheet") {
    payload.dataType = document.getElementById("trkGsDataType").value; 
    if(!payload.dataType) return showToast("Select Data Type (JOBCARD/MDR)!");
    
    payload.gsLink = document.getElementById("trkGsLink").value.trim();
    if(!payload.gsLink) return showToast("Enter GS Link!");
    
    if(payload.dataType === "JOBCARD") {
        payload.gsSheet = document.getElementById("trkJcSheet").value.trim();
        payload.mapCols = { seq: document.getElementById("trkJcSeq").value, seqGa: document.getElementById("trkJcSeqGa").value, order: document.getElementById("trkJcOrder").value, desc: document.getElementById("trkJcDesc").value, planMh: document.getElementById("trkJcMh").value, skill: document.getElementById("trkJcSkill").value, area: document.getElementById("trkJcArea").value, phase: document.getElementById("trkJcPhase").value, interval: document.getElementById("trkJcInt").value, status: document.getElementById("trkJcStatus").value, dateClose: document.getElementById("trkJcDate").value, remark: document.getElementById("trkJcRem").value, free: document.getElementById("trkJcFree").value, day: document.getElementById("trkJcDay").value };
      } else {
        payload.gsSheet = document.getElementById("trkMdrSheet").value.trim();
        payload.mapCols = { seq: document.getElementById("trkMdrSeq").value, order: document.getElementById("trkMdrOrder").value, orig: document.getElementById("trkMdrOrig").value, desc: document.getElementById("trkMdrDesc").value, planMh: document.getElementById("trkMdrMh").value, skill: document.getElementById("trkMdrSkill").value, area: document.getElementById("trkMdrArea").value, status: document.getElementById("trkMdrStatus").value, dateClose: document.getElementById("trkMdrDate").value, remark: document.getElementById("trkMdrRem").value, free: document.getElementById("trkMdrFree").value, day: document.getElementById("trkMdrDay").value };
      } 
    sendTrackingToBackend(payload);
  } else {
    let fileJc = document.getElementById("trkExcelJc").files[0], fileMdr = document.getElementById("trkExcelMdr").files[0];
    if(!fileJc && !fileMdr) return showToast("Upload at least one Excel file (JC or MDR)!");
    const nameError = (fileJc && checkXpreamFileName(fileJc, "JOBCARD", payload.rev)) || (fileMdr && checkXpreamFileName(fileMdr, "MDR", payload.rev));
    if(nameError) return showToast(nameError);
    // v10.3: MDR baru dikirim setelah JC berhasil, supaya keduanya tidak berebut antrean.
    if(fileJc && fileMdr) processXpreamTracking(fileJc, "JOBCARD", payload, () => processXpreamTracking(fileMdr, "MDR", payload));
    else if(fileJc) processXpreamTracking(fileJc, "JOBCARD", payload);
    else processXpreamTracking(fileMdr, "MDR", payload);
  }
}

function processXpreamTracking(file, type, basePayload, next) {
  let payload = JSON.parse(JSON.stringify(basePayload)); 
  payload.dataType = type;
  setLoading("btnProcessTracking", "trkSpin", true); 
  showToast(`Reading Excel ${type}...`);
  
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), {type: 'array'});
      const wsName = wb.SheetNames.find(n => n.toUpperCase().includes(type)) || wb.SheetNames[0];
      const json = XLSX.utils.sheet_to_json(wb.Sheets[wsName], {header: 1});
      payload.parsedData = parseXpreamRows(json, type); 
      sendTrackingToBackend(payload, next);
    } catch(err) { 
      setLoading("btnProcessTracking", "trkSpin", false); 
      showToast("Error parsing: " + err.message); 
    }
  }; 
  reader.readAsArrayBuffer(file);
}

function sendTrackingToBackend(payload, next) {
  setLoading("btnProcessTracking", "trkSpin", true); 
  showToast(` Saving ${payload.dataType} Data...`);
  
  google.script.run.withSuccessHandler(res => {
    setLoading("btnProcessTracking", "trkSpin", false); 
    
    if(res.status) { 
        let key = payload.rev + "_" + payload.acReg + "_" + payload.dataType;
        if (!trackingConfigMap[key]) { trackingConfigMap[key] = {}; }
        
        trackingConfigMap[key].platform = payload.platform;
        if (payload.platform === "Google Sheet") {
            trackingConfigMap[key].gsLink = payload.gsLink;
            trackingConfigMap[key].gsSheet = payload.gsSheet;
            trackingConfigMap[key].mapJson = JSON.stringify(payload.mapCols);
        }
        
        if (next) { showToast(res.msg); next(); return; }
        closeTrackingModal();
        document.getElementById("mainWorkspacePage").style.display = "block";
        switchTab('tracking'); 
        
        showToast(res.msg);
        if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('tracking');
    } else {
        showToast(res.msg);
    }
  }).withFailureHandler(err => {
      setLoading("btnProcessTracking", "trkSpin", false);
      showToast(" Error koneksi: " + err.message);
  }).processTrackingUpdate(payload);
}


function closeShowTracking() { document.getElementById("showTrackingModal").style.display = "none"; }


function massUpdateGS() {
  if (!isSuperAdmin) {
    showToast(" Akses Ditolak: Fitur Sync Massal hanya dapat dijalankan oleh akun dengan Role ADMIN.\n\nSilahkan gunakan Tombol Update - Process Update melalui masing-masing tab dan registrasi pesawat");
    return; 
  }
  document.getElementById('syncModal').style.display = 'flex';
}

function closeSyncModal() {
  document.getElementById('syncModal').style.display = 'none';
}

function proceedMassUpdate() {
  closeSyncModal();
  setLoading("btnMassUpdate", "massSpin", true);
  
  // Non-blocking toast: Menampilkan notifikasi tanpa menghentikan layar pengguna
  let notif = document.createElement("div");
  notif.id = "bgSyncNotif";
  notif.style.cssText = "position:fixed; bottom:20px; right:20px; background:#1d5fa8; color:white; padding:15px; border-radius:8px; box-shadow:0 4px 10px rgba(0,0,0,0.2); z-index:9999; display:flex; align-items:center; gap:10px;";
  notif.innerHTML = "<div class='spinner' style='display:inline-block; border-top-color:#fff;'></div><div><b style='font-size:13px;'>Sync in Background</b><br><span style='font-size:11px;'>Anda bisa melanjutkan pekerjaan/aktivitas lain...</span></div>";
  document.body.appendChild(notif);
  
  google.script.run.withSuccessHandler(res => {
    setLoading("btnMassUpdate", "massSpin", false);
    let n = document.getElementById("bgSyncNotif");
    if(n) n.remove();
    
    showToast(res.msg);
    if(res.status) {
      document.getElementById('lastSyncLabel').innerText = res.syncLabel;
      refreshDataLatarBelakang(); 
    }
  }).executeMassUpdate(currentEmpid, currentUser);
}

// --- STATE PAGINATION TRACKING ---
let currentShowTrackingData = {
  TrkJc: { headers: [], rows: [], filtered: [], colorMap: {}, sortCol: -1, sortAsc: true, currentPage: 1, rowsPerPage: 100 },
  TrkMdr: { headers: [], rows: [], filtered: [], colorMap: {}, sortCol: -1, sortAsc: true, currentPage: 1, rowsPerPage: 100 }
};







// ==========================================
// 8. DEFINE STATUS DICTIONARY
// ==========================================
function showDefineStatusModal() {
  document.getElementById("defineStatusModal").style.display = "flex";
  document.getElementById("defineStatusBody").innerHTML = "<tr><td colspan='3' style='padding:15px; text-align:center;'>Loading Dictionary...</td></tr>";
  setLoading("btnSaveMapping", "mapSpin", true);
  closeColorPalette();
  
  google.script.run.withSuccessHandler(res => {
    setLoading("btnSaveMapping", "mapSpin", false);
    if(res.status) {
      let tbody = document.getElementById("defineStatusBody"); tbody.innerHTML = "";
      res.data.forEach((r, i) => {
        let selVal = (r[1] || "").trim().toUpperCase();
        let selColor = (r[2] || "#ffffff").toLowerCase(); 
        
        let opts = ["", "OPEN", "PROGRESS", "PENDING", "CLOSED"].map(opt => `<option value="${opt}" ${selVal === opt ? "selected" : ""}>${opt}</option>`).join("");
        let swatchClass = (selColor === "#ffffff") ? "color-swatch-btn" : "color-swatch-btn has-color";

        tbody.innerHTML += `<tr>
          <td style="padding: 10px; border-bottom: 1px solid #eee; word-wrap: break-word; overflow-wrap: break-word; white-space: normal !important; vertical-align: middle; box-sizing: border-box;">
            <b>${r[0]}</b><input type="hidden" class="rawStatusVal" value="${r[0]}">
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #eee; white-space: normal !important; vertical-align: middle; box-sizing: border-box;">
            <select class="definedStatusVal" style="width: 100%; box-sizing: border-box; padding: 6px; border-radius: 4px; border: 1px solid #ccc; cursor: pointer;">${opts}</select>
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center; vertical-align: middle; box-sizing: border-box;">
            <div class="${swatchClass}" onclick="openColorPalette(this, event)" style="background-color: ${selColor};" data-color="${selColor}">
              ${SVG_CHECK}
            </div>
          </td>
        </tr>`;
      });
      if(res.data.length===0) tbody.innerHTML = "<tr><td colspan='3' style='padding:15px; text-align:center;'>Belum ada raw status yang terdeteksi dari database.</td></tr>";
    }
  }).getDefineStatusMapping();
}

function closeDefineStatusModal() { document.getElementById("defineStatusModal").style.display = "none"; }

function saveDefineStatus() {
  setLoading("btnSaveMapping", "mapSpin", true);
  closeColorPalette();

  let raws = document.getElementsByClassName("rawStatusVal"), 
      defs = document.getElementsByClassName("definedStatusVal"),
      swatches = document.getElementsByClassName("color-swatch-btn"); 
      
  let mapData = [];
  for(let i=0; i<raws.length; i++) { 
      let colorVal = swatches[i].getAttribute("data-color") || "#ffffff";
      mapData.push([raws[i].value, defs[i].value.trim().toUpperCase(), colorVal]); 
  }
  
  google.script.run.withSuccessHandler(res => {
    setLoading("btnSaveMapping", "mapSpin", false);
    showToast(res.msg);
    if(res.status) { closeDefineStatusModal(); showMainWorkspace(); }
  }).saveDefineStatusMapping(mapData);
}

// ==========================================
// 9. ADMIN & UTILITIES
// ==========================================
function updateFileName(input, labelId) { 
    let label = document.getElementById(labelId);
    if(input.files && input.files[0]) { 
        label.innerText = "Selected: " + input.files[0].name; label.style.color = "#15803d"; 
    } else { 
        label.innerText = "Upload Excel"; label.style.color = ""; 
    } 
}
function showAdminPanel() { switchTab('admin'); }
function showLogPanel() { document.getElementById('logModal').style.display = 'flex'; loadLogData(); }
function closeLogPanel() { document.getElementById('logModal').style.display = 'none'; }
function loadLogData() { 
    let tbody = document.getElementById("logTableBody");
    tbody.innerHTML = "<tr><td colspan='5'>Loading logs...</td></tr>"; 
    google.script.run.withSuccessHandler(res => { 
        if(res.status) { 
            tbody.innerHTML = ""; 
            res.data.forEach(r => tbody.innerHTML += `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td><b>${esc(r[3])}</b></td><td>${esc(r[4])}</td></tr>`); 
        } else tbody.innerHTML = `<tr><td colspan='5'>Gagal: ${esc(res.msg)}</td></tr>`; 
    }).getRecentLogs();
}

/* ---------- Admin Panel: daftar pengguna ---------- */
// Data dibaca sekali dari server (cache server 60 detik), lalu disaring dan dipagina di browser.
var adminUserList = [];
var admState = { loadedAt: 0, loading: false, page: 1, size: 10, q: '', filter: 'ALL', filtered: [], target: null, busy: false };
var admSearchTimer = null;

function admLevelBadge(u) {
  if (u.level === 'ADMIN') return '<span class="adm-badge adm-b-admin">Admin</span>';
  if (u.level === 'VIEW') return '<span class="adm-badge adm-b-view">View only</span>';
  return '<span class="adm-badge adm-b-edit">Edit</span>';
}

function admScopeBadge(u) {
  if (u.scope === 'ALL') return '<span class="adm-badge adm-b-scope-all">Hangar 1 dan 3</span>';
  if (!u.scope) return '<span class="adm-badge adm-b-none">Belum diatur</span>';
  return '<span class="adm-badge adm-b-scope">' + esc(u.scope.replace('HANGAR', 'Hangar')) + ' saja</span>';
}

function admBindOnce() {
  if (admBindOnce.done) return;
  admBindOnce.done = true;
  document.getElementById('adminSearchInput').addEventListener('input', function () {
    clearTimeout(admSearchTimer);
    admSearchTimer = setTimeout(function () { admState.q = document.getElementById('adminSearchInput').value; admState.page = 1; admApplyFilter(); }, 150);
  });
  document.getElementById('admFilter').addEventListener('change', function (e) { admState.filter = e.target.value; admState.page = 1; admApplyFilter(); });
  document.getElementById('admPageSize').addEventListener('change', function (e) { admState.size = parseInt(e.target.value, 10) || 10; admState.page = 1; admRender(); });
  document.getElementById('adminTableBody').addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const u = adminUserList.find(function (x) { return String(x.empid) === btn.getAttribute('data-id'); });
    if (!u) return;
    if (btn.getAttribute('data-act') === 'access') admOpenAccess(u); else admOpenReset(u);
  });
  document.getElementById('admPages').addEventListener('click', function (e) {
    const b = e.target.closest('button[data-page]');
    if (!b || b.disabled) return;
    admState.page = parseInt(b.getAttribute('data-page'), 10) || 1;
    admRender();
  });
}

function loadAdminData(force) {
  admBindOnce();
  const tbody = document.getElementById('adminTableBody');
  const fresh = !!force;
  const hasData = adminUserList.length > 0;
  if (hasData) admApplyFilter(); // tampilkan data yang sudah ada dulu, langsung terasa cepat
  if (!fresh && hasData && (Date.now() - admState.loadedAt) < 30000) return;
  if (admState.loading) return;
  admState.loading = true;
  const btn = document.getElementById('admRefreshBtn'); if (btn) btn.disabled = true;
  if (!hasData) tbody.innerHTML = '<tr><td colspan="9" class="adm-empty">Mengambil data pengguna...</td></tr>';
  let settled = false;
  const dog = setTimeout(function () {
    if (settled) return; settled = true;
    admState.loading = false; if (btn) btn.disabled = false;
    if (!hasData) tbody.innerHTML = '<tr><td colspan="9" class="adm-empty" style="color:#b91c1c;">Server belum merespons. Klik Refresh Data untuk mencoba lagi.</td></tr>';
  }, 30000);
  google.script.run.withSuccessHandler(function (res) {
    if (settled) return; settled = true; clearTimeout(dog);
    admState.loading = false; if (btn) btn.disabled = false;
    if (res && res.status) {
      adminUserList = res.data || [];
      admState.loadedAt = Date.now();
      admApplyFilter();
    } else if (!hasData) {
      tbody.innerHTML = '<tr><td colspan="9" class="adm-empty" style="color:#b91c1c;">Gagal memuat data: ' + esc((res && res.msg) || 'tidak diketahui') + '</td></tr>';
    } else showToast('Gagal menyegarkan data: ' + ((res && res.msg) || ''));
  }).withFailureHandler(function (err) {
    if (settled) return; settled = true; clearTimeout(dog);
    admState.loading = false; if (btn) btn.disabled = false;
    if (!hasData) tbody.innerHTML = '<tr><td colspan="9" class="adm-empty" style="color:#b91c1c;">Koneksi gagal. Klik Refresh Data.</td></tr>';
  }).getAllUsers(fresh);
}

function admApplyFilter() {
  const q = (admState.q || '').toLowerCase().trim();
  const f = admState.filter;
  admState.filtered = adminUserList.filter(function (u) {
    if (f === 'ADMIN' && u.level !== 'ADMIN') return false;
    if (f === 'EDIT' && u.level !== 'EDIT') return false;
    if (f === 'VIEW' && u.level !== 'VIEW') return false;
    if (f === 'INACTIVE' && u.active) return false;
    if (!q) return true;
    return String(u.empid).toLowerCase().indexOf(q) !== -1 || String(u.name || '').toLowerCase().indexOf(q) !== -1 || String(u.role || '').toLowerCase().indexOf(q) !== -1;
  });
  admRender();
}

function admRender() {
  const total = admState.filtered.length;
  const size = admState.size;
  const pages = Math.max(1, Math.ceil(total / size));
  if (admState.page > pages) admState.page = pages;
  const start = (admState.page - 1) * size;
  const rows = admState.filtered.slice(start, start + size);
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const u = rows[i];
    let actions;
    if (u.locked) actions = '<span class="adm-locked">Super admin (terkunci)</span>';
    else {
      const id = esc(u.empid);
      actions = '<button class="btn-small btn-row btn-row-primary" data-act="access" data-id="' + id + '">Ubah Akses</button> ' +
                '<button class="btn-small btn-row btn-row-danger" data-act="reset" data-id="' + id + '">Reset Password</button>';
    }
    out.push('<tr><td>' + (start + i + 1) + '</td><td>' + esc(u.empid) + '</td><td>' + esc(u.name || '-') + '</td><td>' + esc(u.role || '-') + '</td><td>' +
      admLevelBadge(u) + '</td><td>' + admScopeBadge(u) + '</td><td>' +
      (u.active ? '<span class="adm-dot adm-on"></span>Aktif' : '<span class="adm-dot adm-off"></span>Belum aktivasi') +
      '</td><td>' + esc(u.lastLogin || '-') + '</td><td style="text-align:center; white-space:nowrap;">' + actions + '</td></tr>');
  }
  document.getElementById('adminTableBody').innerHTML = out.length ? out.join('') :
    '<tr><td colspan="9" class="adm-empty">' + (adminUserList.length ? 'Tidak ada pengguna yang cocok.' : 'Belum ada data pengguna.') + '</td></tr>';
  document.getElementById('admSummary').innerText = adminUserList.length + ' pengguna terdaftar' + (total !== adminUserList.length ? ' | ' + total + ' cocok dengan pencarian' : '');
  document.getElementById('admPageInfo').innerText = total ? ('Menampilkan ' + (start + 1) + ' sampai ' + (start + rows.length) + ' dari ' + total) : 'Tidak ada data';
  // tombol halaman: Sebelumnya, 1 ... n, Berikutnya
  const p = admState.page, btns = [];
  btns.push('<button class="btn-small btn-row" data-page="' + (p - 1) + '"' + (p <= 1 ? ' disabled' : '') + '>Sebelumnya</button>');
  const show = {}; [1, pages, p - 1, p, p + 1].forEach(function (n) { if (n >= 1 && n <= pages) show[n] = true; });
  let prev = 0;
  Object.keys(show).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
    if (n - prev > 1) btns.push('<span class="adm-gap">...</span>');
    btns.push('<button class="btn-small btn-row' + (n === p ? ' btn-row-primary' : '') + '" data-page="' + n + '">' + n + '</button>');
    prev = n;
  });
  btns.push('<button class="btn-small btn-row" data-page="' + (p + 1) + '"' + (p >= pages ? ' disabled' : '') + '>Berikutnya</button>');
  document.getElementById('admPages').innerHTML = btns.join('');
}

function filterAdminTable() { admState.q = document.getElementById('adminSearchInput').value; admState.page = 1; admApplyFilter(); }

/* ---------- Admin Panel: ubah akses dan reset password ---------- */
function admCloseModals() {
  document.getElementById('admAccessModal').style.display = 'none';
  document.getElementById('admResetModal').style.display = 'none';
  admState.target = null; admState.busy = false;
  const s = document.getElementById('admAccessSave'); if (s) s.disabled = false;
  const g = document.getElementById('admResetGo'); if (g) g.disabled = false;
}

function admSyncScope() {
  const lv = document.getElementById('admAccessLevel').value;
  const sc = document.getElementById('admAccessScope');
  const hint = document.getElementById('admAccessHint');
  if (lv === 'ADMIN') { sc.value = 'ALL'; sc.disabled = true; hint.innerText = 'Admin selalu dapat mengakses semua hangar.'; }
  else {
    sc.disabled = false;
    hint.innerText = lv === 'VIEW' ? 'Pengguna hanya dapat melihat data pada hangar yang dipilih.' : 'Pengguna dapat melihat dan mengubah data pada hangar yang dipilih.';
  }
}

function admOpenAccess(u) {
  admState.target = u;
  document.getElementById('admAccessWho').innerText = u.empid + ' - ' + (u.name || '');
  document.getElementById('admAccessLevel').value = u.level || 'EDIT';
  document.getElementById('admAccessScope').value = u.scope || 'HANGAR 1';
  admSyncScope();
  document.getElementById('admAccessModal').style.display = 'flex';
}

function admSaveAccess() {
  const u = admState.target; if (!u || admState.busy) return;
  const level = document.getElementById('admAccessLevel').value;
  const scope = document.getElementById('admAccessScope').value;
  admState.busy = true; document.getElementById('admAccessSave').disabled = true;
  google.script.run.withSuccessHandler(function (res) {
    showToast((res && res.msg) || 'Selesai');
    admCloseModals();
    if (res && res.status) {
      // perbarui baris di layar langsung, tanpa menunggu data penuh dimuat ulang
      u.level = level; u.isAdmin = level === 'ADMIN'; u.isViewOnly = level === 'VIEW';
      u.scope = level === 'ADMIN' ? 'ALL' : scope; u.isEditAll = u.scope === 'ALL';
      if (level !== 'ADMIN' && scope !== 'ALL') u.hangar = scope;
      admApplyFilter();
    }
  }).withFailureHandler(function () { showToast('Koneksi gagal. Perubahan belum tersimpan.'); admCloseModals(); })
    .updateUserAccess(u.empid, level, scope, currentEmpid);
}

function admOpenReset(u) {
  admState.target = u;
  document.getElementById('admResetWho').innerText = 'Reset password untuk ' + u.empid + ' - ' + (u.name || '') + '?';
  document.getElementById('admResetModal').style.display = 'flex';
}

function admConfirmReset() {
  const u = admState.target; if (!u || admState.busy) return;
  admState.busy = true; document.getElementById('admResetGo').disabled = true;
  google.script.run.withSuccessHandler(function (res) {
    showToast((res && res.msg) || 'Selesai');
    admCloseModals();
    if (res && res.status) { u.active = false; admApplyFilter(); }
  }).withFailureHandler(function () { showToast('Koneksi gagal. Password belum direset.'); admCloseModals(); })
    .resetUserPassword(u.empid, currentEmpid);
}

/* ---------- Notifikasi (toast) non-blokir ---------- */
const TOAST_LIFE = { ok: 4000, warn: 7000, err: 9000, busy: 0 };

function toastKind(msg) {
  const m = String(msg == null ? '' : msg).trim().toLowerCase();
  if (/(\.\.\.|\u2026)$/.test(m) || m.includes('mohon tunggu') || m.startsWith('sedang')) return 'busy';
  if (/(error|incorrect|please|gagal|wajib|salah|tidak|ditolak|invalid|terputus|not match|must|expired|berakhir|terkunci|locked|too many|terlalu|sibuk|belum diisi)/.test(m)) return 'err';
  return 'ok';
}

function removeToast(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }

function showToast(msg, type) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const kind = type || toastKind(msg);
  const text = String(msg == null ? '' : msg).trim();
  if (!text) return;

  // Pesan akhir menggantikan pesan "sedang memproses" yang masih tampil.
  if (kind !== 'busy') root.querySelectorAll('.toast-busy').forEach(removeToast);
  // Pesan identik yang masih tampil tidak diulang.
  for (const t of root.children) if (t.dataset.msg === text) return;
  while (root.children.length >= 4) removeToast(root.firstChild);

  const el = document.createElement('div');
  el.className = 'toast toast-' + kind;
  el.dataset.msg = text;
  el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
  if (kind === 'busy') { const sp = document.createElement('span'); sp.className = 'spin'; el.appendChild(sp); }
  const body = document.createElement('div'); body.className = 'toast-body'; body.textContent = text; el.appendChild(body);
  const x = document.createElement('button'); x.type = 'button'; x.className = 'toast-x'; x.setAttribute('aria-label', 'Tutup'); x.textContent = '\u00d7';
  x.onclick = () => removeToast(el); el.appendChild(x);
  root.appendChild(el);
  if (TOAST_LIFE[kind] > 0) setTimeout(() => removeToast(el), TOAST_LIFE[kind]);
}

// Nama lama dipertahankan: dipanggil di banyak tempat setelah proses selesai.
function closeAlertModal() {
  const root = document.getElementById('toastRoot');
  if (root) root.querySelectorAll('.toast-busy').forEach(removeToast);
}
function cancelInput() {
  const gf = document.getElementById('ganttFormContainer');
  if (typeof ganttViewMode !== 'undefined' && ganttViewMode && gf && gf.style.display === 'block') { confirmCancel(); return; }
  document.getElementById('customModal').style.display = 'flex';
}
function closeModal() { document.getElementById('customModal').style.display = 'none'; }
function confirmCancel() {
  activeFormKey = ""; 
  document.getElementById('customModal').style.display = 'none';
  document.getElementById('inputPage').style.display = 'none';
  document.getElementById('dailyMenuFormPage').style.display = 'none';
  
  if (document.getElementById('ganttFormContainer')) {
      document.getElementById('ganttFormContainer').style.display = 'none';
      document.getElementById('ganttTableContainer').style.display = 'block';
  }
  
  let mainHeader = document.querySelector('#mainWorkspacePage > .header-bar');
  if (mainHeader) mainHeader.style.display = 'block'; 
  let mainNav = document.querySelector('#mainWorkspacePage > .top-nav');
  if (mainNav) mainNav.style.display = '';

  document.getElementById('mainWorkspacePage').style.display = 'block';
}
function confirmDelete(idx) { 
    document.getElementById('deleteRowIndex').value = globalData[idx].rowIndex; document.getElementById('deleteAcReg').value = globalData[idx].fullRow[3];
    document.getElementById('deleteRev').value = globalData[idx].fullRow[10]; document.getElementById('deleteModal').style.display = 'flex';
}
function closeDeleteModal() { document.getElementById('deleteModal').style.display = 'none'; }
function executeDelete() { 
  closeDeleteModal();
  google.script.run.withSuccessHandler(res => { 
    if(res.status) {
       if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('dashboard');
    } else {
       showToast(res.msg); 
    }
  }).deleteReportData(parseInt(document.getElementById('deleteRowIndex').value), currentEmpid, document.getElementById('deleteAcReg').value, document.getElementById('deleteRev').value, currentUser);
}
function setLoading(btn, spin, state) { 
  let b = document.getElementById(btn); 
  if(b) b.disabled = state;
  let s = document.getElementById(spin);
  if(s) s.style.display = state ? "inline-block" : "none"; 
}
function formatDateForInput(ds) { 
    if (!ds) return ""; let d = new Date(ds); if (isNaN(d.getTime())) return ds; 
    let m=''+(d.getMonth()+1), day=''+d.getDate(), y=d.getFullYear();
    return [y, m.padStart(2,'0'), day.padStart(2,'0')].join('-'); 
}
function copySummary() { 
    let c = document.getElementById("summaryText"); c.select(); document.execCommand("copy"); showToast("Summary Copied!");
}

// --- LOGIC CUSTOM COLOR PALETTE ---
function openColorPalette(btnElement, event) {
  if(event) event.stopPropagation();
  currentTargetSwatch = btnElement;
  const popover = document.getElementById("colorPalettePopover");
  const currentColor = (btnElement.getAttribute("data-color") || "#ffffff").toLowerCase();
  
  popover.innerHTML = "";
  APP_PALETTE.forEach(color => {
    let isSelected = (color.toLowerCase() === currentColor);
    let choiceClass = isSelected ? "palette-choice selected" : "palette-choice";
    popover.innerHTML += `<div class="${choiceClass}" style="background-color: ${color};" onclick="selectPaletteColor('${color}')">${SVG_CHECK}</div>`;
  });
  const rect = btnElement.getBoundingClientRect();
  popover.style.display = "grid";
  let topPos = rect.bottom + window.scrollY + 5;
  let leftPos = rect.right + window.scrollX - popover.offsetWidth;
  if(leftPos < 10) leftPos = 10;
  popover.style.top = topPos + "px";
  popover.style.left = leftPos + "px";
}

function selectPaletteColor(color) {
  if(!currentTargetSwatch) return;
  currentTargetSwatch.style.backgroundColor = color;
  currentTargetSwatch.setAttribute("data-color", color);
  if(color.toLowerCase() !== "#ffffff") { currentTargetSwatch.classList.add("has-color"); } else { currentTargetSwatch.classList.remove("has-color"); }
  closeColorPalette();
}

function closeColorPalette() {
  document.getElementById("colorPalettePopover").style.display = "none";
  currentTargetSwatch = null;
}

document.addEventListener('click', function(event) {
  const popover = document.getElementById("colorPalettePopover");
  const isClickInside = popover.contains(event.target);
  const isClickOnSwatch = event.target.classList.contains('color-swatch-btn') || event.target.closest('.color-swatch-btn');

  if (popover.style.display === "grid" && !isClickInside && !isClickOnSwatch) {
    closeColorPalette();
  }
});

// ==========================================
// 10. DAILY MENU LOGIC
// ==========================================
function cancelDmInput() {
  document.getElementById("dailyMenuFormPage").style.display = "none";
  document.getElementById("mainWorkspacePage").style.display = "block";
}

function openDailyMenuForm(index, mode = 'create') {
  let row = globalData[index].fullRow;
  let rev = String(row[10] || "").trim();
  let ac = String(row[3] || "").trim();   
  let key = rev + "_" + ac;
  activeFormKey = key;

  document.getElementById("mainWorkspacePage").style.display = "none";
  document.getElementById("dailyMenuFormPage").style.display = "block";
  document.getElementById("dmFormTitle").innerText = mode === 'view' ? `VIEW DAILY MENU: ${ac}` : `UPDATE DAILY MENU: ${ac}`;
  document.getElementById("dmGreeting").innerText = `Welcome, ${currentUser} (${currentRole})`;

  document.getElementById("dm_rev").value = rev;
  document.getElementById("dm_ac").value = ac;
  document.getElementById("dm_type").value = row[9] || "";
  let sDate = row[12] || ""; 
  document.getElementById("dm_start").value = sDate ? formatDateDDMMMYYYY(sDate) : "";
  document.getElementById("dm_phase").value = row[31] || "";

  if(sDate) {
      let sd = new Date(sDate); sd.setHours(0,0,0,0);
      let td = new Date(); td.setHours(0,0,0,0);
      todayDmDay = Math.floor((td - sd) / (1000 * 60 * 60 * 24)) + 1;
  } else { 
      todayDmDay = 1;
  }

  showToast(" Sedang memuat Mesin Waktu & Histori Data...");
  document.getElementById("dm_job_container").innerHTML = "<tr><td colspan='11' style='text-align:center; padding:20px;'> Fetching Timeline Data...</td></tr>";
  currentJobOrders = { jc: [], mdr: [] };

  google.script.run
  .withSuccessHandler(histRes => {
      if (activeFormKey !== key) return;
      if (histRes.status) currentDmHistory = histRes.data;

      let uniqueDays = new Set(currentDmHistory.map(h => parseInt(h.day)));
      uniqueDays.add(todayDmDay); 
      
      let sortedDays = Array.from(uniqueDays).sort((a, b) => b - a); 

      let dayOpts = "";
      sortedDays.forEach(d => {
          dayOpts += `<option value="${d}">Day ${d} ${d === todayDmDay ? '(TODAY)' : '(History)'}</option>`;
      });
      
      let dayEl = document.getElementById("dm_day");
      if(dayEl) {
          if(dayEl.tagName === 'SELECT') { dayEl.innerHTML = dayOpts; }
          dayEl.value = todayDmDay; 
      }
      
      updateShiftDropdown(todayDmDay);
      updateManagerDropdown(todayDmDay, document.getElementById("dm_shift").value);
      
      let copyBtn = document.getElementById("btnCopyToday"); 
      if(copyBtn) copyBtn.style.display = "none";

      google.script.run
      .withSuccessHandler(res => {
         if (activeFormKey !== key) return;
         if(res.status) { 
             closeAlertModal();
             currentJobOrders.jc = res.jc; 
             currentJobOrders.mdr = res.mdr; 
            
             rebuildDatalists(res.jc, res.mdr);
             handleDmDropdownChange();
             markClosedRows();

             if(mode === 'view') { disableEditModeDm(); } 
             else { enableEditModeDm(); }
         } 
      }).getOrdersForDailyMenu(rev, ac);
  }).getDailyMenuHistory(rev, ac);
}

function handleDmDropdownChange(isCopying = false, triggerSource = 'day') {
    let dayEl = document.getElementById("dm_day");
    let shiftEl = document.getElementById("dm_shift");
    let managerEl = document.getElementById("dm_manager");

    let selectedDay = dayEl ? parseInt(dayEl.value) : todayDmDay;

    if (triggerSource === 'day') {
        updateShiftDropdown(selectedDay);
    }

    let selectedShift = shiftEl ? shiftEl.value : "Morning";

    if (triggerSource === 'day' || triggerSource === 'shift') {
        updateManagerDropdown(selectedDay, selectedShift);
    }

    let selectedManager = managerEl ? managerEl.value : "";

    let copyBtn = document.getElementById("btnCopyToday");
    if (copyBtn) {
        if(selectedDay !== todayDmDay) {
            copyBtn.style.display = "inline-block";
        } else {
            copyBtn.style.display = "none";
        }
    }

    if(isCopying) return;

    if (!selectedManager) {
        populateDmForm(null);
        return;
    }

    let foundData = currentDmHistory.find(h => 
        parseInt(h.day) === selectedDay && 
        h.shift === selectedShift && 
        h.manager === selectedManager
    );

    if(foundData) {
        populateDmForm(foundData);
        if(selectedDay !== todayDmDay && triggerSource === 'manager') {
             showToast(` Arsip Dimuat: Day ${selectedDay} - ${selectedShift} - ${selectedManager}`);
             setTimeout(closeAlertModal, 1500);
        }
    } else {
        // Kosongkan form untuk input data baru
        populateDmForm(null);
        
        // --- PERBAIKAN DI SINI ---
        // Kembalikan nama manager yang barusan dipilih agar tidak ikut tereset
        if (managerEl && selectedManager) {
            managerEl.value = selectedManager;
        }
    }
}

function copyDmToToday() {
    let dayEl = document.getElementById("dm_day");
    let shiftEl = document.getElementById("dm_shift");
    let copiedShift = shiftEl.value;
    
    dayEl.value = todayDmDay;
    updateShiftDropdown(todayDmDay);
    shiftEl.value = copiedShift;
    
    handleDmDropdownChange(true, 'day');
    showToast(` Data disalin ke TODAY (${copiedShift}). Silakan edit & Save.`);
}

function populateDmForm(data) {
    if(data) {
        document.getElementById("dm_prod_control").value = data.prodControl || "";
        document.getElementById("dm_manager").value = data.manager || "";
        document.getElementById("dm_koef").value = data.koef || "5.5";
        document.getElementById("dm_cap").value = data.cap || "1";

        document.getElementById("dm_avail_container").innerHTML = "";
        if(data.availDetails) {
            try {
                let details = JSON.parse(data.availDetails);
                details.forEach((item, i) => {
                    addAvailRow(i === 0);
                    let rows = document.querySelectorAll('#dm_avail_container .avail-row');
                    let lastRow = rows[rows.length - 1];
                    lastRow.querySelector('.avail-qty').value = item.qty;
                    lastRow.querySelector('.avail-desc').value = item.desc;
                });
            } catch(e) { addAvailRow(true); }
        } else { addAvailRow(true); }

        if(data.jobDetails) {
            try {
                let jobs = JSON.parse(data.jobDetails);
                populateJobRows(jobs);
            } catch(e) { 
                document.getElementById("dm_job_container").innerHTML = "";
                addJobRow(true); 
            }
        } else {
            document.getElementById("dm_job_container").innerHTML = "";
            addJobRow(true); 
        }
    } else {
        document.getElementById("dm_manager").value = "";
        document.getElementById("dm_koef").value = "5.5";
        document.getElementById("dm_cap").value = "1";
        document.getElementById("dm_burned").value = "0";
        document.getElementById("dm_avail_container").innerHTML = "";
        addAvailRow(true);
        document.getElementById("dm_job_container").innerHTML = "";
        addJobRow(true);
    }
    calcDailyMenu();
}

function populateJobRows(jobs) {
    document.getElementById("dm_job_container").innerHTML = "";
    if(!jobs || jobs.length === 0) { addJobRow(true); return; }

    jobs.forEach((job, idx) => {
        addJobRow(idx === 0);
        let rows = document.querySelectorAll('#dm_job_container tr');
        let tr = rows[rows.length - 1];

        let catSel = tr.querySelector('.job-cat');
        catSel.value = job.cat;

        tr.querySelector('.job-order-input').value = job.order || "";
        tr.querySelector('.job-desc-input').value = job.desc || "";
        tr.querySelector('.job-plan').value = job.plan || "";
        tr.querySelector('.job-actual').value = job.actual || "";
        tr.querySelector('.job-pic').value = job.pic || "";
        
        let status = tr.querySelector('.job-status');
        let optExists = Array.from(status.options).some(opt => opt.value === job.status);
        if(!optExists && job.status) {
            let newOpt = document.createElement('option');
            newOpt.value = job.status;
            newOpt.text = job.status;
            status.appendChild(newOpt);
        }
        status.value = job.status || "";
        tr.querySelector('.job-remark').value = job.remark || "";
    });
    calcDailyMenu();
}

function disableEditModeDm() {
    isDmEditMode = false;
    let wrapper = document.getElementById('dmSaveActionWrapper');
    if(wrapper) wrapper.style.display = 'flex'; 
    
    document.getElementById('btnSaveDm').style.display = 'none';
    let exportPdfBtn = document.getElementById('btnExportPdfOnly');
    if(exportPdfBtn) exportPdfBtn.style.display = 'block';
    
    let btnToggle = document.getElementById('btnEditDm');
    if(btnToggle) {
        if (isViewOnly) { btnToggle.style.display = 'none'; } 
        else { btnToggle.style.display = 'inline-block'; }
        btnToggle.innerHTML = 'Edit';
        btnToggle.setAttribute('onclick', 'enableEditModeDm()');
        btnToggle.style.background = '#b45309';
    }
    
    let copyBtn = document.getElementById('btnCopyToday');
    if(copyBtn) copyBtn.style.display = 'none'; 
    
    let addJobBtn = document.getElementById('btnAddJobRow');
    if(addJobBtn) addJobBtn.style.display = 'none';

    let dayEl = document.getElementById("dm_day");
    let shiftEl = document.getElementById("dm_shift");
    if (dayEl) updateShiftDropdown(parseInt(dayEl.value));
    if (dayEl && shiftEl) updateManagerDropdown(parseInt(dayEl.value), shiftEl.value);

    let inputs = document.querySelectorAll('#dailyMenuFormPage input, #dailyMenuFormPage select, #dailyMenuFormPage textarea');
    inputs.forEach(el => {
        if(el.id === 'dm_day' || el.id === 'dm_shift' || el.id === 'dm_manager') {
            el.disabled = false;
            return;
        }
        if(el.tagName === 'SELECT') el.disabled = true;
        else el.readOnly = true;
    });
    document.querySelectorAll('.avail-row button, #dm_job_container button').forEach(b => b.style.display = 'none');
}

function enableEditModeDm() {
    isDmEditMode = true;
    let wrapper = document.getElementById('dmSaveActionWrapper');
    if(wrapper) wrapper.style.display = 'flex';
    
    document.getElementById('btnSaveDm').style.display = 'block'; 
    let exportPdfBtn = document.getElementById('btnExportPdfOnly');
    if(exportPdfBtn) exportPdfBtn.style.display = 'none'; 

    let btnToggle = document.getElementById('btnEditDm');
    if(btnToggle) {
        btnToggle.style.display = 'inline-block';
        btnToggle.innerHTML = 'View';
        btnToggle.setAttribute('onclick', 'disableEditModeDm()');
        btnToggle.style.background = '#2f6fa8';
    }
    
    let dayEl = document.getElementById("dm_day");
    let shiftEl = document.getElementById("dm_shift");
    if (dayEl) updateShiftDropdown(parseInt(dayEl.value));
    if (dayEl && shiftEl) updateManagerDropdown(parseInt(dayEl.value), shiftEl.value);
    
    let copyBtn = document.getElementById('btnCopyToday');
    if(copyBtn && dayEl && parseInt(dayEl.value) !== todayDmDay) {
        copyBtn.style.display = 'inline-block';
    }
    
    let addJobBtn = document.getElementById('btnAddJobRow');
    if(addJobBtn) addJobBtn.style.display = 'inline-block';

    let lockedIds = ['dm_rev', 'dm_ac', 'dm_type', 'dm_start', 'dm_phase', 'dm_cap_mh', 'dm_avail_mh', 'dm_burned', 'dm_util'];
    let inputs = document.querySelectorAll('#dailyMenuFormPage input, #dailyMenuFormPage select, #dailyMenuFormPage textarea');
    
    inputs.forEach(el => {
        if(lockedIds.includes(el.id)) return;
        if(el.tagName === 'SELECT') el.disabled = false;
        else el.readOnly = false;
    });
    document.querySelectorAll('.avail-row button, #dm_job_container button').forEach(b => b.style.display = 'inline-block');
}

function confirmDeleteDm() { document.getElementById('deleteDmModal').style.display = 'flex'; }

function executeDeleteDm() {
    document.getElementById('deleteDmModal').style.display = 'none';
    showToast("Menghapus Data Daily Menu...");
    try {
        let rev = document.getElementById('dm_rev').value;
        let ac = document.getElementById('dm_ac').value;
        google.script.run
        .withSuccessHandler(res => {
            if(res.status) {
                document.getElementById('dailyMenuFormPage').style.display = 'none';
                document.getElementById("mainWorkspacePage").style.display = "block";
                if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('daily');
            } else {
                showToast(res.msg);
            }
        })
        .withFailureHandler(err => {
            showToast(" Backend Error: " + err.message);
        })
        .deleteDailyMenuRecord(rev, ac, currentEmpid, currentUser, document.getElementById('dm_day').value, document.getElementById('dm_shift').value, document.getElementById('dm_manager').value);
    } catch(e) {
        showToast(" Gagal: Versi web belum terupdate.");
    }
}

function b64ToBlob(b64Data, contentType='') {
    const sliceSize = 512;
    const byteCharacters = atob(b64Data);
    const byteArrays = [];
    for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
        const slice = byteCharacters.slice(offset, offset + sliceSize);
        const byteNumbers = new Array(slice.length);
        for (let i = 0; i < slice.length; i++) { byteNumbers[i] = slice.charCodeAt(i); }
        byteArrays.push(new Uint8Array(byteNumbers));
    }
    return new Blob(byteArrays, {type: contentType});
}

function exportDailyMenuPdf() {
  showToast(" Sedang memproses Server-Side PDF. Mohon tunggu 5-10 detik...");
  let rev = document.getElementById("dm_rev").value;
  let ac = document.getElementById("dm_ac").value;
  let dashData = globalData.find(r => r.fullRow[10] == rev && r.fullRow[3] == ac);
  let pOwner = "-", hangarLoc = "-", cust = "-";
  
  if(dashData) {
      let hangarRaw = dashData.fullRow[2] || "-";
      let locRaw = dashData.fullRow[6] || "";
      hangarLoc = locRaw ? (hangarRaw + " / " + locRaw) : hangarRaw;
      pOwner = dashData.fullRow[8] || "-";
      cust = dashData.fullRow[4] || "-";
  }
  
  let payload = {
      acReg: ac,
      rev: rev,
      acRegType: ac + " / " + (dashData ? dashData.fullRow[9] : "-"),
      typeMaint: document.getElementById("dm_type").value,
      owner: pOwner,
      shift: document.getElementById("dm_shift").value,
      day: document.getElementById("dm_day").value,
      date: formatDateDDMMMYYYY(new Date()),
      hangar: hangarLoc,
      customer: cust,
      unit: "TBH",
      pm: document.getElementById("dm_manager").value.toUpperCase(),
      pc: document.getElementById("dm_prod_control").value.toUpperCase(),
      manpower: [],
      totalMp: document.getElementById("dm_cap").value,
      tally: {
          Routine: {o:0, p:0, c:0}, MDR: {o:0, p:0, c:0}, Others: {o:0, p:0, c:0}, total: {o:0, p:0, c:0}
      },
      mh: {
          avail: document.getElementById("dm_avail_mh").value,
          plan: 0,
          cons: document.getElementById("dm_burned").value,
          pct: document.getElementById("dm_util").value
      },
      jobs: []
  };

  document.querySelectorAll('#dm_avail_container .avail-row').forEach(r => {
      let desc = r.querySelector('.avail-desc').value;
      let qty = r.querySelector('.avail-qty').value;
      if(desc) payload.manpower.push({ desc: desc, qty: qty, rem: "" });
  });

  let jobRows = document.querySelectorAll('#dm_job_container tr');
  let totalPlanMh = 0;
  
  jobRows.forEach((r, idx) => {
      let cat = r.querySelector('.job-cat') ? r.querySelector('.job-cat').value : "";
      if(!cat) return;
      let stat = (r.querySelector('.job-status').value || "").toUpperCase();
      let plan = parseFloat(r.querySelector('.job-plan').value) || 0;
      totalPlanMh += plan;
      
      let tCat = cat === "JOBCARD" ? "Routine" : (cat === "MDR" ? "MDR" : "Others");
      if(stat === "OPEN") payload.tally[tCat].o++;
      else if(stat === "PROGRESS" || stat === "PENDING") payload.tally[tCat].p++;
      else if(stat === "CLOSED" || stat === "CLOSE") payload.tally[tCat].c++;
      
      payload.jobs.push({
          no: idx + 1,
          jc: (cat === "JOBCARD" ? "Routine" : cat),
          order: r.querySelector('.job-order-input').value.trim(),
          plan: plan,
          actual: r.querySelector('.job-actual').value || "0",
          desc: r.querySelector('.job-desc-input').value.trim() || "",
          pic: r.querySelector('.job-pic').value || "",
          o: (stat === "OPEN" ? "V" : ""),
          p: ((stat === "PROGRESS" || stat === "PENDING") ? "V" : ""),
          c: ((stat === "CLOSED" || stat === "CLOSE") ? "V" : ""),
          rem: r.querySelector('.job-remark').value || ""
      });
  });

  payload.mh.plan = totalPlanMh.toFixed(2);
  payload.tally.total.o = payload.tally.Routine.o + payload.tally.MDR.o + payload.tally.Others.o;
  payload.tally.total.p = payload.tally.Routine.p + payload.tally.MDR.p + payload.tally.Others.p;
  payload.tally.total.c = payload.tally.Routine.c + payload.tally.MDR.c + payload.tally.Others.c;

  google.script.run
    .withSuccessHandler(res => {
        setLoading("btnSaveDm", "saveDmSpin", false);
        if(res.status) {
            const blob = b64ToBlob(res.b64, "application/pdf");
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.style.display = "none"; a.href = url; a.download = res.filename;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url);
            
            showToast(" Sukses! Data tersimpan & PDF GMF Q-460 R1 diunduh.");
            
            setTimeout(() => {
                 closeAlertModal();
                 document.getElementById("dailyMenuFormPage").style.display = "none";
                 document.getElementById("mainWorkspacePage").style.display = "block";
                 
                 if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('daily');
            }, 2500);

        } else {
            showToast(" Data tersimpan, tapi Gagal membuat PDF: " + res.msg);
        }
    })
    .withFailureHandler(err => { 
        setLoading("btnSaveDm", "saveDmSpin", false);
        showToast(" Data tersimpan, tapi Error PDF: " + err.message); 
    })
    .generateDailyMenuPDF_GS(payload);
}

function addAvailRow(isFirst = false) {
  let container = document.getElementById("dm_avail_container");
  let div = document.createElement("div");
  div.className = "avail-row";
  
  let btnHtml = isFirst 
    ? '<button class="btn-small btn-secondary" type="button" onclick="addAvailRow(false)" style="padding:4px 8px; margin:0; width:30px">+</button>' 
    : '<button class="btn-small btn-x btn-x-danger" type="button" onclick="this.parentElement.remove(); calcDailyMenu();" style="padding:4px 8px; margin:0; width:30px">-</button>';
  
  div.innerHTML = `
      <input type="number" class="avail-qty" value="1" oninput="calcDailyMenu()">
      <select class="avail-desc" onchange="calcDailyMenu()">
          <option value="Avail">Avail</option>
          <option value="Training">Training</option>
          <option value="Meeting Outside">Meeting Outside</option>
          <option value="Annual Leave">Annual Leave</option>
          <option value="Vacation (BIT) Leave">Vacation (BIT) Leave</option>
          <option value="Special Leave">Special Leave</option>
          <option value="Sick Leave">Sick Leave</option>
          <option value="Marriage Leave">Marriage Leave</option>
          <option value="Child Marriage">Child Marriage</option>
          <option value="Child Circumcision">Child Circumcision</option>
          <option value="Child Baptism">Child Baptism</option>
          <option value="Child tooth Cut">Child tooth Cut</option>
          <option value="Wife Child Birth">Wife Child Birth</option>
          <option value="Misscarriage">Misscarriage</option>
          <option value="Spouse/Parent Death">Spouse/Parent Death</option>
          <option value="Family in One Household Passed Away">Family in One Household Passed Away</option>
          <option value="Child/Spouse Hospitalized">Child/Spouse Hospitalized</option>
          <option value="Hajj Leave">Hajj Leave</option>
          <option value="Umrah Leave">Umrah Leave</option>
          <option value="Pilgrimage Leave">Pilgrimage Leave</option>
          <option value="Baby Birth">Baby Birth</option>
          <option value="Premature Baby Birth">Premature Baby Birth</option>
          <option value="Emergency Leave">Emergency Leave</option>
          <option value="Masa Persiapan Pensiun">Masa Persiapan Pensiun</option>
          <option value="Got Call from Police/Court/Govt">Got Call from Police/Court/Govt</option>
      </select>
      ${btnHtml}`;
  container.appendChild(div); 
  calcDailyMenu();
}

function addJobRow(isFirst = false) {
  let container = document.getElementById("dm_job_container");
  let tr = document.createElement("tr");
  let btnHtml = isFirst 
    ? '' 
    : '<button class="btn-small btn-x btn-x-danger" style="padding:4px 0; margin:0; width:30px; font-size:16px" type="button" onclick="this.closest(\'tr\').remove(); calcDailyMenu();">-</button>';
  
  let defaultStatuses = ["OPEN", "PROGRESS", "PENDING", "CLOSED"];
  let combinedStatuses = [];
  if(typeof globalDefinedStatuses !== 'undefined' && globalDefinedStatuses.length > 0) {
      combinedStatuses = [...new Set([...defaultStatuses, ...globalDefinedStatuses])];
  } else {
      combinedStatuses = defaultStatuses;
  }

  let statusOptions = '<option value="">-Select Status-</option>';
  combinedStatuses.forEach(s => { 
      if (s && String(s).trim() !== "") {
          statusOptions += `<option value="${s}">${s}</option>`; 
      }
  });
  
  tr.innerHTML = `
    <td>
      <select class="job-cat" onchange="jobCatChange(this)">
        <option value="">-Category-</option>
        <option value="JOBCARD">JOBCARD</option>
        <option value="MDR">MDR</option>
        <option value="Other">Other</option>
      </select>
    </td>
    <td>
      <input type="text" class="job-order-input" list="order-list" placeholder="Order No" onchange="handleDailyMenuAutofill(this, 'order')" style="width:100%; box-sizing:border-box; padding:6px;">
    </td>
    <td><input type="text" class="job-plan" style="text-align:center; padding:6px;"></td>
    <td><input type="number" step="0.1" class="job-actual" oninput="calcDailyMenu()"></td>
    <td>
      <input type="text" class="job-desc-input" list="desc-list" placeholder="Ketik / Auto-fill" onchange="handleDailyMenuAutofill(this, 'desc')" style="width:100%; box-sizing:border-box; padding:6px;">
    </td>
    <td><textarea class="job-pic" rows="2"></textarea></td>
    <td><select class="job-status">${statusOptions}</select></td>
    <td><textarea class="job-remark" rows="2"></textarea></td>
    <td style="text-align:center; vertical-align:middle;">${btnHtml}</td>
  `;
  container.appendChild(tr);
}

function handleDailyMenuAutofill(element, type) {
  let row = element.closest('tr');
  if (!row) return;

  let catSel = row.querySelector('.job-cat');
  let cat = catSel.value;
  let orderInput = row.querySelector('.job-order-input');
  let descInput = row.querySelector('.job-desc-input');
  let planMh = row.querySelector('.job-plan');
  let statusSel = row.querySelector('.job-status');

  let listJc = currentJobOrders.jc || [];
  let listMdr = currentJobOrders.mdr || [];
  let matchedData = null;
  let detectedCat = cat;

  let val = (type === 'order') ? orderInput.value.trim() : descInput.value.trim();
  if (!val) return;

  const findMatch = (key) => {
    let match = null;
    if (cat === "JOBCARD") { match = listJc.find(o => o[key] === val); if(match) detectedCat = "JOBCARD"; }
    else if (cat === "MDR") { match = listMdr.find(o => o[key] === val); if(match) detectedCat = "MDR"; }
    
    if (!match) {
      match = listJc.find(o => o[key] === val);
      if (match) detectedCat = "JOBCARD";
      else {
        match = listMdr.find(o => o[key] === val);
        if (match) detectedCat = "MDR";
      }
    }
    return match;
  };

  matchedData = findMatch(type);
  if (matchedData) {
    if (type === 'order') descInput.value = matchedData.desc || "";
    if (type === 'desc') orderInput.value = matchedData.order || "";
    if (detectedCat) catSel.value = detectedCat;
    if (matchedData.planMh !== undefined && matchedData.planMh !== "") {
        planMh.value = matchedData.planMh;
    }

    if (matchedData.status) {
      let optExists = Array.from(statusSel.options).some(opt => opt.value === matchedData.status);
      if (!optExists && matchedData.status) {
        let newOpt = document.createElement('option');
        newOpt.value = matchedData.status;
        newOpt.text = matchedData.status;
        statusSel.appendChild(newOpt);
      }
      statusSel.value = matchedData.status;
    }
  }
  markClosedRows();
}

function calcDailyMenu() {
  markClosedRows();
  let koef = parseFloat(document.getElementById('dm_koef').value) || 5.5;
  let cap = parseFloat(document.getElementById('dm_cap').value) || 0;
  document.getElementById('dm_cap_mh').value = (cap * koef).toFixed(2);
  
  let availRows = document.querySelectorAll('#dm_avail_container .avail-row');
  let totalAvailQty = 0, availOrang = 0;
  availRows.forEach(r => {
      let qty = parseFloat(r.querySelector('.avail-qty').value) || 0;
      let desc = r.querySelector('.avail-desc').value;
      totalAvailQty += qty;
      if(desc === "Avail") availOrang += qty;
  });
  
  let err = document.getElementById('dm_avail_error');
  if(totalAvailQty !== cap) { 
      err.style.display = "block";
      err.innerText = ` Total Capacity (${cap}) is not equal to Total Availability Breakdown (${totalAvailQty}).`;
  } else { 
      err.style.display = "none";
  }
  
  let availMh = availOrang * koef;
  document.getElementById('dm_avail_mh').value = availMh.toFixed(2);
  
  let actualInputs = document.querySelectorAll('.job-actual');
  let totalBurned = 0;
  actualInputs.forEach(input => {
      totalBurned += parseFloat(input.value) || 0;
  });
  document.getElementById('dm_burned').value = totalBurned.toFixed(2);
  
  if(availMh > 0) {
      document.getElementById('dm_util').value = ((totalBurned / availMh) * 100).toFixed(2) + "%";
  } else { 
      document.getElementById('dm_util').value = "0.00%";
  }
}

function jobCatChange(sel) {
  let row = sel.closest('tr');
  let orderInput = row.querySelector('.job-order-input');
  let descInput = row.querySelector('.job-desc-input');
  let planMh = row.querySelector('.job-plan');
  let status = row.querySelector('.job-status');
  
  orderInput.value = "";
  descInput.value = "";
  planMh.value = "";
  status.value = "";
  row.querySelector('.job-actual').value = "";
}

function jobOrderChange(sel) {
  let row = sel.closest('tr'), cat = row.querySelector('.job-cat').value, order = sel.value;
  let list = cat === "JOBCARD" ? currentJobOrders.jc : currentJobOrders.mdr, found = list.find(o => o.order == order);
  let statusSel = row.querySelector('.job-status');
  
  if(found) {
      row.querySelector('.job-plan').value = found.planMh; 
      row.querySelector('.job-desc').value = found.desc;
      let optExists = Array.from(statusSel.options).some(opt => opt.value === found.status);
      if(!optExists && found.status) {
          let newOpt = document.createElement('option');
          newOpt.value = found.status;
          newOpt.text = found.status;
          statusSel.appendChild(newOpt);
      }
      statusSel.value = found.status;
  } else { 
      row.querySelector('.job-plan').value = ""; 
      row.querySelector('.job-desc').value = "";
      statusSel.value = "";
  }
}

function saveDailyMenu() {
  if(!document.getElementById('dm_manager').value) return showToast(" Anda wajib memilih Nama Manager terlebih dahulu!");
  if(document.getElementById('dm_avail_error').style.display === "block") return showToast(" Perbaiki Data Availability Terlebih Dahulu");
  setLoading("btnSaveDm", "saveDmSpin", true);
  
  let availRows = document.querySelectorAll('#dm_avail_container .avail-row'), availData = [];
  availRows.forEach(r => { availData.push({ qty: r.querySelector('.avail-qty').value, desc: r.querySelector('.avail-desc').value }); });
  
  let jobRows = document.querySelectorAll('#dm_job_container tr'), jobData = [];
  jobRows.forEach(r => {
      let cat = r.querySelector('.job-cat').value;
      if(cat) { 
        jobData.push({
            cat: cat, order: r.querySelector('.job-order-input').value.trim(), plan: r.querySelector('.job-plan').value, 
            actual: r.querySelector('.job-actual').value, desc: r.querySelector('.job-desc-input').value.trim(), 
            pic: r.querySelector('.job-pic').value, status: r.querySelector('.job-status').value, remark: r.querySelector('.job-remark').value
        });
      }
  });

  let payload = {
    empid: currentEmpid, userName: currentUser, userRole: currentRole, 
    rev: document.getElementById('dm_rev').value, acReg: document.getElementById('dm_ac').value, 
    type: document.getElementById('dm_type').value, startDate: document.getElementById('dm_start').value, 
    day: document.getElementById('dm_day').value, phase: document.getElementById('dm_phase').value, 
    shift: document.getElementById('dm_shift').value, 
    prodControl: document.getElementById('dm_prod_control').value, 
    manager: document.getElementById('dm_manager').value,
    koef: document.getElementById('dm_koef').value, cap: document.getElementById('dm_cap').value,
    capabilityMh: document.getElementById('dm_cap_mh').value, availDetails: JSON.stringify(availData),
    availMh: document.getElementById('dm_avail_mh').value, burned: document.getElementById('dm_burned').value,
    util: document.getElementById('dm_util').value, jobDetails: JSON.stringify(jobData)
  };

  google.script.run.withSuccessHandler(res => {
     if(res.status) { 
         exportDailyMenuPdf(); 
     } else {
         setLoading("btnSaveDm", "saveDmSpin", false);
         showToast(res.msg);
     }
  }).saveDailyMenuRecord(payload);
}


// ==========================================
// 7A. TRACKING OUTSTANDING CHART LOGIC
// ==========================================
let trkJcStatusChartInst = null, trkJcAreaChartInst = null;
let trkMdrStatusChartInst = null, trkMdrAreaChartInst = null;

function viewTrackingChart(index) {
  let row = globalData[index].fullRow;
  let rev = row[10] || "", ac = row[3] || "";
  showToast(" Memuat data Tracking untuk Chart, harap tunggu...");

  google.script.run.withSuccessHandler(res => {
    closeAlertModal();
    if(res.status) { 
        openTrackingChartPanel(ac, rev, res.jc, res.mdr, res.colorMap); 
    } else {
        showToast(" Gagal memuat data Chart: " + res.msg);
    }
  }).getTrackingDetails(rev, ac);
}

function openTrackingChartPanel(ac, rev, jcData, mdrData, colorMap) {
  document.getElementById('trkChartTitle').innerText = `OUTSTANDING TRACKING: ${ac} (${rev})`; 
  let container = document.getElementById('trackingChartContainer');
  container.style.display = 'block'; 
  container.scrollIntoView({ behavior: 'smooth' });

  let jcStats = processTrackingStatsForChart(jcData);
  let mdrStats = processTrackingStatsForChart(mdrData);

  trkJcStatusChartInst = renderFlatStackedChart('jcStatusChart', trkJcStatusChartInst, jcStats.statusCounts, colorMap);
  trkJcAreaChartInst   = renderFlatStackedChart('jcAreaChart', trkJcAreaChartInst, jcStats.areaCounts, null);
  trkMdrStatusChartInst = renderFlatStackedChart('mdrStatusChart', trkMdrStatusChartInst, mdrStats.statusCounts, colorMap);
  trkMdrAreaChartInst  = renderFlatStackedChart('mdrAreaChart', trkMdrAreaChartInst, mdrStats.areaCounts, null);
}

function processTrackingStatsForChart(data) {
  if(!data || data.length <= 1) return { statusCounts: {}, areaCounts: {} };
  let headers = data[0];
  let defStatIdx = headers.indexOf("Define Tracking Status");
  let rawStatIdx = headers.indexOf("Raw Status");
  let areaIdx = headers.findIndex(h => h.includes("Area"));
  if(areaIdx === -1) areaIdx = 9; 

  let statusCounts = {};
  let areaCounts = {};

  for(let i=1; i<data.length; i++) {
      let row = data[i];
      let defStat = String(row[defStatIdx] || "").trim().toUpperCase();
      if(defStat !== "CLOSED" && defStat !== "CLOSE") {
          let raw = String(row[rawStatIdx] || "BLANK").trim();
          let area = String(row[areaIdx] || "UNASSIGNED").trim();

          if(raw === "") raw = "BLANK";
          if(area === "") area = "UNASSIGNED";
          statusCounts[raw] = (statusCounts[raw] || 0) + 1;
          areaCounts[area]  = (areaCounts[area] || 0) + 1;
      }
  }
  return { statusCounts, areaCounts };
}

function renderFlatStackedChart(canvasId, chartInstance, dataCounts, colorMap) {
  const ctx = document.getElementById(canvasId).getContext('2d');
  if (chartInstance) chartInstance.destroy();

  let labels = Object.keys(dataCounts);
  let total = 0;
  labels.forEach(k => total += dataCounts[k]);
  if(total === 0) {
      return new Chart(ctx, {
          type: 'bar', data: { labels: [''], datasets: [{label: ' All Cleared / No Outstanding', data: [100], backgroundColor: '#e0e0e0'}] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, scales: { x: { display: false }, y: { display: false } }, plugins: { tooltip: {enabled: false}, legend: {display:false} } }
      });
  }

  let datasets = [];
  const defaultColors = ['#1f3a5f', '#3f8f8b', '#c58b2a', '#7a6aa8', '#b4443b', '#8a97a8', '#2f6fa8', '#3f8f5f', '#9bbbd9', '#a8743a'];
  labels.sort((a,b) => dataCounts[b] - dataCounts[a]);

  labels.forEach((lbl, idx) => {
      let count = dataCounts[lbl];
      let pct = parseFloat(((count / total) * 100).toFixed(2));
      let bgColor = defaultColors[idx % defaultColors.length];
      
      if(colorMap && colorMap[lbl] && colorMap[lbl] !== "#ffffff") {
          bgColor = colorMap[lbl];
      }

      datasets.push({
          label: lbl,
          data: [pct],
          rawCount: [count],
          backgroundColor: bgColor,
          borderWidth: 1,
          borderColor: '#fff'
      });
  });

  return new Chart(ctx, {
      type: 'bar', 
      data: { labels: ['%'], datasets: datasets },
      options: { 
          indexAxis: 'y', 
          responsive: true, 
          maintainAspectRatio: false,
          scales: { 
              x: { stacked: true, max: 100, display: false }, 
              y: { stacked: true, display: false } 
          },
          plugins: { 
              legend: { 
                  display: true, 
                  position: 'bottom', 
                  labels: { 
                      boxWidth: 10, 
                      font: { size: 9 }, 
                      padding: 4,
                      generateLabels: function(chart) {
                          const datasets = chart.data.datasets;
                          return datasets.map(function(dataset, i) {
                              const meta = chart.getDatasetMeta(i);
                              const isHidden = meta.hidden;
                              const rawVal = dataset.rawCount ? dataset.rawCount[0] : 0;
                              return {
                                  text: dataset.label + ' : ' + rawVal, 
                                  fillStyle: dataset.backgroundColor,
                                  strokeStyle: dataset.borderColor || dataset.backgroundColor,
                                  lineWidth: dataset.borderWidth || 1,
                                  hidden: isHidden,
                                  datasetIndex: i
                              };
                          });
                      }
                  }
              },
              tooltip: { 
                  callbacks: { 
                      label: function(c) { return ` ${c.dataset.label}: ${c.dataset.rawCount[0]} Task (${c.parsed.x}%)`; } 
                  } 
              } 
          }
      }
  });
}

function closeTrackingChart() {
  document.getElementById('trackingChartContainer').style.display = 'none';
}

// ==========================================
// MRM DETAIL DATA & COLOR DEFINITION LOGIC
// ==========================================
let currentMrmDetailData = { headers: [], rows: [], filtered: [], colorMap: {}, sortCol: -1, sortAsc: true, currentPage: 1, rowsPerPage: 100 };


function closeShowMaterial() { document.getElementById("showMaterialModal").style.display = "none"; }






function showDefineMaterialStatusModal() {
  document.getElementById("defineMaterialStatusModal").style.display = "flex";
  document.getElementById("defineMaterialBody").innerHTML = "<tr><td colspan='2' style='padding:15px; text-align:center;'>Loading Dictionary...</td></tr>";
  setLoading("btnSaveMatMapping", "mapMatSpin", true); closeColorPalette();
  
  google.script.run.withSuccessHandler(res => {
    setLoading("btnSaveMatMapping", "mapMatSpin", false);
    if(res.status) {
      let tbody = document.getElementById("defineMaterialBody"); tbody.innerHTML = "";
      res.data.forEach(r => {
        let selColor = (r[1] || "#ffffff").toLowerCase(); 
        let swatchClass = (selColor === "#ffffff") ? "color-swatch-btn" : "color-swatch-btn has-color";
        tbody.innerHTML += `<tr>
          <td style="padding: 10px; border-bottom: 1px solid #eee; word-wrap: break-word; overflow-wrap: break-word; white-space: normal !important; vertical-align: middle; box-sizing: border-box;">
            <b>${r[0]}</b><input type="hidden" class="matDefStatusVal" value="${r[0]}">
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center; vertical-align: middle; box-sizing: border-box;">
            <div class="${swatchClass}" onclick="openColorPalette(this, event)" style="background-color: ${selColor};" data-color="${selColor}">
              ${SVG_CHECK}
            </div>
          </td>
        </tr>`;
      });
      if(res.data.length===0) tbody.innerHTML = "<tr><td colspan='2' style='padding:15px; text-align:center;'>Belum ada Define Material Status di Database.</td></tr>";
    }
  }).getDefineMaterialStatusMapping();
}

function closeDefineMaterialStatusModal() { document.getElementById("defineMaterialStatusModal").style.display = "none"; }

function saveDefineMaterialStatus() {
  setLoading("btnSaveMatMapping", "mapMatSpin", true); closeColorPalette();
  let defs = document.getElementsByClassName("matDefStatusVal"), swatches = document.querySelectorAll("#defineMaterialBody .color-swatch-btn"), mapData = [];
  
  for(let i=0; i<defs.length; i++) { 
      let colorVal = swatches[i].getAttribute("data-color") || "#ffffff";
      mapData.push([defs[i].value, colorVal]);
  }
  
  google.script.run.withSuccessHandler(res => {
    setLoading("btnSaveMatMapping", "mapMatSpin", false); showToast(res.msg);
    if(res.status) closeDefineMaterialStatusModal();
  }).saveDefineMaterialStatusMapping(mapData);
}

// ==========================================
// 11. REPORTING MODULE LOGIC
// ==========================================
let repState = {
  rawHeaders: [], rawData: [], filteredData: [],
  filters: {}, 
  sortCol: -1, sortAsc: true,
  highlightMap: {},
  currentPage: 1,    
  rowsPerPage: 100,
  filterTimeout: null, 
  globalSearchKeyword: ""
};

const PASTEL_COLORS = ['#e6f7ff', '#fff0f6', '#f6ffed', '#fff7e6', '#f9f0ff', '#e6fffb', '#fcffe6', '#fff1f0', '#f0f5ff', '#ffffb8', '#ffe58f', '#ffccc7', '#d9f7be', '#b5f5ec', '#bae0ff', '#d3adf7'];

function populateRepProjectDropdown() {
  let sel = document.getElementById("repProject");
  sel.innerHTML = '<option value="">-- Pilih Project (Revision - AC Reg - Maint. Type) --</option>';
  if (typeof globalData !== 'undefined') {
    globalData.forEach(row => {
      let rev = row.fullRow[10] || "-";
      let ac = row.fullRow[3] || "-";
      let type = row.fullRow[9] || "-";
      let val = `${rev}|${ac}`;
      let text = `${rev} - ${ac} - ${type}`;
      sel.innerHTML += `<option value="${esc(val)}">${esc(text)}</option>`;
    });
  }
}

function repProjectChanged() {
  let projVal = document.getElementById("repProject").value;
  let dtSel = document.getElementById("repDataType");

  if(!projVal) {
    dtSel.value = "";
    dtSel.disabled = true;
    document.getElementById("repControls").style.display = "none";
  } else {
    dtSel.disabled = false;
    let isGaruda = false;
    if (typeof globalData !== 'undefined') {
        let selectedRow = globalData.find(r => `${r.fullRow[10]}|${r.fullRow[3]}` === projVal);
        if (selectedRow) {
            let customer = String(selectedRow.fullRow[4] || "").toUpperCase();
            isGaruda = customer.includes("GARUDA");
        }
    }

    let optionsHtml = `
      <option value="">-- Pilih Data --</option>
      <option value="Material">Material</option>
      <option value="Jobcard">Jobcard</option>
      <option value="MDR">MDR</option>
    `;
    
    if (isGaruda) {
        optionsHtml += `
          <option value="Deferred GA">Deferred GA</option>
          <option value="Withdrawn GA">Withdrawn GA</option>
        `;
    } else {
        optionsHtml += `
          <option value="Deferred NON GA">Deferred NON GA</option>
          <option value="Withdrawn NON GA">Withdrawn NON GA</option>
        `;
    }
    
    dtSel.innerHTML = optionsHtml;
    if(dtSel.value) repDataTypeChanged();
  }
}

function repDataTypeChanged() {
  let projVal = document.getElementById("repProject").value;
  let dataType = document.getElementById("repDataType").value;
  let dtSel = document.getElementById("repDataType");
  
  if(!projVal || !dataType) {
    document.getElementById("repControls").style.display = "none";
    return;
  }

  let highlightContainer = document.getElementById("repHighlight").parentElement;
  if (dataType.includes("Deferred") || dataType.includes("Withdrawn")) {
      highlightContainer.style.display = "none";
      document.getElementById("repHighlight").value = "";
  } else {
      highlightContainer.style.display = "block";
  }

  let [rev, acReg] = projVal.split("|");
  document.getElementById("repControls").style.display = "block";
  document.getElementById("bodyReporting").innerHTML = `<tr><td colspan="20" style="text-align:center;"> Menarik data ${dataType} dari database...</td></tr>`;
  document.getElementById("repFilterContainer").innerHTML = "";
  document.getElementById("headReporting").innerHTML = "";
  
  dtSel.disabled = true;
  if(typeof showToast === 'function') showToast(` Mengambil data ${dataType}...`);

  google.script.run.withSuccessHandler(res => {
    if(typeof closeAlertModal === 'function') closeAlertModal();
    dtSel.disabled = false; 

    if(res.status) {
      repState.rawHeaders = res.headers;
      repState.rawData = res.rows;
      repState.filters = {};
      repState.sortCol = -1;
      repState.highlightMap = {};
      
      res.headers.forEach((h, idx) => {
        let uniqueVals = new Set();
        res.rows.forEach(r => uniqueVals.add(String(r[idx]||"").trim()));
        repState.filters[idx] = uniqueVals;
      });

      buildRepFilters();
      buildRepHighlightOptions();
      repApplyFilters(); 
    } else {
      if(typeof showToast === 'function') showToast(" Gagal memuat data: " + res.msg);
    }
  }).getReportingRawData(rev, acReg, dataType);
}

function buildRepFilters() {
  let container = document.getElementById("repFilterContainer");
  if(!container) return;
  let htmlString = "";
  
  repState.rawHeaders.forEach((header, idx) => {
    let uniqueVals = Array.from(new Set(repState.rawData.map(r => String(r[idx]||"").trim()))).sort();
    
    let filterHtml = `
      <div class="rep-filter-wrapper">
        <button class="rep-filter-btn" id="btnFilter_${idx}" onclick="toggleRepFilterMenu(${idx}, event)">
          ${header} <span style="font-size:8px;">▼</span>
        </button>
        <div class="rep-filter-dropdown" id="dropFilter_${idx}">
          <div class="rep-filter-actions">
            <span onclick="repSelectAll(${idx}, true, event)">Select All</span>
            <span onclick="repSelectAll(${idx}, false, event)">Clear</span>
          </div>
    `;

    uniqueVals.forEach(val => {
      let displayVal = val === "" ? "(Blanks)" : String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      let safeVal = String(val).replace(/"/g, '&quot;'); 
      
      filterHtml += `
          <label class="rep-filter-item">
            <input type="checkbox" value="${safeVal}" checked onchange="repCheckboxChanged(${idx})"> ${displayVal}
          </label>
      `;
    });

    filterHtml += `</div></div>`;
    htmlString += filterHtml;
  });

  container.innerHTML = htmlString;
}

function toggleRepFilterMenu(idx, event) {
  event.stopPropagation();
  let drop = document.getElementById(`dropFilter_${idx}`);
  let isShowing = drop.classList.contains('show');
  
  document.querySelectorAll('.rep-filter-dropdown').forEach(el => el.classList.remove('show'));
  if(!isShowing) drop.classList.add('show');
}

document.addEventListener('click', function(e) {
  if(!e.target.closest('.rep-filter-wrapper')) {
    document.querySelectorAll('.rep-filter-dropdown').forEach(el => el.classList.remove('show'));
  }
});

function repSelectAll(idx, isSelect, event) {
  event.stopPropagation();
  let drop = document.getElementById(`dropFilter_${idx}`);
  let checkboxes = drop.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(cb => cb.checked = isSelect);
  repCheckboxChanged(idx);
}

function repCheckboxChanged(idx) {
  let drop = document.getElementById(`dropFilter_${idx}`);
  if(!drop) return;
  let checkboxes = drop.querySelectorAll('input[type="checkbox"]');
  let selected = new Set();
  let allChecked = true;
  
  checkboxes.forEach(cb => {
    if(cb.checked) selected.add(cb.value);
    else allChecked = false;
  });
  
  repState.filters[idx] = selected;
  
  let btn = document.getElementById(`btnFilter_${idx}`);
  if(btn) {
    if(allChecked) btn.classList.remove('active-filter');
    else btn.classList.add('active-filter');
  }

  if (repState.filterTimeout) clearTimeout(repState.filterTimeout);
  repState.filterTimeout = setTimeout(() => {
     repApplyFilters();
  }, 150);
}

function repClearAllFilters() {
  if (!repState.rawData || repState.rawData.length === 0) return;
  
  repState.rawHeaders.forEach((h, idx) => {
    let uniqueVals = new Set();
    repState.rawData.forEach(r => uniqueVals.add(String(r[idx]||"").trim()));
    repState.filters[idx] = uniqueVals;
  });
  
  const searchInput = document.getElementById("repGlobalSearch");
  if (searchInput) searchInput.value = "";
  repState.globalSearchKeyword = ""; 
  
  buildRepFilters();
  repApplyFilters();
  if(typeof showToast === 'function') showToast(" Semua filter telah dibersihkan!");
}

function buildRepHighlightOptions() {
  let sel = document.getElementById("repHighlight");
  sel.innerHTML = '<option value="">-- No Highlight --</option>';
  repState.rawHeaders.forEach((header, idx) => {
    sel.innerHTML += `<option value="${idx}">${header}</option>`;
  });
}

function repApplyHighlight() {
  let colIdx = document.getElementById("repHighlight").value;
  repState.highlightMap = {};
  
  if(colIdx !== "") {
    colIdx = parseInt(colIdx);
    let uniqueVals = Array.from(new Set(repState.filteredData.map(r => String(r[colIdx]||"").trim())));
    uniqueVals.forEach((val, i) => {
      repState.highlightMap[val] = PASTEL_COLORS[i % PASTEL_COLORS.length];
    });
  }
  repRenderTable();
}

function repApplyFilters() {
  let searchWord = repState.globalSearchKeyword;

  repState.filteredData = repState.rawData.filter(row => {
    for (let idx in repState.filters) {
      let cellVal = String(row[idx]||"").trim();
      if (!repState.filters[idx].has(cellVal)) return false;
    }

    if (searchWord !== "") {
      let fullRowText = row.map(cell => String(cell || "")).join(" ").toUpperCase();
      if (fullRowText.indexOf(searchWord) === -1) {
          return false;
      }
    }
    return true; 
  });
  
  repState.currentPage = 1; 

  if(repState.sortCol !== -1) {
     repDoSort(repState.sortCol, repState.sortAsc);
  } 
  
  repApplyHighlight();
}

function repSortTable(colIdx) {
  if (repState.sortCol === colIdx) repState.sortAsc = !repState.sortAsc;
  else { repState.sortCol = colIdx; repState.sortAsc = true; }
  
  repState.currentPage = 1; 
  repDoSort(colIdx, repState.sortAsc);
  repApplyHighlight();
}

function repDoSort(colIdx, isAsc) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  repState.filteredData.sort((a, b) => {
    let valA = String(a[colIdx] || "").trim();
    let valB = String(b[colIdx] || "").trim();
    let compareResult = collator.compare(valA, valB);
    return isAsc ? compareResult : -compareResult;
  });
}

function repRenderTable() {
  let thead = document.getElementById("headReporting");
  let tbody = document.getElementById("bodyReporting");
  let paginationEl = document.getElementById("repPagination");
  
  let trHead = document.createElement("tr");
  repState.rawHeaders.forEach((h, idx) => {
    let th = document.createElement("th");
    th.style.padding = "8px 5px";
    th.style.cursor = "pointer";
    th.onclick = () => repSortTable(idx);
    let sortIcon = "";
    if(repState.sortCol === idx) sortIcon = repState.sortAsc ? " <span style='color:#b45309'>▲</span>" : " <span style='color:#b45309'>▼</span>";
    th.innerHTML = `${esc(h)}${sortIcon}`;
    trHead.appendChild(th);
  });
  
  thead.innerHTML = "";
  thead.appendChild(trHead);

  if(repState.filteredData.length === 0) {
     tbody.innerHTML = `<tr><td colspan="${repState.rawHeaders.length}" style="text-align:center; padding:20px;"> Data tidak ditemukan (Cek Filter)</td></tr>`;
     paginationEl.style.display = "none";
     return;
  }

  paginationEl.style.display = "flex";
  let totalData = repState.filteredData.length;
  let totalPages = Math.ceil(totalData / repState.rowsPerPage);
  
  if(repState.currentPage > totalPages) repState.currentPage = totalPages;
  if(repState.currentPage < 1) repState.currentPage = 1;
  
  let startIndex = (repState.currentPage - 1) * repState.rowsPerPage;
  let endIndex = startIndex + repState.rowsPerPage;
  let pageData = repState.filteredData.slice(startIndex, endIndex);
  
  let hlColIdx = document.getElementById("repHighlight").value;
  let htmlString = ""; 

  pageData.forEach(row => {
    let rowColorStr = "";
    if(hlColIdx !== "") {
       let cellVal = String(row[hlColIdx]||"").trim();
       if(repState.highlightMap[cellVal]) {
           rowColorStr = `background-color: ${repState.highlightMap[cellVal]};`;
       }
    }

    htmlString += `<tr style="${rowColorStr}">`;
    row.forEach(cell => {
      let safeCell = String(cell).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      htmlString += `<td style="padding: 6px 5px;">${safeCell}</td>`;
    });
    htmlString += `</tr>`;
  });

  tbody.innerHTML = htmlString;
  
  document.getElementById("repPageInfo").innerText = `Page ${repState.currentPage} of ${totalPages} (Total: ${totalData} records)`;
  
  let btnPrev = document.getElementById("btnPrevPage");
  let btnNext = document.getElementById("btnNextPage");
  
  if(repState.currentPage === 1) { btnPrev.disabled = true; btnPrev.style.opacity = "0.5"; } 
  else { btnPrev.disabled = false; btnPrev.style.opacity = "1"; }
  
  if(repState.currentPage === totalPages) { btnNext.disabled = true; btnNext.style.opacity = "0.5"; } 
  else { btnNext.disabled = false; btnNext.style.opacity = "1"; }
}

function repPrevPage() {
  if(repState.currentPage > 1) {
    repState.currentPage--;
    repRenderTable();
  }
}

function repNextPage() {
  let totalPages = Math.ceil(repState.filteredData.length / repState.rowsPerPage);
  if(repState.currentPage < totalPages) {
    repState.currentPage++;
    repRenderTable();
  }
}

function exportReportingData(exportFormat) {
  let titleInput = document.getElementById('repTitle').value.trim();
  if (!titleInput) {
    if(typeof showToast === 'function') showToast(" Judul Report wajib diisi sebelum Export!");
    return; 
  }

  let projText = document.getElementById('repProject').options[document.getElementById('repProject').selectedIndex].text;
  let dataType = document.getElementById("repDataType").value;
  let finalTitle = titleInput;

  let dateStr = dmyNowStamp();

  let ext = exportFormat === 'EXCEL' ? '.xlsx' : '.pdf';
  let filename = `${dataType.toUpperCase()} - ${finalTitle} - ${dateStr}${ext}`;
  
  if (repState.filteredData.length === 0) {
    if(typeof showToast === 'function') showToast(" Tidak ada data untuk di-export!");
    return;
  }

  let spinId = exportFormat === 'EXCEL' ? 'spinExcel' : 'spinPdf';
  document.getElementById(spinId).style.display = 'inline-block';
  
  if(typeof showToast === 'function') showToast(` Memproses ${exportFormat} Server-Side. Mohon tunggu 5-15 detik...`);
  
  let hlColIdx = document.getElementById("repHighlight").value;
  let hlSelect = document.getElementById("repHighlight");
  let hlColName = hlColIdx !== "" ? hlSelect.options[hlSelect.selectedIndex].text : "";
  
  let rowColors = [];
  let legendCounts = {};
  
  repState.filteredData.forEach(row => {
    let color = "#ffffff";
    if(hlColIdx !== "") {
       let cellVal = String(row[hlColIdx]||"").trim();
       if(cellVal !== "") {
           legendCounts[cellVal] = (legendCounts[cellVal] || 0) + 1;
       }
       if(repState.highlightMap[cellVal]) {
           color = repState.highlightMap[cellVal];
       }
    }
    rowColors.push(color);
  });
  
  let legendData = [];
  if (hlColIdx !== "") {
     for (let val in legendCounts) {
         if (repState.highlightMap[val]) {
             legendData.push({
                 val: val,
                 color: repState.highlightMap[val],
                 count: legendCounts[val]
             });
         }
     }
     legendData.sort((a,b) => b.count - a.count);
  }

  let payload = {
    title: finalTitle,
    project: projText,
    dataType: dataType,
    printDate: dateStr,
    filename: filename,
    headers: repState.rawHeaders,
    rows: repState.filteredData.map(function (r) { return r.map(fmtDMYCell); }),
    rowColors: rowColors,
    hlColName: hlColName,     
    legendData: legendData,    
    exportFormat: exportFormat
  };
  
  google.script.run
    .withSuccessHandler(res => {
      document.getElementById(spinId).style.display = 'none';
      if (res.status) {
        let blob;
        if(exportFormat === 'EXCEL') {
            const byteCharacters = atob(res.b64);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            blob = new Blob([byteArray], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
        } else {
            blob = b64ToBlob(res.b64, "application/pdf");
        }

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = res.filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        
        if(typeof showToast === 'function') showToast(` Sukses! File ${exportFormat} berhasil diunduh.`);
        if(typeof closeAlertModal === 'function') closeAlertModal();
      } else {
        if(typeof showToast === 'function') showToast(` Gagal membuat ${exportFormat}: ` + res.msg);
      }
    })
    .withFailureHandler(err => {
      document.getElementById(spinId).style.display = 'none';
      if(typeof showToast === 'function') showToast(" Backend Error: " + err.message);
    })
    .generateReportingExport_GS(payload);
}

// =======================================================
// ================= GANTT MANAGER LOGIC =================
// =======================================================

let globalGanttBoundMin = "";
let globalGanttBoundMax = "";
let highlightCounter = 0;
let ganttHistoryMap = {}; 
let originalGanttStartDate = "";
let originalGanttEndDate = "";
let currentLoadedGanttRev = 0;
let maxGanttRev = 0;

function formatHtmlDate(dateStr) {
  if(!dateStr) return "";
  let d = new Date(dateStr);
  if(isNaN(d)) return "";
  let month = '' + (d.getMonth() + 1);
  let day = '' + d.getDate();
  let year = d.getFullYear();
  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;
  return [year, month, day].join('-');
}

function updateGanttBoundaries() {
  let start = document.getElementById('g_start').value;
  let choice = document.getElementById('g_rtsChoice').value;
  let end = (choice === 'plan') ? document.getElementById('g_planRts').value : document.getElementById('g_revRts').value;
  if(!end) end = document.getElementById('g_planRts').value; 
  
  // DETEKSI CUSTOM DATE
  let isCustom = (start !== originalGanttStartDate || end !== originalGanttEndDate);
  let warningDiv = document.getElementById('ganttCustomDateWarning');
  if (warningDiv) {
      warningDiv.style.display = isCustom ? "flex" : "none";
  }

  // Jika sedang reset/baru masuk, g_end ikuti end. Jika diketik manual, biarkan.
  if(!isCustom || !document.getElementById('g_end').value) document.getElementById('g_end').value = end;
  end = document.getElementById('g_end').value;

  globalGanttBoundMin = start;
  globalGanttBoundMax = end;
  
  document.querySelectorAll('.gantt-date').forEach(el => {
      el.min = globalGanttBoundMin; 
      el.max = globalGanttBoundMax;
      // Kita HAPUS enforceGanttBounds(el) di sini agar tidak auto-fix dan biarkan Blocker merah yang bekerja
  });
}

function renderGanttTable() {
  let tbody = document.getElementById("ganttTableBody");
  tbody.innerHTML = "";
  
  if(globalData.length === 0) {
      tbody.innerHTML = "<tr><td colspan='7' style='text-align:center;'>No Data Available</td></tr>";
      return;
  }

  globalData.forEach((row, i) => {
      let rev = row.fullRow[10] || "-";
      let ac = row.fullRow[3] || "-";
      let type = row.fullRow[9] || "-";
      let cust = row.fullRow[4] || "-";
      let key = rev + "_" + ac;

      let historyData = ganttHistoryMap[key];
      let revCountDisplay = historyData ? historyData.counter : "0";
      let revCountNum = parseInt(revCountDisplay) || 0; 
      let lastEditedBy = historyData ? historyData.lastEditedBy : "-";
      
      let btnHtml = "";
      let hasHist = !!historyData;
      let argRA = `'${jsq(rev)}', '${jsq(ac)}'`;
      if (hasHist) {
          btnHtml = `<button class="btn-small btn-row" onclick="openGanttFormByAc(${argRA}, 'view')" title="Lihat Gantt tanpa mengubah">View</button>`;
          if (!isViewOnly) btnHtml += `<button class="btn-small btn-row btn-row-primary" style="margin-left:5px" onclick="openGanttFormByAc(${argRA})" title="Ubah Gantt">Edit</button>`;
          btnHtml += `<button class="btn-small btn-row" style="margin-left:5px" onclick="showGanttPdfModal('${jsq(rev)}', '${jsq(ac)}', ${revCountNum})" title="Daftar PDF histori">PDF</button>`;
      } else if (isViewOnly) {
          btnHtml = `<span style="color:#94a3b8; font-style:italic;">Belum dibuat</span>`;
      } else {
          btnHtml = `<button class="btn-small btn-row btn-row-primary" onclick="openGanttFormByAc(${argRA})">Create</button>`;
      }

      let tr = document.createElement("tr");
      tr.innerHTML = `
        <td><b>${esc(rev)}</b>${window.tbWo ? tbWo.tag(rev) : ''}</td><td>${esc(ac)}</td><td>${esc(type)}</td><td>${esc(cust)}</td>
        <td style="text-align:center;"><b><span style="color:#8c5703;">${esc(revCountDisplay)}</span></b></td>
        <td><span style="font-size:11px;">${esc(lastEditedBy)}</span></td>
        <td style="text-align:center; white-space:nowrap;">${btnHtml}</td>
      `;
      tbody.appendChild(tr);
  });
}

// FUNGSI BARU: Menampilkan Pop-Up Daftar PDF
function showGanttPdfModal(rev, ac, maxRev) {
    let modal = document.getElementById("ganttPdfListModal");
    if (!modal) {
        // Jika HTML modal belum ditambahkan, buat secara dinamis (fallback)
        let div = document.createElement('div');
        div.id = "ganttPdfListModal";
        div.className = "modal-overlay";
        div.style.zIndex = "10005";
        div.innerHTML = `
            <div class="modal-box" style="width: 400px; max-width: 95%;">
                <div class="header-bar">
                    <h3 style="margin:0; color:#6b5b95;"> Download Gantt PDF</h3>
                    <button class="btn-small btn-x"  onclick="document.getElementById('ganttPdfListModal').style.display='none'">×</button>
                </div>
                <p style="font-size:12px; color:#555; margin-bottom: 15px;">Pilih versi revisi Gantt Chart yang ingin Anda unduh:</p>
                <div id="ganttPdfListContainer" style="max-height:300px; overflow-y:auto; border:1px solid #ccc; border-radius:6px; background:#f9f9f9; padding:10px;"></div>
            </div>
        `;
        document.body.appendChild(div);
        modal = div;
    }
    
    let listContainer = document.getElementById("ganttPdfListContainer");
    let html = "";
    for(let i = maxRev; i >= 0; i--) {
        html += `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid #ddd; background:#fff; margin-bottom:5px; border-radius:4px;">
            <span style="font-weight:bold; color:#1f3a5f;">${i} x Revision</span>
            <button class="btn-small btn-row" style="margin:0" onclick="exportGanttPdfVersion('${jsq(rev)}', '${jsq(ac)}', ${i})"> Download</button>
        </div>`;
    }
    listContainer.innerHTML = html;
    modal.style.display = "flex";
}

// FUNGSI BARU: Eksekusi Download Versi Spesifik
function exportGanttPdfVersion(rev, ac, targetRev) {
    document.getElementById("ganttPdfListModal").style.display = "none";
    showToast(` Memproses Export PDF Revisi ${targetRev} dari server... Mohon tunggu 10-15 detik.`);

    // Kita panggil GS khusus yang akan mencari row di history berdasarkan targetRev
    google.script.run
    .withSuccessHandler(res => {
        if (res.status) {
            const blob = b64ToBlob(res.b64, "application/pdf");
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.style.display = "none";
            a.href = url;
            a.download = res.filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            
            showToast(` Sukses! Gantt Chart Rev. ${targetRev} berhasil diunduh.`);
            setTimeout(closeAlertModal, 2500);
        } else {
            showToast(" Gagal memproses PDF: " + res.msg);
        }
    })
    .withFailureHandler(err => {
        showToast(" Error Koneksi: " + err.message);
    })
    .generateSpecificGanttPdf_GS(rev, ac, targetRev, currentEmpid, currentUser); // (Fungsi ini akan kita buat di code.gs)
}

// FUNGSI BARU UNTUK DIRECT EXPORT TANPA MASUK FORM
function exportGanttPdfDirectly(rev, ac) {
    let key = rev + "_" + ac;
    let historyData = ganttHistoryMap[key];
    
    if (!historyData || !historyData.tasksJson) {
        return showToast(" Data Gantt Chart tidak ditemukan untuk di-export.");
    }

    // --- PERBAIKAN DI SINI: Memaksa format menjadi String() agar angka dan teks tetap cocok ---
    let rowData = globalData.find(r => String(r.fullRow[10]).trim() === String(rev).trim() && String(r.fullRow[3]).trim() === String(ac).trim());
    
    if (!rowData) return showToast(" Data pesawat tidak ditemukan di dashboard.");

    let r = rowData.fullRow;
    let savedData = {};
    try {
        savedData = JSON.parse(historyData.tasksJson);
    } catch (e) {
        return showToast(" Gagal membaca data Gantt tersimpan.");
    }

    let tasksToExport = savedData.tasks ? savedData.tasks : savedData;
    let startDateStr = r[12] ? formatHtmlDate(r[12]) : "";
    let planDateStr = r[13] ? formatHtmlDate(r[13]) : "";
    let revDateStr = r[14] ? formatHtmlDate(r[14]) : "";
    let endDateStr = revDateStr ? revDateStr : planDateStr;

    let payload = {
        isExportOnly: true, // FLAG PENTING: Mencegah record tersave/tertimpa di database GS
        acReg: ac,
        acType: r[7] || "",
        maintType: r[9] || "",
        customer: r[4] || "",
        revision: rev,
        wo: (window.tbWo && tbWo.get(rev)) || savedData.wo || "",
        startDate: startDateStr,
        endDate: endDateStr,
        leader: savedData.leader || "",
        owner: savedData.owner || (r[8] || ""),
        divHead: savedData.divHead || "",
        empId: currentEmpid,
        userName: currentUser,
        tasks: tasksToExport
    };

    showToast(" Memproses Export PDF Gantt Chart dari server... Mohon tunggu 10-15 detik.");

    google.script.run
    .withSuccessHandler(res => {
        if (res.status) {
            const blob = b64ToBlob(res.b64, "application/pdf");
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.style.display = "none";
            a.href = url;
            a.download = res.filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            
            showToast(" Sukses! Gantt Chart PDF berhasil diunduh.");
            setTimeout(closeAlertModal, 2500);
        } else {
            showToast(" Gagal memproses PDF: " + res.msg);
        }
    })
    .withFailureHandler(err => {
        showToast(" Error Koneksi: " + err.message);
    })
    .generateGanttPdf(payload);
}

function enforceGanttBounds(el) {
    if (!el || !el.value || !el.min || !el.max) return;
    let valDate = new Date(el.value), minDate = new Date(el.min), maxDate = new Date(el.max);
    
    if (valDate < minDate) { 
        el.value = el.min;
        showToast(" Tanggal dikunci! Tidak boleh mendahului Start Date.");
    } else if (valDate > maxDate) { 
        el.value = el.max;
        showToast(" Tanggal dikunci! Tidak boleh melebihi Target RTS.");
    }
}

function validateRowDates(startId, endId, errId) {
    let startInput = document.getElementById(startId);
    let endInput = document.getElementById(endId);
    let errDiv = document.getElementById(errId);
    if(!startInput || !endInput || !errDiv) return;

    enforceGanttBounds(startInput); 
    enforceGanttBounds(endInput);
    
    if(startInput.value && endInput.value) {
        if(new Date(startInput.value) > new Date(endInput.value)) {
            startInput.style.border = "2px solid #b4443b";
            endInput.style.border = "2px solid #b4443b";
            errDiv.style.display = "block";
        } else {
            startInput.style.border = "1px solid #ccc";
            endInput.style.border = "1px solid #ccc";
            errDiv.style.display = "none";
        }
    }
}

function autoFillSubtaskDesc(selectEl) {
    let descInput = selectEl.closest('div').querySelector('.sub-desc');
    let selectedOpt = selectEl.options[selectEl.selectedIndex];
    if(selectEl.value !== "") descInput.value = selectedOpt.getAttribute('data-desc') || "";
}

let ganttViewMode = false;
function openGanttForm(index, mode) {
  ganttViewMode = (mode === 'view');
  let row = globalData[index].fullRow;
  let key = row[10] + "_" + row[3];
  activeFormKey = key;

  document.getElementById('ganttTableContainer').style.display = 'none';
  document.getElementById('ganttFormContainer').style.display = 'block';
  
  let mainHeader = document.querySelector('#mainWorkspacePage > .header-bar');
  if(mainHeader) mainHeader.style.display = 'none';
  let mainNav = document.querySelector('#mainWorkspacePage > .top-nav');
  if(mainNav) mainNav.style.display = 'none';
  
  document.getElementById('ganttGreeting').innerText = `Welcome, ${currentUser} (${currentRole})`;

  document.getElementById('ganttMilestoneContainer').innerHTML = "";
  document.getElementById('ganttPhaseContainer').innerHTML = "";
  document.getElementById('ganttHighlightContainer').innerHTML = "";

  document.getElementById('g_revision').value = row[10] || "";
  fillGanttWo("");
  if (window.tbWo) tbWo.load(true);
  document.getElementById('g_acReg').value = row[3] || "";
  document.getElementById('g_maintType').value = row[9] || ""; 
  document.getElementById('g_acType').value = row[7] || ""; 
  document.getElementById('g_customer').value = row[4] || "";
  document.getElementById('g_signOwner').value = row[8] || "";
  
  let startDateStr = formatHtmlDate(row[12]), planDateStr = formatHtmlDate(row[13]), revDateStr = formatHtmlDate(row[14]);  
  document.getElementById('g_start').value = startDateStr; 
  document.getElementById('g_planRts').value = planDateStr; 
  document.getElementById('g_revRts').value = revDateStr;
  
  // TANGKAP "JANGKAR" TANGGAL ORIGINAL
  originalGanttStartDate = startDateStr;
  originalGanttEndDate = revDateStr !== "" ? revDateStr : planDateStr;

  let rtsDropdown = document.getElementById('g_rtsChoice');
  if (revDateStr !== "") rtsDropdown.value = "revised"; 
  else rtsDropdown.value = "plan";

  updateGanttBoundaries();
  
  showToast(" Sedang memuat data Order & Histori Task...");
  currentJobOrders = { jc: [], mdr: [] };
  
  google.script.run.withSuccessHandler(res => {
      if (activeFormKey !== key) return; 

      if(res.status) {
          currentJobOrders.jc = res.jc; 
          currentJobOrders.mdr = res.mdr;
          closeAlertModal();
          
          rebuildDatalists(res.jc, res.mdr); 
          
          let historyData = ganttHistoryMap[key];
          
          // SETUP COUNTER & DROPDOWN REVISI
          maxGanttRev = historyData ? parseInt(historyData.counter) : 0;
          currentLoadedGanttRev = maxGanttRev; // Default load terbaru
          populateGanttRevDropdown(maxGanttRev);

          if (historyData && historyData.tasksJson) {
              try { 
                  let savedData = JSON.parse(historyData.tasksJson);
                  let tasksToRestore = savedData.tasks ? savedData.tasks : savedData; 
                  restoreGanttTasks(tasksToRestore);
                  
                  fillGanttWo(savedData.wo);
                  if(savedData.leader) document.getElementById('g_signLeader').value = savedData.leader;
                  if(savedData.owner) document.getElementById('g_signOwner').value = savedData.owner;
                  if(savedData.divHead) document.getElementById('g_signDivHead').value = savedData.divHead;
              } catch(e) { console.error("Gagal memuat histori task", e); }
          } else {
              fillGanttWo("");
              document.getElementById('g_signLeader').value = "";
              document.getElementById('g_signDivHead').value = "";
          }
      }
      applyGanttMode();
  }).getOrdersForDailyMenu(row[10], row[3]);
}

// WO Number berasal dari Daily Report; histori Gantt lama hanya dipakai bila Daily Report belum diisi.
function fillGanttWo(saved) {
  const rev = document.getElementById('g_revision').value;
  document.getElementById('g_wo').value = (window.tbWo && tbWo.get(rev)) || saved || "";
}

// FUNGSI BARU: Mengisi Dropdown Revisi
function populateGanttRevDropdown(maxRev) {
    let dropdown = document.getElementById("g_revision_dropdown");
    if (!dropdown) return; // Jika HTML nya belum dipasang
    
    let html = "";
    for(let i = maxRev; i >= 0; i--) {
        html += `<option value="${i}">${i} x Revision ${i === maxRev ? '(Terbaru)' : ''}</option>`;
    }
    dropdown.innerHTML = html;
    dropdown.value = maxRev;
}

// FUNGSI BARU: Me-load versi lama saat dropdown diganti
function loadGanttRevisionVersion() {
    let targetRev = parseInt(document.getElementById("g_revision_dropdown").value);
    let rev = document.getElementById('g_revision').value;
    let ac = document.getElementById('g_acReg').value;
    
    showToast(` Mengambil data Revisi ${targetRev}...`);
    
    google.script.run.withSuccessHandler(res => {
        closeAlertModal();
        if(res.status) {
            currentLoadedGanttRev = targetRev;
            document.getElementById('ganttMilestoneContainer').innerHTML = "";
            document.getElementById('ganttPhaseContainer').innerHTML = "";
            document.getElementById('ganttHighlightContainer').innerHTML = "";
            
            try {
                let savedData = JSON.parse(res.tasksJson);
                let tasksToRestore = savedData.tasks ? savedData.tasks : savedData; 
                restoreGanttTasks(tasksToRestore);
                
                fillGanttWo(savedData.wo);
                if(savedData.leader) document.getElementById('g_signLeader').value = savedData.leader;
                if(savedData.owner) document.getElementById('g_signOwner').value = savedData.owner;
                if(savedData.divHead) document.getElementById('g_signDivHead').value = savedData.divHead;
                
                // Set tanggal sesuai versi tersebut
                if(savedData.startDate && savedData.endDate) {
                     document.getElementById('g_start').value = savedData.startDate;
                     document.getElementById('g_end').value = savedData.endDate;
                     updateGanttBoundaries();
                }
            } catch(e) { showToast(" Error parsing JSON"); }
            applyGanttMode();
        } else {
            showToast(" Gagal memuat revisi: " + res.msg);
            document.getElementById("g_revision_dropdown").value = currentLoadedGanttRev; // Kembalikan ke nilai awal
        }
    }).getSpecificGanttHistory_GS(rev, ac, targetRev); // (Fungsi ini akan kita buat di code.gs)
}

// FUNGSI BARU: Reset Tanggal ke Original WIP TB
function resetGanttDates() {
    document.getElementById('g_start').value = originalGanttStartDate;
    // Setel dropdown RTS ke settingan aslinya
    let rtsDropdown = document.getElementById('g_rtsChoice');
    if (document.getElementById('g_revRts').value !== "") rtsDropdown.value = "revised"; 
    else rtsDropdown.value = "plan";
    
    updateGanttBoundaries();
    showToast(" Tanggal dikembalikan ke data asli WIP TB.");
}

function addGanttRow(type) {
  let container = document.getElementById(type === 'milestone' ? 'ganttMilestoneContainer' : 'ganttPhaseContainer');
  let uniqueId = Date.now() + Math.floor(Math.random()*1000);
  let rowId = 'row_' + uniqueId;
  let listAttr = type === 'milestone' ? 'list="milestone_list"' : 'list="phase_list"';
  let syncEv1 = type === 'phase' ? `oninput="syncPhaseToHighlight('${uniqueId}')" onchange="syncPhaseToHighlight('${uniqueId}')"` : '';
  let syncEv2 = type === 'phase' ? `syncPhaseToHighlight('${uniqueId}');` : '';
  
  let html = `
  <div id="${rowId}" style="display:flex; gap:10px; margin-bottom:10px; align-items:center; background:#fff; padding:10px; border:1px solid #ddd; border-radius:6px; flex-wrap:wrap; position:relative;">
      <input type="text" id="name_${rowId}" class="${type}-name" ${listAttr} placeholder="Ketik / Pilih ${type.toUpperCase()}" style="flex:1; min-width:250px; padding:8px;" ${syncEv1}>
      <label style="font-size:11px; white-space:nowrap; color:#555;">Start:</label>
      <input type="date" id="start_${rowId}" class="gantt-date ${type}-start" min="${globalGanttBoundMin}" max="${globalGanttBoundMax}" style="width:120px; padding:7px;" onchange="validateRowDates('start_${rowId}','end_${rowId}','err_${rowId}'); ${syncEv2}">
      <label style="font-size:11px; white-space:nowrap; color:#555;">End:</label>
      <input type="date" id="end_${rowId}" class="gantt-date ${type}-end" min="${globalGanttBoundMin}" max="${globalGanttBoundMax}" style="width:120px; padding:7px;" onchange="validateRowDates('start_${rowId}','end_${rowId}','err_${rowId}'); ${syncEv2}">
      <button class="btn-small btn-x btn-x-danger" style="margin:0; padding:8px 12px" onclick="removeRowAndSync('${rowId}', '${type}')">×</button>
      <div id="err_${rowId}" style="display:none; color:#b4443b; font-size:11px; font-weight:bold; width:100%; text-align:right; margin-top:2px;"> TANGGAL SALAH (End mendahului Start)</div>
  </div>`;
  container.insertAdjacentHTML('beforeend', html);
  if (type === 'phase') createLinkedHighlight(uniqueId);
}

function createLinkedHighlight(uniqueId) {
  let container = document.getElementById('ganttHighlightContainer');
  let cardId = 'hl_card_' + uniqueId;
  const LOCKED_STYLE = "background-color: #e9ecef !important; color: #555 !important; border: 1px solid #ccc !important; cursor: not-allowed; opacity: 0.8; pointer-events: none;";
  
  let html = `
  <div id="${cardId}" style="background:#f0f8ff; border:1px solid #bdc3c7; border-left:5px solid #2f6fa8; border-radius:6px; margin-bottom:15px; padding:15px; box-shadow:0 2px 4px rgba(0,0,0,0.05);">
      <div style="display:flex; gap:10px; align-items:center; margin-bottom:15px; flex-wrap:wrap; position:relative;">
          <strong style="color:#2f6fa8; white-space:nowrap;"> PHASE HIGHLIGHT:</strong>
          <input type="text" id="hl_name_${cardId}" class="hl-name" readonly tabindex="-1" placeholder="Auto-Sync dari Phase..." style="flex:1; min-width:250px; padding:8px; font-weight:bold; ${LOCKED_STYLE}">
          <input type="date" id="hl_start_${cardId}" class="gantt-date hl-start" readonly tabindex="-1" title="Start (Locked to Phase)" style="width:120px; padding:7px; ${LOCKED_STYLE}">
          <input type="date" id="hl_end_${cardId}" class="gantt-date hl-end" readonly tabindex="-1" title="End (Locked to Phase)" style="width:120px; padding:7px; ${LOCKED_STYLE}">
          <div id="err_hl_${cardId}" style="display:none; color:#b4443b; font-size:11px; font-weight:bold; width:100%; text-align:right; margin-top:2px;"> TANGGAL SALAH</div>
      </div>
      <div id="sub_${cardId}" style="padding-left:20px; border-left:2px dashed #ccc; margin-left:10px;"></div>
      <button class="btn-small btn-secondary" style="margin-top:10px; margin-left:30px" onclick="addGanttSubTask('${cardId}')">+ Add Sub-Task (JC/MDR)</button>
  </div>`;
  container.insertAdjacentHTML('beforeend', html);
}

function syncPhaseToHighlight(uniqueId) {
    let pName = document.getElementById(`name_row_${uniqueId}`)?.value || "";
    let pStart = document.getElementById(`start_row_${uniqueId}`)?.value || "";
    let pEnd = document.getElementById(`end_row_${uniqueId}`)?.value || "";
    
    let hName = document.getElementById(`hl_name_hl_card_${uniqueId}`);
    let hStart = document.getElementById(`hl_start_hl_card_${uniqueId}`);
    let hEnd = document.getElementById(`hl_end_hl_card_${uniqueId}`);

    if (hName) hName.value = pName;
    if (hStart) hStart.value = pStart; 
    if (hEnd) hEnd.value = pEnd; 
    
    updateSubTaskBoundaries(`hl_card_${uniqueId}`); 
    updateDynamicPhaseList();
}

function removeRowAndSync(rowId, type) {
    let el = document.getElementById(rowId);
    if(el) el.remove();
    if (type === 'phase') {
        let uniqueId = rowId.split('_')[1];
        let linkedCard = document.getElementById('hl_card_' + uniqueId);
        if (linkedCard) linkedCard.remove();
    }
    updateDynamicPhaseList();
}

function updateDynamicPhaseList() {
    let dList = document.getElementById('dynamic_phase_list');
    if (!dList) return; 
    dList.innerHTML = '';
    document.querySelectorAll('.phase-name').forEach(input => {
        if (input.value.trim() !== '') dList.innerHTML += `<option value="${input.value.trim()}"></option>`;
    });
}

function addGanttHighlight() {
  highlightCounter++;
  let cardId = 'hl_card_manual_' + highlightCounter;
  let html = `
  <div id="${cardId}" style="background:#fdfdfd; border:1px solid #bdc3c7; border-left:5px solid #6b5b95; border-radius:6px; margin-bottom:15px; padding:15px; box-shadow:0 2px 4px rgba(0,0,0,0.05);">
      <div style="display:flex; gap:10px; align-items:center; margin-bottom:15px; flex-wrap:wrap; position:relative;">
          <strong style="color:#6b5b95; white-space:nowrap;"> MANUAL HIGHLIGHT:</strong>
          <input type="text" class="hl-name" list="dynamic_phase_list" placeholder="Pilih Phase / Ketik Manual" style="flex:1; min-width:250px; padding:8px;">
          <input type="date" id="hl_start_${cardId}" class="gantt-date hl-start" title="Start Highlight" min="${globalGanttBoundMin}" max="${globalGanttBoundMax}" style="width:120px; padding:7px;" onchange="updateSubTaskBoundaries('${cardId}'); validateRowDates('hl_start_${cardId}','hl_end_${cardId}','err_hl_${cardId}')">
          <input type="date" id="hl_end_${cardId}" class="gantt-date hl-end" title="End Highlight" min="${globalGanttBoundMin}" max="${globalGanttBoundMax}" style="width:120px; padding:7px;" onchange="updateSubTaskBoundaries('${cardId}'); validateRowDates('hl_start_${cardId}','hl_end_${cardId}','err_hl_${cardId}')">
          <button class="btn-small btn-outline-danger" style="margin:0; padding:8px 12px" onclick="document.getElementById('${cardId}').remove()"> Delete Card</button>
          <div id="err_hl_${cardId}" style="display:none; color:#b4443b; font-size:11px; font-weight:bold; width:100%; text-align:right; margin-top:2px;"> TANGGAL SALAH</div>
      </div>
      <div id="sub_${cardId}" style="padding-left:20px; border-left:2px dashed #ccc; margin-left:10px;"></div>
      <button class="btn-small btn-secondary" style="margin-top:10px; margin-left:30px" onclick="addGanttSubTask('${cardId}')">+ Add Sub-Task (JC/MDR)</button>
  </div>`;
  document.getElementById('ganttHighlightContainer').insertAdjacentHTML('beforeend', html);
}

function addGanttSubTask(cardId) {
  let subContainer = document.getElementById('sub_' + cardId);
  let subId = 'subtask_' + Date.now() + Math.floor(Math.random()*1000);
  let cardEl = document.getElementById(cardId);
  let parentStart = cardEl.querySelector('.hl-start').value || globalGanttBoundMin;
  let parentEnd = cardEl.querySelector('.hl-end').value || globalGanttBoundMax;
  
  let html = `
  <div id="${subId}" style="display:flex; gap:8px; margin-bottom:8px; align-items:center; flex-wrap:wrap; position:relative;">
      <input type="text" class="sub-order order-input" list="order-list" placeholder="Order No" style="width:160px; padding:7px;" onchange="handleHighlightAutofill(this, 'order')">
      <input type="text" class="sub-desc desc-input" list="desc-list" placeholder="Description (Ketik Manual / Auto-fill)" style="flex:1; min-width:200px; padding:7px;" onchange="handleHighlightAutofill(this, 'desc')">
      <input type="date" id="start_${subId}" class="gantt-date sub-start" title="Start Job" min="${parentStart}" max="${parentEnd}" style="width:115px; padding:7px;" onchange="updateSubTaskBoundaries('${cardId}')">
      <input type="date" id="end_${subId}" class="gantt-date sub-end" title="End Job" min="${parentStart}" max="${parentEnd}" style="width:115px; padding:7px;" onchange="updateSubTaskBoundaries('${cardId}')">
      <button class="btn-small btn-x btn-x-danger" style="margin:0; padding:6px 10px" onclick="document.getElementById('${subId}').remove()">×</button>
      <div id="err_${subId}" style="display:none; color:#b4443b; font-size:11px; font-weight:bold; width:100%; text-align:right; margin-top:2px;"> TANGGAL SALAH</div>
  </div>`;
  subContainer.insertAdjacentHTML('beforeend', html);
}

function updateSubTaskBoundaries(cardId) {
  let cardEl = document.getElementById(cardId);
  if(!cardEl) return;
  let pStart = cardEl.querySelector('.hl-start').value || globalGanttBoundMin;
  let pEnd = cardEl.querySelector('.hl-end').value || globalGanttBoundMax;
  
  let subContainer = document.getElementById('sub_' + cardId);
  if (!subContainer) return;
  
  let outOfBounds = false;
  subContainer.querySelectorAll('.sub-start, .sub-end').forEach(el => {
      el.min = pStart;
      el.max = pEnd;
      if (el.value) {
          let valDate = new Date(el.value), minDate = new Date(pStart), maxDate = new Date(pEnd);
          if (pStart && valDate < minDate) { el.value = pStart; outOfBounds = true; }
          else if (pEnd && valDate > maxDate) { el.value = pEnd; outOfBounds = true; }
      }
  });
  if(outOfBounds) showToast(" Tanggal Sub-Task dikunci & disesuaikan agar tidak keluar dari batas tanggal Phase/Highlight.");
  
  subContainer.querySelectorAll('div[id^="subtask_"]').forEach(row => {
      let sStart = row.querySelector('.sub-start');
      let sEnd = row.querySelector('.sub-end');
      let errDiv = row.querySelector('div[id^="err_"]');
      if(sStart && sEnd && errDiv) validateRowDates(sStart.id, sEnd.id, errDiv.id);
  });
}

function tryVlookupDesc(el) {
    let orderNo = el.value.trim();
    let descInput = el.nextElementSibling;
    descInput.readOnly = false;
}

function restoreGanttTasks(tasks) {
    let currentHighlightCardId = null;
    tasks.forEach(task => {
        if (task.type === 'Milestone') {
            addGanttRow('milestone');
            let rows = document.querySelectorAll('#ganttMilestoneContainer > div');
            let lastRow = rows[rows.length - 1];
            lastRow.querySelector('.milestone-name').value = task.name;
            let startIn = lastRow.querySelector('.milestone-start'); startIn.value = task.start;
            let endIn = lastRow.querySelector('.milestone-end'); endIn.value = task.end;
            validateRowDates(startIn.id, endIn.id, `err_${lastRow.id}`);
        }
        else if (task.type === 'Phase') {
            addGanttRow('phase');
            let rows = document.querySelectorAll('#ganttPhaseContainer > div');
            let lastRow = rows[rows.length - 1];
            let uniqueId = lastRow.id.split('_')[1]; 
            
            lastRow.querySelector('.phase-name').value = task.name;
            let startIn = lastRow.querySelector('.phase-start'); startIn.value = task.start;
            let endIn = lastRow.querySelector('.phase-end'); endIn.value = task.end;
            
            validateRowDates(startIn.id, endIn.id, `err_${lastRow.id}`);
            syncPhaseToHighlight(uniqueId);
        }
        else if (task.type === 'Highlight') {
            let existingHl = Array.from(document.querySelectorAll('.hl-name')).find(input => input.value === task.name);
            if (existingHl) {
                let card = existingHl.closest('div[id^="hl_card_"]');
                currentHighlightCardId = card.id;
                let hlStart = card.querySelector('.hl-start'); hlStart.value = task.start;
                let hlEnd = card.querySelector('.hl-end'); hlEnd.value = task.end;
                validateRowDates(hlStart.id, hlEnd.id, `err_hl_${card.id}`);
            } else {
                addGanttHighlight();
                let cards = document.querySelectorAll('#ganttHighlightContainer > div[id^="hl_card_"]');
                let lastCard = cards[cards.length - 1];
                currentHighlightCardId = lastCard.id;
                lastCard.querySelector('.hl-name').value = task.name;
                let hlStart = lastCard.querySelector('.hl-start'); hlStart.value = task.start;
                let hlEnd = lastCard.querySelector('.hl-end'); hlEnd.value = task.end;
                validateRowDates(hlStart.id, hlEnd.id, `err_${lastCard.id}`);
            }
        }
        else if (task.type === 'Subtask' && currentHighlightCardId) {
            addGanttSubTask(currentHighlightCardId);
            let subContainer = document.getElementById('sub_' + currentHighlightCardId);
            
            let subs = subContainer.querySelectorAll('div[id^="subtask_"]');
            let lastSub = subs[subs.length - 1];
            
            let orderInput = lastSub.querySelector('.sub-order');
            if (orderInput && task.order) {
                orderInput.value = String(task.order).trim();
            }
            
            lastSub.querySelector('.sub-desc').value = task.name || "";
            let sStart = lastSub.querySelector('.sub-start'); sStart.value = task.start || "";
            let sEnd = lastSub.querySelector('.sub-end'); sEnd.value = task.end || "";
            validateRowDates(sStart.id, sEnd.id, `err_${lastSub.id}`);
        }
    });
}

function closeGanttForm() {
  document.getElementById('ganttFormContainer').style.display = 'none';
  document.getElementById('ganttTableContainer').style.display = 'block';
  ['tabDashboard','tabMaterial','tabTracking','tabDaily', 'tabReporting', 'tabGantt'].forEach(t => {
      let el = document.getElementById(t);
      if(el) el.style.display = ''; 
  });
}

function saveGanttData() {
    if (ganttViewMode) return showToast(" Mode lihat: klik Edit pada daftar untuk mengubah Gantt.");
    let rev = document.getElementById('g_revision')?.value;
    if(!rev) {
        showToast(" Pilih Revision terlebih dahulu!");
        return;
    }

    // BLOCKER KEAMANAN TANGGAL
    let outOfBounds = false;
    document.querySelectorAll('.gantt-date').forEach(el => {
        if (el.value) {
            if (el.value < globalGanttBoundMin || el.value > globalGanttBoundMax) {
                outOfBounds = true;
                el.style.border = "2px solid #b4443b";
            } else {
                el.style.border = "1px solid #ccc";
            }
        }
    });

    if(outOfBounds) {
        return showToast(" GAGAL SAVE: Ada Task/Phase yang jadwalnya keluar dari batas kalender! Sesuaikan tanggal Task atau Reset kalender.");
    }

    let modalConfirm = document.getElementById('ganttConfirmModal');
    if(modalConfirm) {
        // Tampilkan teks revisi yang sesuai di modal (akan ditambahkan di HTML nanti)
        let currentTextEl = document.getElementById('ganttConfirmTextCurrent');
        let newTextEl = document.getElementById('ganttConfirmTextNew');
        if (currentTextEl) currentTextEl.innerText = `${currentLoadedGanttRev} x Revision`;
        if (newTextEl) newTextEl.innerText = `${maxGanttRev + 1} x Revision`;
        
        modalConfirm.style.display = 'flex';
    } else {
        // Fallback jika modal belum diupdate HTML nya
        let isNew = confirm("Klik OK untuk BUAT REVISI BARU. Klik Cancel untuk UPDATE versi saat ini.");
        proceedSaveGantt(isNew);
    }
}

// PARAMETER BARU: isNewRevision
function proceedSaveGantt(isNewRevision) {
    let modalConfirm = document.getElementById('ganttConfirmModal');
    if(modalConfirm) modalConfirm.style.display = 'none';

    setLoading("btnSaveGantt", "ganttSpin", true);
    showToast(" Menyimpan riwayat & memproses PDF Server-Side. Mohon tunggu...");
    
    let payload = {
        isNewRevision: isNewRevision, // FLAG BARU
        currentLoadedGanttRev: currentLoadedGanttRev, // FLAG BARU
        acReg: document.getElementById('g_acReg')?.value || "", 
        acType: document.getElementById('g_acType')?.value || "",
        maintType: document.getElementById('g_maintType')?.value || "", 
        customer: document.getElementById('g_customer')?.value || "",
        revision: document.getElementById('g_revision')?.value || "", 
        wo: document.getElementById('g_wo')?.value || "",
        startDate: document.getElementById('g_start')?.value || "", 
        endDate: document.getElementById('g_end')?.value || "",
        leader: document.getElementById('g_signLeader')?.value || "", 
        owner: document.getElementById('g_signOwner')?.value || "",
        divHead: document.getElementById('g_signDivHead')?.value || "", 
        empId: typeof currentEmpid !== 'undefined' ? currentEmpid : "", 
        userName: typeof currentUser !== 'undefined' ? currentUser : "", 
        tasks: [] 
    };

    // ... (Kode pengumpulan task dari layar tetap sama seperti yang Anda kirim)
    let tempMilestones = [];
    document.querySelectorAll('#ganttMilestoneContainer > div').forEach(row => {
        let name = row.querySelector('.milestone-name')?.value.trim() || "";
        let start = row.querySelector('.milestone-start')?.value || "";
        let end = row.querySelector('.milestone-end')?.value || "";
        if(name && start && end) tempMilestones.push({ type: 'Milestone', order: '', name: name, start: start, end: end });
    });
    tempMilestones.sort((a, b) => new Date(a.start) - new Date(b.start));
    payload.tasks.push(...tempMilestones);

    let tempPhases = [];
    document.querySelectorAll('#ganttPhaseContainer > div').forEach(row => {
        let name = row.querySelector('.phase-name')?.value.trim() || "";
        let start = row.querySelector('.phase-start')?.value || "";
        let end = row.querySelector('.phase-end')?.value || "";
        if(name && start && end) tempPhases.push({ type: 'Phase', order: '', name: name, start: start, end: end });
    });
    tempPhases.sort((a, b) => new Date(a.start) - new Date(b.start));
    payload.tasks.push(...tempPhases);

    let tempHighlights = [];
    document.querySelectorAll('#ganttHighlightContainer > div[id^="hl_card_"]').forEach(card => {
        let hlName = card.querySelector('.hl-name')?.value.trim() || "";
        let hlStart = card.querySelector('.hl-start')?.value || "";
        let hlEnd = card.querySelector('.hl-end')?.value || "";
        
        if(hlName && hlStart && hlEnd) {
            let hlObj = { type: 'Highlight', order: '', name: hlName, start: hlStart, end: hlEnd, subtasks: [] };
            let subContainerId = 'sub_' + card.id;
            
            document.querySelectorAll('#' + subContainerId + ' > div').forEach(sub => {
                let order = sub.querySelector('.sub-order')?.value.trim() || "";
                let desc = sub.querySelector('.sub-desc')?.value.trim() || "";
                let sStart = sub.querySelector('.sub-start')?.value || "";
                let sEnd = sub.querySelector('.sub-end')?.value || "";
                
                if(desc && sStart && sEnd) {
                    hlObj.subtasks.push({ type: 'Subtask', order: order, name: desc, start: sStart, end: sEnd });
                }
            });
            hlObj.subtasks.sort((a, b) => new Date(a.start) - new Date(b.start));
            tempHighlights.push(hlObj);
        }
    });
    
    tempHighlights.sort((a, b) => new Date(a.start) - new Date(b.start));
    tempHighlights.forEach(hl => {
        payload.tasks.push({ type: hl.type, order: hl.order, name: hl.name, start: hl.start, end: hl.end });
        payload.tasks.push(...hl.subtasks);
    });

    google.script.run.withSuccessHandler(res => {
        setLoading("btnSaveGantt", "ganttSpin", false);
        if(res.status) {
            const blob = b64ToBlob(res.b64, "application/pdf");
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            
            a.style.display = "none"; a.href = url; a.download = res.filename;
            document.body.appendChild(a); 
            a.click(); window.URL.revokeObjectURL(url);
            
            showToast(" Sukses! Data tersimpan & PDF terunduh.");
            closeAlertModal(); 
            
            let mainHeader = document.querySelector('#mainWorkspacePage > .header-bar');
            if(mainHeader) mainHeader.style.display = 'block';
            let mainNav = document.querySelector('#mainWorkspacePage > .top-nav');
            if(mainNav) mainNav.style.display = '';
            
            document.getElementById('ganttFormContainer').style.display = 'none';
            document.getElementById('ganttTableContainer').style.display = 'block';

            // Refresh halaman agar data terbaru termuat
            if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('gantt');
            else switchTab('gantt');
        } else {
            showToast(" Gagal memproses PDF: " + res.msg);
        }
    }).generateGanttPdf(payload);
}

let masterOrderData = []; 

function handleHighlightAutofill(element, type) {
  const container = element.parentElement;
  if (!container) return;

  const orderInput = container.querySelector('.order-input');
  const descInput = container.querySelector('.desc-input');
  if(!orderInput || !descInput) return;

  let matchedData = null;
  let val = type === 'order' ? orderInput.value.trim() : descInput.value.trim();
  if (!val) return;

  let listJc = currentJobOrders.jc || [];
  let listMdr = currentJobOrders.mdr || [];

  if (type === 'order') {
      matchedData = listJc.find(o => o.order === val) || listMdr.find(o => o.order === val);
      if (matchedData) descInput.value = matchedData.desc || "";
  } else if (type === 'desc') {
      matchedData = listJc.find(o => o.desc === val) || listMdr.find(o => o.desc === val);
      if (matchedData) orderInput.value = matchedData.order || "";
  }
  
  // TAMBAHAN: Paksa update Auto Summary setelah Autofill selesai
  runCalculations(); 
}

function populateDatalists(data) {
  masterOrderData = data;
  const orderList = document.getElementById('order-list');
  const descList = document.getElementById('desc-list');
  if(!orderList || !descList) return;
  
  let uniqueOrders = new Set();
  let uniqueDescs = new Set();
  
  let orderHTML = '';
  let descHTML = '';
  data.forEach(item => {
    if(item.order && !uniqueOrders.has(item.order)) {
        uniqueOrders.add(item.order);
        orderHTML += `<option value="${esc(item.order)}"></option>`;
    }
    if(item.desc && !uniqueDescs.has(item.desc)) {
        uniqueDescs.add(item.desc);
        descHTML += `<option value="${esc(item.desc)}"></option>`;
    }
  });
  orderList.innerHTML = orderHTML;
  descList.innerHTML = descHTML;
}

let orderMasterLoaded = false;
function loadOrderMaster() {
  if (orderMasterLoaded) return;
  orderMasterLoaded = true;
  google.script.run.withSuccessHandler(populateDatalists).withFailureHandler(() => { orderMasterLoaded = false; }).getOrderMasterData();
}

function toggleFullScreen() {
  let tvView = document.getElementById("viewTvDashboard");
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    if (tvView.requestFullscreen) {
      tvView.requestFullscreen().catch(err => console.log(err));
    } else if (tvView.webkitRequestFullscreen) { 
      tvView.webkitRequestFullscreen();
    }
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  }
}

let tvScrollInterval = null;
let isTvScrolling = false;

function toggleTvScroll() {
  let btn = document.getElementById("btnTvScroll");
  
  if (isTvScrolling) {
    clearInterval(tvScrollInterval);
    isTvScrolling = false;
    btn.innerHTML = " Start Auto-Scroll";
    btn.style.background = "#15803d"; 
  } else {
    isTvScrolling = true;
    btn.innerHTML = " Stop Auto-Scroll";
    btn.style.background = "#b4443b"; 
    
    tvScrollInterval = setInterval(() => {
      let isFull = document.fullscreenElement || document.webkitFullscreenElement;
      let scrollBox = isFull ? document.getElementById("viewTvDashboard") : document.getElementById("mainWorkspacePage");
      let maxScroll = scrollBox.scrollHeight - scrollBox.clientHeight;
  
      if (scrollBox.scrollTop >= maxScroll - 10) {
        scrollBox.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        scrollBox.scrollBy({ top: scrollBox.clientHeight * 0.6, left: 0, behavior: 'smooth' });
      }
    }, 8000); 
  }
}

setInterval(function() {
  if (document.hidden || !currentEmpid || authLossHandled) return; // tab tersembunyi atau belum login: tidak perlu menarik data
  let tvActive = document.getElementById("viewTvDashboard").style.display !== "none";
  let mainActive = document.getElementById("viewDashboard").style.display !== "none";
  let singleTvActive = document.getElementById("tvDashboardPage").style.display !== "none"; // Deteksi halaman detail

  // Refresh untuk Dashboard Utama & Grid TV
  if (tvActive || mainActive) {
    console.log("Sistem: Melakukan Live Update Data Pesawat & Material...");
    refreshLiveDashboardData(); 
  }
  
  // Refresh KHUSUS untuk halaman Detail Project yang sedang diklik
  if (singleTvActive && activeTvAcReg && activeTvRev) {
    console.log(`Sistem: Live Update Detail Project ${activeTvAcReg} (${activeTvRev})...`);
    google.script.run
        .withSuccessHandler(res => {
            if(res.status) populateTVDashboard(res.data);
        })
        .getProjectTVData(activeTvAcReg, activeTvRev);
  }
}, 15 * 60 * 1000);

let liveRefreshBusy = false, lastLiveSig = "";
function refreshLiveDashboardData() {
  if (liveRefreshBusy) return;
  liveRefreshBusy = true;
  google.script.run.withFailureHandler(() => { liveRefreshBusy = false; }).withSuccessHandler(res => {
    liveRefreshBusy = false;
    if(res.status) {
      // Data sama dengan penarikan sebelumnya: tidak perlu menggambar ulang tabel.
      const sig = JSON.stringify(res.dashboardData) + "|" + JSON.stringify(res.matData || null);
      if (sig === lastLiveSig) return;
      lastLiveSig = sig;
      if (res.dashboardData && res.dashboardData.length === 0 && globalData.length > 0) {
          console.warn("Auto-refresh diabaikan: Server mereturn 0 baris (sedang Mass Sync). Mempertahankan data lama di layar.");
          return; 
      }
 
      if(isSuperAdmin || isEditAll) { 
          globalData = res.dashboardData; 
        } else { 
          globalData = res.dashboardData.filter(row => row.fullRow[2] === currentHangar); 
        }
        
        // Update cache memori agar fungsi renderMaterialTable ikut terupdate otomatis
        if(res.matData) {
            cachedMaterialData = res.matData;
        }
        
        if (currentSortCol !== -1) {
        globalData.sort((a, b) => {
          let valA = a.fullRow[currentSortCol] || "";
          let valB = b.fullRow[currentSortCol] || "";
          let strA = valA.toString().replace(/%/g, '').replace(/,/g, '');
          let strB = valB.toString().replace(/%/g, '').replace(/,/g, '');
          
          if (strA !== "" && strB !== "" && !isNaN(strA) && !isNaN(strB)) {
            return currentSortAsc ? parseFloat(strA) - parseFloat(strB) : parseFloat(strB) - parseFloat(strA);
          } else {
            valA = valA.toString().toLowerCase();
            valB = valB.toString().toLowerCase(); 
            if (valA < valB) return currentSortAsc ? -1 : 1; 
            if (valA > valB) return currentSortAsc ? 1 : -1; 
            return 0; 
          }
        });
      }

      renderDashboardTable();
      renderMaterialTable(); 
      renderTrackingTable();
      if (typeof renderDailyDashboardTable === 'function') {
          renderDailyDashboardTable();
      }

      let tvView = document.getElementById("viewTvDashboard");
      if (tvView && tvView.style.display !== "none") {
        renderTvDashboard(true, res.matData);
      }
    }
  }).getTvDashboardLive();
}

let inactivityTimeLimit = 6 * 60 * 60 * 1000;
let inactivityTimer;

function resetInactivityTimer() {
  let isAtLogin = document.getElementById("loginPage").style.display !== "none";
  if (isAtLogin) return;
  clearTimeout(inactivityTimer);
  inactivityTimer = setTimeout(triggerAutoLogout, inactivityTimeLimit);
}

function triggerAutoLogout() {
  let isTvMode = document.getElementById("viewTvDashboard").style.display !== "none";
  let isSingleTvMode = document.getElementById("tvDashboardPage").style.display !== "none"; 
  
  // Cegah auto-logout jika sedang membuka dashboard grid atau dashboard detail
  if (isTvMode || isSingleTvMode) {
    resetInactivityTimer();
    return;
  }
  
  logout();
  showToast(" Sesi Anda telah berakhir otomatis karena tidak ada aktivitas. Silakan login kembali.");
}

window.onload = function() {
  document.addEventListener('mousemove', resetInactivityTimer);
  document.addEventListener('keypress', resetInactivityTimer);
  document.addEventListener('click', resetInactivityTimer);
  document.addEventListener('scroll', resetInactivityTimer);
  document.addEventListener('touchstart', resetInactivityTimer);
};

function findDataIndex(rev, acReg) {
  return globalData.findIndex(r => r.fullRow[10] == rev && r.fullRow[3] == acReg);
}

function showInputFormByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) showInputForm(i); else showToast(" Data bergeser. Silakan refresh halaman."); }
function confirmDeleteByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) confirmDelete(i); else showToast(" Data tidak ditemukan."); }
function viewTrackingChartByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) viewTrackingChart(i); }
function viewTrackingDataByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) viewTrackingData(i); }
function openTrackingModalByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) openTrackingModal(i); }
function viewChartByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) viewChart(i); }
function viewMaterialDataByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) viewMaterialData(i); }
function openMrmModalByAc(rev, acReg) { let i = findDataIndex(rev, acReg); if(i !== -1) openMrmModal(i); }
function openDailyMenuFormByAc(rev, acReg, mode) { let i = findDataIndex(rev, acReg); if(i !== -1) openDailyMenuForm(i, mode); }
function openGanttFormByAc(rev, acReg, mode) { let i = findDataIndex(rev, acReg); if(i !== -1) openGanttForm(i, mode); }

function escapeHTML(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function updateShiftDropdown(selectedDay) {
    let shiftEl = document.getElementById("dm_shift");
    if (!shiftEl) return;

    let currentShiftVal = shiftEl.value;
    let shiftOpts = "";

    if (isDmEditMode) {
        shiftOpts = `<option value="Morning">Morning</option>
                     <option value="Noon">Noon</option>
                     <option value="Night">Night</option>`;
    } else {
        let availableShifts = currentDmHistory
            .filter(h => parseInt(h.day) === selectedDay)
            .map(h => h.shift);
            
        availableShifts = [...new Set(availableShifts)];

        if(availableShifts.length === 0) {
            shiftOpts = `<option value="">-- Tidak Ada Data --</option>`;
        } else {
            availableShifts.forEach(s => {
                shiftOpts += `<option value="${s}">${s}</option>`;
            });
        }
    }
    
    shiftEl.innerHTML = shiftOpts;
    
    let optExists = Array.from(shiftEl.options).some(opt => opt.value === currentShiftVal);
    if (optExists && currentShiftVal !== "") {
        shiftEl.value = currentShiftVal;
    } else {
        shiftEl.selectedIndex = 0;
    }
}

function updateManagerDropdown(selectedDay, selectedShift) {
    let managerEl = document.getElementById("dm_manager");
    if (!managerEl) return;

    let currentManagerVal = managerEl.value;
    let managerOpts = "";

    if (isDmEditMode) {
        managerOpts += `<option value="">-- Pilih Manager --</option>`;
        MASTER_MANAGERS.forEach(m => {
            managerOpts += `<option value="${m}">${m}</option>`;
        });
    } else {
        let availableManagers = currentDmHistory
            .filter(h => parseInt(h.day) === selectedDay && h.shift === selectedShift)
            .map(h => h.manager)
            .filter(m => m);

        availableManagers = [...new Set(availableManagers)];

        if (availableManagers.length === 0) {
            managerOpts = `<option value="">-- Tidak Ada Data --</option>`;
        } else {
            availableManagers.forEach(m => {
                managerOpts += `<option value="${m}">${m}</option>`;
            });
        }
    }

    managerEl.innerHTML = managerOpts;

    let optExists = Array.from(managerEl.options).some(opt => opt.value === currentManagerVal);
    if (optExists && currentManagerVal !== "") {
        managerEl.value = currentManagerVal;
    } else {
        managerEl.selectedIndex = 0;
    }
}

document.addEventListener("DOMContentLoaded", function() {
  let style = document.createElement('style');
  style.innerHTML = `
    #topProgressContainer {
      position: fixed; top: 0; left: 0; width: 100%; height: 8px; background-color: transparent; z-index: 999999; overflow: hidden; display: none;
    }
    #topProgressBar {
      position: absolute; top: 0; left: -100%; width: 50%; height: 100%; 
      background: linear-gradient(90deg, transparent 0%, #FFFFFF 40%, #1d5fa8 100%);
      box-shadow: 0 0 15px rgba(59, 117, 180, 0.9), 0 0 8px rgba(255, 255, 255, 0.8);
      border-radius: 0 4px 4px 0; 
      animation: indeterminateLoop 1.5s infinite ease-in-out;
    }
    @keyframes indeterminateLoop {
      0% { left: -100%; width: 50%; }
      100% { left: 100%; width: 150%; } 
    }
  `;
  document.head.appendChild(style);

  let container = document.createElement("div");
  container.id = "topProgressContainer";
  container.innerHTML = '<div id="topProgressBar"></div>';
  document.body.appendChild(container);
});

function startTopLoading() { document.getElementById("topProgressContainer").style.display = "block"; }
function stopTopLoading() { document.getElementById("topProgressContainer").style.display = "none"; }

function manualRefreshDashboard(isAuto = false, tabToRefresh = null) {
    let btn = document.getElementById("btnRefreshDashboard");
    if (btn && !isAuto) {
        btn.disabled = true;
        btn.innerHTML = " Menarik Data...";
    }

    if (typeof startTopLoading === 'function') startTopLoading();
    google.script.run
    .withSuccessHandler(res => {
        if (typeof stopTopLoading === 'function') stopTopLoading();
        if (btn && !isAuto) {
            btn.disabled = false;
            btn.innerHTML = " Refresh";
        }

        if(res.status) {
            materialConfigMap = res.materialConfig;
            trackingConfigMap = res.trackingConfig;
            trackingStats = res.trackingStats;
            currentUndefinedCount = res.undefinedCount || 0;
            dailyMenuStatsMap = res.dailyMenuLatest || {}; 
            globalDefinedStatuses = res.definedStatuses || []; 
            ganttHistoryMap = res.ganttHistoryMap || {}; 
            
            if(document.getElementById('lastSyncLabel')) {
                document.getElementById('lastSyncLabel').innerText = res.syncLabel;
            }
            
            if(isSuperAdmin || isEditAll) { 
              globalData = res.dashboardData; 
            } else { 
              globalData = res.dashboardData.filter(row => row.fullRow[2] === currentHangar);
            }

            if (typeof currentSortCol !== 'undefined' && currentSortCol !== -1) {
                globalData.sort((a, b) => {
                    let valA = a.fullRow[currentSortCol] || "";
                    let valB = b.fullRow[currentSortCol] || "";
                    
                    let strA = valA.toString().replace(/%/g, '').replace(/,/g, '');
                    let strB = valB.toString().replace(/%/g, '').replace(/,/g, '');
                    
                    if (strA !== "" && strB !== "" && !isNaN(strA) && !isNaN(strB)) {
                        return currentSortAsc ? parseFloat(strA) - parseFloat(strB) : parseFloat(strB) - parseFloat(strA);
                    } else {
                        valA = valA.toString().toLowerCase();
                        valB = valB.toString().toLowerCase(); 
                        if (valA < valB) return currentSortAsc ? -1 : 1; 
                        if (valA > valB) return currentSortAsc ? 1 : -1; 
                        return 0; 
                    }
                });
            }
            
            if (typeof renderDashboardTable === 'function') renderDashboardTable();
            if (typeof renderMaterialTable === 'function') renderMaterialTable(); 
            if (typeof renderTrackingTable === 'function') renderTrackingTable();
            if (typeof renderDailyDashboardTable === 'function') renderDailyDashboardTable();
            if (typeof renderGanttTable === 'function') renderGanttTable();

            let tvView = document.getElementById("viewTvDashboard");
            if (tvView && tvView.style.display !== "none" && typeof renderTvDashboard === 'function') {
                renderTvDashboard(true);
            }
            
            if (tabToRefresh) {
                switchTab(tabToRefresh);
            }

            if (!isAuto) {
                showToast(" Data Dashboard berhasil diperbarui!");
                setTimeout(closeAlertModal, 1500); 
            }
            
        } else {
            if (!isAuto) showToast(" Gagal menyegarkan data: " + res.msg);
        }
    })
    .withFailureHandler(err => {
        if (typeof stopTopLoading === 'function') stopTopLoading();
        if (btn && !isAuto) {
            btn.disabled = false;
            btn.innerHTML = " Refresh";
        }
        if (!isAuto) showToast(" Koneksi terputus saat menyegarkan data.");
    })
    .getAllInitialData();
}

function filterDashboardCards() {
  const input = document.getElementById("globalSearchInput");
  if (!input) return;
  const filter = input.value.toUpperCase(); 

  const container = document.getElementById("dashboardContainer");
  if (!container) return;

  const cards = container.querySelectorAll(".ac-card");

  cards.forEach(card => {
    const cardText = card.innerText || card.textContent;
    if (cardText.toUpperCase().indexOf(filter) > -1) {
      card.style.display = ""; 
    } else {
      card.style.display = "none"; 
    }
  });
}

let repSearchTimer = null;

function filterReportingTable() {
  const input = document.getElementById("repGlobalSearch");
  if (!input) return;
  
  // Bersihkan antrean eksekusi lama jika ada
  clearTimeout(repSearchTimer);
  
  // Tunda eksekusi selama 300ms untuk meringankan kerja memori
  repSearchTimer = setTimeout(() => {
      repState.globalSearchKeyword = (input.value || "").toUpperCase().trim();
      repState.currentPage = 1;
      repApplyFilters();
  }, 300);
}

function refreshDataLatarBelakang(tabToRefresh = null) {
    if (typeof manualRefreshDashboard === 'function') {
        manualRefreshDashboard(true, tabToRefresh);
    }
}

// ==========================================
// 12. TV DASHBOARD INTEGRATION (V17 - Inter Font)
// ==========================================

// Tambahkan 2 variabel ini tepat di atas fungsi openTVDashboard
let activeTvAcReg = "";
let activeTvRev = "";

function openTVDashboard(acReg, rev) {
    activeTvAcReg = acReg; // Simpan data pesawat yang sedang dibuka
    activeTvRev = rev;     // Simpan data revisi yang sedang dibuka
    
    startTopLoading();
    // 1. Sembunyikan Dashboard utama, tampilkan TV
    document.getElementById("mainWorkspacePage").style.display = "none";
    document.getElementById("tvDashboardPage").style.display = "block";

    // 2. Tarik data detail dari server
    google.script.run
        .withSuccessHandler(res => {
            stopTopLoading();
            if(res.status) {
                populateTVDashboard(res.data);
            } else {
                showToast("Gagal mengambil data TV: " + res.msg);
                closeTVDashboard();
            }
        })
        .withFailureHandler(err => {
            stopTopLoading();
            showToast(" Koneksi terputus saat memuat TV Dashboard.");
            closeTVDashboard();
        })
        .getProjectTVData(acReg, rev);
}

function closeTVDashboard() {
    document.getElementById("tvDashboardPage").style.display = "none";
    document.getElementById("mainWorkspacePage").style.display = "block";
    if (tvCarouselInterval) clearTimeout(tvCarouselInterval);
    if(tvCharts.phase) tvCharts.phase.destroy();
    if(tvCharts.mat) tvCharts.mat.destroy();
}

window.tvCharts = {};
window.tvCarouselInterval = null;
window.tvRawStatusColorMap = {};

// TAMBAHAN BARU: Variabel kebal auto-refresh
window.tvCarouselIsRunning = false; 
window.tvCurrentSlide = 0; // 0 = Highlight, 1 = Material
window.tvHlSubSlide = 0;   // Index kartu highlight

// FUNGSI PAKSA FORMAT DD MMM YYYY

// Fungsi utilitas untuk WhatsApp formatting
function formatWhatsAppText(text) {
    if (!text) return "";
    let html = text.replace(/\n/g, "<br>");
    html = html.replace(/\*([^\*]+)\*/g, "<strong>$1</strong>");
    html = html.replace(/_([^_]+)_/g, "<em>$1</em>");
    html = html.replace(/~([^~]+)~/g, "<del>$1</del>");
    html = html.replace(/```([^`]+)```/g, "<code>$1</code>");
    return html;
}

function populateTVDashboard(d) {
    document.getElementById("tv-ac-reg-title").innerText = `${d.acReg} ${d.maintType}`;
    document.getElementById("tv-project-info").innerText = `Rev. ${d.rev} - ${d.cust} | LM: ${d.owner}`;
    
    document.getElementById("tv-date-range").innerText = `${formatForcedDate(d.startDate)} - ${formatForcedDate(d.planRts)}`;
    
    document.getElementById("tv-total-day").innerText = `Total Day: ${d.totalDays}`;
    document.getElementById("tv-current-day").innerText = `Day: ${d.currentDay}`;
    
    const targetRtsEl = document.getElementById("tv-target-rts");
    if(d.remainDays <= 7) {
        targetRtsEl.style.display = "inline-block";
        targetRtsEl.innerText = `(TARGET RTS: ${d.remainDays} Hari Lagi)`;
    } else {
        targetRtsEl.style.display = "none";
    }

    const formatPct = (val) => {
        let num = parseFloat(String(val).replace(/%/g, ''));
        return isNaN(num) ? "0.00%" : num.toFixed(2) + "%";
    };

    const overallEl = document.getElementById("tv-overall-pct");
    overallEl.innerText = formatPct(d.pctTask);
    overallEl.style.fontSize = "45px"; 

    document.getElementById("tv-jc-pct").innerText = formatPct(d.pctJc);
    document.getElementById("tv-mdr-pct").innerText = formatPct(d.pctMdr);
    
    document.getElementById("tv-jc-bar").style.width = formatPct(d.pctJc);
    document.getElementById("tv-mdr-bar").style.width = formatPct(d.pctMdr);
    
    document.getElementById("tv-jc-val").innerText = `Closed: ${d.jcClose} | Active: ${d.totalJc - d.jcClose}`;
    document.getElementById("tv-mdr-val").innerText = `Closed: ${d.mdrClose} | Active: ${d.totalMdr - d.mdrClose}`;

    // MENCIPTAKAN CARD HIGHLIGHT SECARA DINAMIS
    const hlContainer = document.getElementById("tvHlContainer");
    if (hlContainer && d.highlightCards) {
        hlContainer.innerHTML = d.highlightCards.map((card, idx) => {
            let formattedText = formatWhatsAppText(card.text);
            return `<div class="tv-hl-card" id="hl-card-${idx}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: ${idx === 0 ? 1 : 0}; z-index: ${idx === 0 ? 1 : 0}; transition: opacity 0.6s ease-in-out; padding: 12px 15px; box-sizing: border-box; display: flex; flex-direction: column; background: #FFFFFF;">
                <div style="font-size: 11px; font-weight: 900; color: #3B82F6; margin-bottom: 6px; letter-spacing: 0.5px; border-bottom: 2px solid #E2E8F0; padding-bottom: 4px;"> ${card.category.toUpperCase()}</div>
                <div class="auto-scroll-y" style="font-size: 13px; color: #334155; line-height: 1.6; font-weight: 500; text-align: justify; overflow-y: auto; flex: 1; padding-right: 5px;">${formattedText}</div>
            </div>`;
        }).join("");
        window.tvHighlightCount = d.highlightCards.length;
    }

    window.tvRawStatusColorMap = {}; 

    renderTVTable("tv-table-jc-interval", d.jcInterval, false, ["INTERVAL","OPEN","PROG","PEND","CLSD","TOTAL","%"]);
    renderTVTable("tv-table-jc-area", d.jcArea, false, ["AREA","OPEN","PROG","PEND","CLSD","TOTAL","%"]);
    renderTVTable("tv-table-jc-status", d.jcStatus, true, ["STATUS","TASK","% OF OPEN"]);
    
    renderTVTable("tv-table-mdr-summary", d.mdrSummary, false, ["TYPE","OPEN","PROG","PEND","CLSD","TOTAL","%"]);
    renderTVTable("tv-table-mdr-area", d.mdrArea, false, ["AREA","OPEN","PROG","PEND","CLSD","TOTAL","%"]);
    renderTVTable("tv-table-mdr-status", d.mdrStatus, true, ["STATUS","TASK","% OF OPEN"]);

    setTimeout(() => { renderTVCharts(d); }, 200);
}


function renderTVCharts(d) {
    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    Chart.defaults.color = '#64748B';

    if(window.tvCharts.phase) window.tvCharts.phase.destroy();
    if(window.tvCharts.mat) window.tvCharts.mat.destroy();

    // --- FUNGSI CUSTOM TOOLTIP AGAR SAMA DENGAN TABEL ---
    const customChartTooltip = (context) => {
        let tooltipEl = document.getElementById('tv-custom-tooltip');
        const tooltipModel = context.tooltip;

        if (tooltipModel.opacity === 0) {
            tooltipEl.style.opacity = 0;
            return;
        }

        if (tooltipModel.body) {
            const bodyLines = tooltipModel.body.map(b => b.lines);
            tooltipEl.innerHTML = bodyLines.join('<br>');
        }

        const position = context.chart.canvas.getBoundingClientRect();
        
        // Posisikan tooltip, dorong sedikit ke atas dan ke kanan kursor
        let x = position.left + window.pageXOffset + tooltipModel.caretX + 15;
        let y = position.top + window.pageYOffset + tooltipModel.caretY - 35; // Minus 35px agar aman dari bawah

        // Cegah terpotong layar
        if (x + tooltipEl.offsetWidth > window.innerWidth) x = window.innerWidth - tooltipEl.offsetWidth - 15;
        if (y + tooltipEl.offsetHeight > window.innerHeight) y = window.innerHeight - tooltipEl.offsetHeight - 15;
        if (y < 0) y = 15;

        tooltipEl.style.opacity = 1;
        tooltipEl.style.left = x + 'px';
        tooltipEl.style.top = y + 'px';
    };

    // --- CHART PHASE ---
    const phaseCanvas = document.getElementById('tvPhaseChart');
    if (phaseCanvas && d.phaseChartData) {
        let phaseLabels = d.phaseChartData.map(item => item.label);
        let phaseData = d.phaseChartData.map(item => item.pct);
        // Palette 10 warna yang selaras dan estetis untuk 10 kategori phase baru
        let phaseColors = Array(10).fill('#2f6fa8');

        window.tvCharts.phase = new Chart(phaseCanvas, {
            type: 'bar',
            data: {
                labels: phaseLabels,
                datasets: [{ data: phaseData, backgroundColor: phaseColors, borderWidth: 0, borderRadius: 4 }]
            },
            options: {
                maintainAspectRatio: false,
                plugins: { 
                    legend: { display: false }, 
                    tooltip: { 
                        enabled: false, // Matikan bawaan
                        external: customChartTooltip, // Gunakan custom
                        callbacks: {
                            title: () => null, // Hilangkan judul
                            label: function(context) {
                                let rawData = d.phaseChartData[context.dataIndex];
                                return `TOTAL CLOSED: ${rawData.count}`; // Munculkan Data Mentah
                            }
                        }
                    } 
                },
                scales: {
                    y: { display: false, max: 125 },
                    x: { grid: { display: false }, ticks: { color: '#64748B', font: { weight: 'bold', size: 10, family: "'Inter', sans-serif" } } }
                },
                layout: { padding: { top: 20, bottom: 0 } },
                animation: { duration: 1000 }
            },
            /* KODE BARU: */
            plugins: [{
                afterDraw: (chart) => {
                    const ctx = chart.ctx;
                    // Cek apakah dark mode sedang nyala
                    const isDark = document.getElementById("tvDashboardPage").classList.contains("dark-mode-aktif");
                    
                    chart.getDatasetMeta(0).data.forEach((bar, i) => {
                        const val = chart.data.datasets[0].data[i].toFixed(2) + '%';
                        // Jika dark mode, teks jadi putih terang (#F8FAFC). Jika tidak, biru gelap (#1E293B)
                        ctx.fillStyle = isDark ? '#F8FAFC' : '#1E293B'; 
                        ctx.font = 'bold 11px "Inter", sans-serif'; 
                        ctx.textAlign = 'center';
                        ctx.fillText(val, bar.x, bar.y - 8);
                    });
                }
            }]
        });
    }

    // --- CHART MATERIAL ---
    if (d.matData && d.matData.length > 0) {
        document.getElementById('tvMatChartWrapper').style.display = "block";
        document.getElementById('tvMatLegend').style.display = "grid";
        document.getElementById('tvMatEmptyMsg').style.display = "none";
        document.getElementById("tv-mat-pct").innerText = parseFloat(d.matReadyPct).toFixed(2) + "%";
        
        window.tvCharts.mat = new Chart(document.getElementById('tvMatStackChart'), {
            type: 'bar',
            // Menyimpan raw value (dt.val) ke dalam dataset agar bisa dibaca tooltip
            data: { labels: ['Material'], datasets: d.matData.map(dt => ({ data: [dt.pct], backgroundColor: dt.color, barThickness: 20, rawVal: dt.val })) },
            options: { 
                indexAxis: 'y', 
                maintainAspectRatio: false, 
                plugins: { 
                    legend: { display: false },
                    tooltip: {
                        enabled: false,
                        external: customChartTooltip,
                        callbacks: {
                            title: () => null,
                            label: function(context) {
                                let labelName = d.matData[context.datasetIndex].label;
                                let rawCount = context.dataset.rawVal;
                                return `JUMLAH ITEM (${labelName}): ${rawCount}`; // Munculkan Data Mentah
                            }
                        }
                    }
                }, 
                scales: { x: { stacked: true, display: false, max: 100 }, y: { stacked: true, display: false } } 
            }
        });

        document.getElementById('tvMatLegend').innerHTML = [...d.matData].sort((a,b) => b.pct - a.pct).map(item => `
            <div class="legend-item" style="padding: 4px;">
                <span class="legend-color-box" style="background:${item.color}; width:8px; height:8px;"></span>
                <span style="font-size: 9px; font-weight:700; font-family: 'Inter', sans-serif;">${item.label} ${item.pct.toFixed(2)}%</span>
            </div>
        `).join("");
    } else {
        document.getElementById('tvMatEmptyMsg').style.display = "block";
        document.getElementById('tvMatChartWrapper').style.display = "none";
        document.getElementById('tvMatLegend').style.display = "none";
}

    // FORMAT CURRENCY USD STANDAR OPERASIONAL AVIO-FINANCE
    const formatUSD = (num) => {
        return "$ " + (parseFloat(num) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    
    if (document.getElementById("tv-cost-total")) {
        document.getElementById("tv-cost-total").innerText = formatUSD(d.costAvoidTotal);
        document.getElementById("tv-cost-jc").innerText = formatUSD(d.costAvoidJc);
        document.getElementById("tv-cost-mdr").innerText = formatUSD(d.costAvoidMdr);
    }

    startTVSmartCarousel();
}

// --- FUNGSI LOGIKA HOVER TOOLTIP ---
function showTvTooltip(e, text) {
    if (!text) return;
    let tt = document.getElementById('tv-custom-tooltip');
    if (tt) {
        tt.innerHTML = text; // Menggunakan innerHTML karena \n sudah diubah jadi <br>
        tt.style.opacity = 1;
        moveTvTooltip(e);
    }
}

function hideTvTooltip() {
    let tt = document.getElementById('tv-custom-tooltip');
    if (tt) tt.style.opacity = 0;
}

function moveTvTooltip(e) {
    let tt = document.getElementById('tv-custom-tooltip');
    if (tt && tt.style.opacity == 1) {
        let x = e.clientX + 15;
        let y = e.clientY + 15;
        
        if (x + tt.offsetWidth > window.innerWidth) x = e.clientX - tt.offsetWidth - 15;
        if (y + tt.offsetHeight > window.innerHeight) y = e.clientY - tt.offsetHeight - 15;
        
        tt.style.left = x + 'px';
        tt.style.top = y + 'px';
    }
}

// --- FUNGSI RENDER TABEL (BUG FIX ENTER/NEWLINE) ---
function renderTVTable(tableId, dataArray, isRawStatusTable = false, headers) {
    const tableEl = document.getElementById(tableId);
    if (!tableEl || !dataArray) return;
    
    let colgroup = "<colgroup>";
    if (headers.length === 7) colgroup += `<col style="width:28%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:12%"><col style="width:20%">`;
    else colgroup += `<col style="width:50%"><col style="width:25%"><col style="width:25%">`;
    colgroup += "</colgroup>";

    const RAW_COLORS = ['#DBEAFE', '#FEF3C7', '#D1FAE5', '#FCE7F3', '#E0E7FF', '#FFEDD5', '#CFFAFE', '#F3E8FF', '#DCFCE7', '#FFE4E6'];
    
    let tbody = "<tbody>";
    dataArray.forEach(row => {
        let trClass = row.isTotal ? 'class="row-total"' : '';
        let trStyle = "";

        if (isRawStatusTable && !row.isTotal && row.cells.length > 0) {
            let statName = String(row.cells[0].val).toUpperCase();
            if(!window.tvRawStatusColorMap[statName]) {
                window.tvRawStatusColorMap[statName] = RAW_COLORS[Object.keys(window.tvRawStatusColorMap).length % RAW_COLORS.length];
            }
            trStyle = `style="background-color: ${window.tvRawStatusColorMap[statName]}; color: #1E293B; font-weight: 700; font-size: 10px;"`;
        }

        tbody += `<tr ${trClass} ${trStyle}>`;
        row.cells.forEach(cell => {
            // BUG FIX: Mengganti enter (\n) menjadi <br> sebelum dimasukkan ke onmouseenter
            let tooltipData = cell.tooltip ? cell.tooltip.replace(/\n/g, '<br>').replace(/'/g, "\\'").replace(/"/g, '&quot;') : "";
            let hoverEvents = tooltipData ? `onmouseenter="showTvTooltip(event, '${tooltipData}')" onmouseleave="hideTvTooltip()" onmousemove="moveTvTooltip(event)" style="cursor:help; font-size: 10px;"` : `style="font-size: 10px;"`;

            if (typeof cell === 'object' && cell.isDatabar) {
                let val = parseFloat(String(cell.val).replace(/%/g, '')) || 0;
                let bgStr = "rgba(239,68,68,0.25)"; let txtStr = "#DC2626";
                if (val >= 80) { bgStr = "rgba(16,185,129,0.25)"; txtStr = "#059669"; } 
                else if (val >= 50) { bgStr = "rgba(245,158,11,0.25)"; txtStr = "#D97706"; } 
                
                tbody += `<td class="databar" style="--pct: ${val}%; --bar-bg: ${bgStr}; --bar-txt: ${txtStr};" ${hoverEvents}>${val.toFixed(2)}%</td>`;
            } else {
                let tdClass = cell.isLeft ? 'class="td-left"' : '';
                tbody += `<td ${tdClass} ${hoverEvents}>${String(cell.val).replace(/%%/g, '%')}</td>`;
            }
        });
        tbody += `</tr>`;
    });

    tableEl.innerHTML = colgroup + "<thead><tr>" + headers.map(h => `<th>${esc(h)}</th>`).join('') + "</tr></thead>" + tbody + "</tbody>";
}


window.tvAutoScrollState = window.tvAutoScrollState || [];

function initTvAutoScroll() {
    // 1. Hentikan animasi sebelumnya agar tidak memory leak (penyebab lemot)
    if (window.tvAutoScrollState.length > 0) {
        window.tvAutoScrollState.forEach(state => cancelAnimationFrame(state.reqId));
        window.tvAutoScrollState = [];
    }

    // 2. Cari semua elemen yang menggunakan class auto-scroll-y
    let scrollers = document.querySelectorAll('#tvDashboardPage .auto-scroll-y');
    
    scrollers.forEach((el) => {
        // Hanya jalankan scroll jika kontennya lebih panjang dari layarnya
        if (el.scrollHeight > el.clientHeight) {
            let state = {
                reqId: null,
                speed: 0.4,      // Kecepatan pixel per frame (sangat halus)
                dir: 1,          // 1 = Turun, -1 = Naik
                isPaused: true   // Dimulai dengan posisi pause
            };
            
            window.tvAutoScrollState.push(state);
            
            // Jeda 3 detik sebelum mulai jalan
            setTimeout(() => { state.isPaused = false; }, 3000);

            function step() {
                // Berhenti animasi jika sedang tidak di layar TV Dashboard
                if (document.getElementById("tvDashboardPage").style.display !== "none" && !state.isPaused) {
                    el.scrollTop += (state.speed * state.dir);
                    
                    // Jika mentok bawah
                    if (state.dir === 1 && Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight) {
                        state.isPaused = true;
                        setTimeout(() => { state.dir = -1; state.isPaused = false; }, 3000);
                    } 
                    // Jika mentok atas
                    else if (state.dir === -1 && el.scrollTop <= 0) {
                        state.isPaused = true;
                        setTimeout(() => { state.dir = 1; state.isPaused = false; }, 3000);
                    }
                }
                
                // Panggil frame berikutnya
                state.reqId = requestAnimationFrame(step);
            }
            
            // Mulai loop animasi
            state.reqId = requestAnimationFrame(step);
        }
    });
}

// --- FUNGSI TIMER CAROUSEL & SUB-CAROUSEL (KEBAL AUTO-REFRESH) ---
// --- FUNGSI TIMER CAROUSEL & SUB-CAROUSEL ---
function startTVSmartCarousel() {
    const track = document.getElementById('tvMainCarousel');

    // 1. TERAPKAN POSISI TERAKHIR SETELAH AUTO-REFRESH
    if (track) {
        track.style.transition = 'none'; 
        track.style.transform = window.tvCurrentSlide === 1 ? `translateX(-50%)` : `translateX(0%)`;
        setTimeout(() => { if (track) track.style.transition = 'transform 0.5s ease-in-out'; }, 50);
    }

    // 2. KEMBALIKAN KARTU HIGHLIGHT YANG SEDANG AKTIF
    if (window.tvCurrentSlide === 0) {
        for (let i = 0; i < window.tvHighlightCount; i++) {
            let c = document.getElementById(`hl-card-${i}`);
            if (c) {
                c.style.opacity = (i === window.tvHlSubSlide) ? 1 : 0;
                c.style.zIndex = (i === window.tvHlSubSlide) ? 1 : 0;
            }
        }
    }

    // Panggil Engine Auto-Scroll
    setTimeout(initTvAutoScroll, 1000);

    // 3. JIKA TIMER SUDAH BERJALAN, JANGAN DI-RESET
    if (window.tvCarouselIsRunning) return;
    window.tvCarouselIsRunning = true;

    function switchSlide() {
        if (document.getElementById("tvDashboardPage").style.display === "none") {
            window.tvCarouselIsRunning = false;
            return;
        }

        if (window.tvCurrentSlide === 0) {
            // -- FASE HIGHLIGHT (Tiap Kartu Tayang 15 Detik) --
            // Durasinya dinamis disesuaikan jumlah Highlight yang ada. Minimal 15 Detik
            let hlDuration = Math.max(window.tvHighlightCount * 15000, 15000); 

            if (window.tvHlSubInterval) clearInterval(window.tvHlSubInterval);
            if (window.tvHighlightCount > 1) {
                window.tvHlSubInterval = setInterval(() => {
                    let oldCard = document.getElementById(`hl-card-${window.tvHlSubSlide}`);
                    if (oldCard) { oldCard.style.opacity = 0; oldCard.style.zIndex = 0; }

                    window.tvHlSubSlide = (window.tvHlSubSlide + 1) % window.tvHighlightCount;

                    let newCard = document.getElementById(`hl-card-${window.tvHlSubSlide}`);
                    if (newCard) { newCard.style.opacity = 1; newCard.style.zIndex = 1; }
                }, 15000); // Ganti card kategori tiap 15 detik
            }

            window.tvCarouselInterval = setTimeout(() => {
                if (window.tvHlSubInterval) clearInterval(window.tvHlSubInterval);
                window.tvCurrentSlide = 1; // Pindah memory ke Material
                const trk = document.getElementById('tvMainCarousel');
                if (trk) trk.style.transform = `translateX(-50%)`;
                switchSlide();
            }, hlDuration);

        } else {
            // -- FASE MATERIAL (TAYANG 15 DETIK) --
            window.tvCarouselInterval = setTimeout(() => {
                window.tvCurrentSlide = 0; // Pindah memory ke Highlight
                window.tvHlSubSlide = 0;   // Reset urutan kartu
     
                const trk = document.getElementById('tvMainCarousel');
                if (trk) trk.style.transform = `translateX(0%)`;

                for (let i = 0; i < window.tvHighlightCount; i++) {
                    let c = document.getElementById(`hl-card-${i}`);
                    if (c) {
                        c.style.opacity = (i === 0) ? 1 : 0;
                        c.style.zIndex = (i === 0) ? 1 : 0;
                    }
                }
                switchSlide();
            }, 15000); // Swipe kembali dalam 15 Detik Mutlak
        }
    }
    
    switchSlide();
}

/* KODE BARU: */
function toggleDarkMode() {
    const tvPage = document.getElementById("tvDashboardPage");
    if (tvPage) {
        tvPage.classList.toggle("dark-mode-aktif");
        const isDark = tvPage.classList.contains("dark-mode-aktif");
        localStorage.setItem("tb_dark_mode", isDark);
        
        // Refresh chart secara instan agar teks persentase berubah warna
        if (window.tvCharts && window.tvCharts.phase) {
            window.tvCharts.phase.update();
        }
        if (window.tvCharts && window.tvCharts.mat) {
            window.tvCharts.mat.update();
        }
    }
}

/// ==========================================================
// CLIENT-SIDE LOGIC: CRUD & UPLOAD MISSING PRICES INTERNAL
// ==========================================================
let currentMissingPricesData = []; // Buffer memori untuk export Excel

function checkMissingPricesUI() {
    setLoading("btnCheckMissing", "missingSpin", true);
    google.script.run.withSuccessHandler(res => {
        setLoading("btnCheckMissing", "missingSpin", false);
        if (res.status) {
            if (res.data.length === 0) {
                currentMissingPricesData = [];
                showToast(" Database Bersih: Seluruh material 'No Action' sudah memiliki harga terdaftar.");
            } else {
                currentMissingPricesData = res.data;
                renderMissingPricesTable(res.data);
            }
        } else {
            showToast(" Error: " + res.msg);
        }
    }).checkMissingPrices();
}

function downloadMissingPricesExcel() {
    if (!currentMissingPricesData || currentMissingPricesData.length === 0) {
        return showToast(" Tidak ada data material tanpa harga untuk di-download.");
    }
    
    let ws_data = [["Part Number", "Material Description", "Price (USD) - Isi Disini"]];
    currentMissingPricesData.forEach(item => { ws_data.push([item.pn, item.desc, ""]); });
    
    let ws = XLSX.utils.aoa_to_sheet(ws_data);
    let wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Missing Prices");
    XLSX.writeFile(wb, "Missing_Prices_MRM.xlsx");
    
    showToast(` File Excel berisi ${currentMissingPricesData.length} item otomatis diunduh!`);
}

function renderMissingPricesTable(data) {
    let tbody = document.getElementById("missingPricesTableBody");
    tbody.innerHTML = "";
    document.getElementById("missingExcelFile").value = ""; 
    
    data.forEach(item => {
        tbody.innerHTML += `
            <tr class="missing-price-row">
                <td style="padding:8px; border-bottom:1px solid #eee;"><strong class="m-pn">${escapeHTML(item.pn)}</strong></td>
                <td style="padding:8px; border-bottom:1px solid #eee; color:#666; font-size:11px;"><span class="m-desc">${escapeHTML(item.desc)}</span></td>
                <td style="padding:8px; border-bottom:1px solid #eee; text-align:center;">
                    <input type="number" class="m-price-input" placeholder="0.00" min="0" style="padding:4px; font-size:12px; width:100%; text-align:right; box-sizing:border-box; margin:0;">
                </td>
            </tr>
        `;
    });
    document.getElementById("missingPricesModal").style.display = "flex";
}

function saveMissingPricesInline() {
    let rows = document.querySelectorAll(".missing-price-row");
    let pricePayload = [];
    
    rows.forEach(row => {
        let pn = row.querySelector(".m-pn").innerText.trim();
        let desc = row.querySelector(".m-desc").innerText.trim();
        let price = parseFloat(row.querySelector(".m-price-input").value) || 0;
        
        if (price > 0) {
            pricePayload.push([pn, desc, price]);
        }
    });
    
    if (pricePayload.length === 0) return showToast(" Tidak ada nominal harga baru yang diinput.");
    executePriceSuntik(pricePayload);
}

function processMissingExcel(input) {
    if (!input.files || input.files.length === 0) return;
    showToast(" Membaca data perbaikan Excel dari dalam Web App...");
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const workbook = XLSX.read(new Uint8Array(e.target.result), {type: 'array'});
            const worksheet = workbook.Sheets[workbook.SheetNames[0]];
            const json = XLSX.utils.sheet_to_json(worksheet, {header: 1});
            
            let pricePayload = [];
            for(let i = 1; i < json.length; i++) {
                let pn = String(json[i][0] || "").trim();
                let desc = json[i][1] || "";
                let price = parseFloat(json[i][2]) || 0;
                
                if (pn !== "" && price > 0) {
                    pricePayload.push([pn, desc, price]);
                }
            }
            
            if (pricePayload.length === 0) return showToast(" File Excel kosong atau nominal harga belum terisi.");
            executePriceSuntik(pricePayload);
        } catch(err) {
            showToast(" Gagal membaca format Excel: " + err.message);
        }
    };
    reader.readAsArrayBuffer(input.files[0]);
}

function executePriceSuntik(payload) {
    setLoading("btnSaveMissingPrices", "saveMissingSpin", true);
    google.script.run.withSuccessHandler(res => {
        setLoading("btnSaveMissingPrices", "saveMissingSpin", false);
        showToast(res.msg);
        if (res.status) {
            document.getElementById("missingPricesModal").style.display = "none";
            // Sync Ulang Otomatis 
            if (typeof refreshDataLatarBelakang === 'function') refreshDataLatarBelakang('material');
        }
    }).saveNewPricesBackend(payload);
}

// Cek status dark mode saat halaman pertama kali dimuat
document.addEventListener("DOMContentLoaded", function() {
    if (localStorage.getItem("tb_dark_mode") === "true") {
        // Beri sedikit jeda agar elemen HTML sempat dimuat
        setTimeout(() => {
            const tvPage = document.getElementById("tvDashboardPage");
            if (tvPage) {
                tvPage.classList.add("dark-mode-aktif");
            }
        }, 500);
    }
});

/* ---------- Filter dashboard & penarikan saat tab kembali aktif ---------- */
document.addEventListener('DOMContentLoaded', function () {
  const seg = document.getElementById('dashHangarSeg');
  if (seg) seg.addEventListener('click', e => {
    const b = e.target.closest('button[data-h]');
    if (!b) return;
    dashView.hangar = b.dataset.h;
    seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    renderDashboardTable();
  });
  const si = document.getElementById('dashSearch');
  if (si) { let t = null; si.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { dashView.q = si.value; renderDashboardTable(); }, 150); }); }
});
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && currentEmpid && !authLossHandled) refreshLiveDashboardData();
});


// Mode lihat untuk Gantt yang sudah pernah dibuat
function applyGanttMode() {
  const box = document.getElementById('ganttFormContainer');
  if (!box) return;
  box.classList.toggle('gantt-ro', !!ganttViewMode);
  box.querySelectorAll('input, select, textarea').forEach(el => {
    if (el.id === 'g_revision_dropdown') return;
    el.disabled = !!ganttViewMode;
  });
  const ttl = document.getElementById('ganttFormTitle');
  if (ttl) ttl.textContent = ganttViewMode ? 'VIEW GANTT CHART' : 'UPDATE GANTT CHART';
  let bn = document.getElementById('ganttViewBanner');
  if (ganttViewMode) {
    if (!bn) {
      bn = document.createElement('div'); bn.id = 'ganttViewBanner'; bn.className = 'gantt-view-banner';
      bn.textContent = 'Mode lihat: data tidak dapat diubah. Untuk mengubah, kembali ke daftar lalu klik Edit.';
      box.insertBefore(bn, box.firstChild);
    }
    bn.style.display = 'block';
  } else if (bn) { bn.style.display = 'none'; }
}


// ==========================================
// TV DASHBOARD v9: kartu profesional, warna operator
// ==========================================
const TV_OP_PALETTE = ["#3f8f8b", "#7a6aa8", "#a8743a", "#8a4f6f", "#4f7a5a", "#5a6f8a", "#9a6b2f", "#6b7f3f"];
const TV_GARUDA = "#1f3a5f";

function tvPrefix(acReg) {
  const s = String(acReg || "").trim().toUpperCase();
  const i = s.indexOf("-");
  return i > 0 ? s.substring(0, i) : (s || "-");
}
function tvPct(v) { const n = parseFloat(String(v).replace("%", "")); return isNaN(n) ? 0 : Math.max(0, Math.min(100, n)); }
function tvFmtUsd(n) { return "$ " + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

function renderTvDashboard(isSilent = false, preloadedMatData = null) {
  applyLiveRemainingDays();
  const container = document.getElementById("tvCardContainer");
  if (!container) return;
  container.classList.add("tv2-grid");

  if (globalData.length === 0) {
    container.innerHTML = "<div class='tv2-empty'>Tidak ada data pesawat yang sedang dikerjakan.</div>";
    return;
  }
  if (!isSilent) container.innerHTML = "<div class='tv2-empty'>Memuat live dashboard dan data material...</div>";

  const buildUI = (matData) => {
    const isGa = r => String(r[4] || "").toUpperCase().includes("GARUDA INDONESIA");

    // warna operator non-Garuda mengikuti prefix registrasi (urut abjad agar stabil)
    const prefixes = [];
    globalData.forEach(row => { const r = row.fullRow; if (!isGa(r)) { const p = tvPrefix(r[3]); if (prefixes.indexOf(p) < 0) prefixes.push(p); } });
    prefixes.sort();
    const opColor = (r) => isGa(r) ? TV_GARUDA : TV_OP_PALETTE[prefixes.indexOf(tvPrefix(r[3])) % TV_OP_PALETTE.length];

    let h1 = 0, h3 = 0, ga = 0, nonGa = 0;
    const rts7 = [], overdue = [], prefCount = {};
    globalData.forEach(row => {
      const r = row.fullRow, hg = String(r[2] || "").toUpperCase(), rd = parseInt(r[15]);
      if (hg.includes("HANGAR 1")) h1++;
      if (hg.includes("HANGAR 3")) h3++;
      if (isGa(r)) ga++; else { nonGa++; const p = tvPrefix(r[3]); prefCount[p] = (prefCount[p] || 0) + 1; }
      if (!isNaN(rd)) {
        if (rd < 0) overdue.push(`${esc(r[3] || "-")} <b>${Math.abs(rd)}d</b>`);
        else if (rd <= 7) rts7.push(`${esc(r[3] || "-")} <b>${rd}d</b>`);
      }
    });

    let html = `
    <div class="tv2-summary">
      <div class="tv2-sumrow">
        <span class="tv2-chip"><i>Hangar 1</i><b>${h1}</b></span>
        <span class="tv2-chip"><i>Hangar 3</i><b>${h3}</b></span>
        <span class="tv2-sep"></span>
        <span class="tv2-chip"><i class="tv2-dot" style="background:${TV_GARUDA}"></i><i>Garuda</i><b>${ga}</b></span>
        ${prefixes.map(p => `<span class="tv2-chip"><i class="tv2-dot" style="background:${TV_OP_PALETTE[prefixes.indexOf(p) % TV_OP_PALETTE.length]}"></i><i>${esc(p)}-</i><b>${prefCount[p]}</b></span>`).join("")}
      </div>
      <div class="tv2-sumrow">
        <span class="tv2-alert tv2-alert-bad"><i>Overdue</i>${overdue.length ? overdue.map(x => `<em>${x}</em>`).join("") : "<em>tidak ada</em>"}</span>
        <span class="tv2-alert tv2-alert-warn"><i>RTS 7 hari</i>${rts7.length ? rts7.map(x => `<em>${x}</em>`).join("") : "<em>tidak ada</em>"}</span>
      </div>
    </div>`;

    globalData.forEach(row => {
      const r = row.fullRow;
      const hangar = r[2] || "-", acReg = r[3] || "-", cust = r[4] || "-", loc = r[6] || "-";
      const acType = r[7] || "-", maintType = r[9] || "-", rev = r[10] || "-";
      const start = r[12] || "", planRts = r[13] || "", revRts = r[14] || "";
      const totalJc = r[16] || 0, jcClose = r[18] || 0, pctJc = r[19] || "0%";
      const totalMdr = r[20] || 0, mdrClose = r[22] || 0, pctMdr = r[23] || "0%";
      const totalTask = r[24] || 0, taskClose = r[25] || 0, pctTask = r[26] || "0%";
      const startStr = start ? formatDateDDMMMYYYY(start) : "-";
      const rtsTarget = revRts ? revRts : planRts;
      const rtsStr = rtsTarget ? formatDateDDMMMYYYY(rtsTarget) : "-";

      const rd = parseInt(r[15]);
      let dayCls = "ok", dayLabel = "Sisa waktu", dayVal = isNaN(rd) ? "-" : rd + " hari";
      if (!isNaN(rd)) {
        if (rd < 0) { dayCls = "bad"; dayLabel = "Terlambat"; dayVal = Math.abs(rd) + " hari"; }
        else if (rd <= 3) dayCls = "bad";
        else if (rd <= 7) dayCls = "warn";
      }

      const color = opColor(r);
      const key = rev + " (" + acReg + ")";
      const acMat = matData[key];
      let matHtml = "", finHtml = "";
      if (acMat) {
        let totalMat = 0, ready = 0, other = 0, tip = "";
        for (const s in acMat) if (s !== "_FIN") totalMat += acMat[s].count;
        for (const s in acMat) {
          if (s === "_FIN") continue;
          const c = acMat[s].count, pc = totalMat > 0 ? parseFloat((c / totalMat * 100).toFixed(1)) : 0;
          tip += `<div style='margin-bottom:3px;'>&bull; ${esc(esc(s))}: <strong style='color:#9bbbd9;'>${c}</strong> Pcs (${pc}%)</div>`;
          const su = s.toUpperCase();
          if (su.includes("FULFILLED") || su.includes("READY")) ready += c; else other += c;
        }
        const rp = totalMat > 0 ? parseFloat((ready / totalMat * 100).toFixed(1)) : 0;
        const op = totalMat > 0 ? parseFloat((other / totalMat * 100).toFixed(1)) : 0;
        matHtml = `
        <div class="tv2-block">
          <div class="tv2-lbl"><span>Material</span><span>Ready ${ready}/${totalMat} <b>(${rp}%)</b></span></div>
          <div class="tv2-track tv2-track-mat" data-tooltip="${tip}">
            ${ready > 0 ? `<div style="width:${rp}%; background:#3f8f5f"></div>` : ""}${other > 0 ? `<div style="width:${op}%; background:#c9a1a0"></div>` : ""}
          </div>
        </div>`;
        const fin = acMat["_FIN"] || { total: 0, jc: 0, mdr: 0 };
        finHtml = `
        <div class="tv2-fin">
          <span>Cost avoidance (pending no action)</span>
          <b>${tvFmtUsd(fin.total)}</b>
          <small>JC ${tvFmtUsd(fin.jc)} &middot; MDR ${tvFmtUsd(fin.mdr)}</small>
        </div>`;
      } else {
        matHtml = `
        <div class="tv2-block">
          <div class="tv2-lbl"><span>Material</span><span class="tv2-muted">Tidak ada data</span></div>
          <div class="tv2-track"></div>
        </div>`;
      }

      html += `
      <div class="tv2-card" style="--op:${color}" onclick="openTVDashboard('${jsq(acReg)}', '${jsq(rev)}')">
        <div class="tv2-head">
          <div class="tv2-reg"><b>${esc(acReg)}</b><span>${esc(rev)}</span></div>
          <span class="tv2-cust" title="${esc(cust)}">${esc(cust)}</span>
        </div>
        <div class="tv2-body">
          <div class="tv2-meta">
            <div><i>Lokasi</i><b>${esc(hangar)}</b><small>${esc(loc)}</small></div>
            <div><i>Pekerjaan</i><b>${esc(maintType)}</b><small>${esc(acType)}</small></div>
          </div>
          <div class="tv2-time">
            <div class="tv2-dates"><span><i>Mulai</i><b>${esc(startStr)}</b></span><span class="tv2-arrow">&rarr;</span><span><i>Target RTS</i><b>${esc(rtsStr)}</b></span></div>
            <div class="tv2-days tv2-${dayCls}"><i>${dayLabel}</i><b>${esc(dayVal)}</b></div>
          </div>
          <div class="tv2-block">
            <div class="tv2-lbl"><span>Overall task ${esc(taskClose)}/${esc(totalTask)}</span><b>${esc(pctTask)}</b></div>
            <div class="tv2-track tv2-track-lg"><div style="width:${tvPct(pctTask)}%; background:var(--op)"></div></div>
          </div>
          <div class="tv2-two">
            <div class="tv2-block">
              <div class="tv2-lbl"><span>JC ${esc(jcClose)}/${esc(totalJc)}</span><b>${esc(pctJc)}</b></div>
              <div class="tv2-track"><div style="width:${tvPct(pctJc)}%; background:#2f6fa8"></div></div>
            </div>
            <div class="tv2-block">
              <div class="tv2-lbl"><span>MDR ${esc(mdrClose)}/${esc(totalMdr)}</span><b>${esc(pctMdr)}</b></div>
              <div class="tv2-track"><div style="width:${tvPct(pctMdr)}%; background:#c58b2a"></div></div>
            </div>
          </div>
          ${matHtml}
          ${finHtml}
        </div>
      </div>`;
    });
    container.innerHTML = html;
  };

  if (preloadedMatData !== null) buildUI(preloadedMatData);
  else {
    google.script.run.withSuccessHandler(res => {
      buildUI((res && res.status && res.data) ? res.data : {});
    }).getMaterialChartData();
  }
}

// ==========================================================================
// FORMAT TANGGAL SERAGAM: dd-MMM-yyyy (dengan jam bila ada: dd-MMM-yyyy HH:mm:ss)
// Menormalkan ISO (2026-11-11T10:33:08), dd/MM/yyyy HH:mm:ss, dd MMM yyyy, dan objek Date.
// Data di Google Sheet tidak diubah; hanya tampilan, export, dan PDF.
// ==========================================================================
const DMY_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DMY_MON_IDX = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, agu: 7, agt: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11 };
const DMY_P = function (n) { return String(n).padStart(2, "0"); };

// kembalikan {y, m(0-11), d, hh, mi, ss, hasTime} atau null
function parseDMY(v) {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    const hasT = v.getHours() + v.getMinutes() + v.getSeconds() > 0;
    return { y: v.getFullYear(), m: v.getMonth(), d: v.getDate(), hh: v.getHours(), mi: v.getMinutes(), ss: v.getSeconds(), hasTime: hasT, sec: true };
  }
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m;
  // ISO: 2026-11-11, 2026-11-11T10:33:08, 2026-11-11 10:33, dengan zona (Z / +07:00)
  if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(s))) {
    if (m[7]) { // ada zona: ubah ke waktu lokal peramban
      const dt = new Date(s);
      if (!isNaN(dt.getTime())) return parseDMY(dt);
    }
    const hh = +(m[4] || 0), mi = +(m[5] || 0), ss = +(m[6] || 0);
    return { y: +m[1], m: +m[2] - 1, d: +m[3], hh: hh, mi: mi, ss: ss, hasTime: m[4] !== undefined && (hh + mi + ss > 0), sec: m[6] !== undefined };
  }
  // dd/MM/yyyy atau dd-MM-yyyy (+ jam)
  if ((m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s))) {
    const hh = +(m[4] || 0), mi = +(m[5] || 0), ss = +(m[6] || 0);
    let d = +m[1], mo = +m[2];
    if (mo > 12 && d <= 12) { d = +m[2]; mo = +m[1]; } // data lama Xpream: MM/dd/yyyy
    if (mo < 1 || mo > 12) return null;
    return { y: +m[3], m: mo - 1, d: d, hh: hh, mi: mi, ss: ss, hasTime: m[4] !== undefined && (hh + mi + ss > 0), sec: m[6] !== undefined };
  }
  // dd MMM yyyy atau dd-MMM-yyyy (+ jam, boleh diawali koma)
  if ((m = /^(\d{1,2})[ -]([A-Za-z]{3,9})[ ,-]*(\d{4})(?:[ T,]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?$/.exec(s))) {
    const mon = DMY_MON_IDX[m[2].toLowerCase().substring(0, 3)];
    if (mon === undefined) return null;
    const hh = +(m[4] || 0), mi = +(m[5] || 0), ss = +(m[6] || 0);
    return { y: +m[3], m: mon, d: +m[1], hh: hh, mi: mi, ss: ss, hasTime: m[4] !== undefined && (hh + mi + ss > 0), sec: m[6] !== undefined };
  }
  return null;
}

function fmtDMY(v, fallback) {
  const p = parseDMY(v);
  if (!p || p.m < 0 || p.m > 11 || p.d < 1 || p.d > 31) return fallback !== undefined ? fallback : v;
  let out = DMY_P(p.d) + "-" + DMY_MON[p.m] + "-" + p.y;
  if (p.hasTime) out += " " + DMY_P(p.hh) + ":" + DMY_P(p.mi) + (p.sec ? ":" + DMY_P(p.ss) : "");
  return out;
}
// untuk sel export: hanya mengubah nilai yang seluruhnya berupa tanggal
function fmtDMYCell(c) { return typeof c === "string" || c instanceof Date ? fmtDMY(c) : c; }
function dmyNowStamp() { // untuk nama berkas: 19-Dec-2026 12.30.05
  const n = new Date();
  return DMY_P(n.getDate()) + "-" + DMY_MON[n.getMonth()] + "-" + n.getFullYear() + " " + DMY_P(n.getHours()) + "." + DMY_P(n.getMinutes()) + "." + DMY_P(n.getSeconds());
}

// ---- pengganti fungsi format lama (nama dipertahankan agar semua pemanggil ikut seragam)
function formatDateDDMMMYYYY(dStr) {
  if (!dStr) return "-";
  const r = fmtDMY(dStr, null);
  if (r !== null) return r;
  const d = new Date(dStr);
  return isNaN(d.getTime()) ? "-" : fmtDMY(d);
}
function formatSummaryDate(ds) {
  if (!ds) return "-";
  const r = fmtDMY(ds, null);
  if (r !== null) return r;
  const d = new Date(ds);
  return isNaN(d.getTime()) ? ds : fmtDMY(d);
}
function formatForcedDate(dateStr) {
  if (!dateStr || dateStr === "-") return "-";
  const r = fmtDMY(dateStr, null);
  if (r !== null) return r;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? dateStr : fmtDMY(d);
}
// Logika warna Last Update:
// - Xpream: Hijau selama <= 24 jam (1 hari). Lewat 1 hari -> Merah.
// - Google Sheet: Hijau jika tanggal update sama dengan hari ini (terkena mass-update hari ini). Beda hari -> Merah.
function isOlderThan6Hours(dateStr, platform) {
  if (!dateStr || dateStr === "Not Updated Yet") return true;
  const p = parseDMY(String(dateStr));
  if (!p) return true;
  const t = new Date(p.y, p.m, p.d, p.hh, p.mi, p.ss);
  const now = new Date();
  const plat = String(platform || "").trim().toUpperCase();

  if (plat === "GOOGLE SHEET") {
    const isSameDay = t.getFullYear() === now.getFullYear() &&
                      t.getMonth() === now.getMonth() &&
                      t.getDate() === now.getDate();
    return !isSameDay;
  }
  // Default (Xpream / lainnya): batas 24 jam (1 hari)
  return (now - t) / 3600000 > 24;
}

// ---- sapuan DOM: setiap teks tanggal yang tampil diseragamkan
const DMY_TEXT_RE = /\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?(?!\d)|\b\d{1,2}\/\d{1,2}\/\d{4}(?: \d{1,2}:\d{2}(?::\d{2})?)?(?!\d)|\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Mei|Jun|Jul|Aug|Agu|Sep|Oct|Okt|Nov|Dec|Des)[a-z]* \d{4}(?: \d{1,2}:\d{2}(?::\d{2})?)?(?!\d)/g;
const DMY_SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, NOSCRIPT: 1, CANVAS: 1 };

function dmyFixString(s) {
  if (!s || s.length < 8) return s;
  return s.replace(DMY_TEXT_RE, function (m) { return fmtDMY(m); });
}
function dmySweep(root) {
  if (!root) return;
  if (root.nodeType === 3) {
    const t = root.nodeValue, n = dmyFixString(t);
    if (n !== t) root.nodeValue = n;
    return;
  }
  if (root.nodeType !== 1 || DMY_SKIP[root.tagName] || (root.closest && root.closest(".no-dmy"))) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: function (n) {
      if (n.nodeType === 1) return DMY_SKIP[n.tagName] || n.classList.contains("no-dmy") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const hits = [];
  let node;
  while ((node = w.nextNode())) { if (node.nodeValue.length >= 8) hits.push(node); }
  hits.forEach(function (t) { const o = t.nodeValue, n = dmyFixString(o); if (n !== o) t.nodeValue = n; });
  // atribut yang tampil sebagai teks
  const els = root.querySelectorAll ? root.querySelectorAll("[title],[data-tooltip],input[readonly],input[disabled]") : [];
  els.forEach(function (e) {
    ["title", "data-tooltip"].forEach(function (a) { const v = e.getAttribute(a); if (v) { const n = dmyFixString(v); if (n !== v) e.setAttribute(a, n); } });
    if (e.tagName === "INPUT" && (e.type === "text" || e.type === "") && e.value) { const n = fmtDMY(e.value); if (n !== e.value) e.value = n; }
  });
}
let dmyQueued = false, dmyPending = [];
function dmySchedule(n) {
  dmyPending.push(n);
  if (dmyQueued) return;
  dmyQueued = true;
  (window.requestAnimationFrame || setTimeout)(function () {
    dmyQueued = false;
    const list = dmyPending; dmyPending = [];
    list.forEach(function (x) { try { if (x.isConnected !== false) dmySweep(x); } catch (e) {} });
  });
}
(function dmyInit() {
  const start = function () {
    dmySweep(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === "childList") m.addedNodes.forEach(function (n) { dmySchedule(n); });
        else if (m.type === "characterData") dmySchedule(m.target);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();

// ---- label sumbu/tooltip chart ikut seragam
if (typeof Chart !== "undefined" && Chart.register) {
  Chart.register({
    id: "dmyLabels",
    beforeUpdate: function (chart) {
      const L = chart.data && chart.data.labels;
      if (Array.isArray(L)) for (let i = 0; i < L.length; i++) { if (typeof L[i] === "string") { const f = dmyFixString(L[i]); if (f !== L[i]) L[i] = f; } }
    }
  });
}

// ==========================================================================
// DETAIL TRACKING DAN DETAIL MATERIAL (tampilan v6.1)
// Satu mesin tabel dipakai tiga kali: JOBCARD, MDR, dan Material.
// ==========================================================================
const DM_CFG = {
  TrkJc:  { head: "headTrkJc", body: "bodyTrkJc", pag: "trkJcPagination", info: "trkJcPageInfo", prev: "btnPrevTrkJc", next: "btnNextTrkJc", search: "trkSearchJc", sum: "trkSumJc", shown: "trkShownJc", statusHeader: "Define Tracking Status", statusFallback: 14, colorHeader: "Raw Status", kind: "track" },
  TrkMdr: { head: "headTrkMdr", body: "bodyTrkMdr", pag: "trkMdrPagination", info: "trkMdrPageInfo", prev: "btnPrevTrkMdr", next: "btnNextTrkMdr", search: "trkSearchMdr", sum: "trkSumMdr", shown: "trkShownMdr", statusHeader: "Define Tracking Status", statusFallback: 12, colorHeader: "Raw Status", kind: "track" },
  Mrm:    { head: "headMrmDetail", body: "bodyMrmDetail", pag: "mrmPagination", info: "mrmPageInfo", prev: "btnPrevMrm", next: "btnNextMrm", search: "mrmSearch", sum: "mrmSum", shown: "mrmShown", statusHeader: "Define Material Status", statusFallback: -1, colorHeader: "Define Material Status", kind: "mat" }
};
const DM_WRAP_RE = /desc|text|remark|detail|keterangan|note|item|material/i;
const DM_NUM_RE = /(^|\s)(mh|qty|quantity|price|cost|hour|jam|total|plan|actual|amount|avoid)(\s|$)/i;

function dmState(typeId) {
  if (typeId === "Mrm") return currentMrmDetailData;
  return currentShowTrackingData[typeId];
}
function dmSetState(typeId, st) {
  if (typeId === "Mrm") currentMrmDetailData = st; else currentShowTrackingData[typeId] = st;
}
function dmTrackKind(v) {
  const u = String(v == null ? "" : v).trim().toUpperCase();
  if (u === "CLOSED" || u === "CLOSE") return "closed";
  if (u === "PROGRESS" || u === "PROG") return "prog";
  if (u === "PENDING" || u === "PEND") return "pend";
  return "open";
}
function dmMatKind(v) {
  const u = String(v == null ? "" : v).trim().toUpperCase();
  if (!u || u.indexOf("UNDEFINED") > -1 || u.indexOf("NO ACTION") > -1) return "open";
  if (u.indexOf("READY") > -1 || u.indexOf("FULFILLED") > -1) return "closed";
  if (u.indexOf("PEND") > -1 || u.indexOf("WAIT") > -1 || u.indexOf("DELAY") > -1 || u.indexOf("LATE") > -1) return "pend";
  return "prog";
}
function dmKindOf(typeId, v) { return DM_CFG[typeId].kind === "mat" ? dmMatKind(v) : dmTrackKind(v); }

function dmLoading(typeId, cols) {
  const c = DM_CFG[typeId];
  document.getElementById(c.head).innerHTML = "";
  document.getElementById(c.body).innerHTML = `<tr class="dm-empty-row"><td colspan="${cols || 8}"><div class="dm-state"><span class="spinner"></span><div>Memuat data...</div></div></td></tr>`;
  document.getElementById(c.pag).style.display = "none";
  const sum = document.getElementById(c.sum); if (sum) sum.innerHTML = "";
  const shown = document.getElementById(c.shown); if (shown) shown.textContent = "";
  const s = document.getElementById(c.search); if (s) s.value = "";
}

function dmLoad(typeId, data, colorMap) {
  const c = DM_CFG[typeId];
  if (!data || data.length <= 1) {
    document.getElementById(c.head).innerHTML = "";
    document.getElementById(c.body).innerHTML = `<tr class="dm-empty-row"><td colspan="8"><div class="dm-state"><div class="dm-state-title">Belum ada data</div><div>Data belum diunggah untuk proyek ini.</div></div></td></tr>`;
    document.getElementById(c.pag).style.display = "none";
    const sum = document.getElementById(c.sum); if (sum) sum.innerHTML = "";
    dmSetBadge(typeId, 0);
    return;
  }
  const headers = data.shift();
  let statusIdx = headers.findIndex(h => h === c.statusHeader);
  if (statusIdx === -1) statusIdx = c.statusFallback;
  const colorIdx = headers.findIndex(h => h === c.colorHeader);
  const lk = dmLockOrder(typeId, headers);
  const st = { order: lk.order, locks: lk.locks, headers, rows: data, filtered: data, colorMap: colorMap || {}, sortCol: -1, sortAsc: true, currentPage: 1, rowsPerPage: 100, statusIdx, colorIdx, colFilters: headers.map(() => ""), query: "" };
  dmSetState(typeId, st);
  dmSetBadge(typeId, data.length);
  dmHead(typeId);
  dmApply(typeId);
  dmSummary(typeId);
}
function dmSetBadge(typeId, n) {
  const id = typeId === "TrkJc" ? "trkCntJc" : typeId === "TrkMdr" ? "trkCntMdr" : null;
  const el = id && document.getElementById(id);
  if (el) el.textContent = n;
}

// kolom terkunci di kiri: Seq, Seq GA, Order (Tracking) dan Order (Material)
const DM_LOCKS = {
  TrkJc: [{ re: /^seq$/i, w: 92 }, { re: /^seq\s*ga$/i, w: 104 }, { re: /^order(\s*no\.?)?$/i, w: 128 }],
  TrkMdr: [{ re: /^seq$/i, w: 92 }, { re: /^seq\s*ga$/i, w: 104 }, { re: /^order(\s*no\.?)?$/i, w: 128 }],
  Mrm: [{ re: /^order(\s*no\.?)?$/i, w: 128 }]
};
function dmLockOrder(typeId, headers) {
  const locks = {}; const first = []; let left = 0;
  (DM_LOCKS[typeId] || []).forEach(spec => {
    const i = headers.findIndex((h, k) => first.indexOf(k) < 0 && spec.re.test(String(h == null ? "" : h).trim()));
    if (i > -1) { first.push(i); locks[i] = { left: left, w: spec.w }; left += spec.w; }
  });
  const rest = []; headers.forEach((_, i) => { if (first.indexOf(i) < 0) rest.push(i); });
  const order = first.concat(rest);
  if (first.length) locks[first[first.length - 1]].last = true;
  return { order: order, locks: locks };
}
function dmLockAttr(st, idx) {
  const L = st.locks && st.locks[idx];
  if (!L) return { cls: "", style: "" };
  return { cls: " dm-lock" + (L.last ? " dm-lock-last" : ""), style: `left:${L.left}px;min-width:${L.w}px;max-width:${L.w}px;width:${L.w}px;` };
}

function dmHead(typeId) {
  const c = DM_CFG[typeId], st = dmState(typeId);
  const head = document.getElementById(c.head);
  head.innerHTML = "";
  const tr1 = document.createElement("tr"), tr2 = document.createElement("tr");
  tr2.className = "dm-filter-row";
  st.order.forEach((idx) => {
    const h = st.headers[idx];
    const lk = dmLockAttr(st, idx);
    const th = document.createElement("th");
    th.className = "dm-th" + (DM_NUM_RE.test(h) ? " num" : "") + lk.cls;
    if (lk.style) th.style.cssText = lk.style;
    th.innerHTML = `<span class="dm-th-label">${esc(h)}</span><span class="dm-sort" id="dmsort_${typeId}_${idx}"></span>`;
    th.title = "Klik untuk mengurutkan";
    th.addEventListener("click", () => dmSort(typeId, idx));
    tr1.appendChild(th);
    const th2 = document.createElement("th");
    if (lk.cls) { th2.className = lk.cls.trim(); th2.style.cssText = lk.style; }
    const inp = document.createElement("input");
    inp.type = "text"; inp.placeholder = "Filter"; inp.className = "dm-col-filter";
    inp.setAttribute("aria-label", "Filter kolom " + h);
    inp.addEventListener("input", () => { st.colFilters[idx] = inp.value.toLowerCase(); st.currentPage = 1; dmApply(typeId); });
    th2.appendChild(inp); tr2.appendChild(th2);
  });
  head.appendChild(tr1); head.appendChild(tr2);
}

function dmApply(typeId) {
  const st = dmState(typeId);
  const q = (st.query || "").toLowerCase();
  const cf = st.colFilters;
  const any = cf.some(Boolean);
  st.filtered = st.rows.filter(r => {
    if (any) { for (let i = 0; i < cf.length; i++) { if (cf[i] && String(r[i] == null ? "" : r[i]).toLowerCase().indexOf(cf[i]) === -1) return false; } }
    if (q) { let hit = false; for (let i = 0; i < r.length; i++) { if (String(r[i] == null ? "" : r[i]).toLowerCase().indexOf(q) > -1) { hit = true; break; } } if (!hit) return false; }
    return true;
  });
  if (st.sortCol > -1) dmSortRows(st);
  dmBody(typeId);
}
function dmSortRows(st) {
  const idx = st.sortCol, asc = st.sortAsc;
  st.filtered.sort((a, b) => {
    const A = String(a[idx] == null ? "" : a[idx]).toLowerCase(), B = String(b[idx] == null ? "" : b[idx]).toLowerCase();
    const nA = parseFloat(A.replace(/,/g, "")), nB = parseFloat(B.replace(/,/g, ""));
    if (!isNaN(nA) && !isNaN(nB)) return asc ? nA - nB : nB - nA;
    return A < B ? (asc ? -1 : 1) : A > B ? (asc ? 1 : -1) : 0;
  });
}
function dmSort(typeId, idx) {
  const st = dmState(typeId);
  if (st.sortCol === idx) st.sortAsc = !st.sortAsc; else { st.sortCol = idx; st.sortAsc = true; }
  st.headers.forEach((_, i) => { const e = document.getElementById(`dmsort_${typeId}_${i}`); if (e) e.textContent = i === idx ? (st.sortAsc ? "▲" : "▼") : ""; });
  st.currentPage = 1;
  dmSortRows(st);
  dmBody(typeId);
}
function dmSearch(typeId, value) {
  const st = dmState(typeId); if (!st || !st.rows) return;
  st.query = value || ""; st.currentPage = 1; dmApply(typeId);
}
function dmReset(typeId) {
  const st = dmState(typeId); if (!st || !st.rows) return;
  st.query = ""; st.colFilters = st.headers.map(() => ""); st.sortCol = -1; st.sortAsc = true; st.currentPage = 1;
  const s = document.getElementById(DM_CFG[typeId].search); if (s) s.value = "";
  document.querySelectorAll(`#${DM_CFG[typeId].head} .dm-col-filter`).forEach(i => { i.value = ""; });
  document.querySelectorAll(`#${DM_CFG[typeId].head} .dm-sort`).forEach(e => { e.textContent = ""; });
  st.filtered = st.rows; dmBody(typeId);
}
function dmPage(typeId, delta) {
  const st = dmState(typeId); if (!st || !st.filtered) return;
  const tot = Math.max(1, Math.ceil(st.filtered.length / st.rowsPerPage));
  st.currentPage = Math.min(tot, Math.max(1, st.currentPage + delta));
  dmBody(typeId);
  const box = document.getElementById(DM_CFG[typeId].body).closest(".dm-scroll"); if (box) box.scrollTop = 0;
}
function trkPrevPage(typeId) { dmPage(typeId, -1); }
function trkNextPage(typeId) { dmPage(typeId, 1); }
function mrmPrevPage() { dmPage("Mrm", -1); }
function mrmNextPage() { dmPage("Mrm", 1); }

function dmCell(typeId, st, col, idx) {
  const h = st.headers[idx] || "";
  const v = col == null ? "" : col;
  if (idx === st.statusIdx && !(st.locks && st.locks[idx])) return `<td class="dm-status">${`<span class="pill pill-${dmKindOf(typeId, v)}">${esc(String(v).trim() || "-")}</span>`}</td>`;
  const cls = [];
  if (DM_NUM_RE.test(h)) cls.push("num");
  const lk = dmLockAttr(st, idx);
  if (lk.cls) cls.push(lk.cls.trim());
  else if (DM_WRAP_RE.test(h) && String(v).length > 28) cls.push("wrap");
  return `<td${cls.length ? ` class="${cls.join(" ")}"` : ""}${lk.style ? ` style="${lk.style}"` : ""}>${esc(v)}</td>`;
}

function dmBody(typeId) {
  const c = DM_CFG[typeId], st = dmState(typeId);
  const body = document.getElementById(c.body), pag = document.getElementById(c.pag);
  const data = st.filtered;
  const shown = document.getElementById(c.shown);
  if (shown) shown.textContent = data.length === st.rows.length ? `${st.rows.length} baris` : `${data.length} dari ${st.rows.length} baris`;
  if (data.length === 0) {
    body.innerHTML = `<tr class="dm-empty-row"><td colspan="${st.headers.length}"><div class="dm-state"><div class="dm-state-title">Tidak ada hasil</div><div>Ubah atau hapus kata kunci pencarian dan filter kolom.</div></div></td></tr>`;
    pag.style.display = "none";
    return;
  }
  const totalPages = Math.ceil(data.length / st.rowsPerPage);
  if (st.currentPage > totalPages) st.currentPage = totalPages;
  if (st.currentPage < 1) st.currentPage = 1;
  const from = (st.currentPage - 1) * st.rowsPerPage;
  const pageRows = data.slice(from, from + st.rowsPerPage);
  let html = "";
  for (let i = 0; i < pageRows.length; i++) {
    const r = pageRows[i];
    let tint = "";
    if (st.colorIdx > -1 && st.colorMap) {
      const col = st.colorMap[String(r[st.colorIdx]).trim()];
      if (col && String(col).toLowerCase() !== "#ffffff" && /^#[0-9a-f]{3,8}$/i.test(col)) tint = ` style="--row-tint:${col}" class="has-tint"`;
    }
    html += `<tr${tint}>`;
    for (let o = 0; o < st.order.length; o++) { const k = st.order[o]; html += dmCell(typeId, st, r[k], k); }
    html += "</tr>";
  }
  body.innerHTML = html;
  pag.style.display = "flex";
  document.getElementById(c.info).textContent = `Halaman ${st.currentPage} dari ${totalPages}`;
  const range = document.getElementById(c.info).parentElement.querySelector(".dm-range");
  if (range) range.textContent = `${from + 1}-${from + pageRows.length} dari ${data.length}`;
  const bp = document.getElementById(c.prev), bn = document.getElementById(c.next);
  bp.disabled = st.currentPage === 1; bn.disabled = st.currentPage === totalPages;
}

function dmSummary(typeId) {
  const c = DM_CFG[typeId], st = dmState(typeId), el = document.getElementById(c.sum);
  if (!el) return;
  const n = st.rows.length;
  if (c.kind === "track") {
    const cnt = { closed: 0, prog: 0, pend: 0, open: 0 };
    st.rows.forEach(r => { cnt[dmTrackKind(r[st.statusIdx])]++; });
    const pct = n ? (cnt.closed / n * 100) : 0;
    const seg = (k) => cnt[k] ? `<span class="dm-bar-seg seg-${k}" style="width:${(cnt[k] / n * 100).toFixed(2)}%"></span>` : "";
    el.innerHTML = `
      <div class="dm-stat"><div class="dm-stat-label">Total</div><div class="dm-stat-value">${n.toLocaleString("id-ID")}</div></div>
      <div class="dm-stat"><div class="dm-stat-label">Closed</div><div class="dm-stat-value">${pct.toFixed(1)}%</div><div class="dm-stat-sub">${cnt.closed.toLocaleString("id-ID")} task</div></div>
      <div class="dm-stat-bar">
        <div class="dm-bar">${seg("closed")}${seg("prog")}${seg("pend")}${seg("open")}</div>
        <div class="dm-legend">
          <span><i class="dot seg-closed"></i>Closed ${cnt.closed}</span><span><i class="dot seg-prog"></i>Progress ${cnt.prog}</span>
          <span><i class="dot seg-pend"></i>Pending ${cnt.pend}</span><span><i class="dot seg-open"></i>Open ${cnt.open}</span>
        </div>
      </div>`;
  } else {
    const cnt = {}, kinds = { closed: 0, prog: 0, pend: 0, open: 0 };
    st.rows.forEach(r => { const v = String(r[st.statusIdx] == null ? "" : r[st.statusIdx]).split("|")[0].trim() || "UNDEFINED"; cnt[v] = (cnt[v] || 0) + 1; kinds[dmMatKind(v)]++; });
    const pct = n ? (kinds.closed / n * 100) : 0;
    const seg = (k) => kinds[k] ? `<span class="dm-bar-seg seg-${k}" style="width:${(kinds[k] / n * 100).toFixed(2)}%"></span>` : "";
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4).map(k => `<span><i class="dot seg-${dmMatKind(k)}"></i>${esc(k)} ${cnt[k]}</span>`).join("");
    el.innerHTML = `
      <div class="dm-stat"><div class="dm-stat-label">Total Item</div><div class="dm-stat-value">${n.toLocaleString("id-ID")}</div></div>
      <div class="dm-stat"><div class="dm-stat-label">Ready</div><div class="dm-stat-value">${pct.toFixed(1)}%</div><div class="dm-stat-sub">${kinds.closed.toLocaleString("id-ID")} item</div></div>
      <div class="dm-stat-bar"><div class="dm-bar">${seg("closed")}${seg("prog")}${seg("pend")}${seg("open")}</div><div class="dm-legend">${top}</div></div>`;
  }
}

// ---- titik masuk lama dipertahankan ----
function renderShowTrackingTable(typeId, data, colorMap) { dmLoad(typeId, data, colorMap); }
function renderShowMaterialTable(data, colorMap) { dmLoad("Mrm", data, colorMap); }
function renderShowTrackingBody(typeId) { dmApply(typeId); }
function renderShowMaterialBody() { dmApply("Mrm"); }
function filterShowTracking(typeId) { dmApply(typeId); }
function filterShowMaterial() { dmApply("Mrm"); }
function sortShowTracking(typeId, i) { dmSort(typeId, i); }
function sortShowMaterial(i) { dmSort("Mrm", i); }

function dmMeta(index, elId) {
  const row = (globalData[index] || {}).fullRow || [];
  const parts = [row[3] && `<span class="chip chip-strong">${esc(row[3])}</span>`, row[10] && `<span class="chip">Rev ${esc(row[10])}</span>`,
    row[4] && `<span class="chip">${esc(row[4])}</span>`, row[9] && `<span class="chip">${esc(row[9])}</span>`, row[2] && `<span class="chip">${esc(row[2])}</span>`].filter(Boolean);
  const el = document.getElementById(elId); if (el) el.innerHTML = parts.join("");
}

function viewTrackingData(index) {
  const row = globalData[index].fullRow, rev = row[10] || "", ac = row[3] || "";
  document.getElementById("showTrackingTitle").textContent = "Detail Tracking";
  dmMeta(index, "trkMeta");
  dmLoading("TrkJc", 12); dmLoading("TrkMdr", 12);
  dmSetBadge("TrkJc", "..."); dmSetBadge("TrkMdr", "...");
  document.getElementById("showTrackingModal").style.display = "flex";
  switchTrackingTab("jc");
  google.script.run.withSuccessHandler(res => {
    if (res.status) { dmLoad("TrkJc", res.jc, res.colorMap); dmLoad("TrkMdr", res.mdr, res.colorMap); }
    else { showToast("Gagal memuat detail: " + res.msg); dmSetBadge("TrkJc", "0"); dmSetBadge("TrkMdr", "0"); }
  }).withFailureHandler(err => showToast("Koneksi terputus: " + err.message)).getTrackingDetails(rev, ac);
}

function viewMaterialData(index) {
  const row = globalData[index].fullRow, rev = row[10] || "", ac = row[3] || "";
  document.getElementById("showMaterialTitle").textContent = "Detail Material";
  dmMeta(index, "mrmMeta");
  dmLoading("Mrm", 12);
  document.getElementById("showMaterialModal").style.display = "flex";
  google.script.run.withSuccessHandler(res => {
    if (res.status) dmLoad("Mrm", res.data, res.colorMap);
    else showToast("Gagal memuat detail material: " + res.msg);
  }).withFailureHandler(err => showToast("Koneksi terputus: " + err.message)).getMaterialDetails(rev, ac);
}

function switchTrackingTab(tab) {
  const jc = tab === "jc";
  document.getElementById("tabTrkJc").classList.toggle("active", jc);
  document.getElementById("tabTrkMdr").classList.toggle("active", !jc);
  document.getElementById("viewTrkJc").style.display = jc ? "flex" : "none";
  document.getElementById("viewTrkMdr").style.display = jc ? "none" : "flex";
}


// ==========================================================================
// ANALYTICS (menu baru)
// ==========================================================================
const CHART_COL = {
  navy: "#1f3a5f", blue: "#2f6fa8", sky: "#9bbbd9", teal: "#3f8f8b", green: "#3f8f5f", amber: "#c58b2a", red: "#b4443b",
  slate: "#8a97a8", grey: "#d5dce6", grid: "#e8edf3", ink: "#0f1b2d",
  status: { closed: "#3f8f5f", prog: "#2f6fa8", pend: "#c58b2a", open: "#cfd8e3" },
  series: ["#1f3a5f", "#3f8f8b", "#c58b2a", "#7a6aa8", "#b4443b", "#8a97a8"]
};
let anlData = null, anlPeriod = "daily", anlFilter = "all", anlSort = { key: "risk", asc: true }, anlLoading = false, anlLoadedAt = 0;
const anlCharts = {};
const ANL_RISK = {
  late:    { label: "Terlambat",        cls: "pill-late",   rank: 0 },
  stalled: { label: "Tidak bergerak",   cls: "pill-late",   rank: 1 },
  risk:    { label: "Berisiko",         cls: "pill-pend",   rank: 2 },
  slow:    { label: "Lambat",           cls: "pill-pend",   rank: 3 },
  unknown: { label: "Data belum cukup", cls: "pill-open",   rank: 4 },
  ontrack: { label: "On track",         cls: "pill-closed", rank: 5 },
  done:    { label: "Selesai",          cls: "pill-closed", rank: 6 },
  nodata:  { label: "Belum ada task",   cls: "pill-open",   rank: 7 }
};

function anlFmtInt(n) { return (Number(n) || 0).toLocaleString("id-ID"); }
function anlFmtPct(n) { return n === null || n === undefined ? "-" : Number(n).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%"; }
function anlFmtUsd(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return "$" + (v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "M";
  if (v >= 1e3) return "$" + (v / 1e3).toLocaleString("en-US", { maximumFractionDigits: 1 }) + "K";
  return "$" + v.toLocaleString("en-US", { maximumFractionDigits: 0 });
}
function anlDestroy(id) { if (anlCharts[id]) { anlCharts[id].destroy(); delete anlCharts[id]; } }
function anlBaseOpts(extra) {
  return Object.assign({
    responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
    plugins: { legend: { position: "bottom", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } } }, tooltip: { backgroundColor: "#0f1b2d", padding: 10, cornerRadius: 6, titleFont: { size: 12 }, bodyFont: { size: 12 } } },
    scales: {}
  }, extra || {});
}
function anlAxis(extra) { return Object.assign({ grid: { color: CHART_COL.grid, drawBorder: false }, border: { display: false }, ticks: { font: { size: 11 }, color: "#64748b" } }, extra || {}); }

let anlHangar = "ALL";

function anlIso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function anlParseDay(s) { const p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
function anlWeekStr(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dn + 3);
  const fy = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const wk = 1 + Math.round(((t - fy) / 86400000 - 3 + ((fy.getUTCDay() + 6) % 7)) / 7);
  return t.getUTCFullYear() + "-W" + String(wk).padStart(2, "0");
}
function anlWeekToMonday(s) {
  const m = /^(\d{4})-W(\d{2})$/.exec(s || ""); if (!m) return "";
  const jan4 = new Date(Date.UTC(+m[1], 0, 4)), dn = (jan4.getUTCDay() + 6) % 7;
  const mon = new Date(jan4.getTime() + ((+m[2] - 1) * 7 - dn) * 86400000);
  return mon.getUTCFullYear() + "-" + String(mon.getUTCMonth() + 1).padStart(2, "0") + "-" + String(mon.getUTCDate()).padStart(2, "0");
}
function anlAddDaysStr(s, n) { const d = anlParseDay(s); d.setDate(d.getDate() + n); return anlIso(d); }

// rentang dari kolom input sesuai periode aktif; kosong = bawaan server
function anlCollectOpts() {
  const v = id => (document.getElementById(id) || {}).value || "";
  let from = "", to = "";
  if (anlPeriod === "daily") { from = v("anlFromD"); to = v("anlToD"); }
  else if (anlPeriod === "weekly") {
    const f = anlWeekToMonday(v("anlFromW")), t = anlWeekToMonday(v("anlToW"));
    from = f; to = t ? anlAddDaysStr(t, 6) : "";
  } else {
    const f = v("anlFromM"), t = v("anlToM");
    if (f) from = f + "-01";
    if (t) { const p = t.split("-"); to = anlIso(new Date(+p[0], +p[1], 0)); }
  }
  if (from && to && from > to) { const x = from; from = to; to = x; }
  return { mode: anlPeriod, hangar: anlHangar, from: from, to: to };
}

let anlSeq = 0, anlPending = false;
function loadAnalytics(force) {
  if (!force && anlData && Date.now() - anlLoadedAt < 60000) { renderAnalytics(); return; }
  // permintaan baru selalu diproses; jika masih memuat, jawaban lama diabaikan (tidak lagi membuang klik filter)
  const mySeq = ++anlSeq;
  anlLoading = true;
  const opts = anlCollectOpts();
  const st = document.getElementById("anlStatus");
  if (st) st.textContent = "Memuat data...";
  const wrap = document.getElementById("viewAnalytics");
  if (wrap) wrap.classList.add("anl-busy");
  const done = () => { if (mySeq === anlSeq) { anlLoading = false; if (wrap) wrap.classList.remove("anl-busy"); } };
  google.script.run.withSuccessHandler(res => {
    if (mySeq !== anlSeq) return;
    done();
    if (!res || !res.status) { if (st) st.textContent = "Gagal memuat"; showToast("Gagal memuat analytics: " + ((res && res.msg) || "")); return; }
    if (res.hangarSel === undefined) showToast("Code.gs di Apps Script belum versi terbaru (filter tidak didukung). Deploy ulang Code.gs sebagai versi baru.");
    anlData = res; anlLoadedAt = Date.now();
    renderAnalytics();
  }).withFailureHandler(err => {
    if (mySeq !== anlSeq) return;
    done();
    if (st) st.textContent = "Gagal memuat";
    showToast("Koneksi terputus: " + err.message);
  }).getAnalyticsData(opts);
}

function anlShowRange() {
  ["Daily", "Weekly", "Monthly"].forEach(n => {
    const el = document.getElementById("anlRange" + n);
    if (el) el.style.display = (n.toLowerCase() === anlPeriod) ? "flex" : "none";
  });
}
function setAnlPeriod(p) {
  anlPeriod = p;
  document.querySelectorAll("#anlPeriodSeg button").forEach(b => b.classList.toggle("on", b.dataset.p === p));
  anlShowRange();
  loadAnalytics(true);
}
function setAnlHangar(h) {
  anlHangar = h;
  document.querySelectorAll("#anlHangarSeg button").forEach(b => b.classList.toggle("on", b.dataset.h === h));
  loadAnalytics(true);
}
function applyAnlRange() { loadAnalytics(true); }
function anlFillRange(fromStr, toStr) {
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  set("anlFromD", fromStr); set("anlToD", toStr);
  set("anlFromW", anlWeekStr(anlParseDay(fromStr))); set("anlToW", anlWeekStr(anlParseDay(toStr)));
  set("anlFromM", fromStr.substring(0, 7)); set("anlToM", toStr.substring(0, 7));
}
function resetAnlRange() {
  ["anlFromD", "anlToD", "anlFromW", "anlToW", "anlFromM", "anlToM"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  loadAnalytics(true);
}
function setAnlPreset(kind) {
  const today = anlIso(new Date()), t = anlParseDay(today);
  let from = today;
  if (kind === "7d") from = anlAddDaysStr(today, -6);
  else if (kind === "30d") from = anlAddDaysStr(today, -29);
  else if (kind === "90d") from = anlAddDaysStr(today, -89);
  else if (kind === "month") from = anlIso(new Date(t.getFullYear(), t.getMonth(), 1));
  else if (kind === "year") from = anlIso(new Date(t.getFullYear(), 0, 1));
  anlFillRange(from, today);
  loadAnalytics(true);
}

function setAnlFilter(f) {
  anlFilter = f;
  document.querySelectorAll("#anlFilterSeg button").forEach(b => b.classList.toggle("on", b.dataset.f === f));
  renderAnlTable();
}
function sortAnlTable(key) {
  if (anlSort.key === key) anlSort.asc = !anlSort.asc; else { anlSort.key = key; anlSort.asc = true; }
  renderAnlTable();
}

function renderAnalytics() {
  if (!anlData) return;
  const d = anlData;
  const st = document.getElementById("anlStatus");
  if (st) { const hs = d.hangarSel && d.hangarSel !== "ALL" ? d.hangarSel : (d.scope === "ALL" ? "semua hangar" : d.scope); const rg = d.range && d.range.from ? ` - rentang ${d.range.from} s/d ${d.range.to}` : ""; st.textContent = `Data per ${d.asOf} - ${hs}${rg}`; }
  renderAnlKpis(); renderAnlInsights(); renderAnlTrend(); renderAnlLoad(); renderAnlStatus(); renderAnlPhase(); renderAnlMaterial(); renderAnlTable();
}

function anlSeries() { return anlData.trend.custom || anlData.trend[anlPeriod] || []; }
function anlPeriodLabel() { return anlPeriod === "daily" ? "hari" : anlPeriod === "weekly" ? "minggu" : "bulan"; }

function renderAnlKpis() {
  const k = anlData.kpi, s = anlSeries();
  const last = s[s.length - 1] || {};
  const rts = k.rts;
  const riskN = anlData.projects.filter(p => ["late", "stalled", "risk"].includes(p.risk)).length;
  const cards = [
    { cls: "k-navy", label: "Proyek aktif", value: anlFmtInt(k.projects), sub: Object.keys(k.byHangar).map(h => `${esc(h)}: ${k.byHangar[h]}`).join(" &middot; ") || "-" },
    { cls: "k-green", label: "Task closed", value: anlFmtPct(k.tasks.pct), sub: `${anlFmtInt(k.tasks.c)} dari ${anlFmtInt(k.tasks.t)} task (JC ${anlFmtInt(k.jc.c)} &middot; MDR ${anlFmtInt(k.mdr.c)})` },
    { cls: "k-blue", label: `Task closed per ${anlPeriodLabel()}`, value: anlFmtInt(last.thr || 0), sub: `7 hari: ${anlFmtInt(k.thr7)} &middot; 30 hari: ${anlFmtInt(k.thr30)}` },
    { cls: "k-amber", label: "Material ready", value: anlFmtPct(k.mat.pct), sub: k.mat.t ? `${anlFmtInt(k.mat.r)} dari ${anlFmtInt(k.mat.t)} item &middot; cost avoidance ${anlFmtUsd(k.mat.ca)}` : "Belum ada data material" },
    { cls: riskN ? "k-red" : "k-green", label: "Perlu perhatian", value: anlFmtInt(riskN), sub: "proyek berisiko, terlambat, atau tidak bergerak" },
    { cls: rts.late ? "k-red" : "k-navy", label: "RTS 7 hari / terlambat", value: `${anlFmtInt(rts.due7)} / ${anlFmtInt(rts.late)}`, sub: `${anlFmtInt(rts.ok)} proyek masih lebih dari 7 hari` }
  ];
  document.getElementById("anlKpis").innerHTML = cards.map(c => `<div class="kpi ${c.cls}"><div class="kpi-label">${c.label}</div><div class="kpi-value">${c.value}</div><div class="kpi-sub">${c.sub}</div></div>`).join("");
}

function renderAnlInsights() {
  const d = anlData, k = d.kpi, ds = d.trend.daily, out = [];
  const bad = d.projects.filter(p => ["late", "stalled", "risk"].includes(p.risk));
  if (bad.length) {
    const names = bad.slice(0, 4).map(p => `${esc(p.ac)} (${ANL_RISK[p.risk].label.toLowerCase()})`).join(", ");
    out.push({ t: "warn", h: `${bad.length} proyek perlu perhatian`, b: `${names}${bad.length > 4 ? ", dan lainnya" : ""}. Perkiraan selesai dihitung dari kecepatan close 7 hari terakhir.` });
  } else if (d.projects.length) out.push({ t: "ok", h: "Semua proyek on track", b: "Kecepatan close saat ini cukup untuk mencapai RTS." });
  if (ds.length >= 14) {
    const a = ds.slice(-7).reduce((x, y) => x + y.thr, 0), b = ds.slice(-14, -7).reduce((x, y) => x + y.thr, 0);
    if (a + b > 0) {
      const ch = b > 0 ? Math.round((a - b) / b * 100) : null;
      out.push({ t: ch !== null && ch < -15 ? "warn" : "info", h: `Throughput 7 hari: ${anlFmtInt(a)} task`, b: ch === null ? "Tidak ada pembanding pada minggu sebelumnya." : `${ch >= 0 ? "Naik" : "Turun"} ${Math.abs(ch)}% dibanding 7 hari sebelumnya (${anlFmtInt(b)} task).` });
    }
  }
  const soon = d.projects.filter(p => p.remain !== null && p.remain >= 0 && p.remain <= 7 && p.open > 0 && p.pct < 80);
  if (soon.length) out.push({ t: "warn", h: "RTS dalam 7 hari, progres di bawah 80%", b: soon.slice(0, 4).map(p => `${esc(p.ac)} ${anlFmtPct(p.pct)} (H-${p.remain})`).join(", ") + "." });
  const mats = d.projects.filter(p => p.matT > 0 && p.matPct !== null).sort((a, b) => a.matPct - b.matPct);
  if (mats.length && mats[0].matPct < 70) out.push({ t: "info", h: "Material terendah", b: `${esc(mats[0].ac)} baru ${anlFmtPct(mats[0].matPct)} ready, ${anlFmtInt(mats[0].matOpen)} item belum ready.` });
  const lowPhase = d.phases.filter(p => p.t >= 10).sort((a, b) => a.pct - b.pct)[0];
  if (lowPhase) out.push({ t: "info", h: `Fase paling tertinggal: ${esc(lowPhase.label)}`, b: `${anlFmtPct(lowPhase.pct)} closed (${anlFmtInt(lowPhase.c)} dari ${anlFmtInt(lowPhase.t)} jobcard).` });
  const n = d.notes;
  if (n.historyDays < 8) out.push({ t: "note", h: "Riwayat masih pendek", b: `Baru ${n.historyDays} hari riwayat. Tren menjadi lebih akurat seiring bertambahnya data harian.` });
  if (n.matHistory < 2) out.push({ t: "note", h: "Tren material baru dimulai", b: "Riwayat material direkam otomatis sekali sehari mulai hari ini." });
  document.getElementById("anlInsights").innerHTML = out.map(i => `<li class="ins ins-${i.t}"><div class="ins-h">${i.h}</div><div class="ins-b">${i.b}</div></li>`).join("") || `<li class="ins ins-note"><div class="ins-b">Belum ada data.</div></li>`;
}

function renderAnlTrend() {
  anlDestroy("trend");
  const s = anlSeries();
  const ctx = document.getElementById("anlChartTrend");
  anlCharts.trend = new Chart(ctx, {
    data: {
      labels: s.map(x => x.label),
      datasets: [
        { type: "bar", label: `Task closed per ${anlPeriodLabel()}`, data: s.map(x => x.thr), backgroundColor: CHART_COL.sky, borderRadius: 3, maxBarThickness: 22, yAxisID: "y1", order: 2 },
        { type: "line", label: "% Task closed (portofolio)", data: s.map(x => x.pct), borderColor: CHART_COL.navy, backgroundColor: CHART_COL.navy, borderWidth: 2.2, pointRadius: s.length > 20 ? 0 : 3, pointHoverRadius: 5, tension: .25, spanGaps: true, yAxisID: "y", order: 1 }
      ]
    },
    options: anlBaseOpts({
      interaction: { mode: "index", intersect: false },
      scales: {
        x: anlAxis({ grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12, font: { size: 11 }, color: "#64748b" } }),
        y: anlAxis({ position: "left", min: 0, max: 100, ticks: { callback: v => v + "%", font: { size: 11 }, color: "#64748b" } }),
        y1: anlAxis({ position: "right", beginAtZero: true, grid: { display: false }, ticks: { precision: 0, font: { size: 11 }, color: "#64748b" } })
      }
    })
  });
  const hasData = s.some(x => x.total > 0);
  document.getElementById("anlTrendEmpty").style.display = hasData ? "none" : "flex";
}

function renderAnlLoad() {
  anlDestroy("load");
  const list = anlData.projects.slice().sort((a, b) => b.open - a.open).slice(0, 12);
  document.getElementById("anlLoadCard").style.display = list.length ? "" : "none";
  if (!list.length) return;
  document.getElementById("anlChartLoadWrap").style.height = Math.max(180, list.length * 30 + 60) + "px";
  anlCharts.load = new Chart(document.getElementById("anlChartLoad"), {
    type: "bar",
    data: {
      labels: list.map(p => `${p.ac} (${p.rev})`),
      datasets: [
        { label: "Closed", data: list.map(p => p.jcC + p.mdrC), backgroundColor: CHART_COL.status.closed, borderRadius: 2 },
        { label: "Belum closed", data: list.map(p => p.open), backgroundColor: CHART_COL.status.open, borderRadius: 2 }
      ]
    },
    options: anlBaseOpts({ indexAxis: "y", scales: { x: anlAxis({ stacked: true, beginAtZero: true, ticks: { precision: 0, font: { size: 11 }, color: "#64748b" } }), y: anlAxis({ stacked: true, grid: { display: false } }) } })
  });
}

function renderAnlStatus() {
  anlDestroy("status");
  const k = anlData.kpi;
  const defs = [["closed", "Closed", "c"], ["prog", "Progress", "p"], ["pend", "Pending", "e"], ["open", "Open", "o"]];
  anlCharts.status = new Chart(document.getElementById("anlChartStatus"), {
    type: "bar",
    data: { labels: ["Jobcard", "MDR"], datasets: defs.map(([key, label, f]) => ({ label, data: [k.jc[f], k.mdr[f]], backgroundColor: CHART_COL.status[key], borderRadius: 2 })) },
    options: anlBaseOpts({
      indexAxis: "y",
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${anlFmtInt(c.parsed.x)}` } } },
      scales: { x: anlAxis({ stacked: true, beginAtZero: true, ticks: { precision: 0, font: { size: 11 }, color: "#64748b" } }), y: anlAxis({ stacked: true, grid: { display: false } }) }
    })
  });
}

function renderAnlPhase() {
  anlDestroy("phase");
  const p = anlData.phases;
  anlCharts.phase = new Chart(document.getElementById("anlChartPhase"), {
    type: "bar",
    data: { labels: p.map(x => x.label), datasets: [{ label: "% closed", data: p.map(x => x.pct), backgroundColor: CHART_COL.blue, borderRadius: 3, maxBarThickness: 18 }] },
    options: anlBaseOpts({
      indexAxis: "y",
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${anlFmtPct(c.parsed.x)} (${anlFmtInt(p[c.dataIndex].c)} dari ${anlFmtInt(p[c.dataIndex].t)})` } } },
      scales: { x: anlAxis({ min: 0, max: 100, ticks: { callback: v => v + "%", font: { size: 11 }, color: "#64748b" } }), y: anlAxis({ grid: { display: false } }) }
    })
  });
}

function renderAnlMaterial() {
  anlDestroy("mat"); anlDestroy("matTrend");
  const k = anlData.kpi.mat;
  const empty = document.getElementById("anlMatEmpty");
  if (!k.t) { empty.style.display = "flex"; } else { empty.style.display = "none"; }
  if (k.t) {
    const top = k.status.slice(0, 5), rest = k.status.slice(5).reduce((a, b) => a + b.n, 0);
    const labels = top.map(x => x.label).concat(rest ? ["Lainnya"] : []);
    const data = top.map(x => x.n).concat(rest ? [rest] : []);
    anlCharts.mat = new Chart(document.getElementById("anlChartMat"), {
      type: "doughnut",
      data: { labels, datasets: [{ data, backgroundColor: CHART_COL.series.concat([CHART_COL.grey]), borderWidth: 2, borderColor: "#fff" }] },
      options: anlBaseOpts({ cutout: "64%", plugins: { legend: { position: "right", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } } }, tooltip: { callbacks: { label: c => ` ${c.label}: ${anlFmtInt(c.parsed)} item` } } } })
    });
  }
  const s = anlSeries();
  const pts = s.filter(x => x.matPct !== null);
  const note = document.getElementById("anlMatTrendNote");
  if (pts.length >= 2) {
    note.style.display = "none";
    anlCharts.matTrend = new Chart(document.getElementById("anlChartMatTrend"), {
      type: "line",
      data: { labels: s.map(x => x.label), datasets: [{ label: "% material ready", data: s.map(x => x.matPct), borderColor: CHART_COL.teal, backgroundColor: CHART_COL.teal, borderWidth: 2.2, pointRadius: 3, tension: .25, spanGaps: true }] },
      options: anlBaseOpts({ plugins: { legend: { display: false } }, scales: { x: anlAxis({ grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 10, font: { size: 11 }, color: "#64748b" } }), y: anlAxis({ min: 0, max: 100, ticks: { callback: v => v + "%", font: { size: 11 }, color: "#64748b" } }) } })
    });
  } else {
    note.style.display = "flex";
  }
}

function renderAnlTable() {
  const rows = anlData.projects.filter(p => anlFilter === "all" ? true : anlFilter === "attention" ? ["late", "stalled", "risk"].includes(p.risk) : p.risk === "ontrack" || p.risk === "done");
  const key = anlSort.key, dir = anlSort.asc ? 1 : -1;
  const val = p => key === "risk" ? ANL_RISK[p.risk].rank : key === "ac" ? p.ac.toLowerCase() : key === "cust" ? p.cust.toLowerCase() : key === "remain" ? (p.remain === null ? 9999 : p.remain) : (p[key] === null || p[key] === undefined ? -1 : p[key]);
  rows.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || (a.remain - b.remain); });
  document.getElementById("anlCount").textContent = `${rows.length} proyek`;
  const th = (label, k, cls) => `<th class="sortable ${cls || ""}" onclick="sortAnlTable('${k}')">${label}${anlSort.key === k ? (anlSort.asc ? " &#9650;" : " &#9660;") : ""}</th>`;
  document.getElementById("anlTableHead").innerHTML = `<tr>${th("Proyek", "ac")}${th("Customer", "cust")}${th("RTS", "remain")}${th("% Task", "pct")}${th("% JC", "jcPct")}${th("% MDR", "mdrPct")}${th("Material", "matPct")}${th("Sisa task", "open", "num")}${th("Kecepatan", "pace", "num")}${th("Perkiraan", "eta", "num")}${th("Status", "risk")}</tr>`;
  const bar = (v, color) => `<div class="mini"><div class="mini-track"><div class="mini-fill" style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${color}"></div></div><span>${anlFmtPct(v)}</span></div>`;
  document.getElementById("anlTableBody").innerHTML = rows.map(p => {
    const rem = p.remain === null ? `<span class="muted">-</span>` : p.remain < 0 ? `<span class="pill pill-late">Lewat ${-p.remain} hari</span>` : `<span class="pill ${p.remain <= 7 ? "pill-pend" : "pill-open"}">${p.remain} hari</span>`;
    const r = ANL_RISK[p.risk];
    return `<tr>
      <td><div class="cell-main">${esc(p.ac)}</div><div class="cell-sub">Rev ${esc(p.rev)} &middot; ${esc(p.acType || "")} &middot; ${esc(p.hangar)}</div></td>
      <td>${esc(p.cust)}<div class="cell-sub">${esc(p.type)}</div></td>
      <td class="nw">${rem}</td>
      <td>${bar(p.pct, CHART_COL.navy)}</td><td>${bar(p.jcPct, CHART_COL.blue)}</td><td>${bar(p.mdrPct, CHART_COL.slate)}</td>
      <td>${p.matPct === null ? `<span class="muted">-</span>` : bar(p.matPct, CHART_COL.teal)}${p.matOpen > 0 ? `<div class="cell-sub">${anlFmtInt(p.matOpen)} item belum ready</div>` : ""}</td>
      <td class="num">${anlFmtInt(p.open)}</td>
      <td class="num">${p.pace === null ? "-" : p.pace.toLocaleString("id-ID") + "/hari"}</td>
      <td class="num">${p.eta === null ? "-" : p.eta + " hari"}</td>
      <td class="nw"><span class="pill ${r.cls}">${r.label}</span></td></tr>`;
  }).join("") || `<tr><td colspan="11"><div class="dm-state"><div>Tidak ada proyek pada filter ini.</div></div></td></tr>`;
}
