'use server'

import { asc, eq, isNull } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { assertSession, getSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { guestRequests } from '@/lib/db/schema'
import { run } from './result'

export async function listGuestRequests() {
  // Lightweight poll — verify session without throwing so callers get an empty list on expiry
  const session = await getSession()
  if (!session) return { ok: true as const, data: [] }
  const data = await db.select().from(guestRequests)
    .where(isNull(guestRequests.resolvedAt))
    .orderBy(asc(guestRequests.createdAt))
  return { ok: true as const, data }
}

export async function resolveRequest(id: number) {
  return run(async () => {
    await assertSession()
    await db.update(guestRequests).set({ resolvedAt: new Date() }).where(eq(guestRequests.id, id))
    revalidatePath('/', 'layout')
  })
}
