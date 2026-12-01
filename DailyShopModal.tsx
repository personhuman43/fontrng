import React, { useEffect, useMemo, useState } from 'react';
import { X, Star } from 'lucide-react';
import { getDailyShopOfferings, normalizeActivityState } from '../game/activities';
import { formatRarity, toWingdingsGlyphs } from '../game/fonts';
import { POTION_DEFS } from '../game/potionsAndGears';
import type { PlayerSaveState } from '../game/types';
import { ensureFontLoaded } from '../services/fontLoader';

interface DailyShopModalProps {
  state: PlayerSaveState;
  onClose: () => void;
  onPurchaseOffer: (offerId: string, dateKey: string) => void;
}

function getUtcCountdown(nowMs: number): string {
  const now = new Date(nowMs);
  const nextMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const sec = Math.max(0, Math.floor((nextMidnight - nowMs) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const DailyShopModal: React.FC<DailyShopModalProps> = ({
  state,
  onClose,
  onPurchaseOffer,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const dateKey = new Date(nowMs).toISOString().slice(0, 10);
  const offerings = useMemo(() => getDailyShopOfferings(dateKey), [dateKey]);
  const activity = normalizeActivityState(state.activityState);
  const purchasedToday =
    activity.dailyShopDate === dateKey ? activity.dailyShopPurchasedIds : [];
  const bagFull = state.inventory.length >= state.storageCapacity;

  return (
    <div
      role="dialog"
      aria-label="Daily Shop"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#111111]">Daily Shop</h2>
            <span className="text-xs font-mono-num text-[#52525B]">
              Restock: {getUtcCountdown(nowMs)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-num font-bold text-amber-700">
              Gold: {Math.round(state.coins).toLocaleString('en-US')}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Daily Shop"
              className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Exclusive Daily-Shop Fonts */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-mono-num uppercase tracking-wider text-amber-700 font-bold">
              <Star className="w-3.5 h-3.5" />
              <span>Exclusive Fonts</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {offerings
                .filter((o) => o.kind === 'font' && o.font)
                .map((offer) => {
                  const font = offer.font!;
                  ensureFontLoaded(font);
                  const bought = purchasedToday.includes(offer.offerId);
                  const canAfford = state.coins >= offer.costCoins;
                  const disabled = bought || !canAfford || bagFull;
                  return (
                    <div
                      key={offer.offerId}
                      data-testid={`daily-offer-${offer.offerId}`}
                      className="bg-white border border-amber-300/70 rounded-lg p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div
                          className="text-xl font-bold truncate"
                          style={{ fontFamily: font.family, color: font.accentColor }}
                        >
                          {font.isSymbolFont ? toWingdingsGlyphs(font.name) : font.name}
                        </div>
                        <div className="text-xs font-mono-num text-[#52525B] mt-0.5">
                          {formatRarity(font.rarity)} · {font.tier} · Exclusive
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onPurchaseOffer(offer.offerId, dateKey)}
                        className="w-full py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
                      >
                        {bought
                          ? 'Purchased'
                          : bagFull
                          ? 'Bag Full'
                          : `${offer.costCoins.toLocaleString('en-US')} Coins`}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Daily Potions */}
          <div className="space-y-2.5">
            <div className="text-xs font-mono-num uppercase tracking-wider text-[#52525B] font-bold">
              Daily Potions
            </div>
            <div className="space-y-2">
              {offerings
                .filter((o) => o.kind === 'potion' && o.potionId)
                .map((offer) => {
                  const p = POTION_DEFS[offer.potionId!];
                  const bought = purchasedToday.includes(offer.offerId);
                  const canAfford = state.coins >= offer.costCoins;
                  return (
                    <div
                      key={offer.offerId}
                      data-testid={`daily-offer-${offer.offerId}`}
                      className="bg-white border border-[#111111]/14 rounded-lg p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#111111] truncate">
                            {offer.potionQty}x {p.name}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#52525B]">
                            Owned: {(state.potions[p.id] ?? 0).toLocaleString('en-US')}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={bought || !canAfford}
                        onClick={() => onPurchaseOffer(offer.offerId, dateKey)}
                        className="px-4 py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {bought ? 'Purchased' : `${offer.costCoins.toLocaleString('en-US')} Coins`}
                      </button>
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
