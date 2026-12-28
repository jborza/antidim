import { effectsOf, isKnown } from './effects.js';
import { BUILTIN_SETS } from './builtin-sets.js';

// shortcut: preset ids follow list position, so disabling one is lost on reorder; key by name if that bites.
export const presetSets = state => state.presets.map((preset, i) => ({
  id: `preset-${i}`, name: `Preset "${preset.name || i + 1}"`, enabled: true, status: 'preset',
  url: null, note: 'From your in-game presets.', unlock: null,
  slots: preset.glyphs.filter(isKnown).map(g =>
    ({ type: g.type, count: 1, required: effectsOf(g).map(e => e.id), preferred: [] })),
}));

export const mergeSets = (state, edits) => [...BUILTIN_SETS, ...presetSets(state), ...edits.custom]
  .map(set => ({ ...set, slots: structuredClone(edits.overrides[set.id] ?? set.slots),
    enabled: set.enabled && !edits.disabled.includes(set.id) }));
