import { test, expect } from '@playwright/test';

const activate = (locator, hasTouch) => hasTouch ? locator.tap() : locator.click();
const setState = (page, id, state, attributes = {}) => page.evaluate(({ id, state, attributes }) => window.dihorPreview.setEntityState(id, state, attributes), { id, state, attributes });
const color = (button) => button.evaluate(element => getComputedStyle(element).backgroundColor);
const border = (button) => button.evaluate(element => getComputedStyle(element).borderTopColor);
const svgAvatar = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#4080d0"/></svg>');

test.beforeEach(async ({ page }) => {
  // A deterministic fixture, with no external HA, fonts or image services.
  await page.route('https://**/*', route => route.abort());
  page.on('pageerror', error => console.error('[preview page error]', error.message));
  await page.goto('/');
  await expect(page.locator('dihor-toggle-button-card').first().locator('button')).toBeVisible();
});

test('actual toggle background and border change after click or touch', async ({ page, hasTouch }) => {
  const initialOn = page.locator('dihor-toggle-button-card').nth(0).locator('button');
  const button = page.locator('dihor-toggle-button-card').nth(1).locator('button');
  await expect(initialOn).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const onColor = await color(initialOn);
  const onBorder = await border(initialOn);
  const offColor = await color(button);
  expect(onColor).not.toBe(offColor);
  if (!hasTouch) await button.hover();
  await activate(button, hasTouch);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => color(button)).toBe(onColor);
  await expect.poll(() => border(button)).toBe(onBorder);
  await activate(button, hasTouch);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => color(button)).not.toBe(onColor);
});

test('external state and unavailable controls', async ({ page }) => {
  const button = page.locator('dihor-toggle-button-card').nth(1).locator('button');
  await setState(page, 'switch.kitchen_led', 'on');
  await expect(button).toHaveAttribute('aria-pressed','true');
  await setState(page, 'switch.kitchen_led', 'unavailable');
  await expect(button).toBeDisabled();
  const before = await page.evaluate(() => window.dihorPreview.getServiceCalls().length);
  await button.evaluate(element => element.click());
  expect(await page.evaluate(() => window.dihorPreview.getServiceCalls().length)).toBe(before);
  await setState(page, 'switch.kitchen_led', 'off');
  await expect(button).toBeEnabled();
});

test('TV mute, service failure and unsupported capabilities', async ({ page, hasTouch }) => {
  const card = page.locator('dihor-tv-remote-card');
  const mute = card.getByRole('button', { name: 'Mute', exact: true });
  await activate(mute, hasTouch);
  const unmute = card.getByRole('button', { name: 'Unmute', exact: true });
  await expect(unmute).toHaveAttribute('aria-pressed','true');
  await page.evaluate(() => window.dihorPreview.failNextService());
  await activate(card.getByRole('button', { name: 'Volume up' }), hasTouch);
  await expect(card.getByRole('status')).toHaveText('TV command failed');
  await setState(page, 'media_player.living_room_tv', 'playing', { supported_features: 0 });
  await expect(card.getByRole('button', { name: 'Volume up' })).toBeDisabled();
  await setState(page, 'media_player.living_room_tv', 'unavailable', { supported_features: 1464 });
  await expect(card.locator('.tv-remote-app-name')).toHaveText('Unavailable');
  await expect(card.locator('button').first()).toBeDisabled();
});

test('Person fallback and recovery; battery data survives a missing sensor', async ({ page }) => {
  const card = page.locator('dihor-person-card');
  await expect(card.locator('.person-avatar-fallback')).toBeVisible();
  await setState(page, 'sensor.tomek_iphone_battery_level', 'unavailable');
  await expect(card.locator('.person-phone-battery')).toContainText('67%');
  await setState(page, 'person.tomek', 'home', { entity_picture: svgAvatar });
  await expect(card.locator('img.person-avatar')).toBeVisible();
  await expect.poll(() => card.locator('img.person-avatar').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
});

test('Minecraft unknown is not online', async ({ page }) => {
  const card = page.locator('dihor-minecraft-card');
  await expect(card.locator('.dihor-card-title')).toContainText('Survival Server');
  await expect(card.locator('.dihor-badge')).toHaveText('Online');
  await expect(card.locator('.stat-value').first()).toHaveText('5 / 20');
  await setState(page, 'server_minecraft_status', 'unknown');
  await expect(card.locator('.dihor-badge')).toHaveText('Unknown');
  await setState(page, 'server_minecraft_status', 'off');
  await expect(card.locator('.dihor-badge')).toHaveText('Offline');
});

test('narrow TV card uses its own width; reduced motion is respected', async ({ page }) => {
  const card = page.locator('dihor-tv-remote-card');
  await card.evaluate(element => { element.style.width = '240px'; });
  const controls = card.locator('.tv-remote-controls');
  await expect.poll(() => controls.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const box = await card.locator('button').first().boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => card.locator('button').first().evaluate(el => getComputedStyle(el).transitionDuration.split(',').every(t => parseFloat(t) === 0))).toBe(true);
});

test('theme changes retain correct active state and register all four cards', async ({ page, hasTouch }) => {
  const on = page.locator('dihor-toggle-button-card').first().locator('button');
  const before = await color(on);
  await activate(page.locator('#toggle-theme'), hasTouch);
  await expect(on).toHaveAttribute('aria-pressed','true');
  await expect.poll(() => color(on)).not.toBe(before);
  const registered = await page.evaluate(() => ['dihor-toggle-button-card','dihor-person-card','dihor-minecraft-card','dihor-tv-remote-card'].every(name => !!customElements.get(name)) && !customElements.get('dihor-clock-card'));
  expect(registered).toBe(true);
});
