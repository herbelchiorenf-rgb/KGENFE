import { Router } from 'express';
import { desc, eq, ilike, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  auditLogs,
  categories,
  gameSettings,
  matchAnswers,
  matchSessions,
  phaseOverrides,
  questions,
  tournaments,
  users,
} from '../db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { generateQuestionDraftsWithAI } from './aiQuestions.ts';
import {
  getPushStats,
  processScheduledDailyTipReminders,
  sendPushBroadcast,
} from './pushService.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

// Real Analytics Dashboard Data (Section 15)
adminRouter.get('/analytics', async (_req, res) => {
  try {
    const [
      totalUsersRow,
      activeUsersRow,
      totalMatchesRow,
      answerStatsRow,
      questionStatsRow,
      pendingAiRow,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(sql`${users.lastActiveAt} >= NOW() - INTERVAL '7 days'`),
      db.select({ count: sql<number>`count(*)::int` }).from(matchSessions),
      db
        .select({
          total: sql<number>`count(*)::int`,
          correct: sql<number>`COALESCE(SUM(CASE WHEN ${matchAnswers.isCorrect} THEN 1 ELSE 0 END), 0)::int`,
          avgResponseMs: sql<number>`COALESCE(AVG(${matchAnswers.responseTimeMs}), 0)::int`,
        })
        .from(matchAnswers),
      db.select({ count: sql<number>`count(*)::int` }).from(questions).where(eq(questions.status, 'approved')),
      db.select({ count: sql<number>`count(*)::int` }).from(questions).where(eq(questions.status, 'pending_ai')),
    ]);

    const categoryPopularity = await db
      .select({
        name: categories.name,
        players: sql<number>`count(${users.id})::int`,
      })
      .from(categories)
      .leftJoin(users, eq(users.specialtyCategoryId, categories.id))
      .groupBy(categories.id, categories.name)
      .orderBy(desc(sql`count(${users.id})`))
      .limit(8);

    const hardestPhases = await db
      .select({
        phase: matchSessions.phaseNumber,
        attempts: sql<number>`count(*)::int`,
        avgAccuracy: sql<number>`COALESCE(ROUND(AVG(CASE WHEN ${matchSessions.answeredCount} > 0 THEN (${matchSessions.correctCount}::numeric / ${matchSessions.answeredCount}::numeric) * 100 ELSE 0 END)), 0)::int`,
      })
      .from(matchSessions)
      .where(sql`${matchSessions.phaseNumber} IS NOT NULL`)
      .groupBy(matchSessions.phaseNumber)
      .orderBy(sql`AVG(CASE WHEN ${matchSessions.answeredCount} > 0 THEN ${matchSessions.correctCount}::numeric / ${matchSessions.answeredCount}::numeric ELSE 1 END) ASC`)
      .limit(8);

    const questionsByDifficulty = await db
      .select({
        difficulty: questions.difficulty,
        count: sql<number>`count(*)::int`,
        accuracy: sql<number>`COALESCE(ROUND(SUM(${questions.timesCorrect})::numeric / NULLIF(SUM(${questions.timesAnswered}), 0) * 100), 0)::int`,
      })
      .from(questions)
      .where(eq(questions.status, 'approved'))
      .groupBy(questions.difficulty);

    const recentMatchesByMode = await db
      .select({
        mode: matchSessions.mode,
        count: sql<number>`count(*)::int`,
        avgScore: sql<number>`COALESCE(ROUND(AVG(${matchSessions.sessionScore})), 0)::int`,
      })
      .from(matchSessions)
      .groupBy(matchSessions.mode);

    const ansTotal = answerStatsRow[0]?.total ?? 0;
    const ansCorrect = answerStatsRow[0]?.correct ?? 0;

    res.json({
      kpis: {
        totalUsers: totalUsersRow[0]?.count ?? 0,
        activeUsers7d: activeUsersRow[0]?.count ?? 0,
        totalMatches: totalMatchesRow[0]?.count ?? 0,
        averageAccuracy: ansTotal > 0 ? Math.round((ansCorrect / ansTotal) * 100) : 0,
        avgResponseSeconds: Number(((answerStatsRow[0]?.avgResponseMs ?? 0) / 1000).toFixed(1)),
        approvedQuestions: questionStatsRow[0]?.count ?? 0,
        pendingAiQuestions: pendingAiRow[0]?.count ?? 0,
      },
      charts: {
        categoryPopularity,
        hardestPhases,
        questionsByDifficulty,
        recentMatchesByMode,
      },
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({ error: 'Erro ao carregar métricas administrativas.' });
  }
});

// List questions (filter by status, category, search)
adminRouter.get('/questions', async (req, res) => {
  try {
    const statusFilter = String(req.query.status || 'all');
    const search = String(req.query.search || '').trim();

    const rows = await db
      .select({
        question: questions,
        categoryName: categories.name,
      })
      .from(questions)
      .innerJoin(categories, eq(questions.categoryId, categories.id))
      .orderBy(desc(questions.createdAt))
      .limit(200);

    const filtered = rows
      .filter((r) => (statusFilter === 'all' ? true : r.question.status === statusFilter))
      .filter((r) =>
        search
          ? r.question.statement.toLowerCase().includes(search.toLowerCase()) ||
            r.categoryName.toLowerCase().includes(search.toLowerCase()) ||
            r.question.subcategory.toLowerCase().includes(search.toLowerCase())
          : true
      )
      .map((r) => ({
        ...r.question,
        categoryName: r.categoryName,
      }));

    res.json(filtered);
  } catch (error) {
    console.error('Admin list questions error:', error);
    res.status(500).json({ error: 'Erro ao listar banco de perguntas.' });
  }
});

// Create manual question
const questionBodySchema = z.object({
  statement: z.string().trim().min(10),
  categoryId: z.number().int().positive(),
  subcategory: z.string().trim().min(2),
  difficulty: z.enum(['facil', 'medio', 'dificil', 'muito_dificil', 'extremo']),
  educationLevel: z.enum(['medio', 'superior', 'ambos']).default('ambos'),
  examBoard: z.string().trim().min(2).max(80).default('EBSERH / FGV'),
  optionA: z.string().trim().min(1),
  optionB: z.string().trim().min(1),
  optionC: z.string().trim().min(1),
  optionD: z.string().trim().min(1),
  correctOption: z.enum(['A', 'B', 'C', 'D']),
  explanation: z.string().trim().min(5),
  hint: z.string().trim().min(5),
  referenceSource: z.string().trim().min(3),
  status: z.enum(['pending_ai', 'approved', 'rejected']).optional(),
});

adminRouter.post('/questions', async (req: AuthRequest, res) => {
  try {
    const parsed = questionBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Preencha todos os campos obrigatórios da pergunta.' });
    }

    // Duplicate control check
    const dup = await db
      .select({ id: questions.id })
      .from(questions)
      .where(ilike(questions.statement, parsed.data.statement))
      .limit(1);
    if (dup.length > 0) {
      return res.status(409).json({ error: 'Já existe uma pergunta cadastrada com este mesmo enunciado.' });
    }

    const inserted = await db
      .insert(questions)
      .values({
        ...parsed.data,
        status: parsed.data.status || 'approved',
        aiGenerated: false,
        validatedAt: parsed.data.status === 'pending_ai' ? null : new Date(),
      })
      .returning();

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'CREATE_QUESTION',
      entity: 'questions',
      details: { questionId: inserted[0].id },
    });

    res.status(201).json(inserted[0]);
  } catch (error) {
    console.error('Create question error:', error);
    res.status(500).json({ error: 'Erro ao cadastrar pergunta.' });
  }
});

