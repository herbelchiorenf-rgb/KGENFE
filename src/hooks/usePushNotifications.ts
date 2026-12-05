import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.ts';

export interface PushPreferences {
  notifyDailyStreak: boolean;
  notifyDailyTip: boolean;
  dailyReminderTime: string;
  notifyChallenges: boolean;
  notifyTournaments: boolean;
}

interface PushConfigResponse {
  publicKey: string;
  deviceCount: number;
  hasActiveSubscription: boolean;
  dailyTipReadToday?: boolean;
  preferences: PushPreferences;
}

const REMINDER_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectPlatform(): 'android' | 'ios' | 'desktop' | 'web' {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function getReadyServiceWorker(timeoutMs = 5000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}

export function usePushNotifications() {
  const platform = detectPlatform();
  const isIos = platform === 'ios';
  const isStandalone = isStandaloneMode();
  const needsIosInstall = isIos && !isStandalone;

  const isSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [isSubscribedDevice, setIsSubscribedDevice] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [preferences, setPreferences] = useState<PushPreferences>({
    notifyDailyStreak: true,
    notifyDailyTip: true,
    dailyReminderTime: '09:00',
    notifyChallenges: true,
    notifyTournaments: true,
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const syncStatus = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await apiRequest<PushConfigResponse>('/api/push/config');
      setPublicKey(cfg.publicKey);
      setDeviceCount(cfg.deviceCount);
      setPreferences({
        notifyDailyStreak: cfg.preferences.notifyDailyStreak ?? true,
        notifyDailyTip: cfg.preferences.notifyDailyTip ?? true,
        dailyReminderTime: cfg.preferences.dailyReminderTime || '09:00',
        notifyChallenges: cfg.preferences.notifyChallenges ?? true,
        notifyTournaments: cfg.preferences.notifyTournaments ?? true,
      });

      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission);
      }

      if (isSupported) {
        const reg = await getReadyServiceWorker(2500);
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        setIsSubscribedDevice(Boolean(sub && Notification.permission === 'granted'));
      }
    } catch (err) {
      console.error('Failed to sync push notification status:', err);
    } finally {
      setLoading(false);
    }
  }, [isSupported]);

  useEffect(() => {
    syncStatus();
  }, [syncStatus]);

  const enablePush = useCallback(async () => {
    setFeedback(null);

    if (needsIosInstall) {
      setFeedback({
        type: 'err',
        text: 'No iPhone/iPad, instale primeiro o app na Tela de Início (Compartilhar → Adicionar à Tela de Início) e abra pelo ícone instalado para ativar notificações.',
      });
      return;
    }

    if (!isSupported) {
      setFeedback({
        type: 'err',
        text: 'Este navegador não oferece suporte a notificações push. Tente pelo Chrome no Android ou pelo app instalado no iOS.',
      });
      return;
    }

    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        setFeedback({
          type: 'err',
          text:
            perm === 'denied'
              ? 'Permissão bloqueada no navegador. Libere as notificações nas configurações do site e tente novamente.'
              : 'Permissão não concedida. Aceite o pedido do navegador para receber alertas.',
        });
        return;
      }

      let vapidKey = publicKey;
      if (!vapidKey) {
        const cfg = await apiRequest<PushConfigResponse>('/api/push/config');
        vapidKey = cfg.publicKey;
        setPublicKey(cfg.publicKey);
      }

      const reg = await getReadyServiceWorker(6000);
      if (!reg) {
        throw new Error(
          'O serviço em segundo plano ainda está inicializando. Recarregue a página e tente novamente.'
        );
      }

      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Não foi possível obter as chaves de assinatura do aparelho.');
      }

      const res = await apiRequest<{
        ok: boolean;
        deviceCount: number;
        preferences: PushPreferences;
      }>('/api/push/subscribe', {
        method: 'POST',
        body: {
          endpoint: json.endpoint,
          keys: {
            p256dh: json.keys.p256dh,
            auth: json.keys.auth,
          },
          platform,
          preferences,
        },
      });

      setIsSubscribedDevice(true);
      setDeviceCount(res.deviceCount);
      setPreferences(res.preferences);
      setFeedback({
        type: 'ok',
        text: `Notificações ativadas! Sua Dica do Dia está agendada para ${res.preferences.dailyReminderTime} (BRT).`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Não foi possível ativar as notificações push neste dispositivo.',
      });
    } finally {
      setBusy(false);
    }
  }, [isSupported, needsIosInstall, platform, preferences, publicKey]);

  const disablePush = useCallback(async () => {
    setFeedback(null);
    setBusy(true);
    try {
      let endpoint: string | undefined;
      if (isSupported) {
        const reg = await getReadyServiceWorker(3000);
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe();
        }
      }

      const res = await apiRequest<{ ok: boolean; deviceCount: number }>('/api/push/unsubscribe', {
        method: 'POST',
        body: endpoint ? { endpoint } : { all: true },
      });

      setIsSubscribedDevice(false);
      setDeviceCount(res.deviceCount);
      setFeedback({
        type: 'ok',
        text: 'Notificações push desativadas neste aparelho.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Erro ao desativar notificações push.',
      });
    } finally {
      setBusy(false);
    }
  }, [isSupported]);

  const updatePreference = useCallback(
    async (
      key: 'notifyDailyStreak' | 'notifyDailyTip' | 'notifyChallenges' | 'notifyTournaments',
      value: boolean
    ) => {
      const next = { ...preferences, [key]: value };
      setPreferences(next);
      setFeedback(null);
      try {
        await apiRequest('/api/push/preferences', {
          method: 'PATCH',
          body: { [key]: value },
        });
      } catch (err: any) {
        setPreferences(preferences);
        setFeedback({
          type: 'err',
          text: err?.message || 'Erro ao salvar preferência de notificação.',
        });
      }
    },
    [preferences]
  );

  const updateReminderTime = useCallback(
    async (timeValue: string) => {
      const normalized = timeValue.trim();
      if (!REMINDER_TIME_REGEX.test(normalized)) return;
      const prev = preferences;
      setPreferences((cur) => ({ ...cur, dailyReminderTime: normalized }));

      // If not subscribed on any device yet, keep selected time locally until user enables push
      if (!isSubscribedDevice && deviceCount === 0) return;

      setSavingTime(true);
      setFeedback(null);
      try {
        await apiRequest('/api/push/preferences', {
          method: 'PATCH',
          body: { dailyReminderTime: normalized, notifyDailyTip: true },
        });
        setPreferences((cur) => ({
          ...cur,
          dailyReminderTime: normalized,
          notifyDailyTip: true,
        }));
        setFeedback({
          type: 'ok',
          text: `Lembrete diário da Dica do Dia agendado para ${normalized} (horário de Brasília).`,
        });
      } catch (err: any) {
        setPreferences(prev);
        setFeedback({
          type: 'err',
          text: err?.message || 'Não foi possível salvar o horário do lembrete diário.',
        });
      } finally {
        setSavingTime(false);
      }
    },
    [deviceCount, isSubscribedDevice, preferences]
  );

  const sendTestPush = useCallback(async () => {
    setFeedback(null);
    setTesting(true);
    try {
      const res = await apiRequest<{ delivered: number; attempted: number; failed: number }>(
        '/api/push/test',
        { method: 'POST' }
      );
      if (res.delivered > 0) {
        setFeedback({
          type: 'ok',
          text: `Notificação de teste enviada para ${res.delivered} aparelho(s). Confira a barra de notificações!`,
        });
      } else {
        setFeedback({
          type: 'err',
          text: 'O envio não pôde ser concluído para este navegador. Reative as notificações neste aparelho e tente novamente.',
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Falha ao enviar notificação de teste.',
      });
    } finally {
      setTesting(false);
    }
  }, []);

  return {
    platform,
    isIos,
    isStandalone,
    needsIosInstall,
    isSupported,
    loading,
    busy,
    testing,
    savingTime,
    permission,
    isSubscribedDevice,
    deviceCount,
    preferences,
    feedback,
    enablePush,
    disablePush,
    updatePreference,
    updateReminderTime,
    sendTestPush,
  };
}
