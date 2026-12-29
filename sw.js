:root {
  --primary: #1a56db;
  --primary-dark: #1e40af;
  --success: #059669;
  --danger: #dc2626;
  --warning: #d97706;
  --bg: #f8fafc;
  --surface: #ffffff;
  --text: #0f172a;
  --text-muted: #64748b;
  --border: #e2e8f0;
  --radius: 12px;
  --shadow: 0 1px 3px rgba(0,0,0,.06);
}

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html, body {
  margin: 0; padding: 0; height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: var(--bg); color: var(--text);
  font-size: 15px;
  -webkit-font-smoothing: antialiased;
}

#app { height: 100vh; display: flex; flex-direction: column; overflow: hidden; }

.app-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; padding-top: calc(14px + env(safe-area-inset-top));
  background: var(--surface); border-bottom: 1px solid var(--border);
  position: sticky; top: 0; z-index: 10;
}
.app-header h1 { margin: 0; font-size: 18px; font-weight: 700; }
.app-header button {
  background: var(--primary); color: white; border: 0;
  width: 40px; height: 40px; border-radius: 50%; font-size: 22px;
  cursor: pointer; box-shadow: var(--shadow);
}

.scroll-area { flex: 1; overflow-y: auto; padding: 12px 16px 90px; -webkit-overflow-scrolling: touch; }

.month-scroller {
  display: flex; gap: 6px; overflow-x: auto; padding: 10px 16px;
  background: var(--surface); border-bottom: 1px solid var(--border);
  -webkit-overflow-scrolling: touch; scrollbar-width: none;
}
.month-scroller::-webkit-scrollbar { display: none; }
.month-chip {
  flex: 0 0 auto; padding: 6px 12px; border-radius: 20px;
  border: 1px solid var(--border); background: var(--surface);
  color: var(--text-muted); font-size: 13px; font-weight: 500; cursor: pointer;
}
.month-chip.active { background: var(--primary); color: white; border-color: var(--primary); }

.stats-row {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
  margin: 12px 0;
}
.stat {
  background: var(--surface); border-radius: var(--radius);
  padding: 10px 12px; box-shadow: var(--shadow);
}
.stat span { display: block; font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: .5px; }
.stat strong { display: block; font-size: 16px; margin-top: 2px; }
.stat.recette strong { color: var(--success); }
.stat.depense strong { color: var(--danger); }

input[type="search"], input[type="text"], input[type="number"], input[type="date"], select, textarea {
  width: 100%; padding: 10px 12px; border: 1px solid var(--border);
  border-radius: var(--radius); font-size: 15px; background: var(--surface);
  font-family: inherit; color: var(--text);
}
input[type="search"] { margin-bottom: 10px; }
input:focus, select:focus, textarea:focus { outline: 2px solid var(--primary); outline-offset: -1px; }

.list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }

.card {
  background: var(--surface); border-radius: var(--radius);
  padding: 12px 14px; box-shadow: var(--shadow);
  cursor: pointer; transition: transform .1s;
  border-left: 3px solid transparent;
}
.card:active { transform: scale(.99); }
.card-top { display: flex; justify-content: space-between; align-items: baseline; }
.card-date { font-size: 12px; color: var(--text-muted); }
.card-amount { font-size: 15px; font-weight: 700; }
.card-amount.in { color: var(--success); }
.card-amount.out { color: var(--danger); }
.card-client { font-weight: 600; margin-top: 4px; font-size: 14px; }
.card-nature { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
.badge {
  display: inline-block; padding: 2px 8px; border-radius: 10px;
  font-size: 10px; font-weight: 600; margin-top: 6px;
  background: #fef3c7; color: #92400e;
}

.empty { text-align: center; color: var(--text-muted); padding: 40px 20px; }

/* Modal */
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,.5);
  display: none; z-index: 100; align-items: flex-end; justify-content: center;
}
.modal-overlay.open { display: flex; }
.modal {
  background: var(--surface); width: 100%; max-width: 600px;
  border-radius: 20px 20px 0 0; max-height: 92vh;
  display: flex; flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
}
.modal header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 20px; border-bottom: 1px solid var(--border);
}
.modal header h2 { margin: 0; font-size: 17px; }
.modal header button {
  background: transparent; border: 0; font-size: 22px; color: var(--text-muted); cursor: pointer;
}
.modal form { padding: 16px 20px; overflow-y: auto; flex: 1; }
.modal label { display: block; margin-bottom: 12px; font-size: 13px; color: var(--text-muted); font-weight: 500; }
.modal label input, .modal label select, .modal label textarea { margin-top: 4px; }
.two-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.actions { display: flex; gap: 8px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border); }
.actions button { flex: 1; padding: 12px; border-radius: var(--radius); font-size: 15px; font-weight: 600; border: 0; cursor: pointer; }
.actions button[type="button"] { background: var(--bg); color: var(--text); }
.actions button[type="submit"] { background: var(--primary); color: white; }
.btn-delete { background: var(--danger) !important; color: white !important; }

