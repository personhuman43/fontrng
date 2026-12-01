import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialPlayerState,
  shouldAutoKeepFont,
  shouldPlayCutsceneForFont,
  DISABLE_ALL_CUTSCENES_RARITY,
  getNextStorageUpgradeCost,
  craftPotion,
  craftGear,
  depositInventoryFontsToRecipe,
  tryAutoAddRolledFont,
  claimDailyLogin,
  claimQuestReward,
  claimNpcQuestWithWeekly,
  incrementQuestMetric,
  resolveMapCollision,
  MAP_BOXES,
  MAP_NPCS,
  MAP_SIZE,
  SPAWN_POINT,
  isPointClearOfBoxes,
} from './engine';
import { FONT_BY_ID } from './fonts';
import { WEEKLY_QUESTS, WEEKLY_QUEST_CATEGORIES } from './potionsAndGears';
import {
  MAP_STATIONS,
  MEMORY_MATCH_CARD_COUNT,
  MEMORY_MATCH_COOLDOWN_MS,
  completeTypewriterSprint,
  createInitialActivityState,
  createMemoryMatchDeck,
  getDailyShopOfferings,
  grantMemoryPairReward,
  normalizeActivityState,
  purchaseDailyShopOffer,
  tossCoinInFountain,
} from './activities';
import {
  HORACIO_QUESTS,
  MICHAEL_QUESTS,
  VINCENT_QUESTS,
  bumpNpcQuestStats,
  claimNpcQuestStep,
  getActiveNpcQuestStep,
} from './npcQuestlines';
import { isInappropriateUsername, validateUsername } from './usernameModeration';

test('Auto-roll defaults to deleting fonts more common than 1 in 1,000 and respects per-font overrides', () => {
  const state = createInitialPlayerState('u1', 'Tester');
  assert.equal(state.autoRollSettings.autoDeleteBelowRarity, 1_000);
  assert.equal(state.autoRollSettings.rollDisplayDuringAutoQuick, 'full');
  assert.equal(state.storageCapacity, 20);

  const arial = FONT_BY_ID['arial']; // 1 in 3
  const playfair = FONT_BY_ID['playfair_display']; // 1 in 1,000
  assert.equal(shouldAutoKeepFont(arial, state.autoRollSettings), false);
  assert.equal(shouldAutoKeepFont(playfair, state.autoRollSettings), true);

  // Override Arial to keep and Playfair to delete
  const customSettings = {
    ...state.autoRollSettings,
    fontOverrides: { arial: 'keep' as const, playfair_display: 'delete' as const },
  };
  assert.equal(shouldAutoKeepFont(arial, customSettings), true);
  assert.equal(shouldAutoKeepFont(playfair, customSettings), false);
});

test('Cutscene minimum rarity disables 3D cutscenes below configured threshold and enforces 1 in 1,000 floor', () => {
  const state = createInitialPlayerState('u_cut', 'Director');
  const playfair = FONT_BY_ID['playfair_display']; // 1 in 1,000
  const cinzelDec = FONT_BY_ID['cinzel_decorative']; // 1 in 100,000
  const wingdings = FONT_BY_ID['wingdings']; // 1 in 2,500,000,000
  const arial = FONT_BY_ID['arial']; // 1 in 3

  assert.equal(shouldPlayCutsceneForFont(arial, state.autoRollSettings), false);
  assert.equal(shouldPlayCutsceneForFont(playfair, state.autoRollSettings), true);

  // Even if cutsceneMinRarity is set below 1,000, floor stays at 1,000
  assert.equal(
    shouldPlayCutsceneForFont(arial, { ...state.autoRollSettings, cutsceneMinRarity: 2 }),
    false
  );

  // Raising threshold to 100,000 disables 1,000 cutscene while keeping >= 100,000
  const highThreshold = { ...state.autoRollSettings, cutsceneMinRarity: 100_000 };
  assert.equal(shouldPlayCutsceneForFont(playfair, highThreshold), false);
  assert.equal(shouldPlayCutsceneForFont(cinzelDec, highThreshold), true);

  // Disabling all cutscenes suppresses even Wingdings
  const allOff = { ...state.autoRollSettings, cutsceneMinRarity: DISABLE_ALL_CUTSCENES_RARITY };
  assert.equal(shouldPlayCutsceneForFont(wingdings, allOff), false);
});

