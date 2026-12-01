import type {
  ActivityState,
  EasterEggDef,
  FontDef,
  MapStationDef,
  PlayerSaveState,
  PotionId,
} from './types.ts';
import { DAILY_SHOP_EXCLUSIVE_FONTS, FONT_BY_ID } from './fonts.ts';
import { POTION_DEFS } from './potionsAndGears.ts';
import { bumpNpcQuestStats, recordPotionsGained } from './npcQuestlines.ts';

export const MAP_STATIONS: MapStationDef[] = [
  {
    id: 'memory_match',
    name: 'Memory Match',
    x: 1750,
    y: 4600,
    color: '#0F766E',
    radius: 20,
    glyph: '❖',
  },
  {
    id: 'daily_shop',
    name: 'Daily Shop',
    x: 6200,
    y: 4100,
    color: '#B45309',
    radius: 20,
    glyph: '★',
  },
  {
    id: 'typewriter_sprint',
    name: 'Typewriter',
    x: 4000,
    y: 1450,
    color: '#4338CA',
    radius: 20,
    glyph: '⌨',
  },
  {
    id: 'wishing_fountain',
    name: 'Ink Fountain',
    x: 2100,
    y: 6400,
    color: '#0369A1',
    radius: 20,
    glyph: '◈',
  },
];

export const MAP_EASTER_EGGS: EasterEggDef[] = [
  { id: 'egg_corner_nw', glyph: '¶', x: 180, y: 180, color: '#6366F1' },
  { id: 'egg_center_glyph', glyph: '©', x: 4000, y: 4000, color: '#0F766E' },
  { id: 'egg_box_se', glyph: '?', x: 6850, y: 6850, color: '#D97706' },
  { id: 'egg_ne_wing', glyph: '✌︎', x: 7750, y: 220, color: '#E11D48' },
  { id: 'egg_sw_pixel', glyph: '⌘', x: 240, y: 7720, color: '#7C3AED' },
];

export function createInitialActivityState(dateKey: string = new Date().toISOString().slice(0, 10)): ActivityState {
  return {
    memoryMatchLastPlayedAt: 0,
    typewriterLastPlayedAt: 0,
    typewriterBestScore: 0,
    fountainLastUsedAt: 0,
    dailyShopDate: dateKey,
    dailyShopPurchasedIds: [],
    discoveredEasterEggs: [],
    tutorialCompleted: false,
  };
}

export function normalizeActivityState(raw?: Partial<ActivityState> | null): ActivityState {
  const base = createInitialActivityState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    memoryMatchLastPlayedAt: Number(raw.memoryMatchLastPlayedAt ?? 0) || 0,
    typewriterLastPlayedAt: Number(raw.typewriterLastPlayedAt ?? 0) || 0,
    typewriterBestScore: Math.max(0, Math.floor(Number(raw.typewriterBestScore ?? 0) || 0)),
    fountainLastUsedAt: Number(raw.fountainLastUsedAt ?? 0) || 0,
    dailyShopDate: typeof raw.dailyShopDate === 'string' && raw.dailyShopDate ? raw.dailyShopDate : base.dailyShopDate,
    dailyShopPurchasedIds: Array.isArray(raw.dailyShopPurchasedIds)
      ? raw.dailyShopPurchasedIds.filter((x): x is string => typeof x === 'string').slice(0, 20)
      : [],
    discoveredEasterEggs: Array.isArray(raw.discoveredEasterEggs)
      ? raw.discoveredEasterEggs.filter((x): x is string => typeof x === 'string').slice(0, 10)
      : [],
    tutorialCompleted: Boolean(raw.tutorialCompleted),
  };
}

// ===== MEMORY MATCH (20 CARDS = 10 PAIRS, 10 CHANCES) =====
export const MEMORY_MATCH_CARD_COUNT = 20;
export const MEMORY_MATCH_MAX_CHANCES = 10;
export const MEMORY_MATCH_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours

export interface MemoryRewardDef {
  pairKey: string;
  label: string;
  kind: 'coins' | 'potion';
  coins?: number;
  potionId?: PotionId;
  qty?: number;
  color: string;
}

