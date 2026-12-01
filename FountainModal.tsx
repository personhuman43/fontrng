import React, { useEffect, useState } from 'react';
import { X, Droplets } from 'lucide-react';
import { FOUNTAIN_COOLDOWN_MS, FOUNTAIN_COST_COINS } from '../game/activities';

interface FountainModalProps {
  coins: number;
  lastUsedAt: number;
  onClose: () => void;
  onTossCoin: () => { ok: boolean; rewardLabel?: string; error?: string };
}

export const FountainModal: React.FC<FountainModalProps> = ({
  coins,
  lastUsedAt,
  onClose,
  onTossCoin,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastOutcome, setLastOutcome] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const cooldownRem = Math.max(0, lastUsedAt + FOUNTAIN_COOLDOWN_MS - nowMs);
  const cooldownSec = Math.ceil(cooldownRem / 1000);
  const disabled = cooldownRem > 0 || coins < FOUNTAIN_COST_COINS;

  return (
    <div
      role="dialog"
      aria-label="Ink Fountain"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-sky-700" />
            <h2 className="text-lg font-bold text-[#111111]">Ink Fountain</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ink Fountain"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="flex items-center justify-between text-xs font-mono-num text-[#52525B] bg-white border border-[#111111]/12 rounded-lg px-3.5 py-2.5">
            <span>Gold: {Math.round(coins).toLocaleString('en-US')}</span>
            <span>Cost: {FOUNTAIN_COST_COINS} Coins</span>
          </div>

          {lastOutcome && (
            <div className="text-sm font-mono-num font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg py-2 px-3">
              {lastOutcome}
            </div>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              const res = onTossCoin();
              if (res.ok && res.rewardLabel) {
                setLastOutcome(res.rewardLabel);
              }
            }}
            className="w-full py-2.5 rounded-md bg-[#111111] text-white text-sm font-bold hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
          >
            {cooldownRem > 0
              ? `Cooldown ${cooldownSec}s`
              : coins < FOUNTAIN_COST_COINS
              ? `Need ${FOUNTAIN_COST_COINS} Coins`
              : `Toss ${FOUNTAIN_COST_COINS} Coins`}
          </button>
        </div>
      </div>
    </div>
  );
};
