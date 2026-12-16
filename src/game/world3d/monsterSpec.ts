// Maps a monster definition to the visual spec the procedural 3D generator
// (proto3d/lowpolyMonster) understands. Shared by the overworld and the arena.
import { ELEMENT_COLORS } from '@data/elements';
import { RARITY_COLORS, RARITY_RANK } from '@data/rarities';
import { MONSTER_DEFS } from '@data/monsters';
import { getMonsterFaction } from '@data/factions';
import type { MonsterVisualSpec } from '../../proto3d/lowpolyMonster';

export function monsterSpec(defId: string, id: string, stage?: MonsterVisualSpec['stage']): MonsterVisualSpec {
  const def = MONSTER_DEFS[defId];
  const el = def?.elements[0] ?? 'Fire';
  return {
    id,
    element: el,
    elementColor: (ELEMENT_COLORS as Record<string, number>)[el] ?? 0x888888,
    accentColor: parseInt((RARITY_COLORS[def?.rarity ?? 'Common']).replace('#', ''), 16),
    rarityRank: RARITY_RANK[def?.rarity ?? 'Common'],
    // Faction drives the visible good/evil design cues.
    faction: def ? getMonsterFaction(def) : 'Neutral',
    // Evolution stage → a different model per age (Baby/Juvenile/Adult/Elder).
    stage,
  };
}
