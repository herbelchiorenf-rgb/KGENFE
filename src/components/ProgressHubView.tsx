import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flag,
  Flame,
  Gem,
  Globe,
  HeartPulse,
  History,
  Medal,
  Pill,
  Play,
  Share2,
  Shield,
  Siren,
  Swords,
  Target,
  Trophy,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { EDUCATION_LEVEL_META, type GameMode } from '../shared/gameData.ts';
import { ShareableCardModal, type ShareCardPayload } from './ShareableCardModal.tsx';
import { RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';

interface AchievementRow {
  id: number;
  code: string;
  name: string;
  description: string;
  category: string;
  rewardXp: number;
  rewardCoins: number;
  rewardTitle: string | null;
  icon: string;
  targetValue: number;
  unlocked: boolean;
  unlockedAt: string | null;
  currentProgress: number;
}

interface MatchHistoryRow {
  id: string;
  mode: string;
  phaseNumber: number | null;
  status: string;
  sessionScore: number;
  sessionXp: number;
  sessionCoins: number;
  correctCount: number;
  answeredCount: number;
  passedPhase: boolean;
  startedAt: string;
}

interface TournamentRow {
  id: number;
  title: string;
  description: string;
  categoryName: string;
  difficulty: string;
  questionCount: number;
  endsAt: string;
  prizeCoins: number;
  prizeXp: number;
  status: string;
  myBestScore: number | null;
  leaders: Array<{
    userId: number;
    bestScore: number;
    attempts: number;
    username: string | null;
    displayName: string;
    level: number;
  }>;
}

interface ProgressHubViewProps {
  onStartTournament: (mode: GameMode, options: { tournamentId: number; forceNew: boolean }) => void;
}

const MODE_NAMES: Record<string, string> = {
  campaign: 'Campanha',
  specialist_extra: 'Desafio do Especialista',
  challenge: 'Plantão Relâmpago',
  specialist_mode: 'Modo Especialista',
  survival: 'Plantão Crítico',
  daily: 'Simulado Diário',
  competitive: 'Banca Elite',
  tournament: 'Torneio Oficial',
  error_review: 'Revisão de Erros',
  favorites_review: 'Treino Favoritas',
  custom_board: 'Simulado por Banca',
  friend_duel: 'Desafio 1×1',
  team_battle: 'Batalha de Equipes',
};

const ACHIEVEMENT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Award,
  BookOpen,
  Brain,
  Crown,
  Flag,
  Flame,
  Gem,
  Globe,
  HeartPulse,
  Medal,
  Pill,
  Shield,
  Siren,
  Swords,
  Target,
  Trophy,
  Users,
  WifiOff,
  Zap,
};

