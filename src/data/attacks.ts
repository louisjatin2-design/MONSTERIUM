import type { MoveDef } from '@gtypes/game';

export const ATTACKS: Record<string, MoveDef> = {
  ember: {
    id: 'ember',
    name: 'Glut',
    element: 'Fire',
    power: 1.0,
    minigameType: 'TimingBar',
    statusEffect: { effect: 'Burn', threshold: 70 },
    description: 'Ein kleiner Feuerstoß. Kann Verbrennung verursachen.',
  },
  inferno: {
    id: 'inferno',
    name: 'Inferno',
    element: 'Fire',
    power: 1.8,
    minigameType: 'AimClick',
    statusEffect: { effect: 'Burn', threshold: 85 },
    description: 'Ein gewaltiger Feuerausbruch. Hohe Verbrennungschance bei gutem Zielen.',
  },
  aquajet: {
    id: 'aquajet',
    name: 'Wasserstrahl',
    element: 'Water',
    power: 1.0,
    minigameType: 'TimingBar',
    description: 'Ein flinker Wasserstrahl, der immer zuerst trifft.',
  },
  tidal_wave: {
    id: 'tidal_wave',
    name: 'Flutwelle',
    element: 'Water',
    power: 2.0,
    minigameType: 'ButtonSequence',
    statusEffect: { effect: 'Stun', threshold: 75 },
    description: 'Eine verheerende Welle, die über alle Gegner hereinbricht. Betäubt, wenn die ganze Sequenz gelingt.',
    targeting: 'aoe',
    energyCost: 50,
  },
  spark: {
    id: 'spark',
    name: 'Funke',
    element: 'Electric',
    power: 0.9,
    minigameType: 'TimingBar',
    statusEffect: { effect: 'Paralyze', threshold: 75 },
    description: 'Ein schneller Stromschlag. Kann lähmen.',
  },
  thunderbolt: {
    id: 'thunderbolt',
    name: 'Donnerblitz',
    element: 'Electric',
    power: 1.7,
    minigameType: 'AimClick',
    statusEffect: { effect: 'Paralyze', threshold: 80 },
    description: 'Ein mächtiger Blitzschlag. Hohe Lähmungschance.',
  },
  quake: {
    id: 'quake',
    name: 'Beben',
    element: 'Earth',
    power: 1.2,
    minigameType: 'AimClick',
    statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Erschüttert den Boden und senkt oft die Verteidigung des Gegners.',
  },
  rock_slam: {
    id: 'rock_slam',
    name: 'Felsschlag',
    element: 'Earth',
    power: 1.5,
    minigameType: 'ButtonSequence',
    description: 'Schleudert in schneller Folge gewaltige Felsbrocken.',
  },
  gust: {
    id: 'gust',
    name: 'Windstoß',
    element: 'Air',
    power: 0.8,
    minigameType: 'TimingBar',
    description: 'Ein schneller Windangriff. Leicht auszuführen, verlässlicher Schaden.',
  },
  tornado: {
    id: 'tornado',
    name: 'Tornado',
    element: 'Air',
    power: 2.2,
    minigameType: 'ButtonSequence',
    statusEffect: { effect: 'Blind', threshold: 70 },
    description: 'Ein wirbelnder Sog, der alle Gegner trifft. Kann blenden.',
    targeting: 'aoe',
    energyCost: 52,
  },
  frost_bite: {
    id: 'frost_bite',
    name: 'Frostbiss',
    element: 'Ice',
    power: 1.1,
    minigameType: 'TimingBar',
    statusEffect: { effect: 'Freeze', threshold: 80 },
    description: 'Ein beißend kalter Angriff, der einfrieren kann.',
  },
  blizzard: {
    id: 'blizzard',
    name: 'Schneesturm',
    element: 'Ice',
    power: 1.6,
    minigameType: 'SwipePath',
    statusEffect: { effect: 'Freeze', threshold: 75 },
    description: 'Ein Eissturm, der das ganze Feld bedeckt. Kann alle Gegner einfrieren.',
    targeting: 'aoe',
    energyCost: 45,
  },
  shadow_strike: {
    id: 'shadow_strike',
    name: 'Schattenhieb',
    element: 'Darkness',
    power: 1.3,
    minigameType: 'AimClick',
    description: 'Greift aus den Schatten an und verursacht verlässlichen Dunkelschaden.',
  },
  soul_drain: {
    id: 'soul_drain',
    name: 'Seelenraub',
    element: 'Darkness',
    power: 1.6,
    minigameType: 'ButtonSequence',
    statusEffect: { effect: 'AtkDown', threshold: 70 },
    description: 'Raubt dem Gegner den Kampfgeist.',
  },
  holy_ray: {
    id: 'holy_ray',
    name: 'Heiliger Strahl',
    element: 'Light',
    power: 1.4,
    minigameType: 'TimingBar',
    description: 'Ein Strahl aus reiner Lichtenergie.',
  },
  venom_fang: {
    id: 'venom_fang',
    name: 'Giftzahn',
    element: 'Poison',
    power: 1.2,
    minigameType: 'AimClick',
    statusEffect: { effect: 'Poison', threshold: 80 },
    description: 'Ein giftiger Biss, der das Ziel oft vergiftet.',
  },
  metal_crush: {
    id: 'metal_crush',
    name: 'Metallquetscher',
    element: 'Metal',
    power: 1.5,
    minigameType: 'ButtonSequence',
    statusEffect: { effect: 'DefDown', threshold: 75 },
    description: 'Ein zermalmender Metallschlag, der die Verteidigung senkt.',
  },
  psy_blast: {
    id: 'psy_blast',
    name: 'Psi-Stoß',
    element: 'Psycho',
    power: 1.6,
    minigameType: 'AimClick',
    statusEffect: { effect: 'Stun', threshold: 85 },
    description: 'Ein gebündelter Psi-Stoß. Betäubt bei fast perfektem Zielen.',
  },
  void_tear: {
    id: 'void_tear',
    name: 'Leerenriss',
    element: 'Void',
    power: 1.9,
    minigameType: 'ButtonSequence',
    description: 'Reißt einen Spalt in die Wirklichkeit und verursacht gewaltigen Leerenschaden.',
  },
  time_stop: {
    id: 'time_stop',
    name: 'Zeitstopp',
    element: 'Time',
    power: 1.0,
    minigameType: 'TimingBar',
    statusEffect: { effect: 'Stun', threshold: 50 },
    description: 'Hält die Zeit kurz an. Betäubt sehr leicht.',
  },
  crystal_spear: {
    id: 'crystal_spear',
    name: 'Kristallspeer',
    element: 'Crystal',
    power: 1.4,
    minigameType: 'AimClick',
    description: 'Eine rasiermesserscharfe Kristalllanze.',
  },
  glitch_burst: {
    id: 'glitch_burst',
    name: 'Glitch-Explosion',
    element: 'Glitch',
    power: 2.5,
    minigameType: 'MashButton',
    statusEffect: { effect: 'Paralyze', threshold: 60 },
    description: 'Eine instabile digitale Explosion. Hämmere, um sie zu überladen — enorme Kraft.',
  },
  rift_rend: {
    id: 'rift_rend',
    name: 'Spaltriss',
    element: 'Void',
    power: 2.1,
    minigameType: 'SwipePath',
    description: 'Zeichne den Riss in der Wirklichkeit nach und zerfetze alle Gegner auf einmal.',
    targeting: 'aoe',
    energyCost: 54,
  },
  static_overload: {
    id: 'static_overload',
    name: 'Statische Überladung',
    element: 'Electric',
    power: 1.9,
    minigameType: 'MashButton',
    statusEffect: { effect: 'Paralyze', threshold: 70 },
    description: 'Hämmere, um eine statische Ladung aufzubauen, und entlade sie auf einen Gegner.',
  },

  // ── New element attacks ──────────────────────────────────────────────────
  thorn_whip: {
    id: 'thorn_whip', name: 'Dornenpeitsche', element: 'Plant', power: 1.2,
    minigameType: 'AimClick', statusEffect: { effect: 'Poison', threshold: 70 },
    description: 'Eine peitschende Ranke, die beim Treffer vergiften kann.',
  },
  briar_storm: {
    id: 'briar_storm', name: 'Dornensturm', element: 'Plant', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Ein Schwall messerscharfer Dornen, der Rüstungen zerfetzt.',
  },
  sand_blast: {
    id: 'sand_blast', name: 'Sandstrahl', element: 'Sand', power: 1.3,
    minigameType: 'TimingBar', statusEffect: { effect: 'Blind', threshold: 70 },
    description: 'Ein gebündelter Sandstrahl. Kann blenden.',
  },
  dune_crush: {
    id: 'dune_crush', name: 'Dünenwalze', element: 'Sand', power: 1.9,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Begräbt das Ziel unter tonnenweise rieselndem Sand.',
  },
  sonic_boom: {
    id: 'sonic_boom', name: 'Überschallknall', element: 'Sound', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 80 },
    description: 'Eine erschütternde Schallwelle. Kann betäuben.',
  },
  resonance: {
    id: 'resonance', name: 'Resonanz', element: 'Sound', power: 2.1,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'AtkDown', threshold: 70 },
    description: 'Schwingungen, die die Konzentration des Gegners zerschmettern.',
  },
  demon_slash: {
    id: 'demon_slash', name: 'Dämonenhieb', element: 'Demon', power: 1.4,
    minigameType: 'AimClick',
    description: 'Ein von Höllenfeuer erfüllter Hieb, der Verteidigung ignoriert.',
  },
  hellfire: {
    id: 'hellfire', name: 'Höllenfeuer', element: 'Demon', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 65 },
    description: 'Infernalische Flammen, die immer verbrennen.',
  },
  arcane_blast: {
    id: 'arcane_blast', name: 'Arkaner Stoß', element: 'Magic', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 70 },
    description: 'Eine magische Explosion, die den Gegner schwächen kann.',
  },
  spell_surge: {
    id: 'spell_surge', name: 'Zauberflut', element: 'Magic', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 78 },
    description: 'Eine überwältigende Flut arkaner Energie.',
  },
  divine_light: {
    id: 'divine_light', name: 'Göttliches Licht', element: 'Angel', power: 1.6,
    minigameType: 'TimingBar',
    description: 'Ein Strahl göttlicher Energie, der die Dunkelheit durchdringt.',
  },
  holy_judgment: {
    id: 'holy_judgment', name: 'Heiliges Urteil', element: 'Angel', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Der Zorn des Himmels in greifbarer Gestalt.',
  },
  cosmic_ray: {
    id: 'cosmic_ray', name: 'Kosmischer Strahl', element: 'Cosmos', power: 1.8,
    minigameType: 'ButtonSequence',
    description: 'Ein Strahl verdichteter kosmischer Energie.',
  },
  star_collapse: {
    id: 'star_collapse', name: 'Sternenkollaps', element: 'Cosmos', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Lässt einen Stern auf das Ziel kollabieren.',
  },
  combat_rush: {
    id: 'combat_rush', name: 'Kampfansturm', element: 'Combat', power: 1.3,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Ein schneller Kombo-Angriff, der die Verteidigung senken kann.',
  },
  finishing_blow: {
    id: 'finishing_blow', name: 'Gnadenstoß', element: 'Combat', power: 2.1,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 80 },
    description: 'Ein perfekt gezielter Schlag, der betäuben kann.',
  },

  // ── Fire additions ──
  flame_burst: {
    id: 'flame_burst', name: 'Flammenstoß', element: 'Fire', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'Burn', threshold: 60 },
    description: 'Ein kurzes Aufflammen. Trifft leicht und verbrennt oft.',
  },
  scorch: {
    id: 'scorch', name: 'Sengen', element: 'Fire', power: 1.3,
    minigameType: 'AimClick', statusEffect: { effect: 'Burn', threshold: 75 },
    description: 'Ein gebündelter Hitzestrahl, der beim Treffer versengt.',
  },
  lava_surge: {
    id: 'lava_surge', name: 'Lavaschwall', element: 'Fire', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'Burn', threshold: 80 },
    description: 'Ein Schwall geschmolzenen Gesteins. Verbrennt bei gutem Zielen.',
  },
  pyroclasm: {
    id: 'pyroclasm', name: 'Pyroklasmus', element: 'Fire', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 65 },
    description: 'Ein Vulkanausbruch aus purer Feuerwut.',
  },
  sun_flare: {
    id: 'sun_flare', name: 'Sonnenfackel', element: 'Fire', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Blind', threshold: 70 },
    description: 'Bündelt Sonnenenergie zu einem blendenden Stoß.',
  },
  cinder_rain: {
    id: 'cinder_rain', name: 'Glutregen', element: 'Fire', power: 1.1,
    minigameType: 'TimingBar', statusEffect: { effect: 'Burn', threshold: 55 },
    description: 'Glut regnet von oben herab und verbrennt häufig.',
  },
  magma_pillar: {
    id: 'magma_pillar', name: 'Magmasäule', element: 'Fire', power: 2.8,
    minigameType: 'ButtonSequence',
    description: 'Eine riesige Magmasäule bricht unter dem Gegner hervor.',
  },

  // ── Water additions ──
  water_pulse: {
    id: 'water_pulse', name: 'Wasserpuls', element: 'Water', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'Stun', threshold: 80 },
    description: 'Ein pulsierender Wasserring, der betäuben kann.',
  },
  hydro_blast: {
    id: 'hydro_blast', name: 'Hydrokanone', element: 'Water', power: 1.5,
    minigameType: 'AimClick',
    description: 'Eine Hochdruck-Wasserkanone, präzise gezielt.',
  },
  whirlpool: {
    id: 'whirlpool', name: 'Strudel', element: 'Water', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 70 },
    description: 'Fängt den Gegner in einem wirbelnden Wasserstrudel.',
  },
  ocean_crush: {
    id: 'ocean_crush', name: 'Ozeanwucht', element: 'Water', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 72 },
    description: 'Lässt das ganze Gewicht des Ozeans herabstürzen.',
  },
  mist_veil: {
    id: 'mist_veil', name: 'Nebelschleier', element: 'Water', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'Blind', threshold: 65 },
    description: 'Hüllt den Gegner in blendenden Nebel.',
  },
  torrent: {
    id: 'torrent', name: 'Sturzflut', element: 'Water', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 75 },
    description: 'Ein unerbittlicher Wasserangriff, der die Verteidigung aushöhlt.',
  },
  bubble_beam: {
    id: 'bubble_beam', name: 'Blubberstrahl', element: 'Water', power: 1.2,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Hochdruck-Blasen, die die Rüstung abtragen.',
  },

  // ── Electric additions ──
  volt_strike: {
    id: 'volt_strike', name: 'Voltschlag', element: 'Electric', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'Paralyze', threshold: 72 },
    description: 'Ein gezielter Elektroschlag. Lähmt bei gutem Zielen.',
  },
  static_field: {
    id: 'static_field', name: 'Statikfeld', element: 'Electric', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'Paralyze', threshold: 60 },
    description: 'Erzeugt ein statisches Feld, das häufig lähmt.',
  },
  chain_lightning: {
    id: 'chain_lightning', name: 'Kettenblitz', element: 'Electric', power: 1.9,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Paralyze', threshold: 78 },
    description: 'Ein Blitz, der von Schwachstelle zu Schwachstelle springt.',
  },
  overcharge: {
    id: 'overcharge', name: 'Überladung', element: 'Electric', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 68 },
    description: 'Ein überladener Stoß, der mit überschüssiger Spannung betäubt.',
  },
  plasma_beam: {
    id: 'plasma_beam', name: 'Plasmastrahl', element: 'Electric', power: 2.7,
    minigameType: 'ButtonSequence',
    description: 'Ein verdichteter Strahl aus überhitztem Plasma.',
  },
  zap_dash: {
    id: 'zap_dash', name: 'Blitzsprint', element: 'Electric', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'Paralyze', threshold: 75 },
    description: 'Rast mit Blitzgeschwindigkeit durch den Gegner.',
  },
  thunder_clap: {
    id: 'thunder_clap', name: 'Donnerschlag', element: 'Electric', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 70 },
    description: 'Krachender Donner schwächt die Entschlossenheit des Gegners.',
  },

  // ── Earth additions ──
  mudslide: {
    id: 'mudslide', name: 'Schlammlawine', element: 'Earth', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Begräbt den Gegner unter Erde und senkt seine Verteidigung.',
  },
  stone_edge: {
    id: 'stone_edge', name: 'Steinkante', element: 'Earth', power: 1.7,
    minigameType: 'AimClick',
    description: 'Messerscharfe Steinsplitter, präzise abgefeuert.',
  },
  ground_zero: {
    id: 'ground_zero', name: 'Nullpunkt', element: 'Earth', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 60 },
    description: 'Eine seismische Schockwelle, die alles dem Erdboden gleichmacht.',
  },
  pebble_shot: {
    id: 'pebble_shot', name: 'Kieselschuss', element: 'Earth', power: 0.7,
    minigameType: 'TimingBar',
    description: 'Ein schneller Kieselhagel. Schwach, aber verlässlich.',
  },
  landslide: {
    id: 'landslide', name: 'Erdrutsch', element: 'Earth', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 72 },
    description: 'Eine Felslawine, die begräbt und betäubt.',
  },
  tremor: {
    id: 'tremor', name: 'Erdstoß', element: 'Earth', power: 1.3,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 70 },
    description: 'Ein leichtes Beben, das dem Gegner den Halt nimmt.',
  },
  granite_fist: {
    id: 'granite_fist', name: 'Granitfaust', element: 'Earth', power: 1.8,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 82 },
    description: 'Ein steinummantelter Hieb mit punktgenauer Wucht.',
  },

  // ── Air additions ──
  razor_wind: {
    id: 'razor_wind', name: 'Klingenwind', element: 'Air', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Schneidende Windklingen, die Rüstungen zerfetzen.',
  },
  whirlwind: {
    id: 'whirlwind', name: 'Wirbelwind', element: 'Air', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 72 },
    description: 'Ein kleiner Wirbelsturm, der das Ziel blendet.',
  },
  cyclone: {
    id: 'cyclone', name: 'Zyklon', element: 'Air', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Blind', threshold: 65 },
    description: 'Ein verheerender Zyklon, der fast sicher blendet.',
  },
  jet_stream: {
    id: 'jet_stream', name: 'Jetstream', element: 'Air', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'AtkDown', threshold: 75 },
    description: 'Ein Überschall-Luftstrom, der die Kampfkonzentration raubt.',
  },
  air_cutter: {
    id: 'air_cutter', name: 'Luftschnitt', element: 'Air', power: 1.2,
    minigameType: 'AimClick',
    description: 'Eine präzise Luftklinge mit hoher Geschwindigkeit.',
  },
  hurricane_force: {
    id: 'hurricane_force', name: 'Orkanstärke', element: 'Air', power: 2.8,
    minigameType: 'ButtonSequence',
    description: 'Die rohe Kraft eines Orkans in einem einzigen Schlag.',
  },
  breeze_slash: {
    id: 'breeze_slash', name: 'Brisenhieb', element: 'Air', power: 0.9,
    minigameType: 'TimingBar',
    description: 'Ein leichter Hieb aus bewegter Luft. Schnell und beständig.',
  },

  // ── Ice additions ──
  ice_shard: {
    id: 'ice_shard', name: 'Eissplitter', element: 'Ice', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'Freeze', threshold: 65 },
    description: 'Schnell geschleuderte Eissplitter. Friert oft ein.',
  },
  glacial_lance: {
    id: 'glacial_lance', name: 'Gletscherlanze', element: 'Ice', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'Freeze', threshold: 78 },
    description: 'Eine Lanze aus massivem Eis, auf eine Schwachstelle gezielt.',
  },
  ice_age: {
    id: 'ice_age', name: 'Eiszeit', element: 'Ice', power: 2.7,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Freeze', threshold: 62 },
    description: 'Lässt die Eiszeit zurückkehren und hüllt die Gegner in Permafrost.',
  },
  snowstorm: {
    id: 'snowstorm', name: 'Schneegestöber', element: 'Ice', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 70 },
    description: 'Ein blendendes Schneegestöber, das jede Sicht nimmt.',
  },
  absolute_zero: {
    id: 'absolute_zero', name: 'Absoluter Nullpunkt', element: 'Ice', power: 3.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Freeze', threshold: 50 },
    description: 'Der ultimative Eisangriff. Friert bei voller Sequenz fast immer ein.',
  },
  cryo_pulse: {
    id: 'cryo_pulse', name: 'Kryopuls', element: 'Ice', power: 1.1,
    minigameType: 'TimingBar', statusEffect: { effect: 'Freeze', threshold: 72 },
    description: 'Ein Kältepuls, der dem Ziel in die Knochen fährt.',
  },
  frostwave: {
    id: 'frostwave', name: 'Frostwelle', element: 'Ice', power: 2.1,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 70 },
    description: 'Eine weite Frostwelle, die Rüstungen sprengt.',
  },

  // ── Darkness additions ──
  dark_pulse: {
    id: 'dark_pulse', name: 'Dunkelpuls', element: 'Darkness', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Eine Schockwelle dunkler Energie, die Kraft entzieht.',
  },
  nightmare: {
    id: 'nightmare', name: 'Albtraum', element: 'Darkness', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 72 },
    description: 'Pflanzt dem Gegner einen Albtraum direkt in den Geist.',
  },
  void_shroud: {
    id: 'void_shroud', name: 'Leerenschleier', element: 'Darkness', power: 1.2,
    minigameType: 'TimingBar', statusEffect: { effect: 'Blind', threshold: 67 },
    description: 'Ein Mantel aus Dunkelheit, der den Gegner blendet.',
  },
  abyss_strike: {
    id: 'abyss_strike', name: 'Abgrundschlag', element: 'Darkness', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Ein Schlag, gestärkt durch den tiefsten Abgrund.',
  },
  dark_torrent: {
    id: 'dark_torrent', name: 'Schattenflut', element: 'Darkness', power: 2.6,
    minigameType: 'ButtonSequence',
    description: 'Eine überwältigende Flut reiner Schattenenergie.',
  },
  eclipse: {
    id: 'eclipse', name: 'Finsternis', element: 'Darkness', power: 1.8,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 75 },
    description: 'Verschluckt jedes Licht und blendet das Ziel vollständig.',
  },
  shadow_claw: {
    id: 'shadow_claw', name: 'Schattenklaue', element: 'Darkness', power: 1.0,
    minigameType: 'TimingBar',
    description: 'Eine Klaue aus Schatten. Verlässlicher Dunkelschaden.',
  },

  // ── Light additions ──
  light_lance: {
    id: 'light_lance', name: 'Lichtlanze', element: 'Light', power: 1.0,
    minigameType: 'TimingBar',
    description: 'Eine gebündelte Lanze aus reinem Licht.',
  },
  radiant_burst: {
    id: 'radiant_burst', name: 'Strahlenstoß', element: 'Light', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 72 },
    description: 'Ein greller Blitz, der beim Treffer blenden soll.',
  },
  solar_beam: {
    id: 'solar_beam', name: 'Solarstrahl', element: 'Light', power: 2.4,
    minigameType: 'ButtonSequence',
    description: 'Bündelt rohes Sonnenlicht zu einem sengenden Strahl.',
  },
  photon_strike: {
    id: 'photon_strike', name: 'Photonenschlag', element: 'Light', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'AtkDown', threshold: 70 },
    description: 'Photonen, beschleunigt auf Waffenstärke.',
  },
  shimmer_slash: {
    id: 'shimmer_slash', name: 'Schimmerhieb', element: 'Light', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'Blind', threshold: 58 },
    description: 'Ein streifender Lichthieb, der oft blendet.',
  },
  aurora_wave: {
    id: 'aurora_wave', name: 'Polarlichtwelle', element: 'Light', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 75 },
    description: 'Eine Welle aus Polarlicht-Energie, die die Verteidigung schwächt.',
  },
  sacred_arrow: {
    id: 'sacred_arrow', name: 'Heiliger Pfeil', element: 'Light', power: 2.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 72 },
    description: 'Ein göttlicher Pfeil aus gebündelter Heiligkeit.',
  },

  // ── Metal additions ──
  iron_slam: {
    id: 'iron_slam', name: 'Eisenschlag', element: 'Metal', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Ein schwerer Eisenschlag, der Rüstungen verbeult.',
  },
  steel_storm: {
    id: 'steel_storm', name: 'Stahlsturm', element: 'Metal', power: 1.8,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 78 },
    description: 'Ein Sturm aus Stahlsplittern, auf Schwachstellen gezielt.',
  },
  titanfall: {
    id: 'titanfall', name: 'Titanensturz', element: 'Metal', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 68 },
    description: 'Ein titanenschwerer Metallsturz, der bei voller Sequenz betäubt.',
  },
  rivet_shot: {
    id: 'rivet_shot', name: 'Nietenschuss', element: 'Metal', power: 0.8,
    minigameType: 'TimingBar',
    description: 'Eine Salve Metallnieten mit hoher Geschwindigkeit. Schnell und einfach.',
  },
  anvil_drop: {
    id: 'anvil_drop', name: 'Ambossfall', element: 'Metal', power: 2.1,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 70 },
    description: 'Lässt einen Amboss aus reinem, verdichtetem Metall fallen.',
  },
  blade_rain: {
    id: 'blade_rain', name: 'Klingenregen', element: 'Metal', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'Burn', threshold: 80 },
    description: 'Überhitzte Klingen regnen herab und können verbrennen.',
  },
  chrome_crush: {
    id: 'chrome_crush', name: 'Chromwalze', element: 'Metal', power: 1.2,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Ein verchromter Bodyslam, der die Verteidigung bricht.',
  },

  // ── Poison additions ──
  acid_spray: {
    id: 'acid_spray', name: 'Säurespritzer', element: 'Poison', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'Poison', threshold: 62 },
    description: 'Ein Säurestrahl, der häufig vergiftet.',
  },
  toxic_barrage: {
    id: 'toxic_barrage', name: 'Giftsalve', element: 'Poison', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'Poison', threshold: 78 },
    description: 'Eine Salve Giftpfeile für maximale Vergiftung.',
  },
  plague_cloud: {
    id: 'plague_cloud', name: 'Seuchenwolke', element: 'Poison', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Poison', threshold: 65 },
    description: 'Eine Giftwolke, die das Feld mit Seuche füllt.',
  },
  neurotoxin: {
    id: 'neurotoxin', name: 'Nervengift', element: 'Poison', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 70 },
    description: 'Ein raffiniertes Nervengift, das die Schläge des Gegners schwächt.',
  },
  sludge_bomb: {
    id: 'sludge_bomb', name: 'Schlammbombe', element: 'Poison', power: 1.2,
    minigameType: 'TimingBar', statusEffect: { effect: 'Poison', threshold: 68 },
    description: 'Eine geworfene Schlammbombe, die mit giftigem Schleim platzt.',
  },
  venom_storm: {
    id: 'venom_storm', name: 'Giftsturm', element: 'Poison', power: 2.7,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Poison', threshold: 55 },
    description: 'Ein tödlicher Giftsturm, der fast immer vergiftet.',
  },
  corrosive_bite: {
    id: 'corrosive_bite', name: 'Ätzbiss', element: 'Poison', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Ein Biss, der Rüstungen bei Kontakt zersetzt.',
  },

  // ── Combat additions ──
  power_punch: {
    id: 'power_punch', name: 'Kraftschlag', element: 'Combat', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 78 },
    description: 'Ein aufgeladener Schwinger, der bei präzisem Zielen betäuben kann.',
  },
  rapid_strikes: {
    id: 'rapid_strikes', name: 'Schlaghagel', element: 'Combat', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Viele schnelle Treffer, die an der Kraft nagen.',
  },
  combo_breaker: {
    id: 'combo_breaker', name: 'Kombobrecher', element: 'Combat', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 75 },
    description: 'Eine komplexe Kombo, die mit einem betäubenden Schlag endet.',
  },
  ground_smash: {
    id: 'ground_smash', name: 'Bodenschmetterer', element: 'Combat', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Schmettert den Gegner mit voller Wucht zu Boden.',
  },
  war_cry: {
    id: 'war_cry', name: 'Kriegsschrei', element: 'Combat', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 58 },
    description: 'Ein Schlachtruf, der den Gegner verunsichert und schwächt.',
  },
  ultimate_punch: {
    id: 'ultimate_punch', name: 'Ultimativer Schlag', element: 'Combat', power: 2.9,
    minigameType: 'ButtonSequence',
    description: 'Die Krönung aller erlernten Kampftechniken.',
  },
  sweep_kick: {
    id: 'sweep_kick', name: 'Fegetritt', element: 'Combat', power: 1.2,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Ein Beinfeger, der umwirft und die Verteidigung schwächt.',
  },

  // ── Magic additions ──
  mana_bolt: {
    id: 'mana_bolt', name: 'Manablitz', element: 'Magic', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 65 },
    description: 'Ein roher Manablitz, der die Kraft des Ziels entzieht.',
  },
  spell_bind: {
    id: 'spell_bind', name: 'Bannspruch', element: 'Magic', power: 1.3,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 80 },
    description: 'Ein Bannzauber, der den Gegner festhalten kann.',
  },
  arcane_storm: {
    id: 'arcane_storm', name: 'Arkansturm', element: 'Magic', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'AtkDown', threshold: 65 },
    description: 'Ein Sturm chaotischer Magie, der den Gegner schwächt.',
  },
  hex: {
    id: 'hex', name: 'Fluch', element: 'Magic', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'Poison', threshold: 75 },
    description: 'Ein verfluchter Bann, der Geist und Körper vergiftet.',
  },
  grand_sorcery: {
    id: 'grand_sorcery', name: 'Große Zauberei', element: 'Magic', power: 2.9,
    minigameType: 'ButtonSequence',
    description: 'Die mächtigste bekannte Zauberei, mit voller Kraft entfesselt.',
  },
  charm_wave: {
    id: 'charm_wave', name: 'Charmewelle', element: 'Magic', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 60 },
    description: 'Eine bezaubernde Welle, die den Kampfwillen des Gegners senkt.',
  },
  runic_blast: {
    id: 'runic_blast', name: 'Runenexplosion', element: 'Magic', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 78 },
    description: 'Uralte Runen entzünden sich zu einer gewaltigen Explosion.',
  },

  // ── Angel additions ──
  seraph_strike: {
    id: 'seraph_strike', name: 'Seraphschlag', element: 'Angel', power: 1.0,
    minigameType: 'TimingBar',
    description: 'Ein von einem Seraph gesegneter Schlag. Rein und mächtig.',
  },
  wing_slash: {
    id: 'wing_slash', name: 'Flügelhieb', element: 'Angel', power: 1.3,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Ein gefiederter Flügelhieb, der die Verteidigung durchschneidet.',
  },
  divine_storm: {
    id: 'divine_storm', name: 'Göttlicher Sturm', element: 'Angel', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 68 },
    description: 'Der Zorn des Himmels, entfesselt in einem gerechten Sturm.',
  },
  holy_smite: {
    id: 'holy_smite', name: 'Heiliger Schlag', element: 'Angel', power: 1.8,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 75 },
    description: 'Ein strafender Hieb aus heiligem Licht, der blendet.',
  },
  celestial_arrow: {
    id: 'celestial_arrow', name: 'Himmelspfeil', element: 'Angel', power: 2.7,
    minigameType: 'ButtonSequence',
    description: 'Ein Pfeil, geschmiedet im Herzen eines himmlischen Reichs.',
  },
  blessing_strike: {
    id: 'blessing_strike', name: 'Segensschlag', element: 'Angel', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Ein gesegneter Schlag, der die Angriffslust des Gegners dämpft.',
  },
  halo_crash: {
    id: 'halo_crash', name: 'Heiligenschein-Sturz', element: 'Angel', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 70 },
    description: 'Schmettert einen göttlichen Heiligenschein auf den Gegner.',
  },

  // ── Demon additions ──
  brimstone: {
    id: 'brimstone', name: 'Schwefelregen', element: 'Demon', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'Burn', threshold: 65 },
    description: 'Ruft Schwefel vom höllischen Himmel herab.',
  },
  claw_rend: {
    id: 'claw_rend', name: 'Klauenriss', element: 'Demon', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Dämonische Klauen reißen durch Panzerplatten.',
  },
  infernal_burst: {
    id: 'infernal_burst', name: 'Infernalischer Stoß', element: 'Demon', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 65 },
    description: 'Eine Explosion purer Höllenkraft.',
  },
  dark_pact: {
    id: 'dark_pact', name: 'Dunkler Pakt', element: 'Demon', power: 1.8,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 75 },
    description: 'Ein Pakt mit der Dunkelheit, der dem Gegner Kraft entzieht.',
  },
  abyssal_roar: {
    id: 'abyssal_roar', name: 'Abgrundgebrüll', element: 'Demon', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 60 },
    description: 'Ein Gebrüll aus dem Abgrund, das erschreckt und schwächt.',
  },
  demon_surge: {
    id: 'demon_surge', name: 'Dämonenwoge', element: 'Demon', power: 2.6,
    minigameType: 'ButtonSequence',
    description: 'Eine volle Woge dämonischer Kraft, auf einmal entfesselt.',
  },
  sin_slash: {
    id: 'sin_slash', name: 'Sündenhieb', element: 'Demon', power: 1.2,
    minigameType: 'AimClick', statusEffect: { effect: 'Poison', threshold: 75 },
    description: 'Ein sündiger Hieb, getränkt mit höllischem Gift.',
  },

  // ── Plant additions ──
  petal_burst: {
    id: 'petal_burst', name: 'Blütenstoß', element: 'Plant', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'Poison', threshold: 62 },
    description: 'Giftige Blütenblätter prasseln auf das Ziel.',
  },
  vine_lash: {
    id: 'vine_lash', name: 'Rankenpeitsche', element: 'Plant', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Eine peitschende Ranke, die Rüstungen abreißt.',
  },
  overgrowth: {
    id: 'overgrowth', name: 'Wucherung', element: 'Plant', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 70 },
    description: 'Wurzeln brechen aus dem Boden und machen bewegungsunfähig.',
  },
  spore_cloud: {
    id: 'spore_cloud', name: 'Sporenwolke', element: 'Plant', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'Blind', threshold: 65 },
    description: 'Eine Wolke blendender Sporen bricht über dem Gegner aus.',
  },
  natures_wrath: {
    id: 'natures_wrath', name: 'Zorn der Natur', element: 'Plant', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Poison', threshold: 58 },
    description: 'Die Natur selbst greift an — und sie ist wütend.',
  },
  root_bind: {
    id: 'root_bind', name: 'Wurzelfessel', element: 'Plant', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 80 },
    description: 'Wurzeln schnellen aus der Erde und fesseln den Gegner.',
  },
  leaf_storm: {
    id: 'leaf_storm', name: 'Blättersturm', element: 'Plant', power: 1.2,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Ein Sturm messerscharfer Blätter, der die Verteidigung schneidet.',
  },

  // ── Glitch additions ──
  data_breach: {
    id: 'data_breach', name: 'Datenleck', element: 'Glitch', power: 1.2,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 72 },
    description: 'Greift auf die Daten des Gegners zu und korrumpiert seinen Angriff.',
  },
  error_wave: {
    id: 'error_wave', name: 'Fehlerwelle', element: 'Glitch', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'Paralyze', threshold: 65 },
    description: 'Eine Welle beschädigter Daten, die Schaltkreise lähmt.',
  },
  corrupt_strike: {
    id: 'corrupt_strike', name: 'Korruptionsschlag', element: 'Glitch', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 78 },
    description: 'Ein korrumpierter Angriff, der das Ziel durcheinanderbringt.',
  },
  system_crash: {
    id: 'system_crash', name: 'Systemabsturz', element: 'Glitch', power: 2.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 55 },
    description: 'Bringt alle Systeme im Körper des Gegners gleichzeitig zum Absturz.',
  },
  null_pointer: {
    id: 'null_pointer', name: 'Nullzeiger', element: 'Glitch', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 75 },
    description: 'Richtet einen Nullzeiger auf die Angriffslogik des Gegners.',
  },
  code_break: {
    id: 'code_break', name: 'Codebruch', element: 'Glitch', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Bricht den Verteidigungscode des Gegners vollständig.',
  },
  overflow: {
    id: 'overflow', name: 'Überlauf', element: 'Glitch', power: 3.0,
    minigameType: 'ButtonSequence',
    description: 'Ein Zahlenüberlauf, der alles zerstört, was er berührt.',
  },

  // ── Time additions ──
  rewind: {
    id: 'rewind', name: 'Zurückspulen', element: 'Time', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Spult die Kraft des Gegners zurück und senkt seinen Angriff.',
  },
  temporal_strike: {
    id: 'temporal_strike', name: 'Zeitschlag', element: 'Time', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 78 },
    description: 'Ein Schlag, der in mehreren Momenten zugleich geschieht.',
  },
  time_warp: {
    id: 'time_warp', name: 'Zeitverzerrung', element: 'Time', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 72 },
    description: 'Verzerrt die Zeit um den Gegner und betäubt ihn.',
  },
  chrono_blast: {
    id: 'chrono_blast', name: 'Chrono-Stoß', element: 'Time', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Verdichtet eine Milliarde Jahre Erosion in einen einzigen Augenblick.',
  },
  age_drain: {
    id: 'age_drain', name: 'Alterungsraub', element: 'Time', power: 1.2,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 75 },
    description: 'Lässt den Gegner rasend schnell altern und raubt ihm Kampfkraft.',
  },
  time_shatter: {
    id: 'time_shatter', name: 'Zeitbruch', element: 'Time', power: 2.8,
    minigameType: 'ButtonSequence',
    description: 'Zerschmettert die Zeitlinie am Ort des Gegners.',
  },
  past_echo: {
    id: 'past_echo', name: 'Echo der Vergangenheit', element: 'Time', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 68 },
    description: 'Wiederholt einen vergangenen Treffer und verursacht erneut Schaden.',
  },

  // ── Crystal additions ──
  gem_shower: {
    id: 'gem_shower', name: 'Juwelenregen', element: 'Crystal', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Ein Regen aus Edelsteinsplittern, der an der Rüstung nagt.',
  },
  prism_beam: {
    id: 'prism_beam', name: 'Prismastrahl', element: 'Crystal', power: 1.6,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 72 },
    description: 'Ein Prismastrahl, der sich zu Blindheit bricht.',
  },
  diamond_drill: {
    id: 'diamond_drill', name: 'Diamantbohrer', element: 'Crystal', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Ein rotierender Diamantbohrer, der sich durch die Verteidigung bohrt.',
  },
  crystal_storm: {
    id: 'crystal_storm', name: 'Kristallsturm', element: 'Crystal', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Freeze', threshold: 70 },
    description: 'Ein Sturm aus eiskalten Kristallsplittern.',
  },
  shard_blast: {
    id: 'shard_blast', name: 'Splitterstoß', element: 'Crystal', power: 1.2,
    minigameType: 'AimClick',
    description: 'Ein gerichteter Stoß aus Kristallsplittern.',
  },
  geode_crush: {
    id: 'geode_crush', name: 'Geodensturz', element: 'Crystal', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 75 },
    description: 'Eine riesige Geode stürzt auf den Gegner.',
  },
  refraction: {
    id: 'refraction', name: 'Lichtbrechung', element: 'Crystal', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'Blind', threshold: 68 },
    description: 'Bricht Licht durch Kristall, um den Gegner zu blenden.',
  },

  // ── Sand additions ──
  quicksand: {
    id: 'quicksand', name: 'Treibsand', element: 'Sand', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Lässt den Gegner im Treibsand versinken und senkt seine Verteidigung.',
  },
  sandstorm: {
    id: 'sandstorm', name: 'Sandsturm', element: 'Sand', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 70 },
    description: 'Ein gezielter Sandsturm, der das Ziel blendet.',
  },
  desert_fang: {
    id: 'desert_fang', name: 'Wüstenzahn', element: 'Sand', power: 1.2,
    minigameType: 'AimClick',
    description: 'Gehärtete Sandzähne, die mit Wucht durchbohren.',
  },
  buried_alive: {
    id: 'buried_alive', name: 'Lebendig begraben', element: 'Sand', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 68 },
    description: 'Begräbt den Gegner unter tonnenweise Sand und betäubt ihn.',
  },
  mirage: {
    id: 'mirage', name: 'Fata Morgana', element: 'Sand', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Eine Wüstenspiegelung, die verwirrt und die Konzentration schwächt.',
  },
  dust_devil: {
    id: 'dust_devil', name: 'Staubteufel', element: 'Sand', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Blind', threshold: 72 },
    description: 'Eine wirbelnde Sandsäule, die blendet und trifft.',
  },
  scorching_sands: {
    id: 'scorching_sands', name: 'Glühender Sand', element: 'Sand', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 65 },
    description: 'Wüstenhitze, gebündelt zu einer sengenden Welle.',
  },

  // ── Sound additions ──
  shatter_note: {
    id: 'shatter_note', name: 'Splitterton', element: 'Sound', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Ein Ton, gestimmt, um die Verteidigung des Gegners zu zerschmettern.',
  },
  bass_drop: {
    id: 'bass_drop', name: 'Bass-Drop', element: 'Sound', power: 1.3,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 78 },
    description: 'Eine seismische Bassfrequenz, die betäuben kann.',
  },
  screech: {
    id: 'screech', name: 'Kreischen', element: 'Sound', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 58 },
    description: 'Ein schmerzhaftes Kreischen, das den Angriff des Gegners senkt.',
  },
  sonic_wave: {
    id: 'sonic_wave', name: 'Schallwelle', element: 'Sound', power: 1.8,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 72 },
    description: 'Eine zerstörerische Schallwelle, die Rüstungen abträgt.',
  },
  harmonic_blast: {
    id: 'harmonic_blast', name: 'Harmonischer Stoß', element: 'Sound', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 65 },
    description: 'Obertöne, gestimmt auf maximale zerstörerische Resonanz.',
  },
  thunder_song: {
    id: 'thunder_song', name: 'Donnerlied', element: 'Sound', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 73 },
    description: 'Ein Lied so gewaltig, dass es das Ziel kurz erblinden lässt.',
  },
  silence: {
    id: 'silence', name: 'Stille', element: 'Sound', power: 2.8,
    minigameType: 'ButtonSequence',
    description: 'Nimmt dem Ziel jeden Klang und verursacht verheerenden Schaden.',
  },

  // ── Void additions ──
  null_wave: {
    id: 'null_wave', name: 'Nullwelle', element: 'Void', power: 1.0,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Eine Welle des Nichts, die Verteidigung auflöst.',
  },
  obliterate: {
    id: 'obliterate', name: 'Auslöschen', element: 'Void', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 60 },
    description: 'Versucht, den Gegner aus der Existenz zu tilgen.',
  },
  void_pulse: {
    id: 'void_pulse', name: 'Leerenpuls', element: 'Void', power: 1.4,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 72 },
    description: 'Ein Puls aus Leerenenergie, der dem Gegner Kraft entzieht.',
  },
  nullify: {
    id: 'nullify', name: 'Annullieren', element: 'Void', power: 0.8,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 60 },
    description: 'Hebt einen Teil der Stärke des Gegners auf.',
  },
  singularity: {
    id: 'singularity', name: 'Singularität', element: 'Void', power: 2.9,
    minigameType: 'ButtonSequence',
    description: 'Erschafft einen Punkt unendlicher Dichte, der alles anzieht.',
  },
  void_lance: {
    id: 'void_lance', name: 'Leerenlanze', element: 'Void', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'DefDown', threshold: 75 },
    description: 'Eine Lanze aus verdichteter Leerenenergie.',
  },
  entropy: {
    id: 'entropy', name: 'Entropie', element: 'Void', power: 2.2,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Beschleunigt die Entropie und lässt die Verteidigung des Gegners zerfallen.',
  },

  // ── Cosmos additions ──
  stardust: {
    id: 'stardust', name: 'Sternenstaub', element: 'Cosmos', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'DefDown', threshold: 65 },
    description: 'Kosmischer Staub, mit unglaublicher Geschwindigkeit geschleudert.',
  },
  nebula_burst: {
    id: 'nebula_burst', name: 'Nebelausbruch', element: 'Cosmos', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'Blind', threshold: 72 },
    description: 'Ein Ausbruch aus Nebelgas, der die Sicht nimmt und Schaden verursacht.',
  },
  meteor_shower: {
    id: 'meteor_shower', name: 'Meteorschauer', element: 'Cosmos', power: 2.1,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 70 },
    description: 'Ein Hagel aus Meteoren, aus der Umlaufbahn herabgerufen.',
  },
  supernova: {
    id: 'supernova', name: 'Supernova', element: 'Cosmos', power: 2.9,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 60 },
    description: 'Lässt einen Stern explodieren. Absolut verheerend.',
  },
  galaxy_wave: {
    id: 'galaxy_wave', name: 'Galaxienwelle', element: 'Cosmos', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 73 },
    description: 'Eine Welle galaktischer Energie, die Kraft raubt.',
  },
  comet_crash: {
    id: 'comet_crash', name: 'Kometeneinschlag', element: 'Cosmos', power: 2.4,
    minigameType: 'ButtonSequence',
    description: 'Schleudert einen Kometen mit voller Wucht in den Gegner.',
  },
  astral_pulse: {
    id: 'astral_pulse', name: 'Astralpuls', element: 'Cosmos', power: 1.2,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 68 },
    description: 'Ein astraler Energiepuls, der den Gegner schwächt.',
  },

  // ── Psycho additions ──
  mind_crush: {
    id: 'mind_crush', name: 'Geistesbrecher', element: 'Psycho', power: 1.2,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 72 },
    description: 'Zermalmt die geistigen Barrieren des Gegners.',
  },
  psychic_wave: {
    id: 'psychic_wave', name: 'Psi-Welle', element: 'Psycho', power: 0.9,
    minigameType: 'TimingBar', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Eine sanfte Psi-Welle, die den Angriff senkt.',
  },
  brain_storm: {
    id: 'brain_storm', name: 'Gedankensturm', element: 'Psycho', power: 2.0,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 72 },
    description: 'Ein Sturm aus Psi-Energie, der das Gehirn überlastet.',
  },
  reality_rend: {
    id: 'reality_rend', name: 'Realitätsriss', element: 'Psycho', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'AtkDown', threshold: 62 },
    description: 'Zerreißt die Wahrnehmung der Wirklichkeit des Gegners.',
  },
  terror_spike: {
    id: 'terror_spike', name: 'Schreckensstachel', element: 'Psycho', power: 1.5,
    minigameType: 'AimClick', statusEffect: { effect: 'AtkDown', threshold: 78 },
    description: 'Treibt die Angst des Gegners in die Höhe und schwächt ihn.',
  },
  mind_break: {
    id: 'mind_break', name: 'Geistbruch', element: 'Psycho', power: 2.8,
    minigameType: 'ButtonSequence',
    description: 'Bricht den Geist des Gegners vollständig. Maximale Psi-Kraft.',
  },
  telekinetic_slam: {
    id: 'telekinetic_slam', name: 'Telekinese-Wurf', element: 'Psycho', power: 1.7,
    minigameType: 'AimClick', statusEffect: { effect: 'Stun', threshold: 80 },
    description: 'Schleudert den Gegner telekinetisch gegen eine Wand.',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // AoE ATTACKS — strike every enemy at once. High power, so they drain a big
  // chunk of energy (you can't open every round with one).
  // ═══════════════════════════════════════════════════════════════════════════
  flame_tempest: {
    id: 'flame_tempest', name: 'Flammensturm', element: 'Fire', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 65 },
    description: 'Ein Feuersturm, der das ganze gegnerische Team erfasst. Verbrennt oft.',
    targeting: 'aoe', energyCost: 55,
  },
  tsunami: {
    id: 'tsunami', name: 'Tsunami', element: 'Water', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 68 },
    description: 'Eine gewaltige Wasserwand, die über alle Gegner hereinbricht.',
    targeting: 'aoe', energyCost: 58,
  },
  thunderstorm: {
    id: 'thunderstorm', name: 'Gewitter', element: 'Electric', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Paralyze', threshold: 68 },
    description: 'Blitze regnen auf das ganze Schlachtfeld. Kann alle lähmen.',
    targeting: 'aoe', energyCost: 55,
  },
  earthquake: {
    id: 'earthquake', name: 'Erdbeben', element: 'Earth', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 66 },
    description: 'Spaltet den Boden unter jedem Gegner. Kann das ganze Team betäuben.',
    targeting: 'aoe', energyCost: 58,
  },
  tempest_gale: {
    id: 'tempest_gale', name: 'Sturmböe', element: 'Air', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Blind', threshold: 66 },
    description: 'Eine heulende Böe, die jeden Gegner peitscht und ihm die Sicht nimmt.',
    targeting: 'aoe', energyCost: 52,
  },
  permafrost_nova: {
    id: 'permafrost_nova', name: 'Permafrost-Nova', element: 'Ice', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Freeze', threshold: 65 },
    description: 'Ein sich ausbreitender Ring absoluter Kälte, der alle Gegner einfrieren kann.',
    targeting: 'aoe', energyCost: 55,
  },
  shadow_eclipse: {
    id: 'shadow_eclipse', name: 'Schattenfinsternis', element: 'Darkness', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'AtkDown', threshold: 65 },
    description: 'Hüllt das Feld in Dunkelheit und raubt jedem Gegner Kraft.',
    targeting: 'aoe', energyCost: 56,
  },
  radiant_nova: {
    id: 'radiant_nova', name: 'Strahlende Nova', element: 'Light', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Blind', threshold: 68 },
    description: 'Ein blendendes Aufflammen heiligen Lichts, das das ganze gegnerische Team versengt.',
    targeting: 'aoe', energyCost: 55,
  },
  toxic_deluge: {
    id: 'toxic_deluge', name: 'Giftflut', element: 'Poison', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Poison', threshold: 60 },
    description: 'Eine Flut aus Gift, die jeden Gegner durchnässt und vergiftet.',
    targeting: 'aoe', energyCost: 52,
  },
  seismic_arena: {
    id: 'seismic_arena', name: 'Seismische Arena', element: 'Combat', power: 2.4,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 66 },
    description: 'Erschüttert die ganze Arena und bricht die Verteidigung aller Gegner.',
    targeting: 'aoe', energyCost: 55,
  },
  arcane_nova: {
    id: 'arcane_nova', name: 'Arkane Nova', element: 'Magic', power: 2.5,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 70 },
    description: 'Eine Detonation roher Magie, die das ganze gegnerische Team erfasst.',
    targeting: 'aoe', energyCost: 58,
  },
  judgment_day: {
    id: 'judgment_day', name: 'Tag des Gerichts', element: 'Angel', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Stun', threshold: 68 },
    description: 'Ruft das Urteil des Himmels über alle Gegner zugleich herab.',
    targeting: 'aoe', energyCost: 60,
  },
  void_collapse: {
    id: 'void_collapse', name: 'Leerenkollaps', element: 'Void', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'DefDown', threshold: 62 },
    description: 'Lässt die Wirklichkeit in sich zusammenfallen und zermalmt das ganze gegnerische Team.',
    targeting: 'aoe', energyCost: 60,
  },
  galaxy_storm: {
    id: 'galaxy_storm', name: 'Galaxiensturm', element: 'Cosmos', power: 2.6,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Burn', threshold: 60 },
    description: 'Eine wirbelnde Galaxie aus Feuer und Sternenstaub, die jeden Gegner versengt.',
    targeting: 'aoe', energyCost: 60,
  },
  plague_storm: {
    id: 'plague_storm', name: 'Seuchensturm', element: 'Plant', power: 2.3,
    minigameType: 'ButtonSequence', statusEffect: { effect: 'Poison', threshold: 60 },
    description: 'Sporen brechen über das Feld herein und vergiften das ganze gegnerische Team.',
    targeting: 'aoe', energyCost: 52,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // SUPPORT ATTACKS — aid your own side instead of damaging the enemy.
  // Heal, cleanse, restore energy, or buff attack/defense. No enemy target.
  // ═══════════════════════════════════════════════════════════════════════════
  mend: {
    id: 'mend', name: 'Heilung', element: 'Light', power: 0,
    minigameType: 'TimingBar', energyCost: 30,
    support: { kind: 'heal', amount: 0.35 },
    description: 'Hüllt den Anwender in Licht und stellt bis zu 35 % seiner HP wieder her.',
  },
  healing_spring: {
    id: 'healing_spring', name: 'Heilquelle', element: 'Water', power: 0,
    minigameType: 'TimingBar', energyCost: 35,
    support: { kind: 'heal', amount: 0.4 },
    description: 'Beschwört eine Quelle, die den Anwender um bis zu 40 % seiner HP heilt.',
  },
  natures_blessing: {
    id: 'natures_blessing', name: 'Segen der Natur', element: 'Plant', power: 0,
    minigameType: 'ButtonSequence', energyCost: 50,
    support: { kind: 'heal', amount: 0.25, team: true },
    description: 'Grüne Energie heilt das ganze Team um bis zu 25 % seiner HP.',
  },
  divine_renewal: {
    id: 'divine_renewal', name: 'Göttliche Erneuerung', element: 'Angel', power: 0,
    minigameType: 'ButtonSequence', energyCost: 55,
    support: { kind: 'heal', amount: 0.3, team: true },
    description: 'Heiliges Licht erneuert das ganze Team und heilt bis zu 30 % seiner HP.',
  },
  purify: {
    id: 'purify', name: 'Läuterung', element: 'Light', power: 0,
    minigameType: 'TimingBar', energyCost: 25,
    support: { kind: 'cleanse' },
    description: 'Entfernt alle negativen Statuseffekte vom Anwender.',
  },
  cleansing_wave: {
    id: 'cleansing_wave', name: 'Reinigungswelle', element: 'Water', power: 0,
    minigameType: 'AimClick', energyCost: 40,
    support: { kind: 'cleanse', team: true },
    description: 'Eine Welle klaren Wassers spült alle Schwächungen vom ganzen Team.',
  },
  battle_roar: {
    id: 'battle_roar', name: 'Kampfgebrüll', element: 'Combat', power: 0,
    minigameType: 'TimingBar', energyCost: 25,
    support: { kind: 'atkBuff' },
    description: 'Ein wildes Gebrüll, das den Angriff des Anwenders um 35 % erhöht.',
  },
  war_anthem: {
    id: 'war_anthem', name: 'Kriegshymne', element: 'Sound', power: 0,
    minigameType: 'AimClick', energyCost: 45,
    support: { kind: 'atkBuff', team: true },
    description: 'Eine mitreißende Hymne, die den Angriff des ganzen Teams um 35 % erhöht.',
  },
  empower: {
    id: 'empower', name: 'Ermächtigung', element: 'Magic', power: 0,
    minigameType: 'TimingBar', energyCost: 28,
    support: { kind: 'atkBuff' },
    description: 'Bündelt arkane Macht und erhöht den Angriff des Anwenders um 35 %.',
  },
  iron_wall: {
    id: 'iron_wall', name: 'Eisenwall', element: 'Metal', power: 0,
    minigameType: 'TimingBar', energyCost: 25,
    support: { kind: 'defBuff' },
    description: 'Härtet den Körper des Anwenders und erhöht seine Verteidigung um 40 %.',
  },
  crystal_barrier: {
    id: 'crystal_barrier', name: 'Kristallbarriere', element: 'Crystal', power: 0,
    minigameType: 'AimClick', energyCost: 45,
    support: { kind: 'defBuff', team: true },
    description: 'Hüllt das ganze Team in Kristall und erhöht die Verteidigung um 40 %.',
  },
  stone_guard: {
    id: 'stone_guard', name: 'Steinwacht', element: 'Earth', power: 0,
    minigameType: 'TimingBar', energyCost: 25,
    support: { kind: 'defBuff' },
    description: 'Errichtet eine Felswand, die die Verteidigung des Anwenders um 40 % erhöht.',
  },
  mana_font: {
    id: 'mana_font', name: 'Manaquelle', element: 'Magic', power: 0,
    minigameType: 'TimingBar', energyCost: 0,
    support: { kind: 'energize', amount: 50 },
    description: 'Zapft eine Manaquelle an und stellt die Kampfenergie des Anwenders wieder her.',
  },
  second_wind: {
    id: 'second_wind', name: 'Zweiter Atem', element: 'Air', power: 0,
    minigameType: 'TimingBar', energyCost: 0,
    support: { kind: 'energize', amount: 40 },
    description: 'Holt frischen Wind und stellt Kampfenergie wieder her.',
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // EXTENDED-EFFECT ATTACKS — apply the newer battle effects wired into the
  // engine (Bleed, Vulnerable, Shield, Taunt, Regen). Reachable by training them
  // onto element-matching monsters and via the movesets below.
  // ═══════════════════════════════════════════════════════════════════════════
  lacerate: {
    id: 'lacerate', name: 'Zerfleischen', element: 'Combat', power: 1.3,
    minigameType: 'SwipePath',
    statusEffect: { effect: 'Bleed', threshold: 55 },
    description: 'Ein reißender Hieb, der den Gegner bluten lässt — er verliert jede Runde HP und schlägt schwächer zu.',
  },
  expose: {
    id: 'expose', name: 'Bloßstellen', element: 'Darkness', power: 1.0,
    minigameType: 'AimClick',
    statusEffect: { effect: 'Vulnerable', threshold: 50 },
    description: 'Markiert eine Schwachstelle und macht das Ziel verwundbar — es erleidet 50 % mehr Schaden.',
  },
  aegis: {
    id: 'aegis', name: 'Aegis', element: 'Metal', power: 0,
    minigameType: 'TimingBar', energyCost: 35,
    support: { kind: 'shield', amount: 0.35 },
    description: 'Errichtet einen Schild, der Schaden in Höhe von 35 % der maximalen HP des Anwenders absorbiert.',
  },
  provoke: {
    id: 'provoke', name: 'Provozieren', element: 'Combat', power: 0,
    minigameType: 'MashButton', energyCost: 20,
    support: { kind: 'taunt' },
    description: 'Stachelt den Gegner an, den Anwender anzugreifen — alle Einzelziel-Angriffe richten sich auf ihn.',
  },
  regrowth: {
    id: 'regrowth', name: 'Nachwachsen', element: 'Plant', power: 0,
    minigameType: 'TimingBar', energyCost: 30,
    support: { kind: 'regen' },
    description: 'Hüllt den Anwender in lebende Ranken, die jede Runde 10 % seiner maximalen HP regenerieren.',
  },
};
