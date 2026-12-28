import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { decodeSave, readState } from '../src/save.js';
import { isKnown } from '../src/effects.js';

// Real exports are private and git-ignored; every .txt in test/fixtures/ is checked.
const dir = new URL('fixtures/', import.meta.url);
const files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.txt')) : [];
test('real saves decode cleanly', { skip: !files.length && 'no save in test/fixtures/' }, async () => {
  for (const file of files) {
    const s = readState(await decodeSave(readFileSync(new URL(file, dir), 'utf8')));
    const all = [...s.inventory, ...s.equipped];
    assert.ok(all.length > 0, file);
    assert.deepEqual(all.filter(g => !isKnown(g) || !Number.isFinite(g.strength) || !(g.idx >= 0 && g.idx < 120)), []);
    assert.equal(new Set(s.inventory.map(g => g.idx)).size, s.inventory.length);
    assert.equal(new Set(all.map(g => g.id)).size, all.length);
  }
});
