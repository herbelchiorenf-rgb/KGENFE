import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Play,
  RefreshCw,
  RotateCcw,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import {
  downloadOfflinePack,
  enqueueOfflineAnswer,
  loadOfflinePack,
  loadOfflineQueue,
  syncOfflineAnswers,
  type OfflineQuestionItem,
  type OfflineQuestionPack,
  type OfflineSyncResult,
} from '../lib/offlineStore.ts';
import { RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';

function pickRandomSubset<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function OfflineStudyView() {
  const { refreshProfile } = useAuth();
  const isOnline = useOnlineStatus();

  const [pack, setPack] = useState<OfflineQuestionPack | null>(() => loadOfflinePack());
  const [queueCount, setQueueCount] = useState<number>(() => loadOfflineQueue().length);
  const [downloading, setDownloading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncResult, setLastSyncResult] = useState<OfflineSyncResult | null>(null);

  // Offline practice builder
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'ALL'>('ALL');
  const [sessionSize, setSessionSize] = useState<number>(10);

  // Active offline quiz state
  const [sessionQuestions, setSessionQuestions] = useState<OfflineQuestionItem[] | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);

  // Automatically sync pending queue when network reconnects
  useEffect(() => {
    if (isOnline && queueCount > 0 && !syncing && !sessionQuestions) {
      handleSyncQueue(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  const handleDownloadPack = async () => {
    if (!isOnline) {
      setErrorMessage('Conecte-se à internet para baixar ou atualizar o pacote offline.');
      return;
    }
    setDownloading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const fresh = await downloadOfflinePack();
      setPack(fresh);
      setStatusMessage(
        `Pacote salvo no dispositivo! ${fresh.totalCount} questões prontas para estudar sem internet.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Falha ao baixar pacote offline.');
    } finally {
      setDownloading(false);
    }
  };

  const handleSyncQueue = async (silent = false) => {
    if (!isOnline) {
      if (!silent) setErrorMessage('Sem internet no momento. Suas respostas seguem salvas com segurança.');
      return;
    }
    if (loadOfflineQueue().length === 0) {
      setQueueCount(0);
      return;
    }
    setSyncing(true);
    if (!silent) {
      setErrorMessage(null);
      setStatusMessage(null);
    }
    try {
      const result = await syncOfflineAnswers();
      setQueueCount(loadOfflineQueue().length);
      if (result && result.syncedCount > 0) {
        setLastSyncResult(result);
        setStatusMessage(
          `${result.syncedCount} respostas sincronizadas! +${result.xpAwarded} XP e +${result.coinsAwarded} moedas creditadas.`
        );
        await refreshProfile();
      }
    } catch (err: any) {
      if (!silent) setErrorMessage(err.message || 'Não foi possível sincronizar agora.');
    } finally {
      setSyncing(false);
    }
  };

  const availableQuestions = useMemo(() => {
    if (!pack) return [];
    if (selectedCategoryId === 'ALL') return pack.questions;
    return pack.questions.filter((q) => q.categoryId === selectedCategoryId);
  }, [pack, selectedCategoryId]);

  const startOfflinePractice = () => {
    if (availableQuestions.length === 0) return;
    const picked = pickRandomSubset(availableQuestions, Math.min(sessionSize, availableQuestions.length));
    setSessionQuestions(picked);
    setCurrentIdx(0);
    setSelectedOption(null);
    setSessionCorrect(0);
    setSessionDone(false);
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const handleSelectOption = (opt: 'A' | 'B' | 'C' | 'D') => {
    if (!sessionQuestions || selectedOption !== null) return;
    const currentQ = sessionQuestions[currentIdx];
    setSelectedOption(opt);
    if (opt === currentQ.correctOption) {
      setSessionCorrect((prev) => prev + 1);
    }
    const updatedQueue = enqueueOfflineAnswer(currentQ.id, opt);
    setQueueCount(updatedQueue.length);
  };

  const handleNextOfflineQuestion = () => {
    if (!sessionQuestions) return;
    if (currentIdx + 1 >= sessionQuestions.length) {
      setSessionDone(true);
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
    }
  };

  const exitOfflineSession = () => {
    setSessionQuestions(null);
    setSessionDone(false);
    setSelectedOption(null);
    if (isOnline && loadOfflineQueue().length > 0) {
      handleSyncQueue(false);
    }
  };

  // Active Offline Practice Arena
  if (sessionQuestions) {
    if (sessionDone) {
      const total = sessionQuestions.length;
      const pct = Math.round((sessionCorrect / Math.max(1, total)) * 100);
      return (
        <RevealItem delay={0} className="kq-surface-elevated rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-400">Simulado Offline Concluído</p>
            <h3 className="font-display text-2xl font-bold text-white mt-1">
              {sessionCorrect} de {total} acertos ({pct}%)
            </h3>
            <p className="text-sm text-slate-400 mt-1.5">
              {isOnline
                ? 'Você está online! Sincronize agora para receber seu XP, moedas e atualizar o Caderno de Erros.'
                : 'Suas respostas foram salvas no dispositivo e serão sincronizadas assim que a internet voltar.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {isOnline && queueCount > 0 && (
              <button
                type="button"
                disabled={syncing}
                onClick={exitOfflineSession}
                className="kq-cta-primary px-6 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{syncing ? 'Sincronizando...' : 'Sincronizar e Receber XP'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={startOfflinePractice}
              className="px-5 py-3 min-h-[46px] rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Novo Treino Offline</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSessionQuestions(null);
                setSessionDone(false);
              }}
              className="px-5 py-3 min-h-[46px] rounded-xl text-slate-300 hover:text-white text-sm font-medium cursor-pointer"
            >
              Voltar ao painel offline
            </button>
          </div>
        </RevealItem>
      );
    }

    const q = sessionQuestions[currentIdx];
    const options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> = [
      { key: 'A', text: q.optionA },
      { key: 'B', text: q.optionB },
      { key: 'C', text: q.optionC },
      { key: 'D', text: q.optionD },
    ];

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <WifiOff className="w-4 h-4 text-amber-300" />
            <span>Modo Offline</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-emerald-300">
              Questão {currentIdx + 1}/{sessionQuestions.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-white">{sessionCorrect} acertos</span>
          </div>
          <button
            type="button"
            onClick={exitOfflineSession}
            className="text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
          >
            Encerrar treino
          </button>
        </div>

        <SubTabTransition tabKey={q.id}>
        <div className="kq-surface-elevated rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="text-emerald-300 font-semibold">{q.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span>{q.examBoard}</span>
            <span aria-hidden="true">·</span>
            <span>{q.subcategory}</span>
          </div>

          <p className="text-base sm:text-lg font-medium text-white leading-relaxed">
            {q.statement}
          </p>

          <div className="space-y-2.5">
            {options.map((opt) => {
              const isSelected = selectedOption === opt.key;
              const isCorrectChoice = selectedOption !== null && q.correctOption === opt.key;
              const isWrongSelected = selectedOption !== null && isSelected && !isCorrectChoice;

              let cls =
                'bg-[#06151c] border-white/10 hover:border-emerald-400/55 hover:bg-[#0b232d] text-slate-100';
              if (selectedOption !== null) {
                if (isCorrectChoice) {
                  cls = 'bg-emerald-500/18 border-emerald-400 text-emerald-50';
                } else if (isWrongSelected) {
                  cls = 'bg-rose-500/15 border-rose-400 text-rose-100';
                } else {
                  cls = 'bg-[#061319] border-white/6 text-slate-400 opacity-65';
                }
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={selectedOption !== null}
                  onClick={() => handleSelectOption(opt.key)}
                  className={`w-full min-h-[54px] p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${cls}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono-num text-xs font-bold w-7 h-7 rounded-lg bg-white/8 text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                      {opt.key}
                    </span>
                    <span className="text-sm sm:text-[15px] leading-snug">{opt.text}</span>
                  </div>
                  {isCorrectChoice && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                  {isWrongSelected && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="p-4 rounded-xl bg-[#051219] border border-emerald-400/20 space-y-1.5">
                <p className="text-xs font-semibold text-emerald-300">
                  Gabarito Comentado · Alternativa {q.correctOption}
                </p>
                <p className="text-sm text-slate-200 leading-relaxed">{q.explanation}</p>
                <p className="text-[11px] text-slate-400 pt-1">Fonte: {q.referenceSource}</p>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNextOfflineQuestion}
                  className="kq-cta-primary px-6 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <span>
                    {currentIdx + 1 >= sessionQuestions.length
                      ? 'Ver Resultado Final'
                      : 'Próxima Questão'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
        </SubTabTransition>
      </div>
    );
  }

  return (
    <StaggerGroup className="space-y-5">
      {/* Status & Pack Controls */}
      <RevealItem>
      <div className="kq-surface-elevated rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">Conectado · Pronto para baixar e sincronizar</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-300" />
                <span className="text-amber-300">Sem internet · Modo Offline ativo</span>
              </>
            )}
          </div>
          <h3 className="font-display text-xl font-bold text-white">
            Estude Enfermagem sem sinal de internet
          </h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Baixe até 120 questões comentadas no aparelho para treinar no hospital, no metrô ou no
            plantão. Quando a rede voltar, suas respostas sincronizam com a conta valendo XP, moedas
            e atualização do Caderno de Erros.
          </p>
          {pack && (
            <p className="text-xs font-mono-num text-slate-300 pt-1">
              Em cache: {pack.totalCount} questões · Atualizado em{' '}
              {new Date(pack.downloadedAt).toLocaleString('pt-BR')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={downloading || !isOnline}
            onClick={handleDownloadPack}
            className="kq-cta-primary px-5 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {downloading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <CloudDownload className="w-4 h-4" />
            )}
            <span>{pack ? 'Atualizar Pacote Offline' : 'Baixar Pacote Offline'}</span>
          </button>

          {queueCount > 0 && (
            <button
              type="button"
              disabled={syncing || !isOnline}
              onClick={() => handleSyncQueue(false)}
              className="px-4 py-3 min-h-[46px] rounded-xl bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/40 text-amber-200 font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              <span>
                {syncing ? 'Sincronizando...' : `Sincronizar (${queueCount})`}
              </span>
            </button>
          )}
        </div>
      </div>
      </RevealItem>

      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-sm text-emerald-200">
          {statusMessage}
          {lastSyncResult?.newlyUnlockedAchievements?.length ? (
            <span className="block mt-1 font-semibold text-amber-300">
              Nova medalha desbloqueada:{' '}
              {lastSyncResult.newlyUnlockedAchievements.map((a) => a.name).join(', ')}!
            </span>
          ) : null}
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-500/12 border border-rose-400/30 text-sm text-rose-200">
          {errorMessage}
        </div>
      )}

      {/* Offline Practice Launcher */}
      <RevealItem>
      {pack ? (
        <div className="kq-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-lg font-bold text-white">
                Iniciar Simulado Offline
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                {availableQuestions.length} questões disponíveis neste filtro no aparelho
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {[5, 10, 15].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSessionSize(n)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-mono-num font-semibold cursor-pointer ${
                    sessionSize === n
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#07161e] text-slate-400 border border-white/8 hover:text-white'
                  }`}
                >
                  {n} questões
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('ALL')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                selectedCategoryId === 'ALL'
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-white'
                  : 'bg-[#06141b] border-white/8 text-slate-300 hover:border-white/20'
              }`}
            >
              <span className="text-xs font-semibold block">Todas as Disciplinas (Misto)</span>
              <span className="text-[11px] font-mono-num text-slate-400">
                {pack.questions.length} em cache
              </span>
            </button>
            {pack.categories.map((cat) => {
              const count = pack.questions.filter((q) => q.categoryId === cat.id).length;
              if (count === 0) return null;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    selectedCategoryId === cat.id
                      ? 'bg-emerald-500/15 border-emerald-400/45 text-white'
                      : 'bg-[#06141b] border-white/8 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <span className="text-xs font-semibold block truncate">{cat.name}</span>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {count} questões salvas
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2">
            <button
              type="button"
              disabled={availableQuestions.length === 0}
              onClick={startOfflinePractice}
              className="kq-cta-primary px-6 py-3.5 min-h-[48px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                Começar Treino Offline ({Math.min(sessionSize, availableQuestions.length)} questões)
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="kq-surface rounded-2xl p-8 text-center space-y-3">
          <CloudDownload className="w-8 h-8 text-emerald-400 mx-auto" />
          <h4 className="font-display text-base font-bold text-white">
            Nenhum pacote baixado neste dispositivo ainda
          </h4>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Clique em <strong>Baixar Pacote Offline</strong> enquanto estiver com sinal para deixar
            suas questões de Enfermagem prontas para uso sem internet.
          </p>
        </div>
      )}
      </RevealItem>
    </StaggerGroup>
  );
}