test('Storage upgrades start at 20 slots and scale cost progressively', () => {
  const cost1 = getNextStorageUpgradeCost(20);
  const cost2 = getNextStorageUpgradeCost(25);
  assert.ok(cost1 > 0);
  assert.ok(cost2 > cost1);
});

test('Bob crafting, Jared Deity crafting, and Muhammad arm gear crafting enforce specific font ingredients accurately', () => {
  let state = createInitialPlayerState('u2', 'Crafter');

  // Bob's Fortune I requires specific fonts (2x Georgia, 1x PT Serif) in addition to coins & luck potions
  const failBob = craftPotion(state, 'fortune_1');
  assert.equal(failBob.ok, false);

  state = {
    ...state,
    inventory: [
      ...state.inventory,
      { instanceId: 'g1', fontId: 'georgia', rolledAt: 1 },
      { instanceId: 'g2', fontId: 'georgia', rolledAt: 2 },
      { instanceId: 'p1', fontId: 'pt_serif', rolledAt: 3 },
    ],
  };
  const bobCraft = craftPotion(state, 'fortune_1');
  assert.equal(bobCraft.ok, true);
  assert.equal(bobCraft.nextState.coins, 80);
  assert.equal(bobCraft.nextState.potions.fortune_1, 1);
  assert.equal(bobCraft.nextState.inventory.some((i) => i.fontId === 'georgia'), false);

  // Jared's Deity fails without all 3 godlike potions + 600 luck potions + 100x System Sans + 1x Cinzel Decorative + 1x Uncial Antiqua
  const failDeity = craftPotion(bobCraft.nextState, 'deity_potion');
  assert.equal(failDeity.ok, false);

  // Provide exact Deity ingredients (100x System Sans deposited via recipeProgress + rare fonts in bag)
  state = {
    ...state,
    coins: 50_000,
    potions: {
      hades_potion: 1,
      poseidon_potion: 1,
      zeus_potion: 1,
      luck_potion: 600,
    },
    recipeProgress: {
      deity_potion: { system_sans: 100 },
    },
    inventory: [
      ...state.inventory,
      { instanceId: 'leg_1', fontId: 'cinzel_decorative', rolledAt: Date.now() },
      { instanceId: 'leg_2', fontId: 'uncial_antiqua', rolledAt: Date.now() },
    ],
  };
  const passDeity = craftPotion(state, 'deity_potion');
  assert.equal(passDeity.ok, true);
  assert.equal(passDeity.nextState.potions.deity_potion, 1);
  assert.equal(passDeity.nextState.potions.luck_potion, 0);
  assert.equal(passDeity.nextState.recipeProgress.deity_potion, undefined);

  // Muhammad arm gear crafting (Ink Nib Bracer needs 3x Open Sans + 2x Lato)
  const gearReady = {
    ...createInitialPlayerState('u3', 'Smith'),
    coins: 300,
    potions: { luck_potion: 3, speed_potion: 2 },
    inventory: [
      { instanceId: 'os1', fontId: 'open_sans', rolledAt: 1 },
      { instanceId: 'os2', fontId: 'open_sans', rolledAt: 2 },
      { instanceId: 'os3', fontId: 'open_sans', rolledAt: 3 },
      { instanceId: 'l1', fontId: 'lato', rolledAt: 4 },
      { instanceId: 'l2', fontId: 'lato', rolledAt: 5 },
    ],
  };
  const forged = craftGear(gearReady, 'ink_nib_bracer');
  assert.equal(forged.ok, true);
  assert.ok(forged.nextState.ownedGearIds.includes('ink_nib_bracer'));
  assert.equal(forged.nextState.leftArmGearId, 'ink_nib_bracer');
});

