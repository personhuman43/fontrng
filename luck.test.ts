import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_ROLL_COOLDOWN_MS,
  STANDARD_SPIN_DURATION_MS,
  calculateRollLuck,
  applyPotionBuff,
  consumeRollBuffs,
  computePlayerStats,
  getRollCooldownMs,
  getRollDurationMs,
  rollFontWithLuck,
} from './luck';
import {
  DAILY_SHOP_EXCLUSIVE_FONTS,
  QUEST_EXCLUSIVE_FONTS,
  FONT_CATALOG,
  FONT_BY_ID,
  WINGDINGS_FONT_ID,
} from './fonts';
import { GEAR_DEFS, POTION_DEFS } from './potionsAndGears';

test('Font catalog has unique rollable fonts, pruned sub-10k pool, valid crafting fonts, and Wingdings at 1 in 2,500,000,000', () => {
  const uniqueIds = new Set(FONT_CATALOG.map((f) => f.id));
  assert.equal(uniqueIds.size, FONT_CATALOG.length, 'Every font ID must be unique');

  const sub10k = FONT_CATALOG.filter((f) => f.rarity < 10_000);
  assert.ok(sub10k.length >= 45 && sub10k.length <= 65, `Expected pruned sub-10k pool (~56), got ${sub10k.length}`);

  // Every font required by any potion or arm gear recipe must exist in the catalog
  for (const potion of Object.values(POTION_DEFS)) {
    for (const req of potion.recipe?.requiredFonts ?? []) {
      assert.ok(FONT_BY_ID[req.fontId], `Missing crafting font ${req.fontId} for potion ${potion.id}`);
    }
  }
  for (const gear of GEAR_DEFS) {
    for (const req of gear.recipe.requiredFonts ?? []) {
      assert.ok(FONT_BY_ID[req.fontId], `Missing crafting font ${req.fontId} for gear ${gear.id}`);
    }
  }

  const wingdings = FONT_BY_ID[WINGDINGS_FONT_ID];
  assert.ok(wingdings, 'Wingdings must exist in catalog');
  assert.equal(wingdings.rarity, 2_500_000_000);
  const maxRarity = Math.max(...FONT_CATALOG.map((f) => f.rarity));
  assert.equal(maxRarity, 2_500_000_000, 'Wingdings must be the rarest font');
});

test('Exact luck formula: (((Base Luck) * Bonus roll multiplier) + Special Luck) * VIP multiplier', () => {
  // Normal roll (not 10th), no special luck, no VIP
  const r1 = calculateRollLuck({ baseLuck: 2.5, rollNumber: 7, specialLuck: 0, vipOwned: false });
  assert.equal(r1.bonusRollMultiplier, 1);
  assert.equal(r1.vipMultiplier, 1.0);
  assert.equal(r1.finalLuck, 2.5);

  // 10th roll triggers 2x bonus multiplier on base luck BEFORE adding special luck
  const r10 = calculateRollLuck({ baseLuck: 3.0, rollNumber: 10, specialLuck: 10_000, vipOwned: false });
  assert.equal(r10.isBonusRoll, true);
  assert.equal(r10.bonusRollMultiplier, 2);
  assert.equal(r10.finalLuck, 3.0 * 2 + 10_000);

  // 20th roll with VIP (1.2x final multiplier) and Deity (+400,000 special luck)
  const r20Vip = calculateRollLuck({ baseLuck: 5.0, rollNumber: 20, specialLuck: 400_000, vipOwned: true });
  assert.equal(r20Vip.finalLuck, ((5.0 * 2) + 400_000) * 1.2);
});

test('Different Fortune potions cannot be used together, and different Haste potions cannot be used together', () => {
  const now = 1_000_000;
  const step1 = applyPotionBuff([], 'fortune_1', now);
  assert.equal(step1.ok, true);

  // Trying Fortune II while Fortune I is active must be rejected
  const step2 = applyPotionBuff(step1.activeBuffs, 'fortune_2', now + 1000);
  assert.equal(step2.ok, false);
  assert.match(step2.error ?? '', /Fortune potions cannot be used together/i);

  // Haste I CAN be used alongside Fortune I
  const step3 = applyPotionBuff(step1.activeBuffs, 'haste_1', now + 2000);
  assert.equal(step3.ok, true);

  // Trying Haste III while Haste I is active must be rejected
  const step4 = applyPotionBuff(step3.activeBuffs, 'haste_3', now + 3000);
  assert.equal(step4.ok, false);
  assert.match(step4.error ?? '', /Haste potions cannot be used together/i);
});

