import type {
  AutoRollSettings,
  CraftingRecipe,
  FontDef,
  MapBox,
  NpcDef,
  NpcQuestLineId,
  OwnedFont,
  PlayerSaveState,
  PotionId,
  QuestDef,
  QuestState,
} from './types.ts';
import { DEFAULT_FONT_ID, getFontById } from './fonts.ts';
import { DAILY_QUESTS, GEAR_BY_ID, POTION_DEFS, WEEKLY_QUESTS } from './potionsAndGears.ts';
import { createInitialActivityState, MAP_STATIONS } from './activities.ts';
import {
  bumpNpcQuestStats,
  claimNpcQuestStep,
  createInitialNpcQuestState,
  recordPotionsGained,
} from './npcQuestlines.ts';

// ===== 2D TOP-DOWN BLANK SQUARE MAP (5x expanded: 8000x8000) =====
export const MAP_SIZE = 8000;
export const PLAYER_RADIUS = 11;
export const PLAYER_SPEED = 360; // px/sec
export const SPAWN_POINT = { x: 4000, y: 4000 };

/**
 * Scattered typographic boxes across the 8000x8000 arena.
 * Generously spaced so spawn (4000, 4000), NPCs, and stations sit in wide-open clearings.
 */
export const MAP_BOXES: MapBox[] = [
  { id: 'box_nw_1', x: 920, y: 880, w: 220, h: 160, label: 'A' },
  { id: 'box_nw_2', x: 1320, y: 1240, w: 140, h: 140 },
  { id: 'box_nw_3', x: 2450, y: 1350, w: 190, h: 140, label: 'Æ' },
  { id: 'box_n_1', x: 3560, y: 2150, w: 180, h: 140, label: 'Ω' },
  { id: 'box_n_2', x: 4320, y: 2220, w: 150, h: 120 },
  { id: 'box_ne_1', x: 5450, y: 1220, w: 210, h: 160, label: 'g' },
  { id: 'box_ne_2', x: 6950, y: 1360, w: 170, h: 150, label: 'ß' },
  { id: 'box_ne_3', x: 5900, y: 3100, w: 150, h: 120 },
  { id: 'box_w_1', x: 1120, y: 3550, w: 190, h: 150, label: '#' },
  { id: 'box_w_2', x: 2550, y: 3780, w: 180, h: 180, label: '¶' },
  { id: 'box_c_nw', x: 3320, y: 3480, w: 130, h: 120 },
  { id: 'box_c_ne', x: 4580, y: 3520, w: 130, h: 120 },
  { id: 'box_e_1', x: 5380, y: 3820, w: 180, h: 160, label: '&' },
  { id: 'box_e_2', x: 7050, y: 3920, w: 190, h: 160, label: '✦' },
  { id: 'box_sw_1', x: 1180, y: 5650, w: 220, h: 160, label: 'Q' },
  { id: 'box_sw_2', x: 2780, y: 5850, w: 160, h: 150 },
  { id: 'box_sw_3', x: 1420, y: 6980, w: 180, h: 150, label: '⌘' },
  { id: 'box_s_1', x: 3420, y: 6250, w: 190, h: 150, label: '§' },
  { id: 'box_s_2', x: 4520, y: 6340, w: 160, h: 140 },
  { id: 'box_se_1', x: 5520, y: 5350, w: 190, h: 160, label: '★' },
  { id: 'box_se_2', x: 6980, y: 5520, w: 160, h: 140 },
  { id: 'box_se_3', x: 5600, y: 7120, w: 210, h: 150, label: '❖' },
];

