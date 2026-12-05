import crypto from 'crypto';
import { Router } from 'express';
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  categories,
  friendDuelAttempts,
  friendDuels,
  matchSessions,
  offlineSyncedAnswers,
  questions,
  teamBattleAttempts,
  teamBattles,
  teamMembers,
  teams,
  userDailyMissions,
  userQuestionNotebook,
  users,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  computeLevelAndTitle,
  DEFAULT_SHOW_MILHAO_LIFELINES,
  DIFFICULTY_META,
  TEAM_CREST_OPTIONS,
  type Difficulty,
  type EducationLevel,
} from '../shared/gameData.ts';
import {
  buildCurrentQuestionPayload,
  ensureTodayMissions,
  evaluateAndUnlockAchievements,
  getBrazilDateString,
  getBrazilYesterdayString,
  matchesExamBoardFilter,
} from './gameEngine.ts';
import { sendPushToUsers } from './pushService.ts';

export const socialOfflineRouter = Router();

function generateInviteCode(prefix: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}${suffix}`;
}

function shuffleIds<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function pickFixedQuestionIds(params: {
  count: number;
  educationLevel: EducationLevel;
  categoryId?: number | null;
  examBoard?: string | null;
}): Promise<number[]> {
  const allApproved = await db
    .select({
      id: questions.id,
      categoryId: questions.categoryId,
      examBoard: questions.examBoard,
      educationLevel: questions.educationLevel,
    })
    .from(questions)
    .where(eq(questions.status, 'approved'));

  let pool = allApproved;
  if (params.categoryId) {
    const byCat = pool.filter((q) => q.categoryId === params.categoryId);
    if (byCat.length >= 5) pool = byCat;
  }
  if (params.examBoard && params.examBoard !== 'ALL') {
    const byBoard = pool.filter((q) => matchesExamBoardFilter(q.examBoard, params.examBoard!));
    if (byBoard.length >= 5) pool = byBoard;
  }

  const levelMatched = pool.filter(
    (q) => q.educationLevel === params.educationLevel || q.educationLevel === 'ambos'
  );
  const preferred = levelMatched.length >= params.count ? levelMatched : pool;
  const picked = shuffleIds(preferred).slice(0, params.count);

  // Backfill if filtered pool had fewer than requested count
  if (picked.length < params.count) {
    const pickedSet = new Set(picked.map((q) => q.id));
    const extras = shuffleIds(allApproved.filter((q) => !pickedSet.has(q.id))).slice(
      0,
      params.count - picked.length
    );
    picked.push(...extras);
  }

  return picked.map((q) => q.id);
}

// =============================================================================
// 1. MODO OFFLINE — DOWNLOAD DE PACOTE & SINCRONIZAÇÃO VALIDADA NO SERVIDOR
// =============================================================================

socialOfflineRouter.get('/offline/pack', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const [allCats, allApproved] = await Promise.all([
      db.select().from(categories).orderBy(categories.id),
      db.select().from(questions).where(eq(questions.status, 'approved')),
    ]);

    const catMap = new Map(allCats.map((c) => [c.id, c]));
    const track = (user.educationLevel as EducationLevel) || 'superior';

    // Prioritize user's education track, then mix in other approved questions up to 120
    const prioritized = [
      ...shuffleIds(
        allApproved.filter((q) => q.educationLevel === track || q.educationLevel === 'ambos')
      ),
      ...shuffleIds(
        allApproved.filter((q) => q.educationLevel !== track && q.educationLevel !== 'ambos')
      ),
    ].slice(0, 120);

    const items = prioritized.map((q) => {
      const cat = catMap.get(q.categoryId);
      return {
        id: q.id,
        statement: q.statement,
        categoryId: q.categoryId,
        categoryName: cat?.name || 'Enfermagem',
        categorySlug: cat?.slug || 'fundamentos-enfermagem',
        categoryAccent: cat?.accent || '#10B981',
        subcategory: q.subcategory,
        difficulty: q.difficulty,
        educationLevel: q.educationLevel,
        examBoard: q.examBoard,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctOption: q.correctOption,
        explanation: q.explanation,
        referenceSource: q.referenceSource,
      };
    });

    res.json({
      downloadedAt: new Date().toISOString(),
      educationLevel: track,
      totalCount: items.length,
      categories: allCats.map((c) => ({ id: c.id, slug: c.slug, name: c.name, accent: c.accent })),
      questions: items,
    });
  } catch (error) {
    console.error('Error building offline pack:', error);
    res.status(500).json({ error: 'Falha ao baixar pacote offline de questões.' });
  }
});

const offlineSyncSchema = z.object({
  answers: z
    .array(
      z.object({
        clientKey: z.string().trim().min(6).max(80),
        questionId: z.number().int().positive(),
        selectedOption: z.enum(['A', 'B', 'C', 'D']),
      })
    )
    .min(1)
    .max(50),
});

socialOfflineRouter.post('/offline/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = offlineSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Pacote de sincronização offline inválido.' });
    }
    const user = req.dbUser!;
    const questionIds = Array.from(new Set(parsed.data.answers.map((a) => a.questionId)));

    const dbQuestions = await db
      .select()
      .from(questions)
      .where(and(inArray(questions.id, questionIds), eq(questions.status, 'approved')));
    const qMap = new Map(dbQuestions.map((q) => [q.id, q]));

    let syncedCount = 0;
    let correctCount = 0;
    let totalXp = 0;
    let totalCoins = 0;
    let totalScore = 0;

    for (const item of parsed.data.answers) {
      const q = qMap.get(item.questionId);
      if (!q) continue;

      const isCorrect = q.correctOption === item.selectedOption;
      const diffMeta = DIFFICULTY_META[(q.difficulty as Difficulty) || 'medio'] || DIFFICULTY_META.medio;
      const xpAwarded = isCorrect ? Math.round(diffMeta.xpReward * 0.85) : 5;
      const coinsAwarded = isCorrect ? Math.round(diffMeta.coinReward * 0.85) : 0;
      const ptsAwarded = isCorrect ? Math.round(diffMeta.basePoints * 0.8) : 0;

      const inserted = await db
        .insert(offlineSyncedAnswers)
        .values({
          userId: user.id,
          clientKey: item.clientKey,
          questionId: q.id,
          selectedOption: item.selectedOption,
          isCorrect,
          xpAwarded,
          coinsAwarded,
        })
        .onConflictDoNothing({
          target: [offlineSyncedAnswers.userId, offlineSyncedAnswers.clientKey],
        })
        .returning();

      if (inserted.length === 0) continue; // already synced

      syncedCount += 1;
      if (isCorrect) correctCount += 1;
      totalXp += xpAwarded;
      totalCoins += coinsAwarded;
      totalScore += ptsAwarded;

      // Sync Caderno de Erros for offline misses/masteries
      const existingNb = await db
        .select()
        .from(userQuestionNotebook)
        .where(
          and(eq(userQuestionNotebook.userId, user.id), eq(userQuestionNotebook.questionId, q.id))
        )
        .limit(1);

      if (!isCorrect) {
        if (existingNb.length === 0) {
          await db.insert(userQuestionNotebook).values({
            userId: user.id,
            questionId: q.id,
            wrongCount: 1,
            correctReviewCount: 0,
            needsReview: true,
            isFavorite: false,
          });
        } else {
          await db
            .update(userQuestionNotebook)
            .set({
              wrongCount: existingNb[0].wrongCount + 1,
              needsReview: true,
              lastAnsweredAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(userQuestionNotebook.id, existingNb[0].id));
        }
      } else if (existingNb.length > 0 && existingNb[0].needsReview) {
        await db
          .update(userQuestionNotebook)
          .set({
            needsReview: false,
            correctReviewCount: existingNb[0].correctReviewCount + 1,
            lastAnsweredAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(userQuestionNotebook.id, existingNb[0].id));
      }
    }

    let newlyUnlockedAchievements: any[] = [];
    if (syncedCount > 0) {
      const todayStr = getBrazilDateString();
      const yesterdayStr = getBrazilYesterdayString();
      let nextStudyStreakDays = user.studyStreakDays;
      let nextBestStudyStreakDays = user.bestStudyStreakDays;
      let nextLastStudyDate = user.lastStudyDate;

      if (user.lastStudyDate !== todayStr) {
        nextStudyStreakDays = user.lastStudyDate === yesterdayStr ? user.studyStreakDays + 1 : 1;
        nextBestStudyStreakDays = Math.max(user.bestStudyStreakDays, nextStudyStreakDays);
        nextLastStudyDate = todayStr;
      }

      const levelCalc = computeLevelAndTitle(
        user.level,
        user.xp + totalXp,
        user.phasesCompleted,
        user.totalCorrect + correctCount
      );

      await db
        .update(users)
        .set({
          level: levelCalc.level,
          xp: levelCalc.xp,
          title: levelCalc.title,
          attributePoints: sql`${users.attributePoints} + ${levelCalc.levelsGained * 2}`,
          coins: sql`${users.coins} + ${totalCoins}`,
          totalScore: sql`${users.totalScore} + ${totalScore}`,
          totalAnswered: sql`${users.totalAnswered} + ${syncedCount}`,
          totalCorrect: sql`${users.totalCorrect} + ${correctCount}`,
          studyStreakDays: nextStudyStreakDays,
          bestStudyStreakDays: nextBestStudyStreakDays,
          lastStudyDate: nextLastStudyDate,
          lastActiveAt: new Date(),
        })
        .where(eq(users.id, user.id));

      // Progress daily answer_10 mission
      const todayMissions = await ensureTodayMissions(user.id, todayStr);
      const ansMission = todayMissions.find((m) => m.missionCode === 'answer_10');
      if (ansMission) {
        const nextProgress = Math.min(ansMission.target, ansMission.progress + syncedCount);
        if (nextProgress !== ansMission.progress) {
          await db
            .update(userDailyMissions)
            .set({ progress: nextProgress, updatedAt: new Date() })
            .where(eq(userDailyMissions.id, ansMission.id));
        }
      }

      newlyUnlockedAchievements = await evaluateAndUnlockAchievements(user.id);
    }

    res.json({
      ok: true,
      syncedCount,
      correctCount,
      xpAwarded: totalXp,
      coinsAwarded: totalCoins,
      scoreAwarded: totalScore,
      newlyUnlockedAchievements,
    });
  } catch (error) {
    console.error('Error syncing offline answers:', error);
    res.status(500).json({ error: 'Erro ao sincronizar respostas offline.' });
  }
});

// =============================================================================
// 2. DESAFIO ENTRE AMIGOS (LINK 1×1 — 10 QUESTÕES IGUAIS)
// =============================================================================

async function enrichDuel(duel: typeof friendDuels.$inferSelect, currentUserId: number) {
  const [catRows, creatorRows, attempts] = await Promise.all([
    duel.categoryId
      ? db.select().from(categories).where(eq(categories.id, duel.categoryId)).limit(1)
      : Promise.resolve([]),
    db
      .select({
        id: users.id,
        displayName: users.displayName,
        username: users.username,
        characterClass: users.characterClass,
        level: users.level,
      })
      .from(users)
      .where(eq(users.id, duel.creatorUserId))
      .limit(1),
    db
      .select({
        id: friendDuelAttempts.id,
        userId: friendDuelAttempts.userId,
        score: friendDuelAttempts.score,
        correctCount: friendDuelAttempts.correctCount,
        totalQuestions: friendDuelAttempts.totalQuestions,
        totalTimeMs: friendDuelAttempts.totalTimeMs,
        completedAt: friendDuelAttempts.completedAt,
        displayName: users.displayName,
        username: users.username,
        characterClass: users.characterClass,
        avatarConfig: users.avatarConfig,
        level: users.level,
      })
      .from(friendDuelAttempts)
      .innerJoin(users, eq(friendDuelAttempts.userId, users.id))
      .where(eq(friendDuelAttempts.duelId, duel.id))
      .orderBy(desc(friendDuelAttempts.score), friendDuelAttempts.totalTimeMs),
  ]);

  const myAttempt = attempts.find((a) => a.userId === currentUserId) || null;
  const leader = attempts[0] || null;

  return {
    id: duel.id,
    code: duel.code,
    title: duel.title,
    categoryId: duel.categoryId,
    categoryName: catRows[0]?.name || 'Todas as Disciplinas',
    examBoard: duel.examBoard || 'Todas as Bancas',
    educationLevel: duel.educationLevel,
    questionCount: duel.questionIds.length,
    status: duel.status,
    createdAt: duel.createdAt,
    creator: creatorRows[0] || null,
    participants: attempts,
    myAttempt,
    canPlay: !myAttempt,
    leaderUserId: leader?.userId ?? null,
  };
}

socialOfflineRouter.get('/duels', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const attemptedIdsRows = await db
      .select({ duelId: friendDuelAttempts.duelId })
      .from(friendDuelAttempts)
      .where(eq(friendDuelAttempts.userId, user.id));
    const attemptedIds = attemptedIdsRows.map((r) => r.duelId);

    const myDuels = await db
      .select()
      .from(friendDuels)
      .where(
        attemptedIds.length > 0
          ? or(eq(friendDuels.creatorUserId, user.id), inArray(friendDuels.id, attemptedIds))
          : eq(friendDuels.creatorUserId, user.id)
      )
      .orderBy(desc(friendDuels.createdAt))
      .limit(20);

    const enriched = await Promise.all(myDuels.map((d) => enrichDuel(d, user.id)));
    res.json(enriched);
  } catch (error) {
    console.error('Error listing duels:', error);
    res.status(500).json({ error: 'Erro ao carregar seus desafios 1×1.' });
  }
});

const createDuelSchema = z.object({
  title: z.string().trim().min(3, 'Informe um nome para o desafio.').max(60).optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  examBoard: z.string().trim().max(40).nullable().optional(),
});

socialOfflineRouter.post('/duels', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createDuelSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos.' });
    }
    const user = req.dbUser!;
    const track = (user.educationLevel as EducationLevel) || 'superior';

    const questionIds = await pickFixedQuestionIds({
      count: 10,
      educationLevel: track,
      categoryId: parsed.data.categoryId || null,
      examBoard: parsed.data.examBoard || null,
    });

    if (questionIds.length < 5) {
      return res.status(400).json({ error: 'Não há questões suficientes para montar o duelo.' });
    }

    const code = generateInviteCode('DU');
    const title = parsed.data.title || `Duelo de ${user.displayName}`;

    const [created] = await db
      .insert(friendDuels)
      .values({
        code,
        title,
        creatorUserId: user.id,
        categoryId: parsed.data.categoryId || null,
        examBoard: parsed.data.examBoard && parsed.data.examBoard !== 'ALL' ? parsed.data.examBoard : null,
        educationLevel: track,
        questionIds,
        status: 'active',
      })
      .returning();

    const enriched = await enrichDuel(created, user.id);
    res.json(enriched);
  } catch (error) {
    console.error('Error creating duel:', error);
    res.status(500).json({ error: 'Erro ao criar desafio 1×1.' });
  }
});

socialOfflineRouter.get('/duels/:code', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return res.status(400).json({ error: 'Código de desafio inválido.' });
    }

    const rows = await db
      .select()
      .from(friendDuels)
      .where(eq(friendDuels.code, code))
      .limit(1);
    if (!rows[0]) {
      return res.status(404).json({ error: 'Desafio 1×1 não encontrado. Confira o código.' });
    }

    const enriched = await enrichDuel(rows[0], req.dbUser!.id);
    res.json(enriched);
  } catch (error) {
    console.error('Error fetching duel:', error);
    res.status(500).json({ error: 'Erro ao buscar desafio.' });
  }
});

socialOfflineRouter.post('/duels/:code/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return res.status(400).json({ error: 'Código de desafio inválido.' });
    }

    const user = req.dbUser!;
    const rows = await db
      .select()
      .from(friendDuels)
      .where(eq(friendDuels.code, code))
      .limit(1);
    const duel = rows[0];
    if (!duel) {
      return res.status(404).json({ error: 'Desafio 1×1 não encontrado.' });
    }

    const existingAttempt = await db
      .select()
      .from(friendDuelAttempts)
      .where(and(eq(friendDuelAttempts.duelId, duel.id), eq(friendDuelAttempts.userId, user.id)))
      .limit(1);
    if (existingAttempt[0]) {
      return res.status(400).json({
        error: 'Você já concluiu sua tentativa oficial neste duelo. Confira o placar!',
      });
    }

    // Abandon previous active sessions
    await db
      .update(matchSessions)
      .set({ status: 'abandoned', updatedAt: new Date() })
      .where(and(eq(matchSessions.userId, user.id), eq(matchSessions.status, 'active')));

    const sessionId = crypto.randomUUID();
    const [session] = await db
      .insert(matchSessions)
      .values({
        id: sessionId,
        userId: user.id,
        mode: 'friend_duel',
        duelId: duel.id,
        status: 'active',
        questionIds: duel.questionIds,
        currentIndex: 0,
        currentQuestionRevealed: false,
        currentQuestionStartedAt: new Date(),
        lifelinesState: {
          ...DEFAULT_SHOW_MILHAO_LIFELINES,
          skipsRemaining: 0, // Fair 1v1: both players answer the exact same 10 questions!
        },
      })
      .returning();

    const questionPayload = await buildCurrentQuestionPayload(session, user);
    res.json({
      resumed: false,
      session: {
        id: session.id,
        mode: session.mode,
        phaseNumber: null,
        tournamentId: null,
        duelId: duel.id,
        duelCode: duel.code,
        duelTitle: duel.title,
        sessionScore: 0,
        sessionXp: 0,
        sessionCoins: 0,
        correctCount: 0,
        answeredCount: 0,
        totalQuestions: session.questionIds.length,
        streakInSession: 0,
      },
      question: questionPayload,
    });
  } catch (error) {
    console.error('Error starting duel session:', error);
    res.status(500).json({ error: 'Erro ao iniciar duelo 1×1.' });
  }
});

// =============================================================================
// 3. EQUIPES DE ENFERMAGEM & BATALHAS ENTRE EQUIPES
// =============================================================================

async function getUserTeam(userId: number) {
  const membershipRows = await db
    .select({
      membership: teamMembers,
      team: teams,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, userId))
    .limit(1);

  return membershipRows[0] || null;
}

socialOfflineRouter.get('/teams', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const myMembership = await getUserTeam(user.id);

    let myTeamMembers: any[] = [];
    if (myMembership) {
      myTeamMembers = await db
        .select({
          userId: users.id,
          displayName: users.displayName,
          username: users.username,
          characterClass: users.characterClass,
          avatarConfig: users.avatarConfig,
          level: users.level,
          competitiveScore: users.competitiveScore,
          role: teamMembers.role,
          joinedAt: teamMembers.joinedAt,
        })
        .from(teamMembers)
        .innerJoin(users, eq(teamMembers.userId, users.id))
        .where(eq(teamMembers.teamId, myMembership.team.id))
        .orderBy(desc(users.competitiveScore));
    }

    const allTeams = await db
      .select()
      .from(teams)
      .orderBy(desc(teams.totalScore), desc(teams.createdAt))
      .limit(20);

    const memberCountsRows = await db
      .select({
        teamId: teamMembers.teamId,
        count: sql<number>`count(*)::int`,
      })
      .from(teamMembers)
      .groupBy(teamMembers.teamId);
    const countMap = new Map(memberCountsRows.map((r) => [r.teamId, r.count]));

    const topTeams = allTeams.map((t) => ({
      ...t,
      memberCount: countMap.get(t.id) || 0,
    }));

    res.json({
      myTeam: myMembership
        ? {
            ...myMembership.team,
            myRole: myMembership.membership.role,
            memberCount: myTeamMembers.length,
          }
        : null,
      myTeamMembers,
      topTeams,
    });
  } catch (error) {
    console.error('Error loading teams:', error);
    res.status(500).json({ error: 'Erro ao carregar equipes.' });
  }
});

const createTeamSchema = z.object({
  name: z.string().trim().min(3, 'Nome da equipe precisa ter ao menos 3 caracteres.').max(40),
  tag: z
    .string()
    .trim()
    .min(2, 'Sigla deve ter de 2 a 5 caracteres.')
    .max(5, 'Sigla deve ter no máximo 5 caracteres.')
    .regex(/^[a-zA-Z0-9]+$/, 'Sigla deve conter apenas letras e números.'),
  motto: z.string().trim().max(90).optional(),
  accentColor: z.string().trim().max(20).optional(),
  crestIcon: z.string().trim().max(32).optional(),
});

socialOfflineRouter.post('/teams', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos.' });
    }
    const user = req.dbUser!;

    const existingMembership = await getUserTeam(user.id);
    if (existingMembership) {
      return res.status(400).json({
        error: `Você já faz parte da equipe "${existingMembership.team.name}". Saia dela antes de criar uma nova.`,
      });
    }

    const crestMeta =
      TEAM_CREST_OPTIONS.find((c) => c.id === parsed.data.crestIcon) || TEAM_CREST_OPTIONS[0];
    const crestIcon = crestMeta.id;
    const accentColor = crestMeta.primaryHex;

    const inviteCode = generateInviteCode('EQ');
    const [team] = await db
      .insert(teams)
      .values({
        name: parsed.data.name,
        tag: parsed.data.tag.toUpperCase(),
        motto: parsed.data.motto || 'Juntos rumo à aprovação na Enfermagem',
        accentColor,
        crestIcon,
        inviteCode,
        leaderUserId: user.id,
      })
      .returning();

    await db.insert(teamMembers).values({
      teamId: team.id,
      userId: user.id,
      role: 'leader',
    });

    res.json({ ok: true, team });
  } catch (error) {
    console.error('Error creating team:', error);
    res.status(500).json({ error: 'Erro ao criar equipe.' });
  }
});

const updateTeamAppearanceSchema = z.object({
  accentColor: z.string().trim().max(20).optional(),
  crestIcon: z.string().trim().max(32).optional(),
});

socialOfflineRouter.patch('/teams/appearance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = updateTeamAppearanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Configuração de escudo inválida.' });
    }
    const user = req.dbUser!;
    const membership = await getUserTeam(user.id);
    if (!membership) {
      return res.status(400).json({ error: 'Você não pertence a nenhuma equipe.' });
    }
    if (membership.membership.role !== 'leader' && membership.team.leaderUserId !== user.id) {
      return res.status(403).json({ error: 'Apenas o líder pode alterar o escudo da equipe.' });
    }

    const crestMeta =
      TEAM_CREST_OPTIONS.find((c) => c.id === parsed.data.crestIcon) ||
      TEAM_CREST_OPTIONS.find((c) => c.id === membership.team.crestIcon) ||
      TEAM_CREST_OPTIONS[0];

    const [updated] = await db
      .update(teams)
      .set({ accentColor: crestMeta.primaryHex, crestIcon: crestMeta.id })
      .where(eq(teams.id, membership.team.id))
      .returning();

    res.json({ ok: true, team: updated });
  } catch (error) {
    console.error('Error updating team appearance:', error);
    res.status(500).json({ error: 'Erro ao atualizar o escudo da equipe.' });
  }
});

const joinTeamSchema = z.object({
  inviteCode: z.string().trim().min(4).max(16),
});

socialOfflineRouter.post('/teams/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = joinTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Código de equipe inválido.' });
    }
    const user = req.dbUser!;
    const code = parsed.data.inviteCode.toUpperCase();

    const existingMembership = await getUserTeam(user.id);
    if (existingMembership) {
      if (existingMembership.team.inviteCode === code) {
        return res.json({ ok: true, team: existingMembership.team, alreadyMember: true });
      }
      return res.status(400).json({
        error: `Você já integra a equipe "${existingMembership.team.name}". Saia primeiro para entrar em outra.`,
      });
    }

    const teamRows = await db.select().from(teams).where(eq(teams.inviteCode, code)).limit(1);
    const team = teamRows[0];
    if (!team) {
      return res.status(404).json({ error: 'Equipe não encontrada. Verifique o código de convite.' });
    }

    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(teamMembers)
      .where(eq(teamMembers.teamId, team.id));
    if ((countRows[0]?.count ?? 0) >= 25) {
      return res.status(400).json({ error: 'Esta equipe já atingiu o limite máximo de 25 integrantes.' });
    }

    await db
      .insert(teamMembers)
      .values({ teamId: team.id, userId: user.id, role: 'member' })
      .onConflictDoNothing();

    res.json({ ok: true, team });
  } catch (error) {
    console.error('Error joining team:', error);
    res.status(500).json({ error: 'Erro ao entrar na equipe.' });
  }
});

socialOfflineRouter.post('/teams/leave', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const membership = await getUserTeam(user.id);
    if (!membership) {
      return res.status(400).json({ error: 'Você não pertence a nenhuma equipe.' });
    }

    await db.delete(teamMembers).where(eq(teamMembers.id, membership.membership.id));

    // Transfer leadership if leader left and members remain
    if (membership.membership.role === 'leader') {
      const remaining = await db
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.teamId, membership.team.id))
        .orderBy(teamMembers.joinedAt)
        .limit(1);
      if (remaining[0]) {
        await db
          .update(teamMembers)
          .set({ role: 'leader' })
          .where(eq(teamMembers.id, remaining[0].id));
        await db
          .update(teams)
          .set({ leaderUserId: remaining[0].userId })
          .where(eq(teams.id, membership.team.id));
      }
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Error leaving team:', error);
    res.status(500).json({ error: 'Erro ao sair da equipe.' });
  }
});

async function enrichTeamBattle(
  battle: typeof teamBattles.$inferSelect,
  currentUserId: number,
  userTeamId: number | null
) {
  const teamIdsToFetch = [battle.challengerTeamId];
  if (battle.opponentTeamId) teamIdsToFetch.push(battle.opponentTeamId);

  const [teamRows, catRows, attemptRows] = await Promise.all([
    db.select().from(teams).where(inArray(teams.id, teamIdsToFetch)),
    battle.categoryId
      ? db.select().from(categories).where(eq(categories.id, battle.categoryId)).limit(1)
      : Promise.resolve([]),
    db
      .select({
        id: teamBattleAttempts.id,
        teamId: teamBattleAttempts.teamId,
        userId: teamBattleAttempts.userId,
        score: teamBattleAttempts.score,
        correctCount: teamBattleAttempts.correctCount,
        totalQuestions: teamBattleAttempts.totalQuestions,
        totalTimeMs: teamBattleAttempts.totalTimeMs,
        completedAt: teamBattleAttempts.completedAt,
        displayName: users.displayName,
        username: users.username,
        characterClass: users.characterClass,
        level: users.level,
      })
      .from(teamBattleAttempts)
      .innerJoin(users, eq(teamBattleAttempts.userId, users.id))
      .where(eq(teamBattleAttempts.battleId, battle.id))
      .orderBy(desc(teamBattleAttempts.score)),
  ]);

  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const challengerTeam = teamMap.get(battle.challengerTeamId) || null;
  const opponentTeam = battle.opponentTeamId ? teamMap.get(battle.opponentTeamId) || null : null;

  const challengerAttempts = attemptRows.filter((a) => a.teamId === battle.challengerTeamId);
  const opponentAttempts = battle.opponentTeamId
    ? attemptRows.filter((a) => a.teamId === battle.opponentTeamId)
    : [];

  const myAttempt = attemptRows.find((a) => a.userId === currentUserId) || null;
  const isParticipantTeam =
    userTeamId !== null &&
    (userTeamId === battle.challengerTeamId || userTeamId === battle.opponentTeamId);
  const canAccept =
    battle.status === 'open' &&
    battle.opponentTeamId === null &&
    userTeamId !== null &&
    userTeamId !== battle.challengerTeamId;
  const canPlay =
    isParticipantTeam && !myAttempt && new Date(battle.endsAt).getTime() > Date.now();

  return {
    id: battle.id,
    code: battle.code,
    title: battle.title,
    categoryId: battle.categoryId,
    categoryName: catRows[0]?.name || 'Todas as Disciplinas',
    examBoard: battle.examBoard || 'Todas as Bancas',
    questionCount: battle.questionIds.length,
    status: battle.status,
    challengerTeam,
    opponentTeam,
    challengerScore: battle.challengerScore,
    opponentScore: battle.opponentScore,
    challengerAttempts,
    opponentAttempts,
    winnerTeamId: battle.winnerTeamId,
    endsAt: battle.endsAt,
    createdAt: battle.createdAt,
    myAttempt,
    isParticipantTeam,
    canAccept,
    canPlay,
  };
}

socialOfflineRouter.get('/team-battles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const myMembership = await getUserTeam(user.id);
    const myTeamId = myMembership?.team.id ?? null;

    const myTeamBattles = myTeamId
      ? await db
          .select()
          .from(teamBattles)
          .where(
            or(
              eq(teamBattles.challengerTeamId, myTeamId),
              eq(teamBattles.opponentTeamId, myTeamId)
            )
          )
          .orderBy(desc(teamBattles.createdAt))
          .limit(15)
      : [];

    const openBattlesRaw = await db
      .select()
      .from(teamBattles)
      .where(eq(teamBattles.status, 'open'))
      .orderBy(desc(teamBattles.createdAt))
      .limit(12);

    const openBattles = openBattlesRaw.filter((b) => b.challengerTeamId !== myTeamId);

    const [enrichedMine, enrichedOpen] = await Promise.all([
      Promise.all(myTeamBattles.map((b) => enrichTeamBattle(b, user.id, myTeamId))),
      Promise.all(openBattles.map((b) => enrichTeamBattle(b, user.id, myTeamId))),
    ]);

    res.json({
      myTeamBattles: enrichedMine,
      openBattles: enrichedOpen,
    });
  } catch (error) {
    console.error('Error loading team battles:', error);
    res.status(500).json({ error: 'Erro ao carregar batalhas entre equipes.' });
  }
});

socialOfflineRouter.get('/team-battles/:code', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return res.status(400).json({ error: 'Código de batalha inválido.' });
    }
    const user = req.dbUser!;
    const myMembership = await getUserTeam(user.id);

    const rows = await db
      .select()
      .from(teamBattles)
      .where(eq(teamBattles.code, code))
      .limit(1);
    if (!rows[0]) {
      return res.status(404).json({ error: 'Batalha entre equipes não encontrada.' });
    }

    const enriched = await enrichTeamBattle(rows[0], user.id, myMembership?.team.id ?? null);
    res.json(enriched);
  } catch (error) {
    console.error('Error fetching team battle:', error);
    res.status(500).json({ error: 'Erro ao buscar batalha entre equipes.' });
  }
});

const createTeamBattleSchema = z.object({
  title: z.string().trim().min(3).max(60).optional(),
  opponentTeamId: z.number().int().positive().nullable().optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  examBoard: z.string().trim().max(40).nullable().optional(),
});

socialOfflineRouter.post('/team-battles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createTeamBattleSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Dados inválidos para criar batalha.' });
    }
    const user = req.dbUser!;
    const myMembership = await getUserTeam(user.id);
    if (!myMembership) {
      return res.status(400).json({
        error: 'Crie ou entre em uma equipe de Enfermagem antes de lançar um desafio entre equipes.',
      });
    }

    let opponentTeamId: number | null = parsed.data.opponentTeamId || null;
    if (opponentTeamId) {
      if (opponentTeamId === myMembership.team.id) {
        return res.status(400).json({ error: 'Escolha uma equipe adversária diferente da sua.' });
      }
      const oppRows = await db.select().from(teams).where(eq(teams.id, opponentTeamId)).limit(1);
      if (!oppRows[0]) {
        return res.status(404).json({ error: 'Equipe adversária não encontrada.' });
      }
    }

    const questionIds = await pickFixedQuestionIds({
      count: 10,
      educationLevel: (user.educationLevel as EducationLevel) || 'superior',
      categoryId: parsed.data.categoryId || null,
      examBoard: parsed.data.examBoard || null,
    });

    const code = generateInviteCode('BT');
    const endsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const title = parsed.data.title || `Desafio [${myMembership.team.tag}]`;

    const [battle] = await db
      .insert(teamBattles)
      .values({
        code,
        title,
        challengerTeamId: myMembership.team.id,
        opponentTeamId,
        createdByUserId: user.id,
        categoryId: parsed.data.categoryId || null,
        examBoard: parsed.data.examBoard && parsed.data.examBoard !== 'ALL' ? parsed.data.examBoard : null,
        questionIds,
        status: opponentTeamId ? 'active' : 'open',
        endsAt,
      })
      .returning();

    const enriched = await enrichTeamBattle(battle, user.id, myMembership.team.id);

    // Notify rival team members when directly challenged (non-blocking)
    if (opponentTeamId) {
      db.select({ userId: teamMembers.userId })
        .from(teamMembers)
        .where(eq(teamMembers.teamId, opponentTeamId))
        .then((members) =>
          sendPushToUsers(
            members.map((m) => m.userId),
            {
              title: 'Sua Equipe Foi Desafiada!',
              body: `[${myMembership.team.tag}] ${myMembership.team.name} lançou o desafio "${battle.title}".`,
              url: '/',
              tag: `kq-team-battle-${battle.id}`,
            },
            'challenges'
          )
        )
        .catch((err) => console.error('Team challenge push error:', err));
    }

    res.json(enriched);
  } catch (error) {
    console.error('Error creating team battle:', error);
    res.status(500).json({ error: 'Erro ao criar batalha entre equipes.' });
  }
});

socialOfflineRouter.post('/team-battles/:code/accept', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return res.status(400).json({ error: 'Código inválido.' });
    }
    const user = req.dbUser!;
    const myMembership = await getUserTeam(user.id);
    if (!myMembership) {
      return res.status(400).json({
        error: 'Você precisa integrar uma equipe para aceitar esta batalha.',
      });
    }

    const rows = await db
      .select()
      .from(teamBattles)
      .where(eq(teamBattles.code, code))
      .limit(1);
    const battle = rows[0];
    if (!battle) {
      return res.status(404).json({ error: 'Batalha não encontrada.' });
    }
    if (battle.challengerTeamId === myMembership.team.id) {
      return res.status(400).json({ error: 'Sua equipe já é a desafiante desta batalha.' });
    }
    if (battle.opponentTeamId && battle.opponentTeamId !== myMembership.team.id) {
      return res.status(409).json({ error: 'Outra equipe já aceitou este desafio.' });
    }

    const [updated] = await db
      .update(teamBattles)
      .set({ opponentTeamId: myMembership.team.id, status: 'active' })
      .where(eq(teamBattles.id, battle.id))
      .returning();

    const enriched = await enrichTeamBattle(updated, user.id, myMembership.team.id);

    // Notify challenger team members that an opponent accepted their battle (non-blocking)
    db.select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(eq(teamMembers.teamId, battle.challengerTeamId))
      .then((members) =>
        sendPushToUsers(
          members.map((m) => m.userId),
          {
            title: 'Batalha de Equipes Aceita!',
            body: `[${myMembership.team.tag}] ${myMembership.team.name} aceitou "${battle.title}". Entre e pontue pela sua equipe!`,
            url: '/',
            tag: `kq-team-battle-${battle.id}`,
          },
          'challenges'
        )
      )
      .catch((err) => console.error('Team battle accept push error:', err));

    res.json(enriched);
  } catch (error) {
    console.error('Error accepting team battle:', error);
    res.status(500).json({ error: 'Erro ao aceitar batalha entre equipes.' });
  }
});

socialOfflineRouter.post('/team-battles/:code/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return res.status(400).json({ error: 'Código inválido.' });
    }
    const user = req.dbUser!;
    const myMembership = await getUserTeam(user.id);
    if (!myMembership) {
      return res.status(400).json({ error: 'Entre em uma equipe para jogar batalhas entre equipes.' });
    }

    const rows = await db
      .select()
      .from(teamBattles)
      .where(eq(teamBattles.code, code))
      .limit(1);
    const battle = rows[0];
    if (!battle) {
      return res.status(404).json({ error: 'Batalha entre equipes não encontrada.' });
    }

    const myTeamId = myMembership.team.id;
    if (myTeamId !== battle.challengerTeamId && myTeamId !== battle.opponentTeamId) {
      return res.status(403).json({
        error: 'Sua equipe ainda não faz parte desta batalha. Aceite o desafio primeiro.',
      });
    }

    const existingAttempt = await db
      .select()
      .from(teamBattleAttempts)
      .where(
        and(eq(teamBattleAttempts.battleId, battle.id), eq(teamBattleAttempts.userId, user.id))
      )
      .limit(1);
    if (existingAttempt[0]) {
      return res.status(400).json({
        error: 'Você já registrou sua pontuação oficial nesta batalha pela sua equipe!',
      });
    }

    await db
      .update(matchSessions)
      .set({ status: 'abandoned', updatedAt: new Date() })
      .where(and(eq(matchSessions.userId, user.id), eq(matchSessions.status, 'active')));

    const sessionId = crypto.randomUUID();
    const [session] = await db
      .insert(matchSessions)
      .values({
        id: sessionId,
        userId: user.id,
        mode: 'team_battle',
        teamBattleId: battle.id,
        teamId: myTeamId,
        status: 'active',
        questionIds: battle.questionIds,
        currentIndex: 0,
        currentQuestionRevealed: false,
        currentQuestionStartedAt: new Date(),
        lifelinesState: {
          ...DEFAULT_SHOW_MILHAO_LIFELINES,
          skipsRemaining: 0, // Fair team battle: everyone plays the exact same 10 questions!
        },
      })
      .returning();

    const questionPayload = await buildCurrentQuestionPayload(session, user);
    res.json({
      resumed: false,
      session: {
        id: session.id,
        mode: session.mode,
        phaseNumber: null,
        tournamentId: null,
        teamBattleId: battle.id,
        teamBattleCode: battle.code,
        teamBattleTitle: battle.title,
        sessionScore: 0,
        sessionXp: 0,
        sessionCoins: 0,
        correctCount: 0,
        answeredCount: 0,
        totalQuestions: session.questionIds.length,
        streakInSession: 0,
      },
      question: questionPayload,
    });
  } catch (error) {
    console.error('Error starting team battle session:', error);
    res.status(500).json({ error: 'Erro ao iniciar batalha da equipe.' });
  }
});
