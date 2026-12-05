import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  categories,
  gameSettings,
  questions,
  tournaments,
} from './schema.ts';
import { DIFFICULTY_META, type Difficulty } from '../shared/gameData.ts';
import { SEED_ACHIEVEMENTS, SEED_CATEGORIES, SEED_QUESTIONS } from './seedData.ts';
import { EXPANDED_SEED_QUESTIONS } from './seedDataExpanded.ts';

let seedPromise: Promise<void> | null = null;
let seedCompleted = false;

export async function ensureSeeded(): Promise<void> {
  if (seedCompleted) return;
  if (seedPromise) return seedPromise;

  seedPromise = runSeed()
    .then(() => {
      seedCompleted = true;
    })
    .catch((err) => {
      seedPromise = null;
      throw err;
    });

  return seedPromise;
}

async function runSeed(): Promise<void> {
  // 1. Seed all 12 Nursing categories in one batched query
  await db
    .insert(categories)
    .values(SEED_CATEGORIES)
    .onConflictDoNothing({ target: categories.slug });

  // 2. Seed/sync difficulty settings (45s timer per question)
  const difficulties: Difficulty[] = ['facil', 'medio', 'dificil', 'muito_dificil', 'extremo'];
  for (const diff of difficulties) {
    const meta = DIFFICULTY_META[diff];
    await db
      .insert(gameSettings)
      .values({
        difficulty: diff,
        basePoints: meta.basePoints,
        timerSeconds: meta.timerSeconds,
        xpReward: meta.xpReward,
        coinReward: meta.coinReward,
      })
      .onConflictDoUpdate({
        target: gameSettings.difficulty,
        set: { timerSeconds: meta.timerSeconds },
      });
  }

  // 3. Upsert achievements with nursing copy (preserving existing IDs and unlocked records)
  for (const ach of SEED_ACHIEVEMENTS) {
    await db
      .insert(achievements)
      .values(ach)
      .onConflictDoUpdate({
        target: achievements.code,
        set: {
          name: ach.name,
          description: ach.description,
          category: ach.category,
          rewardTitle: ach.rewardTitle,
          icon: ach.icon,
        },
      });
  }

  // 4. Idempotently insert all verified Nursing Concurso questions (base + expanded bank)
  const allCategories = await db.select().from(categories);
  const slugToId = new Map(allCategories.map((c) => [c.slug, c.id]));

  const existingStatementsRows = await db
    .select({ statement: questions.statement })
    .from(questions);
  const existingStatements = new Set(existingStatementsRows.map((r) => r.statement.trim()));

  const allSeedQuestions = [...SEED_QUESTIONS, ...EXPANDED_SEED_QUESTIONS];
  const rowsToInsert = allSeedQuestions
    .filter((q) => !existingStatements.has(q.statement.trim()))
    .map((q) => {
      const categoryId = slugToId.get(q.categorySlug);
      if (!categoryId) return null;
      return {
        statement: q.statement,
        categoryId,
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
        hint: q.hint,
        referenceSource: q.referenceSource,
        status: 'approved',
        aiGenerated: false,
        validatedAt: new Date(),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (rowsToInsert.length > 0) {
    // Insert in batches of 50 for fast, reliable Cloud SQL execution
    for (let i = 0; i < rowsToInsert.length; i += 50) {
      await db.insert(questions).values(rowsToInsert.slice(i, i + 50));
    }
  }

  // 5. Seed active Brazilian Nursing Concurso tournaments if none exist
  const tourCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tournaments);
  if ((tourCountRows[0]?.count ?? 0) === 0) {
    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await db.insert(tournaments).values([
      {
        title: 'Simulado Nacional EBSERH — Temporada I',
        description:
          'Circuito completo de Enfermagem estilo IBFC/FGV com 7 questões de nível difícil, legislação do SUS, COFEN e clínica aplicada.',
        categoryId: null,
        difficulty: 'dificil',
        questionCount: 7,
        startsAt: now,
        endsAt: in14Days,
        prizeCoins: 600,
        prizeXp: 900,
        status: 'active',
      },
      {
        title: 'Copa de Urgência, Emergência & UTI',
        description:
          'Desafio intensivo sobre ACLS, sepse, ventilação mecânica e trauma com alta pontuação competitiva.',
        categoryId: slugToId.get('urgencia-emergencia') ?? null,
        difficulty: 'muito_dificil',
        questionCount: 5,
        startsAt: now,
        endsAt: in14Days,
        prizeCoins: 450,
        prizeXp: 700,
        status: 'active',
      },
      {
        title: 'Grand Prix Elite — Senado, Câmara & Rede Sarah',
        description:
          'Prova extrema destinada a candidatos dos concursos mais exigentes de Enfermagem do Brasil.',
        categoryId: null,
        difficulty: 'extremo',
        questionCount: 6,
        startsAt: now,
        endsAt: in30Days,
        prizeCoins: 1000,
        prizeXp: 1500,
        status: 'active',
      },
    ]);
  }
}

export async function getCategoryById(id: number | null) {
  if (!id) return null;
  const rows = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return rows[0] || null;
}
