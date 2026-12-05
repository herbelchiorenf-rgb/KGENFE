import crypto from 'crypto';
import { Router } from 'express';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  achievements,
  categories,
  friendDuelAttempts,
  matchAnswers,
  matchSessions,
  offlineSyncedAnswers,
  questions,
  teamBattleAttempts,
  tournamentEntries,
  tournaments,
  userAchievements,
  userDailyMissions,
  userQuestionNotebook,
  users,
  userSkills,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { pushRouter } from './pushRoutes.ts';
import { socialOfflineRouter } from './socialOfflineRoutes.ts';
import {
  AVATAR_CUSTOMIZATION_OPTIONS,
  CHARACTER_ARCHETYPES,
  CHARACTER_CLASS_IDS,
  computeLevelAndTitle,
  DAILY_MISSIONS_CATALOG,
  DEFAULT_SHOW_MILHAO_LIFELINES,
  EXAM_BOARD_FILTERS,
  getChapterForPhase,
  SKILLS_CATALOG,
  xpRequiredForLevel,
  type EducationLevel,
  type GameMode,
} from '../shared/gameData.ts';
import {
  activateShowMilhaoLifeline,
  activateSkillInSession,
  activateSpecialistHintInSession,
  buildCurrentQuestionPayload,
  ensureTodayMissions,
  getBrazilDateString,
  matchesExamBoardFilter,
  processAnswerSubmission,
  selectQuestionsForSession,
} from './gameEngine.ts';

export const apiRouter = Router();

// Lazy idempotent DB seed on first API call (no startup probe!)
apiRouter.use(async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database initialization error:', err);
    res.status(503).json({ error: 'Serviço de dados temporariamente indisponível.' });
  }
});

// Public endpoint: 18 knowledge categories
apiRouter.get('/categories', async (_req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(categories.id);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Falha ao carregar áreas de conhecimento.' });
  }
});

// Authenticated player state + auto-save check
apiRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const skills = await db
      .select()
      .from(userSkills)
      .where(eq(userSkills.userId, user.id));

    const activeSessions = await db
      .select()
      .from(matchSessions)
      .where(and(eq(matchSessions.userId, user.id), eq(matchSessions.status, 'active')))
      .orderBy(desc(matchSessions.updatedAt))
      .limit(1);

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

    const achCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userAchievements)
      .where(eq(userAchievements.userId, user.id));

    let specialtyCategory = null;
    if (user.specialtyCategoryId) {
      const catRows = await db
        .select()
        .from(categories)
        .where(eq(categories.id, user.specialtyCategoryId))
        .limit(1);
      specialtyCategory = catRows[0] || null;
    }

    const pendingErrorsRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userQuestionNotebook)
      .where(
        and(
          eq(userQuestionNotebook.userId, user.id),
          eq(userQuestionNotebook.needsReview, true)
        )
      );

    const favoritesRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userQuestionNotebook)
      .where(
        and(
          eq(userQuestionNotebook.userId, user.id),
          eq(userQuestionNotebook.isFavorite, true)
        )
      );

    const totalBankRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(questions)
      .where(eq(questions.status, 'approved'));

    const chapter = getChapterForPhase(user.currentPhase);
    const active = activeSessions[0] || null;

    res.json({
      user,
      chapter,
      xpToNextLevel: xpRequiredForLevel(user.level),
      worldRank,
      unlockedAchievementsCount: achCountRows[0]?.count ?? 0,
      pendingErrorsCount: pendingErrorsRows[0]?.count ?? 0,
      favoritesCount: favoritesRows[0]?.count ?? 0,
      totalQuestionBankCount: totalBankRows[0]?.count ?? 0,
      specialtyCategory,
      skills,
      activeSessionSummary: active
        ? {
            id: active.id,
            mode: active.mode,
            phaseNumber: active.phaseNumber,
            currentIndex: active.currentIndex,
            totalQuestions: active.questionIds.length,
            sessionScore: active.sessionScore,
            updatedAt: active.updatedAt,
          }
        : null,
    });
  } catch (error) {
    console.error('Error in GET /api/me:', error);
    res.status(500).json({ error: 'Erro ao carregar dados do jogador.' });
  }
});

// Onboarding completion (Username + Character Class + Knowledge Area)
const onboardingSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Nome de usuário precisa ter ao menos 3 caracteres.')
    .max(24, 'Máximo de 24 caracteres.')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Use apenas letras, números, ponto, traço ou underline.'),
  displayName: z.string().trim().min(2).max(40).optional(),
  country: z.string().trim().min(2).max(40).default('Brasil'),
  state: z.string().trim().min(2).max(20).default('SP'),
  isPublicProfile: z.boolean().default(true),
  characterClass: z.enum(CHARACTER_CLASS_IDS),
  educationLevel: z.enum(['medio', 'superior']).default('superior'),
  specialtyCategoryId: z.number().int().positive(),
});

apiRouter.post('/onboarding', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = onboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos.' });
    }
    const data = parsed.data;
    const user = req.dbUser!;

    // Verify username uniqueness
    const existingUsername = await db
      .select({ id: users.id })
      .from(users)
      .where(ilike(users.username, data.username))
      .limit(1);
    if (existingUsername.length > 0 && existingUsername[0].id !== user.id) {
      return res.status(409).json({ error: 'Este nome de usuário já está em uso. Escolha outro.' });
    }

    // Verify category exists
    const catRows = await db
      .select()
      .from(categories)
      .where(eq(categories.id, data.specialtyCategoryId))
      .limit(1);
    if (catRows.length === 0) {
      return res.status(400).json({ error: 'Área de conhecimento inválida.' });
    }

    const archetype =
      CHARACTER_ARCHETYPES.find((a) => a.id === data.characterClass) || CHARACTER_ARCHETYPES[0];

    const updated = await db
      .update(users)
      .set({
        username: data.username,
        displayName: data.displayName || data.username,
        country: data.country,
        state: data.state,
        isPublicProfile: data.isPublicProfile,
        characterClass: archetype.id,
        educationLevel: data.educationLevel,
        specialtyCategoryId: data.specialtyCategoryId,
        specialtyChangedAt: new Date(),
        onboardingCompleted: true,
        attrIntelligence: archetype.baseAttributes.intelligence,
        attrWisdom: archetype.baseAttributes.wisdom,
        attrAgility: archetype.baseAttributes.agility,
        attrConcentration: archetype.baseAttributes.concentration,
        attrKnowledge: archetype.baseAttributes.knowledge,
        lastActiveAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    // Unlock and equip the archetype's starting skill with 3 charges
    for (const sk of SKILLS_CATALOG) {
      const isStarter = sk.code === archetype.startingSkill;
      await db
        .insert(userSkills)
        .values({
          userId: user.id,
          skillCode: sk.code,
          unlocked: isStarter,
          equipped: isStarter,
          charges: isStarter ? 3 : 0,
          skillLevel: 1,
        })
        .onConflictDoUpdate({
          target: [userSkills.userId, userSkills.skillCode],
          set: {
            unlocked: isStarter,
            equipped: isStarter,
            charges: isStarter ? 3 : 0,
          },
        });
    }

    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Error in POST /api/onboarding:', error);
    res.status(500).json({ error: 'Falha ao concluir criação do personagem.' });
  }
});

