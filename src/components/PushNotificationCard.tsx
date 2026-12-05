import {
  Bell,
  BellOff,
  BellRing,
  Clock,
  Flame,
  Lightbulb,
  Send,
  Share,
  Swords,
  Trophy,
} from 'lucide-react';
import { usePushNotifications } from '../hooks/usePushNotifications.ts';

type BooleanPrefKey =
  | 'notifyDailyTip'
  | 'notifyDailyStreak'
  | 'notifyChallenges'
  | 'notifyTournaments';

const PREFERENCE_ITEMS: Array<{
  key: BooleanPrefKey;
  label: string;
  description: string;
  icon: typeof Flame;
}> = [
  {
    key: 'notifyDailyTip',
    label: 'Dica Clínica do Dia',
    description: 'Lembrete diário no horário escolhido para conferir o conceito e a pegadinha do dia.',
    icon: Lightbulb,
  },
  {
    key: 'notifyDailyStreak',
    label: 'Lembrete de Ofensiva Diária',
    description: 'Aviso amigável nos dias em que você ainda não respondeu questões.',
    icon: Flame,
  },
  {
    key: 'notifyChallenges',
    label: 'Duelos 1×1 e Batalhas de Equipe',
    description: 'Saiba na hora quando um amigo ou equipe rival jogar ou aceitar um desafio.',
    icon: Swords,
  },
  {
    key: 'notifyTournaments',
    label: 'Novos Torneios de Enfermagem',
    description: 'Receba alerta assim que um torneio oficial com prêmios for aberto.',
    icon: Trophy,
  },
];

const QUICK_REMINDER_TIMES = ['07:00', '09:00', '12:00', '18:00', '20:00'];

export function PushNotificationCard() {
  const push = usePushNotifications();
  const hasDevices = push.isSubscribedDevice || push.deviceCount > 0;

  return (
    <section
      id="push-notifications-card"
      className="kq-surface rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
              push.isSubscribedDevice
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                : 'bg-[#071820] border-white/10 text-slate-300'
            }`}
          >
            {push.isSubscribedDevice ? (
              <BellRing className="w-5 h-5" />
            ) : (
              <Bell className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Notificações Push no Celular
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              {push.loading
                ? 'Verificando status das notificações neste aparelho...'
                : push.isSubscribedDevice
                  ? `Ativas neste aparelho · ${push.deviceCount} dispositivo(s) conectado(s) à sua conta.`
                  : push.deviceCount > 0
                    ? `Ativas em outro aparelho (${push.deviceCount}) · clique para ativar também neste.`
                    : 'Agende o lembrete diário da Dica do Dia e receba alertas de ofensiva, duelos e torneios mesmo com o app fechado.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {push.isSubscribedDevice ? (
            <>
              <button
                type="button"
                disabled={push.testing || push.busy}
                onClick={push.sendTestPush}
                className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{push.testing ? 'Enviando...' : 'Testar Notificação'}</span>
              </button>
              <button
                type="button"
                disabled={push.busy || push.testing}
                onClick={push.disablePush}
                className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/6 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>Desativar</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={push.busy || push.loading || push.needsIosInstall || !push.isSupported}
              onClick={push.enablePush}
              className="kq-cta-primary px-4 py-2.5 min-h-[44px] rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              <BellRing className="w-4 h-4" />
              <span>{push.busy ? 'Ativando...' : 'Ativar Notificações'}</span>
            </button>
          )}
        </div>
      </div>

      {/* iOS 16.4+ Home Screen requirement callout */}
      {push.needsIosInstall && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-100 flex items-start gap-2.5 leading-relaxed">
          <Share className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <p>
            <strong>Para receber notificações no iPhone/iPad (iOS 16.4+):</strong> toque no botão{' '}
            <strong>Compartilhar</strong> do Safari, escolha{' '}
            <strong>Adicionar à Tela de Início</strong> e abra o aplicativo pelo ícone instalado.
            Depois volte aqui para ativar em 1 toque.
          </p>
        </div>
      )}

      {/* Blocked permission guidance */}
      {!push.needsIosInstall && push.permission === 'denied' && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200 leading-relaxed">
          As notificações estão bloqueadas nas permissões do seu navegador. Toque no ícone de
          cadeado/configurações ao lado do endereço do site, mude <strong>Notificações</strong> para{' '}
          <strong>Permitir</strong> e clique em Ativar novamente.
        </div>
      )}

      {/* Feedback banner */}
      {push.feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs border leading-relaxed ${
            push.feedback.type === 'ok'
              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/12 border-rose-500/30 text-rose-200'
          }`}
        >
          {push.feedback.text}
        </div>
      )}

      {/* Daily "Dica do Dia" Schedule Selector */}
      <div className="p-4 rounded-xl bg-[#06141b] border border-teal-400/20 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-teal-300 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">
                Horário do Lembrete Diário · Dica do Dia
              </p>
              <p className="text-[11px] text-slate-400">
                Horário de Brasília (BRT) · pulamos automaticamente se você já tiver lido a dica do dia.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="time"
              aria-label="Horário personalizado do lembrete da Dica do Dia"
              value={push.preferences.dailyReminderTime}
              disabled={push.savingTime}
              onChange={(e) => push.updateReminderTime(e.target.value)}
              className="h-10 px-3 rounded-xl bg-[#091c25] border border-white/15 text-xs font-mono-num text-white focus:outline-none focus:border-emerald-400 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {QUICK_REMINDER_TIMES.map((timeOpt) => {
            const active = push.preferences.dailyReminderTime === timeOpt;
            return (
              <button
                key={timeOpt}
                type="button"
                disabled={push.savingTime}
                onClick={() => push.updateReminderTime(timeOpt)}
                className={`px-3 py-1.5 min-h-[38px] rounded-lg font-mono-num text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#091c25] border-white/10 text-slate-300 hover:border-teal-400/40 hover:text-white'
                }`}
              >
                {timeOpt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Per-category notification toggles */}
      {hasDevices && (
        <div className="pt-2 border-t border-white/8 grid grid-cols-1 md:grid-cols-2 gap-3">
          {PREFERENCE_ITEMS.map(({ key, label, description, icon: Icon }) => {
            const enabled = push.preferences[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => push.updatePreference(key, !enabled)}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                  enabled
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : 'bg-[#06141b] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      enabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">{label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{description}</p>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold shrink-0 ${
                    enabled ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {enabled ? 'Ativo' : 'Off'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
