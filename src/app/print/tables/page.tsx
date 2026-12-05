import { asc, eq } from 'drizzle-orm'
import { connection } from 'next/server'
import { requireSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { diningTables } from '@/lib/db/schema'
import { getSettings } from '@/lib/queries'
import { qrDataUrl, tableUrl } from '@/lib/qr'
import { PrintButton } from '../print-button'

export const metadata = { title: 'Table QR codes' }

const CARDS_PER_PAGE = 6

export default async function PrintTables() {
  await connection()
  await requireSession()
  const settings = await getSettings()
  const tables = await db.select().from(diningTables).where(eq(diningTables.isActive, true)).orderBy(asc(diningTables.name))
  const cards = await Promise.all(tables.map(async (t) => {
    const url = await tableUrl(t.qrToken)
    return { ...t, url, qr: await qrDataUrl(url, 600) }
  }))

  const pages: (typeof cards)[] = []
  for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) {
    pages.push(cards.slice(i, i + CARDS_PER_PAGE))
  }

  const renderCard = (t: typeof cards[0]) => (
    <section
      key={t.id}
      className="break-inside-avoid flex w-[72mm] h-[72mm] flex-col overflow-hidden rounded border-2 border-dashed border-[#c4a898] bg-white print:border-[0.4mm] print:border-[#c4a898]"
    >
      <div className="flex shrink-0 flex-col items-center justify-center bg-[#3b2414] px-[2mm] py-[1.5mm] text-white">
        <p className="font-display text-[6.5pt] font-bold leading-tight tracking-wide">
          {settings.restaurantName}
        </p>
        <p className="text-[4pt] font-medium opacity-75">
          Scan to see the menu and order
        </p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center bg-white pb-[1mm] pt-[0.5mm]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={t.qr} alt={`QR code for ${t.name}`} className="size-[39mm]" />
        <p className="mt-[0.5mm] font-display text-[10pt] font-bold leading-none text-[#1a0f07]">
          {t.name}
        </p>
      </div>
    </section>
  )

  return (
    <>
      <style>{`
        @page { size: A4 portrait; margin: 10mm; }
        @media print {
          html { filter: none !important; color-scheme: light !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>

      {/* ── SCREEN PREVIEW ──────────────────────────────────────────── */}
      <div className="min-h-screen bg-gray-200 dark:bg-zinc-700 print:hidden">
        <div className="flex items-center justify-between border-b border-gray-300 bg-gray-100 px-6 py-3 dark:border-zinc-600 dark:bg-zinc-800">
          <p className="text-sm text-muted-foreground">
            {cards.length} table cards · {pages.length} page{pages.length !== 1 ? 's' : ''} · cut along the dashed lines.
          </p>
          <PrintButton />
        </div>
        <div className="flex justify-center py-8">
          <div className="w-[210mm] rounded-sm bg-white shadow-xl p-[10mm]">
            <div className="mx-auto w-fit grid grid-cols-2 gap-x-[8mm] gap-y-[10mm]">
              {cards.map(renderCard)}
            </div>
          </div>
        </div>
      </div>

      {/* ── PRINT OUTPUT ────────────────────────────────────────────── */}
      {/* Each page group is exactly one A4 content area tall, flex-centered. */}
      {pages.map((pageCards, i) => (
        <div
          key={i}
          className={`hidden print:flex print:h-[277mm] print:items-center print:justify-center${i < pages.length - 1 ? ' print:break-after-page' : ''}`}
        >
          <div className="grid grid-cols-2 gap-x-[8mm] gap-y-[10mm]">
            {pageCards.map(renderCard)}
          </div>
        </div>
      ))}
    </>
  )
}
