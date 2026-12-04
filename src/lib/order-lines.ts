import 'server-only'
import { inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from './db'
import { menuItems, orderItems } from './db/schema'
import { UserError } from './actions/result'

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export const lineSchema = z.object({
  menuItemId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1).max(99),
  note: z.string().trim().max(120).default(''),
})

/** Shared by staff and guest ordering: snapshots name and price so later menu edits never change a bill. */
export async function insertLines(tx: Tx, orderId: number, lines: z.output<typeof lineSchema>[], availableOnly: boolean) {
  const ids = [...new Set(lines.map((l) => l.menuItemId))]
  const found = await tx.select().from(menuItems).where(inArray(menuItems.id, ids))
  const byId = new Map(found.map((m) => [m.id, m]))
  const rows = lines.map((l) => {
    const m = byId.get(l.menuItemId)
    if (!m) throw new UserError('One of the items is no longer on the menu.')
    if (availableOnly && !m.isAvailable) throw new UserError(`${m.name} is not available right now.`)
    return { orderId, menuItemId: m.id, name: m.name, unitPrice: m.price, quantity: l.quantity, note: l.note }
  })
  await tx.insert(orderItems).values(rows)
}
