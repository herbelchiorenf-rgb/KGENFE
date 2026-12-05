export type Difficulty = 'facil' | 'medio' | 'dificil' | 'muito_dificil' | 'extremo';
export type EducationLevel = 'medio' | 'superior';
export type QuestionEducationLevel = 'medio' | 'superior' | 'ambos';

export type GameMode =
  | 'campaign'
  | 'specialist_extra'
  | 'challenge'
  | 'specialist_mode'
  | 'survival'
  | 'daily'
  | 'competitive'
  | 'tournament'
  | 'error_review'
  | 'favorites_review'
  | 'custom_board'
  | 'friend_duel'
  | 'team_battle';

export const TEAM_ACCENT_COLORS = [
  { id: '#10B981', label: 'Esmeralda UTI' },
  { id: '#14B8A6', label: 'Teal Hospitalar' },
  { id: '#0EA5E9', label: 'Azul SAMU' },
  { id: '#6366F1', label: 'Índigo Residência' },
  { id: '#F59E0B', label: 'Ouro Plantão' },
  { id: '#EC4899', label: 'Rosa Obstetrícia' },
] as const;

export const TEAM_CREST_OPTIONS = [
  {
    id: 'florence_lamp',
    label: 'Lâmpada Florence',
    subtitle: 'Enfermagem',
    primaryHex: '#10B981',
    secondaryHex: '#047857',
    rimHex: '#FBBF24',
    emblemHex: '#FEF3C7',
  },
  {
    id: 'stethoscope',
    label: 'Estetoscópio',
    subtitle: 'Clínica',
    primaryHex: '#06B6D4',
    secondaryHex: '#0E7490',
    rimHex: '#67E8F9',
    emblemHex: '#ECFEFF',
  },
  {
    id: 'heart_pulse',
    label: 'Pulso UTI',
    subtitle: 'Terapia Intensiva',
    primaryHex: '#F43F5E',
    secondaryHex: '#9F1239',
    rimHex: '#FDA4AF',
    emblemHex: '#FFF1F2',
  },
  {
    id: 'medical_cross',
    label: 'Cruz da Saúde',
    subtitle: 'Hospitalar',
    primaryHex: '#3B82F6',
    secondaryHex: '#1E40AF',
    rimHex: '#93C5FD',
    emblemHex: '#FFFFFF',
  },
  {
    id: 'ambulance_siren',
    label: 'Resgate SAMU',
    subtitle: 'Urgência',
    primaryHex: '#F97316',
    secondaryHex: '#B91C1C',
    rimHex: '#FDE047',
    emblemHex: '#FFFBEB',
  },
  {
    id: 'syringe',
    label: 'Imunização',
    subtitle: 'PNI / SUS',
    primaryHex: '#22C55E',
    secondaryHex: '#166534',
    rimHex: '#86EFAC',
    emblemHex: '#F0FDF4',
  },
  {
    id: 'dna_science',
    label: 'Ciência',
    subtitle: 'Residência',
    primaryHex: '#8B5CF6',
    secondaryHex: '#5B21B6',
    rimHex: '#DDD6FE',
    emblemHex: '#F5F3FF',
  },
  {
    id: 'shield_care',
    label: 'Guardião',
    subtitle: 'Segurança',
    primaryHex: '#EAB308',
    secondaryHex: '#B45309',
    rimHex: '#FEF08A',
    emblemHex: '#FFFBEB',
  },
] as const;

export type TeamCrestId = (typeof TEAM_CREST_OPTIONS)[number]['id'];

export interface GuestsPollResult {
  A: number;
  B: number;
  C: number;
  D: number;
  preceptorsNote: string;
}

export interface ShowMilhaoLifelines {
  cardsUsed: boolean;
  cardsUsedOnIndex: number | null;
  cardsDrawnCount: number | null;
  cardsCardLabel: string | null;
  guestsUsed: boolean;
  guestsUsedOnIndex: number | null;
  guestsPoll: GuestsPollResult | null;
  skipsRemaining: number;
  eliminatedOptions: string[];
  skippedQuestionIds: number[];
  boardFilter?: string | null;
  categoryFilter?: number | null;
}