// Update player profile, privacy, avatar customization & specialty change
const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
  country: z.string().trim().min(2).max(40).optional(),
  state: z.string().trim().min(2).max(20).optional(),
  isPublicProfile: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  characterClass: z.enum(CHARACTER_CLASS_IDS).optional(),
  educationLevel: z.enum(['medio', 'superior']).optional(),
  specialtyCategoryId: z.number().int().positive().optional(),
  avatarConfig: z
    .object({
      outfit: z.string(),
      accessory: z.string(),
      accentColor: z.string(),
      frameStyle: z.string(),
    })
    .optional(),
});

apiRouter.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Dados de perfil inválidos.' });
    }
    const data = parsed.data;
    const user = req.dbUser!;

    if (data.username && data.username.toLowerCase() !== (user.username || '').toLowerCase()) {
      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(ilike(users.username, data.username))
        .limit(1);
      if (existing.length > 0 && existing[0].id !== user.id) {
        return res.status(409).json({ error: 'Este nome de usuário já pertence a outro jogador.' });
      }
    }

    // Validate avatar customization unlock levels
    if (data.avatarConfig) {
      const outfitOpt = AVATAR_CUSTOMIZATION_OPTIONS.outfits.find((o) => o.id === data.avatarConfig!.outfit);
      const accOpt = AVATAR_CUSTOMIZATION_OPTIONS.accessories.find((a) => a.id === data.avatarConfig!.accessory);
      const colOpt = AVATAR_CUSTOMIZATION_OPTIONS.accentColors.find((c) => c.id === data.avatarConfig!.accentColor);
      const frameOpt = AVATAR_CUSTOMIZATION_OPTIONS.frameStyles.find((f) => f.id === data.avatarConfig!.frameStyle);
      if (
        (outfitOpt && outfitOpt.unlockLevel > user.level) ||
        (accOpt && accOpt.unlockLevel > user.level) ||
        (colOpt && colOpt.unlockLevel > user.level) ||
        (frameOpt && frameOpt.unlockLevel > user.level)
      ) {
        return res.status(403).json({ error: 'Um dos itens selecionados ainda não foi desbloqueado pelo seu nível.' });
      }
    }

    const updateSet: Partial<typeof users.$inferInsert> = { lastActiveAt: new Date() };
    if (data.displayName !== undefined) updateSet.displayName = data.displayName;
    if (data.username !== undefined) updateSet.username = data.username;
    if (data.country !== undefined) updateSet.country = data.country;
    if (data.state !== undefined) updateSet.state = data.state;
    if (data.isPublicProfile !== undefined) updateSet.isPublicProfile = data.isPublicProfile;
    if (data.soundEnabled !== undefined) updateSet.soundEnabled = data.soundEnabled;
    if (data.characterClass !== undefined) updateSet.characterClass = data.characterClass;
    if (data.educationLevel !== undefined) updateSet.educationLevel = data.educationLevel;
    if (data.avatarConfig !== undefined) updateSet.avatarConfig = data.avatarConfig;
    if (data.specialtyCategoryId !== undefined && data.specialtyCategoryId !== user.specialtyCategoryId) {
      updateSet.specialtyCategoryId = data.specialtyCategoryId;
      updateSet.specialtyChangedAt = new Date();
    }

    const updated = await db
      .update(users)
      .set(updateSet)
      .where(eq(users.id, user.id))
      .returning();

    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Error in PATCH /api/profile:', error);
    res.status(500).json({ error: 'Erro ao atualizar perfil.' });
  }
});

// RPG Attribute point allocation
const allocateAttrSchema = z.object({
  attribute: z.enum(['intelligence', 'wisdom', 'agility', 'concentration', 'knowledge']),
});

apiRouter.post('/attributes/allocate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = allocateAttrSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Atributo inválido.' });
    }
    const user = req.dbUser!;
    if (user.attributePoints <= 0) {
      return res.status(400).json({ error: 'Você não possui pontos de atributo disponíveis.' });
    }

    const fieldMap = {
      intelligence: { attrIntelligence: user.attrIntelligence + 1 },
      wisdom: { attrWisdom: user.attrWisdom + 1 },
      agility: { attrAgility: user.attrAgility + 1 },
      concentration: { attrConcentration: user.attrConcentration + 1 },
      knowledge: { attrKnowledge: user.attrKnowledge + 1 },
    };

    const updated = await db
      .update(users)
      .set({
        attributePoints: user.attributePoints - 1,
        ...fieldMap[parsed.data.attribute],
      })
      .where(eq(users.id, user.id))
      .returning();

    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Error allocating attribute:', error);
    res.status(500).json({ error: 'Erro ao evoluir atributo.' });
  }
});

// RPG Skills Inventory (unlock, recharge, equip)
apiRouter.get('/skills', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(userSkills)
      .where(eq(userSkills.userId, req.dbUser!.id));
    const map = new Map(rows.map((r) => [r.skillCode, r]));

    const combined = SKILLS_CATALOG.map((def) => {
      const owned = map.get(def.code);
      return {
        ...def,
        unlocked: owned?.unlocked ?? false,
        equipped: owned?.equipped ?? false,
        charges: owned?.charges ?? 0,
        skillLevel: owned?.skillLevel ?? 1,
      };
    });
    res.json(combined);
  } catch (error) {
    console.error('Error loading skills:', error);
    res.status(500).json({ error: 'Erro ao carregar habilidades.' });
  }
});

