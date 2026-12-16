import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '@store/gameStore';
import { useAuthStore } from '@store/authStore';
import { EventBus, GameEvents } from '@game/EventBus';
import { uiIcon } from '../uiIcons';
import { getTimeMode, setTimeMode, type TimeMode } from '@game/world3d/timeMode';
import '../styles/global.css';

interface HUDProps {
  onPokedex?: () => void;
  onStory?:   () => void;
  onShop?:    () => void;
}

// Top resource bar — reworked into the warm, ornate Monster-Legends look:
// a big framed player portrait on the left, glossy resource "pills" with
// red "+" buttons in the middle, and a settings gear on the right.
export function HUD(_props: HUDProps) {
  const gold        = useGameStore(s => s.gold);
  const diamonds    = useGameStore(s => s.diamonds);
  const food        = useGameStore(s => s.food);
  const playerLevel = useGameStore(s => s.playerLevel);
  const pendingRewards = useGameStore(s => s.pendingLevelRewards.length);

  const redeemCheatCode = useGameStore(s => s.redeemCheatCode);
  const currentUser = useAuthStore(s => s.currentUser);
  const logout      = useAuthStore(s => s.logout);
  const isGuest     = useAuthStore(s => s.isGuest);

  const [menuOpen, setMenuOpen] = useState(false);
  const [timeMode, setTimeModeState] = useState<TimeMode>(getTimeMode);
  const cycleTimeMode = () => {
    const next: TimeMode = timeMode === 'auto' ? 'day' : timeMode === 'day' ? 'night' : 'auto';
    setTimeMode(next);
    setTimeModeState(next);
  };
  const timeLabel = timeMode === 'auto' ? '🌗 Tageszeit: Automatisch' : timeMode === 'day' ? '☀️ Tageszeit: Immer Tag' : '🌙 Tageszeit: Immer Nacht';

  const openCheatPrompt = () => {
    setMenuOpen(false);
    const code = window.prompt('Cheat-Code eingeben:');
    if (code == null) return;
    const ok = redeemCheatCode(code);
    window.alert(ok
      ? '✨ Cheat aktiviert! Deine Belohnung wurde gutgeschrieben.'
      : '❌ Ungültiger oder bereits eingelöster Code.');
  };

  const handleLogout = () => {
    setMenuOpen(false);
    const msg = isGuest
      ? 'Gast-Modus beenden? Dein Gast-Spielstand bleibt auf diesem Gerät gespeichert.'
      : 'Möchtest du dich wirklich abmelden? Dein Fortschritt ist gespeichert.';
    if (window.confirm(msg)) {
      logout();
    }
  };

  return (
    <div className="hud-bar" style={{
      // Floating, transparent top overlay — no solid bar, so the whole
      // screen reads as the habitat. Only the actual widgets catch input.
      position: 'absolute', top: 0, left: 0, right: 0,
      display: 'flex',
      alignItems: 'flex-start',
      // Pad past the iOS notch / status bar and rounded corners.
      padding: 'calc(8px + env(safe-area-inset-top, 0px)) calc(10px + env(safe-area-inset-right, 0px)) 8px calc(10px + env(safe-area-inset-left, 0px))',
      gap: 8,
      pointerEvents: 'none',
      zIndex: 140,
    }}>
      {/* ── Player portrait: ornate gold ring + level badge ── */}
      <button
        onClick={() => EventBus.emit(GameEvents.OPEN_LEVEL_REWARDS, {})}
        title="Account-Belohnungen"
        style={{
          position: 'relative', flexShrink: 0,
          background: 'none', border: 'none', padding: 0, cursor: 'pointer',
          marginRight: 2,
          pointerEvents: 'auto',
        }}>
        <div style={{
          width: 50, height: 50,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 35% 30%, #9a64e6, #4a2493)',
          border: pendingRewards > 0 ? '3px solid #ffd700' : '3px solid #e8b84a',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 24,
          boxShadow: pendingRewards > 0
            ? '0 0 14px #ffd700, inset 0 2px 6px rgba(0,0,0,0.4)'
            : '0 2px 8px rgba(0,0,0,0.6), inset 0 2px 6px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.4)',
        }}>👾</div>

        {/* Level badge — sits at top-left of the portrait like the reference */}
        <div style={{
          position: 'absolute', top: -6, left: -8,
          minWidth: 22, height: 22, padding: '0 4px',
          background: 'radial-gradient(circle at 40% 30%, #5a3aa8, #2c1860)',
          border: '2px solid #e8b84a',
          borderRadius: '50%',
          fontSize: 12, fontWeight: 900, color: '#ffe9a8',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          textShadow: '0 1px 2px rgba(0,0,0,0.8)',
          boxShadow: '0 1px 4px rgba(0,0,0,0.6)',
        }}>{playerLevel}</div>

        {/* Pending-reward gift badge */}
        {pendingRewards > 0 && (
          <div style={{
            position: 'absolute', bottom: -3, right: -5,
            background: '#ff3355', color: '#fff',
            borderRadius: '50%', width: 18, height: 18,
            fontSize: 11, fontWeight: 900,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid #fff',
            boxShadow: '0 0 6px #ff3355',
          }}>🎁</div>
        )}
      </button>

      {/* ── Monster button — sits directly right of the profile ──
          Opens the Monsterpedia (which now also holds the Kompendium tab).
          When a custom monster.png is dropped in, the round neon emblem becomes
          the button itself (circle-cropped) instead of an icon stuffed inside a
          blue box — matching the corner-rail emblem buttons. */}
      {uiIcon('monster') ? (
        <button
          onClick={() => EventBus.emit(GameEvents.OPEN_POKEDEX, {})}
          title="Monster"
          className="emblem-btn"
          style={{
            flexShrink: 0, pointerEvents: 'auto',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            background: 'transparent', border: 'none', padding: 0,
            cursor: 'pointer', touchAction: 'manipulation',
            // @ts-expect-error custom prop consumed by the emblem glow
            '--glow': '#90b8ff',
          }}>
          <span className="emblem-disc" style={{
            position: 'relative', width: 50, height: 50, borderRadius: '50%', overflow: 'hidden',
            boxShadow: '0 4px 12px rgba(0,0,0,0.6), 0 0 12px -2px #90b8ff, inset 0 0 0 1.5px rgba(255,255,255,0.14)',
          }}>
            <img src={uiIcon('monster')} alt="Monster" draggable={false}
              style={{ position: 'absolute', inset: '-5%', width: '110%', height: '110%', objectFit: 'cover', pointerEvents: 'none' }} />
            <span style={{
              position: 'absolute', inset: 0, borderRadius: '50%', pointerEvents: 'none',
              background: 'radial-gradient(120% 70% at 50% -10%, rgba(255,255,255,0.30), transparent 55%)',
            }} />
          </span>
          <span style={{
            fontSize: 8.5, fontWeight: 900, color: '#fff', letterSpacing: '0.04em', lineHeight: 1.2,
            textShadow: '0 1px 3px rgba(0,0,0,0.9)',
            background: 'linear-gradient(180deg, rgba(10,12,20,0.82), rgba(10,12,20,0.6))',
            border: '1px solid rgba(255,255,255,0.16)', borderRadius: 999, padding: '1px 7px',
          }}>MONSTER</span>
        </button>
      ) : (
        <button
          onClick={() => EventBus.emit(GameEvents.OPEN_POKEDEX, {})}
          title="Monster"
          style={{
            flexShrink: 0, pointerEvents: 'auto',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
            width: 50, height: 50, padding: 0,
            background: 'linear-gradient(160deg, #5a8ae8, #2850b8)',
            border: '2px solid #90b8ff', borderRadius: 13,
            cursor: 'pointer', touchAction: 'manipulation',
            boxShadow: '0 3px 8px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.25)',
          }}>
          <span style={{ fontSize: 22, lineHeight: 1, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))' }}>📖</span>
          <span style={{ fontSize: 8, fontWeight: 900, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}>MONSTER</span>
        </button>
      )}

      {/* ── Resource pills — fill the rest of the top row right of the profile ── */}
      <div style={{
        flex: 1, minWidth: 0,
        display: 'flex', alignItems: 'center', gap: 6,
        marginRight: 2,
        pointerEvents: 'auto',
      }}>
        <ResourcePill icon="🪙" value={gold}     color="#ffd54a" onClick={() => EventBus.emit(GameEvents.OPEN_SHOP, {})} />
        <ResourcePill icon="🍎" value={food}     color="#ff8a66" onClick={() => EventBus.emit(GameEvents.OPEN_SHOP, {})} />
        <ResourcePill icon="💎" value={diamonds} color="#5ad6ff" onClick={() => EventBus.emit(GameEvents.OPEN_SHOP, {})} />
      </div>

      {/* ── Settings (cheat code + logout) ── */}
      <div style={{ position: 'relative', flexShrink: 0, pointerEvents: 'auto' }}>
        <button
          onClick={() => setMenuOpen(o => !o)}
          title="Einstellungen"
          className="hud-gear"
          >⚙️</button>

        {menuOpen && (
          <>
            {/* Click-away catcher */}
            <div
              onClick={() => setMenuOpen(false)}
              style={{ position: 'fixed', inset: 0, zIndex: 200 }}
            />
            <div className="hud-menu">
              <div style={{
                fontSize: 12, color: '#baa9e6', fontWeight: 700,
                padding: '4px 8px 8px', borderBottom: '1px solid rgba(255,215,120,0.2)',
                marginBottom: 6, wordBreak: 'break-word',
              }}>
                👤 {currentUser}
              </div>
              <button
                onClick={cycleTimeMode}
                style={menuItemStyle}
                title="Wechselt zwischen Automatisch (Geräteuhr), Tag und Nacht"
              >{timeLabel}</button>
              <button
                onClick={openCheatPrompt}
                style={menuItemStyle}
              >🎁 Cheat-Code</button>
              <button
                onClick={handleLogout}
                style={{ ...menuItemStyle, color: '#ff9b8b' }}
              >{isGuest ? '🚪 Gast-Modus beenden' : '🚪 Abmelden'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const menuItemStyle: React.CSSProperties = {
  display: 'block', width: '100%', textAlign: 'left',
  background: 'transparent', border: 'none',
  color: '#fff', fontSize: 14, fontWeight: 700,
  padding: '9px 8px', borderRadius: 8, cursor: 'pointer',
  fontFamily: 'inherit',
};

function ResourcePill({
  icon, value, color, onClick,
}: {
  icon: string; value: number; color: string; onClick?: () => void;
}) {
  const display = value >= 1_000_000
    ? (value / 1_000_000).toFixed(1) + 'M'
    : value >= 1000
      ? (value / 1000).toFixed(1) + 'k'
      : String(value);

  // Little "bump" whenever the amount goes up (collecting, rewards, …).
  const prev = useRef(value);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (value > prev.current) setBump((b) => b + 1);
    prev.current = value;
  }, [value]);

  return (
    <div className="hud-pill" style={{ ['--pill' as string]: color } as React.CSSProperties}>
      <span className="hud-pill-icon">{icon}</span>
      <span key={bump} className={`hud-pill-value${bump ? ' hud-pill-value--bump' : ''}`}>{display}</span>
      <button onClick={onClick} title="Aufstocken" className="hud-pill-plus hud-resource-btn">+</button>
    </div>
  );
}
