import { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'hero' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installing, setInstalling] = useState(false);

  const handleInstallClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const guideModal = showGuideModal ? (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setShowGuideModal(false)}
    >
      <div
        className="w-full max-w-md kq-surface-elevated rounded-2xl p-6 text-left relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setShowGuideModal(false)}
          aria-label="Fechar instruções de instalação"
          className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <img
            src="/pwa-192x192.png"
            alt="Ícone Knowledge Quest Enfermagem"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-cover shrink-0 ring-1 ring-emerald-400/30"
          />
          <div>
            <p className="text-xs font-semibold text-emerald-400">Aplicativo Instalável (PWA)</p>
            <h3 className="font-display text-lg font-bold text-white">
              Instalar Knowledge Quest
            </h3>
          </div>
        </div>

        {isIOS ? (
          <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <p>Para instalar no iPhone ou iPad pelo Safari:</p>
            <ol className="space-y-2 text-xs text-slate-200 list-decimal pl-4">
              <li>
                Toque no botão{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <Share className="w-3.5 h-3.5" /> Compartilhar
                </span>{' '}
                na barra inferior do Safari.
              </li>
              <li>
                Role as opções e toque em{' '}
                <strong className="text-white">Adicionar à Tela de Início</strong>.
              </li>
              <li>
                Confirme tocando em <strong className="text-white">Adicionar</strong> para abrir em
                tela cheia como aplicativo nativo.
              </li>
            </ol>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <p>Para instalar no Android ou computador pelo Chrome / Edge:</p>
            <ol className="space-y-2 text-xs text-slate-200 list-decimal pl-4">
              <li>
                Abra o aplicativo diretamente no navegador (fora de pré-visualizações embutidas).
              </li>
              <li>
                Toque no menu <strong className="text-white">⋮</strong> do navegador e selecione{' '}
                <strong className="text-emerald-300">Instalar aplicativo</strong> ou{' '}
                <strong className="text-emerald-300">Adicionar à tela inicial</strong>.
              </li>
              <li>
                O ícone aparecerá na sua tela inicial pronto para abrir em tela cheia.
              </li>
            </ol>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGuideModal(false)}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Entendi
        </button>
      </div>
    </div>
  ) : null;

  // Profile card variant always shows live PWA status (installed vs ready to install)
  if (variant === 'card') {
    return (
      <>
        <section className="kq-surface rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Knowledge Quest App"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover shrink-0 ring-1 ring-emerald-400/25"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>Aplicativo para Celular (PWA)</span>
              </div>
              <h3 className="font-display text-base font-bold text-white mt-0.5">
                {isInstalled
                  ? 'Aplicativo instalado no dispositivo'
                  : 'Instale o Knowledge Quest na tela inicial'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {isInstalled
                  ? 'Você já está utilizando o aplicativo em modo tela cheia com carregamento rápido.'
                  : 'Abra em tela cheia no Android ou iPhone e deixe seu app pronto para empacotamento na Google Play Store.'}
              </p>
            </div>
          </div>

          {isInstalled ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-semibold text-emerald-300 shrink-0 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4" />
              <span>Instalado</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={installing}
              onClick={handleInstallClick}
              className="kq-cta-primary px-5 py-2.5 min-h-[42px] rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>
                {installing
                  ? 'Instalando...'
                  : isInstallable
                    ? 'Instalar Aplicativo'
                    : isIOS
                      ? 'Instalar no iPhone'
                      : 'Como Instalar'}
              </span>
            </button>
          )}
        </section>
        {guideModal}
      </>
    );
  }

  // Suppress ambient buttons when already installed in standalone mode
  if (isInstalled) {
    return null;
  }

  // Only show ambient sidebar/compact/hero triggers when browser supports install prompt or on iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  if (variant === 'sidebar') {
    return (
      <>
        <button
          type="button"
          disabled={installing}
          onClick={handleInstallClick}
          className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/25 text-emerald-200 hover:text-white flex items-center gap-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          <Download className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{installing ? 'Instalando...' : isIOS ? 'Instalar no iOS' : 'Instalar App'}</span>
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === 'hero') {
    return (
      <>
        <button
          type="button"
          disabled={installing}
          onClick={handleInstallClick}
          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[52px] rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/30 text-sm font-semibold text-emerald-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4 text-emerald-400" />
          <span>{installing ? 'Instalando...' : 'Instalar App'}</span>
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={installing}
        onClick={handleInstallClick}
        className="px-3 py-1.5 min-h-[34px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
      >
        <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>Instalar</span>
      </button>
      {guideModal}
    </>
  );
}
