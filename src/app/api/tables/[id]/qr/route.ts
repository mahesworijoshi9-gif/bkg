import { eq } from 'drizzle-orm'
import { getSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { diningTables } from '@/lib/db/schema'
import { qrPng, qrSvg, tableUrl } from '@/lib/qr'

/** Download a table's QR code as a print-quality PNG (default) or SVG. */
export async function GET(request: Request, ctx: RouteContext<'/api/tables/[id]/qr'>) {
  if (!(await getSession())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await ctx.params
  const [t] = await db.select().from(diningTables).where(eq(diningTables.id, Number(id)))
  if (!t) return Response.json({ error: 'Not found' }, { status: 404 })
  const url = await tableUrl(t.qrToken)
  const slug = t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const format = new URL(request.url).searchParams.get('format')
  if (format === 'svg') {
    return new Response(await qrSvg(url), {
      headers: { 'content-type': 'image/svg+xml', 'content-disposition': `attachment; filename="${slug}-qr.svg"` },
    })
  }
  const png = await qrPng(url, 1024)
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png', 'content-disposition': `attachment; filename="${slug}-qr.png"` },
  })
}
