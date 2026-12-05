import { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  GraduationCap,
  LogOut,
  Music,
  Save,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { useAmbientMusic } from '../lib/ambientMusic.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { PushNotificationCard } from './PushNotificationCard.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { RevealItem, StaggerGroup } from './TabMotion.tsx';
import {
  AVATAR_CUSTOMIZATION_OPTIONS,
  BRAZILIAN_STATES,
  CHARACTER_ARCHETYPES,
  COUNTRIES,
  EDUCATION_LEVEL_META,
  type AvatarConfig,
  type CharacterClassId,
  type EducationLevel,
} from '../shared/gameData.ts';

export function ProfileSettingsView() {
  const { playerState, categories, refreshProfile, logout } = useAuth();
  const bgMusic = useAmbientMusic();
  const user = playerState?.user;

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    user?.educationLevel || 'superior'
  );
  const [country, setCountry] = useState(user?.country || 'Brasil');
  const [stateCode, setStateCode] = useState(user?.state || 'SP');
  const [specialtyCategoryId, setSpecialtyCategoryId] = useState<number>(
    user?.specialtyCategoryId || categories[0]?.id || 1
  );
  const [characterClass, setCharacterClass] = useState<CharacterClassId>(
    user?.characterClass || 'technomancer'
  );
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(
    user?.avatarConfig || {
      outfit: 'obsidian',
      accessory: 'visor_cobalt',
      accentColor: 'emerald',
      frameStyle: 'standard',
    }
  );
  const [isPublicProfile, setIsPublicProfile] = useState(user?.isPublicProfile ?? true);
  const [soundEnabled, setSoundEnabled] = useState(user?.soundEnabled ?? true);
  const [saving, setSaving] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [avatarFeedback, setAvatarFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!user) return;
    setCharacterClass(user.characterClass);
    setAvatarConfig(user.avatarConfig);
  }, [user?.characterClass, user?.avatarConfig, user]);

  if (!user) return null;

  const selectedArchetype =
    CHARACTER_ARCHETYPES.find((a) => a.id === characterClass) || CHARACTER_ARCHETYPES[0];

  const hasAvatarChanges =
    characterClass !== user.characterClass ||
    avatarConfig.accentColor !== user.avatarConfig.accentColor ||
    avatarConfig.frameStyle !== user.avatarConfig.frameStyle;

  const handleSaveAvatarOnly = async () => {
    setSavingAvatar(true);
    setAvatarFeedback(null);
    try {
      await apiRequest('/api/profile', {
        method: 'PATCH',
        body: {
          characterClass,
          avatarConfig,
        },
      });
      await refreshProfile();
      setAvatarFeedback({
        type: 'ok',
        text: `Avatar atualizado para ${selectedArchetype.name} (${selectedArchetype.classTitle}).`,
      });
    } catch (err: any) {
      setAvatarFeedback({
        type: 'err',
        text: err.message || 'Não foi possível atualizar o avatar.',
      });
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/api/profile', {
        method: 'PATCH',
        body: {
          displayName: displayName.trim(),
          username: username.trim(),
          educationLevel,
          country,
          state: stateCode,
          specialtyCategoryId,
          characterClass,
          avatarConfig,
          isPublicProfile,
          soundEnabled,
        },
      });
      await refreshProfile();
      setAvatarFeedback(null);
      setFeedback({ type: 'ok', text: 'Perfil, avatar e trilha de Enfermagem salvos com sucesso.' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao salvar alterações.' });
    } finally {
      setSaving(false);
    }
  };

  const accuracy =
    user.totalAnswered > 0 ? Math.round((user.totalCorrect / user.totalAnswered) * 100) : 0;

  return (
    <StaggerGroup className="space-y-6 pb-8 max-w-5xl">
      {/* Professional Identity Header with Live Avatar Preview */}
      <RevealItem>
      <div className="kq-surface-elevated rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <PlayerAvatar
            characterClass={characterClass}
            avatarConfig={avatarConfig}
            name={user.displayName}
            size="lg"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-400">
              {user.title} · Nível {user.level}
              {user.role === 'admin' ? ' · Administrador' : ''}
            </p>
            <h2 className="font-display text-2xl font-bold text-white truncate">
              {user.displayName}
            </h2>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {selectedArchetype.classTitle} · @{user.username} ·{' '}
              <span className="text-emerald-300">
                {EDUCATION_LEVEL_META[user.educationLevel || 'superior'].shortLabel}
              </span>
            </p>
          </div>
        </div>

        <button
          onClick={logout}
          className="px-4 py-2.5 min-h-[42px] rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-rose-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair da Conta</span>
        </button>
      </div>
      </RevealItem>

      {/* Career Stats Strip */}
      <RevealItem>
      <div className="kq-surface rounded-2xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/8">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Questões Respondidas</p>
          <p className="font-mono-num text-xl font-bold text-white mt-1">
            {user.totalAnswered.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Taxa de Acerto</p>
          <p className="font-mono-num text-xl font-bold text-emerald-300 mt-1">{accuracy}%</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Melhor Sequência</p>
          <p className="font-mono-num text-xl font-bold text-amber-300 mt-1">{user.bestStreak}x</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Desafios Extras</p>
          <p className="font-mono-num text-xl font-bold text-teal-300 mt-1">
            {user.extraChallengesCompleted}
          </p>
        </div>
      </div>
      </RevealItem>

      {/* Installable PWA Status & Mobile Install Card */}
      <RevealItem>
        <PWAInstallButton variant="card" />
      </RevealItem>

      {/* Mobile Web Push Notifications Card */}
      <RevealItem>
        <PushNotificationCard />
      </RevealItem>

      {/* Direct Hospital Avatar Switcher inside Professional Profile */}
      <RevealItem>
      <section className="kq-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Avatar do Profissional ({CHARACTER_ARCHETYPES.length} Trajes Hospitalares)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Selecione seu profissional de Enfermagem e personalize a cor de destaque e moldura.
            </p>
          </div>
          <button
            type="button"
            disabled={!hasAvatarChanges || savingAvatar}
            onClick={handleSaveAvatarOnly}
            className={`px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-colors ${
              hasAvatarChanges
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                : 'bg-white/5 text-slate-500 border border-white/8 cursor-not-allowed'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>{savingAvatar ? 'Aplicando...' : 'Aplicar Avatar'}</span>
          </button>
        </div>

        {avatarFeedback && (
          <div
            className={`p-3.5 rounded-xl text-sm border ${
              avatarFeedback.type === 'ok'
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/12 border-rose-500/30 text-rose-200'
            }`}
          >
            {avatarFeedback.text}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {CHARACTER_ARCHETYPES.map((arch) => {
            const selected = characterClass === arch.id;
            return (
              <button
                key={arch.id}
                type="button"
                onClick={() => {
                  setCharacterClass(arch.id);
                  setAvatarFeedback(null);
                }}
                className={`rounded-xl border overflow-hidden text-left transition-all cursor-pointer flex flex-col active:scale-[0.98] ${
                  selected
                    ? 'bg-emerald-500/16 border-emerald-400 ring-1 ring-emerald-400/45'
                    : 'bg-[#06141b] border-white/10 hover:border-emerald-400/35'
                }`}
              >
                <div className="aspect-square relative overflow-hidden bg-[#071820]">
                  <img
                    src={arch.portraitUrl}
                    alt={`${arch.name} — ${arch.classTitle}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {selected && (
                    <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-semibold text-white truncate">{arch.name}</p>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{arch.classTitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick Accent & Frame Styling */}
        <div className="pt-4 border-t border-white/8 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-semibold text-slate-300 mb-2.5">Cor de Destaque Clínico</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_CUSTOMIZATION_OPTIONS.accentColors.map((col) => {
                const locked = user.level < col.unlockLevel;
                const active = avatarConfig.accentColor === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setAvatarConfig((prev) => ({ ...prev, accentColor: col.id }))
                    }
                    className={`px-3 py-2 min-h-[38px] rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                      active
                        ? 'bg-white/12 border-white text-white'
                        : locked
                          ? 'bg-[#051016] border-white/6 text-slate-600 cursor-not-allowed'
                          : 'bg-[#06141b] border-white/10 text-slate-300 hover:border-emerald-400/35 cursor-pointer'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: col.hex }}
                    />
                    <span className="whitespace-nowrap">{col.name}</span>
                    {locked && (
                      <span className="font-mono-num text-[10px]">Nv.{col.unlockLevel}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-300 mb-2.5">Moldura do Perfil</p>
            <div className="grid grid-cols-2 gap-2">
              {AVATAR_CUSTOMIZATION_OPTIONS.frameStyles.map((fr) => {
                const locked = user.level < fr.unlockLevel;
                const active = avatarConfig.frameStyle === fr.id;
                return (
                  <button
                    key={fr.id}
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setAvatarConfig((prev) => ({ ...prev, frameStyle: fr.id }))
                    }
                    className={`px-3 py-2 min-h-[38px] rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : locked
                          ? 'bg-[#051016] border-white/6 text-slate-600 cursor-not-allowed'
                          : 'bg-[#06141b] border-white/10 text-slate-300 hover:border-emerald-400/35 cursor-pointer'
                    }`}
                  >
                    <span className="truncate">{fr.name}</span>
                    {locked ? (
                      <span className="font-mono-num text-[10px] shrink-0">
                        Nv.{fr.unlockLevel}
                      </span>
                    ) : active ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      </RevealItem>

      {/* Account & Exam Track Form */}
      <RevealItem>
      <form onSubmit={handleSave} className="kq-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <h3 className="font-display text-lg font-bold text-white">
          Configurações da Conta & Trilha de Concurso
        </h3>

        {feedback && (
          <div
            className={`p-3.5 rounded-xl text-sm border ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/12 border-rose-500/30 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Nível Médio vs Nível Superior Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-200 mb-2">
            Nível da Prova de Enfermagem (Filtra as Questões da Campanha e Simulados)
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
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5 ${
                    selected
                      ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/35'
                      : 'bg-[#06141b] border-white/10 hover:border-emerald-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {lvl === 'medio' ? (
                        <Activity className="w-4 h-4 text-teal-400" />
                      ) : (
                        <GraduationCap className="w-4 h-4 text-emerald-400" />
                      )}
                      <span className="font-display text-sm font-bold text-white">
                        {meta.label}
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-emerald-300 font-medium">{meta.roleTitle}</p>
                  <p className="text-[11px] text-slate-400">{meta.bancas}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nome de Exibição
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={40}
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nome de Usuário Exclusivo
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={24}
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">País</label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c} className="bg-[#06141b]">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Estado</label>
            {country === 'Brasil' ? (
              <select
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
              >
                {BRAZILIAN_STATES.map((uf) => (
                  <option key={uf} value={uf} className="bg-[#06141b]">
                    {uf}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                maxLength={20}
                className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Disciplina de Especialização (Desafio do Especialista & Ranking por Disciplina)
          </label>
          <select
            value={specialtyCategoryId}
            onChange={(e) => setSpecialtyCategoryId(Number(e.target.value))}
            className="w-full h-11 px-3.5 rounded-xl bg-[#06141b] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id} className="bg-[#06141b]">
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-2 border-t border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setIsPublicProfile((v) => !v)}
            className="p-3.5 rounded-xl bg-[#06141b] border border-white/10 hover:border-emerald-400/30 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-white">Visibilidade do Perfil</p>
                <p className="text-[11px] text-slate-400">
                  {isPublicProfile ? 'Público no ranking' : 'Privado (oculto)'}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-300">
              {isPublicProfile ? 'Ativo' : 'Oculto'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-3.5 rounded-xl bg-[#06141b] border border-white/10 hover:border-emerald-400/30 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
              <div>
                <p className="text-xs font-semibold text-white">Efeitos Sonoros</p>
                <p className="text-[11px] text-slate-400">
                  {soundEnabled ? 'Sons de feedback ligados' : 'Silencioso'}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-300">
              {soundEnabled ? 'Ligado' : 'Mudo'}
            </span>
          </button>

          <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#06141b] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Music
                  className={`w-4 h-4 shrink-0 ${
                    bgMusic.enabled ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">Música de Fundo (Foco Suave)</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {bgMusic.enabled
                      ? 'Trilha ambiente calma · reduz o volume automaticamente durante as questões'
                      : 'Desativada'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={bgMusic.toggle}
                className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  bgMusic.enabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                    : 'bg-white/6 text-slate-400 border border-white/10 hover:text-white'
                }`}
              >
                {bgMusic.enabled ? 'Ligada' : 'Desligada'}
              </button>
            </div>

            {bgMusic.enabled && (
              <div className="flex items-center gap-3 pt-1">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Volume</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={Math.round(bgMusic.volume * 100)}
                  onChange={(e) => bgMusic.setVolume(Number(e.target.value) / 100)}
                  aria-label="Volume da música de fundo"
                  className="flex-1 accent-emerald-400 cursor-pointer h-1.5 rounded-lg bg-white/10"
                />
                <span className="font-mono-num text-[11px] text-emerald-300 w-9 text-right shrink-0">
                  {Math.round(bgMusic.volume * 100)}%
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="kq-cta-primary px-6 py-3 min-h-[46px] rounded-xl text-white font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Alterações'}</span>
          </button>
        </div>
      </form>
      </RevealItem>
    </StaggerGroup>
  );
}
