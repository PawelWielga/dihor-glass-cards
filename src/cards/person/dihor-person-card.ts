import { html, nothing, css, unsafeCSS } from 'lit';
import { state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { styleMap } from 'lit/directives/style-map.js';
import { batteryPercentage, chargingState as normalizeChargingState } from '../../shared/entity-utils';
import { BaseCardConfig, BaseDihorCard } from '../../shared/base-card';
import { registerCustomCard } from '../../shared/custom-card-registry';
import type { HassEntity, HassFormField, HassActionConfig } from '../../../types/home-assistant';
import { CardActionHandler, type CardAction } from '../../shared/action-handler';
import cardCssStr from './dihor-person-card.css';

export interface PersonCardConfig extends BaseCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  phone_entity?: string;
  phone_name?: string;
  phone_icon?: string;
  phone_platform?: string;
  battery_entity?: string;
  battery_charging_entity?: string;
  show_entity_picture?: boolean;
  show_name?: boolean;
  show_state?: boolean;
  presence_style?: 'text' | 'chip' | 'ring' | 'chip_and_ring';
  presence_colors?: Partial<Record<'home' | 'away' | 'zone' | 'unavailable', string>>;
  battery_low_threshold?: number;
  battery_critical_threshold?: number;
  battery_low_color?: string;
  battery_critical_color?: string;
  show_phone?: boolean;
  show_battery?: boolean;
  show_last_changed?: boolean;
  tap_action?: HassActionConfig;
  hold_action?: HassActionConfig;
  double_tap_action?: HassActionConfig;
}

export class PersonCard extends BaseDihorCard<PersonCardConfig> {
  private readonly actions = new CardActionHandler({
    enabled: () => this.isConnected && Boolean(this._config?.entity && this.hass?.states[this._config.entity]),
    configured: (action) => {
      if (!this._config) return false;
      const config = this.buildActionConfig();
      const name = config[`${action}_action` as 'tap_action' | 'hold_action' | 'double_tap_action'].action;
      return Boolean(name && name !== 'none');
    },
    emit: (action) => this.fireAction(action),
  });
  @state() private failedAvatar?: string;
  private avatarKey?: string;
  private retryAvatar = () => { this.failedAvatar = undefined; };
  private onVisibilityChange = () => {
    if (document.visibilityState === 'visible') this.retryAvatar();
    else this.actions.reset();
  };

  static get styles() {
    return [
      super.styles,
      css`
        ${unsafeCSS(cardCssStr)}
      `,
    ];
  }

  setConfig(config: PersonCardConfig) {
    PersonCard.validateConfig(config);
    this.actions.reset();
    if (this._config?.entity !== config.entity || this._config?.show_entity_picture === false) this.retryAvatar();
    super.setConfig(config);
  }

