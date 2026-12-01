import React from 'react';
import { X, FlaskConical, Shield, Package, ScrollText, Check, Lock } from 'lucide-react';
import {
  BOB_POTIONS,
  GEAR_DEFS,
  JARED_POTIONS,
  POTION_DEFS,
  POTION_PACKS,
} from '../game/potionsAndGears';
import { checkCraftingRecipe } from '../game/engine';
import { formatRarity, getFontById } from '../game/fonts';
import {
  getActiveNpcQuestStep,
  getNpcQuestLine,
  getNpcQuestMetricValue,
} from '../game/npcQuestlines';
import type {
  CraftingRecipe,
  NpcDef,
  NpcQuestLineId,
  PlayerSaveState,
  PotionId,
} from '../game/types';

interface NpcModalProps {
  npc: NpcDef;
  state: PlayerSaveState;
  onClose: () => void;
  onCraftPotion: (potionId: PotionId) => void;
  onCraftGear: (gearId: string) => void;
  onEquipGear: (slot: 'left' | 'right', gearId: string) => void;
  onBuyPotionPack: (packId: string) => void;
  onDepositRecipeFonts: (recipeId: string) => void;
  onToggleAutoAdd: (recipeId: string) => void;
  onClaimNpcQuest: (npcId: NpcQuestLineId) => void;
}

function hasDepositableFonts(
  state: PlayerSaveState,
  recipeId: string,
  recipe: CraftingRecipe
): boolean {
  if (!recipe.requiredFonts || recipe.requiredFonts.length === 0) return false;
  const progressMap = (state.recipeProgress ?? {})[recipeId] ?? {};
  for (const req of recipe.requiredFonts) {
    const deposited = progressMap[req.fontId] ?? 0;
    if (deposited >= req.count) continue;
    if (state.inventory.some((i) => !i.locked && i.fontId === req.fontId)) {
      return true;
    }
  }
  return false;
}

