/** Calendar days are plain integers (days since 1970-01-01), so DST and time zones cannot shift them. */
export interface DayRange {
  start: number;
  /** Inclusive. */
  end: number;
}

export interface CycleData {
  recorded: DayRange[];
  predicted: DayRange[];
  fertile: DayRange[];
  ovulation: DayRange[];
}

export type CalendarKey = keyof CycleData;
export type CalendarIds = Record<CalendarKey, string>;
export type DayKind = 'period' | 'predicted' | 'ovulation' | 'fertile';
export type Phase = 'empty' | 'stale' | 'period' | 'late' | 'ovulation' | 'fertile' | 'follicular' | 'luteal';

export interface CycleSummary {
  phase: Phase;
  cycleDay?: number;
  cycleLength?: number;
  periodLength?: number;
  ovulationDay?: number;
  nextStart?: number;
  /** Negative once the expected date has passed. */
  daysUntil?: number;
}

export interface UpcomingEvent {
  kind: 'fertile' | 'ovulation' | 'period';
  start: number;
  end: number;
}

export interface DayActions {
  canStart: boolean;
  /** Record that would end on the selected day. */
  endRecord?: DayRange;
  deleteRecord?: DayRange;
}

export const CYCLE_INTEGRATION = 'menstruation';
const MAX_PERIOD_DAYS = 15;
const MIN_CYCLE_DAYS = 15;
const MAX_LATE_DAYS = 30;

const SUFFIXES: CalendarIds = {
  recorded: '_recorded_periods',
  predicted: '_predicted_periods',
  fertile: '_fertility_estimates',
  ovulation: '_ovulation_estimates',
};

export function parseDay(iso: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000 : undefined;
}

export function toDate(day: number): Date {
  return new Date(day * 86_400_000);
}

export function toIso(day: number): string {
  return toDate(day).toISOString().slice(0, 10);
}

export function todayIn(timeZone: string | undefined, now = new Date()): number {
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', { ...options, timeZone }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat('en-US', options).formatToParts(now);
  }
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day')) / 86_400_000;
}

/** Converts Home Assistant's calendar API response; all-day event ends are exclusive there. */
export function parseEvents(events: unknown): DayRange[] {
  if (!Array.isArray(events)) return [];
  const ranges: DayRange[] = [];
  for (const event of events) {
    const start = parseDay(event?.start?.date ?? '');
    const end = parseDay(event?.end?.date ?? '');
    if (start !== undefined && end !== undefined && end > start) ranges.push({ start, end: end - 1 });
  }
  return ranges.sort((a, b) => a.start - b.start);
}

export function resolveCalendars(
  states: Record<string, unknown>,
  registry: Record<string, { platform?: string } | undefined> | undefined,
  overrides: Partial<CalendarIds>
): CalendarIds | undefined {
  const recorded = overrides.recorded
    ?? Object.keys(states)
      .filter((id) => id.startsWith('calendar.') && id.endsWith(SUFFIXES.recorded))
      .filter((id) => !registry || registry[id]?.platform === CYCLE_INTEGRATION)
      .sort()[0];
  if (!recorded) return undefined;
  const prefix = recorded.endsWith(SUFFIXES.recorded) ? recorded.slice(0, -SUFFIXES.recorded.length) : recorded;
  return {
    recorded,
    predicted: overrides.predicted ?? prefix + SUFFIXES.predicted,
    fertile: overrides.fertile ?? prefix + SUFFIXES.fertile,
    ovulation: overrides.ovulation ?? prefix + SUFFIXES.ovulation,
  };
}

const covering = (ranges: DayRange[], day: number) => ranges.find((range) => range.start <= day && day <= range.end);

export function dayKind(day: number, data: CycleData): DayKind | undefined {
  if (covering(data.recorded, day)) return 'period';
  if (covering(data.predicted, day)) return 'predicted';
  if (covering(data.ovulation, day)) return 'ovulation';
  if (covering(data.fertile, day)) return 'fertile';
  return undefined;
}

