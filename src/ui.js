import { TYPES, effectIdsFor, effectsOf, isKnown, describeEffect, rarity } from './effects.js';
import { decodeSave, readState } from './save.js';
import { UNLOCKS } from './builtin-sets.js';
import { mergeSets, availableSets } from './sets.js';
import { loadEdits, saveEdits, exportEdits, importEdits } from './store.js';
import { judge, recommend, compareHeading, goalWarnings } from './verdicts.js';

// Reality is Y because R is Replication, as in the community guides.
const SYMBOLS = { power: 'P', infinity: 'I', replication: 'R', time: 'T', dilation: 'D', effarig: 'E',
  reality: 'Y', cursed: 'C', companion: '♥' };
const WORDS = { keep: 'Keep', sacrifice: 'Sacrifice', yourCall: 'Your call', unknown: 'No verdict' };

const $ = id => document.getElementById(id);
const WEB_HOW = $('how').textContent;
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.flat().filter(c => c !== null && c !== undefined));
  return node;
}
const effectLabel = (type, id) => effectsOf({ type, effects: -1 }).find(e => e.id === id)?.label ?? id;

const storage = (() => {
  try { return window.localStorage; } catch { return { getItem: () => null, setItem() { throw new Error(); } }; }
})();
const edits = loadEdits(storage);
let state = null;
let result = null;
let selected = null;
let situation = '';
let picked = new Set();

const blank = () => readState({});
const sets = () => mergeSets(state ?? blank(), edits);
// Without a save nothing is known to be unlocked, so nothing is hidden.
const shownSets = () => availableSets(sets(), state, Boolean(state) && edits.unlockedOnly);
const locked = set => set.unlock !== null && !UNLOCKS[set.unlock].test(state ?? blank());

function changed() {
  if (!saveEdits(storage, edits)) {
    $('setError').textContent = 'This browser will not store your changes. Use "Export sets" to keep them.';
  }
  renderSets();
  renderResults();
}

async function load(text) {
  $('error').textContent = '';
  try {
    state = readState(await decodeSave(text));
  } catch (e) {
    state = null;
    $('error').textContent = e.message;
  }
  selected = null;
  renderSets();
  renderResults();
}

function cell(glyph, verdict) {
  const unknown = !isKnown(glyph);
  const name = `${glyph.type} level ${glyph.level}${verdict ? `, ${WORDS[verdict]}` : ''}`;
  return el('button', {
    className: `cell ${verdict ?? ''} ${selected === glyph ? 'selected' : ''} ${picked.has(glyph) ? 'pick' : ''}`, title: name, ariaLabel: name,
    onclick: () => {
      selected = glyph;
      renderResults();
      document.querySelector('.cell.selected')?.focus();
    },
  }, el('b', {}, `${SYMBOLS[glyph.type] ?? '?'}${unknown ? ' !' : ''}`), el('small', {}, String(glyph.level)));
}

function describe(glyph, heading) {
  const lines = isKnown(glyph) ? effectsOf(glyph).map(e => describeEffect(e.id, glyph, state))
    : [`Unknown type or effect (bits ${glyph.effects})`];
  return el('div', {},
    el('h3', {}, heading),
    el('p', {}, `${glyph.type}, level ${glyph.level}, rarity ${rarity(glyph).toFixed(1)}%`),
    state.inventory.includes(glyph)
      ? el('p', {}, `Row ${Math.floor(glyph.idx / 10) + 1}, column ${glyph.idx % 10 + 1}`) : null,
    el('ul', {}, lines.map(line => el('li', {}, line))));
}

function renderDetail() {
  $('detail').classList.toggle('open', Boolean(selected)); // on phones an open panel sits at the bottom of the screen
  if (!selected) return $('detail').replaceChildren('Select a glyph.');
  const verdict = state.inventory.includes(selected) ? result.verdicts.get(selected.id) : null;
  const better = verdict?.betterId != null
    && [...state.inventory, ...state.equipped].find(g => g.id === verdict.betterId);
  $('detail').replaceChildren(
    el('button', { className: 'close', ariaLabel: 'Close glyph details', onclick: () => { selected = null; renderResults(); } }, '✕'),
    el('h2', {}, verdict ? WORDS[verdict.verdict] : 'Equipped'),
    el('p', {}, verdict ? verdict.reason : 'Equipped glyphs are never listed for sacrifice.'),
    el('div', { className: 'compare' }, describe(selected, 'Selected glyph'),
      better ? describe(better, compareHeading(verdict.verdict)) : null));
}