export const MAP_NPCS: NpcDef[] = [
  {
    id: 'bob',
    name: 'Bob',
    role: 'Budget Potions',
    blurb: '',
    x: 3150,
    y: 2950,
    color: '#0284C7',
    radius: 20,
  },
  {
    id: 'jared',
    name: 'Jared',
    role: 'Chill Alchemist',
    blurb: '',
    x: 4850,
    y: 2950,
    color: '#7C3AED',
    radius: 20,
  },
  {
    id: 'muhammad',
    name: 'Muhammad',
    role: 'Arm Gear Forge',
    blurb: '',
    x: 4000,
    y: 5150,
    color: '#B45309',
    radius: 20,
  },
  {
    id: 'horacio',
    name: 'Horacio',
    role: 'Roll Trials',
    blurb: '',
    x: 1650,
    y: 2100,
    color: '#4F46E5',
    radius: 20,
  },
  {
    id: 'michael',
    name: 'Michael',
    role: 'Potion Collector',
    blurb: '',
    x: 6350,
    y: 2200,
    color: '#059669',
    radius: 20,
  },
  {
    id: 'vincent',
    name: 'Vincent',
    role: 'Grand Trialmaster',
    blurb: '',
    x: 6250,
    y: 6150,
    color: '#E11D48',
    radius: 20,
  },
];

/**
 * Resolves player circle position against arena walls and scattered boxes.
 */
export function resolveMapCollision(
  x: number,
  y: number,
  radius: number = PLAYER_RADIUS,
  boxes: MapBox[] = MAP_BOXES
): { x: number; y: number } {
  const margin = radius + 6;
  let nx = Math.max(margin, Math.min(MAP_SIZE - margin, x));
  let ny = Math.max(margin, Math.min(MAP_SIZE - margin, y));

  for (const box of boxes) {
    const closestX = Math.max(box.x, Math.min(nx, box.x + box.w));
    const closestY = Math.max(box.y, Math.min(ny, box.y + box.h));
    const dx = nx - closestX;
    const dy = ny - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      if (distSq === 0) {
        // Center is inside box; push out along shortest axis
        const penLeft = Math.abs(nx - box.x);
        const penRight = Math.abs(box.x + box.w - nx);
        const penTop = Math.abs(ny - box.y);
        const penBottom = Math.abs(box.y + box.h - ny);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) nx = box.x - radius;
        else if (minPen === penRight) nx = box.x + box.w + radius;
        else if (minPen === penTop) ny = box.y - radius;
        else ny = box.y + box.h + radius;
      } else {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        nx += (dx / dist) * overlap;
        ny += (dy / dist) * overlap;
      }
    }
  }

  nx = Math.max(margin, Math.min(MAP_SIZE - margin, nx));
  ny = Math.max(margin, Math.min(MAP_SIZE - margin, ny));

  return { x: nx, y: ny };
}

export function isPointClearOfBoxes(
  x: number,
  y: number,
  padding: number = 28,
  boxes: MapBox[] = MAP_BOXES
): boolean {
  if (x < padding || x > MAP_SIZE - padding || y < padding || y > MAP_SIZE - padding) {
    return false;
  }
  for (const box of boxes) {
    if (
      x >= box.x - padding &&
      x <= box.x + box.w + padding &&
      y >= box.y - padding &&
      y <= box.y + box.h + padding
    ) {
      return false;
    }
  }
  for (const npc of MAP_NPCS) {
    const dx = x - npc.x;
    const dy = y - npc.y;
    if (dx * dx + dy * dy < (npc.radius + padding + 24) ** 2) {
      return false;
    }
  }
  for (const st of MAP_STATIONS) {
    const dx = x - st.x;
    const dy = y - st.y;
    if (dx * dx + dy * dy < (st.radius + padding + 24) ** 2) {
      return false;
    }
  }
  return true;
}

// ===== STORAGE UPGRADE MATH =====
export const INITIAL_STORAGE_CAPACITY = 20;
export const STORAGE_UPGRADE_STEP = 5;
export const MAX_STORAGE_CAPACITY = 500;

export function getNextStorageUpgradeCost(currentCapacity: number): number {
  const upgradesDone = Math.max(0, Math.floor((currentCapacity - INITIAL_STORAGE_CAPACITY) / STORAGE_UPGRADE_STEP));
  return Math.round(120 * Math.pow(1.42, upgradesDone));
}

// ===== AUTO-ROLL KEEP / DELETE & CUTSCENE SETTINGS =====
export const MIN_CUTSCENE_RARITY = 1_000;
export const DISABLE_ALL_CUTSCENES_RARITY = 3_000_000_000;

