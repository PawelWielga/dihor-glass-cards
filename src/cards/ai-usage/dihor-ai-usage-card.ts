import { html, nothing, css, unsafeCSS } from 'lit';
import { state } from 'lit/decorators.js';
import { BaseCardConfig, BaseDihorCard } from '../../shared/base-card';
import { registerCustomCard } from '../../shared/custom-card-registry';
import type { HassFormField } from '../../../types/home-assistant';
import {
  discoverUsageEntities,
  formatCountdown,
  groupUsageRows,
  toUsageRow,
  usageLevel,
  type ProviderGroup,
  type UsageRow,
} from './ai-usage-utils';
import cardCssStr from './dihor-ai-usage-card.css';

export interface AiUsageCardConfig extends BaseCardConfig {
  title?: string;
  entities?: string[];
  show_plan?: boolean;
  show_reset_date?: boolean;
}

const PROVIDERS: Record<string, { name: string; icon: string }> = {
  claude: { name: 'Claude', icon: 'mdi:asterisk' },
  codex: { name: 'Codex', icon: 'mdi:console-line' },
};

const TEXT = {
  en: { resetsIn: 'resets in', resetDue: 'reset due', empty: 'No usage sensors found. Install the Dihor AI Usage integration.', unavailable: 'unavailable' },
  pl: { resetsIn: 'reset za', resetDue: 'reset wkrótce', empty: 'Brak sensorów. Zainstaluj integrację Dihor AI Usage.', unavailable: 'niedostępne' },
};

export class AiUsageCard extends BaseDihorCard<AiUsageCardConfig> {
  @state() private now = Date.now();
  private timer?: ReturnType<typeof setInterval>;

  connectedCallback() {
    super.connectedCallback();
    this.now = Date.now();
    this.timer = setInterval(() => { this.now = Date.now(); }, 30_000);
  }

  disconnectedCallback() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      super.styles,
      css`
        ${unsafeCSS(cardCssStr)}
      `,
    ];
  }

  setConfig(config: AiUsageCardConfig) {
    AiUsageCard.validateConfig(config);
    super.setConfig(config);
  }

  static getStubConfig() {
    return { title: 'AI usage' };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: 'title', selector: { text: {} } },
        { name: 'entities', selector: { entity: { domain: 'sensor', integration: 'dihor_ai_usage', multiple: true } } },
        { name: 'show_plan', selector: { boolean: {} } },
        { name: 'show_reset_date', selector: { boolean: {} } },
      ],
      computeLabel: (schema: HassFormField) => {
        switch (schema.name) {
          case 'title': return 'Title';
          case 'entities': return 'Usage sensors';
          case 'show_plan': return 'Show plan';
          case 'show_reset_date': return 'Show reset date';
        }
        return undefined;
      },
      computeHelper: (schema: HassFormField) => {
        switch (schema.name) {
          case 'entities': return 'Leave empty to show all Dihor AI Usage sensors';
          case 'show_plan': return 'Defaults to true';
          case 'show_reset_date': return 'Show day and time next to the countdown; defaults to true';
        }
        return undefined;
      },
      assertConfig: (config: AiUsageCardConfig) => AiUsageCard.validateConfig(config),
    };
  }

  protected renderCard() {
    const t = this.text;
    const groups = this.getGroups();

    return html`
      <ha-card class="glass-card ai-usage-card">
        <div class="glass-shine"></div>
        <div class="card-content ai-usage-content">
          ${this._config.title ? html`<div class="ai-usage-title">${this._config.title}</div>` : nothing}
          ${groups.length
            ? groups.map((group) => this.renderGroup(group))
            : html`<div class="ai-usage-empty">${t.empty}</div>`}
        </div>
      </ha-card>
    `;
  }

  private renderGroup(group: ProviderGroup) {
    const meta = PROVIDERS[group.provider] ?? { name: group.provider, icon: 'mdi:robot-outline' };
    const showPlan = this._config.show_plan ?? true;
    return html`
      <section class="ai-usage-provider">
        <div class="ai-usage-provider-header">
          <span class="ai-usage-provider-icon"><ha-icon icon=${meta.icon}></ha-icon></span>
          <span class="ai-usage-provider-name">${meta.name}</span>
          ${showPlan && group.plan ? html`<span class="ai-usage-plan">${group.plan}</span>` : nothing}
        </div>
        ${group.rows.map((row) => this.renderRow(row))}
      </section>
    `;
  }

  private renderRow(row: UsageRow) {
    const t = this.text;
    const level = usageLevel(row.percent);
    const countdown = formatCountdown(row.resetsAt, this.now);
    const percentText = row.percent === undefined ? '—' : `${Math.round(row.percent)}%`;
    let reset: string | undefined;
    if (countdown) {
      reset = `${t.resetsIn} ${countdown}`;
      if ((this._config.show_reset_date ?? true) && row.resetsAt) reset += ` · ${this.formatDate(row.resetsAt)}`;
    } else if (row.resetsAt !== undefined) {
      reset = t.resetDue;
    }

    return html`
      <div class="ai-usage-row level-${level}" title=${row.entityId}>
        <div class="ai-usage-row-top">
          <span class="ai-usage-label">${row.label}</span>
          <span class="ai-usage-reset">${row.percent === undefined ? t.unavailable : reset ?? ''}</span>
          <span class="ai-usage-percent">${percentText}</span>
        </div>
        <div class="ai-usage-bar" role="progressbar" aria-label=${row.label}
          aria-valuemin="0" aria-valuemax="100" aria-valuenow=${row.percent === undefined ? nothing : Math.round(row.percent)}>
          <div class="ai-usage-bar-fill" style="width: ${row.percent ?? 0}%"></div>
        </div>
      </div>
    `;
  }

  private getGroups(): ProviderGroup[] {
    const states = this.hass.states;
    const ids = this._config.entities?.length ? this._config.entities : discoverUsageEntities(states);
    const rows = ids
      .map((id) => toUsageRow(id, states[id]))
      .filter((row): row is UsageRow => row !== undefined);
    return groupUsageRows(rows);
  }

  private get language() {
    return this.hass?.locale?.language || this.hass?.language || 'en';
  }

  private get text() {
    return this.language.toLowerCase().startsWith('pl') ? TEXT.pl : TEXT.en;
  }

  private formatDate(timestamp: number) {
    const sameDay = new Date(timestamp).toDateString() === new Date(this.now).toDateString();
    try {
      return new Intl.DateTimeFormat(this.language, sameDay
        ? { hour: '2-digit', minute: '2-digit' }
        : { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(timestamp);
    } catch {
      return new Date(timestamp).toLocaleString();
    }
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { rows: 'auto' as const, columns: 6, min_columns: 3 };
  }

  private static validateConfig(config: AiUsageCardConfig) {
    if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
    if (config.entities !== undefined) {
      if (!Array.isArray(config.entities) || config.entities.some((id) => typeof id !== 'string' || !id.startsWith('sensor.'))) {
        throw new Error('entities must be a list of sensor entities');
      }
    }
  }
}

if (!customElements.get('dihor-ai-usage-card')) {
  customElements.define('dihor-ai-usage-card', AiUsageCard);
}

registerCustomCard({
  type: 'dihor-ai-usage-card',
  name: 'Dihor AI Usage Card',
  preview: true,
  description: 'Claude and Codex subscription limits (5h, weekly) with reset countdowns.',
});