/* Bottom nav */
.bottom-nav {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: grid; grid-template-columns: repeat(5, 1fr);
  background: var(--surface); border-top: 1px solid var(--border);
  padding-bottom: env(safe-area-inset-bottom);
  z-index: 20;
}
.bottom-nav button {
  background: transparent; border: 0; padding: 8px 4px 10px;
  font-size: 11px; color: var(--text-muted); cursor: pointer;
  display: flex; flex-direction: column; align-items: center; gap: 2px;
}
.bottom-nav button .icon { font-size: 20px; }
.bottom-nav button.active { color: var(--primary); }

/* Stats */
.section-title { font-size: 13px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin: 20px 0 8px; letter-spacing: .5px; }
.kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.kpi { background: var(--surface); border-radius: var(--radius); padding: 14px; box-shadow: var(--shadow); }
.kpi span { font-size: 11px; color: var(--text-muted); text-transform: uppercase; }
.kpi strong { display: block; font-size: 18px; margin-top: 4px; }
.kpi.big { grid-column: 1 / -1; }
.kpi.good strong { color: var(--success); }
.kpi.bad strong { color: var(--danger); }

.bar-chart { display: flex; align-items: flex-end; gap: 4px; height: 120px; padding: 10px 0; }
.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; }
.bar { width: 100%; max-width: 22px; background: var(--primary); border-radius: 3px 3px 0 0; min-height: 2px; }
.bar-col .label { font-size: 9px; color: var(--text-muted); margin-top: 4px; }

.payment-bar { display: flex; align-items: center; gap: 8px; padding: 8px 0; }
.payment-bar .name { flex: 0 0 110px; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.payment-bar .track { flex: 1; background: var(--bg); border-radius: 6px; height: 20px; position: relative; overflow: hidden; }
.payment-bar .fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--primary); border-radius: 6px; }
.payment-bar .pct { flex: 0 0 45px; text-align: right; font-size: 12px; font-weight: 600; }

.ref-list { display: flex; flex-wrap: wrap; gap: 6px; }
.ref-item {
  padding: 6px 10px; background: var(--surface); border-radius: 16px;
  border: 1px solid var(--border); font-size: 13px; display: flex; gap: 6px; align-items: center;
}
.ref-item button { background: transparent; border: 0; color: var(--danger); font-size: 16px; cursor: pointer; padding: 0 2px; }
.add-ref { display: flex; gap: 6px; margin-top: 8px; }
.add-ref input { flex: 1; }
.add-ref button { padding: 10px 16px; background: var(--primary); color: white; border: 0; border-radius: var(--radius); cursor: pointer; font-weight: 600; }

