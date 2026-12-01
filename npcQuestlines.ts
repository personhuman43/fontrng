import type {
  NpcQuestLineId,
  NpcQuestMetric,
  NpcQuestState,
  NpcQuestStats,
  NpcQuestStepDef,
  PlayerSaveState,
  PotionId,
} from './types.ts';
import { FONT_BY_ID } from './fonts.ts';

export const SPECIAL_POTION_IDS = new Set<PotionId>([
  'popping_potion',
  'le_luck_potion',
  'divine_potion',
  'hades_potion',
  'poseidon_potion',
  'zeus_potion',
  'deity_potion',
  'warp_potion',
]);

export const GODLIKE_PLUS_POTION_IDS = new Set<PotionId>([
  'hades_potion',
  'poseidon_potion',
  'zeus_potion',
  'deity_potion',
  'warp_potion',
]);

export function createInitialNpcQuestStats(): NpcQuestStats {
  return {
    rolls: 0,
    rare100Rolls: 0,
    rare1kRolls: 0,
    rare10kRolls: 0,
    rare100kRolls: 0,
    rare1mRolls: 0,
    rare10mRolls: 0,
    rare100mRolls: 0,
    potionsCollected: 0,
    potionsCrafted: 0,
    potionsDrunk: 0,
    specialPotionsCollected: 0,
    godlikePotionsCollected: 0,
    deityPotionsCrafted: 0,
    mapPickups: 0,
    coinsEarned: 0,
    memoryPairsMatched: 0,
    typewriterWords: 0,
    fountainTosses: 0,
    dailyShopBuys: 0,
    fontsSalvaged: 0,
  };
}

export function createInitialNpcQuestState(): NpcQuestState {
  return {
    claimedCounts: {
      horacio: 0,
      michael: 0,
      vincent: 0,
    },
    stats: createInitialNpcQuestStats(),
  };
}

export function normalizeNpcQuestState(raw?: Partial<NpcQuestState> | null): NpcQuestState {
  const base = createInitialNpcQuestState();
  if (!raw || typeof raw !== 'object') return base;
  const cc = (raw.claimedCounts ?? {}) as Partial<Record<NpcQuestLineId, number>>;
  const st = (raw.stats ?? {}) as Partial<NpcQuestStats>;
  const safeNum = (v: unknown) => Math.max(0, Math.floor(Number(v ?? 0) || 0));

  return {
    claimedCounts: {
      horacio: Math.min(HORACIO_QUESTS.length, safeNum(cc.horacio)),
      michael: Math.min(MICHAEL_QUESTS.length, safeNum(cc.michael)),
      vincent: Math.min(VINCENT_QUESTS.length, safeNum(cc.vincent)),
    },
    stats: {
      rolls: safeNum(st.rolls),
      rare100Rolls: safeNum(st.rare100Rolls),
      rare1kRolls: safeNum(st.rare1kRolls),
      rare10kRolls: safeNum(st.rare10kRolls),
      rare100kRolls: safeNum(st.rare100kRolls),
      rare1mRolls: safeNum(st.rare1mRolls),
      rare10mRolls: safeNum(st.rare10mRolls),
      rare100mRolls: safeNum(st.rare100mRolls),
      potionsCollected: safeNum(st.potionsCollected),
      potionsCrafted: safeNum(st.potionsCrafted),
      potionsDrunk: safeNum(st.potionsDrunk),
      specialPotionsCollected: safeNum(st.specialPotionsCollected),
      godlikePotionsCollected: safeNum(st.godlikePotionsCollected),
      deityPotionsCrafted: safeNum(st.deityPotionsCrafted),
      mapPickups: safeNum(st.mapPickups),
      coinsEarned: safeNum(st.coinsEarned),
      memoryPairsMatched: safeNum(st.memoryPairsMatched),
      typewriterWords: safeNum(st.typewriterWords),
      fountainTosses: safeNum(st.fountainTosses),
      dailyShopBuys: safeNum(st.dailyShopBuys),
      fontsSalvaged: safeNum(st.fontsSalvaged),
    },
  };
}

