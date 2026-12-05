'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { assertSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { diningTables, orders } from '@/lib/db/schema'
import { qrDataUrl, tableUrl } from '@/lib/qr'
import { run, UserError } from './result'

const tableSchema = z.object({
  name: z.string().trim().min(1, 'Give the table a name').max(40),
  seats: z.coerce.number().int().min(1, 'Seats must be at least 1').max(50),
  area: z.string().trim().max(40).default(''),
})

const newToken = () => randomBytes(12).toString('base64url')

async function withQr(id: number, name: string, token: string) {
  const url = await tableUrl(token)
  return { id, name, url, qr: await qrDataUrl(url, 480) }
}

export async function createTable(input: z.input<typeof tableSchema>) {
  return run(async () => {
    await assertSession()
    const data = tableSchema.parse(input)
    const [row] = await db.insert(diningTables).values({ ...data, qrToken: newToken() }).returning()
    revalidatePath('/', 'layout')
    return withQr(row.id, row.name, row.qrToken)
  })
}

export async function updateTable(id: number, input: z.input<typeof tableSchema> & { isActive?: boolean }) {
  return run(async () => {
    await assertSession()
    const data = tableSchema.parse(input)
    await db.update(diningTables).set({ ...data, isActive: input.isActive ?? true }).where(eq(diningTables.id, id))
    // Keep the name on any open order in sync so the kitchen sees the new label.
    await db.update(orders).set({ tableName: data.name }).where(and(eq(orders.tableId, id), eq(orders.status, 'open')))
    revalidatePath('/', 'layout')
  })
}

export async function getTableQr(id: number) {
  return run(async () => {
    await assertSession()
    const [t] = await db.select().from(diningTables).where(eq(diningTables.id, id))
    if (!t) throw new UserError('Table not found')
    return withQr(t.id, t.name, t.qrToken)
  })
}

export async function regenerateTableQr(id: number) {
  return run(async () => {
    await assertSession()
    const [t] = await db.update(diningTables).set({ qrToken: newToken() }).where(eq(diningTables.id, id)).returning()
    if (!t) throw new UserError('Table not found')
    revalidatePath('/', 'layout')
    return withQr(t.id, t.name, t.qrToken)
  })
}

const bulkTableSchema = z.object({
  namePrefix: z.string().trim().min(1, 'Give the table group a name').max(38),
  quantity: z.coerce.number().int().min(1).max(50),
  startingNumber: z.coerce.number().int().min(1).default(1),
  seats: z.coerce.number().int().min(1, 'Seats must be at least 1').max(50),
  area: z.string().trim().max(40).default(''),
})

export async function createTablesBulk(input: z.input<typeof bulkTableSchema>) {
  return run(async () => {
    await assertSession()
    const data = bulkTableSchema.parse(input)
    const values = Array.from({ length: data.quantity }, (_, i) => ({
      name: `${data.namePrefix} ${data.startingNumber + i}`,
      seats: data.seats,
      area: data.area,
      qrToken: newToken(),
    }))
    const rows = await db.insert(diningTables).values(values).returning()
    revalidatePath('/', 'layout')
    return rows.length
  })
}

export async function deleteTable(id: number) {
  return run(async () => {
    await assertSession()
    const [open] = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.tableId, id), eq(orders.status, 'open'))).limit(1)
    if (open) throw new UserError('This table has an open order. Settle or move it first.')
    await db.delete(diningTables).where(eq(diningTables.id, id))
    revalidatePath('/', 'layout')
  })
}