test('Godlike potions (Hades, Poseidon, Zeus) match exact stats and 4-hour duration', () => {
  assert.equal(POTION_DEFS.hades_potion.durationSec, 14_400);
  assert.equal(POTION_DEFS.hades_potion.baseLuckBonus, 3);
  assert.equal(POTION_DEFS.hades_potion.rollSpeedBonus, -0.1);

  assert.equal(POTION_DEFS.poseidon_potion.durationSec, 14_400);
  assert.equal(POTION_DEFS.poseidon_potion.baseLuckBonus, -0.25);
  assert.equal(POTION_DEFS.poseidon_potion.rollSpeedBonus, 0.75);

  assert.equal(POTION_DEFS.zeus_potion.durationSec, 14_400);
  assert.equal(POTION_DEFS.zeus_potion.baseLuckBonus, 2.5);
  assert.equal(POTION_DEFS.zeus_potion.rollSpeedBonus, 0.35);

  // Deity recipe requires all 3 Godlike potions + 600 Luck potions
  assert.equal(POTION_DEFS.deity_potion.specialLuckBonus, 400_000);
  assert.equal(POTION_DEFS.deity_potion.recipe?.potions.hades_potion, 1);
  assert.equal(POTION_DEFS.deity_potion.recipe?.potions.poseidon_potion, 1);
  assert.equal(POTION_DEFS.deity_potion.recipe?.potions.zeus_potion, 1);
  assert.equal(POTION_DEFS.deity_potion.recipe?.potions.luck_potion, 600);
});

test('Special luck 1-roll potions consume on roll and Warp potion decrements from 2,000 rolls', () => {
  const now = 2_000_000;
  let buffs = applyPotionBuff([], 'divine_potion', now).activeBuffs;
  buffs = applyPotionBuff(buffs, 'warp_potion', now).activeBuffs;

  const statsBefore = computePlayerStats({ activeBuffs: buffs, vipOwned: true, nowMs: now }, 10);
  // Base 1.0 * 2 (10th roll) + 100,000 Divine = 100,002 * 1.2 VIP = 120,002.4
  assert.ok(Math.abs(statsBefore.luck.finalLuck - 120_002.4) < 0.001);
  assert.equal(statsBefore.rollSpeedMultiplier, 101.0); // 1.0 base + 100.0 (+10,000%)

  const after1Roll = consumeRollBuffs(buffs, now + 500);
  assert.equal(after1Roll.length, 1, 'Divine 1-roll potion should be consumed');
  assert.equal(after1Roll[0].potionId, 'warp_potion');
  assert.equal(after1Roll[0].remainingRolls, 1_999);
});

test('Roll Speed affects Roll Cooldown, while slot spin animation speed stays constant (or 0ms with Quick Roll)', () => {
  // Slot spin duration is unchanged regardless of roll speed multiplier
  assert.equal(getRollDurationMs(1.0, false), STANDARD_SPIN_DURATION_MS);
  assert.equal(getRollDurationMs(101.0, false), STANDARD_SPIN_DURATION_MS);
  assert.equal(getRollDurationMs(0.9, false), STANDARD_SPIN_DURATION_MS);
  assert.equal(getRollDurationMs(1.0, true), 0);

  // Roll cooldown scales inversely with rollSpeedMultiplier
  assert.equal(getRollCooldownMs(1.0), BASE_ROLL_COOLDOWN_MS);
  assert.ok(getRollCooldownMs(0.9) > getRollCooldownMs(1.0), 'Hades (-10% speed) increases roll cooldown');
  assert.ok(getRollCooldownMs(1.5) < getRollCooldownMs(1.0), 'Haste III (+50% speed) decreases roll cooldown');
  assert.ok(getRollCooldownMs(101.0) < getRollCooldownMs(1.5), 'Warp (+10,000% speed) shrinks cooldown to minimum');
});

test('Exclusive Daily-Shop and Questline fonts exist in catalog but never roll from rollFontWithLuck', () => {
  assert.ok(DAILY_SHOP_EXCLUSIVE_FONTS.length >= 6);
  assert.equal(QUEST_EXCLUSIVE_FONTS.length, 3);
  const exclusiveIds = new Set([
    ...DAILY_SHOP_EXCLUSIVE_FONTS.map((f) => f.id),
    ...QUEST_EXCLUSIVE_FONTS.map((f) => f.id),
  ]);
  for (let i = 0; i < 400; i++) {
    const rolled = rollFontWithLuck(1_000_000);
    assert.equal(exclusiveIds.has(rolled.id), false, `Exclusive font ${rolled.id} must not roll`);
  }
});
