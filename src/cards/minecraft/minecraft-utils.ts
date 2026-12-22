import type { HomeAssistant } from '../../../types/home-assistant';

const INTEGRATION = 'minecraft_server';

/** Keys are the integration's translation keys; values are entity ID suffixes and domains. */
const MINECRAFT_ENTITIES = {
  status: { suffix: 'status', domain: 'binary_sensor' },
  motd: { suffix: 'world_message', domain: 'sensor' },
  version: { suffix: 'version', domain: 'sensor' },
  players_online: { suffix: 'players_online', domain: 'sensor' },
  players_max: { suffix: 'players_max', domain: 'sensor' },
  latency: { suffix: 'latency', domain: 'sensor' },
} as const;

export type MinecraftEntityKey = keyof typeof MINECRAFT_ENTITIES;

/** Mirrors how Home Assistant turns a device name (e.g. "192.168.0.187:25565") into an entity ID. */
export function slugifyPrefix(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Finds the state of a server entity. The prefix may be an entity ID prefix,
 * a server address or the device name shown in Home Assistant.
 */
export function minecraftEntityState(
  hass: Pick<HomeAssistant, 'states' | 'entities' | 'devices'>,
  configuredPrefix: string,
  key: MinecraftEntityKey
): string | undefined {
  const { suffix, domain } = MINECRAFT_ENTITIES[key];
  const prefix = configuredPrefix.trim().replace(/^(binary_)?sensor\./, '');
  const slug = slugifyPrefix(prefix);

  for (const candidate of new Set([prefix, slug])) {
    if (!candidate) continue;
    const id = `${candidate}_${suffix}`;
    const entity = hass.states[id] ?? hass.states[`sensor.${id}`] ?? hass.states[`binary_sensor.${id}`];
    if (entity) return entity.state;
  }

  // Entity IDs can differ from the device name (renamed entities, area prefix), so use the registry.
  if (!slug) return undefined;
  const entry = Object.values(hass.entities ?? {}).find((item) => {
    if (item?.platform !== INTEGRATION || item.translation_key !== key) return false;
    if (!item.entity_id.startsWith(`${domain}.`) || !item.device_id) return false;
    const device = hass.devices?.[item.device_id];
    return [device?.name_by_user, device?.name].some((name) => !!name && slugifyPrefix(name) === slug);
  });
  return entry ? hass.states[entry.entity_id]?.state : undefined;
}
