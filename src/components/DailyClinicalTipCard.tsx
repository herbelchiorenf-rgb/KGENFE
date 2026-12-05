import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  Lightbulb,
} from 'lucide-react';
import { getDailyClinicalTip } from '../shared/dailyClinicalTips.ts';
import { apiRequest } from '../lib/api.ts';
import { soundFx } from '../lib/sound.ts';

interface DailyClinicalTipCardProps {
  soundEnabled?: boolean;
  lastDailyTipReadDate?: string | null;
  onStartDailyQuiz?: () => void;
  onConfigureDailyAlert?: () => void;
}

const READ_DATES_STORAGE_KEY = 'kq_daily_tips_read_dates';

function loadReadDates(): string[] {
  try {
    const raw = window.localStorage.getItem(READ_DATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function saveReadDates(dates: string[]) {
  try {
    window.localStorage.setItem(READ_DATES_STORAGE_KEY, JSON.stringify(dates.slice(-60)));
  } catch {
    // Ignore private-mode storage restrictions
  }
}

export function DailyClinicalTipCard({
  soundEnabled = true,
  lastDailyTipReadDate,
  onStartDailyQuiz,
  onConfigureDailyAlert,
}: DailyClinicalTipCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const { tip, dateKey } = useMemo(() => getDailyClinicalTip(), []);

  const [readDates, setReadDates] = useState<string[]>([]);
  const [showTrap, setShowTrap] = useState(false);

  useEffect(() => {
    setReadDates(loadReadDates());
  }, []);

  const isReadToday = readDates.includes(dateKey) || lastDailyTipReadDate === dateKey;

  const handleMarkRead = () => {
    if (isReadToday) return;
    const next = Array.from(new Set([...readDates, dateKey]));
    setReadDates(next);
    saveReadDates(next);
    soundFx.correct(soundEnabled);

    // Sync with backend so today's scheduled Dica do Dia push reminder skips this user
    apiRequest('/api/push/daily-tip/complete', { method: 'POST' }).catch(() => {
      // Non-blocking on transient network issues
    });
  };

  return (
    <section
      aria-label="Dica Clínica do Dia"
      className="kq-surface rounded-2xl p-4 sm:p-5 space-y-3 border border-teal-400/20"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
              isReadToday
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                : 'bg-teal-500/14 border-teal-400/30 text-teal-300'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-teal-300 truncate">
              Dica do Dia · {tip.discipline}
            </p>
            <h3 className="font-display text-sm sm:text-base font-bold text-white leading-snug mt-0.5">
              {tip.title}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-num text-[11px] text-slate-500 whitespace-nowrap">
            {isReadToday ? 'Revisada hoje' : 'Nova hoje'}
          </span>
          {onConfigureDailyAlert && (
            <button
              type="button"
              onClick={onConfigureDailyAlert}
              title="Agendar notificação diária da Dica do Dia"
              aria-label="Agendar notificação diária da Dica do Dia"
              className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/35 text-slate-400 hover:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Clinical Pearl Text */}
      <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">{tip.concept}</p>

      {/* Expandable Exam Trap & Reference */}
      <AnimatePresence initial={false}>
        {showTrap && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="p-3 rounded-xl bg-amber-500/8 border border-amber-400/25 space-y-1.5">
              <p className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Pegadinha de Banca</span>
              </p>
              <p className="text-xs text-amber-100/90 leading-relaxed">{tip.examTrap}</p>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-0.5">
                <BookMarked className="w-3 h-3 text-teal-400 shrink-0" />
                <span>Referência: {tip.reference}</span>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Action Footer */}
      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/6">
        <button
          type="button"
          onClick={() => setShowTrap((v) => !v)}
          className="px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>{showTrap ? 'Ocultar pegadinha' : 'Ver pegadinha de banca'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
              showTrap ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div className="flex items-center gap-2">
          {isReadToday ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Fixado · Volte amanhã</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleMarkRead}
              className="px-3 py-2 min-h-[38px] rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Marcar como lida</span>
            </button>
          )}

          {onStartDailyQuiz && (
            <button
              type="button"
              onClick={onStartDailyQuiz}
              title="Praticar no Simulado Diário"
              className="px-3 py-2 min-h-[38px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Simulado</span>
              <ArrowRight className="w-3.5 h-3.5 text-teal-300" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
