import React from 'react';
import { X, Crown, Zap, HardDrive, Package } from 'lucide-react';
import { POTION_PACKS } from '../game/potionsAndGears';
import {
  getNextStorageUpgradeCost,
  MAX_STORAGE_CAPACITY,
  STORAGE_UPGRADE_STEP,
} from '../game/engine';
import type { PlayerSaveState } from '../game/types';

interface ShopModalProps {
  state: PlayerSaveState;
  onClose: () => void;
  onPurchaseVip: () => void;
  onPurchaseQuickRoll: () => void;
  onUpgradeStorage: () => void;
  onBuyPotionPack: (packId: string) => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  state,
  onClose,
  onPurchaseVip,
  onPurchaseQuickRoll,
  onUpgradeStorage,
  onBuyPotionPack,
}) => {
  const upgradeCost = getNextStorageUpgradeCost(state.storageCapacity);
  const canUpgradeStorage = state.storageCapacity < MAX_STORAGE_CAPACITY && state.coins >= upgradeCost;

  return (
    <div
      role="dialog"
      aria-label="Font RNG Shop and Gamepasses"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div>
            <h2 className="text-lg font-bold text-[#111111]">Shop</h2>
            <p className="text-xs font-mono-num text-[#52525B]">
              Gold Balance: <strong className="text-amber-700">{Math.round(state.coins).toLocaleString()}</strong> · Storage: {state.inventory.length}/{state.storageCapacity}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shop"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Premium Passes ($4.99 VIP & $0.99 Quick Roll) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* VIP Pass */}
            <div className="bg-white border-2 border-amber-500/50 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-600" />
                    <h3 className="text-base font-bold text-[#111111]">VIP Pass</h3>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-amber-700">$4.99 USD</span>
                </div>
                <ul className="mt-2.5 space-y-1 text-xs font-mono-num text-[#3F3F46] list-disc pl-4">
                  <li>1.2x Final Luck</li>
                  <li>Auto-collects map spawns</li>
                  <li>★ VIP tag</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={onPurchaseVip}
                disabled={state.vipOwned}
                className={`w-full py-2.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  state.vipOwned
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#111111] text-white hover:bg-[#27272A]'
                }`}
              >
                {state.vipOwned ? 'VIP Active ✓' : 'Unlock VIP ($4.99 USD)'}
              </button>
            </div>

            {/* Quick Roll Pass */}
            <div className="bg-white border border-[#111111]/18 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-sky-600" />
                    <h3 className="text-base font-bold text-[#111111]">Quick Roll</h3>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-[#111111]">$0.99 USD</span>
                </div>
                <ul className="mt-2.5 space-y-1 text-xs font-mono-num text-[#3F3F46] list-disc pl-4">
                  <li>Quick Roll toggle</li>
                  <li>Skips spin animation</li>
                  <li>3D cutscenes stay active</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={onPurchaseQuickRoll}
                disabled={state.quickRollOwned}
                className={`w-full py-2.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  state.quickRollOwned
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#111111] text-white hover:bg-[#27272A]'
                }`}
              >
                {state.quickRollOwned ? 'Quick Roll Owned ✓' : 'Unlock Quick Roll ($0.99 USD)'}
              </button>
            </div>
          </div>

          {/* Coin Storage Upgrade */}
          <div className="bg-white border border-[#111111]/14 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#F4F1EA] flex items-center justify-center shrink-0">
                <HardDrive className="w-5 h-5 text-[#111111]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  Expand Font Storage (+{STORAGE_UPGRADE_STEP} Slots)
                </h3>
                <p className="text-xs text-[#52525B]">
                  Current Capacity: {state.storageCapacity} / {MAX_STORAGE_CAPACITY} fonts
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onUpgradeStorage}
              disabled={!canUpgradeStorage}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {state.storageCapacity >= MAX_STORAGE_CAPACITY
                ? 'Maxed'
                : `Upgrade (${upgradeCost.toLocaleString()} Coins)`}
            </button>
          </div>

          {/* Potion Packs & Mystery Crates */}
          <div className="space-y-3">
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
                      className="w-full py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-35 cursor-pointer"
                    >
                      Purchase · {pack.costCoins.toLocaleString()} Coins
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