apiRouter.post('/skills/unlock', requireAuth, async (req: AuthRequest, res) => {
  try {
    const skillCode = String(req.body?.skillCode || '');
    const def = SKILLS_CATALOG.find((s) => s.code === skillCode);
    if (!def) return res.status(404).json({ error: 'Habilidade não encontrada.' });

    const user = req.dbUser!;
    const attrMap = {
      intelligence: user.attrIntelligence,
      wisdom: user.attrWisdom,
      agility: user.attrAgility,
      concentration: user.attrConcentration,
      knowledge: user.attrKnowledge,
    };

    if (attrMap[def.requiredAttribute] < def.requiredLevel) {
      return res.status(400).json({
        error: `Requer ${def.requiredAttributeLabel} nível ${def.requiredLevel} para desbloquear.`,
      });
    }
    if (user.coins < def.unlockCostCoins) {
      return res.status(400).json({ error: 'Moedas insuficientes para desbloquear esta habilidade.' });
    }

    const existing = await db
      .select()
      .from(userSkills)
      .where(and(eq(userSkills.userId, user.id), eq(userSkills.skillCode, def.code)))
      .limit(1);

    if (existing[0]?.unlocked) {
      return res.status(400).json({ error: 'Esta habilidade já está desbloqueada.' });
    }

    await db
      .update(users)
      .set({ coins: user.coins - def.unlockCostCoins })
      .where(eq(users.id, user.id));

    await db
      .insert(userSkills)
      .values({
        userId: user.id,
        skillCode: def.code,
        unlocked: true,
        equipped: true,
        charges: 2,
        skillLevel: 1,
      })
      .onConflictDoUpdate({
        target: [userSkills.userId, userSkills.skillCode],
        set: { unlocked: true, equipped: true, charges: 2 },
      });

    res.json({ ok: true, coins: user.coins - def.unlockCostCoins });
  } catch (error) {
    console.error('Error unlocking skill:', error);
    res.status(500).json({ error: 'Erro ao desbloquear habilidade.' });
  }
});

apiRouter.post('/skills/recharge', requireAuth, async (req: AuthRequest, res) => {
  try {
    const skillCode = String(req.body?.skillCode || '');
    const def = SKILLS_CATALOG.find((s) => s.code === skillCode);
    if (!def) return res.status(404).json({ error: 'Habilidade não encontrada.' });

    const user = req.dbUser!;
    const existingRows = await db
      .select()
      .from(userSkills)
      .where(and(eq(userSkills.userId, user.id), eq(userSkills.skillCode, def.code)))
      .limit(1);
    const owned = existingRows[0];

    if (!owned || !owned.unlocked) {
      return res.status(400).json({ error: 'Desbloqueie a habilidade antes de recarregar.' });
    }
    if (owned.charges >= def.maxCharges) {
      return res.status(400).json({ error: 'Cargas já estão no limite máximo.' });
    }
    if (user.coins < def.rechargeCostCoins) {
      return res.status(400).json({ error: 'Moedas insuficientes para recarregar.' });
    }

    await db
      .update(users)
      .set({ coins: user.coins - def.rechargeCostCoins })
      .where(eq(users.id, user.id));

    const updated = await db
      .update(userSkills)
      .set({ charges: owned.charges + 1 })
      .where(eq(userSkills.id, owned.id))
      .returning();

    res.json({ ok: true, charges: updated[0].charges, coins: user.coins - def.rechargeCostCoins });
  } catch (error) {
    console.error('Error recharging skill:', error);
    res.status(500).json({ error: 'Erro ao recarregar habilidade.' });
  }
});

apiRouter.post('/skills/equip', requireAuth, async (req: AuthRequest, res) => {
  try {
    const skillCode = String(req.body?.skillCode || '');
    const equipped = Boolean(req.body?.equipped);
    const user = req.dbUser!;

    const allOwned = await db
      .select()
      .from(userSkills)
      .where(eq(userSkills.userId, user.id));
    const target = allOwned.find((s) => s.skillCode === skillCode);
    if (!target || !target.unlocked) {
      return res.status(400).json({ error: 'Habilidade não desbloqueada.' });
    }

    const equippedCount = allOwned.filter((s) => s.equipped && s.skillCode !== skillCode).length;
    if (equipped && equippedCount >= 4) {
      return res.status(400).json({ error: 'Você pode equipar no máximo 4 habilidades por partida.' });
    }

    await db
      .update(userSkills)
      .set({ equipped })
      .where(eq(userSkills.id, target.id));

    res.json({ ok: true, equipped });
  } catch (error) {
    console.error('Error equipping skill:', error);
    res.status(500).json({ error: 'Erro ao alterar equipamento.' });
  }
});

// Active session auto-save recovery ("CONTINUE SUA JORNADA")
apiRouter.get('/sessions/active', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const activeRows = await db
      .select()
      .from(matchSessions)
      .where(and(eq(matchSessions.userId, user.id), eq(matchSessions.status, 'active')))
      .orderBy(desc(matchSessions.updatedAt))
      .limit(1);

    const session = activeRows[0];
    if (!session) {
      return res.json({ session: null, question: null });
    }

    // Refresh timer start when player returns after disconnect only if options were already revealed
    const elapsedSinceStart = Date.now() - new Date(session.currentQuestionStartedAt).getTime();
    let freshSession = session;
    if (session.currentQuestionRevealed && elapsedSinceStart > 25000) {
      const updated = await db
        .update(matchSessions)
        .set({ currentQuestionStartedAt: new Date(), updatedAt: new Date() })
        .where(eq(matchSessions.id, session.id))
        .returning();
      freshSession = updated[0];
    }

    const questionPayload = await buildCurrentQuestionPayload(freshSession, user);
    res.json({
      session: {
        id: freshSession.id,
        mode: freshSession.mode,
        phaseNumber: freshSession.phaseNumber,
        tournamentId: freshSession.tournamentId,
        sessionScore: freshSession.sessionScore,
        sessionXp: freshSession.sessionXp,
        sessionCoins: freshSession.sessionCoins,
        correctCount: freshSession.correctCount,
        answeredCount: freshSession.answeredCount,
        totalQuestions: freshSession.questionIds.length,
        streakInSession: freshSession.streakInSession,
      },
      question: questionPayload,
    });
  } catch (error) {
    console.error('Error fetching active session:', error);
    res.status(500).json({ error: 'Erro ao recuperar sessão salva.' });
  }
});

