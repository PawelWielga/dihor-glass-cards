import { html, css, unsafeCSS } from 'lit';
import { BaseCardConfig, BaseDihorCard } from '../../shared/base-card';
import { registerCustomCard } from '../../shared/custom-card-registry';
import type { HassFormField } from '../../../types/home-assistant';

import { availableText, minecraftStatus, nonNegativeNumber } from '../../shared/entity-utils';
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
    if (
      config.entity_prefix.startsWith('sensor.') ||
      config.entity_prefix.startsWith('binary_sensor.')
    ) {
      console.warn(
        '[dihor-minecraft-card] entity_prefix should not include "sensor." or "binary_sensor."'
      );
    }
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
        if (schema.name === 'entity_prefix') return 'Entity Prefix';
        if (schema.name === 'title') return 'Card Title';
        return undefined;
      },
      computeHelper: (schema: HassFormField) => {
        if (schema.name === 'entity_prefix') {
          return "Prefix for Minecraft sensor entities (e.g., 'minecraft_server' for sensor.minecraft_server_status)";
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

    const p = this._config.entity_prefix;
    const getState = (suffix: string): string => {
      return (
        this.hass.states[`${p}${suffix}`]?.state ??
        this.hass.states[`sensor.${p}${suffix}`]?.state ??
        this.hass.states[`binary_sensor.${p}${suffix}`]?.state ??
        'unavailable'
      );
    };

    const status = minecraftStatus(getState('_status'));
    const online = status === 'online';
    const worldMessage = online ? availableText(getState('_world_message')) ?? '—' : '—';
    const version = online ? availableText(getState('_version')) ?? '—' : '—';
    const playersOnline = online ? nonNegativeNumber(getState('_players_online')) : undefined;
    const playersMax = online ? nonNegativeNumber(getState('_players_max')) : undefined;
    const latency = online ? nonNegativeNumber(getState('_latency')) : undefined;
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