// Edit question
adminRouter.patch('/questions/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = questionBodySchema.partial().safeParse(req.body);
    if (!parsed.success || Number.isNaN(id)) {
      return res.status(400).json({ error: 'Dados inválidos para edição.' });
    }

    const updated = await db
      .update(questions)
      .set(parsed.data)
      .where(eq(questions.id, id))
      .returning();

    if (!updated[0]) return res.status(404).json({ error: 'Pergunta não encontrada.' });

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'UPDATE_QUESTION',
      entity: 'questions',
      details: { questionId: id },
    });

    res.json(updated[0]);
  } catch (error) {
    console.error('Update question error:', error);
    res.status(500).json({ error: 'Erro ao atualizar pergunta.' });
  }
});

// Approve or reject question (especially AI-generated drafts)
adminRouter.post('/questions/:id/status', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!['approved', 'rejected', 'pending_ai'].includes(status) || Number.isNaN(id)) {
      return res.status(400).json({ error: 'Status inválido.' });
    }

    const updated = await db
      .update(questions)
      .set({
        status,
        validatedAt: status === 'approved' ? new Date() : null,
      })
      .where(eq(questions.id, id))
      .returning();

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: `QUESTION_STATUS_${status.toUpperCase()}`,
      entity: 'questions',
      details: { questionId: id },
    });

    res.json(updated[0]);
  } catch (error) {
    console.error('Status update error:', error);
    res.status(500).json({ error: 'Erro ao alterar status da pergunta.' });
  }
});

