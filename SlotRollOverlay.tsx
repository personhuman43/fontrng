import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FONT_CATALOG, formatRarity, toWingdingsGlyphs } from '../game/fonts';
import type { AutoQuickRollDisplayMode, FontDef } from '../game/types';
import { ensureFontLoaded, ensureFontsBatchLoaded } from '../services/fontLoader';
import { gameAudio } from '../services/audio';

interface SlotRollOverlayProps {
  /** Unique monotonic ID for each roll so identical back-to-back fonts reset cleanly */
  rollId: number;
  /** Target rolled font once roll is triggered */
  rolledFont: FontDef | null;
  /** True while slot reel is spinning; false when waiting on Equip/Delete decision */
  isSpinning: boolean;
  /** Duration of spin animation in ms (controlled by roll speed) */
  spinDurationMs: number;
  /** Whether this roll was a 10th-roll 2x bonus roll */
  isBonusRoll: boolean;
  /** Final calculated luck used for this roll */
  finalLuckUsed: number;
  /** Whether auto-roll is currently active */
  autoRollActive: boolean;
  /** Whether inventory is currently full */
  inventoryFull: boolean;
  /** Display mode when Auto-Roll or Quick Roll is active */
  displayMode?: AutoQuickRollDisplayMode;
  /** Fired when spin animation finishes */
  onSpinComplete: (rollId: number) => void;
  /** Player chooses to equip the rolled font (saves to inventory + equips) */
  onEquip: (font: FontDef) => void;
  /** Player chooses to keep the rolled font in inventory without equipping */
  onKeep: (font: FontDef) => void;
  /** Player chooses to delete the rolled font */
  onDelete: (font: FontDef) => void;
}

/**
 * Gambling slot-machine vertical font rotation cutscene — purely the fonts rotating
 * in 3D vertical perspective with NO back wheel or machine box.
 */