test('Auto-Add diverts rolled recipe fonts into recipeProgress up to target count and deposit moves bag fonts', () => {
  let state = createInitialPlayerState('u_auto', 'AutoAdder');
  state = {
    ...state,
    autoAddRecipeId: 'fortune_1', // needs 2x georgia, 1x pt_serif
    inventory: [
      ...state.inventory,
      { instanceId: 'bg1', fontId: 'georgia', rolledAt: 1 },
      { instanceId: 'locked_pt', fontId: 'pt_serif', rolledAt: 2, locked: true },
    ],
  };

  // Manual deposit takes unlocked georgia, leaves locked pt_serif in bag
  const deposited = depositInventoryFontsToRecipe(state, 'fortune_1');
  assert.equal(deposited.addedCount, 1);
  state = deposited.nextState;
  assert.equal(state.recipeProgress.fortune_1?.georgia, 1);
  assert.equal(state.inventory.some((i) => i.instanceId === 'bg1'), false);
  assert.equal(state.inventory.some((i) => i.instanceId === 'locked_pt'), true);

  // Auto-Add accepts 2nd georgia
  const add2 = tryAutoAddRolledFont(state, FONT_BY_ID['georgia']);
  assert.equal(add2.added, true);
  assert.equal(add2.newCount, 2);
  assert.equal(add2.targetCount, 2);
  state = add2.nextState;

  // 3rd georgia is NOT auto-added once target 2/2 is met
  const add3 = tryAutoAddRolledFont(state, FONT_BY_ID['georgia']);
  assert.equal(add3.added, false);

  // Unrelated font is NOT auto-added
  const unrelated = tryAutoAddRolledFont(state, FONT_BY_ID['arial']);
  assert.equal(unrelated.added, false);

  // Auto-Add accepts 1st pt_serif
  const addPt = tryAutoAddRolledFont(state, FONT_BY_ID['pt_serif']);
  assert.equal(addPt.added, true);
  state = addPt.nextState;

  // Can now craft Fortune I solely from deposited recipeProgress fonts (plus coins & luck potions)
  const crafted = craftPotion(state, 'fortune_1');
  assert.equal(crafted.ok, true);
  assert.equal(crafted.nextState.potions.fortune_1, 1);
  assert.equal(crafted.nextState.recipeProgress.fortune_1, undefined);
});

test('Daily login awards coins once per UTC day and blocks duplicate claim same day', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  const initial = createInitialPlayerState('u4', 'DailyPlayer');
  const first = claimDailyLogin(initial, now);
  assert.equal(first.ok, true);
  assert.ok(first.nextState.coins > initial.coins);

  const second = claimDailyLogin(first.nextState, now);
  assert.equal(second.ok, false);
});

test('Map spawn point is clear of boxes and circle-vs-AABB collision keeps black dot outside boxes', () => {
  assert.equal(isPointClearOfBoxes(SPAWN_POINT.x, SPAWN_POINT.y), true);
  const box = MAP_BOXES[0];
  const pushed = resolveMapCollision(box.x + 2, box.y + box.h / 2, 11);
  assert.ok(pushed.x <= box.x - 10.9, 'Player dot should be pushed cleanly outside left edge of box');
});

test('Username moderation blocks profanity, slurs, leetspeak, and spaced evasion without false positives', () => {
  assert.equal(isInappropriateUsername('fuck'), true);
  assert.equal(isInappropriateUsername('f.u.c.k'), true);
  assert.equal(isInappropriateUsername('sh1thead'), true);
  assert.equal(isInappropriateUsername('a$$hole'), true);
  assert.equal(isInappropriateUsername('a s s'), true);
  assert.equal(validateUsername('n1gg3r').ok, false);

  assert.equal(validateUsername('Cassie').ok, true);
  assert.equal(validateUsername('Assistant').ok, true);
  assert.equal(validateUsername('Dickens').ok, true);
  assert.equal(validateUsername('ClassyFont').ok, true);
  assert.equal(validateUsername('HelloWorld_99').ok, true);
});