type StepSeed = [
  metric: NpcQuestMetric,
  target: number,
  label: string,
  rewardCoins: number,
  rewardPotions?: Partial<Record<PotionId, number>>,
  rewardExclusiveFontId?: string,
];

function buildQuestLine(npcId: NpcQuestLineId, seeds: StepSeed[]): NpcQuestStepDef[] {
  return seeds.map(([metric, target, label, rewardCoins, rewardPotions, rewardExclusiveFontId], i) => ({
    id: `${npcId}_q${i + 1}`,
    npcId,
    step: i + 1,
    label,
    metric,
    target,
    rewardCoins,
    rewardPotions,
    rewardExclusiveFontId,
  }));
}

// ===== HORACIO: 55 EXPONENTIAL ROLLING TRIALS -> HORACIO SOVEREIGN =====
export const HORACIO_QUESTS: NpcQuestStepDef[] = buildQuestLine('horacio', [
  ['rolls', 10, 'Roll 10 times', 40, { luck_potion: 1 }],
  ['rolls', 25, 'Roll 25 times', 60, { speed_potion: 2 }],
  ['rare100Rolls', 1, 'Roll 1 font (1 in 100+)', 85, { luck_potion: 2 }],
  ['rolls', 60, 'Roll 60 times', 110, { luck_potion: 3 }],
  ['uniqueDiscovered', 12, 'Discover 12 unique fonts', 140, { fortune_1: 1 }],
  ['rolls', 120, 'Roll 120 times', 175, { haste_1: 1 }],
  ['rare100Rolls', 4, 'Roll 4 fonts (1 in 100+)', 210, { luck_potion: 5 }],
  ['rolls', 250, 'Roll 250 times', 260, { fortune_1: 1, speed_potion: 4 }],
  ['rare1kRolls', 1, 'Roll 1 font (1 in 1,000+)', 320, { fortune_2: 1 }],
  ['uniqueDiscovered', 20, 'Discover 20 unique fonts', 380, { haste_2: 1 }],
  ['rolls', 500, 'Roll 500 times', 450, { luck_potion: 10 }],
  ['rare100Rolls', 12, 'Roll 12 fonts (1 in 100+)', 520, { fortune_2: 1 }],
  ['rolls', 900, 'Roll 900 times', 600, { speed_potion: 12 }],
  ['rare1kRolls', 3, 'Roll 3 fonts (1 in 1,000+)', 720, { popping_potion: 1 }],
  ['rolls', 1_500, 'Roll 1,500 times', 850, { fortune_2: 2, haste_2: 1 }],
  ['uniqueDiscovered', 30, 'Discover 30 unique fonts', 1_000, { luck_potion: 18 }],
  ['rolls', 2_500, 'Roll 2,500 times', 1_200, { fortune_3: 1 }],
  ['rare100Rolls', 30, 'Roll 30 fonts (1 in 100+)', 1_450, { haste_3: 1 }],
  ['rare1kRolls', 8, 'Roll 8 fonts (1 in 1,000+)', 1_700, { popping_potion: 1 }],
  ['rolls', 4_200, 'Roll 4,200 times', 2_000, { luck_potion: 25, speed_potion: 20 }],
  ['rare10kRolls', 1, 'Roll 1 font (1 in 10,000+)', 2_400, { le_luck_potion: 1 }],
  ['uniqueDiscovered', 42, 'Discover 42 unique fonts', 2_800, { fortune_3: 2 }],
  ['rolls', 7_000, 'Roll 7,000 times', 3_300, { haste_3: 2 }],
  ['rare1kRolls', 18, 'Roll 18 fonts (1 in 1,000+)', 3_900, { popping_potion: 2 }],
  ['rolls', 11_500, 'Roll 11,500 times', 4_500, { fortune_3: 2, haste_3: 2 }],
  ['rare10kRolls', 3, 'Roll 3 fonts (1 in 10,000+)', 5_200, { le_luck_potion: 1 }],
  ['uniqueDiscovered', 55, 'Discover 55 unique fonts', 6_000, { luck_potion: 45 }],
  ['rolls', 18_000, 'Roll 18,000 times', 7_000, { divine_potion: 1 }],
  ['rare100Rolls', 120, 'Roll 120 fonts (1 in 100+)', 8_200, { haste_3: 3 }],
  ['rare1kRolls', 40, 'Roll 40 fonts (1 in 1,000+)', 9_500, { popping_potion: 3 }],
  ['rolls', 28_000, 'Roll 28,000 times', 11_000, { fortune_3: 4 }],
  ['rare10kRolls', 8, 'Roll 8 fonts (1 in 10,000+)', 13_000, { le_luck_potion: 2 }],
  ['rare100kRolls', 1, 'Roll 1 font (1 in 100,000+)', 15_500, { divine_potion: 1 }],
  ['uniqueDiscovered', 70, 'Discover 70 unique fonts', 18_000, { zeus_potion: 1 }],
  ['rolls', 45_000, 'Roll 45,000 times', 21_000, { warp_potion: 1 }],
  ['rare1kRolls', 85, 'Roll 85 fonts (1 in 1,000+)', 25_000, { le_luck_potion: 2 }],
  ['rare10kRolls', 18, 'Roll 18 fonts (1 in 10,000+)', 29_000, { hades_potion: 1 }],
  ['rolls', 70_000, 'Roll 70,000 times', 34_000, { poseidon_potion: 1 }],
  ['rare100kRolls', 4, 'Roll 4 fonts (1 in 100,000+)', 40_000, { divine_potion: 2 }],
  ['uniqueDiscovered', 85, 'Discover 85 unique fonts', 46_000, { warp_potion: 1 }],
  ['rolls', 105_000, 'Roll 105,000 times', 54_000, { zeus_potion: 1, hades_potion: 1 }],
  ['rare10kRolls', 40, 'Roll 40 fonts (1 in 10,000+)', 62_000, { deity_potion: 1 }],
  ['rare100kRolls', 10, 'Roll 10 fonts (1 in 100,000+)', 72_000, { divine_potion: 3 }],
  ['rare1mRolls', 1, 'Roll 1 font (1 in 1,000,000+)', 85_000, { deity_potion: 1 }],
  ['rolls', 155_000, 'Roll 155,000 times', 98_000, { warp_potion: 2 }],
  ['uniqueDiscovered', 100, 'Discover 100 unique fonts', 115_000, { poseidon_potion: 2, zeus_potion: 2 }],
  ['rare100kRolls', 22, 'Roll 22 fonts (1 in 100,000+)', 135_000, { deity_potion: 1 }],
  ['rolls', 225_000, 'Roll 225,000 times', 160_000, { warp_potion: 2, hades_potion: 2 }],
  ['rare1mRolls', 4, 'Roll 4 fonts (1 in 1,000,000+)', 190_000, { deity_potion: 2 }],
  ['uniqueDiscovered', 112, 'Discover 112 unique fonts', 225_000, { divine_potion: 5 }],
  ['rolls', 315_000, 'Roll 315,000 times', 270_000, { warp_potion: 3 }],
  ['rare1mRolls', 10, 'Roll 10 fonts (1 in 1,000,000+)', 325_000, { deity_potion: 2 }],
  ['rare10mRolls', 1, 'Roll 1 font (1 in 10,000,000+)', 400_000, { deity_potion: 3 }],
  ['uniqueDiscovered', 125, 'Discover 125 unique fonts', 500_000, { warp_potion: 4, deity_potion: 3 }],
  ['rolls', 500_000, 'Roll 500,000 times', 750_000, { deity_potion: 5 }, 'horacio_sovereign'],
]);

