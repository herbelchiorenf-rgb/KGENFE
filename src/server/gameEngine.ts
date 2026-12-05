import crypto from 'crypto';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  achievements,
  auditLogs,
  categories,
  friendDuelAttempts,
  friendDuels,
  gameSettings,
  matchAnswers,
  matchSessions,
  offlineSyncedAnswers,
  phaseOverrides,
  questions,
  teamBattleAttempts,
  teamBattles,
  teamMembers,
  teams,
  tournamentEntries,
  tournaments,
  userAchievements,
  userDailyMissions,
  userQuestionNotebook,
  users,
  userSkills,
} from '../db/schema.ts';
import { sendPushToUsers } from './pushService.ts';
import {
  computeLevelAndTitle,
  DAILY_MISSIONS_CATALOG,
  DEFAULT_SHOW_MILHAO_LIFELINES,
  DIFFICULTY_META,
  EXAM_BOARD_FILTERS,
  getChapterForPhase,
  type Difficulty,
  type EducationLevel,
  type GameMode,
  type GuestsPollResult,
  type QuestionEducationLevel,
  type ShowMilhaoLifelines,
} from '../shared/gameData.ts';

export function getBrazilDateString(date = new Date()): string {
  // America/Sao_Paulo is UTC-3 year-round (no DST since 2019)
  const brt = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return brt.toISOString().slice(0, 10);
}

export function getBrazilYesterdayString(date = new Date()): string {
  const yesterday = new Date(date.getTime() - 24 * 60 * 60 * 1000);
  return getBrazilDateString(yesterday);
}

export function normalizeLifelines(raw?: Partial<ShowMilhaoLifelines> | null): ShowMilhaoLifelines {
  return {
    ...DEFAULT_SHOW_MILHAO_LIFELINES,
    ...(raw || {}),
    eliminatedOptions: Array.isArray(raw?.eliminatedOptions) ? raw.eliminatedOptions : [],
    skippedQuestionIds: Array.isArray(raw?.skippedQuestionIds) ? raw.skippedQuestionIds : [],
  };
}

export function matchesExamBoardFilter(questionExamBoard: string, boardFilter?: string | null): boolean {
  if (!boardFilter || boardFilter === 'ALL') return true;
  const option = EXAM_BOARD_FILTERS.find(
    (b) => b.id.toLowerCase() === boardFilter.toLowerCase()
  );
  const hay = (questionExamBoard || '').toLowerCase();
  if (!option || option.matchTokens.length === 0) {
    return hay.includes(boardFilter.toLowerCase());
  }
  return option.matchTokens.some((tok) => hay.includes(tok));
}

export async function ensureTodayMissions(userId: number, todayStr = getBrazilDateString()) {
  for (const def of DAILY_MISSIONS_CATALOG) {
    await db
      .insert(userDailyMissions)
      .values({
        userId,
        missionDate: todayStr,
        missionCode: def.code,
        progress: 0,
        target: def.target,
        rewardCoins: def.rewardCoins,
        rewardXp: def.rewardXp,
        claimed: false,
      })
      .onConflictDoNothing({
        target: [
          userDailyMissions.userId,
          userDailyMissions.missionDate,
          userDailyMissions.missionCode,
        ],
      });
  }

  return db
    .select()
    .from(userDailyMissions)
    .where(and(eq(userDailyMissions.userId, userId), eq(userDailyMissions.missionDate, todayStr)));
}

export interface SanitizedQuestionPayload {
  id: number;
  index: number;
  totalQuestions: number;
  statement: string;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  categoryAccent: string;
  subcategory: string;
  difficulty: Difficulty;
  difficultyLabel: string;
  educationLevel: QuestionEducationLevel;
  examBoard: string;
  optionsRevealed: boolean;
  optionA: string | null;
  optionB: string | null;
  optionC: string | null;
  optionD: string | null;
  timerSeconds: number;
  remainingSeconds: number;
  possibleBasePoints: number;
  eliminatedOption: string | null;
  eliminatedOptions: string[];
  hint: string | null;
  hintReference: string | null;
  shieldActive: boolean;
  xpMultiplierActive: boolean;
  secondChanceArmed: boolean;
  isSpecialistRound: boolean;
  isFavorite: boolean;
  lifelines: {
    cardsAvailable: boolean;
    cardsDrawnCount: number | null;
    cardsCardLabel: string | null;
    guestsAvailable: boolean;
    guestsPoll: GuestsPollResult | null;
    skipsRemaining: number;
  };
}

