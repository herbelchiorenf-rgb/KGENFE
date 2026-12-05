import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Ban,
  BellRing,
  Check,
  CheckCircle2,
  Flame,
  Lightbulb,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import {
  DIFFICULTY_META,
  QUESTION_LEVEL_LABELS,
  type Difficulty,
  type QuestionEducationLevel,
} from '../shared/gameData.ts';

interface AdminAnalytics {
  kpis: {
    totalUsers: number;
    activeUsers7d: number;
    totalMatches: number;
    averageAccuracy: number;
    avgResponseSeconds: number;
    approvedQuestions: number;
    pendingAiQuestions: number;
  };
  charts: {
    categoryPopularity: Array<{ name: string; players: number }>;
    hardestPhases: Array<{ phase: number; attempts: number; avgAccuracy: number }>;
    questionsByDifficulty: Array<{ difficulty: string; count: number; accuracy: number }>;
    recentMatchesByMode: Array<{ mode: string; count: number; avgScore: number }>;
  };
}

interface AdminQuestion {
  id: number;
  statement: string;
  categoryId: number;
  categoryName: string;
  subcategory: string;
  difficulty: Difficulty;
  educationLevel: QuestionEducationLevel;
  examBoard: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  hint: string;
  referenceSource: string;
  status: 'pending_ai' | 'approved' | 'rejected';
  aiGenerated: boolean;
  timesAnswered: number;
  timesCorrect: number;
}

interface SettingRow {
  difficulty: Difficulty;
  basePoints: number;
  timerSeconds: number;
  xpReward: number;
  coinReward: number;
}

interface AdminUserRow {
  id: number;
  email: string;
  username: string | null;
  displayName: string;
  role: string;
  isSuspended: boolean;
  level: number;
  phasesCompleted: number;
  competitiveScore: number;
  totalAnswered: number;
  totalCorrect: number;
}

interface AuditLogRow {
  id: number;
  actorUserId: number | null;
  action: string;
  entity: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

interface AdminPushStats {
  activeSubscriptions: number;
  uniqueUsers: number;
  dailyStreakEnabled: number;
  dailyTipEnabled: number;
  challengesEnabled: number;
  tournamentsEnabled: number;
  pendingStreakDevices: number;
  pendingDailyTipDevices: number;
  vapidSource: 'env' | 'db';
}

export function AdminPanelView() {
  const { categories } = useAuth();
  const [section, setSection] = useState<'analytics' | 'questions' | 'ai' | 'settings' | 'users'>(
    'analytics'
  );
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_ai' | 'approved' | 'rejected'>(
    'all'
  );
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // AI Generator State
  const [aiCategoryId, setAiCategoryId] = useState<number>(categories[0]?.id || 1);
  const [aiDifficulty, setAiDifficulty] = useState<Difficulty>('dificil');
  const [aiEducationLevel, setAiEducationLevel] = useState<QuestionEducationLevel>('superior');
  const [aiTopicHint, setAiTopicHint] = useState('');
  const [aiCount, setAiCount] = useState(3);
  const [generatingAi, setGeneratingAi] = useState(false);

  // Manual Question Creation State
  const [showNewQ, setShowNewQ] = useState(false);
  const [newQ, setNewQ] = useState({
    statement: '',
    categoryId: categories[0]?.id || 1,
    subcategory: '',
    difficulty: 'medio' as Difficulty,
    educationLevel: 'ambos' as QuestionEducationLevel,
    examBoard: 'EBSERH / FGV',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctOption: 'A' as 'A' | 'B' | 'C' | 'D',
    explanation: '',
    hint: '',
    referenceSource: '',
  });

  // New Tournament State
  const [newTour, setNewTour] = useState({
    title: '',
    description: '',
    difficulty: 'dificil' as Difficulty,
    questionCount: 6,
    durationDays: 14,
    prizeCoins: 600,
    prizeXp: 900,
  });

  // Push Notifications Broadcast State
  const [pushStats, setPushStats] = useState<AdminPushStats | null>(null);
  const [pushForm, setPushForm] = useState({
    target: 'all' as 'all' | 'streak_reminder' | 'tournaments',
    title: '',
    body: '',
  });
  const [sendingPush, setSendingPush] = useState(false);

