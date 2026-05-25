:root {
  color-scheme: light;
  --bg: #f4f6f8;
  --panel: #ffffff;
  --text: #17202a;
  --muted: #627084;
  --line: #d7dde6;
  --accent: #0f766e;
  --warn: #b45309;
  --danger: #b91c1c;
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #101418;
  --panel: #171d23;
  --text: #eef2f6;
  --muted: #a4afbd;
  --line: #2d3743;
  --accent: #2dd4bf;
  --warn: #f59e0b;
  --danger: #fb7185;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  background: var(--bg);
  color: var(--text);
}

button, input, select, textarea {
  font: inherit;
}

button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  border-radius: 6px;
  background: var(--accent);
  color: #fff;
  padding: 10px 14px;
  cursor: pointer;
}

.icon-button {
  width: 38px;
  height: 38px;
  justify-content: center;
  padding: 0;
}

.shell {
  max-width: 1380px;
  margin: 0 auto;
  padding: 24px;
}

.topbar, .top-actions, .toolbar, .layout, .drawer-actions {
  display: flex;
  gap: 14px;
}

.topbar {
  justify-content: space-between;
  align-items: center;
}

.eyebrow {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
}

h1, h2 {
  margin: 4px 0 12px;
  letter-spacing: 0;
}

.active-dot {
  color: var(--accent);
  font-weight: 700;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin: 18px 0;
}

.summary-card, .panel, .login-panel {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 8px;
}

.summary-card {
  padding: 16px;
}

.summary-card span {
  color: var(--muted);
}

.summary-card strong {
  display: block;
  font-size: 30px;
  margin-top: 6px;
}

.summary-card.warn strong {
  color: var(--warn);
}

.toolbar {
  align-items: center;
  margin-bottom: 10px;
}

select, input, textarea {
  min-height: 38px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--panel);
  color: var(--text);
  padding: 8px 10px;
}

.search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--panel);
}

.search input {
  border: 0;
  min-width: 260px;
}

.notice {
  color: var(--muted);
}

.layout {
  align-items: flex-start;
}

.topology {
  width: 340px;
  flex: 0 0 340px;
}

.panel {
  padding: 16px;
}

.table-panel {
  flex: 1;
  overflow: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

th, td {
  border-bottom: 1px solid var(--line);
  padding: 10px 8px;
  text-align: left;
  white-space: nowrap;
}

tbody tr {
  cursor: pointer;
}

tbody tr:hover {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}

.pill {
  display: inline-block;
  border-radius: 999px;
  padding: 3px 8px;
  font-size: 12px;
  font-weight: 700;
  background: #e5e7eb;
  color: #111827;
}

.pill.unknown {
  background: #fef3c7;
  color: #92400e;
}

.subnet {
  border-left: 2px solid var(--line);
  padding-left: 14px;
  margin-bottom: 18px;
}

.router-node {
  font-weight: 800;
  margin-bottom: 10px;
}

.router-node small {
  display: block;
  color: var(--muted);
  font-weight: 500;
}

.device-nodes {
  display: grid;
  gap: 8px;
}

.device-node {
  justify-content: flex-start;
  background: transparent;
  color: var(--text);
  border: 1px solid var(--line);
}

.device-node.unknown {
  border-color: var(--warn);
}

.drawer {
  position: fixed;
  right: 0;
  top: 0;
  width: min(440px, 100vw);
  height: 100vh;
  background: var(--panel);
  border-left: 1px solid var(--line);
  padding: 22px;
  box-shadow: -12px 0 28px rgba(0, 0, 0, 0.18);
  overflow: auto;
}

.close, .secondary {
  background: transparent;
  color: var(--text);
  border: 1px solid var(--line);
}

label {
  display: grid;
  gap: 7px;
  margin: 12px 0;
  font-weight: 700;
}

textarea {
  min-height: 110px;
}

.auth-screen {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
}

.login-panel {
  width: min(440px, 100%);
  padding: 24px;
}

.theme-float {
  position: fixed;
  top: 18px;
  right: 18px;
}

.error {
  color: var(--danger);
}

@media (max-width: 900px) {
  .summary-grid, .layout {
    grid-template-columns: 1fr;
    display: grid;
  }

  .topology {
    width: 100%;
    flex-basis: auto;
  }

  .toolbar, .topbar {
    align-items: stretch;
    flex-direction: column;
  }
}
