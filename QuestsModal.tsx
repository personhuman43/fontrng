import React, { useState } from 'react';
import { X, CalendarCheck, Trophy } from 'lucide-react';
import {
  DAILY_QUESTS,
  POTION_DEFS,
  WEEKLY_QUESTS,
  WEEKLY_QUEST_CATEGORIES,
} from '../game/potionsAndGears';
import { canClaimDailyLogin, getDailyLoginReward, syncQuestPeriods } from '../game/engine';
import type { PlayerSaveState, PotionId, QuestDef, WeeklyQuestCategory } from '../game/types';

interface QuestsModalProps {
  state: PlayerSaveState;
  onClose: () => void;
  onClaimDailyLogin: () => void;
  onClaimQuest: (questId: string) => void;
}

export const QuestsModal: React.FC<QuestsModalProps> = ({
  state,
  onClose,
  onClaimDailyLogin,
  onClaimQuest,
}) => {
  const [selectedWeeklyCat, setSelectedWeeklyCat] = useState<'all' | WeeklyQuestCategory>('all');
  const synced = syncQuestPeriods(state.questState);
  const dailyAvailable = canClaimDailyLogin(synced);
  const nextReward = getDailyLoginReward(synced.loginStreak + 1);

  const renderQuestList = (quests: QuestDef[], period: 'daily' | 'weekly') => {
    const progMap = period === 'daily' ? synced.dailyProgress : synced.weeklyProgress;
    const claimedMap = period === 'daily' ? synced.dailyClaimed : synced.weeklyClaimed;

    return (
      <div className="space-y-2">
        {quests.map((q) => {
          const current =
            q.metric === 'uniqueDiscovered'
              ? state.discoveredFontIds.length
              : progMap[q.id] ?? 0;
          const clamped = Math.min(q.target, current);
          const pct = Math.round((clamped / q.target) * 100);
          const claimed = Boolean(claimedMap[q.id]);
          const ready = current >= q.target && !claimed;

          const potionRewards = Object.entries(q.rewardPotions)
            .map(([pId, qty]) => `${qty}x ${POTION_DEFS[pId as PotionId]?.name ?? pId}`)
            .join(', ');

          return (
            <div
              key={q.id}
              className="bg-white border border-[#111111]/14 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {q.tier !== undefined && (
                      <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-[#F4F1EA] border border-[#111111]/12 text-[#111111] shrink-0">
                        T{q.tier}
                      </span>
                    )}
                    <h4 className="text-sm font-bold text-[#111111] truncate">{q.title}</h4>
                  </div>
                  <span className="text-xs font-mono-num font-semibold text-[#52525B] shrink-0">
                    {clamped.toLocaleString()}/{q.target.toLocaleString()}
                  </span>
                </div>
                {q.description && (
                  <p className="text-xs text-[#52525B] mt-0.5">{q.description}</p>
                )}
                <div className="w-full h-1.5 bg-[#E7E2D6] rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-[#111111] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="text-[11px] font-mono-num text-amber-700 mt-1.5">
                  +{q.rewardCoins.toLocaleString()} Coins
                  {potionRewards ? ` · ${potionRewards}` : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onClaimQuest(q.id)}
                disabled={!ready}
                className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  claimed
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : ready
                    ? 'bg-[#111111] text-white hover:bg-[#27272A]'
                    : 'bg-[#F4F1EA] text-[#71717A] disabled:opacity-60'
                }`}
              >
                {claimed ? 'Claimed' : ready ? 'Claim' : 'In Progress'}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const visibleWeeklyCategories =
    selectedWeeklyCat === 'all'
      ? WEEKLY_QUEST_CATEGORIES
      : WEEKLY_QUEST_CATEGORIES.filter((c) => c.id === selectedWeeklyCat);

  return (
    <div
      role="dialog"
      aria-label="Daily Login and Quests"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <h2 className="text-lg font-bold text-[#111111]">Daily Login &amp; Quests</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quests"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Daily Login Banner */}
          <div className="bg-white border border-[#111111]/18 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  Daily Login · Day {synced.loginStreak + (dailyAvailable ? 1 : 0)}
                </h3>
                <p className="text-xs font-mono-num text-[#52525B] mt-0.5">
                  +{nextReward.coins} Coins · +{nextReward.luckPotions} Luck · +{nextReward.speedPotions} Speed
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClaimDailyLogin}
              disabled={!dailyAvailable}
              className="px-4 py-2.5 text-xs font-bold rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:bg-emerald-50 disabled:text-emerald-700 disabled:border disabled:border-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {dailyAvailable ? 'Claim' : 'Claimed'}
            </button>
          </div>

          {/* Daily Quests */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
              <Trophy className="w-3.5 h-3.5" />
              <span>Daily Quests</span>
            </div>
            {renderQuestList(DAILY_QUESTS, 'daily')}
          </div>

          {/* Weekly Quests (5 Categories × 5 Exponential Tiers) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
                <Trophy className="w-3.5 h-3.5" />
                <span>Weekly Quests ({WEEKLY_QUESTS.length})</span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedWeeklyCat('all')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    selectedWeeklyCat === 'all'
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#111111]/14 text-[#52525B] hover:text-[#111111]'
                  }`}
                >
                  All
                </button>
                {WEEKLY_QUEST_CATEGORIES.map((cat) => {
                  const catQuests = WEEKLY_QUESTS.filter((q) => q.category === cat.id);
                  const claimable = catQuests.filter(
                    (q) =>
                      !synced.weeklyClaimed[q.id] &&
                      (synced.weeklyProgress[q.id] ?? 0) >= q.target
                  ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedWeeklyCat(cat.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md flex items-center gap-1 cursor-pointer ${
                        selectedWeeklyCat === cat.id
                          ? 'bg-[#111111] text-white'
                          : 'bg-white border border-[#111111]/14 text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      <span>{cat.label}</span>
                      {claimable > 0 && (
                        <span className="px-1 py-0.2 text-[10px] font-mono-num font-bold rounded bg-amber-500 text-white">
                          {claimable}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              {visibleWeeklyCategories.map((cat) => {
                const catQuests = WEEKLY_QUESTS.filter((q) => q.category === cat.id);
                const doneCount = catQuests.filter((q) => synced.weeklyClaimed[q.id]).length;
                return (
                  <div key={cat.id} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-num font-bold text-[#111111] border-b border-[#111111]/10 pb-1">
                      <span>{cat.label}</span>
                      <span className="text-[#71717A]">
                        {doneCount}/{catQuests.length}
                      </span>
                    </div>
                    {renderQuestList(catQuests, 'weekly')}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
