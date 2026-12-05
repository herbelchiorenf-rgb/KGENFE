import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users, userSkills } from './schema.ts';
import { SKILLS_CATALOG } from '../shared/gameData.ts';

const OWNER_ADMIN_EMAIL = 'herbelchiorenf@gmail.com';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  avatarUrl?: string | null
) {
  try {
    const normalizedEmail = email.toLowerCase();
    const isAdminEmail = normalizedEmail === OWNER_ADMIN_EMAIL;

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      const updates: Partial<typeof users.$inferInsert> = {
        lastActiveAt: new Date(),
      };
      if (isAdminEmail && current.role !== 'admin') {
        updates.role = 'admin';
      }
      const updated = await db
        .update(users)
        .set(updates)
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName || 'Explorador',
        avatarUrl: avatarUrl || null,
        role: isAdminEmail ? 'admin' : 'player',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          lastActiveAt: new Date(),
        },
      })
      .returning();

    const user = inserted[0];

    // Ensure default skill records exist
    for (const skill of SKILLS_CATALOG) {
      await db
        .insert(userSkills)
        .values({
          userId: user.id,
          skillCode: skill.code,
          unlocked: skill.code === 'eliminate',
          equipped: skill.code === 'eliminate',
          charges: skill.code === 'eliminate' ? 3 : 0,
          skillLevel: 1,
        })
        .onConflictDoNothing();
    }

    return user;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Erro ao sincronizar perfil do jogador. Tente novamente.', { cause: error });
  }
}

export async function getUserById(userId: number) {
  try {
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getUserById:', error);
    throw new Error('Erro ao carregar jogador.', { cause: error });
  }
}
