import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const script = ['effects', 'save', 'builtin-sets', 'sets', 'store', 'verdicts', 'ui']
  .map(name => read(`src/${name}.js`).replace(/^import .*\n/gm, '').replace(/^export /gm, ''))
  .join('\n');
const html = read('src/index.html')
  .replace('/*LICENSE*/', () => read('LICENSE-GAME'))
  .replace('/*STYLE*/', () => read('src/style.css'))
  .replace('/*SCRIPT*/', () => `(() => {\n'use strict';\n${script}\n})();`);
mkdirSync(new URL('dist', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/glyph-advisor.html', import.meta.url), html);