export function createDefaultAutoRollSettings(): AutoRollSettings {
  return {
    autoDeleteBelowRarity: 1_000, // Deletes fonts more common than 1 in 1,000 by default
    fontOverrides: {},
    autoEquipRarer: false,
    cutsceneMinRarity: MIN_CUTSCENE_RARITY,
    rollDisplayDuringAutoQuick: 'full',
  };
}

/**
 * Determines whether a rolled font should be kept or deleted when Auto-Roll is active.
 */
export function shouldAutoKeepFont(font: FontDef, settings: AutoRollSettings): boolean {
  const override = settings.fontOverrides[font.id];
  if (override === 'keep') return true;
  if (override === 'delete') return false;
  return font.rarity >= settings.autoDeleteBelowRarity;
}

/**
 * Determines whether a rolled font meets the configured cutscene minimum rarity threshold.
 */
export function shouldPlayCutsceneForFont(font: FontDef, settings: AutoRollSettings): boolean {
  const threshold = Math.max(MIN_CUTSCENE_RARITY, settings.cutsceneMinRarity ?? MIN_CUTSCENE_RARITY);
  return font.rarity >= threshold;
}

// ===== CRAFTING VALIDATION & EXECUTION =====
export interface CraftCheckResult {
  canCraft: boolean;
  missingReasons: string[];
  matchedFontInstanceIds: string[];
  usedDepositedCounts: Record<string, number>;
}

export function getCraftingRecipeById(recipeId: string): {
  name: string;
  recipe: CraftingRecipe;
  kind: 'potion' | 'gear';
} | null {
  const potion = POTION_DEFS[recipeId as PotionId];
  if (potion?.recipe) {
    return { name: potion.name, recipe: potion.recipe, kind: 'potion' };
  }
  const gear = GEAR_BY_ID[recipeId];
  if (gear?.recipe) {
    return { name: gear.name, recipe: gear.recipe, kind: 'gear' };
  }
  return null;
}

/**
 * Checks whether a player has the required coins, potions, deposited recipe fonts, and inventory fonts.
 */
export function checkCraftingRecipe(
  state: Pick<PlayerSaveState, 'coins' | 'potions' | 'inventory' | 'equippedFontId'> & {
    recipeProgress?: Record<string, Record<string, number>>;
  },
  recipe: CraftingRecipe,
  recipeId?: string
): CraftCheckResult {
  const missingReasons: string[] = [];

  if (state.coins < recipe.coins) {
    missingReasons.push(`Need ${(recipe.coins - state.coins).toLocaleString()} more coins`);
  }

  for (const [potionId, neededQty] of Object.entries(recipe.potions)) {
    const qty = neededQty ?? 0;
    const owned = state.potions[potionId as PotionId] ?? 0;
    if (owned < qty) {
      const pName = POTION_DEFS[potionId as PotionId]?.name ?? potionId;
      missingReasons.push(`Need ${qty - owned} more ${pName}`);
    }
  }

  const matchedFontInstanceIds: string[] = [];
  const usedDepositedCounts: Record<string, number> = {};
  if (recipe.requiredFonts && recipe.requiredFonts.length > 0) {
    const usedIds = new Set<string>();
    const progressMap = (recipeId ? state.recipeProgress?.[recipeId] : undefined) ?? {};

    for (const req of recipe.requiredFonts) {
      const deposited = Math.min(req.count, Math.max(0, progressMap[req.fontId] ?? 0));
      if (deposited > 0) {
        usedDepositedCounts[req.fontId] = deposited;
      }

      let foundInBag = 0;
      const neededFromBag = Math.max(0, req.count - deposited);
      if (neededFromBag > 0) {
        for (const item of state.inventory) {
          if (item.locked || usedIds.has(item.instanceId)) continue;
          if (item.fontId === req.fontId) {
            usedIds.add(item.instanceId);
            matchedFontInstanceIds.push(item.instanceId);
            foundInBag++;
            if (foundInBag >= neededFromBag) break;
          }
        }
      }

      const total = deposited + foundInBag;
      if (total < req.count) {
        const fName = getFontById(req.fontId).name;
        missingReasons.push(`Need ${req.count - total} more ${fName}`);
      }
    }
  }

  return {
    canCraft: missingReasons.length === 0,
    missingReasons,
    matchedFontInstanceIds,
    usedDepositedCounts,
  };
}

