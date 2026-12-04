import { asc, eq } from 'drizzle-orm'
import { connection } from 'next/server'
import { requireSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { diningTables } from '@/lib/db/schema'
import { getSettings } from '@/lib/queries'
import { qrDataUrl, tableUrl } from '@/lib/qr'
import { PrintButton } from '../print-button'

export const metadata = { title: 'Table QR codes' }

export default async function PrintTables() {
  await connection()
  await requireSession()
  const settings = await getSettings()
  const tables = await db.select().from(diningTables).where(eq(diningTables.isActive, true)).orderBy(asc(diningTables.name))
  const cards = await Promise.all(tables.map(async (t) => {
    const url = await tableUrl(t.qrToken)
    return { ...t, url, qr: await qrDataUrl(url, 600) }
  }))
  return (
    <main className="mx-auto max-w-5xl bg-white p-6 text-foreground">
      <div className="no-print mb-6 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{cards.length} table cards · print on A4 and cut along the dashed lines.</p>
        <PrintButton />
      </div>
      <div className="grid grid-cols-2 gap-6 print:gap-4">
        {cards.map((t) => (
          <section key={t.id} className="break-inside-avoid rounded-panel border-2 border-dashed border-border p-6 text-center">
            <p className="font-display text-lg font-semibold">{settings.restaurantName}</p>
            <p className="mt-1 text-sm text-muted-foreground">Scan to see the menu and order</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.qr} alt={`QR code for ${t.name}`} className="mx-auto my-3 size-56" />
            <p className="font-display text-3xl font-semibold">{t.name}</p>
            <p className="mt-2 break-all text-[10px] text-muted-foreground">{t.url}</p>
          </section>
        ))}
      </div>
    </main>
  )
}