test('Memory Match deck has 20 cards forming 10 pairs and grants coin/potion rewards', () => {
  const deck = createMemoryMatchDeck();
  assert.equal(deck.length, MEMORY_MATCH_CARD_COUNT);
  const counts = new Map<string, number>();
  for (const card of deck) {
    counts.set(card.pairKey, (counts.get(card.pairKey) ?? 0) + 1);
  }
  assert.equal(counts.size, 10);
  for (const c of counts.values()) {
    assert.equal(c, 2);
  }

  let state = createInitialPlayerState('u_mm', 'Matcher');
  const startCoins = state.coins;
  state = grantMemoryPairReward(state, {
    pairKey: 'coins_100',
    label: '+100 Coins',
    kind: 'coins',
    coins: 100,
    color: '#F59E0B',
  });
  assert.equal(state.coins, startCoins + 100);
  state = grantMemoryPairReward(state, {
    pairKey: 'popping',
    label: 'Popping Potion',
    kind: 'potion',
    potionId: 'popping_potion',
    qty: 1,
    color: '#F43F5E',
  });
  assert.equal(state.potions.popping_potion, 1);
});

test('Daily Shop deterministically offers 2 exclusive fonts + 3 potions per UTC day and enforces single daily purchase', () => {
  const offersA = getDailyShopOfferings('2026-11-30');
  const offersB = getDailyShopOfferings('2026-11-30');
  assert.deepEqual(
    offersA.map((o) => o.offerId),
    offersB.map((o) => o.offerId)
  );
  assert.equal(offersA.filter((o) => o.kind === 'font').length, 2);
  assert.equal(offersA.filter((o) => o.kind === 'potion').length, 3);
  assert.ok(offersA.filter((o) => o.kind === 'font').every((o) => o.font?.shopExclusive));

  const fontOffer = offersA.find((o) => o.kind === 'font')!;
  const state = { ...createInitialPlayerState('u_ds', 'Shopper'), coins: 200_000 };
  const buy1 = purchaseDailyShopOffer(state, fontOffer.offerId, '2026-11-30', 1_000);
  assert.equal(buy1.ok, true);
  assert.ok(buy1.nextState.inventory.some((i) => i.fontId === fontOffer.font!.id));

  // Duplicate same-day purchase fails
  const buy2 = purchaseDailyShopOffer(buy1.nextState, fontOffer.offerId, '2026-11-30', 2_000);
  assert.equal(buy2.ok, false);
});

test('Typewriter Sprint and Ink Fountain grant rewards and enforce cooldowns', () => {
  const state = { ...createInitialPlayerState('u_act', 'Explorer'), coins: 100 };
  const startSpeed = state.potions.speed_potion ?? 0;
  const tw = completeTypewriterSprint(state, 12, 50_000);
  assert.equal(tw.coinsEarned, 72);
  assert.equal(tw.bonusSpeedPotion, true);
  assert.equal(tw.nextState.activityState.typewriterBestScore, 12);
  assert.equal(tw.nextState.potions.speed_potion, startSpeed + 1);

  const toss1 = tossCoinInFountain(tw.nextState, 100_000, () => 0.5);
  assert.equal(toss1.ok, true);
  const tossCooldown = tossCoinInFountain(toss1.nextState, 105_000, () => 0.5);
  assert.equal(tossCooldown.ok, false);
});

