import EventEmitter from 'eventemitter3';

export const EventBus = new EventEmitter();

export const GameEvents = {
  OPEN_HABITAT_PANEL:   'open-habitat-panel',
  OPEN_BUILD_MENU:      'open-build-menu',
  OPEN_BREEDING_PANEL:  'open-breeding-panel',
  OPEN_HATCHERY_PANEL:  'open-hatchery-panel',
  OPEN_FARM_PANEL:      'open-farm-panel',
  OPEN_POKEDEX:         'open-pokedex',
  OPEN_SHOP:            'open-shop',
  OPEN_ISLANDS_PANEL:   'open-islands-panel',
  BATTLE_STARTED:       'battle-started',
  BATTLE_ENDED:         'battle-ended',
  MINIGAME_START:       'minigame-start',
  MINIGAME_COMPLETE:    'minigame-complete',
  PANEL_CLOSED:         'panel-closed',
  OPEN_BUILD_OVERLAY:   'open-build-overlay',   // BAUEN tab → 2D top-down island view (browse)
  ENTER_PLACEMENT_MODE: 'enter-placement-mode',
  ENTER_MOVE_MODE:      'enter-move-mode',       // relocate an existing building to a new tile
  CONFIRM_PLACEMENT:    'confirm-placement',     // commit the building at the ghost's current tile
  PLACEMENT_VALIDITY:   'placement-validity',    // World3D → React: is the current ghost spot placeable?
  ISLAND_CHANGED:       'island-changed',
  START_BATTLE:         'start-battle',
  OPEN_TEAM_SELECT:     'open-team-select',   // → shows monster picker before battle
  OPEN_HATCH_CONFIRM:   'open-hatch-confirm',  // Phaser → React: egg tapped
  HATCH_EGG_ANIMATE:    'hatch-egg-animate',   // React → Phaser: play hatch anim
  OPEN_MONSTER_DETAIL:  'open-monster-detail', // open a single monster's detail screen
  OPEN_ASSIGN_HABITAT:  'open-assign-habitat', // forced habitat assignment after hatching
  OPEN_PLACE_MONSTER:   'open-place-monster',  // place a bought/stored monster into a habitat or storage
  OPEN_LEVEL_REWARDS:   'open-level-rewards',  // account level-up reward panel
  OPEN_QUESTS:          'open-quests',         // quest/objectives panel
  OPEN_EVENTS:          'open-events',         // limited-time briefing events
  OPEN_STORAGE:         'open-storage',        // egg storage (Lager)
  OPEN_COMPENDIUM:      'open-compendium',     // traits & battle-effects glossary
  OPEN_LAB:             'open-lab',            // Labor: rank-up two identical max monsters
  OPEN_ACHIEVEMENTS:    'open-achievements',   // achievements / trophies panel
  OPEN_SEASON_PASS:     'open-season-pass',    // Gruppe 5: Season Pass / Battle Pass
  OPEN_MULTIPLAYER:     'open-multiplayer',    // Gruppe 10: Bestenliste/Freunde/Clans
  OPEN_PVP_ARENA:       'open-pvp-arena',      // Gruppe 10: PvP-Arena (asynchrones PvP)
  // ── 3D-Kampf-Bühne (Battle3DStage) — Phaser-Kampf → Three.js-Visualisierung ──
  BATTLE_3D_INIT:       'battle-3d-init',       // team line-ups when a battle starts
  BATTLE_3D_STATS:      'battle-3d-stats',      // a combatant's HP/Energy/Ult changed
  BATTLE_3D_LUNGE:      'battle-3d-lunge',      // attacker lunges toward its target
  BATTLE_3D_HIT:        'battle-3d-hit',        // a combatant just took a hit
  BATTLE_3D_FAINT:      'battle-3d-faint',      // a combatant was knocked out
  BATTLE_3D_FLOAT:      'battle-3d-float',      // floating number / label over a combatant
  BATTLE_3D_CAST:       'battle-3d-cast',       // support move: caster glows, allies get sparkles
  BATTLE_3D_TURN:       'battle-3d-turn',       // whose turn it is (turn marker)
  BATTLE_3D_TARGETS:    'battle-3d-targets',    // highlight selectable targets ([] clears)
  BATTLE_3D_END:        'battle-3d-end',        // victory / defeat pose
} as const;