// Start a new match session (or resume existing active campaign phase)
const startSessionSchema = z.object({
  mode: z.enum([
    'campaign',
    'specialist_extra',
    'challenge',
    'specialist_mode',
    'survival',
    'daily',
    'competitive',
    'tournament',
    'error_review',
    'favorites_review',
    'custom_board',
  ]),
  phaseNumber: z.number().int().min(1).max(2000).optional(),
  tournamentId: z.number().int().positive().optional(),
  examBoard: z.string().trim().max(40).optional(),
  categoryId: z.number().int().positive().optional(),
  questionCount: z.number().int().min(3).max(25).optional(),
  forceNew: z.boolean().optional(),
});

apiRouter.post('/sessions/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = startSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Modo de jogo inválido.' });
    }
    const { mode, phaseNumber, tournamentId, examBoard, categoryId, questionCount, forceNew } =
      parsed.data;
    const user = req.dbUser!;

    // Security rule: prevent skipping unlocked campaign phases
    if (mode === 'campaign' && phaseNumber && phaseNumber > user.currentPhase) {
      return res.status(403).json({
        error: `Fase ${phaseNumber} ainda bloqueada. Conclua a Fase ${user.currentPhase} primeiro.`,
      });
    }

    if (mode === 'specialist_extra' && !user.extraChallengePending) {
      return res.status(400).json({
        error: 'Responda 10 perguntas na campanha para liberar o próximo Desafio do Especialista.',
      });
    }

    // Check if there is an active session to resume
    const activeRows = await db
      .select()
      .from(matchSessions)
      .where(and(eq(matchSessions.userId, user.id), eq(matchSessions.status, 'active')))
      .orderBy(desc(matchSessions.updatedAt))
      .limit(1);

    if (activeRows[0] && !forceNew && activeRows[0].mode === mode) {
      const resumedSession = activeRows[0].currentQuestionRevealed
        ? (
            await db
              .update(matchSessions)
              .set({ currentQuestionStartedAt: new Date(), updatedAt: new Date() })
              .where(eq(matchSessions.id, activeRows[0].id))
              .returning()
          )[0]
        : activeRows[0];
      const qPayload = await buildCurrentQuestionPayload(resumedSession, user);
      return res.json({
        resumed: true,
        session: {
          id: resumedSession.id,
          mode: resumedSession.mode,
          phaseNumber: resumedSession.phaseNumber,
          tournamentId: resumedSession.tournamentId,
          sessionScore: resumedSession.sessionScore,
          sessionXp: resumedSession.sessionXp,
          sessionCoins: resumedSession.sessionCoins,
          correctCount: resumedSession.correctCount,
          answeredCount: resumedSession.answeredCount,
          totalQuestions: resumedSession.questionIds.length,
          streakInSession: resumedSession.streakInSession,
        },
        question: qPayload,
      });
    }

    // Mark previous active session abandoned if starting a different mode or forcing new
    if (activeRows[0]) {
      await db
        .update(matchSessions)
        .set({ status: 'abandoned', updatedAt: new Date() })
        .where(eq(matchSessions.id, activeRows[0].id));
    }

    const targetPhase = mode === 'campaign' ? phaseNumber || user.currentPhase : null;
    const { questionIds, effectivePhase } = await selectQuestionsForSession({
      userId: user.id,
      mode: mode as GameMode,
      phaseNumber: targetPhase,
      specialtyCategoryId: user.specialtyCategoryId,
      educationLevel: (user.educationLevel as EducationLevel) || 'superior',
      tournamentId,
      examBoard: examBoard || null,
      categoryId: categoryId || null,
      questionCount: questionCount || null,
    });

    const sessionId = crypto.randomUUID();
    const initialLifelines = {
      ...DEFAULT_SHOW_MILHAO_LIFELINES,
      boardFilter: examBoard && examBoard !== 'ALL' ? examBoard : null,
      categoryFilter: categoryId || null,
    };

    const inserted = await db
      .insert(matchSessions)
      .values({
        id: sessionId,
        userId: user.id,
        mode,
        phaseNumber: effectivePhase,
        tournamentId: tournamentId || null,
        status: 'active',
        questionIds,
        currentIndex: 0,
        currentQuestionRevealed: false,
        currentQuestionStartedAt: new Date(),
        lifelinesState: initialLifelines,
      })
      .returning();

    const session = inserted[0];
    const questionPayload = await buildCurrentQuestionPayload(session, user);

    res.json({
      resumed: false,
      session: {
        id: session.id,
        mode: session.mode,
        phaseNumber: session.phaseNumber,
        tournamentId: session.tournamentId,
        sessionScore: session.sessionScore,
        sessionXp: session.sessionXp,
        sessionCoins: session.sessionCoins,
        correctCount: session.correctCount,
        answeredCount: session.answeredCount,
        totalQuestions: session.questionIds.length,
        streakInSession: session.streakInSession,
      },
      question: questionPayload,
    });
  } catch (error: any) {
    console.error('Error starting session:', error);
    res.status(400).json({ error: error.message || 'Erro ao iniciar partida.' });
  }
});

// Submit answer (server-validated & idempotent)
const answerSchema = z.object({
  selectedOption: z.enum(['A', 'B', 'C', 'D', 'TIMEOUT']),
});

apiRouter.post('/sessions/:id/answer', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = answerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Alternativa inválida.' });
    }
    const result = await processAnswerSubmission({
      sessionId: req.params.id,
      user: req.dbUser!,
      selectedOption: parsed.data.selectedOption,
    });
    res.json(result);
  } catch (error: any) {
    console.error('Error submitting answer:', error);
    res.status(400).json({ error: error.message || 'Falha ao processar resposta.' });
  }
});

