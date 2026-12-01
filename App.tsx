import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  claimDailyLogin,
  claimNpcQuestWithWeekly,
  claimQuestReward,
  craftGear,
  craftPotion,
  createInitialPlayerState,
  depositInventoryFontsToRecipe,
  getCraftingRecipeById,
  getFontSalvageCoins,
  getNextStorageUpgradeCost,
  incrementQuestMetric,
  MAX_STORAGE_CAPACITY,
  SPAWN_POINT,
  STORAGE_UPGRADE_STEP,
  shouldAutoKeepFont,
  shouldPlayCutsceneForFont,
  canClaimDailyLogin,
  syncQuestPeriods,
  tryAutoAddRolledFont,
} from './game/engine';
import { formatRarity, getFontById } from './game/fonts';
import {
  applyPotionBuff,
  computePlayerStats,
  consumeRollBuffs,
  getRollCooldownMs,
  getRollDurationMs,
  pruneExpiredBuffs,
  rollFontWithLuck,
} from './game/luck';
import { DAILY_QUESTS, POTION_DEFS, POTION_PACKS, WEEKLY_QUESTS } from './game/potionsAndGears';
import {
  MAP_EASTER_EGGS,
  completeTypewriterSprint,
  grantMemoryPairReward,
  normalizeActivityState,
  purchaseDailyShopOffer,
  tossCoinInFountain,
  type MemoryRewardDef,
} from './game/activities';
import { validateUsername } from './game/usernameModeration';
import {
  bumpNpcQuestStats,
  getNpcClaimableCount,
  normalizeNpcQuestState,
  recordPotionsGained,
} from './game/npcQuestlines';
import type {
  AutoQuickRollDisplayMode,
  EasterEggDef,
  FontDef,
  GlobalAnnouncement,
  MapSpawn,
  MapStationDef,
  NpcDef,
  NpcQuestLineId,
  PlayerSaveState,
  PotionId,
  RemotePlayer,
  ServerRoomInfo,
} from './game/types';
import {
  loadPlayerProfile,
  savePlayerProfile,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
} from './services/firebase';
import { MultiplayerClient } from './services/multiplayer';
import { applyEquippedFontToUI, ensureFontLoaded } from './services/fontLoader';
import { gameAudio } from './services/audio';
import { WorldCanvas } from './components/WorldCanvas';
import { TitleScreen } from './components/TitleScreen';
import { GameHud, type RollCooldownState } from './components/GameHud';
import { SlotRollOverlay } from './components/SlotRollOverlay';
import { Cutscene3D } from './components/Cutscene3D';
import { InventoryModal } from './components/InventoryModal';
import { NpcModal } from './components/NpcModal';
import { QuestsModal } from './components/QuestsModal';
import { ShopModal } from './components/ShopModal';
import { SettingsModal } from './components/SettingsModal';
import { MemoryMatchModal } from './components/MemoryMatchModal';
import { DailyShopModal } from './components/DailyShopModal';
import { TypewriterSprintModal } from './components/TypewriterSprintModal';
import { FountainModal } from './components/FountainModal';
import { TutorialModal } from './components/TutorialModal';
import { ErrorBoundary } from './components/ErrorBoundary';

const LOCAL_SAVE_KEY = 'font_rng_local_save_v1';

type ActiveModal =
  | null
  | { kind: 'inventory' }
  | { kind: 'quests' }
  | { kind: 'shop' }
  | { kind: 'settings'; tab: 'autoroll' | 'servers' | 'account' }
  | { kind: 'npc'; npc: NpcDef }
  | { kind: 'memory_match' }
  | { kind: 'daily_shop' }
  | { kind: 'typewriter_sprint' }
  | { kind: 'wishing_fountain' }
  | { kind: 'tutorial' };

