import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export interface GeneratedQuestionDraft {
  statement: string;
  subcategory: string;
  examBoard: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  hint: string;
  referenceSource: string;
}

export async function generateQuestionDraftsWithAI(params: {
  categoryName: string;
  difficulty: string;
  educationLevel?: 'medio' | 'superior' | 'ambos';
  topicHint?: string;
  count: number;
}): Promise<GeneratedQuestionDraft[]> {
  const safeCount = Math.max(1, Math.min(8, params.count));
  const difficultyLabels: Record<string, string> = {
    facil: 'Fácil (concursos municipais / fundamentos essenciais da enfermagem)',
    medio: 'Médio (padrão EBSERH / IBFC / Secretarias Estaduais)',
    dificil: 'Difícil (padrão FGV / VUNESP / Residências ENARE / USP)',
    muito_dificil: 'Muito Difícil (padrão Cebraspe / Rede Sarah / Tribunais TRT/TJ)',
    extremo: 'Extremo (altíssimo nível nacional: Senado Federal, Câmara dos Deputados, STF/STJ e Residências de Elite)',
  };

  const levelDescriptions: Record<string, string> = {
    medio: 'Nível Médio — Técnico/Auxiliar de Enfermagem (foco em procedimentos técnicos, cálculos, biossegurança, PNI, CME, SUS e atribuições da Lei 7.498/86)',
    superior: 'Nível Superior — Enfermeiro (foco em SAE/Res. COFEN 736/2024, clínica avançada, UTI, urgência, obstetrícia, gestão, epidemiologia e legislação aprofundada)',
    ambos: 'Médio e Superior — Temas comuns a Técnico de Enfermagem e Enfermeiro (SUS, PNI, biossegurança, RCP básica, ética)',
  };

  const educationTrack = params.educationLevel || 'superior';

  const prompt = `Crie exatamente ${safeCount} questão(ões) inédita(s) de múltipla escolha em Português do Brasil EXCLUSIVAMENTE da área de ENFERMAGEM, no padrão dos maiores concursos públicos do Brasil.
Disciplina de Enfermagem: ${params.categoryName}
Escolaridade / Cargo: ${levelDescriptions[educationTrack] || levelDescriptions.superior}
Nível de Dificuldade e Banca de Referência: ${difficultyLabels[params.difficulty] || params.difficulty}
${params.topicHint ? `Foco / Subtema clínico ou legislativo sugerido: ${params.topicHint}` : ''}

REGRAS OBRIGATÓRIAS DE EXCELÊNCIA EM ENFERMAGEM:
1. 100% voltada à Enfermagem brasileira atualizada (Resoluções COFEN vigentes incluindo Res. 564/2017 e Res. 736/2024, Lei 7.498/86, Leis 8.080/90 e 8.142/90, Decreto 7.508/11, Diretrizes AHA, Surviving Sepsis, PNI/Ministério da Saúde, ANVISA RDC 15/12 e RDC 36/13).
2. Enunciado rigoroso, contextualizado em caso clínico ou situação de concurso real, sem ambiguidade.
3. Exatamente 4 alternativas (A, B, C, D), todas plausíveis no estilo de bancas de alto nível, com apenas UMA alternativa inequivocamente correta.
4. Forneça "examBoard" indicando a banca/estilo de referência (ex.: "FGV · Senado Federal", "EBSERH · IBFC", "Cebraspe · Rede Sarah", "ENARE · Residência").
5. Forneça uma explicação técnica fundamentada e uma dica (hint) clínica/legislativa que ajude o raciocínio SEM entregar a letra correta.
6. Cite a referência oficial real (Resolução COFEN, Lei, Portaria do MS, ANVISA, AHA, SBP, FEBRASGO ou tratado clássico de enfermagem).`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Você é um professor doutor em Enfermagem e elaborador sênior de bancas de concursos públicos de alto nível do Brasil (FGV, Cebraspe, EBSERH, ENARE, Senado e Rede Sarah). Todas as questões devem ser estritamente de Enfermagem, cientificamente exatas e juridicamente atualizadas.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            statement: { type: Type.STRING, description: 'Enunciado clínico ou legislativo claro, estilo concurso de enfermagem' },
            subcategory: { type: Type.STRING, description: 'Subtema específico da enfermagem' },
            examBoard: { type: Type.STRING, description: 'Estilo de banca/concurso de referência (ex: FGV · Enfermeiro, EBSERH · IBFC)' },
            optionA: { type: Type.STRING },
            optionB: { type: Type.STRING },
            optionC: { type: Type.STRING },
            optionD: { type: Type.STRING },
            correctOption: {
              type: Type.STRING,
              description: 'Letra da alternativa correta: A, B, C ou D',
            },
            explanation: { type: Type.STRING, description: 'Justificativa técnica e legal fundamentada' },
            hint: { type: Type.STRING, description: 'Pista de preceptor que NÃO entrega a resposta' },
            referenceSource: { type: Type.STRING, description: 'Norma oficial, resolução COFEN, diretriz ou tratado de enfermagem' },
          },
          required: [
            'statement',
            'subcategory',
            'examBoard',
            'optionA',
            'optionB',
            'optionC',
            'optionD',
            'correctOption',
            'explanation',
            'hint',
            'referenceSource',
          ],
        },
      },
    },
  });

  const text = (response.text ?? '[]').trim();
  const parsed = JSON.parse(text) as GeneratedQuestionDraft[];
  return parsed
    .filter(
      (q) =>
        q.statement &&
        q.optionA &&
        q.optionB &&
        q.optionC &&
        q.optionD &&
        ['A', 'B', 'C', 'D'].includes(q.correctOption?.toUpperCase())
    )
    .map((q) => ({
      ...q,
      examBoard: q.examBoard || 'Concursos de Enfermagem',
      correctOption: q.correctOption.toUpperCase() as 'A' | 'B' | 'C' | 'D',
    }));
}
