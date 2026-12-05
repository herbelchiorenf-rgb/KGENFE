import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  GraduationCap,
  Lock,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  BRAZILIAN_STATES,
  CHARACTER_ARCHETYPES,
  COUNTRIES,
  EDUCATION_LEVEL_META,
  HERO_BANNER_URL,
  type CharacterClassId,
  type EducationLevel,
} from '../shared/gameData.ts';

export function OnboardingView() {
  const { playerState, categories, refreshProfile } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const defaultUsername = (playerState?.user.email?.split('@')[0] || 'enfermeiro')
    .replace(/[^a-zA-Z0-9_.-]/g, '')
    .slice(0, 18);

  const [username, setUsername] = useState(playerState?.user.username || defaultUsername);
  const [displayName, setDisplayName] = useState(playerState?.user.displayName || 'Candidato');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    playerState?.user.educationLevel || 'superior'
  );
  const [country, setCountry] = useState(playerState?.user.country || 'Brasil');
  const [stateCode, setStateCode] = useState(playerState?.user.state || 'SP');
  const [isPublicProfile, setIsPublicProfile] = useState(true);
  const [characterClass, setCharacterClass] = useState<CharacterClassId>('technomancer');
  const [specialtyCategoryId, setSpecialtyCategoryId] = useState<number>(
    categories[0]?.id || 0
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === specialtyCategoryId)) {
      setSpecialtyCategoryId(categories[0].id);
    }
  }, [categories, specialtyCategoryId]);

  const selectedArchetype =
    CHARACTER_ARCHETYPES.find((a) => a.id === characterClass) || CHARACTER_ARCHETYPES[0];

  const handleFinish = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/onboarding', {
        method: 'POST',
        body: {
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
          educationLevel,
          country,
          state: stateCode,
          isPublicProfile,
          characterClass,
          specialtyCategoryId: specialtyCategoryId || categories[0]?.id,
        },
      });
      await refreshProfile();
    } catch (err: any) {
      setError(err.message || 'Não foi possível concluir o cadastro.');
      if (err.message?.toLowerCase().includes('usuário')) {
        setStep(1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#040c11] kq-bg-grid text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        {/* Stepper Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Cadastro Clínico de Enfermagem · Etapa {step} de 3</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
              {step === 1 && 'Nível do Concurso e Identidade'}
              {step === 2 && 'Escolha seu Avatar em Traje Hospitalar'}
              {step === 3 && 'Disciplina de Maior Domínio'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all ${
                  s === step ? 'w-10 bg-emerald-400' : s < step ? 'w-6 bg-teal-500' : 'w-6 bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* STEP 1: Education Level Selection (Nível Médio vs Superior) + Identity */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 min-h-[280px] bg-[#06131a] flex flex-col justify-between">
              <div className="relative flex-1 min-h-[200px]">
                <img
                  src={HERO_BANNER_URL}
                  alt="Centro Clínico de Enfermagem"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#051118] via-[#051118]/35 to-transparent" />
              </div>
              <div className="p-5 border-t border-white/8 bg-[#051118]">
                <p className="text-xs font-semibold text-emerald-400">
                  Preparação de Alto Nível em Enfermagem
                </p>
                <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  Sua trilha se adapta ao cargo escolhido — Técnico em Enfermagem (Nível Médio) ou
                  Enfermeiro (Nível Superior) — evoluindo em 2.000 fases até os concursos mais
                  disputados do Brasil.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 kq-surface rounded-2xl p-6 space-y-5">
              {/* MANDATORY: Nível Médio vs Nível Superior Selection */}
              <div>
                <label className="block text-sm font-semibold text-white mb-2">
                  Escolha o Nível da sua Prova de Enfermagem
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['medio', 'superior'] as const).map((lvl) => {
                    const meta = EDUCATION_LEVEL_META[lvl];
                    const selected = educationLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setEducationLevel(lvl)}
                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          selected
                            ? 'bg-emerald-500/16 border-emerald-400 ring-1 ring-emerald-400/40'
                            : 'bg-[#07151c] border-white/10 hover:border-emerald-400/35'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {lvl === 'medio' ? (
                              <Activity className="w-4 h-4 text-teal-400 shrink-0" />
                            ) : (
                              <GraduationCap className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                            <span className="font-display text-sm font-bold text-white">
                              {meta.label}
                            </span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                              selected
                                ? 'bg-emerald-400 border-emerald-400 text-slate-950'
                                : 'border-white/20 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        </div>
                        <p className="text-xs font-medium text-emerald-300">{meta.roleTitle}</p>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          {meta.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Usuário no Ranking
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono-num">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="enf_seu_nome"
                      maxLength={24}
                      className="w-full h-11 pl-8 pr-4 rounded-xl bg-[#06131a] border border-white/12 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Nome de exibição
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Como prefere ser chamado"
                    maxLength={40}
                    className="w-full h-11 px-4 rounded-xl bg-[#06131a] border border-white/12 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">País</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#06131a] border border-white/12 text-white focus:outline-none focus:border-emerald-400"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c} className="bg-[#06131a]">
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Estado / UF
                  </label>
                  {country === 'Brasil' ? (
                    <select
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#06131a] border border-white/12 text-white focus:outline-none focus:border-emerald-400"
                    >
                      {BRAZILIAN_STATES.map((uf) => (
                        <option key={uf} value={uf} className="bg-[#06131a]">
                          {uf}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      placeholder="Estado ou região"
                      maxLength={20}
                      className="w-full h-11 px-4 rounded-xl bg-[#06131a] border border-white/12 text-white focus:outline-none focus:border-emerald-400"
                    />
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-4 border-t border-white/8">
                <div className="flex items-center gap-3">
                  {isPublicProfile ? (
                    <UserCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <Lock className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-white">Perfil Público no Ranking</p>
                    <p className="text-xs text-slate-400">
                      Permite que outros concurseiros visualizem seu progresso e conquistas.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPublicProfile((v) => !v)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    isPublicProfile
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-300 border border-white/10'
                  }`}
                >
                  {isPublicProfile ? 'Público' : 'Privado'}
                </button>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (username.trim().length < 3) {
                      setError('Digite um nome de usuário com pelo menos 3 caracteres.');
                      return;
                    }
                    setError(null);
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span>Escolher Avatar Hospitalar</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 2: 10 Hospital-Attire Nursing Avatars */}
        {step === 2 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <p className="text-sm text-slate-400 mb-5 max-w-2xl">
              Selecione entre 10 profissionais de saúde em traje hospitalar. Cada especialista
              define seus atributos clínicos iniciais e uma habilidade tática desbloqueada.
            </p>

            {/* Selected Professional Summary Strip */}
            <div className="kq-surface-elevated rounded-2xl p-4 sm:p-5 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={selectedArchetype.portraitUrl}
                  alt={selectedArchetype.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover shrink-0 ring-2 ring-emerald-400/50"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-400">
                    {selectedArchetype.classTitle}
                  </p>
                  <h2 className="font-display text-lg font-bold text-white truncate">
                    {selectedArchetype.name}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    {selectedArchetype.description}
                  </p>
                  <p className="text-[11px] text-teal-300 mt-1">{selectedArchetype.passivePerk}</p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2.5 text-center font-mono-num shrink-0 bg-[#051219] px-4 py-2.5 rounded-xl border border-white/8">
                {[
                  ['RAC', selectedArchetype.baseAttributes.intelligence],
                  ['FND', selectedArchetype.baseAttributes.wisdom],
                  ['AGI', selectedArchetype.baseAttributes.agility],
                  ['FOC', selectedArchetype.baseAttributes.concentration],
                  ['DOM', selectedArchetype.baseAttributes.knowledge],
                ].map(([lbl, val]) => (
                  <div key={String(lbl)}>
                    <div className="text-[10px] text-slate-500">{lbl}</div>
                    <div className="text-sm font-bold text-white">{val}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {CHARACTER_ARCHETYPES.map((arch) => {
                const selected = characterClass === arch.id;
                return (
                  <button
                    key={arch.id}
                    type="button"
                    onClick={() => setCharacterClass(arch.id)}
                    className={`text-left rounded-2xl overflow-hidden transition-all cursor-pointer flex flex-col border ${
                      selected
                        ? 'bg-[#0b232c] border-emerald-400 ring-1 ring-emerald-400/50'
                        : 'kq-surface border-white/10 hover:border-emerald-400/30'
                    }`}
                  >
                    <div className="aspect-square relative overflow-hidden">
                      <img
                        src={arch.portraitUrl}
                        alt={arch.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#06131a] via-transparent to-transparent" />
                      {selected && (
                        <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div className="p-3 flex-1 flex flex-col">
                      <p className="text-[11px] font-medium text-emerald-400 truncate">
                        {arch.classTitle}
                      </p>
                      <h3 className="font-display text-sm font-bold text-white truncate mt-0.5">
                        {arch.name}
                      </h3>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
              >
                <span>Selecionar Disciplina de Enfermagem</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* STEP 3: 12 Nursing Disciplines Selection */}
        {step === 3 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <p className="text-sm text-slate-300 mb-5 max-w-3xl">
              Escolha a disciplina de Enfermagem onde você deseja focar seu{' '}
              <strong className="text-emerald-300">Desafio do Especialista</strong> (liberado a cada
              10 questões com pontuação 1,75×). A campanha principal continua cobrindo todas as 12
              áreas exigidas nos maiores concursos do país.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map((cat) => {
                const selected = specialtyCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSpecialtyCategoryId(cat.id)}
                    className={`text-left p-4 rounded-xl transition-all cursor-pointer border min-h-[84px] flex items-start justify-between gap-3 ${
                      selected
                        ? 'bg-[#0b242c] border-emerald-400 ring-1 ring-emerald-400/40'
                        : 'kq-surface border-white/10 hover:border-emerald-400/30'
                    }`}
                  >
                    <div>
                      <p className="font-display text-sm font-semibold text-white">{cat.name}</p>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                        {cat.description}
                      </p>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center border ${
                        selected
                          ? 'bg-emerald-400 border-emerald-400 text-slate-950'
                          : 'border-white/20 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-7 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-7 py-3 min-h-[48px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-semibold text-sm shadow-lg shadow-emerald-950/60 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Preparando Trilha...'
                    : `Iniciar Trilha (${EDUCATION_LEVEL_META[educationLevel].label})`}
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
