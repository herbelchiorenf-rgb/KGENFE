import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  Play,
  RotateCcw,
  Star,
  Target,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { PREMIUM_EASE, RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import { EXAM_BOARD_FILTERS, QUESTION_LEVEL_LABELS, type GameMode, type QuestionEducationLevel } from '../shared/gameData.ts';

export type StudySubTab = 'notebook' | 'disciplines' | 'boards';

interface NotebookItem {
  id: number;
  questionId: number;
  statement: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  referenceSource: string;
  examBoard: string;
  subcategory: string;
  difficulty: string;
  educationLevel: QuestionEducationLevel;
  categoryId: number;
  categoryName: string;
  categoryAccent: string;
  wrongCount: number;
  correctReviewCount: number;
  needsReview: boolean;
  isFavorite: boolean;
  lastAnsweredAt: string;
}

interface NotebookResponse {
  pendingCount: number;
  favoritesCount: number;
  masteredCount: number;
  items: NotebookItem[];
}

interface DisciplineStat {
  categoryId: number;
  slug: string;
  name: string;
  accent: string;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number | null;
  status: 'forte' | 'evolucao' | 'prioridade' | 'nao_iniciada';
  pendingErrorsCount: number;
  totalQuestionsInBank: number;
}

interface BoardCountStat {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  questionCount: number;
}

interface AnalyticsResponse {
  totalQuestionsInBank: number;
  disciplines: DisciplineStat[];
  boardCounts: BoardCountStat[];
}

export interface StartSessionOptions {
  phaseNumber?: number;
  tournamentId?: number;
  examBoard?: string;
  categoryId?: number;
  questionCount?: number;
  forceNew?: boolean;
}

interface StudyCenterViewProps {
  initialSubTab?: StudySubTab;
  onStartMode: (mode: GameMode, options?: StartSessionOptions) => void;
}

export function StudyCenterView({
  initialSubTab = 'notebook',
  onStartMode,
}: StudyCenterViewProps) {
  const { refreshProfile } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [subTab, setSubTab] = useState<StudySubTab>(initialSubTab);
  const [notebook, setNotebook] = useState<NotebookResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Notebook filter & expanded question details
  const [notebookFilter, setNotebookFilter] = useState<'pending' | 'favorites' | 'mastered'>(
    'pending'
  );
  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);
  const [togglingFavId, setTogglingFavId] = useState<number | null>(null);

  // Custom Exam Board Simulator Builder state
  const [selectedBoard, setSelectedBoard] = useState<string>('FGV');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'ALL'>('ALL');
  const [questionCount, setQuestionCount] = useState<number>(10);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nbRes, anRes] = await Promise.all([
        apiRequest<NotebookResponse>('/api/notebook'),
        apiRequest<AnalyticsResponse>('/api/analytics/disciplines'),
      ]);
      setNotebook(nbRes);
      setAnalytics(anRes);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar Centro de Estudo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleFavorite = async (questionId: number) => {
    if (togglingFavId !== null) return;
    setTogglingFavId(questionId);
    try {
      const res = await apiRequest<{ isFavorite: boolean }>('/api/notebook/favorite', {
        method: 'POST',
        body: { questionId },
      });
      setNotebook((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item) =>
          item.questionId === questionId ? { ...item, isFavorite: res.isFavorite } : item
        );
        return {
          ...prev,
          favoritesCount: nextItems.filter((i) => i.isFavorite).length,
          items: nextItems,
        };
      });
      await refreshProfile();
    } catch {
      // Keep UI responsive
    } finally {
      setTogglingFavId(null);
    }
  };

  const filteredNotebookItems = (notebook?.items || []).filter((item) => {
    if (notebookFilter === 'pending') return item.needsReview;
    if (notebookFilter === 'favorites') return item.isFavorite;
    return !item.needsReview && item.wrongCount > 0;
  });

  // Weakest disciplines (answered > 0 sorted by lowest accuracy first)
  const weakDisciplines = (analytics?.disciplines || [])
    .filter((d) => d.answeredCount > 0 && (d.accuracy ?? 100) < 75)
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))
    .slice(0, 3);

  const selectedBoardMeta =
    analytics?.boardCounts.find((b) => b.id === selectedBoard) ||
    EXAM_BOARD_FILTERS.find((b) => b.id === selectedBoard);

  return (
    <StaggerGroup className="space-y-6 pb-8">
      {/* Header & Top Segmented Navigation */}
      <RevealItem className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-400">
            Revisão Inteligente & Diagnóstico Clínico
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Centro de Estudo Orientado à Aprovação
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Domine seus erros pendentes, monitore seu rendimento nas 12 áreas da Enfermagem e monte
            simulados sob medida para a banca do seu próximo edital.
          </p>
        </div>

        <div className="w-full lg:w-auto grid grid-cols-3 lg:inline-flex items-center gap-1 p-1 rounded-xl bg-[#07161e] border border-white/8">
          {(
            [
              { id: 'notebook', shortLabel: 'Erros', label: 'Caderno de Erros', icon: RotateCcw },
              { id: 'disciplines', shortLabel: 'Disciplinas', label: 'Mapa por Disciplina', icon: BarChart3 },
              { id: 'boards', shortLabel: 'Bancas', label: 'Simulado por Banca', icon: Filter },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </RevealItem>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-200 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadData}
            className="text-xs font-semibold text-rose-100 underline cursor-pointer whitespace-nowrap"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <SubTabTransition tabKey={loading ? 'loading' : subTab}>
      {loading ? (
        <div className="kq-surface rounded-2xl p-10 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mx-auto" />
          <p className="mt-3 text-xs text-slate-400">
            Carregando seu caderno de revisão e indicadores por disciplina...
          </p>
        </div>
      ) : (
        <div>
            {/* ============================================================= */}
            {/* TAB 1: CADERNO DE ERROS & FAVORITAS                           */}
            {/* ============================================================= */}
            {subTab === 'notebook' && notebook && (
              <StaggerGroup className="space-y-5">
                {/* Summary Strip + Primary Review Launchers */}
                <RevealItem>
                <div className="kq-surface-elevated rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
                  <div className="grid grid-cols-3 gap-3 sm:gap-8">
                    <div>
                      <p className="text-xs text-slate-400">Erros Pendentes</p>
                      <p className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-300 mt-0.5">
                        {notebook.pendingCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Favoritas</p>
                      <p className="font-mono-num text-2xl sm:text-3xl font-bold text-emerald-300 mt-0.5">
                        {notebook.favoritesCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Dominadas</p>
                      <p className="font-mono-num text-2xl sm:text-3xl font-bold text-teal-300 mt-0.5">
                        {notebook.masteredCount}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={notebook.pendingCount === 0}
                      onClick={() =>
                        onStartMode('error_review', {
                          questionCount: Math.min(15, Math.max(5, notebook.pendingCount)),
                          forceNew: true,
                        })
                      }
                      className={`min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                        notebook.pendingCount > 0
                          ? 'kq-cta-primary text-white cursor-pointer active:scale-[0.98]'
                          : 'bg-white/5 border border-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>Revisar meus Erros ({notebook.pendingCount})</span>
                    </button>

                    <button
                      type="button"
                      disabled={notebook.favoritesCount === 0}
                      onClick={() =>
                        onStartMode('favorites_review', {
                          questionCount: Math.min(15, Math.max(5, notebook.favoritesCount)),
                          forceNew: true,
                        })
                      }
                      className={`min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap border ${
                        notebook.favoritesCount > 0
                          ? 'bg-white/5 hover:bg-white/10 border-emerald-400/35 text-emerald-200 cursor-pointer'
                          : 'bg-white/3 border-white/8 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Star className="w-4 h-4 shrink-0" />
                      <span>Treinar Favoritas ({notebook.favoritesCount})</span>
                    </button>
                  </div>
                </div>
                </RevealItem>

                {/* Filter Controls */}
                <RevealItem className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#07161e] border border-white/8">
                    {(
                      [
                        { id: 'pending', shortLabel: `Pend. (${notebook.pendingCount})`, label: `Pendentes (${notebook.pendingCount})` },
                        { id: 'favorites', shortLabel: `Fav. (${notebook.favoritesCount})`, label: `Favoritas (${notebook.favoritesCount})` },
                        { id: 'mastered', shortLabel: `Dom. (${notebook.masteredCount})`, label: `Dominadas (${notebook.masteredCount})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setNotebookFilter(f.id)}
                        className={`px-2.5 sm:px-3.5 py-2 min-h-[40px] sm:min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          notebookFilter === f.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className="sm:hidden">{f.shortLabel}</span>
                        <span className="hidden sm:inline">{f.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">
                    Ao acertar uma questão pendente na revisão, ela passa automaticamente para
                    Dominadas.
                  </p>
                </RevealItem>

                {/* Questions List */}
                <SubTabTransition tabKey={notebookFilter}>
                {filteredNotebookItems.length === 0 ? (
                  <div className="kq-surface rounded-2xl p-8 text-center">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-3" />
                    <p className="font-display text-base font-semibold text-white">
                      {notebookFilter === 'pending'
                        ? 'Nenhum erro pendente de revisão'
                        : notebookFilter === 'favorites'
                          ? 'Nenhuma questão favoritada ainda'
                          : 'Nenhuma questão dominada registrada ainda'}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                      {notebookFilter === 'pending'
                        ? 'Sempre que você errar ou estourar o tempo em uma questão, ela será arquivada aqui automaticamente.'
                        : notebookFilter === 'favorites'
                          ? 'Toque no ícone de estrela em qualquer questão durante os simulados para salvá-la no seu caderno.'
                          : 'Revise seus erros pendentes e acerte-os para comprovar o domínio do tema.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredNotebookItems.map((item) => {
                      const isExpanded = expandedQuestionId === item.questionId;
                      const correctText =
                        item.correctOption === 'A'
                          ? item.optionA
                          : item.correctOption === 'B'
                            ? item.optionB
                            : item.correctOption === 'C'
                              ? item.optionC
                              : item.optionD;
                      return (
                        <div
                          key={item.questionId}
                          className="kq-surface rounded-2xl p-4 sm:p-5 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                                <span className="font-semibold text-emerald-300">
                                  {item.categoryName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-teal-200">{item.examBoard}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {QUESTION_LEVEL_LABELS[item.educationLevel] || 'Enfermagem'}
                                </span>
                                {item.wrongCount > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={
                                        item.needsReview ? 'text-amber-300 font-medium' : 'text-teal-300 font-medium'
                                      }
                                    >
                                      {item.needsReview
                                        ? `${item.wrongCount} erro(s) · Pendente`
                                        : 'Dominada na revisão'}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="mt-2 text-sm sm:text-[15px] font-medium text-white leading-relaxed">
                                {item.statement}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={togglingFavId === item.questionId}
                                onClick={() => handleToggleFavorite(item.questionId)}
                                title={
                                  item.isFavorite
                                    ? 'Remover das favoritas'
                                    : 'Salvar nas favoritas'
                                }
                                aria-label={
                                  item.isFavorite
                                    ? 'Remover das favoritas'
                                    : 'Salvar nas favoritas'
                                }
                                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                                  item.isFavorite
                                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                                    : 'bg-white/4 border-white/10 text-slate-400 hover:text-white'
                                }`}
                              >
                                <Star
                                  className={`w-4 h-4 ${item.isFavorite ? 'fill-current' : ''}`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedQuestionId(isExpanded ? null : item.questionId)
                                }
                                className="px-3 h-10 rounded-xl bg-white/4 hover:bg-white/8 border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <span>{isExpanded ? 'Ocultar' : 'Gabarito'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                                transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: PREMIUM_EASE }}
                                className="mt-4 pt-4 border-t border-white/8 space-y-2.5 text-sm"
                              >
                                <p className="text-emerald-300 font-semibold">
                                  Alternativa {item.correctOption}:{' '}
                                  <span className="font-normal text-slate-100">{correctText}</span>
                                </p>
                                <p className="text-slate-300 leading-relaxed">{item.explanation}</p>
                                <p className="text-xs text-teal-300/80">
                                  Referência: {item.referenceSource}
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
                </SubTabTransition>
              </StaggerGroup>
            )}

            {/* ============================================================= */}
            {/* TAB 2: MAPA DE DESEMPENHO POR DISCIPLINA                      */}
            {/* ============================================================= */}
            {subTab === 'disciplines' && analytics && (
              <StaggerGroup className="space-y-5">
                {/* Priority Weak Areas Spotlight */}
                {weakDisciplines.length > 0 && (
                  <RevealItem>
                  <div className="kq-surface-elevated rounded-2xl p-5 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div>
                        <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Pontos Fracos Prioritários</span>
                        </p>
                        <h3 className="font-display text-lg font-bold text-white mt-0.5">
                          Disciplinas com maior ganho potencial de nota
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onStartMode('custom_board', {
                            categoryId: weakDisciplines[0].categoryId,
                            questionCount: 10,
                            forceNew: true,
                          })
                        }
                        className="kq-cta-primary min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        <Target className="w-4 h-4 shrink-0" />
                        <span>Treinar Ponto Mais Fraco</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {weakDisciplines.map((d) => (
                        <button
                          key={d.categoryId}
                          type="button"
                          onClick={() =>
                            onStartMode('custom_board', {
                              categoryId: d.categoryId,
                              questionCount: 10,
                              forceNew: true,
                            })
                          }
                          className="p-4 rounded-xl bg-[#06141c] hover:bg-[#091f2a] border border-amber-400/25 hover:border-amber-400/50 text-left transition-all cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{d.name}</p>
                            <p className="font-mono-num text-xs text-amber-300 mt-1">
                              {d.accuracy}% de acerto · {d.correctCount}/{d.answeredCount}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                  </RevealItem>
                )}

                {/* Full 12 Nursing Disciplines Performance Grid */}
                <RevealItem>
                <div className="kq-surface rounded-2xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-white">
                        Mapa Completo das 12 Áreas da Enfermagem
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Banco oficial com{' '}
                        <span className="font-mono-num text-emerald-300 font-semibold">
                          {analytics.totalQuestionsInBank}
                        </span>{' '}
                        questões verificadas distribuídas nas 12 disciplinas.
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-white/6">
                    {analytics.disciplines.map((d) => {
                      const statusText =
                        d.status === 'forte'
                          ? 'Forte'
                          : d.status === 'evolucao'
                            ? 'Em evolução'
                            : d.status === 'prioridade'
                              ? 'Prioridade'
                              : 'Não iniciada';
                      const statusColor =
                        d.status === 'forte'
                          ? 'text-emerald-300'
                          : d.status === 'evolucao'
                            ? 'text-teal-300'
                            : d.status === 'prioridade'
                              ? 'text-amber-300'
                              : 'text-slate-500';
                      const barColor =
                        d.status === 'forte'
                          ? 'bg-emerald-400'
                          : d.status === 'evolucao'
                            ? 'bg-teal-400'
                            : d.status === 'prioridade'
                              ? 'bg-amber-400'
                              : 'bg-white/10';

                      return (
                        <div
                          key={d.categoryId}
                          className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-white">{d.name}</p>
                              <div className="flex items-center gap-2 text-xs font-mono-num">
                                <span className={`font-semibold ${statusColor}`}>
                                  {d.accuracy !== null ? `${d.accuracy}%` : '—'} · {statusText}
                                </span>
                                <span className="text-slate-500" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-400">
                                  {d.correctCount}/{d.answeredCount} acertos
                                </span>
                              </div>
                            </div>

                            <div className="mt-2 h-1.5 rounded-full bg-white/8 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                                style={{ width: `${d.accuracy ?? 0}%` }}
                              />
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-mono-num">
                              <span>{d.totalQuestionsInBank} questões no banco</span>
                              {d.pendingErrorsCount > 0 && (
                                <span className="text-amber-300">
                                  {d.pendingErrorsCount} erro(s) no caderno
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onStartMode('custom_board', {
                                categoryId: d.categoryId,
                                questionCount: 10,
                                forceNew: true,
                              })
                            }
                            className="px-4 py-2 min-h-[40px] rounded-xl bg-white/5 hover:bg-emerald-600 border border-white/10 hover:border-emerald-400 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap flex items-center justify-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Treinar</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
                </RevealItem>
              </StaggerGroup>
            )}

            {/* ============================================================= */}
            {/* TAB 3: SIMULADO PERSONALIZADO POR BANCA                       */}
            {/* ============================================================= */}
            {subTab === 'boards' && analytics && (
              <StaggerGroup className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Configurator */}
                <RevealItem className="lg:col-span-8 kq-surface-elevated rounded-2xl p-5 sm:p-6 space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">
                      1. Escolha a Banca Examinadora
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Treine diretamente no estilo do edital que você vai prestar.
                    </p>
                    <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {analytics.boardCounts.map((board) => {
                        const active = selectedBoard === board.id;
                        return (
                          <button
                            key={board.id}
                            type="button"
                            onClick={() => setSelectedBoard(board.id)}
                            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-emerald-500/15 border-emerald-400 text-white'
                                : 'bg-[#06141c] border-white/8 hover:border-emerald-400/35 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-sm font-bold text-white">
                                {board.label}
                              </span>
                              <span className="font-mono-num text-xs text-emerald-300 font-semibold shrink-0">
                                {board.questionCount} q.
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              {board.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Discipline Selector */}
                  <div className="pt-5 border-t border-white/8">
                    <h3 className="font-display text-lg font-bold text-white">
                      2. Escolha a Disciplina de Enfermagem
                    </h3>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId('ALL')}
                        className={`px-3.5 py-2.5 min-h-[42px] rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                          selectedCategoryId === 'ALL'
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-[#06141c] border-white/8 hover:border-emerald-400/35 text-slate-300'
                        }`}
                      >
                        Todas as 12 Disciplinas (Prova Completa)
                      </button>
                      {analytics.disciplines.map((d) => {
                        const active = selectedCategoryId === d.categoryId;
                        return (
                          <button
                            key={d.categoryId}
                            type="button"
                            onClick={() => setSelectedCategoryId(d.categoryId)}
                            className={`px-3.5 py-2.5 min-h-[42px] rounded-xl border text-left text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              active
                                ? 'bg-emerald-600 border-emerald-400 text-white font-semibold'
                                : 'bg-[#06141c] border-white/8 hover:border-emerald-400/35 text-slate-300'
                            }`}
                          >
                            <span className="truncate">{d.name}</span>
                            <span className="font-mono-num text-[11px] opacity-80 shrink-0">
                              {d.totalQuestionsInBank}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 3: Question Count */}
                  <div className="pt-5 border-t border-white/8">
                    <h3 className="font-display text-lg font-bold text-white">
                      3. Quantidade de Questões
                    </h3>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      {[5, 10, 15, 20].map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setQuestionCount(qty)}
                          className={`px-5 py-2.5 min-h-[42px] rounded-xl border font-mono-num text-sm font-bold transition-colors cursor-pointer ${
                            questionCount === qty
                              ? 'bg-emerald-600 border-emerald-400 text-white'
                              : 'bg-[#06141c] border-white/10 hover:border-emerald-400/35 text-slate-300'
                          }`}
                        >
                          {qty} questões
                        </button>
                      ))}
                    </div>
                  </div>
                </RevealItem>

                {/* Right Launch Summary */}
                <RevealItem className="lg:col-span-4 kq-surface rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-6">
                  <div>
                    <p className="text-xs font-semibold text-emerald-400">Resumo do Simulado</p>
                    <h4 className="font-display text-xl font-bold text-white mt-1">
                      Caderno Personalizado
                    </h4>
                  </div>

                  <dl className="space-y-3 text-xs border-y border-white/8 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Banca</dt>
                      <dd className="font-semibold text-white text-right">
                        {selectedBoardMeta?.label || selectedBoard}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Disciplina</dt>
                      <dd className="font-semibold text-white text-right truncate max-w-[180px]">
                        {selectedCategoryId === 'ALL'
                          ? 'Todas (12 áreas)'
                          : analytics.disciplines.find((d) => d.categoryId === selectedCategoryId)
                              ?.name || 'Selecionada'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Questões</dt>
                      <dd className="font-mono-num font-semibold text-emerald-300">
                        Até {questionCount} questões
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-400">Ajudas Ativas</dt>
                      <dd className="font-medium text-teal-300 text-right">
                        Cartas · Preceptores · 3 Pulos
                      </dd>
                    </div>
                  </dl>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    Todas as questões respondidas alimentam automaticamente seu Mapa de Desempenho,
                    sua Ofensiva Diária e seu Caderno de Erros.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      onStartMode('custom_board', {
                        examBoard: selectedBoard,
                        categoryId: selectedCategoryId === 'ALL' ? undefined : selectedCategoryId,
                        questionCount,
                        forceNew: true,
                      })
                    }
                    className="kq-cta-primary w-full min-h-[50px] px-5 py-3 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>Iniciar Simulado por Banca</span>
                  </button>
                </RevealItem>
              </StaggerGroup>
            )}
        </div>
      )}
      </SubTabTransition>
    </StaggerGroup>
  );
}
