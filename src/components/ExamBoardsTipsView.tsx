import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Swords,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { RevealItem, StaggerGroup, SubTabTransition } from './TabMotion.tsx';
import {
  BRAZILIAN_NURSING_BOARDS,
  type BoardTrackFocus,
  type ExamBoardTip,
} from '../shared/examBoardTipsData.ts';
import type { GameMode } from '../shared/gameData.ts';
import type { StartSessionOptions } from './StudyCenterView.tsx';

interface ExamBoardsTipsViewProps {
  onStartPractice: (mode: GameMode, options?: StartSessionOptions) => void;
}

const BOARD_FILTER_MAP: Record<ExamBoardTip['id'], string> = {
  fgv: 'FGV',
  cebraspe: 'Cebraspe',
  ibfc: 'IBFC',
  vunesp: 'VUNESP',
  fcc: 'FCC',
  aocp_enare: 'ENARE',
};

export function ExamBoardsTipsView({ onStartPractice }: ExamBoardsTipsViewProps) {
  const { playerState } = useAuth();

  const defaultTrack: BoardTrackFocus = playerState?.user.educationLevel || 'all';
  const [selectedBoardId, setSelectedBoardId] = useState<ExamBoardTip['id']>('fgv');
  const [trackFilter, setTrackFilter] = useState<BoardTrackFocus>(defaultTrack);

  const board =
    BRAZILIAN_NURSING_BOARDS.find((b) => b.id === selectedBoardId) || BRAZILIAN_NURSING_BOARDS[0];

  const filteredTopics = board.topTopics.filter(
    (t) => trackFilter === 'all' || t.track === 'ambos' || t.track === trackFilter
  );

  return (
    <StaggerGroup className="space-y-6 pb-8">
      {/* Editorial Header */}
      <RevealItem className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-400">
            Estratégia para Concursos de Enfermagem
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Dicas das Bancas em Alta no Brasil
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Entenda como FGV, Cebraspe, IBFC, VUNESP, FCC e AOCP/ENARE cobram Enfermagem, evite as
            pegadinhas clássicas e aplique a tática dos 45 segundos na hora da prova.
          </p>
        </div>

        {/* Track Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#071820] border border-white/8 self-start md:self-auto shrink-0">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'medio', label: 'Nível Médio' },
              { id: 'superior', label: 'Nível Superior' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTrackFilter(opt.id)}
              className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                trackFilter === opt.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </RevealItem>

      {/* Interactive Exam Board Selector */}
      <RevealItem className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {BRAZILIAN_NURSING_BOARDS.map((item) => {
          const active = item.id === board.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedBoardId(item.id)}
              className={`px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                active
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-[#071820] text-slate-300 border-white/8 hover:border-emerald-400/35 hover:text-white'
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </RevealItem>

      {/* Selected Board Tactical Dossier */}
      <SubTabTransition tabKey={`${board.id}-${trackFilter}`}>
        <StaggerGroup fast className="space-y-5">
          {/* Board Summary Hero Card */}
          <RevealItem>
          <div className="kq-surface-elevated rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <span className="font-semibold text-emerald-400">{board.trendNote}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-200">{board.difficultyProfile}</span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white mt-1.5">
                  {board.fullName}
                </h3>
                <p className="mt-2.5 text-sm text-slate-300 leading-relaxed max-w-3xl">
                  {board.summary}
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  <span className="text-slate-200 font-medium">Principais editais:</span>{' '}
                  {board.majorExams}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onStartPractice('custom_board', {
                    examBoard: BOARD_FILTER_MAP[board.id] || 'ALL',
                    questionCount: 10,
                    forceNew: true,
                  })
                }
                className="px-5 py-3 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Treinar estilo {board.name}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Clean Unboxed Specs Strip */}
            <div className="mt-5 pt-4 border-t border-white/8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-slate-400">Estilo de Enunciado</p>
                <p className="text-slate-100 font-medium mt-0.5">{board.questionStyle}</p>
              </div>
              <div>
                <p className="text-slate-400">Peso de Cálculos</p>
                <p className="text-slate-100 font-medium mt-0.5">{board.calcWeight}</p>
              </div>
              <div>
                <p className="text-slate-400">Índice de Pegadinhas</p>
                <p className="text-amber-300 font-semibold mt-0.5">{board.trapLevel}</p>
              </div>
            </div>
          </div>
          </RevealItem>

          {/* 2-Column Deep Strategy Grid */}
          <RevealItem className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* High-Incidence Topics */}
            <div className="lg:col-span-7 kq-surface rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h4 className="font-display text-base font-bold text-white">
                  Temas Campeões na {board.name}
                </h4>
                <span className="text-xs text-slate-400 font-mono-num">
                  {filteredTopics.length} focos
                </span>
              </div>

              <div className="divide-y divide-white/6">
                {filteredTopics.map((topic, idx) => (
                  <div key={topic.title} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-semibold text-white">
                        0{idx + 1}. {topic.title}
                      </p>
                      <span className="text-[11px] text-emerald-400 shrink-0 whitespace-nowrap">
                        {topic.track === 'medio'
                          ? 'Nível Médio'
                          : topic.track === 'superior'
                            ? 'Nível Superior'
                            : 'Médio e Superior'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">{topic.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 45s Tactic + Essential References */}
            <div className="lg:col-span-5 space-y-5">
              <div className="kq-surface rounded-2xl p-5 sm:p-6">
                <div className="flex items-center gap-2 mb-3.5">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h4 className="font-display text-base font-bold text-white">
                    Tática para Resolver em 45s
                  </h4>
                </div>
                <ol className="space-y-3">
                  {board.tactic45s.map((step) => (
                    <li key={step} className="flex items-start gap-2.5 text-xs text-slate-200 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="kq-surface rounded-2xl p-5 sm:p-6">
                <div className="flex items-center gap-2 mb-3.5">
                  <BookMarked className="w-4 h-4 text-teal-400 shrink-0" />
                  <h4 className="font-display text-base font-bold text-white">
                    Leis e Manuais Obrigatórios
                  </h4>
                </div>
                <ul className="space-y-2 text-xs text-slate-300">
                  {board.essentialReferences.map((ref) => (
                    <li key={ref} className="py-1.5 border-b border-white/6 last:border-b-0">
                      {ref}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </RevealItem>

          {/* Classic Traps & Counter-Moves */}
          <RevealItem>
          <div className="kq-surface rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <h4 className="font-display text-base font-bold text-white">
                Armadilhas Clássicas da {board.name} e Como Neutralizar
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {board.traps.map((item) => (
                <div
                  key={item.trap}
                  className="p-4 rounded-xl bg-[#06141c] border border-white/8 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Pegadinha</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-200 leading-relaxed">{item.trap}</p>
                  </div>
                  <div className="pt-3 border-t border-white/8">
                    <p className="text-[11px] font-semibold text-emerald-400">Antídoto</p>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">{item.counter}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          </RevealItem>
        </StaggerGroup>
      </SubTabTransition>

      {/* Quick Side-by-Side Comparison Table */}
      <RevealItem>
      <div className="kq-surface rounded-2xl p-5 sm:p-6">
        <h4 className="font-display text-base font-bold text-white mb-4">
          Raio-X Comparativo das Principais Bancas de Enfermagem
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Banca</th>
                <th className="py-2.5 px-4 font-semibold">Concursos de Destaque</th>
                <th className="py-2.5 px-4 font-semibold">Perfil de Cobrança</th>
                <th className="py-2.5 pl-4 font-semibold">Pegadinhas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6 text-xs">
              {BRAZILIAN_NURSING_BOARDS.map((b) => {
                const isSelected = b.id === board.id;
                return (
                  <tr
                    key={b.id}
                    onClick={() => setSelectedBoardId(b.id)}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/4'
                    }`}
                  >
                    <td className="py-3 pr-4 font-semibold text-white whitespace-nowrap">
                      {b.name}
                    </td>
                    <td className="py-3 px-4 text-slate-300">{b.majorExams}</td>
                    <td className="py-3 px-4 text-slate-300">{b.questionStyle}</td>
                    <td className="py-3 pl-4 font-medium text-amber-300 whitespace-nowrap">
                      {b.trapLevel}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </RevealItem>
    </StaggerGroup>
  );
}
