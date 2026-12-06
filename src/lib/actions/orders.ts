'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { assertSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { diningTables, orderItems, orders, settings, type ItemStatus } from '@/lib/db/schema'
import { computeBill, toPaisa } from '@/lib/money'
import { insertLines, lineSchema, type Tx } from '@/lib/order-lines'
import { run, UserError } from './result'

const done = () => { revalidateTag('dashboard', { expire: 0 }); revalidatePath('/', 'layout') }

const newOrderSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('dine_in'),
    tableId: z.coerce.number().int().positive('Choose a table'),
    customerName: z.string().trim().max(60).default(''),
    guestCount: z.coerce.number().int().min(1).max(50).default(1),
    notes: z.string().trim().max(240).default(''),
  }),
  z.object({
    type: z.literal('takeaway'),
    customerName: z.string().trim().max(60).default(''),
    guestCount: z.coerce.number().int().min(1).max(50).default(1),
    notes: z.string().trim().max(240).default(''),
  }),
])

/** Opens an order. A table can only hold one open order; asking again returns the existing one. */
export async function createOrder(input: z.input<typeof newOrderSchema>) {
  return run(async () => {
    await assertSession()
    const data = newOrderSchema.parse(input)
    const id = await db.transaction(async (tx) => {
      if (data.type === 'dine_in') {
        const [table] = await tx.select().from(diningTables).where(eq(diningTables.id, data.tableId)).for('update')
        if (!table || !table.isActive) throw new UserError('That table is not available.')
        const [existing] = await tx.select({ id: orders.id }).from(orders)
          .where(and(eq(orders.tableId, table.id), eq(orders.status, 'open'))).limit(1)
        if (existing) return existing.id
        const [o] = await tx.insert(orders).values({ ...data, tableName: table.name, source: 'staff' }).returning({ id: orders.id })
        return o.id
      }
      const [o] = await tx.insert(orders).values({ ...data, tableId: null, tableName: null, source: 'staff' }).returning({ id: orders.id })
      return o.id
    })
    done()
    return { id }
  })
}

const linesSchema = z.array(lineSchema).min(1, 'Add at least one item').max(60)

async function lockOpenOrder(tx: Tx, orderId: number) {
  const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update')
  if (!o) throw new UserError('Order not found.')
  if (o.status !== 'open') throw new UserError(`This order is already ${o.status}.`)
  return o
}

export async function addOrderItems(orderId: number, lines: z.input<typeof linesSchema>) {
  return run(async () => {
    await assertSession()
    const parsed = linesSchema.parse(lines)
    await db.transaction(async (tx) => {
      await lockOpenOrder(tx, orderId)
      await insertLines(tx, orderId, parsed, false)
    })
    done()
  })
}

async function itemWithOpenOrder(tx: Tx, itemId: number) {
  const [row] = await tx.select({ item: orderItems, orderStatus: orders.status })
    .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(eq(orderItems.id, itemId))
  if (!row) throw new UserError('Item not found.')
  if (row.orderStatus !== 'open') throw new UserError('This order is closed.')
  return row.item
}

export async function updateItemQuantity(itemId: number, quantity: number) {
  return run(async () => {
    await assertSession()
    const q = z.number().int().min(1).max(99).parse(quantity)
    await db.transaction(async (tx) => {
      const item = await itemWithOpenOrder(tx, itemId)
      if (item.status !== 'new') throw new UserError('The kitchen has started this item. Add a new line instead.')
      await tx.update(orderItems).set({ quantity: q, updatedAt: new Date() }).where(eq(orderItems.id, itemId))
    })
    done()
  })
}

export async function cancelOrderItem(itemId: number) {
  return run(async () => {
    await assertSession()
    await db.transaction(async (tx) => {
      const item = await itemWithOpenOrder(tx, itemId)
      if (item.status === 'cancelled') return
      await tx.update(orderItems).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(orderItems.id, itemId))
    })
    done()
  })
}

const statusSchema = z.enum(['new', 'preparing', 'ready', 'served'])

/** Kitchen and floor staff move items along: new → preparing → ready → served. */
export async function setItemsStatus(itemIds: number[], status: Exclude<ItemStatus, 'cancelled'>) {
  return run(async () => {
    await assertSession()
    const ids = z.array(z.number().int().positive()).min(1).parse(itemIds)
    const s = statusSchema.parse(status)
    await db.update(orderItems).set({ status: s, updatedAt: new Date() })
      .where(and(
        inArray(orderItems.id, ids),
        ne(orderItems.status, 'cancelled'),
        sql`exists (select 1 from ${orders} o where o.id = ${orderItems.orderId} and o.status = 'open')`,
      ))
    done()
  })
}