test('Memory Match cooldown is 3 hours and 5x map (8000x8000) holds all 6 NPCs and stations cleanly', () => {
  assert.equal(MEMORY_MATCH_COOLDOWN_MS, 3 * 60 * 60 * 1000);
  assert.equal(MAP_SIZE, 8000);
  assert.equal(SPAWN_POINT.x, 4000);
  assert.equal(SPAWN_POINT.y, 4000);

  const npcIds = MAP_NPCS.map((n) => n.id);
  for (const requiredId of ['bob', 'jared', 'muhammad', 'horacio', 'michael', 'vincent'] as const) {
    assert.ok(npcIds.includes(requiredId), `Missing NPC ${requiredId}`);
  }

  for (const npc of MAP_NPCS) {
    assert.ok(npc.x > 100 && npc.x < MAP_SIZE - 100);
    assert.ok(npc.y > 100 && npc.y < MAP_SIZE - 100);
    for (const box of MAP_BOXES) {
      const overlaps =
        npc.x >= box.x - 40 &&
        npc.x <= box.x + box.w + 40 &&
        npc.y >= box.y - 40 &&
        npc.y <= box.y + box.h + 40;
      assert.equal(overlaps, false, `NPC ${npc.id} should not overlap box ${box.id}`);
    }
  }

  for (const st of MAP_STATIONS) {
    assert.ok(st.x > 100 && st.x < MAP_SIZE - 100);
    assert.ok(st.y > 100 && st.y < MAP_SIZE - 100);
  }
});

test('Horacio, Michael, and Vincent questlines have 40-75 exponentially scaling quests and grant exclusive fonts at the end', () => {
  const lines = [
    { id: 'horacio' as const, steps: HORACIO_QUESTS, expectedFont: 'horacio_sovereign' },
    { id: 'michael' as const, steps: MICHAEL_QUESTS, expectedFont: 'michael_elixir' },
    { id: 'vincent' as const, steps: VINCENT_QUESTS, expectedFont: 'vincent_omnis' },
  ];

  for (const { id, steps, expectedFont } of lines) {
    assert.ok(steps.length >= 40 && steps.length <= 75, `${id} must have 40-75 quests, got ${steps.length}`);
    assert.equal(steps[steps.length - 1].rewardExclusiveFontId, expectedFont);
    assert.ok(FONT_BY_ID[expectedFont]?.questExclusive, `${expectedFont} must exist as questExclusive`);

    // Verify exponential progression: per-metric targets strictly increase and coin rewards increase
    const lastTargetByMetric = new Map<string, number>();
    let prevCoins = 0;
    for (const s of steps) {
      const prevMetricTarget = lastTargetByMetric.get(s.metric) ?? 0;
      assert.ok(s.target > prevMetricTarget, `${s.id} target (${s.target}) should exceed ${prevMetricTarget}`);
      lastTargetByMetric.set(s.metric, s.target);
      assert.ok(s.rewardCoins > prevCoins, `${s.id} rewardCoins (${s.rewardCoins}) should exceed ${prevCoins}`);
      prevCoins = s.rewardCoins;
    }
  }

  // Test claiming step 1 of Horacio (requires 10 rolls)
  let state = createInitialPlayerState('u_nq', 'Quester');
  const blocked = claimNpcQuestStep(state, 'horacio');
  assert.equal(blocked.ok, false);

  state = bumpNpcQuestStats({ ...state, totalRolls: 10 }, { rolls: 10 });
  const claimed1 = claimNpcQuestStep(state, 'horacio');
  assert.equal(claimed1.ok, true);
  assert.equal(getActiveNpcQuestStep(claimed1.nextState, 'horacio').completedCount, 1);

  // Test final step unlocks exclusive font and locks it in inventory
  let nearEnd = {
    ...claimed1.nextState,
    totalRolls: 500_000,
    npcQuestState: {
      ...claimed1.nextState.npcQuestState,
      claimedCounts: {
        ...claimed1.nextState.npcQuestState.claimedCounts,
        horacio: HORACIO_QUESTS.length - 1,
      },
      stats: {
        ...claimed1.nextState.npcQuestState.stats,
        rolls: 500_000,
      },
    },
  };
  const finalClaim = claimNpcQuestStep(nearEnd, 'horacio', 12345);
  assert.equal(finalClaim.ok, true);
  assert.equal(finalClaim.unlockedFontName, 'Horacio Sovereign');
  assert.ok(finalClaim.nextState.discoveredFontIds.includes('horacio_sovereign'));
  const granted = finalClaim.nextState.inventory.find((i) => i.fontId === 'horacio_sovereign');
  assert.ok(granted?.locked);
});

