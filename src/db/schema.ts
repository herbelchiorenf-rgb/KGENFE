import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

import { DEFAULT_SHOW_MILHAO_LIFELINES, type ShowMilhaoLifelines } from '../shared/gameData.ts';

export interface AvatarConfig {
  outfit: string;
  accessory: string;
  accentColor: string;
  frameStyle: string;
}

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  icon: text('icon').notNull(),
  accent: text('accent').notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  username: text('username').unique(),
  displayName: text('display_name').notNull().default('Explorador'),
  avatarUrl: text('avatar_url'),
  role: text('role').notNull().default('player'), // 'player' | 'admin'
  isSuspended: boolean('is_suspended').notNull().default(false),
  isPublicProfile: boolean('is_public_profile').notNull().default(true),
  country: text('country').notNull().default('Brasil'),
  state: text('state').notNull().default('SP'),
  characterClass: text('character_class').notNull().default('technomancer'),
  educationLevel: text('education_level').notNull().default('superior'), // 'medio' | 'superior'
  avatarConfig: jsonb('avatar_config').$type<AvatarConfig>().notNull().default({
    outfit: 'obsidian',
    accessory: 'visor_cobalt',
    accentColor: 'emerald',
    frameStyle: 'standard',
  }),
  specialtyCategoryId: integer('specialty_category_id').references(() => categories.id),
  specialtyChangedAt: timestamp('specialty_changed_at'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  currentPhase: integer('current_phase').notNull().default(1),
  phasesCompleted: integer('phases_completed').notNull().default(0),
  level: integer('level').notNull().default(1),
  xp: integer('xp').notNull().default(0),
  totalScore: integer('total_score').notNull().default(0),
  competitiveScore: integer('competitive_score').notNull().default(0),
  weeklyScore: integer('weekly_score').notNull().default(0),
  monthlyScore: integer('monthly_score').notNull().default(0),
  coins: integer('coins').notNull().default(150),
  attributePoints: integer('attribute_points').notNull().default(3),
  attrIntelligence: integer('attr_intelligence').notNull().default(2),
  attrWisdom: integer('attr_wisdom').notNull().default(2),
  attrAgility: integer('attr_agility').notNull().default(2),
  attrConcentration: integer('attr_concentration').notNull().default(2),
  attrKnowledge: integer('attr_knowledge').notNull().default(2),
  totalAnswered: integer('total_answered').notNull().default(0),
  totalCorrect: integer('total_correct').notNull().default(0),
  currentStreak: integer('current_streak').notNull().default(0),
  bestStreak: integer('best_streak').notNull().default(0),
  campaignQuestionsSinceExtra: integer('campaign_questions_since_extra').notNull().default(0),
  extraChallengePending: boolean('extra_challenge_pending').notNull().default(false),
  extraChallengesCompleted: integer('extra_challenges_completed').notNull().default(0),
  title: text('title').notNull().default('Novato'),
  soundEnabled: boolean('sound_enabled').notNull().default(true),
  studyStreakDays: integer('study_streak_days').notNull().default(0),
  bestStudyStreakDays: integer('best_study_streak_days').notNull().default(0),
  lastStudyDate: text('last_study_date'),
  lastDailyTipReadDate: text('last_daily_tip_read_date'),
  lastActiveAt: timestamp('last_active_at').notNull().defaultNow(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  statement: text('statement').notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id)
    .notNull(),
  subcategory: text('subcategory').notNull(),
  difficulty: text('difficulty').notNull(), // 'facil' | 'medio' | 'dificil' | 'muito_dificil' | 'extremo'
  educationLevel: text('education_level').notNull().default('ambos'), // 'medio' | 'superior' | 'ambos'
  examBoard: text('exam_board').notNull().default('EBSERH / FGV'),
  optionA: text('option_a').notNull(),
  optionB: text('option_b').notNull(),
  optionC: text('option_c').notNull(),
  optionD: text('option_d').notNull(),
  correctOption: text('correct_option').notNull(), // 'A' | 'B' | 'C' | 'D'
  explanation: text('explanation').notNull(),
  hint: text('hint').notNull(),
  referenceSource: text('reference_source').notNull(),
  status: text('status').notNull().default('approved'), // 'pending_ai' | 'approved' | 'rejected'
  aiGenerated: boolean('ai_generated').notNull().default(false),
  validatedAt: timestamp('validated_at'),
  timesAnswered: integer('times_answered').notNull().default(0),
  timesCorrect: integer('times_correct').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const gameSettings = pgTable('game_settings', {
  id: serial('id').primaryKey(),
  difficulty: text('difficulty').notNull().unique(),
  basePoints: integer('base_points').notNull(),
  timerSeconds: integer('timer_seconds').notNull(),
  xpReward: integer('xp_reward').notNull(),
  coinReward: integer('coin_reward').notNull(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const phaseOverrides = pgTable('phase_overrides', {
  id: serial('id').primaryKey(),
  phaseNumber: integer('phase_number').notNull().unique(),
  title: text('title').notNull(),
  difficulty: text('difficulty').notNull(),
  questionCount: integer('question_count').notNull().default(5),
  bonusXp: integer('bonus_xp').notNull().default(120),
  bonusCoins: integer('bonus_coins').notNull().default(30),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const matchSessions = pgTable('match_sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  mode: text('mode').notNull(), // 'campaign' | 'specialist_extra' | 'challenge' | 'specialist_mode' | 'survival' | 'daily' | 'competitive' | 'tournament'
  phaseNumber: integer('phase_number'),
  tournamentId: integer('tournament_id'),
  duelId: integer('duel_id'),
  teamBattleId: integer('team_battle_id'),
  teamId: integer('team_id'),
  status: text('status').notNull().default('active'), // 'active' | 'completed' | 'abandoned'
  questionIds: jsonb('question_ids').$type<number[]>().notNull(),
  currentIndex: integer('current_index').notNull().default(0),
  currentQuestionRevealed: boolean('current_question_revealed').notNull().default(false),
  currentQuestionStartedAt: timestamp('current_question_started_at').notNull().defaultNow(),
  currentQuestionExtraSeconds: integer('current_question_extra_seconds').notNull().default(0),
  eliminatedOption: text('eliminated_option'),
  shieldActive: boolean('shield_active').notNull().default(false),
  xpMultiplierActive: boolean('xp_multiplier_active').notNull().default(false),
  secondChanceArmed: boolean('second_chance_armed').notNull().default(false),
  secondChanceUsedCurrent: boolean('second_chance_used_current').notNull().default(false),
  hintUsedCurrent: boolean('hint_used_current').notNull().default(false),
  sessionScore: integer('session_score').notNull().default(0),
  sessionXp: integer('session_xp').notNull().default(0),
  sessionCoins: integer('session_coins').notNull().default(0),
  correctCount: integer('correct_count').notNull().default(0),
  answeredCount: integer('answered_count').notNull().default(0),
  streakInSession: integer('streak_in_session').notNull().default(0),
  passedPhase: boolean('passed_phase').notNull().default(false),
  lifelinesState: jsonb('lifelines_state')
    .$type<ShowMilhaoLifelines>()
    .notNull()
    .default(DEFAULT_SHOW_MILHAO_LIFELINES),
  startedAt: timestamp('started_at').notNull().defaultNow(),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const matchAnswers = pgTable('match_answers', {
  id: serial('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => matchSessions.id)
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  questionId: integer('question_id')
    .references(() => questions.id)
    .notNull(),
  questionIndex: integer('question_index').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  selectedOption: text('selected_option').notNull(), // 'A'|'B'|'C'|'D'|'TIMEOUT'
  isCorrect: boolean('is_correct').notNull(),
  responseTimeMs: integer('response_time_ms').notNull(),
  pointsAwarded: integer('points_awarded').notNull().default(0),
  xpAwarded: integer('xp_awarded').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const userSkills = pgTable(
  'user_skills',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    skillCode: text('skill_code').notNull(), // 'eliminate' | 'extra_time' | 'second_chance' | 'expert_hint' | 'shield' | 'xp_boost'
    unlocked: boolean('unlocked').notNull().default(false),
    equipped: boolean('equipped').notNull().default(false),
    charges: integer('charges').notNull().default(0),
    skillLevel: integer('skill_level').notNull().default(1),
  },
  (table) => [uniqueIndex('user_skills_user_code_idx').on(table.userId, table.skillCode)]
);

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  rewardXp: integer('reward_xp').notNull().default(100),
  rewardCoins: integer('reward_coins').notNull().default(50),
  rewardTitle: text('reward_title'),
  icon: text('icon').notNull(),
  targetValue: integer('target_value').notNull().default(1),
});

export const userAchievements = pgTable(
  'user_achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    achievementId: integer('achievement_id')
      .references(() => achievements.id)
      .notNull(),
    unlockedAt: timestamp('unlocked_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('user_achievements_unique_idx').on(table.userId, table.achievementId)]
);

export const tournaments = pgTable('tournaments', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  categoryId: integer('category_id').references(() => categories.id),
  difficulty: text('difficulty').notNull().default('dificil'),
  questionCount: integer('question_count').notNull().default(7),
  startsAt: timestamp('starts_at').notNull().defaultNow(),
  endsAt: timestamp('ends_at').notNull(),
  prizeCoins: integer('prize_coins').notNull().default(500),
  prizeXp: integer('prize_xp').notNull().default(800),
  status: text('status').notNull().default('active'), // 'active' | 'ended'
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const tournamentEntries = pgTable(
  'tournament_entries',
  {
    id: serial('id').primaryKey(),
    tournamentId: integer('tournament_id')
      .references(() => tournaments.id)
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    bestScore: integer('best_score').notNull().default(0),
    attempts: integer('attempts').notNull().default(0),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('tournament_entries_unique_idx').on(table.tournamentId, table.userId)]
);

export const userQuestionNotebook = pgTable(
  'user_question_notebook',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    questionId: integer('question_id')
      .references(() => questions.id)
      .notNull(),
    wrongCount: integer('wrong_count').notNull().default(0),
    correctReviewCount: integer('correct_review_count').notNull().default(0),
    needsReview: boolean('needs_review').notNull().default(false),
    isFavorite: boolean('is_favorite').notNull().default(false),
    lastAnsweredAt: timestamp('last_answered_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('user_question_notebook_unique_idx').on(table.userId, table.questionId)]
);

export const userDailyMissions = pgTable(
  'user_daily_missions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    missionDate: text('mission_date').notNull(), // YYYY-MM-DD (America/Sao_Paulo)
    missionCode: text('mission_code').notNull(), // 'answer_10' | 'streak_5' | 'complete_phase' | 'daily_quiz'
    progress: integer('progress').notNull().default(0),
    target: integer('target').notNull(),
    rewardCoins: integer('reward_coins').notNull(),
    rewardXp: integer('reward_xp').notNull(),
    claimed: boolean('claimed').notNull().default(false),
    claimedAt: timestamp('claimed_at'),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('user_daily_missions_unique_idx').on(
      table.userId,
      table.missionDate,
      table.missionCode
    ),
  ]
);

export const friendDuels = pgTable('friend_duels', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  creatorUserId: integer('creator_user_id')
    .references(() => users.id)
    .notNull(),
  categoryId: integer('category_id').references(() => categories.id),
  examBoard: text('exam_board'),
  educationLevel: text('education_level').notNull().default('superior'),
  questionIds: jsonb('question_ids').$type<number[]>().notNull(),
  status: text('status').notNull().default('active'), // 'active' | 'completed'
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const friendDuelAttempts = pgTable(
  'friend_duel_attempts',
  {
    id: serial('id').primaryKey(),
    duelId: integer('duel_id')
      .references(() => friendDuels.id)
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    sessionId: text('session_id').references(() => matchSessions.id),
    score: integer('score').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    totalQuestions: integer('total_questions').notNull().default(10),
    totalTimeMs: integer('total_time_ms').notNull().default(0),
    completedAt: timestamp('completed_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('friend_duel_attempts_unique_idx').on(table.duelId, table.userId)]
);

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  tag: text('tag').notNull(),
  motto: text('motto').notNull().default('Juntos rumo à aprovação na Enfermagem'),
  accentColor: text('accent_color').notNull().default('#10B981'),
  crestIcon: text('crest_icon').notNull().default('florence_lamp'),
  inviteCode: text('invite_code').notNull().unique(),
  leaderUserId: integer('leader_user_id')
    .references(() => users.id)
    .notNull(),
  totalScore: integer('total_score').notNull().default(0),
  battlesWon: integer('battles_won').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const teamMembers = pgTable(
  'team_members',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => teams.id)
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    role: text('role').notNull().default('member'), // 'leader' | 'member'
    joinedAt: timestamp('joined_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('team_members_unique_idx').on(table.teamId, table.userId)]
);

export const teamBattles = pgTable('team_battles', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  challengerTeamId: integer('challenger_team_id')
    .references(() => teams.id)
    .notNull(),
  opponentTeamId: integer('opponent_team_id').references(() => teams.id),
  createdByUserId: integer('created_by_user_id')
    .references(() => users.id)
    .notNull(),
  categoryId: integer('category_id').references(() => categories.id),
  examBoard: text('exam_board'),
  questionIds: jsonb('question_ids').$type<number[]>().notNull(),
  status: text('status').notNull().default('open'), // 'open' | 'active' | 'completed'
  challengerScore: integer('challenger_score').notNull().default(0),
  opponentScore: integer('opponent_score').notNull().default(0),
  winnerTeamId: integer('winner_team_id').references(() => teams.id),
  endsAt: timestamp('ends_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const teamBattleAttempts = pgTable(
  'team_battle_attempts',
  {
    id: serial('id').primaryKey(),
    battleId: integer('battle_id')
      .references(() => teamBattles.id)
      .notNull(),
    teamId: integer('team_id')
      .references(() => teams.id)
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    sessionId: text('session_id').references(() => matchSessions.id),
    score: integer('score').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    totalQuestions: integer('total_questions').notNull().default(10),
    totalTimeMs: integer('total_time_ms').notNull().default(0),
    completedAt: timestamp('completed_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('team_battle_attempts_unique_idx').on(table.battleId, table.userId)]
);

export const offlineSyncedAnswers = pgTable(
  'offline_synced_answers',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    clientKey: text('client_key').notNull(),
    questionId: integer('question_id')
      .references(() => questions.id)
      .notNull(),
    selectedOption: text('selected_option').notNull(),
    isCorrect: boolean('is_correct').notNull(),
    xpAwarded: integer('xp_awarded').notNull().default(0),
    coinsAwarded: integer('coins_awarded').notNull().default(0),
    syncedAt: timestamp('synced_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('offline_synced_answers_unique_idx').on(table.userId, table.clientKey)]
);

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id'),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  details: jsonb('details'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const pushVapidKeys = pgTable('push_vapid_keys', {
  id: serial('id').primaryKey(),
  publicKey: text('public_key').notNull(),
  privateKey: text('private_key').notNull(),
  subject: text('subject').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  userAgent: text('user_agent'),
  platform: text('platform').notNull().default('web'),
  enabled: boolean('enabled').notNull().default(true),
  notifyDailyStreak: boolean('notify_daily_streak').notNull().default(true),
  notifyDailyTip: boolean('notify_daily_tip').notNull().default(true),
  dailyReminderTime: text('daily_reminder_time').notNull().default('09:00'),
  lastDailyTipSentDate: text('last_daily_tip_sent_date'),
  notifyChallenges: boolean('notify_challenges').notNull().default(true),
  notifyTournaments: boolean('notify_tournaments').notNull().default(true),
  lastNotifiedAt: timestamp('last_notified_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  specialtyCategory: one(categories, {
    fields: [users.specialtyCategoryId],
    references: [categories.id],
  }),
  sessions: many(matchSessions),
  skills: many(userSkills),
  achievements: many(userAchievements),
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  category: one(categories, {
    fields: [questions.categoryId],
    references: [categories.id],
  }),
}));

export const matchSessionsRelations = relations(matchSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [matchSessions.userId],
    references: [users.id],
  }),
  answers: many(matchAnswers),
}));