/**
 * Executes a validated crafting recipe and returns the updated coins, potions, inventory, and recipeProgress.
 */
export function consumeCraftingIngredients(
  state: PlayerSaveState,
  recipe: CraftingRecipe,
  recipeId?: string
): { ok: boolean; error?: string; nextState: PlayerSaveState } {
  const check = checkCraftingRecipe(state, recipe, recipeId);
  if (!check.canCraft) {
    return { ok: false, error: check.missingReasons[0] ?? 'Missing ingredients.', nextState: state };
  }

  const nextPotions: Partial<Record<PotionId, number>> = { ...state.potions };
  for (const [potionId, neededQty] of Object.entries(recipe.potions)) {
    const key = potionId as PotionId;
    nextPotions[key] = Math.max(0, (nextPotions[key] ?? 0) - (neededQty ?? 0));
  }

  const removeSet = new Set(check.matchedFontInstanceIds);
  const nextInventory = state.inventory.filter((item) => !removeSet.has(item.instanceId));

  let nextRecipeProgress = state.recipeProgress ?? {};
  if (recipeId && Object.keys(check.usedDepositedCounts).length > 0) {
    nextRecipeProgress = { ...nextRecipeProgress };
    const updatedRecipeFonts = { ...(nextRecipeProgress[recipeId] ?? {}) };
    for (const [fontId, usedQty] of Object.entries(check.usedDepositedCounts)) {
      const rem = Math.max(0, (updatedRecipeFonts[fontId] ?? 0) - usedQty);
      if (rem === 0) {
        delete updatedRecipeFonts[fontId];
      } else {
        updatedRecipeFonts[fontId] = rem;
      }
    }
    if (Object.keys(updatedRecipeFonts).length === 0) {
      delete nextRecipeProgress[recipeId];
    } else {
      nextRecipeProgress[recipeId] = updatedRecipeFonts;
    }
  }

  // If equipped font was consumed and no copy remains, fallback to System Sans or first font
  let nextEquipped = state.equippedFontId;
  if (!nextInventory.some((i) => i.fontId === nextEquipped) && nextEquipped !== DEFAULT_FONT_ID) {
    nextEquipped = nextInventory[0]?.fontId ?? DEFAULT_FONT_ID;
  }

  return {
    ok: true,
    nextState: {
      ...state,
      coins: state.coins - recipe.coins,
      potions: nextPotions,
      inventory: nextInventory,
      equippedFontId: nextEquipped,
      recipeProgress: nextRecipeProgress,
    },
  };
}

/**
 * Deposits matching unlocked fonts from the player's inventory into a recipe's progress.
 */
export function depositInventoryFontsToRecipe(
  state: PlayerSaveState,
  recipeId: string
): { addedCount: number; nextState: PlayerSaveState } {
  const entry = getCraftingRecipeById(recipeId);
  if (!entry || !entry.recipe.requiredFonts || entry.recipe.requiredFonts.length === 0) {
    return { addedCount: 0, nextState: state };
  }
  if (entry.kind === 'gear' && state.ownedGearIds.includes(recipeId)) {
    return { addedCount: 0, nextState: state };
  }

  const currentProgress = { ...((state.recipeProgress ?? {})[recipeId] ?? {}) };
  const removeIds = new Set<string>();
  let addedCount = 0;

  for (const req of entry.recipe.requiredFonts) {
    const deposited = currentProgress[req.fontId] ?? 0;
    let remainingNeeded = Math.max(0, req.count - deposited);
    if (remainingNeeded <= 0) continue;

    for (const item of state.inventory) {
      if (item.locked || removeIds.has(item.instanceId)) continue;
      if (item.fontId === req.fontId) {
        removeIds.add(item.instanceId);
        currentProgress[req.fontId] = (currentProgress[req.fontId] ?? 0) + 1;
        addedCount++;
        remainingNeeded--;
        if (remainingNeeded <= 0) break;
      }
    }
  }

  if (addedCount === 0) {
    return { addedCount: 0, nextState: state };
  }

  const nextInventory = state.inventory.filter((i) => !removeIds.has(i.instanceId));
  let nextEquipped = state.equippedFontId;
  if (!nextInventory.some((i) => i.fontId === nextEquipped) && nextEquipped !== DEFAULT_FONT_ID) {
    nextEquipped = nextInventory[0]?.fontId ?? DEFAULT_FONT_ID;
  }

  return {
    addedCount,
    nextState: {
      ...state,
      inventory: nextInventory,
      equippedFontId: nextEquipped,
      recipeProgress: {
        ...(state.recipeProgress ?? {}),
        [recipeId]: currentProgress,
      },
    },
  };
}

