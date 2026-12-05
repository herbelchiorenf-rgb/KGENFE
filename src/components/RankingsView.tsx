import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Award, ChevronLeft, ChevronRight, Crown, Lock, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { PREMIUM_EASE, RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import { EDUCATION_LEVEL_META, type AvatarConfig, type EducationLevel } from '../shared/gameData.ts';

interface RankingEntry {
  id: number;
  position: number;
  username: string | null;
  displayName: string;
  characterClass: string;
  educationLevel?: EducationLevel;
  avatarConfig: AvatarConfig;
  level: number;
  title: string;
  phasesCompleted: number;
  accuracy: number;
  bestStreak: number;
  country: string;
  state: string;
  isPublicProfile: boolean;
  score: number;
  isCurrentUser: boolean;
}

interface RankingResponse {
  scope: string;
  page: number;
  limit: number;
  totalPlayers: number;
  totalPages: number;
  top3: RankingEntry[];
  entries: RankingEntry[];
}

interface PublicProfileModalData {
  privateProfile: boolean;
  username: string;
  displayName: string;
  characterClass?: string;
  educationLevel?: EducationLevel;
  avatarConfig?: AvatarConfig;
  level: number;
  title: string;
  country?: string;
  state?: string;
  specialtyName?: string;
  currentPhase?: number;
  phasesCompleted?: number;
  totalScore?: number;
  competitiveScore?: number;
  accuracy?: number;
  bestStreak?: number;
  extraChallengesCompleted?: number;
  achievements?: Array<{ code: string; name: string; unlockedAt: string }>;
}

const SCOPES = [
  { id: 'world', label: 'Geral' },
  { id: 'national', label: 'Nacional' },
  { id: 'state', label: 'Estadual' },
  { id: 'category', label: 'Por Disciplina' },
  { id: 'weekly', label: 'Semanal' },
  { id: 'monthly', label: 'Mensal' },
  { id: 'historical', label: 'Histórico' },
];

export function RankingsView() {
  const { categories, playerState } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [scope, setScope] = useState('world');
  const [levelFilter, setLevelFilter] = useState<'all' | EducationLevel>('all');
  const [categoryId, setCategoryId] = useState<number>(
    playerState?.user.specialtyCategoryId || categories[0]?.id || 1
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<RankingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [inspectProfile, setInspectProfile] = useState<PublicProfileModalData | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      scope,
      page: String(page),
      limit: '15',
    });
    if (search.trim()) params.set('search', search.trim());
    if (scope === 'category' && categoryId) params.set('categoryId', String(categoryId));
    if (levelFilter !== 'all') params.set('educationLevel', levelFilter);

    apiRequest<RankingResponse>(`/api/rankings?${params.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scope, levelFilter, categoryId, search, page]);

  const openPublicProfile = async (username: string | null) => {
    if (!username) return;
    try {
      const profile = await apiRequest<PublicProfileModalData>(
        `/api/players/${encodeURIComponent(username)}`
      );
      setInspectProfile(profile);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <StaggerGroup className="space-y-6 pb-8">
      <RevealItem className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Ranking Nacional de Enfermagem
          </h2>
          <p className="text-sm text-slate-400">
            Classificação auditada no servidor · Filtre por escopo, disciplina ou nível do concurso.
          </p>
        </div>

        {/* Search by player name */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Pesquisar candidato..."
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#071820] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
          />
        </div>
      </RevealItem>

      {/* Scope Tabs + Nível Médio / Superior Filter */}
      <RevealItem className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setScope(s.id);
                setPage(1);
              }}
              className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                scope === s.id
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-[#071820] text-slate-400 border-white/8 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#071820] border border-emerald-500/15">
          {[
            ['all', 'Todos', 'Todos os Níveis'],
            ['medio', 'Médio', 'Nível Médio'],
            ['superior', 'Superior', 'Nível Superior'],
          ].map(([k, shortLbl, fullLbl]) => (
            <button
              key={k}
              onClick={() => {
                setLevelFilter(k as typeof levelFilter);
                setPage(1);
              }}
              className={`px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                levelFilter === k
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="sm:hidden">{shortLbl}</span>
              <span className="hidden sm:inline">{fullLbl}</span>
            </button>
          ))}
        </div>
      </RevealItem>

      {scope === 'category' && (
        <RevealItem subtle className="max-w-sm">
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(Number(e.target.value));
              setPage(1);
            }}
            className="w-full h-11 px-3.5 rounded-xl bg-[#071820] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#071820]">
                {c.name}
              </option>
            ))}
          </select>
        </RevealItem>
      )}

      <SubTabTransition tabKey={`${scope}-${levelFilter}-${scope === 'category' ? categoryId : 'all'}-${loading ? 'load' : page}`} className="space-y-6">
      {/* TOP 3 Podium Highlight */}
      {data && data.top3.length > 0 && !search && (
        <StaggerGroup fast className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.top3.map((entry) => {
            const medalColors =
              entry.position === 1
                ? 'border-amber-400/50 bg-gradient-to-b from-amber-500/12 to-[#06141b]'
                : entry.position === 2
                  ? 'border-slate-300/35 bg-gradient-to-b from-slate-300/10 to-[#06141b]'
                  : 'border-orange-400/35 bg-gradient-to-b from-orange-500/10 to-[#06141b]';
            const lvlShort =
              EDUCATION_LEVEL_META[entry.educationLevel || 'superior'].shortLabel;

            return (
              <RevealItem key={entry.id} subtle>
              <button
                onClick={() => openPublicProfile(entry.username)}
                className={`w-full rounded-2xl p-4 sm:p-5 border text-left transition-all active:scale-[0.99] sm:hover:scale-[1.01] cursor-pointer flex items-center gap-3.5 sm:gap-4 ${medalColors}`}
              >
                <div className="relative">
                  <PlayerAvatar
                    characterClass={entry.characterClass}
                    avatarConfig={entry.avatarConfig}
                    name={entry.displayName}
                    size="lg"
                  />
                  <span className="absolute -top-2 -left-2 w-7 h-7 rounded-lg bg-[#040c10] border border-white/15 font-mono-num text-xs font-bold text-amber-300 flex items-center justify-center">
                    #{entry.position}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold">
                    {entry.position === 1 && <Crown className="w-3.5 h-3.5" />}
                    <span className="truncate">{entry.title}</span>
                  </div>
                  <p className="font-display text-base font-bold text-white truncate mt-0.5">
                    {entry.displayName}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {lvlShort} · Nv. {entry.level}
                  </p>
                  <p className="font-mono-num text-lg font-bold text-emerald-300 mt-1.5">
                    {entry.score.toLocaleString('pt-BR')} pts
                  </p>
                </div>
              </button>
              </RevealItem>
            );
          })}
        </StaggerGroup>
      )}

      {/* Full Leaderboard: Native Mobile Tap-List + Desktop Table */}
      <div className="kq-surface rounded-2xl overflow-hidden">
        {/* Mobile Zero-Scroll List */}
        <div className="md:hidden divide-y divide-white/6">
          {loading ? (
            <div className="py-10 px-4 text-center text-sm text-slate-400">
              Sincronizando classificação em tempo real...
            </div>
          ) : !data || data.entries.length === 0 ? (
            <div className="py-10 px-4 text-center text-sm text-slate-400">
              Nenhum candidato encontrado neste recorte. Jogue um simulado para inaugurar o placar!
            </div>
          ) : (
            data.entries.map((entry) => {
              const lvlShort =
                EDUCATION_LEVEL_META[entry.educationLevel || 'superior'].shortLabel;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => openPublicProfile(entry.username)}
                  className={`w-full p-3.5 min-h-[68px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    entry.isCurrentUser
                      ? 'bg-emerald-600/15 active:bg-emerald-600/25'
                      : 'active:bg-white/6'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="font-mono-num text-xs font-bold text-slate-300 w-7 shrink-0">
                      #{entry.position}
                    </span>
                    <PlayerAvatar
                      characterClass={entry.characterClass}
                      avatarConfig={entry.avatarConfig}
                      name={entry.displayName}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {entry.displayName}{' '}
                        {entry.isCurrentUser && (
                          <span className="text-[11px] text-emerald-400 font-normal">(Você)</span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        <span className="text-teal-300">{lvlShort}</span> · {entry.state} · Nv.{entry.level} ·{' '}
                        <span className="font-mono-num">{entry.phasesCompleted} fases</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-bold text-emerald-300">
                      {entry.score.toLocaleString('pt-BR')}
                    </p>
                    <p className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                      {entry.accuracy}% · {entry.bestStreak}x
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/8 text-xs text-slate-400">
                <th className="py-3.5 px-4 font-medium">Pos.</th>
                <th className="py-3.5 px-4 font-medium">Candidato</th>
                <th className="py-3.5 px-4 font-medium">Trilha</th>
                <th className="py-3.5 px-4 font-medium">Fases</th>
                <th className="py-3.5 px-4 font-medium">Acerto</th>
                <th className="py-3.5 px-4 font-medium">Seq.</th>
                <th className="py-3.5 px-4 font-medium text-right">Pontuação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Sincronizando classificação em tempo real...
                  </td>
                </tr>
              ) : !data || data.entries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Nenhum candidato encontrado neste recorte. Jogue um simulado para inaugurar o
                    placar!
                  </td>
                </tr>
              ) : (
                data.entries.map((entry) => {
                  const lvlShort =
                    EDUCATION_LEVEL_META[entry.educationLevel || 'superior'].shortLabel;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => openPublicProfile(entry.username)}
                      className={`transition-colors cursor-pointer ${
                        entry.isCurrentUser
                          ? 'bg-emerald-600/15 hover:bg-emerald-600/20'
                          : 'hover:bg-white/4'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono-num font-bold text-slate-200">
                        #{entry.position}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar
                            characterClass={entry.characterClass}
                            avatarConfig={entry.avatarConfig}
                            name={entry.displayName}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              {entry.displayName}{' '}
                              {entry.isCurrentUser && (
                                <span className="text-xs text-emerald-400 font-normal">(Você)</span>
                              )}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              @{entry.username} · {entry.state}/{entry.country} · Nv.{entry.level}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-teal-300">
                        {lvlShort}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-slate-300">
                        {entry.phasesCompleted}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-slate-300">{entry.accuracy}%</td>
                      <td className="py-3.5 px-4 font-mono-num text-amber-300">
                        {entry.bestStreak}x
                      </td>
                      <td className="py-3.5 px-4 font-mono-num font-bold text-emerald-300 text-right">
                        {entry.score.toLocaleString('pt-BR')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="p-4 border-t border-white/8 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono-num">
              Página {data.page} de {data.totalPages} ({data.totalPlayers} candidatos)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
      </SubTabTransition>

      {/* Public Profile Modal (Bottom Sheet on Mobile) */}
      <AnimatePresence>
      {inspectProfile && (
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setInspectProfile(null)}
        >
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: PREMIUM_EASE }}
            className="w-full max-w-lg kq-surface-elevated rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe max-h-[88vh] overflow-y-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/20 mx-auto mb-4" />
            <button
              onClick={() => setInspectProfile(null)}
              aria-label="Fechar perfil"
              className="absolute top-4 right-4 w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {inspectProfile.privateProfile ? (
              <div className="py-8 text-center">
                <Lock className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                <h3 className="font-display text-xl font-bold text-white">
                  {inspectProfile.displayName}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  @{inspectProfile.username} · Nível {inspectProfile.level} · {inspectProfile.title}
                </p>
                <p className="mt-4 text-sm text-slate-400">
                  Este candidato configurou o perfil como privado.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-4">
                  <PlayerAvatar
                    characterClass={inspectProfile.characterClass}
                    avatarConfig={inspectProfile.avatarConfig}
                    name={inspectProfile.displayName}
                    size="lg"
                  />
                  <div>
                    <p className="text-xs font-semibold text-emerald-400">
                      {inspectProfile.title} · Nível {inspectProfile.level}
                    </p>
                    <h3 className="font-display text-xl font-bold text-white">
                      {inspectProfile.displayName}
                    </h3>
                    <p className="text-xs text-slate-400">
                      @{inspectProfile.username} ·{' '}
                      {EDUCATION_LEVEL_META[inspectProfile.educationLevel || 'superior'].label} ·{' '}
                      {inspectProfile.state}/{inspectProfile.country}
                    </p>
                    {inspectProfile.specialtyName && (
                      <p className="text-xs text-teal-300 mt-0.5">
                        Disciplina: {inspectProfile.specialtyName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#06141b] border border-white/8">
                    <p className="text-[11px] text-slate-400">Competitivo</p>
                    <p className="font-mono-num text-base font-bold text-emerald-300">
                      {(inspectProfile.competitiveScore || 0).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#06141b] border border-white/8">
                    <p className="text-[11px] text-slate-400">Fases</p>
                    <p className="font-mono-num text-base font-bold text-white">
                      {inspectProfile.phasesCompleted}/2000
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#06141b] border border-white/8">
                    <p className="text-[11px] text-slate-400">Precisão</p>
                    <p className="font-mono-num text-base font-bold text-white">
                      {inspectProfile.accuracy}%
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#06141b] border border-white/8">
                    <p className="text-[11px] text-slate-400">Melhor Seq.</p>
                    <p className="font-mono-num text-base font-bold text-amber-300">
                      {inspectProfile.bestStreak}x
                    </p>
                  </div>
                </div>

                {inspectProfile.achievements && inspectProfile.achievements.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-white/8">
                    <p className="text-xs font-semibold text-slate-300 mb-2.5 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span>Medalhas Conquistadas ({inspectProfile.achievements.length})</span>
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-300">
                      {inspectProfile.achievements.map((a) => (
                        <span key={a.code}>{a.name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </StaggerGroup>
  );
}