// Reveal alternatives and start server-authoritative countdown timer
apiRouter.post('/sessions/:id/reveal', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const rows = await db
      .select()
      .from(matchSessions)
      .where(and(eq(matchSessions.id, req.params.id), eq(matchSessions.userId, user.id)))
      .limit(1);

    const session = rows[0];
    if (!session || session.status !== 'active') {
      return res.status(404).json({ error: 'Sessão ativa não encontrada.' });
    }

    let targetSession = session;
    if (!session.currentQuestionRevealed) {
      const updated = await db
        .update(matchSessions)
        .set({
          currentQuestionRevealed: true,
          currentQuestionStartedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(matchSessions.id, session.id))
        .returning();
      targetSession = updated[0];
    }

    const questionPayload = await buildCurrentQuestionPayload(targetSession, user);
    res.json({ question: questionPayload });
  } catch (error) {
    console.error('Error revealing question options:', error);
    res.status(500).json({ error: 'Erro ao revelar alternativas.' });
  }
});

// Fetch next question of active session (alternatives hidden until player clicks Responder)
apiRouter.get('/sessions/:id/next', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const rows = await db
      .select()
      .from(matchSessions)
      .where(and(eq(matchSessions.id, req.params.id), eq(matchSessions.userId, user.id)))
      .limit(1);

    const session = rows[0];
    if (!session) return res.status(404).json({ error: 'Sessão não encontrada.' });

    if (session.status !== 'active') {
      return res.json({ sessionCompleted: true, question: null });
    }

    const updated = await db
      .update(matchSessions)
      .set({
        currentQuestionRevealed: false,
        currentQuestionStartedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(matchSessions.id, session.id))
      .returning();

    const questionPayload = await buildCurrentQuestionPayload(updated[0], user);
    res.json({ sessionCompleted: false, question: questionPayload });
  } catch (error) {
    console.error('Error loading next question:', error);
    res.status(500).json({ error: 'Erro ao avançar para a próxima pergunta.' });
  }
});

// Activate RPG Skill during match
apiRouter.post('/sessions/:id/skill', requireAuth, async (req: AuthRequest, res) => {
  try {
    const skillCode = String(req.body?.skillCode || '');
    const result = await activateSkillInSession({
      sessionId: req.params.id,
      userId: req.dbUser!.id,
      skillCode,
    });
    res.json(result);
  } catch (error: any) {
    console.error('Error activating skill:', error);
    res.status(400).json({ error: error.message || 'Erro ao ativar habilidade.' });
  }
});

// Activate Specialist Clinical Hint using Attribute Points during match
apiRouter.post('/sessions/:id/specialist-hint', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await activateSpecialistHintInSession({
      sessionId: req.params.id,
      userId: req.dbUser!.id,
    });
    res.json(result);
  } catch (error: any) {
    console.error('Error activating specialist hint:', error);
    res.status(400).json({ error: error.message || 'Não foi possível ativar Dica de Especialista.' });
  }
});

// Show do Milhão Lifelines: Cartas (1-3 eliminations), Placas/Preceptores (consensus), Pular (3 skips)
const lifelineSchema = z.object({
  type: z.enum(['cards', 'guests', 'skip']),
});

apiRouter.post('/sessions/:id/lifeline', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = lifelineSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Tipo de ajuda inválido.' });
    }
    const result = await activateShowMilhaoLifeline({
      sessionId: req.params.id,
      user: req.dbUser!,
      type: parsed.data.type,
    });
    res.json(result);
  } catch (error: any) {
    console.error('Error activating lifeline:', error);
    res.status(400).json({ error: error.message || 'Não foi possível acionar a ajuda.' });
  }
});

// Caderno de Erros & Favoritas (Revisão Inteligente)
apiRouter.get('/notebook', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const rows = await db
      .select({
        notebook: userQuestionNotebook,
        question: questions,
        category: categories,
      })
      .from(userQuestionNotebook)
      .innerJoin(questions, eq(userQuestionNotebook.questionId, questions.id))
      .innerJoin(categories, eq(questions.categoryId, categories.id))
      .where(eq(userQuestionNotebook.userId, user.id))
      .orderBy(desc(userQuestionNotebook.updatedAt))
      .limit(150);

    const items = rows.map(({ notebook, question, category }) => ({
      id: notebook.id,
      questionId: question.id,
      statement: question.statement,
      optionA: question.optionA,
      optionB: question.optionB,
      optionC: question.optionC,
      optionD: question.optionD,
      correctOption: question.correctOption,
      explanation: question.explanation,
      referenceSource: question.referenceSource,
      examBoard: question.examBoard,
      subcategory: question.subcategory,
      difficulty: question.difficulty,
      educationLevel: question.educationLevel,
      categoryId: category.id,
      categoryName: category.name,
      categoryAccent: category.accent,
      wrongCount: notebook.wrongCount,
      correctReviewCount: notebook.correctReviewCount,
      needsReview: notebook.needsReview,
      isFavorite: notebook.isFavorite,
      lastAnsweredAt: notebook.lastAnsweredAt,
    }));

    const pendingCount = items.filter((i) => i.needsReview).length;
    const favoritesCount = items.filter((i) => i.isFavorite).length;
    const masteredCount = items.filter((i) => !i.needsReview && i.wrongCount > 0).length;

    res.json({
      pendingCount,
      favoritesCount,
      masteredCount,
      items,
    });
  } catch (error) {
    console.error('Error fetching notebook:', error);
    res.status(500).json({ error: 'Erro ao carregar Caderno de Erros e Favoritas.' });
  }
});

const toggleFavoriteSchema = z.object({
  questionId: z.number().int().positive(),
});

apiRouter.post('/notebook/favorite', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = toggleFavoriteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Questão inválida.' });
    }
    const user = req.dbUser!;
    const qId = parsed.data.questionId;

    const existing = await db
      .select()
      .from(userQuestionNotebook)
      .where(
        and(eq(userQuestionNotebook.userId, user.id), eq(userQuestionNotebook.questionId, qId))
      )
      .limit(1);

    let nextFav = true;
    if (existing.length === 0) {
      await db.insert(userQuestionNotebook).values({
        userId: user.id,
        questionId: qId,
        wrongCount: 0,
        correctReviewCount: 0,
        needsReview: false,
        isFavorite: true,
        lastAnsweredAt: new Date(),
        updatedAt: new Date(),
      });
    } else {
      nextFav = !existing[0].isFavorite;
      await db
        .update(userQuestionNotebook)
        .set({ isFavorite: nextFav, updatedAt: new Date() })
        .where(eq(userQuestionNotebook.id, existing[0].id));
    }

    res.json({ ok: true, questionId: qId, isFavorite: nextFav });
  } catch (error) {
    console.error('Error toggling favorite:', error);
    res.status(500).json({ error: 'Erro ao atualizar favorita.' });
  }
});

