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
      <style>{`@page { size: A4 portrait; margin: 10mm; }`}</style>
      {/*
        Page background: visible only on screen. Dark-mode-aware so the preview
        looks like paper sitting on a desk. All card colors are hardcoded (never
        CSS variables) so they are immune to light/dark mode toggle.
      */}
      <main className="mx-auto max-w-[210mm] bg-gray-200 px-5 py-5 dark:bg-zinc-700 print:mx-0 print:max-w-none print:bg-white print:p-0">
        <div className="no-print mb-5 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {cards.length} table cards · 6 rows × 2 columns per A4 page · cut along the dashed lines.
          </p>
          <PrintButton />
        </div>

        <div className="grid grid-cols-2 gap-[6mm] print:gap-[3mm]">
          {cards.map((t) => (
            /* Outer dashed border = cut guide. Inner content = the actual card design. */
            <section
              key={t.id}
              className="break-inside-avoid flex h-[86mm] flex-col overflow-hidden rounded-lg border-2 border-dashed border-[#c4a898] bg-white print:h-[43mm] print:rounded print:border-[0.4mm] print:border-[#c4a898]"
            >
              {/* ── Branded header ─────────────────────────────────── */}
              <div className="flex shrink-0 flex-col items-center justify-center bg-[#3b2414] px-3 py-3 text-white print:py-[1.5mm] print:px-[2mm]">
                <p className="font-display text-sm font-bold leading-tight tracking-wide print:text-[6.5pt]">
                  {settings.restaurantName}
                </p>
                <p className="mt-0.5 text-[10px] font-medium opacity-75 print:mt-0 print:text-[4pt]">
                  Scan to see the menu and order
                </p>
              </div>

              {/* ── QR + table name ────────────────────────────────── */}
              <div className="flex flex-1 flex-col items-center justify-center bg-white px-2 pb-2 pt-1 print:pb-[1mm] print:pt-[0.5mm]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={t.qr}
                  alt={`QR code for ${t.name}`}
                  className="size-[44mm] print:size-[23mm]"
                />
                <p className="mt-1 font-display text-[22px] font-bold leading-none text-[#1a0f07] print:mt-[0.5mm] print:text-[10pt]">
                  {t.name}
                </p>
                <p className="mt-1 max-w-full break-all px-1 text-center text-[7.5px] leading-tight text-[#b08070] print:mt-[0.5mm] print:text-[3pt]">
                  {t.url}
                </p>
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  )
}