// Delete question
adminRouter.delete('/questions/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'ID inválido.' });

    // Remove answers referencing it only if rejected/unused, otherwise reject cleanly
    const usedRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(matchAnswers)
      .where(eq(matchAnswers.questionId, id));

    if ((usedRows[0]?.count ?? 0) > 0) {
      await db.update(questions).set({ status: 'rejected' }).where(eq(questions.id, id));
      return res.json({
        archived: true,
        message: 'Pergunta já possui histórico de respostas e foi arquivada como rejeitada.',
      });
    }

    await db.delete(questions).where(eq(questions.id, id));
    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'DELETE_QUESTION',
      entity: 'questions',
      details: { questionId: id },
    });

    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete question error:', error);
    res.status(500).json({ error: 'Erro ao excluir pergunta.' });
  }
});

// AI Question Generation into Validation Queue (Section 14 — NEVER auto-approved!)
const generateAiSchema = z.object({
  categoryId: z.number().int().positive(),
  difficulty: z.enum(['facil', 'medio', 'dificil', 'muito_dificil', 'extremo']),
  educationLevel: z.enum(['medio', 'superior', 'ambos']).default('superior'),
  topicHint: z.string().trim().max(120).optional(),
  count: z.number().int().min(1).max(6).default(3),
});

adminRouter.post('/questions/generate-ai', async (req: AuthRequest, res) => {
  try {
    const parsed = generateAiSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Parâmetros inválidos para geração com IA.' });
    }

    const catRows = await db
      .select()
      .from(categories)
      .where(eq(categories.id, parsed.data.categoryId))
      .limit(1);
    const cat = catRows[0];
    if (!cat) return res.status(404).json({ error: 'Categoria não encontrada.' });

    const drafts = await generateQuestionDraftsWithAI({
      categoryName: cat.name,
      difficulty: parsed.data.difficulty,
      educationLevel: parsed.data.educationLevel,
      topicHint: parsed.data.topicHint,
      count: parsed.data.count,
    });

    const insertedDrafts = [];
    for (const draft of drafts) {
      // Duplicate check before inserting into moderation queue
      const dup = await db
        .select({ id: questions.id })
        .from(questions)
        .where(ilike(questions.statement, draft.statement))
        .limit(1);
      if (dup.length > 0) continue;

      const rows = await db
        .insert(questions)
        .values({
          statement: draft.statement,
          categoryId: cat.id,
          subcategory: draft.subcategory,
          difficulty: parsed.data.difficulty,
          educationLevel: parsed.data.educationLevel,
          examBoard: draft.examBoard || 'Concursos de Enfermagem',
          optionA: draft.optionA,
          optionB: draft.optionB,
          optionC: draft.optionC,
          optionD: draft.optionD,
          correctOption: draft.correctOption,
          explanation: draft.explanation,
          hint: draft.hint,
          referenceSource: draft.referenceSource,
          status: 'pending_ai',
          aiGenerated: true,
          validatedAt: null,
        })
        .returning();
      if (rows[0]) insertedDrafts.push({ ...rows[0], categoryName: cat.name });
    }

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'AI_GENERATE_QUESTIONS',
      entity: 'questions',
      details: {
        category: cat.name,
        difficulty: parsed.data.difficulty,
        educationLevel: parsed.data.educationLevel,
        generatedCount: insertedDrafts.length,
      },
    });

    res.json({
      count: insertedDrafts.length,
      drafts: insertedDrafts,
      message: `${insertedDrafts.length} pergunta(s) gerada(s) e enviada(s) para a fila de validação humana.`,
    });
  } catch (error: any) {
    console.error('AI generation error:', error);
    res.status(500).json({
      error: error.message || 'Falha ao gerar perguntas com IA. Verifique a chave configurada no servidor.',
    });
  }
});

