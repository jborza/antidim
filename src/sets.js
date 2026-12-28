import { effectsOf, isKnown } from './effects.js';
import { BUILTIN_SETS, UNLOCKS } from './builtin-sets.js';

// The id comes from the content, so a saved "disabled" or edit can never move to a different preset.
const presetId = p => `preset-${JSON.stringify([p.name, p.glyphs.map(g => [g.type, g.effects, g.level, g.strength])])}`;

export const presetSets = state => state.presets.map((preset, i) => ({
  id: presetId(preset), name: `Preset "${preset.name || i + 1}"`, enabled: true, status: 'preset',
  url: null, note: 'From your in-game presets.', unlock: null,
  slots: preset.glyphs.filter(isKnown).map(g =>
    ({ type: g.type, count: 1, required: effectsOf(g).map(e => e.id), preferred: [],
      minLevel: g.level, minStrength: g.strength })),
}));

export const mergeSets = (state, edits) => [...BUILTIN_SETS, ...presetSets(state), ...edits.custom]
  .map(set => ({ ...set, slots: structuredClone(edits.overrides[set.id] ?? set.slots),
    enabled: set.enabled && !edits.disabled.includes(set.id) }));

export const availableSets = (sets, state, unlockedOnly) =>
  (unlockedOnly ? sets.filter(s => s.unlock === null || UNLOCKS[s.unlock].test(state)) : sets);
