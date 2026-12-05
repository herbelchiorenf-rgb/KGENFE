import * as webpush from 'web-push';
import { and, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { pushSubscriptions, pushVapidKeys, users } from '../db/schema.ts';
import { getDailyClinicalTip } from '../shared/dailyClinicalTips.ts';

export function getBrazilClock(date = new Date()): { dateKey: string; hhmm: string } {
  // America/Sao_Paulo is UTC-3 year-round
  const brt = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  const iso = brt.toISOString();
  return {
    dateKey: iso.slice(0, 10),
    hhmm: iso.slice(11, 16),
  };
}

function getBrazilDateString(date = new Date()): string {
  return getBrazilClock(date).dateKey;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export type PushCategory = 'daily_streak' | 'daily_tip' | 'challenges' | 'tournaments' | 'general';

interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
  source: 'env' | 'db';
}

let cachedVapid: VapidConfig | null = null;
let vapidInitPromise: Promise<VapidConfig> | null = null;

function normalizeVapidSubject(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (trimmed.startsWith('mailto:') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return 'mailto:suporte@knowledgequest.app';
}

export async function ensureVapidConfigured(): Promise<VapidConfig> {
  if (cachedVapid) return cachedVapid;
  if (vapidInitPromise) return vapidInitPromise;

  vapidInitPromise = (async () => {
    const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const envSubject = normalizeVapidSubject(process.env.VAPID_SUBJECT);

    if (envPublic && envPrivate) {
      webpush.setVapidDetails(envSubject, envPublic, envPrivate);
      cachedVapid = {
        publicKey: envPublic,
        privateKey: envPrivate,
        subject: envSubject,
        source: 'env',
      };
      return cachedVapid;
    }

    const existing = await db.select().from(pushVapidKeys).limit(1);
    if (existing[0]) {
      const subject = normalizeVapidSubject(existing[0].subject);
      webpush.setVapidDetails(subject, existing[0].publicKey, existing[0].privateKey);
      cachedVapid = {
        publicKey: existing[0].publicKey,
        privateKey: existing[0].privateKey,
        subject,
        source: 'db',
      };
      return cachedVapid;
    }

    const generated = webpush.generateVAPIDKeys();
    const [inserted] = await db
      .insert(pushVapidKeys)
      .values({
        publicKey: generated.publicKey,
        privateKey: generated.privateKey,
        subject: envSubject,
      })
      .returning();

    webpush.setVapidDetails(envSubject, inserted.publicKey, inserted.privateKey);
    cachedVapid = {
      publicKey: inserted.publicKey,
      privateKey: inserted.privateKey,
      subject: envSubject,
      source: 'db',
    };
    return cachedVapid;
  })();

  try {
    return await vapidInitPromise;
  } finally {
    vapidInitPromise = null;
  }
}

export async function getPublicVapidKey(): Promise<{ publicKey: string; source: 'env' | 'db' }> {
  const cfg = await ensureVapidConfigured();
  return { publicKey: cfg.publicKey, source: cfg.source };
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  // Block IPv4 private, loopback, link-local, carrier-grade NAT, and cloud metadata ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }

  // Block IPv6 private/link-local literals
  if (host.includes(':')) {
    if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80') || host === '::') {
      return true;
    }
  }

  return false;
}

export function isValidPushEndpoint(rawEndpoint: string): boolean {
  if (!rawEndpoint || rawEndpoint.length > 2048) return false;
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrBlockedHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeNotificationUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '/';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed.slice(0, 200);
}

export interface PushDeliverySummary {
  attempted: number;
  delivered: number;
  removed: number;
  failed: number;
}

async function deliverToRows(
  rows: Array<{ id: number; endpoint: string; p256dh: string; auth: string }>,
  payload: PushPayload
): Promise<PushDeliverySummary> {
  if (rows.length === 0) {
    return { attempted: 0, delivered: 0, removed: 0, failed: 0 };
  }

  await ensureVapidConfigured();

  const serialized = JSON.stringify({
    title: payload.title.trim().slice(0, 120),
    body: payload.body.trim().slice(0, 260),
    url: sanitizeNotificationUrl(payload.url),
    tag: (payload.tag || 'kq-general').slice(0, 64),
  });

  let delivered = 0;
  let removed = 0;
  let failed = 0;
  const expiredIds: number[] = [];
  const deliveredIds: number[] = [];

  await Promise.all(
    rows.map(async (sub) => {
      if (!isValidPushEndpoint(sub.endpoint)) {
        expiredIds.push(sub.id);
        removed += 1;
        return;
      }

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serialized,
          { TTL: 60 * 60 * 12 }
        );
        delivered += 1;
        deliveredIds.push(sub.id);
      } catch (err: any) {
        const statusCode = Number(err?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
          removed += 1;
        } else {
          failed += 1;
          console.error('Web Push delivery error:', statusCode || err?.message || err);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, expiredIds));
  }

  if (deliveredIds.length > 0) {
    await db
      .update(pushSubscriptions)
      .set({ lastNotifiedAt: new Date(), updatedAt: new Date() })
      .where(inArray(pushSubscriptions.id, deliveredIds));
  }

  return {
    attempted: rows.length,
    delivered,
    removed,
    failed,
  };
}

export async function sendPushToUsers(
  userIds: number[],
  payload: PushPayload,
  category: PushCategory = 'general'
): Promise<PushDeliverySummary> {
  const uniqueIds = Array.from(new Set(userIds.filter((id) => Number.isInteger(id) && id > 0)));
  if (uniqueIds.length === 0) {
    return { attempted: 0, delivered: 0, removed: 0, failed: 0 };
  }

  const conditions = [
    inArray(pushSubscriptions.userId, uniqueIds),
    eq(pushSubscriptions.enabled, true),
  ];
  if (category === 'daily_streak') {
    conditions.push(eq(pushSubscriptions.notifyDailyStreak, true));
  } else if (category === 'daily_tip') {
    conditions.push(eq(pushSubscriptions.notifyDailyTip, true));
  } else if (category === 'challenges') {
    conditions.push(eq(pushSubscriptions.notifyChallenges, true));
  } else if (category === 'tournaments') {
    conditions.push(eq(pushSubscriptions.notifyTournaments, true));
  }

  const rows = await db
    .select({
      id: pushSubscriptions.id,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    })
    .from(pushSubscriptions)
    .innerJoin(users, eq(pushSubscriptions.userId, users.id))
    .where(and(...conditions, eq(users.isSuspended, false)));

  return deliverToRows(rows, payload);
}

export async function sendPushBroadcast(
  payload: PushPayload,
  target: 'all' | 'streak_reminder' | 'tournaments' = 'all'
): Promise<PushDeliverySummary> {
  const conditions = [eq(pushSubscriptions.enabled, true), eq(users.isSuspended, false)];

  if (target === 'tournaments') {
    conditions.push(eq(pushSubscriptions.notifyTournaments, true));
  } else if (target === 'streak_reminder') {
    const todayStr = getBrazilDateString();
    conditions.push(eq(pushSubscriptions.notifyDailyStreak, true));
    conditions.push(or(isNull(users.lastStudyDate), ne(users.lastStudyDate, todayStr))!);
  }

  const rows = await db
    .select({
      id: pushSubscriptions.id,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    })
    .from(pushSubscriptions)
    .innerJoin(users, eq(pushSubscriptions.userId, users.id))
    .where(and(...conditions));

  return deliverToRows(rows, payload);
}

export async function getPushStats() {
  const todayStr = getBrazilDateString();
  const [summaryRow, pendingStreakRow, pendingTipRow, vapid] = await Promise.all([
    db
      .select({
        activeSubscriptions: sql<number>`count(*)::int`,
        uniqueUsers: sql<number>`count(distinct ${pushSubscriptions.userId})::int`,
        dailyStreakEnabled: sql<number>`COALESCE(SUM(CASE WHEN ${pushSubscriptions.notifyDailyStreak} THEN 1 ELSE 0 END), 0)::int`,
        dailyTipEnabled: sql<number>`COALESCE(SUM(CASE WHEN ${pushSubscriptions.notifyDailyTip} THEN 1 ELSE 0 END), 0)::int`,
        challengesEnabled: sql<number>`COALESCE(SUM(CASE WHEN ${pushSubscriptions.notifyChallenges} THEN 1 ELSE 0 END), 0)::int`,
        tournamentsEnabled: sql<number>`COALESCE(SUM(CASE WHEN ${pushSubscriptions.notifyTournaments} THEN 1 ELSE 0 END), 0)::int`,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.enabled, true)),
    db
      .select({
        pendingStreakDevices: sql<number>`count(*)::int`,
      })
      .from(pushSubscriptions)
      .innerJoin(users, eq(pushSubscriptions.userId, users.id))
      .where(
        and(
          eq(pushSubscriptions.enabled, true),
          eq(pushSubscriptions.notifyDailyStreak, true),
          eq(users.isSuspended, false),
          or(isNull(users.lastStudyDate), ne(users.lastStudyDate, todayStr))
        )
      ),
    db
      .select({
        pendingDailyTipDevices: sql<number>`count(*)::int`,
      })
      .from(pushSubscriptions)
      .innerJoin(users, eq(pushSubscriptions.userId, users.id))
      .where(
        and(
          eq(pushSubscriptions.enabled, true),
          eq(pushSubscriptions.notifyDailyTip, true),
          eq(users.isSuspended, false),
          or(isNull(users.lastDailyTipReadDate), ne(users.lastDailyTipReadDate, todayStr)),
          or(
            isNull(pushSubscriptions.lastDailyTipSentDate),
            ne(pushSubscriptions.lastDailyTipSentDate, todayStr)
          )
        )
      ),
    getPublicVapidKey(),
  ]);

  return {
    activeSubscriptions: summaryRow[0]?.activeSubscriptions ?? 0,
    uniqueUsers: summaryRow[0]?.uniqueUsers ?? 0,
    dailyStreakEnabled: summaryRow[0]?.dailyStreakEnabled ?? 0,
    dailyTipEnabled: summaryRow[0]?.dailyTipEnabled ?? 0,
    challengesEnabled: summaryRow[0]?.challengesEnabled ?? 0,
    tournamentsEnabled: summaryRow[0]?.tournamentsEnabled ?? 0,
    pendingStreakDevices: pendingStreakRow[0]?.pendingStreakDevices ?? 0,
    pendingDailyTipDevices: pendingTipRow[0]?.pendingDailyTipDevices ?? 0,
    vapidSource: vapid.source,
  };
}

let schedulerRunning = false;
let schedulerInterval: ReturnType<typeof setInterval> | null = null;
let schedulerInitialTimeout: ReturnType<typeof setTimeout> | null = null;

export interface DailyTipSchedulerResult extends PushDeliverySummary {
  dateKey: string;
  currentTimeBrt: string;
  tipTitle: string;
  skippedOverlap?: boolean;
}

/**
 * Checks all active subscriptions scheduled for today's "Dica do Dia" push reminder.
 * Skips users who already marked today's Dica do Dia as read and atomically claims
 * each subscription once per calendar day (America/Sao_Paulo) to avoid duplicate pushes.
 */
export async function processScheduledDailyTipReminders(options?: {
  forceAllPending?: boolean;
}): Promise<DailyTipSchedulerResult> {
  const { dateKey, hhmm } = getBrazilClock();
  const { tip } = getDailyClinicalTip();

  if (schedulerRunning) {
    return {
      dateKey,
      currentTimeBrt: hhmm,
      tipTitle: tip.title,
      attempted: 0,
      delivered: 0,
      removed: 0,
      failed: 0,
      skippedOverlap: true,
    };
  }

  schedulerRunning = true;
  try {
    const conditions = [
      eq(pushSubscriptions.enabled, true),
      eq(pushSubscriptions.notifyDailyTip, true),
      eq(users.isSuspended, false),
      or(isNull(users.lastDailyTipReadDate), ne(users.lastDailyTipReadDate, dateKey))!,
      or(
        isNull(pushSubscriptions.lastDailyTipSentDate),
        ne(pushSubscriptions.lastDailyTipSentDate, dateKey)
      )!,
    ];

    if (!options?.forceAllPending) {
      conditions.push(lte(pushSubscriptions.dailyReminderTime, hhmm));
    }

    const candidates = await db
      .select({
        id: pushSubscriptions.id,
      })
      .from(pushSubscriptions)
      .innerJoin(users, eq(pushSubscriptions.userId, users.id))
      .where(and(...conditions))
      .limit(500);

    if (candidates.length === 0) {
      return {
        dateKey,
        currentTimeBrt: hhmm,
        tipTitle: tip.title,
        attempted: 0,
        delivered: 0,
        removed: 0,
        failed: 0,
      };
    }

    const candidateIds = candidates.map((c) => c.id);

    // Atomic claim: mark lastDailyTipSentDate = todayKey only if not already claimed today
    const claimedRows = await db
      .update(pushSubscriptions)
      .set({
        lastDailyTipSentDate: dateKey,
        updatedAt: new Date(),
      })
      .where(
        and(
          inArray(pushSubscriptions.id, candidateIds),
          or(
            isNull(pushSubscriptions.lastDailyTipSentDate),
            ne(pushSubscriptions.lastDailyTipSentDate, dateKey)
          )
        )
      )
      .returning({
        id: pushSubscriptions.id,
        endpoint: pushSubscriptions.endpoint,
        p256dh: pushSubscriptions.p256dh,
        auth: pushSubscriptions.auth,
      });

    if (claimedRows.length === 0) {
      return {
        dateKey,
        currentTimeBrt: hhmm,
        tipTitle: tip.title,
        attempted: 0,
        delivered: 0,
        removed: 0,
        failed: 0,
      };
    }

    const delivery = await deliverToRows(claimedRows, {
      title: `Dica do Dia · ${tip.discipline}`,
      body: `${tip.title} — abra o app para conferir o conceito clínico e a pegadinha de banca.`,
      url: '/',
      tag: `kq-daily-tip-${dateKey}`,
    });

    return {
      dateKey,
      currentTimeBrt: hhmm,
      tipTitle: tip.title,
      ...delivery,
    };
  } finally {
    schedulerRunning = false;
  }
}

export function startDailyTipPushScheduler() {
  if (schedulerInterval || schedulerInitialTimeout) return;

  const runSafely = () => {
    processScheduledDailyTipReminders().catch((err) => {
      console.error('Daily tip push scheduler tick error:', err);
    });
  };

  // Defer initial check until after server/DB warmup, then check every minute
  schedulerInitialTimeout = setTimeout(() => {
    schedulerInitialTimeout = null;
    runSafely();
    schedulerInterval = setInterval(runSafely, 60_000);
    if (typeof schedulerInterval.unref === 'function') {
      schedulerInterval.unref();
    }
  }, 20_000);

  if (typeof schedulerInitialTimeout.unref === 'function') {
    schedulerInitialTimeout.unref();
  }
}
