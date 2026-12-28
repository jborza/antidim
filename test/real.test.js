import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { decodeSave, readState } from '../src/save.js';
import { isKnown } from '../src/effects.js';

const file = new URL('fixtures/real.txt', import.meta.url);
test('a real save decodes cleanly', { skip: !existsSync(file) && 'no test/fixtures/real.txt' }, async () => {
  const s = readState(await decodeSave(readFileSync(file, 'utf8')));
  assert.deepEqual([...s.inventory, ...s.equipped].filter(g => !isKnown(g)), []);
  assert.equal(new Set(s.inventory.map(g => g.idx)).size, s.inventory.length);
  const all = [...s.inventory, ...s.equipped];
  assert.equal(new Set(all.map(g => g.id)).size, all.length);
});
