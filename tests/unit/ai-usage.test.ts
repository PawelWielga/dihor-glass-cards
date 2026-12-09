import { describe, expect, it } from 'vitest';
import {
  discoverUsageEntities,
  formatCountdown,
  groupUsageRows,
  toUsageRow,
  usageLevel,
} from '../../src/cards/ai-usage/ai-usage-utils';

const sensor = (state: string, attributes: Record<string, unknown>) => ({ state, attributes });

describe('AI usage card helpers', () => {
  it('formats countdowns', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(formatCountdown(now + 45 * 60000, now)).toBe('45m');
    expect(formatCountdown(now + (3 * 60 + 12) * 60000, now)).toBe('3h 12m');
    expect(formatCountdown(now + (2 * 1440 + 5 * 60) * 60000, now)).toBe('2d 5h');
    expect(formatCountdown(now - 1000, now)).toBeUndefined();
    expect(formatCountdown(undefined, now)).toBeUndefined();
  });

  it('maps levels', () => {
    expect(usageLevel(10)).toBe('ok');
    expect(usageLevel(60)).toBe('warn');
    expect(usageLevel(85)).toBe('high');
    expect(usageLevel(undefined)).toBe('unknown');
  });

  it('discovers, parses and groups sensors', () => {
    const states = {
      'sensor.codex_weekly': sensor('48', { integration: 'dihor_ai_usage', provider: 'codex', label: 'Weekly', kind: 'weekly' }),
      'sensor.claude_weekly': sensor('64.5', { integration: 'dihor_ai_usage', provider: 'claude', label: 'Weekly', kind: 'weekly', plan: 'Max' }),
      'sensor.claude_5h': sensor('unavailable', { integration: 'dihor_ai_usage', provider: 'claude', label: '5h', kind: 'session', resets_at: '2026-01-01T05:00:00+00:00' }),
      'sensor.other': sensor('1', {}),
    };
    const ids = discoverUsageEntities(states);
    expect(ids.sort()).toEqual(['sensor.claude_5h', 'sensor.claude_weekly', 'sensor.codex_weekly']);

    const rows = ids.map((id) => toUsageRow(id, states[id as keyof typeof states])!);
    const groups = groupUsageRows(rows);
    expect(groups.map((g) => g.provider)).toEqual(['claude', 'codex']);
    expect(groups[0].plan).toBe('Max');
    expect(groups[0].rows.map((r) => r.label)).toEqual(['5h', 'Weekly']);
    expect(groups[0].rows[0].percent).toBeUndefined();
    expect(groups[0].rows[0].resetsAt).toBe(Date.UTC(2026, 0, 1, 5));
    expect(groups[0].rows[1].percent).toBe(64.5);
  });
});