// Game settings (timers & scoring rules per difficulty)
adminRouter.get('/settings', async (_req, res) => {
  try {
    const rows = await db.select().from(gameSettings).orderBy(gameSettings.id);
    res.json(rows);
  } catch (error) {
    console.error('Load settings error:', error);
    res.status(500).json({ error: 'Erro ao carregar configurações.' });
  }
});

adminRouter.patch('/settings/:difficulty', async (req: AuthRequest, res) => {
  try {
    const difficulty = req.params.difficulty;
    const schema = z.object({
      basePoints: z.number().int().min(50).max(2000),
      timerSeconds: z.number().int().min(8).max(90),
      xpReward: z.number().int().min(10).max(1000),
      coinReward: z.number().int().min(5).max(500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valores fora dos limites permitidos.' });
    }

    const updated = await db
      .update(gameSettings)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(gameSettings.difficulty, difficulty))
      .returning();

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'UPDATE_GAME_SETTINGS',
      entity: 'game_settings',
      details: { difficulty, ...parsed.data },
    });

    res.json(updated[0]);
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Erro ao atualizar configuração.' });
  }
});

// Phase custom overrides (for managing any of the 2,000 phases)
adminRouter.get('/phases', async (_req, res) => {
  try {
    const rows = await db.select().from(phaseOverrides).orderBy(phaseOverrides.phaseNumber);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar customizações de fases.' });
  }
});

adminRouter.post('/phases', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      phaseNumber: z.number().int().min(1).max(2000),
      title: z.string().trim().min(3).max(80),
      difficulty: z.enum(['facil', 'medio', 'dificil', 'muito_dificil', 'extremo']),
      questionCount: z.number().int().min(3).max(12),
      bonusXp: z.number().int().min(20).max(2000),
      bonusCoins: z.number().int().min(10).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Dados da fase inválidos.' });

    const upserted = await db
      .insert(phaseOverrides)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: phaseOverrides.phaseNumber,
        set: { ...parsed.data, updatedAt: new Date() },
      })
      .returning();

    res.json(upserted[0]);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao salvar fase personalizada.' });
  }
});

// Manage users & anti-fraud suspension
adminRouter.get('/users', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        isSuspended: users.isSuspended,
        level: users.level,
        currentPhase: users.currentPhase,
        phasesCompleted: users.phasesCompleted,
        competitiveScore: users.competitiveScore,
        totalAnswered: users.totalAnswered,
        totalCorrect: users.totalCorrect,
        createdAt: users.createdAt,
        lastActiveAt: users.lastActiveAt,
      })
      .from(users)
      .orderBy(desc(users.competitiveScore))
      .limit(100);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar usuários.' });
  }
});

adminRouter.patch('/users/:id/suspend', async (req: AuthRequest, res) => {
  try {
    const targetId = Number(req.params.id);
    const isSuspended = Boolean(req.body?.isSuspended);
    if (targetId === req.dbUser!.id) {
      return res.status(400).json({ error: 'Não é possível suspender sua própria conta administradora.' });
    }

    const updated = await db
      .update(users)
      .set({ isSuspended })
      .where(eq(users.id, targetId))
      .returning();

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: isSuspended ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
      entity: 'users',
      details: { targetUserId: targetId },
    });

    res.json(updated[0]);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar status da conta.' });
  }
});