  useEffect(() => {
    if (categories.length > 0) {
      if (!categories.some((c) => c.id === aiCategoryId)) {
        setAiCategoryId(categories[0].id);
      }
      if (!categories.some((c) => c.id === newQ.categoryId)) {
        setNewQ((prev) => ({ ...prev, categoryId: categories[0].id }));
      }
    }
  }, [categories, aiCategoryId, newQ.categoryId]);

  const loadAnalytics = async () => {
    const res = await apiRequest<AdminAnalytics>('/api/admin/analytics');
    setAnalytics(res);
  };

  const loadQuestions = async (filter = statusFilter) => {
    const res = await apiRequest<AdminQuestion[]>(`/api/admin/questions?status=${filter}`);
    setQuestions(res);
  };

  const loadSettings = async () => {
    const res = await apiRequest<SettingRow[]>('/api/admin/settings');
    setSettings(res);
  };

  const loadUsersAndLogs = async () => {
    const [u, l] = await Promise.all([
      apiRequest<AdminUserRow[]>('/api/admin/users'),
      apiRequest<AuditLogRow[]>('/api/admin/audit-logs'),
    ]);
    setUsersList(u);
    setAuditLogs(l);
  };

  const loadPushStats = async () => {
    const stats = await apiRequest<AdminPushStats>('/api/admin/push/stats');
    setPushStats(stats);
  };

  useEffect(() => {
    loadAnalytics().catch(console.error);
    loadQuestions().catch(console.error);
    loadSettings().catch(console.error);
    loadUsersAndLogs().catch(console.error);
    loadPushStats().catch(console.error);
  }, []);

