export function isUnavailable(state: string | undefined): boolean {
  return state === undefined || state === 'unknown' || state === 'unavailable';
}

export type MinecraftStatus = 'online' | 'offline' | 'unknown';

export function minecraftStatus(value: string | undefined): MinecraftStatus {
  const state = value?.trim().toLowerCase();
  if (state && ['on', 'online', 'true', '1'].includes(state)) return 'online';
  if (state && ['off', 'offline', 'false', '0'].includes(state)) return 'offline';
  return 'unknown';
}

export function availableText(value: string | undefined): string | undefined {
  const text = value?.trim();
  return text && !isUnavailable(text.toLowerCase()) ? text : undefined;
}

export function nonNegativeNumber(value: unknown): number | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  if (typeof value === 'string' && !value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

export function batteryPercentage(value: unknown): number | undefined {
  const number = nonNegativeNumber(value);
  return number !== undefined && number <= 100 ? number : undefined;
}

export function chargingState(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase().replace(/\s+/g, '_');
  if (['on', 'true', 'charging', 'charging_ac', 'charging_usb', 'charging_wireless'].includes(normalized)) return true;
  if (['off', 'false', 'discharging', 'not_charging', 'full', 'unplugged'].includes(normalized)) return false;
  return undefined;
}
