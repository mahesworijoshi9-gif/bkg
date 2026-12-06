import 'server-only'
import { unstable_cache } from 'next/cache'
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from 'drizzle-orm'
import { db } from './db'
import { diningTables, menuCategories, menuItemVariants, menuItems, orderItems, orders, settings, type ItemStatus } from './db/schema'
import { TIME_ZONE } from './format'

// Cached indefinitely — invalidated by revalidateTag('settings') in saveSettings action.
// This eliminates the DB round trip that the staff layout fires on every single request.
export const getSettings = unstable_cache(
  async function _getSettings() {
    const [row] = await db.select().from(settings).where(eq(settings.id, 1))
    if (row) return row
    const [created] = await db.insert(settings).values({ id: 1 }).onConflictDoNothing().returning()
    return created ?? (await db.select().from(settings).where(eq(settings.id, 1)))[0]
  },
  ['settings'],
  { tags: ['settings'] },
)

const runningSubtotal = sql<number>`coalesce((
  select sum(oi.quantity * oi.unit_price) from ${orderItems} oi
  where oi.order_id = ${orders.id} and oi.status <> 'cancelled'), 0)::int`

const itemCount = sql<number>`coalesce((
  select sum(oi.quantity) from ${orderItems} oi
  where oi.order_id = ${orders.id} and oi.status <> 'cancelled'), 0)::int`

const pendingKitchen = sql<number>`coalesce((
  select count(*) from ${orderItems} oi
  where oi.order_id = ${orders.id} and oi.status in ('new','preparing')), 0)::int`

const readyCount = sql<number>`coalesce((
  select count(*) from ${orderItems} oi
  where oi.order_id = ${orders.id} and oi.status = 'ready'), 0)::int`

const orderSummary = sql<string>`coalesce((
  select string_agg(oi.quantity || '× ' || oi.name, ', ' order by oi.id)
  from ${orderItems} oi
  where oi.order_id = ${orders.id} and oi.status <> 'cancelled'), '')`

export async function listTablesWithStatus() {
  const tables = await db.select().from(diningTables).orderBy(asc(diningTables.name))
  const open = await db
    .select({ id: orders.id, tableId: orders.tableId, createdAt: orders.createdAt, guestCount: orders.guestCount,
      subtotal: runningSubtotal, items: itemCount, pending: pendingKitchen, ready: readyCount })
    .from(orders)
    .where(and(eq(orders.status, 'open'), eq(orders.type, 'dine_in')))
  const byTable = new Map(open.filter((o) => o.tableId).map((o) => [o.tableId!, o]))
  return tables.map((t) => ({ ...t, openOrder: byTable.get(t.id) ?? null }))
}

export async function getTableByToken(token: string) {
  const [table] = await db.select().from(diningTables).where(and(eq(diningTables.qrToken, token), eq(diningTables.isActive, true)))
  return table ?? null
}

export async function getTable(id: number) {
  const [table] = await db.select().from(diningTables).where(eq(diningTables.id, id))
  return table ?? null
}

export async function listMenu({ availableOnly = false } = {}) {
  const cats = await db.select().from(menuCategories).orderBy(asc(menuCategories.sortOrder), asc(menuCategories.name))
  const items = await db.select().from(menuItems)
    .where(availableOnly ? eq(menuItems.isAvailable, true) : undefined)
    .orderBy(asc(menuItems.sortOrder), asc(menuItems.name))
  const variants = await db.select().from(menuItemVariants)
    .where(availableOnly ? eq(menuItemVariants.isAvailable, true) : undefined)
    .orderBy(asc(menuItemVariants.sortOrder))
  const varsByItem = new Map<number, (typeof variants)[number][]>()
  for (const v of variants) {
    if (!varsByItem.has(v.menuItemId)) varsByItem.set(v.menuItemId, [])
    varsByItem.get(v.menuItemId)!.push(v)
  }
  return cats.map((c) => ({
    ...c,
    items: items.filter((i) => i.categoryId === c.id).map((i) => ({ ...i, variants: varsByItem.get(i.id) ?? [] })),
  }))
}

export type OrderListFilter = { status?: 'open' | 'settled' | 'cancelled' | 'all'; q?: string; today?: boolean }

export async function listOrders({ status = 'open', q, today }: OrderListFilter = {}) {
  const where: SQL[] = []
  if (status !== 'all') where.push(eq(orders.status, status))
  if (today) where.push(sql`(${orders.createdAt} at time zone ${TIME_ZONE})::date = (now() at time zone ${TIME_ZONE})::date`)
  if (q?.trim()) {
    const term = `%${q.trim()}%`
    const idMatch = Number(q.replace(/\D/g, ''))
    where.push(or(
      ilike(orders.customerName, term), ilike(orders.tableName, term), ilike(orders.notes, term),
      sql`exists (select 1 from ${orderItems} oi where oi.order_id = ${orders.id} and oi.name ilike ${term})`,
      ...(idMatch ? [eq(orders.id, idMatch - 1000), eq(orders.id, idMatch)] : []),
    )!)
  }
  const rows = await db.select({ order: orders, subtotal: runningSubtotal, items: itemCount, pending: pendingKitchen, ready: readyCount, summary: orderSummary })
    .from(orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(200)
  return rows.map((r) => ({
    ...r.order,
    runningSubtotal: r.subtotal, itemCount: r.items, pendingCount: r.pending, readyCount: r.ready,
    summary: r.summary,
  }))
}

export async function getOrder(id: number) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id))
  if (!order) return null
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.createdAt), asc(orderItems.id))
  const subtotal = items.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + i.quantity * i.unitPrice, 0)
  return { ...order, items, runningSubtotal: subtotal }
}