  const handleGenerateAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingAi(true);
    setNotice(null);
    try {
      const res = await apiRequest<{ message: string; count: number }>(
        '/api/admin/questions/generate-ai',
        {
          method: 'POST',
          body: {
            categoryId: aiCategoryId,
            difficulty: aiDifficulty,
            educationLevel: aiEducationLevel,
            topicHint: aiTopicHint.trim() || undefined,
            count: aiCount,
          },
        }
      );
      setNotice({ type: 'ok', text: res.message });
      setStatusFilter('pending_ai');
      await Promise.all([loadQuestions('pending_ai'), loadAnalytics()]);
      setSection('questions');
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleQuestionStatus = async (id: number, status: 'approved' | 'rejected') => {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/questions/${id}/status`, {
        method: 'POST',
        body: { status },
      });
      await Promise.all([loadQuestions(statusFilter), loadAnalytics()]);
      setNotice({
        type: 'ok',
        text: status === 'approved' ? 'Questão aprovada e publicada na campanha.' : 'Questão rejeitada.',
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    }
  };

  const handleDeleteQuestion = async (id: number) => {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/questions/${id}`, { method: 'DELETE' });
      await Promise.all([loadQuestions(statusFilter), loadAnalytics()]);
      setNotice({ type: 'ok', text: 'Questão removida/arquivada.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    }
  };

  const handleCreateManualQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/questions', {
        method: 'POST',
        body: { ...newQ, status: 'approved' },
      });
      setShowNewQ(false);
      setNewQ({
        statement: '',
        categoryId: categories[0]?.id || 1,
        subcategory: '',
        difficulty: 'medio',
        educationLevel: 'ambos',
        examBoard: 'EBSERH / FGV',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctOption: 'A',
        explanation: '',
        hint: '',
        referenceSource: '',
      });
      await Promise.all([loadQuestions(statusFilter), loadAnalytics()]);
      setNotice({ type: 'ok', text: 'Questão de Enfermagem cadastrada e aprovada no banco.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    }
  };

  const handleSaveSetting = async (row: SettingRow) => {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/settings/${row.difficulty}`, {
        method: 'PATCH',
        body: {
          basePoints: Number(row.basePoints),
          timerSeconds: Number(row.timerSeconds),
          xpReward: Number(row.xpReward),
          coinReward: Number(row.coinReward),
        },
      });
      setNotice({
        type: 'ok',
        text: `Regra de ${DIFFICULTY_META[row.difficulty]?.label || row.difficulty} atualizada.`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/tournaments', {
        method: 'POST',
        body: newTour,
      });
      setNewTour({
        title: '',
        description: '',
        difficulty: 'dificil',
        questionCount: 6,
        durationDays: 14,
        prizeCoins: 600,
        prizeXp: 900,
      });
      setNotice({ type: 'ok', text: 'Novo torneio de Enfermagem publicado!' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    }
  };

  const handleSendPushBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingPush(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        attempted: number;
        delivered: number;
        removed: number;
        failed: number;
      }>('/api/admin/push/broadcast', {
        method: 'POST',
        body: {
          target: pushForm.target,
          title: pushForm.title.trim(),
          body: pushForm.body.trim(),
          url: '/',
        },
      });
      setPushForm((prev) => ({ ...prev, title: '', body: '' }));
      await Promise.all([loadPushStats(), loadUsersAndLogs()]);
      setNotice({
        type: 'ok',
        text:
          res.attempted === 0
            ? 'Nenhum dispositivo elegível encontrado para este público.'
            : `Notificação disparada: ${res.delivered} entregue(s) de ${res.attempted} aparelho(s).`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message || 'Erro ao enviar notificação push.' });
    } finally {
      setSendingPush(false);
    }
  };

  const handleQuickStreakReminder = async () => {
    setSendingPush(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        attempted: number;
        delivered: number;
        removed: number;
      }>('/api/admin/push/broadcast', {
        method: 'POST',
        body: {
          target: 'streak_reminder',
          title: 'Sua ofensiva de Enfermagem espera por você!',
          body: 'Responda 5 questões rápidas hoje para manter sua sequência ativa e subir no ranking.',
          url: '/',
        },
      });
      await Promise.all([loadPushStats(), loadUsersAndLogs()]);
      setNotice({
        type: 'ok',
        text:
          res.attempted === 0
            ? 'Todos os inscritos com alerta diário já estudaram hoje!'
            : `Lembrete de ofensiva enviado para ${res.delivered} de ${res.attempted} aparelho(s) pendentes.`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message || 'Erro ao disparar lembrete de ofensiva.' });
    } finally {
      setSendingPush(false);
    }
  };

  const handleRunDailyTipScheduler = async () => {
    setSendingPush(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        attempted: number;
        delivered: number;
        removed: number;
        tipTitle: string;
      }>('/api/admin/push/run-daily-tip-scheduler', {
        method: 'POST',
        body: { forceAllPending: true },
      });
      await Promise.all([loadPushStats(), loadUsersAndLogs()]);
      setNotice({
        type: 'ok',
        text:
          res.attempted === 0
            ? 'Todos os inscritos com alerta da Dica do Dia já leram ou já foram notificados hoje.'
            : `Dica do Dia ("${res.tipTitle}") enviada para ${res.delivered} de ${res.attempted} aparelho(s) pendentes.`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message || 'Erro ao disparar lembretes da Dica do Dia.' });
    } finally {
      setSendingPush(false);
    }
  };

  const handleToggleSuspend = async (userRow: AdminUserRow) => {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/users/${userRow.id}/suspend`, {
        method: 'PATCH',
        body: { isSuspended: !userRow.isSuspended },
      });
      await loadUsersAndLogs();
      setNotice({
        type: 'ok',
        text: userRow.isSuspended ? 'Conta reativada.' : 'Conta suspensa por moderação.',
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    }
  };

  return (
    <StaggerGroup className="space-y-6 pb-8">
      <RevealItem className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-400">Administração Clínica Protegida</p>
          <h2 className="font-display text-2xl font-bold text-white">
            Painel Administrativo · Enfermagem
          </h2>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-[#071820] border border-emerald-500/15">
          {[
            ['analytics', 'Analytics'],
            ['questions', `Questões (${analytics?.kpis.pendingAiQuestions || 0} pendentes)`],
            ['ai', 'Gerador IA'],
            ['settings', 'Regras & Torneios'],
            ['users', 'Candidatos & Auditoria'],
          ].map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setSection(k as typeof section)}
              className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                section === k ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </RevealItem>

      {notice && (
        <div
          className={`p-3.5 rounded-xl text-sm border ${
            notice.type === 'ok'
              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/12 border-rose-500/30 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      <SubTabTransition tabKey={section}>
      {/* ANALYTICS DASHBOARD */}
      {section === 'analytics' && analytics && (
        <StaggerGroup fast className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              ['Candidatos', analytics.kpis.totalUsers],
              ['Ativos (7d)', analytics.kpis.activeUsers7d],
              ['Simulados', analytics.kpis.totalMatches],
              ['Acerto Médio', `${analytics.kpis.averageAccuracy}%`],
              ['Tempo Médio', `${analytics.kpis.avgResponseSeconds}s`],
              ['Banco Ativo', analytics.kpis.approvedQuestions],
            ].map(([label, val]) => (
              <RevealItem key={String(label)} subtle className="kq-surface rounded-2xl p-4">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="font-mono-num text-xl font-bold text-white mt-1">{val}</p>
              </RevealItem>
            ))}
          </div>

          <RevealItem className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="kq-surface rounded-2xl p-5">
              <h3 className="font-display text-base font-bold text-white mb-4">
                Questões de Enfermagem por Dificuldade
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.questionsByDifficulty}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="difficulty" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#06141b',
                        border: '1px solid rgba(52,211,153,0.2)',
                        borderRadius: '12px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="count" name="Questões" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="kq-surface rounded-2xl p-5">
              <h3 className="font-display text-base font-bold text-white mb-4">
                Disciplinas Mais Escolhidas pelos Candidatos
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.categoryPopularity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} interval={0} angle={-15} textAnchor="end" height={50} />
                    <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#06141b',
                        border: '1px solid rgba(52,211,153,0.2)',
                        borderRadius: '12px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="players" name="Candidatos" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </RevealItem>
        </StaggerGroup>
      )}

      {/* AI QUESTION GENERATOR (HUMAN VALIDATION PIPELINE) */}
      {section === 'ai' && (
        <form onSubmit={handleGenerateAi} className="kq-surface-elevated rounded-2xl p-6 max-w-2xl space-y-5">
          <div>
            <p className="text-xs font-semibold text-emerald-400">Banca Examinadora Assistida por IA</p>
            <h3 className="font-display text-xl font-bold text-white mt-1">
              Gerar Rascunhos de Questões de Enfermagem com Gemini
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Nenhuma questão gerada entra automaticamente na campanha. Todas entram como{' '}
              <strong className="text-amber-300">Pendente de Validação</strong> para curadoria
              técnica (COFEN, SUS, AHA, ANVISA e MS).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Disciplina</label>
              <select
                value={aiCategoryId}
                onChange={(e) => setAiCategoryId(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#06141b]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Nível do Cargo</label>
              <select
                value={aiEducationLevel}
                onChange={(e) => setAiEducationLevel(e.target.value as QuestionEducationLevel)}
                className="w-full h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              >
                <option value="medio" className="bg-[#06141b]">Nível Médio (Técnico)</option>
                <option value="superior" className="bg-[#06141b]">Nível Superior (Enfermeiro)</option>
                <option value="ambos" className="bg-[#06141b]">Médio e Superior</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Dificuldade</label>
              <select
                value={aiDifficulty}
                onChange={(e) => setAiDifficulty(e.target.value as Difficulty)}
                className="w-full h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              >
                {Object.entries(DIFFICULTY_META).map(([k, v]) => (
                  <option key={k} value={k} className="bg-[#06141b]">
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Subtema / Banca Alvo (opcional)
              </label>
              <input
                type="text"
                value={aiTopicHint}
                onChange={(e) => setAiTopicHint(e.target.value)}
                placeholder="Ex: Resolução COFEN 736/2024, Sepse UTI, Cálculo de Gotejamento, Senado Federal..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Quantidade</label>
              <select
                value={aiCount}
                onChange={(e) => setAiCount(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n} className="bg-[#06141b]">
                    {n} questão(ões)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={generatingAi}
            className="px-6 py-3 min-h-[46px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>{generatingAi ? 'Elaborando questões de Enfermagem...' : 'Gerar para Fila de Validação'}</span>
          </button>
        </form>
      )}

      {/* QUESTION BANK & MODERATION QUEUE */}
      {section === 'questions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {[
                ['all', 'Todas'],
                ['pending_ai', 'Pendentes IA'],
                ['approved', 'Aprovadas'],
                ['rejected', 'Rejeitadas'],
              ].map(([st, lbl]) => (
                <button
                  key={st}
                  onClick={() => {
                    setStatusFilter(st as typeof statusFilter);
                    loadQuestions(st as typeof statusFilter);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer border ${
                    statusFilter === st
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : 'bg-[#071820] text-slate-400 border-white/10'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowNewQ((v) => !v)}
              className="px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Questão</span>
            </button>
          </div>

          {showNewQ && (
            <form onSubmit={handleCreateManualQuestion} className="kq-surface-elevated rounded-2xl p-5 space-y-4">
              <h4 className="font-display text-base font-bold text-white">
                Nova Questão Validada de Enfermagem
              </h4>
              <textarea
                required
                rows={2}
                placeholder="Enunciado clínico / questão de concurso..."
                value={newQ.statement}
                onChange={(e) => setNewQ({ ...newQ, statement: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <select
                  value={newQ.categoryId}
                  onChange={(e) => setNewQ({ ...newQ, categoryId: Number(e.target.value) })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#06141b]">
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Subtema"
                  value={newQ.subcategory}
                  onChange={(e) => setNewQ({ ...newQ, subcategory: e.target.value })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                />
                <select
                  value={newQ.educationLevel}
                  onChange={(e) =>
                    setNewQ({ ...newQ, educationLevel: e.target.value as QuestionEducationLevel })
                  }
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                >
                  <option value="medio" className="bg-[#06141b]">Nível Médio</option>
                  <option value="superior" className="bg-[#06141b]">Nível Superior</option>
                  <option value="ambos" className="bg-[#06141b]">Médio e Superior</option>
                </select>
                <input
                  required
                  placeholder="Banca (ex: FGV / EBSERH)"
                  value={newQ.examBoard}
                  onChange={(e) => setNewQ({ ...newQ, examBoard: e.target.value })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                />
                <select
                  value={newQ.difficulty}
                  onChange={(e) => setNewQ({ ...newQ, difficulty: e.target.value as Difficulty })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                >
                  {Object.entries(DIFFICULTY_META).map(([k, v]) => (
                    <option key={k} value={k} className="bg-[#06141b]">
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['A', 'B', 'C', 'D'] as const).map((letter) => (
                  <input
                    key={letter}
                    required
                    placeholder={`Alternativa ${letter}`}
                    value={(newQ as any)[`option${letter}`]}
                    onChange={(e) => setNewQ({ ...newQ, [`option${letter}`]: e.target.value })}
                    className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={newQ.correctOption}
                  onChange={(e) => setNewQ({ ...newQ, correctOption: e.target.value as 'A' | 'B' | 'C' | 'D' })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                >
                  {['A', 'B', 'C', 'D'].map((l) => (
                    <option key={l} value={l} className="bg-[#06141b]">
                      Correta: {l}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Dica do preceptor (sem entregar resposta)"
                  value={newQ.hint}
                  onChange={(e) => setNewQ({ ...newQ, hint: e.target.value })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                />
                <input
                  required
                  placeholder="Referência (COFEN, Lei, MS, AHA...)"
                  value={newQ.referenceSource}
                  onChange={(e) => setNewQ({ ...newQ, referenceSource: e.target.value })}
                  className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                />
              </div>
              <textarea
                required
                rows={2}
                placeholder="Gabarito comentado e fundamentação clínica..."
                value={newQ.explanation}
                onChange={(e) => setNewQ({ ...newQ, explanation: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewQ(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Salvar e Publicar
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {questions.map((q) => (
              <div key={q.id} className="kq-surface rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-semibold text-emerald-300">{q.categoryName}</span>
                      <span>·</span>
                      <span className="text-teal-200">{q.examBoard || 'EBSERH / FGV'}</span>
                      <span>·</span>
                      <span>{QUESTION_LEVEL_LABELS[q.educationLevel] || 'Médio e Superior'}</span>
                      <span>·</span>
                      <span>{DIFFICULTY_META[q.difficulty]?.label || q.difficulty}</span>
                      <span>·</span>
                      <span
                        className={
                          q.status === 'approved'
                            ? 'text-emerald-400'
                            : q.status === 'pending_ai'
                              ? 'text-amber-300 font-semibold'
                              : 'text-rose-400'
                        }
                      >
                        {q.status === 'approved'
                          ? 'Aprovada'
                          : q.status === 'pending_ai'
                            ? 'Aguardando Validação IA'
                            : 'Rejeitada'}
                      </span>
                    </div>
                    <p className="font-medium text-white mt-2">{q.statement}</p>
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                      {(['A', 'B', 'C', 'D'] as const).map((l) => (
                        <p
                          key={l}
                          className={
                            q.correctOption === l ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                          }
                        >
                          {l}) {(q as any)[`option${l}`]}
                        </p>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      <strong>Gabarito comentado:</strong> {q.explanation} ({q.referenceSource})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {q.status !== 'approved' && (
                      <button
                        onClick={() => handleQuestionStatus(q.id, 'approved')}
                        title="Aprovar questão"
                        className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Aprovar
                      </button>
                    )}
                    {q.status === 'pending_ai' && (
                      <button
                        onClick={() => handleQuestionStatus(q.id, 'rejected')}
                        title="Rejeitar"
                        className="p-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteQuestion(q.id)}
                      title="Excluir"
                      className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SETTINGS & TOURNAMENTS */}
      {section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 kq-surface rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">
              Pontuações e Cronômetros por Dificuldade
            </h3>
            <div className="space-y-3">
              {settings.map((row) => (
                <div
                  key={row.difficulty}
                  className="p-4 rounded-xl bg-[#06141b] border border-white/8 grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end"
                >
                  <div className="col-span-2 sm:col-span-1">
                    <p className="text-xs font-bold text-emerald-300">
                      {DIFFICULTY_META[row.difficulty]?.label || row.difficulty}
                    </p>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Pontos Base</label>
                    <input
                      type="number"
                      value={row.basePoints}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev.map((s) =>
                            s.difficulty === row.difficulty
                              ? { ...s, basePoints: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg bg-[#091e27] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Tempo (s)</label>
                    <input
                      type="number"
                      value={row.timerSeconds}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev.map((s) =>
                            s.difficulty === row.difficulty
                              ? { ...s, timerSeconds: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg bg-[#091e27] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">XP Base</label>
                    <input
                      type="number"
                      value={row.xpReward}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev.map((s) =>
                            s.difficulty === row.difficulty
                              ? { ...s, xpReward: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg bg-[#091e27] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <button
                    onClick={() => handleSaveSetting(row)}
                    className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateTournament} className="lg:col-span-5 kq-surface rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">Criar Novo Torneio</h3>
            <input
              required
              placeholder="Título do torneio de Enfermagem"
              value={newTour.title}
              onChange={(e) => setNewTour({ ...newTour, title: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
            />
            <textarea
              required
              rows={2}
              placeholder="Descrição das regras e banca referência..."
              value={newTour.description}
              onChange={(e) => setNewTour({ ...newTour, description: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newTour.difficulty}
                onChange={(e) => setNewTour({ ...newTour, difficulty: e.target.value as Difficulty })}
                className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
              >
                {Object.entries(DIFFICULTY_META).map(([k, v]) => (
                  <option key={k} value={k} className="bg-[#06141b]">
                    {v.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={3}
                max={15}
                value={newTour.questionCount}
                onChange={(e) => setNewTour({ ...newTour, questionCount: Number(e.target.value) })}
                placeholder="Questões"
                className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm font-mono-num text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={newTour.prizeCoins}
                onChange={(e) => setNewTour({ ...newTour, prizeCoins: Number(e.target.value) })}
                placeholder="Prêmio Moedas"
                className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm font-mono-num text-white"
              />
              <input
                type="number"
                value={newTour.prizeXp}
                onChange={(e) => setNewTour({ ...newTour, prizeXp: Number(e.target.value) })}
                placeholder="Prêmio XP"
                className="h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm font-mono-num text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              Publicar Evento
            </button>
          </form>

          {/* PUSH NOTIFICATIONS DISPATCH CENTER */}
          <div className="lg:col-span-12 kq-surface rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Central de Notificações Push (Android & iOS)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Envie comunicados instantâneos ou lembretes de ofensiva para quem ativou alertas no celular.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={sendingPush}
                  onClick={handleRunDailyTipScheduler}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/35 text-teal-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>
                    Dica do Dia ({pushStats?.pendingDailyTipDevices ?? 0} pendente(s))
                  </span>
                </button>
                <button
                  type="button"
                  disabled={sendingPush}
                  onClick={handleQuickStreakReminder}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  <Flame className="w-4 h-4" />
                  <span>
                    Lembrete de Ofensiva ({pushStats?.pendingStreakDevices ?? 0} pendente(s))
                  </span>
                </button>
              </div>
            </div>

            {pushStats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
                  <p className="text-[11px] text-slate-400">Aparelhos Inscritos</p>
                  <p className="font-mono-num text-lg font-bold text-white mt-0.5">
                    {pushStats.activeSubscriptions}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
                  <p className="text-[11px] text-slate-400">Agendados · Dica do Dia</p>
                  <p className="font-mono-num text-lg font-bold text-teal-300 mt-0.5">
                    {pushStats.dailyTipEnabled}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
                  <p className="text-[11px] text-slate-400">Alertas de Desafios</p>
                  <p className="font-mono-num text-lg font-bold text-emerald-300 mt-0.5">
                    {pushStats.challengesEnabled}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#06141b] border border-white/8">
                  <p className="text-[11px] text-slate-400">Alertas de Torneios</p>
                  <p className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
                    {pushStats.tournamentsEnabled}
                  </p>
                </div>
              </div>
            )}

            <form
              onSubmit={handleSendPushBroadcast}
              className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-2 border-t border-white/8"
            >
              <div className="lg:col-span-3">
                <label className="block text-xs text-slate-400 mb-1.5">Público-alvo</label>
                <select
                  value={pushForm.target}
                  onChange={(e) =>
                    setPushForm((prev) => ({
                      ...prev,
                      target: e.target.value as 'all' | 'streak_reminder' | 'tournaments',
                    }))
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                >
                  <option value="all" className="bg-[#06141b]">
                    Todos os inscritos
                  </option>
                  <option value="streak_reminder" className="bg-[#06141b]">
                    Quem ainda não estudou hoje
                  </option>
                  <option value="tournaments" className="bg-[#06141b]">
                    Inscritos em Torneios
                  </option>
                </select>
              </div>
              <div className="lg:col-span-4">
                <label className="block text-xs text-slate-400 mb-1.5">Título da Notificação</label>
                <input
                  required
                  minLength={3}
                  maxLength={120}
                  placeholder="Ex: Novo simulado EBSERH disponível!"
                  value={pushForm.title}
                  onChange={(e) => setPushForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                />
              </div>
              <div className="lg:col-span-5">
                <label className="block text-xs text-slate-400 mb-1.5">Mensagem</label>
                <div className="flex gap-2">
                  <input
                    required
                    minLength={5}
                    maxLength={260}
                    placeholder="Texto curto que aparece na tela bloqueada..."
                    value={pushForm.body}
                    onChange={(e) => setPushForm((prev) => ({ ...prev, body: e.target.value }))}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={sendingPush}
                    className="px-4 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingPush ? 'Enviando...' : 'Enviar'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* USERS MODERATION & AUDIT LOGS */}
      {section === 'users' && (
        <div className="space-y-5">
          <div className="kq-surface rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-white/8 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">
                Gerenciamento de Candidatos
              </h3>
              <button
                onClick={loadUsersAndLogs}
                className="p-2 rounded-lg bg-white/6 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/8 text-xs text-slate-400">
                    <th className="py-3 px-4">Candidato</th>
                    <th className="py-3 px-4">Perfil</th>
                    <th className="py-3 px-4">Nível · Fases</th>
                    <th className="py-3 px-4">Pontuação</th>
                    <th className="py-3 px-4 text-right">Moderação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-white">{u.displayName}</p>
                        <p className="text-xs text-slate-400">
                          @{u.username || 'sem_nick'} · {u.email}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {u.role === 'admin' ? 'Admin' : u.isSuspended ? 'Suspensa' : 'Ativa'}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-300">
                        Nv.{u.level} · {u.phasesCompleted} fases
                      </td>
                      <td className="py-3 px-4 font-mono-num text-emerald-300 font-semibold">
                        {u.competitiveScore.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.role !== 'admin' && (
                          <button
                            onClick={() => handleToggleSuspend(u)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              u.isSuspended
                                ? 'bg-emerald-600/20 text-emerald-300'
                                : 'bg-rose-600/20 text-rose-300'
                            }`}
                          >
                            {u.isSuspended ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" /> Reativar
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5" /> Suspender
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="kq-surface rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-white mb-3 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-teal-400" />
              <span>Logs de Auditoria & Segurança</span>
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs font-mono-num">
              {auditLogs.length === 0 ? (
                <p className="text-slate-500 font-sans">Nenhum evento de auditoria registrado.</p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-[#06141b] border border-white/6 flex flex-wrap items-center justify-between gap-2 text-slate-300"
                  >
                    <span className="text-emerald-300">{log.action}</span>
                    <span className="text-slate-400">{log.entity}</span>
                    <span className="text-slate-500">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      </SubTabTransition>
    </StaggerGroup>
  );
}