// Create tournaments/events
adminRouter.post('/tournaments', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(4).max(100),
      description: z.string().trim().min(8).max(300),
      categoryId: z.number().int().positive().nullable().optional(),
      difficulty: z.enum(['facil', 'medio', 'dificil', 'muito_dificil', 'extremo']),
      questionCount: z.number().int().min(3).max(15).default(7),
      durationDays: z.number().int().min(1).max(60).default(14),
      prizeCoins: z.number().int().min(50).max(10000).default(500),
      prizeXp: z.number().int().min(100).max(15000).default(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Dados inválidos para torneio.' });

    const now = new Date();
    const endsAt = new Date(now.getTime() + parsed.data.durationDays * 24 * 60 * 60 * 1000);

    const inserted = await db
      .insert(tournaments)
      .values({
        title: parsed.data.title,
        description: parsed.data.description,
        categoryId: parsed.data.categoryId || null,
        difficulty: parsed.data.difficulty,
        questionCount: parsed.data.questionCount,
        startsAt: now,
        endsAt,
        prizeCoins: parsed.data.prizeCoins,
        prizeXp: parsed.data.prizeXp,
        status: 'active',
      })
      .returning();

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'CREATE_TOURNAMENT',
      entity: 'tournaments',
      details: { tournamentId: inserted[0].id, title: inserted[0].title },
    });

    // Notify subscribed players who opted into tournament alerts (non-blocking)
    sendPushBroadcast(
      {
        title: 'Novo Torneio de Enfermagem!',
        body: `${inserted[0].title} está aberto — dispute ${inserted[0].prizeCoins} moedas e ${inserted[0].prizeXp} XP.`,
        url: '/',
        tag: `kq-tournament-${inserted[0].id}`,
      },
      'tournaments'
    ).catch((err) => console.error('Tournament push broadcast error:', err));

    res.status(201).json(inserted[0]);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar torneio.' });
  }
});

// Push notification stats for Admin Panel
adminRouter.get('/push/stats', async (_req, res) => {
  try {
    const stats = await getPushStats();
    res.json(stats);
  } catch (error) {
    console.error('Admin push stats error:', error);
    res.status(500).json({ error: 'Erro ao carregar estatísticas de notificações push.' });
  }
});

// Admin push broadcast (custom announcement or daily streak reminder)
const pushBroadcastSchema = z.object({
  target: z.enum(['all', 'streak_reminder', 'tournaments']).default('all'),
  title: z.string().trim().min(3, 'Informe um título com pelo menos 3 caracteres.').max(120),
  body: z.string().trim().min(5, 'Informe uma mensagem com pelo menos 5 caracteres.').max(260),
  url: z.string().trim().max(200).optional(),
});

adminRouter.post('/push/broadcast', async (req: AuthRequest, res) => {
  try {
    const parsed = pushBroadcastSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Dados inválidos para disparo de notificação.',
      });
    }

    const { target, title, body, url } = parsed.data;
    const summary = await sendPushBroadcast(
      {
        title,
        body,
        url: url || '/',
        tag: target === 'streak_reminder' ? 'kq-streak-reminder' : 'kq-admin-broadcast',
      },
      target
    );

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: target === 'streak_reminder' ? 'PUSH_STREAK_REMINDER' : 'PUSH_BROADCAST',
      entity: 'push_subscriptions',
      details: { target, title, ...summary },
    });

    res.json({ ok: true, ...summary });
  } catch (error) {
    console.error('Admin push broadcast error:', error);
    res.status(500).json({ error: 'Erro ao enviar notificações push.' });
  }
});

// Manually execute the daily "Dica do Dia" push reminder scheduler (for pending users today)
adminRouter.post('/push/run-daily-tip-scheduler', async (req: AuthRequest, res) => {
  try {
    const forceAllPending = Boolean(req.body?.forceAllPending);
    const summary = await processScheduledDailyTipReminders({ forceAllPending });

    await db.insert(auditLogs).values({
      actorUserId: req.dbUser!.id,
      action: 'PUSH_DAILY_TIP_SCHEDULER_RUN',
      entity: 'push_subscriptions',
      details: { forceAllPending, ...summary },
    });

    res.json({ ok: true, ...summary });
  } catch (error) {
    console.error('Admin daily tip scheduler run error:', error);
    res.status(500).json({ error: 'Erro ao executar a fila de Dica do Dia.' });
  }
});

// Audit logs
adminRouter.get('/audit-logs', async (_req, res) => {
  try {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar logs de auditoria.' });
  }
});