export async function getDifficultyConfigMap() {
  const rows = await db.select().from(gameSettings);
  const map = new Map<string, { basePoints: number; timerSeconds: number; xpReward: number; coinReward: number }>();
  for (const [k, v] of Object.entries(DIFFICULTY_META)) {
    map.set(k, {
      basePoints: v.basePoints,
      timerSeconds: v.timerSeconds,
      xpReward: v.xpReward,
      coinReward: v.coinReward,
    });
  }
  for (const row of rows) {
    map.set(row.difficulty, {
      basePoints: row.basePoints,
      timerSeconds: row.timerSeconds,
      xpReward: row.xpReward,
      coinReward: row.coinReward,
    });
  }
  return map;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const QUESTION_BASE_TIMER_SECONDS = 45;

export async function computeTimerForQuestion(
  _difficulty: string,
  _mode: GameMode,
  _attrAgility: number,
  extraSeconds: number
): Promise<number> {
  return QUESTION_BASE_TIMER_SECONDS + extraSeconds;
}

export async function selectQuestionsForSession(params: {
  userId: number;
  mode: GameMode;
  phaseNumber?: number | null;
  specialtyCategoryId?: number | null;
  tournamentId?: number | null;
  educationLevel?: EducationLevel;
  examBoard?: string | null;
  categoryId?: number | null;
  questionCount?: number | null;
}): Promise<{ questionIds: number[]; effectivePhase: number | null }> {
  const allApproved = await db
    .select()
    .from(questions)
    .where(eq(questions.status, 'approved'));

  if (allApproved.length === 0) {
    throw new Error('Banco de perguntas vazio. Contate o administrador.');
  }

  // Filter approved nursing questions by player's chosen education track (Nível Médio vs Nível Superior)
  const targetTrack = params.educationLevel || 'superior';
  const trackMatched = allApproved.filter(
    (q) => q.educationLevel === targetTrack || q.educationLevel === 'ambos'
  );
  const approved = trackMatched.length >= 10 ? trackMatched : allApproved;

  // Recent answered question IDs for anti-repetition
  const recentRows = await db
    .select({ questionId: matchAnswers.questionId })
    .from(matchAnswers)
    .where(eq(matchAnswers.userId, params.userId))
    .orderBy(desc(matchAnswers.createdAt))
    .limit(75);
  const recentSet = new Set(recentRows.map((r) => r.questionId));

  const prioritizeFresh = (pool: typeof approved, count: number, seed?: string) => {
    const fresh = pool.filter((q) => !recentSet.has(q.id));
    const seen = pool.filter((q) => recentSet.has(q.id));
    const orderedFresh = seed ? deterministicShuffle(fresh, seed) : randomShuffle(fresh);
    const orderedSeen = seed ? deterministicShuffle(seen, seed + '_s') : randomShuffle(seen);
    const combined = [...orderedFresh, ...orderedSeen];
    // Diversify categories where possible
    const picked: typeof approved = [];
    const usedCats = new Set<number>();
    for (const q of combined) {
      if (picked.length >= count) break;
      if (!usedCats.has(q.categoryId)) {
        picked.push(q);
        usedCats.add(q.categoryId);
      }
    }
    for (const q of combined) {
      if (picked.length >= count) break;
      if (!picked.some((p) => p.id === q.id)) {
        picked.push(q);
      }
    }
    return picked.slice(0, count).map((q) => q.id);
  };

  if (params.mode === 'campaign') {
    const phase = Math.max(1, Math.min(2000, params.phaseNumber || 1));
    const chapter = getChapterForPhase(phase);
    const overrideRows = await db
      .select()
      .from(phaseOverrides)
      .where(eq(phaseOverrides.phaseNumber, phase))
      .limit(1);
    const override = overrideRows[0];

    const count = override?.questionCount ?? chapter.questionsPerPhase;
    const targetDiffs = override
      ? [override.difficulty]
      : [chapter.primaryDifficulty, chapter.secondaryDifficulty];

    const matching = approved.filter((q) => targetDiffs.includes(q.difficulty as Difficulty));
    const pool = matching.length >= count ? matching : [...matching, ...approved];
    const seed = `phase-${phase}-u-${params.userId}`;
    return { questionIds: prioritizeFresh(pool, count, seed), effectivePhase: phase };
  }

  if (params.mode === 'specialist_extra') {
    const specPool = params.specialtyCategoryId
      ? approved.filter((q) => q.categoryId === params.specialtyCategoryId)
      : approved;
    const hardSpec = specPool.filter((q) =>
      ['dificil', 'muito_dificil', 'extremo'].includes(q.difficulty)
    );
    const pool = hardSpec.length >= 3 ? hardSpec : specPool.length >= 3 ? specPool : approved;
    return { questionIds: prioritizeFresh(pool, 3), effectivePhase: null };
  }

  if (params.mode === 'specialist_mode') {
    const specPool = params.specialtyCategoryId
      ? approved.filter((q) => q.categoryId === params.specialtyCategoryId)
      : approved;
    const pool = specPool.length >= 5 ? specPool : [...specPool, ...approved];
    return { questionIds: prioritizeFresh(pool, 5), effectivePhase: null };
  }

  if (params.mode === 'daily') {
    const todayKey = new Date().toISOString().slice(0, 10);
    const shuffled = deterministicShuffle(approved, `daily-${todayKey}`);
    return { questionIds: shuffled.slice(0, 5).map((q) => q.id), effectivePhase: null };
  }

  if (params.mode === 'challenge') {
    return { questionIds: prioritizeFresh(approved, 6), effectivePhase: null };
  }

  if (params.mode === 'survival') {
    const order: Record<string, number> = {
      facil: 1,
      medio: 2,
      dificil: 3,
      muito_dificil: 4,
      extremo: 5,
    };
    const pickedIds = prioritizeFresh(approved, Math.min(20, approved.length));
    const byId = new Map(approved.map((q) => [q.id, q]));
    pickedIds.sort((a, b) => (order[byId.get(a)?.difficulty || 'medio'] || 2) - (order[byId.get(b)?.difficulty || 'medio'] || 2));
    return { questionIds: pickedIds, effectivePhase: null };
  }

  if (params.mode === 'competitive') {
    const highPool = approved.filter((q) =>
      ['medio', 'dificil', 'muito_dificil', 'extremo'].includes(q.difficulty)
    );
    return { questionIds: prioritizeFresh(highPool.length >= 6 ? highPool : approved, 6), effectivePhase: null };
  }

  if (params.mode === 'tournament' && params.tournamentId) {
    const tRows = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, params.tournamentId))
      .limit(1);
    const t = tRows[0];
    if (!t) throw new Error('Torneio não encontrado.');
    let pool = approved;
    if (t.categoryId) {
      const catPool = approved.filter((q) => q.categoryId === t.categoryId);
      if (catPool.length >= t.questionCount) pool = catPool;
    }
    const diffPool = pool.filter((q) => q.difficulty === t.difficulty);
    const finalPool = diffPool.length >= t.questionCount ? diffPool : pool;
    return { questionIds: prioritizeFresh(finalPool, t.questionCount), effectivePhase: null };
  }

  if (params.mode === 'error_review') {
    const count = Math.max(3, Math.min(20, params.questionCount || 10));
    const pendingRows = await db
      .select({ questionId: userQuestionNotebook.questionId })
      .from(userQuestionNotebook)
      .where(
        and(
          eq(userQuestionNotebook.userId, params.userId),
          eq(userQuestionNotebook.needsReview, true)
        )
      )
      .orderBy(desc(userQuestionNotebook.wrongCount), userQuestionNotebook.lastAnsweredAt);

    const validIds = new Set(allApproved.map((q) => q.id));
    const filteredIds = pendingRows
      .map((r) => r.questionId)
      .filter((id) => validIds.has(id));

    if (filteredIds.length === 0) {
      throw new Error(
        'Seu Caderno de Erros está em dia! Nenhuma questão pendente de revisão no momento.'
      );
    }

    return { questionIds: filteredIds.slice(0, count), effectivePhase: null };
  }

  if (params.mode === 'favorites_review') {
    const count = Math.max(3, Math.min(20, params.questionCount || 10));
    const favRows = await db
      .select({ questionId: userQuestionNotebook.questionId })
      .from(userQuestionNotebook)
      .where(
        and(
          eq(userQuestionNotebook.userId, params.userId),
          eq(userQuestionNotebook.isFavorite, true)
        )
      );

    const validIds = new Set(allApproved.map((q) => q.id));
    const filteredIds = favRows.map((r) => r.questionId).filter((id) => validIds.has(id));

    if (filteredIds.length === 0) {
      throw new Error(
        'Você ainda não salvou questões favoritas. Marque a estrela em qualquer questão para montar seu caderno.'
      );
    }

    return { questionIds: randomShuffle(filteredIds).slice(0, count), effectivePhase: null };
  }

  if (params.mode === 'custom_board') {
    const requestedCount = Math.max(3, Math.min(25, params.questionCount || 10));
    const filterFn = (list: typeof allApproved) =>
      list.filter((q) => {
        const boardOk = matchesExamBoardFilter(q.examBoard, params.examBoard);
        const catOk = !params.categoryId || q.categoryId === params.categoryId;
        return boardOk && catOk;
      });

    // Prefer user's education track first, then expand across both tracks for the exact board+discipline
    let pool = filterFn(approved);
    if (pool.length < Math.min(3, requestedCount)) {
      const fullTrackPool = filterFn(allApproved);
      if (fullTrackPool.length > pool.length) pool = fullTrackPool;
    }
    // If exact board+category combination is small, expand to discipline or board alone cleanly
    if (pool.length === 0 && params.categoryId) {
      pool = allApproved.filter((q) => q.categoryId === params.categoryId);
    }
    if (pool.length === 0 && params.examBoard && params.examBoard !== 'ALL') {
      pool = allApproved.filter((q) => matchesExamBoardFilter(q.examBoard, params.examBoard));
    }
    if (pool.length === 0) {
      pool = approved;
    }

    const finalCount = Math.min(pool.length, requestedCount);
    return { questionIds: prioritizeFresh(pool, finalCount), effectivePhase: null };
  }

  return { questionIds: prioritizeFresh(approved, 5), effectivePhase: null };
}