function renderRecommendation() {
  const list = shownSets();
  const set = list.find(s => s.id === situation);
  $('situation').replaceChildren(el('option', { value: '' }, 'Choose a situation…'), ...list.map(s =>
    el('option', { value: s.id, selected: s === set }, locked(s) ? `${s.name} (not unlocked yet)` : s.name)));
  const found = set ? recommend(set, state) : { picks: [], missing: [] };
  picked = new Set(found.picks);
  const where = g => (state.equipped.includes(g) ? 'Equipped now'
    : `Row ${Math.floor(g.idx / 10) + 1}, column ${g.idx % 10 + 1}`);
  $('recommendation').replaceChildren(...(set ? [
    el('p', { className: 'muted small' }, `${set.note} `,
      set.url ? el('a', { href: set.url, target: '_blank', rel: 'noreferrer' }, 'Source') : null),
    el('div', { className: 'picks' }, found.picks.map(g => el('div', { className: 'pickcard' },
      el('strong', {}, `${g.type}, level ${g.level}`),
      el('div', { className: 'muted small' }, `${where(g)} · rarity ${rarity(g).toFixed(1)}%`),
      el('ul', {}, effectsOf(g).map(e => el('li', {}, describeEffect(e.id, g, state))))))),
    ...found.missing.map(m => el('p', { className: 'warn' }, `You are missing ${m.count} ${m.type} glyph(s).`)),
  ] : []));
}

function renderResults() {
  $('results').hidden = !state;
  if (!state) return;
  const labelled = shownSets().map(s => (locked(s) ? { ...s, name: `${s.name} (not unlocked yet)` } : s));
  result = judge(state, labelled, { includeProtected: edits.includeProtected });
  const verdictOf = g => result.verdicts.get(g.id).verdict;
  const unknown = state.inventory.filter(g => verdictOf(g) === 'unknown').length;
  $('warnings').replaceChildren(...[
    !state.inventory.length && !state.equipped.length && 'This save has no glyphs.',
    !state.flags.sacrificeUnlocked && 'Sacrifice is not unlocked: removing a glyph deletes it with no bonus.',
    state.flags.alchemyUnlocked
      && 'Glyph alchemy is unlocked: removing may refine instead, depending on your in-game setting.',
    unknown && `${unknown} glyph(s) have an unknown type or effect, or a shared id, and get no verdict.`,
    ...goalWarnings(state, result.after),
  ].filter(Boolean).map(text => el('p', { className: 'warn' }, text)));
  const count = kind => [...result.verdicts.values()].filter(v => v.verdict === kind).length;
  $('summary').textContent = `120 slots: ${result.before} used → ${result.after} after`;
  const chip = (kind, text) => el('span', { className: `chip ${kind}` }, `${count(kind)} ${text}`);
  $('counts').replaceChildren(
    chip('keep', 'keep'), chip('sacrifice', 'sacrifice'), chip('yourCall', 'your call'),
    el('span', { className: 'muted small' }, `Without the yellow ones too: ${result.after - count('yourCall')}`));
  $('how').textContent = state.mobile
    ? 'This is a mobile save. Sacrifice glyphs in the app, then export again to verify.' : WEB_HOW;
  $('protected').checked = edits.includeProtected;
  $('unlockedOnly').checked = edits.unlockedOnly;
  renderRecommendation();
  const bySlot = new Map(state.inventory.map(g => [g.idx, g]));
  $('grid').replaceChildren(...Array.from({ length: 120 }, (_, i) => {
    const glyph = bySlot.get(i);
    return glyph ? cell(glyph, verdictOf(glyph)) : el('div', { className: 'cell' });
  }));
  $('equipped').replaceChildren(...state.equipped.map(g => cell(g)));
  const names = new Map(labelled.map(s => [s.id, s.name]));
  $('missing').replaceChildren(...result.missing.map(m =>
    el('li', {}, `${names.get(m.setId)}: ${m.count} ${m.type} glyph(s) missing`)));
  renderDetail();
}

