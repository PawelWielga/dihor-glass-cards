import { html, svg, nothing, css, unsafeCSS, type PropertyValues } from 'lit';
import { state } from 'lit/decorators.js';
import { BaseCardConfig, BaseDihorCard } from '../../shared/base-card';
import { registerCustomCard } from '../../shared/custom-card-registry';
import type { HassFormField } from '../../../types/home-assistant';
import {
  CYCLE_INTEGRATION,
  dayActions,
  dayCount,
  dayKind,
  firstWeekday,
  monthGrid,
  parseEvents,
  resolveCalendars,
  summarize,
  toDate,
  todayIn,
  toIso,
  type CalendarIds,
  type CalendarKey,
  type CycleData,
  type CycleSummary,
  type DayRange,
} from './cycle-utils';
import cardCssStr from './dihor-cycle-card.css';

export interface CycleCardConfig extends BaseCardConfig {
  title?: string;
  entity?: string;
  predicted_entity?: string;
  fertile_entity?: string;
  ovulation_entity?: string;
  show_calendar?: boolean;
  show_fertility?: boolean;
  editable?: boolean;
}

const HISTORY_DAYS = 730;
const FUTURE_DAYS = 370;
const REFRESH_MS = 5 * 60_000;
const CALENDARS: CalendarKey[] = ['recorded', 'predicted', 'fertile', 'ovulation'];
const ENTITY_OPTIONS = ['entity', 'predicted_entity', 'fertile_entity', 'ovulation_entity'] as const;

const TEXT = {
  en: {
    phases: { empty: 'No records yet', stale: 'No recent record', period: 'Period', late: 'Past the expected date', ovulation: 'Estimated ovulation', fertile: 'Fertile window', follicular: 'Follicular phase', luteal: 'Luteal phase' },
    kinds: { period: 'Period', predicted: 'Predicted', ovulation: 'Ovulation', fertile: 'Fertile window' },
    cycleDay: 'cycle day', of: 'of', next: 'Next period', cycle: 'Cycle', today: 'today', in: 'in', ago: 'late',
    missing: 'No cycle calendar found. Install the Menstruation integration.',
    loadError: 'Could not load the calendar.', saveError: 'Could not save the change.',
    hint: 'Select the first day of the last period.', startHint: 'To move the start, delete this record first.',
    start: 'Period started', end: 'Period ended', remove: 'Delete record', confirm: 'Confirm delete',
    previous: 'Previous month', nextMonth: 'Next month',
  },
  pl: {
    phases: { empty: 'Brak wpisów', stale: 'Brak aktualnego wpisu', period: 'Okres', late: 'Po przewidywanym terminie', ovulation: 'Szacowana owulacja', fertile: 'Dni płodne', follicular: 'Faza folikularna', luteal: 'Faza lutealna' },
    kinds: { period: 'Okres', predicted: 'Przewidywany', ovulation: 'Owulacja', fertile: 'Dni płodne' },
    cycleDay: 'dzień cyklu', of: 'z', next: 'Następny okres', cycle: 'Cykl', today: 'dziś', in: 'za', ago: 'po terminie',
    missing: 'Brak kalendarza cyklu. Zainstaluj integrację Menstruation.',
    loadError: 'Nie udało się wczytać kalendarza.', saveError: 'Nie udało się zapisać zmiany.',
    hint: 'Wybierz pierwszy dzień ostatniego okresu.', startHint: 'Aby przesunąć początek, najpierw usuń ten wpis.',
    start: 'Początek okresu', end: 'Koniec okresu', remove: 'Usuń wpis', confirm: 'Potwierdź usunięcie',
    previous: 'Poprzedni miesiąc', nextMonth: 'Następny miesiąc',
  },
};

export class CycleCard extends BaseDihorCard<CycleCardConfig> {
  @state() private data?: CycleData;
  @state() private error?: string;
  @state() private busy = false;
  @state() private today = 0;
  /** Undefined follows today, also past midnight. */
  @state() private selected?: number;
  @state() private monthOffset = 0;
  @state() private confirmDelete = false;
  private timer?: ReturnType<typeof setInterval>;
  private loadKey = '';
  private request = 0;

