export type BoardTrackFocus = 'all' | 'medio' | 'superior';

export interface ExamBoardTip {
  id: 'fgv' | 'cebraspe' | 'ibfc' | 'vunesp' | 'fcc' | 'aocp_enare';
  name: string;
  fullName: string;
  trendNote: string;
  majorExams: string;
  difficultyProfile: string;
  questionStyle: string;
  calcWeight: string;
  trapLevel: string;
  summary: string;
  topTopics: Array<{
    title: string;
    detail: string;
    track: 'medio' | 'superior' | 'ambos';
  }>;
  traps: Array<{
    trap: string;
    counter: string;
  }>;
  tactic45s: string[];
  essentialReferences: string[];
}

export const BRAZILIAN_NURSING_BOARDS: ExamBoardTip[] = [
  {
    id: 'fgv',
    name: 'FGV',
    fullName: 'Fundação Getulio Vargas',
    trendNote: 'Em alta em editais federais e estaduais',
    majorExams: 'Senado, Câmara, Tribunais, SES-MT, SES-MG, Hospitais Federais, ENARE',
    difficultyProfile: 'Alto · Raciocínio Clínico',
    questionStyle: 'Casos clínicos extensos com interpretação aplicada',
    calcWeight: 'Moderado (insulina, diluição, drogas vasoativas)',
    trapLevel: 'Muito Alto',
    summary:
      'A FGV raramente cobra decoreba pura. Ela apresenta um paciente real com sinais vitais, exames ou situação ética e exige que você escolha a conduta prioritária ou identifique a exceção conforme diretrizes atualizadas.',
    topTopics: [
      {
        title: 'Urgência, Emergência e Protocolos AHA',
        detail: 'RCP de alta qualidade, ritmos chocáveis vs. não chocáveis, AVC, IAM e choque séptico.',
        track: 'ambos',
      },
      {
        title: 'SAE e Processo de Enfermagem (Res. COFEN 736/2024)',
        detail: 'Diferenciação rigorosa das 5 etapas (Avaliação, Diagnóstico, Planejamento, Implementação e Evolução).',
        track: 'superior',
      },
      {
        title: 'Cálculos de Medicação e Segurança (PNSP / RDC 36)',
        detail: 'Gotejamento, rediluição pediátrica, insulina UI e metas internacionais de segurança.',
        track: 'medio',
      },
      {
        title: 'Legislação do SUS e Epidemiologia Aplicada',
        detail: 'Indicadores de mortalidade, coeficientes, vigilância epidemiológica e financiamento do SUS.',
        track: 'superior',
      },
      {
        title: 'Biossegurança, NR-32 e CME (RDC 15/2012)',
        detail: 'Processamento de artigos críticos/semicríticos, classificação de resíduos e precauções baseadas na transmissão.',
        track: 'medio',
      },
    ],
    traps: [
      {
        trap: 'Trocar o comando final por "EXCETO" ou "INCORRETA" após um caso longo.',
        counter: 'Leia primeiro a última frase do enunciado antes de mergulhar no histórico do paciente.',
      },
      {
        trap: 'Alternativas clinicamente verdadeiras, mas que não respondem à conduta PRIORITÁRIA.',
        counter: 'Aplique o critério ABCDE / risco iminente de morte antes de ações secundárias.',
      },
      {
        trap: 'Misturar atribuições privativas do Enfermeiro com ações do Técnico de Enfermagem.',
        counter: 'Revise o Art. 11 e Art. 12 da Lei 7.498/86 — a FGV adora testar limites legais.',
      },
    ],
    tactic45s: [
      '0–10s: Leia a última linha do comando para saber se busca a conduta correta, prioritária ou a exceção.',
      '10–25s: Sublinhe mentalmente idade, sinais vitais alterados e diagnóstico-chave do caso.',
      '25–45s: Elimine 2 distratores extremos (muito absolutos ou desatualizados) e decida pela conduta mais segura.',
    ],
    essentialReferences: [
      'Resolução COFEN nº 736/2024 (Processo de Enfermagem)',
      'Diretrizes AHA de RCP e ACE (atualizadas)',
      'Lei 7.498/86 e Código de Ética (Res. COFEN 564/2017)',
      'Manuais de Vigilância Epidemiológica e PNI do Ministério da Saúde',
    ],
  },
  {
    id: 'cebraspe',
    name: 'Cebraspe',
    fullName: 'Cebraspe (antigo CESPE)',
    trendNote: 'Referência em carreiras federais e Rede Sarah',
    majorExams: 'Rede Sarah, Ministério da Saúde, Institutos Federais, SES-DF, Hospitais Universitários',
    difficultyProfile: 'Muito Alto · Precisão Técnica',
    questionStyle: 'Assertivas diretas ou múltipla escolha com literalidade normativa',
    calcWeight: 'Baixo a Moderado',
    trapLevel: 'Muito Alto',
    summary:
      'O Cebraspe cobra domínio cirúrgico da literalidade de portarias, leis e manuais oficiais. Uma única palavra trocada ("exclusivamente", "dispensável", "apenas") invalida toda a assertiva.',
    topTopics: [
      {
        title: 'SUS: Leis 8.080/90, 8.142/90 e Decreto 7.508/11',
        detail: 'Região de Saúde, Mapa da Saúde, COAP, RENAME, RENASES e atribuições das 3 esferas.',
        track: 'ambos',
      },
      {
        title: 'Terapia Intensiva, Gasometria e Ventilação Mecânica',
        detail: 'Interpretação rápida de acidose/alcalose metabólica e respiratória, sedação e bundle de PAV.',
        track: 'superior',
      },
      {
        title: 'Imunização (PNI) e Rede de Frio',
        detail: 'Temperaturas (+2°C a +8°C), vias de administração, vacinas vivas atenuadas vs. inativadas.',
        track: 'medio',
      },
      {
        title: 'Código de Ética e Penalidades do Sistema COFEN/COREN',
        detail: 'Diferença entre advertência verbal, multa, censura, suspensão e cassação (quem aplica cada uma).',
        track: 'ambos',
      },
      {
        title: 'Feridas, Coberturas e Prevenção de Lesão por Pressão',
        detail: 'Estadiamento NPUAP/EPUAP, indicação de hidrocoloide, alginato, papaína e hidrogel.',
        track: 'medio',
      },
    ],
    traps: [
      {
        trap: 'Generalizações absolutas ("sempre", "nunca", "exclusivamente", "vedado em qualquer hipótese").',
        counter: 'Na saúde e nas leis do SUS quase sempre há exceções — desconfie de termos absolutos.',
      },
      {
        trap: 'Inverter competências entre COFEN (cassação) e COREN (demais penalidades).',
        counter: 'Memorize: apenas o COFEN aplica cassação do direito ao exercício profissional.',
      },
      {
        trap: 'Misturar dois conceitos corretos com um conector falso de causa e consequência.',
        counter: 'Valide a primeira parte, a segunda parte e a relação entre elas separadamente.',
      },
    ],
    tactic45s: [
      '0–12s: Identifique a norma ou protocolo base mencionado no enunciado.',
      '12–30s: Caçe palavras restritivas, prazos numéricos e trocas de competência nas alternativas.',
      '30–45s: Confirme se a afirmação está integralmente correta — metade certa é alternativa errada.',
    ],
    essentialReferences: [
      'Lei 8.080/90, Lei 8.142/90 e Decreto 7.508/2011',
      'Manual de Normas e Procedimentos para Vacinação (MS)',
      'Resolução COFEN 564/2017 (Código de Ética)',
      'Protocolos Clínicos de Sepse, AVC e Lesão por Pressão',
    ],
  },
  {
    id: 'ibfc',
    name: 'IBFC',
    fullName: 'Instituto Brasileiro de Formação e Capacitação',
    trendNote: 'Principal banca da EBSERH e concursos estaduais',
    majorExams: 'EBSERH Nacional (Técnico e Enfermeiro), SES-DF, Prefeituras de Capitais',
    difficultyProfile: 'Médio a Alto · Técnico Direto',
    questionStyle: 'Enunciados claros, letra da lei e procedimentos de rotina hospitalar',
    calcWeight: 'Alto (gotejamento, regra de três, concentração)',
    trapLevel: 'Moderado',
    summary:
      'A IBFC valoriza quem domina fundamentos sólidos, cálculos exatos e legislação seca. É uma banca justa: quem treina questões anteriores da EBSERH reconhece rapidamente o padrão repetitivo das cobranças.',
    topTopics: [
      {
        title: 'Cálculos de Enfermagem e Administração Segura',
        detail: 'Fórmula de gotas/min e microgotas/min, transformação de soro glicosado e 9 certos.',
        track: 'medio',
      },
      {
        title: 'Fundamentos, Sinais Vitais e Procedimentos Técnicos',
        detail: 'Sondagem vesical e nasogástrica, oxigenoterapia, coleta de exames e posições cirúrgicas.',
        track: 'medio',
      },
      {
        title: 'Saúde da Mulher, Obstetrícia e Neonatologia',
        detail: 'Pré-natal de baixo risco, síndromes hipertensivas, hemorragia pós-parto e Índice de Apgar.',
        track: 'superior',
      },
      {
        title: 'CME (RDC 15/2012) e Controle de IRAS',
        detail: 'Fluxo unidirecional, indicadores químicos e biológicos de esterilização e higienização das mãos.',
        track: 'ambos',
      },
      {
        title: 'Políticas Públicas do SUS e PNAB',
        detail: 'Atribuições da Equipe de Saúde da Família, RAS, HumanizaSUS e controle social.',
        track: 'ambos',
      },
    ],
    traps: [
      {
        trap: 'Arredondamento incorreto em questões de gotas/minuto (regra matemática >= 0,5 sobe).',
        counter: 'Faça a conta até a primeira casa decimal antes de arredondar para o inteiro mais próximo.',
      },
      {
        trap: 'Confundir desinfecção de alto nível com esterilização em itens críticos.',
        counter: 'Artigo que penetra tecido estéril ou sistema vascular exige SEMPRE esterilização.',
      },
      {
        trap: 'Trocar os 5 momentos de higienização das mãos da OMS.',
        counter: 'Lembre-se: 2 ANTES (do contato e de procedimento asséptico) e 3 APÓS.',
      },
    ],
    tactic45s: [
      '0–10s: Identifique se a questão é de cálculo, procedimento técnico ou letra de lei.',
      '10–30s: Em cálculos, arme a fórmula imediatamente (V / T×3 para gotas; V / T para microgotas).',
      '30–45s: Revise a unidade pedida no comando (mL, gotas/min, microgotas/min ou UI) antes de marcar.',
    ],
    essentialReferences: [
      'RDC ANVISA nº 15/2012 (Boas Práticas de CME)',
      'Lei 7.498/86 e Decreto 94.406/87',
      'Cadernos de Atenção Básica (Pré-natal e Saúde da Criança)',
      'Manual de Segurança do Paciente — ANVISA',
    ],
  },
  {
    id: 'vunesp',
    name: 'VUNESP',
    fullName: 'Fundação VUNESP',
    trendNote: 'Dominante em São Paulo, USP e grandes prefeituras',
    majorExams: 'Prefeituras de SP, HC-FMUSP, IAMSPE, Secretarias Estaduais e Municipais',
    difficultyProfile: 'Médio · Prático e Objetivo',
    questionStyle: 'Situações cotidianas de UBS, pronto-socorro e enfermaria',
    calcWeight: 'Moderado',
    trapLevel: 'Moderado',
    summary:
      'A VUNESP testa o raciocínio prático do dia a dia da assistência em UBS e hospitais. Cobra muito calendário vacinal atualizado, vigilância de agravos de notificação compulsória, escalas clínicas e cuidados de enfermaria.',
    topTopics: [
      {
        title: 'Calendário Nacional de Vacinação e Eventos Adversos',
        detail: 'Idades exatas de BCG, Pentavalente, VIP/VOP, Tríplice Viral, HPV e vacinas da gestante.',
        track: 'ambos',
      },
      {
        title: 'Doenças de Notificação Compulsória e Vigilância',
        detail: 'Notificação imediata (até 24h) vs. semanal, tuberculose (TDO), hanseníase e arboviroses.',
        track: 'ambos',
      },
      {
        title: 'Escalas Clínicas e Semiologia',
        detail: 'Escala de Coma de Glasgow (com reatividade pupilar), Braden, Morse, Aldrete e Kroulik.',
        track: 'superior',
      },
      {
        title: 'Biossegurança, Precauções e Isolamento',
        detail: 'Gotículas (máscara cirúrgica) vs. Aerossóis (N95/PFF2 + quarto com pressão negativa).',
        track: 'medio',
      },
    ],
    traps: [
      {
        trap: 'Confundir doenças de transmissão por gotículas (meningite, influenza) com aerossóis (tuberculose, sarampo, varicela).',
        counter: 'Associe "Aerossóis = TB, Sarampo e Varicela" (exigem PFF2/N95).',
      },
      {
        trap: 'Esquecer a diferença entre notificação imediata (24h) e semanal na Portaria do MS.',
        counter: 'Agravos de alto risco de surto ou óbito rápido (raiva, sarampo, botulismo, meningite) são sempre 24h.',
      },
    ],
    tactic45s: [
      '0–10s: Identifique o cenário assistencial (UBS, enfermaria, centro cirúrgico ou PS).',
      '10–28s: Resgate a tabela-chave (vacina, precaução ou escala) ligada ao caso.',
      '28–45s: Descarte condutas que violam biossegurança ou protocolos oficiais do MS.',
    ],
    essentialReferences: [
      'Calendário Nacional de Vacinação (PNI/MS)',
      'Lista Nacional de Notificação Compulsória de Doenças e Agravos',
      'NR-32 (Segurança e Saúde no Trabalho em Serviços de Saúde)',
      'Cadernos de Atenção Básica — Hipertensão, Diabetes e Tuberculose',
    ],
  },
  {
    id: 'fcc',
    name: 'FCC',
    fullName: 'Fundação Carlos Chagas',
    trendNote: 'Líder em Tribunais (TRT, TRF, TRE) e Legislativo',
    majorExams: 'TRTs, TRFs, TREs, Assembleias Legislativas, Analista Judiciário — Enfermagem',
    difficultyProfile: 'Alto · Normativo e Detalhista',
    questionStyle: 'Alternativas enxutas com alta precisão terminológica e foco ocupacional',
    calcWeight: 'Baixo a Moderado',
    trapLevel: 'Alto',
    summary:
      'Clássica nos concursos de Tribunais com excelentes salários, a FCC cobra muito Saúde do Trabalhador, urgência ambulatorial, ética profissional, biossegurança e legislação sanitária com enunciados limpos e alternativas muito próximas.',
    topTopics: [
      {
        title: 'Saúde do Trabalhador e Normas Regulamentadoras',
        detail: 'NR-32, NR-7 (PCMSO), acidente com material biológico (PEP) e LER/DORT.',
        track: 'ambos',
      },
      {
        title: 'Urgências Clínicas Ambulatoriais',
        detail: 'Crise hipertensiva, hipoglicemia, anafilaxia, dor torácica e suporte básico de vida.',
        track: 'ambos',
      },
      {
        title: 'Gestão em Enfermagem e Dimensionamento (COFEN)',
        detail: 'Cálculo de pessoal, indicadores de qualidade, auditoria e liderança de equipe.',
        track: 'superior',
      },
      {
        title: 'Ética, Sigilo Profissional e Responsabilidade Civil',
        detail: 'Deveres, proibições e situações em que a quebra do sigilo é permitida por lei.',
        track: 'superior',
      },
    ],
    traps: [
      {
        trap: 'Duas alternativas quase idênticas diferindo apenas em um prazo ou número de referência.',
        counter: 'Compare as duas finalistas palavra por palavra para isolar exatamente qual detalhe diverge.',
      },
      {
        trap: 'Confundir profilaxia pós-exposição (PEP — iniciar idealmente em 2h, limite 72h) com condutas tardias.',
        counter: 'Fixe os marcos temporais de ouro: PEP até 72h, trombólise no AVC até 4,5h.',
      },
    ],
    tactic45s: [
      '0–10s: Leia o enunciado enxuto e destaque a norma ou patologia central.',
      '10–30s: Agrupe alternativas parecidas — normalmente o gabarito está entre as duas mais técnicas.',
      '30–45s: Cheque números, prazos e termos técnicos exatos para desempatar com segurança.',
    ],
    essentialReferences: [
      'NR-32 e Protocolo Clínico de PEP (Ministério da Saúde)',
      'Código de Ética dos Profissionais de Enfermagem (COFEN 564/17)',
      'Parecer Normativo COFEN de Dimensionamento de Enfermagem',
      'Diretrizes Brasileiras de Hipertensão e Diabetes',
    ],
  },
  {
    id: 'aocp_enare',
    name: 'AOCP / ENARE',
    fullName: 'Instituto AOCP & Padrão ENARE',
    trendNote: 'Em alta para Residências e Hospitais Universitários',
    majorExams: 'ENARE (Residências em Enfermagem), EBSERH, Secretarias Estaduais e Hospitais Escola',
    difficultyProfile: 'Alto · Residência e Multiprofissional',
    questionStyle: 'Integração entre políticas do SUS, clínica hospitalar e atenção primária',
    calcWeight: 'Moderado',
    trapLevel: 'Alto',
    summary:
      'As provas de Residência (ENARE) e do Instituto AOCP combinam políticas públicas (SUS, RAPS, HumanizaSUS) com casos clínicos de alta relevância hospitalar (Saúde da Mulher, Pediatria, Clínica Cirúrgica e Saúde Mental).',
    topTopics: [
      {
        title: 'Saúde Mental, Reforma Psiquiátrica e RAPS',
        detail: 'Lei 10.216/01, modalidades de CAPS (I, II, III, i, AD), projeto terapêutico singular e crise.',
        track: 'superior',
      },
      {
        title: 'Atenção Primária, Redes de Atenção e Saúde Coletiva',
        detail: 'Atributos da APS (Starfield), clínica ampliada, acolhimento e determinantes sociais.',
        track: 'ambos',
      },
      {
        title: 'Clínica Cirúrgica, Perioperatório e Segurança Cirúrgica',
        detail: 'Checklist de Cirurgia Segura da OMS (3 momentos), drenos, recuperação pós-anestésica.',
        track: 'ambos',
      },
      {
        title: 'Pediatria, Reanimação Neonatal e Triagem',
        detail: 'Teste do pezinho (3º ao 5º dia), minuto de ouro neonatal e AIDPI.',
        track: 'superior',
      },
    ],
    traps: [
      {
        trap: 'Misturar os 3 momentos do Checklist de Cirurgia Segura (antes da indução, antes da incisão, antes de sair da sala).',
        counter: 'Associe: Indução (identidade/alergia) → Incisão (pausa/antibiótico) → Saída (contagem de compressas/peças).',
      },
      {
        trap: 'Confundir CAPS III (funcionamento 24h com leitos de acolhimento) com CAPS II.',
        counter: 'Lembre: apenas CAPS III e CAPS AD III funcionam 24 horas todos os dias.',
      },
    ],
    tactic45s: [
      '0–12s: Observe se o foco é Atenção Primária/SUS ou assistência hospitalar especializada.',
      '12–28s: Elimine alternativas hospitalocêntricas ou punitivas em questões de SUS e Saúde Mental.',
      '28–45s: Escolha a conduta alinhada à humanização, segurança do paciente e evidência clínica.',
    ],
    essentialReferences: [
      'Lei 10.216/2001 (Reforma Psiquiátrica) e Portaria da RAPS',
      'Política Nacional de Atenção Básica (PNAB)',
      'Manual de Cirurgia Segura Salva Vidas (OMS / ANVISA)',
      'Diretrizes de Reanimação Neonatal (SBP)',
    ],
  },
];