export const MEMORY_MATCH_PAIRS: MemoryRewardDef[] = [
  { pairKey: 'coins_30', label: '+30 Coins', kind: 'coins', coins: 30, color: '#D97706' },
  { pairKey: 'coins_60', label: '+60 Coins', kind: 'coins', coins: 60, color: '#B45309' },
  { pairKey: 'coins_100', label: '+100 Coins', kind: 'coins', coins: 100, color: '#F59E0B' },
  { pairKey: 'coins_175', label: '+175 Coins', kind: 'coins', coins: 175, color: '#CA8A04' },
  { pairKey: 'luck_1', label: 'Luck Potion', kind: 'potion', potionId: 'luck_potion', qty: 1, color: '#10B981' },
  { pairKey: 'speed_1', label: 'Speed Potion', kind: 'potion', potionId: 'speed_potion', qty: 1, color: '#0EA5E9' },
  { pairKey: 'luck_2', label: '2x Luck Potion', kind: 'potion', potionId: 'luck_potion', qty: 2, color: '#059669' },
  { pairKey: 'fortune_1', label: 'Fortune I', kind: 'potion', potionId: 'fortune_1', qty: 1, color: '#047857' },
  { pairKey: 'haste_1', label: 'Haste I', kind: 'potion', potionId: 'haste_1', qty: 1, color: '#0284C7' },
  { pairKey: 'popping', label: 'Popping Potion', kind: 'potion', potionId: 'popping_potion', qty: 1, color: '#F43F5E' },
];

export interface MemoryCard {
  index: number;
  pairKey: string;
  reward: MemoryRewardDef;
  matched: boolean;
}

export function createMemoryMatchDeck(rng: () => number = Math.random): MemoryCard[] {
  const raw: MemoryRewardDef[] = [];
  for (const pair of MEMORY_MATCH_PAIRS) {
    raw.push(pair, pair);
  }
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  return raw.map((reward, index) => ({
    index,
    pairKey: reward.pairKey,
    reward,
    matched: false,
  }));
}

export function grantMemoryPairReward(state: PlayerSaveState, reward: MemoryRewardDef): PlayerSaveState {
  let next = bumpNpcQuestStats(state, { memoryPairsMatched: 1 });
  if (reward.kind === 'coins' && reward.coins) {
    next = { ...next, coins: next.coins + reward.coins };
    next = bumpNpcQuestStats(next, { coinsEarned: reward.coins });
    return next;
  }
  if (reward.kind === 'potion' && reward.potionId) {
    const qty = reward.qty ?? 1;
    next = {
      ...next,
      potions: {
        ...next.potions,
        [reward.potionId]: (next.potions[reward.potionId] ?? 0) + qty,
      },
    };
    next = recordPotionsGained(next, { [reward.potionId]: qty });
    return next;
  }
  return next;
}

// ===== RANDOM DAILY SHOP (POTIONS + EXCLUSIVE DAILY-SHOP FONTS) =====
export interface DailyShopOffer {
  offerId: string;
  kind: 'font' | 'potion';
  costCoins: number;
  font?: FontDef;
  potionId?: PotionId;
  potionQty?: number;
}

const DAILY_POTION_POOL: { potionId: PotionId; qty: number; costCoins: number }[] = [
  { potionId: 'luck_potion', qty: 5, costCoins: 140 },
  { potionId: 'speed_potion', qty: 5, costCoins: 120 },
  { potionId: 'fortune_1', qty: 1, costCoins: 180 },
  { potionId: 'haste_1', qty: 1, costCoins: 180 },
  { potionId: 'fortune_2', qty: 1, costCoins: 360 },
  { potionId: 'haste_2', qty: 1, costCoins: 360 },
  { potionId: 'fortune_3', qty: 1, costCoins: 720 },
  { potionId: 'haste_3', qty: 1, costCoins: 720 },
  { potionId: 'popping_potion', qty: 1, costCoins: 1_500 },
  { potionId: 'le_luck_potion', qty: 1, costCoins: 4_200 },
  { potionId: 'hades_potion', qty: 1, costCoins: 5_500 },
  { potionId: 'poseidon_potion', qty: 1, costCoins: 5_500 },
  { potionId: 'zeus_potion', qty: 1, costCoins: 6_800 },
];