  static getStubConfig() {
    return {
      entity: 'person.example',
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: 'entity',
          required: true,
          selector: {
            entity: {
              domain: 'person',
            },
          },
        },
        {
          name: 'name',
          selector: {
            text: {},
          },
        },
        {
          name: 'icon',
          selector: {
            icon: {},
          },
        },
        {
          name: 'phone_entity',
          selector: {
            entity: {},
          },
        },
        {
          name: 'phone_name',
          selector: {
            text: {},
          },
        },
        {
          name: 'phone_icon',
          selector: {
            icon: {},
          },
        },
        {
          name: 'phone_platform',
          selector: {
            select: {
              mode: 'dropdown',
              options: [
                {
                  value: 'auto',
                  label: 'Auto',
                },
                {
                  value: 'android',
                  label: 'Android',
                },
                {
                  value: 'iphone',
                  label: 'iPhone',
                },
              ],
            },
          },
        },
        {
          name: 'battery_entity',
          selector: {
            entity: {
              domain: 'sensor',
            },
          },
        },
        {
          name: 'battery_charging_entity',
          selector: {
            entity: {},
          },
        },
        {
          name: 'show_entity_picture',
          selector: {
            boolean: {},
          },
        },
        {
          name: 'show_name',
          selector: {
            boolean: {},
          },
        },
        {
          name: 'show_state',
          selector: {
            boolean: {},
          },
        },
        {
          name: 'presence_style',
          selector: { select: { mode: 'dropdown', options: [
            { value: 'text', label: 'Text' }, { value: 'chip', label: 'Chip' },
            { value: 'ring', label: 'Avatar ring' }, { value: 'chip_and_ring', label: 'Chip and ring' },
          ] } },
        },
        {
          name: 'show_phone',
          selector: {
            boolean: {},
          },
        },
        {
          name: 'show_battery',
          selector: {
            boolean: {},
          },
        },
        { name: 'battery_low_threshold', selector: { number: { min: 0, max: 100, mode: 'box' } } },
        { name: 'battery_critical_threshold', selector: { number: { min: 0, max: 100, mode: 'box' } } },
        { name: 'battery_low_color', selector: { ui_color: {} } },
        { name: 'battery_critical_color', selector: { ui_color: {} } },
        {
          name: 'show_last_changed',
          selector: {
            boolean: {},
          },
        },
        {
          type: 'expandable',
          name: '',
          title: 'Actions',
          schema: [
            {
              name: 'tap_action',
              selector: {
                ui_action: {
                  default_action: 'more-info',
                },
              },
            },
            {
              name: 'hold_action',
              selector: {
                ui_action: {
                  default_action: 'more-info',
                },
              },
            },
            {
              name: 'double_tap_action',
              selector: {
                ui_action: {
                  default_action: 'none',
                },
              },
            },
          ],
        },
      ],
      computeLabel: (schema: HassFormField) => {
        switch (schema.name) {
          case 'entity':
            return 'Person Entity';
          case 'name':
            return 'Name';
          case 'icon':
            return 'Fallback Icon';
          case 'phone_entity':
            return 'Phone Entity';
          case 'phone_name':
            return 'Phone Name';
          case 'phone_icon':
            return 'Phone Icon';
          case 'phone_platform':
            return 'Phone Platform';
          case 'battery_entity':
            return 'Battery Entity';
          case 'battery_charging_entity':
            return 'Battery Charging Entity';
          case 'show_entity_picture':
            return 'Show Entity Picture';
          case 'show_name':
            return 'Show Name';
          case 'show_state':
            return 'Show Location';
          case 'presence_style': return 'Presence Style';
          case 'battery_low_threshold': return 'Low Battery Threshold (%)';
          case 'battery_critical_threshold': return 'Critical Battery Threshold (%)';
          case 'battery_low_color': return 'Low Battery Color';
          case 'battery_critical_color': return 'Critical Battery Color';
          case 'show_phone':
            return 'Show Phone';
          case 'show_battery':
            return 'Show Battery';
          case 'show_last_changed':
            return 'Show Last Changed';
          case 'tap_action':
            return 'Tap Action';
          case 'hold_action':
            return 'Hold Action';
          case 'double_tap_action':
            return 'Double Tap Action';
        }
        return undefined;
      },
      computeHelper: (schema: HassFormField) => {
        switch (schema.name) {
          case 'entity':
            return 'Select the person entity to display';
          case 'name':
            return 'Optional custom name';
          case 'icon':
            return 'Used when the entity has no picture or pictures are hidden';
          case 'phone_entity':
            return 'Optional phone/device entity linked to this person';
          case 'phone_name':
            return 'Optional custom phone label';
          case 'phone_icon':
            return 'Optional icon override, for example mdi:cellphone or mdi:tablet';
          case 'phone_platform':
            return 'Auto, Android or iPhone';
          case 'battery_entity':
            return 'Optional battery level sensor, for example sensor.phone_battery_level';
          case 'battery_charging_entity':
            return 'Optional entity with charging status, for example binary_sensor.phone_is_charging';
          case 'show_entity_picture':
            return 'Defaults to true';
          case 'show_name':
            return 'Defaults to true';
          case 'show_state':
            return 'Defaults to true';
          case 'presence_style': return 'Defaults to text; ring also retains a text label';
          case 'battery_low_threshold': return 'Defaults to 30%; warning applies below the threshold';
          case 'battery_critical_threshold': return 'Defaults to 15%; critical applies below the threshold';
          case 'battery_low_color': return 'Optional CSS color for low battery';
          case 'battery_critical_color': return 'Optional CSS color for critical battery';
          case 'show_phone':
            return 'Defaults to true when phone data is available';
          case 'show_battery':
            return 'Defaults to true when battery data is available';
          case 'show_last_changed':
            return 'Defaults to false';
          case 'tap_action':
            return 'Defaults to more-info';
          case 'hold_action':
            return 'Defaults to more-info';
          case 'double_tap_action':
            return 'Defaults to none';
        }
        return undefined;
      },
      assertConfig: (config: PersonCardConfig) => {
        PersonCard.validateConfig(config);
      },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this.retryAvatar();
    window.addEventListener('online', this.retryAvatar);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('online', this.retryAvatar);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.actions.reset();
  }

  private buildActionConfig() {
    return {
      ...this._config,
      entity: this._config.entity,
      tap_action: this._config.tap_action ?? { action: 'more-info' },
      hold_action: this._config.hold_action ?? { action: 'more-info' },
      double_tap_action: this._config.double_tap_action ?? { action: 'none' },
    };
  }

  private fireAction(action: CardAction) {
    if (!this._config?.entity) return;

    this.dispatchEvent(
      new CustomEvent('hass-action', {
        bubbles: true,
        composed: true,
        detail: {
          config: this.buildActionConfig(),
          action,
        },
      })
    );
  }

  protected willUpdate() {
    if (!this.hass?.states[this._config?.entity]) this.actions.reset();
    const picture = this.hass?.states[this._config?.entity]?.attributes?.entity_picture;
    const key = typeof picture === 'string' && picture ? `${this._config.entity}:${picture}` : undefined;
    if (this.avatarKey !== key) {
      this.avatarKey = key;
      this.failedAvatar = undefined;
    }
  }

  protected renderCard() {
    if (!this.hass || !this._config) {
      return nothing;
    }
    const state = this.hass.states[this._config.entity];
    if (!state) {
      return html`
        <ha-card class="glass-card" header="Person not found">
          <div class="glass-shine"></div>
          <div class="card-content">Entity ${this._config.entity} not found.</div>
        </ha-card>
      `;
    }

    const name = this._config.name || state.attributes.friendly_name || this._config.entity;
    const picture = typeof state.attributes.entity_picture === 'string' ? state.attributes.entity_picture : undefined;
    const pictureKey = this.avatarKey;
    const showPicture = this._config.show_entity_picture ?? true;
    const showName = this._config.show_name ?? true;
    const showState = this._config.show_state ?? true;
    const showPhone = this._config.show_phone ?? true;
    const showBattery = this._config.show_battery ?? true;
    const showLastChanged = this._config.show_last_changed ?? false;
    const icon =
      this._config.icon || state.attributes.icon || 'mdi:account';
    const phoneEntityId =
      this._config.phone_entity || state.attributes.source;
    const phoneState = phoneEntityId ? this.hass.states[phoneEntityId] : undefined;
    const phoneName = this.getPhoneName(phoneEntityId, phoneState);
    const phonePlatform = this.getPhonePlatform(phoneState, phoneEntityId);
    const phoneIcon = this.getPhoneIcon(phonePlatform);
    const batteryText = this.getBatteryText(state, phoneState);
    const phoneBatteryText = showPhone && phoneName && showBattery ? batteryText : undefined;
    const location = this.formatLocation(state.state);
    const statusClass = this.getStatusClass(state.state);
    const presenceStyle = this._config.presence_style ?? 'text';
    const showRing = showState && (presenceStyle === 'ring' || presenceStyle === 'chip_and_ring');
    const showChip = presenceStyle === 'chip' || presenceStyle === 'chip_and_ring';
    const presenceKey = statusClass.slice(3) as 'home' | 'away' | 'zone' | 'unavailable';
    const customPresenceColor = this._config.presence_colors?.[presenceKey];
    const visualStyles: Record<string, string> = {};
    if (customPresenceColor) visualStyles['--dihor-person-presence-color'] = customPresenceColor;
    if (this._config.battery_low_color) visualStyles['--dihor-person-battery-low-color'] = this._config.battery_low_color;
    if (this._config.battery_critical_color) visualStyles['--dihor-person-battery-critical-color'] = this._config.battery_critical_color;
    const changedText =
      showLastChanged && state.last_changed
        ? this.formatLastChanged(state.last_changed)
        : undefined;
    const config = this.buildActionConfig();
    const interactive = [config.tap_action, config.hold_action, config.double_tap_action]
      .some(action => Boolean(action.action && action.action !== 'none'));
    const ariaLabel = [name, showState ? location : undefined, showPhone ? phoneName : undefined,
      showBattery && batteryText ? `${batteryText.label}, ${batteryText.chargingLabel}` : undefined]
      .filter(Boolean).join(', ');

    return html`
      <ha-card
        class="glass-card person-card ${statusClass} ${interactive ? 'is-interactive' : ''}"
        style=${styleMap(visualStyles)}
        tabindex=${interactive ? '0' : nothing}
        role=${interactive ? 'button' : nothing}
        aria-label=${interactive ? ariaLabel : nothing}
        @pointerdown=${this.actions.pointerDown}
        @pointermove=${this.actions.pointerMove}
        @pointerup=${this.actions.pointerUp}
        @pointerleave=${this.actions.cancelPointer}
        @pointercancel=${this.actions.cancelPointer}
        @lostpointercapture=${this.actions.cancelPointer}
        @blur=${this.actions.blur}
        @click=${this.actions.click}
        @dblclick=${this.actions.doubleClick}
        @contextmenu=${this.actions.contextMenu}
        @keydown=${this.actions.keyboard}
      >
        <div class="glass-shine"></div>
        <div class="card-content person-card-content">
          <div class="person-avatar-column">
            <div class="person-avatar-wrap ${showRing ? 'has-presence-ring' : ''}">
              ${showPicture && picture && this.failedAvatar !== pictureKey
                ? keyed(pictureKey, html`<img src="${picture}" alt="${name}" class="person-avatar" @error=${(event: Event) => {
                    if ((event.currentTarget as HTMLImageElement).isConnected && this.avatarKey === pictureKey) this.failedAvatar = pictureKey;
                  }} />`)
                : html`<div class="person-avatar person-avatar-fallback">
                    <ha-icon icon="${icon}"></ha-icon>
                  </div>`}
            </div>
          </div>
          <div class="person-info-column">
            <div class="person-main">
              ${showName ? html`<div class="person-name">${name}</div>` : nothing}
              ${showState ? html`<div class="person-location ${showChip ? 'presence-chip' : ''}">${location}</div>` : nothing}
              ${showPhone && phoneName
                ? html`<div class="person-phone">
                    ${this.renderPhoneIcon(phoneIcon)}
                    <span class="person-phone-name" title=${phoneName}>${phoneName}</span>
                    ${phoneBatteryText
                      ? html`<span
                          title=${phoneBatteryText.chargingLabel}
                          aria-label=${`${phoneBatteryText.label}, ${phoneBatteryText.chargingLabel}`}
                          class="person-phone-battery ${this.getBatteryClass(phoneBatteryText.value, phoneBatteryText.isCharging)}"
                        >
                          <ha-icon
                            icon="${this.getBatteryIcon(
                              phoneBatteryText.value,
                              phoneBatteryText.isCharging
                            )}"
                          ></ha-icon>
                          <span>${phoneBatteryText.label}</span>
                        </span>`
                      : nothing}
                  </div>`
                : nothing}
              ${changedText ? html`<div class="person-updated">${changedText}</div>` : nothing}
            </div>
            ${showBattery && batteryText && !phoneBatteryText
              ? html`<div class="person-device-column">
                  <div class="person-device-row">
                    <div class="person-battery ${this.getBatteryClass(batteryText.value, batteryText.isCharging)}" title=${batteryText.chargingLabel} aria-label=${`${batteryText.label}, ${batteryText.chargingLabel}`}>
                      <ha-icon
                        icon="${this.getBatteryIcon(batteryText.value, batteryText.isCharging)}"
                      ></ha-icon>
                      <span>${batteryText.label}</span>
                    </div>
                  </div>
                </div>`
              : nothing}
          </div>
        </div>
      </ha-card>
    `;
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return {
      rows: 2,
      columns: 3,
      min_rows: 2,
      min_columns: 3,
      max_columns: 6,
    };
  }

  private static validateConfig(config: PersonCardConfig) {
    if (!config.entity || typeof config.entity !== 'string') {
      throw new Error('Entity is required');
    }
    if (config.presence_style !== undefined && !['text', 'chip', 'ring', 'chip_and_ring'].includes(config.presence_style)) {
      throw new Error('Invalid presence_style');
    }
    if (config.presence_colors !== undefined) {
      if (!config.presence_colors || typeof config.presence_colors !== 'object' || Array.isArray(config.presence_colors)) {
        throw new Error('presence_colors must be a mapping');
      }
      for (const [key, color] of Object.entries(config.presence_colors)) {
        if (!['home', 'away', 'zone', 'unavailable'].includes(key) || typeof color !== 'string' || !CSS.supports('color', color)) {
          throw new Error('Invalid presence_colors entry');
        }
      }
    }
    const low = config.battery_low_threshold ?? 30;
    const critical = config.battery_critical_threshold ?? 15;
    if (![low, critical].every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100) || critical >= low) {
      throw new Error('Battery thresholds must satisfy 0 <= critical < low <= 100');
    }
    for (const color of [config.battery_low_color, config.battery_critical_color]) {
      if (color !== undefined && (typeof color !== 'string' || !CSS.supports('color', color))) throw new Error('Invalid battery color');
    }
  }

  private getPhoneName(
    phoneEntityId: string | undefined,
    phoneState: HassEntity | undefined
  ) {
    if (this._config.phone_name) return this._config.phone_name;
    if (!phoneEntityId) return undefined;
    return phoneState?.attributes?.friendly_name || phoneEntityId.replace(/^.*\./, '');
  }

  private getPhoneIcon(platform: string | undefined) {
    const configuredIcon = this.normalizePhoneIcon(this._config.phone_icon);
    if (configuredIcon) return configuredIcon;

    if (platform === 'android') return 'dihor:android';
    if (platform === 'iphone' || platform === 'ios') return 'dihor:iphone';
    return 'mdi:cellphone';
  }

  private normalizePhoneIcon(icon: string | undefined) {
    const normalized = icon?.trim();
    if (!normalized) return undefined;

    const lower = normalized.toLowerCase();
    if (lower === 'android' || lower === 'dihor:android') return 'dihor:android';
    if (['iphone', 'ios', 'apple', 'dihor:iphone'].includes(lower)) return 'dihor:iphone';

    return normalized;
  }

  private getPhonePlatform(
    phoneState: HassEntity | undefined,
    phoneEntityId?: string
  ) {
    const configured = this._config.phone_platform?.toLowerCase();
    if (configured && configured !== 'auto') return configured;

    const text = [
      phoneEntityId,
      phoneState?.attributes?.platform,
      phoneState?.attributes?.os_name,
      phoneState?.attributes?.os_version,
      phoneState?.attributes?.operating_system,
      phoneState?.attributes?.manufacturer,
      phoneState?.attributes?.model,
      phoneState?.attributes?.friendly_name,
      phoneState?.attributes?.app_name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (
      [
        'android',
        'pixel',
        'samsung',
        'galaxy',
        'xiaomi',
        'redmi',
        'oneplus',
        'oppo',
        'realme',
        'huawei',
        'honor',
        'motorola',
        'moto ',
        'sony',
        'nothing phone',
      ].some((marker) => text.includes(marker))
    ) {
      return 'android';
    }

    if (
      text.includes('iphone') ||
      text.includes('ios') ||
      text.includes('ipad') ||
      text.includes('apple')
    ) {
      return 'iphone';
    }

    return undefined;
  }

  private renderPhoneIcon(icon: string) {
    if (icon === 'dihor:android') {
      return html`<svg
        class="person-phone-icon person-phone-platform-icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M8.2 4.2 6.7 2.7 5.7 3.7 7.4 5.4A6 6 0 0 0 6 9.2V15c0 .8.6 1.4 1.4 1.4h.4V20h1.7v-3.6h5V20h1.7v-3.6h.4c.8 0 1.4-.6 1.4-1.4V9.2a6 6 0 0 0-1.4-3.8l1.7-1.7-1-1-1.5 1.5A6.4 6.4 0 0 0 12 3a6.4 6.4 0 0 0-3.8 1.2ZM8 9.2a4 4 0 0 1 8 0v.2H8v-.2Zm0 2h8v3.4H8v-3.4Zm2.1-4.1a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Zm3.8 0a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Z" />
      </svg>`;
    }

    if (icon === 'dihor:iphone') {
      return html`<svg
        class="person-phone-icon person-phone-platform-icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M8.7 2.6h6.6c1 0 1.9.8 1.9 1.9v15c0 1-.8 1.9-1.9 1.9H8.7c-1 0-1.9-.8-1.9-1.9v-15c0-1 .8-1.9 1.9-1.9Zm0 1.7c-.1 0-.2.1-.2.2v15c0 .1.1.2.2.2h6.6c.1 0 .2-.1.2-.2v-15c0-.1-.1-.2-.2-.2h-1.1l-.4.8h-3.6l-.4-.8H8.7Zm2.1 13.5h2.4v1.1h-2.4v-1.1Z" />
      </svg>`;
    }

    return html`<ha-icon class="person-phone-icon" icon="${icon}"></ha-icon>`;
  }

  private getBatteryText(
    personState: HassEntity,
    phoneState: HassEntity | undefined
  ) {
    const batteryEntity = this._config.battery_entity
      ? this.hass.states[this._config.battery_entity]
      : undefined;
    const candidates = [
      batteryEntity?.state,
      personState.attributes.battery_level,
      personState.attributes.battery,
      phoneState?.attributes?.battery_level,
      phoneState?.attributes?.battery,
    ];
    const value = candidates.map(batteryPercentage).find((candidate) => candidate !== undefined);
    const isCharging = this.isBatteryCharging(batteryEntity, phoneState);
    const chargingLabel = isCharging === undefined ? 'Charging status unknown' : isCharging ? 'Charging' : 'Not charging';
    if (value === undefined) {
      return this._config.battery_entity || this._config.battery_charging_entity || candidates.some((candidate) => candidate !== undefined && candidate !== null)
        ? { value: undefined, label: '—', isCharging, chargingLabel }
        : undefined;
    }
    return { value, label: `${Math.round(value)}%`, isCharging, chargingLabel };
  }

  private isBatteryCharging(
    batteryState: HassEntity | undefined,
    phoneState: HassEntity | undefined
  ) {
    const chargingEntity = this._config.battery_charging_entity
      ? this.hass.states[this._config.battery_charging_entity]
      : undefined;
    const values: unknown[] = [chargingEntity?.state];
    for (const entity of [chargingEntity, batteryState, phoneState]) {
      values.push(
        entity?.attributes?.is_charging,
        entity?.attributes?.charging,
        entity?.attributes?.battery_charging,
        entity?.attributes?.battery_status,
        entity?.attributes?.battery_state
      );
    }
    return values.map(normalizeChargingState).find((candidate) => candidate !== undefined);
  }

  private getBatteryClass(value: number | undefined, isCharging: boolean | undefined) {
    if (isCharging) return 'is-charging';
    if (value === undefined) return '';
    if (value < (this._config.battery_critical_threshold ?? 15)) return 'is-battery-critical';
    if (value < (this._config.battery_low_threshold ?? 30)) return 'is-battery-low';
    return '';
  }

  private getBatteryIcon(value: number | undefined, isCharging: boolean | undefined) {
    if (isCharging) {
      if (value === undefined) return 'mdi:battery-charging';
      if (value <= 10) return 'mdi:battery-charging-10';
      if (value <= 20) return 'mdi:battery-charging-20';
      if (value <= 30) return 'mdi:battery-charging-30';
      if (value <= 40) return 'mdi:battery-charging-40';
      if (value <= 50) return 'mdi:battery-charging-50';
      if (value <= 60) return 'mdi:battery-charging-60';
      if (value <= 70) return 'mdi:battery-charging-70';
      if (value <= 80) return 'mdi:battery-charging-80';
      if (value <= 90) return 'mdi:battery-charging-90';
      return 'mdi:battery-charging-100';
    }

    if (value === undefined) return 'mdi:battery-unknown';
    if (value <= 10) return 'mdi:battery-10';
    if (value <= 20) return 'mdi:battery-20';
    if (value <= 30) return 'mdi:battery-30';
    if (value <= 40) return 'mdi:battery-40';
    if (value <= 50) return 'mdi:battery-50';
    if (value <= 60) return 'mdi:battery-60';
    if (value <= 70) return 'mdi:battery-70';
    if (value <= 80) return 'mdi:battery-80';
    if (value <= 90) return 'mdi:battery-90';
    return 'mdi:battery';
  }

  private formatLocation(state: string) {
    const fallback: Record<string, [string, string]> = {
      home: ['Home', 'Dom'], not_home: ['Away', 'Poza domem'],
      unknown: ['Unknown', 'Nieznany'], unavailable: ['Unavailable', 'Niedostępny'],
    };
    const labels = Object.prototype.hasOwnProperty.call(fallback, state) ? fallback[state] : undefined;
    if (labels) {
      const key = state === 'unknown' || state === 'unavailable'
        ? `state.default.${state}`
        : `component.person.entity_component._.state.${state}`;
      const translated = this.hass.localize?.(key);
      if (translated && translated !== key) return translated;
      return labels[this.hass.language?.toLowerCase().startsWith('pl') ? 1 : 0];
    }
    return state;
  }

  private getStatusClass(state: string) {
    switch (state) {
      case 'home':
        return 'is-home';
      case 'not_home':
        return 'is-away';
      case 'unknown':
      case 'unavailable':
        return 'is-unavailable';
      default:
        return 'is-zone';
    }
  }

  private formatLastChanged(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return undefined;

    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short',
    }).format(date);
  }
}

if (!customElements.get('dihor-person-card')) {
  customElements.define('dihor-person-card', PersonCard);
}

registerCustomCard({
  type: 'dihor-person-card',
  name: 'Dihor Person Card',
  preview: true,
  description: 'Displays Home Assistant person entity',
});
