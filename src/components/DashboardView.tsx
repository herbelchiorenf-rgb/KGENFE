import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Flame,
  Gift,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { soundFx } from '../lib/sound.ts';
import { DailyClinicalTipCard } from './DailyClinicalTipCard.tsx';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import type { ChallengeSubTab } from './ChallengesHubView.tsx';
import type { StartSessionOptions, StudySubTab } from './StudyCenterView.tsx';
import {
  CAMPAIGN_CHAPTERS,
  EDUCATION_LEVEL_META,
  type GameMode,
} from '../shared/gameData.ts';

interface DailyMissionItem {
  code: 'answer_10' | 'streak_5' | 'complete_phase' | 'daily_quiz';
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  completed: boolean;
  claimed: boolean;
}

interface DailyMissionsResponse {
  missionDate: string;
  studyStreakDays: number;
  bestStudyStreakDays: number;
  studiedToday: boolean;
  unclaimedCount: number;
  missions: DailyMissionItem[];
}

interface DashboardViewProps {
  onStartMode: (mode: GameMode, options?: StartSessionOptions) => void;
  onResumeActiveSession: () => void;
  onNavigate: (tab: string) => void;
  onOpenStudyTab: (subTab: StudySubTab) => void;
  onOpenChallengesTab: (subTab: ChallengeSubTab) => void;
}

