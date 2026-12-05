import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, HeartPulse, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export function LandingAuthView() {
  const { signInWithGoogle, authError } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#040c11] kq-bg-grid text-slate-100 flex flex-col">
      {/* Minimal Brand Bar */}
      <header className="w-full border-b border-white/6 bg-[#040c11]/90 backdrop-blur-md pt-safe">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 h-14 sm:h-16 flex items-center justify-center">
          <div className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            <Stethoscope className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Knowledge Quest</span>
          </div>
        </div>
      </header>

      {/* Focused Single-Viewport Hero */}
      <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-10 sm:py-16">
        <motion.section
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl w-full text-center flex flex-col items-center"
        >
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-400 mb-4">
            <HeartPulse className="w-4 h-4 shrink-0" />
            <span>Enfermagem para Concursos · Nível Médio e Superior</span>
          </p>

          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-white">
            Domine <span className="text-emerald-400">2.000 fases</span> de Enfermagem até a sua
            aprovação.
          </h1>

          <p className="mt-4 sm:mt-5 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            Questões comentadas de FGV, Cebraspe, IBFC e ENARE com 45 segundos por caso clínico,
            revisão inteligente de erros e desafios entre colegas.
          </p>

          {authError && (
            <div className="mt-6 p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-sm text-rose-200 max-w-md w-full">
              {authError}
            </div>
          )}

          <div className="mt-8 w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn}
              className="kq-cta-primary inline-flex items-center justify-center gap-2.5 px-8 py-3.5 min-h-[54px] rounded-xl text-white font-semibold text-base transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <span>{signingIn ? 'Autenticando...' : 'Começar com Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <PWAInstallButton variant="hero" />
          </div>

          {/* 3 Essential Proof Metrics */}
          <div className="mt-10 sm:mt-12 pt-6 border-t border-white/8 grid grid-cols-3 gap-4 sm:gap-10 max-w-md w-full">
            <div>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-white">2.000</p>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">Fases</p>
            </div>
            <div>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-emerald-300">45s</p>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">Por questão</p>
            </div>
            <div>
              <p className="font-mono-num text-xl sm:text-2xl font-bold text-white">12</p>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">Disciplinas</p>
            </div>
          </div>
        </motion.section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/6 py-4 pb-safe">
        <div className="max-w-4xl mx-auto px-5 text-center text-[11px] text-slate-500">
          Knowledge Quest · Enfermagem para Concursos · Progresso salvo na nuvem
        </div>
      </footer>
    </div>
  );
}
