import type { HomeAssistant } from '../../types/home-assistant';
import { isUnavailable } from './entity-utils';

type ServiceResult = { ok: true } | { ok: false; reason: 'unavailable' | 'failed'; error?: unknown };

export async function callEntityService(
  hass: HomeAssistant,
  entityId: string,
  domain: string,
  service: string,
  data: Record<string, unknown> = {}
): Promise<ServiceResult> {
  if (isUnavailable(hass.states[entityId]?.state)) return { ok: false, reason: 'unavailable' };
  try {
    await hass.callService(domain, service, { ...data, entity_id: entityId });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'failed', error };
  }
}
