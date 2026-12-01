import React, { useEffect, useState } from 'react';
import {
  Backpack,
  ScrollText,
  ShoppingBag,
  Settings,
  Volume2,
  VolumeX,
  User as UserIcon,
  Server,
  Zap,
  Sparkles,
  Repeat,
  Eye,
  EyeOff,
  Minimize2,
  X,
  BookOpen,
} from 'lucide-react';
import type {
  ActiveBuff,
  AutoQuickRollDisplayMode,
  EasterEggDef,
  FontDef,
  GlobalAnnouncement,
  MapStationDef,
  NpcDef,
  ServerRoomInfo,
} from '../game/types';
import { getRollCooldownMs, type LuckCalculationResult } from '../game/luck';
import { formatRarity, toWingdingsGlyphs } from '../game/fonts';
import { MAP_BOXES, MAP_NPCS, MAP_SIZE } from '../game/engine';
import { MAP_STATIONS } from '../game/activities';

export interface RollCooldownState {
  startedAt: number;
  endsAt: number;
  totalMs: number;
}

export interface AutoAddHudSummary {
  recipeId: string;
  name: string;
  fonts: {
    fontId: string;
    fontName: string;
    deposited: number;
    target: number;
  }[];
}

export interface GameHudProps {
  coins: number;
  totalRolls: number;
  storageUsed: number;
  storageCapacity: number;
  luck: LuckCalculationResult;
  rollSpeedMultiplier: number;
  rollCooldown: RollCooldownState | null;
  vipOwned: boolean;
  quickRollOwned: boolean;
  quickRollEnabled: boolean;
  autoRollActive: boolean;
  autoQuickDisplayMode: AutoQuickRollDisplayMode;
  isRolling: boolean;
  equippedFont: FontDef;
  activeBuffs: ActiveBuff[];
  nearNpc: NpcDef | null;
  nearStation: MapStationDef | null;
  nearEasterEgg: EasterEggDef | null;
  discoveredEggsCount: number;
  totalEggsCount: number;
  room: ServerRoomInfo;
  username: string;
  isSignedIn: boolean;
  claimableQuestsCount: number;
  muted: boolean;
  toastMessage: string | null;
  latestAnnouncement: GlobalAnnouncement | null;
  onRoll: () => void;
  onToggleAutoRoll: () => void;
  onToggleQuickRoll: () => void;
  onCycleAutoQuickDisplayMode: () => void;
  onOpenInventory: () => void;
  onOpenQuests: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenServers: () => void;
  onOpenTutorial: () => void;
  onInteractNpc: (npc: NpcDef) => void;
  onInteractStation: (station: MapStationDef) => void;
  onInteractEasterEgg: (egg: EasterEggDef) => void;
  onToggleMute: () => void;
  onSignInOrAccount: () => void;
  autoAddSummary: AutoAddHudSummary | null;
  onClearAutoAdd: () => void;
  playerPosRef: React.MutableRefObject<{ x: number; y: number }>;
  claimableNpcIds: string[];
}

