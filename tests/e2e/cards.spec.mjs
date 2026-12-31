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

test('Minecraft accepts a server address as the prefix', async ({ page }) => {
  const card = page.locator('dihor-minecraft-card');
  await card.evaluate(element => {
    const values = { 'binary_sensor.192_168_0_187_25565_status':'on', 'sensor.192_168_0_187_25565_world_message':'Zapraszamy',
      'sensor.192_168_0_187_25565_version':'Paper 26.3', 'sensor.192_168_0_187_25565_players_online':'0',
      'sensor.192_168_0_187_25565_players_max':'5', 'sensor.192_168_0_187_25565_latency':'2' };
    const states = Object.fromEntries(Object.entries(values).map(([id, state]) => [id, { state, attributes:{} }]));
    element.setConfig({ entity_prefix:'192.168.0.187:25565' });
    element.hass = { ...element.hass, states };
  });
  await expect(card.locator('.dihor-badge')).toHaveText('Online');
  await expect(card.locator('.info-value')).toHaveText('Zapraszamy');
  await expect(card.locator('.stat-value')).toHaveText(['0 / 5', '2 ms', 'Paper 26.3']);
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


test('all four cards reject malformed required configuration', async ({ page }) => {
  const cases = [
    ['dihor-toggle-button-card', {}, 'entity is required'],
    ['dihor-person-card', {}, 'Entity is required'],
    ['dihor-tv-remote-card', {entity:'switch.test'}, 'media_player'],
    ['dihor-minecraft-card', {entity_prefix:123}, 'entity_prefix is required'],
    ['dihor-minecraft-card', {entity_prefix:'   '}, 'entity_prefix is required'],
  ];
  for (const [type, config, message] of cases) {
    const error = await page.evaluate(({type, config}) => {
      const element = document.createElement(type);
      try { element.setConfig(config); return ''; }
      catch (error) { return error.message; }
    }, {type, config});
    expect(error).toContain(message);
  }
});

test('TV image fallback resets after app change and resolver recovers after offline', async ({ page }) => {
  const tv = page.locator('dihor-tv-remote-card');
  await page.route('**/missing-tv-icon.png', route => route.fulfill({status:404, body:''}));
  await tv.evaluate((el, good) => el.setConfig({
    entity:'media_player.living_room_tv',
    app_image_urls:{ Netflix:'/missing-tv-icon.png', YouTube:good },
    default_app_icon:'mdi:television'
  }), svgAvatar);
  await expect(tv.locator('.tv-remote-app-icon ha-icon')).toBeVisible();
  await setState(page, 'media_player.living_room_tv', 'playing', {app_name:'YouTube'});
  await expect.poll(() => tv.locator('.tv-remote-app-icon img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);

  let calls = 0;
  await page.route('**/api/test-icon?*', route => {
    calls++;
    return calls === 1 ? route.fulfill({status:503, body:'unavailable'}) :
      route.fulfill({json:{icon_url:svgAvatar, app_name:'Test App'}});
  });
  await tv.evaluate(el => el.setConfig({
    entity:'media_player.living_room_tv',
    app_icon_source:'play_store',
    icon_resolver_url:'/api/test-icon',
  }));
  const failed = page.waitForResponse(response => response.url().includes('/api/test-icon?') && response.status() === 503);
  await setState(page, 'media_player.living_room_tv', 'playing', {app_name:'com.test.app'});
  await failed;
  await expect.poll(() => calls).toBe(1);
  await expect(tv.locator('.tv-remote-app-icon ha-icon')).toBeVisible();
  // Ensure the response has been processed before simulating reconnect.
  await page.waitForTimeout(100);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => calls).toBe(2);
  await expect(tv.locator('.tv-remote-app-name')).toHaveText('Test App');
  await expect.poll(() => tv.locator('.tv-remote-app-icon img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
});

test('battery state distinguishes zero, unknown charging and fully charged', async ({ page }) => {
  const person = page.locator('dihor-person-card');
  await person.evaluate(el => el.setConfig({
    entity:'person.tomek', phone_entity:'device_tracker.tomek_iphone',
    battery_entity:'sensor.tomek_iphone_battery_level',
    battery_charging_entity:'sensor.tomek_iphone_battery_state',
  }));
  const battery = person.locator('.person-phone-battery');
  await setState(page,'sensor.tomek_iphone_battery_level','0');
  await setState(page,'sensor.tomek_iphone_battery_state','unknown');
  await expect(battery).toContainText('0%');
  await expect(battery).toHaveAttribute('title','Charging status unknown');
  await setState(page,'sensor.tomek_iphone_battery_state','Charging');
  await expect(battery).toHaveClass(/is-charging/);
  await setState(page,'sensor.tomek_iphone_battery_level','100');
  await setState(page,'sensor.tomek_iphone_battery_state','Full');
  await expect(battery).toContainText('100%');
  await expect(battery).not.toHaveClass(/is-charging/);
  await expect(battery).toHaveAttribute('title','Not charging');
});

test('keyboard activation respects the configured toggle action', async ({page}) => {
  const card = page.locator('dihor-toggle-button-card').nth(1);
  const button = card.locator('button');
  await button.focus();
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed','true');
  await button.press('Space');
  await expect(button).toHaveAttribute('aria-pressed','false');
});


test('person avatar retries the same URL on reconnect and respects picture configuration', async ({page}) => {
  const person = page.locator('dihor-person-card');
  let reachable = false;
  const avatarPath = '/test-person-avatar.svg';
  await page.route('**/test-person-avatar.svg', route => reachable
    ? route.fulfill({contentType:'image/svg+xml', headers:{'cache-control':'no-store'}, body:decodeURIComponent(svgAvatar.split(',')[1])})
    : route.fulfill({status:503, headers:{'cache-control':'no-store'}, body:'offline'}));
  await setState(page,'person.tomek','home',{entity_picture:avatarPath});
  await expect(person.locator('.person-avatar-fallback')).toBeVisible();
  const fallbackSize = await person.locator('.person-avatar-wrap').boundingBox();
  reachable = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => person.locator('img.person-avatar').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const loadedSize = await person.locator('.person-avatar-wrap').boundingBox();
  expect(loadedSize.width).toBe(fallbackSize.width);
  expect(loadedSize.height).toBe(fallbackSize.height);

  await person.evaluate(el => el.setConfig({entity:'person.tomek', show_entity_picture:false}));
  await expect(person.locator('.person-avatar-fallback')).toBeVisible();
  await expect(person.locator('img.person-avatar')).toHaveCount(0);
  await person.evaluate(el => el.setConfig({entity:'person.tomek', show_entity_picture:true}));
  await expect.poll(() => person.locator('img.person-avatar').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
});

test('person without actions is not a keyboard button; diagnostic action remains available', async ({page}) => {
  const person = page.locator('dihor-person-card');
  await person.evaluate(el => el.setConfig({
    entity:'person.tomek', tap_action:{action:'none'}, hold_action:{action:'none'}, double_tap_action:{action:'none'}
  }));
  const root = person.locator('.person-card');
  await expect(root).not.toHaveAttribute('role','button');
  await expect(root).not.toHaveAttribute('tabindex','0');
  await person.evaluate(el => {
    el.setConfig({entity:'person.tomek'});
    el.dataset.actionCount = '0';
    el.addEventListener('hass-action', event => {
      if (event.detail.action === 'tap' && event.detail.config.tap_action.action === 'more-info') {
        el.dataset.actionCount = String(Number(el.dataset.actionCount) + 1);
      }
    });
  });
  await expect(root).toHaveAttribute('role','button');
  await root.focus();
  await root.press('Enter');
  await expect(person).toHaveAttribute('data-action-count','1');
  await root.press('Space');
  await expect(person).toHaveAttribute('data-action-count','2');
  await expect.poll(() => root.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
});

test('all cards stay within their own width with long labels and enlarged text', async ({page}) => {
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '20px';
    const long = 'VeryLongDashboardDeviceNameWithoutSpaces';
    const configs = [
      ['dihor-toggle-button-card', {entity:'switch.kitchen_led', label:long, show_label_under:true}],
      ['dihor-person-card', {entity:'person.tomek', name:long, phone_entity:'device_tracker.tomek_iphone', phone_name:long}],
      ['dihor-minecraft-card', {entity_prefix:'server_minecraft', title:long}],
      ['dihor-tv-remote-card', {entity:'media_player.living_room_tv', name:long}],
    ];
    const hass = document.querySelector('dihor-toggle-button-card').hass;
    const fixture = document.createElement('section');
    fixture.id = 'layout-fixture';
    fixture.style.cssText = 'display:grid;gap:12px;width:180px;max-width:none;align-items:start;grid-template-columns:minmax(0,1fr)';
    document.body.append(fixture);
    for (const [type, config] of configs) {
      const card = document.createElement(type);
      card.style.height = 'auto';
      card.setConfig(config);
      card.hass = hass;
      fixture.append(card);
      await card.updateComplete;
    }
  });
  for (const width of [180,240,320,480]) {
    const fixture = page.locator('#layout-fixture');
    await fixture.evaluate((el, width) => { el.style.width = width + 'px'; }, width);
    await expect.poll(() => fixture.evaluate(el => [...el.children].map(card => {
      const surface = card.shadowRoot.querySelector('ha-card, .button-card-root');
      return Boolean(surface) && card.clientWidth > 0 && card.scrollWidth <= card.clientWidth + 2 &&
        surface.scrollWidth <= surface.clientWidth + 2;
    }))).toEqual([true,true,true,true]);
    const tv = fixture.locator('dihor-tv-remote-card');
    const buttons = tv.locator('button');
    for (const button of await buttons.all()) {
      const box = await button.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const label = fixture.locator('dihor-toggle-button-card .glass-label-under');
    await expect(label).toHaveText('VeryLongDashboardDeviceNameWithoutSpaces');
    await expect.poll(() => label.evaluate(el => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
    const battery = fixture.locator('dihor-person-card .person-phone-battery');
    await expect(battery).toContainText('67%');
    await expect.poll(() => battery.evaluate(el => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
  }
});


test('gesture dispatch is isolated across hold, double tap, cancellation and reconnection', async ({page}) => {
  const events = await page.evaluate(async () => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const actions = [];
    const hass = document.querySelector('dihor-toggle-button-card').hass;
    for (const [type, entity] of [['dihor-toggle-button-card','switch.kitchen_led'], ['dihor-person-card','person.tomek']]) {
      const card = document.createElement(type);
      const config = {entity, tap_action:{action:'more-info'}, hold_action:{action:'more-info'}, double_tap_action:{action:'more-info'}};
      card.setConfig(config);
      card.hass = hass;
      document.body.append(card);
      await card.updateComplete;
      card.addEventListener('hass-action', event => actions.push([type,event.detail.action,event.detail.config.entity]));
      const control = () => card.shadowRoot.querySelector('button, ha-card[role="button"]');
      const pointer = (kind, stamp) => {
        const event = new PointerEvent(kind, {bubbles:true,composed:true,pointerType:'touch',pointerId:1,isPrimary:true,button:0,clientX:10,clientY:10});
        Object.defineProperty(event,'timeStamp',{value:stamp});
        control().dispatchEvent(event);
      };
      const click = () => control().dispatchEvent(new MouseEvent('click',{bubbles:true,composed:true,detail:1}));
      pointer('pointerdown',0);
      pointer('pointerup',600);
      click();
      pointer('pointerdown',700);
      pointer('pointerup',750);
      click();
      pointer('pointerdown',790);
      pointer('pointerup',830);
      click();
      pointer('pointerdown',900);
      pointer('pointercancel',940);
      click();
      pointer('pointerdown',1000);
      pointer('pointerup',1040);
      click();
      card.remove();
      document.body.append(card);
      await card.updateComplete;
      await sleep(320);
      pointer('pointerdown',1500);
      card.setConfig({...config});
      await card.updateComplete;
      pointer('pointerup',1540);
      click();
      await sleep(320);
      pointer('pointerdown',2000);
      pointer('pointerup',2040);
      click();
      await sleep(320);
      card.remove();
    }
    return actions;
  });
  expect(events).toEqual([
    ['dihor-toggle-button-card','hold','switch.kitchen_led'],
    ['dihor-toggle-button-card','double_tap','switch.kitchen_led'],
    ['dihor-toggle-button-card','tap','switch.kitchen_led'],
    ['dihor-person-card','hold','person.tomek'],
    ['dihor-person-card','double_tap','person.tomek'],
    ['dihor-person-card','tap','person.tomek'],
  ]);
});

test('toggle pending action cannot survive an unavailable state', async ({page}) => {
  const actions = await page.evaluate(async () => {
    const card = document.createElement('dihor-toggle-button-card');
    const hass = document.querySelector('dihor-toggle-button-card').hass;
    const entity = 'switch.kitchen_led';
    card.setConfig({entity,double_tap_action:{action:'more-info'}});
    card.hass = hass;
    document.body.append(card);
    await card.updateComplete;
    const actions = [];
    card.addEventListener('hass-action', event => actions.push(event.detail.action));
    card.shadowRoot.querySelector('button').dispatchEvent(new MouseEvent('click',{detail:1,bubbles:true,composed:true}));
    card.hass = {...hass,states:{...hass.states,[entity]:{...hass.states[entity],state:'unavailable'}}};
    await card.updateComplete;
    card.hass = hass;
    await card.updateComplete;
    await new Promise(resolve => setTimeout(resolve,320));
    card.remove();
    return actions;
  });
  expect(actions).toEqual([]);
});

test('active color reaches the external label and survives CSS feature fallbacks', async ({page}) => {
  const card = page.locator('dihor-toggle-button-card').nth(1);
  await card.evaluate(el => el.setConfig({entity:'switch.kitchen_led', label:'Custom color', show_label_under:true,active_color:'#d1278d'}));
  const button = card.locator('button');
  const label = card.locator('.glass-label-under');
  await setState(page,'switch.kitchen_led','on');
  await expect(label).toHaveCSS('color','rgb(209, 39, 141)');
  // Simulate unavailable CSS features by selecting the fallback branches of the actual
  // component stylesheets. This validates fallback declarations, not an old Safari engine.
  await card.evaluate(el => {
    const root = el.shadowRoot;
    const flatten = rules => Array.from(rules).map(rule => {
      if ('conditionText' in rule && rule.cssText.startsWith('@supports')) {
        const condition = rule.conditionText;
        if (condition.includes('color-mix')) return '';
        if (condition.includes('backdrop-filter')) return condition.startsWith('not') ? flatten(rule.cssRules) : '';
      }
      // CSSStyleRule also exposes cssRules on engines supporting CSS nesting.
      // Keep ordinary declarations intact; only descend into grouping rules.
      if (rule.type === CSSRule.STYLE_RULE) return rule.cssText;
      if ('cssRules' in rule) return rule.cssText.split('{',1)[0] + '{' + flatten(rule.cssRules) + '}';
      return rule.cssText;
    }).join('\n');
    if (root.adoptedStyleSheets?.length) {
      root.adoptedStyleSheets = root.adoptedStyleSheets.map(sheet => {
        const replacement = new CSSStyleSheet();
        replacement.replaceSync(flatten(sheet.cssRules));
        return replacement;
      });
    } else {
      for (const style of root.querySelectorAll('style')) style.textContent = flatten(style.sheet.cssRules);
    }
  });
  await expect(button).toHaveCSS('background-color','rgb(209, 39, 141)');
  await expect(button).toHaveCSS('border-top-color','rgb(209, 39, 141)');
  await setState(page,'switch.kitchen_led','off');
  await expect(button).not.toHaveCSS('background-color','rgb(209, 39, 141)');
  await setState(page,'switch.kitchen_led','unavailable');
  await expect(button).toBeDisabled();
  await expect(label).not.toHaveCSS('color','rgb(209, 39, 141)');
  await setState(page,'switch.kitchen_led','on');
  await expect(button).toHaveCSS('background-color','rgb(209, 39, 141)');
  await expect(label).toHaveCSS('color','rgb(209, 39, 141)');
});


test('TV discards stale service failures and hides the inactive app', async ({page}) => {
  const tv = page.locator('dihor-tv-remote-card');
  await tv.evaluate(async card => {
    const original = card.hass;
    let rejectOld;
    const old = new Promise((_, reject) => { rejectOld = reject; });
    let calls = 0;
    card.hass = {...original, callService: () => ++calls === 1 ? old : Promise.resolve()};
    await card.updateComplete;
    const up = card.shadowRoot.querySelector('button[aria-label="Volume up"]');
    up.click();
    up.click();
    await Promise.resolve();
    rejectOld(new Error('older request failed'));
    await new Promise(resolve => setTimeout(resolve,0));
    card.dataset.calls = String(calls);
    await card.updateComplete;
  });
  await expect(tv).toHaveAttribute('data-calls','2');
  await expect(tv.locator('.tv-remote-service-error')).toHaveCount(0);
  await tv.evaluate(el => el.setConfig({
    entity:'media_player.living_room_tv',
    app_image_urls:{ Netflix:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="10" height="10"%3E%3C/svg%3E' },
    default_app_icon:'mdi:television'
  }));
  await expect(tv.locator('.tv-remote-app-image')).toHaveCount(1);
  await setState(page,'media_player.living_room_tv','off');
  await expect(tv.locator('.tv-remote-app-name')).toHaveText('Off');
  await expect(tv.locator('.tv-remote-app-image')).toHaveCount(0);
  await expect(tv.getByRole('button',{name:'Volume up'})).toBeDisabled();
});

test('explicit phone and battery stay stable when the person switches tracker', async ({page}) => {
  const person = page.locator('dihor-person-card');
  await person.evaluate(el => el.setConfig({
    entity:'person.tomek', phone_entity:'device_tracker.test_android',
    battery_entity:'sensor.test_android_battery', battery_charging_entity:'binary_sensor.test_android_charging'
  }));
  await setState(page,'device_tracker.test_android','home',{friendly_name:'Test Android', manufacturer:'Samsung', battery_level:41});
  await setState(page,'sensor.test_android_battery','42');
  await setState(page,'binary_sensor.test_android_charging','on');
  await setState(page,'device_tracker.test_router','home',{friendly_name:'Router'});
  await setState(page,'person.tomek','home',{source:'device_tracker.test_router'});
  await expect(person.locator('.person-phone-name')).toHaveText('Test Android');
  await expect(person.locator('.person-phone-battery')).toContainText('42%');
  await expect(person.locator('.person-phone-battery')).toHaveClass(/is-charging/);
  await setState(page,'sensor.test_android_battery','unavailable');
  await expect(person.locator('.person-phone-battery')).toContainText('41%');
  await setState(page,'binary_sensor.test_android_charging','off');
  await expect(person.locator('.person-phone-battery')).not.toHaveClass(/is-charging/);
});

test('cycle card shows predictions and edits records', async ({ page, hasTouch }) => {
  const card = page.locator('dihor-cycle-card').first();
  const calls = () => page.evaluate(() => window.dihorPreview.getServiceCalls().filter(call => call.domain === 'menstruation'));
  const today = new Date().toISOString().slice(0, 10);
  await expect(card.locator('.cycle-ring-text strong')).toHaveText('9');
  await expect(card.locator('.cycle-event em')).toHaveText(['in 1 day', 'in 6 days', 'in 20 days']);
  await expect(card.locator('.cycle-day.is-today')).toHaveAttribute('aria-pressed', 'true');

  await page.evaluate(() => window.dihorPreview.failNextService());
  await activate(card.getByRole('button', { name: 'Period ended' }), hasTouch);
  await expect(card.getByRole('status')).toHaveText('Simulated service failure');

  await activate(card.getByRole('button', { name: 'Period ended' }), hasTouch);
  await expect(card.locator('.cycle-day.is-today')).toHaveClass(/kind-period/);
  expect((await calls()).at(-1)).toMatchObject({ service: 'record_period', data: { config_entry_id: 'preview', end_date: today } });
  await expect(card.getByRole('status')).toHaveText('');

  const before = (await calls()).length;
  await activate(card.getByRole('button', { name: 'Delete record' }), hasTouch);
  expect((await calls()).length).toBe(before);
  await activate(card.getByRole('button', { name: 'Confirm delete' }), hasTouch);
  await activate(card.getByRole('button', { name: 'Period started' }), hasTouch);
  await expect(card.locator('.cycle-ring-text strong')).toHaveText('1');
  expect((await calls()).at(-1)).toMatchObject({ service: 'record_period', data: { start_date: today } });
});

test('cycle card layouts can be switched', async ({ page }) => {
  const card = page.locator('dihor-cycle-card').first();
  const setConfig = config => card.evaluate((element, value) => element.setConfig({ type: 'custom:dihor-cycle-card', ...value }), config);

  await setConfig({ layout: 'bar' });
  await expect(card.locator('.cycle-ring')).toHaveCount(0);
  await expect(card.locator('.cycle-heading strong')).toHaveText('in 20 days');
  await expect(card.locator('.cycle-bar-day')).toHaveText('cycle day 9 of 28');
  await expect(card.locator('.cycle-bar-dates span')).toHaveCount(4);

  await setConfig({ layout: 'tiles' });
  await expect(card.locator('.cycle-tile')).toHaveCount(4);
  await setConfig({ layout: 'tiles', show_fertility: false });
  await expect(card.locator('.cycle-tile')).toHaveCount(2);

  await setConfig({});
  await expect(card.locator('.cycle-event')).toHaveCount(3);
  await expect(setConfig({ layout: 'grid' })).rejects.toThrow('layout must be one of');
});
