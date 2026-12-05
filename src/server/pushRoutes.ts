import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { pushSubscriptions, users } from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  getBrazilClock,
  getPublicVapidKey,
  isValidPushEndpoint,
  sendPushToUsers,
} from './pushService.ts';

export const pushRouter = Router();

const REMINDER_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const subscribeSchema = z.object({
  endpoint: z.string().trim().min(10).max(2048),
  keys: z.object({
    p256dh: z.string().trim().min(10).max(512),
    auth: z.string().trim().min(6).max(256),
  }),
  platform: z.enum(['android', 'ios', 'desktop', 'web']).optional(),
  preferences: z
    .object({
      notifyDailyStreak: z.boolean().optional(),
      notifyDailyTip: z.boolean().optional(),
      dailyReminderTime: z.string().regex(REMINDER_TIME_REGEX).optional(),
      notifyChallenges: z.boolean().optional(),
      notifyTournaments: z.boolean().optional(),
    })
    .optional(),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().trim().min(10).max(2048).optional(),
  all: z.boolean().optional(),
});

const preferencesSchema = z.object({
  notifyDailyStreak: z.boolean().optional(),
  notifyDailyTip: z.boolean().optional(),
  dailyReminderTime: z
    .string()
    .regex(REMINDER_TIME_REGEX, 'Horário inválido. Use o formato HH:MM.')
    .optional(),
  notifyChallenges: z.boolean().optional(),
  notifyTournaments: z.boolean().optional(),
  enabled: z.boolean().optional(),
});

// Get VAPID public key + current user's subscription summary, schedule, and preferences
pushRouter.get('/push/config', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { dateKey } = getBrazilClock();
    const [{ publicKey }, rows] = await Promise.all([
      getPublicVapidKey(),
      db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, user.id))
        .orderBy(desc(pushSubscriptions.updatedAt)),
    ]);

    const activeRows = rows.filter((r) => r.enabled);
    const latest = activeRows[0] || rows[0] || null;

    res.json({
      publicKey,
      deviceCount: activeRows.length,
      hasActiveSubscription: activeRows.length > 0,
      dailyTipReadToday: user.lastDailyTipReadDate === dateKey,
      preferences: {
        notifyDailyStreak: latest?.notifyDailyStreak ?? true,
        notifyDailyTip: latest?.notifyDailyTip ?? true,
        dailyReminderTime: latest?.dailyReminderTime ?? '09:00',
        notifyChallenges: latest?.notifyChallenges ?? true,
        notifyTournaments: latest?.notifyTournaments ?? true,
      },
    });
  } catch (error) {
    console.error('Error loading push config:', error);
    res.status(500).json({ error: 'Não foi possível carregar a configuração de notificações.' });
  }
});

// Save or update push subscription for the authenticated player's device
pushRouter.post('/push/subscribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = subscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Dados de assinatura push inválidos.' });
    }

    const { endpoint, keys, platform, preferences } = parsed.data;
    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Endpoint de notificação inválido ou não permitido.' });
    }

    const user = req.dbUser!;
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 280) || null;
    const detectedPlatform =
      platform ||
      (/iphone|ipad|ipod/i.test(userAgent || '')
        ? 'ios'
        : /android/i.test(userAgent || '')
          ? 'android'
          : 'desktop');

    // Preserve user's existing preferences across devices if not explicitly sent
    const existingUserSubs = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, user.id))
      .orderBy(desc(pushSubscriptions.updatedAt))
      .limit(1);

    const notifyDailyStreak =
      preferences?.notifyDailyStreak ?? existingUserSubs[0]?.notifyDailyStreak ?? true;
    const notifyDailyTip =
      preferences?.notifyDailyTip ?? existingUserSubs[0]?.notifyDailyTip ?? true;
    const dailyReminderTime =
      preferences?.dailyReminderTime ?? existingUserSubs[0]?.dailyReminderTime ?? '09:00';
    const notifyChallenges =
      preferences?.notifyChallenges ?? existingUserSubs[0]?.notifyChallenges ?? true;
    const notifyTournaments =
      preferences?.notifyTournaments ?? existingUserSubs[0]?.notifyTournaments ?? true;

    await db
      .insert(pushSubscriptions)
      .values({
        userId: user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
        platform: detectedPlatform,
        enabled: true,
        notifyDailyStreak,
        notifyDailyTip,
        dailyReminderTime,
        notifyChallenges,
        notifyTournaments,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          userId: user.id,
          p256dh: keys.p256dh,
          auth: keys.auth,
          userAgent,
          platform: detectedPlatform,
          enabled: true,
          notifyDailyStreak,
          notifyDailyTip,
          dailyReminderTime,
          notifyChallenges,
          notifyTournaments,
          updatedAt: new Date(),
        },
      });

    const userActiveRows = await db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(and(eq(pushSubscriptions.userId, user.id), eq(pushSubscriptions.enabled, true)));

    res.json({
      ok: true,
      deviceCount: userActiveRows.length,
      preferences: {
        notifyDailyStreak,
        notifyDailyTip,
        dailyReminderTime,
        notifyChallenges,
        notifyTournaments,
      },
    });
  } catch (error) {
    console.error('Error subscribing to push:', error);
    res.status(500).json({ error: 'Erro ao registrar dispositivo para notificações push.' });
  }
});

