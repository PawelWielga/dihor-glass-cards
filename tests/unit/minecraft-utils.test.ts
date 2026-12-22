import { describe, expect, it } from 'vitest';
import { minecraftEntityState, slugifyPrefix } from '../../src/cards/minecraft/minecraft-utils';
import type { HomeAssistant } from '../../types/home-assistant';

const entity = (state: string) => ({ state, attributes: {} });

describe('minecraft entity lookup', () => {
  it('slugifies addresses and names like Home Assistant', () => {
    expect(slugifyPrefix('192.168.0.187:25565')).toBe('192_168_0_187_25565');
    expect(slugifyPrefix(' Serwer Wielgów! ')).toBe('serwer_wielgow');
    expect(slugifyPrefix('Świat Łódź')).toBe('swiat_lodz');
  });

  it('accepts a server address, an entity prefix and a prefix with a domain', () => {
    const hass = { states: {
      'binary_sensor.192_168_0_187_25565_status': entity('on'),
      'sensor.192_168_0_187_25565_world_message': entity('Hello'),
    } };
    for (const prefix of ['192.168.0.187:25565', ' 192.168.0.187:25565 ', '192_168_0_187_25565', 'sensor.192_168_0_187_25565']) {
      expect(minecraftEntityState(hass, prefix, 'status')).toBe('on');
      expect(minecraftEntityState(hass, prefix, 'motd')).toBe('Hello');
    }
    expect(minecraftEntityState(hass, '192.168.0.188:25565', 'status')).toBeUndefined();
  });

  it('falls back to the device registry when entity IDs do not match the prefix', () => {
    const hass: Pick<HomeAssistant, 'states' | 'entities' | 'devices'> = {
      states: {
        'binary_sensor.lab_mc_status': entity('on'),
        'sensor.other_latency': entity('99'),
        'sensor.router_latency': entity('50'),
        'sensor.lab_mc_ping': entity('2'),
      },
      entities: {
        a: { entity_id: 'binary_sensor.lab_mc_status', device_id: 'mc', platform: 'minecraft_server', translation_key: 'status' },
        b: { entity_id: 'sensor.other_latency', device_id: 'other', platform: 'minecraft_server', translation_key: 'latency' },
        c: { entity_id: 'sensor.router_latency', device_id: 'mc', platform: 'ping', translation_key: 'latency' },
        d: { entity_id: 'sensor.lab_mc_ping', device_id: 'mc', platform: 'minecraft_server', translation_key: 'latency' },
      },
      devices: { mc: { name: '192.168.0.187:25565', name_by_user: 'Wielgów' }, other: { name: '10.0.0.1:25565' } },
    };
    for (const prefix of ['192.168.0.187:25565', 'Wielgów']) {
      expect(minecraftEntityState(hass, prefix, 'status')).toBe('on');
      expect(minecraftEntityState(hass, prefix, 'latency')).toBe('2');
    }
    expect(minecraftEntityState(hass, 'nope', 'status')).toBeUndefined();
    expect(minecraftEntityState(hass, '!!!', 'status')).toBeUndefined();
  });
});
