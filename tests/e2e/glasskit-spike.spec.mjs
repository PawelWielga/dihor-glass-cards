import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const upstream = readFileSync(new URL('../fixtures/glasskit/button.css', import.meta.url), 'utf8');
const adapter = readFileSync(new URL('../fixtures/glasskit/adapter.css', import.meta.url), 'utf8');
const local = readFileSync(new URL('../../src/cards/toggle-button/dihor-toggle-button-card.css', import.meta.url), 'utf8');

test('GlassKit spike: shadow DOM, reactive toggle and HA theme', async ({page, hasTouch}, info) => {
  await page.route('https://**/*', route => route.abort());
  await page.goto('/');
  const baseline = page.locator('dihor-toggle-button-card').nth(1);
  await expect(baseline.locator('button')).toBeVisible();
  const localOff = await baseline.locator('button').evaluate(el => getComputedStyle(el).backgroundImage);
  await baseline.evaluate((card, {upstream,adapter}) => {
    card.setAttribute('data-spike-theme','dark');
    const root = card.shadowRoot;
    const css = upstream + '\n' + adapter;
    if (root.adoptedStyleSheets?.length) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    } else {
      const style = document.createElement('style');
      style.textContent = css;
      root.append(style);
    }
  }, {upstream,adapter});
  const button = baseline.locator('button');
  const activate = () => hasTouch ? button.tap() : button.click();
  const off = await button.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(off).toContain('linear-gradient');
  expect(off).not.toBe(localOff);
  await activate();
  await expect(button).toHaveAttribute('aria-pressed','true');
  await expect.poll(() => button.evaluate(el => getComputedStyle(el).backgroundImage)).not.toBe(off);
  const on = await button.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(on).toContain('linear-gradient');
  await activate();
  await expect(button).toHaveAttribute('aria-pressed','false');
  if (!hasTouch) await page.mouse.move(0,0);
  await expect.poll(() => button.evaluate(el => getComputedStyle(el).backgroundImage)).toBe(off);
  await baseline.evaluate(el => el.setAttribute('data-spike-theme','light'));
  const light = await button.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(light).not.toBe(off);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect.poll(() => button.evaluate(el => getComputedStyle(el).transitionDuration.split(',').every(t => parseFloat(t)===0))).toBe(true);
  await page.evaluate(() => window.dihorPreview.setEntityState('switch.kitchen_led','unavailable'));
  await expect(button).toBeDisabled();
  // The :active press scale can outlast the tap; wait for the resting size.
  await expect.poll(async () => {
    const size = await button.boundingBox();
    return Math.round(Math.min(size.height, size.width));
  }).toBeGreaterThanOrEqual(44);
  // Raw CSS and gzip of the prototype source, not a minified production bundle delta.
  const metrics = {
    project:info.project.name, localCss:Buffer.byteLength(local), localGzip:gzipSync(local).length,
    candidateCss:Buffer.byteLength(upstream+adapter), candidateGzip:gzipSync(upstream+adapter).length,
    off, on, light
  };
  console.log('GLASSKIT_SPIKE '+JSON.stringify(metrics));
});

test('GlassKit spike: comparative update timing (diagnostic only)', async ({page},info) => {
  await page.route('https://**/*', route => route.abort());
  await page.goto('/');
  await expect(page.locator('dihor-toggle-button-card').first().locator('button')).toBeVisible();
  const metrics = await page.evaluate(async ({upstream,adapter}) => {
    const hass = document.querySelector('dihor-toggle-button-card').hass;
    const entity='switch.kitchen_led';
    const raf = () => new Promise(resolve => requestAnimationFrame(resolve));
    const fixture=document.createElement('div');
    fixture.style.cssText='position:fixed;inset:0;z-index:9999;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:4px;align-content:start;background:linear-gradient(120deg,#175f45,#233455)';
    document.body.append(fixture);
    const results={};
    for (const variant of ['local','candidate']) {
      const cards=[];
      for(let i=0;i<16;i++){
        const card=document.createElement('dihor-toggle-button-card');
        card.style.height='52px';
        card.setConfig({entity,label:'Test'});
        card.hass=hass;
        fixture.append(card);
        await card.updateComplete;
        if(variant==='candidate'){
          card.setAttribute('data-spike-theme','dark');
          const root=card.shadowRoot;
          const css=upstream+'\n'+adapter;
          if(root.adoptedStyleSheets?.length){
            const sheet=new CSSStyleSheet();
            sheet.replaceSync(css);
            root.adoptedStyleSheets=[...root.adoptedStyleSheets,sheet];
          }else{
            const style=document.createElement('style');
            style.textContent=css;
            root.append(style);
          }
        }
        cards.push(card);
      }
      await raf();await raf();
      const elapsed=[];
      for(let i=0;i<10;i++){
        const start=performance.now();
        const next={...hass,states:{...hass.states,[entity]:{...hass.states[entity],state:i%2?'off':'on'}}};
        for(const card of cards)card.hass=next;
        await Promise.all(cards.map(card=>card.updateComplete));
        for(const card of cards)card.shadowRoot.querySelector('button').getBoundingClientRect();
        elapsed.push(performance.now()-start);
        await raf();
      }
      elapsed.sort((a,b)=>a-b);
      results[variant]={medianMs:elapsed[5],maxMs:elapsed[9],samples:elapsed.length};
      fixture.replaceChildren();
    }
    fixture.remove();
    return results;
  },{upstream,adapter});
  console.log('GLASSKIT_TIMING '+JSON.stringify({project:info.project.name,...metrics}));
  expect(metrics.local.samples).toBe(10);
  expect(metrics.candidate.samples).toBe(10);
});
