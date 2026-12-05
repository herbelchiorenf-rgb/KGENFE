import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Filter,
  Flame,
  Lightbulb,
  Music,
  Play,
  RotateCcw,
  Share2,
  Shield,
  SkipForward,
  Sparkles,
  Star,
  Stethoscope,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { getQuestionVisual } from '../lib/questionVisuals.ts';
import { soundFx } from '../lib/sound.ts';
import { useAmbientMusic } from '../lib/ambientMusic.ts';
import {
  EDUCATION_LEVEL_META,
  QUESTION_LEVEL_LABELS,
  SKILLS_CATALOG,
  SPECIALIST_ARENA_URL,
  type GameMode,
  type GuestsPollResult,
  type QuestionEducationLevel,
} from '../shared/gameData.ts';
import { ShareableCardModal, type ShareCardPayload } from './ShareableCardModal.tsx';

export interface ActiveMatchPayload {
  session: {
    id: string;
    mode: GameMode;
    phaseNumber: number | null;
    tournamentId: number | null;
    duelId?: number | null;
    duelCode?: string | null;
    duelTitle?: string | null;
    teamBattleId?: number | null;
    teamBattleCode?: string | null;
    teamBattleTitle?: string | null;
    sessionScore: number;
    sessionXp: number;
    sessionCoins: number;
    correctCount: number;
    answeredCount: number;
    totalQuestions: number;
    streakInSession: number;
  };
  question: {
    id: number;
    index: number;
    totalQuestions: number;
    statement: string;
    categoryId: number;
    categorySlug?: string;
    categoryName: string;
    categoryAccent: string;
    subcategory: string;
    difficulty: string;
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
    eliminatedOptions?: string[];
    hint: string | null;
    hintReference?: string | null;
    shieldActive: boolean;
    xpMultiplierActive: boolean;
    secondChanceArmed: boolean;
    isSpecialistRound: boolean;
    isFavorite?: boolean;
    lifelines?: {
      cardsAvailable: boolean;
      cardsDrawnCount: number | null;
      cardsCardLabel: string | null;
      guestsAvailable: boolean;
      guestsPoll: GuestsPollResult | null;
      skipsRemaining: number;
    };
  };
}

interface AnswerFeedback {
  isCorrect: boolean;
  timedOut: boolean;
  correctOption: string | null;
  explanation: string | null;
  referenceSource: string | null;
  pointsAwarded: number;
  xpAwarded: number;
  coinsAwarded: number;
  phaseBonusPoints?: number;
  sessionCompleted: boolean;
  passedPhase: boolean;
  leveledUp: boolean;
  newLevel: number;
  newTitle?: string;
  extraChallengeUnlocked: boolean;
  bonusSkillChargeGranted?: string | null;
  addedToErrorNotebook?: boolean;
  masteredFromErrorNotebook?: boolean;
  studyStreakDays?: number;
  newlyUnlockedAchievements: Array<{ id: number; name: string; rewardCoins: number }>;
  sessionSummary: {
    sessionScore: number;
    sessionXp: number;
    sessionCoins: number;
    correctCount: number;
    answeredCount: number;
    totalQuestions: number;
  };
}

interface QuizArenaViewProps {
  initialData: ActiveMatchPayload;
  onExit: () => void;
  onStartNextPhase: (nextPhase: number) => void;
  onStartSpecialistExtra: () => void;
}

const MODE_LABELS: Record<string, string> = {
  campaign: 'Campanha de Enfermagem',
  specialist_extra: 'Desafio do Especialista',
  challenge: 'Plantão Relâmpago',
  specialist_mode: 'Modo Especialista',
  survival: 'Plantão Crítico',
  daily: 'Simulado Diário',
  competitive: 'Banca Elite',
  tournament: 'Torneio Oficial',
  error_review: 'Revisão de Erros',
  favorites_review: 'Treino de Favoritas',
  custom_board: 'Simulado por Banca',
  friend_duel: 'Desafio 1×1',
  team_battle: 'Batalha entre Equipes',
};

const SKILL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  eliminate: Filter,
  extra_time: Clock,
  expert_hint: Lightbulb,
  shield: Shield,
  second_chance: RotateCcw,
  xp_boost: Zap,
};

