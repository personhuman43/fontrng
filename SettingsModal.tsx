import React, { useEffect, useMemo, useState } from 'react';
import { X, Search, Server, Trophy, LogOut, LogIn, BookOpen } from 'lucide-react';
import { FONT_CATALOG, formatRarity, getFontById } from '../game/fonts';
import { DISABLE_ALL_CUTSCENES_RARITY, MIN_CUTSCENE_RARITY } from '../game/engine';
import { validateUsername } from '../game/usernameModeration';
import type { AutoRollSettings, FontAutoRule, ServerRoomInfo } from '../game/types';
import { fetchLeaderboard, type LeaderboardRow } from '../services/firebase';
import type { User } from 'firebase/auth';

interface SettingsModalProps {
  initialTab?: 'autoroll' | 'servers' | 'account';
  settings: AutoRollSettings;
  servers: ServerRoomInfo[];
  currentRoomId: string;
  user: User | null;
  username: string;
  onClose: () => void;
  onUpdateSettings: (next: AutoRollSettings) => void;
  onSwitchServer: (roomId: string) => void;
  onRefreshServers: () => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onUpdateUsername: (nextUsername: string) => void;
  onOpenTutorial?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  initialTab = 'autoroll',
  settings,
  servers,
  currentRoomId,
  user,
  username,
  onClose,
  onUpdateSettings,
  onSwitchServer,
  onRefreshServers,
  onSignInGoogle,
  onSignOutGoogle,
  onUpdateUsername,
  onOpenTutorial,
}) => {
  const [tab, setTab] = useState<'autoroll' | 'servers' | 'account'>(initialTab);
  const [fontQuery, setFontQuery] = useState('');
  const [draftUsername, setDraftUsername] = useState(username);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);

  useEffect(() => {
    setDraftUsername(username);
    setUsernameError(null);
  }, [username]);

  useEffect(() => {
    if (tab === 'servers') {
      onRefreshServers();
    }
    if (tab === 'account' && user) {
      fetchLeaderboard()
        .then(setLeaderboard)
        .catch(() => {});
      const timer = window.setTimeout(() => {
        fetchLeaderboard()
          .then(setLeaderboard)
          .catch(() => {});
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [tab, user, username, onRefreshServers]);

  const filteredFonts = useMemo(() => {
    const q = fontQuery.trim().toLowerCase();
    const list = q
      ? FONT_CATALOG.filter((f) => f.name.toLowerCase().includes(q))
      : FONT_CATALOG.filter((f) => settings.fontOverrides[f.id] || f.rarity >= 1_000).slice(0, 50);
    return list.sort((a, b) => b.rarity - a.rarity);
  }, [fontQuery, settings.fontOverrides]);

  const setFontRule = (fontId: string, rule: FontAutoRule) => {
    const nextOverrides = { ...settings.fontOverrides };
    if (rule === 'default') {
      delete nextOverrides[fontId];
    } else {
      nextOverrides[fontId] = rule;
    }
    onUpdateSettings({ ...settings, fontOverrides: nextOverrides });
  };

  return (
    <div
      role="dialog"
      aria-label="Settings and Multiplayer Servers"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <h2 className="text-lg font-bold text-[#111111]">Settings, Servers &amp; Account</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#111111]/10 bg-[#F4F1EA] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#111111]/12 rounded-lg">
            {(
              [
                ['autoroll', 'Auto-Roll Rules'],
                ['servers', 'Multiplayer Servers'],
                ['account', 'Google Account & Ranks'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                  tab === k ? 'bg-[#111111] text-white' : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-white border border-[#111111]/16 text-[#111111] hover:bg-[#EFECE4] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open Tutorial</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'autoroll' && (
            <>
              <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-3">
                <div>
                  <label
                    htmlFor="auto-delete-threshold"
                    className="block text-sm font-bold text-[#111111]"
                  >
                    Auto-Delete Below (1 in N)
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="auto-delete-threshold"
                    type="number"
                    min={1}
                    max={2_500_000_000}
                    value={settings.autoDeleteBelowRarity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        autoDeleteBelowRarity: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-44 px-3 py-2 text-sm font-mono-num bg-[#FBF9F4] border border-[#111111]/25 rounded-md"
                  />
                  {[50, 500, 1_000, 10_000, 100_000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ...settings, autoDeleteBelowRarity: preset })
                      }
                      className={`px-2.5 py-1.5 text-xs font-mono-num rounded border cursor-pointer ${
                        settings.autoDeleteBelowRarity === preset
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F4F1EA] text-[#111111] border-[#111111]/15'
                      }`}
                    >
                      1 in {preset.toLocaleString()}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#111111]/10 flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-[#111111]">
                    Auto-Equip Rarer Pulls
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoEquipRarer}
                    aria-label="Auto-equip rarer pulls"
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, autoEquipRarer: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#111111] cursor-pointer"
                  />
                </div>

                <div className="pt-2 border-t border-[#111111]/10 space-y-2.5">
                  <label
                    htmlFor="cutscene-min-rarity"
                    className="block text-sm font-bold text-[#111111]"
                  >
                    Disable Cutscene Below (1 in N)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="cutscene-min-rarity"
                      type="number"
                      min={MIN_CUTSCENE_RARITY}
                      max={DISABLE_ALL_CUTSCENES_RARITY}
                      value={settings.cutsceneMinRarity ?? MIN_CUTSCENE_RARITY}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          cutsceneMinRarity: Math.max(1, Number(e.target.value) || MIN_CUTSCENE_RARITY),
                        })
                      }
                      onBlur={() =>
                        onUpdateSettings({
                          ...settings,
                          cutsceneMinRarity: Math.max(
                            MIN_CUTSCENE_RARITY,
                            Math.min(
                              DISABLE_ALL_CUTSCENES_RARITY,
                              settings.cutsceneMinRarity ?? MIN_CUTSCENE_RARITY
                            )
                          ),
                        })
                      }
                      className="w-44 px-3 py-2 text-sm font-mono-num bg-[#FBF9F4] border border-[#111111]/25 rounded-md"
                    />
                    {[1_000, 10_000, 100_000, 1_000_000, 100_000_000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, cutsceneMinRarity: preset })
                        }
                        className={`px-2.5 py-1.5 text-xs font-mono-num rounded border cursor-pointer ${
                          (settings.cutsceneMinRarity ?? MIN_CUTSCENE_RARITY) === preset
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-[#F4F1EA] text-[#111111] border-[#111111]/15'
                        }`}
                      >
                        1 in {preset.toLocaleString()}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          cutsceneMinRarity: DISABLE_ALL_CUTSCENES_RARITY,
                        })
                      }
                      className={`px-2.5 py-1.5 text-xs font-mono-num rounded border cursor-pointer ${
                        (settings.cutsceneMinRarity ?? MIN_CUTSCENE_RARITY) >=
                        DISABLE_ALL_CUTSCENES_RARITY
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F4F1EA] text-[#111111] border-[#111111]/15'
                      }`}
                    >
                      All Off
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#111111]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-[#111111]">
                    Rolled Font Display (Auto &amp; Quick)
                  </div>
                  <div
                    role="group"
                    aria-label="Rolled font display during Auto and Quick Roll"
                    className="inline-flex items-center gap-1 p-1 bg-[#F4F1EA] border border-[#111111]/12 rounded-md shrink-0"
                  >
                    {(
                      [
                        ['full', 'Full'],
                        ['minimized', 'Minimize'],
                        ['hidden', 'Hide'],
                      ] as const
                    ).map(([mode, label]) => {
                      const active = (settings.rollDisplayDuringAutoQuick ?? 'full') === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateSettings({ ...settings, rollDisplayDuringAutoQuick: mode })
                          }
                          className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#111111] text-white'
                              : 'text-[#52525B] hover:text-[#111111]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Per-Font Keep/Delete Override List */}
              <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#111111]">Per-Font Keep / Delete Overrides</h3>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={fontQuery}
                      onChange={(e) => setFontQuery(e.target.value)}
                      placeholder="Search fonts..."
                      aria-label="Search fonts for auto-roll rules"
                      className="pl-8 pr-3 py-1.5 text-xs bg-[#FBF9F4] border border-[#111111]/20 rounded-md w-52"
                    />
                  </div>
                </div>

                <div className="divide-y divide-[#111111]/8 max-h-64 overflow-y-auto">
                  {filteredFonts.map((font) => {
                    const rule: FontAutoRule = settings.fontOverrides[font.id] ?? 'default';
                    return (
                      <div key={font.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#111111] truncate">{font.name}</div>
                          <div className="text-[11px] font-mono-num text-[#52525B]">
                            {formatRarity(font.rarity)} · {font.tier}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {(['default', 'keep', 'delete'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setFontRule(font.id, opt)}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded capitalize cursor-pointer ${
                                rule === opt
                                  ? opt === 'keep'
                                    ? 'bg-emerald-700 text-white'
                                    : opt === 'delete'
                                    ? 'bg-rose-700 text-white'
                                    : 'bg-[#111111] text-white'
                                  : 'bg-[#F4F1EA] text-[#52525B] hover:text-[#111111]'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'servers' && (
            <div className="space-y-3">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={onRefreshServers}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#111111]/18 rounded-md hover:bg-[#EFECE4] cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              <div className="space-y-2.5">
                {servers.map((srv) => {
                  const isCurrent = srv.id === currentRoomId;
                  const isFull = srv.playerCount >= srv.maxPlayers;
                  return (
                    <div
                      key={srv.id}
                      className="bg-white border border-[#111111]/14 rounded-lg p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <Server className="w-4 h-4 text-[#52525B]" />
                        <div>
                          <div className="text-sm font-bold text-[#111111]">{srv.name}</div>
                          <div className="text-xs font-mono-num text-[#52525B]">
                            {srv.playerCount} / {srv.maxPlayers} Players
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSwitchServer(srv.id)}
                        disabled={isCurrent || isFull}
                        className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-40'
                        }`}
                      >
                        {isCurrent ? 'Connected' : isFull ? 'Full' : 'Join Server'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm font-bold text-[#111111]">
                    {user ? username : `Guest (${username})`}
                  </div>
                  {user ? (
                    <button
                      type="button"
                      onClick={onSignOutGoogle}
                      className="px-4 py-2 text-xs font-semibold rounded-md bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      className="px-4 py-2 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign in with Google</span>
                    </button>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const res = validateUsername(draftUsername);
                    if (!res.ok) {
                      setUsernameError(res.reason ?? 'Inappropriate username');
                      return;
                    }
                    setUsernameError(null);
                    if (res.cleaned === username) return;
                    onUpdateUsername(res.cleaned);
                  }}
                  className="pt-3 border-t border-[#111111]/10 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="username-input"
                      className="text-xs font-semibold text-[#52525B]"
                    >
                      Username
                    </label>
                    <input
                      id="username-input"
                      type="text"
                      maxLength={32}
                      value={draftUsername}
                      onChange={(e) => {
                        setDraftUsername(e.target.value);
                        if (usernameError) setUsernameError(null);
                      }}
                      placeholder="Username"
                      aria-label="Username"
                      className="flex-1 min-w-[160px] px-3 py-1.5 text-sm bg-[#FBF9F4] border border-[#111111]/25 rounded-md"
                    />
                    <button
                      type="submit"
                      disabled={
                        draftUsername.replace(/\s+/g, ' ').trim().length === 0 ||
                        draftUsername.replace(/\s+/g, ' ').trim().slice(0, 32) === username
                      }
                      className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[#111111] text-white hover:bg-[#27272A] disabled:opacity-35 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                  {usernameError && (
                    <div role="alert" className="text-xs font-semibold text-rose-700">
                      {usernameError}
                    </div>
                  )}
                </form>
              </div>

              <div className="bg-white border border-[#111111]/14 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#52525B]">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Leaderboard</span>
                </div>
                {!user ? (
                  <p className="text-xs text-[#71717A]">Sign in required.</p>
                ) : leaderboard.length === 0 ? (
                  <p className="text-xs text-[#71717A]">No entries yet.</p>
                ) : (
                  <div className="divide-y divide-[#111111]/8">
                    {leaderboard.map((row, i) => {
                      const f = getFontById(row.rarestFontId);
                      return (
                        <div key={row.uid} className="py-2 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-num font-bold text-[#71717A] w-5">#{i + 1}</span>
                            <span className="font-semibold text-[#111111] truncate">{row.username}</span>
                          </div>
                          <div className="font-mono-num text-right shrink-0">
                            <span className="font-bold" style={{ color: f.accentColor }}>
                              {f.name}
                            </span>{' '}
                            <span className="text-[#52525B]">({formatRarity(row.rarestFontOdds)})</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