// ===== MICHAEL: 50 EXPONENTIAL POTION TRIALS -> MICHAEL ELIXIR =====
export const MICHAEL_QUESTS: NpcQuestStepDef[] = buildQuestLine('michael', [
  ['potionsCollected', 4, 'Collect 4 potions', 45, { luck_potion: 2 }],
  ['potionsDrunk', 2, 'Drink 2 potions', 65, { speed_potion: 2 }],
  ['potionsCollected', 10, 'Collect 10 potions', 90, { luck_potion: 3 }],
  ['potionsCrafted', 1, 'Craft 1 potion', 125, { fortune_1: 1 }],
  ['potionsDrunk', 6, 'Drink 6 potions', 160, { haste_1: 1 }],
  ['potionsCollected', 22, 'Collect 22 potions', 200, { luck_potion: 5 }],
  ['potionsCrafted', 3, 'Craft 3 potions', 260, { speed_potion: 6 }],
  ['potionsCollected', 40, 'Collect 40 potions', 320, { fortune_1: 2 }],
  ['potionsDrunk', 15, 'Drink 15 potions', 400, { haste_1: 2 }],
  ['potionsCrafted', 7, 'Craft 7 potions', 500, { fortune_2: 1 }],
  ['potionsCollected', 75, 'Collect 75 potions', 620, { luck_potion: 12 }],
  ['specialPotionsCollected', 1, 'Collect 1 Special Potion', 780, { popping_potion: 1 }],
  ['potionsDrunk', 30, 'Drink 30 potions', 950, { haste_2: 2 }],
  ['potionsCollected', 130, 'Collect 130 potions', 1_150, { speed_potion: 18 }],
  ['potionsCrafted', 15, 'Craft 15 potions', 1_400, { fortune_2: 2, haste_2: 2 }],
  ['potionsCollected', 210, 'Collect 210 potions', 1_750, { luck_potion: 25 }],
  ['specialPotionsCollected', 3, 'Collect 3 Special Potions', 2_150, { popping_potion: 2 }],
  ['potionsDrunk', 60, 'Drink 60 potions', 2_600, { fortune_3: 2 }],
  ['potionsCrafted', 28, 'Craft 28 potions', 3_200, { haste_3: 2 }],
  ['potionsCollected', 340, 'Collect 340 potions', 3_900, { le_luck_potion: 1 }],
  ['potionsDrunk', 110, 'Drink 110 potions', 4_700, { luck_potion: 40 }],
  ['specialPotionsCollected', 7, 'Collect 7 Special Potions', 5_800, { popping_potion: 3 }],
  ['potionsCrafted', 48, 'Craft 48 potions', 7_000, { fortune_3: 3 }],
  ['potionsCollected', 550, 'Collect 550 potions', 8_500, { speed_potion: 50 }],
  ['potionsDrunk', 190, 'Drink 190 potions', 10_200, { haste_3: 3 }],
  ['potionsCollected', 850, 'Collect 850 potions', 12_500, { divine_potion: 1 }],
  ['specialPotionsCollected', 15, 'Collect 15 Special Potions', 15_000, { le_luck_potion: 2 }],
  ['potionsCrafted', 80, 'Craft 80 potions', 18_500, { fortune_3: 4, haste_3: 4 }],
  ['godlikePotionsCollected', 1, 'Collect 1 Godlike+ Potion', 22_000, { hades_potion: 1 }],
  ['potionsCollected', 1_300, 'Collect 1,300 potions', 26_500, { luck_potion: 90 }],
  ['potionsDrunk', 320, 'Drink 320 potions', 32_000, { poseidon_potion: 1 }],
  ['potionsCrafted', 130, 'Craft 130 potions', 38_000, { divine_potion: 2 }],
  ['specialPotionsCollected', 30, 'Collect 30 Special Potions', 46_000, { zeus_potion: 1 }],
  ['potionsCollected', 2_000, 'Collect 2,000 potions', 55_000, { warp_potion: 1 }],
  ['potionsDrunk', 520, 'Drink 520 potions', 66_000, { luck_potion: 150 }],
  ['godlikePotionsCollected', 3, 'Collect 3 Godlike+ Potions', 79_000, { hades_potion: 1, poseidon_potion: 1 }],
  ['potionsCrafted', 210, 'Craft 210 potions', 95_000, { deity_potion: 1 }],
  ['potionsCollected', 3_000, 'Collect 3,000 potions', 115_000, { warp_potion: 1, divine_potion: 2 }],
  ['specialPotionsCollected', 60, 'Collect 60 Special Potions', 138_000, { zeus_potion: 2 }],
  ['potionsDrunk', 850, 'Drink 850 potions', 165_000, { luck_potion: 250 }],
  ['potionsCrafted', 340, 'Craft 340 potions', 195_000, { deity_potion: 1 }],
  ['godlikePotionsCollected', 7, 'Collect 7 Godlike+ Potions', 235_000, { warp_potion: 2 }],
  ['potionsCollected', 4_500, 'Collect 4,500 potions', 280_000, { divine_potion: 4 }],
  ['deityPotionsCrafted', 1, 'Craft 1 Deity Potion', 340_000, { deity_potion: 1, warp_potion: 2 }],
  ['specialPotionsCollected', 110, 'Collect 110 Special Potions', 400_000, { zeus_potion: 2, hades_potion: 2 }],
  ['potionsDrunk', 1_500, 'Drink 1,500 potions', 475_000, { deity_potion: 2 }],
  ['potionsCrafted', 550, 'Craft 550 potions', 560_000, { warp_potion: 3 }],
  ['godlikePotionsCollected', 15, 'Collect 15 Godlike+ Potions', 670_000, { deity_potion: 3 }],
  ['deityPotionsCrafted', 2, 'Craft 2 Deity Potions', 800_000, { deity_potion: 4 }],
  ['potionsCollected', 10_000, 'Collect 10,000 potions', 1_000_000, { deity_potion: 5, warp_potion: 5 }, 'michael_elixir'],
]);