export async function findOpenOrderForTable(tableId: number) {
  const [o] = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.tableId, tableId), eq(orders.status, 'open'))).limit(1)
  return o?.id ?? null
}

export type KitchenTicket = {
  key: string
  orderId: number
  status: Extract<ItemStatus, 'new' | 'preparing' | 'ready'>
  label: string
  type: 'dine_in' | 'takeaway'
  source: 'staff' | 'qr'
  orderNotes: string
  since: Date
  items: { id: number; name: string; variantName: string; quantity: number; note: string }[]
}

export async function kitchenTickets(): Promise<KitchenTicket[]> {
  const rows = await db.select({ item: orderItems, order: orders })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orders.status, 'open'), inArray(orderItems.status, ['new', 'preparing', 'ready'])))
    .orderBy(asc(orderItems.createdAt), asc(orderItems.id))
  const map = new Map<string, KitchenTicket>()
  for (const { item, order } of rows) {
    const status = item.status as KitchenTicket['status']
    const key = `${order.id}-${status}`
    let t = map.get(key)
    if (!t) {
      t = {
        key, orderId: order.id, status, type: order.type, source: order.source, orderNotes: order.notes,
        label: order.type === 'takeaway' ? `Takeaway${order.customerName ? ' · ' + order.customerName : ''}` : (order.tableName ?? 'Table'),
        since: item.createdAt, items: [],
      }
      map.set(key, t)
    }
    if (item.createdAt < t.since) t.since = item.createdAt
    t.items.push({ id: item.id, name: item.name, variantName: item.variantName, quantity: item.quantity, note: item.note })
  }
  return [...map.values()].sort((a, b) => a.since.getTime() - b.since.getTime())
}

export async function dashboardStats() {
  const today = sql`(now() at time zone ${TIME_ZONE})::date`

  const [
    [sales],
    [open],
    kitchen,
    byMethod,
    topItems,
    [tables],
    [occupied],
  ] = await Promise.all([
    db.select({
      revenue: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
      settled: sql<number>`count(*)::int`,
    }).from(orders).where(and(eq(orders.status, 'settled'), sql`(${orders.settledAt} at time zone ${TIME_ZONE})::date = ${today}`)),

    db.select({ count: sql<number>`count(*)::int` }).from(orders).where(eq(orders.status, 'open')),

    db.select({ status: orderItems.status, count: sql<number>`count(*)::int` })
      .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orders.status, 'open'), inArray(orderItems.status, ['new', 'preparing', 'ready'])))
      .groupBy(orderItems.status),

    db.select({ method: orders.paymentMethod, total: sql<number>`sum(${orders.total})::int`, count: sql<number>`count(*)::int` })
      .from(orders).where(and(eq(orders.status, 'settled'), sql`(${orders.settledAt} at time zone ${TIME_ZONE})::date = ${today}`))
      .groupBy(orders.paymentMethod),

    db.select({ name: orderItems.name, qty: sql<number>`sum(${orderItems.quantity})::int` })
      .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(ne(orderItems.status, 'cancelled'), ne(orders.status, 'cancelled'), sql`(${orders.createdAt} at time zone ${TIME_ZONE})::date = ${today}`))
      .groupBy(orderItems.name).orderBy(desc(sql`sum(${orderItems.quantity})`)).limit(5),

    db.select({ total: sql<number>`count(*)::int` }).from(diningTables).where(eq(diningTables.isActive, true)),

    db.select({ count: sql<number>`count(distinct ${orders.tableId})::int` }).from(orders)
      .where(and(eq(orders.status, 'open'), eq(orders.type, 'dine_in'))),
  ])

  const k = Object.fromEntries(kitchen.map((r) => [r.status, r.count])) as Partial<Record<ItemStatus, number>>
  return {
    revenue: sales.revenue, settledCount: sales.settled, openOrders: open.count,
    kitchen: { new: k.new ?? 0, preparing: k.preparing ?? 0, ready: k.ready ?? 0 },
    byMethod, topItems, tablesTotal: tables.total, tablesOccupied: occupied.count,
  }
}

// Dashboard stats + open orders bundled together so a single cache entry covers both.
// 5 s TTL keeps numbers live; tag lets any order mutation bust it immediately.
export const getDashboardData = unstable_cache(
  async function _getDashboardData() {
    const [stats, openOrders] = await Promise.all([dashboardStats(), listOrders({ status: 'open' })])
    return { stats, openOrders }
  },
  ['dashboard-data'],
  { revalidate: 5, tags: ['dashboard'] },
)
