import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
const { validateDocs } = createRequire(import.meta.url)('../../scripts/check-docs-manifest.js');

describe('docs manifest validation', () => {
  let root: string;
  const name = 'dihor-test-card';
  const manifest = [{id:'test',folder:'test',name,usage:[{key:'type',value:'custom:'+name}],preview:{css:name+'.css'}}];
  const write = (file: string, value: string) => {
    const target = join(root, file);
    mkdirSync(dirname(target), {recursive:true});
    writeFileSync(target, value);
  };
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'dihor-docs-'));
    write('src/cards/cards-docs.json', JSON.stringify(manifest));
    write('docs/cards/cards-docs.json', JSON.stringify(manifest));
    write('src/index.ts', "import './cards/test/dihor-test-card';");
    write('src/cards/test/dihor-test-card.ts', "customElements.define('dihor-test-card', TestCard); registerCustomCard({type: 'dihor-test-card'});");
    write('docs/index.html', "value: 'custom:dihor-test-card'");
    write('docs/dihor-glass-cards.js', name);
    write('src/cards/test/dihor-test-card.css', '.test {}');
    write('docs/cards/test/dihor-test-card.css', '.test {}');
    for (const style of ['theme.css','core.css']) {
      write('src/shared/styles/'+style, '.base {}');
      write('docs/cards/'+style, '.base {}');
    }
    vi.spyOn(console,'log').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(root, {recursive:true,force:true});
  });
  it('accepts a consistent fixture', () => expect(() => validateDocs(root)).not.toThrow());
  it('rejects a missing card from the runtime bundle', () => {
    write('docs/dihor-glass-cards.js','other-card');
    expect(() => validateDocs(root)).toThrow('Missing card from bundle');
  });
  it('rejects a missing manifest entry even when both manifests agree', () => {
    mkdirSync(join(root,'src/cards/forgotten'), {recursive:true});
    expect(() => validateDocs(root)).toThrow('Missing or stale source card manifest entry');
  });
  it('rejects stale copied styles', () => {
    write('docs/cards/test/dihor-test-card.css','.stale {}');
    expect(() => validateDocs(root)).toThrow('Stale preview CSS');
  });
  it('rejects duplicate registrations and invalid preview type', () => {
    const duplicate = JSON.stringify([...manifest,...manifest]);
    write('src/cards/cards-docs.json', duplicate);
    write('docs/cards/cards-docs.json', duplicate);
    expect(() => validateDocs(root)).toThrow('Duplicate card manifest entry');
    write('src/cards/cards-docs.json', JSON.stringify(manifest));
    write('docs/cards/cards-docs.json', JSON.stringify(manifest));
    write('docs/index.html', readFileSync(join(root,'docs/index.html'),'utf8')+"; value: 'custom:obsolete-card'");
    expect(() => validateDocs(root)).toThrow('Preview references unregistered card');
  });
});
