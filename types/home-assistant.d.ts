export interface HassEntityAttributes {
  friendly_name?: string;
  icon?: string;
  entity_picture?: string;
  source?: string;
  app_name?: string;
  media_title?: string;
  supported_features?: number;
  is_volume_muted?: boolean;
  [key: string]: unknown;
}

export interface HassEntity {
  state: string;
  last_changed?: string;
  last_updated?: string;
  attributes: HassEntityAttributes;
}

export interface HassActionConfig {
  action?: string;
  [key: string]: unknown;
}

export interface HassFormField {
  name: string;
}

export interface HassEntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string;
}

export interface HassDevice {
  name?: string | null;
  name_by_user?: string | null;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  entities?: Record<string, HassEntityRegistryEntry | undefined>;
  devices?: Record<string, HassDevice | undefined>;
  themes?: {
    darkMode?: boolean;
  };
  language?: string;
  locale?: {
    language?: string;
    first_weekday?: string;
  };
  config?: {
    time_zone?: string;
  };
  entities?: Record<string, { platform?: string } | undefined>;
  callWS?<T>(message: { type: string; [key: string]: unknown }): Promise<T>;
  callService(
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>
  ): Promise<unknown>;
  callApi?<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    parameters?: Record<string, unknown>
  ): Promise<T>;
}

export interface LovelaceGridOptions {
  rows?: number | 'auto';
  min_rows?: number;
  max_rows?: number;
  columns?: number | 'full';
  min_columns?: number;
  max_columns?: number;
}

export interface LovelaceCard<Config = Record<string, unknown>> {
  readonly card: HTMLElement;
  readonly hass: HomeAssistant;
  setConfig(config: Config): void;
  getCardSize(): number;
  getGridOptions?(): LovelaceGridOptions;
}
