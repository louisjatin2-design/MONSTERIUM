import React, { useState } from 'react';
import { useGameStore } from '@store/gameStore';
import { MONSTER_DEFS, ALL_MONSTER_IDS } from '@data/monsters';
import { MONSTER_EMOJI } from '@data/monsterEmoji';
import { RARITY_COLORS, RARITY_RANK } from '@data/rarities';
import { BUILDING_DEFS, BUILDABLE_BUILDING_IDS } from '@data/buildings';
import { CRATES, rollCrate, type CrateDef, type CrateReward } from '@data/crates';
import { EventBus, GameEvents } from '@game/EventBus';
import { HelpButton } from './HelpButton';
import { IslandsContent } from './IslandsPanel';
import '../styles/global.css';
import { elementLabel, elementsLabel, rarityLabel } from '@data/labels';

interface ShopPanelProps {
  onClose: () => void;
  // Closes the shop WITHOUT emitting PANEL_CLOSED, so entering placement mode
  // isn't immediately cancelled by the panel-closed handler.
  onStartPlacement: () => void;
}

interface ShopItem {
  id: string;
  name: string;
  description: string;
  diamondCost?: number;
  goldCost?: number;
  action: (store: ReturnType<typeof useGameStore.getState>) => void;
}

const CATEGORY_ICONS: Record<string, string> = {
  Habitat: '🏠', Temple: '⛩️', Farm: '🌾', BreedingStation: '🧬', Hatchery: '🥚', Lab: '🧪',
};

type Tab = 'items' | 'crates' | 'build' | 'islands';

export function ShopPanel({ onClose, onStartPlacement }: ShopPanelProps) {
  const diamonds = useGameStore(s => s.diamonds);
  const gold = useGameStore(s => s.gold);
  const [tab, setTab] = useState<Tab>('items');

  const SHOP_ITEMS: ShopItem[] = [
    { id: 'gold_small', name: '💰 1.000 Gold', description: 'Ein kleiner Beutel Goldmünzen.', diamondCost: 10,
      action: (s) => { if (s.spendDiamonds(10)) s.addGold(1000); } },
    { id: 'gold_large', name: '💰 10.000 Gold', description: 'Eine große Truhe voll Gold.', diamondCost: 80,
      action: (s) => { if (s.spendDiamonds(80)) s.addGold(10000); } },
    { id: 'food_small', name: '🌾 500 Futter', description: 'Genug zum Füttern für eine Weile.', diamondCost: 5,
      action: (s) => { if (s.spendDiamonds(5)) s.addFood(500); } },
    { id: 'food_large', name: '🌾 5.000 Futter', description: 'Ein riesiger Futtervorrat.', diamondCost: 40,
      action: (s) => { if (s.spendDiamonds(40)) s.addFood(5000); } },
    // Common eggs — buyable with GOLD. Priced by roster order: the later a
    // common appears, the pricier its egg.
    ...ALL_MONSTER_IDS
      .filter(id => MONSTER_DEFS[id]?.rarity === 'Common')
      .map((id, i) => {
        const def = MONSTER_DEFS[id]!;
        const cost = 500 + i * 350;
        return {
          id: 'egg_common_' + id,
          name: `🥚 ${def.name} Ei`,
          description: `Ein gewöhnliches ${elementsLabel(def.elements, '/')}-Monster-Ei. Landet im Lager.`,
          goldCost: cost,
          action: (s: ReturnType<typeof useGameStore.getState>) => {
            if (s.spendGold(cost)) s.addEgg(id, 30);
          },
        } as ShopItem;
      }),
    // Premium eggs (Rare and up) — bought with diamonds.
    ...(['shadowfox', 'luminos', 'venomscale', 'ironhide'] as const).map(id => {
      const def = MONSTER_DEFS[id]!;
      const cost = 20 + RARITY_RANK[def.rarity] * 15;
      return {
        id: 'monster_' + id,
        name: `🥚 ${def.name} Ei`,
        description: `${elementsLabel(def.elements, '/')}-Monster-Ei (${rarityLabel(def.rarity)}). Landet im Lager.`,
        diamondCost: cost,
        action: (s: ReturnType<typeof useGameStore.getState>) => { if (s.spendDiamonds(cost)) s.addEgg(id, 30); },
      } as ShopItem;
    }),
  ];

  return (
    <div className="panel panel-modal panel-w-sm" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <button className="close-btn" onClick={onClose} style={{ zIndex: 5 }}>✕</button>
      <HelpButton
        title="Shop"
        tips={[
          'Im Reiter „Artikel" kaufst du Gold, Futter und Monster-Eier — manche mit 🪙 Gold, andere mit 💎 Diamanten.',
          'Gekaufte Eier landen im Lager und müssen erst zum Brutplatz gebracht werden, um auszubrüten.',
          'Im Reiter „Bauen" wählst du Gebäude und platzierst sie danach auf der Insel.',
          'Mit 🔒 markierte Gebäude werden erst ab einem höheren Spieler-Level freigeschaltet.',
        ]}
      />

      {/* Header + tabs */}
      <div style={{ padding: '14px 18px 0', background: 'linear-gradient(135deg, #2a1e08, #160f04)', borderBottom: '2px solid #cc9944' }}>
        <div style={{ fontSize: 19, fontWeight: 900, color: '#ffcc66', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
          🛒 Shop
        </div>
        <div style={{ fontSize: 12, color: '#ccb380', marginTop: 2 }}>
          💎 {diamonds} · 🪙 {gold.toLocaleString()}
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 10 }}>
          <TabBtn label="🛍️ Artikel" active={tab === 'items'} onClick={() => setTab('items')} />
          <TabBtn label="📦 Kisten" active={tab === 'crates'} onClick={() => setTab('crates')} />
          <TabBtn label="🏗️ Bauen" active={tab === 'build'} onClick={() => setTab('build')} />
          <TabBtn label="🏝️ Inseln" active={tab === 'islands'} onClick={() => setTab('islands')} />
        </div>
      </div>

      <div style={{ overflowY: 'auto', padding: 14, flex: 1, minHeight: 0 }}>
        {tab === 'items' ? (
          <>
          <DailyChest />
          {SHOP_ITEMS.map(item => {
            // Items are priced in either diamonds or gold. Read whichever this
            // item uses so gold eggs don't fall through to a 💎 0 (free) label.
            const isGold = item.goldCost != null;
            const cost = isGold ? item.goldCost! : (item.diamondCost ?? 0);
            const canAfford = isGold ? gold >= cost : diamonds >= cost;
            return (
              <div key={item.id} className="monster-card" style={{
                marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                opacity: canAfford ? 1 : 0.5,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 'bold', fontSize: 14 }}>{item.name}</div>
                  <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{item.description}</div>
                </div>
                <button className="btn btn-info" style={{ minWidth: 72, fontSize: 13 }}
                  disabled={!canAfford}
                  onClick={() => item.action(useGameStore.getState())}>
                  {isGold ? `🪙 ${cost.toLocaleString()}` : `💎 ${cost}`}
                </button>
              </div>
            );
          })}
          </>
        ) : tab === 'crates' ? (
          <CratesTab gold={gold} diamonds={diamonds} />
        ) : tab === 'islands' ? (
          <IslandsContent onClose={onClose} />
        ) : (
          <BuildTab gold={gold} onStartPlacement={onStartPlacement} />
        )}
      </div>
    </div>
  );
}

