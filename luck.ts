import type { ActiveBuff, FontDef, PotionId } from './types.ts';
import { FONT_CATALOG } from './fonts.ts';
import { GEAR_BY_ID, POTION_DEFS } from './potionsAndGears.ts';

export interface LuckCalculationInput {
  /** Base luck starting at 1.0 plus gear base luck and active base-luck potions */
  baseLuck: number;
  /** Roll index (1-based). Every 10th roll triggers 2x Bonus Roll Multiplier */
  rollNumber: number;
  /** Sum of active 1-roll special luck potions (Popping, Le Luck, Divine, Deity) */
  specialLuck: number;
  /** Whether the player owns VIP (grants 1.2x final luck) */
  vipOwned: boolean;
}

export interface LuckCalculationResult {
  baseLuck: number;
  bonusRollMultiplier: number;
  isBonusRoll: boolean;
  specialLuck: number;
  vipMultiplier: number;
  finalLuck: number;
}

/**
 * Reusable core luck calculation utility.
 * Exact formula: (((Base Luck) * Bonus roll multiplier) + Special Luck) * VIP multiplier
 * - Bonus roll multiplier is 2 on every 10th roll (rollNumber > 0 && rollNumber % 10 === 0), else 1.
 * - VIP multiplier is 1.2 when VIP is owned, else 1.0.
 */
export function calculateRollLuck(input: LuckCalculationInput): LuckCalculationResult {
  const safeBaseLuck = Math.max(0.1, input.baseLuck);
  const isBonusRoll = input.rollNumber > 0 && input.rollNumber % 10 === 0;
  const bonusRollMultiplier = isBonusRoll ? 2 : 1;
  const specialLuck = Math.max(0, input.specialLuck);
  const vipMultiplier = input.vipOwned ? 1.2 : 1.0;

  const finalLuck = ((safeBaseLuck * bonusRollMultiplier) + specialLuck) * vipMultiplier;

  return {
    baseLuck: safeBaseLuck,
    bonusRollMultiplier,
    isBonusRoll,
    specialLuck,
    vipMultiplier,
    finalLuck,
  };
}

export interface PlayerBuffContext {
  activeBuffs: ActiveBuff[];
  leftArmGearId?: string;
  rightArmGearId?: string;
  vipOwned: boolean;
  nowMs?: number;
}

/**
 * Removes expired timed buffs and depleted roll-count buffs.
 */
export function pruneExpiredBuffs(activeBuffs: ActiveBuff[], nowMs: number = Date.now()): ActiveBuff[] {
  return activeBuffs.filter((buff) => {
    if (buff.expiresAt !== undefined && buff.expiresAt <= nowMs) {
      return false;
    }
    if (buff.remainingRolls !== undefined && buff.remainingRolls <= 0) {
      return false;
    }
    return true;
  });
}

/**
 * Aggregates player base luck, special luck, and roll speed multiplier from gears and active buffs.
 */
export function computePlayerStats(ctx: PlayerBuffContext, nextRollNumber: number) {
  const nowMs = ctx.nowMs ?? Date.now();
  const liveBuffs = pruneExpiredBuffs(ctx.activeBuffs, nowMs);

  let gearBaseLuck = 0;
  let gearRollSpeed = 0;
  if (ctx.leftArmGearId && GEAR_BY_ID[ctx.leftArmGearId]) {
    gearBaseLuck += GEAR_BY_ID[ctx.leftArmGearId].baseLuckBonus;
    gearRollSpeed += GEAR_BY_ID[ctx.leftArmGearId].rollSpeedBonus;
  }
  if (ctx.rightArmGearId && GEAR_BY_ID[ctx.rightArmGearId]) {
    gearBaseLuck += GEAR_BY_ID[ctx.rightArmGearId].baseLuckBonus;
    gearRollSpeed += GEAR_BY_ID[ctx.rightArmGearId].rollSpeedBonus;
  }

  let buffBaseLuck = 0;
  let specialLuck = 0;
  let buffRollSpeed = 0;

  for (const buff of liveBuffs) {
    buffBaseLuck += buff.baseLuckBonus;
    specialLuck += buff.specialLuckBonus;
    buffRollSpeed += buff.rollSpeedBonus;
  }

  const totalBaseLuck = Math.max(0.1, 1.0 + gearBaseLuck + buffBaseLuck);
  const luck = calculateRollLuck({
    baseLuck: totalBaseLuck,
    rollNumber: nextRollNumber,
    specialLuck,
    vipOwned: ctx.vipOwned,
  });

  // Base roll speed is 1.0 (100%); clamp minimum at 0.15 so Hades (-10%) never halts rolling
  const rollSpeedMultiplier = Math.max(0.15, 1.0 + gearRollSpeed + buffRollSpeed);

  return {
    liveBuffs,
    gearBaseLuck,
    buffBaseLuck,
    gearRollSpeed,
    buffRollSpeed,
    rollSpeedMultiplier,
    luck,
  };
}

export interface ApplyPotionResult {
  ok: boolean;
  error?: string;
  activeBuffs: ActiveBuff[];
}

/**
 * Applies a potion to active buffs.
 * Enforces mutual exclusion:
 * - Different Fortune potions (I, II, III) CANNOT be used together.
 * - Different Haste potions (I, II, III) CANNOT be used together.
 * - Same timed potion refreshes its duration.
 * - Special luck 1-roll potions stack additively or stay queued for the next roll.
 */