export function summarize(data: CycleData, today: number): CycleSummary {
  const last = data.recorded.filter((range) => range.start <= today).pop();
  if (!last) return { phase: 'empty' };

  const cycleDay = today - last.start + 1;
  const [first, second] = data.predicted;
  // Predictions repeat at a fixed interval, so two of them reveal the cycle length.
  const cycleLength = first && second ? second.start - first.start : undefined;
  const periodLength = last.end - last.start + 1;
  if (!cycleLength) {
    return { phase: covering(data.recorded, today) ? 'period' : 'stale', cycleDay, periodLength };
  }

  // The integration skips to the next cycle after a missed prediction; count from the record instead.
  const nextStart = last.start + cycleLength;
  const daysUntil = nextStart - today;
  if (daysUntil < -MAX_LATE_DAYS) return { phase: 'stale', cycleLength };

  const ovulation = data.ovulation[0]?.start;
  const following = ovulation === undefined
    ? undefined
    : data.predicted.find((range) => range.start > ovulation)?.start;
  const luteal = ovulation !== undefined && following !== undefined ? following - ovulation : undefined;
  const ovulationDay = luteal !== undefined && luteal < cycleLength ? cycleLength - luteal + 1 : undefined;

  let phase: Phase;
  if (covering(data.recorded, today)) phase = 'period';
  else if (daysUntil < 0) phase = 'late';
  else if (covering(data.ovulation, today)) phase = 'ovulation';
  else if (covering(data.fertile, today)) phase = 'fertile';
  else phase = ovulationDay !== undefined && cycleDay < ovulationDay ? 'follicular' : 'luteal';

  return { phase, cycleDay, cycleLength, periodLength, ovulationDay, nextStart, daysUntil };
}

/** The nearest fertile window, ovulation and period, soonest first. */
export function upcomingEvents(data: CycleData, today: number, nextStart: number | undefined): UpcomingEvent[] {
  if (nextStart === undefined) return [];
  const events: UpcomingEvent[] = [{ kind: 'period', start: nextStart, end: nextStart }];
  const ovulation = data.ovulation.find((range) => range.end >= today);
  if (ovulation) events.push({ kind: 'ovulation', ...ovulation });

  // The integration leaves the ovulation day out of the fertile window, which splits it in two.
  const windows: DayRange[] = [];
  for (const range of [...data.fertile, ...data.ovulation].sort((a, b) => a.start - b.start)) {
    const last = windows[windows.length - 1];
    if (last && range.start <= last.end + 1) last.end = Math.max(last.end, range.end);
    else windows.push({ ...range });
  }
  const fertile = data.fertile.length ? windows.find((range) => range.end >= today) : undefined;
  if (fertile) events.push({ kind: 'fertile', ...fertile });
  return events.sort((a, b) => a.start - b.start);
}

export function dayActions(day: number, today: number, recorded: DayRange[]): DayActions {
  if (day > today) return { canStart: false };
  const deleteRecord = covering(recorded, day);
  const previous = recorded.filter((range) => range.start <= day).pop();
  return {
    // Two starts closer than the shortest plausible cycle would be the same period entered twice.
    canStart: !recorded.some((range) => Math.abs(range.start - day) < MIN_CYCLE_DAYS),
    endRecord: previous && previous.end !== day && day - previous.start < MAX_PERIOD_DAYS ? previous : undefined,
    deleteRecord,
  };
}

/** Whole weeks covering the month; days outside of it are undefined. */
export function monthGrid(year: number, month: number, firstWeekday: number): Array<number | undefined> {
  const first = Date.UTC(year, month, 1) / 86_400_000;
  const length = Date.UTC(year, month + 1, 1) / 86_400_000 - first;
  const lead = (toDate(first).getUTCDay() - firstWeekday + 7) % 7;
  const cells = Math.ceil((lead + length) / 7) * 7;
  return Array.from({ length: cells }, (_, index) =>
    index >= lead && index < lead + length ? first + index - lead : undefined);
}

export function firstWeekday(setting: string | undefined, language: string): number {
  const index = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(setting ?? '');
  if (index >= 0) return index;
  return /^en(-us)?$/i.test(language) ? 0 : 1;
}

/** Polish needs the singular only for 1: "1 dzień", "2 dni", "5 dni". */
export function dayCount(count: number, polish: boolean): string {
  if (polish) return `${count} ${count === 1 ? 'dzień' : 'dni'}`;
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}