export const DEFAULT_SHOW_MILHAO_LIFELINES: ShowMilhaoLifelines = {
  cardsUsed: false,
  cardsUsedOnIndex: null,
  cardsDrawnCount: null,
  cardsCardLabel: null,
  guestsUsed: false,
  guestsUsedOnIndex: null,
  guestsPoll: null,
  skipsRemaining: 3,
  eliminatedOptions: [],
  skippedQuestionIds: [],
  boardFilter: null,
  categoryFilter: null,
};

export interface DailyMissionDefinition {
  code: 'answer_10' | 'streak_5' | 'complete_phase' | 'daily_quiz';
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

export const DAILY_MISSIONS_CATALOG: DailyMissionDefinition[] = [
  {
    code: 'answer_10',
    title: 'Aquecimento Clínico',
    description: 'Responda 10 questões de Enfermagem hoje.',
    target: 10,
    rewardCoins: 80,
    rewardXp: 150,
  },
  {
    code: 'streak_5',
    title: 'Mão Firme (5 seguidas)',
    description: 'Acerte 5 questões consecutivas em uma sessão hoje.',
    target: 5,
    rewardCoins: 100,
    rewardXp: 180,
  },
  {
    code: 'complete_phase',
    title: 'Plantão Cumprido',
    description: 'Conclua 1 fase da campanha ou simulado completo hoje.',
    target: 1,
    rewardCoins: 90,
    rewardXp: 160,
  },
  {
    code: 'daily_quiz',
    title: 'Simulado Diário Oficial',
    description: 'Complete o Simulado Diário selecionado de hoje.',
    target: 1,
    rewardCoins: 120,
    rewardXp: 220,
  },
];

export interface ExamBoardFilterOption {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  matchTokens: string[];
}

export const EXAM_BOARD_FILTERS: ExamBoardFilterOption[] = [
  {
    id: 'ALL',
    label: 'Todas as Bancas',
    shortLabel: 'Todas',
    description: 'Mistura questões de FGV, Cebraspe, IBFC/EBSERH, VUNESP, FCC e ENARE.',
    matchTokens: [],
  },
  {
    id: 'FGV',
    label: 'FGV',
    shortLabel: 'FGV',
    description: 'Casos clínicos extensos · Senado, Câmara, EBSERH e Secretarias.',
    matchTokens: ['fgv'],
  },
  {
    id: 'Cebraspe',
    label: 'Cebraspe',
    shortLabel: 'Cebraspe',
    description: 'Alta seletividade técnica · Rede Sarah, Câmara e concursos federais.',
    matchTokens: ['cebraspe', 'cespe'],
  },
  {
    id: 'IBFC',
    label: 'IBFC / EBSERH',
    shortLabel: 'IBFC / EBSERH',
    description: 'Letra de lei, protocolos do MS e hospitais universitários EBSERH.',
    matchTokens: ['ibfc', 'ebserh'],
  },
  {
    id: 'VUNESP',
    label: 'VUNESP',
    shortLabel: 'VUNESP',
    description: 'Enunciados diretos e cálculos · Residência USP, SES-SP e Prefeituras.',
    matchTokens: ['vunesp'],
  },
  {
    id: 'FCC',
    label: 'FCC',
    shortLabel: 'FCC',
    description: 'Precisão normativa e ética · Tribunais (TRT, TRF, TRE) e carreiras estaduais.',
    matchTokens: ['fcc'],
  },
  {
    id: 'ENARE',
    label: 'ENARE / AOCP',
    shortLabel: 'ENARE / AOCP',
    description: 'Residências multiprofissionais, Atenção Primária, SUS e clínica aplicada.',
    matchTokens: ['enare', 'aocp'],
  },
];

export interface AvatarConfig {
  outfit: string;
  accessory: string;
  accentColor: string;
  frameStyle: string;
}

export const EDUCATION_LEVEL_META: Record<
  EducationLevel,
  {
    id: EducationLevel;
    label: string;
    shortLabel: string;
    roleTitle: string;
    description: string;
    bancas: string;
  }
> = {
  medio: {
    id: 'medio',
    label: 'Nível Médio (Técnico em Enfermagem)',
    shortLabel: 'Nível Médio',
    roleTitle: 'Técnico / Auxiliar de Enfermagem',
    description:
      'Questões focadas em procedimentos técnicos, cálculos de medicação, biossegurança, PNI, CME, urgência básica, SUS e atribuições da Lei 7.498/86.',
    bancas: 'EBSERH (IBFC), Prefeituras, Secretarias Estaduais, VUNESP, FGV e FCC',
  },
  superior: {
    id: 'superior',
    label: 'Nível Superior (Enfermeiro)',
    shortLabel: 'Nível Superior',
    roleTitle: 'Enfermeiro / Residência / Alto Nível',
    description:
      'Questões de alta complexidade clínica e legislativa: SAE/COFEN 736/2024, UTI, sepse, obstetrícia, gestão, epidemiologia e editais de elite do Brasil.',
    bancas: 'FGV (Senado/Câmara), Cebraspe (Rede Sarah), EBSERH, ENARE, USP e Tribunais',
  },
};

export const QUESTION_LEVEL_LABELS: Record<QuestionEducationLevel, string> = {
  medio: 'Nível Médio · Técnico',
  superior: 'Nível Superior · Enfermeiro',
  ambos: 'Médio e Superior',
};

export interface ChapterDefinition {
  id: number;
  name: string;
  startPhase: number;
  endPhase: number;
  primaryDifficulty: Difficulty;
  secondaryDifficulty: Difficulty;
  questionsPerPhase: number;
  minCorrectToPass: number;
  accent: string;
  lore: string;
}

export const CAMPAIGN_CHAPTERS: ChapterDefinition[] = [
  {
    id: 1,
    name: 'Base Clínica',
    startPhase: 1,
    endPhase: 100,
    primaryDifficulty: 'facil',
    secondaryDifficulty: 'medio',
    questionsPerPhase: 5,
    minCorrectToPass: 3,
    accent: '#10B981',
    lore: 'Fundamentos da assistência, sinais vitais, biossegurança, PNI e princípios essenciais do SUS.',
  },
  {
    id: 2,
    name: 'Plantonista',
    startPhase: 101,
    endPhase: 300,
    primaryDifficulty: 'facil',
    secondaryDifficulty: 'medio',
    questionsPerPhase: 5,
    minCorrectToPass: 3,
    accent: '#14B8A6',
    lore: 'Rotinas de enfermaria, cálculos de medicação, curativos e concursos municipais e estaduais.',
  },
  {
    id: 3,
    name: 'Intermediário SUS',
    startPhase: 301,
    endPhase: 500,
    primaryDifficulty: 'medio',
    secondaryDifficulty: 'dificil',
    questionsPerPhase: 5,
    minCorrectToPass: 3,
    accent: '#0EA5E9',
    lore: 'Domínio aplicado de políticas públicas, rede de atenção, CME e assistência clínica integrada.',
  },
  {
    id: 4,
    name: 'Padrão EBSERH',
    startPhase: 501,
    endPhase: 800,
    primaryDifficulty: 'medio',
    secondaryDifficulty: 'dificil',
    questionsPerPhase: 6,
    minCorrectToPass: 4,
    accent: '#06B6D4',
    lore: 'Nível de hospitais universitários federais com cobrança rigorosa de legislação, ética e protocolos.',
  },
  {
    id: 5,
    name: 'Especialista Clínico',
    startPhase: 801,
    endPhase: 1100,
    primaryDifficulty: 'dificil',
    secondaryDifficulty: 'muito_dificil',
    questionsPerPhase: 6,
    minCorrectToPass: 4,
    accent: '#3B82F6',
    lore: 'Casos clínicos de urgência, obstetrícia, neonatologia e terapia intensiva no estilo FGV e VUNESP.',
  },
  {
    id: 6,
    name: 'Residência & ENARE',
    startPhase: 1101,
    endPhase: 1400,
    primaryDifficulty: 'dificil',
    secondaryDifficulty: 'muito_dificil',
    questionsPerPhase: 6,
    minCorrectToPass: 4,
    accent: '#6366F1',
    lore: 'Raciocínio diagnóstico avançado, SAE, gasometria e protocolos baseados em evidências.',
  },
  {
    id: 7,
    name: 'Elite Cebraspe & Sarah',
    startPhase: 1401,
    endPhase: 1700,
    primaryDifficulty: 'muito_dificil',
    secondaryDifficulty: 'extremo',
    questionsPerPhase: 7,
    minCorrectToPass: 5,
    accent: '#8B5CF6',
    lore: 'Provas de altíssima seletividade inspiradas na Rede Sarah, Tribunais e carreiras federais.',
  },
  {
    id: 8,
    name: 'Bancas Federais',
    startPhase: 1701,
    endPhase: 1900,
    primaryDifficulty: 'muito_dificil',
    secondaryDifficulty: 'extremo',
    questionsPerPhase: 7,
    minCorrectToPass: 5,
    accent: '#F59E0B',
    lore: 'Padrão Senado Federal, Câmara dos Deputados e STF/STJ sob forte pressão de tempo.',
  },
  {
    id: 9,
    name: 'Aprovação Suprema',
    startPhase: 1901,
    endPhase: 2000,
    primaryDifficulty: 'extremo',
    secondaryDifficulty: 'extremo',
    questionsPerPhase: 8,
    minCorrectToPass: 6,
    accent: '#2DD4BF',
    lore: 'O ápice das 2.000 fases da Enfermagem. Apenas a elite dos concursos brasileiros chega até aqui.',
  },
];

export function getChapterForPhase(phase: number): ChapterDefinition {
  const clamped = Math.max(1, Math.min(2000, phase));
  return (
    CAMPAIGN_CHAPTERS.find((c) => clamped >= c.startPhase && clamped <= c.endPhase) ||
    CAMPAIGN_CHAPTERS[0]
  );
}

export const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; basePoints: number; timerSeconds: number; xpReward: number; coinReward: number; color: string }
> = {
  facil: { label: 'Fácil · Base', basePoints: 100, timerSeconds: 45, xpReward: 40, coinReward: 10, color: '#10B981' },
  medio: { label: 'Médio · Técnico/EBSERH', basePoints: 150, timerSeconds: 45, xpReward: 65, coinReward: 15, color: '#14B8A6' },
  dificil: { label: 'Difícil · FGV/ENARE', basePoints: 250, timerSeconds: 45, xpReward: 100, coinReward: 25, color: '#0EA5E9' },
  muito_dificil: { label: 'Muito Difícil · Sarah/Tribunais', basePoints: 400, timerSeconds: 45, xpReward: 150, coinReward: 40, color: '#8B5CF6' },
  extremo: { label: 'Extremo · Senado/Câmara', basePoints: 600, timerSeconds: 45, xpReward: 220, coinReward: 65, color: '#F59E0B' },
};