function slotEditor(set, save) {
  const slots = structuredClone(set.slots);
  const box = el('div');
  const picker = (slot, key) => el('label', {}, `${key} `, el('select', {
    multiple: true, size: 5,
    onchange: e => { slot[key] = [...e.target.selectedOptions].map(o => o.value); },
  }, effectIdsFor(slot.type).map(id =>
    el('option', { value: id, selected: slot[key].includes(id) }, effectLabel(slot.type, id)))));
  const draw = () => box.replaceChildren(
    ...slots.map((slot, i) => el('div', { className: 'slot' },
      el('select', {
        ariaLabel: 'Glyph type',
        onchange: e => { Object.assign(slot, { type: e.target.value, required: [], preferred: [] }); draw(); },
      }, TYPES.map(t => el('option', { value: t, selected: t === slot.type }, t))),
      el('input', {
        type: 'number', min: 1, max: 5, value: slot.count, ariaLabel: 'How many',
        onchange: e => { slot.count = Math.min(5, Math.max(1, Math.round(Number(e.target.value)) || 1)); draw(); },
      }),
      picker(slot, 'required'), picker(slot, 'preferred'),
      el('button', { onclick: () => { slots.splice(i, 1); draw(); } }, 'Remove glyph'))),
    el('div', { className: 'row' },
      el('button', {
        onclick: () => { slots.push({ type: 'power', count: 1, required: [], preferred: [] }); draw(); },
      }, 'Add glyph'),
      el('button', { onclick: () => save(slots) }, 'Save set')));
  draw();
  return box;
}

const slotText = slot => `${slot.count} × ${slot.type}`
  + ['required', 'preferred'].filter(k => slot[k].length)
    .map(k => `; ${k}: ${slot[k].map(id => effectLabel(slot.type, id)).join(', ')}`).join('');

function renderSets() {
  const open = new Set([...document.querySelectorAll('#sets details[open]')].map(d => d.dataset.id));
  $('sets').replaceChildren(...shownSets().map(set => {
    const custom = edits.custom.find(s => s.id === set.id);
    const editorHost = el('div');
    const edit = () => editorHost.replaceChildren(slotEditor(set, slots => {
      if (custom) custom.slots = slots; else edits.overrides[set.id] = slots;
      changed();
    }));
    const toggle = el('input', {
      type: 'checkbox', checked: set.enabled, ariaLabel: `Use set ${set.name}`,
      onchange: e => {
        edits.disabled = edits.disabled.filter(id => id !== set.id);
        if (!e.target.checked) edits.disabled.push(set.id);
        changed();
      },
    });
    const status = [set.status, set.unlock && `${UNLOCKS[set.unlock].label}${state && locked(set) ? ', not unlocked yet' : ''}`,
      edits.overrides[set.id] && 'edited'].filter(Boolean).join(' · ');
    const details = el('details', { open: open.has(set.id) },
      el('summary', {}, toggle, ` ${set.name} (${status})`),
      el('p', {}, set.note, ' ', set.url ? el('a', { href: set.url, target: '_blank', rel: 'noreferrer' }, 'Source') : null),
      el('ul', {}, set.slots.map(slot => el('li', {}, slotText(slot)))),
      el('div', { className: 'row' },
        el('button', { onclick: edit }, 'Edit'),
        edits.overrides[set.id] ? el('button', {
          onclick: () => { delete edits.overrides[set.id]; changed(); },
        }, 'Undo edits') : null,
        custom ? el('button', {
          onclick: () => { edits.custom = edits.custom.filter(s => s !== custom); changed(); },
        }, 'Delete set') : null),
      editorHost);
    details.dataset.id = set.id;
    return details;
  }));
}

$('load').onclick = () => load($('paste').value);
$('file').onchange = async e => {
  const [file] = e.target.files;
  if (file) {
    // Keep the text visible: the file chooser resets, and the box then shows what was read.
    $('paste').value = await file.text();
    await load($('paste').value);
  }
  e.target.value = '';
};
$('protected').onchange = e => { edits.includeProtected = e.target.checked; changed(); };
$('unlockedOnly').onchange = e => { edits.unlockedOnly = e.target.checked; changed(); };
$('situation').onchange = e => { situation = e.target.value; renderResults(); };
$('add').onclick = () => {
  const name = window.prompt('Name of the new set');
  if (!name) return;
  edits.custom.push({ id: `custom-${Date.now()}`, name, slots: [], enabled: true, status: 'unchecked',
    url: null, note: 'Added by you. Use Edit to choose its glyphs.', unlock: null });
  changed();
};
$('export').onclick = () => {
  const link = el('a', {
    href: URL.createObjectURL(new Blob([exportEdits(edits)], { type: 'application/json' })),
    download: 'glyph-sets.json',
  });
  link.click();
  URL.revokeObjectURL(link.href);
};
$('import').onchange = async e => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    Object.assign(edits, importEdits(await file.text()));
    $('setError').textContent = '';
    changed();
  } catch (error) {
    $('setError').textContent = error.message;
  }
};
renderSets();
