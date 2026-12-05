import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiRequest, setInMemoryToken } from '../lib/api.ts';
import type { AvatarConfig, ChapterDefinition, CharacterClassId } from '../shared/gameData.ts';

export interface PlayerProfile {
  id: number;
  uid: string;
  email: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  role: 'player' | 'admin';
  isSuspended: boolean;
  isPublicProfile: boolean;
  country: string;
  state: string;
  characterClass: CharacterClassId;
  educationLevel: 'medio' | 'superior';
  avatarConfig: AvatarConfig;
  specialtyCategoryId: number | null;
  onboardingCompleted: boolean;
  currentPhase: number;
  phasesCompleted: number;
  level: number;
  xp: number;
  totalScore: number;
  competitiveScore: number;
  weeklyScore: number;
  monthlyScore: number;
  coins: number;
  attributePoints: number;
  attrIntelligence: number;
  attrWisdom: number;
  attrAgility: number;
  attrConcentration: number;
  attrKnowledge: number;
  totalAnswered: number;
  totalCorrect: number;
  currentStreak: number;
  bestStreak: number;
  campaignQuestionsSinceExtra: number;
  extraChallengePending: boolean;
  extraChallengesCompleted: number;
  title: string;
  soundEnabled: boolean;
  studyStreakDays: number;
  bestStudyStreakDays: number;
  lastStudyDate: string | null;
  lastDailyTipReadDate?: string | null;
}

export interface CategoryItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  accent: string;
}

export interface UserSkillRecord {
  id: number;
  skillCode: string;
  unlocked: boolean;
  equipped: boolean;
  charges: number;
  skillLevel: number;
}

export interface ActiveSessionSummary {
  id: string;
  mode: string;
  phaseNumber: number | null;
  currentIndex: number;
  totalQuestions: number;
  sessionScore: number;
  updatedAt: string;
}

export interface HydratedPlayerState {
  user: PlayerProfile;
  chapter: ChapterDefinition;
  xpToNextLevel: number;
  worldRank: number;
  unlockedAchievementsCount: number;
  pendingErrorsCount?: number;
  favoritesCount?: number;
  totalQuestionBankCount?: number;
  specialtyCategory: CategoryItem | null;
  skills: UserSkillRecord[];
  activeSessionSummary: ActiveSessionSummary | null;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  playerState: HydratedPlayerState | null;
  categories: CategoryItem[];
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [playerState, setPlayerState] = useState<HydratedPlayerState | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await apiRequest<CategoryItem[]>('/api/categories', {
        authRequired: false,
        retries: 4,
      });
      if (Array.isArray(cats) && cats.length > 0) {
        setCategories(cats);
      }
    } catch {
      // Will retry automatically on auth sync or window focus
    }
  }, []);

  const isValidPlayerState = (data: unknown): data is HydratedPlayerState => {
    return Boolean(
      data &&
        typeof data === 'object' &&
        'user' in data &&
        (data as HydratedPlayerState).user &&
        typeof (data as HydratedPlayerState).user.id === 'number'
    );
  };

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const token = await auth.currentUser.getIdToken();
      setInMemoryToken(token);
      const data = await apiRequest<HydratedPlayerState>('/api/me');
      if (!isValidPlayerState(data)) {
        throw new Error('Não foi possível sincronizar o perfil do jogador.');
      }
      setPlayerState(data);
      setAuthError(null);
      if (categories.length === 0) {
        loadCategories();
      }
    } catch (err: any) {
      setAuthError(err.message || 'Erro ao sincronizar conta.');
    }
  }, [categories.length, loadCategories]);

  useEffect(() => {
    loadCategories();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          setInMemoryToken(token);
          const data = await apiRequest<HydratedPlayerState>('/api/me');
          if (!isValidPlayerState(data)) {
            throw new Error('Sessão sincronizada incorretamente. Tente entrar novamente.');
          }
          setPlayerState(data);
          setAuthError(null);
        } catch (err: any) {
          setAuthError(err.message || 'Erro ao autenticar sessão.');
          setPlayerState(null);
        }
      } else {
        setInMemoryToken(null);
        setPlayerState(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [loadCategories]);

  useEffect(() => {
    if (categories.length > 0) return;
    const onOnlineOrFocus = () => {
      loadCategories();
    };
    window.addEventListener('online', onOnlineOrFocus);
    window.addEventListener('focus', onOnlineOrFocus);
    return () => {
      window.removeEventListener('online', onOnlineOrFocus);
      window.removeEventListener('focus', onOnlineOrFocus);
    };
  }, [categories.length, loadCategories]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const token = await result.user.getIdToken();
      setInMemoryToken(token);
      const data = await apiRequest<HydratedPlayerState>('/api/me');
      if (!isValidPlayerState(data)) {
        throw new Error('Não foi possível carregar seu perfil após o login. Tente novamente.');
      }
      setPlayerState(data);
      if (categories.length === 0) {
        loadCategories();
      }
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setAuthError('Login cancelado. Clique novamente para entrar com sua conta Google.');
      } else {
        setAuthError(err?.message || 'Não foi possível autenticar. Tente novamente.');
      }
    }
  }, [categories.length, loadCategories]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setInMemoryToken(null);
    setPlayerState(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        playerState,
        categories,
        loading,
        authError,
        signInWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
