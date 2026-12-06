import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { and, asc, eq, ne } from 'drizzle-orm'
import { Soup } from 'lucide-react'
import { AutoRefresh } from '@/components/auto-refresh'
import { db } from '@/lib/db'
import { orderItems, orders } from '@/lib/db/schema'
import { getSettings, getTableByToken, listMenu } from '@/lib/queries'
import { qrDataUrl } from '@/lib/qr'
import { GuestOverview } from './guest-overview'

export async function generateMetadata() {
  const s = await getSettings()
  return { title: { absolute: `Menu · ${s.restaurantName}` } }
}

export default async function GuestTablePage({ params }: PageProps<'/t/[token]'>) {
  await connection()
  const { token } = await params
  const table = await getTableByToken(token)
  if (!table) notFound()

  const [settings, menu] = await Promise.all([getSettings(), listMenu({ availableOnly: false })])
  const [open] = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.tableId, table.id), eq(orders.status, 'open'))).limit(1)

  const current = open
    ? await db.select({ id: orderItems.id, name: orderItems.name, quantity: orderItems.quantity, status: orderItems.status, unitPrice: orderItems.unitPrice })
        .from(orderItems)
        .where(and(eq(orderItems.orderId, open.id), ne(orderItems.status, 'cancelled')))
        .orderBy(asc(orderItems.id))
    : []

  // Generate WiFi QR if credentials are configured
  let wifiQr: string | null = null
  if (settings.wifiSsid && settings.wifiPassword) {
    const wifiString = `WIFI:T:WPA;S:${settings.wifiSsid};P:${settings.wifiPassword};;`
    wifiQr = await qrDataUrl(wifiString, 400)
  }

  return (
    <main className="min-h-dvh bg-secondary/60 pb-8">
      {current.length > 0 && <AutoRefresh ms={10000} />}
      <header className="bg-primary px-5 pb-6 pt-7 text-primary-foreground">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-primary-foreground text-primary"><Soup size={22} /></span>
          <div>
            <h1 className="font-display text-2xl font-semibold">{settings.restaurantName}</h1>
            <p className="text-sm opacity-90">You&apos;re at <strong>{table.name}</strong></p>
          </div>
        </div>
      </header>

      <GuestOverview
        token={token}
        tableName={table.name}
        canOrder={settings.qrOrderingEnabled}
        menu={menu.filter((c) => c.items.length).map((c) => ({
          id: c.id, name: c.name,
          items: c.items.map((i) => ({
            id: i.id, name: i.name, description: i.description, price: i.price,
            isVeg: i.isVeg, isAvailable: i.isAvailable, discountPercent: i.discountPercent,
            variants: (i.variants ?? []).map((v) => ({
              id: v.id, name: v.name, isVeg: v.isVeg, price: v.price,
              discountPercent: v.discountPercent, isAvailable: v.isAvailable,
            })),
          })),
        }))}
        current={current}
        wifiSsid={settings.wifiSsid ?? ''}
        wifiPassword={settings.wifiPassword ?? ''}
        wifiQr={wifiQr}
        reviewUrl={settings.reviewUrl ?? ''}
        facebookUrl={settings.facebookUrl ?? ''}
        instagramUrl={settings.instagramUrl ?? ''}
        tiktokUrl={settings.tiktokUrl ?? ''}
      />
    </main>
  )
}