export function DashboardView({
  onStartMode,
  onResumeActiveSession,
  onNavigate,
  onOpenStudyTab,
}: DashboardViewProps) {
  const { playerState, refreshProfile } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<'modes' | 'map'>('modes');
  const [selectedChapterId, setSelectedChapterId] = useState<number>(
    playerState?.chapter.id || 1
  );
  const [dailyData, setDailyData] = useState<DailyMissionsResponse | null>(null);
  const [missionsExpanded, setMissionsExpanded] = useState(false);
  const [claimingCode, setClaimingCode] = useState<string | null>(null);
  const [claimNotice, setClaimNotice] = useState<string | null>(null);

  const loadDailyMissions = useCallback(async () => {
    try {
      const res = await apiRequest<DailyMissionsResponse>('/api/missions/daily');
      setDailyData(res);
    } catch {
      // Non-blocking on transient network hiccup
    }
  }, []);

  useEffect(() => {
    loadDailyMissions();
  }, [loadDailyMissions]);

  const handleClaimMission = async (code: DailyMissionItem['code']) => {
    if (claimingCode) return;
    setClaimingCode(code);
    setClaimNotice(null);
    try {
      const res = await apiRequest<{
        rewardCoins: number;
        rewardXp: number;
        leveledUp: boolean;
        newLevel: number;
      }>('/api/missions/daily/claim', {
        method: 'POST',
        body: { missionCode: code },
      });
      soundFx.phasePass(playerState?.user.soundEnabled ?? true);
      setClaimNotice(
        `+${res.rewardCoins} moedas e +${res.rewardXp} XP resgatados${
          res.leveledUp ? ` · Nível ${res.newLevel}!` : ''
        }`
      );
      await Promise.all([loadDailyMissions(), refreshProfile()]);
    } catch {
      // Ignore duplicate claim attempts gracefully
    } finally {
      setClaimingCode(null);
    }
  };

  if (!playerState) return null;
  const {
    user,
    chapter,
    xpToNextLevel,
    worldRank,
    specialtyCategory,
    activeSessionSummary,
  } = playerState;

  const trackMeta = EDUCATION_LEVEL_META[user.educationLevel || 'superior'];
  const xpPercent = Math.min(100, Math.round((user.xp / Math.max(1, xpToNextLevel)) * 100));
  const accuracy =
    user.totalAnswered > 0 ? Math.round((user.totalCorrect / user.totalAnswered) * 100) : 0;
  const firstName = user.displayName.split(' ')[0] || user.displayName;
  const streakDays = dailyData?.studyStreakDays ?? user.studyStreakDays ?? 0;
  const completedMissions = dailyData ? dailyData.missions.filter((m) => m.completed).length : 0;
  const totalMissions = dailyData?.missions.length || 4;
  const pendingErrors = playerState.pendingErrorsCount ?? 0;

  const viewingChapter =
    CAMPAIGN_CHAPTERS.find((c) => c.id === selectedChapterId) || CAMPAIGN_CHAPTERS[0];

  const chapterAnchor =
    viewingChapter.id === chapter.id
      ? Math.max(viewingChapter.startPhase, user.currentPhase - 4)
      : viewingChapter.startPhase;
  const visiblePhases = Array.from({ length: 12 }, (_, idx) => chapterAnchor + idx).filter(
    (p) => p <= viewingChapter.endPhase
  );

  return (
    <StaggerGroup className="space-y-4 sm:space-y-5 pb-8">
      {/* Clean Focused Clinical Hero Card */}
      <RevealItem>
      <section className="kq-surface-elevated rounded-2xl p-4 sm:p-7">
        {/* Compact Identity + Streak Row */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/8">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
          >
            <PlayerAvatar
              characterClass={user.characterClass}
              avatarConfig={user.avatarConfig}
              name={user.displayName}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate group-hover:text-emerald-300 transition-colors">
                Olá, {firstName}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {trackMeta.shortLabel} · Nível {user.level}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {user.attributePoints > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('skills')}
                className="px-3 py-1.5 min-h-[36px] rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200 cursor-pointer whitespace-nowrap"
              >
                +{user.attributePoints} pts
              </button>
            )}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-amber-500/12 border border-amber-400/25 font-mono-num text-xs font-bold text-amber-300">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{streakDays}d</span>
            </div>
          </div>
        </div>

        {/* Main Phase Focus & Single Primary CTA */}
        <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-300 truncate">
              Capítulo {chapter.id} · {chapter.name}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-0.5">
              {activeSessionSummary
                ? 'Simulado em Andamento'
                : `Fase ${user.currentPhase.toLocaleString('pt-BR')} de 2.000`}
            </h1>
          </div>

          <button
            type="button"
            onClick={() =>
              activeSessionSummary
                ? onResumeActiveSession()
                : onStartMode('campaign', { phaseNumber: user.currentPhase })
            }
            className="kq-cta-primary w-full sm:w-auto min-h-[54px] px-7 py-3.5 rounded-xl text-white font-display font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{activeSessionSummary ? 'CONTINUAR SIMULADO' : 'CONTINUE SUA JORNADA'}</span>
          </button>
        </div>

        {/* Single Clean XP Progress Bar */}
        <div className="mt-5 pt-4 border-t border-white/8">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400">
              Progresso · Nível {user.level} ({user.title})
            </span>
            <span className="font-mono-num text-slate-200">
              {user.xp.toLocaleString('pt-BR')} / {xpToNextLevel.toLocaleString('pt-BR')} XP
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${xpPercent}%` }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300"
            />
          </div>
        </div>
      </section>
      </RevealItem>

      {/* Slim 3-Metric Strip (Essential Indicators Only) */}
      <RevealItem>
      <section className="rounded-2xl border border-white/10 bg-white/8 grid grid-cols-3 gap-px overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigate('rankings')}
          className="bg-[#07141c] hover:bg-[#0a1c26] p-3 sm:p-4 text-left transition-colors cursor-pointer"
        >
          <p className="text-[11px] text-slate-400">Ranking</p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-emerald-300 mt-0.5">
            #{worldRank}
          </p>
        </button>
        <div className="bg-[#07141c] p-3 sm:p-4">
          <p className="text-[11px] text-slate-400">Precisão</p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-white mt-0.5">
            {accuracy}%
          </p>
        </div>
        <div className="bg-[#07141c] p-3 sm:p-4">
          <p className="text-[11px] text-slate-400">Pontuação</p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-white mt-0.5 truncate">
            {user.totalScore.toLocaleString('pt-BR')}
          </p>
        </div>
      </section>
      </RevealItem>

      {/* Conditional High-Retention Hook: Specialist Challenge ONLY when unlocked */}
      {user.extraChallengePending && (
        <RevealItem>
        <button
          type="button"
          onClick={() => onStartMode('specialist_extra', { forceNew: true })}
          className="w-full rounded-2xl p-4 bg-gradient-to-r from-teal-500/20 to-emerald-500/15 border border-teal-400/40 hover:border-teal-300 text-left flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-teal-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-teal-200">Bônus Liberado · 1,75× Pontos</p>
              <p className="font-display text-sm font-bold text-white truncate">
                Desafio do Especialista ({specialtyCategory?.name || 'Enfermagem'})
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-teal-200 shrink-0" />
        </button>
        </RevealItem>
      )}

      {/* Compact Daily Hook Row: Dica Clínica do Dia + Collapsible Missions + Conditional Pending Errors Alert */}
      <RevealItem className="space-y-2.5">
        <DailyClinicalTipCard
          soundEnabled={user.soundEnabled}
          lastDailyTipReadDate={user.lastDailyTipReadDate}
          onStartDailyQuiz={() => onStartMode('daily', { forceNew: true })}
          onConfigureDailyAlert={() => onNavigate('profile')}
        />

        {dailyData && (
          <section className="kq-surface rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setMissionsExpanded((prev) => !prev)}
              className="w-full p-4 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/14 border border-amber-400/25 flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    Missões do Dia{' '}
                    <span className="font-mono-num text-emerald-300 font-semibold">
                      {completedMissions}/{totalMissions}
                    </span>
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {dailyData.unclaimedCount > 0
                      ? `${dailyData.unclaimedCount} recompensa(s) pronta(s) para resgatar`
                      : dailyData.studiedToday
                        ? `Ofensiva ativa · ${streakDays} dia(s) seguidos`
                        : 'Responda 1 questão hoje para manter sua ofensiva'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {dailyData.unclaimedCount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-200 whitespace-nowrap">
                    Resgatar
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    missionsExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            <AnimatePresence initial={false}>
              {missionsExpanded && (
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="border-t border-white/8 p-4 space-y-2.5 overflow-hidden"
                >
                  {claimNotice && (
                    <div className="p-3 rounded-xl bg-emerald-500/14 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
                      <Gift className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>{claimNotice}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {dailyData.missions.map((m) => {
                      const pct = Math.min(
                        100,
                        Math.round((m.progress / Math.max(1, m.target)) * 100)
                      );
                      return (
                        <div
                          key={m.code}
                          className="p-3.5 rounded-xl bg-[#06141c] border border-white/8 flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-white">{m.title}</p>
                            <span className="font-mono-num text-[11px] text-amber-300 shrink-0">
                              +{m.rewardCoins} · +{m.rewardXp} XP
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    m.completed ? 'bg-emerald-400' : 'bg-teal-400'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                            {m.claimed ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Resgatada
                              </span>
                            ) : m.completed ? (
                              <button
                                type="button"
                                disabled={claimingCode === m.code}
                                onClick={() => handleClaimMission(m.code)}
                                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shrink-0"
                              >
                                {claimingCode === m.code ? '...' : 'Resgatar'}
                              </button>
                            ) : (
                              <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                                {m.progress}/{m.target}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )}

        {/* Conditional Pending Errors Quick Review Bar */}
        {pendingErrors > 0 && (
          <button
            type="button"
            onClick={() => onOpenStudyTab('notebook')}
            className="w-full kq-surface hover:border-amber-400/40 rounded-2xl p-3.5 sm:p-4 min-h-[56px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-400/25 flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  Revisar{' '}
                  <span className="font-mono-num text-amber-300">
                    {pendingErrors} {pendingErrors === 1 ? 'erro pendente' : 'erros pendentes'}
                  </span>
                </p>
                <p className="text-xs text-slate-400 truncate">
                  Transforme seus erros em acertos na prova
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
          </button>
        )}
      </RevealItem>

      {/* Clean Segmented Switcher: Modos de Simulado vs Mapa · 2.000 Fases */}
      <RevealItem>
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#07141c] border border-white/8">
            <button
              type="button"
              onClick={() => setActiveSection('modes')}
              className={`px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'modes'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Modos Rápidos
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('map')}
              className={`px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'map'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Mapa · 2.000 Fases
            </button>
          </div>

          <span className="font-mono-num text-xs text-slate-500 hidden sm:inline">
            45s por questão
          </span>
        </div>

        <SubTabTransition tabKey={activeSection}>
            {activeSection === 'modes' ? (
              <StaggerGroup fast className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                {[
                  {
                    mode: 'daily' as GameMode,
                    title: 'Simulado Diário',
                    desc: '5 questões oficiais do dia',
                    icon: Calendar,
                    accent: 'text-cyan-400',
                  },
                  {
                    mode: 'challenge' as GameMode,
                    title: 'Plantão Relâmpago',
                    desc: '6 questões · +20% pts',
                    icon: Timer,
                    accent: 'text-amber-400',
                  },
                  {
                    mode: 'survival' as GameMode,
                    title: 'Plantão Crítico',
                    desc: 'Até o primeiro erro',
                    icon: Flame,
                    accent: 'text-rose-400',
                  },
                  {
                    mode: 'competitive' as GameMode,
                    title: 'Banca Elite',
                    desc: 'FGV / Cebraspe · 1,25×',
                    icon: Stethoscope,
                    accent: 'text-emerald-400',
                  },
                  {
                    mode: 'specialist_mode' as GameMode,
                    title: 'Especialista',
                    desc: specialtyCategory?.name || 'Sua área clínica',
                    icon: BookOpen,
                    accent: 'text-teal-400',
                  },
                  {
                    mode: 'tournament' as GameMode,
                    title: 'Torneios',
                    desc: 'Prêmios em moedas e XP',
                    icon: Trophy,
                    accent: 'text-amber-300',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <RevealItem key={item.mode} subtle>
                    <button
                      type="button"
                      onClick={() =>
                        item.mode === 'tournament'
                          ? onNavigate('progress')
                          : onStartMode(item.mode, { forceNew: true })
                      }
                      className="w-full h-full kq-surface hover:border-emerald-400/35 active:scale-[0.98] sm:hover:-translate-y-0.5 rounded-2xl p-3.5 sm:p-5 text-left transition-all cursor-pointer flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3.5 group"
                    >
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/4 border border-white/8 flex items-center justify-center shrink-0">
                        <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${item.accent}`} />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-display text-[13px] sm:text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 leading-snug line-clamp-2">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                    </RevealItem>
                  );
                })}
              </StaggerGroup>
            ) : (
              <div className="kq-surface rounded-2xl p-4 sm:p-6">
                {/* Chapter Selector Strip */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-4">
                  {CAMPAIGN_CHAPTERS.map((chap) => {
                    const active = chap.id === viewingChapter.id;
                    const unlocked = user.currentPhase >= chap.startPhase;
                    return (
                      <button
                        key={chap.id}
                        type="button"
                        onClick={() => setSelectedChapterId(chap.id)}
                        className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : unlocked
                              ? 'bg-[#081720] text-slate-200 border-white/10 hover:border-emerald-400/35'
                              : 'bg-[#051017] text-slate-500 border-white/6'
                        }`}
                      >
                        {chap.id}. {chap.name}
                      </button>
                    );
                  })}
                </div>

                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Fases {viewingChapter.startPhase}–{viewingChapter.endPhase} ·{' '}
                    {viewingChapter.questionsPerPhase} questões/fase
                  </span>
                  <span className="font-mono-num">
                    Mínimo {viewingChapter.minCorrectToPass} acertos
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {visiblePhases.map((phaseNum) => {
                    const isCompleted = phaseNum < user.currentPhase;
                    const isCurrent = phaseNum === user.currentPhase;
                    const isLocked = phaseNum > user.currentPhase;
                    return (
                      <button
                        key={phaseNum}
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          onStartMode('campaign', { phaseNumber: phaseNum, forceNew: true })
                        }
                        className={`p-3 rounded-xl border text-left transition-all min-h-[68px] flex flex-col justify-between ${
                          isCurrent
                            ? 'bg-emerald-500/18 border-emerald-400 text-white cursor-pointer'
                            : isCompleted
                              ? 'bg-teal-500/10 border-teal-500/30 text-teal-100 hover:border-teal-400 cursor-pointer'
                              : 'bg-[#051017]/80 border-white/6 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-num text-xs font-bold">#{phaseNum}</span>
                          {isLocked ? (
                            <Lock className="w-3.5 h-3.5 text-slate-600" />
                          ) : isCompleted ? (
                            <Award className="w-3.5 h-3.5 text-teal-400" />
                          ) : (
                            <Zap className="w-3.5 h-3.5 text-emerald-400" />
                          )}
                        </div>
                        <span className="text-[11px] font-medium">
                          {isCurrent ? 'Atual' : isCompleted ? 'Concluída' : 'Bloqueada'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
        </SubTabTransition>
      </section>
      </RevealItem>
    </StaggerGroup>
  );
}
