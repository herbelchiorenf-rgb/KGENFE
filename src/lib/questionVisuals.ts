export interface QuestionVisual {
  src: string;
  alt: string;
  label: string;
}

const VISUALS = {
  clinical: {
    src: '/src/assets/images/q_clinical_vitals_1796327382258.jpg',
    alt: 'Ilustração clínica de estetoscópio e sinais vitais',
    label: 'Assistência e Semiologia Clínica',
  },
  emergency: {
    src: '/src/assets/images/q_emergency_icu_1796327382452.jpg',
    alt: 'Ilustração de monitor multiparamétrico de emergência e UTI',
    label: 'Urgência, Emergência e UTI',
  },
  pharma: {
    src: '/src/assets/images/q_pharma_vaccine_1796327383316.jpg',
    alt: 'Ilustração de seringa, frasco de vacina e equipo de infusão',
    label: 'Farmacologia, Vacinação e Infusão',
  },
  maternal: {
    src: '/src/assets/images/q_maternal_peds_1796327385683.jpg',
    alt: 'Ilustração de cuidado materno-infantil e pediátrico',
    label: 'Saúde Materno-Infantil',
  },
  legislation: {
    src: '/src/assets/images/q_sus_legislation_1796327384848.jpg',
    alt: 'Ilustração de balança da ética e escudo de saúde pública',
    label: 'Legislação, Ética e SUS',
  },
  mentalSae: {
    src: '/src/assets/images/q_mental_sae_1796327384872.jpg',
    alt: 'Ilustração de saúde mental e processo de enfermagem',
    label: 'Saúde Mental, SAE e Gestão',
  },
} as const;

const CATEGORY_SLUG_MAP: Record<string, QuestionVisual> = {
  'fundamentos-enfermagem': VISUALS.clinical,
  'clinica-medica-cirurgica': VISUALS.clinical,
  'urgencia-emergencia': VISUALS.emergency,
  'uti-paciente-critico': VISUALS.emergency,
  'farmacologia-calculos': VISUALS.pharma,
  'imunizacao-vigilancia': VISUALS.pharma,
  'saude-mulher-obstetricia': VISUALS.maternal,
  'pediatria-neonatologia': VISUALS.maternal,
  'legislacao-etica-cofen': VISUALS.legislation,
  'sus-politicas-saude': VISUALS.legislation,
  'saude-mental-caps': VISUALS.mentalSae,
  'sae-gestao-qualidade': VISUALS.mentalSae,
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Selects a simple, contextually related clinical illustration based on the
 * question's specific topic/keywords first, then falling back cleanly to its
 * nursing category so every question always has a matching visual.
 */
export function getQuestionVisual(question: {
  categorySlug?: string;
  categoryName: string;
  subcategory: string;
  statement: string;
}): QuestionVisual {
  const haystack = normalize(`${question.subcategory} ${question.statement}`);

  if (
    /\b(vacin|pni|imuniz|rede de frio|sering|gotej|gotas|microgotas|insulina|heparina|diluic|rediluic|medicament|farmac|antibiot|dose|posologia|nr-?32|perfurocort)\b/.test(
      haystack
    )
  ) {
    return VISUALS.pharma;
  }

  if (
    /\b(gestant|pre-?natal|parto|puerper|obstetr|apgar|neonato|recem-?nascid|aleitamento|pediatr|crianca|lactente|eclampsia|hemorragia pos-parto)\b/.test(
      haystack
    )
  ) {
    return VISUALS.maternal;
  }

  if (
    /\b(rcp|pcr|parada cardiorrespirat|desfibril|acls|phtls|manchester|choque|sepse|uti|ventilacao mecanica|gasometria|iam|infarto|avc|politrauma|glasgow|hemorrag|emergenc|urgenc)\b/.test(
      haystack
    )
  ) {
    return VISUALS.emergency;
  }

  if (
    /\b(cofen|coren|lei 7\.?498|decreto 94\.?406|lei 8\.?080|lei 8\.?142|decreto 7\.?508|pnab|sus|codigo de etica|infracao|penalidade|controle social|conselho de saude)\b/.test(
      haystack
    )
  ) {
    return VISUALS.legislation;
  }

  if (
    /\b(caps|raps|psiquiatr|saude mental|lei 10\.?216|suicid|esquizofren|nanda|nic|noc|sae|processo de enfermagem|cofen 736|rdc 36|seguranca do paciente|dimensionamento|checklist)\b/.test(
      haystack
    )
  ) {
    return VISUALS.mentalSae;
  }

  if (question.categorySlug && CATEGORY_SLUG_MAP[question.categorySlug]) {
    return CATEGORY_SLUG_MAP[question.categorySlug];
  }

  const catNorm = normalize(question.categoryName);
  if (catNorm.includes('urgenc') || catNorm.includes('uti')) return VISUALS.emergency;
  if (catNorm.includes('farmac') || catNorm.includes('imuniz')) return VISUALS.pharma;
  if (catNorm.includes('mulher') || catNorm.includes('pediatr')) return VISUALS.maternal;
  if (catNorm.includes('legisl') || catNorm.includes('sus')) return VISUALS.legislation;
  if (catNorm.includes('mental') || catNorm.includes('sae')) return VISUALS.mentalSae;

  return VISUALS.clinical;
}