export function QuizArenaView({
  initialData,
  onExit,
  onStartNextPhase,
  onStartSpecialistExtra,
}: QuizArenaViewProps) {
  const { playerState, refreshProfile } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [soundEnabled, setSoundEnabled] = useState(playerState?.user.soundEnabled ?? true);
  const bgMusic = useAmbientMusic();
  const [session, setSession] = useState(initialData.session);
  const [question, setQuestion] = useState(initialData.question);
  const [timeLeft, setTimeLeft] = useState(initialData.question.remainingSeconds);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [questionOutcomes, setQuestionOutcomes] = useState<Record<number, 'correct' | 'wrong'>>(
    {}
  );
  const [secondChanceNotice, setSecondChanceNotice] = useState<string | null>(null);
  const [skillError, setSkillError] = useState<string | null>(null);
  const [activatingSkill, setActivatingSkill] = useState<string | null>(null);
  const [activatingLifeline, setActivatingLifeline] = useState<'cards' | 'guests' | 'skip' | null>(
    null
  );
  const [togglingFavorite, setTogglingFavorite] = useState(false);
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(null);
  const [activatingSpecialistHint, setActivatingSpecialistHint] = useState(false);
  const [localAttributePoints, setLocalAttributePoints] = useState(
    playerState?.user.attributePoints ?? 0
  );
  const [localSkills, setLocalSkills] = useState(playerState?.skills || []);
  const [showSpecialistIntro, setShowSpecialistIntro] = useState(
    initialData.session.mode === 'specialist_extra' && initialData.question.index === 0
  );

  const isOptionEliminated = useCallback(
    (opt: string) => {
      if (question.eliminatedOption === opt) return true;
      return Boolean(question.eliminatedOptions?.includes(opt));
    },
    [question.eliminatedOption, question.eliminatedOptions]
  );

  const timeoutSentRef = useRef(false);
  const arenaTopRef = useRef<HTMLDivElement | null>(null);
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (playerState?.skills) {
      setLocalSkills(playerState.skills);
    }
    if (playerState?.user) {
      setLocalAttributePoints(playerState.user.attributePoints);
      setSoundEnabled(playerState.user.soundEnabled);
    }
  }, [playerState?.skills, playerState?.user]);

  useEffect(() => {
    if (!showSpecialistIntro) return;
    soundFx.specialistIntro(soundEnabled);
    const t = setTimeout(() => setShowSpecialistIntro(false), 2400);
    return () => clearTimeout(t);
  }, [showSpecialistIntro, soundEnabled]);

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) soundFx.reveal(true);
    try {
      await apiRequest('/api/profile', {
        method: 'PATCH',
        body: { soundEnabled: next },
      });
    } catch {
      // Local mute state remains responsive even on transient network hiccup
    }
  };

  const handleSubmitOption = useCallback(
    async (opt: 'A' | 'B' | 'C' | 'D' | 'TIMEOUT') => {
      if (submitting || feedback || showSummary) return;
      setSubmitting(true);
      setSelectedOpt(opt);
      setSkillError(null);

      try {
        const res = await apiRequest<any>(`/api/sessions/${session.id}/answer`, {
          method: 'POST',
          body: { selectedOption: opt },
        });

        if (res.secondChanceTriggered) {
          soundFx.skill(soundEnabled);
          setQuestion((prev) => ({
            ...prev,
            eliminatedOption: res.eliminatedWrongOption,
            eliminatedOptions:
              res.eliminatedOptions ||
              Array.from(
                new Set([...(prev.eliminatedOptions || []), res.eliminatedWrongOption].filter(Boolean))
              ),
            secondChanceArmed: false,
          }));
          setTimeLeft((prev) => prev + 5);
          setSelectedOpt(null);
          setSecondChanceNotice(
            `Segunda Checagem ativada! Alternativa ${res.eliminatedWrongOption} descartada e +5s adicionados.`
          );
          setSubmitting(false);
          return;
        }

        setSecondChanceNotice(null);
        setFeedback(res);
        setQuestionOutcomes((prev) => ({
          ...prev,
          [question.index]: res.isCorrect ? 'correct' : 'wrong',
        }));
        setSession((prev) => ({
          ...prev,
          sessionScore: res.sessionSummary.sessionScore,
          sessionXp: res.sessionSummary.sessionXp,
          sessionCoins: res.sessionSummary.sessionCoins,
          correctCount: res.sessionSummary.correctCount,
          answeredCount: res.sessionSummary.answeredCount,
          streakInSession: res.isCorrect
            ? prev.streakInSession + 1
            : question.shieldActive
              ? prev.streakInSession
              : 0,
        }));

        if (res.timedOut) soundFx.timeout(soundEnabled);
        else if (res.isCorrect) soundFx.correct(soundEnabled);
        else soundFx.wrong(soundEnabled);

        if (res.leveledUp) {
          setTimeout(() => soundFx.levelUp(soundEnabled), 260);
        }

        // Gently ensure feedback card is comfortably visible on smaller screens
        setTimeout(() => {
          feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 120);

        await refreshProfile();
      } catch (err: any) {
        setSkillError(err.message || 'Erro ao validar resposta.');
        setSelectedOpt(null);
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitting,
      feedback,
      showSummary,
      session.id,
      soundEnabled,
      refreshProfile,
      question.index,
      question.shieldActive,
    ]
  );

  const handleRevealOptions = useCallback(async () => {
    if (revealing || question.optionsRevealed || feedback || showSummary) return;
    setRevealing(true);
    setSkillError(null);
    try {
      const res = await apiRequest<{ question: ActiveMatchPayload['question'] }>(
        `/api/sessions/${session.id}/reveal`,
        { method: 'POST' }
      );
      if (res.question) {
        timeoutSentRef.current = false;
        soundFx.reveal(soundEnabled);
        setQuestion(res.question);
        setTimeLeft(res.question.remainingSeconds);
      }
    } catch (err: any) {
      setSkillError(err.message || 'Erro ao revelar alternativas.');
    } finally {
      setRevealing(false);
    }
  }, [revealing, question.optionsRevealed, feedback, showSummary, session.id, soundEnabled]);

  const handleAdvance = useCallback(async () => {
    if (!feedback || advancing) return;
    if (feedback.sessionCompleted) {
      if (feedback.passedPhase || session.mode !== 'campaign') {
        soundFx.phasePass(soundEnabled);
      }
      setShowSummary(true);
      arenaTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setAdvancing(true);
    try {
      const nextRes = await apiRequest<{
        sessionCompleted: boolean;
        question: ActiveMatchPayload['question'] | null;
      }>(`/api/sessions/${session.id}/next`);
      if (nextRes.sessionCompleted || !nextRes.question) {
        if (feedback.passedPhase || session.mode !== 'campaign') {
          soundFx.phasePass(soundEnabled);
        }
        setShowSummary(true);
        return;
      }
      timeoutSentRef.current = false;
      setQuestion(nextRes.question);
      setTimeLeft(nextRes.question.remainingSeconds);
      setSelectedOpt(null);
      setFeedback(null);
      setSecondChanceNotice(null);
      setSkillError(null);
      arenaTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err: any) {
      setSkillError(err.message || 'Erro ao carregar próxima questão.');
    } finally {
      setAdvancing(false);
    }
  }, [feedback, advancing, session.id, session.mode, soundEnabled]);

  // Countdown timer — starts ONLY after player clicks "Responder"
  useEffect(() => {
    if (
      showSpecialistIntro ||
      !question.optionsRevealed ||
      feedback ||
      showSummary ||
      submitting
    ) {
      return;
    }
    if (timeLeft <= 0) {
      if (!timeoutSentRef.current) {
        timeoutSentRef.current = true;
        handleSubmitOption('TIMEOUT');
      }
      return;
    }
    if (timeLeft <= 5 && timeLeft > 0) {
      soundFx.tick(soundEnabled);
    }
    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [
    timeLeft,
    showSpecialistIntro,
    question.optionsRevealed,
    feedback,
    showSummary,
    submitting,
    soundEnabled,
    handleSubmitOption,
  ]);

  // Fluid Keyboard Controls: Enter/Space to reveal or advance; A-D / 1-4 to answer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (showSpecialistIntro) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setShowSpecialistIntro(false);
        }
        return;
      }
      if (showSummary && feedback) {
        if (e.key === 'Enter' && session.mode === 'campaign') {
          e.preventDefault();
          const nextPhase = Math.min(2000, (session.phaseNumber || 1) + 1);
          onStartNextPhase(feedback.passedPhase ? nextPhase : session.phaseNumber || 1);
        }
        return;
      }
      if (submitting || advancing) return;

      if (feedback) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleAdvance();
        }
        return;
      }

      if (!question.optionsRevealed) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleRevealOptions();
        }
        return;
      }

      const map: Record<string, 'A' | 'B' | 'C' | 'D'> = {
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
        a: 'A',
        b: 'B',
        c: 'C',
        d: 'D',
      };
      const opt = map[e.key.toLowerCase()];
      if (opt && !isOptionEliminated(opt)) {
        handleSubmitOption(opt);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSpecialistIntro,
    question.optionsRevealed,
    feedback,
    showSummary,
    submitting,
    advancing,
    isOptionEliminated,
    session.mode,
    session.phaseNumber,
    handleSubmitOption,
    handleRevealOptions,
    handleAdvance,
    onStartNextPhase,
  ]);

  const handleUseSkill = async (skillCode: string) => {
    if (feedback || submitting || activatingSkill) return;
    setActivatingSkill(skillCode);
    setSkillError(null);
    try {
      const res = await apiRequest<{
        skillCode: string;
        remainingCharges: number;
        effect: Record<string, any>;
      }>(`/api/sessions/${session.id}/skill`, {
        method: 'POST',
        body: { skillCode },
      });

      soundFx.skill(soundEnabled);
      setLocalSkills((prev) =>
        prev.map((s) => (s.skillCode === skillCode ? { ...s, charges: res.remainingCharges } : s))
      );

      if (res.effect.eliminatedOption || res.effect.eliminatedOptions) {
        setQuestion((prev) => ({
          ...prev,
          eliminatedOption: res.effect.eliminatedOption || prev.eliminatedOption,
          eliminatedOptions:
            res.effect.eliminatedOptions ||
            Array.from(
              new Set(
                [...(prev.eliminatedOptions || []), res.effect.eliminatedOption].filter(Boolean)
              )
            ),
        }));
      }
      if (res.effect.addedSeconds) {
        setTimeLeft((prev) => prev + Number(res.effect.addedSeconds));
      }
      if (res.effect.hint) {
        setQuestion((prev) => ({
          ...prev,
          hint: res.effect.hint,
          hintReference: res.effect.hintReference || prev.hintReference,
        }));
      }
      if (res.effect.shieldActive) {
        setQuestion((prev) => ({ ...prev, shieldActive: true }));
      }
      if (res.effect.secondChanceArmed) {
        setQuestion((prev) => ({ ...prev, secondChanceArmed: true }));
      }
      if (res.effect.xpMultiplierActive) {
        setQuestion((prev) => ({ ...prev, xpMultiplierActive: true }));
      }
    } catch (err: any) {
      setSkillError(err.message || 'Não foi possível usar habilidade.');
    } finally {
      setActivatingSkill(null);
    }
  };

  const handleActivateSpecialistHint = async () => {
    if (feedback || submitting || activatingSpecialistHint || question.hint) return;
    setActivatingSpecialistHint(true);
    setSkillError(null);
    try {
      const res = await apiRequest<{
        hint: string;
        hintReference: string | null;
        clinicalTheme: string;
        costAttributePoints: number;
        remainingAttributePoints: number;
      }>(`/api/sessions/${session.id}/specialist-hint`, {
        method: 'POST',
      });

      soundFx.skill(soundEnabled);
      setLocalAttributePoints(res.remainingAttributePoints);
      setQuestion((prev) => ({
        ...prev,
        hint: res.hint,
        hintReference: res.hintReference,
      }));
      await refreshProfile();
    } catch (err: any) {
      setSkillError(err.message || 'Não foi possível ativar a Dica de Especialista.');
    } finally {
      setActivatingSpecialistHint(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (togglingFavorite) return;
    setTogglingFavorite(true);
    try {
      const res = await apiRequest<{ isFavorite: boolean }>('/api/notebook/favorite', {
        method: 'POST',
        body: { questionId: question.id },
      });
      setQuestion((prev) => ({ ...prev, isFavorite: res.isFavorite }));
      soundFx.reveal(soundEnabled);
    } catch (err: any) {
      setSkillError(err.message || 'Não foi possível atualizar favorita.');
    } finally {
      setTogglingFavorite(false);
    }
  };

  const handleUseLifeline = async (type: 'cards' | 'guests' | 'skip') => {
    if (feedback || submitting || activatingLifeline) return;
    setActivatingLifeline(type);
    setSkillError(null);
    try {
      const res = await apiRequest<any>(`/api/sessions/${session.id}/lifeline`, {
        method: 'POST',
        body: { type },
      });

      if (res.type === 'cards') {
        soundFx.skill(soundEnabled);
        setQuestion((prev) => ({
          ...prev,
          eliminatedOption: res.eliminatedOptions?.[0] || prev.eliminatedOption,
          eliminatedOptions: res.eliminatedOptions || prev.eliminatedOptions,
          lifelines: {
            cardsAvailable: false,
            cardsDrawnCount: res.cardDrawn,
            cardsCardLabel: res.cardLabel,
            guestsAvailable: prev.lifelines?.guestsAvailable ?? true,
            guestsPoll: prev.lifelines?.guestsPoll ?? null,
            skipsRemaining: prev.lifelines?.skipsRemaining ?? 3,
          },
        }));
      } else if (res.type === 'guests') {
        soundFx.skill(soundEnabled);
        setQuestion((prev) => ({
          ...prev,
          lifelines: {
            cardsAvailable: prev.lifelines?.cardsAvailable ?? true,
            cardsDrawnCount: prev.lifelines?.cardsDrawnCount ?? null,
            cardsCardLabel: prev.lifelines?.cardsCardLabel ?? null,
            guestsAvailable: false,
            guestsPoll: res.poll,
            skipsRemaining: prev.lifelines?.skipsRemaining ?? 3,
          },
        }));
      } else if (res.type === 'skip' && res.question) {
        soundFx.reveal(soundEnabled);
        timeoutSentRef.current = false;
        setQuestion(res.question);
        setTimeLeft(res.question.remainingSeconds);
        setSelectedOpt(null);
        setSecondChanceNotice(null);
        arenaTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err: any) {
      setSkillError(err.message || 'Não foi possível acionar esta ajuda.');
    } finally {
      setActivatingLifeline(null);
    }
  };

  const equippedSkills = SKILLS_CATALOG.map((def) => {
    const owned = localSkills.find((s) => s.skillCode === def.code);
    return {
      ...def,
      unlocked: owned?.unlocked ?? false,
      equipped: owned?.equipped ?? false,
      charges: owned?.charges ?? 0,
    };
  }).filter((s) => s.unlocked && s.equipped);

  const timerRatio = Math.max(
    0,
    Math.min(100, (timeLeft / Math.max(1, question.timerSeconds)) * 100)
  );
  const timerStateLabel = !question.optionsRevealed
    ? 'Leitura livre'
    : timeLeft <= 5
      ? 'Tempo crítico'
      : timeLeft <= 12
        ? 'Atenção'
        : 'Em andamento';

  // Specialist Challenge Intro Overlay
  if (showSpecialistIntro) {
    return (
      <div className="min-h-[72vh] relative rounded-3xl overflow-hidden border border-teal-400/35 flex items-center justify-center p-6">
        <img
          src={SPECIALIST_ARENA_URL}
          alt="Desafio do Especialista em Enfermagem"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#040c11]/82 backdrop-blur-xs" />
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 text-center max-w-lg"
        >
          <Sparkles className="w-10 h-10 text-emerald-300 mx-auto mb-4" />
          <p className="text-xs font-semibold tracking-wide text-teal-300">
            Rodada Extra Especial
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-2">
            Desafio do Especialista
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-200 leading-relaxed">
            Disciplina: <strong>{question.categoryName}</strong> · Pontuação 1,75× · Bônus de XP e
            recarga de habilidade
          </p>
          <button
            onClick={() => setShowSpecialistIntro(false)}
            className="kq-cta-primary mt-6 px-7 py-3 min-h-[48px] rounded-xl text-white font-semibold text-sm cursor-pointer active:scale-[0.98] transition-all"
          >
            Iniciar Rodada
          </button>
        </motion.div>
      </div>
    );
  }

  // Final Session Summary Screen
  if (showSummary && feedback) {
    const isCampaign = session.mode === 'campaign';
    const nextPhase = Math.min(2000, (session.phaseNumber || 1) + 1);
    const sessionAccuracy =
      feedback.sessionSummary.totalQuestions > 0
        ? Math.round(
            (feedback.sessionSummary.correctCount / feedback.sessionSummary.totalQuestions) * 100
          )
        : 0;

    return (
      <motion.div
        ref={arenaTopRef}
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-2xl mx-auto kq-surface-elevated rounded-3xl p-6 sm:p-8 text-center"
      >
        <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-emerald-500/15 border border-emerald-400/30 mb-4">
          {feedback.passedPhase || !isCampaign ? (
            <Trophy className="w-8 h-8 text-emerald-300" />
          ) : (
            <AlertTriangle className="w-8 h-8 text-amber-400" />
          )}
        </div>

        <p className="text-xs font-semibold text-emerald-400">
          {MODE_LABELS[session.mode] || session.mode}
          {session.phaseNumber ? ` · Fase ${session.phaseNumber}` : ''}
        </p>

        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
          {isCampaign
            ? feedback.passedPhase
              ? `Fase ${session.phaseNumber} Aprovada`
              : `Fase ${session.phaseNumber} Não Aprovada`
            : session.mode === 'specialist_extra'
              ? feedback.passedPhase
                ? 'Desafio do Especialista Dominado'
                : 'Desafio do Especialista Encerrado'
              : 'Simulado Concluído'}
        </h2>

        <p className="mt-2 text-sm text-slate-300">
          {isCampaign && !feedback.passedPhase
            ? 'Revise os fundamentos clínicos e tente novamente com um novo caderno de questões.'
            : 'Desempenho auditado e registrado no seu histórico clínico.'}
        </p>

        {/* Visual Session Accuracy Progress Bar */}
        <div className="mt-5 max-w-md mx-auto">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400">Aproveitamento no Simulado</span>
            <span className="font-mono-num font-bold text-emerald-300">{sessionAccuracy}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/8 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${sessionAccuracy}%` }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full ${
                sessionAccuracy >= 60
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                  : 'bg-amber-400'
              }`}
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
            <p className="text-xs text-slate-400">Acertos</p>
            <p className="font-mono-num text-xl font-bold text-white mt-0.5">
              {feedback.sessionSummary.correctCount}/{feedback.sessionSummary.totalQuestions}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
            <p className="text-xs text-slate-400">Pontuação</p>
            <p className="font-mono-num text-xl font-bold text-emerald-300 mt-0.5">
              +{feedback.sessionSummary.sessionScore.toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
            <p className="text-xs text-slate-400">Experiência</p>
            <p className="font-mono-num text-xl font-bold text-teal-300 mt-0.5">
              +{feedback.sessionSummary.sessionXp} XP
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
            <p className="text-xs text-slate-400">Moedas</p>
            <p className="font-mono-num text-xl font-bold text-amber-300 mt-0.5">
              +{feedback.sessionSummary.sessionCoins}
            </p>
          </div>
        </div>

        {feedback.bonusSkillChargeGranted && (
          <div className="mt-4 p-3 rounded-xl bg-teal-500/15 border border-teal-400/30 text-sm text-teal-200">
            Recompensa clínica: +1 carga extra adicionada ao seu kit de habilidades!
          </div>
        )}

        {(feedback.extraChallengeUnlocked || playerState?.user.extraChallengePending) &&
          session.mode !== 'specialist_extra' && (
            <div className="mt-5 p-4 rounded-2xl bg-teal-600/20 border border-teal-400/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
              <div>
                <p className="text-xs font-semibold text-teal-300">Desbloqueio Automático</p>
                <p className="text-sm font-semibold text-white">
                  Desafio do Especialista liberado! (Pontuação 1,75×)
                </p>
              </div>
              <button
                onClick={onStartSpecialistExtra}
                className="px-4 py-2.5 min-h-[42px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Iniciar Desafio Extra
              </button>
            </div>
          )}

        <div className="mt-7 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
          <button
            onClick={onExit}
            className="px-5 py-3 min-h-[46px] rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-slate-200 text-sm font-semibold cursor-pointer transition-colors"
          >
            {session.mode === 'friend_duel' || session.mode === 'team_battle'
              ? 'Ver Placar do Desafio'
              : 'Voltar ao Painel'}
          </button>

          <button
            type="button"
            onClick={() => {
              const u = playerState?.user;
              const pct = Math.round(
                (feedback.sessionSummary.correctCount /
                  Math.max(1, feedback.sessionSummary.totalQuestions)) *
                  100
              );
              const modeTitle = MODE_LABELS[session.mode] || session.mode;
              const shareUrl = session.duelCode
                ? `${window.location.origin}/?duelo=${session.duelCode}`
                : session.teamBattleCode
                  ? `${window.location.origin}/?batalha=${session.teamBattleCode}`
                  : window.location.origin;
              setSharePayload({
                kicker: `Resultado · ${modeTitle}`,
                headline:
                  session.duelTitle ||
                  session.teamBattleTitle ||
                  `${feedback.sessionSummary.correctCount}/${feedback.sessionSummary.totalQuestions} Acertos (${pct}%)`,
                subtitle: `Concluí ${modeTitle} no Knowledge Quest Enfermagem com +${feedback.sessionSummary.sessionScore.toLocaleString('pt-BR')} pontos!`,
                accentHex: '#10B981',
                playerName: u?.displayName || 'Candidato',
                playerHandle: `@${u?.username || 'enfermagem'}`,
                playerTrack: EDUCATION_LEVEL_META[u?.educationLevel || 'superior'].shortLabel,
                metrics: [
                  {
                    label: 'Acertos',
                    value: `${feedback.sessionSummary.correctCount}/${feedback.sessionSummary.totalQuestions}`,
                  },
                  { label: 'Precisão', value: `${pct}%` },
                  {
                    label: 'Pontuação',
                    value: `+${feedback.sessionSummary.sessionScore.toLocaleString('pt-BR')}`,
                  },
                  { label: 'XP Ganho', value: `+${feedback.sessionSummary.sessionXp}` },
                ],
                shareText: session.duelCode
                  ? `Acabei de fazer ${feedback.sessionSummary.correctCount}/${feedback.sessionSummary.totalQuestions} (${feedback.sessionSummary.sessionScore} pts) no Desafio 1×1 "${session.duelTitle || ''}"! Entra pelo código ${session.duelCode} para comparar placares:`
                  : session.teamBattleCode
                    ? `Somei +${feedback.sessionSummary.sessionScore} pts pela minha equipe na Batalha "${session.teamBattleTitle || ''}"! Código ${session.teamBattleCode}:`
                    : `Fiz ${feedback.sessionSummary.correctCount}/${feedback.sessionSummary.totalQuestions} (${pct}%) no ${modeTitle} do Knowledge Quest Enfermagem!`,
                shareUrl,
              });
            }}
            className="px-5 py-3 min-h-[46px] rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>Compartilhar Resultado</span>
          </button>

          {isCampaign && (
            <button
              onClick={() =>
                onStartNextPhase(feedback.passedPhase ? nextPhase : session.phaseNumber || 1)
              }
              className="kq-cta-primary px-6 py-3 min-h-[46px] rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
            >
              <span>
                {feedback.passedPhase ? `Avançar para Fase ${nextPhase}` : 'Tentar Novamente'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <ShareableCardModal payload={sharePayload} onClose={() => setSharePayload(null)} />
      </motion.div>
    );
  }

  const questionVisual = getQuestionVisual(question);

  // Active Question Arena
  const options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> = question.optionsRevealed
    ? [
        { key: 'A', text: question.optionA || '' },
        { key: 'B', text: question.optionB || '' },
        { key: 'C', text: question.optionC || '' },
        { key: 'D', text: question.optionD || '' },
      ]
    : [];

  return (
    <div ref={arenaTopRef} className="max-w-3xl mx-auto pb-8">
      {/* Sticky Mobile Clinical HUD Bar + Progress Track */}
      <div className="sticky top-0 z-20 pt-safe -mx-3.5 px-3.5 pt-2.5 pb-2.5 mb-3.5 bg-[#03090d]/92 backdrop-blur-md border-b border-white/8 sm:static sm:mx-0 sm:px-0 sm:pt-0 sm:pb-0 sm:mb-5 sm:bg-transparent sm:backdrop-blur-none sm:border-0">
        <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-3.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              onClick={onExit}
              title="Sair (progresso salvo automaticamente)"
              aria-label="Sair do simulado"
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-[#07161e] border border-white/10 hover:border-emerald-400/35 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-emerald-400 font-semibold truncate">
                {MODE_LABELS[session.mode] || session.mode}
                {session.phaseNumber ? ` · Fase ${session.phaseNumber}` : ''}
              </p>
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-400 font-mono-num">
                <span>
                  Q{question.index + 1}/{question.totalQuestions}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-200">{session.sessionScore.toLocaleString('pt-BR')} pts</span>
                {session.streakInSession >= 2 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 inline-flex items-center gap-0.5 font-semibold">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      {session.streakInSession}×
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Quick Bookmark / Favorite Question Button */}
            <button
              type="button"
              disabled={togglingFavorite}
              onClick={handleToggleFavorite}
              title={question.isFavorite ? 'Remover das Favoritas' : 'Salvar nas Favoritas'}
              aria-label={question.isFavorite ? 'Remover das Favoritas' : 'Salvar nas Favoritas'}
              className={`w-11 h-11 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                question.isFavorite
                  ? 'bg-amber-500/18 border-amber-400/45 text-amber-300'
                  : 'bg-[#07161e] border-white/10 hover:border-amber-400/35 text-slate-300 hover:text-amber-200'
              }`}
            >
              <Star className={`w-4 h-4 ${question.isFavorite ? 'fill-current' : ''}`} />
            </button>

            {/* Quick Background Music Toggle directly in Arena HUD */}
            <button
              type="button"
              onClick={bgMusic.toggle}
              title={bgMusic.enabled ? 'Pausar música de fundo' : 'Ativar música de fundo'}
              aria-label={bgMusic.enabled ? 'Pausar música de fundo' : 'Ativar música de fundo'}
              className={`w-11 h-11 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                bgMusic.enabled
                  ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-[#07161e] border-white/10 hover:border-emerald-400/35 text-slate-500 hover:text-slate-300'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>

            {/* Quick Sound Toggle directly in Arena HUD */}
            <button
              type="button"
              onClick={handleToggleSound}
              title={soundEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
              aria-label={soundEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-[#07161e] border border-white/10 hover:border-emerald-400/35 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {/* Countdown Clock with explicit text state */}
            <div
              className={`px-2.5 sm:px-3.5 py-2 min-h-[44px] sm:min-h-[40px] rounded-xl border flex items-center gap-1.5 sm:gap-2 transition-colors ${
                !question.optionsRevealed
                  ? 'bg-[#081a22] border-white/12 text-slate-300'
                  : timeLeft <= 5
                    ? 'bg-rose-500/18 border-rose-500/50 text-rose-200'
                    : timeLeft <= 12
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                      : 'bg-[#081a22] border-emerald-400/25 text-white'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-sm sm:text-base font-bold">{timeLeft}s</span>
              <span className="hidden sm:inline text-[11px] opacity-85 whitespace-nowrap">
                · {timerStateLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Segmented Question Stepper Progress Track */}
        <div
          className="grid gap-1 sm:gap-1.5 mb-2"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, question.totalQuestions)}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: question.totalQuestions }).map((_, idx) => {
            const outcome = questionOutcomes[idx];
            const isCurrent = idx === question.index;
            const isPast = idx < question.index;
            return (
              <div
                key={idx}
                className={`h-1.5 rounded-full transition-colors duration-300 ${
                  outcome === 'correct'
                    ? 'bg-emerald-400'
                    : outcome === 'wrong'
                      ? 'bg-rose-400'
                      : isCurrent
                        ? 'bg-teal-300'
                        : isPast
                          ? 'bg-emerald-500/50'
                          : 'bg-white/10'
                }`}
              />
            );
          })}
        </div>

        {/* Smooth 45s Timer Progress Bar */}
        <div className="h-1 rounded-full bg-[#06141b] overflow-hidden">
          <div
            className={`h-full transition-[width,background-color] duration-700 ease-linear ${
              !question.optionsRevealed
                ? 'bg-slate-600'
                : timeLeft <= 5
                  ? 'bg-rose-500'
                  : timeLeft <= 12
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
            }`}
            style={{ width: `${timerRatio}%` }}
          />
        </div>
      </div>

      {/* Animated Question Card for Fluid Question-to-Question Flow */}
      <AnimatePresence mode="wait">
        <motion.div
          key={question.id}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`rounded-2xl p-4 sm:p-7 border ${
            question.isSpecialistRound
              ? 'bg-gradient-to-b from-[#0b2730]/95 to-[#06141c]/95 border-teal-400/40'
              : 'kq-surface-elevated'
          }`}
        >
          {/* Clean unboxed clinical metadata header */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400 mb-3 sm:mb-4">
            <div className="flex flex-wrap items-center gap-x-1.5 sm:gap-x-2 gap-y-1">
              <span className="font-semibold text-emerald-300">{question.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="text-teal-200 font-medium">{question.examBoard}</span>
              <span aria-hidden="true">·</span>
              <span className="hidden sm:inline">{QUESTION_LEVEL_LABELS[question.educationLevel] || 'Enfermagem'}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="text-slate-200 font-medium">{question.difficultyLabel}</span>
            </div>
            <span className="font-mono-num text-slate-300">
              Base {question.possibleBasePoints} pts
            </span>
          </div>

          {/* Active Buff Indicators (inline text, zero pill clutter) */}
          {(question.shieldActive || question.xpMultiplierActive || question.secondChanceArmed) && (
            <div className="mb-3.5 sm:mb-4 py-2 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex flex-wrap items-center gap-3">
              {question.shieldActive && <span>Escudo Clínico ativo</span>}
              {question.secondChanceArmed && <span>Segunda Checagem armada</span>}
              {question.xpMultiplierActive && <span>Plantão Dobrado (+50% XP) ativo</span>}
            </div>
          )}

          {/* Simple Contextual Clinical Illustration */}
          <div className="relative mb-4 sm:mb-5 h-24 sm:h-36 w-full rounded-xl overflow-hidden border border-white/8 bg-[#071720] flex items-center justify-center">
            <img
              src={questionVisual.src}
              alt={questionVisual.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071720]/75 via-transparent to-transparent" />
            <span className="pointer-events-none absolute bottom-2 left-3 text-[11px] font-medium text-slate-300/90 truncate max-w-[85%]">
              {question.subcategory}
            </span>
          </div>

          {/* Question Statement */}
          <h2 className="font-display text-[17px] sm:text-[1.4rem] font-semibold text-white leading-snug">
            {question.statement}
          </h2>

          {/* Specialist Hint Box if activated */}
          <AnimatePresence>
            {question.hint && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 p-4 rounded-xl bg-amber-500/10 border border-amber-400/35 text-sm text-amber-100"
              >
                <div className="flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-amber-300">
                      Dica de Especialista · {question.subcategory}
                    </p>
                    <p className="mt-1 text-sm text-amber-50 leading-relaxed">{question.hint}</p>
                    {question.hintReference && (
                      <p className="mt-1.5 text-xs text-amber-200/75">
                        Referência técnica: {question.hintReference}
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Specialist Clinical Hint Activator (consumes 1 Attribute Point) */}
          {!feedback && !question.hint && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl bg-[#06141c] border border-amber-400/20">
              <div className="flex items-center gap-2.5 min-w-0">
                <Lightbulb className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100">Dica de Especialista</p>
                  <p className="text-[11px] text-slate-400">
                    Pista técnica sobre <span className="text-slate-300">{question.subcategory}</span>{' '}
                    · Saldo:{' '}
                    <span className="font-mono-num text-amber-300">
                      {localAttributePoints} pt(s)
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={localAttributePoints < 1 || activatingSpecialistHint || submitting}
                onClick={handleActivateSpecialistHint}
                className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors shrink-0 whitespace-nowrap ${
                  localAttributePoints >= 1
                    ? 'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 cursor-pointer'
                    : 'bg-white/5 border border-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                {activatingSpecialistHint
                  ? 'Consultando...'
                  : localAttributePoints >= 1
                    ? 'Ativar (-1 pt atributo)'
                    : 'Sem pontos de atributo'}
              </button>
            </div>
          )}

          {secondChanceNotice && (
            <div className="mt-4 p-3.5 rounded-xl bg-teal-500/15 border border-teal-400/35 text-sm text-teal-100">
              {secondChanceNotice}
            </div>
          )}

          {skillError && (
            <div className="mt-4 p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-200">
              {skillError}
            </div>
          )}

          {/* Suporte de Plantão Output Panels (Triagem Rápida & Junta Clínica) */}
          <AnimatePresence>
            {question.lifelines?.cardsCardLabel && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 p-3.5 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-sm text-emerald-100 flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-300">
                    Triagem Rápida · Descarte Clínico
                  </p>
                  <p className="text-sm font-medium text-white">{question.lifelines.cardsCardLabel}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {question.lifelines?.guestsPoll && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 p-4 rounded-xl bg-[#071923] border border-cyan-400/30 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Junta Clínica · Consenso dos Preceptores</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                    const pct = question.lifelines?.guestsPoll?.[letter] ?? 0;
                    const maxPct = Math.max(
                      question.lifelines?.guestsPoll?.A ?? 0,
                      question.lifelines?.guestsPoll?.B ?? 0,
                      question.lifelines?.guestsPoll?.C ?? 0,
                      question.lifelines?.guestsPoll?.D ?? 0
                    );
                    const isTop = pct === maxPct && pct > 0;
                    return (
                      <div
                        key={letter}
                        className={`p-2.5 rounded-lg border text-center ${
                          isTop
                            ? 'bg-cyan-500/15 border-cyan-400/45 text-white'
                            : 'bg-[#051118] border-white/8 text-slate-300'
                        }`}
                      >
                        <span className="font-mono-num text-xs font-bold block">{letter}</span>
                        <div className="mt-1.5 h-1.5 rounded-full bg-white/8 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isTop ? 'bg-cyan-400' : 'bg-slate-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-xs font-semibold mt-1 block">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {question.lifelines.guestsPoll.preceptorsNote}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Responder Gate OR 4 Revealed Alternatives */}
          {!question.optionsRevealed ? (
            <div className="mt-7 pt-5 border-t border-white/8 flex flex-col items-center text-center gap-4">
              <p className="text-sm text-slate-400 max-w-md">
                Leia o caso clínico com calma. Ao apertar{' '}
                <strong className="text-slate-200">Responder</strong>, as 4 alternativas abrem e o
                cronômetro de{' '}
                <span className="font-mono-num text-emerald-300">{question.timerSeconds}s</span>{' '}
                inicia.
              </p>
              <button
                type="button"
                disabled={revealing}
                onClick={handleRevealOptions}
                className="kq-cta-primary w-full sm:w-auto min-w-[240px] min-h-[54px] px-8 py-3.5 rounded-xl text-white font-display font-bold text-base tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{revealing ? 'Abrindo alternativas...' : 'Responder'}</span>
              </button>
              <p className="hidden sm:block text-[11px] text-slate-500">
                Atalho rápido: pressione Enter ou Espaço
              </p>
            </div>
          ) : (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 space-y-2.5"
            >
              {options.map((opt) => {
                const isEliminated = isOptionEliminated(opt.key);
                const isSelected = selectedOpt === opt.key;
                const isCorrectChoice = feedback?.correctOption === opt.key;
                const isWrongSelected = feedback && isSelected && !feedback.isCorrect;

                let styleClass =
                  'bg-[#06151c] border-white/10 hover:border-emerald-400/55 hover:bg-[#0b232d] text-slate-100';
                if (isEliminated) {
                  styleClass =
                    'bg-[#050f14] border-white/5 text-slate-600 line-through opacity-45 cursor-not-allowed';
                } else if (feedback) {
                  if (isCorrectChoice) {
                    styleClass = 'bg-emerald-500/18 border-emerald-400 text-emerald-50';
                  } else if (isWrongSelected) {
                    styleClass = 'bg-rose-500/15 border-rose-400 text-rose-100';
                  } else {
                    styleClass = 'bg-[#061319] border-white/6 text-slate-400 opacity-65';
                  }
                } else if (isSelected) {
                  styleClass = 'bg-teal-600/25 border-teal-400 text-white';
                }

                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={isEliminated || Boolean(feedback) || submitting}
                    onClick={() => handleSubmitOption(opt.key)}
                    className={`w-full min-h-[56px] p-3.5 sm:p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] disabled:active:scale-100 ${styleClass}`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`font-mono-num text-xs font-bold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          feedback && isCorrectChoice
                            ? 'bg-emerald-400 text-slate-950'
                            : feedback && isWrongSelected
                              ? 'bg-rose-400 text-slate-950'
                              : 'bg-white/8 text-slate-200'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm sm:text-[15px] font-medium leading-snug">
                        {opt.text}
                      </span>
                    </div>
                    {feedback && isCorrectChoice && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                    {feedback && isWrongSelected && (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}

              {!feedback && (
                <p className="hidden sm:block pt-1 text-right text-[11px] text-slate-500">
                  Teclado: A, B, C ou D (ou 1–4)
                </p>
              )}
            </motion.div>
          )}

          {/* Suporte de Plantão */}
          {!feedback && (
            <div className="mt-5 sm:mt-6 pt-4 border-t border-white/8">
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5">
                <p className="text-xs font-semibold text-emerald-300">
                  Suporte de Plantão
                </p>
                <span className="text-[11px] text-slate-400">
                  {question.optionsRevealed
                    ? 'Disponíveis neste plantão'
                    : 'Triagem e Junta abrem após Responder'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {/* 1. Triagem Rápida (descarta 1 a 3 incorretas) */}
                {(() => {
                  const cardsAvail = question.lifelines?.cardsAvailable ?? true;
                  const disabled =
                    !cardsAvail ||
                    !question.optionsRevealed ||
                    activatingLifeline !== null ||
                    submitting;
                  return (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleUseLifeline('cards')}
                      className={`p-2.5 sm:p-3 min-h-[70px] sm:min-h-[50px] rounded-xl border text-center sm:text-left transition-all flex flex-col sm:flex-row items-center sm:justify-between gap-1.5 sm:gap-2.5 active:scale-[0.98] disabled:active:scale-100 ${
                        disabled
                          ? 'bg-[#051016] border-white/6 text-slate-500 cursor-not-allowed'
                          : 'bg-[#092029] border-amber-400/30 hover:border-amber-400/60 text-white cursor-pointer'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0">
                        <Stethoscope
                          className={`w-4 h-4 shrink-0 ${
                            disabled ? 'text-slate-600' : 'text-amber-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-[11px] sm:text-xs font-semibold block leading-tight sm:truncate">
                            {activatingLifeline === 'cards' ? 'Triando...' : 'Triagem'}
                            <span className="hidden sm:inline"> Rápida (1–3)</span>
                          </span>
                          <span className="hidden sm:block text-[10px] text-slate-400 truncate">
                            Descarta incorretas
                          </span>
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] sm:text-xs font-bold shrink-0 text-amber-300">
                        {cardsAvail ? '1×' : 'Usada'}
                      </span>
                    </button>
                  );
                })()}

                {/* 2. Junta Clínica (Consenso dos Preceptores %) */}
                {(() => {
                  const guestsAvail = question.lifelines?.guestsAvailable ?? true;
                  const disabled =
                    !guestsAvail ||
                    !question.optionsRevealed ||
                    activatingLifeline !== null ||
                    submitting;
                  return (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleUseLifeline('guests')}
                      className={`p-2.5 sm:p-3 min-h-[70px] sm:min-h-[50px] rounded-xl border text-center sm:text-left transition-all flex flex-col sm:flex-row items-center sm:justify-between gap-1.5 sm:gap-2.5 active:scale-[0.98] disabled:active:scale-100 ${
                        disabled
                          ? 'bg-[#051016] border-white/6 text-slate-500 cursor-not-allowed'
                          : 'bg-[#092029] border-cyan-400/30 hover:border-cyan-400/60 text-white cursor-pointer'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0">
                        <Users
                          className={`w-4 h-4 shrink-0 ${
                            disabled ? 'text-slate-600' : 'text-cyan-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-[11px] sm:text-xs font-semibold block leading-tight sm:truncate">
                            {activatingLifeline === 'guests' ? 'Votando...' : 'Junta Clínica'}
                          </span>
                          <span className="hidden sm:block text-[10px] text-slate-400 truncate">
                            Consenso dos preceptores
                          </span>
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] sm:text-xs font-bold shrink-0 text-cyan-300">
                        {guestsAvail ? '1×' : 'Usada'}
                      </span>
                    </button>
                  );
                })()}

                {/* 3. Passar Caso (3 trocas por partida) */}
                {(() => {
                  const skipsLeft = question.lifelines?.skipsRemaining ?? 3;
                  const disabled =
                    skipsLeft <= 0 || activatingLifeline !== null || submitting;
                  return (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleUseLifeline('skip')}
                      className={`p-2.5 sm:p-3 min-h-[70px] sm:min-h-[50px] rounded-xl border text-center sm:text-left transition-all flex flex-col sm:flex-row items-center sm:justify-between gap-1.5 sm:gap-2.5 active:scale-[0.98] disabled:active:scale-100 ${
                        disabled
                          ? 'bg-[#051016] border-white/6 text-slate-500 cursor-not-allowed'
                          : 'bg-[#092029] border-emerald-400/30 hover:border-emerald-400/60 text-white cursor-pointer'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0">
                        <SkipForward
                          className={`w-4 h-4 shrink-0 ${
                            disabled ? 'text-slate-600' : 'text-emerald-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-[11px] sm:text-xs font-semibold block leading-tight sm:truncate">
                            {activatingLifeline === 'skip' ? 'Passando...' : 'Passar Caso'}
                          </span>
                          <span className="hidden sm:block text-[10px] text-slate-400 truncate">
                            Pula sem penalidade
                          </span>
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] sm:text-xs font-bold shrink-0 text-emerald-300">
                        {skipsLeft}/3
                      </span>
                    </button>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Equipped Clinical Skills Bar */}
          {!feedback && equippedSkills.length > 0 && (
            <div className="mt-5 pt-4 border-t border-white/8">
              <p className="text-xs text-slate-400 mb-2.5">Habilidades Clínicas Equipadas</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {equippedSkills.map((sk) => {
                  const Icon = SKILL_ICONS[sk.code] || Sparkles;
                  const needsReveal =
                    !question.optionsRevealed &&
                    (sk.code === 'eliminate' || sk.code === 'extra_time');
                  const alreadyUsedHint = sk.code === 'expert_hint' && Boolean(question.hint);
                  const disabled =
                    sk.charges <= 0 ||
                    activatingSkill !== null ||
                    submitting ||
                    needsReveal ||
                    alreadyUsedHint;
                  return (
                    <button
                      key={sk.code}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleUseSkill(sk.code)}
                      className={`p-2.5 min-h-[44px] rounded-xl border text-left transition-all flex items-center justify-between gap-2 active:scale-[0.98] disabled:active:scale-100 ${
                        disabled
                          ? 'bg-[#051016] border-white/6 text-slate-500 cursor-not-allowed'
                          : 'bg-[#092029] border-white/12 hover:border-emerald-400/50 text-slate-100 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="text-xs font-medium truncate">
                          {sk.name.split(' ')[0]}
                        </span>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-emerald-300 shrink-0">
                        {sk.charges}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Post-Answer Clinical Feedback Panel */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            ref={feedbackRef}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`mt-4 rounded-2xl p-4 sm:p-5 border ${
              feedback.isCorrect
                ? 'bg-emerald-950/45 border-emerald-500/40'
                : 'bg-rose-950/35 border-rose-500/35'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p
                  className={`font-display text-base sm:text-lg font-bold ${
                    feedback.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {feedback.timedOut
                    ? 'Tempo Esgotado'
                    : feedback.isCorrect
                      ? 'Gabarito Correto!'
                      : `Gabarito Incorreto · Correta: ${feedback.correctOption}`}
                </p>
                {feedback.isCorrect && (
                  <div className="mt-1 flex flex-wrap items-center gap-3 font-mono-num text-xs text-slate-200">
                    <span className="text-emerald-300">+{feedback.pointsAwarded} pts</span>
                    <span>·</span>
                    <span className="text-teal-300">+{feedback.xpAwarded} XP</span>
                    <span>·</span>
                    <span className="text-amber-300 inline-flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" /> +{feedback.coinsAwarded}
                    </span>
                  </div>
                )}
              </div>

              <button
                onClick={handleAdvance}
                disabled={advancing}
                className="w-full sm:w-auto px-5 py-3 min-h-[50px] sm:min-h-[46px] rounded-xl bg-white text-slate-950 hover:bg-slate-200 font-semibold text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap active:scale-[0.98] transition-all disabled:opacity-70"
              >
                <span>
                  {advancing
                    ? 'Carregando...'
                    : feedback.sessionCompleted
                      ? 'Ver Resultado do Simulado'
                      : 'Próxima Questão'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {feedback.explanation && (
              <div className="mt-3.5 pt-3.5 border-t border-white/10 text-sm text-slate-200 leading-relaxed">
                <p>{feedback.explanation}</p>
                {feedback.referenceSource && (
                  <p className="mt-1.5 text-xs text-emerald-300/80">
                    Fundamentação: {feedback.referenceSource}
                  </p>
                )}
              </div>
            )}

            {(feedback.addedToErrorNotebook || feedback.masteredFromErrorNotebook) && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs pt-3 border-t border-white/8">
                <span
                  className={
                    feedback.masteredFromErrorNotebook ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'
                  }
                >
                  {feedback.masteredFromErrorNotebook
                    ? 'Questão dominada! Removida automaticamente das pendências do Caderno de Erros.'
                    : 'Salva automaticamente no seu Caderno de Erros para revisão inteligente.'}
                </span>
                <button
                  type="button"
                  disabled={togglingFavorite}
                  onClick={handleToggleFavorite}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:text-amber-100 cursor-pointer whitespace-nowrap"
                >
                  <Star className={`w-3.5 h-3.5 ${question.isFavorite ? 'fill-current' : ''}`} />
                  <span>{question.isFavorite ? 'Salva nas Favoritas' : 'Favoritar questão'}</span>
                </button>
              </div>
            )}

            {feedback.leveledUp && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-sm text-emerald-100 flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>
                  <strong>Subiu para o Nível {feedback.newLevel}!</strong> +2 pontos de atributo
                  disponíveis · Título: {feedback.newTitle}
                </span>
              </div>
            )}

            {feedback.newlyUnlockedAchievements?.length > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-sm text-amber-100 flex items-center gap-2.5">
                <Award className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  Conquista desbloqueada:{' '}
                  <strong>
                    {feedback.newlyUnlockedAchievements.map((a) => a.name).join(', ')}
                  </strong>
                </span>
              </div>
            )}

            <p className="hidden sm:block mt-3 text-[11px] text-slate-400">
              Pressione Enter ou Espaço para avançar rapidamente
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
