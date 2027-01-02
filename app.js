// ============================================================
// GLOBALE 2027 — Journal de trésorerie (PWA offline)
// Version complète — multi-années, import/export Excel,
// filtres avancés, sélection par lot, duplication abos
// ============================================================

const YEAR = 2027;
// Ajouter en haut de app.js
const APP_VERSION = 'v13';

const APP_BUILD = '2027-01-01';
const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin',
                'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const MONTH_SHORT = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];

const DEFAULT_REFERENTIEL = {
  clients: [
    
  ],
  libelles: [
    
  ],
  banques: [
    
  ],
  paiements: [
    
  ]
};

const state = {
  journal: [],
  abonnements: [],
  referentiel: JSON.parse(JSON.stringify(DEFAULT_REFERENTIEL)),
  ui: {
    tab: 'journal',
    year: YEAR,
    month: new Date().getMonth(),
    search: '',
    filters: { client: '', paiement: '', statut: '' },
    selectionMode: false,
    selectedIds: new Set()
  }
};

// ============================================================
// PERSISTENCE
// ============================================================
function load() {
  try {
    const raw = localStorage.getItem('globale_2027');
    if (!raw) return;
    const data = JSON.parse(raw);
    state.journal = data.journal || [];
    state.abonnements = data.abonnements || [];
    if (data.referentiel) {
      state.referentiel = Object.assign({}, DEFAULT_REFERENTIEL, data.referentiel);
    }
    // Auto-bascule sur l'année qui a des données
    const yearsWithData = new Set();
    state.journal.forEach(e => { if (e.date) yearsWithData.add(yearOf(e.date)); });
    state.abonnements.forEach(a => {
      const d = a.datePaiement || a.dateSouscription;
      if (d) yearsWithData.add(yearOf(d));
    });
    if (yearsWithData.size > 0 && !yearsWithData.has(state.ui.year)) {
      state.ui.year = Math.max.apply(null, Array.from(yearsWithData));
    }
  } catch (e) { console.error('Load error', e); }
}

function save() {
  try {
    localStorage.setItem('globale_2027', JSON.stringify({
      journal: state.journal,
      abonnements: state.abonnements,
      referentiel: state.referentiel
    }));
  } catch (e) { console.error('Save error', e); }
}