export const CHARACTER_CLASS_IDS = [
  'technomancer',
  'strategist',
  'biomedic',
  'archivist',
  'surgical',
  'pediatric',
  'cardio',
  'oncology',
  'mental_health',
  'technical_care',
] as const;

export type CharacterClassId = (typeof CHARACTER_CLASS_IDS)[number];

export interface CharacterArchetype {
  id: CharacterClassId;
  name: string;
  classTitle: string;
  description: string;
  portraitUrl: string;
  accentColor: string;
  startingSkill: string;
  baseAttributes: {
    intelligence: number;
    wisdom: number;
    agility: number;
    concentration: number;
    knowledge: number;
  };
  passivePerk: string;
}

export const CHARACTER_ARCHETYPES: CharacterArchetype[] = [
  {
    id: 'technomancer',
    name: 'Enf. Rodrigo Silva',
    classTitle: 'Intensivista de UTI',
    description:
      'Especialista em terapia intensiva, monitorização hemodinâmica e análise precisa de casos críticos complexos.',
    portraitUrl: '/src/assets/images/nurse_intensivist_1796320388743.jpg',
    accentColor: '#10B981',
    startingSkill: 'eliminate',
    baseAttributes: { intelligence: 4, wisdom: 2, agility: 3, concentration: 2, knowledge: 2 },
    passivePerk: 'Começa com Triagem de Alternativas desbloqueada (3 cargas).',
  },
  {
    id: 'strategist',
    name: 'Enf. Camila Rocha',
    classTitle: 'Urgência e Trauma (SAMU)',
    description:
      'Referência em atendimento pré-hospitalar, protocolos AHA/ATLS e tomada de decisão ultrarrápida sob pressão.',
    portraitUrl: '/src/assets/images/nurse_emergency_1796320390041.jpg',
    accentColor: '#14B8A6',
    startingSkill: 'extra_time',
    baseAttributes: { intelligence: 2, wisdom: 2, agility: 4, concentration: 3, knowledge: 2 },
    passivePerk: 'Começa com Tempo Extra de Plantão desbloqueado (3 cargas).',
  },
  {
    id: 'biomedic',
    name: 'Enf. Beatriz Nogueira',
    classTitle: 'Obstetrícia & Neonatologia',
    description:
      'Especialista em saúde materno-infantil, pré-natal de alto risco, assistência ao parto e proteção clínica.',
    portraitUrl: '/src/assets/images/nurse_obstetrics_1796320391210.jpg',
    accentColor: '#0EA5E9',
    startingSkill: 'shield',
    baseAttributes: { intelligence: 2, wisdom: 3, agility: 2, concentration: 4, knowledge: 2 },
    passivePerk: 'Começa com Escudo Clínico desbloqueado (3 cargas).',
  },
  {
    id: 'archivist',
    name: 'Enf. Arthur Mendes',
    classTitle: 'Sanitarista & Gestor SUS',
    description:
      'Referência em legislação do SUS, Código de Ética do COFEN, vigilância epidemiológica e bancas federais.',
    portraitUrl: '/src/assets/images/nurse_public_health_1796320393396.jpg',
    accentColor: '#2DD4BF',
    startingSkill: 'expert_hint',
    baseAttributes: { intelligence: 2, wisdom: 4, agility: 1, concentration: 2, knowledge: 4 },
    passivePerk: 'Começa com Dica do Preceptor desbloqueada (3 cargas).',
  },
  {
    id: 'surgical',
    name: 'Enf. Marina Costa',
    classTitle: 'Centro Cirúrgico & CME',
    description:
      'Domínio total em paramentação asséptica, esterilização, segurança cirúrgica e recuperação pós-anestésica.',
    portraitUrl: '/src/assets/images/nurse_surgical_1796383213994.jpg',
    accentColor: '#06B6D4',
    startingSkill: 'eliminate',
    baseAttributes: { intelligence: 3, wisdom: 2, agility: 3, concentration: 3, knowledge: 2 },
    passivePerk: 'Começa com Triagem de Alternativas desbloqueada (3 cargas).',
  },
  {
    id: 'pediatric',
    name: 'Enf. Larissa Almeida',
    classTitle: 'Pediatria & Puericultura',
    description:
      'Especialista em atenção integral à criança, calendário vacinal do PNI, AIDPI e cálculo de doses pediátricas.',
    portraitUrl: '/src/assets/images/nurse_pediatric_1796383214193.jpg',
    accentColor: '#38BDF8',
    startingSkill: 'shield',
    baseAttributes: { intelligence: 2, wisdom: 3, agility: 3, concentration: 3, knowledge: 2 },
    passivePerk: 'Começa com Escudo Clínico desbloqueado (3 cargas).',
  },
  {
    id: 'cardio',
    name: 'Enf. Lucas Ferreira',
    classTitle: 'Cardiologia & Hemodinâmica',
    description:
      'Precisão em eletrocardiografia, síndromes coronarianas agudas, drogas vasoativas e suporte avançado de vida.',
    portraitUrl: '/src/assets/images/nurse_cardio_1796383214013.jpg',
    accentColor: '#10B981',
    startingSkill: 'extra_time',
    baseAttributes: { intelligence: 3, wisdom: 2, agility: 4, concentration: 2, knowledge: 2 },
    passivePerk: 'Começa com Tempo Extra de Plantão desbloqueado (3 cargas).',
  },
  {
    id: 'oncology',
    name: 'Enf. Fernanda Oliveira',
    classTitle: 'Oncologia & Cuidados Paliativos',
    description:
      'Atuação avançada em antineoplásicos, manejo seguro de cateteres totalmente implantados e controle de sintomas.',
    portraitUrl: '/src/assets/images/nurse_oncology_1796383215635.jpg',
    accentColor: '#34D399',
    startingSkill: 'expert_hint',
    baseAttributes: { intelligence: 3, wisdom: 4, agility: 1, concentration: 3, knowledge: 2 },
    passivePerk: 'Começa com Dica do Preceptor desbloqueada (3 cargas).',
  },
  {
    id: 'mental_health',
    name: 'Enf. Rafael Souza',
    classTitle: 'Saúde Mental & RAPS',
    description:
      'Especialista em Reforma Psiquiátrica, acolhimento em crise, CAPS, psicofarmacologia e humanização no SUS.',
    portraitUrl: '/src/assets/images/nurse_mental_health_1796383213458.jpg',
    accentColor: '#14B8A6',
    startingSkill: 'second_chance',
    baseAttributes: { intelligence: 2, wisdom: 3, agility: 2, concentration: 4, knowledge: 2 },
    passivePerk: 'Começa com Segunda Checagem desbloqueada (3 cargas).',
  },
  {
    id: 'technical_care',
    name: 'Téc. Juliana Santos',
    classTitle: 'Técnica de Enfermagem & Vacinação',
    description:
      'Excelência em assistência direta, punção venosa, curativos, sala de vacina, biossegurança e concursos de Nível Médio.',
    portraitUrl: '/src/assets/images/nurse_technical_1796383215885.jpg',
    accentColor: '#2DD4BF',
    startingSkill: 'xp_boost',
    baseAttributes: { intelligence: 2, wisdom: 2, agility: 3, concentration: 3, knowledge: 3 },
    passivePerk: 'Começa com Plantão Dobrado (XP) desbloqueado (3 cargas).',
  },
];

