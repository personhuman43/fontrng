import React, { useMemo, useState } from 'react';
import { X, Search, Film, Lock, Unlock, Trash2, Coins } from 'lucide-react';
import { FONT_CATALOG, formatRarity, getFontById, toWingdingsGlyphs } from '../game/fonts';
import { GEAR_DEFS, POTION_LIST } from '../game/potionsAndGears';
import {
  getFontSalvageCoins,
  getNextStorageUpgradeCost,
  MAX_STORAGE_CAPACITY,
  STORAGE_UPGRADE_STEP,
} from '../game/engine';
import type { FontDef, PlayerSaveState, PotionId } from '../game/types';
import { ensureFontLoaded } from '../services/fontLoader';

interface InventoryModalProps {
  state: PlayerSaveState;
  onClose: () => void;
  onEquipFont: (fontId: string) => void;
  onDeleteFont: (instanceId: string) => void;
  onSalvageFont: (instanceId: string) => void;
  onToggleLockFont: (instanceId: string) => void;
  onUpgradeStorage: () => void;
  onDrinkPotion: (potionId: PotionId) => void;
  onEquipGear: (slot: 'left' | 'right', gearId: string) => void;
  onPreviewCutscene: (font: FontDef) => void;
}

type TabKey = 'fonts' | 'potions' | 'gears' | 'index';