const detailsSchema = z.object({
  customerName: z.string().trim().max(60).default(''),
  guestCount: z.coerce.number().int().min(1).max(50),
  notes: z.string().trim().max(240).default(''),
})

export async function updateOrderDetails(orderId: number, input: z.input<typeof detailsSchema>) {
  return run(async () => {
    await assertSession()
    const d = detailsSchema.parse(input)
    await db.transaction(async (tx) => {
      await lockOpenOrder(tx, orderId)
      await tx.update(orders).set(d).where(eq(orders.id, orderId))
    })
    done()
  })
}

/** Move a dine-in order to another free table, or turn a takeaway into dine-in. */
export async function moveOrderToTable(orderId: number, tableId: number) {
  return run(async () => {
    await assertSession()
    await db.transaction(async (tx) => {
      await lockOpenOrder(tx, orderId)
      const [table] = await tx.select().from(diningTables).where(eq(diningTables.id, tableId)).for('update')
      if (!table || !table.isActive) throw new UserError('That table is not available.')
      const [busy] = await tx.select({ id: orders.id }).from(orders)
        .where(and(eq(orders.tableId, tableId), eq(orders.status, 'open'), ne(orders.id, orderId))).limit(1)
      if (busy) throw new UserError(`${table.name} already has an open order.`)
      await tx.update(orders).set({ type: 'dine_in', tableId: table.id, tableName: table.name }).where(eq(orders.id, orderId))
    })
    done()
  })
}

export async function cancelOrder(orderId: number, reason: string) {
  return run(async () => {
    await assertSession()
    const r = z.string().trim().min(2, 'Give a short reason for cancelling').max(200).parse(reason)
    await db.transaction(async (tx) => {
      await lockOpenOrder(tx, orderId)
      await tx.update(orderItems).set({ status: 'cancelled', updatedAt: new Date() })
        .where(and(eq(orderItems.orderId, orderId), ne(orderItems.status, 'served')))
      await tx.update(orders).set({ status: 'cancelled', cancelReason: r, settledAt: new Date() }).where(eq(orders.id, orderId))
    })
    done()
  })
}

const settleSchema = z.object({
  discountType: z.enum(['amount', 'percent']),
  discountValue: z.coerce.number().min(0).default(0),
  discountNote: z.string().trim().max(120).default(''),
  applyServiceCharge: z.boolean(),
  applyVat: z.boolean(),
  paymentMethod: z.enum(['cash', 'card', 'fonepay', 'esewa', 'khalti', 'bank']),
  amountReceived: z.coerce.number().min(0).optional(),
})

/** Final step: price the bill on the server, record payment, close the order and free the table. */
export async function settleOrder(orderId: number, input: z.input<typeof settleSchema>) {
  return run(async () => {
    await assertSession()
    const d = settleSchema.parse(input)
    const result = await db.transaction(async (tx) => {
      await lockOpenOrder(tx, orderId)
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId))
      const live = items.filter((i) => i.status !== 'cancelled')
      if (live.length === 0) throw new UserError('There is nothing to bill. Cancel the order instead.')
      const inKitchen = live.filter((i) => i.status === 'new' || i.status === 'preparing')
      if (inKitchen.length) {
        throw new UserError(`${inKitchen.length} item(s) are still with the kitchen. Mark them ready/served or cancel them first.`)
      }
      const [cfg] = await tx.select().from(settings).where(eq(settings.id, 1))
      const subtotal = live.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
      const bill = computeBill({
        subtotal,
        discountType: d.discountType,
        discountValue: d.discountValue,
        serviceChargeRate: d.applyServiceCharge ? Number(cfg?.serviceChargeRate ?? 0) : 0,
        vatRate: d.applyVat ? Number(cfg?.vatRate ?? 0) : 0,
      })
      let amountReceived = bill.total
      if (d.paymentMethod === 'cash') {
        amountReceived = d.amountReceived === undefined ? bill.total : toPaisa(d.amountReceived)
        if (amountReceived < bill.total) throw new UserError('Cash received is less than the bill total.')
      }
      await tx.update(orderItems).set({ status: 'served', updatedAt: new Date() })
        .where(and(eq(orderItems.orderId, orderId), eq(orderItems.status, 'ready')))
      await tx.update(orders).set({
        ...bill,
        discountNote: d.discountNote,
        paymentMethod: d.paymentMethod,
        amountReceived,
        changeDue: amountReceived - bill.total,
        status: 'settled',
        settledAt: new Date(),
      }).where(eq(orders.id, orderId))
      return { id: orderId, ...bill }
    })
    done()
    return result
  })
}