function seededRng(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getExclusiveFontPrice(font: FontDef): number {
  return Math.max(800, Math.round((Math.pow(font.rarity, 0.56) * 4.2) / 50) * 50);
}

export function getDailyShopOfferings(dateKey: string = new Date().toISOString().slice(0, 10)): DailyShopOffer[] {
  const rng = seededRng(`daily_shop_${dateKey}`);

  // Pick 2 unique exclusive fonts for today
  const fontPool = [...DAILY_SHOP_EXCLUSIVE_FONTS];
  for (let i = fontPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [fontPool[i], fontPool[j]] = [fontPool[j], fontPool[i]];
  }
  const chosenFonts = fontPool.slice(0, 2).map((font) => ({
    offerId: `font:${font.id}`,
    kind: 'font' as const,
    costCoins: getExclusiveFontPrice(font),
    font,
  }));

  // Pick 3 unique potion offers for today
  const potionPool = [...DAILY_POTION_POOL];
  for (let i = potionPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [potionPool[i], potionPool[j]] = [potionPool[j], potionPool[i]];
  }
  const chosenPotions = potionPool.slice(0, 3).map((entry) => ({
    offerId: `potion:${entry.potionId}:${entry.qty}`,
    kind: 'potion' as const,
    costCoins: entry.costCoins,
    potionId: entry.potionId,
    potionQty: entry.qty,
  }));

  return [...chosenFonts, ...chosenPotions];
}

export function purchaseDailyShopOffer(
  state: PlayerSaveState,
  offerId: string,
  dateKey: string = new Date().toISOString().slice(0, 10),
  nowMs: number = Date.now()
): { ok: boolean; error?: string; nextState: PlayerSaveState; label?: string } {
  const offers = getDailyShopOfferings(dateKey);
  const offer = offers.find((o) => o.offerId === offerId);
  if (!offer) {
    return { ok: false, error: 'Offer unavailable.', nextState: state };
  }

  const prevActivity = normalizeActivityState(state.activityState);
  const purchasedToday =
    prevActivity.dailyShopDate === dateKey ? prevActivity.dailyShopPurchasedIds : [];
  if (purchasedToday.includes(offerId)) {
    return { ok: false, error: 'Already purchased today.', nextState: state };
  }

  if (state.coins < offer.costCoins) {
    return { ok: false, error: 'Not enough Coins.', nextState: state };
  }

  if (offer.kind === 'font' && offer.font) {
    if (state.inventory.length >= state.storageCapacity) {
      return { ok: false, error: 'Storage full.', nextState: state };
    }
    const instanceId = `${offer.font.id}_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    const nextDiscovered = state.discoveredFontIds.includes(offer.font.id)
      ? state.discoveredFontIds
      : [...state.discoveredFontIds, offer.font.id];

    let nextState: PlayerSaveState = {
      ...state,
      coins: state.coins - offer.costCoins,
      inventory: [...state.inventory, { instanceId, fontId: offer.font.id, rolledAt: nowMs }],
      discoveredFontIds: nextDiscovered,
      activityState: {
        ...prevActivity,
        dailyShopDate: dateKey,
        dailyShopPurchasedIds: [...purchasedToday, offerId],
      },
    };
    nextState = bumpNpcQuestStats(nextState, { dailyShopBuys: 1 });

    return {
      ok: true,
      label: offer.font.name,
      nextState,
    };
  }

  if (offer.kind === 'potion' && offer.potionId) {
    const qty = offer.potionQty ?? 1;
    let nextState: PlayerSaveState = {
      ...state,
      coins: state.coins - offer.costCoins,
      potions: {
        ...state.potions,
        [offer.potionId]: (state.potions[offer.potionId] ?? 0) + qty,
      },
      activityState: {
        ...prevActivity,
        dailyShopDate: dateKey,
        dailyShopPurchasedIds: [...purchasedToday, offerId],
      },
    };
    nextState = bumpNpcQuestStats(nextState, { dailyShopBuys: 1 });
    nextState = recordPotionsGained(nextState, { [offer.potionId]: qty });
    return {
      ok: true,
      label: `${qty}x ${POTION_DEFS[offer.potionId].name}`,
      nextState,
    };
  }

  return { ok: false, error: 'Invalid offer.', nextState: state };
}

// ===== TYPEWRITER SPRINT MINI-GAME =====
export const TYPEWRITER_DURATION_SEC = 20;
export const TYPEWRITER_COOLDOWN_MS = 90_000;

export const TYPEWRITER_WORDS: string[] = [
  'serif',
  'kerning',
  'glyph',
  'italic',
  'foundry',
  'typeface',
  'ligature',
  'baseline',
  'ascender',
  'terminal',
  'counter',
  'leading',
  'tracking',
  'monolith',
  'monospaced',
  'papyrus',
  'garamond',
  'bodoni',
  'helvetica',
  'wingdings',
  'courier',
  'georgia',
  'grotesque',
  'script',
  'bracket',
  'pica',
  'inkwell',
  'press',
  'stencil',
  'gothic',
];

export function completeTypewriterSprint(
  state: PlayerSaveState,
  score: number,
  nowMs: number = Date.now()
): { coinsEarned: number; bonusSpeedPotion: boolean; nextState: PlayerSaveState } {
  const safeScore = Math.max(0, Math.floor(score));
  const coinsEarned = Math.min(300, safeScore * 6);
  const bonusSpeedPotion = safeScore >= 10;
  const prevActivity = normalizeActivityState(state.activityState);

  let nextState: PlayerSaveState = {
    ...state,
    coins: state.coins + coinsEarned,
    potions: bonusSpeedPotion
      ? { ...state.potions, speed_potion: (state.potions.speed_potion ?? 0) + 1 }
      : state.potions,
    activityState: {
      ...prevActivity,
      typewriterLastPlayedAt: nowMs,
      typewriterBestScore: Math.max(prevActivity.typewriterBestScore, safeScore),
    },
  };
  nextState = bumpNpcQuestStats(nextState, {
    typewriterWords: safeScore,
    coinsEarned,
  });
  if (bonusSpeedPotion) {
    nextState = recordPotionsGained(nextState, { speed_potion: 1 });
  }

  return {
    coinsEarned,
    bonusSpeedPotion,
    nextState,
  };
}

// ===== WISHING INK FOUNTAIN =====
export const FOUNTAIN_COST_COINS = 25;
export const FOUNTAIN_COOLDOWN_MS = 30_000;

export function tossCoinInFountain(
  state: PlayerSaveState,
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): {
  ok: boolean;
  error?: string;
  rewardLabel?: string;
  nextState: PlayerSaveState;
} {
  const prevActivity = normalizeActivityState(state.activityState);
  if (nowMs - prevActivity.fountainLastUsedAt < FOUNTAIN_COOLDOWN_MS) {
    return { ok: false, error: 'Cooldown active.', nextState: state };
  }
  if (state.coins < FOUNTAIN_COST_COINS) {
    return { ok: false, error: 'Need 25 Coins.', nextState: state };
  }

  const afterCost = state.coins - FOUNTAIN_COST_COINS;
  const roll = rng();
  let nextState: PlayerSaveState = {
    ...state,
    coins: afterCost,
    activityState: {
      ...prevActivity,
      fountainLastUsedAt: nowMs,
    },
  };
  nextState = bumpNpcQuestStats(nextState, { fountainTosses: 1 });
  let rewardLabel = '';

  if (roll < 0.03) {
    nextState = {
      ...nextState,
      potions: { ...nextState.potions, popping_potion: (nextState.potions.popping_potion ?? 0) + 1 },
    };
    nextState = recordPotionsGained(nextState, { popping_potion: 1 });
    rewardLabel = 'Popping Potion';
  } else if (roll < 0.14) {
    nextState = {
      ...nextState,
      potions: { ...nextState.potions, fortune_1: (nextState.potions.fortune_1 ?? 0) + 1 },
    };
    nextState = recordPotionsGained(nextState, { fortune_1: 1 });
    rewardLabel = 'Fortune Potion I';
  } else if (roll < 0.25) {
    nextState = {
      ...nextState,
      potions: { ...nextState.potions, haste_1: (nextState.potions.haste_1 ?? 0) + 1 },
    };
    nextState = recordPotionsGained(nextState, { haste_1: 1 });
    rewardLabel = 'Haste Potion I';
  } else if (roll < 0.48) {
    nextState = {
      ...nextState,
      potions: { ...nextState.potions, luck_potion: (nextState.potions.luck_potion ?? 0) + 1 },
    };
    nextState = recordPotionsGained(nextState, { luck_potion: 1 });
    rewardLabel = 'Luck Potion';
  } else if (roll < 0.70) {
    nextState = {
      ...nextState,
      potions: { ...nextState.potions, speed_potion: (nextState.potions.speed_potion ?? 0) + 1 },
    };
    nextState = recordPotionsGained(nextState, { speed_potion: 1 });
    rewardLabel = 'Speed Potion';
  } else if (roll < 0.88) {
    const splash = 45 + Math.floor(rng() * 45);
    nextState = { ...nextState, coins: nextState.coins + splash };
    nextState = bumpNpcQuestStats(nextState, { coinsEarned: splash });
    rewardLabel = `+${splash} Coins`;
  } else {
    const jackpot = 110 + Math.floor(rng() * 45);
    nextState = { ...nextState, coins: nextState.coins + jackpot };
    nextState = bumpNpcQuestStats(nextState, { coinsEarned: jackpot });
    rewardLabel = `+${jackpot} Coins`;
  }

  return { ok: true, rewardLabel, nextState };
}

export function getShopExclusiveFontInfo(fontId: string): FontDef | undefined {
  const f = FONT_BY_ID[fontId];
  return f?.shopExclusive ? f : undefined;
}