export const SlotRollOverlay: React.FC<SlotRollOverlayProps> = ({
  rollId,
  rolledFont,
  isSpinning,
  spinDurationMs,
  isBonusRoll,
  finalLuckUsed,
  autoRollActive,
  inventoryFull,
  displayMode = 'full',
  onSpinComplete,
  onEquip,
  onKeep,
  onDelete,
}) => {
  const [reelIndex, setReelIndex] = useState(0);
  const completedRef = useRef(false);
  const onSpinCompleteRef = useRef(onSpinComplete);
  onSpinCompleteRef.current = onSpinComplete;

  // Build a crisp sequence of decoy fonts ending strictly on the target rolledFont
  const reelSequence = useMemo(() => {
    if (!rolledFont) return [];
    const list: FontDef[] = [];
    const count = Math.max(8, Math.min(18, Math.round(spinDurationMs / 85)));
    for (let i = 0; i < count; i++) {
      let rand = FONT_CATALOG[Math.floor(Math.random() * FONT_CATALOG.length)];
      if (rand.id === rolledFont.id && FONT_CATALOG.length > 1) {
        rand = FONT_CATALOG[(FONT_CATALOG.indexOf(rand) + 1) % FONT_CATALOG.length];
      }
      list.push(rand);
    }
    list.push(rolledFont);
    return list;
  }, [rollId, rolledFont, spinDurationMs]);

  useEffect(() => {
    if (!rolledFont) return;
    ensureFontLoaded(rolledFont);
    if (isSpinning && displayMode !== 'hidden') {
      ensureFontsBatchLoaded(reelSequence);
    }
  }, [rolledFont, isSpinning, displayMode, reelSequence]);

  useEffect(() => {
    if (!rolledFont) return;
    const totalSteps = Math.max(0, reelSequence.length - 1);

    if (!isSpinning) {
      completedRef.current = true;
      setReelIndex(totalSteps);
      return;
    }

    completedRef.current = false;
    setReelIndex(0);

    if (totalSteps <= 0 || spinDurationMs <= 0) {
      completedRef.current = true;
      setReelIndex(totalSteps);
      onSpinCompleteRef.current(rollId);
      return;
    }

    const start = performance.now();
    const totalDuration = Math.max(120, spinDurationMs);
    // Land onto the true rolledFont at 84% of duration, then hold cleanly for 16% so the player always sees it lock in
    const landFraction = 0.84;
    let lastStep = -1;
    let rafId = 0;

    const animate = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / totalDuration);

      let step: number;
      if (t >= landFraction) {
        step = totalSteps;
      } else {
        const spinT = t / landFraction;
        // Cubic ease-out like a physical slot drum slowing down
        const eased = 1 - Math.pow(1 - spinT, 3);
        step = Math.min(totalSteps - 1, Math.floor(eased * totalSteps));
      }

      if (step !== lastStep) {
        lastStep = step;
        setReelIndex(step);
        if (totalDuration >= 200) {
          if (step === totalSteps && rolledFont.rarity < 1_000) {
            gameAudio.playRollReveal(rolledFont.rarity);
          } else {
            gameAudio.playSlotTick(Math.min(1, t / landFraction));
          }
        }
      }

      if (t < 1) {
        rafId = requestAnimationFrame(animate);
      } else if (!completedRef.current) {
        completedRef.current = true;
        setReelIndex(totalSteps);
        onSpinCompleteRef.current(rollId);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [rollId, rolledFont, isSpinning, reelSequence, spinDurationMs]);

  if (!rolledFont) return null;

  // CRITICAL INVARIANT: Whenever the reel has settled (!isSpinning) or reached the final index,
  // unconditionally display rolledFont so the shown font is ALWAYS identical to what enters inventory.
  const isLanded = !isSpinning || reelIndex >= reelSequence.length - 1;
  const currentFont = isLanded
    ? rolledFont
    : (reelSequence[Math.min(reelIndex, reelSequence.length - 1)] ?? rolledFont);
  const prevFont = isSpinning && !isLanded ? reelSequence[Math.max(0, reelIndex - 1)] : undefined;
  const nextFont =
    isSpinning && !isLanded
      ? reelSequence[Math.min(reelSequence.length - 1, reelIndex + 1)]
      : undefined;

  const renderFontText = (f: FontDef) =>
    f.isSymbolFont ? `${toWingdingsGlyphs(f.name)} · ${f.name}` : f.name;

  // Hidden mode: completely hide rolled font display while Auto-Roll or spinning is active;
  // for manual Quick Roll awaiting an action, show only a tiny decision strip above the Roll Dock.
  if (displayMode === 'hidden') {
    if (isSpinning || autoRollActive) {
      return null;
    }
    return (
      <div
        data-testid="slot-roll-overlay"
        data-rolled-font-id={rolledFont.id}
        data-displayed-font-id={rolledFont.id}
        data-spinning="false"
        data-display-mode="hidden"
        className="fixed bottom-[78px] md:bottom-[84px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto px-3 max-w-lg w-max"
      >
        <div className="bg-[#FFFFFF]/95 border border-[#111111]/18 shadow-md rounded-lg px-3 py-1.5 flex items-center gap-2.5 text-xs">
          <span
            data-testid="rolled-font-name"
            className="font-semibold text-[#111111] truncate max-w-[160px]"
          >
            {rolledFont.name}
          </span>
          <span
            data-testid="rolled-font-rarity"
            className="font-mono-num text-[#52525B] shrink-0"
          >
            {formatRarity(rolledFont.rarity)}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEquip(rolledFont)}
              disabled={inventoryFull}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
            >
              Equip
            </button>
            <button
              type="button"
              onClick={() => onKeep(rolledFont)}
              disabled={inventoryFull}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-[#F4F1EA] text-[#111111] border border-[#111111]/20 hover:bg-[#E7E2D6] disabled:opacity-40 cursor-pointer"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={() => onDelete(rolledFont)}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Minimized mode: compact readout docked cleanly above the Roll Dock so the center arena stays clear
  if (displayMode === 'minimized') {
    return (
      <div
        data-testid="slot-roll-overlay"
        data-rolled-font-id={rolledFont.id}
        data-displayed-font-id={currentFont.id}
        data-spinning={isSpinning ? 'true' : 'false'}
        data-display-mode="minimized"
        className="fixed bottom-[78px] md:bottom-[84px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-xl flex justify-center"
      >
        <div className="pointer-events-auto bg-[#FFFFFF]/95 border border-[#111111]/18 shadow-md rounded-lg px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 max-w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            {isBonusRoll && (
              <span className="text-[10px] font-mono-num font-bold uppercase text-amber-700 bg-amber-50 border border-amber-500/40 px-1.5 py-0.5 rounded shrink-0">
                2x
              </span>
            )}
            <span
              data-testid="rolled-font-name"
              className="text-base md:text-lg font-bold truncate max-w-[220px]"
              style={{
                fontFamily: currentFont.family,
                fontStyle: currentFont.fontStyle ?? 'normal',
                letterSpacing: currentFont.letterSpacing ?? 'normal',
                color: currentFont.rarity >= 1_000 ? currentFont.accentColor : '#111111',
              }}
            >
              {renderFontText(currentFont)}
            </span>
            <span
              data-testid="rolled-font-rarity"
              className="text-xs font-mono-num font-semibold shrink-0"
              style={{
                color: currentFont.rarity >= 1_000 ? currentFont.accentColor : '#52525B',
              }}
            >
              {formatRarity(currentFont.rarity)} · {currentFont.tier}
            </span>
          </div>

          {!isSpinning && !autoRollActive ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onEquip(rolledFont)}
                disabled={inventoryFull}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
              >
                Equip
              </button>
              <button
                type="button"
                onClick={() => onKeep(rolledFont)}
                disabled={inventoryFull}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#F4F1EA] text-[#111111] border border-[#111111]/20 hover:bg-[#E7E2D6] disabled:opacity-40 cursor-pointer"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => onDelete(rolledFont)}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 cursor-pointer"
              >
                Delete
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-mono-num font-semibold shrink-0 text-[#71717A]">
              {isSpinning ? 'Rolling...' : 'Auto'}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="slot-roll-overlay"
      data-rolled-font-id={rolledFont.id}
      data-displayed-font-id={currentFont.id}
      data-spinning={isSpinning ? 'true' : 'false'}
      data-display-mode="full"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col items-center justify-center pb-28 px-4"
    >
      {/* Pure floating rotating typography reel — NO back wheel, NO heavy machine box */}
      <div
        className="flex flex-col items-center justify-center select-none px-12 py-6"
        style={{
          perspective: '900px',
          background:
            'radial-gradient(ellipse at center, rgba(251,249,244,0.92) 0%, rgba(251,249,244,0.68) 48%, rgba(251,249,244,0) 76%)',
        }}
      >
        {isBonusRoll && (
          <div className="mb-2 text-xs font-mono-num font-bold tracking-widest uppercase text-amber-700 bg-[#FBF9F4]/95 px-3 py-1 border border-amber-500/40">
            10th Roll Bonus · 2x Base Luck
          </div>
        )}

        {/* Upper receding font in cylinder rotation */}
        {isSpinning && !isLanded && prevFont && prevFont !== currentFont && (
          <div
            className="text-2xl md:text-3xl opacity-30 transition-transform duration-75"
            style={{
              fontFamily: prevFont.family,
              fontStyle: prevFont.fontStyle ?? 'normal',
              color: prevFont.accentColor,
              transform: 'rotateX(52deg) translateY(8px) scale(0.84)',
              textShadow: '0 2px 12px rgba(251,249,244,0.95)',
            }}
          >
            {renderFontText(prevFont)}
          </div>
        )}

        {/* Center active rotating font */}
        <div
          data-testid="rolled-font-name"
          className="text-4xl md:text-6xl font-bold text-center px-6 py-2 transition-transform duration-100"
          style={{
            fontFamily: currentFont.family,
            fontStyle: currentFont.fontStyle ?? 'normal',
            letterSpacing: currentFont.letterSpacing ?? 'normal',
            color: currentFont.rarity >= 1_000 ? currentFont.accentColor : '#111111',
            textShadow:
              '0 0 18px rgba(251, 249, 244, 0.98), 0 0 6px rgba(251, 249, 244, 1), 0 4px 20px rgba(17,17,17,0.16)',
            transform: isLanded ? 'scale(1.08)' : 'scale(1.03)',
          }}
        >
          {renderFontText(currentFont)}
        </div>

        {/* Lower incoming font in cylinder rotation */}
        {isSpinning && !isLanded && nextFont && nextFont !== currentFont && (
          <div
            className="text-2xl md:text-3xl opacity-30 transition-transform duration-75"
            style={{
              fontFamily: nextFont.family,
              fontStyle: nextFont.fontStyle ?? 'normal',
              color: nextFont.accentColor,
              transform: 'rotateX(-52deg) translateY(-8px) scale(0.84)',
              textShadow: '0 2px 12px rgba(251,249,244,0.95)',
            }}
          >
            {renderFontText(nextFont)}
          </div>
        )}

        {/* Rarity readout */}
        <div
          data-testid="rolled-font-rarity"
          className="mt-1 text-sm md:text-base font-mono-num font-semibold"
          style={{
            color: currentFont.rarity >= 1_000 ? currentFont.accentColor : '#3F3F46',
            textShadow: '0 0 10px rgba(251,249,244,0.98), 0 0 4px rgba(251,249,244,1)',
          }}
        >
          {formatRarity(currentFont.rarity)} · {currentFont.tier}
        </div>

        {/* Post-spin decision bar (Equip / Keep / Delete) when manual rolling */}
        {!isSpinning && !autoRollActive && (
          <div className="mt-5 pointer-events-auto flex flex-col items-center gap-2 bg-[#FFFFFF] border border-[#111111]/18 shadow-lg px-5 py-3.5 rounded-lg">
            {inventoryFull && (
              <div className="text-xs text-rose-700 font-mono-num">Storage Full</div>
            )}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onEquip(rolledFont)}
                disabled={inventoryFull}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Equip
              </button>
              <button
                type="button"
                onClick={() => onKeep(rolledFont)}
                disabled={inventoryFull}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-[#F4F1EA] text-[#111111] border border-[#111111]/20 hover:bg-[#E7E2D6] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => onDelete(rolledFont)}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