function RecipeSummary({
  recipeId,
  recipe,
  state,
}: {
  recipeId: string;
  recipe: CraftingRecipe;
  state: PlayerSaveState;
}) {
  const progressMap = (state.recipeProgress ?? {})[recipeId] ?? {};
  return (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-num text-[#52525B]">
      <span className={state.coins >= recipe.coins ? 'text-emerald-700' : 'text-rose-700'}>
        {recipe.coins.toLocaleString()} Coins
      </span>
      {Object.entries(recipe.potions).map(([pId, qty]) => {
        const needed = qty ?? 0;
        const owned = state.potions[pId as PotionId] ?? 0;
        const name = POTION_DEFS[pId as PotionId]?.name ?? pId;
        return (
          <span key={pId} className={owned >= needed ? 'text-emerald-700' : 'text-rose-700'}>
            {owned}/{needed} {name}
          </span>
        );
      })}
      {recipe.requiredFonts?.map((req) => {
        const font = getFontById(req.fontId);
        const deposited = Math.min(req.count, Math.max(0, progressMap[req.fontId] ?? 0));
        const bagCount = state.inventory.filter(
          (i) => !i.locked && i.fontId === req.fontId
        ).length;
        const totalAvailable = Math.min(req.count, deposited + bagCount);
        const met = deposited + bagCount >= req.count;
        return (
          <span
            key={req.fontId}
            className={met ? 'text-emerald-700' : 'text-rose-700'}
          >
            {totalAvailable}/{req.count}{' '}
            <span style={font.isSymbolFont ? undefined : { fontFamily: font.family }}>
              {font.name}
            </span>
            {deposited > 0 ? ` [${deposited} added]` : ''}
          </span>
        );
      })}
    </div>
  );
}

export const NpcModal: React.FC<NpcModalProps> = ({
  npc,
  state,
  onClose,
  onCraftPotion,
  onCraftGear,
  onEquipGear,
  onBuyPotionPack,
  onDepositRecipeFonts,
  onToggleAutoAdd,
  onClaimNpcQuest,
}) => {
  const potionsForNpc = npc.id === 'bob' ? BOB_POTIONS : npc.id === 'jared' ? JARED_POTIONS : [];
  const isQuestNpc = npc.id === 'horacio' || npc.id === 'michael' || npc.id === 'vincent';
  const questNpcId = isQuestNpc ? (npc.id as NpcQuestLineId) : null;
  const questLine = questNpcId ? getNpcQuestLine(questNpcId) : [];
  const activeQuestInfo = questNpcId ? getActiveNpcQuestStep(state, questNpcId) : null;
  const finalStep = questLine.length > 0 ? questLine[questLine.length - 1] : null;
  const finalFont =
    finalStep?.rewardExclusiveFontId ? getFontById(finalStep.rewardExclusiveFontId) : null;

  return (
    <div
      role="dialog"
      aria-label={`${npc.name} — ${npc.role}`}
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
              style={{ backgroundColor: npc.color }}
            >
              {npc.name[0]}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#111111]">
                  {npc.name} · {npc.role}
                </h2>
                {activeQuestInfo && (
                  <span className="text-xs font-mono-num font-bold px-2 py-0.5 rounded bg-[#F4F1EA] border border-[#111111]/12 text-[#111111]">
                    {activeQuestInfo.completedCount}/{activeQuestInfo.totalCount}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${npc.name} dialog`}
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Resource bar */}
        <div className="px-5 py-2.5 bg-[#F4F1EA] border-b border-[#111111]/10 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono-num text-[#3F3F46]">
          <span>
            Coins: <strong className="text-amber-700">{Math.round(state.coins).toLocaleString()}</strong>
          </span>
          <span>
            Luck Potions: <strong className="text-emerald-700">{state.potions.luck_potion ?? 0}</strong>
          </span>
          <span>
            Speed Potions: <strong className="text-sky-700">{state.potions.speed_potion ?? 0}</strong>
          </span>
          <span>
            Inventory Fonts: <strong className="text-[#111111]">{state.inventory.length}</strong>
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* JARED & BOB POTION CRAFTING */}
          {potionsForNpc.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Potions</span>
              </div>

              <div className="space-y-2.5">
                {potionsForNpc.map((potion) => {
                  const recipe = potion.recipe!;
                  const check = checkCraftingRecipe(state, recipe, potion.id);
                  const ownedQty = state.potions[potion.id] ?? 0;
                  const canDeposit = hasDepositableFonts(state, potion.id, recipe);
                  const isAutoAdd = state.autoAddRecipeId === potion.id;

                  return (
                    <div
                      key={potion.id}
                      className="bg-white border border-[#111111]/14 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: potion.color }}
                          />
                          <h3 className="text-sm font-bold text-[#111111]">{potion.name}</h3>
                          <span className="text-xs font-mono-num text-[#71717A]">Owned: {ownedQty}</span>
                        </div>
                        <p className="text-xs text-[#3F3F46] mt-0.5">{potion.description}</p>
                        <RecipeSummary recipeId={potion.id} recipe={recipe} state={state} />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {recipe.requiredFonts && recipe.requiredFonts.length > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => onDepositRecipeFonts(potion.id)}
                              disabled={!canDeposit}
                              className="px-2.5 py-2 text-xs font-semibold rounded-md bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6] disabled:opacity-35 whitespace-nowrap cursor-pointer"
                            >
                              + Add
                            </button>
                            <button
                              type="button"
                              aria-pressed={isAutoAdd}
                              onClick={() => onToggleAutoAdd(potion.id)}
                              className={`px-2.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                                isAutoAdd
                                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                  : 'bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6]'
                              }`}
                            >
                              {isAutoAdd ? 'Auto-Add: ON' : 'Auto-Add'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onCraftPotion(potion.id)}
                          disabled={!check.canCraft}
                          className="px-4 py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-35 whitespace-nowrap cursor-pointer"
                        >
                          {check.canCraft ? 'Craft Potion' : 'Need Materials'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BOB ALSO OFFERS FAST POTION SUPPLY PACKS FOR COINS */}
          {npc.id === 'bob' && (
            <div className="space-y-3 pt-2 border-t border-[#111111]/12">
              <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
                <Package className="w-3.5 h-3.5" />
                <span>Potion Packs</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {POTION_PACKS.map((pack) => {
                  const canAfford = state.coins >= pack.costCoins;
                  return (
                    <div
                      key={pack.id}
                      className="bg-white border border-[#111111]/14 rounded-lg p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="font-bold text-sm text-[#111111]">{pack.name}</div>
                        <p className="text-xs text-[#52525B] mt-0.5">{pack.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuyPotionPack(pack.id)}
                        disabled={!canAfford}
                        className="w-full py-2 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-35 cursor-pointer"
                      >
                        Buy for {pack.costCoins.toLocaleString()} Coins
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MUHAMMAD'S ARM GEARS */}
          {npc.id === 'muhammad' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
                <Shield className="w-3.5 h-3.5" />
                <span>Arm Gears</span>
              </div>

              <div className="space-y-2.5">
                {GEAR_DEFS.map((gear) => {
                  const owned = state.ownedGearIds.includes(gear.id);
                  const check = checkCraftingRecipe(state, gear.recipe, gear.id);
                  const canDeposit = !owned && hasDepositableFonts(state, gear.id, gear.recipe);
                  const isAutoAdd = state.autoAddRecipeId === gear.id;
                  const onLeft = state.leftArmGearId === gear.id;
                  const onRight = state.rightArmGearId === gear.id;

                  return (
                    <div
                      key={gear.id}
                      className="bg-white border border-[#111111]/14 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: gear.color }}
                          />
                          <h3 className="text-sm font-bold text-[#111111]">
                            Tier {gear.tier} · {gear.name}
                          </h3>
                          <span className="text-xs font-mono-num font-semibold text-emerald-700">
                            +{gear.baseLuckBonus} Base Luck · +{Math.round(gear.rollSpeedBonus * 100)}% Speed
                          </span>
                        </div>
                        {!owned && (
                          <RecipeSummary recipeId={gear.id} recipe={gear.recipe} state={state} />
                        )}
                      </div>

                      {owned ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEquipGear('left', onLeft ? '' : gear.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                              onLeft ? 'bg-[#111111] text-white' : 'bg-[#F4F1EA] text-[#111111]'
                            }`}
                          >
                            {onLeft ? 'Left Arm ✓' : 'Left Arm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEquipGear('right', onRight ? '' : gear.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                              onRight ? 'bg-[#111111] text-white' : 'bg-[#F4F1EA] text-[#111111]'
                            }`}
                          >
                            {onRight ? 'Right Arm ✓' : 'Right Arm'}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {gear.recipe.requiredFonts && gear.recipe.requiredFonts.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => onDepositRecipeFonts(gear.id)}
                                disabled={!canDeposit}
                                className="px-2.5 py-2 text-xs font-semibold rounded-md bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6] disabled:opacity-35 whitespace-nowrap cursor-pointer"
                              >
                                + Add
                              </button>
                              <button
                                type="button"
                                aria-pressed={isAutoAdd}
                                onClick={() => onToggleAutoAdd(gear.id)}
                                className={`px-2.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                                  isAutoAdd
                                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                    : 'bg-[#F4F1EA] text-[#111111] hover:bg-[#E7E2D6]'
                                }`}
                              >
                                {isAutoAdd ? 'Auto-Add: ON' : 'Auto-Add'}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onCraftGear(gear.id)}
                            disabled={!check.canCraft}
                            className="px-4 py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-35 whitespace-nowrap cursor-pointer"
                          >
                            {check.canCraft ? 'Forge Arm Gear' : 'Need Materials'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {/* HORACIO, MICHAEL, VINCENT PROGRESSIVE QUESTLINES */}
          {questNpcId && activeQuestInfo && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
                <span className="flex items-center gap-2">
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>
                    Quests ({activeQuestInfo.completedCount}/{activeQuestInfo.totalCount})
                  </span>
                </span>
                {finalFont && (
                  <span className="normal-case tracking-normal font-bold text-[#111111]">
                    Final:{' '}
                    <span
                      style={{
                        fontFamily: finalFont.family,
                        color: finalFont.accentColor,
                      }}
                    >
                      {finalFont.name}
                    </span>{' '}
                    ({formatRarity(finalFont.rarity)})
                  </span>
                )}
              </div>

              {activeQuestInfo.step ? (() => {
                const step = activeQuestInfo.step;
                const val = getNpcQuestMetricValue(state, step.metric);
                const pct = Math.min(100, Math.round((val / step.target) * 100));
                const ready = val >= step.target;
                const stepExclusive = step.rewardExclusiveFontId
                  ? getFontById(step.rewardExclusiveFontId)
                  : null;

                return (
                  <div className="bg-white border-2 border-[#111111] rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#71717A]">
                          Quest {step.step} / {activeQuestInfo.totalCount}
                        </div>
                        <div className="text-base font-bold text-[#111111] mt-0.5">
                          {step.label}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onClaimNpcQuest(questNpcId)}
                        disabled={!ready}
                        className="px-4 py-2 text-xs font-bold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-35 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {ready ? 'Claim' : 'In Progress'}
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: npc.color }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono-num text-[#3F3F46]">
                        <span>
                          {Math.min(val, step.target).toLocaleString()} / {step.target.toLocaleString()}
                        </span>
                        <span>{pct}%</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                        +{step.rewardCoins.toLocaleString()} Coins
                      </span>
                      {step.rewardPotions &&
                        Object.entries(step.rewardPotions).map(([pId, qty]) => (
                          <span
                            key={pId}
                            className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold"
                          >
                            +{qty} {POTION_DEFS[pId as PotionId]?.name ?? pId}
                          </span>
                        ))}
                      {stepExclusive && (
                        <span
                          className="px-2 py-0.5 rounded bg-rose-50 border border-rose-300 text-rose-800 font-bold"
                          style={{ fontFamily: stepExclusive.family }}
                        >
                          Exclusive: {stepExclusive.name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })() : (
                <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                    <Check className="w-4 h-4" />
                    <span>
                      Completed ({activeQuestInfo.totalCount}/{activeQuestInfo.totalCount})
                    </span>
                  </div>
                  {finalFont && (
                    <span
                      className="text-sm font-bold"
                      style={{ fontFamily: finalFont.family, color: finalFont.accentColor }}
                    >
                      {finalFont.name}
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {questLine.map((q, idx) => {
                  const isDone = idx < activeQuestInfo.completedCount;
                  const isCurrent = idx === activeQuestInfo.completedCount;
                  const exclusive = q.rewardExclusiveFontId
                    ? getFontById(q.rewardExclusiveFontId)
                    : null;
                  const currentVal = isCurrent ? getNpcQuestMetricValue(state, q.metric) : 0;

                  return (
                    <div
                      key={q.id}
                      className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-3 text-xs ${
                        isDone
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                          : isCurrent
                          ? 'bg-white border-[#111111]/40 text-[#111111]'
                          : 'bg-[#F4F1EA]/70 border-[#111111]/10 text-[#71717A]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num font-bold w-8 shrink-0">#{q.step}</span>
                        <span className="font-semibold truncate">{q.label}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
                        <span>+{q.rewardCoins.toLocaleString()}c</span>
                        {exclusive && (
                          <span
                            className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold"
                            style={{ fontFamily: exclusive.family }}
                          >
                            {exclusive.name}
                          </span>
                        )}
                        {isDone ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : isCurrent ? (
                          <span className="font-bold text-[#111111]">
                            {Math.min(currentVal, q.target).toLocaleString()}/{q.target.toLocaleString()}
                          </span>
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
