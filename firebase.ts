import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PlayerSaveState } from '../game/types';
import { FONT_BY_ID } from '../game/fonts';
import { normalizeActivityState } from '../game/activities';
import { normalizeNpcQuestState } from '../game/npcQuestlines';
import { validateUsername } from '../game/usernameModeration';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export async function signInWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  await fbSignOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
  return cleaned || fallback;
}

/**
 * Loads a player's cloud save from `/players/{uid}`.
 */
export async function loadPlayerProfile(uid: string): Promise<PlayerSaveState | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      username: String(data.username ?? 'Player'),
      equippedFontId: String(data.equippedFontId ?? 'system_sans'),
      coins: Number(data.coins ?? 0),
      totalRolls: Number(data.totalRolls ?? 0),
      storageCapacity: Math.max(20, Number(data.storageCapacity ?? 20)),
      vipOwned: Boolean(data.vipOwned),
      quickRollOwned: Boolean(data.quickRollOwned),
      quickRollEnabled: Boolean(data.quickRollEnabled),
      inventory: Array.isArray(data.inventory) ? data.inventory : [],
      discoveredFontIds: Array.isArray(data.discoveredFontIds) ? data.discoveredFontIds : ['system_sans'],
      potions: (data.potions && typeof data.potions === 'object' ? data.potions : {}) as PlayerSaveState['potions'],
      ownedGearIds: Array.isArray(data.ownedGearIds) ? data.ownedGearIds : [],
      leftArmGearId: String(data.leftArmGearId ?? ''),
      rightArmGearId: String(data.rightArmGearId ?? ''),
      activeBuffs: Array.isArray(data.activeBuffs) ? data.activeBuffs : [],
      questState: data.questState,
      autoRollSettings: data.autoRollSettings,
      recipeProgress:
        data.recipeProgress && typeof data.recipeProgress === 'object'
          ? (data.recipeProgress as PlayerSaveState['recipeProgress'])
          : {},
      autoAddRecipeId:
        typeof data.autoAddRecipeId === 'string' && data.autoAddRecipeId.trim().length > 0
          ? data.autoAddRecipeId
          : null,
      activityState: normalizeActivityState(data.activityState),
      npcQuestState: normalizeNpcQuestState(data.npcQuestState),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Saves a player's state to `/players/{uid}` and updates public `/leaderboard/{uid}` (strictly blueprint-compliant).
 */
export async function savePlayerProfile(
  state: PlayerSaveState,
  isNewDoc: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== state.uid) return;

  const playerPath = `players/${user.uid}`;
  const rawUsername = (state.username.trim() || user.displayName || 'Player').slice(0, 48);
  const moderated = validateUsername(rawUsername);
  const cleanUsername = moderated.ok ? moderated.cleaned : 'Player';
  const cleanEquipped = sanitizeId(state.equippedFontId, 'system_sans');

  const payload: Record<string, unknown> = {
    uid: user.uid,
    username: cleanUsername,
    equippedFontId: cleanEquipped,
    coins: Math.max(0, Math.min(1_000_000_000_000, Math.floor(state.coins))),
    totalRolls: Math.max(0, Math.min(1_000_000_000_000, Math.floor(state.totalRolls))),
    storageCapacity: Math.max(20, Math.min(500, Math.floor(state.storageCapacity))),
    vipOwned: Boolean(state.vipOwned),
    quickRollOwned: Boolean(state.quickRollOwned),
    quickRollEnabled: Boolean(state.quickRollEnabled),
    inventory: state.inventory.slice(0, 500),
    discoveredFontIds: state.discoveredFontIds.slice(0, 400),
    potions: state.potions,
    ownedGearIds: state.ownedGearIds.slice(0, 50),
    leftArmGearId: String(state.leftArmGearId || '').slice(0, 64),
    rightArmGearId: String(state.rightArmGearId || '').slice(0, 64),
    activeBuffs: state.activeBuffs.slice(0, 32),
    questState: state.questState,
    autoRollSettings: state.autoRollSettings,
    recipeProgress: state.recipeProgress ?? {},
    autoAddRecipeId: state.autoAddRecipeId ? sanitizeId(state.autoAddRecipeId, '') : '',
    activityState: normalizeActivityState(state.activityState),
    npcQuestState: normalizeNpcQuestState(state.npcQuestState),
    updatedAt: serverTimestamp(),
  };

  if (isNewDoc) {
    payload.createdAt = serverTimestamp();
  }

  try {
    await setDoc(doc(db, 'players', user.uid), payload, isNewDoc ? {} : { merge: true });
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, playerPath);
  }

  // Update public non-PII leaderboard
  let rarestId = cleanEquipped;
  let rarestOdds = FONT_BY_ID[cleanEquipped]?.rarity ?? 2;
  for (const fId of state.discoveredFontIds) {
    const f = FONT_BY_ID[fId];
    if (f && f.rarity > rarestOdds) {
      rarestOdds = f.rarity;
      rarestId = f.id;
    }
  }

  const lbPath = `leaderboard/${user.uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', user.uid), {
      uid: user.uid,
      username: cleanUsername,
      equippedFontId: cleanEquipped,
      rarestFontId: sanitizeId(rarestId, 'system_sans'),
      rarestFontOdds: Math.max(1, Math.min(2_500_000_000, rarestOdds)),
      totalRolls: Math.max(0, Math.min(1_000_000_000_000, Math.floor(state.totalRolls))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export interface LeaderboardRow {
  uid: string;
  username: string;
  equippedFontId: string;
  rarestFontId: string;
  rarestFontOdds: number;
  totalRolls: number;
}

export async function fetchLeaderboard(): Promise<LeaderboardRow[]> {
  if (!auth.currentUser) return [];
  const lbPath = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('rarestFontOdds', '>=', 1),
      orderBy('rarestFontOdds', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardRow);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, lbPath);
  }
}
