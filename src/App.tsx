import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Award,
  BookMarked,
  BookOpenCheck,
  Coins,
  Compass,
  Music,
  Shield,
  SlidersHorizontal,
  Stethoscope,
  Swords,
  Trophy,
  User,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { apiRequest } from './lib/api.ts';
import { ambientMusic, useAmbientMusic } from './lib/ambientMusic.ts';
import { LandingAuthView } from './components/LandingAuthView.tsx';
import { OnboardingView } from './components/OnboardingView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ExamBoardsTipsView } from './components/ExamBoardsTipsView.tsx';
import {
  StudyCenterView,
  type StartSessionOptions,
  type StudySubTab,
} from './components/StudyCenterView.tsx';
import { ChallengesHubView, type ChallengeSubTab } from './components/ChallengesHubView.tsx';
import { QuizArenaView, type ActiveMatchPayload } from './components/QuizArenaView.tsx';
import { CharacterSkillsView } from './components/CharacterSkillsView.tsx';
import { RankingsView } from './components/RankingsView.tsx';
import { ProgressHubView } from './components/ProgressHubView.tsx';
import { ProfileSettingsView } from './components/ProfileSettingsView.tsx';
import { AdminPanelView } from './components/AdminPanelView.tsx';
import { PlayerAvatar } from './components/PlayerAvatar.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PREMIUM_EASE } from './components/TabMotion.tsx';
import { EDUCATION_LEVEL_META, type GameMode } from './shared/gameData.ts';

type MainTab =
  | 'home'
  | 'study'
  | 'challenges'
  | 'tips'
  | 'skills'
  | 'rankings'
  | 'progress'
  | 'profile'
  | 'admin';

const TAB_TITLES: Record<MainTab, string> = {
  home: 'Jornada Clínica',
  study: 'Centro de Estudo',
  challenges: 'Desafios 1×1, Equipes e Offline',
  tips: 'Dicas de Bancas',
  skills: 'Evolução Clínica',
  rankings: 'Ranking Nacional',
  progress: 'Conquistas e Torneios',
  profile: 'Perfil e Preferências',
  admin: 'Administração',
};