function loadLocalSave(): PlayerSaveState | null {
  try {
    const raw = localStorage.getItem(LOCAL_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerSaveState;
    if (!parsed || typeof parsed.coins !== 'number' || !Array.isArray(parsed.inventory)) {
      return null;
    }
    const nameCheck = typeof parsed.username === 'string' ? validateUsername(parsed.username) : { ok: false, cleaned: '' };
    return {
      ...parsed,
      username: nameCheck.ok ? nameCheck.cleaned : 'Player',
      recipeProgress: parsed.recipeProgress ?? {},
      autoAddRecipeId: parsed.autoAddRecipeId ?? null,
      activityState: normalizeActivityState(parsed.activityState),
      npcQuestState: normalizeNpcQuestState(parsed.npcQuestState),
    };
  } catch {
    return null;
  }
}

function getGuestId(): string {
  const existing = sessionStorage.getItem('font_rng_guest_id');
  if (existing) return existing;
  const id = `guest_${Math.random().toString(36).slice(2, 9)}`;
  sessionStorage.setItem('font_rng_guest_id', id);
  return id;
}

function FontRngGame() {
  const autoStart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [gamePhase, setGamePhase] = useState<'title' | 'playing'>(autoStart ? 'playing' : 'title');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [playerState, setPlayerState] = useState<PlayerSaveState>(() => {
    const saved = loadLocalSave();
    if (saved) return saved;
    const gId = getGuestId();
    return createInitialPlayerState(gId, `Dot_${gId.slice(-4).toUpperCase()}`);
  });

  const isNewCloudDocRef = useRef(true);
  const stateRef = useRef(playerState);
  stateRef.current = playerState;

  // World & multiplayer refs (decoupled from 60fps canvas loop)
  const playerPosRef = useRef<{ x: number; y: number }>({ ...SPAWN_POINT });
  const remotePlayersRef = useRef<Map<string, RemotePlayer>>(new Map());
  const spawnsRef = useRef<Map<string, MapSpawn>>(new Map());
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [roomInfo, setRoomInfo] = useState<ServerRoomInfo>({
    id: 'server_1',
    name: 'Server 1',
    playerCount: 1,
    maxPlayers: 30,
  });
  const [serversList, setServersList] = useState<ServerRoomInfo[]>([
    { id: 'server_1', name: 'Server 1', playerCount: 1, maxPlayers: 30 },
  ]);
  const [nearNpc, setNearNpc] = useState<NpcDef | null>(null);
  const [nearStation, setNearStation] = useState<MapStationDef | null>(null);
  const [nearEasterEgg, setNearEasterEgg] = useState<EasterEggDef | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [muted, setMuted] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [latestAnnouncement, setLatestAnnouncement] = useState<GlobalAnnouncement | null>(null);

  // Rolling, Cooldown & Cutscene state
  const [autoRollActive, setAutoRollActive] = useState(false);
  const autoRollActiveRef = useRef(autoRollActive);
  autoRollActiveRef.current = autoRollActive;

  const rollSeqRef = useRef(0);
  const [rollEpoch, setRollEpoch] = useState(0);
  const [rollCooldown, setRollCooldown] = useState<RollCooldownState | null>(null);
  const rollCooldownRef = useRef(rollCooldown);
  rollCooldownRef.current = rollCooldown;

  const [pendingRoll, setPendingRoll] = useState<{
    rollId: number;
    font: FontDef;
    isSpinning: boolean;
    spinDurationMs: number;
    isBonusRoll: boolean;
    finalLuckUsed: number;
    rollSpeedMultiplier: number;
    autoResolved?: boolean;
  } | null>(null);
  const pendingRollRef = useRef(pendingRoll);
  pendingRollRef.current = pendingRoll;

  const [activeCutsceneFont, setActiveCutsceneFont] = useState<FontDef | null>(null);
  const cutsceneCallbackRef = useRef<(() => void) | null>(null);

  const startRollCooldown = useCallback((rollSpeedMultiplier: number) => {
    const now = Date.now();
    const totalMs = getRollCooldownMs(rollSpeedMultiplier);
    const nextCd: RollCooldownState = {
      startedAt: now,
      endsAt: now + totalMs,
      totalMs,
    };
    rollCooldownRef.current = nextCd;
    setRollCooldown(nextCd);
    setRollEpoch((e) => e + 1);
  }, []);

  // Automatically clear rollCooldown state right when endsAt expires
  useEffect(() => {
    if (!rollCooldown) return;
    const remaining = rollCooldown.endsAt - Date.now();
    if (remaining <= 0) {
      rollCooldownRef.current = null;
      setRollCooldown(null);
      return;
    }
    const timer = window.setTimeout(() => {
      rollCooldownRef.current = null;
      setRollCooldown(null);
    }, remaining + 8);
    return () => clearTimeout(timer);
  }, [rollCooldown]);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const autoTutorialTriggeredRef = useRef(false);
  useEffect(() => {
    if (gamePhase !== 'playing' || autoStart || autoTutorialTriggeredRef.current) return;
    const act = normalizeActivityState(playerState.activityState);
    if (!act.tutorialCompleted && playerState.totalRolls === 0) {
      autoTutorialTriggeredRef.current = true;
      setActiveModal({ kind: 'tutorial' });
    }
  }, [gamePhase, autoStart, playerState.activityState, playerState.totalRolls]);

  const handleDismissTutorial = useCallback((completed: boolean = false) => {
    setActiveModal(null);
    setPlayerState((prev) => {
      const act = normalizeActivityState(prev.activityState);
      if (act.tutorialCompleted) return prev;
      return {
        ...prev,
        activityState: {
          ...act,
          tutorialCompleted: true,
        },
      };
    });
    if (completed) {
      showToast('Tutorial completed! Press Space to roll.');
    }
  }, [showToast]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gamePhase;
  }, [gamePhase]);

  // Apply equipped font across entire game UI whenever equippedFontId changes
  const equippedFont = useMemo(
    () => getFontById(playerState.equippedFontId),
    [playerState.equippedFontId]
  );

  useEffect(() => {
    applyEquippedFontToUI(equippedFont);
    mpClientRef.current?.updateProfile({
      username: playerState.username,
      equippedFontId: playerState.equippedFontId,
      vipOwned: playerState.vipOwned,
      leftArmGearId: playerState.leftArmGearId,
      rightArmGearId: playerState.rightArmGearId,
    });
  }, [
    equippedFont,
    playerState.username,
    playerState.equippedFontId,
    playerState.vipOwned,
    playerState.leftArmGearId,
    playerState.rightArmGearId,
  ]);

  // Persist locally & debounced to Firestore when signed in with Google
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(playerState));
    } catch {
      // Ignore storage quota errors
    }

    if (!user || user.uid !== playerState.uid) return;
    const timer = window.setTimeout(() => {
      savePlayerProfile(stateRef.current, isNewCloudDocRef.current)
        .then(() => {
          isNewCloudDocRef.current = false;
        })
        .catch(() => {
          // Structured error already logged by handleFirestoreError
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [playerState, user]);

  // Prune expired buffs cleanly every 2s so HUD & calculations stay sharp
  useEffect(() => {
    const id = window.setInterval(() => {
      setPlayerState((prev) => {
        const live = pruneExpiredBuffs(prev.activeBuffs, Date.now());
        if (live.length === prev.activeBuffs.length) return prev;
        return { ...prev, activeBuffs: live };
      });
    }, 2000);
    return () => clearInterval(id);
  }, []);

  // Subscribe to Firebase Google Auth
  useEffect(() => {
    return subscribeAuth(async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) return;
      const rawGoogleName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Player').slice(0, 32);
      const googleCheck = validateUsername(rawGoogleName);
      const googleName = googleCheck.ok ? googleCheck.cleaned : 'Player';
      try {
        const cloud = await loadPlayerProfile(fbUser.uid);
        if (cloud) {
          isNewCloudDocRef.current = false;
          const cloudCheck = validateUsername(cloud.username ?? '');
          const safeCloudName = cloudCheck.ok ? cloudCheck.cleaned : googleName;
          setPlayerState({
            ...cloud,
            uid: fbUser.uid,
            username: safeCloudName,
            recipeProgress: cloud.recipeProgress ?? {},
            autoAddRecipeId: cloud.autoAddRecipeId ?? null,
            activityState: normalizeActivityState(cloud.activityState),
            npcQuestState: normalizeNpcQuestState(cloud.npcQuestState),
          });
          showToast(`Welcome back, ${safeCloudName}!`);
        } else {
          isNewCloudDocRef.current = true;
          setPlayerState((prev) => ({
            ...prev,
            uid: fbUser.uid,
            username:
              prev.username && !prev.username.startsWith('Dot_') ? prev.username : googleName,
          }));
        }
      } catch {
        setPlayerState((prev) => ({
          ...prev,
          uid: fbUser.uid,
          username:
            prev.username && !prev.username.startsWith('Dot_') ? prev.username : googleName,
        }));
      }
    });
  }, [showToast]);

  // Initialize Real-Time WebSocket Multiplayer Client
  useEffect(() => {
    const client = new MultiplayerClient({
      onInit: (data) => {
        setRoomInfo(data.room);
        if (data.servers.length > 0) setServersList(data.servers);
        remotePlayersRef.current.clear();
        for (const p of data.players) {
          remotePlayersRef.current.set(p.id, p);
          ensureFontLoaded(getFontById(p.equippedFontId));
        }
        spawnsRef.current.clear();
        for (const s of data.spawns) {
          spawnsRef.current.set(s.id, s);
        }
        if (data.announcements.length > 0) {
          setLatestAnnouncement(data.announcements[data.announcements.length - 1]);
        }
      },
      onPlayerJoined: (player) => {
        remotePlayersRef.current.set(player.id, player);
        ensureFontLoaded(getFontById(player.equippedFontId));
        setRoomInfo((r) => ({ ...r, playerCount: remotePlayersRef.current.size + 1 }));
      },
      onPlayerLeft: (playerId) => {
        remotePlayersRef.current.delete(playerId);
        setRoomInfo((r) => ({ ...r, playerCount: remotePlayersRef.current.size + 1 }));
      },
      onPlayerMoved: (id, x, y) => {
        const existing = remotePlayersRef.current.get(id);
        if (existing) {
          existing.x = x;
          existing.y = y;
        }
      },
      onPlayerUpdated: (player) => {
        remotePlayersRef.current.set(player.id, player);
        ensureFontLoaded(getFontById(player.equippedFontId));
      },
      onSpawnAdded: (spawn) => {
        spawnsRef.current.set(spawn.id, spawn);
      },
      onSpawnRemoved: (spawnId) => {
        spawnsRef.current.delete(spawnId);
      },
      onSpawnCollected: ({ spawnId, kind, amount, vipSilent }) => {
        spawnsRef.current.delete(spawnId);
        if (kind === 'coin') {
          gameAudio.playCoinPickup();
          setPlayerState((prev) => {
            let next = incrementQuestMetric({ ...prev, coins: prev.coins + amount }, 'mapPickups', 1);
            next = bumpNpcQuestStats(next, { mapPickups: 1, coinsEarned: amount });
            return next;
          });
          showToast(`${vipSilent ? 'VIP Auto-Collected' : 'Found'} +${amount} Coins!`);
        } else if (kind === 'luck_potion' || kind === 'speed_potion') {
          gameAudio.playPotionDrink();
          const pName = POTION_DEFS[kind].name;
          setPlayerState((prev) => {
            const nextPotions = { ...prev.potions };
            nextPotions[kind] = (nextPotions[kind] ?? 0) + amount;
            let next = incrementQuestMetric({ ...prev, potions: nextPotions }, 'mapPickups', 1);
            next = bumpNpcQuestStats(next, { mapPickups: 1 });
            next = recordPotionsGained(next, { [kind]: amount });
            return next;
          });
          showToast(`${vipSilent ? 'VIP Auto-Collected' : 'Found'} ${pName}!`);
        }
      },
      onAnnouncement: (ann) => {
        setLatestAnnouncement(ann);
      },
      onServersList: (list) => {
        if (list.length > 0) setServersList(list);
      },
    });

    mpClientRef.current = client;
    client.connect({
      id: stateRef.current.uid,
      username: stateRef.current.username,
      equippedFontId: stateRef.current.equippedFontId,
      vipOwned: stateRef.current.vipOwned,
      x: playerPosRef.current.x,
      y: playerPosRef.current.y,
      leftArmGearId: stateRef.current.leftArmGearId,
      rightArmGearId: stateRef.current.rightArmGearId,
    });

    return () => {
      client.disconnect();
    };
  }, [showToast]);

  // Derived real-time player stats (triggers exact luck formula for the upcoming roll)
  const liveStats = useMemo(
    () =>
      computePlayerStats(
        {
          activeBuffs: playerState.activeBuffs,
          leftArmGearId: playerState.leftArmGearId,
          rightArmGearId: playerState.rightArmGearId,
          vipOwned: playerState.vipOwned,
        },
        playerState.totalRolls + 1
      ),
    [
      playerState.activeBuffs,
      playerState.leftArmGearId,
      playerState.rightArmGearId,
      playerState.vipOwned,
      playerState.totalRolls,
    ]
  );

  // Count claimable daily login + quests for HUD indicator
  const claimableQuestsCount = useMemo(() => {
    const synced = syncQuestPeriods(playerState.questState);
    let count = canClaimDailyLogin(synced) ? 1 : 0;
    for (const q of DAILY_QUESTS) {
      if (!synced.dailyClaimed[q.id] && (synced.dailyProgress[q.id] ?? 0) >= q.target) count++;
    }
    for (const q of WEEKLY_QUESTS) {
      const val =
        q.metric === 'uniqueDiscovered'
          ? playerState.discoveredFontIds.length
          : synced.weeklyProgress[q.id] ?? 0;
      if (!synced.weeklyClaimed[q.id] && val >= q.target) count++;
    }
    return count;
  }, [playerState.questState, playerState.discoveredFontIds.length]);

  const claimableNpcIds = useMemo(() => {
    const ids: NpcQuestLineId[] = ['horacio', 'michael', 'vincent'];
    return ids.filter((id) => getNpcClaimableCount(playerState, id) > 0);
  }, [playerState]);

  const finalizeRolledFontAction = useCallback(
    (font: FontDef, action: 'equip' | 'keep' | 'delete', clearPending = true) => {
      if (clearPending) {
        setPendingRoll(null);
      }
      const suppressRoutineToast =
        !clearPending &&
        autoRollActiveRef.current &&
        (stateRef.current.autoRollSettings.rollDisplayDuringAutoQuick ?? 'full') === 'hidden';

      if (action === 'delete') {
        if (!suppressRoutineToast) {
          showToast(`Deleted ${font.name}`);
        }
        return;
      }

      setPlayerState((prev) => {
        if (prev.inventory.length >= prev.storageCapacity) {
          showToast('Storage is full! Upgrade storage or delete a font.');
          return prev;
        }
        const instanceId = `${font.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const nextInv = [...prev.inventory, { instanceId, fontId: font.id, rolledAt: Date.now() }];
        return {
          ...prev,
          inventory: nextInv,
          equippedFontId: action === 'equip' ? font.id : prev.equippedFontId,
        };
      });

      if (!suppressRoutineToast) {
        showToast(
          action === 'equip'
            ? `Equipped ${font.name} (${formatRarity(font.rarity)})!`
            : `Saved ${font.name} to inventory.`
        );
      }
    },
    [showToast]
  );

  const resolveAutoRollFont = useCallback(
    (font: FontDef) => {
      const previewAutoAdd = tryAutoAddRolledFont(stateRef.current, font);
      if (previewAutoAdd.added) {
        setPlayerState((prev) => tryAutoAddRolledFont(prev, font).nextState);
        const suppressRoutineToast =
          autoRollActiveRef.current &&
          (stateRef.current.autoRollSettings.rollDisplayDuringAutoQuick ?? 'full') === 'hidden';
        if (!suppressRoutineToast) {
          showToast(
            `Auto-Added ${font.name} (${previewAutoAdd.newCount}/${previewAutoAdd.targetCount} ${previewAutoAdd.recipeName})`
          );
        }
        return;
      }

      const keep = shouldAutoKeepFont(font, stateRef.current.autoRollSettings);
      const currEq = getFontById(stateRef.current.equippedFontId);
      const action = !keep
        ? 'delete'
        : stateRef.current.autoRollSettings.autoEquipRarer && font.rarity > currEq.rarity
        ? 'equip'
        : 'keep';
      finalizeRolledFontAction(font, action, false);
    },
    [finalizeRolledFontAction, showToast]
  );

  // Core Roll Trigger — invokes exact encapsulated luck formula on every roll!
  const triggerRoll = useCallback(() => {
    if (activeCutsceneFont) return;
    const currPending = pendingRollRef.current;
    if (currPending && currPending.isSpinning) return;
    if (currPending && !currPending.isSpinning && !currPending.autoResolved && !autoRollActiveRef.current) {
      return;
    }
    if (rollCooldownRef.current && Date.now() < rollCooldownRef.current.endsAt) {
      return;
    }

    const current = stateRef.current;
    const nextRollNumber = current.totalRolls + 1;
    const stats = computePlayerStats(
      {
        activeBuffs: current.activeBuffs,
        leftArmGearId: current.leftArmGearId,
        rightArmGearId: current.rightArmGearId,
        vipOwned: current.vipOwned,
      },
      nextRollNumber
    );

    const rolled = rollFontWithLuck(stats.luck.finalLuck);
    ensureFontLoaded(rolled);

    // Update roll counter, consume 1-roll / Warp buffs, update discovered catalog & quest progress
    setPlayerState((prev) => {
      const consumedBuffs = consumeRollBuffs(prev.activeBuffs, Date.now());
      const discovered = prev.discoveredFontIds.includes(rolled.id)
        ? prev.discoveredFontIds
        : [...prev.discoveredFontIds, rolled.id];

      let updated: PlayerSaveState = {
        ...prev,
        totalRolls: nextRollNumber,
        activeBuffs: consumedBuffs,
        discoveredFontIds: discovered,
      };
      updated = incrementQuestMetric(updated, 'rolls', 1);
      if (rolled.rarity >= 100) {
        updated = incrementQuestMetric(updated, 'rareRolls', 1);
      }
      if (discovered.length !== prev.discoveredFontIds.length) {
        updated = incrementQuestMetric(updated, 'uniqueDiscovered', 1);
      }
      updated = bumpNpcQuestStats(updated, {
        rolls: 1,
        rare100Rolls: rolled.rarity >= 100 ? 1 : 0,
        rare1kRolls: rolled.rarity >= 1_000 ? 1 : 0,
        rare10kRolls: rolled.rarity >= 10_000 ? 1 : 0,
        rare100kRolls: rolled.rarity >= 100_000 ? 1 : 0,
        rare1mRolls: rolled.rarity >= 1_000_000 ? 1 : 0,
        rare10mRolls: rolled.rarity >= 10_000_000 ? 1 : 0,
        rare100mRolls: rolled.rarity >= 100_000_000 ? 1 : 0,
      });
      return updated;
    });

    if (rolled.rarity >= 1_000) {
      mpClientRef.current?.announceRareRoll(rolled.id, rolled.name, rolled.rarity);
    }

    const useQuickRoll = current.quickRollOwned && current.quickRollEnabled;
    const spinDurationMs = getRollDurationMs(stats.rollSpeedMultiplier, useQuickRoll);
    const rollId = ++rollSeqRef.current;

    if (useQuickRoll) {
      // Quick Roll removes the spinning cutscene; Roll Speed drives the Roll Cooldown!
      if (shouldPlayCutsceneForFont(rolled, current.autoRollSettings)) {
        setPendingRoll(null);
        cutsceneCallbackRef.current = () => {
          setActiveCutsceneFont(null);
          if (autoRollActiveRef.current) {
            resolveAutoRollFont(rolled);
            setPendingRoll({
              rollId,
              font: rolled,
              isSpinning: false,
              spinDurationMs: 0,
              isBonusRoll: stats.luck.isBonusRoll,
              finalLuckUsed: stats.luck.finalLuck,
              rollSpeedMultiplier: stats.rollSpeedMultiplier,
              autoResolved: true,
            });
          } else {
            setPendingRoll({
              rollId,
              font: rolled,
              isSpinning: false,
              spinDurationMs: 0,
              isBonusRoll: stats.luck.isBonusRoll,
              finalLuckUsed: stats.luck.finalLuck,
              rollSpeedMultiplier: stats.rollSpeedMultiplier,
              autoResolved: false,
            });
          }
          startRollCooldown(stats.rollSpeedMultiplier);
        };
        setActiveCutsceneFont(rolled);
      } else if (autoRollActiveRef.current) {
        gameAudio.playRollReveal(rolled.rarity);
        resolveAutoRollFont(rolled);
        setPendingRoll({
          rollId,
          font: rolled,
          isSpinning: false,
          spinDurationMs: 0,
          isBonusRoll: stats.luck.isBonusRoll,
          finalLuckUsed: stats.luck.finalLuck,
          rollSpeedMultiplier: stats.rollSpeedMultiplier,
          autoResolved: true,
        });
        startRollCooldown(stats.rollSpeedMultiplier);
      } else {
        gameAudio.playRollReveal(rolled.rarity);
        setPendingRoll({
          rollId,
          font: rolled,
          isSpinning: false,
          spinDurationMs: 0,
          isBonusRoll: stats.luck.isBonusRoll,
          finalLuckUsed: stats.luck.finalLuck,
          rollSpeedMultiplier: stats.rollSpeedMultiplier,
          autoResolved: false,
        });
        startRollCooldown(stats.rollSpeedMultiplier);
      }
      return;
    }

    // Standard floating slot-machine rotation cutscene (fixed 1600ms spin duration; cooldown starts after spin)
    setPendingRoll({
      rollId,
      font: rolled,
      isSpinning: true,
      spinDurationMs,
      isBonusRoll: stats.luck.isBonusRoll,
      finalLuckUsed: stats.luck.finalLuck,
      rollSpeedMultiplier: stats.rollSpeedMultiplier,
      autoResolved: false,
    });
  }, [activeCutsceneFont, resolveAutoRollFont, startRollCooldown]);

  const handleSpinComplete = useCallback(
    (completedRollId: number) => {
      const curr = pendingRollRef.current;
      if (!curr || curr.rollId !== completedRollId || !curr.isSpinning) return;

      const rolled = curr.font;
      const settings = stateRef.current.autoRollSettings;

      // Launch EPIC 3D cutscene if rarity meets configured cutscene threshold!
      if (shouldPlayCutsceneForFont(rolled, settings)) {
        setPendingRoll(null);
        cutsceneCallbackRef.current = () => {
          setActiveCutsceneFont(null);
          if (autoRollActiveRef.current) {
            resolveAutoRollFont(rolled);
            setPendingRoll({ ...curr, isSpinning: false, autoResolved: true });
          } else {
            setPendingRoll({ ...curr, isSpinning: false, autoResolved: false });
          }
          startRollCooldown(curr.rollSpeedMultiplier);
        };
        setActiveCutsceneFont(rolled);
        return;
      }

      if (autoRollActiveRef.current) {
        resolveAutoRollFont(rolled);
        setPendingRoll({ ...curr, isSpinning: false, autoResolved: true });
        startRollCooldown(curr.rollSpeedMultiplier);
        return;
      }

      setPendingRoll({ ...curr, isSpinning: false, autoResolved: false });
      startRollCooldown(curr.rollSpeedMultiplier);
    },
    [resolveAutoRollFont, startRollCooldown]
  );

  // Auto-Roll continuous scheduler — triggered reliably by rollEpoch & rollCooldown expiry
  useEffect(() => {
    if (!autoRollActive || gamePhase !== 'playing' || activeCutsceneFont) return;
    if (pendingRoll?.isSpinning) return;
    if (pendingRoll && !pendingRoll.autoResolved) return;

    const now = Date.now();
    const cooldownRem = rollCooldown && rollCooldown.endsAt > now ? rollCooldown.endsAt - now : 0;
    const delayMs = Math.max(15, cooldownRem);

    const timer = window.setTimeout(() => {
      triggerRoll();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [
    autoRollActive,
    gamePhase,
    activeCutsceneFont,
    pendingRoll,
    rollCooldown,
    rollEpoch,
    triggerRoll,
  ]);

  // Global keyboard shortcuts during gameplay (Space = Roll, Escape = Close Modal)
  useEffect(() => {
    if (gamePhase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (activeCutsceneFont) {
          cutsceneCallbackRef.current?.();
          return;
        }
        if (activeModal) {
          if (activeModal.kind === 'tutorial') {
            handleDismissTutorial(false);
          } else {
            setActiveModal(null);
          }
          return;
        }
      }
      if (e.key === ' ' && !activeModal && !activeCutsceneFont) {
        e.preventDefault();
        triggerRoll();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gamePhase, activeModal, activeCutsceneFont, triggerRoll, handleDismissTutorial]);

  // Handlers
  const handleSignInGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    await signOutGoogle();
    showToast('Signed out of Google.');
  }, [showToast]);

  const handleUpdateUsername = useCallback(
    (nextUsername: string) => {
      const res = validateUsername(nextUsername);
      if (!res.ok) {
        showToast(res.reason ?? 'Inappropriate username');
        return;
      }
      setPlayerState((prev) => ({ ...prev, username: res.cleaned }));
      showToast(`Username: ${res.cleaned}`);
    },
    [showToast]
  );

  const handleInteractStation = useCallback((station: MapStationDef) => {
    setActiveModal({ kind: station.id });
  }, []);

  const handleInteractEasterEgg = useCallback(
    (egg: EasterEggDef) => {
      gameAudio.playCoinPickup();
      const prevAct = normalizeActivityState(stateRef.current.activityState);
      if (!prevAct.discoveredEasterEggs.includes(egg.id)) {
        const nextCount = prevAct.discoveredEasterEggs.length + 1;
        setPlayerState((prev) => {
          const act = normalizeActivityState(prev.activityState);
          if (act.discoveredEasterEggs.includes(egg.id)) return prev;
          return {
            ...prev,
            activityState: {
              ...act,
              discoveredEasterEggs: [...act.discoveredEasterEggs, egg.id],
            },
          };
        });
        showToast(`${egg.glyph} ${nextCount}/${MAP_EASTER_EGGS.length}`);
      } else {
        showToast(`${egg.glyph}`);
      }
    },
    [showToast]
  );

  const handleConsumeMemoryCooldown = useCallback((nowMs: number) => {
    setPlayerState((prev) => {
      const act = normalizeActivityState(prev.activityState);
      return incrementQuestMetric(
        {
          ...prev,
          activityState: { ...act, memoryMatchLastPlayedAt: nowMs },
        },
        'minigamesPlayed',
        1
      );
    });
  }, []);

  const handleClaimMemoryPair = useCallback(
    (reward: MemoryRewardDef) => {
      setPlayerState((prev) => grantMemoryPairReward(prev, reward));
      showToast(reward.label);
    },
    [showToast]
  );

  const handlePurchaseDailyOffer = useCallback(
    (offerId: string, dateKey: string) => {
      const res = purchaseDailyShopOffer(stateRef.current, offerId, dateKey);
      if (!res.ok) {
        showToast(res.error ?? 'Purchase failed');
        return;
      }
      gameAudio.playCraft();
      setPlayerState(res.nextState);
      showToast(`${res.label}`);
    },
    [showToast]
  );

  const handleCompleteTypewriterSprint = useCallback(
    (score: number) => {
      const res = completeTypewriterSprint(stateRef.current, score);
      if (res.coinsEarned > 0) gameAudio.playCoinPickup();
      setPlayerState(incrementQuestMetric(res.nextState, 'minigamesPlayed', 1));
      return { coinsEarned: res.coinsEarned, bonusSpeedPotion: res.bonusSpeedPotion };
    },
    []
  );

  const handleTossFountainCoin = useCallback(() => {
    const res = tossCoinInFountain(stateRef.current);
    if (!res.ok) {
      showToast(res.error ?? 'Cannot toss coin');
      return { ok: false, error: res.error };
    }
    gameAudio.playPotionDrink();
    setPlayerState(incrementQuestMetric(res.nextState, 'minigamesPlayed', 1));
    if (res.rewardLabel) showToast(res.rewardLabel);
    return { ok: true, rewardLabel: res.rewardLabel };
  }, [showToast]);

  const handleDrinkPotion = useCallback(
    (potionId: PotionId) => {
      const current = stateRef.current;
      const owned = current.potions[potionId] ?? 0;
      if (owned <= 0) {
        showToast('You do not own this potion.');
        return;
      }
      const res = applyPotionBuff(current.activeBuffs, potionId, Date.now());
      if (!res.ok) {
        showToast(res.error ?? 'Cannot drink potion right now.');
        return;
      }
      gameAudio.playPotionDrink();
      setPlayerState((prev) =>
        incrementQuestMetric(
          bumpNpcQuestStats(
            {
              ...prev,
              potions: { ...prev.potions, [potionId]: Math.max(0, (prev.potions[potionId] ?? 0) - 1) },
              activeBuffs: res.activeBuffs,
            },
            { potionsDrunk: 1 }
          ),
          'potionsDrunk',
          1
        )
      );
      showToast(`Activated ${POTION_DEFS[potionId].name}!`);
    },
    [showToast]
  );

  const handleClaimNpcQuest = useCallback(
    (npcId: NpcQuestLineId) => {
      const res = claimNpcQuestWithWeekly(stateRef.current, npcId);
      if (!res.ok) {
        showToast(res.error ?? 'Requirements not met.');
        return;
      }
      gameAudio.playCoinPickup();
      setPlayerState(res.nextState);
      if (res.unlockedFontName) {
        showToast(`Unlocked ${res.unlockedFontName}!`);
      } else {
        showToast('Quest claimed!');
      }
    },
    [showToast]
  );

  const handleCraftPotion = useCallback(
    (potionId: PotionId) => {
      const res = craftPotion(stateRef.current, potionId);
      if (!res.ok) {
        showToast(res.error ?? 'Missing crafting materials.');
        return;
      }
      gameAudio.playCraft();
      setPlayerState(res.nextState);
      showToast(`Crafted ${POTION_DEFS[potionId].name}!`);
    },
    [showToast]
  );

  const handleCraftGear = useCallback(
    (gearId: string) => {
      const res = craftGear(stateRef.current, gearId);
      if (!res.ok) {
        showToast(res.error ?? 'Missing forging materials.');
        return;
      }
      gameAudio.playCraft();
      setPlayerState(res.nextState);
      showToast('Forged and equipped arm gear!');
    },
    [showToast]
  );

  const handleDepositRecipeFonts = useCallback(
    (recipeId: string) => {
      const res = depositInventoryFontsToRecipe(stateRef.current, recipeId);
      if (res.addedCount === 0) {
        showToast('No matching fonts in bag.');
        return;
      }
      gameAudio.playCraft();
      setPlayerState((prev) => depositInventoryFontsToRecipe(prev, recipeId).nextState);
      showToast(`Added ${res.addedCount} font${res.addedCount === 1 ? '' : 's'} to recipe.`);
    },
    [showToast]
  );

  const handleToggleAutoAdd = useCallback(
    (recipeId: string) => {
      const nextId = stateRef.current.autoAddRecipeId === recipeId ? null : recipeId;
      setPlayerState((prev) => ({
        ...prev,
        autoAddRecipeId: prev.autoAddRecipeId === recipeId ? null : recipeId,
      }));
      if (nextId) {
        const info = getCraftingRecipeById(nextId);
        showToast(`Auto-Add: ${info?.name ?? nextId}`);
      } else {
        showToast('Auto-Add: OFF');
      }
    },
    [showToast]
  );

  const autoAddSummary = useMemo(() => {
    const recipeId = playerState.autoAddRecipeId;
    if (!recipeId) return null;
    const entry = getCraftingRecipeById(recipeId);
    if (!entry || !entry.recipe.requiredFonts) return null;
    const progress = (playerState.recipeProgress ?? {})[recipeId] ?? {};
    return {
      recipeId,
      name: entry.name,
      fonts: entry.recipe.requiredFonts.map((req) => ({
        fontId: req.fontId,
        fontName: getFontById(req.fontId).name,
        deposited: Math.min(req.count, Math.max(0, progress[req.fontId] ?? 0)),
        target: req.count,
      })),
    };
  }, [playerState.autoAddRecipeId, playerState.recipeProgress]);

  const handleBuyPotionPack = useCallback(
    (packId: string) => {
      const pack = POTION_PACKS.find((p) => p.id === packId);
      if (!pack) return;
      if (stateRef.current.coins < pack.costCoins) {
        showToast('Not enough Coins.');
        return;
      }
      gameAudio.playCraft();
      let bonusLabel = '';
      setPlayerState((prev) => {
        const nextPotions = { ...prev.potions };
        for (const [pId, qty] of Object.entries(pack.grants)) {
          const key = pId as PotionId;
          nextPotions[key] = (nextPotions[key] ?? 0) + (qty ?? 0);
        }
        const gained: Partial<Record<PotionId, number>> = { ...pack.grants };
        if (pack.bonusCrate) {
          const r = Math.random();
          let bonusId: PotionId = 'fortune_2';
          if (r < 0.08) bonusId = 'popping_potion';
          else if (r < 0.25) bonusId = 'fortune_3';
          else if (r < 0.42) bonusId = 'haste_3';
          else if (r < 0.7) bonusId = 'fortune_2';
          else bonusId = 'haste_2';
          nextPotions[bonusId] = (nextPotions[bonusId] ?? 0) + 1;
          gained[bonusId] = (gained[bonusId] ?? 0) + 1;
          bonusLabel = ` + Bonus ${POTION_DEFS[bonusId].name}!`;
        }
        return recordPotionsGained(
          {
            ...prev,
            coins: prev.coins - pack.costCoins,
            potions: nextPotions,
          },
          gained
        );
      });
      showToast(`Purchased ${pack.name}${bonusLabel}`);
    },
    [showToast]
  );

  const handleUpgradeStorage = useCallback(() => {
    const cost = getNextStorageUpgradeCost(stateRef.current.storageCapacity);
    if (stateRef.current.storageCapacity >= MAX_STORAGE_CAPACITY) return;
    if (stateRef.current.coins < cost) {
      showToast(`Need ${cost.toLocaleString()} Coins to upgrade storage.`);
      return;
    }
    gameAudio.playCraft();
    setPlayerState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      storageCapacity: Math.min(MAX_STORAGE_CAPACITY, prev.storageCapacity + STORAGE_UPGRADE_STEP),
    }));
    showToast(`Storage expanded by +${STORAGE_UPGRADE_STEP} slots!`);
  }, [showToast]);

  const handlePreviewCutscene = useCallback((font: FontDef) => {
    setActiveModal(null);
    cutsceneCallbackRef.current = () => {
      setActiveCutsceneFont(null);
    };
    setActiveCutsceneFont(font);
  }, []);

  const configuredAutoQuickDisplayMode: AutoQuickRollDisplayMode =
    playerState.autoRollSettings.rollDisplayDuringAutoQuick ?? 'full';
  const isAutoOrQuickActive =
    autoRollActive || (playerState.quickRollOwned && playerState.quickRollEnabled);
  const activeRollDisplayMode: AutoQuickRollDisplayMode = isAutoOrQuickActive
    ? configuredAutoQuickDisplayMode
    : 'full';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#E7E3D9] font-equipped-ui">
      {/* 2D Top-Down Square Map Canvas */}
      <WorldCanvas
        isPlaying={gamePhase === 'playing'}
        playerPosRef={playerPosRef}
        username={playerState.username}
        equippedFontId={playerState.equippedFontId}
        vipOwned={playerState.vipOwned}
        leftArmGearId={playerState.leftArmGearId}
        rightArmGearId={playerState.rightArmGearId}
        discoveredEasterEggs={playerState.activityState?.discoveredEasterEggs ?? []}
        remotePlayersRef={remotePlayersRef}
        spawnsRef={spawnsRef}
        claimableNpcIds={claimableNpcIds}
        modalOpen={activeModal !== null || activeCutsceneFont !== null}
        cutsceneActive={activeCutsceneFont !== null}
        onPlayerMove={(x, y) => mpClientRef.current?.sendMove(x, y)}
        onCollectSpawn={(spawn, vipAuto) => mpClientRef.current?.collectSpawn(spawn.id, vipAuto)}
        onInteractNpc={(npc) => setActiveModal({ kind: 'npc', npc })}
        onNearNpcChange={setNearNpc}
        onInteractStation={handleInteractStation}
        onNearStationChange={setNearStation}
        onInteractEasterEgg={handleInteractEasterEgg}
        onNearEasterEggChange={setNearEasterEgg}
      />

      {/* Title Screen */}
      {gamePhase === 'title' && (
        <TitleScreen
          user={user}
          username={playerState.username}
          authLoading={authLoading}
          authError={authError}
          onStart={() => setGamePhase('playing')}
          onSignInGoogle={handleSignInGoogle}
        />
      )}

      {/* Playing HUD */}
      {gamePhase === 'playing' && (
        <GameHud
          coins={playerState.coins}
          totalRolls={playerState.totalRolls}
          storageUsed={playerState.inventory.length}
          storageCapacity={playerState.storageCapacity}
          luck={liveStats.luck}
          rollSpeedMultiplier={liveStats.rollSpeedMultiplier}
          rollCooldown={rollCooldown}
          vipOwned={playerState.vipOwned}
          quickRollOwned={playerState.quickRollOwned}
          quickRollEnabled={playerState.quickRollEnabled}
          autoRollActive={autoRollActive}
          autoQuickDisplayMode={configuredAutoQuickDisplayMode}
          isRolling={Boolean(pendingRoll?.isSpinning)}
          equippedFont={equippedFont}
          activeBuffs={playerState.activeBuffs}
          nearNpc={nearNpc}
          nearStation={nearStation}
          nearEasterEgg={nearEasterEgg}
          discoveredEggsCount={(playerState.activityState?.discoveredEasterEggs ?? []).length}
          totalEggsCount={MAP_EASTER_EGGS.length}
          room={roomInfo}
          username={playerState.username}
          isSignedIn={Boolean(user)}
          claimableQuestsCount={claimableQuestsCount}
          muted={muted}
          toastMessage={toastMessage}
          latestAnnouncement={latestAnnouncement}
          onRoll={triggerRoll}
          onToggleAutoRoll={() => {
            setAutoRollActive((prev) => {
              const next = !prev;
              if (next) {
                const curr = pendingRollRef.current;
                if (curr && !curr.isSpinning && !curr.autoResolved) {
                  resolveAutoRollFont(curr.font);
                  setPendingRoll(null);
                  startRollCooldown(curr.rollSpeedMultiplier);
                }
              } else if (pendingRollRef.current?.autoResolved) {
                setPendingRoll(null);
              }
              return next;
            });
          }}
          onToggleQuickRoll={() => {
            if (!playerState.quickRollOwned) {
              setActiveModal({ kind: 'shop' });
              return;
            }
            setPlayerState((prev) => ({ ...prev, quickRollEnabled: !prev.quickRollEnabled }));
          }}
          onCycleAutoQuickDisplayMode={() => {
            const order: AutoQuickRollDisplayMode[] = ['full', 'minimized', 'hidden'];
            const curr = stateRef.current.autoRollSettings.rollDisplayDuringAutoQuick ?? 'full';
            const next = order[(order.indexOf(curr) + 1) % order.length];
            setPlayerState((prev) => ({
              ...prev,
              autoRollSettings: {
                ...prev.autoRollSettings,
                rollDisplayDuringAutoQuick: next,
              },
            }));
            showToast(
              `Auto & Quick roll display: ${
                next === 'full' ? 'Full' : next === 'minimized' ? 'Minimized' : 'Hidden'
              }`
            );
          }}
          onOpenInventory={() => setActiveModal({ kind: 'inventory' })}
          onOpenQuests={() => setActiveModal({ kind: 'quests' })}
          onOpenShop={() => setActiveModal({ kind: 'shop' })}
          onOpenSettings={() => setActiveModal({ kind: 'settings', tab: 'autoroll' })}
          onOpenServers={() => setActiveModal({ kind: 'settings', tab: 'servers' })}
          onOpenTutorial={() => setActiveModal({ kind: 'tutorial' })}
          onInteractNpc={(npc) => setActiveModal({ kind: 'npc', npc })}
          onInteractStation={handleInteractStation}
          onInteractEasterEgg={handleInteractEasterEgg}
          onToggleMute={() => {
            gameAudio.muted = !muted;
            setMuted(!muted);
          }}
          onSignInOrAccount={() => setActiveModal({ kind: 'settings', tab: 'account' })}
          autoAddSummary={autoAddSummary}
          onClearAutoAdd={() => setPlayerState((prev) => ({ ...prev, autoAddRecipeId: null }))}
          playerPosRef={playerPosRef}
          claimableNpcIds={claimableNpcIds}
        />
      )}

      {/* Floating Slot-Machine Typography Roll Cutscene (no back wheel) */}
      {gamePhase === 'playing' && pendingRoll && !activeCutsceneFont && (
        <SlotRollOverlay
          rollId={pendingRoll.rollId}
          rolledFont={pendingRoll.font}
          isSpinning={pendingRoll.isSpinning}
          spinDurationMs={pendingRoll.spinDurationMs}
          isBonusRoll={pendingRoll.isBonusRoll}
          finalLuckUsed={pendingRoll.finalLuckUsed}
          autoRollActive={autoRollActive}
          inventoryFull={playerState.inventory.length >= playerState.storageCapacity}
          displayMode={activeRollDisplayMode}
          onSpinComplete={handleSpinComplete}
          onEquip={(f) => finalizeRolledFontAction(f, 'equip')}
          onKeep={(f) => finalizeRolledFontAction(f, 'keep')}
          onDelete={(f) => finalizeRolledFontAction(f, 'delete')}
        />
      )}

      {/* Epic 3D Three.js Cutscene for Rare+ Fonts (1 in 1,000 up to Wingdings 1 in 2,500,000,000) */}
      {activeCutsceneFont && (
        <Cutscene3D
          font={activeCutsceneFont}
          onComplete={() => {
            cutsceneCallbackRef.current?.();
          }}
        />
      )}

      {/* Modals */}
      {activeModal?.kind === 'inventory' && (
        <InventoryModal
          state={playerState}
          onClose={() => setActiveModal(null)}
          onEquipFont={(fontId) => {
            setPlayerState((prev) => ({ ...prev, equippedFontId: fontId }));
            showToast(`Equipped ${getFontById(fontId).name}!`);
          }}
          onDeleteFont={(instanceId) => {
            setPlayerState((prev) => {
              if (prev.inventory.length <= 1) return prev;
              const nextInv = prev.inventory.filter((i) => i.instanceId !== instanceId);
              const stillHasEq = nextInv.some((i) => i.fontId === prev.equippedFontId);
              return {
                ...prev,
                inventory: nextInv,
                equippedFontId: stillHasEq ? prev.equippedFontId : nextInv[0].fontId,
              };
            });
          }}
          onSalvageFont={(instanceId) => {
            setPlayerState((prev) => {
              if (prev.inventory.length <= 1) return prev;
              const target = prev.inventory.find((i) => i.instanceId === instanceId);
              if (!target || target.locked) return prev;
              const coinsEarned = getFontSalvageCoins(getFontById(target.fontId).rarity);
              const nextInv = prev.inventory.filter((i) => i.instanceId !== instanceId);
              const stillHasEq = nextInv.some((i) => i.fontId === prev.equippedFontId);
              gameAudio.playCoinPickup();
              showToast(`Salvaged ${getFontById(target.fontId).name} for +${coinsEarned} Coins!`);
              return bumpNpcQuestStats(
                {
                  ...prev,
                  coins: prev.coins + coinsEarned,
                  inventory: nextInv,
                  equippedFontId: stillHasEq ? prev.equippedFontId : nextInv[0].fontId,
                },
                { fontsSalvaged: 1, coinsEarned }
              );
            });
          }}
          onToggleLockFont={(instanceId) => {
            setPlayerState((prev) => ({
              ...prev,
              inventory: prev.inventory.map((item) =>
                item.instanceId === instanceId ? { ...item, locked: !item.locked } : item
              ),
            }));
          }}
          onUpgradeStorage={handleUpgradeStorage}
          onDrinkPotion={handleDrinkPotion}
          onEquipGear={(slot, gearId) => {
            setPlayerState((prev) => ({
              ...prev,
              leftArmGearId: slot === 'left' ? gearId : prev.leftArmGearId === gearId ? '' : prev.leftArmGearId,
              rightArmGearId: slot === 'right' ? gearId : prev.rightArmGearId === gearId ? '' : prev.rightArmGearId,
            }));
          }}
          onPreviewCutscene={handlePreviewCutscene}
        />
      )}

      {activeModal?.kind === 'npc' && (
        <NpcModal
          npc={activeModal.npc}
          state={playerState}
          onClose={() => setActiveModal(null)}
          onCraftPotion={handleCraftPotion}
          onCraftGear={handleCraftGear}
          onEquipGear={(slot, gearId) => {
            setPlayerState((prev) => ({
              ...prev,
              leftArmGearId: slot === 'left' ? gearId : prev.leftArmGearId === gearId ? '' : prev.leftArmGearId,
              rightArmGearId: slot === 'right' ? gearId : prev.rightArmGearId === gearId ? '' : prev.rightArmGearId,
            }));
          }}
          onBuyPotionPack={handleBuyPotionPack}
          onDepositRecipeFonts={handleDepositRecipeFonts}
          onToggleAutoAdd={handleToggleAutoAdd}
          onClaimNpcQuest={handleClaimNpcQuest}
        />
      )}

      {activeModal?.kind === 'quests' && (
        <QuestsModal
          state={playerState}
          onClose={() => setActiveModal(null)}
          onClaimDailyLogin={() => {
            const res = claimDailyLogin(stateRef.current);
            if (!res.ok) return;
            gameAudio.playCoinPickup();
            setPlayerState(res.nextState);
            showToast(
              `Daily Login Claimed: +${res.reward?.coins} Coins & Potions!`
            );
          }}
          onClaimQuest={(questId) => {
            const res = claimQuestReward(stateRef.current, questId);
            if (!res.ok) return;
            gameAudio.playCoinPickup();
            setPlayerState(res.nextState);
            showToast('Quest reward claimed!');
          }}
        />
      )}

      {activeModal?.kind === 'shop' && (
        <ShopModal
          state={playerState}
          onClose={() => setActiveModal(null)}
          onPurchaseVip={() => {
            gameAudio.playCraft();
            setPlayerState((prev) => ({ ...prev, vipOwned: true }));
            showToast('VIP Unlocked! 1.2x Final Luck & Auto-Collect active.');
          }}
          onPurchaseQuickRoll={() => {
            gameAudio.playCraft();
            setPlayerState((prev) => ({
              ...prev,
              quickRollOwned: true,
              quickRollEnabled: true,
            }));
            showToast('Quick Roll Unlocked & Enabled!');
          }}
          onUpgradeStorage={handleUpgradeStorage}
          onBuyPotionPack={handleBuyPotionPack}
        />
      )}

      {activeModal?.kind === 'settings' && (
        <SettingsModal
          initialTab={activeModal.tab}
          settings={playerState.autoRollSettings}
          servers={serversList}
          currentRoomId={roomInfo.id}
          user={user}
          username={playerState.username}
          onClose={() => setActiveModal(null)}
          onUpdateSettings={(next) =>
            setPlayerState((prev) => ({ ...prev, autoRollSettings: next }))
          }
          onSwitchServer={(roomId) => {
            mpClientRef.current?.switchRoom(roomId);
            showToast(`Switching to ${roomId.replace('_', ' ')}...`);
          }}
          onRefreshServers={() => mpClientRef.current?.requestServerList()}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onUpdateUsername={handleUpdateUsername}
          onOpenTutorial={() => setActiveModal({ kind: 'tutorial' })}
        />
      )}

      {activeModal?.kind === 'memory_match' && (
        <MemoryMatchModal
          lastPlayedAt={playerState.activityState?.memoryMatchLastPlayedAt ?? 0}
          onClose={() => setActiveModal(null)}
          onConsumeCooldown={handleConsumeMemoryCooldown}
          onClaimMatchPair={handleClaimMemoryPair}
        />
      )}

      {activeModal?.kind === 'daily_shop' && (
        <DailyShopModal
          state={playerState}
          onClose={() => setActiveModal(null)}
          onPurchaseOffer={handlePurchaseDailyOffer}
        />
      )}

      {activeModal?.kind === 'typewriter_sprint' && (
        <TypewriterSprintModal
          lastPlayedAt={playerState.activityState?.typewriterLastPlayedAt ?? 0}
          bestScore={playerState.activityState?.typewriterBestScore ?? 0}
          onClose={() => setActiveModal(null)}
          onCompleteSprint={handleCompleteTypewriterSprint}
        />
      )}

      {activeModal?.kind === 'wishing_fountain' && (
        <FountainModal
          coins={playerState.coins}
          lastUsedAt={playerState.activityState?.fountainLastUsedAt ?? 0}
          onClose={() => setActiveModal(null)}
          onTossCoin={handleTossFountainCoin}
        />
      )}

      {activeModal?.kind === 'tutorial' && (
        <TutorialModal
          alreadyCompleted={Boolean(playerState.activityState?.tutorialCompleted)}
          onClose={() => handleDismissTutorial(false)}
          onComplete={() => handleDismissTutorial(true)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FontRngGame />
    </ErrorBoundary>
  );
}
