import { html, css, unsafeCSS } from 'lit';
import { BaseCardConfig, BaseDihorCard } from '../../shared/base-card';
import { registerCustomCard } from '../../shared/custom-card-registry';
import type { HassFormField } from '../../../types/home-assistant';

import { availableText, minecraftStatus, nonNegativeNumber } from '../../shared/entity-utils';
import { minecraftEntityState, type MinecraftEntityKey } from './minecraft-utils';
import cardCssStr from './dihor-minecraft-card.css';

export interface MinecraftCardConfig extends BaseCardConfig {
  title?: string;
  entity_prefix: string;
}

export class MinecraftCard extends BaseDihorCard<MinecraftCardConfig> {
  static get styles() {
    return [
      super.styles,
      css`
        ${unsafeCSS(cardCssStr)}
      `,
    ];
  }

  setConfig(config: MinecraftCardConfig) {
    MinecraftCard.validateConfig(config);
    super.setConfig(config);
  }

  static getStubConfig() {
    return {
      entity_prefix: 'minecraft_server',
      title: 'Minecraft Server',
    };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: 'entity_prefix',
          required: true,
          selector: {
            text: {},
          },
        },
        {
          name: 'title',
          selector: {
            text: {},
          },
        },
      ],
      computeLabel: (schema: HassFormField) => {
        if (schema.name === 'entity_prefix') return 'Server address or entity prefix';
        if (schema.name === 'title') return 'Card Title';
        return undefined;
      },
      computeHelper: (schema: HassFormField) => {
        if (schema.name === 'entity_prefix') {
          return "Server name or address as shown in Home Assistant (e.g., '192.168.0.10:25565') or an entity ID prefix (e.g., 'minecraft_server')";
        }
        if (schema.name === 'title') {
          return "Optional title for the card (defaults to 'Minecraft Server')";
        }
        return undefined;
      },
      assertConfig: (config: MinecraftCardConfig) => {
        MinecraftCard.validateConfig(config);
      },
    };
  }

  getGridOptions() {
    return {
      rows: 2,
      columns: 12,
      min_rows: 2,
      min_columns: 12,
      max_columns: 12,
    };
  }

  private static validateConfig(config: MinecraftCardConfig) {
    if (typeof config.entity_prefix !== 'string' || !config.entity_prefix.trim()) {
      throw new Error('entity_prefix is required');
    }
  }

  protected renderCard() {
    if (!this.hass || !this._config) return html``;

    const { hass } = this;
    const prefix = this._config.entity_prefix;
    const getState = (key: MinecraftEntityKey) => minecraftEntityState(hass, prefix, key);

    const status = minecraftStatus(getState('status'));
    const online = status === 'online';
    const worldMessage = online ? availableText(getState('motd')) ?? '—' : '—';
    const version = online ? availableText(getState('version')) ?? '—' : '—';
    const playersOnline = online ? nonNegativeNumber(getState('players_online')) : undefined;
    const playersMax = online ? nonNegativeNumber(getState('players_max')) : undefined;
    const latency = online ? nonNegativeNumber(getState('latency')) : undefined;
    const statusText = online ? 'Online' : status === 'offline' ? 'Offline' : 'Unknown';
    const statusClass = online ? 'dihor-badge-online' : status === 'offline' ? 'dihor-badge-offline' : 'dihor-badge-unknown';
    const title = this._config.title || 'Minecraft Server';
    const playersText = `${playersOnline ?? '—'} / ${playersMax ?? '—'}`;
    const latencyText = latency === undefined ? '—' : `${Math.round(latency)} ms`;

    return html`
      <ha-card class="dihor-card glass-card">
        <div class="glass-shine"></div>
        <div class="dihor-card-header">
          <div class="dihor-card-title">
            <ha-icon class="dihor-icon" icon="mdi:minecraft"></ha-icon><span class="dihor-title-text">${title}</span>
          </div>
          <div class="dihor-badge ${statusClass}" role="status">${statusText}</div>
        </div>

        <div class="dihor-card-content">
          <div class="server-info-row">
            <span class="info-label">MOTD</span>
            <span class="info-value" title=${worldMessage}>${worldMessage}</span>
          </div>

          <div class="server-stats-grid">
            <div class="stat-item">
              <span class="stat-label">Players</span>
              <span class="stat-value">${playersText}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Ping</span>
              <span class="stat-value">${latencyText}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Version</span>
              <span class="stat-value">${version}</span>
            </div>
          </div>
        </div>
      </ha-card>
    `;
  }

  getCardSize() {
    return 1;
  }
}

if (!customElements.get('dihor-minecraft-card')) {
  customElements.define('dihor-minecraft-card', MinecraftCard);
}

registerCustomCard({
  type: 'dihor-minecraft-card',
  name: 'Dihor Minecraft Card',
  preview: true,
  description: 'Monitor a Minecraft server via sensor entities',
});
