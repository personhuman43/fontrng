export type RarityTier =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Mythic'
  | 'Transcendent'
  | 'Apex';

export type CutsceneArchetype =
  | 'monolith'
  | 'astrolabe'
  | 'spire'
  | 'eclipse'
  | 'tesseract'
  | 'wingdings';

export interface FontDef {
  id: string;
  name: string;
  /** CSS font-family stack */
  family: string;
  /** Google Fonts family query name if loaded from Google Fonts */
  googleFont?: string;
  /** 1 in `rarity` odds (2 up to 2_500_000_000 for Wingdings) */
  rarity: number;
  tier: RarityTier;
  category: 'Sans' | 'Serif' | 'Display' | 'Mono' | 'Handwriting' | 'Gothic' | 'Symbol';
  accentColor: string;
  secondaryColor: string;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: string;
  /** Special visual flavor quote shown in reveals & cutscenes */
  tagline: string;
  /** Deterministic seed for unique 3D cutscene per font >= 1,000 */
  cutsceneSeed: number;
  cutsceneArchetype: CutsceneArchetype;
  /** True for Wingdings to render signature glyphs alongside legible tooltips */
  isSymbolFont?: boolean;
  /** True for fonts sold exclusively in the Daily Shop */
  shopExclusive?: boolean;
  /** True for fonts awarded exclusively from NPC questlines */
  questExclusive?: boolean;
}

export interface OwnedFont {
  instanceId: string;
  fontId: string;
  rolledAt: number;
  locked?: boolean;
}

export type PotionId =
  | 'luck_potion'
  | 'speed_potion'
  | 'fortune_1'
  | 'fortune_2'
  | 'fortune_3'
  | 'haste_1'
  | 'haste_2'
  | 'haste_3'
  | 'popping_potion'
  | 'le_luck_potion'
  | 'divine_potion'
  | 'hades_potion'
  | 'poseidon_potion'
  | 'zeus_potion'
  | 'deity_potion'
  | 'warp_potion';

export type PotionExclusiveGroup = 'fortune' | 'haste' | 'godlike_hades' | 'godlike_poseidon' | 'godlike_zeus' | 'none';

export interface RecipeFontRequirement {
  fontId: string;
  count: number;
}

export interface CraftingRecipe {
  coins: number;
  potions: Partial<Record<PotionId, number>>;
  /** Requires sacrificing specific fonts */
  requiredFonts?: RecipeFontRequirement[];
}

export interface PotionDef {
  id: PotionId;
  name: string;
  source: 'map' | 'bob' | 'jared';
  description: string;
  color: string;
  accentColor: string;
  baseLuckBonus: number;
  specialLuckBonus: number;
  /** Roll speed bonus as decimal (e.g., 0.25 = +25%, -0.10 = -10%, 100 = +10,000%) */
  rollSpeedBonus: number;
  /** Duration in seconds for timed buffs */
  durationSec?: number;
  /** Number of rolls for roll-based buffs (1 for special luck, 2000 for Warp) */
  rollCount?: number;
  exclusiveGroup: PotionExclusiveGroup;
  recipe?: CraftingRecipe;
}

export interface ActiveBuff {
  id: string;
  potionId: PotionId;
  name: string;
  color: string;
  baseLuckBonus: number;
  specialLuckBonus: number;
  rollSpeedBonus: number;
  exclusiveGroup: PotionExclusiveGroup;
  /** Timestamp in ms when timed buff expires */
  expiresAt?: number;
  /** Remaining rolls for roll-based buffs */
  remainingRolls?: number;
}

export interface GearDef {
  id: string;
  name: string;
  tier: number;
  description: string;
  color: string;
  baseLuckBonus: number;
  /** Decimal bonus, e.g., 0.15 = +15% roll speed */
  rollSpeedBonus: number;
  recipe: CraftingRecipe;
}

export type QuestMetric =
  | 'rolls'
  | 'mapPickups'
  | 'potionsCrafted'
  | 'rareRolls'
  | 'uniqueDiscovered'
  | 'potionsDrunk'
  | 'questsCompleted'
  | 'minigamesPlayed';

export type WeeklyQuestCategory =
  | 'rolling'
  | 'map_items'
  | 'potions'
  | 'quests_completed'
  | 'minigames';

export interface QuestDef {
  id: string;
  period: 'daily' | 'weekly';
  category?: WeeklyQuestCategory;
  tier?: number;
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  rewardCoins: number;
  rewardPotions: Partial<Record<PotionId, number>>;
}

export interface QuestState {
  lastDailyLoginDate: string; // YYYY-MM-DD
  loginStreak: number;
  dailyDate: string; // YYYY-MM-DD
  weeklyKey: string; // YYYY-Www
  dailyProgress: Record<string, number>;
  dailyClaimed: Record<string, boolean>;
  weeklyProgress: Record<string, number>;
  weeklyClaimed: Record<string, boolean>;
}

export type FontAutoRule = 'default' | 'keep' | 'delete';

export type AutoQuickRollDisplayMode = 'full' | 'minimized' | 'hidden';