export const HERO_BANNER_URL = '/src/assets/images/hero_nursing_center_1796320389246.jpg';
export const SPECIALIST_ARENA_URL = '/src/assets/images/nursing_specialist_arena_1796320391630.jpg';

export interface SkillDefinition {
  code: 'eliminate' | 'extra_time' | 'second_chance' | 'expert_hint' | 'shield' | 'xp_boost';
  name: string;
  description: string;
  requiredAttribute: 'intelligence' | 'wisdom' | 'agility' | 'concentration' | 'knowledge';
  requiredAttributeLabel: string;
  requiredLevel: number;
  unlockCostCoins: number;
  rechargeCostCoins: number;
  maxCharges: number;
  icon: string;
}

export const SKILLS_CATALOG: SkillDefinition[] = [
  {
    code: 'eliminate',
    name: 'Triagem de Alternativas',
    description: 'Descarta uma alternativa incorreta sem revelar o gabarito da questão.',
    requiredAttribute: 'intelligence',
    requiredAttributeLabel: 'Raciocínio Clínico',
    requiredLevel: 2,
    unlockCostCoins: 100,
    rechargeCostCoins: 35,
    maxCharges: 5,
    icon: 'Filter',
  },
  {
    code: 'extra_time',
    name: 'Tempo Extra de Plantão',
    description: 'Adiciona +5 segundos ao cronômetro oficial da questão no servidor.',
    requiredAttribute: 'agility',
    requiredAttributeLabel: 'Agilidade Clínica',
    requiredLevel: 2,
    unlockCostCoins: 100,
    rechargeCostCoins: 30,
    maxCharges: 5,
    icon: 'Clock',
  },
  {
    code: 'expert_hint',
    name: 'Dica do Preceptor',
    description: 'Exibe uma pista clínica ou legislativa sobre o tema sem entregar a resposta.',
    requiredAttribute: 'wisdom',
    requiredAttributeLabel: 'Fundamentação',
    requiredLevel: 2,
    unlockCostCoins: 110,
    rechargeCostCoins: 35,
    maxCharges: 5,
    icon: 'Lightbulb',
  },
  {
    code: 'shield',
    name: 'Escudo Clínico',
    description: 'Protege sua sequência de acertos caso erre a questão atual.',
    requiredAttribute: 'concentration',
    requiredAttributeLabel: 'Foco de Prova',
    requiredLevel: 3,
    unlockCostCoins: 140,
    rechargeCostCoins: 45,
    maxCharges: 4,
    icon: 'Shield',
  },
  {
    code: 'second_chance',
    name: 'Segunda Checagem',
    description: 'Permite corrigir imediatamente caso marque uma alternativa incorreta.',
    requiredAttribute: 'intelligence',
    requiredAttributeLabel: 'Raciocínio Clínico',
    requiredLevel: 4,
    unlockCostCoins: 180,
    rechargeCostCoins: 60,
    maxCharges: 3,
    icon: 'RotateCcw',
  },
  {
    code: 'xp_boost',
    name: 'Plantão Dobrado (XP)',
    description: 'Concede +50% de experiência em todos os acertos da sessão atual.',
    requiredAttribute: 'knowledge',
    requiredAttributeLabel: 'Domínio Técnico',
    requiredLevel: 3,
    unlockCostCoins: 150,
    rechargeCostCoins: 55,
    maxCharges: 4,
    icon: 'Zap',
  },
];