// ===== VINCENT: 65 EXPONENTIAL ALL-ROUNDER TRIALS -> VINCENT OMNIS =====
export const VINCENT_QUESTS: NpcQuestStepDef[] = buildQuestLine('vincent', [
  ['rolls', 15, 'Roll 15 times', 50, { luck_potion: 1 }],
  ['mapPickups', 3, 'Pick up 3 map items', 75, { speed_potion: 2 }],
  ['potionsCollected', 6, 'Collect 6 potions', 100, { luck_potion: 2 }],
  ['coinsEarned', 250, 'Earn 250 total Coins', 130, { speed_potion: 3 }],
  ['typewriterWords', 5, 'Type 5 Typewriter words', 165, { fortune_1: 1 }],
  ['memoryPairsMatched', 3, 'Match 3 Memory pairs', 200, { haste_1: 1 }],
  ['fountainTosses', 1, 'Toss 1 Coin in Ink Fountain', 250, { luck_potion: 4 }],
  ['gearsOwned', 1, 'Forge 1 Arm Gear', 320, { fortune_1: 1, haste_1: 1 }],
  ['uniqueDiscovered', 16, 'Discover 16 unique fonts', 400, { luck_potion: 6 }],
  ['rolls', 200, 'Roll 200 times', 480, { speed_potion: 6 }],
  ['fontsSalvaged', 10, 'Salvage 10 fonts', 580, { fortune_2: 1 }],
  ['dailyShopBuys', 1, 'Buy 1 Daily Shop item', 700, { haste_2: 1 }],
  ['potionsCrafted', 5, 'Craft 5 potions', 850, { popping_potion: 1 }],
  ['rare100Rolls', 8, 'Roll 8 fonts (1 in 100+)', 1_000, { luck_potion: 12 }],
  ['mapPickups', 18, 'Pick up 18 map items', 1_200, { speed_potion: 12 }],
  ['coinsEarned', 2_500, 'Earn 2,500 total Coins', 1_450, { fortune_2: 2 }],
  ['typewriterWords', 20, 'Type 20 Typewriter words', 1_750, { haste_2: 2 }],
  ['memoryPairsMatched', 10, 'Match 10 Memory pairs', 2_100, { popping_potion: 1 }],
  ['rare1kRolls', 2, 'Roll 2 fonts (1 in 1,000+)', 2_500, { luck_potion: 20 }],
  ['gearsOwned', 2, 'Forge 2 Arm Gears', 3_000, { fortune_3: 1, haste_3: 1 }],
  ['rolls', 1_200, 'Roll 1,200 times', 3_600, { le_luck_potion: 1 }],
  ['potionsDrunk', 35, 'Drink 35 potions', 4_300, { speed_potion: 25 }],
  ['fountainTosses', 6, 'Toss 6 Coins in Ink Fountain', 5_100, { fortune_3: 2 }],
  ['dailyShopBuys', 3, 'Buy 3 Daily Shop items', 6_000, { haste_3: 2 }],
  ['uniqueDiscovered', 36, 'Discover 36 unique fonts', 7_200, { popping_potion: 2 }],
  ['fontsSalvaged', 60, 'Salvage 60 fonts', 8_500, { luck_potion: 35 }],
  ['potionsCollected', 180, 'Collect 180 potions', 10_000, { le_luck_potion: 1 }],
  ['coinsEarned', 15_000, 'Earn 15,000 total Coins', 12_000, { fortune_3: 3 }],
  ['mapPickups', 65, 'Pick up 65 map items', 14_500, { haste_3: 3 }],
  ['gearsOwned', 3, 'Forge 3 Arm Gears', 17_500, { divine_potion: 1 }],
  ['rolls', 5_500, 'Roll 5,500 times', 21_000, { luck_potion: 55 }],
  ['typewriterWords', 75, 'Type 75 Typewriter words', 25_000, { speed_potion: 55 }],
  ['memoryPairsMatched', 30, 'Match 30 Memory pairs', 30_000, { divine_potion: 1 }],
  ['rare10kRolls', 2, 'Roll 2 fonts (1 in 10,000+)', 36_000, { zeus_potion: 1 }],
  ['potionsCrafted', 45, 'Craft 45 potions', 43_000, { hades_potion: 1 }],
  ['dailyShopBuys', 6, 'Buy 6 Daily Shop items', 51_000, { poseidon_potion: 1 }],
  ['uniqueDiscovered', 58, 'Discover 58 unique fonts', 60_000, { warp_potion: 1 }],
  ['fountainTosses', 20, 'Toss 20 Coins in Ink Fountain', 72_000, { le_luck_potion: 2 }],
  ['gearsOwned', 4, 'Forge 4 Arm Gears', 85_000, { divine_potion: 2 }],
  ['rolls', 18_000, 'Roll 18,000 times', 100_000, { fortune_3: 5, haste_3: 5 }],
  ['coinsEarned', 80_000, 'Earn 80,000 total Coins', 120_000, { warp_potion: 1 }],
  ['potionsCollected', 750, 'Collect 750 potions', 145_000, { zeus_potion: 1, hades_potion: 1 }],
  ['fontsSalvaged', 300, 'Salvage 300 fonts', 175_000, { deity_potion: 1 }],
  ['mapPickups', 200, 'Pick up 200 map items', 210_000, { poseidon_potion: 2 }],
  ['rare100kRolls', 2, 'Roll 2 fonts (1 in 100,000+)', 250_000, { divine_potion: 3 }],
  ['gearsOwned', 5, 'Forge 5 Arm Gears', 300_000, { deity_potion: 1 }],
  ['typewriterWords', 250, 'Type 250 Typewriter words', 360_000, { warp_potion: 2 }],
  ['memoryPairsMatched', 75, 'Match 75 Memory pairs', 430_000, { zeus_potion: 2 }],
  ['potionsDrunk', 400, 'Drink 400 potions', 510_000, { hades_potion: 2 }],
  ['rolls', 65_000, 'Roll 65,000 times', 600_000, { deity_potion: 2 }],
  ['uniqueDiscovered', 82, 'Discover 82 unique fonts', 720_000, { warp_potion: 2 }],
  ['specialPotionsCollected', 35, 'Collect 35 Special Potions', 850_000, { deity_potion: 2 }],
  ['dailyShopBuys', 12, 'Buy 12 Daily Shop items', 1_000_000, { divine_potion: 4 }],
  ['fountainTosses', 60, 'Toss 60 Coins in Ink Fountain', 1_200_000, { warp_potion: 3 }],
  ['gearsOwned', 6, 'Forge 6 Arm Gears', 1_450_000, { deity_potion: 2 }],
  ['coinsEarned', 450_000, 'Earn 450,000 total Coins', 1_750_000, { zeus_potion: 3, poseidon_potion: 3 }],
  ['rolls', 160_000, 'Roll 160,000 times', 2_100_000, { deity_potion: 3 }],
  ['potionsCrafted', 250, 'Craft 250 potions', 2_500_000, { warp_potion: 3 }],
  ['rare1mRolls', 3, 'Roll 3 fonts (1 in 1,000,000+)', 3_000_000, { deity_potion: 3 }],
  ['gearsOwned', 7, 'Forge 7 Arm Gears', 3_600_000, { deity_potion: 4 }],
  ['potionsCollected', 3_500, 'Collect 3,500 potions', 4_400_000, { warp_potion: 4 }],
  ['uniqueDiscovered', 110, 'Discover 110 unique fonts', 5_400_000, { deity_potion: 4 }],
  ['deityPotionsCrafted', 1, 'Craft 1 Deity Potion', 6_600_000, { warp_potion: 5 }],
  ['gearsOwned', 8, 'Forge all 8 Arm Gears', 8_200_000, { deity_potion: 5 }],
  ['rolls', 400_000, 'Roll 400,000 times', 10_000_000, { deity_potion: 6, warp_potion: 6 }, 'vincent_omnis'],
]);

