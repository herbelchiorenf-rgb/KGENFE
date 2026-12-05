import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  Shield,
  Swords,
  Trophy,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  EDUCATION_LEVEL_META,
  EXAM_BOARD_FILTERS,
  TEAM_CREST_OPTIONS,
} from '../shared/gameData.ts';
import type { ActiveMatchPayload } from './QuizArenaView.tsx';
import { OfflineStudyView } from './OfflineStudyView.tsx';
import { ShareableCardModal, type ShareCardPayload } from './ShareableCardModal.tsx';
import { PREMIUM_EASE, RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import { TeamCrest } from './TeamCrest.tsx';

export type ChallengeSubTab = 'duels' | 'teams' | 'offline';

interface CategoryOption {
  id: number;
  name: string;
}

interface DuelParticipant {
  id: number;
  userId: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
  totalTimeMs: number;
  displayName: string;
  username: string | null;
  level: number;
}

interface DuelSummary {
  id: number;
  code: string;
  title: string;
  categoryName: string;
  examBoard: string;
  questionCount: number;
  status: string;
  createdAt: string;
  creator: { id: number; displayName: string; username: string | null } | null;
  participants: DuelParticipant[];
  myAttempt: DuelParticipant | null;
  canPlay: boolean;
  leaderUserId: number | null;
}

interface TeamRow {
  id: number;
  name: string;
  tag: string;
  motto: string;
  accentColor: string;
  crestIcon?: string;
  inviteCode: string;
  leaderUserId: number;
  totalScore: number;
  battlesWon: number;
  memberCount: number;
  myRole?: string;
}

interface TeamMemberRow {
  userId: number;
  displayName: string;
  username: string | null;
  level: number;
  competitiveScore: number;
  role: string;
}

interface TeamBattleAttemptRow {
  id: number;
  teamId: number;
  userId: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
  displayName: string;
  username: string | null;
}

interface TeamBattleSummary {
  id: number;
  code: string;
  title: string;
  categoryName: string;
  examBoard: string;
  questionCount: number;
  status: string;
  challengerTeam: TeamRow | null;
  opponentTeam: TeamRow | null;
  challengerScore: number;
  opponentScore: number;
  challengerAttempts: TeamBattleAttemptRow[];
  opponentAttempts: TeamBattleAttemptRow[];
  winnerTeamId: number | null;
  endsAt: string;
  myAttempt: TeamBattleAttemptRow | null;
  isParticipantTeam: boolean;
  canAccept: boolean;
  canPlay: boolean;
}

interface ChallengesHubViewProps {
  initialSubTab?: ChallengeSubTab;
  initialDuelCode?: string | null;
  initialTeamCode?: string | null;
  initialBattleCode?: string | null;
  onLaunchPreparedMatch: (payload: ActiveMatchPayload) => void;
}

export function ChallengesHubView({
  initialSubTab = 'duels',
  initialDuelCode = null,
  initialTeamCode = null,
  initialBattleCode = null,
  onLaunchPreparedMatch,
}: ChallengesHubViewProps) {
  const { playerState } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [subTab, setSubTab] = useState<ChallengeSubTab>(initialSubTab);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(null);

  // 1v1 Duels state
  const [duels, setDuels] = useState<DuelSummary[]>([]);
  const [searchedDuel, setSearchedDuel] = useState<DuelSummary | null>(null);
  const [duelCodeInput, setDuelCodeInput] = useState(initialDuelCode || '');
  const [newDuelTitle, setNewDuelTitle] = useState('');
  const [newDuelCatId, setNewDuelCatId] = useState<string>('ALL');
  const [newDuelBoard, setNewDuelBoard] = useState<string>('ALL');
  const [creatingDuel, setCreatingDuel] = useState(false);
  const [startingCode, setStartingCode] = useState<string | null>(null);

  // Teams & Team Battles state
  const [myTeam, setMyTeam] = useState<TeamRow | null>(null);
  const [myTeamMembers, setMyTeamMembers] = useState<TeamMemberRow[]>([]);
  const [topTeams, setTopTeams] = useState<TeamRow[]>([]);
  const [myTeamBattles, setMyTeamBattles] = useState<TeamBattleSummary[]>([]);
  const [openBattles, setOpenBattles] = useState<TeamBattleSummary[]>([]);
  const [searchedBattle, setSearchedBattle] = useState<TeamBattleSummary | null>(null);

  const [teamNameInput, setTeamNameInput] = useState('');
  const [teamTagInput, setTeamTagInput] = useState('');
  const [teamMottoInput, setTeamMottoInput] = useState('');
  const [teamCrestInput, setTeamCrestInput] = useState<string>(TEAM_CREST_OPTIONS[0].id);
  const [editingCrest, setEditingCrest] = useState(false);
  const [editCrest, setEditCrest] = useState<string>(TEAM_CREST_OPTIONS[0].id);
  const [joinTeamCodeInput, setJoinTeamCodeInput] = useState(initialTeamCode || '');
  const [submittingTeam, setSubmittingTeam] = useState(false);

  const [battleTitleInput, setBattleTitleInput] = useState('');
  const [battleCatId, setBattleCatId] = useState<string>('ALL');
  const [battleBoard, setBattleBoard] = useState<string>('ALL');
  const [battleOpponentId, setBattleOpponentId] = useState<string>('OPEN');
  const [battleCodeInput, setBattleCodeInput] = useState(initialBattleCode || '');
  const [creatingBattle, setCreatingBattle] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, duelsData, teamsData, battlesData] = await Promise.all([
        apiRequest<CategoryOption[]>('/api/categories'),
        apiRequest<DuelSummary[]>('/api/duels'),
        apiRequest<{ myTeam: TeamRow | null; myTeamMembers: TeamMemberRow[]; topTeams: TeamRow[] }>(
          '/api/teams'
        ),
        apiRequest<{ myTeamBattles: TeamBattleSummary[]; openBattles: TeamBattleSummary[] }>(
          '/api/team-battles'
        ),
      ]);
      setCategories(cats);
      setDuels(duelsData);
      setMyTeam(teamsData.myTeam);
      setMyTeamMembers(teamsData.myTeamMembers);
      setTopTeams(teamsData.topTeams);
      setMyTeamBattles(battlesData.myTeamBattles);
      setOpenBattles(battlesData.openBattles);
    } catch (err: any) {
      setErrorMsg(err.message || 'Falha ao carregar central de desafios.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Auto-resolve deep links (?duelo=CODE, ?batalha=CODE)
  useEffect(() => {
    if (initialDuelCode) {
      setDuelCodeInput(initialDuelCode);
      setSubTab('duels');
      apiRequest<DuelSummary>(`/api/duels/${encodeURIComponent(initialDuelCode)}`)
        .then((d) => setSearchedDuel(d))
        .catch((e) => setErrorMsg(e.message));
    }
  }, [initialDuelCode]);

  useEffect(() => {
    if (initialTeamCode) {
      setJoinTeamCodeInput(initialTeamCode);
      setSubTab('teams');
    }
  }, [initialTeamCode]);

  useEffect(() => {
    if (initialBattleCode) {
      setBattleCodeInput(initialBattleCode);
      setSubTab('teams');
      apiRequest<TeamBattleSummary>(`/api/team-battles/${encodeURIComponent(initialBattleCode)}`)
        .then((b) => setSearchedBattle(b))
        .catch((e) => setErrorMsg(e.message));
    }
  }, [initialBattleCode]);

  const copyLink = async (key: string, url: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(key);
      setInfoMsg(msg);
      setTimeout(() => setCopiedCode(null), 2400);
    } catch {
      setErrorMsg('Não foi possível copiar o link automaticamente.');
    }
  };

  // --- 1v1 Duel Handlers ---
  const handleCreateDuel = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDuel(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const created = await apiRequest<DuelSummary>('/api/duels', {
        method: 'POST',
        body: {
          title: newDuelTitle.trim() || undefined,
          categoryId: newDuelCatId === 'ALL' ? null : Number(newDuelCatId),
          examBoard: newDuelBoard === 'ALL' ? null : newDuelBoard,
        },
      });
      setDuels((prev) => [created, ...prev]);
      setNewDuelTitle('');
      setInfoMsg(
        `Desafio 1×1 criado! Código ${created.code} — envie o link no WhatsApp ou jogue agora.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao criar desafio.');
    } finally {
      setCreatingDuel(false);
    }
  };

  const handleSearchDuel = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = duelCodeInput.trim().toUpperCase();
    if (!code) return;
    setErrorMsg(null);
    try {
      const found = await apiRequest<DuelSummary>(`/api/duels/${encodeURIComponent(code)}`);
      setSearchedDuel(found);
    } catch (err: any) {
      setSearchedDuel(null);
      setErrorMsg(err.message || 'Desafio não encontrado.');
    }
  };

  const handleStartDuel = async (code: string) => {
    setStartingCode(code);
    setErrorMsg(null);
    try {
      const matchPayload = await apiRequest<ActiveMatchPayload>(
        `/api/duels/${encodeURIComponent(code)}/start`,
        { method: 'POST' }
      );
      onLaunchPreparedMatch(matchPayload);
    } catch (err: any) {
      setErrorMsg(err.message || 'Não foi possível iniciar o duelo.');
    } finally {
      setStartingCode(null);
    }
  };

  // --- Teams & Battles Handlers ---
  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingTeam(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const selectedCrestMeta =
        TEAM_CREST_OPTIONS.find((c) => c.id === teamCrestInput) || TEAM_CREST_OPTIONS[0];
      await apiRequest('/api/teams', {
        method: 'POST',
        body: {
          name: teamNameInput.trim(),
          tag: teamTagInput.trim().toUpperCase(),
          motto: teamMottoInput.trim() || undefined,
          accentColor: selectedCrestMeta.primaryHex,
          crestIcon: teamCrestInput,
        },
      });
      setTeamNameInput('');
      setTeamTagInput('');
      setTeamMottoInput('');
      setInfoMsg('Equipe criada com sucesso! Convide sua turma ou colegas de plantão.');
      await loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao criar equipe.');
    } finally {
      setSubmittingTeam(false);
    }
  };

  const handleSaveTeamCrest = async () => {
    setSubmittingTeam(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const selectedCrestMeta =
        TEAM_CREST_OPTIONS.find((c) => c.id === editCrest) || TEAM_CREST_OPTIONS[0];
      await apiRequest('/api/teams/appearance', {
        method: 'PATCH',
        body: {
          accentColor: selectedCrestMeta.primaryHex,
          crestIcon: editCrest,
        },
      });
      setEditingCrest(false);
      setInfoMsg('Escudo da equipe atualizado com sucesso!');
      await loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao atualizar o escudo da equipe.');
    } finally {
      setSubmittingTeam(false);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinTeamCodeInput.trim().toUpperCase();
    if (!code) return;
    setSubmittingTeam(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await apiRequest('/api/teams/join', {
        method: 'POST',
        body: { inviteCode: code },
      });
      setJoinTeamCodeInput('');
      setInfoMsg('Você entrou na equipe! Pronto para disputar batalhas.');
      await loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Não foi possível entrar na equipe.');
    } finally {
      setSubmittingTeam(false);
    }
  };

  const handleLeaveTeam = async () => {
    setSubmittingTeam(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/teams/leave', { method: 'POST' });
      setInfoMsg('Você saiu da equipe.');
      await loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao sair da equipe.');
    } finally {
      setSubmittingTeam(false);
    }
  };

  const handleCreateBattle = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBattle(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const created = await apiRequest<TeamBattleSummary>('/api/team-battles', {
        method: 'POST',
        body: {
          title: battleTitleInput.trim() || undefined,
          opponentTeamId: battleOpponentId === 'OPEN' ? null : Number(battleOpponentId),
          categoryId: battleCatId === 'ALL' ? null : Number(battleCatId),
          examBoard: battleBoard === 'ALL' ? null : battleBoard,
        },
      });
      setBattleTitleInput('');
      setMyTeamBattles((prev) => [created, ...prev]);
      setInfoMsg(
        `Batalha entre Equipes criada (${created.code})! Compartilhe o link com sua equipe e com os rivais.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao criar batalha entre equipes.');
    } finally {
      setCreatingBattle(false);
    }
  };

  const handleSearchBattle = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = battleCodeInput.trim().toUpperCase();
    if (!code) return;
    setErrorMsg(null);
    try {
      const found = await apiRequest<TeamBattleSummary>(
        `/api/team-battles/${encodeURIComponent(code)}`
      );
      setSearchedBattle(found);
    } catch (err: any) {
      setSearchedBattle(null);
      setErrorMsg(err.message || 'Batalha não encontrada.');
    }
  };

  const handleAcceptBattle = async (code: string) => {
    setStartingCode(code);
    setErrorMsg(null);
    try {
      const accepted = await apiRequest<TeamBattleSummary>(
        `/api/team-battles/${encodeURIComponent(code)}/accept`,
        { method: 'POST' }
      );
      setSearchedBattle(accepted);
      setInfoMsg(`Desafio aceito! Todos os integrantes da sua equipe já podem jogar.`);
      await loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Não foi possível aceitar a batalha.');
    } finally {
      setStartingCode(null);
    }
  };

  const handleStartBattle = async (code: string) => {
    setStartingCode(code);
    setErrorMsg(null);
    try {
      const matchPayload = await apiRequest<ActiveMatchPayload>(
        `/api/team-battles/${encodeURIComponent(code)}/start`,
        { method: 'POST' }
      );
      onLaunchPreparedMatch(matchPayload);
    } catch (err: any) {
      setErrorMsg(err.message || 'Não foi possível iniciar a batalha.');
    } finally {
      setStartingCode(null);
    }
  };

  const user = playerState?.user;
  const trackMeta = EDUCATION_LEVEL_META[user?.educationLevel || 'superior'];

  const openDuelShareCard = (duel: DuelSummary) => {
    if (!user) return;
    const duelUrl = `${window.location.origin}/?duelo=${duel.code}`;
    const myRes = duel.myAttempt;
    setSharePayload({
      kicker: `Desafio 1×1 · Código ${duel.code}`,
      headline: duel.title,
      subtitle: myRes
        ? `Fiz ${myRes.correctCount}/${myRes.totalQuestions} acertos e ${myRes.score.toLocaleString('pt-BR')} pontos nas 10 questões de ${duel.categoryName}. Consegue bater meu placar?`
        : `10 questões idênticas de ${duel.categoryName} (${duel.examBoard}). Aceite o desafio no Knowledge Quest!`,
      accentHex: '#10B981',
      playerName: user.displayName,
      playerHandle: `@${user.username || 'enfermagem'}`,
      playerTrack: trackMeta.shortLabel,
      metrics: [
        {
          label: 'Meu Placar',
          value: myRes ? `${myRes.score.toLocaleString('pt-BR')}` : 'A jogar',
        },
        {
          label: 'Acertos',
          value: myRes ? `${myRes.correctCount}/${myRes.totalQuestions}` : `${duel.questionCount}Q`,
        },
        { label: 'Participantes', value: `${duel.participants.length}` },
        { label: 'Código', value: duel.code },
      ],
      shareText: myRes
        ? `Te desafio no Knowledge Quest Enfermagem! Fiz ${myRes.correctCount}/${myRes.totalQuestions} (${myRes.score} pts) em "${duel.title}". Entra pelo link com o código ${duel.code} para comparar nossos placares:`
        : `Te desafio nas mesmas 10 questões de Enfermagem em "${duel.title}"! Use o código ${duel.code} ou abra o link:`,
      shareUrl: duelUrl,
    });
  };

  const openBattleShareCard = (battle: TeamBattleSummary) => {
    if (!user) return;
    const battleUrl = `${window.location.origin}/?batalha=${battle.code}`;
    const leftName = battle.challengerTeam ? `[${battle.challengerTeam.tag}]` : 'Equipe A';
    const rightName = battle.opponentTeam ? `[${battle.opponentTeam.tag}]` : 'Vaga Aberta';
    setSharePayload({
      kicker: `Batalha entre Equipes · ${battle.code}`,
      headline: `${leftName} × ${rightName}`,
      subtitle: `${battle.title} · ${battle.categoryName} (${battle.examBoard})`,
      accentHex: battle.challengerTeam?.accentColor || '#0EA5E9',
      playerName: user.displayName,
      playerHandle: `@${user.username || 'enfermagem'}`,
      playerTrack: myTeam ? `Equipe [${myTeam.tag}] ${myTeam.name}` : trackMeta.shortLabel,
      metrics: [
        { label: leftName, value: battle.challengerScore.toLocaleString('pt-BR') },
        { label: rightName, value: battle.opponentScore.toLocaleString('pt-BR') },
        {
          label: 'Participações',
          value: `${battle.challengerAttempts.length + battle.opponentAttempts.length}`,
        },
        { label: 'Código', value: battle.code },
      ],
      shareText: `Batalha entre Equipes de Enfermagem! ${leftName} (${battle.challengerScore} pts) × ${rightName} (${battle.opponentScore} pts) em "${battle.title}". Entre pelo código ${battle.code}:`,
      shareUrl: battleUrl,
    });
  };

  const renderDuelCard = (duel: DuelSummary, highlight = false) => {
    const duelUrl = `${window.location.origin}/?duelo=${duel.code}`;
    const whatsappText = duel.myAttempt
      ? `Te desafio no Knowledge Quest Enfermagem! Fiz ${duel.myAttempt.correctCount}/${duel.myAttempt.totalQuestions} (${duel.myAttempt.score} pts) em "${duel.title}". Responda as mesmas 10 questões e compare o placar: ${duelUrl}`
      : `Te desafio nas mesmas 10 questões de Enfermagem em "${duel.title}"! Acesse pelo link (código ${duel.code}): ${duelUrl}`;

    return (
      <div
        key={`${highlight ? 'hl-' : ''}${duel.id}`}
        className={`rounded-2xl p-4 sm:p-5 border space-y-4 ${
          highlight
            ? 'bg-gradient-to-b from-emerald-500/12 to-[#06141b] border-emerald-400/45'
            : 'kq-surface border-white/8'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span className="font-mono-num font-bold text-emerald-300">{duel.code}</span>
              <span aria-hidden="true">·</span>
              <span>{duel.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{duel.examBoard}</span>
              <span aria-hidden="true">·</span>
              <span>{duel.questionCount} questões</span>
            </div>
            <h4 className="font-display text-base sm:text-lg font-bold text-white mt-1 truncate">
              {duel.title}
            </h4>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
            {duel.canPlay ? (
              <button
                type="button"
                disabled={startingCode === duel.code}
                onClick={() => handleStartDuel(duel.code)}
                className="col-span-3 sm:col-span-1 kq-cta-primary px-4 py-2.5 min-h-[46px] sm:min-h-[40px] rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{startingCode === duel.code ? 'Iniciando...' : 'Jogar 10 Questões'}</span>
              </button>
            ) : (
              <span className="col-span-3 sm:col-span-1 text-xs font-semibold text-emerald-300 px-1 sm:px-2">
                Sua tentativa concluída
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                copyLink(`duel-${duel.code}`, duelUrl, `Link do desafio ${duel.code} copiado!`)
              }
              className="px-2.5 sm:px-3 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedCode === `duel-${duel.code}` ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedCode === `duel-${duel.code}` ? 'Copiado' : 'Link'}</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 sm:px-3 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl bg-[#0c3b2e] hover:bg-[#114e3d] border border-emerald-400/35 text-xs font-semibold text-emerald-100 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => openDuelShareCard(duel)}
              aria-label="Gerar cartão do duelo"
              className="px-2.5 sm:px-3 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-300" />
              <span>Cartão</span>
            </button>
          </div>
        </div>

        {/* Comparison Scoreboard */}
        <div className="pt-3 border-t border-white/8">
          {duel.participants.length === 0 ? (
            <p className="text-xs text-slate-400">
              Ninguém concluiu ainda. Seja o primeiro a jogar e envie o link no WhatsApp da turma!
            </p>
          ) : (
            <div className="space-y-2">
              {duel.participants.map((p, idx) => {
                const isMe = p.userId === user?.id;
                const avgSec = p.totalQuestions
                  ? (p.totalTimeMs / 1000 / Math.max(1, p.totalQuestions)).toFixed(1)
                  : '0.0';
                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                      isMe
                        ? 'bg-emerald-500/10 border-emerald-400/35 text-white'
                        : 'bg-[#051219] border-white/6 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num font-bold text-amber-300 w-6 shrink-0">
                        #{idx + 1}
                      </span>
                      {idx === 0 && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      <span className="font-semibold truncate">
                        {p.displayName} {isMe ? '(Você)' : ''}
                      </span>
                      <span className="text-slate-400 hidden sm:inline truncate">
                        @{p.username}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 font-mono-num shrink-0">
                      <span className="text-slate-300">
                        {p.correctCount}/{p.totalQuestions} acertos
                      </span>
                      <span className="text-slate-400 hidden sm:inline">{avgSec}s/q</span>
                      <span className="font-bold text-emerald-300">
                        {p.score.toLocaleString('pt-BR')} pts
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderBattleCard = (battle: TeamBattleSummary, highlight = false) => {
    const battleUrl = `${window.location.origin}/?batalha=${battle.code}`;
    const totalPts = Math.max(1, battle.challengerScore + battle.opponentScore);
    const leftPct = Math.round((battle.challengerScore / totalPts) * 100);
    const rightPct = battle.opponentScore > 0 ? 100 - leftPct : 0;

    const whatsappText = `Batalha entre Equipes no Knowledge Quest Enfermagem! [${battle.challengerTeam?.tag || 'EQ1'}] ${battle.challengerTeam?.name || ''} × ${battle.opponentTeam ? `[${battle.opponentTeam.tag}] ${battle.opponentTeam.name}` : 'Vaga Aberta'} — código ${battle.code}: ${battleUrl}`;

    return (
      <div
        key={`${highlight ? 'hlb-' : ''}${battle.id}`}
        className={`rounded-2xl p-5 border space-y-4 ${
          highlight
            ? 'bg-gradient-to-b from-cyan-500/12 to-[#06141b] border-cyan-400/45'
            : 'kq-surface border-white/8'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-mono-num font-bold text-cyan-300">{battle.code}</span>
              <span aria-hidden="true">·</span>
              <span>{battle.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{battle.examBoard}</span>
              <span aria-hidden="true">·</span>
              <span>
                {battle.status === 'open'
                  ? 'Aguardando equipe rival'
                  : `Até ${new Date(battle.endsAt).toLocaleDateString('pt-BR')}`}
              </span>
            </div>
            <h4 className="font-display text-lg font-bold text-white mt-1">{battle.title}</h4>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {battle.canAccept && (
              <button
                type="button"
                disabled={startingCode === battle.code}
                onClick={() => handleAcceptBattle(battle.code)}
                className="kq-cta-primary px-4 py-2.5 min-h-[40px] rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Aceitar pela minha Equipe</span>
              </button>
            )}

            {battle.canPlay && (
              <button
                type="button"
                disabled={startingCode === battle.code}
                onClick={() => handleStartBattle(battle.code)}
                className="kq-cta-primary px-4 py-2.5 min-h-[40px] rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {startingCode === battle.code ? 'Iniciando...' : 'Jogar pela minha Equipe'}
                </span>
              </button>
            )}

            {battle.myAttempt && (
              <span className="text-xs font-semibold text-emerald-300 px-2">
                Você somou +{battle.myAttempt.score} pts
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                copyLink(`bt-${battle.code}`, battleUrl, `Link da batalha ${battle.code} copiado!`)
              }
              className="px-3 py-2 min-h-[40px] rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedCode === `bt-${battle.code}` ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Link</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 min-h-[40px] rounded-xl bg-[#0c3b2e] hover:bg-[#114e3d] border border-emerald-400/35 text-xs font-semibold text-emerald-100 flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => openBattleShareCard(battle)}
              className="px-3 py-2 min-h-[40px] rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-300" />
              <span>Cartão</span>
            </button>
          </div>
        </div>

        {/* Head-to-Head Team Scoreboard */}
        <div className="p-4 rounded-xl bg-[#051219] border border-white/8 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
            {/* Challenger Team */}
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <TeamCrest
                crestIcon={battle.challengerTeam?.crestIcon}
                accentColor={battle.challengerTeam?.accentColor || '#10B981'}
                tag={battle.challengerTeam?.tag || 'EQ1'}
                size="md"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {battle.challengerTeam?.name || 'Equipe Desafiante'}
                </p>
                <p className="text-[11px] text-slate-400 font-mono-num">
                  {battle.challengerAttempts.length} integrante(s) jogaram
                </p>
              </div>
              <span className="font-mono-num text-lg font-bold text-emerald-300 sm:ml-auto">
                {battle.challengerScore.toLocaleString('pt-BR')}
              </span>
            </div>

            <div className="text-center font-display text-xs font-bold text-slate-500">VS</div>

            {/* Opponent Team */}
            <div className="flex items-center justify-between sm:justify-end gap-3">
              <span className="font-mono-num text-lg font-bold text-cyan-300 sm:mr-auto order-2 sm:order-1">
                {battle.opponentScore.toLocaleString('pt-BR')}
              </span>
              <div className="min-w-0 text-left sm:text-right order-1 sm:order-2">
                <p className="text-sm font-bold text-white truncate">
                  {battle.opponentTeam ? battle.opponentTeam.name : 'Vaga Aberta (Envie o link)'}
                </p>
                <p className="text-[11px] text-slate-400 font-mono-num">
                  {battle.opponentTeam
                    ? `${battle.opponentAttempts.length} integrante(s) jogaram`
                    : 'Qualquer equipe pode aceitar'}
                </p>
              </div>
              <div className="order-3 shrink-0">
                <TeamCrest
                  crestIcon={battle.opponentTeam?.crestIcon || 'shield_care'}
                  accentColor={battle.opponentTeam?.accentColor || '#475569'}
                  tag={battle.opponentTeam?.tag || '?'}
                  size="md"
                />
              </div>
            </div>
          </div>

          {/* Tug-of-war progress bar */}
          <div className="h-2 rounded-full bg-white/8 overflow-hidden flex">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${battle.challengerScore + battle.opponentScore > 0 ? leftPct : 50}%` }}
            />
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{
                width: `${battle.challengerScore + battle.opponentScore > 0 ? rightPct : 50}%`,
              }}
            />
          </div>

          {/* Member contribution list */}
          {(battle.challengerAttempts.length > 0 || battle.opponentAttempts.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/6 text-xs">
              <div className="space-y-1">
                {battle.challengerAttempts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-slate-300">
                    <span className="truncate">{a.displayName}</span>
                    <span className="font-mono-num text-emerald-300 shrink-0 ml-2">
                      {a.correctCount}/{a.totalQuestions} · {a.score} pts
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                {battle.opponentAttempts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-slate-300">
                    <span className="truncate">{a.displayName}</span>
                    <span className="font-mono-num text-cyan-300 shrink-0 ml-2">
                      {a.correctCount}/{a.totalQuestions} · {a.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <StaggerGroup className="space-y-6 pb-8">
      {/* Header & Sub-Tabs */}
      <RevealItem className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Desafios 1×1, Equipes & Modo Offline
          </h2>
          <p className="text-sm text-slate-400">
            Desafie colegas nas mesmas 10 questões, forme equipes de plantão ou estude sem internet.
          </p>
        </div>

        <div className="w-full lg:w-auto grid grid-cols-3 lg:inline-flex items-center gap-1 p-1 rounded-xl bg-[#071820] border border-emerald-500/15">
          {[
            { id: 'duels' as const, shortLabel: 'Duelo 1×1', label: 'Duelo 1×1', icon: Swords },
            { id: 'teams' as const, shortLabel: 'Equipes', label: 'Equipes', icon: Users },
            { id: 'offline' as const, shortLabel: 'Offline', label: 'Modo Offline', icon: WifiOff },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] sm:min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  subTab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{t.shortLabel}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}
        </div>
      </RevealItem>

      {infoMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-sm text-emerald-200 flex items-center justify-between gap-3">
          <span>{infoMsg}</span>
          <button
            type="button"
            onClick={() => setInfoMsg(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      <SubTabTransition tabKey={subTab === 'offline' ? 'offline' : loading ? 'loading' : subTab}>
          {subTab === 'offline' ? (
            <OfflineStudyView />
          ) : loading ? (
            <div className="kq-surface rounded-2xl p-10 text-center text-slate-400">
              Carregando desafios e equipes...
            </div>
          ) : subTab === 'duels' ? (
            <StaggerGroup className="space-y-6">
              {/* Top 2-column grid: Create 1v1 Duel + Join by Code */}
              <RevealItem className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <form
                  onSubmit={handleCreateDuel}
                  className="lg:col-span-7 kq-surface-elevated rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                        <Swords className="w-5 h-5 text-emerald-400" />
                        <span>Criar Desafio 1×1 (10 Questões Iguais)</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        Gere um link de desafio para mandar no WhatsApp da turma ou do plantão. Todos
                        respondem exatamente as mesmas 10 questões!
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-3">
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                          Nome do Desafio (opcional)
                        </label>
                        <input
                          type="text"
                          value={newDuelTitle}
                          onChange={(e) => setNewDuelTitle(e.target.value)}
                          placeholder="Ex.: Desafio da UTI · Plantão Noturno"
                          maxLength={60}
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                          Disciplina
                        </label>
                        <select
                          value={newDuelCatId}
                          onChange={(e) => setNewDuelCatId(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
                        >
                          <option value="ALL">Todas as 12 Disciplinas (Misto)</option>
                          {categories.map((c) => (
                            <option key={c.id} value={String(c.id)}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                          Banca
                        </label>
                        <select
                          value={newDuelBoard}
                          onChange={(e) => setNewDuelBoard(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
                        >
                          {EXAM_BOARD_FILTERS.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingDuel}
                    className="kq-cta-primary w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                    <span>{creatingDuel ? 'Gerando Link...' : 'Gerar Link do Desafio 1×1'}</span>
                  </button>
                </form>

                {/* Enter Friend's Code */}
                <form
                  onSubmit={handleSearchDuel}
                  className="lg:col-span-5 kq-surface rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <Search className="w-5 h-5 text-cyan-400" />
                      <span>Entrar com Código de Amigo</span>
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Recebeu um código de desafio (ex.: <span className="font-mono-num text-emerald-300">DU8K4P9M</span>)?
                      Digite abaixo para ver o placar e jogar as mesmas 10 questões.
                    </p>
                    <input
                      type="text"
                      value={duelCodeInput}
                      onChange={(e) => setDuelCodeInput(e.target.value.toUpperCase())}
                      placeholder="Código do desafio (ex.: DU7X2M9K)"
                      maxLength={12}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 font-mono-num text-sm uppercase tracking-wider text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full px-5 py-3 min-h-[44px] rounded-xl bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>Abrir Desafio</span>
                  </button>
                </form>
              </RevealItem>

              {searchedDuel && (
                <RevealItem className="space-y-2">
                  <p className="text-xs font-semibold text-emerald-400">Desafio Localizado</p>
                  {renderDuelCard(searchedDuel, true)}
                </RevealItem>
              )}

              {/* My Duels List */}
              <RevealItem className="space-y-3">
                <h3 className="font-display text-lg font-bold text-white">
                  Meus Desafios 1×1 ({duels.length})
                </h3>
                {duels.length === 0 ? (
                  <div className="kq-surface rounded-2xl p-8 text-center text-sm text-slate-400">
                    Você ainda não criou nem participou de um Desafio 1×1. Gere um link acima e
                    desafie seus colegas de Enfermagem!
                  </div>
                ) : (
                  <div className="space-y-3">{duels.map((d) => renderDuelCard(d))}</div>
                )}
              </RevealItem>
            </StaggerGroup>
          ) : (
            /* TEAMS & TEAM BATTLES TAB */
            <StaggerGroup className="space-y-6">
              {/* My Team OR Create/Join Team */}
              <RevealItem>
              {myTeam ? (
                <div className="kq-surface-elevated rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <TeamCrest
                        crestIcon={myTeam.crestIcon}
                        accentColor={myTeam.accentColor}
                        tag={myTeam.tag}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="text-emerald-300 font-semibold">Minha Equipe</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">Código {myTeam.inviteCode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {myTeam.totalScore.toLocaleString('pt-BR')} pts acumulados
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-white truncate">
                          {myTeam.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{myTeam.motto}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(myTeam.myRole === 'leader' || myTeam.leaderUserId === user?.id) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!editingCrest) {
                              setEditCrest(myTeam.crestIcon || TEAM_CREST_OPTIONS[0].id);
                            }
                            setEditingCrest((prev) => !prev);
                          }}
                          className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-amber-500/14 hover:bg-amber-500/22 border border-amber-400/35 text-xs font-semibold text-amber-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{editingCrest ? 'Fechar Escudo' : 'Trocar Escudo'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          copyLink(
                            `team-${myTeam.inviteCode}`,
                            `${window.location.origin}/?equipe=${myTeam.inviteCode}`,
                            `Link de convite da equipe [${myTeam.tag}] copiado!`
                          )
                        }
                        className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {copiedCode === `team-${myTeam.inviteCode}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5 text-emerald-300" />
                        )}
                        <span>Convidar Colega</span>
                      </button>

                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Venha para a nossa equipe [${myTeam.tag}] ${myTeam.name} no Knowledge Quest Enfermagem! Use o código ${myTeam.inviteCode} ou entre pelo link: ${window.location.origin}/?equipe=${myTeam.inviteCode}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-[#0c3b2e] hover:bg-[#114e3d] border border-emerald-400/35 text-xs font-semibold text-emerald-100 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
                        <span>WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        disabled={submittingTeam}
                        onClick={handleLeaveTeam}
                        className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-400/25 text-xs font-semibold text-rose-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sair</span>
                      </button>
                    </div>
                  </div>

                  {/* Leader Team Shield Customizer */}
                  <AnimatePresence initial={false}>
                  {editingCrest && (
                    <motion.div
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: PREMIUM_EASE }}
                      className="p-4 rounded-2xl bg-[#051219] border border-emerald-400/25 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-white">Escolher Escudo da Equipe</p>
                          <p className="text-xs text-slate-400">
                            Selecione o emblema oficial de saúde para [{myTeam.tag}].
                          </p>
                        </div>
                        <TeamCrest crestIcon={editCrest} tag={myTeam.tag} size="md" />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TEAM_CREST_OPTIONS.map((crest) => {
                          const selected = editCrest === crest.id;
                          return (
                            <button
                              key={crest.id}
                              type="button"
                              onClick={() => setEditCrest(crest.id)}
                              className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                                selected
                                  ? 'bg-white/12 border-white/50 text-white shadow-md'
                                  : 'bg-[#071822] border-white/8 text-slate-300 hover:border-white/25'
                              }`}
                            >
                              <TeamCrest crestIcon={crest.id} size="xs" showTag={false} />
                              <div className="min-w-0">
                                <p className="text-[11px] font-semibold leading-tight truncate">
                                  {crest.label}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {crest.subtitle}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingTeam}
                          onClick={handleSaveTeamCrest}
                          className="kq-cta-primary px-5 py-2.5 min-h-[42px] rounded-xl text-white text-xs font-semibold cursor-pointer"
                        >
                          {submittingTeam ? 'Salvando...' : 'Salvar Escudo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCrest(false)}
                          className="px-4 py-2.5 min-h-[42px] rounded-xl bg-white/6 hover:bg-white/12 text-xs font-semibold text-slate-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </motion.div>
                  )}
                  </AnimatePresence>

                  {/* Team Roster */}
                  <div className="pt-4 border-t border-white/8">
                    <p className="text-xs font-semibold text-slate-400 mb-2.5">
                      Integrantes ({myTeamMembers.length}/25)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {myTeamMembers.map((m) => (
                        <div
                          key={m.userId}
                          className="p-2.5 rounded-xl bg-[#051219] border border-white/6 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {m.role === 'leader' && (
                              <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                            <span className="text-white font-medium truncate">{m.displayName}</span>
                          </div>
                          <span className="font-mono-num text-emerald-300 shrink-0 ml-2">
                            Nv.{m.level}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <form
                    onSubmit={handleCreateTeam}
                    className="lg:col-span-7 kq-surface-elevated rounded-2xl p-5 sm:p-6 space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                        <Plus className="w-5 h-5 text-emerald-400" />
                        <span>Criar Equipe de Enfermagem</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        Monte a equipe da sua faculdade, plantão ou turma de estudos para disputar
                        batalhas coletivas de 10 questões.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                          Nome da Equipe
                        </label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={40}
                          value={teamNameInput}
                          onChange={(e) => setTeamNameInput(e.target.value)}
                          placeholder="Ex.: Plantão UTI Adulto"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                          Sigla (2–5 letras)
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={5}
                          value={teamTagInput}
                          onChange={(e) =>
                            setTeamTagInput(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
                          }
                          placeholder="UTI"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 font-mono-num uppercase text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="text-xs font-medium text-slate-300 block mb-1.5">
                          Lema da Equipe (opcional)
                        </label>
                        <input
                          type="text"
                          maxLength={90}
                          value={teamMottoInput}
                          onChange={(e) => setTeamMottoInput(e.target.value)}
                          placeholder="Ex.: Rumo à aprovação na EBSERH!"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                      </div>

                      {/* Healthcare Shield Crest Picker + Live Preview */}
                      <div className="sm:col-span-3 space-y-3">
                        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#051219] border border-white/10">
                          <div>
                            <label className="text-xs font-semibold text-white block">
                              Escudo da Equipe (Área da Saúde)
                            </label>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Escolha o emblema clínico colorido oficial do seu time.
                            </p>
                          </div>
                          <TeamCrest
                            crestIcon={teamCrestInput}
                            tag={teamTagInput || 'ENF'}
                            size="md"
                          />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {TEAM_CREST_OPTIONS.map((crest) => {
                            const selected = teamCrestInput === crest.id;
                            return (
                              <button
                                key={crest.id}
                                type="button"
                                onClick={() => setTeamCrestInput(crest.id)}
                                className={`p-2.5 min-h-[56px] rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-white/12 border-white/50 text-white shadow-md'
                                    : 'bg-[#051219] border-white/10 text-slate-300 hover:border-white/25'
                                }`}
                              >
                                <TeamCrest crestIcon={crest.id} size="xs" showTag={false} />
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold leading-tight truncate">
                                    {crest.label}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {crest.subtitle}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingTeam}
                      className="kq-cta-primary px-6 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                    >
                      <Shield className="w-4 h-4" />
                      <span>{submittingTeam ? 'Criando...' : 'Criar Minha Equipe'}</span>
                    </button>
                  </form>

                  <form
                    onSubmit={handleJoinTeam}
                    className="lg:col-span-5 kq-surface rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                        <UserPlus className="w-5 h-5 text-cyan-400" />
                        <span>Entrar em uma Equipe</span>
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Recebeu o código de convite da sua turma (ex.:{' '}
                        <span className="font-mono-num text-emerald-300">EQ4M8K2R</span>)? Cole
                        abaixo para entrar na equipe.
                      </p>
                      <input
                        type="text"
                        required
                        value={joinTeamCodeInput}
                        onChange={(e) => setJoinTeamCodeInput(e.target.value.toUpperCase())}
                        placeholder="Código da equipe (ex.: EQ9A2C7X)"
                        maxLength={12}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 font-mono-num uppercase text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingTeam}
                      className="w-full px-5 py-3 min-h-[44px] rounded-xl bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Entrar na Equipe</span>
                    </button>
                  </form>
                </div>
              )}
              </RevealItem>

              {/* Create Team Battle + Lookup Battle by Code */}
              <RevealItem className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <form
                  onSubmit={handleCreateBattle}
                  className="lg:col-span-7 kq-surface rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div>
                    <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <Swords className="w-5 h-5 text-amber-400" />
                      <span>Lançar Batalha entre Equipes</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Cada integrante responde as mesmas 10 questões e soma pontos para o placar total
                      da equipe!
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={battleTitleInput}
                        onChange={(e) => setBattleTitleInput(e.target.value)}
                        placeholder="Nome da Batalha (ex.: Copa EBSERH entre Turmas)"
                        maxLength={60}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                      />
                    </div>

                    <select
                      value={battleOpponentId}
                      onChange={(e) => setBattleOpponentId(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="OPEN">Desafio Aberto (qualquer equipe aceita via link)</option>
                      {topTeams
                        .filter((t) => t.id !== myTeam?.id)
                        .map((t) => (
                          <option key={t.id} value={String(t.id)}>
                            Desafiar [{t.tag}] {t.name}
                          </option>
                        ))}
                    </select>

                    <select
                      value={battleCatId}
                      onChange={(e) => setBattleCatId(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
                    >
                      <option value="ALL">Todas as Disciplinas</option>
                      {categories.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={battleBoard}
                      onChange={(e) => setBattleBoard(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#051219] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400 sm:col-span-2"
                    >
                      {EXAM_BOARD_FILTERS.map((b) => (
                        <option key={b.id} value={b.id}>
                          Banca: {b.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingBattle || !myTeam}
                    className="kq-cta-primary px-6 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Swords className="w-4 h-4" />
                    <span>
                      {!myTeam
                        ? 'Crie ou entre em uma equipe primeiro'
                        : creatingBattle
                          ? 'Criando Batalha...'
                          : 'Criar Batalha entre Equipes'}
                    </span>
                  </button>
                </form>

                <form
                  onSubmit={handleSearchBattle}
                  className="lg:col-span-5 kq-surface rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <Search className="w-5 h-5 text-cyan-400" />
                      <span>Localizar Batalha por Código</span>
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Outra equipe desafiou a sua? Digite o código da batalha (ex.:{' '}
                      <span className="font-mono-num text-cyan-300">BT4H9K2M</span>) para aceitar e
                      jogar!
                    </p>
                    <input
                      type="text"
                      value={battleCodeInput}
                      onChange={(e) => setBattleCodeInput(e.target.value.toUpperCase())}
                      placeholder="Código da batalha (ex.: BT7R2N4P)"
                      maxLength={12}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#051219] border border-white/12 font-mono-num uppercase text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full px-5 py-3 min-h-[44px] rounded-xl bg-cyan-600/25 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>Abrir Batalha</span>
                  </button>
                </form>
              </RevealItem>

              {searchedBattle && (
                <RevealItem className="space-y-2">
                  <p className="text-xs font-semibold text-cyan-300">Batalha Localizada</p>
                  {renderBattleCard(searchedBattle, true)}
                </RevealItem>
              )}

              {/* My Team's Battles */}
              {myTeam && (
                <RevealItem className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white">
                    Batalhas da Equipe [{myTeam.tag}] ({myTeamBattles.length})
                  </h3>
                  {myTeamBattles.length === 0 ? (
                    <div className="kq-surface rounded-2xl p-6 text-center text-sm text-slate-400">
                      Nenhuma batalha ativa ainda. Lance uma batalha acima ou aceite um desafio
                      aberto abaixo!
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {myTeamBattles.map((b) => renderBattleCard(b))}
                    </div>
                  )}
                </RevealItem>
              )}

              {/* Open Battles Available to Accept */}
              {openBattles.length > 0 && (
                <RevealItem className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white">
                    Batalhas Abertas (Aguardando Equipe Rival)
                  </h3>
                  <div className="space-y-3">{openBattles.map((b) => renderBattleCard(b))}</div>
                </RevealItem>
              )}

              {/* Top Teams Ranking */}
              {topTeams.length > 0 && (
                <RevealItem>
                <div className="kq-surface rounded-2xl p-5 sm:p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    <span>Ranking Geral de Equipes</span>
                  </h3>
                  <div className="divide-y divide-white/6">
                    {topTeams.map((t, idx) => (
                      <div
                        key={t.id}
                        className="py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono-num text-xs font-bold text-amber-300 w-6 shrink-0">
                            #{idx + 1}
                          </span>
                          <TeamCrest
                            crestIcon={t.crestIcon}
                            accentColor={t.accentColor}
                            tag={t.tag}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{t.name}</p>
                            <p className="text-xs text-slate-400 font-mono-num">
                              {t.memberCount} integrante(s)
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                          {t.totalScore.toLocaleString('pt-BR')} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                </RevealItem>
              )}
            </StaggerGroup>
          )}
      </SubTabTransition>

      <ShareableCardModal payload={sharePayload} onClose={() => setSharePayload(null)} />
    </StaggerGroup>
  );
}
