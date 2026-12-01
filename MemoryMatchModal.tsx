import React, { useEffect, useState } from 'react';
import { X, Sparkles, Coins } from 'lucide-react';
import {
  MEMORY_MATCH_COOLDOWN_MS,
  MEMORY_MATCH_MAX_CHANCES,
  createMemoryMatchDeck,
  type MemoryCard,
  type MemoryRewardDef,
} from '../game/activities';
import { gameAudio } from '../services/audio';

interface MemoryMatchModalProps {
  lastPlayedAt: number;
  onClose: () => void;
  onConsumeCooldown: (nowMs: number) => void;
  onClaimMatchPair: (reward: MemoryRewardDef) => void;
}

function formatMs(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MemoryMatchModal: React.FC<MemoryMatchModalProps> = ({
  lastPlayedAt,
  onClose,
  onConsumeCooldown,
  onClaimMatchPair,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const initialCooldownRem = Math.max(0, lastPlayedAt + MEMORY_MATCH_COOLDOWN_MS - nowMs);

  const [cards, setCards] = useState<MemoryCard[]>(() =>
    initialCooldownRem === 0 ? createMemoryMatchDeck() : []
  );
  const [flipped, setFlipped] = useState<number[]>([]);
  const [chancesLeft, setChancesLeft] = useState(MEMORY_MATCH_MAX_CHANCES);
  const [roundStarted, setRoundStarted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [claimedLabels, setClaimedLabels] = useState<string[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const cooldownRemainingMs = Math.max(0, lastPlayedAt + MEMORY_MATCH_COOLDOWN_MS - nowMs);
  const matchedPairs = cards.filter((c) => c.matched).length / 2;
  const roundOver = cards.length > 0 && (matchedPairs === 10 || chancesLeft <= 0);
  const waitingForCooldown = cards.length === 0 && cooldownRemainingMs > 0;

  const startFreshBoard = () => {
    if (cooldownRemainingMs > 0) return;
    setCards(createMemoryMatchDeck());
    setFlipped([]);
    setChancesLeft(MEMORY_MATCH_MAX_CHANCES);
    setRoundStarted(false);
    setLocked(false);
    setClaimedLabels([]);
  };

  const handleCardClick = (index: number) => {
    if (locked || roundOver || cards.length === 0) return;
    const target = cards[index];
    if (!target || target.matched || flipped.includes(index)) return;

    if (!roundStarted) {
      setRoundStarted(true);
      onConsumeCooldown(Date.now());
    }

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length < 2) return;

    const [aIdx, bIdx] = nextFlipped;
    const cardA = cards[aIdx];
    const cardB = cards[bIdx];

    if (cardA.pairKey === cardB.pairKey) {
      gameAudio.playCoinPickup();
      setCards((prev) =>
        prev.map((c, i) => (i === aIdx || i === bIdx ? { ...c, matched: true } : c))
      );
      setFlipped([]);
      setClaimedLabels((prev) => [...prev, cardA.reward.label]);
      onClaimMatchPair(cardA.reward);
    } else {
      setLocked(true);
      setChancesLeft((prev) => Math.max(0, prev - 1));
      window.setTimeout(() => {
        setFlipped([]);
        setLocked(false);
      }, 650);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Memory Match"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#111111]">Memory Match</h2>
            <span className="text-xs font-mono-num px-2.5 py-1 rounded bg-[#F4F1EA] border border-[#111111]/12 font-bold text-[#111111]">
              Chances: {chancesLeft}/{MEMORY_MATCH_MAX_CHANCES}
            </span>
            <span className="text-xs font-mono-num px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 font-bold text-emerald-800">
              Pairs: {matchedPairs}/10
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Memory Match"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {waitingForCooldown ? (
            <div className="bg-white border border-[#111111]/14 rounded-lg py-12 px-6 text-center space-y-3">
              <div className="text-sm font-mono-num font-bold text-[#111111]">
                Cooldown: {formatMs(cooldownRemainingMs)}
              </div>
            </div>
          ) : cards.length === 0 ? (
            <div className="bg-white border border-[#111111]/14 rounded-lg py-10 px-6 text-center">
              <button
                type="button"
                onClick={startFreshBoard}
                className="px-6 py-2.5 rounded-md bg-[#111111] text-white text-sm font-bold hover:bg-[#27272A] cursor-pointer"
              >
                Start (20 Cards)
              </button>
            </div>
          ) : (
            <div
              data-testid="memory-match-grid"
              className="grid grid-cols-5 gap-2.5"
            >
              {cards.map((card, idx) => {
                const isRevealed = card.matched || flipped.includes(idx);
                return (
                  <button
                    key={card.index}
                    type="button"
                    data-testid={`memory-card-${idx}`}
                    disabled={isRevealed || locked || roundOver}
                    onClick={() => handleCardClick(idx)}
                    className={`h-20 sm:h-24 rounded-lg border flex flex-col items-center justify-center p-1.5 transition-all select-none ${
                      card.matched
                        ? 'bg-emerald-50 border-emerald-400 shadow-inner'
                        : isRevealed
                        ? 'bg-white border-[#111111] shadow-md'
                        : 'bg-[#111111] border-[#111111] text-white hover:bg-[#27272A] cursor-pointer'
                    }`}
                  >
                    {isRevealed ? (
                      <>
                        {card.reward.kind === 'coins' ? (
                          <Coins className="w-5 h-5 mb-1 shrink-0" style={{ color: card.reward.color }} />
                        ) : (
                          <span
                            className="w-4 h-4 rounded-full mb-1 border border-[#111111]/20 shrink-0"
                            style={{ backgroundColor: card.reward.color }}
                          />
                        )}
                        <span className="text-[11px] font-mono-num font-bold text-[#111111] text-center leading-tight">
                          {card.reward.label}
                        </span>
                      </>
                    ) : (
                      <Sparkles className="w-4 h-4 text-white/45" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {claimedLabels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {claimedLabels.map((lbl, i) => (
                <span
                  key={`${lbl}_${i}`}
                  className="text-[11px] font-mono-num font-semibold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded"
                >
                  {lbl}
                </span>
              ))}
            </div>
          )}

          {roundOver && (
            <div className="flex items-center justify-between gap-3 bg-white border border-[#111111]/15 rounded-lg px-4 py-3">
              <div className="text-sm font-mono-num font-bold text-[#111111]">
                {matchedPairs === 10 ? '10/10 Cleared' : `Finished · ${matchedPairs}/10 Pairs`}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startFreshBoard}
                  disabled={cooldownRemainingMs > 0}
                  className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
                >
                  {cooldownRemainingMs > 0 ? `Cooldown ${formatMs(cooldownRemainingMs)}` : 'Play Again'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[#F4F1EA] text-[#111111] border border-[#111111]/15 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