function BuildTab({ gold, onStartPlacement }: { gold: number; onStartPlacement: () => void }) {
  const playerLevel = useGameStore(s => s.playerLevel);
  const [filter, setFilter] = useState<string>('All');
  const categories = ['All', 'Habitat', 'Temple', 'Farm', 'Lab'];
  const filtered = BUILDABLE_BUILDING_IDS.filter(id => {
    const def = BUILDING_DEFS[id];
    return filter === 'All' || def.category === filter;
  });

  const startBuild = (defId: string) => {
    const def = BUILDING_DEFS[defId];
    if (gold < def.goldCost) return;
    if (def.unlockLevel && playerLevel < def.unlockLevel) return;
    // Enter the 2D placement mode on the island, then close the shop WITHOUT
    // emitting PANEL_CLOSED (which would instantly cancel placement).
    EventBus.emit(GameEvents.ENTER_PLACEMENT_MODE, { defId });
    onStartPlacement();
  };

  return (
    <>
      <div style={{ fontSize: 11, color: '#aaa', marginBottom: 10 }}>
        Wähle ein Gebäude — du platzierst es danach in der 2D-Bauansicht.
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {categories.map(c => (
          <button key={c} className="btn btn-info"
            onClick={() => setFilter(c)}
            style={{ opacity: filter === c ? 1 : 0.5, padding: '4px 10px', fontSize: 12 }}>
            {c}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(id => {
          const def = BUILDING_DEFS[id];
          const locked = !!def.unlockLevel && playerLevel < def.unlockLevel;
          const canAfford = gold >= def.goldCost;
          const buildable = canAfford && !locked;
          return (
            <div key={id} className="monster-card"
              onClick={() => buildable && startBuild(id)}
              style={{ opacity: buildable ? 1 : 0.5, cursor: buildable ? 'pointer' : 'not-allowed' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold' }}>
                  {locked && '🔒 '}{CATEGORY_ICONS[def.category]} {def.name}
                </span>
                <span className="gold-text">🪙 {def.goldCost}</span>
              </div>
              <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{def.description}</div>
              <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>
                Größe: {def.tilesW}×{def.tilesH}
                {def.buildTimeSec > 0 && ` · Bauzeit: ${def.buildTimeSec}s`}
                {def.linkedElement && ` · Element: ${elementLabel(def.linkedElement)}`}
              </div>
              {locked && (
                <div style={{ fontSize: 11, color: '#ff9955', marginTop: 4, fontWeight: 700 }}>
                  🔒 Erst ab Spieler-Level {def.unlockLevel} (du bist Level {playerLevel})
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ── Crate Shop (Gruppe 8) ───────────────────────────────────────────────────
function CratesTab({ gold, diamonds }: { gold: number; diamonds: number }) {
  const [last, setLast] = useState<{ crate: string; reward: CrateReward } | null>(null);

  const open = (crate: CrateDef) => {
    const s = useGameStore.getState();
    const costG = crate.cost.gold ?? 0;
    const costD = crate.cost.diamonds ?? 0;
    if (costG > 0 && !s.spendGold(costG)) return;
    if (costD > 0 && !s.spendDiamonds(costD)) return;
    const reward = rollCrate(crate);
    // Belohnung über vorhandene Store-Aktionen anwenden.
    if (reward.gold) s.addGold(reward.gold);
    if (reward.food) s.addFood(reward.food);
    if (reward.diamonds) s.addDiamonds(reward.diamonds);
    if (reward.materialId && reward.materialQty) s.addMaterials({ [reward.materialId]: reward.materialQty });
    if (reward.armorId) s.addArmor(reward.armorId);
    if (reward.eggDefId) s.addEgg(reward.eggDefId, 30);
    setLast({ crate: crate.name, reward });
  };

  return (
    <>
      <div style={{ fontSize: 11, color: '#aaa', marginBottom: 10 }}>
        Öffne Kisten für zufällige Inhalte: Ressourcen, Materialien, Rüstungen oder Monster-Eier.
      </div>
      {last && (
        <div className="monster-card" style={{
          marginBottom: 12, padding: 12, textAlign: 'center',
          background: 'linear-gradient(135deg, rgba(255,200,80,0.18), rgba(120,80,20,0.25))',
          border: '1px solid #ffcc66',
        }}>
          <div style={{ fontSize: 12, color: '#ccb380' }}>{last.crate} geöffnet:</div>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#ffd700', marginTop: 4 }}>{last.reward.label}</div>
        </div>
      )}
      {CRATES.map(crate => {
        const costG = crate.cost.gold ?? 0;
        const costD = crate.cost.diamonds ?? 0;
        const afford = (costG === 0 || gold >= costG) && (costD === 0 || diamonds >= costD);
        return (
          <div key={crate.id} className="monster-card" style={{ marginBottom: 8, opacity: afford ? 1 : 0.5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 30 }}>{crate.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: 14, color: '#ffcc66' }}>{crate.name}</div>
                <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{crate.description}</div>
              </div>
              <button className="btn btn-gold" style={{ minWidth: 80 }}
                disabled={!afford}
                onClick={() => open(crate)}>
                {costD > 0 ? `💎 ${costD}` : `🪙 ${costG.toLocaleString()}`}
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ── Daily Chest (Gruppe 8) ──────────────────────────────────────────────────
function DailyChest() {
  const lastMs = useGameStore(s => s.lastDailyChestMs);
  const claimDailyChest = useGameStore(s => s.claimDailyChest);
  const [, force] = useState(0);
  const DAY_MS = 20 * 3600 * 1000;
  const available = Date.now() - lastMs >= DAY_MS;
  const hoursLeft = Math.ceil((DAY_MS - (Date.now() - lastMs)) / 3600000);

  return (
    <div className="monster-card" style={{
      marginBottom: 12, padding: 12,
      background: available
        ? 'linear-gradient(135deg, rgba(255,200,80,0.18), rgba(120,80,20,0.25))'
        : 'rgba(255,255,255,0.04)',
      border: `1px solid ${available ? '#ffcc66' : 'rgba(255,255,255,0.08)'}`,
      display: 'flex', alignItems: 'center', gap: 12,
    }}>
      <div style={{ fontSize: 32 }}>{available ? '🎁' : '📦'}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 900, fontSize: 14, color: '#ffcc66' }}>Tägliche Truhe</div>
        <div style={{ fontSize: 11, color: '#aaa' }}>
          {available ? 'Einmal täglich gratis öffnen!' : `Wieder verfügbar in ~${hoursLeft}h`}
        </div>
      </div>
      <button className="btn btn-gold" style={{ minWidth: 80 }}
        disabled={!available}
        onClick={() => {
          const reward = claimDailyChest();
          if (reward) {
            alert(`🎁 Tägliche Truhe:\n🪙 ${reward.gold}  💎 ${reward.diamonds}  🌾 ${reward.food}`);
            force(x => x + 1);
          }
        }}>
        {available ? 'Öffnen' : '⏳'}
      </button>
    </div>
  );
}

function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      flex: 1, padding: '8px 0', fontSize: 13, fontWeight: 900, cursor: 'pointer',
      border: 'none', borderRadius: '8px 8px 0 0',
      background: active ? 'rgba(204,153,68,0.25)' : 'transparent',
      color: active ? '#ffcc66' : '#998866',
      borderBottom: active ? '2px solid #ffcc66' : '2px solid transparent',
    }}>
      {label}
    </button>
  );
}
