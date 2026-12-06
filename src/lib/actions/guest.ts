'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { diningTables, orders, settings } from '@/lib/db/schema'
import { insertLines } from '@/lib/order-lines'
import { run, UserError } from './result'

const guestSchema = z.object({
  token: z.string().min(8).max(64),
  customerName: z.string().trim().max(60).default(''),
  notes: z.string().trim().max(240).default(''),
  lines: z.array(z.object({
    menuItemId: z.coerce.number().int().positive(),
    variantId: z.coerce.number().int().positive().optional(),
    quantity: z.coerce.number().int().min(1).max(20),
    note: z.string().trim().max(120).default(''),
  })).min(1, 'Your basket is empty').max(30),
})

/**
 * Public action used by the page a guest opens from the table QR code.
 * It can only add items to the open order of the table the token belongs to.
 */
export async function placeGuestOrder(input: z.input<typeof guestSchema>) {
  return run(async () => {
    const d = guestSchema.parse(input)
    const [cfg] = await db.select().from(settings).where(eq(settings.id, 1))
    if (cfg && !cfg.qrOrderingEnabled) throw new UserError('Ordering from the table is paused. Please ask our staff.')
    const orderId = await db.transaction(async (tx) => {
      const [table] = await tx.select().from(diningTables)
        .where(and(eq(diningTables.qrToken, d.token), eq(diningTables.isActive, true))).for('update')
      if (!table) throw new UserError('This QR code is no longer valid. Please ask our staff.')
      let [open] = await tx.select({ id: orders.id }).from(orders)
        .where(and(eq(orders.tableId, table.id), eq(orders.status, 'open'))).limit(1)
      if (!open) {
        ;[open] = await tx.insert(orders).values({
          type: 'dine_in', tableId: table.id, tableName: table.name, source: 'qr',
          customerName: d.customerName, notes: d.notes,
        }).returning({ id: orders.id })
      } else if (d.notes) {
        const [cur] = await tx.select({ notes: orders.notes }).from(orders).where(eq(orders.id, open.id))
        await tx.update(orders).set({ notes: [cur.notes, d.notes].filter(Boolean).join(' | ').slice(0, 500) }).where(eq(orders.id, open.id))
      }
      await insertLines(tx, open.id, d.lines, true)
      return open.id
    })
    revalidateTag('dashboard', { expire: 0 })
    revalidatePath('/', 'layout')
    return { orderId }
  })
}