function KnowledgeQuestApp() {
  const { firebaseUser, playerState, loading, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [studySubTab, setStudySubTab] = useState<StudySubTab>('notebook');
  const [challengeSubTab, setChallengeSubTab] = useState<ChallengeSubTab>('duels');
  const [inviteDuelCode, setInviteDuelCode] = useState<string | null>(null);
  const [inviteTeamCode, setInviteTeamCode] = useState<string | null>(null);
  const [inviteBattleCode, setInviteBattleCode] = useState<string | null>(null);
  const [activeMatch, setActiveMatch] = useState<ActiveMatchPayload | null>(null);
  const [startingMatch, setStartingMatch] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const bgMusic = useAmbientMusic();

  const isSignedIn = Boolean(firebaseUser && playerState?.user);

  // Initialize non-intrusive ambient focus music once the player enters the app
  useEffect(() => {
    if (isSignedIn) {
      ambientMusic.init();
    }
  }, [isSignedIn]);

  // Automatically soften background music while reading & answering quiz questions
  useEffect(() => {
    ambientMusic.setFocusMode(Boolean(activeMatch));
  }, [activeMatch]);

  // Capture shareable invite query parameters (?duelo=CODE, ?equipe=CODE, ?batalha=CODE)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sanitizeCode = (raw: string | null) => {
      if (!raw) return null;
      const clean = raw.trim().toUpperCase();
      return /^[A-Z0-9]{4,12}$/.test(clean) ? clean : null;
    };
    const duel = sanitizeCode(params.get('duelo'));
    const equipe = sanitizeCode(params.get('equipe'));
    const batalha = sanitizeCode(params.get('batalha'));

    if (duel) {
      setInviteDuelCode(duel);
      setChallengeSubTab('duels');
      setActiveTab('challenges');
    } else if (batalha) {
      setInviteBattleCode(batalha);
      setChallengeSubTab('teams');
      setActiveTab('challenges');
    } else if (equipe) {
      setInviteTeamCode(equipe);
      setChallengeSubTab('teams');
      setActiveTab('challenges');
    }

    if (duel || equipe || batalha) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#03090d] kq-bg-grid flex flex-col items-center justify-center p-6">
        <div className="relative w-14 h-14 flex items-center justify-center">
          <div className="absolute inset-0 rounded-2xl border border-emerald-400/25 bg-emerald-500/8" />
          <div className="absolute inset-0 rounded-2xl border-2 border-emerald-400 border-t-transparent animate-spin" />
          <Stethoscope className="w-6 h-6 text-emerald-400" />
        </div>
        <p className="mt-5 font-display text-base font-semibold text-white tracking-tight">
          Knowledge Quest
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Sincronizando seu Centro Clínico de Enfermagem...
        </p>
      </div>
    );
  }

  if (!firebaseUser || !playerState?.user) {
    return <LandingAuthView />;
  }

  if (!playerState.user.onboardingCompleted) {
    return <OnboardingView />;
  }

  const selectTab = (tab: MainTab) => {
    setActiveMatch(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStudyTab = (subTab: StudySubTab) => {
    setActiveMatch(null);
    setStudySubTab(subTab);
    setActiveTab('study');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openChallengesTab = (subTab: ChallengeSubTab) => {
    setActiveMatch(null);
    setChallengeSubTab(subTab);
    setActiveTab('challenges');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const launchPreparedMatch = (payload: ActiveMatchPayload) => {
    setGlobalError(null);
    setActiveMatch(payload);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startMode = async (
    mode: GameMode,
    options?: StartSessionOptions & { bypassGuard?: boolean }
  ) => {
    if (startingMatch && !options?.bypassGuard) return;
    setStartingMatch(true);
    setGlobalError(null);
    try {
      const payload = await apiRequest<ActiveMatchPayload>('/api/sessions/start', {
        method: 'POST',
        body: {
          mode,
          phaseNumber: options?.phaseNumber,
          tournamentId: options?.tournamentId,
          examBoard: options?.examBoard,
          categoryId: options?.categoryId,
          questionCount: options?.questionCount,
          forceNew: options?.forceNew ?? false,
        },
      });
      if (!payload.question) {
        throw new Error('Não há questões de Enfermagem disponíveis para este modo no momento.');
      }
      setActiveMatch(payload);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setGlobalError(err.message || 'Falha ao iniciar simulado.');
    } finally {
      setStartingMatch(false);
    }
  };

  const resumeActiveSession = async () => {
    if (startingMatch) return;
    setStartingMatch(true);
    setGlobalError(null);
    try {
      const payload = await apiRequest<ActiveMatchPayload>('/api/sessions/active');
      if (payload.session && payload.question) {
        setActiveMatch(payload);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        await startMode('campaign', { phaseNumber: playerState.user.currentPhase, bypassGuard: true });
      }
    } catch (err: any) {
      setGlobalError(err.message || 'Falha ao retomar sessão salva.');
    } finally {
      setStartingMatch(false);
    }
  };

  const handleExitMatch = async () => {
    setActiveMatch(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await refreshProfile();
  };

  const isAdmin = playerState.user.role === 'admin';
  const trackMeta = EDUCATION_LEVEL_META[playerState.user.educationLevel || 'superior'];

  const primaryNav: Array<{
    id: MainTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Jornada', mobileLabel: 'Jornada', icon: Compass },
    { id: 'study', label: 'Centro de Estudo', mobileLabel: 'Estudo', icon: BookOpenCheck },
    { id: 'challenges', label: 'Desafios & Equipes', mobileLabel: 'Desafios', icon: Swords },
    { id: 'tips', label: 'Dicas de Bancas', mobileLabel: 'Bancas', icon: BookMarked },
    { id: 'skills', label: 'Evolução Clínica', mobileLabel: 'Clínica', icon: Shield },
  ];

  const secondaryNav: Array<{
    id: MainTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'rankings', label: 'Ranking', mobileLabel: 'Ranking', icon: Trophy },
    { id: 'progress', label: 'Conquistas', mobileLabel: 'Metas', icon: Award },
    { id: 'profile', label: 'Perfil', mobileLabel: 'Perfil', icon: User },
  ];

  if (isAdmin) {
    secondaryNav.push({
      id: 'admin',
      label: 'Admin',
      mobileLabel: 'Admin',
      icon: SlidersHorizontal,
    });
  }

  const mobileNavItems = [
    primaryNav[0], // Jornada
    primaryNav[1], // Estudo
    primaryNav[2], // Desafios (1x1, Equipes, Offline)
    secondaryNav[0], // Ranking
    secondaryNav[1], // Metas / Conquistas
  ];
  const campaignProgressPct = Math.min(
    100,
    Math.max(1, Math.round((playerState.user.phasesCompleted / 2000) * 100))
  );

  return (
    <div className="min-h-screen bg-[#03090d] kq-bg-grid text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Architectural Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/8 bg-[#040d13]/95 sticky top-0 h-screen p-5 justify-between">
        <div>
          {/* Clean Brand Header */}
          <div className="px-2 pb-5 border-b border-white/8">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/14 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Stethoscope className="w-4.5 h-4.5 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <span className="font-display text-base font-bold tracking-tight text-white block leading-tight">
                  Knowledge Quest
                </span>
                <span className="text-[11px] font-medium text-emerald-400/90 block mt-0.5">
                  Enfermagem · Concursos
                </span>
              </div>
            </div>
          </div>

          {/* Primary Study Navigation */}
          <div className="mt-5">
            <p className="px-3 mb-2 text-[11px] font-medium text-slate-500">Treinamento</p>
            <nav className="space-y-1">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const active = !activeMatch && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectTab(item.id)}
                    className={`relative w-full min-h-[42px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-active"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 460, damping: 36 }
                        }
                        className="absolute inset-0 rounded-xl bg-emerald-500/15 border border-emerald-400/30 shadow-[inset_0_1px_0_rgba(167,243,208,0.12)]"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 transition-colors ${
                        active ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Secondary Competitive & Account Navigation */}
          <div className="mt-6 pt-5 border-t border-white/6">
            <p className="px-3 mb-2 text-[11px] font-medium text-slate-500">Carreira</p>
            <nav className="space-y-1">
              {secondaryNav.map((item) => {
                const Icon = item.icon;
                const active = !activeMatch && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectTab(item.id)}
                    className={`relative w-full min-h-[42px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-active"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 460, damping: 36 }
                        }
                        className="absolute inset-0 rounded-xl bg-emerald-500/15 border border-emerald-400/30 shadow-[inset_0_1px_0_rgba(167,243,208,0.12)]"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 transition-colors ${
                        active ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom Install Action & Profile Summary Card in Desktop Rail */}
        <div className="space-y-2.5">
          <PWAInstallButton variant="sidebar" />
          <button
            onClick={() => selectTab('profile')}
            className="w-full p-3.5 rounded-2xl bg-[#07151e] hover:bg-[#0a1d28] border border-white/8 hover:border-emerald-400/25 text-left transition-all cursor-pointer"
          >
          <div className="flex items-center gap-3">
            <PlayerAvatar
              characterClass={playerState.user.characterClass}
              avatarConfig={playerState.user.avatarConfig}
              name={playerState.user.displayName}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {playerState.user.displayName}
              </p>
              <p className="font-mono-num text-[11px] text-emerald-400 truncate">
                {trackMeta.shortLabel} · Nv.{playerState.user.level}
              </p>
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-num mb-1">
              <span>Fase {playerState.user.currentPhase} / 2.000</span>
              <span>{campaignProgressPct}%</span>
            </div>
            <div className="h-1 rounded-full bg-white/8 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${campaignProgressPct}%` }}
              />
            </div>
          </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top App Bar (52px + safe-area) */}
      {!activeMatch && (
        <header className="lg:hidden sticky top-0 z-30 pt-safe bg-[#03090d]/92 backdrop-blur-md border-b border-white/8">
          <div className="h-[52px] px-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => selectTab('home')}
              className="flex items-center gap-2 min-w-0 min-h-[44px] cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-500/14 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0 text-left">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={activeTab}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -3 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: PREMIUM_EASE }}
                    className="font-display text-sm font-bold text-white block leading-none truncate"
                  >
                    {activeTab === 'home' ? 'Knowledge Quest' : TAB_TITLES[activeTab]}
                  </motion.span>
                </AnimatePresence>
                <span className="font-mono-num text-[10px] font-medium text-emerald-300/90 block mt-0.5 truncate">
                  {trackMeta.shortLabel} · Fase {playerState.user.currentPhase}
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={bgMusic.toggle}
                title={bgMusic.enabled ? 'Pausar música de fundo' : 'Ativar música de fundo'}
                aria-label={bgMusic.enabled ? 'Pausar música de fundo' : 'Ativar música de fundo'}
                className={`min-w-[38px] min-h-[38px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  bgMusic.enabled
                    ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300'
                    : 'bg-white/5 border-white/8 text-slate-500 hover:text-slate-300'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-num text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5">
                <Coins className="w-3 h-3 text-amber-400" />
                {playerState.user.coins.toLocaleString('pt-BR')}
              </span>
              <button
                type="button"
                onClick={() => selectTab('profile')}
                aria-label="Abrir perfil e configurações"
                className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'profile'
                    ? 'ring-2 ring-emerald-400 bg-emerald-500/15'
                    : 'hover:bg-white/6'
                }`}
              >
                <PlayerAvatar
                  characterClass={playerState.user.characterClass}
                  avatarConfig={playerState.user.avatarConfig}
                  name={playerState.user.displayName}
                  size="sm"
                />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Desktop Top Header */}
        {!activeMatch && (
          <header className="hidden lg:flex items-center justify-between gap-6 h-16 px-8 border-b border-white/6 bg-[#03090d]/70">
            <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
              <span className="text-slate-500">Centro Clínico</span>
              <span aria-hidden="true">/</span>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeTab}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -3 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: PREMIUM_EASE }}
                  className="text-white font-semibold truncate"
                >
                  {TAB_TITLES[activeTab]}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-300 shrink-0">
              <span className="text-emerald-400 font-medium">{trackMeta.shortLabel}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono-num">
                Fase {playerState.user.currentPhase.toLocaleString('pt-BR')} / 2.000
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono-num text-amber-300 inline-flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                {playerState.user.coins.toLocaleString('pt-BR')}
              </span>
              <button
                type="button"
                onClick={bgMusic.toggle}
                title={bgMusic.enabled ? 'Pausar música de fundo' : 'Ativar música de fundo'}
                aria-label={bgMusic.enabled ? 'Pausar música de fundo' : 'Ativar música de fundo'}
                className={`ml-1 px-2.5 h-8 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  bgMusic.enabled
                    ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/20'
                    : 'bg-white/4 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Music className="w-3.5 h-3.5 shrink-0" />
                <span>{bgMusic.enabled ? 'Som Ambiente' : 'Música Off'}</span>
              </button>
            </div>
          </header>
        )}

        <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 lg:pb-12">
          {globalError && (
            <div className="mb-5 p-4 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-200 flex items-center justify-between gap-3">
              <span>{globalError}</span>
              <button
                onClick={() => setGlobalError(null)}
                className="text-xs font-semibold text-rose-100 underline cursor-pointer"
              >
                Fechar
              </button>
            </div>
          )}

          {startingMatch && (
            <div className="mb-5 p-4 rounded-xl bg-emerald-500/12 border border-emerald-400/25 text-sm text-emerald-200 flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
              <span>Preparando caderno de questões de Enfermagem ({trackMeta.label})...</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeMatch ? `match-${activeMatch.session.id}` : `tab-${activeTab}`}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: shouldReduceMotion ? 0 : 0.24, ease: PREMIUM_EASE },
              }}
              exit={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : {
                      opacity: 0,
                      y: -6,
                      transition: { duration: 0.14, ease: PREMIUM_EASE },
                    }
              }
            >
              {activeMatch ? (
                <QuizArenaView
                  key={activeMatch.session.id}
                  initialData={activeMatch}
                  onExit={handleExitMatch}
                  onStartNextPhase={(nextPhase) =>
                    startMode('campaign', { phaseNumber: nextPhase, forceNew: true })
                  }
                  onStartSpecialistExtra={() => startMode('specialist_extra', { forceNew: true })}
                />
              ) : activeTab === 'home' ? (
                <DashboardView
                  onStartMode={startMode}
                  onResumeActiveSession={resumeActiveSession}
                  onNavigate={(tab) => selectTab(tab as MainTab)}
                  onOpenStudyTab={openStudyTab}
                  onOpenChallengesTab={openChallengesTab}
                />
              ) : activeTab === 'study' ? (
                <StudyCenterView
                  initialSubTab={studySubTab}
                  onStartMode={startMode}
                />
              ) : activeTab === 'challenges' ? (
                <ChallengesHubView
                  initialSubTab={challengeSubTab}
                  initialDuelCode={inviteDuelCode}
                  initialTeamCode={inviteTeamCode}
                  initialBattleCode={inviteBattleCode}
                  onLaunchPreparedMatch={launchPreparedMatch}
                />
              ) : activeTab === 'tips' ? (
                <ExamBoardsTipsView onStartPractice={startMode} />
              ) : activeTab === 'skills' ? (
                <CharacterSkillsView />
              ) : activeTab === 'rankings' ? (
                <RankingsView />
              ) : activeTab === 'progress' ? (
                <ProgressHubView onStartTournament={startMode} />
              ) : activeTab === 'profile' ? (
                <ProfileSettingsView />
              ) : activeTab === 'admin' && isAdmin ? (
                <AdminPanelView />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (5 generous targets) */}
      {!activeMatch && (
        <nav
          aria-label="Navegação principal"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#040d13]/92 backdrop-blur-md border-t border-white/10 pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-center px-1">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`relative min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                    active ? 'text-emerald-400' : 'text-slate-400 active:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-tab-indicator"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 520, damping: 38 }
                      }
                      aria-hidden="true"
                      className="absolute top-0.5 w-7 h-0.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
                    />
                  )}
                  <Icon
                    className={`w-[21px] h-[21px] transition-transform duration-150 ${
                      active ? 'scale-105' : ''
                    }`}
                  />
                  <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <OfflineIndicator onOpenOfflineMode={() => openChallengesTab('offline')} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <KnowledgeQuestApp />
    </AuthProvider>
  );
}
