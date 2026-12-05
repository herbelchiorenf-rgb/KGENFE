import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { loadOfflinePack } from '../lib/offlineStore.ts';

interface OfflineIndicatorProps {
  onOpenOfflineMode?: () => void;
}

export function OfflineIndicator({ onOpenOfflineMode }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  const hasPack = Boolean(loadOfflinePack());

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:right-auto z-50 flex items-center justify-between gap-3 rounded-xl bg-amber-950/95 border border-amber-400/40 px-4 py-2.5 text-xs font-medium text-amber-100 shadow-lg"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
        <span className="truncate">
          {hasPack
            ? 'Sem conexão — seu pacote offline está pronto para estudar.'
            : 'Sem conexão — exibindo dados em cache até a rede retornar.'}
        </span>
      </div>
      {onOpenOfflineMode && (
        <button
          type="button"
          onClick={onOpenOfflineMode}
          className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Estudar Offline
        </button>
      )}
    </div>
  );
}
