import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { getOrder, getSettings, listMenu, listTablesWithStatus } from '@/lib/queries'
import { OrderWorkspace } from './order-workspace'

export async function generateMetadata({ params }: PageProps<'/orders/[id]'>) {
  const { id } = await params
  return { title: `Order BK-${String(Number(id) + 1000).padStart(4, '0')}` }
}

export default async function OrderPage({ params, searchParams }: PageProps<'/orders/[id]'> & { searchParams: Promise<Record<string, string>> }) {
  await connection()
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const order = await getOrder(id)
  if (!order) notFound()
  const sp = await searchParams
  const defaultSettleOpen = sp.settle === '1' && order.status === 'open'
  const defaultSettleMethod = sp.method as import('@/lib/db/schema').PaymentMethod | undefined

  const [menu, settings, tables] = await Promise.all([
    order.status === 'open' ? listMenu({ availableOnly: false }) : Promise.resolve([]),
    getSettings(),
    order.status === 'open' ? listTablesWithStatus() : Promise.resolve([]),
  ])
  return (
    <>
      {order.status === 'open' && <AutoRefresh ms={6000} />}
      <OrderWorkspace
        order={{ ...order, createdAt: order.createdAt.toISOString(), settledAt: order.settledAt?.toISOString() ?? null,
          items: order.items.map((i) => ({ id: i.id, name: i.name, variantName: i.variantName, unitPrice: i.unitPrice, originalUnitPrice: i.originalUnitPrice, discountPercent: i.discountPercent, quantity: i.quantity, note: i.note, status: i.status, createdAt: i.createdAt.toISOString() })) }}
        menu={menu.filter((c) => c.items.length).map((c) => ({ id: c.id, name: c.name, items: c.items.map((i) => ({ id: i.id, name: i.name, price: i.price, isVeg: i.isVeg, isAvailable: i.isAvailable, variants: (i.variants ?? []).map((v) => ({ id: v.id, name: v.name, isVeg: v.isVeg, price: v.price, discountPercent: v.discountPercent, isAvailable: v.isAvailable })) })) }))}
        rates={{ vat: Number(settings.vatRate), service: Number(settings.serviceChargeRate) }}
        freeTables={tables.filter((t) => t.isActive && !t.openOrder).map((t) => ({ id: t.id, name: t.name }))}
        defaultSettleOpen={defaultSettleOpen}
        defaultSettleMethod={defaultSettleMethod}
      />
    </>
  )
}