test('Weekly quests have 5 categories of 5 exponentially scaling quests and track all metrics', () => {
  assert.equal(WEEKLY_QUEST_CATEGORIES.length, 5);
  assert.equal(WEEKLY_QUESTS.length, 25);

  for (const cat of WEEKLY_QUEST_CATEGORIES) {
    const catQuests = WEEKLY_QUESTS.filter((q) => q.category === cat.id);
    assert.equal(catQuests.length, 5, `${cat.id} must have 5 quests`);

    const ratio = catQuests[1].target / catQuests[0].target;
    assert.ok(ratio >= 2, `${cat.id} exponential factor must be >= 2`);
    for (let i = 1; i < catQuests.length; i++) {
      assert.equal(
        catQuests[i].target / catQuests[i - 1].target,
        ratio,
        `${catQuests[i].id} must scale exponentially by ${ratio}x`
      );
      assert.ok(
        catQuests[i].rewardCoins > catQuests[i - 1].rewardCoins,
        `${catQuests[i].id} rewardCoins must increase`
      );
    }
  }

  let state = createInitialPlayerState('u_wk', 'WeeklyTester');
  state = incrementQuestMetric(state, 'rolls', 100);
  state = incrementQuestMetric(state, 'mapPickups', 10);
  state = incrementQuestMetric(state, 'potionsDrunk', 5);
  state = incrementQuestMetric(state, 'minigamesPlayed', 2);

  // Claiming a daily quest + an NPC questline step completes 2 quests -> unlocks weekly_quest_1
  state = incrementQuestMetric(state, 'rolls', 25); // satisfies daily_rolls_25
  const dailyClaim = claimQuestReward(state, 'daily_rolls_25');
  assert.equal(dailyClaim.ok, true);
  state = dailyClaim.nextState;
  assert.equal(state.questState.weeklyProgress['weekly_quest_1'], 1);

  state = bumpNpcQuestStats({ ...state, totalRolls: 10 }, { rolls: 10 });
  const npcClaim = claimNpcQuestWithWeekly(state, 'horacio');
  assert.equal(npcClaim.ok, true);
  state = npcClaim.nextState;
  assert.equal(state.questState.weeklyProgress['weekly_quest_1'], 2);

  // Verify tier 1 of all 5 categories is now claimable
  for (const id of [
    'weekly_roll_1',
    'weekly_map_1',
    'weekly_drink_1',
    'weekly_quest_1',
    'weekly_minigame_1',
  ]) {
    const res = claimQuestReward(state, id);
    assert.equal(res.ok, true, `${id} should be claimable`);
    state = res.nextState;
  }
});

test('New player activity state tracks tutorialCompleted accurately', () => {
  const fresh = createInitialActivityState('2026-11-30');
  assert.equal(fresh.tutorialCompleted, false);

  const player = createInitialPlayerState('u_tut', 'Newbie');
  assert.equal(player.activityState.tutorialCompleted, false);
  assert.equal(player.totalRolls, 0);

  const normalizedFalse = normalizeActivityState({});
  assert.equal(normalizedFalse.tutorialCompleted, false);

  const normalizedTrue = normalizeActivityState({ tutorialCompleted: true });
  assert.equal(normalizedTrue.tutorialCompleted, true);
});