export const NPC_QUESTLINES: Record<NpcQuestLineId, NpcQuestStepDef[]> = {
  horacio: HORACIO_QUESTS,
  michael: MICHAEL_QUESTS,
  vincent: VINCENT_QUESTS,
};

export function getNpcQuestLine(npcId: NpcQuestLineId): NpcQuestStepDef[] {
  return NPC_QUESTLINES[npcId];
}

export function getNpcQuestMetricValue(state: PlayerSaveState, metric: NpcQuestMetric): number {
  const nq = normalizeNpcQuestState(state.npcQuestState);
  switch (metric) {
    case 'uniqueDiscovered':
      return state.discoveredFontIds.length;
    case 'gearsOwned':
      return state.ownedGearIds.length;
    case 'rolls':
      return Math.max(state.totalRolls, nq.stats.rolls);
    default:
      return nq.stats[metric] ?? 0;
  }
}

export function bumpNpcQuestStats(
  state: PlayerSaveState,
  delta: Partial<NpcQuestStats>
): PlayerSaveState {
  const prev = normalizeNpcQuestState(state.npcQuestState);
  const nextStats = { ...prev.stats };
  for (const [k, v] of Object.entries(delta)) {
    const key = k as keyof NpcQuestStats;
    const amt = Number(v ?? 0);
    if (amt > 0) {
      nextStats[key] = (nextStats[key] ?? 0) + amt;
    }
  }
  return {
    ...state,
    npcQuestState: {
      ...prev,
      stats: nextStats,
    },
  };
}