export const AVATAR_CUSTOMIZATION_OPTIONS = {
  outfits: [
    { id: 'obsidian', name: 'Scrub Esmeralda Padrão', unlockLevel: 1 },
    { id: 'cobalt_weave', name: 'Jaleco Hospitalar Azul', unlockLevel: 3 },
    { id: 'violet_aegis', name: 'Traje Resgate SAMU', unlockLevel: 6 },
    { id: 'quantum_gold', name: 'Jaleco Honra Florence', unlockLevel: 12 },
  ],
  accessories: [
    { id: 'visor_cobalt', name: 'Estetoscópio Clínico', unlockLevel: 1 },
    { id: 'neural_crest', name: 'Broche Lâmpada de Florence', unlockLevel: 2 },
    { id: 'chrono_lens', name: 'Oxímetro & Tablet Clínico', unlockLevel: 5 },
    { id: 'halo_nexus', name: 'Insígnia de Residência', unlockLevel: 10 },
  ],
  accentColors: [
    { id: 'emerald', name: 'Esmeralda Enfermagem', hex: '#10B981', unlockLevel: 1 },
    { id: 'cyan', name: 'Teal Hospitalar', hex: '#14B8A6', unlockLevel: 1 },
    { id: 'blue', name: 'Azul Clínico', hex: '#0EA5E9', unlockLevel: 2 },
    { id: 'violet', name: 'Índigo Científico', hex: '#6366F1', unlockLevel: 4 },
    { id: 'amber', name: 'Ouro Aprovação', hex: '#F59E0B', unlockLevel: 8 },
  ],
  frameStyles: [
    { id: 'standard', name: 'Moldura Clínica', unlockLevel: 1 },
    { id: 'prismatic', name: 'Anel Esmeralda', unlockLevel: 3 },
    { id: 'hex_elite', name: 'Selo Especialista', unlockLevel: 7 },
    { id: 'supreme_aura', name: 'Aura Florence', unlockLevel: 15 },
  ],
};