function formatRemainingTime(expiresAt: number, nowMs: number): string {
  const sec = Math.max(0, Math.ceil((expiresAt - nowMs) / 1000));
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${m}m`;
  }
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const MINIMAP_PX = 124;

const Minimap: React.FC<{
  playerPosRef: React.MutableRefObject<{ x: number; y: number }>;
  claimableNpcIds: string[];
}> = ({ playerPosRef, claimableNpcIds }) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const claimableRef = React.useRef(claimableNpcIds);
  claimableRef.current = claimableNpcIds;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const scale = MINIMAP_PX / MAP_SIZE;
      ctx.clearRect(0, 0, MINIMAP_PX, MINIMAP_PX);
      ctx.fillStyle = '#FBF9F4';
      ctx.fillRect(0, 0, MINIMAP_PX, MINIMAP_PX);

      // Boxes
      ctx.fillStyle = '#D6D0C4';
      for (const b of MAP_BOXES) {
        ctx.fillRect(b.x * scale, b.y * scale, Math.max(2, b.w * scale), Math.max(2, b.h * scale));
      }

      // Stations
      for (const st of MAP_STATIONS) {
        ctx.fillStyle = st.color;
        ctx.fillRect(st.x * scale - 2.5, st.y * scale - 2.5, 5, 5);
      }

      // NPCs
      for (const npc of MAP_NPCS) {
        const nx = npc.x * scale;
        const ny = npc.y * scale;
        if (claimableRef.current.includes(npc.id)) {
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(nx, ny, 5.2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = npc.color;
        ctx.beginPath();
        ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player
      const px = playerPosRef.current.x * scale;
      const py = playerPosRef.current.y * scale;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    };

    draw();
    const id = window.setInterval(draw, 80);
    return () => clearInterval(id);
  }, [playerPosRef]);

  return (
    <div
      data-testid="minimap"
      className="pointer-events-auto hidden sm:flex flex-col gap-1 bg-[#FFFFFF]/95 border border-[#111111]/16 shadow-sm rounded-lg p-1.5"
    >
      <canvas
        ref={canvasRef}
        width={MINIMAP_PX}
        height={MINIMAP_PX}
        className="block rounded border border-[#111111]/15"
      />
      <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[9px] font-mono-num text-[#3F3F46] max-w-[124px]">
        {MAP_NPCS.map((npc) => (
          <span key={npc.id} className="inline-flex items-center gap-0.5">
            <span
              className="w-1.5 h-1.5 rounded-full inline-block"
              style={{ backgroundColor: npc.color }}
            />
            <span>{npc.name.slice(0, 2)}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  coins,
  totalRolls,
  storageUsed,
  storageCapacity,
  luck,
  rollSpeedMultiplier,
  rollCooldown,
  vipOwned,
  quickRollOwned,
  quickRollEnabled,
  autoRollActive,
  autoQuickDisplayMode,
  isRolling,
  equippedFont,
  activeBuffs,
  nearNpc,
  nearStation,
  nearEasterEgg,
  discoveredEggsCount,
  totalEggsCount,
  room,
  username,
  isSignedIn,
  claimableQuestsCount,
  muted,
  toastMessage,
  latestAnnouncement,
  onRoll,
  onToggleAutoRoll,
  onToggleQuickRoll,
  onCycleAutoQuickDisplayMode,
  onOpenInventory,
  onOpenQuests,
  onOpenShop,
  onOpenSettings,
  onOpenServers,
  onOpenTutorial,
  onInteractNpc,
  onInteractStation,
  onInteractEasterEgg,
  onToggleMute,
  onSignInOrAccount,
  autoAddSummary,
  onClearAutoAdd,
  playerPosRef,
  claimableNpcIds,
}) => {
  // 1Hz clock strictly for buff countdown text display
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (activeBuffs.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [activeBuffs.length]);

  // Smooth 50ms clock strictly while a roll cooldown is ticking down
  const [cooldownNowMs, setCooldownNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!rollCooldown) return;
    setCooldownNowMs(Date.now());
    const id = window.setInterval(() => {
      const t = Date.now();
      setCooldownNowMs(t);
      if (t >= rollCooldown.endsAt) {
        clearInterval(id);
      }
    }, 50);
    return () => clearInterval(id);
  }, [rollCooldown]);

  const rollCycleProgress = totalRolls % 10;
  const nextIsBonus = (totalRolls + 1) % 10 === 0;
  const speedPct = Math.round(rollSpeedMultiplier * 100);
  const effectiveCooldownMs = getRollCooldownMs(rollSpeedMultiplier);
  const cooldownRemainingMs = rollCooldown ? Math.max(0, rollCooldown.endsAt - cooldownNowMs) : 0;
  const cooldownProgress =
    rollCooldown && rollCooldown.totalMs > 0
      ? Math.min(1, Math.max(0, 1 - cooldownRemainingMs / rollCooldown.totalMs))
      : 1;
  const liveBuffs = activeBuffs.filter((b) => (b.expiresAt ? b.expiresAt > nowMs : (b.remainingRolls ?? 0) > 0));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {/* TOP BAR ROW: Left Stats Cluster | Center Rare Toast | Right Utility Buttons */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Player Stats HUD + Active Auto-Add Progress */}
        <div className="flex flex-col gap-1.5 items-start">
          <div
            data-testid="stats-hud"
            className="pointer-events-auto bg-[#FFFFFF]/95 border border-[#111111]/16 shadow-sm rounded-lg px-3.5 py-2.5 flex flex-col gap-1.5 max-w-[330px]"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[10px] font-mono-num uppercase tracking-wider text-[#71717A]">
                  Gold
                </span>
                <span
                  data-testid="coins-count"
                  className="text-lg font-mono-num font-bold text-amber-700 leading-none"
                >
                  {Math.round(coins).toLocaleString('en-US')}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="text-[10px] font-mono-num uppercase tracking-wider text-[#71717A]">
                  Rolls
                </span>
                <span
                  data-testid="rolls-count"
                  className="text-sm font-mono-num font-bold text-[#111111] leading-none"
                >
                  {totalRolls.toLocaleString('en-US')}
                </span>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-[10px] font-mono-num uppercase tracking-wider text-[#71717A]">
                  Bag
                </span>
                <span className="text-xs font-mono-num font-semibold text-[#111111]">
                  {storageUsed}/{storageCapacity}
                </span>
              </div>
            </div>

            <div className="h-px bg-[#111111]/10" />

            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-num text-[#3F3F46]">
              <span>
                Luck:{' '}
                <strong className="text-[#111111]">
                  {luck.finalLuck.toLocaleString('en-US', { maximumFractionDigits: 2 })}x
                </strong>
              </span>
              <span>
                Speed: <strong className="text-[#111111]">{speedPct.toLocaleString('en-US')}%</strong>{' '}
                <span data-testid="cooldown-stat" className="text-[#71717A]">
                  ({(effectiveCooldownMs / 1000).toFixed(2)}s CD)
                </span>
              </span>
              <span className={nextIsBonus ? 'text-amber-700 font-bold' : ''}>
                Bonus: {nextIsBonus ? 'NEXT 2x!' : `${rollCycleProgress}/10`}
              </span>
              {vipOwned && <span className="text-amber-700 font-bold">VIP 1.2x</span>}
              {discoveredEggsCount > 0 && (
                <span className="text-indigo-700 font-bold">
                  Secrets: {discoveredEggsCount}/{totalEggsCount}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={onOpenServers}
                className="flex items-center gap-1.5 text-[11px] font-mono-num text-[#52525B] hover:text-[#111111] transition-colors cursor-pointer"
                aria-label="Open server browser"
              >
                <Server className="w-3.5 h-3.5" />
                <span>
                  {room.name} · {room.playerCount}/{room.maxPlayers}
                </span>
              </button>
              <button
                type="button"
                onClick={onSignInOrAccount}
                className="flex items-center gap-1 text-[11px] font-mono-num text-[#52525B] hover:text-[#111111] transition-colors truncate max-w-[140px] cursor-pointer"
                aria-label="Account and Google login"
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isSignedIn ? username : `${username} (Sign in)`}</span>
              </button>
            </div>
          </div>

          {autoAddSummary && (
            <div
              data-testid="auto-add-hud"
              className="pointer-events-auto bg-[#FFFFFF]/95 border border-emerald-700/35 shadow-sm rounded-lg px-3 py-2 max-w-[330px]"
            >
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-[11px] font-mono-num font-bold text-emerald-800 truncate">
                  Auto-Add: {autoAddSummary.name}
                </span>
                <button
                  type="button"
                  onClick={onClearAutoAdd}
                  aria-label="Clear Auto-Add recipe"
                  className="w-5 h-5 rounded flex items-center justify-center text-[#52525B] hover:bg-[#EFECE4] hover:text-[#111111] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] font-mono-num">
                {autoAddSummary.fonts.map((f) => (
                  <span
                    key={f.fontId}
                    className={
                      f.deposited >= f.target ? 'text-emerald-700 font-semibold' : 'text-[#3F3F46]'
                    }
                  >
                    {f.deposited}/{f.target} {f.fontName}
                  </span>
                ))}
              </div>
            </div>
          )}

          <Minimap playerPosRef={playerPosRef} claimableNpcIds={claimableNpcIds} />
        </div>

        {/* Center Top Notification / Global Rare Roll Feed */}
        <div className="hidden md:flex flex-col items-center gap-1.5 max-w-md">
          {latestAnnouncement && (
            <div className="bg-[#111111] text-white px-3.5 py-1.5 rounded-md text-xs font-mono-num shadow-sm border border-white/15">
              <span>{latestAnnouncement.username} rolled </span>
              <strong className="text-amber-300">{latestAnnouncement.fontName}</strong>
              <span className="text-white/70"> ({formatRarity(latestAnnouncement.rarity)})</span>
            </div>
          )}
          {toastMessage && (
            <div
              role="status"
              className="bg-[#FFFFFF]/95 text-[#111111] border border-[#111111]/20 px-3.5 py-1.5 rounded-md text-xs font-medium shadow-sm"
            >
              {toastMessage}
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="h-10 px-3 bg-[#FFFFFF]/95 border border-[#111111]/18 rounded-md flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open Inventory and Font Index"
          >
            <Backpack className="w-4 h-4" />
            <span className="hidden sm:inline">Inventory</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenQuests();
            }}
            className="relative h-10 px-3 bg-[#FFFFFF]/95 border border-[#111111]/18 rounded-md flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open Quests and Daily Login"
          >
            <ScrollText className="w-4 h-4" />
            <span className="hidden sm:inline">Quests</span>
            {claimableQuestsCount > 0 && (
              <span className="font-mono-num text-[10px] font-bold bg-amber-600 text-white px-1.5 py-0.5 rounded">
                {claimableQuestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="h-10 px-3 bg-[#FFFFFF]/95 border border-[#111111]/18 rounded-md flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open Shop"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Shop</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenTutorial();
            }}
            className="h-10 px-3 bg-[#FFFFFF]/95 border border-[#111111]/18 rounded-md flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Open New Player Tutorial"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Guide</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="h-10 w-10 bg-[#FFFFFF]/95 border border-[#111111]/18 rounded-md flex items-center justify-center text-[#111111] hover:bg-[#EFECE4] transition-colors cursor-pointer shrink-0"
            aria-label="Open Auto-Roll Settings and Servers"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="h-10 w-10 bg-[#FFFFFF]/95 border border-[#111111]/18 rounded-md flex items-center justify-center text-[#111111] hover:bg-[#EFECE4] transition-colors cursor-pointer shrink-0"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* BOTTOM ROW: Left Equipped Readout | Center Roll Dock | Bottom-Right Active Buffs */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left Equipped Font Specimen & Nearby NPC Quick Button */}
        <div className="pointer-events-auto flex flex-col gap-2 max-w-[260px]">
          {nearNpc && (
            <button
              type="button"
              onClick={() => onInteractNpc(nearNpc)}
              className="px-3.5 py-2 bg-[#111111] text-white rounded-md text-xs font-semibold hover:bg-[#27272A] transition-colors text-left shadow-md cursor-pointer whitespace-nowrap"
            >
              [E] Talk to {nearNpc.name} · {nearNpc.role}
            </button>
          )}
          {!nearNpc && nearStation && (
            <button
              type="button"
              onClick={() => onInteractStation(nearStation)}
              className="px-3.5 py-2 bg-[#111111] text-white rounded-md text-xs font-semibold hover:bg-[#27272A] transition-colors text-left shadow-md cursor-pointer whitespace-nowrap"
            >
              [E] Open {nearStation.name}
            </button>
          )}
          {!nearNpc && !nearStation && nearEasterEgg && (
            <button
              type="button"
              onClick={() => onInteractEasterEgg(nearEasterEgg)}
              className="px-3.5 py-2 bg-[#111111] text-white rounded-md text-xs font-semibold hover:bg-[#27272A] transition-colors text-left shadow-md cursor-pointer whitespace-nowrap"
            >
              [E] {nearEasterEgg.glyph}
            </button>
          )}
          <div className="hidden sm:block bg-[#FFFFFF]/95 border border-[#111111]/16 rounded-lg px-3 py-2 shadow-sm">
            <div className="text-[10px] font-mono-num uppercase tracking-wider text-[#71717A]">
              Equipped Font
            </div>
            <div
              className="text-base font-bold truncate"
              style={{
                fontFamily: equippedFont.family,
                fontStyle: equippedFont.fontStyle ?? 'normal',
                color: equippedFont.rarity >= 1_000 ? equippedFont.accentColor : '#111111',
              }}
            >
              {equippedFont.isSymbolFont
                ? `${toWingdingsGlyphs(equippedFont.name)} (${equippedFont.name})`
                : equippedFont.name}
            </div>
            <div className="text-[11px] font-mono-num text-[#52525B]">
              {formatRarity(equippedFont.rarity)} · {equippedFont.tier}
            </div>
          </div>
        </div>

        {/* Bottom-Center Primary Roll Dock */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 bg-[#FFFFFF]/95 border border-[#111111]/18 shadow-md rounded-lg p-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAutoRoll();
              }}
              aria-pressed={autoRollActive}
              className={`h-11 px-3.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoRollActive
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>{autoRollActive ? 'Auto: ON' : 'Auto-Roll'}</span>
            </button>

            <button
              type="button"
              data-testid="roll-button"
              data-cooldown-ms={cooldownRemainingMs}
              onClick={(e) => {
                e.currentTarget.blur();
                onRoll();
              }}
              disabled={(isRolling || cooldownRemainingMs > 0) && !autoRollActive}
              className="relative overflow-hidden h-11 min-w-[144px] px-7 rounded-md bg-[#111111] text-white text-sm font-bold tracking-wide hover:bg-[#27272A] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {cooldownRemainingMs > 0 && !isRolling && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 bottom-0 h-1 bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(cooldownProgress * 100)}%` }}
                />
              )}
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="font-mono-num">
                {isRolling
                  ? 'Rolling...'
                  : cooldownRemainingMs > 0
                  ? `CD ${(cooldownRemainingMs / 1000).toFixed(2)}s`
                  : 'Roll Font'}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleQuickRoll();
              }}
              aria-pressed={quickRollEnabled}
              className={`h-11 px-3.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                quickRollOwned && quickRollEnabled
                  ? 'bg-amber-600 text-white'
                  : 'bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>
                {!quickRollOwned ? 'Quick ($0.99)' : quickRollEnabled ? 'Quick: ON' : 'Quick: OFF'}
              </span>
            </button>

            <button
              type="button"
              data-testid="auto-quick-display-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleAutoQuickDisplayMode();
              }}
              aria-label={`Rolled font display during Auto and Quick: ${autoQuickDisplayMode}`}
              className={`h-11 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoQuickDisplayMode === 'hidden'
                  ? 'bg-zinc-800 text-white hover:bg-zinc-900'
                  : autoQuickDisplayMode === 'minimized'
                  ? 'bg-sky-700 text-white hover:bg-sky-800'
                  : 'bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6]'
              }`}
            >
              {autoQuickDisplayMode === 'hidden' ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : autoQuickDisplayMode === 'minimized' ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {autoQuickDisplayMode === 'hidden'
                  ? 'Hide'
                  : autoQuickDisplayMode === 'minimized'
                  ? 'Mini'
                  : 'Full'}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom-Right Active Buffs Tracker */}
        <div
          data-testid="active-buffs-hud"
          className="pointer-events-auto bg-[#FFFFFF]/95 border border-[#111111]/16 shadow-sm rounded-lg px-3 py-2.5 min-w-[200px] max-w-[260px]"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono-num uppercase tracking-wider text-[#71717A]">
              Active Buffs
            </span>
            <span className="text-[10px] font-mono-num text-[#52525B]">
              {liveBuffs.length} active
            </span>
          </div>

          {liveBuffs.length === 0 ? (
            <div className="text-xs text-[#71717A]">None</div>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {liveBuffs.map((buff) => {
                const detailParts: string[] = [];
                if (buff.baseLuckBonus !== 0) {
                  detailParts.push(`${buff.baseLuckBonus > 0 ? '+' : ''}${buff.baseLuckBonus} Luck`);
                }
                if (buff.specialLuckBonus > 0) {
                  detailParts.push(`+${buff.specialLuckBonus.toLocaleString('en-US')} Sp.Luck`);
                }
                if (buff.rollSpeedBonus !== 0) {
                  const pct = Math.round(buff.rollSpeedBonus * 100);
                  detailParts.push(`${pct > 0 ? '+' : ''}${pct}% Spd`);
                }

                const remainingText =
                  buff.expiresAt !== undefined
                    ? formatRemainingTime(buff.expiresAt, nowMs)
                    : `${(buff.remainingRolls ?? 0).toLocaleString('en-US')} roll${buff.remainingRolls === 1 ? '' : 's'}`;

                return (
                  <div
                    key={buff.id}
                    className="flex items-center justify-between gap-2 text-xs border-t border-[#111111]/8 pt-1 first:border-t-0 first:pt-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
                        <rect x="7" y="2" width="6" height="3" fill="#27272A" rx="1" />
                        <circle cx="10" cy="12" r="6.5" fill={buff.color} stroke="#111111" strokeWidth="1.4" />
                      </svg>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111111] truncate leading-tight">
                          {buff.name}
                        </div>
                        <div className="text-[10px] font-mono-num text-[#52525B] truncate">
                          {detailParts.join(' · ')}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-[#111111] shrink-0">
                      {remainingText}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
