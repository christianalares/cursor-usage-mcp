import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import type { UsageSnapshot } from './types.js';

function isoNow(): string {
  return new Date().toISOString();
}

function demoSnapshot(): UsageSnapshot {
  const days: { t: string; value: number }[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    days.push({
      t: d.toISOString().slice(0, 10),
      value: Math.round((0.3 + Math.sin(i / 2) * 0.2 + i * 0.05) * 10) / 10,
    });
  }
  return {
    source: 'demo',
    updatedAt: isoNow(),
    plan: 'Example (configure real data)',
    included: {
      usedUsd: 6.25,
      limitUsd: 20,
      label: 'Included API usage (example)',
    },
    meters: [
      { id: 'tab', label: 'Tab', used: 62, limit: 100, unit: '%' },
      { id: 'agent', label: 'Agent', used: 38, limit: 100, unit: '%' },
    ],
    series: days,
    notes:
      'No CURSOR_USAGE_JSON or file configured — showing placeholder data. Set CURSOR_USAGE_JSON in mcp.json env, or pass JSON via the tool argument.',
  };
}

function parseSnapshot(raw: unknown, source: UsageSnapshot['source']): UsageSnapshot {
  if (raw === null || typeof raw !== 'object') {
    throw new Error('Usage payload must be a JSON object');
  }
  const o = raw as Record<string, unknown>;
  const includedRaw = o.included;
  let included: UsageSnapshot['included'];
  if (includedRaw && typeof includedRaw === 'object') {
    const inc = includedRaw as Record<string, unknown>;
    const usedUsd = Number(inc.usedUsd);
    const limitUsd = Number(inc.limitUsd);
    if (Number.isFinite(usedUsd) && Number.isFinite(limitUsd)) {
      included = {
        usedUsd,
        limitUsd,
        label: typeof inc.label === 'string' ? inc.label : undefined,
      };
    }
  }
  const metersRaw = o.meters;
  const meters: UsageSnapshot['meters'] = [];
  if (Array.isArray(metersRaw)) {
    for (const m of metersRaw) {
      if (!m || typeof m !== 'object') {
        continue;
      }
      const row = m as Record<string, unknown>;
      const id = typeof row.id === 'string' ? row.id : `m${meters.length}`;
      const label = typeof row.label === 'string' ? row.label : id;
      const used = Number(row.used);
      const limit = row.limit === undefined ? undefined : Number(row.limit);
      const unit = typeof row.unit === 'string' ? row.unit : '';
      if (Number.isFinite(used)) {
        meters.push({
          id,
          label,
          used,
          limit: limit !== undefined && Number.isFinite(limit) ? limit : undefined,
          unit,
        });
      }
    }
  }
  const seriesRaw = o.series;
  const series: UsageSnapshot['series'] = [];
  if (Array.isArray(seriesRaw)) {
    for (const p of seriesRaw) {
      if (!p || typeof p !== 'object') {
        continue;
      }
      const pt = p as Record<string, unknown>;
      const t = typeof pt.t === 'string' ? pt.t : '';
      const value = Number(pt.value);
      if (t && Number.isFinite(value)) {
        series.push({
          t,
          value,
          label: typeof pt.label === 'string' ? pt.label : undefined,
        });
      }
    }
  }
  return {
    source,
    updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : isoNow(),
    plan: typeof o.plan === 'string' ? o.plan : undefined,
    included,
    meters: meters.length > 0 ? meters : undefined,
    series: series.length > 0 ? series : undefined,
    notes: typeof o.notes === 'string' ? o.notes : undefined,
  };
}

export async function loadUsageSnapshot(options: {
  overrideJson?: string | undefined;
}): Promise<UsageSnapshot> {
  if (options.overrideJson !== undefined && options.overrideJson.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(options.overrideJson);
      return parseSnapshot(parsed, 'tool');
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      throw new Error(`Invalid override JSON: ${err}`);
    }
  }

  const fromEnv = process.env.CURSOR_USAGE_JSON;
  if (fromEnv !== undefined && fromEnv.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(fromEnv);
      return parseSnapshot(parsed, 'env');
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      throw new Error(`CURSOR_USAGE_JSON is not valid JSON: ${err}`);
    }
  }

  const pathEnv = process.env.CURSOR_USAGE_JSON_PATH;
  const defaultPath = resolve(homedir(), '.cursor', 'cursor-usage.json');
  const filePath = pathEnv && pathEnv.trim() !== '' ? resolve(pathEnv) : defaultPath;
  try {
    const text = await readFile(filePath, 'utf8');
    const parsed: unknown = JSON.parse(text);
    return parseSnapshot(parsed, 'file');
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    if (err.code === 'ENOENT') {
      // fall through
    } else if (e instanceof SyntaxError) {
      throw new Error(`Usage file at ${filePath} is not valid JSON: ${e.message}`);
    } else {
      throw new Error(`Could not read usage file ${filePath}: ${String(e)}`);
    }
  }

  const url = process.env.CURSOR_USAGE_URL;
  if (url !== undefined && url.trim() !== '') {
    const token = process.env.CURSOR_USAGE_BEARER_TOKEN;
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (token !== undefined && token !== '') {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`CURSOR_USAGE_URL returned ${res.status} ${res.statusText}`);
    }
    const parsed: unknown = await res.json();
    return parseSnapshot(parsed, 'url');
  }

  return demoSnapshot();
}