// Mapa de Desempenho por Disciplina + Estatísticas do Banco por Banca
apiRouter.get('/analytics/disciplines', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const [allCategories, allQuestions, userAnswers, pendingErrors] = await Promise.all([
      db.select().from(categories).orderBy(categories.id),
      db
        .select({
          id: questions.id,
          categoryId: questions.categoryId,
          examBoard: questions.examBoard,
          educationLevel: questions.educationLevel,
        })
        .from(questions)
        .where(eq(questions.status, 'approved')),
      db
        .select({
          categoryId: questions.categoryId,
          isCorrect: matchAnswers.isCorrect,
        })
        .from(matchAnswers)
        .innerJoin(questions, eq(matchAnswers.questionId, questions.id))
        .where(eq(matchAnswers.userId, user.id)),
      db
        .select({
          categoryId: questions.categoryId,
        })
        .from(userQuestionNotebook)
        .innerJoin(questions, eq(userQuestionNotebook.questionId, questions.id))
        .where(
          and(
            eq(userQuestionNotebook.userId, user.id),
            eq(userQuestionNotebook.needsReview, true)
          )
        ),
    ]);

    const answeredByCat = new Map<number, { answered: number; correct: number }>();
    for (const a of userAnswers) {
      const curr = answeredByCat.get(a.categoryId) || { answered: 0, correct: 0 };
      curr.answered += 1;
      if (a.isCorrect) curr.correct += 1;
      answeredByCat.set(a.categoryId, curr);
    }

    const pendingByCat = new Map<number, number>();
    for (const p of pendingErrors) {
      pendingByCat.set(p.categoryId, (pendingByCat.get(p.categoryId) || 0) + 1);
    }

    const bankByCat = new Map<number, number>();
    for (const q of allQuestions) {
      bankByCat.set(q.categoryId, (bankByCat.get(q.categoryId) || 0) + 1);
    }

    const disciplines = allCategories.map((cat) => {
      const stat = answeredByCat.get(cat.id) || { answered: 0, correct: 0 };
      const accuracy =
        stat.answered > 0 ? Math.round((stat.correct / stat.answered) * 100) : null;
      const status =
        accuracy === null
          ? 'nao_iniciada'
          : accuracy >= 80
            ? 'forte'
            : accuracy >= 60
              ? 'evolucao'
              : 'prioridade';

      return {
        categoryId: cat.id,
        slug: cat.slug,
        name: cat.name,
        accent: cat.accent,
        answeredCount: stat.answered,
        correctCount: stat.correct,
        wrongCount: stat.answered - stat.correct,
        accuracy,
        status,
        pendingErrorsCount: pendingByCat.get(cat.id) || 0,
        totalQuestionsInBank: bankByCat.get(cat.id) || 0,
      };
    });

    const boardCounts = EXAM_BOARD_FILTERS.map((b) => ({
      id: b.id,
      label: b.label,
      shortLabel: b.shortLabel,
      description: b.description,
      questionCount:
        b.id === 'ALL'
          ? allQuestions.length
          : allQuestions.filter((q) => matchesExamBoardFilter(q.examBoard, b.id)).length,
    }));

    res.json({
      totalQuestionsInBank: allQuestions.length,
      disciplines,
      boardCounts,
    });
  } catch (error) {
    console.error('Error loading discipline analytics:', error);
    res.status(500).json({ error: 'Erro ao carregar mapa de desempenho.' });
  }
});

// Missões Diárias & Ofensiva de Dias Seguidos
apiRouter.get('/missions/daily', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const todayStr = getBrazilDateString();
    const rows = await ensureTodayMissions(user.id, todayStr);
    const byCode = new Map(rows.map((r) => [r.missionCode, r]));

    const missions = DAILY_MISSIONS_CATALOG.map((def) => {
      const rec = byCode.get(def.code);
      const progress = rec?.progress ?? 0;
      const target = rec?.target ?? def.target;
      const claimed = rec?.claimed ?? false;
      return {
        code: def.code,
        title: def.title,
        description: def.description,
        progress: Math.min(target, progress),
        target,
        rewardCoins: def.rewardCoins,
        rewardXp: def.rewardXp,
        completed: progress >= target,
        claimed,
      };
    });

    res.json({
      missionDate: todayStr,
      studyStreakDays: user.studyStreakDays,
      bestStudyStreakDays: user.bestStudyStreakDays,
      studiedToday: user.lastStudyDate === todayStr,
      unclaimedCount: missions.filter((m) => m.completed && !m.claimed).length,
      missions,
    });
  } catch (error) {
    console.error('Error loading daily missions:', error);
    res.status(500).json({ error: 'Erro ao carregar missões diárias.' });
  }
});

const claimMissionSchema = z.object({
  missionCode: z.enum(['answer_10', 'streak_5', 'complete_phase', 'daily_quiz']),
});

apiRouter.post('/missions/daily/claim', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = claimMissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Missão inválida.' });
    }
    const user = req.dbUser!;
    const todayStr = getBrazilDateString();

    const rows = await db
      .select()
      .from(userDailyMissions)
      .where(
        and(
          eq(userDailyMissions.userId, user.id),
          eq(userDailyMissions.missionDate, todayStr),
          eq(userDailyMissions.missionCode, parsed.data.missionCode)
        )
      )
      .limit(1);

    const mission = rows[0];
    if (!mission) {
      return res.status(404).json({ error: 'Missão diária não encontrada.' });
    }
    if (mission.claimed) {
      return res.status(400).json({ error: 'Recompensa já resgatada hoje.' });
    }
    if (mission.progress < mission.target) {
      return res.status(400).json({ error: 'Complete o objetivo da missão antes de resgatar.' });
    }

    // Atomic mark-claimed guard to prevent double claim
    const claimedRows = await db
      .update(userDailyMissions)
      .set({ claimed: true, claimedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(userDailyMissions.id, mission.id), eq(userDailyMissions.claimed, false)))
      .returning();

    if (claimedRows.length === 0) {
      return res.status(400).json({ error: 'Recompensa já resgatada.' });
    }

    const levelCalc = computeLevelAndTitle(
      user.level,
      user.xp + mission.rewardXp,
      user.phasesCompleted,
      user.totalCorrect
    );

    await db
      .update(users)
      .set({
        coins: sql`${users.coins} + ${mission.rewardCoins}`,
        level: levelCalc.level,
        xp: levelCalc.xp,
        title: levelCalc.title,
        attributePoints: sql`${users.attributePoints} + ${levelCalc.levelsGained * 2}`,
        lastActiveAt: new Date(),
      })
      .where(eq(users.id, user.id));

    res.json({
      ok: true,
      missionCode: mission.missionCode,
      rewardCoins: mission.rewardCoins,
      rewardXp: mission.rewardXp,
      leveledUp: levelCalc.levelsGained > 0,
      newLevel: levelCalc.level,
    });
  } catch (error) {
    console.error('Error claiming daily mission:', error);
    res.status(500).json({ error: 'Erro ao resgatar recompensa da missão.' });
  }
});

