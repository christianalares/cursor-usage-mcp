import type { UsageSnapshot } from './types.js';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clampPct(used: number, limit: number): number {
  if (limit <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (used / limit) * 100));
}

export function buildUsageChartHtml(snapshot: UsageSnapshot): string {
  const dataJson = JSON.stringify(snapshot);
  const title = escapeHtml(snapshot.plan ?? 'Cursor usage');
  const sourceLabel = escapeHtml(snapshot.source);
  const updated = escapeHtml(snapshot.updatedAt);
  const notes = snapshot.notes ? escapeHtml(snapshot.notes) : '';

  const inc = snapshot.included;
  const incPct = inc ? clampPct(inc.usedUsd, inc.limitUsd) : 0;
  const incDetail =
    inc !== undefined
      ? `${inc.usedUsd.toFixed(2)} / ${inc.limitUsd.toFixed(2)} USD`
      : '—';

  const meters = snapshot.meters ?? [];
  const series = snapshot.series ?? [];

  const meterRows = meters
    .map((m) => {
      const pct =
        m.limit !== undefined && m.limit > 0 ? clampPct(m.used, m.limit) : null;
      const bar =
        pct !== null
          ? `<div class="bar"><span style="width:${pct.toFixed(1)}%"></span></div>`
          : `<div class="bar bar-na"><span style="width:0%"></span></div>`;
      const sub =
        m.limit !== undefined
          ? `${m.used}${m.unit} / ${m.limit}${m.unit}`
          : `${m.used}${m.unit}`;
      return `<div class="meter">
        <div class="meter-head"><strong>${escapeHtml(m.label)}</strong><span>${escapeHtml(sub)}</span></div>
        ${bar}
      </div>`;
    })
    .join('');

  const spark =
    series.length > 0
      ? (() => {
          const w = 320;
          const h = 80;
          const pad = 6;
          const vals = series.map((p) => p.value);
          const min = Math.min(...vals);
          const max = Math.max(...vals);
          const span = max - min || 1;
          const innerW = w - pad * 2;
          const innerH = h - pad * 2;
          const pts = series.map((p, i) => {
            const x = pad + (i / Math.max(1, series.length - 1)) * innerW;
            const y = pad + innerH - ((p.value - min) / span) * innerH;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          });
          return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
            <polyline fill="none" stroke="currentColor" stroke-width="2" points="${pts.join(' ')}" />
          </svg>
          <div class="spark-labels">${series
            .map((p) => `<span>${escapeHtml(p.t.slice(5))}</span>`)
            .join('')}</div>`;
        })()
      : '<p class="muted">No time series — add a <code>series</code> array in your JSON.</p>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #0f1115;
      --fg: #e8eaed;
      --muted: #9aa0a6;
      --card: #1a1d24;
      --accent: #3b82f6;
      --bar-bg: #2a2f3a;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f6f7f9;
        --fg: #111827;
        --muted: #6b7280;
        --card: #ffffff;
        --bar-bg: #e5e7eb;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 14px 16px 20px;
      background: var(--bg);
      color: var(--fg);
      font-size: 14px;
      line-height: 1.45;
    }
    h1 { font-size: 1.15rem; margin: 0 0 10px; font-weight: 600; }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 14px;
    }
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--bar-bg);
      color: var(--fg);
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .card {
      background: var(--card);
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 12px;
      border: 1px solid color-mix(in oklab, var(--fg) 12%, transparent);
    }
    .row-main {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      margin-bottom: 8px;
    }
    .big { font-size: 1.25rem; font-weight: 600; }
    .bar {
      height: 10px;
      border-radius: 999px;
      background: var(--bar-bg);
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, var(--accent), #60a5fa);
    }
    .bar-na { opacity: 0.45; }
    .meter { margin-top: 10px; }
    .meter-head {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin-bottom: 4px;
      color: var(--muted);
    }
    .meter-head strong { color: var(--fg); font-weight: 500; }
    .spark {
      width: 100%;
      height: auto;
      color: var(--accent);
      margin-top: 4px;
    }
    .spark-labels {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: var(--muted);
      margin-top: 4px;
    }
    .muted { color: var(--muted); font-size: 12px; margin: 6px 0 0; }
    code { font-size: 11px; }
    .notes { font-size: 12px; color: var(--muted); margin-top: 8px; }
    button.refresh {
      margin-top: 10px;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid color-mix(in oklab, var(--fg) 20%, transparent);
      background: var(--card);
      color: var(--fg);
      cursor: pointer;
      font-size: 13px;
    }
    button.refresh:hover { filter: brightness(1.08); }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="meta">
    <span class="pill">${sourceLabel}</span>
    <span>Updated <time datetime="${updated}">${updated}</time></span>
  </div>
  <div class="card">
    <div class="row-main">
      <span>${inc ? escapeHtml(inc.label ?? 'Included usage') : 'Included usage'}</span>
      <span class="big">${escapeHtml(incDetail)}</span>
    </div>
    ${
      inc
        ? `<div class="bar" title="${incPct.toFixed(1)}%"><span style="width:${incPct.toFixed(1)}%"></span></div>`
        : `<p class="muted">Add <code>included.usedUsd</code> and <code>included.limitUsd</code> to your JSON.</p>`
    }
  </div>
  ${
    meters.length > 0
      ? `<div class="card"><div class="row-main"><span>Other meters</span></div>${meterRows}</div>`
      : ''
  }
  <div class="card">
    <div class="row-main"><span>Usage over time</span></div>
    ${spark}
  </div>
  ${notes ? `<p class="notes">${notes}</p>` : ''}
  <button type="button" class="refresh" id="refresh">Refresh from server</button>
  <script>
    const USAGE_SNAPSHOT = ${dataJson};
    document.getElementById('refresh').addEventListener('click', function () {
      var msg = {
        type: 'tool',
        payload: { toolName: 'show_cursor_usage', params: {} }
      };
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, '*');
      }
    });
  </script>
</body>
</html>`;
}