export function ProgressHubView({ onStartTournament }: ProgressHubViewProps) {
  const { playerState } = useAuth();
  const [subTab, setSubTab] = useState<'achievements' | 'tournaments' | 'history'>('achievements');
  const [achFilter, setAchFilter] = useState<string>('all');
  const [achievements, setAchievements] = useState<AchievementRow[]>([]);
  const [history, setHistory] = useState<MatchHistoryRow[]>([]);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<AchievementRow[]>('/api/achievements'),
      apiRequest<MatchHistoryRow[]>('/api/history'),
      apiRequest<TournamentRow[]>('/api/tournaments'),
    ])
      .then(([ach, hist, tour]) => {
        setAchievements(ach);
        setHistory(hist);
        setTournaments(tour);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const categoriesList = useMemo(() => {
    const unique = Array.from(new Set(achievements.map((a) => a.category)));
    return unique;
  }, [achievements]);

  const filteredAchievements = useMemo(() => {
    if (achFilter === 'all') return achievements;
    if (achFilter === 'unlocked') return achievements.filter((a) => a.unlocked);
    return achievements.filter((a) => a.category === achFilter);
  }, [achievements, achFilter]);

  const user = playerState?.user;
  const trackMeta = EDUCATION_LEVEL_META[user?.educationLevel || 'superior'];
  const accuracyPct =
    user && user.totalAnswered > 0 ? Math.round((user.totalCorrect / user.totalAnswered) * 100) : 0;

  const openCareerShareCard = () => {
    if (!user) return;
    setSharePayload({
      kicker: 'Cartão Oficial de Carreira',
      headline: `${user.title} · Nível ${user.level}`,
      subtitle: `Estudando para concursos de Enfermagem com ${unlockedCount} medalhas conquistadas e ${user.phasesCompleted} fases concluídas.`,
      accentHex: '#10B981',
      playerName: user.displayName,
      playerHandle: `@${user.username || 'enfermagem'}`,
      playerTrack: trackMeta.shortLabel,
      metrics: [
        { label: 'Precisão Geral', value: `${accuracyPct}%` },
        { label: 'Ofensiva', value: `${user.studyStreakDays || 0}d` },
        { label: 'Medalhas', value: `${unlockedCount}/${achievements.length}` },
        { label: 'Pontuação', value: user.totalScore.toLocaleString('pt-BR') },
      ],
      shareText: `Minha evolução no Knowledge Quest Enfermagem: ${user.title} (Nível ${user.level}), ${accuracyPct}% de precisão, ${unlockedCount} medalhas e ${user.studyStreakDays || 0} dias de ofensiva!`,
      shareUrl: window.location.origin,
    });
  };

  const openAchievementShareCard = (ach: AchievementRow) => {
    if (!user) return;
    setSharePayload({
      kicker: `Medalha Desbloqueada · ${ach.category}`,
      headline: ach.name,
      subtitle: ach.description,
      accentHex: '#F59E0B',
      playerName: user.displayName,
      playerHandle: `@${user.username || 'enfermagem'}`,
      playerTrack: trackMeta.shortLabel,
      metrics: [
        { label: 'Recompensa XP', value: `+${ach.rewardXp}` },
        { label: 'Moedas', value: `+${ach.rewardCoins}` },
        { label: 'Precisão Geral', value: `${accuracyPct}%` },
        { label: 'Ofensiva', value: `${user.studyStreakDays || 0} dias` },
      ],
      shareText: `Acabei de conquistar a medalha "${ach.name}" no Knowledge Quest Enfermagem! ${ach.description}`,
      shareUrl: window.location.origin,
    });
  };

  return (
    <StaggerGroup className="space-y-6 pb-8">
      <RevealItem className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Galeria de Conquistas, Torneios & Histórico
          </h2>
          <p className="text-sm text-slate-400">
            {unlockedCount} de {achievements.length} medalhas desbloqueadas · {history.length}{' '}
            simulados registrados
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          <button
            type="button"
            onClick={openCareerShareCard}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 text-emerald-300" />
            <span>Cartão Compartilhável</span>
          </button>

          <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#071820] border border-emerald-500/15">
            {[
              ['achievements', 'Medalhas'],
              ['tournaments', 'Torneios'],
              ['history', 'Histórico'],
            ].map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setSubTab(k as typeof subTab)}
                className={`px-3 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  subTab === k ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </RevealItem>

      <SubTabTransition tabKey={loading ? 'loading' : subTab}>
      {loading ? (
        <div className="kq-surface rounded-2xl p-10 text-center text-slate-400">
          Carregando registros do candidato...
        </div>
      ) : (
        <div>
            {subTab === 'achievements' ? (
              <div className="space-y-4">
                {/* Achievement Category Filters */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: 'all', label: `Todas (${achievements.length})` },
                    { id: 'unlocked', label: `Conquistadas (${unlockedCount})` },
                    ...categoriesList.map((cat) => ({ id: cat, label: cat })),
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAchFilter(f.id)}
                      className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        achFilter === f.id
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                          : 'bg-[#07161e] text-slate-400 border border-white/8 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <SubTabTransition tabKey={achFilter}>
                {filteredAchievements.length === 0 ? (
                  <div className="kq-surface rounded-2xl p-8 text-center text-sm text-slate-400">
                    Nenhuma medalha encontrada neste filtro ainda. Continue estudando para desbloquear!
                  </div>
                ) : (
                  <StaggerGroup fast className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredAchievements.map((ach) => {
                      const pct = Math.min(
                        100,
                        Math.round((ach.currentProgress / Math.max(1, ach.targetValue)) * 100)
                      );
                      const MedalIcon = ACHIEVEMENT_ICONS[ach.icon] || Award;
                      return (
                        <RevealItem
                          key={ach.id}
                          subtle
                          className={`rounded-2xl p-5 border flex flex-col justify-between gap-3.5 ${
                            ach.unlocked
                              ? 'bg-gradient-to-b from-amber-500/12 to-[#06141b] border-amber-400/40'
                              : 'kq-surface border-white/8'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                    ach.unlocked
                                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                                      : 'bg-white/6 text-slate-400 border border-white/8'
                                  }`}
                                >
                                  <MedalIcon className="w-4 h-4" />
                                </div>
                                <span className="text-slate-400 truncate">{ach.category}</span>
                              </div>
                              {ach.unlocked ? (
                                <span className="text-amber-300 font-semibold inline-flex items-center gap-1 shrink-0">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Conquistada
                                </span>
                              ) : (
                                <span className="font-mono-num text-slate-400 shrink-0">
                                  {ach.currentProgress}/{ach.targetValue}
                                </span>
                              )}
                            </div>
                            <h3 className="font-display text-base font-bold text-white mt-3">
                              {ach.name}
                            </h3>
                            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                              {ach.description}
                            </p>
                          </div>

                          <div className="space-y-3">
                            <div>
                              <div className="h-1.5 rounded-full bg-[#041016] overflow-hidden mb-2.5">
                                <div
                                  className={`h-full rounded-full ${
                                    ach.unlocked ? 'bg-amber-400' : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-xs font-mono-num text-slate-300 gap-2">
                                <span>+{ach.rewardXp} XP</span>
                                <span className="text-amber-300 inline-flex items-center gap-1">
                                  <Coins className="w-3.5 h-3.5" /> +{ach.rewardCoins}
                                </span>
                                {ach.rewardTitle && (
                                  <span className="text-emerald-300 font-sans truncate">
                                    {ach.rewardTitle}
                                  </span>
                                )}
                              </div>
                            </div>

                            {ach.unlocked && (
                              <button
                                type="button"
                                onClick={() => openAchievementShareCard(ach)}
                                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-amber-400/12 hover:bg-amber-400/20 border border-amber-400/30 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>Compartilhar nos Stories / WhatsApp</span>
                              </button>
                            )}
                          </div>
                        </RevealItem>
                      );
                    })}
                  </StaggerGroup>
                )}
                </SubTabTransition>
              </div>
            ) : subTab === 'tournaments' ? (
              <StaggerGroup fast className="space-y-4">
                {tournaments.map((t) => (
                  <RevealItem key={t.id} className="kq-surface-elevated rounded-2xl p-5 sm:p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-400 font-semibold">
                          <Trophy className="w-4 h-4 text-amber-400" />
                          <span>{t.categoryName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.questionCount} questões</span>
                          <span aria-hidden="true">·</span>
                          <span>Encerra em {new Date(t.endsAt).toLocaleDateString('pt-BR')}</span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-white mt-1.5">
                          {t.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-300">{t.description}</p>
                        <p className="mt-2 text-xs font-mono-num text-amber-300">
                          Premiação: +{t.prizeCoins} moedas · +{t.prizeXp} XP
                          {t.myBestScore !== null && (
                            <span className="text-emerald-300 ml-3">
                              Seu recorde: {t.myBestScore.toLocaleString('pt-BR')} pts
                            </span>
                          )}
                        </p>
                      </div>

                      <button
                        onClick={() =>
                          onStartTournament('tournament', { tournamentId: t.id, forceNew: true })
                        }
                        className="px-6 py-3.5 min-h-[46px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-semibold text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Disputar Torneio</span>
                      </button>
                    </div>

                    {t.leaders.length > 0 && (
                      <div className="mt-5 pt-4 border-t border-white/8">
                        <p className="text-xs font-semibold text-slate-400 mb-2">
                          Líderes Atuais do Torneio
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {t.leaders.map((leader, idx) => (
                            <div
                              key={leader.userId}
                              className="p-2.5 rounded-xl bg-[#06141b] border border-white/6 flex items-center justify-between text-xs"
                            >
                              <span className="text-slate-200 truncate">
                                <strong className="font-mono-num text-amber-300 mr-2">
                                  #{idx + 1}
                                </strong>
                                {leader.displayName} (@{leader.username})
                              </span>
                              <span className="font-mono-num font-bold text-emerald-300 shrink-0 ml-2">
                                {leader.bestScore.toLocaleString('pt-BR')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </RevealItem>
                ))}
              </StaggerGroup>
            ) : (
              <div className="kq-surface rounded-2xl overflow-hidden">
                {/* Mobile Zero-Scroll Match History Cards */}
                <div className="md:hidden divide-y divide-white/8">
                  {history.length === 0 ? (
                    <div className="py-10 px-4 text-center text-sm text-slate-400">
                      <History className="w-6 h-6 mx-auto mb-2 opacity-60" />
                      Nenhum simulado registrado ainda. Inicie a Fase 1 da Campanha!
                    </div>
                  ) : (
                    history.map((h) => (
                      <div key={h.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {MODE_NAMES[h.mode] || h.mode}
                              {h.phaseNumber ? ` · Fase ${h.phaseNumber}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5 font-mono-num">
                              <Clock className="w-3 h-3" />
                              {new Date(h.startedAt).toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              h.status === 'completed'
                                ? 'text-emerald-300'
                                : h.status === 'active'
                                  ? 'text-teal-300'
                                  : 'text-slate-500'
                            }`}
                          >
                            {h.status === 'completed'
                              ? h.mode === 'campaign'
                                ? h.passedPhase
                                  ? 'Aprovada'
                                  : 'Reprovada'
                                : 'Concluída'
                              : h.status === 'active'
                                ? 'Em andamento'
                                : 'Encerrada'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono-num pt-1 border-t border-white/6">
                          <span className="text-slate-300">
                            Acertos: <strong className="text-white">{h.correctCount}/{h.answeredCount}</strong>
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="text-emerald-300 font-semibold">
                              +{h.sessionScore.toLocaleString('pt-BR')} pts
                            </span>
                            <span className="text-teal-300">+{h.sessionXp} XP</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/8 text-xs text-slate-400">
                        <th className="py-3.5 px-4 font-medium">Modo / Fase</th>
                        <th className="py-3.5 px-4 font-medium">Status</th>
                        <th className="py-3.5 px-4 font-medium">Acertos</th>
                        <th className="py-3.5 px-4 font-medium">Pontuação</th>
                        <th className="py-3.5 px-4 font-medium">XP</th>
                        <th className="py-3.5 px-4 font-medium text-right">Data</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6 text-sm">
                      {history.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400">
                            <History className="w-6 h-6 mx-auto mb-2 opacity-60" />
                            Nenhum simulado registrado ainda. Inicie a Fase 1 da Campanha!
                          </td>
                        </tr>
                      ) : (
                        history.map((h) => (
                          <tr key={h.id} className="hover:bg-white/4">
                            <td className="py-3.5 px-4 font-medium text-white">
                              {MODE_NAMES[h.mode] || h.mode}
                              {h.phaseNumber ? ` · Fase ${h.phaseNumber}` : ''}
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              <span
                                className={
                                  h.status === 'completed'
                                    ? 'text-emerald-300'
                                    : h.status === 'active'
                                      ? 'text-teal-300'
                                      : 'text-slate-500'
                                }
                              >
                                {h.status === 'completed'
                                  ? h.mode === 'campaign'
                                    ? h.passedPhase
                                      ? 'Aprovada'
                                      : 'Reprovada'
                                    : 'Concluída'
                                  : h.status === 'active'
                                    ? 'Em andamento'
                                    : 'Encerrada'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num text-slate-200">
                              {h.correctCount}/{h.answeredCount}
                            </td>
                            <td className="py-3.5 px-4 font-mono-num text-emerald-300 font-semibold">
                              +{h.sessionScore.toLocaleString('pt-BR')}
                            </td>
                            <td className="py-3.5 px-4 font-mono-num text-teal-300">
                              +{h.sessionXp} XP
                            </td>
                            <td className="py-3.5 px-4 text-right text-xs text-slate-400 font-mono-num">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {new Date(h.startedAt).toLocaleDateString('pt-BR')}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
        </div>
      )}
      </SubTabTransition>

      <ShareableCardModal payload={sharePayload} onClose={() => setSharePayload(null)} />
    </StaggerGroup>
  );
}
