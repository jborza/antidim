import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('single self-contained file', () => {
  execFileSync('node', ['build.js']);
  const html = readFileSync('dist/glyph-advisor.html', 'utf8');
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|^import |fetch\(|innerHTML/m);
  assert.match(html, /Copyright \(c\) 2017 IvarK/);
  // one classic script that parses: catches duplicate names left over from concatenating modules
  assert.doesNotThrow(() => new vm.Script(html.match(/<script>([\s\S]*)<\/script>/)[1]));
});