.settings-btn { display: block; width: 100%; padding: 14px; margin: 6px 0; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--border); font-size: 15px; cursor: pointer; text-align: left; }
.settings-btn.danger { color: var(--danger); border-color: var(--danger); }
.year-sel {
  font-size: 14px;
  font-weight: 500;
  padding: 3px 6px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--primary);
  margin-left: 6px;
  cursor: pointer;
  font-family: inherit;
}
.year-sel:focus { outline: 2px solid var(--primary); }
.year-comparison {
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;
  margin-bottom: 6px;
}
.year-row {
  display: grid;
  grid-template-columns: 56px 1fr 1fr 1fr;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  font-size: 13px;
  cursor: pointer;
  align-items: center;
  gap: 4px;
}
.year-row:last-child { border-bottom: 0; }
.year-row.header {
  background: var(--bg);
  font-size: 10px;
  color: var(--text-muted);
  text-transform: uppercase;
  font-weight: 600;
  cursor: default;
  letter-spacing: .3px;
}
.year-row:not(.header):active { background: var(--bg); }
.year-row.current { background: #eff6ff; }
.year-row .year-cell { text-align: right; }
.year-row .year-cell.year { text-align: left; font-weight: 700; font-size: 15px; }
.year-row .year-cell.good { color: var(--success); }
.year-row .year-cell.bad { color: var(--danger); }
.filters-panel {
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  margin-bottom: 10px;
  overflow: hidden;
}
.filters-panel summary {
  padding: 10px 14px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  list-style: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.filters-panel summary::-webkit-details-marker { display: none; }
.filters-panel summary::after { content: '▾'; font-size: 12px; }
.filters-panel[open] summary::after { content: '▴'; }
.filters-panel summary .badge-count {
  background: var(--primary); color: white;
  font-size: 10px; padding: 1px 7px; border-radius: 10px; margin-left: 8px;
}
.filters-grid {
  padding: 10px 14px 14px;
  display: grid; gap: 8px;
}
.filters-grid select { font-size: 14px; padding: 8px 10px; }
.filters-reset {
  background: transparent; border: 1px solid var(--border);
  color: var(--text-muted); padding: 6px 12px; border-radius: 8px;
  font-size: 12px; cursor: pointer; margin-top: 4px;
}
.chart-card {
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 12px;
  margin-bottom: 12px;
  animation: fadeIn .35s ease;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: none; }
}
.chart-legend {
  display: flex; justify-content: center; gap: 16px;
  font-size: 11px; color: var(--text-muted);
  margin-bottom: 8px; flex-wrap: wrap;
}
.chart-legend span { display: flex; align-items: center; gap: 5px; font-weight: 500; }
.chart-legend i {
  width: 11px; height: 11px; border-radius: 2px; display: inline-block;
}
.donut-legend {
  display: flex; flex-direction: column; gap: 6px;
  margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border);
}
.donut-legend-item {
  display: flex; align-items: center; gap: 8px; font-size: 12px;
}
.donut-legend-item i {
  width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
}
.donut-legend-item span {
  flex: 1; color: var(--text);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.donut-legend-item strong { color: var(--text); font-weight: 600; }
.badge.badge-success { background: #d1fae5; color: #065f46; }
.badge.badge-warning { background: #fef3c7; color: #92400e; }
.badge.badge-danger  { background: #fee2e2; color: #991b1b; }
.badge.badge-info    { background: #dbeafe; color: #1e40af; }
.badge.badge-gray    { background: #f1f5f9; color: #475569; }

.alert-box {
  padding: 10px 14px;
  border-radius: var(--radius);
  font-size: 13px;
  border-left: 3px solid;
  margin-bottom: 8px;
}
.alert-box.alert-danger  { background: #fee2e2; border-color: #dc2626; color: #991b1b; }
.alert-box.alert-warning { background: #fef3c7; border-color: #d97706; color: #92400e; }

.abo-progress {
  margin-top: 6px;
  height: 4px;
  background: var(--bg);
  border-radius: 2px;
  overflow: hidden;
}
.abo-progress-fill {
  height: 100%;
  transition: width .3s ease;
}