// ============================================================
// HELPERS
// ============================================================
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtEuro = n => (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const fmtDate = s => s ? new Date(s).toLocaleDateString('fr-FR') : '';
const monthOf = s => new Date(s).getMonth();
const yearOf = s => new Date(s).getFullYear();

// ============================================================
// MULTI-ANNÉES
// ============================================================
function setYear(y) {
  state.ui.year = Number(y);
  state.ui.search = '';
  state.ui.selectedIds = new Set();
  state.ui.selectionMode = false;
  render();
}

function availableYears() {
  const years = new Set([YEAR]);
  state.journal.forEach(e => { if (e.date) years.add(yearOf(e.date)); });
  state.abonnements.forEach(a => {
    if (a.datePaiement) years.add(yearOf(a.datePaiement));
    if (a.dateSouscription) years.add(yearOf(a.dateSouscription));
  });
  return Array.from(years).sort((a, b) => b - a);
}

function yearEntries() {
  return state.journal.filter(e => e.date && yearOf(e.date) === state.ui.year);
}

function yearAbos() {
  return state.abonnements.filter(a => {
    const d = a.datePaiement || a.dateSouscription;
    return d && yearOf(d) === state.ui.year;
  });
}

// ============================================================
// STATS
// ============================================================
function monthEntries(m) {
  return state.journal.filter(e => e.date && monthOf(e.date) === m && yearOf(e.date) === state.ui.year);
}

function monthStats(m) {
  const entries = monthEntries(m);
  const recettes = entries.reduce((s, e) => s + (Number(e.recette) || 0), 0);
  const depenses = entries.reduce((s, e) => s + (Number(e.depense) || 0), 0);
  return { recettes, depenses, solde: recettes - depenses, count: entries.length, entries };
}

function yearStats() {
  const entries = yearEntries();
  const R = entries.reduce((s, e) => s + (Number(e.recette) || 0), 0);
  const D = entries.reduce((s, e) => s + (Number(e.depense) || 0), 0);
  const taxe = R * 0.4;
  return {
    recettes: R, depenses: D, solde: R - D, taxe,
    reelAcquis: R - taxe, reelBanque: R - taxe - D,
    tauxCharge: R > 0 ? D / R : 0
  };
}

function allYearStats() {
  const years = availableYears().slice().sort((a, b) => b - a);
  return years.map(y => {
    const entries = state.journal.filter(e => e.date && yearOf(e.date) === y);
    const R = entries.reduce((s, e) => s + (Number(e.recette) || 0), 0);
    const D = entries.reduce((s, e) => s + (Number(e.depense) || 0), 0);
    const taxe = R * 0.4;
    return {
      year: y, recettes: R, depenses: D, solde: R - D, taxe,
      reelAcquis: R - taxe, reelBanque: R - taxe - D,
      tauxCharge: R > 0 ? D / R : 0, count: entries.length
    };
  });
}

// ============================================================
// RENDER PRINCIPAL
// ============================================================
function render() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div id="tab-content" style="flex:1;display:flex;flex-direction:column;overflow:hidden"></div>
    <nav class="bottom-nav">
      ${[
        ['journal', '📒', 'Journal'],
        ['abos', '🔁', 'Abos'],
        ['stats', '📈', 'Stats'],
        ['ref', '📋', 'Réf.'],
        ['settings', '⚙️', 'Réglages']
      ].map(([k, i, l]) => `
        <button class="${state.ui.tab === k ? 'active' : ''}" onclick="setTab('${k}')">
          <span class="icon">${i}</span>${l}
        </button>
      `).join('')}
    </nav>
  `;
  const renderers = {
    journal: renderJournal,
    abos: renderAbos,
    stats: renderStats,
    ref: renderReferentiel,
    settings: renderSettings
  };
  document.getElementById('tab-content').innerHTML = renderers[state.ui.tab]();
}

function setTab(t) {
  if (t !== 'journal') {
    state.ui.selectionMode = false;
    state.ui.selectedIds = new Set();
  }
  state.ui.tab = t;
  render();
}

function setMonth(m) {
  state.ui.month = m;
  state.ui.selectedIds = new Set();
  state.ui.selectionMode = false;
  render();
}

// ============================================================
// FILTRES
// ============================================================
function setFilter(key, val) {
  state.ui.filters[key] = val;
  state.ui.selectedIds = new Set();
  render();
}

function resetFilters() {
  state.ui.filters = { client: '', paiement: '', statut: '' };
  state.ui.search = '';
  render();
}

function activeFilterCount() {
  const f = state.ui.filters;
  return (f.client ? 1 : 0) + (f.paiement ? 1 : 0) + (f.statut ? 1 : 0);
}

function applyFilters(entries) {
  const q = state.ui.search.toLowerCase();
  const f = state.ui.filters;
  return entries.filter(e => {
    if (q && ![e.client, e.nature, e.note].some(x => (x || '').toLowerCase().includes(q))) return false;
    if (f.client && e.client !== f.client) return false;
    if (f.paiement && e.paiement !== f.paiement) return false;
    if (f.statut && e.statut !== f.statut) return false;
    return true;
  });
}

function setSearch(v) {
  state.ui.search = v;
  const stats = monthStats(state.ui.month);
  const filtered = applyFilters(stats.entries).sort((a, b) => new Date(b.date) - new Date(a.date));
  const list = document.getElementById('journal-list');
  if (list) {
    list.innerHTML = filtered.length
      ? filtered.map(renderEntryCard).join('')
      : '<p class="empty">Aucune opération correspondante.</p>';
  }
}

// ============================================================
// JOURNAL
// ============================================================
function renderJournal() {
  const stats = monthStats(state.ui.month);
  const filtered = applyFilters(stats.entries).sort((a, b) => new Date(b.date) - new Date(a.date));

  const yearList = yearEntries();
  const clients = Array.from(new Set(yearList.map(e => e.client).filter(Boolean))).sort();
  const paiements = Array.from(new Set(yearList.map(e => e.paiement).filter(Boolean))).sort();
  const statuts = Array.from(new Set(yearList.map(e => e.statut).filter(Boolean))).sort();

  const f = state.ui.filters;
  const nFilters = activeFilterCount();
  const selCount = state.ui.selectedIds.size;

  return `
    <header class="app-header">
      <h1>Journal
        <select class="year-sel" onchange="setYear(this.value)">
          ${availableYears().map(y => `<option value="${y}" ${y === state.ui.year ? 'selected' : ''}>${y}</option>`).join('')}
        </select>
      </h1>
      <div style="display:flex;gap:6px">
  <button onclick="printCurrentView()" aria-label="Imprimer" title="Imprimer ce mois">🖨️</button>
  ${filtered.length ? `<button onclick="toggleSelectionMode()" aria-label="Sélection" style="background:${state.ui.selectionMode ? 'var(--success)' : 'var(--text-muted)'}">☑</button>` : ''}
  <button onclick="openEntryModal()" aria-label="Ajouter">+</button>
</div>
    </header>
    <div class="month-scroller">
      ${MONTHS.map((m, i) => `<button class="month-chip ${i === state.ui.month ? 'active' : ''}" onclick="setMonth(${i})">${m.slice(0, 3)}</button>`).join('')}
    </div>
    <div class="scroll-area">
      <div class="stats-row">
        <div class="stat recette"><span>Recettes</span><strong>${fmtEuro(stats.recettes)}</strong></div>
        <div class="stat depense"><span>Dépenses</span><strong>${fmtEuro(stats.depenses)}</strong></div>
        <div class="stat solde"><span>Solde</span><strong>${fmtEuro(stats.solde)}</strong></div>
      </div>
      <input type="search" placeholder="Rechercher…" value="${esc(state.ui.search)}" oninput="setSearch(this.value)">

      <details class="filters-panel" ${nFilters ? 'open' : ''}>
        <summary>
          <span>Filtres avancés${nFilters ? `<span class="badge-count">${nFilters}</span>` : ''}</span>
        </summary>
        <div class="filters-grid">
          <select onchange="setFilter('client', this.value)">
            <option value="">Tous les clients</option>
            ${clients.map(c => `<option ${c === f.client ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
          <select onchange="setFilter('paiement', this.value)">
            <option value="">Tous les modes de paiement</option>
            ${paiements.map(p => `<option ${p === f.paiement ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
          <select onchange="setFilter('statut', this.value)">
            <option value="">Tous les statuts</option>
            ${statuts.map(s => `<option ${s === f.statut ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          </select>
          ${nFilters ? '<button class="filters-reset" onclick="resetFilters()">✕ Réinitialiser les filtres</button>' : ''}
        </div>
      </details>

      <div class="list" id="journal-list">
        ${filtered.length ? filtered.map(renderEntryCard).join('') : '<p class="empty">Aucune opération correspondante.</p>'}
      </div>
    </div>
    ${state.ui.selectionMode && selCount > 0 ? `
      <div style="position:fixed;left:0;right:0;bottom:calc(56px + env(safe-area-inset-bottom));background:var(--primary);color:white;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;z-index:15;box-shadow:0 -2px 8px rgba(0,0,0,.1)">
        <span style="font-size:14px;font-weight:600">${selCount} sélectionné${selCount > 1 ? 's' : ''}</span>
        <div style="display:flex;gap:8px">
          <button onclick="bulkMarkOK()" style="background:white;color:var(--primary);border:0;padding:8px 14px;border-radius:8px;font-weight:700;cursor:pointer">Marquer OK</button>
          <button onclick="cancelSelection()" style="background:transparent;color:white;border:1px solid white;padding:8px 14px;border-radius:8px;cursor:pointer">Annuler</button>
        </div>
      </div>
    ` : ''}
    ${renderEntryModal()}
  `;
}

function renderEntryCard(e) {
  const isR = (Number(e.recette) || 0) > 0;
  const isSel = state.ui.selectedIds.has(e.id);
  const sel = state.ui.selectionMode;
  const clickAttr = sel
    ? `onclick="event.stopPropagation();toggleSelect('${e.id}')"`
    : `onclick="editEntry('${e.id}')"`;

  const hasDetails = e.paiement || e.banque || e.numCheque || e.note;

  return `
    <div class="card" ${clickAttr} style="${isSel ? 'border-left-color:var(--success);background:#f0fdf4' : ''}">
      <div class="card-top">
        <span class="card-date">
          ${sel ? `<input type="checkbox" ${isSel ? 'checked' : ''} style="width:18px;height:18px;margin-right:6px;vertical-align:middle" onclick="event.stopPropagation();toggleSelect('${e.id}')">` : ''}
          ${fmtDate(e.date)}
        </span>
        <span class="card-amount ${isR ? 'in' : 'out'}">${isR ? '+' : '−'} ${fmtEuro(isR ? e.recette : e.depense)}</span>
      </div>
      <div class="card-client">${esc(e.client || '—')}</div>
      <div class="card-nature">${esc(e.nature || '')}</div>
      ${e.statut && e.statut !== 'OK' ? `<span class="badge">${esc(e.statut)}</span>` : ''}
      ${hasDetails ? `
        <div class="print-detail">
          ${e.paiement ? `<div><strong>Paiement :</strong> ${esc(e.paiement)}</div>` : ''}
          ${e.banque ? `<div><strong>Banque :</strong> ${esc(e.banque)}</div>` : ''}
          ${e.numCheque ? `<div><strong>N° chèque :</strong> ${esc(e.numCheque)}</div>` : ''}
          ${e.note ? `<div><strong>Note :</strong> ${esc(e.note)}</div>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

function renderEntryModal() {
  const r = state.referentiel;
  const opts = (list, val) => `<option value="">—</option>` +
    list.map(x => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('');
  return `
    <div class="modal-overlay" id="entryModal" onclick="if(event.target===this)closeEntryModal()">
      <div class="modal">
        <header>
          <h2 id="modalTitle">Nouvelle opération</h2>
          <button onclick="closeEntryModal()">✕</button>
        </header>
        <form id="entryForm" onsubmit="saveEntry(event)">
          <input type="hidden" name="id">
          <label>Date <input type="date" name="date" required></label>
          <label>Client <input name="client" list="dl-clients"></label>
          <label>Nature de l'opération <input name="nature" list="dl-libelles"></label>
          <div class="two-cols">
            <label>Recette (€) <input type="number" step="0.01" name="recette" placeholder="0"></label>
            <label>Dépense (€) <input type="number" step="0.01" name="depense" placeholder="0"></label>
          </div>
          <div class="two-cols">
            <label>Paiement <select name="paiement">${opts(r.paiements)}</select></label>
            <label>Statut
              <select name="statut">
                <option value="">—</option>
                <option>OK</option><option>Attente</option><option>Prélévé</option>
              </select>
            </label>
          </div>
          <label>Banque <select name="banque">${opts(r.banques)}</select></label>
          <label>N° chèque <input name="numCheque"></label>
          <label>Note <input name="note"></label>

          <button type="button" onclick="duplicateEntry()" id="btnDupEntry"
            style="display:none;width:100%;padding:11px;margin-top:14px;border-radius:var(--radius);background:var(--success);color:white;border:0;font-weight:600;cursor:pointer;font-size:14px">
            📋 Dupliquer cette opération
          </button>

          <div class="actions">
            <button type="button" class="btn-delete" onclick="deleteEntry()" id="btnDel" style="display:none">Supprimer</button>
            <button type="button" onclick="closeEntryModal()">Annuler</button>
            <button type="submit">Enregistrer</button>
          </div>
          <datalist id="dl-clients">${r.clients.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
          <datalist id="dl-libelles">${r.libelles.map(l => `<option value="${esc(l)}">`).join('')}</datalist>
        </form>
      </div>
    </div>
  `;
}

function openEntryModal() {
  const m = document.getElementById('entryModal');
  const f = document.getElementById('entryForm');
  if (!m || !f) return;
  f.reset();
  f.id.value = '';
  document.getElementById('modalTitle').textContent = 'Nouvelle opération';
  document.getElementById('btnDel').style.display = 'none';
  document.getElementById('btnDupEntry').style.display = 'none';   // ← nouveau
  const y = state.ui.year;
  const mo = String(state.ui.month + 1).padStart(2, '0');
  f.date.value = `${y}-${mo}-01`;
  m.classList.add('open');
}

function closeEntryModal() {
  const m = document.getElementById('entryModal');
  if (m) m.classList.remove('open');
}

function editEntry(id) {
  const e = state.journal.find(x => x.id === id);
  if (!e) return;
  const f = document.getElementById('entryForm');
  if (!f) return;
  f.reset();
  f.id.value = e.id;
  f.date.value = (e.date || '').slice(0, 10);
  f.client.value = e.client || '';
  f.nature.value = e.nature || '';
  f.recette.value = e.recette || '';
  f.depense.value = e.depense || '';
  f.paiement.value = e.paiement || '';
  f.statut.value = e.statut || '';
  f.banque.value = e.banque || '';
  f.numCheque.value = e.numCheque || '';
  f.note.value = e.note || '';
  document.getElementById('modalTitle').textContent = "Modifier l'opération";
  document.getElementById('btnDel').style.display = 'block';
  document.getElementById('btnDupEntry').style.display = 'block';   // ← nouveau
  document.getElementById('entryModal').classList.add('open');
}

function saveEntry(ev) {
  ev.preventDefault();
  const f = ev.target;
  const data = {
    id: f.id.value || uid(),
    date: f.date.value,
    client: f.client.value.trim(),
    nature: f.nature.value.trim(),
    recette: Number(f.recette.value) || 0,
    depense: Number(f.depense.value) || 0,
    paiement: f.paiement.value,
    statut: f.statut.value,
    banque: f.banque.value,
    numCheque: f.numCheque.value.trim(),
    note: f.note.value.trim()
  };
  const idx = state.journal.findIndex(x => x.id === data.id);
  if (idx >= 0) state.journal[idx] = data;
  else state.journal.push(data);
  save();
  closeEntryModal();
  render();
}

function deleteEntry() {
  const id = document.getElementById('entryForm').id.value;
  if (!id || !confirm('Supprimer cette opération ?')) return;
  state.journal = state.journal.filter(x => x.id !== id);
  save();
  closeEntryModal();
  render();
}

// ============================================================
// DUPLICATION INDIVIDUELLE D'UNE OPÉRATION
// ============================================================

function duplicateEntry() {
  const f = document.getElementById('entryForm');
  if (!f) return;
  const id = f.id.value;
  if (!id) return;
  const e = state.journal.find(x => x.id === id);
  if (!e) { alert('Opération introuvable'); return; }

  const amount = (Number(e.recette) || 0) > 0
    ? '+ ' + fmtEuro(e.recette)
    : '− ' + fmtEuro(e.depense);

  if (!confirm(
    '📋 Dupliquer cette opération ?\n\n' +
    (e.client || '—') + ' — ' + (e.nature || '') + '\n' +
    fmtDate(e.date) + '  ' + amount + '\n\n' +
    'Le duplicata aura :\n' +
    '  • Même date (modifiable juste après)\n' +
    '  • Statut « Attente »\n' +
    '  • N° chèque vidé\n\n' +
    'Une copie s\'ouvrira en édition pour que tu puisses ajuster la date.'
  )) return;

  // Copie complète avec nouveaux champs nettoyés
  const copy = Object.assign({}, e, {
    id: uid(),
    statut: 'Attente',
    numCheque: ''
  });

  state.journal.push(copy);
  save();
  closeEntryModal();
  render();

  // Ouvre la copie en édition pour ajuster la date / les champs
  setTimeout(() => editEntry(copy.id), 100);
}

// ============================================================
// SÉLECTION PAR LOT
// ============================================================
function toggleSelectionMode() {
  state.ui.selectionMode = !state.ui.selectionMode;
  state.ui.selectedIds = new Set();
  render();
}

function toggleSelect(id) {
  if (state.ui.selectedIds.has(id)) state.ui.selectedIds.delete(id);
  else state.ui.selectedIds.add(id);
  render();
}

function cancelSelection() {
  state.ui.selectionMode = false;
  state.ui.selectedIds = new Set();
  render();
}

function bulkMarkOK() {
  const n = state.ui.selectedIds.size;
  if (!n) return;
  if (!confirm('Marquer ' + n + ' opération(s) comme OK ?')) return;
  let count = 0;
  state.journal.forEach(e => {
    if (state.ui.selectedIds.has(e.id)) { e.statut = 'OK'; count++; }
  });
  save();
  state.ui.selectionMode = false;
  state.ui.selectedIds = new Set();
  render();
  alert('✅ ' + count + ' opération(s) marquée(s) OK.');
}

// ============================================================
// ABONNEMENTS
// ============================================================
function renderAbos() {
  const list = yearAbos().slice().sort((a, b) =>
    (a.datePaiement || '').localeCompare(b.datePaiement || '')
  );
  const total = list.reduce((s, a) =>
    s + (Number(a.prixUnitaire) || 0) * (Number(a.nbPostes) || 1), 0
  );
  const summary = aboSummary(list);

  return `
    <header class="app-header">
      <h1>Abonnements
        <select class="year-sel" onchange="setYear(this.value)">
          ${availableYears().map(y => `<option value="${y}" ${y === state.ui.year ? 'selected' : ''}>${y}</option>`).join('')}
        </select>
      </h1>
      <div style="display:flex;gap:6px">
  <button onclick="printCurrentView()" aria-label="Imprimer" title="Imprimer les abonnements">🖨️</button>
  <button onclick="openAboModal()" aria-label="Ajouter">+</button>
</div>
    </header>
    <div class="scroll-area">
      <div class="kpi-grid">
        <div class="kpi big"><span>Total abonnements ${state.ui.year}</span><strong>${fmtEuro(total)}</strong></div>
      </div>

      ${summary.expired > 0 ? `
        <div class="alert-box alert-danger" style="margin-top:10px">
          🚨 <strong>${summary.expired}</strong> abonnement${summary.expired > 1 ? 's' : ''} expiré${summary.expired > 1 ? 's' : ''} — à renouveler
        </div>
      ` : ''}
      ${summary.soon > 0 ? `
        <div class="alert-box alert-warning">
          ⏰ <strong>${summary.soon}</strong> abonnement${summary.soon > 1 ? 's' : ''} expire${summary.soon > 1 ? 'nt' : ''} dans moins de 30 jours
        </div>
      ` : ''}

      <button class="settings-btn" onclick="openDuplicateAbosModal()" style="margin-top:10px">
        🔁 Dupliquer TOUS vers ${state.ui.year + 1}
      </button>

      <div class="list" style="margin-top:12px">
        ${list.length ? list.map(renderAboCard).join('') : '<p class="empty">Aucun abonnement pour cette année.</p>'}
      </div>
    </div>
    ${renderAboModal()}
  `;
}

function renderAboCard(a) {
  const total = (Number(a.prixUnitaire) || 0) * (Number(a.nbPostes) || 1);
  const expiry = aboExpiryStatus(a);
  const expDate = aboExpirationDate(a);

  let progress = 0;
  let progressColor = 'var(--success)';
  if (a.dateSouscription && expDate) {
    const start = new Date(a.dateSouscription);
    const now = new Date();
    const totalMs = expDate - start;
    const elapsed = now - start;
    progress = Math.max(0, Math.min(100, (elapsed / totalMs) * 100));
    if (expiry.key === 'expired') progressColor = 'var(--danger)';
    else if (progress > 90) progressColor = 'var(--danger)';
    else if (progress > 75) progressColor = 'var(--warning)';
  }

  return `
    <div class="card" onclick="editAbo('${a.id}')">
      <div class="card-top">
        <span class="card-date">${fmtDate(a.datePaiement) || fmtDate(a.dateSouscription)}</span>
        <span class="card-amount in">+ ${fmtEuro(total)}</span>
      </div>
      <div class="card-client">${esc(a.client || '—')}</div>
      <div class="card-nature">${esc(a.prixUnitaire || 0)} € × ${a.nbPostes || 1} poste(s) — ${esc(a.libelle || '')}</div>

      ${a.dateSouscription ? `
        <div style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span class="badge ${expiry.cls}">${expiry.label}</span>
          ${expDate ? `<span style="font-size:11px;color:var(--text-muted)">Valide jusqu'au ${expDate.toLocaleDateString('fr-FR')}</span>` : ''}
        </div>
        <div class="abo-progress">
          <div class="abo-progress-fill" style="width:${progress}%;background:${progressColor}"></div>
        </div>
      ` : ''}

      ${a.statut && a.statut !== 'OK' ? `<span class="badge">${esc(a.statut)}</span>` : ''}

      <div class="print-detail">
        ${a.dateSouscription ? `<div><strong>Souscription :</strong> ${fmtDate(a.dateSouscription)}</div>` : ''}
        ${a.datePaiement ? `<div><strong>Paiement :</strong> ${fmtDate(a.datePaiement)}</div>` : ''}
        ${a.paiement ? `<div><strong>Mode :</strong> ${esc(a.paiement)}</div>` : ''}
        ${a.banque ? `<div><strong>Banque :</strong> ${esc(a.banque)}</div>` : ''}
        ${a.numCheque ? `<div><strong>N° chèque :</strong> ${esc(a.numCheque)}</div>` : ''}
      </div>
    </div>
  `;
}

function renderAboModal() {
  const r = state.referentiel;
  const opts = (list) => `<option value="">—</option>` + list.map(x => `<option>${esc(x)}</option>`).join('');
  return `
    <div class="modal-overlay" id="aboModal" onclick="if(event.target===this)closeAboModal()">
      <div class="modal">
        <header>
          <h2 id="aboTitle">Nouvel abonnement</h2>
          <button onclick="closeAboModal()">✕</button>
        </header>
        <form id="aboForm" onsubmit="saveAbo(event)">
          <input type="hidden" name="id">
          <label>Client <input name="client" list="dl-clients2" required></label>
          <label>Libellé <input name="libelle" list="dl-libelles2"></label>
          <div class="two-cols">
            <label>Prix unitaire (€) <input type="number" step="0.01" name="prixUnitaire" required></label>
            <label>Nb postes <input type="number" name="nbPostes" value="1" min="1"></label>
          </div>
          <div class="two-cols">
            <label>Date souscription <input type="date" name="dateSouscription"></label>
            <label>Date paiement <input type="date" name="datePaiement"></label>
          </div>
          <div class="two-cols">
            <label>Paiement <select name="paiement">${opts(r.paiements)}</select></label>
            <label>Banque <select name="banque">${opts(r.banques)}</select></label>
          </div>
          <label>N° chèque <input name="numCheque"></label>
          <label>Statut
            <select name="statut">
              <option value="">—</option>
              <option>OK</option><option>Attente</option>
            </select>
          </label>

          <button type="button" onclick="duplicateAboIndividual()" id="btnDupAbo"
            style="display:none;width:100%;padding:11px;margin-top:14px;border-radius:var(--radius);background:var(--success);color:white;border:0;font-weight:600;cursor:pointer;font-size:14px">
            🔁 Dupliquer vers l'année suivante
          </button>

          <div class="actions">
            <button type="button" class="btn-delete" onclick="deleteAbo()" id="btnDelAbo" style="display:none">Supprimer</button>
            <button type="button" onclick="closeAboModal()">Annuler</button>
            <button type="submit">Enregistrer</button>
          </div>
          <datalist id="dl-clients2">${r.clients.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
          <datalist id="dl-libelles2">${r.libelles.map(l => `<option value="${esc(l)}">`).join('')}</datalist>
        </form>
      </div>
    </div>
  `;
}

function openAboModal() {
  const f = document.getElementById('aboForm');
  if (!f) return;
  f.reset();
  f.id.value = '';
  document.getElementById('aboTitle').textContent = 'Nouvel abonnement';
  document.getElementById('btnDelAbo').style.display = 'none';
  document.getElementById('btnDupAbo').style.display = 'none';   // ← nouveau
  document.getElementById('aboModal').classList.add('open');
}

function closeAboModal() {
  const m = document.getElementById('aboModal');
  if (m) m.classList.remove('open');
}

function editAbo(id) {
  const a = state.abonnements.find(x => x.id === id);
  if (!a) return;
  const f = document.getElementById('aboForm');
  if (!f) return;
  f.reset();
  f.id.value = a.id;
  Object.keys(a).forEach(k => {
    if (f[k] && k !== 'id') f[k].value = a[k] || '';
  });
  document.getElementById('aboTitle').textContent = 'Modifier';
  document.getElementById('btnDelAbo').style.display = 'block';
  document.getElementById('btnDupAbo').style.display = 'block';   // ← nouveau
  document.getElementById('aboModal').classList.add('open');
}

function saveAbo(ev) {
  ev.preventDefault();
  const f = ev.target;
  const data = {
    id: f.id.value || uid(),
    client: f.client.value.trim(),
    libelle: f.libelle.value.trim(),
    prixUnitaire: Number(f.prixUnitaire.value) || 0,
    nbPostes: Number(f.nbPostes.value) || 1,
    dateSouscription: f.dateSouscription.value,
    datePaiement: f.datePaiement.value,
    paiement: f.paiement.value,
    banque: f.banque.value,
    numCheque: f.numCheque.value.trim(),
    statut: f.statut.value
  };
  const idx = state.abonnements.findIndex(x => x.id === data.id);
  if (idx >= 0) state.abonnements[idx] = data;
  else state.abonnements.push(data);
  save();
  closeAboModal();
  render();
}

function deleteAbo() {
  const id = document.getElementById('aboForm').id.value;
  if (!id || !confirm('Supprimer cet abonnement ?')) return;
  state.abonnements = state.abonnements.filter(x => x.id !== id);
  save();
  closeAboModal();
  render();
}

function openDuplicateAbosModal() {
  const currentYear = state.ui.year;
  const targetYear = currentYear + 1;
  const list = yearAbos();

  if (list.length === 0) {
    alert('Aucun abonnement à dupliquer pour ' + currentYear + '.');
    return;
  }

  const existingTarget = state.abonnements.filter(a => {
    const d = a.datePaiement || a.dateSouscription;
    return d && yearOf(d) === targetYear;
  });

  const preview = list.slice(0, 6).map(a =>
    '  • ' + a.client + ' (' + ((Number(a.prixUnitaire) || 0) * (Number(a.nbPostes) || 1)) + ' €)'
  ).join('\n');
  const more = list.length > 6 ? '\n  … et ' + (list.length - 6) + ' autres' : '';

  let msg = '🔁 Dupliquer ' + list.length + ' abonnements de ' + currentYear + ' vers ' + targetYear + ' ?\n\n' + preview + more;
  if (existingTarget.length > 0) {
    msg += '\n\n⚠️ ' + targetYear + ' contient déjà ' + existingTarget.length + ' abonnements (les copies s\'ajouteront).';
  }
  msg += '\n\nLes copies auront :\n  • Dates décalées +1 an\n  • Statut « Attente »\n  • Paiement et n° chèque vidés';

  if (!confirm(msg)) return;

  const shiftDate = (d) => {
    if (!d) return '';
    const date = new Date(d);
    date.setFullYear(date.getFullYear() + 1);
    return date.toISOString().slice(0, 10);
  };

  let count = 0;
  for (const a of list) {
    state.abonnements.push({
      id: uid(),
      client: a.client,
      libelle: a.libelle,
      prixUnitaire: a.prixUnitaire,
      nbPostes: a.nbPostes,
      dateSouscription: shiftDate(a.dateSouscription),
      datePaiement: '',
      paiement: '',
      numCheque: '',
      banque: a.banque,
      statut: 'Attente'
    });
    count++;
  }

  save();
  state.ui.year = targetYear;
  render();
  alert('✅ ' + count + ' abonnements dupliqués vers ' + targetYear + '.');
}

// ============================================================
// ABONNEMENTS — EXPIRATION / RENOUVELLEMENT
// ============================================================

// Date d'expiration = dateSouscription + 1 an
function aboExpirationDate(a) {
  if (!a.dateSouscription) return null;
  const d = new Date(a.dateSouscription);
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

// Jours restants avant expiration (négatif si expiré)
function aboDaysRemaining(a) {
  const exp = aboExpirationDate(a);
  if (!exp) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
}

// Statut d'expiration (badge + couleur)
function aboExpiryStatus(a) {
  const days = aboDaysRemaining(a);
  if (days === null) return { key: 'undated', label: 'Non daté', cls: 'badge-gray', days: null };
  if (days < 0)     return { key: 'expired',  label: 'Expiré depuis ' + Math.abs(days) + ' j', cls: 'badge-danger', days };
  if (days <= 30)   return { key: 'soon',     label: 'Expire dans ' + days + ' j', cls: 'badge-warning', days };
  if (days <= 60)   return { key: 'upcoming', label: 'Expire dans ' + days + ' j', cls: 'badge-info', days };
  return { key: 'active', label: 'Valide ' + days + ' j', cls: 'badge-success', days };
}

// Compteurs pour le bandeau d'alerte
function aboSummary(list) {
  let expired = 0, soon = 0, upcoming = 0, active = 0, undated = 0;
  list.forEach(a => {
    const s = aboExpiryStatus(a);
    if (s.key === 'expired') expired++;
    else if (s.key === 'soon') soon++;
    else if (s.key === 'upcoming') upcoming++;
    else if (s.key === 'active') active++;
    else undated++;
  });
  return { expired, soon, upcoming, active, undated };
}

// Duplication INDIVIDUELLE d'un abonnement vers l'année suivante
function duplicateAboIndividual() {
  const f = document.getElementById('aboForm');
  if (!f) return;
  const id = f.id.value;
  if (!id) return;
  const a = state.abonnements.find(x => x.id === id);
  if (!a) { alert('Abonnement introuvable'); return; }

  const srcDate = a.dateSouscription || a.datePaiement;
  if (!srcDate) {
    alert('Impossible de dupliquer : pas de date de souscription ni de paiement.');
    return;
  }
  const srcYear = yearOf(srcDate);
  const targetYear = srcYear + 1;

  const already = state.abonnements.find(x => {
    const d = x.dateSouscription || x.datePaiement;
    return x.client === a.client && d && yearOf(d) === targetYear;
  });
  if (already && !confirm(
    '⚠️ Un abonnement pour « ' + a.client + ' » existe déjà en ' + targetYear + '.\n\n' +
    'Dupliquer quand même ?'
  )) return;

  const shiftDate = (d) => {
    if (!d) return '';
    const date = new Date(d);
    date.setFullYear(date.getFullYear() + 1);
    return date.toISOString().slice(0, 10);
  };

  if (!confirm(
    '🔁 Dupliquer cet abonnement vers ' + targetYear + ' ?\n\n' +
    a.client + '\n' + (a.libelle || '') + '\n\n' +
    'La copie aura :\n' +
    '  • Dates +1 an\n' +
    '  • Statut « Attente »\n' +
    '  • Paiement et n° chèque vidés'
  )) return;

  state.abonnements.push({
    id: uid(),
    client: a.client,
    libelle: a.libelle,
    prixUnitaire: a.prixUnitaire,
    nbPostes: a.nbPostes,
    dateSouscription: shiftDate(a.dateSouscription),
    datePaiement: '',
    paiement: '',
    numCheque: '',
    banque: a.banque,
    statut: 'Attente'
  });

  save();
  closeAboModal();

  if (confirm('✅ Abonnement dupliqué vers ' + targetYear + '.\n\nBasculer sur ' + targetYear + ' pour le voir ?')) {
    state.ui.year = targetYear;
  }
  render();
}

// ============================================================
// GRAPHIQUES SVG
// ============================================================

function svgAxisLabel(val) {
  return val >= 1000 ? (val / 1000).toFixed(1) + 'k' : Math.round(val);
}

function renderChartMonthlyBars(monthly) {
  const max = Math.max(1, ...monthly.map(m => Math.max(m.recettes, m.depenses)));
  const W = 460, H = 220, padL = 52, padR = 12, padT = 8, padB = 32;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const groupW = chartW / 12;
  const barW = groupW * 0.36;

  const grid = [0, 0.25, 0.5, 0.75, 1].map(p => {
    const y = padT + chartH - chartH * p;
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
            <text x="${padL - 6}" y="${y + 3}" font-size="10" fill="#94a3b8" text-anchor="end">${svgAxisLabel(max * p)}</text>`;
  }).join('');

  const bars = monthly.map((m, i) => {
    const x0 = padL + i * groupW;
    const hR = (m.recettes / max) * chartH;
    const hD = (m.depenses / max) * chartH;
    const xR = x0 + groupW * 0.14;
    const xD = x0 + groupW * 0.5;
    return `
      <rect x="${xR}" y="${padT + chartH - hR}" width="${barW}" height="${hR}" fill="#059669" rx="1.5">
        <title>${MONTHS[i]} — Recettes : ${fmtEuro(m.recettes)}</title>
      </rect>
      <rect x="${xD}" y="${padT + chartH - hD}" width="${barW}" height="${hD}" fill="#dc2626" rx="1.5">
        <title>${MONTHS[i]} — Dépenses : ${fmtEuro(m.depenses)}</title>
      </rect>
      <text x="${x0 + groupW / 2}" y="${H - 12}" font-size="10" fill="#64748b" text-anchor="middle">${MONTH_SHORT[i]}</text>
    `;
  }).join('');

  return `<div class="chart-card">
    <div class="chart-legend">
      <span><i style="background:#059669"></i>Recettes</span>
      <span><i style="background:#dc2626"></i>Dépenses</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${grid}${bars}
    </svg>
  </div>`;
}

function renderChartMonthlyLine(monthly) {
  const max = Math.max(1, ...monthly.map(m => Math.max(m.recettes, m.depenses)));
  const W = 460, H = 180, padL = 52, padR = 12, padT = 12, padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const step = chartW / 11;

  const xAt = i => padL + i * step;
  const yAt = v => padT + chartH - (v / max) * chartH;

  const pathR = monthly.map((m, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i)} ${yAt(m.recettes)}`).join(' ');
  const pathD = monthly.map((m, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i)} ${yAt(m.depenses)}`).join(' ');
  const areaR = `${pathR} L ${xAt(11)} ${padT + chartH} L ${xAt(0)} ${padT + chartH} Z`;

  const grid = [0, 0.5, 1].map(p => {
    const y = padT + chartH - chartH * p;
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="2 2"/>
            <text x="${padL - 6}" y="${y + 3}" font-size="10" fill="#94a3b8" text-anchor="end">${svgAxisLabel(max * p)}</text>`;
  }).join('');

  const dots = monthly.map((m, i) => `
    <circle cx="${xAt(i)}" cy="${yAt(m.recettes)}" r="3" fill="#059669" stroke="white" stroke-width="1.5">
      <title>${MONTHS[i]} — Recettes : ${fmtEuro(m.recettes)}</title>
    </circle>
    <circle cx="${xAt(i)}" cy="${yAt(m.depenses)}" r="3" fill="#dc2626" stroke="white" stroke-width="1.5">
      <title>${MONTHS[i]} — Dépenses : ${fmtEuro(m.depenses)}</title>
    </circle>
  `).join('');

  const labels = monthly.map((m, i) =>
    `<text x="${xAt(i)}" y="${H - 10}" font-size="10" fill="#64748b" text-anchor="middle">${MONTH_SHORT[i]}</text>`
  ).join('');

  return `<div class="chart-card">
    <div class="chart-legend">
      <span><i style="background:#059669"></i>Recettes</span>
      <span><i style="background:#dc2626"></i>Dépenses</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${grid}
      <path d="${areaR}" fill="#059669" fill-opacity="0.08"/>
      <path d="${pathR}" fill="none" stroke="#059669" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${pathD}" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}${labels}
    </svg>
  </div>`;
}

function renderChartDonut(payList, payTotal, totalValue) {
  const colors = ['#1a56db', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#c026d3', '#65a30d'];
  const cx = 100, cy = 100, r = 70, sw = 26;
  const C = 2 * Math.PI * r;

  let offset = 0;
  const segments = payList.map(([k, v], i) => {
    const pct = v / payTotal;
    const dash = pct * C;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"
      stroke="${colors[i % colors.length]}" stroke-width="${sw}"
      stroke-dasharray="${dash} ${C - dash}" stroke-dashoffset="${-offset}"
      transform="rotate(-90 ${cx} ${cy})">
      <title>${esc(k)} : ${fmtEuro(v)} (${(pct * 100).toFixed(1)}%)</title>
    </circle>`;
    offset += dash;
    return seg;
  }).join('');

  const centerText = `
    <text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="10" fill="#64748b" font-weight="600">TOTAL</text>
    <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="13" fill="#0f172a" font-weight="700">${fmtEuro(totalValue)}</text>
  `;

  const legend = payList.map(([k, v], i) => {
    const pct = (v / payTotal * 100).toFixed(0);
    return `<div class="donut-legend-item">
      <i style="background:${colors[i % colors.length]}"></i>
      <span>${esc(k)}</span>
      <strong>${pct}%</strong>
    </div>`;
  }).join('');

  return `<div class="chart-card">
    <svg viewBox="0 0 200 200" style="width:100%;height:auto;display:block;max-width:220px;margin:0 auto">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="${sw}"/>
      ${segments}${centerText}
    </svg>
    <div class="donut-legend">${legend}</div>
  </div>`;
}

function renderChartYears(allYears) {
  if (allYears.length === 0) return '';
  const max = Math.max(1, ...allYears.map(y => Math.max(y.recettes, y.depenses)));
  const W = 400, H = 150, padL = 52, padR = 12, padT = 8, padB = 28;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const n = allYears.length;
  const groupW = chartW / n;
  const barW = Math.min(36, groupW * 0.32);

  const grid = [0, 0.5, 1].map(p => {
    const y = padT + chartH - chartH * p;
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
            <text x="${padL - 6}" y="${y + 3}" font-size="10" fill="#94a3b8" text-anchor="end">${svgAxisLabel(max * p)}</text>`;
  }).join('');

  const bars = allYears.map((y, i) => {
    const x0 = padL + i * groupW;
    const hR = (y.recettes / max) * chartH;
    const hD = (y.depenses / max) * chartH;
    const xR = x0 + groupW / 2 - barW - 2;
    const xD = x0 + groupW / 2 + 2;
    return `
      <rect x="${xR}" y="${padT + chartH - hR}" width="${barW}" height="${hR}" fill="#059669" rx="2">
        <title>${y.year} — Recettes : ${fmtEuro(y.recettes)}</title>
      </rect>
      <rect x="${xD}" y="${padT + chartH - hD}" width="${barW}" height="${hD}" fill="#dc2626" rx="2">
        <title>${y.year} — Dépenses : ${fmtEuro(y.depenses)}</title>
      </rect>
      <text x="${x0 + groupW / 2}" y="${H - 10}" font-size="11" fill="#0f172a" font-weight="600" text-anchor="middle">${y.year}</text>
    `;
  }).join('');

  return `<div class="chart-card">
    <div class="chart-legend">
      <span><i style="background:#059669"></i>Recettes</span>
      <span><i style="background:#dc2626"></i>Dépenses</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      ${grid}${bars}
    </svg>
  </div>`;
}

// ============================================================
// STATISTIQUES
// ============================================================
function renderStats() {
  const ys = yearStats();
  const monthly = MONTHS.map((_, i) => monthStats(i));
  const allYears = allYearStats();

  const quarters = [0, 1, 2, 3].map(q => {
    const r = monthly.slice(q * 3, q * 3 + 3).reduce((s, m) => s + m.recettes, 0);
    const d = monthly.slice(q * 3, q * 3 + 3).reduce((s, m) => s + m.depenses, 0);
    return { r, d, ratio: r > 0 ? d / r : 0 };
  });

  const payMap = {};
  yearEntries().forEach(e => {
    if ((Number(e.recette) || 0) > 0 && e.paiement) {
      payMap[e.paiement] = (payMap[e.paiement] || 0) + Number(e.recette);
    }
  });
  const payTotal = Object.values(payMap).reduce((s, v) => s + v, 0) || 1;
  const payList = Object.entries(payMap).sort((a, b) => b[1] - a[1]).slice(0, 8);

  const cliMap = {};
  yearEntries().forEach(e => {
    if ((Number(e.recette) || 0) > 0 && e.client) {
      cliMap[e.client] = (cliMap[e.client] || 0) + Number(e.recette);
    }
  });
  const topCli = Object.entries(cliMap).sort((a, b) => b[1] - a[1]).slice(0, 10);

  return `
    <header class="app-header">
  <h1>Tableau de bord
    <select class="year-sel" onchange="setYear(this.value)">
      ${availableYears().map(y => `<option value="${y}" ${y === state.ui.year ? 'selected' : ''}>${y}</option>`).join('')}
    </select>
  </h1>
  <button onclick="printCurrentView()" aria-label="Imprimer" title="Imprimer le tableau de bord">🖨️</button>
</header>
    <div class="scroll-area">

      ${allYears.length > 1 ? `
        <div class="section-title">Comparaison par année</div>
        ${renderChartYears(allYears)}
        <div class="year-comparison">
          <div class="year-row header">
            <div class="year-cell year">Année</div>
            <div class="year-cell">Recettes</div>
            <div class="year-cell">Dépenses</div>
            <div class="year-cell">Réel banque</div>
          </div>
          ${allYears.map(y => `
            <div class="year-row ${y.year === state.ui.year ? 'current' : ''}" onclick="setYear(${y.year})">
              <div class="year-cell year">${y.year}</div>
              <div class="year-cell">${fmtEuro(y.recettes)}</div>
              <div class="year-cell">${fmtEuro(y.depenses)}</div>
              <div class="year-cell ${y.reelBanque >= 0 ? 'good' : 'bad'}">${fmtEuro(y.reelBanque)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="section-title">Bilan annuel ${state.ui.year} <span style="font-weight:400;color:var(--text-muted)">(${yearEntries().length} opérations)</span></div>
      <div class="kpi-grid">
        <div class="kpi big good"><span>Total Recettes ${state.ui.year}</span><strong>${fmtEuro(ys.recettes)}</strong></div>
        <div class="kpi"><span>Total Dépenses ${state.ui.year}</span><strong>${fmtEuro(ys.depenses)}</strong></div>
        <div class="kpi"><span>Taux de charge</span><strong>${(ys.tauxCharge * 100).toFixed(1)} %</strong></div>
        <div class="kpi"><span>Taxe sociale (40 %)</span><strong>${fmtEuro(ys.taxe)}</strong></div>
        <div class="kpi"><span>Réel acquis (-40 %)</span><strong>${fmtEuro(ys.reelAcquis)}</strong></div>
        <div class="kpi big ${ys.reelBanque >= 0 ? 'good' : 'bad'}"><span>Réel banque ${state.ui.year}</span><strong>${fmtEuro(ys.reelBanque)}</strong></div>
      </div>

      <div class="section-title">CA mensuel ${state.ui.year}</div>
      ${renderChartMonthlyBars(monthly)}

      <div class="section-title">Évolution mensuelle ${state.ui.year}</div>
      ${renderChartMonthlyLine(monthly)}

      <div class="section-title">CA trimestriel ${state.ui.year}</div>
      <div class="kpi-grid">
        ${quarters.map((q, i) => `
          <div class="kpi">
            <span>T${i + 1}</span>
            <strong>${fmtEuro(q.r)}</strong>
            <div style="font-size:11px;color:var(--text-muted);margin-top:2px">
              Charges ${fmtEuro(q.d)} · ${(q.ratio * 100).toFixed(0)} %
            </div>
          </div>
        `).join('')}
      </div>

      <div class="section-title">Modes de paiement (recettes ${state.ui.year})</div>
      ${payList.length
        ? renderChartDonut(payList, payTotal, ys.recettes)
        : '<p class="empty">Pas encore de recettes</p>'}

      <div class="section-title">Top 10 clients ${state.ui.year}</div>
      ${topCli.length ? topCli.map(([c, v], i) => `
        <div class="payment-bar">
          <div class="name" style="flex:0 0 40px">#${i + 1}</div>
          <div class="name" style="flex:1">${esc(c)}</div>
          <div class="pct" style="flex:0 0 90px">${fmtEuro(v)}</div>
        </div>
      `).join('') : '<p class="empty">Pas encore de clients</p>'}

    </div>
  `;
}

// ============================================================
// RÉFÉRENTIEL
// ============================================================
function renderReferentiel() {
  const r = state.referentiel;
  const sec = (title, key) => `
    <div class="section-title">${title} <span style="font-weight:400;color:var(--text-muted)">(${r[key].length})</span></div>
    <div class="ref-list">
      ${r[key].map((x, i) => `<span class="ref-item">${esc(x)}<button onclick="removeRef('${key}',${i})">✕</button></span>`).join('')}
    </div>
    <div class="add-ref">
      <input id="add-${key}" placeholder="Ajouter…" onkeypress="if(event.key==='Enter')addRef('${key}')">
      <button onclick="addRef('${key}')">+</button>
    </div>
  `;
  return `
    <header class="app-header"><h1>Référentiel</h1></header>
    <div class="scroll-area">
      ${sec('Clients', 'clients')}
      ${sec('Libellés', 'libelles')}
      ${sec('Banques', 'banques')}
      ${sec('Modes de paiement', 'paiements')}
    </div>
  `;
}

function addRef(key) {
  const input = document.getElementById('add-' + key);
  const val = input.value.trim();
  if (!val) return;
  if (!state.referentiel[key].includes(val)) state.referentiel[key].push(val);
  save();
  render();
}

function removeRef(key, idx) {
  if (!confirm('Supprimer « ' + state.referentiel[key][idx] + ' » ?')) return;
  state.referentiel[key].splice(idx, 1);
  save();
  render();
}

// ============================================================
// RÉGLAGES
// ============================================================
function renderSettings() {
  const totalOps = state.journal.length;
  const totalAbos = state.abonnements.length;
  return `
    <header class="app-header"><h1>Réglages</h1></header>
    <div class="scroll-area">
      <div class="kpi-grid">
        <div class="kpi"><span>Opérations</span><strong>${totalOps}</strong></div>
        <div class="kpi"><span>Abonnements</span><strong>${totalAbos}</strong></div>
      </div>

      <div class="section-title">Sauvegarde Excel</div>
      <button class="settings-btn" onclick="exportExcel('xlsx')">📊 Exporter en Excel (.xlsx)</button>
      <button class="settings-btn" onclick="exportExcel('biff8')">📊 Exporter en Excel (.xls — legacy)</button>
      <button class="settings-btn" onclick="document.getElementById('importExcelFile').click()">📥 Importer un fichier Excel</button>
      <input type="file" id="importExcelFile" accept=".xlsx,.xls" style="display:none" onchange="importExcel(event)">

      <div class="section-title">Sauvegarde JSON (technique)</div>
      <button class="settings-btn" onclick="exportJSON()">📤 Exporter en JSON</button>
      <button class="settings-btn" onclick="document.getElementById('importFile').click()">📥 Importer JSON</button>
      <input type="file" id="importFile" accept=".json" style="display:none" onchange="importJSON(event)">
      <div class="section-title">Application</div>
      <button class="settings-btn" onclick="forceUpdateCheck()">🔄 Vérifier les mises à jour</button>
      <button class="settings-btn" onclick="forceHardReload()" style="background:#fef3c7;border-color:#d97706;color:#92400e">
      ⚡ Forcer la mise à jour (reset complet)
      </button>
      <p id="forceUpdateStatus" style="font-size:12px;color:var(--text-muted);margin:6px 0 0;min-height:18px">
      Version : <strong>${APP_VERSION}</strong> · ${APP_BUILD}
      </p>
      <div class="section-title">Impression</div>
      <button class="settings-btn" onclick="printCurrentView()">🖨️ Imprimer la vue actuelle</button>
      <button class="settings-btn" onclick="printFullYearJournal()">📅 Journal complet ${state.ui.year} (12 mois)</button>
      <button class="settings-btn" onclick="printFullYearAbos()">📅 Abonnements complets ${state.ui.year}</button>

      <div class="section-title">Zone dangereuse</div>
      <button class="settings-btn danger" onclick="resetAll()">🗑️ Tout effacer</button>

      <div class="section-title">À propos</div>
      <p style="color:var(--text-muted);font-size:13px;line-height:1.6">
        GLOBALE 2027 — Journal de trésorerie<br>
        Année de référence : ${YEAR}<br>
        Données stockées localement sur cet appareil.<br>
        Pensez à exporter régulièrement.
      </p>
    </div>
  `;
}

function exportJSON() {
  const data = {
    journal: state.journal,
    abonnements: state.abonnements,
    referentiel: state.referentiel
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `globale-${state.ui.year}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function importJSON(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!confirm('Remplacer les données actuelles ?')) { ev.target.value = ''; return; }
      state.journal = data.journal || [];
      state.abonnements = data.abonnements || [];
      if (data.referentiel) state.referentiel = Object.assign({}, DEFAULT_REFERENTIEL, data.referentiel);
      save();
      render();
      alert('Import réussi : ' + state.journal.length + ' opérations, ' + state.abonnements.length + ' abonnements.');
    } catch (err) {
      alert('Fichier invalide : ' + err.message);
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function resetAll() {
  if (!confirm('⚠️ Effacer TOUTES les données ? Cette action est irréversible.')) return;
  if (!confirm('Vraiment sûr ? Pensez à exporter avant.')) return;
  state.journal = [];
  state.abonnements = [];
  state.referentiel = JSON.parse(JSON.stringify(DEFAULT_REFERENTIEL));
  save();
  render();
}

async function forceUpdateCheck() {
  const diag = [
    'Protocole : ' + location.protocol,
    'SW supporté : ' + ('serviceWorker' in navigator),
    'En ligne : ' + navigator.onLine
  ];

  if (!('serviceWorker' in navigator)) {
    alert('❌ Service Worker non supporté par ce navigateur.\n\n' + diag.join('\n'));
    return;
  }

  if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
    alert('❌ Service Worker nécessite HTTPS.\n\n' + diag.join('\n'));
    return;
  }

  try {
    let reg = await navigator.serviceWorker.getRegistration();

    if (!reg) {
      const ok = confirm(
        '⚠️ Aucun Service Worker enregistré.\n\n' +
        'Cela signifie que l\'app n\'a pas le mode hors-ligne ni la mise à jour auto.\n\n' +
        'Tenter de l\'enregistrer maintenant ?\n\n' +
        diag.join('\n')
      );
      if (!ok) return;

      try {
        reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
        alert(
          '✅ Service Worker enregistré !\n\n' +
          'Scope : ' + reg.scope + '\n\n' +
          'L\'app va se recharger pour l\'activer.'
        );
        setTimeout(() => location.reload(), 1500);
      } catch (err) {
        alert(
          '❌ Échec d\'enregistrement :\n\n' +
          (err && err.message ? err.message : String(err)) +
          '\n\n' + diag.join('\n') +
          '\n\nVérifie que sw.js est bien accessible à l\'URL :\n' +
          new URL('sw.js', location.href).href
        );
      }
      return;
    }

// ============================================================
// FORCER LA MISE À JOUR (reset SW + caches + reload)
// Ne touche PAS au localStorage → données préservées
// ============================================================
async function forceHardReload() {
  if (!confirm(
    '🔄 Forcer la mise à jour ?\n\n' +
    'Cette action va :\n' +
    '  • Désenregistrer les Service Workers\n' +
    '  • Vider tous les caches de l\'app\n' +
    '  • Recharger la page depuis le réseau\n\n' +
    '✅ Tes données (journal, abonnements, référentiel) sont CONSERVÉES.\n\n' +
    'L\'app va se recharger, patiente 2-3 secondes.'
  )) return;

  const statusEl = document.getElementById('forceUpdateStatus');
  const setStatus = (msg) => {
    if (statusEl) statusEl.textContent = msg;
    console.log('[forceHardReload]', msg);
  };

  try {
    setStatus('1/4 — Désenregistrement des Service Workers…');
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
      setStatus('  ✓ ' + regs.length + ' SW désenregistré(s)');
    }

    setStatus('2/4 — Vidage des caches…');
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      setStatus('  ✓ ' + keys.length + ' cache(s) supprimé(s)');
    }

    setStatus('3/4 — Préparation du rechargement…');
    await new Promise(r => setTimeout(r, 800));

        setStatus('4/4 — Rechargement…');
    // ⚠️ PAS de cache-buster — le SW est déjà désenregistré + caches vidés
    // → un reload() simple suffit et évite la boucle
    setTimeout(() => location.reload(), 300);
  } catch (err) {
    console.error('[forceHardReload] erreur :', err);
    alert('Erreur : ' + (err && err.message ? err.message : String(err)));
    setTimeout(() => location.reload(), 300);
  }
}

    // SW existant → tenter une mise à jour
    await reg.update();
    const newWorker = reg.waiting || reg.installing;
    if (newWorker) {
      alert('🎉 Une nouvelle version est prête.\n\nLa page va se recharger automatiquement.');
    } else {
      alert('✅ Vous êtes à jour.\n\nVersion : ' + APP_VERSION);
    }
  } catch (err) {
    alert('Erreur : ' + (err && err.message ? err.message : String(err)) + '\n\n' + diag.join('\n'));
  }
}


// ============================================================
// IMPRESSION
// ============================================================

// Retourne un libellé d'en-tête selon l'onglet actif
function printHeaderInfo() {
  const year = state.ui.year;
  const month = MONTHS[state.ui.month];
  const now = new Date().toLocaleString('fr-FR');
  const map = {
    journal:  { title: `Journal de trésorerie — ${month} ${year}`, meta: `Édité le ${now}` },
    abos:     { title: `Abonnements télémaintenance — ${year}`, meta: `Édité le ${now}` },
    stats:    { title: `Tableau de bord — ${year}`, meta: `Édité le ${now}` },
    ref:      { title: `Référentiel`, meta: `Édité le ${now}` }
  };
  return map[state.ui.tab] || { title: 'GLOBALE ' + year, meta: `Édité le ${now}` };
}

// Imprimer la vue en cours (mois courant, onglet courant)
function printCurrentView() {
  // Injecte un en-tête d'impression s'il n'existe pas
  const scrollArea = document.querySelector('.scroll-area');
  if (scrollArea && !scrollArea.querySelector('.print-header')) {
    const info = printHeaderInfo();
    const hdr = document.createElement('div');
    hdr.className = 'print-only print-header';
    hdr.innerHTML = `<h1>${esc(info.title)}</h1><div class="print-meta">${esc(info.meta)}</div>`;
    scrollArea.insertBefore(hdr, scrollArea.firstChild);
  }
  setTimeout(() => window.print(), 80);
}

// Remplit une zone cachée et déclenche l'impression "rapport"
function showPrintView(html) {
  let printArea = document.getElementById('print-area');
  if (!printArea) {
    printArea = document.createElement('div');
    printArea.id = 'print-area';
    document.body.appendChild(printArea);
  }
  printArea.innerHTML = html;
  document.body.classList.add('printing');
  setTimeout(() => window.print(), 200);
}

// Nettoyage après impression
window.addEventListener('afterprint', () => {
  document.body.classList.remove('printing');
  const printArea = document.getElementById('print-area');
  if (printArea) printArea.innerHTML = '';
});

// Imprimer l'année complète du journal (tous les mois, tous les détails)
function printFullYearJournal() {
  const year = state.ui.year;
  const entries = yearEntries().sort((a, b) => new Date(a.date) - new Date(b.date));
  if (entries.length === 0) {
    alert('Aucune opération pour ' + year + '.');
    return;
  }

  let html = `
    <div class="print-header">
      <h1>GLOBALE ${year} — Journal de trésorerie annuel</h1>
      <div class="print-meta">Édité le ${new Date().toLocaleString('fr-FR')} · ${entries.length} opérations</div>
    </div>
  `;

  for (let m = 0; m < 12; m++) {
    const mEntries = entries.filter(e => monthOf(e.date) === m);
    if (!mEntries.length) continue;
    const recettes = mEntries.reduce((s, e) => s + (Number(e.recette) || 0), 0);
    const depenses = mEntries.reduce((s, e) => s + (Number(e.depense) || 0), 0);
    html += `<div class="section-title">${MONTHS[m].toUpperCase()} ${year} — Recettes : ${fmtEuro(recettes)} · Dépenses : ${fmtEuro(depenses)}</div>`;
    html += mEntries.map(renderEntryCard).join('');
  }

  const ys = yearStats();
  html += `
    <div class="section-title" style="margin-top:20px">TOTAL ANNUEL ${year}</div>
    <div class="kpi-grid">
      <div class="kpi good"><span>Total Recettes</span><strong>${fmtEuro(ys.recettes)}</strong></div>
      <div class="kpi bad"><span>Total Dépenses</span><strong>${fmtEuro(ys.depenses)}</strong></div>
      <div class="kpi"><span>Taxe 40 %</span><strong>${fmtEuro(ys.taxe)}</strong></div>
      <div class="kpi"><span>Réel acquis</span><strong>${fmtEuro(ys.reelAcquis)}</strong></div>
      <div class="kpi big ${ys.reelBanque >= 0 ? 'good' : 'bad'}"><span>Réel banque</span><strong>${fmtEuro(ys.reelBanque)}</strong></div>
    </div>
  `;
  showPrintView(html);
}

// Imprimer tous les abonnements de l'année
function printFullYearAbos() {
  const year = state.ui.year;
  const list = yearAbos().sort((a, b) => (a.datePaiement || '').localeCompare(b.datePaiement || ''));
  if (list.length === 0) {
    alert('Aucun abonnement pour ' + year + '.');
    return;
  }
  const total = list.reduce((s, a) => s + (Number(a.prixUnitaire) || 0) * (Number(a.nbPostes) || 1), 0);

  let html = `
    <div class="print-header">
      <h1>GLOBALE ${year} — Abonnements télémaintenance</h1>
      <div class="print-meta">Édité le ${new Date().toLocaleString('fr-FR')} · ${list.length} abonnements · Total : ${fmtEuro(total)}</div>
    </div>
  `;
  html += list.map(renderAboCard).join('');
  html += `
    <div class="section-title" style="margin-top:20px">TOTAL ANNUEL</div>
    <div class="kpi-grid">
      <div class="kpi big good"><span>Total abonnements ${year}</span><strong>${fmtEuro(total)}</strong></div>
    </div>
  `;
  showPrintView(html);
}

// ============================================================
// EXPORT EXCEL — Styles
// ============================================================
const STYLES = {
  header: {
    font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
    fill: { patternType: 'solid', fgColor: { rgb: '1A56DB' } },
    alignment: { horizontal: 'center', vertical: 'center' }
  },
  monthTitle: {
    font: { bold: true, sz: 12, color: { rgb: '1E40AF' } },
    fill: { patternType: 'solid', fgColor: { rgb: 'DBEAFE' } }
  },
  subtotal: {
    font: { bold: true },
    fill: { patternType: 'solid', fgColor: { rgb: 'FEF3C7' } }
  },
  grandTotal: {
    font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 12 },
    fill: { patternType: 'solid', fgColor: { rgb: '1E40AF' } }
  },
  recette: { font: { color: { rgb: '059669' }, bold: true } },
  depense: { font: { color: { rgb: 'DC2626' }, bold: true } }
};

function styleRow(ws, rowIdx, style) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let c = range.s.c; c <= range.e.c; c++) {
    const ref = XLSX.utils.encode_cell({ r: rowIdx, c });
    if (ws[ref]) ws[ref].s = style;
  }
}

function styleCell(ws, rowIdx, colIdx, style) {
  const ref = XLSX.utils.encode_cell({ r: rowIdx, c: colIdx });
  if (ws[ref]) ws[ref].s = style;
}

function applyDateFormat(ws, colIdx) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let R = range.s.r; R <= range.e.r; R++) {
    const ref = XLSX.utils.encode_cell({ r: R, c: colIdx });
    const cell = ws[ref];
    if (cell && (cell.t === 'd' || cell.t === 'n')) cell.z = 'dd/mm/yyyy';
  }
}

function autoStyleJournal(ws) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  const monthNames = MONTHS.map(m => m.toUpperCase());
  for (let r = range.s.r; r <= range.e.r; r++) {
    const aCell = ws[XLSX.utils.encode_cell({ r, c: 0 })];
    const val = aCell && aCell.v != null ? String(aCell.v) : '';
    if (val === 'Statut') styleRow(ws, r, STYLES.header);
    else if (monthNames.indexOf(val) >= 0) styleRow(ws, r, STYLES.monthTitle);
    else if (val.indexOf('Sous-total') === 0) styleRow(ws, r, STYLES.subtotal);
    else if (val.indexOf('TOTAL GÉNÉRAL') === 0) styleRow(ws, r, STYLES.grandTotal);

    const cR = ws[XLSX.utils.encode_cell({ r, c: 4 })];
    const cD = ws[XLSX.utils.encode_cell({ r, c: 5 })];
    if (cR && typeof cR.v === 'number' && cR.v > 0) styleCell(ws, r, 4, STYLES.recette);
    if (cD && typeof cD.v === 'number' && cD.v > 0) styleCell(ws, r, 5, STYLES.depense);
  }
}

// ============================================================
// EXPORT EXCEL — Builders
// ============================================================
function buildJournalRows() {
  const rows = [];
  rows.push(['GLOBALE recettes / depenses — Journal de trésorerie ' + state.ui.year]);
  rows.push(['Exercice ' + state.ui.year + ' — export du ' + new Date().toLocaleDateString('fr-FR')]);
  rows.push([]);
  rows.push(['Statut', 'Date', 'Client', "Nature de l'opération", 'Recette (€)', 'Dépense (€)', 'Paiement', 'Banque', 'N° chèque', 'Note']);

  for (let m = 0; m < 12; m++) {
    const entries = monthEntries(m).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (!entries.length) continue;
    rows.push([MONTHS[m].toUpperCase()]);
    let sumR = 0, sumD = 0;
    for (const e of entries) {
      rows.push([
        e.statut || '',
        e.date ? new Date(e.date) : '',
        e.client || '',
        e.nature || '',
        Number(e.recette) || '',
        Number(e.depense) || '',
        e.paiement || '',
        e.banque || '',
        e.numCheque || '',
        e.note || ''
      ]);
      sumR += Number(e.recette) || 0;
      sumD += Number(e.depense) || 0;
    }
    rows.push(['Sous-total ' + MONTHS[m].toUpperCase(), '', '', '', sumR, sumD, '', '', '', '']);
  }

  const ys = yearStats();
  rows.push([]);
  rows.push(['TOTAL GÉNÉRAL ' + state.ui.year, '', '', '', ys.recettes, ys.depenses, '', '', '', '']);
  rows.push([]);
  rows.push(['Total Recettes ' + state.ui.year, ys.recettes]);
  rows.push(['Total Dépenses ' + state.ui.year, ys.depenses]);
  rows.push(['Taxe Sociale (40 % recettes)', ys.taxe]);
  rows.push(['RÉEL ACQUIS (-40 %)', ys.reelAcquis]);
  rows.push(['RÉEL BANQUE', ys.reelBanque]);
  rows.push(['Taux de charge', ys.tauxCharge]);
  return rows;
}

function buildAbosRows() {
  const rows = [];
  rows.push(['ABONNEMENTS TÉLÉMAINTENANCE ' + state.ui.year]);
  rows.push(['Export du ' + new Date().toLocaleDateString('fr-FR')]);
  rows.push([]);
  rows.push(['Mois', 'Date souscription', 'Date paiement', 'Client', 'Libellé', 'Prix unit. (€)', 'Nb postes', 'Total (€)', 'Paiement', 'N° chèque', 'Banque', 'Statut']);
  const list = yearAbos().slice().sort((a, b) => (a.datePaiement || '').localeCompare(b.datePaiement || ''));
  let total = 0;
  for (const a of list) {
    const t = (Number(a.prixUnitaire) || 0) * (Number(a.nbPostes) || 1);
    total += t;
    rows.push([
      a.datePaiement ? MONTHS[new Date(a.datePaiement).getMonth()] : '',
      a.dateSouscription ? new Date(a.dateSouscription) : '',
      a.datePaiement ? new Date(a.datePaiement) : '',
      a.client || '',
      a.libelle || '',
      Number(a.prixUnitaire) || 0,
      Number(a.nbPostes) || 1,
      t,
      a.paiement || '',
      a.numCheque || '',
      a.banque || '',
      a.statut || ''
    ]);
  }
  rows.push(['TOTAL ANNUEL ABONNEMENTS ' + state.ui.year, '', '', '', '', '', '', total]);
  return rows;
}

function buildStatsRows() {
  const ys = yearStats();
  const allYears = allYearStats();
  const rows = [];
  rows.push(['TABLEAU DE BORD ' + state.ui.year]);
  rows.push(['Export du ' + new Date().toLocaleDateString('fr-FR')]);
  rows.push([]);

  rows.push(['1. COMPARAISON PAR ANNÉE']);
  rows.push(['Année', 'Recettes', 'Dépenses', 'Solde', 'Taxe 40 %', 'Réel acquis', 'Réel banque', 'Taux de charge', 'Nb opérations']);
  allYears.forEach(y => rows.push([
    y.year, y.recettes, y.depenses, y.solde, y.taxe,
    y.reelAcquis, y.reelBanque, y.tauxCharge, y.count
  ]));
  rows.push([]);

  rows.push(['2. BILAN ANNUEL ' + state.ui.year]);
  rows.push(['Total Recettes ' + state.ui.year, ys.recettes]);
  rows.push(['Total Dépenses ' + state.ui.year, ys.depenses]);
  rows.push(['Solde ' + state.ui.year, ys.solde]);
  rows.push(['Taxe Sociale (40 %)', ys.taxe]);
  rows.push(['RÉEL ACQUIS (-40 %)', ys.reelAcquis]);
  rows.push(['RÉEL BANQUE ' + state.ui.year, ys.reelBanque]);
  rows.push(['Taux de charge', ys.tauxCharge]);
  rows.push([]);

  rows.push(['3. CA MENSUEL ' + state.ui.year]);
  rows.push(['Mois', 'Recettes', 'Dépenses', 'Solde', 'Nb opérations']);
  for (let m = 0; m < 12; m++) {
    const s = monthStats(m);
    rows.push([MONTHS[m], s.recettes, s.depenses, s.solde, s.count]);
  }
  rows.push([]);

  rows.push(['4. CA TRIMESTRIEL ' + state.ui.year]);
  rows.push(['Trimestre', 'CA', 'Charges', 'Ratio']);
  for (let q = 0; q < 4; q++) {
    const ms = [q * 3, q * 3 + 1, q * 3 + 2].map(i => monthStats(i));
    const r = ms.reduce((s, x) => s + x.recettes, 0);
    const d = ms.reduce((s, x) => s + x.depenses, 0);
    rows.push(['T' + (q + 1), r, d, r > 0 ? d / r : 0]);
  }
  rows.push([]);

  rows.push(['5. MODES DE PAIEMENT (recettes ' + state.ui.year + ')']);
  rows.push(['Mode', 'Montant']);
  const payMap = {};
  yearEntries().forEach(e => {
    if ((Number(e.recette) || 0) > 0 && e.paiement)
      payMap[e.paiement] = (payMap[e.paiement] || 0) + Number(e.recette);
  });
  Object.entries(payMap).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => rows.push([k, v]));
  rows.push([]);

  rows.push(['6. TOP CLIENTS ' + state.ui.year]);
  rows.push(['Client', 'CA total']);
  const cliMap = {};
  yearEntries().forEach(e => {
    if ((Number(e.recette) || 0) > 0 && e.client)
      cliMap[e.client] = (cliMap[e.client] || 0) + Number(e.recette);
  });
  Object.entries(cliMap).sort((a, b) => b[1] - a[1]).slice(0, 20).forEach(([k, v]) => rows.push([k, v]));

  return rows;
}

function buildReferentielRows() {
  const r = state.referentiel;
  const maxLen = Math.max(r.clients.length, r.libelles.length, r.banques.length, r.paiements.length);
  const rows = [['RÉFÉRENTIEL — LISTES DE VALIDATION'], []];
  rows.push(['A. CLIENTS', '', '', '', 'B. LIBELLÉS', '', 'C. BANQUES', '', 'D. MODES DE PAIEMENT']);
  rows.push(['N°', 'Client', 'Banque', 'Paiement habituel', '', 'Libellé', '', 'Banque', '', 'Mode']);
  for (let i = 0; i < maxLen; i++) {
    rows.push([
      i + 1,
      r.clients[i] || '',
      '', '', '',
      r.libelles[i] || '',
      '',
      r.banques[i] || '',
      '',
      r.paiements[i] || ''
    ]);
  }
  return rows;
}

// ============================================================
// EXPORT EXCEL — Fonction principale
// ============================================================
function exportExcel(bookType) {
  if (typeof XLSX === 'undefined') {
    alert('Librairie Excel non chargée.\n\nRecharge l\'app une fois en ligne pour mettre la lib en cache.');
    return;
  }
  try {
    const wb = XLSX.utils.book_new();

    const wsJ = XLSX.utils.aoa_to_sheet(buildJournalRows(), { cellDates: true });
    applyDateFormat(wsJ, 1);
    wsJ['!cols'] = [{ wch: 8 }, { wch: 12 }, { wch: 28 }, { wch: 42 }, { wch: 12 }, { wch: 12 }, { wch: 22 }, { wch: 22 }, { wch: 12 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsJ, 'Journal ' + state.ui.year);

    const wsA = XLSX.utils.aoa_to_sheet(buildAbosRows(), { cellDates: true });
    applyDateFormat(wsA, 1);
    applyDateFormat(wsA, 2);
    wsA['!cols'] = [{ wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 28 }, { wch: 42 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 12 }, { wch: 22 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, wsA, 'Abonnements ' + state.ui.year);

    const wsS = XLSX.utils.aoa_to_sheet(buildStatsRows());
    wsS['!cols'] = [{ wch: 32 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsS, 'Statistiques');

    const wsR = XLSX.utils.aoa_to_sheet(buildReferentielRows());
    wsR['!cols'] = [{ wch: 38 }, { wch: 2 }, { wch: 48 }, { wch: 2 }, { wch: 38 }, { wch: 2 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, wsR, 'Référentiel');

    // Appliquer les styles uniquement pour .xlsx (biff8 ne les supporte pas)
    if (bookType === 'xlsx') {
      autoStyleJournal(wsJ);

      if (wsA['!ref']) {
        const ra = XLSX.utils.decode_range(wsA['!ref']);
        for (let r = ra.s.r; r <= ra.e.r; r++) {
          const a = wsA[XLSX.utils.encode_cell({ r, c: 0 })];
          if (a && a.v === 'Mois') styleRow(wsA, r, STYLES.header);
          if (a && String(a.v || '').indexOf('TOTAL ANNUEL') === 0) styleRow(wsA, r, STYLES.grandTotal);
        }
      }

      if (wsS['!ref']) {
        const rs = XLSX.utils.decode_range(wsS['!ref']);
        for (let r = rs.s.r; r <= rs.e.r; r++) {
          const a = wsS[XLSX.utils.encode_cell({ r, c: 0 })];
          const v = a ? String(a.v || '') : '';
          if (/^\d+\./.test(v)) styleRow(wsS, r, STYLES.monthTitle);
          if (v === 'Année' || v === 'Mois' || v === 'Trimestre' || v === 'Mode' || v === 'Client') {
            styleRow(wsS, r, STYLES.header);
          }
        }
      }
    }

    const ext = bookType === 'biff8' ? 'xls' : 'xlsx';
    const mime = bookType === 'biff8'
      ? 'application/vnd.ms-excel'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const filename = `GLOBALE_${state.ui.year}_${new Date().toISOString().slice(0, 10)}.${ext}`;

    // ⚠️ Pas de cellStyles: true — xlsx-js-style lit les styles depuis .s sur chaque cellule
    const buffer = XLSX.write(wb, { bookType: bookType, type: 'array' });

    const blob = new Blob([buffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (err) {
    console.error('[exportExcel] erreur :', err);
    alert('Erreur lors de l\'export :\n\n' + err.message);
  }
}

// ============================================================
// IMPORT EXCEL
// ============================================================
function importExcel(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert('Librairie Excel non chargée.');
    ev.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
      const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

      // ============ 1. JOURNAL ============
      const journalSheetName = wb.SheetNames.find(n => norm(n).includes('journal')) || wb.SheetNames[0];
      const journalSheet = wb.Sheets[journalSheetName];
      const jRaw = XLSX.utils.sheet_to_json(journalSheet, { header: 1, defval: '' });

      const jHeaderIdx = jRaw.findIndex(r => (r[0] || '').toString().toLowerCase() === 'statut');
      const importedJournal = [];
      if (jHeaderIdx >= 0) {
        for (let i = jHeaderIdx + 1; i < jRaw.length; i++) {
          const r = jRaw[i];
          const statut = (r[0] || '').toString().trim();
          const date = r[1];
          if (!date || !(date instanceof Date) || isNaN(date)) continue;
          const client = (r[2] || '').toString().trim();
          if (!client) continue;
          importedJournal.push({
            id: uid(),
            statut: statut === 'Sous-total' || statut.toUpperCase().indexOf('TOTAL') === 0 ? '' : statut,
            date: date.toISOString().slice(0, 10),
            client: client,
            nature: (r[3] || '').toString().trim(),
            recette: Number(r[4]) || 0,
            depense: Number(r[5]) || 0,
            paiement: (r[6] || '').toString().trim(),
            banque: (r[7] || '').toString().trim(),
            numCheque: (r[8] || '').toString().trim(),
            note: (r[9] || '').toString().trim()
          });
        }
      }

      // ============ 2. ABONNEMENTS ============
      const aboSheetName = wb.SheetNames.find(n => norm(n).includes('abonnement'));
      const importedAbos = [];
      if (aboSheetName) {
        const aboSheet = wb.Sheets[aboSheetName];
        const aRaw = XLSX.utils.sheet_to_json(aboSheet, { header: 1, defval: '' });
        const aHeaderIdx = aRaw.findIndex(r => {
          const s = r.map(c => (c || '').toString().toLowerCase()).join('|');
          return s.indexOf('client') >= 0 && s.indexOf('prix') >= 0 && s.indexOf('poste') >= 0;
        });

        if (aHeaderIdx >= 0) {
          for (let i = aHeaderIdx + 1; i < aRaw.length; i++) {
            const r = aRaw[i];
            const firstCell = (r[0] || '').toString().toUpperCase();
            if (firstCell.indexOf('TOTAL') >= 0) continue;

            const client = (r[3] || '').toString().trim();
            if (!client) continue;

            const dSous = r[1] instanceof Date && !isNaN(r[1]) ? r[1].toISOString().slice(0, 10) : '';
            const dPai = r[2] instanceof Date && !isNaN(r[2]) ? r[2].toISOString().slice(0, 10) : '';
            if (!dSous && !dPai) continue;

            importedAbos.push({
              id: uid(),
              client: client,
              libelle: (r[4] || '').toString().trim(),
              prixUnitaire: Number(r[5]) || 0,
              nbPostes: Number(r[6]) || 1,
              dateSouscription: dSous,
              datePaiement: dPai,
              paiement: (r[8] || '').toString().trim(),
              numCheque: (r[9] || '').toString().trim(),
              banque: (r[10] || '').toString().trim(),
              statut: (r[11] || '').toString().trim()
            });
          }
        }
      }

      // ============ 3. RÉFÉRENTIEL ============
      const importedRef = {
        clients: new Set(),
        libelles: new Set(),
        banques: new Set(),
        paiements: new Set()
      };
      const refSheetName = wb.SheetNames.find(n => norm(n).includes('referentiel'));

      if (refSheetName) {
        const refSheet = wb.Sheets[refSheetName];
        const rRaw = XLSX.utils.sheet_to_json(refSheet, { header: 1, defval: '' });

        // Trouver la ligne avec les marqueurs de section
        const secIdx = rRaw.findIndex(r => {
          const s = r.map(c => (c || '').toString().toUpperCase()).join('|');
          return s.indexOf('CLIENTS') >= 0 && (s.indexOf('LIBELL') >= 0 || s.indexOf('LIBELLÉS') >= 0);
        });

        if (secIdx >= 0) {
          const secRow = rRaw[secIdx];
          const headerRow = rRaw[secIdx + 1] || [];

          // Positions des sections sur la ligne de titre
          const pos = {};
          secRow.forEach((cell, idx) => {
            const s = norm((cell || '').toString());
            if (s.indexOf('clients') >= 0 && pos.clients === undefined) pos.clients = idx;
            if (s.indexOf('libell') >= 0 && pos.libelles === undefined) pos.libelles = idx;
            if (s.indexOf('banque') >= 0 && pos.banques === undefined) pos.banques = idx;
            if ((s.indexOf('mode') >= 0 || s.indexOf('paiement') >= 0) && pos.paiements === undefined) pos.paiements = idx;
          });

          // Détecte si la ligne suivante contient les en-têtes (Client, Libellé, etc.)
          const hasHeaders = headerRow.some(c => norm((c || '').toString()).indexOf('client') >= 0);

          const findCol = (startIdx, endIdx, keyword) => {
            if (startIdx === undefined) return -1;
            const end = endIdx === undefined ? 999 : endIdx;
            if (hasHeaders) {
              for (let c = startIdx; c < end && c < headerRow.length; c++) {
                const h = norm((headerRow[c] || '').toString());
                if (h.indexOf(keyword) >= 0) return c;
              }
            }
            return startIdx + 1;
          };

          const clientsCol = findCol(pos.clients, pos.libelles, 'client');
          const libellesCol = findCol(pos.libelles, pos.banques, 'libell');
          const banquesCol = findCol(pos.banques, pos.paiements, 'banque');
          const paiementsCol = findCol(pos.paiements, undefined, 'mode');

          const dataStartIdx = hasHeaders ? secIdx + 2 : secIdx + 1;

          for (let i = dataStartIdx; i < rRaw.length; i++) {
            const r = rRaw[i];
            if (clientsCol >= 0) {
              const c = (r[clientsCol] || '').toString().trim();
              if (c) importedRef.clients.add(c);
            }
            if (libellesCol >= 0) {
              const l = (r[libellesCol] || '').toString().trim();
              if (l) importedRef.libelles.add(l);
            }
            if (banquesCol >= 0) {
              const b = (r[banquesCol] || '').toString().trim();
              if (b) importedRef.banques.add(b);
            }
            if (paiementsCol >= 0) {
              const p = (r[paiementsCol] || '').toString().trim();
              if (p) importedRef.paiements.add(p);
            }
          }
        }
      }

      const refTotal = importedRef.clients.size + importedRef.libelles.size +
                       importedRef.banques.size + importedRef.paiements.size;

      // ============ 4. Rien trouvé ============
      if (importedJournal.length === 0 && importedAbos.length === 0 && refTotal === 0) {
        alert('Aucune donnée reconnue dans le fichier.\n\nVérifie qu\'il contient les feuilles "Journal", "Abonnements" et/ou "Référentiel".');
        ev.target.value = '';
        return;
      }

      // ============ 5. Décisions Ajouter / Remplacer ============
      let journalDecision = null, abosDecision = null, refDecision = null;

      if (importedJournal.length > 0) {
        if (state.journal.length > 0) {
          const add = confirm(
            '📒 JOURNAL\n\n' +
            'Fichier : ' + importedJournal.length + ' opérations\n' +
            'Existant : ' + state.journal.length + ' opérations\n\n' +
            'OK = AJOUTER les nouvelles\n' +
            'Annuler = REMPLACER le journal'
          );
          if (add) journalDecision = 'add';
          else {
            if (confirm('⚠️ Remplacer TOUTES les opérations du journal ?')) journalDecision = 'replace';
            else journalDecision = 'skip';
          }
        } else {
          journalDecision = 'add';
        }
      }

      if (importedAbos.length > 0) {
        if (state.abonnements.length > 0) {
          const add = confirm(
            '🔁 ABONNEMENTS\n\n' +
            'Fichier : ' + importedAbos.length + ' abonnements\n' +
            'Existant : ' + state.abonnements.length + ' abonnements\n\n' +
            'OK = AJOUTER les nouveaux\n' +
            'Annuler = REMPLACER les abonnements'
          );
          if (add) abosDecision = 'add';
          else {
            if (confirm('⚠️ Remplacer TOUS les abonnements ?')) abosDecision = 'replace';
            else abosDecision = 'skip';
          }
        } else {
          abosDecision = 'add';
        }
      }

      if (refTotal > 0) {
        const refSummary =
          '  • ' + importedRef.clients.size + ' clients\n' +
          '  • ' + importedRef.libelles.size + ' libellés\n' +
          '  • ' + importedRef.banques.size + ' banques\n' +
          '  • ' + importedRef.paiements.size + ' modes de paiement';

        if (state.referentiel.clients.length > 0) {
          const add = confirm(
            '📋 RÉFÉRENTIEL\n\n' +
            'Fichier :\n' + refSummary + '\n\n' +
            'OK = AJOUTER (union avec l\'existant)\n' +
            'Annuler = REMPLACER le référentiel'
          );
          if (add) refDecision = 'add';
          else {
            if (confirm('⚠️ Remplacer TOUT le référentiel (clients, libellés, banques, paiements) ?')) {
              refDecision = 'replace';
            } else {
              refDecision = 'skip';
            }
          }
        } else {
          refDecision = 'add';
        }
      }

      // ============ 6. Application ============
      let journalImported = 0, abosImported = 0, refAdded = 0;

      if (journalDecision === 'add') {
        state.journal = state.journal.concat(importedJournal);
        journalImported = importedJournal.length;
      } else if (journalDecision === 'replace') {
        state.journal = importedJournal;
        journalImported = importedJournal.length;
      }

      if (abosDecision === 'add') {
        state.abonnements = state.abonnements.concat(importedAbos);
        abosImported = importedAbos.length;
      } else if (abosDecision === 'replace') {
        state.abonnements = importedAbos;
        abosImported = importedAbos.length;
      }

      if (refDecision === 'add') {
        ['clients', 'libelles', 'banques', 'paiements'].forEach(key => {
          const existing = new Set(state.referentiel[key]);
          Array.from(importedRef[key]).forEach(v => {
            if (!existing.has(v)) {
              state.referentiel[key].push(v);
              refAdded++;
            }
          });
        });
      } else if (refDecision === 'replace') {
        state.referentiel.clients = Array.from(importedRef.clients);
        state.referentiel.libelles = Array.from(importedRef.libelles);
        state.referentiel.banques = Array.from(importedRef.banques);
        state.referentiel.paiements = Array.from(importedRef.paiements);
        refAdded = refTotal;
      }

      // ============ 7. Auto-bascule sur l'année importée ============
      const yearsFound = new Set();
      importedJournal.forEach(x => { if (x.date) yearsFound.add(yearOf(x.date)); });
      importedAbos.forEach(a => {
        const d = a.datePaiement || a.dateSouscription;
        if (d) yearsFound.add(yearOf(d));
      });
      if (yearsFound.size > 0 && !yearsFound.has(state.ui.year)) {
        state.ui.year = Math.max.apply(null, Array.from(yearsFound));
      }

      save();
      render();

      // Résumé final (n'affiche que les lignes non nulles)
      let summary = '✅ Import terminé\n\n';
      if (journalImported > 0) summary += '• ' + journalImported + ' opérations\n';
      if (abosImported > 0)    summary += '• ' + abosImported + ' abonnements\n';
      if (refAdded > 0)        summary += '• ' + refAdded + ' entrées de référentiel\n';
      summary += '\nVue : ' + state.ui.year;
      alert(summary);

    } catch (err) {
      console.error('[importExcel] erreur :', err);
      alert('Erreur lors de la lecture :\n\n' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
  ev.target.value = '';
}

// ============================================================
// INIT
// ============================================================
load();
render();