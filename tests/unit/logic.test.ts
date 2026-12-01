import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { minecraftStatus, isUnavailable, availableText, nonNegativeNumber, batteryPercentage, chargingState } from '../../src/shared/entity-utils';
import { CardActionHandler, type CardAction } from '../../src/shared/action-handler';
import { callEntityService } from '../../src/shared/service-utils';
import type { HomeAssistant } from '../../types/home-assistant';

describe('entity normalization', () => {
  it('only treats documented online states as online', () => {
    for (const value of ['online','on','true','1','ONLINE']) expect(minecraftStatus(value)).toBe('online');
    for (const value of ['offline','off','false','0']) expect(minecraftStatus(value)).toBe('offline');
    for (const value of ['unknown','unavailable','',undefined,'unexpected']) expect(minecraftStatus(value)).toBe('unknown');
    expect(availableText('unavailable')).toBeUndefined();
    expect(nonNegativeNumber('0')).toBe(0);
    expect(nonNegativeNumber('Infinity')).toBeUndefined();
    expect(nonNegativeNumber(' ')).toBeUndefined();
  });

  it('normalizes Android/iOS battery states including zero and unavailable', () => {
    for (const value of [0, '0', 100, '100', 67.8]) expect(batteryPercentage(value)).toBe(Number(value));
    for (const value of [undefined, null, '', ' ', 'unknown', 'unavailable', -1, 101, Infinity, true]) expect(batteryPercentage(value)).toBeUndefined();
    for (const value of [true,'on','Charging','charging_ac','charging_wireless']) expect(chargingState(value)).toBe(true);
    for (const value of [false,'off','Full','Not Charging','discharging']) expect(chargingState(value)).toBe(false);
    expect(chargingState('unavailable')).toBeUndefined();
    expect(isUnavailable('unknown')).toBe(true);
    expect(isUnavailable('off')).toBe(false);
  });
});

describe('service calls', () => {
  it('blocks unavailable entities and handles service rejection without throwing', async () => {
    const service = vi.fn().mockResolvedValue(undefined);
    const hass: HomeAssistant = { states: { 'switch.test': { state: 'unavailable', attributes: {} } }, callService: service };
    expect(await callEntityService(hass, 'switch.test', 'switch', 'turn_on')).toEqual({ ok: false, reason: 'unavailable' });
    expect(service).not.toHaveBeenCalled();
    hass.states['switch.test'] = { state: 'off', attributes: {} };
    expect(await callEntityService(hass, 'switch.test', 'switch', 'turn_on')).toEqual({ ok: true });
    expect(service).toHaveBeenCalledWith('switch', 'turn_on', { entity_id: 'switch.test' });
    const error = new Error('connection lost');
    service.mockRejectedValueOnce(error);
    expect(await callEntityService(hass, 'switch.test', 'switch', 'turn_on')).toEqual({ ok: false, reason: 'failed', error });
  });
});

describe('shared gesture handling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout, clearTimeout });
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const pointer = (timeStamp: number, extra: Partial<PointerEvent> = {}) => ({ isPrimary:true, button:0, pointerId:1, pointerType:'touch', clientX:10, clientY:10, timeStamp, ...extra }) as PointerEvent;
  const click = (detail = 1) => ({ detail, preventDefault(){}, stopPropagation(){} }) as MouseEvent;
  const setup = (double = false, hold = true) => {
    const events: CardAction[] = [];
    let enabled = true;
    const handler = new CardActionHandler({ enabled:() => enabled, configured:(action) => action === 'double_tap' ? double : action === 'hold' ? hold : true, emit:(action) => events.push(action) });
    return {handler, events, disable:() => { enabled=false; }};
  };

  it('executes taps immediately when double tap is not configured', () => {
    const {handler, events} = setup();
    handler.click(click());
    handler.click(click());
    expect(events).toEqual(['tap','tap']);
  });

  it('emits hold on release and suppresses only its click', () => {
    const {handler, events} = setup();
    handler.pointerDown(pointer(0));
    expect(events).toEqual([]);
    handler.pointerUp(pointer(510));
    handler.click(click());
    expect(events).toEqual(['hold']);
    handler.pointerDown(pointer(600));
    handler.pointerUp(pointer(650));
    handler.click(click());
    expect(events).toEqual(['hold','tap']);
  });

  it('does not swallow a tap if hold is disabled', () => {
    const {handler, events} = setup(false, false);
    handler.pointerDown(pointer(0));
    handler.pointerUp(pointer(700));
    handler.click(click());
    expect(events).toEqual(['tap']);
  });

  it('cancels scrolling, allows the next tap and keyboard activation', () => {
    const {handler, events} = setup();
    handler.pointerDown(pointer(0));
    handler.pointerMove(pointer(100,{clientY:45}));
    handler.pointerUp(pointer(650));
    handler.click(click());
    expect(events).toEqual([]);
    handler.pointerDown(pointer(700));
    handler.pointerUp(pointer(750));
    handler.click(click());
    handler.click(click(0));
    expect(events).toEqual(['tap','tap']);
  });

  it('emits double tap alone and cancels pending action on reset', () => {
    const {handler, events} = setup(true);
    handler.click(click());
    handler.click(click());
    expect(events).toEqual(['double_tap']);
    handler.click(click());
    handler.reset();
    vi.advanceTimersByTime(300);
    expect(events).toEqual(['double_tap']);
    handler.click(click());
    vi.advanceTimersByTime(260);
    expect(events).toEqual(['double_tap','tap']);
  });

  it('cancels the primary gesture on a second finger', () => {
    const {handler, events} = setup();
    handler.pointerDown(pointer(0));
    handler.pointerDown(pointer(20, {pointerId:2, isPrimary:false}));
    handler.pointerUp(pointer(700));
    handler.click(click());
    expect(events).toEqual([]);
  });

  it('invalidates an in-flight pointer on reset and still permits keyboard activation', () => {
    const {handler, events} = setup();
    handler.pointerDown(pointer(0));
    handler.reset();
    handler.pointerUp(pointer(30));
    handler.click(click());
    expect(events).toEqual([]);
    handler.click(click(0));
    expect(events).toEqual(['tap']);
  });

  it('suppresses a cancelled pointer-generated zero-detail click', () => {
    const {handler, events} = setup();
    handler.pointerDown(pointer(0));
    handler.cancelPointer(pointer(30));
    handler.click({...click(0), pointerType:'touch'} as MouseEvent);
    expect(events).toEqual([]);
    handler.click(click(0));
    expect(events).toEqual(['tap']);
  });

  it('does not delay keyboard activation when double tap is configured', () => {
    const {handler, events} = setup(true);
    handler.click(click(0));
    expect(events).toEqual(['tap']);
    vi.advanceTimersByTime(300);
    expect(events).toEqual(['tap']);
  });

  it('suppresses actions when the entity becomes unavailable', () => {
    const {handler, events, disable} = setup();
    handler.pointerDown(pointer(0));
    disable();
    handler.pointerUp(pointer(600));
    handler.click(click());
    expect(events).toEqual([]);
  });
});