// Abandon active session cleanly
apiRouter.post('/sessions/:id/abandon', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(matchSessions)
      .set({ status: 'abandoned', updatedAt: new Date() })
      .where(and(eq(matchSessions.id, req.params.id), eq(matchSessions.userId, req.dbUser!.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Error abandoning session:', error);
    res.status(500).json({ error: 'Erro ao encerrar partida.' });
  }
});

// Match history
apiRouter.get('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(matchSessions)
      .where(eq(matchSessions.userId, req.dbUser!.id))
      .orderBy(desc(matchSessions.startedAt))
      .limit(40);
    res.json(rows);
  } catch (error) {
    console.error('Error loading match history:', error);
    res.status(500).json({ error: 'Erro ao carregar histórico de partidas.' });
  }
});

// Achievements gallery with real progress
apiRouter.get('/achievements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const [allAch, unlockedRows, catAnswersRows, duelCountRows, teamBattleCountRows, offlineCountRows] =
      await Promise.all([
        db.select().from(achievements).orderBy(achievements.id),
        db.select().from(userAchievements).where(eq(userAchievements.userId, user.id)),
        db
          .select({
            slug: categories.slug,
            isCorrect: matchAnswers.isCorrect,
          })
          .from(matchAnswers)
          .innerJoin(questions, eq(matchAnswers.questionId, questions.id))
          .innerJoin(categories, eq(questions.categoryId, categories.id))
          .where(eq(matchAnswers.userId, user.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(friendDuelAttempts)
          .where(eq(friendDuelAttempts.userId, user.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(teamBattleAttempts)
          .where(eq(teamBattleAttempts.userId, user.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(offlineSyncedAnswers)
          .where(eq(offlineSyncedAnswers.userId, user.id)),
      ]);

    const unlockedMap = new Map(unlockedRows.map((u) => [u.achievementId, u.unlockedAt]));
    const correctBySlug = new Map<string, number>();
    for (const r of catAnswersRows) {
      if (r.isCorrect) {
        correctBySlug.set(r.slug, (correctBySlug.get(r.slug) || 0) + 1);
      }
    }

    const enriched = allAch.map((a) => {
      let currentProgress = 0;
      if (a.code === 'first_correct') currentProgress = Math.min(1, user.totalCorrect);
      else if (a.code.startsWith('answered_')) currentProgress = user.totalAnswered;
      else if (a.code === 'first_phase' || a.code.startsWith('phases_'))
        currentProgress = user.phasesCompleted;
      else if (a.code === 'streak_10') currentProgress = user.bestStreak;
      else if (a.code === 'specialist_master') currentProgress = user.extraChallengesCompleted;
      else if (a.code === 'streak_days_7')
        currentProgress = Math.max(user.studyStreakDays, user.bestStudyStreakDays);
      else if (a.code === 'sus_specialist')
        currentProgress = correctBySlug.get('sus-politicas-saude') || 0;
      else if (a.code === 'urgency_100')
        currentProgress = correctBySlug.get('urgencia-emergencia') || 0;
      else if (a.code === 'pharma_master')
        currentProgress = correctBySlug.get('farmacologia-calculos') || 0;
      else if (a.code === 'duel_challenger') currentProgress = duelCountRows[0]?.count ?? 0;
      else if (a.code === 'team_player') currentProgress = teamBattleCountRows[0]?.count ?? 0;
      else if (a.code === 'offline_scholar') currentProgress = offlineCountRows[0]?.count ?? 0;
      else currentProgress = unlockedMap.has(a.id) ? a.targetValue : 0;

      return {
        ...a,
        unlocked: unlockedMap.has(a.id),
        unlockedAt: unlockedMap.get(a.id) || null,
        currentProgress: Math.min(a.targetValue, currentProgress),
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Error loading achievements:', error);
    res.status(500).json({ error: 'Erro ao carregar conquistas.' });
  }
});

// Real Global Online Ranking (7 scopes, search, pagination, TOP 3)
apiRouter.get('/rankings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const scope = String(req.query.scope || 'world');
    const search = String(req.query.search || '').trim();
    const categoryIdParam = req.query.categoryId ? Number(req.query.categoryId) : null;
    const educationLevelParam = String(req.query.educationLevel || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(5, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;
    const currentUser = req.dbUser!;

    const conditions = [eq(users.isSuspended, false), eq(users.onboardingCompleted, true)];

    if (educationLevelParam === 'medio' || educationLevelParam === 'superior') {
      conditions.push(eq(users.educationLevel, educationLevelParam));
    }

    if (scope === 'national') {
      conditions.push(eq(users.country, currentUser.country));
    } else if (scope === 'state') {
      conditions.push(eq(users.country, currentUser.country));
      conditions.push(eq(users.state, currentUser.state));
    } else if (scope === 'category') {
      const catId = categoryIdParam || currentUser.specialtyCategoryId;
      if (catId) conditions.push(eq(users.specialtyCategoryId, catId));
    }

    if (search) {
      conditions.push(
        or(ilike(users.username, `%${search}%`), ilike(users.displayName, `%${search}%`))!
      );
    }

    const scoreColumn =
      scope === 'weekly'
        ? users.weeklyScore
        : scope === 'monthly'
          ? users.monthlyScore
          : scope === 'historical'
            ? users.totalScore
            : users.competitiveScore;

    const totalCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(...conditions));
    const totalPlayers = totalCountRows[0]?.count ?? 0;

    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        characterClass: users.characterClass,
        educationLevel: users.educationLevel,
        avatarConfig: users.avatarConfig,
        avatarUrl: users.avatarUrl,
        level: users.level,
        title: users.title,
        phasesCompleted: users.phasesCompleted,
        totalAnswered: users.totalAnswered,
        totalCorrect: users.totalCorrect,
        bestStreak: users.bestStreak,
        country: users.country,
        state: users.state,
        isPublicProfile: users.isPublicProfile,
        score: scoreColumn,
      })
      .from(users)
      .where(and(...conditions))
      .orderBy(desc(scoreColumn), desc(users.phasesCompleted), desc(users.level))
      .limit(limit)
      .offset(offset);

    const top3 =
      page === 1 && !search
        ? rows.slice(0, 3)
        : await db
            .select({
              id: users.id,
              username: users.username,
              displayName: users.displayName,
              characterClass: users.characterClass,
              educationLevel: users.educationLevel,
              avatarConfig: users.avatarConfig,
              avatarUrl: users.avatarUrl,
              level: users.level,
              title: users.title,
              phasesCompleted: users.phasesCompleted,
              totalAnswered: users.totalAnswered,
              totalCorrect: users.totalCorrect,
              bestStreak: users.bestStreak,
              country: users.country,
              state: users.state,
              isPublicProfile: users.isPublicProfile,
              score: scoreColumn,
            })
            .from(users)
            .where(and(...conditions))
            .orderBy(desc(scoreColumn), desc(users.phasesCompleted))
            .limit(3);

    const mappedRows = rows.map((r, idx) => ({
      ...r,
      position: offset + idx + 1,
      accuracy: r.totalAnswered > 0 ? Math.round((r.totalCorrect / r.totalAnswered) * 100) : 0,
      isCurrentUser: r.id === currentUser.id,
    }));

    const mappedTop3 = top3.map((r, idx) => ({
      ...r,
      position: idx + 1,
      accuracy: r.totalAnswered > 0 ? Math.round((r.totalCorrect / r.totalAnswered) * 100) : 0,
      isCurrentUser: r.id === currentUser.id,
    }));

    res.json({
      scope,
      page,
      limit,
      totalPlayers,
      totalPages: Math.max(1, Math.ceil(totalPlayers / limit)),
      top3: mappedTop3,
      entries: mappedRows,
    });
  } catch (error) {
    console.error('Error loading rankings:', error);
    res.status(500).json({ error: 'Erro ao carregar ranking global.' });
  }
});

// Public player profile inspection
apiRouter.get('/players/:username', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(ilike(users.username, req.params.username))
      .limit(1);

    const player = rows[0];
    if (!player) return res.status(404).json({ error: 'Jogador não encontrado.' });

    if (!player.isPublicProfile && player.id !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      return res.json({
        privateProfile: true,
        username: player.username,
        displayName: player.displayName,
        level: player.level,
        title: player.title,
      });
    }

    const achRows = await db
      .select({
        code: achievements.code,
        name: achievements.name,
        icon: achievements.icon,
        unlockedAt: userAchievements.unlockedAt,
      })
      .from(userAchievements)
      .innerJoin(achievements, eq(userAchievements.achievementId, achievements.id))
      .where(eq(userAchievements.userId, player.id));

    let specialtyName = null;
    if (player.specialtyCategoryId) {
      const cat = await db
        .select({ name: categories.name })
        .from(categories)
        .where(eq(categories.id, player.specialtyCategoryId))
        .limit(1);
      specialtyName = cat[0]?.name || null;
    }

    res.json({
      privateProfile: false,
      username: player.username,
      displayName: player.displayName,
      characterClass: player.characterClass,
      educationLevel: player.educationLevel,
      avatarConfig: player.avatarConfig,
      level: player.level,
      title: player.title,
      country: player.country,
      state: player.state,
      specialtyName,
      currentPhase: player.currentPhase,
      phasesCompleted: player.phasesCompleted,
      totalScore: player.totalScore,
      competitiveScore: player.competitiveScore,
      totalAnswered: player.totalAnswered,
      totalCorrect: player.totalCorrect,
      accuracy:
        player.totalAnswered > 0 ? Math.round((player.totalCorrect / player.totalAnswered) * 100) : 0,
      bestStreak: player.bestStreak,
      extraChallengesCompleted: player.extraChallengesCompleted,
      achievements: achRows,
    });
  } catch (error) {
    console.error('Error loading public profile:', error);
    res.status(500).json({ error: 'Erro ao carregar perfil público.' });
  }
});

// Active tournaments & live standings
apiRouter.get('/tournaments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const allTournaments = await db
      .select()
      .from(tournaments)
      .orderBy(desc(tournaments.createdAt));

    const allCats = await db.select().from(categories);
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));

    const result = await Promise.all(
      allTournaments.map(async (t) => {
        const leaders = await db
          .select({
            userId: tournamentEntries.userId,
            bestScore: tournamentEntries.bestScore,
            attempts: tournamentEntries.attempts,
            username: users.username,
            displayName: users.displayName,
            level: users.level,
          })
          .from(tournamentEntries)
          .innerJoin(users, eq(tournamentEntries.userId, users.id))
          .where(eq(tournamentEntries.tournamentId, t.id))
          .orderBy(desc(tournamentEntries.bestScore))
          .limit(5);

        const myEntry = leaders.find((l) => l.userId === req.dbUser!.id) || null;
        return {
          ...t,
          categoryName: t.categoryId ? catMap.get(t.categoryId) || 'Multidisciplinar' : 'Multidisciplinar',
          leaders,
          myBestScore: myEntry?.bestScore ?? null,
        };
      })
    );

    res.json(result);
  } catch (error) {
    console.error('Error loading tournaments:', error);
    res.status(500).json({ error: 'Erro ao carregar torneios.' });
  }
});

// Mount Offline Pack/Sync, 1v1 Friend Duels, Teams & Team Battles routes
apiRouter.use(socialOfflineRouter);

// Mount Mobile Web Push notification routes
apiRouter.use(pushRouter);
