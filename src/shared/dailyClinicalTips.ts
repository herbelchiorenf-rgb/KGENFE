export interface DailyClinicalTip {
  id: string;
  discipline: string;
  title: string;
  concept: string;
  examTrap: string;
  reference: string;
}

export const DAILY_CLINICAL_TIPS: DailyClinicalTip[] = [
  {
    id: 'cofen-736-pe',
    discipline: 'Legislação COFEN',
    title: 'As 5 Etapas do Processo de Enfermagem',
    concept:
      'A Resolução COFEN nº 736/2024 atualizou o Processo de Enfermagem para 5 etapas inter-relacionadas: Avaliação de Enfermagem, Diagnóstico, Planejamento, Implementação e Evolução.',
    examTrap:
      'Bancas antigas ainda cobram "Coleta de Dados/Histórico" (Res. 358/2009 revogada); na norma vigente, a 1ª etapa chama-se Avaliação de Enfermagem.',
    reference: 'Resolução COFEN nº 736/2024',
  },
  {
    id: 'sepse-bundle-1h',
    discipline: 'Urgência e UTI',
    title: 'Pacote de 1 Hora na Sepse',
    concept:
      'Na suspeita de sepse, o pacote de 1 hora exige: coletar lactato sérico, colher hemoculturas antes do antibiótico, iniciar antimicrobiano de amplo espectro EV, infundir 30 mL/kg de cristaloide na hipotensão/lactato ≥ 4 e iniciar vasopressor se PAM < 65 mmHg.',
    examTrap:
      'Não se deve atrasar o antibiótico aguardando resultado da hemocultura; apenas coleta-se antes (desde que não atrase > 45 min).',
    reference: 'Surviving Sepsis Campaign / ILAS',
  },
  {
    id: 'rcp-aha-adulto',
    discipline: 'Urgência e Emergência',
    title: 'Compressões de Alta Qualidade na PCR',
    concept:
      'No adulto em parada cardiorrespiratória, mantenha frequência de 100 a 120 compressões/min, profundidade de 5 a 6 cm, retorno completo do tórax e interrupções menores que 10 segundos.',
    examTrap:
      'Com via aérea avançada já instalada, não há pausas para ventilação: administre 1 ventilação a cada 6 segundos (10/min) de forma assíncrona.',
    reference: 'Diretrizes AHA — Suporte Básico e Avançado',
  },
  {
    id: 'calculo-gotejamento',
    discipline: 'Farmacologia & Cálculos',
    title: 'Fórmula Rápida de Macro e Microgotas',
    concept:
      'Para tempo em horas: Macrogotas/min = Volume (mL) ÷ (Tempo × 3). Microgotas/min = Volume (mL) ÷ Tempo. Lembre-se de que 1 gota equivale exatamente a 3 microgotas e 1 mL equivale a 20 macrogotas.',
    examTrap:
      'Quando o enunciado dá o tempo em minutos (ex.: 40 min), use Volume × 20 ÷ minutos (macrogotas) ou Volume × 60 ÷ minutos (microgotas).',
    reference: 'Fundamentos de Cálculo de Medicação',
  },
  {
    id: 'lei-8080-principios',
    discipline: 'SUS e Políticas de Saúde',
    title: 'Doutrinários vs. Organizativos do SUS',
    concept:
      'Os 3 princípios doutrinários (éticos) do SUS são Universalidade, Integralidade e Equidade. Já Descentralização, Regionalização, Hierarquização e Participação Social são diretrizes organizativas.',
    examTrap:
      'A palavra "Equidade" não aparece literalmente escrita no art. 7º da Lei 8.080/90 — ela decorre doutrinariamente do princípio da igualdade sem preconceitos.',
    reference: 'Lei nº 8.080/1990 · CF/88 art. 198',
  },
  {
    id: 'escala-glasgow-pupila',
    discipline: 'Terapia Intensiva',
    title: 'Escala de Coma de Glasgow com Reatividade Pupilar',
    concept:
      'A pontuação tradicional varia de 3 a 15 (Ocular 1–4, Verbal 1–5, Motora 1–6). Na ECG-P, subtrai-se 2 se nenhuma pupila reage à luz, 1 se apenas uma reage e 0 se ambas reagem (escore final de 1 a 15).',
    examTrap:
      'Glasgow ≤ 8 indica perda de proteção de via aérea e critério clássico para intubação orotraqueal no trauma.',
    reference: 'ATLS 10ª ed. / Glasgow Coma Scale',
  },
  {
    id: 'seguranca-paciente-metas',
    discipline: 'Segurança do Paciente',
    title: 'As 6 Metas Internacionais de Segurança',
    concept:
      '1) Identificação correta (mínimo 2 identificadores); 2) Comunicação efetiva; 3) Segurança em medicamentos de alta vigilância; 4) Cirurgia segura; 5) Higienização das mãos; 6) Redução de quedas e lesão por pressão.',
    examTrap:
      'O número do leito ou do quarto NUNCA deve ser usado como identificador válido do paciente.',
    reference: 'PNSP · Portaria MS nº 529/2013',
  },
  {
    id: 'imunizacao-bcg-hepB',
    discipline: 'Imunização / PNI',
    title: 'Vacinas ao Nascer no Calendário Nacional',
    concept:
      'Ao nascer, o recém-nascido recebe BCG (dose única, via intradérmica no deltoide direito, peso ≥ 2 kg) e Hepatite B (via intramuscular no vasto lateral da coxa, preferencialmente nas primeiras 12 horas).',
    examTrap:
      'A ausência de cicatriz vacinal após a BCG NÃO indica revacinação desde a Nota Informativa nº 10/2019 do Ministério da Saúde.',
    reference: 'Calendário Nacional de Vacinação — PNI/MS',
  },
  {
    id: 'regra-wallace-queimados',
    discipline: 'Urgência e Emergência',
    title: 'Regra dos 9 de Wallace (Adultos)',
    concept:
      'Estimativa de superfície corporal queimada (SCQ) em adultos: cabeça e pescoço 9%, cada membro superior 9%, tronco anterior 18%, tronco posterior 18%, cada membro inferior 18% e períneo/genitália 1%.',
    examTrap:
      'Queimaduras de 1º grau (eritema simples) NÃO entram no cálculo da SCQ para reposição volêmica pela fórmula de Parkland.',
    reference: 'ATLS / Sociedade Brasileira de Queimaduras',
  },
  {
    id: 'drogas-vasoativas-acesso',
    discipline: 'Terapia Intensiva',
    title: 'Noradrenalina: Cuidados Essenciais de Enfermagem',
    concept:
      'A noradrenalina é vasopressor de 1ª escolha no choque séptico. Exige bomba de infusão contínua, monitorização rigorosa da PAM e infusão preferencial em acesso venoso central em via exclusiva.',
    examTrap:
      'Em emergência, pode ser iniciada temporariamente em acesso periférico calibroso e proximal até a passagem do acesso central — nunca atrase o vasopressor aguardando CVC.',
    reference: 'AMIB / Surviving Sepsis Campaign',
  },
  {
    id: 'lei-7498-privativas',
    discipline: 'Ética e Legislação',
    title: 'Atividades Privativas do Enfermeiro (Lei 7.498/86)',
    concept:
      'São privativas do enfermeiro: consulta de enfermagem, prescrição da assistência de enfermagem, cuidados diretos a pacientes graves com risco de vida e cuidados de maior complexidade técnica que exijam base científica.',
    examTrap:
      'O técnico de enfermagem participa da programação da assistência, mas NÃO realiza consulta de enfermagem nem prescreve cuidados.',
    reference: 'Lei nº 7.498/1986 · Decreto nº 94.406/1987',
  },
  {
    id: 'higiene-maos-5-momentos',
    discipline: 'Controle de Infecção',
    title: 'Os 5 Momentos para Higienização das Mãos',
    concept:
      '1) Antes de tocar o paciente; 2) Antes de procedimento limpo/asséptico; 3) Após risco de exposição a fluidos corporais; 4) Após tocar o paciente; 5) Após tocar superfícies próximas ao paciente.',
    examTrap:
      'Quando há sujidade visível ou suspeita de Clostridioides difficile (esporos), a fricção alcoólica NÃO substitui a lavagem com água e sabonete.',
    reference: 'ANVISA / OMS — Segurança do Paciente',
  },
  {
    id: 'pre-eclampsia-sulfato',
    discipline: 'Saúde da Mulher',
    title: 'Sulfato de Magnésio e Sinais de Intoxicação',
    concept:
      'O sulfato de magnésio (esquemas Pritchard ou Zuspan) previne e trata convulsões na eclâmpsia. Monitorize antes de cada dose: reflexo patelar presente, FR ≥ 16 irpm e diurese ≥ 25–30 mL/h.',
    examTrap:
      'O antídoto obrigatório à beira-leito em caso de intoxicação por sulfato de magnésio é o Gluconato de Cálcio a 10% (1 g EV lento).',
    reference: 'Manual de Gestação de Alto Risco — MS',
  },
  {
    id: 'insulina-conservacao',
    discipline: 'Farmacologia Clínica',
    title: 'Conservação e Aplicação de Insulina',
    concept:
      'Frascos lacrados ficam refrigerados entre 2 °C e 8 °C (nunca congelar). Após aberto, o frasco ou caneta pode permanecer em temperatura ambiente (até 30 °C) por geralmente 28 a 30 dias, conforme fabricante.',
    examTrap:
      'Ao misturar NPH + Regular na mesma seringa, aspira-se PRIMEIRO a insulina Regular (límpida/cristalina) e DEPOIS a NPH (leitosa/turva).',
    reference: 'Sociedade Brasileira de Diabetes / MS',
  },
  {
    id: 'braden-lesao-pressao',
    discipline: 'Fundamentos de Enfermagem',
    title: 'Escala de Braden na Prevenção de LPP',
    concept:
      'A Escala de Braden avalia 6 domínios (escore de 6 a 23): percepção sensorial, umidade, atividade, mobilidade, nutrição e fricção/cisalhamento. Quanto MENOR o escore, MAIOR o risco de lesão por pressão.',
    examTrap:
      'Atenção à inversão de lógica: na Braden, escore baixo = alto risco (≤ 9 altíssimo risco); na Morse (quedas), escore alto = alto risco (≥ 45).',
    reference: 'NPIAP / Protocolo LPP — MS/ANVISA',
  },
  {
    id: 'sinais-choque-hipovolemico',
    discipline: 'Urgência e Emergência',
    title: 'Sinal Mais Precoce do Choque Hipovolêmico',
    concept:
      'Na hemorragia aguda, taquicardia e vasoconstrição cutânea (pele fria e pegajosa, tempo de enchimento capilar > 3 s) surgem antes da queda da pressão arterial sistólica.',
    examTrap:
      'A hipotensão arterial costuma aparecer apenas na Classe III (perda > 30% da volemia); esperar queda de PA atrasa o diagnóstico.',
    reference: 'ATLS 10ª ed. — Choque Hemorrágico',
  },
  {
    id: 'manchester-classificacao',
    discipline: 'Urgência e Emergência',
    title: 'Tempos Máximos no Protocolo de Manchester',
    concept:
      'Vermelho (Emergência): 0 min; Laranja (Muito Urgente): 10 min; Amarelo (Urgente): 60 min; Verde (Pouco Urgente): 120 min; Azul (Não Urgente): 240 min.',
    examTrap:
      'A classificação de risco NÃO é diagnóstico médico nem exclui atendimento — ela define a prioridade clínica de acordo com a gravidade.',
    reference: 'Grupo Brasileiro de Classificação de Risco',
  },
  {
    id: 'apgar-recem-nascido',
    discipline: 'Saúde da Criança',
    title: 'Boletim de Apgar no 1º e 5º Minuto',
    concept:
      'Avalia 5 parâmetros (0 a 2 pontos cada): Aparência (cor), Pulso (FC), Gesticulação (irritabilidade reflexa), Atividade (tônus) e Respiração. Escore 8–10 indica boa vitalidade.',
    examTrap:
      'O boletim de Apgar NUNCA deve ser usado para decidir o início da reanimação neonatal — a reanimação começa nos primeiros 30–60 s ("Minuto de Ouro").',
    reference: 'SBP — Programa de Reanimação Neonatal',
  },
  {
    id: 'check-list-cirurgia-segura',
    discipline: 'Centro Cirúrgico',
    title: 'Os 3 Momentos da Lista de Cirurgia Segura',
    concept:
      'O checklist da OMS divide-se em 3 pausas obrigatórias: 1) Sign In (antes da indução anestésica); 2) Time Out (antes da incisão cirúrgica); 3) Sign Out (antes de o paciente sair da sala operatória).',
    examTrap:
      'A conferência de compressas, gazes e instrumentais ocorre no Sign Out (3ª fase), antes de o paciente deixar a sala.',
    reference: 'OMS / ANVISA — Cirurgia Segura Salva Vidas',
  },
  {
    id: 'precaucoes-isolamento',
    discipline: 'Controle de Infecção',
    title: 'Gotículas vs. Aerossóis na Prática Clínica',
    concept:
      'Gotículas (> 5 µm, ex.: meningite meningocócica, influenza, coqueluche): máscara cirúrgica. Aerossóis (≤ 5 µm, ex.: tuberculose pulmonar/laríngea, sarampo, varicela): respirador N95/PFF2 + quarto com pressão negativa.',
    examTrap:
      'Na varicela e no herpes-zóster disseminado, aplicam-se DUAS precauções simultâneas: Aerossóis + Contato.',
    reference: 'ANVISA — Medidas de Prevenção de IRAS',
  },
  {
    id: 'gasometria-basica',
    discipline: 'Terapia Intensiva',
    title: 'Valores de Referência da Gasometria Arterial',
    concept:
      'pH: 7,35–7,45 | PaCO₂: 35–45 mmHg (componente respiratório) | HCO₃⁻: 22–26 mEq/L (componente metabólico) | PaO₂: 80–100 mmHg | SatO₂ > 95%.',
    examTrap:
      'Regra rápida: CO₂ anda no sentido OPOSTO ao pH (↑CO₂ = acidose respiratória); HCO₃⁻ anda no MESMO sentido do pH (↓HCO₃⁻ = acidose metabólica).',
    reference: 'Terapia Intensiva — Distúrbios Ácido-Base',
  },
  {
    id: 'hemodialise-fistula-av',
    discipline: 'Clínica Médica',
    title: 'Cuidados com a Fístula Arteriovenosa (FAV)',
    concept:
      'No membro da FAV é terminantemente proibido aferir pressão arterial, realizar punções venosas/arteriais ou administrar medicações. Avalie diariamente frêmito (palpação) e sopro (ausculta).',
    examTrap:
      'Ausência súbita de frêmito e sopro sugere trombose da fístula e configura urgência vascular.',
    reference: 'SBN / Diretrizes de Terapia Renal Substitutiva',
  },
  {
    id: 'tuberculose-tratamento-basico',
    discipline: 'Saúde Pública',
    title: 'Esquema Básico da Tuberculose (RHZE)',
    concept:
      'Para adultos e adolescentes (≥ 10 anos): fase intensiva de 2 meses com Rifampicina, Isoniazida, Pirazinamida e Etambutol (2RHZE), seguida de 4 meses de manutenção com Rifampicina e Isoniazida (4RH).',
    examTrap:
      'Em menores de 10 anos, o Etambutol é retirado do esquema básico (2RHZ / 4RH) pelo risco de neurite óptica difícil de detectar em crianças.',
    reference: 'Manual de Recomendações para Controle da TB — MS',
  },
  {
    id: 'hemotransfusao-reacao',
    discipline: 'Fundamentos de Enfermagem',
    title: 'Conduta Imediata na Reação Transfusional',
    concept:
      'Ao suspeitar de reação transfusional (febre, calafrios, urticária, dispneia, dor lombar), INTERROMPA imediatamente a infusão, mantenha acesso venoso permeável com SF 0,9%, verifique sinais vitais e comunique o médico e o banco de sangue.',
    examTrap:
      'Nunca descarte a bolsa nem o equipo: eles devem retornar à agência transfusional para investigação imuno-hematológica.',
    reference: 'Portaria de Consolidação nº 5/2017 — MS',
  },
  {
    id: 'cateterismo-vesical-assepsia',
    discipline: 'Fundamentos de Enfermagem',
    title: 'Prevenção de ITU Associada a Cateter Vesical',
    concept:
      'O cateterismo vesical de demora exige técnica estéril rigorosa, sistema de drenagem fechado e bolsa coletora mantida sempre abaixo do nível da bexiga, sem encostar no chão.',
    examTrap:
      'A coleta de urocultura em paciente com SVD faz-se por punção asséptica do dispositivo próprio no equipo — nunca diretamente da bolsa coletora.',
    reference: 'ANVISA — Prevenção de Infecção do Trato Urinário',
  },
  {
    id: 'hipertensao-afericao-pa',
    discipline: 'Clínica Médica',
    title: 'Preparo Correto para Aferição da Pressão Arterial',
    concept:
      'Paciente sentado, pernas descruzadas, pés apoiados, dorso recostado, braço na altura do coração, bexiga vazia, repouso de 3 a 5 min e sem café, exercício ou cigarro nos 30 minutos anteriores.',
    examTrap:
      'Manguito estreito demais para o braço gera leitura FALSA-ALTA (superestima a PA); manguito largo demais subestima a PA.',
    reference: 'Diretrizes Brasileiras de Hipertensão — SBC',
  },
  {
    id: 'sonda-enteral-confirmacao',
    discipline: 'Fundamentos de Enfermagem',
    title: 'Confirmação de Posição da Sonda Enteral',
    concept:
      'O padrão-ouro para confirmar o posicionamento da sonda nasoenteral (pós-pilórica) antes de liberar a dieta é a radiografia simples de abdome. Mantenha cabeceira elevada de 30° a 45° durante a infusão.',
    examTrap:
      'Apenas o teste de ausculta epigástrica com injeção de ar NÃO é confiável isoladamente para liberar dieta em sonda enteral.',
    reference: 'BRASPEN / Resolução COFEN nº 619/2019',
  },
  {
    id: 'notificacao-compulsoria-imediata',
    discipline: 'Vigilância Epidemiológica',
    title: 'Notificação Compulsória Imediata (até 24h)',
    concept:
      'Doenças de alto potencial epidêmico ou gravidade — como sarampo, meningite, raiva humana, febre amarela, botulismo, dengue com óbito e violência sexual/tentativa de suicídio — exigem notificação em até 24 horas.',
    examTrap:
      'A notificação compulsória é obrigatória já na SUSPEITA clínica, não sendo necessário aguardar confirmação laboratorial.',
    reference: 'Lista Nacional de Notificação Compulsória — MS',
  },
  {
    id: 'dengue-sinais-alarme',
    discipline: 'Saúde Pública',
    title: 'Sinais de Alarme na Dengue (Grupo C)',
    concept:
      'Dor abdominal intensa e contínua, vômitos persistentes, acúmulo de líquidos (ascite/derrame pleural), hipotensão postural, hepatomegalia > 2 cm, sangramento de mucosa, letargia e aumento progressivo do hematócrito.',
    examTrap:
      'A prova do laço positiva isoladamente sem sinais de alarme classifica o paciente no Grupo B (observação + hemograma), não no Grupo C.',
    reference: 'Guia de Manejo Clínico da Dengue — MS',
  },
  {
    id: 'codigo-etica-cofen-564',
    discipline: 'Ética Profissional',
    title: 'Sigilo Profissional no Código de Ética',
    concept:
      'A Resolução COFEN nº 564/2017 determina manter segredo sobre fato sigiloso conhecido em razão da atividade profissional, salvo nos casos previstos em lei, ordem judicial ou consentimento escrito da pessoa envolvida.',
    examTrap:
      'A obrigação de sigilo permanece mesmo quando o fato seja de conhecimento público ou após o falecimento do paciente.',
    reference: 'Resolução COFEN nº 564/2017',
  },
  {
    id: 'puerperio-hemorragia-pos-parto',
    discipline: 'Saúde da Mulher',
    title: 'Regra dos 4 "T" na Hemorragia Pós-Parto',
    concept:
      'As 4 causas principais de HPP são: Tônus (atonia uterina — mais frequente, ~70%), Trauma (lacerações/rotura), Tecido (restos placentários) e Trombina (coagulopatias). A ocitocina IM/EV é medida preventiva de 1ª linha.',
    examTrap:
      'A atonia uterina é disparadamente a causa mais comum de HPP; a primeira manobra mecânica imediata é a massagem uterina bimanual.',
    reference: 'FEBRASGO / Estratégia Zero Morte Materna (OPAS)',
  },
];

export function getBrazilDateKey(date = new Date()): string {
  const brt = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return brt.toISOString().slice(0, 10);
}

export function getDailyClinicalTip(date = new Date()): {
  tip: DailyClinicalTip;
  dayNumber: number;
  dateKey: string;
} {
  const dateKey = getBrazilDateKey(date);
  const [y, m, d] = dateKey.split('-').map(Number);
  const epochDays = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const index = ((epochDays % DAILY_CLINICAL_TIPS.length) + DAILY_CLINICAL_TIPS.length) % DAILY_CLINICAL_TIPS.length;
  return {
    tip: DAILY_CLINICAL_TIPS[index],
    dayNumber: index + 1,
    dateKey,
  };
}