export function recordPotionsGained(
  state: PlayerSaveState,
  grants: Partial<Record<PotionId, number>>
): PlayerSaveState {
  let total = 0;
  let special = 0;
  let godlike = 0;
  for (const [pId, qty] of Object.entries(grants)) {
    const amount = Math.max(0, Math.floor(qty ?? 0));
    if (amount <= 0) continue;
    total += amount;
    const id = pId as PotionId;
    if (SPECIAL_POTION_IDS.has(id)) special += amount;
    if (GODLIKE_PLUS_POTION_IDS.has(id)) godlike += amount;
  }
  if (total === 0) return state;
  return bumpNpcQuestStats(state, {
    potionsCollected: total,
    specialPotionsCollected: special,
    godlikePotionsCollected: godlike,
  });
}

export function getActiveNpcQuestStep(
  state: PlayerSaveState,
  npcId: NpcQuestLineId
): { step: NpcQuestStepDef | null; completedCount: number; totalCount: number } {
  const line = getNpcQuestLine(npcId);
  const nq = normalizeNpcQuestState(state.npcQuestState);
  const completedCount = Math.min(line.length, Math.max(0, nq.claimedCounts[npcId] ?? 0));
  return {
    step: completedCount < line.length ? line[completedCount] : null,
    completedCount,
    totalCount: line.length,
  };
}

