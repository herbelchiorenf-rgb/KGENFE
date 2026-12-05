import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  Filter,
  Lightbulb,
  Lock,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import {
  AVATAR_CUSTOMIZATION_OPTIONS,
  CHARACTER_ARCHETYPES,
  type AvatarConfig,
  type CharacterClassId,
} from '../shared/gameData.ts';

interface SkillRow {
  code: string;
  name: string;
  description: string;
  requiredAttribute: 'intelligence' | 'wisdom' | 'agility' | 'concentration' | 'knowledge';
  requiredAttributeLabel: string;
  requiredLevel: number;
  unlockCostCoins: number;
  rechargeCostCoins: number;
  maxCharges: number;
  unlocked: boolean;
  equipped: boolean;
  charges: number;
}

const SKILL_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  eliminate: Filter,
  extra_time: Clock,
  expert_hint: Lightbulb,
  shield: Shield,
  second_chance: RotateCcw,
  xp_boost: Zap,
};

export function CharacterSkillsView() {
  const { playerState, refreshProfile } = useAuth();
  const [subTab, setSubTab] = useState<'attributes' | 'skills' | 'avatar'>('attributes');
  const [skills, setSkills] = useState<SkillRow[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const user = playerState?.user;
  const [draftClass, setDraftClass] = useState<CharacterClassId>(
    user?.characterClass || 'technomancer'
  );
  const [draftAvatar, setDraftAvatar] = useState<AvatarConfig>(
    user?.avatarConfig || {
      outfit: 'obsidian',
      accessory: 'visor_cobalt',
      accentColor: 'emerald',
      frameStyle: 'standard',
    }
  );

  const loadSkills = async () => {
    try {
      const data = await apiRequest<SkillRow[]>('/api/skills');
      setSkills(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadSkills();
  }, []);

  useEffect(() => {
    if (!user) return;
    setDraftClass(user.characterClass);
    setDraftAvatar(user.avatarConfig);
  }, [user?.characterClass, user?.avatarConfig, user]);

  if (!user) return null;

  const attributes = [
    {
      key: 'intelligence' as const,
      name: 'Raciocínio Clínico',
      value: user.attrIntelligence,
      effect: 'Desbloqueia Triagem de Alternativas (Nv. 2) e Segunda Chance (Nv. 4).',
      accent: 'text-emerald-400',
    },
    {
      key: 'wisdom' as const,
      name: 'Fundamentação',
      value: user.attrWisdom,
      effect: 'Desbloqueia Dica do Preceptor (Nv. 2) baseada em protocolos COFEN, SUS e MS.',
      accent: 'text-teal-400',
    },
    {
      key: 'agility' as const,
      name: 'Agilidade Clínica',
      value: user.attrAgility,
      effect: 'Concede +1s passivo a cada 3 níveis (até +6s) e desbloqueia Tempo Adicional.',
      accent: 'text-cyan-400',
    },
    {
      key: 'concentration' as const,
      name: 'Foco de Prova',
      value: user.attrConcentration,
      effect: 'Desbloqueia Escudo de Plantão (Nv. 3) para proteger sua sequência de acertos.',
      accent: 'text-sky-400',
    },
    {
      key: 'knowledge' as const,
      name: 'Domínio Técnico',
      value: user.attrKnowledge,
      effect: 'Aumenta +4% de XP e moedas por nível e desbloqueia Multiplicador de XP.',
      accent: 'text-amber-400',
    },
  ];

  const handleAllocate = async (
    attr: 'intelligence' | 'wisdom' | 'agility' | 'concentration' | 'knowledge'
  ) => {
    setBusyKey(attr);
    setNotice(null);
    try {
      await apiRequest('/api/attributes/allocate', {
        method: 'POST',
        body: { attribute: attr },
      });
      await refreshProfile();
      setNotice({ type: 'ok', text: 'Atributo clínico evoluído com sucesso.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSkillAction = async (
    action: 'unlock' | 'recharge' | 'equip',
    skill: SkillRow
  ) => {
    setBusyKey(`${action}-${skill.code}`);
    setNotice(null);
    try {
      await apiRequest(`/api/skills/${action}`, {
        method: 'POST',
        body:
          action === 'equip'
            ? { skillCode: skill.code, equipped: !skill.equipped }
            : { skillCode: skill.code },
      });
      await Promise.all([loadSkills(), refreshProfile()]);
      setNotice({
        type: 'ok',
        text:
          action === 'unlock'
            ? `${skill.name} desbloqueada com 2 cargas iniciais.`
            : action === 'recharge'
              ? `+1 carga adicionada a ${skill.name}.`
              : `${skill.name} ${skill.equipped ? 'removida do' : 'equipada no'} kit clínico.`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAvatar = async () => {
    setBusyKey('avatar');
    setNotice(null);
    try {
      await apiRequest('/api/profile', {
        method: 'PATCH',
        body: {
          characterClass: draftClass,
          avatarConfig: draftAvatar,
        },
      });
      await refreshProfile();
      setNotice({ type: 'ok', text: 'Personalização do especialista salva.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <StaggerGroup className="space-y-6 pb-8">
      {/* Header & Sub-navigation */}
      <RevealItem className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Evolução Clínica & Avatares Hospitalares
          </h2>
          <p className="text-sm text-slate-400">
            Nível {user.level} · {user.title} ·{' '}
            <span className="font-mono-num text-amber-300">{user.coins} moedas</span>
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#071820] border border-emerald-500/15">
          {[
            ['attributes', 'Atributos'],
            ['skills', 'Habilidades'],
            ['avatar', 'Personalizar Avatar'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSubTab(key as typeof subTab)}
              className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                subTab === key
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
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

      <SubTabTransition tabKey={subTab}>
          {/* TAB 1: ATTRIBUTES */}
          {subTab === 'attributes' && (
        <StaggerGroup fast className="space-y-4">
          <RevealItem>
          <div className="kq-surface-elevated rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-emerald-400 font-semibold">Pontos Disponíveis</p>
              <p className="font-display text-xl font-bold text-white mt-0.5">
                Você possui{' '}
                <span className="font-mono-num text-emerald-300">{user.attributePoints}</span> ponto(s)
                para distribuir
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Cada subida de nível concede +2 pontos de atributos clínicos permanentes.
              </p>
            </div>
            <Sparkles className="w-7 h-7 text-emerald-400 hidden sm:block" />
          </div>
          </RevealItem>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {attributes.map((attr) => {
              const barPct = Math.min(100, (attr.value / 20) * 100);
              return (
                <RevealItem
                  key={attr.key}
                  subtle
                  className="kq-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className={`font-display text-base font-bold ${attr.accent}`}>
                        {attr.name}
                      </h3>
                      <span className="font-mono-num text-lg font-bold text-white">
                        Nv. {attr.value}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{attr.effect}</p>
                    <div className="mt-3 h-2 rounded-full bg-[#041016] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    disabled={user.attributePoints <= 0 || busyKey !== null}
                    onClick={() => handleAllocate(attr.key)}
                    className={`w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                      user.attributePoints > 0
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {busyKey === attr.key ? 'Evoluindo...' : `Investir +1 em ${attr.name}`}
                    </span>
                  </button>
                </RevealItem>
              );
            })}
          </div>
        </StaggerGroup>
      )}

      {/* TAB 2: SKILLS INVENTORY */}
      {subTab === 'skills' && (
        <StaggerGroup fast className="space-y-4">
          <RevealItem subtle>
          <p className="text-sm text-slate-400">
            Desbloqueie recursos táticos conforme seus atributos evoluem, recarregue cargas com
            moedas e equipe até <strong className="text-white">4 habilidades</strong> simultâneas
            para os simulados. Nenhuma habilidade entrega diretamente o gabarito.
          </p>
          </RevealItem>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {skills.map((sk) => {
              const Icon = SKILL_ICON_MAP[sk.code] || Sparkles;
              const attrVal =
                sk.requiredAttribute === 'intelligence'
                  ? user.attrIntelligence
                  : sk.requiredAttribute === 'wisdom'
                    ? user.attrWisdom
                    : sk.requiredAttribute === 'agility'
                      ? user.attrAgility
                      : sk.requiredAttribute === 'concentration'
                        ? user.attrConcentration
                        : user.attrKnowledge;
              const meetsAttr = attrVal >= sk.requiredLevel;

              return (
                <RevealItem
                  key={sk.code}
                  subtle
                  className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 ${
                    sk.equipped
                      ? 'bg-[#0a232b] border-emerald-400/45'
                      : 'kq-surface border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono-num text-xs text-slate-300">
                        {sk.unlocked
                          ? `Cargas: ${sk.charges}/${sk.maxCharges}`
                          : `Req: ${sk.requiredAttributeLabel} ${sk.requiredLevel}`}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-white mt-3">{sk.name}</h3>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">{sk.description}</p>
                  </div>

                  {!sk.unlocked ? (
                    <button
                      disabled={!meetsAttr || user.coins < sk.unlockCostCoins || busyKey !== null}
                      onClick={() => handleSkillAction('unlock', sk)}
                      className={`w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 ${
                        meetsAttr && user.coins >= sk.unlockCostCoins
                          ? 'bg-teal-600 hover:bg-teal-500 text-white cursor-pointer'
                          : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {!meetsAttr && <Lock className="w-3.5 h-3.5" />}
                      <Coins className="w-3.5 h-3.5" />
                      <span>
                        {meetsAttr
                          ? `Desbloquear (${sk.unlockCostCoins} moedas)`
                          : `Falta ${sk.requiredAttributeLabel} Nv. ${sk.requiredLevel}`}
                      </span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        disabled={sk.charges >= sk.maxCharges || user.coins < sk.rechargeCostCoins || busyKey !== null}
                        onClick={() => handleSkillAction('recharge', sk)}
                        className="min-h-[42px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-xs font-semibold text-amber-300 cursor-pointer disabled:cursor-not-allowed"
                      >
                        +1 ({sk.rechargeCostCoins}m)
                      </button>
                      <button
                        disabled={busyKey !== null}
                        onClick={() => handleSkillAction('equip', sk)}
                        className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                          sk.equipped
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        {sk.equipped ? 'Equipada' : 'Equipar'}
                      </button>
                    </div>
                  )}
                </RevealItem>
              );
            })}
          </div>
        </StaggerGroup>
      )}

      {/* TAB 3: AVATAR CUSTOMIZATION */}
      {subTab === 'avatar' && (
        <StaggerGroup className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <RevealItem className="lg:col-span-4 kq-surface-elevated rounded-2xl p-6 flex flex-col items-center text-center">
            <PlayerAvatar
              characterClass={draftClass}
              avatarConfig={draftAvatar}
              name={user.displayName}
              size="xl"
            />
            <h3 className="font-display text-xl font-bold text-white mt-4">{user.displayName}</h3>
            <p className="text-xs text-emerald-400 mt-0.5">
              {CHARACTER_ARCHETYPES.find((c) => c.id === draftClass)?.classTitle} · Nível {user.level}
            </p>
            <button
              onClick={handleSaveAvatar}
              disabled={busyKey === 'avatar'}
              className="mt-6 w-full min-h-[46px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
            >
              {busyKey === 'avatar' ? 'Salvando...' : 'Salvar Aparência'}
            </button>
          </RevealItem>

          <RevealItem className="lg:col-span-8 kq-surface rounded-2xl p-5 sm:p-6 space-y-6">
            {/* Hospital-Attire Avatar Switch (10 Nursing Specialists) */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-semibold text-white">
                  Avatares em Traje Hospitalar ({CHARACTER_ARCHETYPES.length})
                </h4>
                <span className="text-[11px] text-emerald-400">Clique para pré-visualizar</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {CHARACTER_ARCHETYPES.map((arch) => {
                  const selected = draftClass === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => setDraftClass(arch.id)}
                      className={`rounded-xl border overflow-hidden text-left cursor-pointer transition-all flex flex-col ${
                        selected
                          ? 'bg-emerald-600/20 border-emerald-400 ring-1 ring-emerald-400/45 text-white'
                          : 'bg-[#06151c] border-white/10 hover:border-emerald-400/35 text-slate-300'
                      }`}
                    >
                      <div className="aspect-square relative overflow-hidden">
                        <img
                          src={arch.portraitUrl}
                          alt={arch.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {selected && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="text-[11px] font-semibold text-white truncate">{arch.name}</p>
                        <p className="text-[10px] text-slate-400 truncate">{arch.classTitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <h4 className="text-sm font-semibold text-white mb-3">Cor de Destaque Clínico</h4>
              <div className="flex flex-wrap gap-2.5">
                {AVATAR_CUSTOMIZATION_OPTIONS.accentColors.map((col) => {
                  const locked = user.level < col.unlockLevel;
                  const active = draftAvatar.accentColor === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setDraftAvatar((p) => ({ ...p, accentColor: col.id }))}
                      className={`px-3.5 py-2.5 min-h-[42px] rounded-xl border text-xs font-medium flex items-center gap-2 ${
                        active
                          ? 'bg-white/12 border-white text-white'
                          : locked
                            ? 'bg-[#051016] border-white/6 text-slate-600 cursor-not-allowed'
                            : 'bg-[#071820] border-white/12 text-slate-300 cursor-pointer'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span>{col.name}</span>
                      {locked && <span className="text-[10px]">(Nv.{col.unlockLevel})</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frame Style */}
            <div>
              <h4 className="text-sm font-semibold text-white mb-3">Moldura & Insígnia</h4>
              <div className="grid grid-cols-2 gap-2.5">
                {AVATAR_CUSTOMIZATION_OPTIONS.frameStyles.map((fr) => {
                  const locked = user.level < fr.unlockLevel;
                  const active = draftAvatar.frameStyle === fr.id;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setDraftAvatar((p) => ({ ...p, frameStyle: fr.id }))}
                      className={`p-3 rounded-xl border text-left text-xs flex items-center justify-between ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : locked
                            ? 'bg-[#051016] border-white/6 text-slate-600 cursor-not-allowed'
                            : 'bg-[#071820] border-white/12 text-slate-300 cursor-pointer'
                      }`}
                    >
                      <span>{fr.name}</span>
                      {locked ? (
                        <span className="font-mono-num text-[10px]">Nv.{fr.unlockLevel}</span>
                      ) : active ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outfits & Accessories */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-semibold text-white mb-2.5">Uniforme / Jaleco</h4>
                <div className="space-y-2">
                  {AVATAR_CUSTOMIZATION_OPTIONS.outfits.map((item) => {
                    const locked = user.level < item.unlockLevel;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={locked}
                        onClick={() => setDraftAvatar((p) => ({ ...p, outfit: item.id }))}
                        className={`w-full p-2.5 rounded-xl border text-left text-xs flex items-center justify-between ${
                          draftAvatar.outfit === item.id
                            ? 'bg-emerald-600/20 border-emerald-400 text-white'
                            : locked
                              ? 'bg-[#051016] border-white/6 text-slate-600 cursor-not-allowed'
                              : 'bg-[#071820] border-white/10 text-slate-300 cursor-pointer'
                        }`}
                      >
                        <span>{item.name}</span>
                        {locked && <span className="font-mono-num text-[10px]">Nv.{item.unlockLevel}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white mb-2.5">Instrumento Clínico</h4>
                <div className="space-y-2">
                  {AVATAR_CUSTOMIZATION_OPTIONS.accessories.map((item) => {
                    const locked = user.level < item.unlockLevel;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={locked}
                        onClick={() => setDraftAvatar((p) => ({ ...p, accessory: item.id }))}
                        className={`w-full p-2.5 rounded-xl border text-left text-xs flex items-center justify-between ${
                          draftAvatar.accessory === item.id
                            ? 'bg-emerald-600/20 border-emerald-400 text-white'
                            : locked
                              ? 'bg-[#051016] border-white/6 text-slate-600 cursor-not-allowed'
                              : 'bg-[#071820] border-white/10 text-slate-300 cursor-pointer'
                        }`}
                      >
                        <span>{item.name}</span>
                        {locked && <span className="font-mono-num text-[10px]">Nv.{item.unlockLevel}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </RevealItem>
        </StaggerGroup>
      )}
      </SubTabTransition>
    </StaggerGroup>
  );
}