export async function buildCurrentQuestionPayload(
  session: typeof matchSessions.$inferSelect,
  user: typeof users.$inferSelect
): Promise<SanitizedQuestionPayload | null> {
  if (session.status !== 'active' || session.currentIndex >= session.questionIds.length) {
    return null;
  }

  const questionId = session.questionIds[session.currentIndex];
  const rows = await db
    .select({
      question: questions,
      category: categories,
    })
    .from(questions)
    .innerJoin(categories, eq(questions.categoryId, categories.id))
    .where(eq(questions.id, questionId))
    .limit(1);

  if (!rows[0]) return null;
  const { question, category } = rows[0];

  const diff = question.difficulty as Difficulty;
  const settingsMap = await getDifficultyConfigMap();
  const cfg = settingsMap.get(diff) || DIFFICULTY_META.medio;
  const timerSeconds = await computeTimerForQuestion(
    diff,
    session.mode as GameMode,
    user.attrAgility,
    session.currentQuestionExtraSeconds
  );

  const revealed = Boolean(session.currentQuestionRevealed);
  const elapsedSeconds = revealed
    ? Math.max(
        0,
        Math.floor((Date.now() - new Date(session.currentQuestionStartedAt).getTime()) / 1000)
      )
    : 0;
  const remainingSeconds = revealed ? Math.max(0, timerSeconds - elapsedSeconds) : timerSeconds;
  const isSpecialistRound = session.mode === 'specialist_extra';
  const possibleBasePoints = isSpecialistRound
    ? Math.round(cfg.basePoints * 1.75)
    : cfg.basePoints;

  const lifelines = normalizeLifelines(session.lifelinesState);
  const eliminatedSet = new Set<string>(lifelines.eliminatedOptions);
  if (session.eliminatedOption) eliminatedSet.add(session.eliminatedOption);
  const eliminatedOptions = Array.from(eliminatedSet);

  const notebookRows = await db
    .select({ isFavorite: userQuestionNotebook.isFavorite })
    .from(userQuestionNotebook)
    .where(
      and(
        eq(userQuestionNotebook.userId, user.id),
        eq(userQuestionNotebook.questionId, question.id)
      )
    )
    .limit(1);

  return {
    id: question.id,
    index: session.currentIndex,
    totalQuestions: session.questionIds.length,
    statement: question.statement,
    categoryId: category.id,
    categorySlug: category.slug,
    categoryName: category.name,
    categoryAccent: category.accent,
    subcategory: question.subcategory,
    difficulty: diff,
    difficultyLabel: DIFFICULTY_META[diff]?.label || diff,
    educationLevel: (question.educationLevel as QuestionEducationLevel) || 'ambos',
    examBoard: question.examBoard || 'Concursos de Enfermagem',
    optionsRevealed: revealed,
    optionA: revealed ? question.optionA : null,
    optionB: revealed ? question.optionB : null,
    optionC: revealed ? question.optionC : null,
    optionD: revealed ? question.optionD : null,
    timerSeconds,
    remainingSeconds,
    possibleBasePoints,
    eliminatedOption: eliminatedOptions[0] || session.eliminatedOption,
    eliminatedOptions,
    hint: session.hintUsedCurrent ? question.hint : null,
    hintReference: session.hintUsedCurrent ? question.referenceSource : null,
    shieldActive: session.shieldActive,
    xpMultiplierActive: session.xpMultiplierActive,
    secondChanceArmed: session.secondChanceArmed,
    isSpecialistRound,
    isFavorite: Boolean(notebookRows[0]?.isFavorite),
    lifelines: {
      cardsAvailable: !lifelines.cardsUsed,
      cardsDrawnCount:
        lifelines.cardsUsedOnIndex === session.currentIndex ? lifelines.cardsDrawnCount : null,
      cardsCardLabel:
        lifelines.cardsUsedOnIndex === session.currentIndex ? lifelines.cardsCardLabel : null,
      guestsAvailable: !lifelines.guestsUsed,
      guestsPoll:
        lifelines.guestsUsedOnIndex === session.currentIndex ? lifelines.guestsPoll : null,
      skipsRemaining: lifelines.skipsRemaining,
    },
  };
}

