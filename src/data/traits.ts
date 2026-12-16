import type { TraitType, StatusEffect } from '@gtypes/game';

export interface TraitDef {
  id: TraitType;
  name: string;
  description: string;
  // Which status effects this trait makes the holder immune to
  immuneTo?: StatusEffect[];
}

export const TRAITS: Record<TraitType, TraitDef> = {
  None: {
    id: 'None',
    name: 'Keiner',
    description: 'Kein besonderer Trait.',
  },
  Tough: {
    id: 'Tough',
    name: 'Zäh',
    description: 'Erleidet 20 % weniger physischen Schaden.',
  },
  Swift: {
    id: 'Swift',
    name: 'Flink',
    description: 'Geschwindigkeit ist um 20 % erhöht.',
  },
  Berserk: {
    id: 'Berserk',
    name: 'Berserker',
    description: 'Angriff verdoppelt sich, sobald die HP unter 30 % fallen.',
  },
  Guardian: {
    id: 'Guardian',
    name: 'Wächter',
    description: 'Leitet 30 % des Schadens, der Verbündeten zugefügt wird, auf sich selbst um.',
  },
  Mania: {
    id: 'Mania',
    name: 'Manie',
    description: 'Bei einem negativen Statuseffekt erhält das Monster für 2 Runden einen kleinen ATK/DEF-Buff, beginnt dann aber zu zerfallen und stirbt innerhalb von 2 Runden.',
  },
  Echo: {
    id: 'Echo',
    name: 'Echo',
    description: 'Angriffe treffen zweimal und richten jeweils 60 % des normalen Schadens an.',
  },
  Undead: {
    id: 'Undead',
    name: 'Untot',
    description: 'Wiederbelebt sich nach der ersten Niederlage einmalig mit 30 % HP.',
  },
  Fireproof: {
    id: 'Fireproof',
    name: 'Feuerfest',
    description: 'Immun gegen Verbrennung und feuerbasierte Statuseffekte.',
    immuneTo: ['Burn'],
  },
  Lucky: {
    id: 'Lucky',
    name: 'Glückspilz',
    description: 'Senkt die Schwierigkeit der Minispiele um eine Stufe.',
  },
};
