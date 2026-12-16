// Deutsche Anzeigenamen für interne Schlüssel.
//
// Elemente, Seltenheiten, Entwicklungsstufen usw. werden im Code als englische
// Schlüssel geführt ('Fire', 'Common', 'Baby' …) — sie stecken in Spielständen,
// Lookups und Vergleichen und dürfen deshalb nicht umbenannt werden. Für alles,
// was der Spieler sieht, laufen sie über diese Tabellen.
import type { ElementType, RarityType, EvolutionStage } from '@gtypes/game';

export const ELEMENT_LABELS: Record<ElementType, string> = {
  Fire: 'Feuer',
  Water: 'Wasser',
  Electric: 'Elektro',
  Earth: 'Erde',
  Air: 'Luft',
  Ice: 'Eis',
  Darkness: 'Dunkelheit',
  Light: 'Licht',
  Metal: 'Metall',
  Poison: 'Gift',
  Combat: 'Kampf',
  Magic: 'Magie',
  Angel: 'Engel',
  Demon: 'Dämon',
  Plant: 'Pflanze',
  Glitch: 'Glitch',
  Time: 'Zeit',
  Crystal: 'Kristall',
  Sand: 'Sand',
  Sound: 'Klang',
  Void: 'Leere',
  Cosmos: 'Kosmos',
  Psycho: 'Psycho',
};

export const RARITY_LABELS: Record<RarityType, string> = {
  Common: 'Gewöhnlich',
  Rare: 'Selten',
  SuperRare: 'Super-Selten',
  Epic: 'Episch',
  Legendary: 'Legendär',
  Elite: 'Elite',
  Mythic: 'Mythisch',
  Transcendent: 'Transzendent',
};

export const STAGE_LABELS: Record<EvolutionStage, string> = {
  Baby: 'Baby',
  Juvenile: 'Jungtier',
  Adult: 'Ausgewachsen',
  Elder: 'Uralt',
};

export const QUEST_CATEGORY_LABELS: Record<string, string> = {
  All: 'Alle',
  Beginner: 'Einsteiger',
  Breeding: 'Zucht',
  Combat: 'Kampf',
  Collection: 'Sammlung',
  Builder: 'Bauen',
};

export const MINIGAME_LABELS: Record<string, string> = {
  TimingBar: 'Timing-Leiste',
  AimClick: 'Ziel-Klick',
  ButtonSequence: 'Tasten-Folge',
  MashButton: 'Hämmern',
  SwipePath: 'Pfad ziehen',
  Rhythm: 'Rhythmus',
};

export function minigameLabel(t: string): string {
  return MINIGAME_LABELS[t] ?? t;
}

export const STAT_LABELS: Record<string, string> = {
  hp: 'LEBEN',
  attack: 'STÄRKE',
  defense: 'ABWEHR',
  speed: 'TEMPO',
  energy: 'ENERGIE',
};

export const ROLE_LABELS: Record<string, string> = {
  Curser: 'Verflucher',
};

/** Anzeigename eines Elements (unbekannte Werte werden unverändert gezeigt). */
export function elementLabel(el: string | undefined | null): string {
  if (!el) return '';
  return (ELEMENT_LABELS as Record<string, string>)[el] ?? el;
}

/** Mehrere Elemente, z. B. „Feuer / Erde“. */
export function elementsLabel(els: readonly string[] | undefined | null, sep = ' / '): string {
  return (els ?? []).map(elementLabel).join(sep);
}

export function rarityLabel(r: string | undefined | null): string {
  if (!r) return '';
  return (RARITY_LABELS as Record<string, string>)[r] ?? r;
}

export function stageLabel(s: string | undefined | null): string {
  if (!s) return '';
  return (STAGE_LABELS as Record<string, string>)[s] ?? s;
}

export function questCategoryLabel(c: string): string {
  return QUEST_CATEGORY_LABELS[c] ?? c;
}

export function roleLabel(r: string): string {
  return ROLE_LABELS[r] ?? r;
}