export async function evaluateAndUnlockAchievements(userId: number) {
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) return [];

  const allAch = await db.select().from(achievements);
  const unlockedRows = await db
    .select({ achievementId: userAchievements.achievementId })
    .from(userAchievements)
    .where(eq(userAchievements.userId, userId));
  const unlockedIds = new Set(unlockedRows.map((u) => u.achievementId));

  // Compute real rank position for rank achievements
  const higherRankRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(
      and(
        eq(users.isSuspended, false),
        sql`${users.competitiveScore} > ${user.competitiveScore}`
      )
    );
  const worldRank = (higherRankRows[0]?.count ?? 0) + 1;

  const higherWeeklyRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(
      and(
        eq(users.isSuspended, false),
        sql`${users.weeklyScore} > ${user.weeklyScore}`
      )
    );
  const weeklyRank = (higherWeeklyRows[0]?.count ?? 0) + 1;

  // Discipline stats + duel/team/offline counts for milestone badges
  const [catAnswersRows, duelCountRows, teamBattleCountRows, offlineCountRows] = await Promise.all([
    db
      .select({
        slug: categories.slug,
        isCorrect: matchAnswers.isCorrect,
      })
      .from(matchAnswers)
      .innerJoin(questions, eq(matchAnswers.questionId, questions.id))
      .innerJoin(categories, eq(questions.categoryId, categories.id))
      .where(eq(matchAnswers.userId, userId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(friendDuelAttempts)
      .where(eq(friendDuelAttempts.userId, userId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(teamBattleAttempts)
      .where(eq(teamBattleAttempts.userId, userId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(offlineSyncedAnswers)
      .where(eq(offlineSyncedAnswers.userId, userId)),
  ]);

  const disciplineStats = new Map<string, { answered: number; correct: number }>();
  for (const row of catAnswersRows) {
    const stat = disciplineStats.get(row.slug) || { answered: 0, correct: 0 };
    stat.answered += 1;
    if (row.isCorrect) stat.correct += 1;
    disciplineStats.set(row.slug, stat);
  }

  const susStat = disciplineStats.get('sus-politicas-saude') || { answered: 0, correct: 0 };
  const urgencyStat = disciplineStats.get('urgencia-emergencia') || { answered: 0, correct: 0 };
  const pharmaStat = disciplineStats.get('farmacologia-calculos') || { answered: 0, correct: 0 };
  const duelCompletedCount = duelCountRows[0]?.count ?? 0;
  const teamBattleCompletedCount = teamBattleCountRows[0]?.count ?? 0;
  const offlineSyncedCount = offlineCountRows[0]?.count ?? 0;

  const newlyUnlocked: typeof allAch = [];

  for (const ach of allAch) {
    if (unlockedIds.has(ach.id)) continue;
    let earned = false;

    switch (ach.code) {
      case 'first_correct':
        earned = user.totalCorrect >= 1;
        break;
      case 'first_phase':
        earned = user.phasesCompleted >= 1;
        break;
      case 'streak_10':
        earned = user.bestStreak >= 10;
        break;
      case 'answered_100':
        earned = user.totalAnswered >= 100;
        break;
      case 'answered_500':
        earned = user.totalAnswered >= 500;
        break;
      case 'answered_1000':
        earned = user.totalAnswered >= 1000;
        break;
      case 'phases_100':
        earned = user.phasesCompleted >= 100;
        break;
      case 'phases_500':
        earned = user.phasesCompleted >= 500;
        break;
      case 'phases_1000':
        earned = user.phasesCompleted >= 1000;
        break;
      case 'phases_2000':
        earned = user.phasesCompleted >= 2000;
        break;
      case 'specialist_master':
        earned = user.extraChallengesCompleted >= 1;
        break;
      case 'top_100_world':
        earned = user.competitiveScore > 0 && worldRank <= 100;
        break;
      case 'top_10_world':
        earned = user.competitiveScore > 0 && worldRank <= 10;
        break;
      case 'weekly_champion':
        earned = user.weeklyScore >= 300 && weeklyRank === 1;
        break;
      case 'streak_days_7':
        earned = Math.max(user.studyStreakDays, user.bestStudyStreakDays) >= 7;
        break;
      case 'sus_specialist':
        earned = susStat.correct >= 10 && susStat.answered > 0 && susStat.correct / susStat.answered >= 0.8;
        break;
      case 'urgency_100':
        earned = urgencyStat.correct >= 5 && urgencyStat.answered > 0 && urgencyStat.correct === urgencyStat.answered;
        break;
      case 'pharma_master':
        earned =
          pharmaStat.correct >= 8 && pharmaStat.answered > 0 && pharmaStat.correct / pharmaStat.answered >= 0.8;
        break;
      case 'duel_challenger':
        earned = duelCompletedCount >= 1;
        break;
      case 'team_player':
        earned = teamBattleCompletedCount >= 1;
        break;
      case 'offline_scholar':
        earned = offlineSyncedCount >= 5;
        break;
    }

    if (earned) {
      const inserted = await db
        .insert(userAchievements)
        .values({ userId, achievementId: ach.id })
        .onConflictDoNothing()
        .returning();

      if (inserted.length > 0) {
        newlyUnlocked.push(ach);
        // Apply reward coins & XP
        const nextXpTotal = user.xp + ach.rewardXp;
        const levelResult = computeLevelAndTitle(
          user.level,
          nextXpTotal,
          user.phasesCompleted,
          user.totalCorrect
        );
        await db
          .update(users)
          .set({
            coins: sql`${users.coins} + ${ach.rewardCoins}`,
            level: levelResult.level,
            xp: levelResult.xp,
            attributePoints: sql`${users.attributePoints} + ${levelResult.levelsGained * 2}`,
            title: ach.rewardTitle || levelResult.title,
          })
          .where(eq(users.id, userId));
      }
    }
  }

  return newlyUnlocked;
}

export async function processAnswerSubmission(params: {
  sessionId: string;
  user: typeof users.$inferSelect;
  selectedOption: 'A' | 'B' | 'C' | 'D' | 'TIMEOUT';
}) {
  const sessionRows = await db
    .select()
    .from(matchSessions)
    .where(and(eq(matchSessions.id, params.sessionId), eq(matchSessions.userId, params.user.id)))
    .limit(1);

  const session = sessionRows[0];
  if (!session) {
    throw new Error('Sessão de partida não encontrada.');
  }

  if (session.status !== 'active') {
    throw new Error('Esta partida já foi encerrada.');
  }

  const questionIndex = session.currentIndex;
  const questionId = session.questionIds[questionIndex];
  const idempotencyKey = `${session.id}:${questionIndex}`;

  // Idempotency protection against duplicate network submission on reconnect
  const existingAnswer = await db
    .select()
    .from(matchAnswers)
    .where(eq(matchAnswers.idempotencyKey, idempotencyKey))
    .limit(1);

  const qRows = await db.select().from(questions).where(eq(questions.id, questionId)).limit(1);
  const question = qRows[0];
  if (!question) {
    throw new Error('Pergunta não encontrada no banco.');
  }

  if (existingAnswer.length > 0) {
    const prev = existingAnswer[0];
    return {
      duplicateProtected: true,
      secondChanceTriggered: false,
      isCorrect: prev.isCorrect,
      timedOut: prev.selectedOption === 'TIMEOUT',
      correctOption: question.correctOption,
      explanation: question.explanation,
      referenceSource: question.referenceSource,
      pointsAwarded: prev.pointsAwarded,
      xpAwarded: prev.xpAwarded,
      coinsAwarded: 0,
      sessionCompleted: session.status !== 'active',
      passedPhase: session.passedPhase,
      leveledUp: false,
      newLevel: params.user.level,
      extraChallengeUnlocked: params.user.extraChallengePending,
      newlyUnlockedAchievements: [],
      sessionSummary: {
        sessionScore: session.sessionScore,
        sessionXp: session.sessionXp,
        sessionCoins: session.sessionCoins,
        correctCount: session.correctCount,
        answeredCount: session.answeredCount,
        totalQuestions: session.questionIds.length,
      },
    };
  }

  if (!session.currentQuestionRevealed) {
    throw new Error('Clique em "Responder" para revelar as alternativas antes de enviar.');
  }

  const now = Date.now();
  const startedMs = new Date(session.currentQuestionStartedAt).getTime();
  const responseTimeMs = Math.max(0, now - startedMs);

  const allowedSeconds = await computeTimerForQuestion(
    question.difficulty,
    session.mode as GameMode,
    params.user.attrAgility,
    session.currentQuestionExtraSeconds
  );

  // Server-authoritative timer verification (+1.8s network tolerance)
  const serverTimedOut =
    params.selectedOption === 'TIMEOUT' || responseTimeMs > (allowedSeconds + 1.8) * 1000;

  // Anti-bot audit check for impossibly fast answers (<350ms)
  if (!serverTimedOut && responseTimeMs < 350) {
    await db.insert(auditLogs).values({
      actorUserId: params.user.id,
      action: 'ANTI_FRAUD_FAST_ANSWER',
      entity: 'match_sessions',
      details: { sessionId: session.id, questionId, responseTimeMs },
    });
  }

  const effectiveChoice = serverTimedOut ? 'TIMEOUT' : params.selectedOption;
  const isCorrect = !serverTimedOut && effectiveChoice === question.correctOption;

  // Handle "Segunda Chance" RPG skill if armed and player missed without timeout
  if (!isCorrect && !serverTimedOut && session.secondChanceArmed && !session.secondChanceUsedCurrent) {
    const currentLifelines = normalizeLifelines(session.lifelinesState);
    const nextEliminated = Array.from(
      new Set([...currentLifelines.eliminatedOptions, effectiveChoice])
    );
    await db
      .update(matchSessions)
      .set({
        secondChanceArmed: false,
        secondChanceUsedCurrent: true,
        eliminatedOption: effectiveChoice,
        lifelinesState: {
          ...currentLifelines,
          eliminatedOptions: nextEliminated,
        },
        currentQuestionExtraSeconds: session.currentQuestionExtraSeconds + 5,
        updatedAt: new Date(),
      })
      .where(eq(matchSessions.id, session.id));

    return {
      duplicateProtected: false,
      secondChanceTriggered: true,
      eliminatedWrongOption: effectiveChoice,
      eliminatedOptions: nextEliminated,
      isCorrect: false,
      timedOut: false,
      correctOption: null,
      explanation: null,
      referenceSource: null,
      pointsAwarded: 0,
      xpAwarded: 0,
      coinsAwarded: 0,
      sessionCompleted: false,
      passedPhase: false,
      leveledUp: false,
      newLevel: params.user.level,
      extraChallengeUnlocked: false,
      newlyUnlockedAchievements: [],
      sessionSummary: {
        sessionScore: session.sessionScore,
        sessionXp: session.sessionXp,
        sessionCoins: session.sessionCoins,
        correctCount: session.correctCount,
        answeredCount: session.answeredCount,
        totalQuestions: session.questionIds.length,
      },
    };
  }

  // Server-authoritative scoring engine (bounded anti-exploit rules)
  const settingsMap = await getDifficultyConfigMap();
  const cfg = settingsMap.get(question.difficulty) || DIFFICULTY_META.medio;
  const isSpecialistExtra = session.mode === 'specialist_extra';

  let pointsAwarded = 0;
  let xpAwarded = 0;
  let coinsAwarded = 0;
  let nextStreak = params.user.currentStreak;
  let nextSessionStreak = session.streakInSession;

  if (isCorrect) {
    nextStreak += 1;
    nextSessionStreak += 1;

    const basePts = cfg.basePoints;
    // Bounded speed bonus: max +50% of base points
    const remainingRatio = Math.max(0, Math.min(1, 1 - responseTimeMs / (allowedSeconds * 1000)));
    const speedBonus = Math.round(basePts * 0.5 * remainingRatio);

    // Bounded streak bonus: +5% per streak capped at 10 streaks (+50%)
    const cappedStreak = Math.min(10, nextStreak);
    const streakBonus = Math.round(basePts * 0.05 * cappedStreak);

    // Specialist Extra Round multiplier: 1.75x (strictly within 1.5x–2.0x spec!)
    const modeMultiplier = isSpecialistExtra ? 1.75 : session.mode === 'challenge' ? 1.2 : 1.0;

    pointsAwarded = Math.round((basePts + speedBonus + streakBonus) * modeMultiplier);

    // Knowledge attribute increases XP & coin rewards (+4% per level above 1)
    const knowledgeBonus = 1 + Math.min(0.6, (params.user.attrKnowledge - 1) * 0.04);
    const skillXpBoost = session.xpMultiplierActive ? 1.5 : 1.0;
    const specialistXpMult = isSpecialistExtra ? 1.8 : 1.0;

    xpAwarded = Math.round(cfg.xpReward * knowledgeBonus * skillXpBoost * specialistXpMult);
    coinsAwarded = Math.round(cfg.coinReward * knowledgeBonus * (isSpecialistExtra ? 2.0 : 1.0));
  } else {
    // Escudo Intelectual OR high Concentration protects streak once
    if (!session.shieldActive) {
      nextStreak = 0;
    }
    nextSessionStreak = 0;
  }

  // Record idempotent answer
  await db.insert(matchAnswers).values({
    sessionId: session.id,
    userId: params.user.id,
    questionId: question.id,
    questionIndex,
    idempotencyKey,
    selectedOption: effectiveChoice,
    isCorrect,
    responseTimeMs,
    pointsAwarded,
    xpAwarded,
  });

  // Update question statistics
  await db
    .update(questions)
    .set({
      timesAnswered: sql`${questions.timesAnswered} + 1`,
      timesCorrect: isCorrect ? sql`${questions.timesCorrect} + 1` : questions.timesCorrect,
    })
    .where(eq(questions.id, question.id));

  const nextAnsweredCount = session.answeredCount + 1;
  const nextCorrectCount = session.correctCount + (isCorrect ? 1 : 0);
  const nextIndex = session.currentIndex + 1;

  // Survival ends immediately on first error
  const survivalEnded = session.mode === 'survival' && !isCorrect;
  const reachedEnd = nextIndex >= session.questionIds.length || survivalEnded;

  let phaseBonusPoints = 0;
  let phaseBonusXp = 0;
  let phaseBonusCoins = 0;
  let passedPhase = false;
  let phasesCompletedDelta = 0;
  let nextCurrentPhase = params.user.currentPhase;

  if (reachedEnd && session.mode === 'campaign' && session.phaseNumber) {
    const chapter = getChapterForPhase(session.phaseNumber);
    passedPhase = nextCorrectCount >= chapter.minCorrectToPass;
    if (passedPhase) {
      phaseBonusPoints = 150 + chapter.id * 40;
      phaseBonusXp = 100 + chapter.id * 25;
      phaseBonusCoins = 30 + chapter.id * 10;
      if (session.phaseNumber >= params.user.currentPhase) {
        phasesCompletedDelta = 1;
        nextCurrentPhase = Math.min(2000, params.user.currentPhase + 1);
      }
    }
  }

  let extraCompletedDelta = 0;
  if (reachedEnd && isSpecialistExtra) {
    passedPhase = nextCorrectCount >= 2;
    if (passedPhase) {
      extraCompletedDelta = 1;
      phaseBonusPoints = 350;
      phaseBonusXp = 220;
      phaseBonusCoins = 90;
    }
  }

  const totalSessionScore = session.sessionScore + pointsAwarded + phaseBonusPoints;
  const totalSessionXp = session.sessionXp + xpAwarded + phaseBonusXp;
  const totalSessionCoins = session.sessionCoins + coinsAwarded + phaseBonusCoins;

  // Reset per-question lifeline overlays while keeping session-level usage & skip count
  const prevLifelines = normalizeLifelines(session.lifelinesState);
  const nextLifelines: ShowMilhaoLifelines = {
    ...prevLifelines,
    eliminatedOptions: [],
    cardsUsedOnIndex: null,
    cardsDrawnCount: null,
    cardsCardLabel: null,
    guestsUsedOnIndex: null,
    guestsPoll: null,
  };

  await db
    .update(matchSessions)
    .set({
      currentIndex: nextIndex,
      status: reachedEnd ? 'completed' : 'active',
      passedPhase,
      sessionScore: totalSessionScore,
      sessionXp: totalSessionXp,
      sessionCoins: totalSessionCoins,
      correctCount: nextCorrectCount,
      answeredCount: nextAnsweredCount,
      streakInSession: nextSessionStreak,
      currentQuestionRevealed: false,
      currentQuestionStartedAt: new Date(),
      currentQuestionExtraSeconds: 0,
      eliminatedOption: null,
      lifelinesState: nextLifelines,
      shieldActive: false,
      secondChanceArmed: false,
      secondChanceUsedCurrent: false,
      hintUsedCurrent: false,
      completedAt: reachedEnd ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(matchSessions.id, session.id));

  // Auto-sync Error Notebook (Caderno de Erros)
  let addedToErrorNotebook = false;
  let masteredFromErrorNotebook = false;
  const existingNotebook = await db
    .select()
    .from(userQuestionNotebook)
    .where(
      and(
        eq(userQuestionNotebook.userId, params.user.id),
        eq(userQuestionNotebook.questionId, question.id)
      )
    )
    .limit(1);

  if (!isCorrect) {
    addedToErrorNotebook = true;
    if (existingNotebook.length === 0) {
      await db.insert(userQuestionNotebook).values({
        userId: params.user.id,
        questionId: question.id,
        wrongCount: 1,
        correctReviewCount: 0,
        needsReview: true,
        isFavorite: false,
        lastAnsweredAt: new Date(),
        updatedAt: new Date(),
      });
    } else {
      await db
        .update(userQuestionNotebook)
        .set({
          wrongCount: existingNotebook[0].wrongCount + 1,
          needsReview: true,
          lastAnsweredAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(userQuestionNotebook.id, existingNotebook[0].id));
    }
  } else if (existingNotebook.length > 0 && existingNotebook[0].needsReview) {
    masteredFromErrorNotebook = true;
    await db
      .update(userQuestionNotebook)
      .set({
        needsReview: false,
        correctReviewCount: existingNotebook[0].correctReviewCount + 1,
        lastAnsweredAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userQuestionNotebook.id, existingNotebook[0].id));
  }

  // Campaign 10-question Specialist Challenge trigger (Section 7)
  let nextCampaignCounter = params.user.campaignQuestionsSinceExtra;
  let nextExtraPending = params.user.extraChallengePending;
  let extraChallengeJustUnlocked = false;

  if (session.mode === 'campaign') {
    nextCampaignCounter += 1;
    if (nextCampaignCounter >= 10) {
      nextCampaignCounter = 0;
      nextExtraPending = true;
      extraChallengeJustUnlocked = true;
    }
  } else if (isSpecialistExtra && reachedEnd) {
    nextExtraPending = false;
  }

  // Leveling, XP & RPG Title progression
  const addedXp = xpAwarded + phaseBonusXp;
  const addedPoints = pointsAwarded + phaseBonusPoints;
  const addedCoins = coinsAwarded + phaseBonusCoins;

  // Competitive score tracks verified score across competitive/ranked modes and campaign
  const competitivePointsDelta =
    session.mode === 'competitive' || session.mode === 'tournament'
      ? Math.round(addedPoints * 1.25)
      : addedPoints;

  const newPhasesCompleted = params.user.phasesCompleted + phasesCompletedDelta;
  const newTotalCorrect = params.user.totalCorrect + (isCorrect ? 1 : 0);
  const levelCalc = computeLevelAndTitle(
    params.user.level,
    params.user.xp + addedXp,
    newPhasesCompleted,
    newTotalCorrect
  );

  // Study Streak (Ofensiva de Dias Seguidos — BRT / UTC-3)
  const todayStr = getBrazilDateString();
  const yesterdayStr = getBrazilYesterdayString();
  let nextStudyStreakDays = params.user.studyStreakDays;
  let nextBestStudyStreakDays = params.user.bestStudyStreakDays;
  let nextLastStudyDate = params.user.lastStudyDate;

  if (params.user.lastStudyDate !== todayStr) {
    nextStudyStreakDays = params.user.lastStudyDate === yesterdayStr ? params.user.studyStreakDays + 1 : 1;
    nextBestStudyStreakDays = Math.max(params.user.bestStudyStreakDays, nextStudyStreakDays);
    nextLastStudyDate = todayStr;
  }

  await db
    .update(users)
    .set({
      currentPhase: nextCurrentPhase,
      phasesCompleted: newPhasesCompleted,
      level: levelCalc.level,
      xp: levelCalc.xp,
      title: levelCalc.title,
      attributePoints: sql`${users.attributePoints} + ${levelCalc.levelsGained * 2}`,
      totalScore: sql`${users.totalScore} + ${addedPoints}`,
      competitiveScore: sql`${users.competitiveScore} + ${competitivePointsDelta}`,
      weeklyScore: sql`${users.weeklyScore} + ${competitivePointsDelta}`,
      monthlyScore: sql`${users.monthlyScore} + ${competitivePointsDelta}`,
      coins: sql`${users.coins} + ${addedCoins}`,
      totalAnswered: sql`${users.totalAnswered} + 1`,
      totalCorrect: newTotalCorrect,
      currentStreak: nextStreak,
      bestStreak: Math.max(params.user.bestStreak, nextStreak),
      studyStreakDays: nextStudyStreakDays,
      bestStudyStreakDays: nextBestStudyStreakDays,
      lastStudyDate: nextLastStudyDate,
      campaignQuestionsSinceExtra: nextCampaignCounter,
      extraChallengePending: nextExtraPending,
      extraChallengesCompleted: sql`${users.extraChallengesCompleted} + ${extraCompletedDelta}`,
      lastActiveAt: new Date(),
    })
    .where(eq(users.id, params.user.id));

  // Progress today's Daily Missions automatically
  const todayMissions = await ensureTodayMissions(params.user.id, todayStr);
  for (const m of todayMissions) {
    let nextProgress = m.progress;
    if (m.missionCode === 'answer_10') {
      nextProgress = Math.min(m.target, m.progress + 1);
    } else if (m.missionCode === 'streak_5') {
      nextProgress = Math.min(m.target, Math.max(m.progress, nextSessionStreak, nextStreak));
    } else if (
      m.missionCode === 'complete_phase' &&
      reachedEnd &&
      (passedPhase || session.mode !== 'campaign')
    ) {
      nextProgress = Math.min(m.target, m.progress + 1);
    } else if (m.missionCode === 'daily_quiz' && reachedEnd && session.mode === 'daily') {
      nextProgress = Math.min(m.target, m.progress + 1);
    }
    if (nextProgress !== m.progress) {
      await db
        .update(userDailyMissions)
        .set({ progress: nextProgress, updatedAt: new Date() })
        .where(eq(userDailyMissions.id, m.id));
    }
  }

  // If tournament session completed, synchronize tournament entry leaderboard
  if (reachedEnd && session.mode === 'tournament' && session.tournamentId) {
    const existingEntry = await db
      .select()
      .from(tournamentEntries)
      .where(
        and(
          eq(tournamentEntries.tournamentId, session.tournamentId),
          eq(tournamentEntries.userId, params.user.id)
        )
      )
      .limit(1);

    if (existingEntry.length === 0) {
      await db.insert(tournamentEntries).values({
        tournamentId: session.tournamentId,
        userId: params.user.id,
        bestScore: totalSessionScore,
        attempts: 1,
      });
    } else {
      await db
        .update(tournamentEntries)
        .set({
          bestScore: Math.max(existingEntry[0].bestScore, totalSessionScore),
          attempts: existingEntry[0].attempts + 1,
          updatedAt: new Date(),
        })
        .where(eq(tournamentEntries.id, existingEntry[0].id));
    }
  }

  // If 1v1 Friend Duel completed, record official attempt
  if (reachedEnd && session.mode === 'friend_duel' && session.duelId) {
    const timeSumRows = await db
      .select({ totalTimeMs: sql<number>`coalesce(sum(${matchAnswers.responseTimeMs}), 0)::int` })
      .from(matchAnswers)
      .where(eq(matchAnswers.sessionId, session.id));
    const totalTimeMs = timeSumRows[0]?.totalTimeMs ?? 0;

    await db
      .insert(friendDuelAttempts)
      .values({
        duelId: session.duelId,
        userId: params.user.id,
        sessionId: session.id,
        score: totalSessionScore,
        correctCount: nextCorrectCount,
        totalQuestions: session.questionIds.length,
        totalTimeMs,
        completedAt: new Date(),
      })
      .onConflictDoNothing({
        target: [friendDuelAttempts.duelId, friendDuelAttempts.userId],
      });

    // If 2+ participants completed, mark duel status completed (still allows friends in group link to compare)
    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(friendDuelAttempts)
      .where(eq(friendDuelAttempts.duelId, session.duelId));
    if ((countRows[0]?.count ?? 0) >= 2) {
      await db
        .update(friendDuels)
        .set({ status: 'completed' })
        .where(eq(friendDuels.id, session.duelId));
    }

    // Notify duel creator & other participants about the finished attempt (non-blocking)
    Promise.all([
      db.select().from(friendDuels).where(eq(friendDuels.id, session.duelId)).limit(1),
      db
        .select({ userId: friendDuelAttempts.userId })
        .from(friendDuelAttempts)
        .where(eq(friendDuelAttempts.duelId, session.duelId)),
    ])
      .then(([duelRows, attemptUsers]) => {
        const duel = duelRows[0];
        if (!duel) return;
        const recipientIds = Array.from(
          new Set([duel.creatorUserId, ...attemptUsers.map((a) => a.userId)])
        ).filter((uid) => uid !== params.user.id);
        if (recipientIds.length === 0) return;
        return sendPushToUsers(
          recipientIds,
          {
            title: 'Resultado no Duelo 1×1!',
            body: `${params.user.displayName} concluiu "${duel.title}" com ${totalSessionScore} pts (${nextCorrectCount}/${session.questionIds.length} acertos).`,
            url: '/',
            tag: `kq-duel-${duel.id}`,
          },
          'challenges'
        );
      })
      .catch((err) => console.error('Duel push notification error:', err));
  }

  // If Team Battle completed, record official member contribution and refresh team scores
  if (reachedEnd && session.mode === 'team_battle' && session.teamBattleId && session.teamId) {
    const timeSumRows = await db
      .select({ totalTimeMs: sql<number>`coalesce(sum(${matchAnswers.responseTimeMs}), 0)::int` })
      .from(matchAnswers)
      .where(eq(matchAnswers.sessionId, session.id));
    const totalTimeMs = timeSumRows[0]?.totalTimeMs ?? 0;

    const insertedAttempt = await db
      .insert(teamBattleAttempts)
      .values({
        battleId: session.teamBattleId,
        teamId: session.teamId,
        userId: params.user.id,
        sessionId: session.id,
        score: totalSessionScore,
        correctCount: nextCorrectCount,
        totalQuestions: session.questionIds.length,
        totalTimeMs,
        completedAt: new Date(),
      })
      .onConflictDoNothing({
        target: [teamBattleAttempts.battleId, teamBattleAttempts.userId],
      })
      .returning();

    if (insertedAttempt.length > 0) {
      const battleRows = await db
        .select()
        .from(teamBattles)
        .where(eq(teamBattles.id, session.teamBattleId))
        .limit(1);
      const battle = battleRows[0];
      if (battle) {
        const allAttempts = await db
          .select()
          .from(teamBattleAttempts)
          .where(eq(teamBattleAttempts.battleId, battle.id));

        const challengerScore = allAttempts
          .filter((a) => a.teamId === battle.challengerTeamId)
          .reduce((acc, a) => acc + a.score, 0);
        const opponentScore = battle.opponentTeamId
          ? allAttempts
              .filter((a) => a.teamId === battle.opponentTeamId)
              .reduce((acc, a) => acc + a.score, 0)
          : 0;

        await db
          .update(teamBattles)
          .set({
            challengerScore,
            opponentScore,
            winnerTeamId:
              battle.opponentTeamId && challengerScore !== opponentScore
                ? challengerScore > opponentScore
                  ? battle.challengerTeamId
                  : battle.opponentTeamId
                : null,
          })
          .where(eq(teamBattles.id, battle.id));

        await db
          .update(teams)
          .set({ totalScore: sql`${teams.totalScore} + ${totalSessionScore}` })
          .where(eq(teams.id, session.teamId));

        // Notify teammates and rival team members about the updated battle score (non-blocking)
        const involvedTeamIds = [battle.challengerTeamId];
        if (battle.opponentTeamId) involvedTeamIds.push(battle.opponentTeamId);
        db.select({ userId: teamMembers.userId })
          .from(teamMembers)
          .where(inArray(teamMembers.teamId, involvedTeamIds))
          .then((members) => {
            const recipientIds = members
              .map((m) => m.userId)
              .filter((uid) => uid !== params.user.id);
            if (recipientIds.length === 0) return;
            return sendPushToUsers(
              recipientIds,
              {
                title: 'Placar Atualizado na Batalha!',
                body: `${params.user.displayName} somou +${totalSessionScore} pts em "${battle.title}".`,
                url: '/',
                tag: `kq-team-battle-${battle.id}`,
              },
              'challenges'
            );
          })
          .catch((err) => console.error('Team battle score push error:', err));
      }
    }
  }

  // Reward bonus skill charge when winning Desafio do Especialista
  let bonusSkillChargeGranted: string | null = null;
  if (reachedEnd && isSpecialistExtra && passedPhase) {
    const unlockedUserSkills = await db
      .select()
      .from(userSkills)
      .where(and(eq(userSkills.userId, params.user.id), eq(userSkills.unlocked, true)));
    if (unlockedUserSkills.length > 0) {
      const target = unlockedUserSkills[0];
      await db
        .update(userSkills)
        .set({ charges: sql`${userSkills.charges} + 1` })
        .where(eq(userSkills.id, target.id));
      bonusSkillChargeGranted = target.skillCode;
    }
  }

  const newlyUnlockedAchievements = await evaluateAndUnlockAchievements(params.user.id);

  return {
    duplicateProtected: false,
    secondChanceTriggered: false,
    isCorrect,
    timedOut: serverTimedOut,
    correctOption: question.correctOption,
    explanation: question.explanation,
    referenceSource: question.referenceSource,
    pointsAwarded: addedPoints,
    xpAwarded: addedXp,
    coinsAwarded: addedCoins,
    phaseBonusPoints,
    phaseBonusXp,
    phaseBonusCoins,
    sessionCompleted: reachedEnd,
    passedPhase,
    leveledUp: levelCalc.levelsGained > 0,
    newLevel: levelCalc.level,
    newTitle: levelCalc.title,
    extraChallengeUnlocked: extraChallengeJustUnlocked,
    bonusSkillChargeGranted,
    addedToErrorNotebook,
    masteredFromErrorNotebook,
    studyStreakDays: nextStudyStreakDays,
    newlyUnlockedAchievements,
    sessionSummary: {
      sessionScore: totalSessionScore,
      sessionXp: totalSessionXp,
      sessionCoins: totalSessionCoins,
      correctCount: nextCorrectCount,
      answeredCount: nextAnsweredCount,
      totalQuestions: session.questionIds.length,
    },
  };
}

export async function activateSkillInSession(params: {
  sessionId: string;
  userId: number;
  skillCode: string;
}) {
  const sessionRows = await db
    .select()
    .from(matchSessions)
    .where(and(eq(matchSessions.id, params.sessionId), eq(matchSessions.userId, params.userId)))
    .limit(1);
  const session = sessionRows[0];
  if (!session || session.status !== 'active') {
    throw new Error('Partida ativa não encontrada.');
  }

  const skillRows = await db
    .select()
    .from(userSkills)
    .where(and(eq(userSkills.userId, params.userId), eq(userSkills.skillCode, params.skillCode)))
    .limit(1);
  const skill = skillRows[0];

  if (!skill || !skill.unlocked || skill.charges <= 0) {
    throw new Error('Habilidade indisponível ou sem cargas restantes.');
  }

  const questionId = session.questionIds[session.currentIndex];
  const qRows = await db.select().from(questions).where(eq(questions.id, questionId)).limit(1);
  const question = qRows[0];
  if (!question) throw new Error('Pergunta atual não encontrada.');

  let effectPayload: Record<string, unknown> = {};

  switch (params.skillCode) {
    case 'eliminate': {
      if (!session.currentQuestionRevealed) {
        throw new Error('Clique em "Responder" para revelar as alternativas antes de eliminar uma opção.');
      }
      const currentLifelines = normalizeLifelines(session.lifelinesState);
      const alreadyEliminated = new Set(currentLifelines.eliminatedOptions);
      if (session.eliminatedOption) alreadyEliminated.add(session.eliminatedOption);

      const wrongOptions = (['A', 'B', 'C', 'D'] as const).filter(
        (opt) => opt !== question.correctOption && !alreadyEliminated.has(opt)
      );
      if (wrongOptions.length === 0) {
        throw new Error('Todas as alternativas incorretas já foram eliminadas nesta pergunta.');
      }
      const removed = wrongOptions[crypto.randomInt(0, wrongOptions.length)];
      alreadyEliminated.add(removed);
      const nextEliminated = Array.from(alreadyEliminated);
      await db
        .update(matchSessions)
        .set({
          eliminatedOption: removed,
          lifelinesState: {
            ...currentLifelines,
            eliminatedOptions: nextEliminated,
          },
          updatedAt: new Date(),
        })
        .where(eq(matchSessions.id, session.id));
      effectPayload = { eliminatedOption: removed, eliminatedOptions: nextEliminated };
      break;
    }
    case 'extra_time': {
      if (!session.currentQuestionRevealed) {
        throw new Error('Clique em "Responder" para iniciar a contagem antes de adicionar tempo.');
      }
      const nextExtra = session.currentQuestionExtraSeconds + 5;
      await db
        .update(matchSessions)
        .set({ currentQuestionExtraSeconds: nextExtra, updatedAt: new Date() })
        .where(eq(matchSessions.id, session.id));
      effectPayload = { addedSeconds: 5 };
      break;
    }
    case 'expert_hint': {
      if (session.hintUsedCurrent) {
        throw new Error('A dica já foi revelada nesta pergunta.');
      }
      await db
        .update(matchSessions)
        .set({ hintUsedCurrent: true, updatedAt: new Date() })
        .where(eq(matchSessions.id, session.id));
      effectPayload = { hint: question.hint, hintReference: question.referenceSource };
      break;
    }
    case 'shield': {
      if (session.shieldActive) {
        throw new Error('Escudo Intelectual já está ativo nesta pergunta.');
      }
      await db
        .update(matchSessions)
        .set({ shieldActive: true, updatedAt: new Date() })
        .where(eq(matchSessions.id, session.id));
      effectPayload = { shieldActive: true };
      break;
    }
    case 'second_chance': {
      if (session.secondChanceArmed || session.secondChanceUsedCurrent) {
        throw new Error('Segunda Chance já foi usada ou armada nesta pergunta.');
      }
      await db
        .update(matchSessions)
        .set({ secondChanceArmed: true, updatedAt: new Date() })
        .where(eq(matchSessions.id, session.id));
      effectPayload = { secondChanceArmed: true };
      break;
    }
    case 'xp_boost': {
      if (session.xpMultiplierActive) {
        throw new Error('Multiplicador de XP já está ativo nesta partida.');
      }
      await db
        .update(matchSessions)
        .set({ xpMultiplierActive: true, updatedAt: new Date() })
        .where(eq(matchSessions.id, session.id));
      effectPayload = { xpMultiplierActive: true };
      break;
    }
    default:
      throw new Error('Habilidade desconhecida.');
  }

  // Deduct 1 charge
  const updatedSkill = await db
    .update(userSkills)
    .set({ charges: skill.charges - 1 })
    .where(eq(userSkills.id, skill.id))
    .returning();

  return {
    skillCode: params.skillCode,
    remainingCharges: updatedSkill[0]?.charges ?? 0,
    effect: effectPayload,
  };
}

export const SPECIALIST_HINT_ATTRIBUTE_COST = 1;

export async function activateSpecialistHintInSession(params: {
  sessionId: string;
  userId: number;
}) {
  const sessionRows = await db
    .select()
    .from(matchSessions)
    .where(and(eq(matchSessions.id, params.sessionId), eq(matchSessions.userId, params.userId)))
    .limit(1);
  const session = sessionRows[0];
  if (!session || session.status !== 'active') {
    throw new Error('Partida ativa não encontrada.');
  }

  if (session.hintUsedCurrent) {
    throw new Error('A Dica de Especialista já foi revelada nesta questão.');
  }

  const questionId = session.questionIds[session.currentIndex];
  const qRows = await db.select().from(questions).where(eq(questions.id, questionId)).limit(1);
  const question = qRows[0];
  if (!question) {
    throw new Error('Questão atual não encontrada.');
  }

  // Atomic attribute point deduction (prevents negative balance or double-spend races)
  const updatedUsers = await db
    .update(users)
    .set({
      attributePoints: sql`${users.attributePoints} - ${SPECIALIST_HINT_ATTRIBUTE_COST}`,
      lastActiveAt: new Date(),
    })
    .where(
      and(
        eq(users.id, params.userId),
        gte(users.attributePoints, SPECIALIST_HINT_ATTRIBUTE_COST)
      )
    )
    .returning({ attributePoints: users.attributePoints });

  if (updatedUsers.length === 0) {
    throw new Error(
      'Pontos de atributo insuficientes (necessário 1 ponto). Suba de nível para ganhar +2 pontos.'
    );
  }

  await db
    .update(matchSessions)
    .set({ hintUsedCurrent: true, updatedAt: new Date() })
    .where(eq(matchSessions.id, session.id));

  return {
    hint: question.hint,
    hintReference: question.referenceSource,
    clinicalTheme: question.subcategory,
    costAttributePoints: SPECIALIST_HINT_ATTRIBUTE_COST,
    remainingAttributePoints: updatedUsers[0].attributePoints,
  };
}

/**
 * Ajudas Clássicas estilo Show do Milhão:
 * - 'cards'  : Cartas (sorteia Ás=1, Dois=2 ou Três=3 e elimina incorretas)
 * - 'guests' : Placas / Preceptores (mostra consenso percentual dos universitários/preceptores)
 * - 'skip'   : Pular questão (até 3 pulos por simulado sem penalidade)
 */
export async function activateShowMilhaoLifeline(params: {
  sessionId: string;
  user: typeof users.$inferSelect;
  type: 'cards' | 'guests' | 'skip';
}) {
  const sessionRows = await db
    .select()
    .from(matchSessions)
    .where(and(eq(matchSessions.id, params.sessionId), eq(matchSessions.userId, params.user.id)))
    .limit(1);

  const session = sessionRows[0];
  if (!session || session.status !== 'active') {
    throw new Error('Partida ativa não encontrada.');
  }

  const questionId = session.questionIds[session.currentIndex];
  const qRows = await db.select().from(questions).where(eq(questions.id, questionId)).limit(1);
  const question = qRows[0];
  if (!question) {
    throw new Error('Questão atual não encontrada.');
  }

  const lifelines = normalizeLifelines(session.lifelinesState);

  if (params.type === 'cards') {
    if (!session.currentQuestionRevealed) {
      throw new Error('Clique em "Responder" para abrir as alternativas antes de virar as Cartas.');
    }
    if (lifelines.cardsUsed) {
      throw new Error('A ajuda das Cartas já foi utilizada nesta partida.');
    }
    const alreadyEliminated = new Set(lifelines.eliminatedOptions);
    if (session.eliminatedOption) alreadyEliminated.add(session.eliminatedOption);

    const remainingWrong = (['A', 'B', 'C', 'D'] as const).filter(
      (opt) => opt !== question.correctOption && !alreadyEliminated.has(opt)
    );
    if (remainingWrong.length === 0) {
      throw new Error('Todas as alternativas incorretas já foram eliminadas.');
    }

    // Weighted Show do Milhão draw: Ás (1 = 30%), Dois (2 = 45%), Três (3 = 25%)
    const roll = crypto.randomInt(1, 101);
    const rawDraw = roll <= 30 ? 1 : roll <= 75 ? 2 : 3;
    const drawCount = Math.min(rawDraw, remainingWrong.length);
    const shuffledWrong = randomShuffle([...remainingWrong]);
    const newlyEliminated = shuffledWrong.slice(0, drawCount);
    for (const opt of newlyEliminated) alreadyEliminated.add(opt);
    const eliminatedOptions = Array.from(alreadyEliminated);

    const cardLabel =
      drawCount === 1
        ? 'Triagem Nível 1 · 1 alternativa incorreta descartada'
        : drawCount === 2
          ? 'Triagem Nível 2 · 2 alternativas incorretas descartadas'
          : 'Triagem Máxima · Todas as 3 incorretas descartadas!';

    const updatedLifelines: ShowMilhaoLifelines = {
      ...lifelines,
      cardsUsed: true,
      cardsUsedOnIndex: session.currentIndex,
      cardsDrawnCount: drawCount,
      cardsCardLabel: cardLabel,
      eliminatedOptions,
    };

    await db
      .update(matchSessions)
      .set({
        eliminatedOption: eliminatedOptions[0] || null,
        lifelinesState: updatedLifelines,
        updatedAt: new Date(),
      })
      .where(eq(matchSessions.id, session.id));

    return {
      type: 'cards' as const,
      cardDrawn: drawCount,
      cardLabel,
      newlyEliminated,
      eliminatedOptions,
    };
  }

  if (params.type === 'guests') {
    if (!session.currentQuestionRevealed) {
      throw new Error('Clique em "Responder" para abrir as alternativas antes de consultar os Preceptores.');
    }
    if (lifelines.guestsUsed) {
      throw new Error('A consulta aos Preceptores (Placas) já foi utilizada nesta partida.');
    }

    const eliminatedSet = new Set(lifelines.eliminatedOptions);
    if (session.eliminatedOption) eliminatedSet.add(session.eliminatedOption);

    const activeOptions = (['A', 'B', 'C', 'D'] as const).filter((o) => !eliminatedSet.has(o));
    const correct = question.correctOption as 'A' | 'B' | 'C' | 'D';

    // Realistic consensus weighted by difficulty (higher confidence on easy, subtle on extreme)
    const minConf =
      question.difficulty === 'facil'
        ? 68
        : question.difficulty === 'medio'
          ? 60
          : question.difficulty === 'dificil'
            ? 54
            : 48;
    const maxConf = Math.min(88, minConf + 16);
    const correctPct =
      activeOptions.length <= 1 ? 100 : crypto.randomInt(minConf, maxConf + 1);

    const remainingWrong = activeOptions.filter((o) => o !== correct);
    const pollMap: Record<'A' | 'B' | 'C' | 'D', number> = { A: 0, B: 0, C: 0, D: 0 };
    pollMap[correct] = correctPct;

    let leftover = 100 - correctPct;
    remainingWrong.forEach((opt, idx) => {
      if (idx === remainingWrong.length - 1) {
        pollMap[opt] = leftover;
      } else {
        const share = leftover > 0 ? crypto.randomInt(0, leftover + 1) : 0;
        pollMap[opt] = share;
        leftover -= share;
      }
    });

    const preceptorsNote =
      correctPct >= 66
        ? `Forte consenso da banca de preceptores em torno da alternativa ${correct}, com respaldo direto em ${question.referenceSource}.`
        : `Os preceptores divergiram em detalhes técnicos, mas a maioria inclinou-se para a alternativa ${correct}.`;

    const poll: GuestsPollResult = {
      A: pollMap.A,
      B: pollMap.B,
      C: pollMap.C,
      D: pollMap.D,
      preceptorsNote,
    };

    const updatedLifelines: ShowMilhaoLifelines = {
      ...lifelines,
      guestsUsed: true,
      guestsUsedOnIndex: session.currentIndex,
      guestsPoll: poll,
    };

    await db
      .update(matchSessions)
      .set({
        lifelinesState: updatedLifelines,
        updatedAt: new Date(),
      })
      .where(eq(matchSessions.id, session.id));

    return {
      type: 'guests' as const,
      poll,
    };
  }

  // params.type === 'skip'
  if (lifelines.skipsRemaining <= 0) {
    throw new Error('Você já utilizou todos os 3 pulos desta partida.');
  }

  const allApproved = await db
    .select()
    .from(questions)
    .where(eq(questions.status, 'approved'));

  const excludeSet = new Set<number>([...session.questionIds, ...lifelines.skippedQuestionIds]);
  const targetTrack = (params.user.educationLevel as EducationLevel) || 'superior';

  const candidates = allApproved.filter((q) => {
    if (excludeSet.has(q.id)) return false;
    const trackOk = q.educationLevel === targetTrack || q.educationLevel === 'ambos';
    const boardOk = matchesExamBoardFilter(q.examBoard, lifelines.boardFilter);
    const catOk = !lifelines.categoryFilter || q.categoryId === lifelines.categoryFilter;
    return trackOk && boardOk && catOk;
  });

  // Relax track/board slightly if specialized pool ran out of fresh swaps
  const fallbackCandidates =
    candidates.length > 0
      ? candidates
      : allApproved.filter((q) => !excludeSet.has(q.id));

  const nextQuestionIds = [...session.questionIds];
  const nextSkippedIds = [...lifelines.skippedQuestionIds, questionId];

  if (fallbackCandidates.length > 0) {
    const replacement = fallbackCandidates[crypto.randomInt(0, fallbackCandidates.length)];
    nextQuestionIds[session.currentIndex] = replacement.id;
  } else if (nextQuestionIds.length - session.currentIndex > 1) {
    // Rotate current question to the end of the session queue
    const [removed] = nextQuestionIds.splice(session.currentIndex, 1);
    nextQuestionIds.push(removed);
  } else {
    throw new Error('Não há outra questão disponível neste caderno para pular.');
  }

  const updatedLifelines: ShowMilhaoLifelines = {
    ...lifelines,
    skipsRemaining: Math.max(0, lifelines.skipsRemaining - 1),
    skippedQuestionIds: nextSkippedIds,
    eliminatedOptions: [],
    cardsUsedOnIndex: null,
    cardsDrawnCount: null,
    cardsCardLabel: null,
    guestsUsedOnIndex: null,
    guestsPoll: null,
  };

  const updatedRows = await db
    .update(matchSessions)
    .set({
      questionIds: nextQuestionIds,
      currentQuestionRevealed: false,
      currentQuestionStartedAt: new Date(),
      currentQuestionExtraSeconds: 0,
      eliminatedOption: null,
      hintUsedCurrent: false,
      secondChanceUsedCurrent: false,
      lifelinesState: updatedLifelines,
      updatedAt: new Date(),
    })
    .where(eq(matchSessions.id, session.id))
    .returning();

  const newPayload = await buildCurrentQuestionPayload(updatedRows[0], params.user);
  return {
    type: 'skip' as const,
    skipsRemaining: updatedLifelines.skipsRemaining,
    question: newPayload,
  };
}
