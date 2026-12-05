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
    <>
      {/* Force A4 size with 10mm margins so 6×2 cards always fit without tweaking browser settings */}
      <style>{`@page { size: A4 portrait; margin: 10mm; }`}</style>
      <main className="mx-auto max-w-[210mm] bg-white px-5 py-5 text-foreground print:mx-0 print:max-w-none print:p-0">
        <div className="no-print mb-5 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{cards.length} table cards · 6 rows × 2 columns per A4 page. Cut along dashed lines.</p>
          <PrintButton />
        </div>
        <div className="grid grid-cols-2 gap-[6mm] print:gap-[3mm]">
          {cards.map((t) => (
            <section key={t.id} className="break-inside-avoid flex h-[86mm] flex-col items-center justify-center rounded border-2 border-dashed border-border p-[4mm] text-center print:h-[43mm] print:p-[2mm]">
              <p className="font-display font-semibold text-sm print:text-[7pt]">{settings.restaurantName}</p>
              <p className="text-xs text-muted-foreground print:text-[5pt]">Scan to see the menu and order</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.qr} alt={`QR code for ${t.name}`} className="my-[2mm] size-[48mm] print:my-[1mm] print:size-[24mm]" />
              <p className="font-display font-semibold text-xl print:text-[9pt]">{t.name}</p>
              <p className="mt-1 break-all text-[8px] text-muted-foreground print:text-[4pt]">{t.url}</p>
            </section>
          ))}
        </div>
      </main>
    </>
  )
}
