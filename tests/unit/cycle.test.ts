import { describe, expect, it } from 'vitest';
import {
  dayActions,
  dayCount,
  dayKind,
  firstWeekday,
  monthGrid,
  parseDay,
  parseEvents,
  resolveCalendars,
  summarize,
  todayIn,
  toIso,
  upcomingEvents,
  type CycleData,
} from '../../src/cards/cycle/cycle-utils';

const day = (iso: string) => parseDay(iso)!;
const range = (start: string, end: string) => ({ start: day(start), end: day(end) });
const data: CycleData = {
  recorded: [range('2026-02-01', '2026-02-05'), range('2026-03-01', '2026-03-05')],
  predicted: [range('2026-03-29', '2026-04-02'), range('2026-04-26', '2026-04-30')],
  fertile: [range('2026-03-10', '2026-03-14'), range('2026-03-16', '2026-03-16')],
  ovulation: [range('2026-03-15', '2026-03-15')],
};

describe('cycle card helpers', () => {
  it('converts days across DST and uses the Home Assistant time zone', () => {
    expect(day('2026-03-30') - day('2026-03-28')).toBe(2);
    expect(toIso(day('2028-02-28') + 1)).toBe('2028-02-29');
    const now = new Date('2026-12-31T23:30:00Z');
    expect(toIso(todayIn('Europe/Warsaw', now))).toBe('2027-01-01');
    expect(toIso(todayIn('America/New_York', now))).toBe('2026-12-31');
  });

  it('parses all-day events with exclusive ends and ignores malformed ones', () => {
    expect(parseEvents([
      { start: { date: '2026-03-01' }, end: { date: '2026-03-06' } },
      { start: { date: '2026-02-01' }, end: { date: '2026-02-06' } },
      { start: { dateTime: '2026-03-01T10:00:00Z' }, end: {} },
      null,
    ])).toEqual(data.recorded);
    expect(parseEvents(undefined)).toEqual([]);
  });

  it('finds calendars of the integration and respects overrides', () => {
    const states = { 'calendar.other_recorded_periods': {}, 'calendar.zoe_recorded_periods': {} };
    const registry = { 'calendar.other_recorded_periods': { platform: 'local_calendar' }, 'calendar.zoe_recorded_periods': { platform: 'menstruation' } };
    expect(resolveCalendars(states, registry, {})).toEqual({
      recorded: 'calendar.zoe_recorded_periods',
      predicted: 'calendar.zoe_predicted_periods',
      fertile: 'calendar.zoe_fertility_estimates',
      ovulation: 'calendar.zoe_ovulation_estimates',
    });
    expect(resolveCalendars({}, {}, { recorded: 'calendar.a', predicted: 'calendar.b' })?.predicted).toBe('calendar.b');
    expect(resolveCalendars({}, {}, {})).toBeUndefined();
  });

  it.each([
    ['2026-03-03', 'period'],
    ['2026-03-07', 'follicular'],
    ['2026-03-12', 'fertile'],
    ['2026-03-15', 'ovulation'],
    ['2026-03-20', 'luteal'],
    ['2026-03-29', 'luteal'],
    ['2026-03-31', 'late'],
    ['2026-06-01', 'stale'],
    ['2026-01-01', 'empty'],
  ])('reports the phase on %s as %s', (iso, phase) => {
    expect(summarize(data, day(iso)).phase).toBe(phase);
  });

  it('counts cycle days and keeps the expected date after a missed prediction', () => {
    expect(summarize(data, day('2026-03-07'))).toMatchObject({ cycleDay: 7, cycleLength: 28, periodLength: 5, ovulationDay: 15, daysUntil: 22 });
    // The integration already predicts the following cycle here.
    const rolled = { ...data, predicted: [range('2026-04-26', '2026-04-30'), range('2026-05-24', '2026-05-28')] };
    expect(summarize(rolled, day('2026-04-05'))).toMatchObject({ phase: 'late', daysUntil: -7, nextStart: day('2026-03-29') });
  });

  it('lists the nearest events and joins the fertile window around ovulation', () => {
    const next = day('2026-03-29');
    const period = { kind: 'period', start: next, end: next };
    const ovulation = { kind: 'ovulation', ...range('2026-03-15', '2026-03-15') };
    const fertile = { kind: 'fertile', ...range('2026-03-10', '2026-03-16') };
    expect(upcomingEvents(data, day('2026-03-07'), next)).toEqual([fertile, ovulation, period]);
    expect(upcomingEvents(data, day('2026-03-16'), next)).toEqual([fertile, period]);
    expect(upcomingEvents(data, day('2026-03-17'), next)).toEqual([period]);
    expect(upcomingEvents({ ...data, fertile: [], ovulation: [] }, day('2026-03-07'), next)).toEqual([period]);
    expect(upcomingEvents(data, day('2026-03-07'), undefined)).toEqual([]);
  });

  it('gives recorded days priority', () => {
    expect(dayKind(day('2026-03-05'), data)).toBe('period');
    expect(dayKind(day('2026-03-29'), data)).toBe('predicted');
    expect(dayKind(day('2026-03-15'), data)).toBe('ovulation');
    expect(dayKind(day('2026-03-20'), data)).toBeUndefined();
  });

  it('offers only valid record changes', () => {
    const today = day('2026-03-31');
    const actions = (iso: string) => dayActions(day(iso), today, data.recorded);
    expect(actions('2026-03-31')).toEqual({ canStart: true, endRecord: undefined, deleteRecord: undefined });
    expect(actions('2026-03-07')).toMatchObject({ canStart: false, endRecord: data.recorded[1], deleteRecord: undefined });
    expect(actions('2026-03-03')).toMatchObject({ canStart: false, endRecord: data.recorded[1], deleteRecord: data.recorded[1] });
    expect(actions('2026-03-05').endRecord).toBeUndefined();
    expect(actions('2026-02-27').canStart).toBe(false);
    expect(actions('2026-04-01')).toEqual({ canStart: false });
  });

  it('builds month grids and day labels', () => {
    const march = monthGrid(2026, 2, 1);
    expect(march).toHaveLength(42);
    expect(march.indexOf(day('2026-03-01'))).toBe(6);
    expect(monthGrid(2026, 1, 0)).toHaveLength(28);
    expect(firstWeekday('language', 'pl')).toBe(1);
    expect(firstWeekday('language', 'en')).toBe(0);
    expect(firstWeekday('saturday', 'pl')).toBe(6);
    expect([dayCount(1, true), dayCount(2, true), dayCount(1, false)]).toEqual(['1 dzień', '2 dni', '1 day']);
  });
});