export function xpRequiredForLevel(level: number): number {
  return Math.round(250 * Math.pow(level, 1.35));
}

export function computeLevelAndTitle(
  currentLevel: number,
  currentXp: number,
  phasesCompleted: number,
  totalCorrect: number
): { level: number; xp: number; levelsGained: number; title: string } {
  let lvl = currentLevel;
  let remainingXp = currentXp;
  let levelsGained = 0;

  while (remainingXp >= xpRequiredForLevel(lvl)) {
    remainingXp -= xpRequiredForLevel(lvl);
    lvl += 1;
    levelsGained += 1;
  }

  let title = 'Acadêmico';
  if (phasesCompleted >= 1900 || lvl >= 50) title = 'Lenda da Enfermagem';
  else if (phasesCompleted >= 1400 || lvl >= 35) title = 'Aprovado Federal';
  else if (phasesCompleted >= 800 || lvl >= 25) title = 'Preceptor Sênior';
  else if (phasesCompleted >= 300 || lvl >= 15) title = 'Especialista Clínico';
  else if (phasesCompleted >= 100 || lvl >= 10 || totalCorrect >= 150) title = 'Residente de Elite';
  else if (phasesCompleted >= 25 || lvl >= 6 || totalCorrect >= 50) title = 'Plantonista Sênior';
  else if (phasesCompleted >= 3 || lvl >= 3 || totalCorrect >= 15) title = 'Profissional Ativo';

  return { level: lvl, xp: remainingXp, levelsGained, title };
}

export const BRAZILIAN_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export const COUNTRIES = [
  'Brasil',
  'Portugal',
  'Estados Unidos',
  'Canadá',
  'Reino Unido',
  'Alemanha',
  'Espanha',
  'França',
  'Japão',
  'Argentina',
  'Outro',
];
