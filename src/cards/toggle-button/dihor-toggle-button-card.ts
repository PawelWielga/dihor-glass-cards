import { html, css, unsafeCSS, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { BaseCardConfig, BaseDihorCard } from '../../shared/base-card';
import { registerCustomCard } from '../../shared/custom-card-registry';
import type { HassFormField, HassActionConfig } from '../../../types/home-assistant';
import { CardActionHandler, type CardAction } from '../../shared/action-handler';
import cardCssStr from './dihor-toggle-button-card.css';
import { isUnavailable } from '../../shared/entity-utils';

export interface ToggleButtonCardConfig extends BaseCardConfig {
  entity: string;
  label?: string;
  icon?: string;
  show_label?: boolean;
  show_label_under?: boolean;
  active_color?: string;
  tap_action?: HassActionConfig;
  hold_action?: HassActionConfig;
  double_tap_action?: HassActionConfig;
}

export class ToggleButtonCard extends BaseDihorCard<ToggleButtonCardConfig> {
  private readonly actions = new CardActionHandler({
    enabled: () => this.isConnected && this.canAct(),
    configured: (action) => {
      if (!this._config) return false;
      const config = this.buildActionConfig();
      const name = config[`${action}_action` as 'tap_action' | 'hold_action' | 'double_tap_action'].action;
      return Boolean(name && name !== 'none');
    },
    emit: (action) => this.fireAction(action),
  });

  static get styles() {
    return [
      super.styles,
      css`
        ${unsafeCSS(cardCssStr)}
      `,
    ];
  }

  setConfig(config: ToggleButtonCardConfig) {
    ToggleButtonCard.validateConfig(config);
    this.actions.reset();
    super.setConfig(config);
  }

  static getStubConfig() {
    return {
      entity: 'switch.example',
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: 'entity',
          required: true,
          selector: {
            entity: {},
          },
        },
        {
          name: 'label',
          selector: {
            text: {},
          },
        },
        {
          name: 'icon',
          selector: {
            icon: {},
          },
          context: {
            icon_entity: 'entity',
          },
        },
        {
          name: 'show_label',
          selector: {
            boolean: {},
          },
        },
        {
          name: 'show_label_under',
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
                  default_action: 'toggle',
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
        {
          type: 'expandable',
          name: '',
          title: 'Colors',
          schema: [
            {
              name: 'active_color',
              selector: {
                ui_color: {},
              },
            },
          ],
        },
      ],
      computeLabel: (schema: HassFormField) => {
        switch (schema.name) {
          case 'entity':
            return 'Entity';
          case 'label':
            return 'Custom Label';
          case 'icon':
            return 'Custom Icon';
          case 'show_label':
            return 'Show Label';
          case 'show_label_under':
            return 'Show Label Under Button';
          case 'tap_action':
            return 'Tap Action';
          case 'hold_action':
            return 'Hold Action';
          case 'double_tap_action':
            return 'Double Tap Action';
          case 'active_color':
            return 'Active Color';
        }
        return undefined;
      },
      computeHelper: (schema: HassFormField) => {
        switch (schema.name) {
          case 'entity':
            return 'Entity to control (toggle on/off)';
          case 'label':
            return 'Optional custom label (defaults to entity friendly name, leave empty for icon-only)';
          case 'icon':
            return 'Optional custom icon';
          case 'show_label':
            return 'Show or hide the entity label';
          case 'show_label_under':
            return 'Display label below the button instead of inside';
          case 'tap_action':
            return 'Defaults to toggle';
          case 'hold_action':
            return 'Defaults to more-info';
          case 'double_tap_action':
            return 'Defaults to none';
          case 'active_color':
            return 'Active Color (Background & Border)';
        }
        return undefined;
      },
      assertConfig: (config: ToggleButtonCardConfig) => {
        ToggleButtonCard.validateConfig(config);
      },
    };
  }

  private onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') this.actions.reset();
  };

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  disconnectedCallback() {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.actions.reset();
    super.disconnectedCallback();
  }

  protected willUpdate() {
    if (!this.canAct()) this.actions.reset();
  }

  private buildActionConfig() {
    return {
      ...this._config,
      entity: this._config.entity,
      tap_action: this._config.tap_action ?? { action: 'toggle' },
      hold_action: this._config.hold_action ?? { action: 'more-info' },
      double_tap_action: this._config.double_tap_action ?? { action: 'none' },
    };
  }

  private canAct() {
    return Boolean(this._config?.entity && this.hass && !isUnavailable(this.hass.states[this._config.entity]?.state));
  }

  private fireAction(action: CardAction) {
    if (!this.canAct()) return;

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

  protected renderCard() {
    if (!this.hass || !this._config) return html``;
    const entityId = this._config.entity;
    const stateObj = this.hass.states[entityId];

    const fallbackLabel = stateObj?.attributes?.friendly_name || entityId.replace(/^.*\./, '');
    const showLabel = this._config.show_label ?? true;
    const label = showLabel ? (this._config.label ?? fallbackLabel) : '';

    const icon =
      this._config.icon ||
      stateObj?.attributes?.icon ||
      'mdi:toggle-switch';

    const isOn = stateObj?.state === 'on';
    const unavailable = isUnavailable(stateObj?.state);
    const showLabelUnder = this._config.show_label_under ?? false;
    const activeColor = this.getSafeColor(this._config.active_color);
    const customStyle = activeColor
      ? {
          '--dihor-toggle-active-color': activeColor,
        }
      : {};

    return html`
      <div class="button-card-root">
        <div class="glass-button-wrapper" style=${styleMap(customStyle)}>
          <button
            type="button"
            class="glass-button ${isOn ? 'pressed' : ''} ${unavailable
              ? 'unavailable'
              : ''} ${showLabelUnder ? 'has-label-under' : 'has-inline-label'}"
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
            aria-label=${label || fallbackLabel}
            aria-pressed=${isOn ? 'true' : 'false'}
            ?disabled=${unavailable}
          >
            ${icon ? html`<ha-icon icon="${icon}" class="glass-icon"></ha-icon>` : nothing}
            ${!showLabelUnder && label
              ? html`<span class="glass-label-inside">${label}</span>`
              : nothing}
          </button>

          ${showLabelUnder && label
            ? html`<span class="glass-label-under">${label}</span>`
            : nothing}
        </div>
      </div>
    `;
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return {
      rows: 1,
      columns: 3,
      min_rows: 1,
      min_columns: 3,
      max_columns: 6,
    };
  }

  private getSafeColor(color: string | undefined) {
    if (!color) return undefined;
    return CSS.supports('color', color) ? color : undefined;
  }

  private static validateConfig(config: ToggleButtonCardConfig) {
    if (!config.entity || typeof config.entity !== 'string') {
      throw new Error('entity is required');
    }

    if (config.active_color && !CSS.supports('color', config.active_color)) {
      throw new Error('active_color must be a valid CSS color');
    }
  }
}

if (!customElements.get('dihor-toggle-button-card')) {
  customElements.define('dihor-toggle-button-card', ToggleButtonCard);
}

registerCustomCard({
  type: 'dihor-toggle-button-card',
  name: 'Dihor Toggle Button Card',
  preview: true,
  description:
    'A friendly toggle button that targets a single entity via the provided icon and label.',
});