export const InventoryModal: React.FC<InventoryModalProps> = ({
  state,
  onClose,
  onEquipFont,
  onDeleteFont,
  onSalvageFont,
  onToggleLockFont,
  onUpgradeStorage,
  onDrinkPotion,
  onEquipGear,
  onPreviewCutscene,
}) => {
  const [tab, setTab] = useState<TabKey>('fonts');
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('All');

  const upgradeCost = getNextStorageUpgradeCost(state.storageCapacity);
  const canUpgradeStorage = state.storageCapacity < MAX_STORAGE_CAPACITY && state.coins >= upgradeCost;
  const discoveredSet = useMemo(() => new Set(state.discoveredFontIds), [state.discoveredFontIds]);

  const sortedOwned = useMemo(() => {
    return state.inventory
      .map((item) => ({ item, font: getFontById(item.fontId) }))
      .filter((entry) =>
        search.trim() ? entry.font.name.toLowerCase().includes(search.trim().toLowerCase()) : true
      )
      .sort((a, b) => b.font.rarity - a.font.rarity);
  }, [state.inventory, search]);

  const filteredCatalog = useMemo(() => {
    return FONT_CATALOG.filter((f) => {
      if (tierFilter !== 'All' && f.tier !== tierFilter) return false;
      if (search.trim() && !f.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    }).sort((a, b) => b.rarity - a.rarity);
  }, [search, tierFilter]);

  return (
    <div
      role="dialog"
      aria-label="Inventory and Font Index"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-4xl max-h-[86vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div>
            <h2 className="text-lg font-bold text-[#111111]">Inventory &amp; Foundry Index</h2>
            <p className="text-xs font-mono-num text-[#52525B]">
              Storage {state.inventory.length}/{state.storageCapacity} · Discovered{' '}
              {state.discoveredFontIds.length}/{FONT_CATALOG.length} Fonts · Gold:{' '}
              {Math.round(state.coins).toLocaleString('en-US')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inventory"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-[#111111]/10 bg-[#F4F1EA]">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#111111]/12 rounded-lg">
            {(
              [
                ['fonts', `My Fonts (${state.inventory.length})`],
                ['potions', 'Potions Bag'],
                ['gears', 'Arm Gears'],
                ['index', `All ${FONT_CATALOG.length} Fonts`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === key
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {(tab === 'fonts' || tab === 'index') && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search fonts..."
                  aria-label="Search fonts"
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#111111]/20 rounded-md w-44 focus:outline-none focus:border-[#111111]"
                />
              </div>
              {tab === 'index' && (
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                  aria-label="Filter font tier"
                  className="py-1.5 px-2.5 text-xs bg-white border border-[#111111]/20 rounded-md"
                >
                  {['All', 'Apex', 'Transcendent', 'Mythic', 'Legendary', 'Epic', 'Rare', 'Uncommon', 'Common'].map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'fonts' && (
            <div className="space-y-4">
              {/* Storage Upgrade Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#111111]/12 rounded-lg p-3.5">
                <div className="text-sm font-bold text-[#111111]">
                  Font Storage Capacity: {state.inventory.length} / {state.storageCapacity}
                </div>
                <button
                  type="button"
                  onClick={onUpgradeStorage}
                  disabled={!canUpgradeStorage}
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {state.storageCapacity >= MAX_STORAGE_CAPACITY
                    ? 'Max Storage Reached'
                    : `Upgrade +${STORAGE_UPGRADE_STEP} Slots (${upgradeCost.toLocaleString()} Coins)`}
                </button>
              </div>

              {sortedOwned.length === 0 ? (
                <div className="text-center py-12 text-sm text-[#71717A]">
                  No fonts found.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sortedOwned.map(({ item, font }) => {
                    ensureFontLoaded(font);
                    const isEquipped = state.equippedFontId === font.id;
                    const salvageValue = getFontSalvageCoins(font.rarity);
                    return (
                      <div
                        key={item.instanceId}
                        className={`bg-white border rounded-lg p-3.5 flex flex-col justify-between gap-2.5 ${
                          isEquipped ? 'border-[#111111] ring-1 ring-[#111111]' : 'border-[#111111]/14'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div
                              className="text-xl font-bold truncate"
                              style={{
                                fontFamily: font.family,
                                fontStyle: font.fontStyle ?? 'normal',
                                color: font.rarity >= 1_000 ? font.accentColor : '#111111',
                              }}
                            >
                              {font.isSymbolFont ? `${toWingdingsGlyphs(font.name)} (${font.name})` : font.name}
                            </div>
                            <div className="text-xs font-mono-num text-[#52525B]">
                              {formatRarity(font.rarity)} · {font.tier} · {font.category}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleLockFont(item.instanceId)}
                            aria-label={item.locked ? `Unlock ${font.name}` : `Lock ${font.name}`}
                            className="p-1.5 rounded border border-[#111111]/12 hover:bg-[#F4F1EA] cursor-pointer"
                            title={item.locked ? 'Locked (protected from crafting/delete)' : 'Lock font'}
                          >
                            {item.locked ? <Lock className="w-3.5 h-3.5 text-amber-700" /> : <Unlock className="w-3.5 h-3.5 text-[#71717A]" />}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onEquipFont(font.id)}
                            disabled={isEquipped}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              isEquipped
                                ? 'bg-emerald-700 text-white'
                                : 'bg-[#111111] text-white hover:bg-[#27272A]'
                            }`}
                          >
                            {isEquipped ? 'Equipped' : 'Equip UI Font'}
                          </button>

                          {font.rarity >= 1_000 && (
                            <button
                              type="button"
                              onClick={() => onPreviewCutscene(font)}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-[#F4F1EA] text-[#111111] border border-[#111111]/15 hover:bg-[#E7E2D6] flex items-center gap-1 cursor-pointer"
                            >
                              <Film className="w-3.5 h-3.5" />
                              <span>3D Cutscene</span>
                            </button>
                          )}

                          {!item.locked && state.inventory.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => onSalvageFont(item.instanceId)}
                                className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 flex items-center gap-1 cursor-pointer"
                                title="Salvage font for coins"
                              >
                                <Coins className="w-3.5 h-3.5" />
                                <span>+{salvageValue}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteFont(item.instanceId)}
                                aria-label={`Delete ${font.name}`}
                                className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md border border-rose-200 cursor-pointer ml-auto"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'potions' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {POTION_LIST.map((p) => {
                  const qty = state.potions[p.id] ?? 0;
                  return (
                    <div
                      key={p.id}
                      className="bg-white border border-[#111111]/14 rounded-lg p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="font-bold text-sm text-[#111111] truncate">{p.name}</span>
                          <span className="text-xs font-mono-num font-bold text-[#52525B]">
                            x{qty.toLocaleString('en-US')}
                          </span>
                        </div>
                        <p className="text-xs text-[#52525B] mt-1">{p.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDrinkPotion(p.id)}
                        disabled={qty <= 0}
                        className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Drink
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'gears' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white border border-[#111111]/15 rounded-lg p-3.5">
                  <div className="text-[11px] font-mono-num uppercase text-[#71717A]">Left Arm Slot</div>
                  <div className="text-sm font-bold text-[#111111] mt-0.5">
                    {GEAR_DEFS.find((g) => g.id === state.leftArmGearId)?.name ?? 'Empty'}
                  </div>
                </div>
                <div className="bg-white border border-[#111111]/15 rounded-lg p-3.5">
                  <div className="text-[11px] font-mono-num uppercase text-[#71717A]">Right Arm Slot</div>
                  <div className="text-sm font-bold text-[#111111] mt-0.5">
                    {GEAR_DEFS.find((g) => g.id === state.rightArmGearId)?.name ?? 'Empty'}
                  </div>
                </div>
              </div>

              {state.ownedGearIds.length === 0 ? (
                <div className="text-center py-10 text-sm text-[#71717A]">
                  No arm gears owned.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {GEAR_DEFS.filter((g) => state.ownedGearIds.includes(g.id)).map((gear) => {
                    const onLeft = state.leftArmGearId === gear.id;
                    const onRight = state.rightArmGearId === gear.id;
                    return (
                      <div key={gear.id} className="bg-white border border-[#111111]/15 rounded-lg p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-[#111111]">{gear.name}</span>
                          <span className="text-xs font-mono-num text-emerald-700 font-semibold">
                            +{gear.baseLuckBonus} Luck · +{Math.round(gear.rollSpeedBonus * 100)}% Spd
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() => onEquipGear('left', onLeft ? '' : gear.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                              onLeft ? 'bg-[#111111] text-white' : 'bg-[#F4F1EA] text-[#111111]'
                            }`}
                          >
                            {onLeft ? 'Unequip Left Arm' : 'Equip Left Arm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEquipGear('right', onRight ? '' : gear.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                              onRight ? 'bg-[#111111] text-white' : 'bg-[#F4F1EA] text-[#111111]'
                            }`}
                          >
                            {onRight ? 'Unequip Right Arm' : 'Equip Right Arm'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'index' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredCatalog.map((font) => {
                  const found = discoveredSet.has(font.id);
                  if (found || font.rarity >= 100_000_000) ensureFontLoaded(font);
                  return (
                    <div
                      key={font.id}
                      className={`border rounded-lg p-3 flex flex-col justify-between gap-2 ${
                        found ? 'bg-white border-[#111111]/18' : 'bg-[#F4F1EA]/70 border-[#111111]/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-base font-bold truncate"
                            style={{
                              fontFamily: font.family,
                              color: font.rarity >= 1_000 ? font.accentColor : '#111111',
                            }}
                          >
                            {font.isSymbolFont ? `${toWingdingsGlyphs(font.name)} · ${font.name}` : font.name}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-num text-[#52525B] mt-0.5">
                          {formatRarity(font.rarity)} · {font.tier}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className={found ? 'text-emerald-700 font-semibold' : 'text-[#71717A]'}>
                            {found ? 'Discovered' : 'Undiscovered'}
                          </span>
                          {font.shopExclusive && (
                            <span className="font-mono-num text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                              Daily Shop
                            </span>
                          )}
                          {font.questExclusive && (
                            <span className="font-mono-num text-[10px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                              Quest Exclusive
                            </span>
                          )}
                        </div>
                        {font.rarity >= 1_000 && (
                          <button
                            type="button"
                            onClick={() => onPreviewCutscene(font)}
                            className="px-2 py-1 text-[11px] font-semibold bg-[#111111] text-white rounded hover:bg-[#27272A] cursor-pointer whitespace-nowrap"
                          >
                            Preview 3D
                          </button>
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