export function applyPotionBuff(
  currentBuffs: ActiveBuff[],
  potionId: PotionId,
  nowMs: number = Date.now()
): ApplyPotionResult {
  const def = POTION_DEFS[potionId];
  if (!def) {
    return { ok: false, error: 'Unknown potion.', activeBuffs: currentBuffs };
  }

  const liveBuffs = pruneExpiredBuffs(currentBuffs, nowMs);

  // Enforce strict mutual exclusion for Fortune and Haste families
  if (def.exclusiveGroup === 'fortune' || def.exclusiveGroup === 'haste') {
    const conflicting = liveBuffs.find(
      (b) => b.exclusiveGroup === def.exclusiveGroup && b.potionId !== potionId
    );
    if (conflicting) {
      const familyLabel = def.exclusiveGroup === 'fortune' ? 'Fortune' : 'Haste';
      return {
        ok: false,
        error: `Cannot use ${def.name} while ${conflicting.name} is active (${familyLabel} potions cannot be used together).`,
        activeBuffs: liveBuffs,
      };
    }
  }

  // If the exact same potion is already active:
  const existingIdx = liveBuffs.findIndex((b) => b.potionId === potionId);
  const nextBuffs = [...liveBuffs];

  if (existingIdx >= 0) {
    const existing = nextBuffs[existingIdx];
    if (def.durationSec) {
      // Refresh or extend same potion duration cleanly
      nextBuffs[existingIdx] = {
        ...existing,
        expiresAt: Math.max(existing.expiresAt ?? nowMs, nowMs) + def.durationSec * 1000,
      };
      return { ok: true, activeBuffs: nextBuffs };
    }
    if (def.rollCount) {
      if (def.specialLuckBonus > 0) {
        return {
          ok: false,
          error: `${def.name} is already primed for your next roll.`,
          activeBuffs: liveBuffs,
        };
      }
      // Warp potion adds +2000 rolls
      nextBuffs[existingIdx] = {
        ...existing,
        remainingRolls: (existing.remainingRolls ?? 0) + def.rollCount,
      };
      return { ok: true, activeBuffs: nextBuffs };
    }
  }

  const newBuff: ActiveBuff = {
    id: `${potionId}_${nowMs}`,
    potionId,
    name: def.name,
    color: def.color,
    baseLuckBonus: def.baseLuckBonus,
    specialLuckBonus: def.specialLuckBonus,
    rollSpeedBonus: def.rollSpeedBonus,
    exclusiveGroup: def.exclusiveGroup,
    ...(def.durationSec ? { expiresAt: nowMs + def.durationSec * 1000 } : {}),
    ...(def.rollCount ? { remainingRolls: def.rollCount } : {}),
  };

  nextBuffs.push(newBuff);
  return { ok: true, activeBuffs: nextBuffs };
}

/**
 * Consumes 1-roll special luck potions and decrements roll-count buffs (like Warp Potion)
 * whenever a roll completes.
 */
export function consumeRollBuffs(activeBuffs: ActiveBuff[], nowMs: number = Date.now()): ActiveBuff[] {
  const live = pruneExpiredBuffs(activeBuffs, nowMs);
  const updated: ActiveBuff[] = [];
  for (const buff of live) {
    if (buff.remainingRolls !== undefined) {
      const remaining = buff.remainingRolls - 1;
      if (remaining > 0) {
        updated.push({ ...buff, remainingRolls: remaining });
      }
    } else {
      updated.push(buff);
    }
  }
  return updated;
}

/**
 * Performs a weighted RNG roll across all 260+ fonts using the computed finalLuck.
 * Uses classic Sol's-RNG-style top-down geometric probability scaling:
 * Each font has effective odds `1 / max(1, font.rarity / finalLuck)`.
 * Checking from rarest to most common (or normalized weights) guarantees that:
 * - At finalLuck = 1, a 1-in-N font rolls with ~1/N chance.
 * - With +400,000 Special Luck (Deity), rare/epic/legendary/mythic odds jump dramatically while 1-in-2.5B Wingdings remains extraordinarily rare (~1 in 5,200 even with Deity+VIP!).
 */
export function rollFontWithLuck(
  finalLuck: number,
  rng: () => number = Math.random,
  catalog: FontDef[] = FONT_CATALOG
): FontDef {
  const safeLuck = Math.max(0.1, finalLuck);
  // Exclude Daily-Shop-exclusive and Questline-exclusive fonts from standard RNG rolls, sorted rarest-first
  const rollable = catalog.filter((f) => !f.shopExclusive && !f.questExclusive);
  const sortedDesc = [...(rollable.length > 0 ? rollable : catalog)].sort(
    (a, b) => b.rarity - a.rarity
  );

  for (const font of sortedDesc) {
    const chance = Math.min(0.85, safeLuck / font.rarity);
    if (rng() < chance) {
      return font;
    }
  }

  // Fallback to common pool
  return sortedDesc[sortedDesc.length - 1];
}

export const STANDARD_SPIN_DURATION_MS = 1600;
export const BASE_ROLL_COOLDOWN_MS = 1200;
export const MIN_ROLL_COOLDOWN_MS = 40;

/**
 * Slot-spin animation duration in ms.
 * Rolling animation speed itself is constant (1600ms) unless Quick Roll skips it (0ms);
 * Roll Speed affects the Roll Cooldown between rolls via getRollCooldownMs().
 */
export function getRollDurationMs(_rollSpeedMultiplier: number, quickRollEnabled: boolean): number {
  return quickRollEnabled ? 0 : STANDARD_SPIN_DURATION_MS;
}

/**
 * Calculates roll cooldown duration in ms based on rollSpeedMultiplier.
 * Base cooldown is 1200ms (1.20s) at 100% Roll Speed; Warp (+10,000%) drops it to 40ms.
 */
export function getRollCooldownMs(rollSpeedMultiplier: number): number {
  return Math.max(
    MIN_ROLL_COOLDOWN_MS,
    Math.round(BASE_ROLL_COOLDOWN_MS / Math.max(0.15, rollSpeedMultiplier))
  );
}