// Unsubscribe current device or all devices for the authenticated player
pushRouter.post('/push/unsubscribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = unsubscribeSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Parâmetros inválidos.' });
    }

    const user = req.dbUser!;
    if (parsed.data.all) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id));
    } else if (parsed.data.endpoint) {
      await db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, user.id),
            eq(pushSubscriptions.endpoint, parsed.data.endpoint)
          )
        );
    } else {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id));
    }

    const remaining = await db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(and(eq(pushSubscriptions.userId, user.id), eq(pushSubscriptions.enabled, true)));

    res.json({ ok: true, deviceCount: remaining.length });
  } catch (error) {
    console.error('Error unsubscribing from push:', error);
    res.status(500).json({ error: 'Erro ao desativar notificações push.' });
  }
});

// Update notification category preferences & daily reminder schedule for the authenticated player
pushRouter.patch('/push/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = preferencesSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Preferências de notificação inválidas.',
      });
    }

    const user = req.dbUser!;
    const updateSet: Partial<typeof pushSubscriptions.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.notifyDailyStreak !== undefined) {
      updateSet.notifyDailyStreak = parsed.data.notifyDailyStreak;
    }
    if (parsed.data.notifyDailyTip !== undefined) {
      updateSet.notifyDailyTip = parsed.data.notifyDailyTip;
    }
    if (parsed.data.dailyReminderTime !== undefined) {
      updateSet.dailyReminderTime = parsed.data.dailyReminderTime;
    }
    if (parsed.data.notifyChallenges !== undefined) {
      updateSet.notifyChallenges = parsed.data.notifyChallenges;
    }
    if (parsed.data.notifyTournaments !== undefined) {
      updateSet.notifyTournaments = parsed.data.notifyTournaments;
    }
    if (parsed.data.enabled !== undefined) {
      updateSet.enabled = parsed.data.enabled;
    }

    const updated = await db
      .update(pushSubscriptions)
      .set(updateSet)
      .where(eq(pushSubscriptions.userId, user.id))
      .returning();

    const latest = updated[0];
    res.json({
      ok: true,
      preferences: {
        notifyDailyStreak: latest?.notifyDailyStreak ?? parsed.data.notifyDailyStreak ?? true,
        notifyDailyTip: latest?.notifyDailyTip ?? parsed.data.notifyDailyTip ?? true,
        dailyReminderTime: latest?.dailyReminderTime ?? parsed.data.dailyReminderTime ?? '09:00',
        notifyChallenges: latest?.notifyChallenges ?? parsed.data.notifyChallenges ?? true,
        notifyTournaments: latest?.notifyTournaments ?? parsed.data.notifyTournaments ?? true,
      },
    });
  } catch (error) {
    console.error('Error updating push preferences:', error);
    res.status(500).json({ error: 'Erro ao atualizar preferências de notificações.' });
  }
});

// Mark today's "Dica do Dia" as completed so the daily push scheduler skips reminding this user today
pushRouter.post('/push/daily-tip/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { dateKey } = getBrazilClock();

    await db
      .update(users)
      .set({
        lastDailyTipReadDate: dateKey,
        lastActiveAt: new Date(),
      })
      .where(eq(users.id, user.id));

    res.json({ ok: true, dateKey });
  } catch (error) {
    console.error('Error marking daily tip complete:', error);
    res.status(500).json({ error: 'Não foi possível registrar a leitura da Dica do Dia.' });
  }
});

// Send a real Web Push test notification to the authenticated player's active devices
pushRouter.post('/push/test', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const result = await sendPushToUsers(
      [user.id],
      {
        title: 'Knowledge Quest — Notificação Ativa!',
        body: `Olá, ${user.displayName}! Seu lembrete diário da Dica do Dia e alertas de Enfermagem estão funcionando.`,
        url: '/',
        tag: 'kq-test',
      },
      'general'
    );

    if (result.attempted === 0) {
      return res.status(400).json({
        error: 'Nenhum dispositivo inscrito encontrado. Ative as notificações primeiro.',
      });
    }

    res.json({ ok: true, ...result });
  } catch (error) {
    console.error('Error sending test push:', error);
    res.status(500).json({ error: 'Falha ao enviar notificação de teste.' });
  }
});