export interface AutoRollSettings {
  /** Delete fonts with rarity < autoDeleteBelowRarity (default: 1000) */
  autoDeleteBelowRarity: number;
  /** Per-font overrides */
  fontOverrides: Record<string, FontAutoRule>;
  /** Automatically equip newly kept fonts if rarer than currently equipped */
  autoEquipRarer: boolean;
  /** Minimum rarity to play 3D cutscene (cannot be lower than 1000) */
  cutsceneMinRarity: number;
  /** Display mode for rolled fonts while Auto-Roll or Quick Roll is active */
  rollDisplayDuringAutoQuick?: AutoQuickRollDisplayMode;
}

export interface ActivityState {
  memoryMatchLastPlayedAt: number;
  typewriterLastPlayedAt: number;
  typewriterBestScore: number;
  fountainLastUsedAt: number;
  dailyShopDate: string; // YYYY-MM-DD
  dailyShopPurchasedIds: string[];
  discoveredEasterEggs: string[];
  tutorialCompleted?: boolean;
}

export type NpcQuestLineId = 'horacio' | 'michael' | 'vincent';

export type NpcQuestMetric =
  | 'rolls'
  | 'rare100Rolls'
  | 'rare1kRolls'
  | 'rare10kRolls'
  | 'rare100kRolls'
  | 'rare1mRolls'
  | 'rare10mRolls'
  | 'rare100mRolls'
  | 'potionsCollected'
  | 'potionsCrafted'
  | 'potionsDrunk'
  | 'specialPotionsCollected'
  | 'godlikePotionsCollected'
  | 'deityPotionsCrafted'
  | 'mapPickups'
  | 'coinsEarned'
  | 'gearsOwned'
  | 'uniqueDiscovered'
  | 'memoryPairsMatched'
  | 'typewriterWords'
  | 'fountainTosses'
  | 'dailyShopBuys'
  | 'fontsSalvaged';

export interface NpcQuestStepDef {
  id: string;
  npcId: NpcQuestLineId;
  step: number;
  label: string;
  metric: NpcQuestMetric;
  target: number;
  rewardCoins: number;
  rewardPotions?: Partial<Record<PotionId, number>>;
  rewardExclusiveFontId?: string;
}

export interface NpcQuestStats {
  rolls: number;
  rare100Rolls: number;
  rare1kRolls: number;
  rare10kRolls: number;
  rare100kRolls: number;
  rare1mRolls: number;
  rare10mRolls: number;
  rare100mRolls: number;
  potionsCollected: number;
  potionsCrafted: number;
  potionsDrunk: number;
  specialPotionsCollected: number;
  godlikePotionsCollected: number;
  deityPotionsCrafted: number;
  mapPickups: number;
  coinsEarned: number;
  memoryPairsMatched: number;
  typewriterWords: number;
  fountainTosses: number;
  dailyShopBuys: number;
  fontsSalvaged: number;
}

export interface NpcQuestState {
  claimedCounts: Record<NpcQuestLineId, number>;
  stats: NpcQuestStats;
}

export interface PlayerSaveState {
  uid: string;
  username: string;
  equippedFontId: string;
  coins: number;
  totalRolls: number;
  storageCapacity: number;
  vipOwned: boolean;
  quickRollOwned: boolean;
  quickRollEnabled: boolean;
  inventory: OwnedFont[];
  discoveredFontIds: string[];
  potions: Partial<Record<PotionId, number>>;
  ownedGearIds: string[];
  leftArmGearId: string;
  rightArmGearId: string;
  activeBuffs: ActiveBuff[];
  questState: QuestState;
  autoRollSettings: AutoRollSettings;
  /** Deposited font counts per recipe ID */
  recipeProgress: Record<string, Record<string, number>>;
  /** Recipe ID currently targeted by Auto-Add during Auto-Roll */
  autoAddRecipeId: string | null;
  /** Persistent state for map mini-games, daily shop, and easter eggs */
  activityState: ActivityState;
  /** Persistent progress for Horacio, Michael, and Vincent questlines */
  npcQuestState: NpcQuestState;
}

export interface MapBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface NpcDef {
  id: 'jared' | 'bob' | 'muhammad' | 'michael' | 'horacio' | 'vincent';
  name: string;
  role: string;
  blurb: string;
  x: number;
  y: number;
  color: string;
  radius: number;
}

export interface MapSpawn {
  id: string;
  kind: 'coin' | 'luck_potion' | 'speed_potion';
  x: number;
  y: number;
  amount: number;
  createdAt: number;
}

export interface RemotePlayer {
  id: string;
  username: string;
  equippedFontId: string;
  x: number;
  y: number;
  vipOwned: boolean;
  leftArmGearId?: string;
  rightArmGearId?: string;
}

export interface ServerRoomInfo {
  id: string;
  name: string;
  playerCount: number;
  maxPlayers: number;
}

export interface GlobalAnnouncement {
  id: string;
  username: string;
  fontId: string;
  fontName: string;
  rarity: number;
  timestamp: number;
}

export type MapStationKind =
  | 'memory_match'
  | 'daily_shop'
  | 'typewriter_sprint'
  | 'wishing_fountain';

export interface MapStationDef {
  id: MapStationKind;
  name: string;
  x: number;
  y: number;
  color: string;
  radius: number;
  glyph: string;
}

export interface EasterEggDef {
  id: string;
  glyph: string;
  x: number;
  y: number;
  color: string;
}
