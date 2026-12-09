import type { HassEntity } from '../../../types/home-assistant';

export const AI_USAGE_INTEGRATION = 'dihor_ai_usage';

export interface UsageRow {
  entityId: string;
  provider: string;
  label: string;
  kind: string;
  percent?: number;
  resetsAt?: number;
  plan?: string;
}

export interface ProviderGroup {
  provider: string;
  plan?: string;
  rows: UsageRow[];
}

const KIND_ORDER: Record<string, number> = { session: 0, weekly: 1, monthly: 2, other: 3 };

export function toUsageRow(entityId: string, state: HassEntity | undefined): UsageRow | undefined {
  if (!state) return undefined;
  const attrs = state.attributes;
  const provider = typeof attrs.provider === 'string' && attrs.provider
    ? attrs.provider
    : entityId.replace(/^sensor\./, '').split('_')[0];
  const percent = Number.parseFloat(state.state);
  const resets = typeof attrs.resets_at === 'string' ? Date.parse(attrs.resets_at) : NaN;
  return {
    entityId,
    provider,
    label: typeof attrs.label === 'string' && attrs.label
      ? attrs.label
      : (attrs.friendly_name as string | undefined) || entityId,
    kind: typeof attrs.kind === 'string' ? attrs.kind : 'other',
    percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : undefined,
    resetsAt: Number.isFinite(resets) ? resets : undefined,
    plan: typeof attrs.plan === 'string' && attrs.plan ? attrs.plan : undefined,
  };
}

export function discoverUsageEntities(states: Record<string, HassEntity | undefined>): string[] {
  return Object.keys(states).filter(
    (id) => id.startsWith('sensor.') && states[id]?.attributes.integration === AI_USAGE_INTEGRATION
  );
}

export function groupUsageRows(rows: UsageRow[]): ProviderGroup[] {
  const groups = new Map<string, ProviderGroup>();
  for (const row of rows) {
    const group = groups.get(row.provider) ?? { provider: row.provider, rows: [] };
    group.plan = group.plan ?? row.plan;
    group.rows.push(row);
    groups.set(row.provider, group);
  }
  for (const group of groups.values()) {
    group.rows.sort((a, b) =>
      (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || a.label.localeCompare(b.label)
    );
  }
  const order = ['claude', 'codex'];
  return [...groups.values()].sort((a, b) => {
    const ia = order.indexOf(a.provider);
    const ib = order.indexOf(b.provider);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.provider.localeCompare(b.provider);
  });
}

/** "45m", "3h 12m", "2d 5h"; undefined when the time has passed or is unknown. */
export function formatCountdown(resetsAt: number | undefined, now: number): string | undefined {
  if (resetsAt === undefined) return undefined;
  const totalMinutes = Math.ceil((resetsAt - now) / 60000);
  if (totalMinutes <= 0) return undefined;
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}

export function usageLevel(percent: number | undefined): 'ok' | 'warn' | 'high' | 'unknown' {
  if (percent === undefined) return 'unknown';
  if (percent >= 85) return 'high';
  if (percent >= 60) return 'warn';
  return 'ok';
}