/**
 * During Auto-Roll, checks if the active Auto-Add recipe needs the rolled font.
 * If so, deposits it directly into recipeProgress instead of keeping/equipping/deleting.
 */
export function tryAutoAddRolledFont(
  state: PlayerSaveState,
  rolledFont: FontDef
): {
  added: boolean;
  recipeId?: string;
  recipeName?: string;
  newCount?: number;
  targetCount?: number;
  nextState: PlayerSaveState;
} {
  const recipeId = state.autoAddRecipeId;
  if (!recipeId) return { added: false, nextState: state };

  const entry = getCraftingRecipeById(recipeId);
  if (!entry || !entry.recipe.requiredFonts) {
    return { added: false, nextState: state };
  }
  if (entry.kind === 'gear' && state.ownedGearIds.includes(recipeId)) {
    return { added: false, nextState: { ...state, autoAddRecipeId: null } };
  }

  const req = entry.recipe.requiredFonts.find((r) => r.fontId === rolledFont.id);
  if (!req) return { added: false, nextState: state };

  const prevRecipeMap = (state.recipeProgress ?? {})[recipeId] ?? {};
  const currentCount = prevRecipeMap[rolledFont.id] ?? 0;
  if (currentCount >= req.count) {
    return { added: false, nextState: state };
  }

  const nextCount = currentCount + 1;
  return {
    added: true,
    recipeId,
    recipeName: entry.name,
    newCount: nextCount,
    targetCount: req.count,
    nextState: {
      ...state,
      recipeProgress: {
        ...(state.recipeProgress ?? {}),
        [recipeId]: {
          ...prevRecipeMap,
          [rolledFont.id]: nextCount,
        },
      },
    },
  };
}

export function craftPotion(
  state: PlayerSaveState,
  potionId: PotionId
): { ok: boolean; error?: string; nextState: PlayerSaveState } {
  const def = POTION_DEFS[potionId];
  if (!def || !def.recipe) {
    return { ok: false, error: 'This potion cannot be crafted.', nextState: state };
  }
  const res = consumeCraftingIngredients(state, def.recipe, potionId);
  if (!res.ok) return res;

  const nextPotions = { ...res.nextState.potions };
  nextPotions[potionId] = (nextPotions[potionId] ?? 0) + 1;

  let nextState = incrementQuestMetric({ ...res.nextState, potions: nextPotions }, 'potionsCrafted', 1);
  nextState = bumpNpcQuestStats(nextState, {
    potionsCrafted: 1,
    deityPotionsCrafted: potionId === 'deity_potion' ? 1 : 0,
  });
  nextState = recordPotionsGained(nextState, { [potionId]: 1 });

  return {
    ok: true,
    nextState,
  };
}

export function craftGear(
  state: PlayerSaveState,
  gearId: string
): { ok: boolean; error?: string; nextState: PlayerSaveState } {
  const gear = GEAR_BY_ID[gearId];
  if (!gear) return { ok: false, error: 'Unknown arm gear.', nextState: state };
  if (state.ownedGearIds.includes(gearId)) {
    return { ok: false, error: 'You already own this arm gear.', nextState: state };
  }
  const res = consumeCraftingIngredients(state, gear.recipe, gearId);
  if (!res.ok) return res;

  const nextOwned = [...res.nextState.ownedGearIds, gearId];
  const left = res.nextState.leftArmGearId || gearId;
  const right = left === gearId ? res.nextState.rightArmGearId : res.nextState.rightArmGearId || gearId;

  return {
    ok: true,
    nextState: incrementQuestMetric(
      {
        ...res.nextState,
        ownedGearIds: nextOwned,
        leftArmGearId: left,
        rightArmGearId: right,
        autoAddRecipeId: res.nextState.autoAddRecipeId === gearId ? null : res.nextState.autoAddRecipeId,
      },
      'potionsCrafted',
      1
    ),
  };
}

