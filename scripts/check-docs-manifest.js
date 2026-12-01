const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
function validateDocs(root = path.resolve(__dirname, '..')) {
  const read = (file) => fs.readFileSync(path.join(root, file));
  const text = (file) => read(file).toString('utf8');
  const json = (file) => JSON.parse(text(file));
  const manifest = json('src/cards/cards-docs.json');
  assert.ok(Array.isArray(manifest) && manifest.length > 0, 'Card manifest is empty');
  assert.deepEqual(json('docs/cards/cards-docs.json'), manifest, 'Preview manifest differs');
  const names = new Set();
  const ids = new Set();
  const folders = new Set();
  const index = text('src/index.ts');
  const bundle = text('docs/dihor-glass-cards.js');
  const preview = text('docs/index.html');

  for (const card of manifest) {
    const { id, folder, name, usage } = card;
    const css = card.preview?.css;
    assert.ok(id && folder && name && css, 'Invalid manifest entry: ' + JSON.stringify(card));
    assert.ok(!ids.has(id) && !names.has(name) && !folders.has(folder), 'Duplicate card manifest entry: ' + name);
    ids.add(id); names.add(name); folders.add(folder);
    assert.equal(usage?.find(item => item.key === 'type')?.value, 'custom:' + name, 'Invalid usage type: ' + name);
    for (const variant of card.variants ?? []) {
      assert.equal(variant.usage?.find(item => item.key === 'type')?.value, 'custom:' + name, 'Invalid variant type: ' + name);
    }
    const modulePath = 'cards/' + folder + '/' + name;
    const source = text('src/' + modulePath + '.ts');
    assert.ok(index.includes('./' + modulePath), 'Missing entry point: ' + name);
    assert.ok(source.includes("customElements.define('" + name + "'"), 'Missing custom element registration: ' + name);
    assert.ok(source.includes("type: '" + name + "'"), 'Missing card picker registration: ' + name);
    assert.ok(bundle.includes(name), 'Missing card from bundle: ' + name);
    assert.ok(preview.includes('custom:' + name), 'Missing live preview: ' + name);
    const cssPath = folder + '/' + css;
    assert.ok(read('src/cards/' + cssPath).equals(read('docs/cards/' + cssPath)), 'Stale preview CSS: ' + cssPath);
  }

  const actualFolders = fs.readdirSync(path.join(root, 'src/cards'), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.deepEqual(actualFolders, [...folders].sort(), 'Missing or stale source card manifest entry');
  const docsFolders = fs.readdirSync(path.join(root, 'docs/cards'), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.deepEqual(docsFolders, [...folders].sort(), 'Missing or stale preview card assets');
  for (const shared of ['theme.css', 'core.css']) {
    assert.ok(read('src/shared/styles/' + shared).equals(read('docs/cards/' + shared)), 'Stale shared CSS: ' + shared);
  }
  for (const [, type] of preview.matchAll(/value:\s*['"]custom:([^'"]+)['"]/g)) {
    assert.ok(names.has(type), 'Preview references unregistered card: ' + type);
  }
  assert.ok(!bundle.includes('dihor-clock-card'), 'Removed clock is still bundled');
  console.log('Docs manifest validation passed:', [...names].join(', '));
}

module.exports = { validateDocs };
if (require.main === module) validateDocs();
