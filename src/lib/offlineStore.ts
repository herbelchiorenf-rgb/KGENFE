import { apiRequest } from './api.ts';

const PACK_STORAGE_KEY = 'kq_offline_pack_v1';
const QUEUE_STORAGE_KEY = 'kq_offline_queue_v1';

export interface OfflineQuestionItem {
  id: number;
  statement: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  categoryAccent: string;
  subcategory: string;
  difficulty: string;
  educationLevel: string;
  examBoard: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  referenceSource: string;
}

export interface OfflineQuestionPack {
  downloadedAt: string;
  educationLevel: string;
  totalCount: number;
  categories: Array<{ id: number; slug: string; name: string; accent: string }>;
  questions: OfflineQuestionItem[];
}

export interface OfflineQueuedAnswer {
  clientKey: string;
  questionId: number;
  selectedOption: 'A' | 'B' | 'C' | 'D';
  answeredAt: string;
}

export interface OfflineSyncResult {
  ok: boolean;
  syncedCount: number;
  correctCount: number;
  xpAwarded: number;
  coinsAwarded: number;
  scoreAwarded: number;
  newlyUnlockedAchievements: Array<{ id: number; name: string; rewardCoins: number; rewardXp: number }>;
}

export function loadOfflinePack(): OfflineQuestionPack | null {
  try {
    const raw = localStorage.getItem(PACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineQuestionPack;
    if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveOfflinePack(pack: OfflineQuestionPack): void {
  try {
    localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify(pack));
  } catch {
    // Ignore quota errors gracefully
  }
}

export async function downloadOfflinePack(): Promise<OfflineQuestionPack> {
  const pack = await apiRequest<OfflineQuestionPack>('/api/offline/pack');
  saveOfflinePack(pack);
  return pack;
}

export function loadOfflineQueue(): OfflineQueuedAnswer[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue: OfflineQueuedAnswer[]): void {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function enqueueOfflineAnswer(
  questionId: number,
  selectedOption: 'A' | 'B' | 'C' | 'D'
): OfflineQueuedAnswer[] {
  const queue = loadOfflineQueue();
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `off_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const next: OfflineQueuedAnswer[] = [
    ...queue,
    {
      clientKey: key,
      questionId,
      selectedOption,
      answeredAt: new Date().toISOString(),
    },
  ];
  saveOfflineQueue(next);
  return next;
}

export async function syncOfflineAnswers(): Promise<OfflineSyncResult | null> {
  const queue = loadOfflineQueue();
  if (queue.length === 0) return null;

  let totalSynced = 0;
  let totalCorrect = 0;
  let totalXp = 0;
  let totalCoins = 0;
  let totalScore = 0;
  const allUnlocked: OfflineSyncResult['newlyUnlockedAchievements'] = [];

  const remaining = [...queue];
  while (remaining.length > 0) {
    const batch = remaining.slice(0, 40);
    const res = await apiRequest<OfflineSyncResult>('/api/offline/sync', {
      method: 'POST',
      body: {
        answers: batch.map((b) => ({
          clientKey: b.clientKey,
          questionId: b.questionId,
          selectedOption: b.selectedOption,
        })),
      },
    });
    totalSynced += res.syncedCount;
    totalCorrect += res.correctCount;
    totalXp += res.xpAwarded;
    totalCoins += res.coinsAwarded;
    totalScore += res.scoreAwarded;
    if (res.newlyUnlockedAchievements?.length) {
      allUnlocked.push(...res.newlyUnlockedAchievements);
    }
    remaining.splice(0, batch.length);
    saveOfflineQueue(remaining);
  }

  return {
    ok: true,
    syncedCount: totalSynced,
    correctCount: totalCorrect,
    xpAwarded: totalXp,
    coinsAwarded: totalCoins,
    scoreAwarded: totalScore,
    newlyUnlockedAchievements: allUnlocked,
  };
}