// ===== DAILY LOGIN & QUEST ENGINE =====
export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcWeekKey(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function syncQuestPeriods(questState: QuestState, now: Date = new Date()): QuestState {
  const today = getUtcDateKey(now);
  const week = getUtcWeekKey(now);
  let next = questState;

  if (next.dailyDate !== today) {
    next = {
      ...next,
      dailyDate: today,
      dailyProgress: {},
      dailyClaimed: {},
    };
  }
  if (next.weeklyKey !== week) {
    next = {
      ...next,
      weeklyKey: week,
      weeklyProgress: {},
      weeklyClaimed: {},
    };
  }
  return next;
}

export function getDailyLoginReward(streakDay: number): { coins: number; luckPotions: number; speedPotions: number } {
  const day = ((Math.max(1, streakDay) - 1) % 7) + 1;
  return {
    coins: 100 + day * 45,
    luckPotions: day >= 3 ? 2 : 1,
    speedPotions: day >= 5 ? 2 : 1,
  };
}

export function canClaimDailyLogin(questState: QuestState, now: Date = new Date()): boolean {
  return questState.lastDailyLoginDate !== getUtcDateKey(now);
}

export function claimDailyLogin(state: PlayerSaveState, now: Date = new Date()): { ok: boolean; reward?: ReturnType<typeof getDailyLoginReward>; nextState: PlayerSaveState } {
  const today = getUtcDateKey(now);
  if (state.questState.lastDailyLoginDate === today) {
    return { ok: false, nextState: state };
  }
  const nextStreak = state.questState.loginStreak + 1;
  const reward = getDailyLoginReward(nextStreak);
  const nextPotions = { ...state.potions };
  nextPotions.luck_potion = (nextPotions.luck_potion ?? 0) + reward.luckPotions;
  nextPotions.speed_potion = (nextPotions.speed_potion ?? 0) + reward.speedPotions;

  let nextState: PlayerSaveState = {
    ...state,
    coins: state.coins + reward.coins,
    potions: nextPotions,
    questState: {
      ...syncQuestPeriods(state.questState, now),
      lastDailyLoginDate: today,
      loginStreak: nextStreak,
    },
  };
  nextState = bumpNpcQuestStats(nextState, { coinsEarned: reward.coins });
  nextState = recordPotionsGained(nextState, {
    luck_potion: reward.luckPotions,
    speed_potion: reward.speedPotions,
  });

  return {
    ok: true,
    reward,
    nextState,
  };
}

export function incrementQuestMetric(
  state: PlayerSaveState,
  metric: QuestDef['metric'],
  amount: number = 1,
  now: Date = new Date()
): PlayerSaveState {
  const synced = syncQuestPeriods(state.questState, now);
  const dailyProgress = { ...synced.dailyProgress };
  const weeklyProgress = { ...synced.weeklyProgress };

  for (const q of DAILY_QUESTS) {
    if (q.metric === metric) {
      dailyProgress[q.id] = (dailyProgress[q.id] ?? 0) + amount;
    }
  }
  for (const q of WEEKLY_QUESTS) {
    if (q.metric === metric) {
      if (metric === 'uniqueDiscovered') {
        weeklyProgress[q.id] = state.discoveredFontIds.length;
      } else {
        weeklyProgress[q.id] = (weeklyProgress[q.id] ?? 0) + amount;
      }
    }
  }

  return {
    ...state,
    questState: {
      ...synced,
      dailyProgress,
      weeklyProgress,
    },
  };
}

export function claimQuestReward(
  state: PlayerSaveState,
  questId: string,
  now: Date = new Date()
): { ok: boolean; nextState: PlayerSaveState } {
  const synced = syncQuestPeriods(state.questState, now);
  const quest = [...DAILY_QUESTS, ...WEEKLY_QUESTS].find((q) => q.id === questId);
  if (!quest) return { ok: false, nextState: state };

  const isDaily = quest.period === 'daily';
  const claimedMap = isDaily ? synced.dailyClaimed : synced.weeklyClaimed;
  if (claimedMap[questId]) return { ok: false, nextState: state };

  const progressVal =
    quest.metric === 'uniqueDiscovered'
      ? state.discoveredFontIds.length
      : (isDaily ? synced.dailyProgress[questId] : synced.weeklyProgress[questId]) ?? 0;

  if (progressVal < quest.target) return { ok: false, nextState: state };

  const nextPotions = { ...state.potions };
  for (const [pId, qty] of Object.entries(quest.rewardPotions)) {
    const key = pId as PotionId;
    nextPotions[key] = (nextPotions[key] ?? 0) + (qty ?? 0);
  }

  let nextState: PlayerSaveState = {
    ...state,
    coins: state.coins + quest.rewardCoins,
    potions: nextPotions,
    questState: {
      ...synced,
      dailyClaimed: isDaily ? { ...synced.dailyClaimed, [questId]: true } : synced.dailyClaimed,
      weeklyClaimed: !isDaily ? { ...synced.weeklyClaimed, [questId]: true } : synced.weeklyClaimed,
    },
  };
  nextState = bumpNpcQuestStats(nextState, { coinsEarned: quest.rewardCoins });
  nextState = recordPotionsGained(nextState, quest.rewardPotions);
  if (isDaily) {
    nextState = incrementQuestMetric(nextState, 'questsCompleted', 1, now);
  }

  return {
    ok: true,
    nextState,
  };
}

export function claimNpcQuestWithWeekly(
  state: PlayerSaveState,
  npcId: NpcQuestLineId,
  now: Date = new Date()
) {
  const res = claimNpcQuestStep(state, npcId, now.getTime());
  if (!res.ok) return res;
  return {
    ...res,
    nextState: incrementQuestMetric(res.nextState, 'questsCompleted', 1, now),
  };
}

/**
 * Salvage a font from inventory for Coins (and a chance at a Luck Potion for rarer fonts).
 */
export function getFontSalvageCoins(rarity: number): number {
  if (rarity >= 1_000_000) return 500;
  if (rarity >= 100_000) return 220;
  if (rarity >= 10_000) return 90;
  if (rarity >= 1_000) return 35;
  if (rarity >= 100) return 12;
  return 4;
}

export function createInitialPlayerState(uid: string, username: string): PlayerSaveState {
  const now = new Date();
  const starterFont: OwnedFont = {
    instanceId: `starter_${DEFAULT_FONT_ID}`,
    fontId: DEFAULT_FONT_ID,
    rolledAt: now.getTime(),
  };

  return {
    uid,
    username,
    equippedFontId: DEFAULT_FONT_ID,
    coins: 120,
    totalRolls: 0,
    storageCapacity: INITIAL_STORAGE_CAPACITY,
    vipOwned: false,
    quickRollOwned: false,
    quickRollEnabled: false,
    inventory: [starterFont],
    discoveredFontIds: [DEFAULT_FONT_ID],
    potions: {
      luck_potion: 2,
      speed_potion: 2,
    },
    ownedGearIds: [],
    leftArmGearId: '',
    rightArmGearId: '',
    activeBuffs: [],
    questState: {
      lastDailyLoginDate: '',
      loginStreak: 0,
      dailyDate: getUtcDateKey(now),
      weeklyKey: getUtcWeekKey(now),
      dailyProgress: {},
      dailyClaimed: {},
      weeklyProgress: {},
      weeklyClaimed: {},
    },
    autoRollSettings: createDefaultAutoRollSettings(),
    recipeProgress: {},
    autoAddRecipeId: null,
    activityState: createInitialActivityState(getUtcDateKey(now)),
    npcQuestState: createInitialNpcQuestState(),
  };
}
