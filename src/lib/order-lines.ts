import 'server-only'
import { inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from './db'
import { menuItemVariants, menuItems, orderItems } from './db/schema'
import { UserError } from './actions/result'

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export const lineSchema = z.object({
  menuItemId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive().optional(),
  quantity: z.coerce.number().int().min(1).max(99),
  note: z.string().trim().max(120).default(''),
})

type LineInput = { menuItemId: number; variantId?: number; quantity: number; note: string }

/** Shared by staff and guest ordering: snapshots name and price so later menu edits never change a bill. */
export async function insertLines(tx: Tx, orderId: number, lines: LineInput[], availableOnly: boolean) {
  const ids = [...new Set(lines.map((l) => l.menuItemId))]
  const found = await tx.select().from(menuItems).where(inArray(menuItems.id, ids))
  const byId = new Map(found.map((m) => [m.id, m]))

  const variantIds = [...new Set(lines.flatMap((l) => l.variantId ? [l.variantId] : []))]
  const variantsFound = variantIds.length
    ? await tx.select().from(menuItemVariants).where(inArray(menuItemVariants.id, variantIds))
    : []
  const variantById = new Map(variantsFound.map((v) => [v.id, v]))

  const rows = lines.map((l) => {
    const m = byId.get(l.menuItemId)
    if (!m) throw new UserError('One of the items is no longer on the menu.')
    if (availableOnly && !m.isAvailable) throw new UserError(`${m.name} is not available right now.`)

    if (l.variantId != null) {
      const v = variantById.get(l.variantId)
      if (!v) throw new UserError('One of the variants is no longer available.')
      if (availableOnly && !v.isAvailable) throw new UserError(`The ${v.name} option of ${m.name} is not available right now.`)
      const unitPrice = v.discountPercent > 0 ? Math.round(v.price * (1 - v.discountPercent / 100)) : v.price
      return { orderId, menuItemId: m.id, name: m.name, variantId: v.id, variantName: v.name, unitPrice, originalUnitPrice: v.price, discountPercent: v.discountPercent, quantity: l.quantity, note: l.note }
    } else {
      const unitPrice = m.discountPercent > 0 ? Math.round(m.price * (1 - m.discountPercent / 100)) : m.price
      return { orderId, menuItemId: m.id, name: m.name, variantName: '', unitPrice, originalUnitPrice: m.price, discountPercent: m.discountPercent, quantity: l.quantity, note: l.note }
    }
  })

  await tx.insert(orderItems).values(rows)
}