export function getNpcClaimableCount(state: PlayerSaveState, npcId: NpcQuestLineId): number {
  const { step } = getActiveNpcQuestStep(state, npcId);
  if (!step) return 0;
  return getNpcQuestMetricValue(state, step.metric) >= step.target ? 1 : 0;
}

export function claimNpcQuestStep(
  state: PlayerSaveState,
  npcId: NpcQuestLineId,
  nowMs: number = Date.now()
): {
  ok: boolean;
  error?: string;
  stepClaimed?: NpcQuestStepDef;
  unlockedFontName?: string;
  nextState: PlayerSaveState;
} {
  const nq = normalizeNpcQuestState(state.npcQuestState);
  const line = getNpcQuestLine(npcId);
  const idx = nq.claimedCounts[npcId] ?? 0;
  if (idx >= line.length) {
    return { ok: false, error: 'Questline completed.', nextState: state };
  }

  const step = line[idx];
  const currentVal = getNpcQuestMetricValue(state, step.metric);
  if (currentVal < step.target) {
    return { ok: false, error: 'Requirements not met.', nextState: state };
  }

  const nextPotions = { ...state.potions };
  if (step.rewardPotions) {
    for (const [pId, qty] of Object.entries(step.rewardPotions)) {
      const key = pId as PotionId;
      nextPotions[key] = (nextPotions[key] ?? 0) + (qty ?? 0);
    }
  }

  let nextInventory = state.inventory;
  let nextDiscovered = state.discoveredFontIds;
  let unlockedFontName: string | undefined;

  if (step.rewardExclusiveFontId && FONT_BY_ID[step.rewardExclusiveFontId]) {
    const font = FONT_BY_ID[step.rewardExclusiveFontId];
    unlockedFontName = font.name;
    const instanceId = `${font.id}_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    nextInventory = [...state.inventory, { instanceId, fontId: font.id, rolledAt: nowMs, locked: true }];
    if (!nextDiscovered.includes(font.id)) {
      nextDiscovered = [...nextDiscovered, font.id];
    }
  }

  let nextState: PlayerSaveState = {
    ...state,
    coins: state.coins + step.rewardCoins,
    potions: nextPotions,
    inventory: nextInventory,
    discoveredFontIds: nextDiscovered,
    npcQuestState: {
      ...nq,
      claimedCounts: {
        ...nq.claimedCounts,
        [npcId]: idx + 1,
      },
    },
  };

  if (step.rewardCoins > 0) {
    nextState = bumpNpcQuestStats(nextState, { coinsEarned: step.rewardCoins });
  }
  if (step.rewardPotions) {
    nextState = recordPotionsGained(nextState, step.rewardPotions);
  }

  return { ok: true, stepClaimed: step, unlockedFontName, nextState };
}
