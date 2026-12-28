import { TYPES, effectIdsFor } from './effects.js';
import { UNLOCKS } from './builtin-sets.js';

const KEY = 'glyph-advisor-edits';
export class EditsError extends Error {}
export const EMPTY_EDITS = { version: 1, custom: [], disabled: [], overrides: {}, includeProtected: false,
  unlockedOnly: false };

const isText = x => typeof x === 'string';
const isObject = x => typeof x === 'object' && x !== null && !Array.isArray(x);
const isSlot = s => isObject(s) && TYPES.includes(s.type) && Number.isInteger(s.count) && s.count > 0
  && s.count <= 5 && [s.required, s.preferred].every(ids => Array.isArray(ids)
    && ids.every(id => effectIdsFor(s.type).includes(id)));
const isSlots = x => Array.isArray(x) && x.every(isSlot);
const isSet = s => isObject(s) && isText(s.id) && isText(s.name) && isText(s.note) && isSlots(s.slots)
  && typeof s.enabled === 'boolean' && ['checked', 'unchecked'].includes(s.status)
  && (s.url === null || (isText(s.url) && s.url.startsWith('https://')))
  && (s.unlock === null || Object.hasOwn(UNLOCKS, s.unlock));

export function importEdits(text) {
  let e;
  try { e = JSON.parse(text); } catch { throw new EditsError('The file is not valid JSON.'); }
  if (isObject(e)) e.unlockedOnly ??= false; // files saved before this switch existed
  const ok = isObject(e) && e.version === 1 && Array.isArray(e.custom) && e.custom.every(isSet)
    && Array.isArray(e.disabled) && e.disabled.every(isText) && isObject(e.overrides)
    && Object.values(e.overrides).every(isSlots) && typeof e.includeProtected === 'boolean'
    && typeof e.unlockedOnly === 'boolean';
  if (!ok) throw new EditsError('This is not a set file made by this page.');
  return e;
}

export const exportEdits = edits => JSON.stringify(edits, null, 2);

export function loadEdits(storage) {
  try {
    return importEdits(storage.getItem(KEY));
  } catch {
    return structuredClone(EMPTY_EDITS);
  }
}

export function saveEdits(storage, edits) {
  try { storage.setItem(KEY, exportEdits(edits)); } catch { return false; }
  return true;
}
