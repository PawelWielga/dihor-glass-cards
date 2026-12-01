const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));
const json = (file) => JSON.parse(read(file).toString('utf8'));
const pkg = json('package.json');
const lock = json('package-lock.json');
const manifest = json('hacs.json');
const version = json('docs/version.json');
assert.equal(pkg.license, 'MIT', 'package license must be MIT');
assert.equal(lock.packages[''].license, pkg.license, 'lockfile license must match');
assert.ok(read('LICENSE').toString('utf8').startsWith('MIT License\n'), 'LICENSE must be MIT');
assert.equal(lock.version, pkg.version, 'package-lock version must match package.json');
assert.equal(lock.packages[''].version, pkg.version, 'lockfile root version must match');
assert.equal(version.version, pkg.version, 'preview version must match package.json');
assert.equal(typeof manifest.name, 'string', 'HACS display name must be a string');
assert.ok(manifest.name.trim(), 'HACS display name must not be empty');
assert.equal(manifest.filename, pkg.name + '.js', 'HACS filename must match release asset');
assert.equal(path.basename(manifest.filename), manifest.filename, 'Use a basename, not a path');
const dist = read('dist/' + manifest.filename);
const preview = read('docs/' + manifest.filename);
assert.ok(dist.length > 0, 'Runtime bundle is empty');
const runtime = dist.toString('utf8');
assert.ok(runtime.startsWith('/*! @license'), 'Bundle must include full runtime license notices');
assert.ok(runtime.includes('Third-party runtime notices'), 'Bundle must include third-party attribution');
for (const name of ['lit-html', 'lit-element', '@lit/reactive-element']) {
  assert.ok(runtime.includes(name + '@'), 'Missing runtime license notice: ' + name);
}
assert.ok(dist.equals(preview), 'Runtime and preview bundle differ');
assert.ok(!dist.toString('utf8').includes('dihor-clock-card'), 'Removed clock is still bundled');
console.log('Release validation passed:', pkg.version, crypto.createHash('sha256').update(dist).digest('hex'));