  static get styles() {
    return [
      super.styles,
      css`
        ${unsafeCSS(cardCssStr)}
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this.loadKey = '';
    this.requestUpdate();
    this.timer = setInterval(() => { void this.load(); }, REFRESH_MS);
  }

  disconnectedCallback() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    super.disconnectedCallback();
  }

  setConfig(config: CycleCardConfig) {
    CycleCard.validateConfig(config);
    super.setConfig(config);
  }

  static getStubConfig() {
    return {};
  }

  static getConfigForm() {
    const calendar = { entity: { domain: 'calendar', integration: CYCLE_INTEGRATION } };
    return {
      schema: [
        { name: 'title', selector: { text: {} } },
        { name: 'entity', selector: calendar },
        { name: 'predicted_entity', selector: calendar },
        { name: 'fertile_entity', selector: calendar },
        { name: 'ovulation_entity', selector: calendar },
        { name: 'show_calendar', selector: { boolean: {} } },
        { name: 'show_fertility', selector: { boolean: {} } },
        { name: 'editable', selector: { boolean: {} } },
      ],
      computeLabel: (schema: HassFormField) => {
        switch (schema.name) {
          case 'title': return 'Title';
          case 'entity': return 'Recorded periods calendar';
          case 'predicted_entity': return 'Predicted periods calendar';
          case 'fertile_entity': return 'Fertility estimates calendar';
          case 'ovulation_entity': return 'Ovulation estimates calendar';
          case 'show_calendar': return 'Show month calendar';
          case 'show_fertility': return 'Show fertile window and ovulation';
          case 'editable': return 'Allow editing records';
        }
        return undefined;
      },
      computeHelper: (schema: HassFormField) => {
        switch (schema.name) {
          case 'entity': return 'Leave empty to use the first profile; required with several profiles';
          case 'predicted_entity':
          case 'fertile_entity':
          case 'ovulation_entity': return 'Only needed when the calendar was renamed';
          case 'show_calendar':
          case 'show_fertility':
          case 'editable': return 'Defaults to true';
        }
        return undefined;
      },
      assertConfig: (config: CycleCardConfig) => CycleCard.validateConfig(config),
    };
  }

  protected willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    if (this.hass) this.today = todayIn(this.hass.config?.time_zone);
  }

  protected updated(changed: PropertyValues) {
    super.updated(changed);
    if (!this.hass || !this._config) return;
    const ids = this.calendars;
    const key = ids
      ? [this.today, ...CALENDARS.map((name) => `${ids[name]}@${this.hass.states[ids[name]]?.last_updated ?? ''}`)].join('|')
      : '';
    if (key && key !== this.loadKey) {
      this.loadKey = key;
      void this.load();
    }
  }

  protected renderCard() {
    const t = this.text;
    const data = this.visibleData;
    return html`
      <ha-card class="glass-card cycle-card">
        <div class="glass-shine"></div>
        <div class="card-content cycle-content">
          ${this._config.title ? html`<div class="cycle-title">${this._config.title}</div>` : nothing}
          ${this.calendars ? nothing : html`<div class="cycle-message">${t.missing}</div>`}
          ${data && this.calendars ? this.renderData(data) : nothing}
          <div class="cycle-error" role="status">${this.error ?? nothing}</div>
        </div>
      </ha-card>
    `;
  }

  private renderData(data: CycleData) {
    return html`
      ${this.renderSummary(summarize(data, this.today))}
      ${this._config.show_calendar ?? true ? this.renderCalendar(data) : nothing}
    `;
  }

  private renderSummary(summary: CycleSummary) {
    const t = this.text;
    const { cycleDay, cycleLength, nextStart, daysUntil } = summary;
    let countdown = '';
    if (daysUntil === 0) countdown = t.today;
    else if (daysUntil !== undefined) {
      const days = dayCount(Math.abs(daysUntil), this.polish);
      countdown = daysUntil > 0 ? `${t.in} ${days}` : `${days} ${t.ago}`;
    }
    return html`
      <div class="cycle-summary phase-${summary.phase}">
        ${this.renderRing(summary)}
        <div class="cycle-facts">
          <div class="cycle-phase">${t.phases[summary.phase]}</div>
          ${nextStart === undefined
            ? html`<div class="cycle-sub">${t.hint}</div>`
            : html`
              <div class="cycle-fact">
                <span>${t.next}</span>
                <strong>${this.format(nextStart, { day: 'numeric', month: 'long' })}</strong>
                <em>${countdown}</em>
              </div>`}
          ${cycleDay !== undefined && cycleLength
            ? html`<div class="cycle-sub">${t.cycle}: ${dayCount(cycleLength, this.polish)}</div>`
            : nothing}
        </div>
      </div>
    `;
  }

  private renderRing({ cycleDay, cycleLength, periodLength, ovulationDay }: CycleSummary) {
    const t = this.text;
    const length = cycleLength ?? 28;
    const point = (position: number, radius = 42) => {
      const angle = (position / length) * 2 * Math.PI - Math.PI / 2;
      return { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) };
    };
    // pathLength makes one dash unit equal one cycle day.
    const arc = (from: number, days: number, name: string) => svg`
      <circle class="cycle-arc ${name}" cx="50" cy="50" r="42" pathLength=${length}
        stroke-dasharray="${days} ${length - days}" stroke-dashoffset=${-from} transform="rotate(-90 50 50)"></circle>`;
    const known = cycleDay !== undefined && cycleLength !== undefined;
    const ovulation = known && ovulationDay ? point(ovulationDay - 0.5) : undefined;
    const marker = known ? point(Math.min(cycleDay, length) - 0.5) : undefined;
    const label = cycleDay === undefined ? '' : `${cycleDay} ${t.cycleDay}`;
    return html`
      <div class="cycle-ring" role="img" aria-label=${label || t.phases.empty}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle class="cycle-arc track" cx="50" cy="50" r="42"></circle>
          ${known && ovulationDay ? arc(Math.max(0, ovulationDay - 6), 7, 'fertile') : nothing}
          ${known && periodLength ? arc(0, Math.min(periodLength, length), 'period') : nothing}
          ${ovulation ? svg`<circle class="cycle-ovulation" cx=${ovulation.x} cy=${ovulation.y} r="4"></circle>` : nothing}
          ${marker ? svg`<circle class="cycle-marker" cx=${marker.x} cy=${marker.y} r="5.5"></circle>` : nothing}
        </svg>
        <div class="cycle-ring-text">
          <strong>${cycleDay ?? '—'}</strong>
          <span>${t.cycleDay}</span>
        </div>
      </div>
    `;
  }

  private renderCalendar(data: CycleData) {
    const t = this.text;
    const base = toDate(this.today);
    const month = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + this.monthOffset, 1));
    const cells = monthGrid(
      month.getUTCFullYear(),
      month.getUTCMonth(),
      firstWeekday(this.hass.locale?.first_weekday, this.language)
    );
    const week = cells.slice(7, 14) as number[];
    const kinds = (this._config.show_fertility ?? true)
      ? (['period', 'predicted', 'fertile', 'ovulation'] as const)
      : (['period', 'predicted'] as const);
    return html`
      <section class="cycle-calendar">
        <div class="cycle-month">
          <button type="button" aria-label=${t.previous} ?disabled=${this.monthOffset <= -23}
            @click=${() => this.changeMonth(-1)}><ha-icon icon="mdi:chevron-left"></ha-icon></button>
          <span aria-live="polite">${this.format(month.getTime() / 86_400_000, { month: 'long', year: 'numeric' })}</span>
          <button type="button" aria-label=${t.nextMonth} ?disabled=${this.monthOffset >= 11}
            @click=${() => this.changeMonth(1)}><ha-icon icon="mdi:chevron-right"></ha-icon></button>
        </div>
        <div class="cycle-grid">
          ${week.map((day) => html`<span class="cycle-weekday" aria-hidden="true">${this.format(day, { weekday: 'narrow' })}</span>`)}
          ${cells.map((day) => (day === undefined ? html`<span></span>` : this.renderDay(day, data)))}
        </div>
        <div class="cycle-legend">
          ${kinds.map((kind) => html`<span><i class="kind-${kind}"></i>${t.kinds[kind]}</span>`)}
        </div>
        ${this._config.editable ?? true ? this.renderActions(data.recorded) : nothing}
      </section>
    `;
  }

  private renderDay(day: number, data: CycleData) {
    const kind = dayKind(day, data);
    const editable = this._config.editable ?? true;
    const selected = editable && day === (this.selected ?? this.today);
    const date = this.format(day, { day: 'numeric', month: 'long', year: 'numeric' });
    return html`
      <button type="button"
        class="cycle-day ${kind ? `kind-${kind}` : ''} ${day === this.today ? 'is-today' : ''} ${selected ? 'is-selected' : ''}"
        aria-label=${kind ? `${date}, ${this.text.kinds[kind]}` : date}
        aria-current=${day === this.today ? 'date' : nothing}
        aria-pressed=${editable ? String(selected) : nothing}
        ?disabled=${!editable || day > this.today}
        @click=${() => this.select(day)}>${toDate(day).getUTCDate()}</button>
    `;
  }

  private renderActions(recorded: DayRange[]) {
    const t = this.text;
    const day = this.selected ?? this.today;
    const { canStart, endRecord, deleteRecord } = dayActions(day, this.today, recorded);
    const upcoming = recorded.some((range) => range.start > day && range.start - day < 15);
    return html`
      <div class="cycle-actions">
        <span class="cycle-selected">${this.format(day, { weekday: 'short', day: 'numeric', month: 'long' })}</span>
        ${canStart
          ? html`<button type="button" class="is-primary" ?disabled=${this.busy}
              @click=${() => this.save('record_period', { start_date: toIso(day) })}>${t.start}</button>`
          : nothing}
        ${endRecord
          ? html`<button type="button" ?disabled=${this.busy}
              @click=${() => this.save('record_period', { start_date: toIso(endRecord.start), end_date: toIso(day) })}>${t.end}</button>`
          : nothing}
        ${deleteRecord
          ? html`<button type="button" class=${this.confirmDelete ? 'is-danger' : ''} ?disabled=${this.busy}
              @click=${() => this.removeRecord(deleteRecord)}>${this.confirmDelete ? t.confirm : t.remove}</button>`
          : nothing}
        ${upcoming ? html`<span class="cycle-sub">${t.startHint}</span>` : nothing}
      </div>
    `;
  }

  private select(day: number) {
    this.selected = day === this.today ? undefined : day;
    this.confirmDelete = false;
    this.error = undefined;
  }

  private changeMonth(step: number) {
    this.monthOffset += step;
  }

  private removeRecord(record: DayRange) {
    if (!this.confirmDelete) {
      this.confirmDelete = true;
      return;
    }
    void this.save('delete_period', { start_date: toIso(record.start) });
  }

  private async save(service: string, data: Record<string, string>) {
    const ids = this.calendars;
    if (this.busy || !ids) return;
    this.busy = true;
    this.error = undefined;
    try {
      const entry = await this.hass.callWS?.<{ config_entry_id?: string | null }>({
        type: 'config/entity_registry/get',
        entity_id: ids.recorded,
      });
      if (!entry?.config_entry_id) throw new Error(this.text.saveError);
      await this.hass.callService(CYCLE_INTEGRATION, service, { config_entry_id: entry.config_entry_id, ...data });
      await this.load();
    } catch (error) {
      // Validation messages from the integration explain what to correct.
      this.error = (error as { message?: string } | undefined)?.message || this.text.saveError;
    } finally {
      this.busy = false;
      this.confirmDelete = false;
    }
  }

  private async load() {
    const ids = this.calendars;
    if (!ids || !this.hass?.callApi) return;
    const request = ++this.request;
    const today = todayIn(this.hass.config?.time_zone);
    this.today = today;
    const query = new URLSearchParams({
      start: `${toIso(today - HISTORY_DAYS)}T00:00:00Z`,
      end: `${toIso(today + FUTURE_DAYS)}T00:00:00Z`,
    });
    try {
      const names = CALENDARS.filter((name) => this.showFertility || name === 'recorded' || name === 'predicted');
      const results = await Promise.all(
        names.map((name) => this.hass.callApi!<unknown>('GET', `calendars/${ids[name]}?${query}`))
      );
      if (request !== this.request) return;
      const data: CycleData = { recorded: [], predicted: [], fertile: [], ovulation: [] };
      names.forEach((name, index) => { data[name] = parseEvents(results[index]); });
      this.data = data;
      if (this.error === this.text.loadError) this.error = undefined;
    } catch {
      if (request === this.request) this.error = this.text.loadError;
    }
  }

  private get showFertility() {
    return this._config.show_fertility ?? true;
  }

  private get visibleData(): CycleData | undefined {
    if (!this.data || this.showFertility) return this.data;
    return { ...this.data, fertile: [], ovulation: [] };
  }

  private get calendars(): CalendarIds | undefined {
    const { entity, predicted_entity, fertile_entity, ovulation_entity } = this._config;
    return resolveCalendars(this.hass.states, this.hass.entities, {
      recorded: entity || undefined,
      predicted: predicted_entity || undefined,
      fertile: fertile_entity || undefined,
      ovulation: ovulation_entity || undefined,
    });
  }

  private get language() {
    return this.hass?.locale?.language || this.hass?.language || 'en';
  }

  private get polish() {
    return this.language.toLowerCase().startsWith('pl');
  }

  private get text() {
    return this.polish ? TEXT.pl : TEXT.en;
  }

  private format(day: number, options: Intl.DateTimeFormatOptions) {
    const utc = { ...options, timeZone: 'UTC' };
    try {
      return new Intl.DateTimeFormat(this.language, utc).format(toDate(day));
    } catch {
      return new Intl.DateTimeFormat('en', utc).format(toDate(day));
    }
  }

  getCardSize() {
    return this._config?.show_calendar ?? true ? 9 : 3;
  }

  getGridOptions() {
    return { rows: 'auto' as const, columns: 6, min_columns: 6 };
  }

  private static validateConfig(config: CycleCardConfig) {
    if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
    for (const key of ENTITY_OPTIONS) {
      const value = config[key];
      if (value && (typeof value !== 'string' || !value.startsWith('calendar.'))) {
        throw new Error(`${key} must be a calendar entity`);
      }
    }
  }
}

if (!customElements.get('dihor-cycle-card')) {
  customElements.define('dihor-cycle-card', CycleCard);
}

registerCustomCard({
  type: 'dihor-cycle-card',
  name: 'Dihor Cycle Card',
  preview: true,
  description: 'Menstrual cycle ring, predictions and an editable month calendar.',
});
