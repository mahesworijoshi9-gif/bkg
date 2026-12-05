'use server'

import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@/lib/db'
import { diningTables, guestRequests, orders, type PaymentMethod } from '@/lib/db/schema'
import { run, UserError } from './result'

async function getActiveTable(token: string) {
  const [table] = await db.select().from(diningTables)
    .where(and(eq(diningTables.qrToken, token), eq(diningTables.isActive, true)))
  if (!table) throw new UserError('Invalid or inactive QR code.')
  return table
}

export async function callWaiter(token: string) {
  return run(async () => {
    const table = await getActiveTable(token)
    // Avoid duplicate open waiter calls for the same table
    const [existing] = await db.select({ id: guestRequests.id }).from(guestRequests)
      .where(and(eq(guestRequests.tableId, table.id), eq(guestRequests.type, 'waiter_call'), isNull(guestRequests.resolvedAt)))
      .limit(1)
    if (existing) return
    await db.insert(guestRequests).values({ type: 'waiter_call', tableId: table.id, tableName: table.name })
  })
}

export async function requestBill(token: string, paymentMethod: PaymentMethod) {
  return run(async () => {
    const table = await getActiveTable(token)
    const [existing] = await db.select({ id: guestRequests.id }).from(guestRequests)
      .where(and(eq(guestRequests.tableId, table.id), eq(guestRequests.type, 'bill_request'), isNull(guestRequests.resolvedAt)))
      .limit(1)
    if (existing) return
    const [order] = await db.select({ id: orders.id }).from(orders)
      .where(and(eq(orders.tableId, table.id), eq(orders.status, 'open'))).limit(1)
    await db.insert(guestRequests).values({
      type: 'bill_request', tableId: table.id, tableName: table.name,
      orderId: order?.id ?? null, paymentMethod,
    })
  })
}
