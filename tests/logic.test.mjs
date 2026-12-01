import test from 'node:test';
import assert from 'node:assert/strict';
import { minecraftStatus, isUnavailable, availableText, nonNegativeNumber, batteryPercentage, chargingState } from '../src/shared/entity-utils.ts';
import { CardActionHandler } from '../src/shared/action-handler.ts';

test('Minecraft maps explicit statuses and never treats unknown as online', () => {
  for (const value of ['online','on','true','1','ONLINE']) assert.equal(minecraftStatus(value), 'online');
  for (const value of ['offline','off','false','0']) assert.equal(minecraftStatus(value), 'offline');
  for (const value of ['unknown','unavailable','',undefined,'unexpected']) assert.equal(minecraftStatus(value), 'unknown');
  assert.equal(availableText('unavailable'), undefined);
  assert.equal(nonNegativeNumber('0'), 0);
  assert.equal(nonNegativeNumber('Infinity'), undefined);
  assert.equal(nonNegativeNumber(' '), undefined);
});

test('battery levels and charging values normalize Android/iOS sensor data', () => {
  for (const value of [0, '0', 100, '100', 67.8]) assert.equal(batteryPercentage(value), Number(value));
  for (const value of [undefined, null, '', ' ', 'unknown', 'unavailable', -1, 101, Infinity, true]) assert.equal(batteryPercentage(value), undefined);
  for (const value of [true,'on','Charging','charging_ac','charging_wireless']) assert.equal(chargingState(value), true);
  for (const value of [false,'off','Full','Not Charging','discharging']) assert.equal(chargingState(value), false);
  assert.equal(chargingState('unavailable'), undefined);
  assert.equal(isUnavailable('unknown'), true);
  assert.equal(isUnavailable('off'), false);
});

const pointer = (timeStamp, extra = {}) => ({ isPrimary:true, button:0, pointerId:1, pointerType:'touch', clientX:10, clientY:10, timeStamp, ...extra });
const click = (detail = 1) => ({ detail, preventDefault(){}, stopPropagation(){} });
const setup = (double = false) => {
  globalThis.window = { setTimeout, clearTimeout };
  const events = [];
  let enabled = true;
  const handler = new CardActionHandler({ enabled:() => enabled, configured:(action) => action !== 'double_tap' || double, emit:(action) => events.push(action) });
  return {handler, events, disable:() => { enabled=false; }};
};

test('tap without double action is immediate, two rapid taps are independent', () => {
  const {handler, events} = setup();
  handler.click(click());
  handler.click(click());
  assert.deepEqual(events, ['tap','tap']);
  handler.reset();
});

test('hold emits only on release and suppresses its click; next tap works', () => {
  const {handler, events} = setup();
  handler.pointerDown(pointer(0));
  assert.deepEqual(events, []);
  handler.pointerUp(pointer(510));
  handler.click(click());
  assert.deepEqual(events, ['hold']);
  handler.pointerDown(pointer(600));
  handler.pointerUp(pointer(650));
  handler.click(click());
  assert.deepEqual(events, ['hold','tap']);
  handler.reset();
});

test('scroll cancels gesture; subsequent tap and keyboard activation work', () => {
  const {handler, events} = setup();
  handler.pointerDown(pointer(0));
  handler.pointerMove(pointer(100,{clientY:45}));
  handler.pointerUp(pointer(650));
  handler.click(click());
  assert.deepEqual(events, []);
  handler.pointerDown(pointer(700));
  handler.pointerUp(pointer(750));
  handler.click(click());
  handler.click(click(0));
  assert.deepEqual(events, ['tap','tap']);
  handler.reset();
});

test('configured double tap emits only double action; reset cancels timer', () => {
  const {handler, events} = setup(true);
  handler.click(click());
  handler.click(click());
  assert.deepEqual(events, ['double_tap']);
  handler.click(click());
  handler.reset();
  assert.deepEqual(events, ['double_tap']);
});

test('disabled state suppresses service gestures', () => {
  const {handler, events, disable} = setup();
  handler.pointerDown(pointer(0));
  disable();
  handler.pointerUp(pointer(600));
  handler.click(click());
  assert.deepEqual(events, []);
  handler.reset();
});
