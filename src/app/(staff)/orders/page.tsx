import Link from 'next/link'
import { connection } from 'next/server'
import { Eye, Plus, Printer, Search } from 'lucide-react'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { getSettings, listOrders } from '@/lib/queries'
import { formatNPR, orderCode } from '@/lib/money'
import { elapsedLabel, formatDateTime, PAYMENT_LABEL } from '@/lib/format'
import { cn } from '@/lib/utils'
import { SettleButton } from './settle-button'

export const metadata = { title: 'Orders' }

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'settled', label: 'Settled' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
] as const
type TabKey = (typeof TABS)[number]['key']

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; today?: string }> }) {
  await connection()
  const sp = await searchParams
  const status: TabKey = TABS.some((t) => t.key === sp.status) ? (sp.status as TabKey) : 'open'
  const today = sp.today === '1'
  const [rows, cfg] = await Promise.all([listOrders({ status, q: sp.q, today }), getSettings()])
  const rates = { vat: Number(cfg.vatRate), service: Number(cfg.serviceChargeRate) }
  const now = Date.now()
  const total = rows.filter((r) => r.status === 'settled').reduce((s, r) => s + r.total, 0)
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ status, q: sp.q, today: today ? '1' : undefined, ...o })) if (v) p.set(k, v)
    return `/orders?${p}`
  }

  return (
    <>
      {status === 'open' && <AutoRefresh ms={8000} />}
      <PageHeader title="Orders" description="Every ticket from first item to final bill."
        actions={<Button asChild className="h-11 rounded-full"><Link href="/orders/new"><Plus /> New order</Link></Button>} />

      <section className="mt-7 overflow-hidden rounded-panel border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <nav className="flex flex-wrap gap-1" aria-label="Order status">
            {TABS.map((t) => (
              <Link key={t.key} href={qs({ status: t.key })} aria-current={status === t.key ? 'page' : undefined}
                className={cn('min-h-10 rounded-md px-3 py-2 text-sm font-medium', status === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary')}>{t.label}</Link>
            ))}
            <Link href={qs({ today: today ? undefined : '1' })} className={cn('ml-2 min-h-10 rounded-md border px-3 py-2 text-sm font-medium', today ? 'border-primary text-primary' : 'border-border text-muted-foreground')}>Today only</Link>
          </nav>
          <form className="flex min-h-11 w-full items-center gap-2 rounded-md border border-input bg-background px-3 sm:w-72" action="/orders">
            <input type="hidden" name="status" value={status} />
            {today && <input type="hidden" name="today" value="1" />}
            <Search size={16} className="text-muted-foreground" aria-hidden="true" />
            <label className="sr-only" htmlFor="q">Search orders</label>
            <input id="q" name="q" defaultValue={sp.q} placeholder="Order no., table, guest, dish" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Items</th><th className="px-5 py-3">Time</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Amount</th><th className="px-3 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-secondary/40">
                  <th scope="row" className="whitespace-nowrap px-5 py-3 font-semibold">
                    <Link href={`/orders/${o.id}`} className="hover:text-primary">{orderCode(o.id)}</Link>
                    <span className="block font-normal text-muted-foreground">{o.type === 'takeaway' ? 'Takeaway' : o.tableName}{o.customerName && ` · ${o.customerName}`}</span>
                  </th>
                  <td className="max-w-sm px-5 py-3 text-muted-foreground"><Link href={`/orders/${o.id}`} className="line-clamp-2">{o.summary || '—'}</Link></td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{o.status === 'open' ? elapsedLabel(o.createdAt, now) : formatDateTime(o.settledAt ?? o.createdAt)}</td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {o.status === 'open' ? <>
                        {o.pendingCount > 0 && <StatusPill tone="preparing">{o.pendingCount} cooking</StatusPill>}
                        {o.readyCount > 0 && <StatusPill tone="ready">{o.readyCount} ready</StatusPill>}
                        {o.pendingCount === 0 && o.readyCount === 0 && <StatusPill tone="open">{o.itemCount ? 'Served' : 'No items'}</StatusPill>}
                        {o.pendingCount === 0 && o.readyCount === 0 && o.itemCount > 0 && (
                          <SettleButton orderId={o.id} subtotal={o.runningSubtotal} rates={rates} />
                        )}
                      </> : <StatusPill tone={o.status}>{o.status === 'settled' ? `Paid · ${o.paymentMethod ? PAYMENT_LABEL[o.paymentMethod] : ''}` : 'Cancelled'}</StatusPill>}
                      {o.source === 'qr' && <StatusPill tone="qr">QR</StatusPill>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-semibold">{formatNPR(o.status === 'settled' ? o.total : o.runningSubtotal)}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/orders/${o.id}`} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="View order"><Eye size={15} /></Link>
                      {o.status === 'settled' && <Link href={`/print/receipt/${o.id}`} target="_blank" className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Print receipt"><Printer size={15} /></Link>}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center"><p className="font-semibold">No orders here</p><p className="mt-1 text-sm text-muted-foreground">Try another tab or search term.</p></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <span>Showing {rows.length} orders{rows.length === 200 && ' (latest 200)'}</span>
          {total > 0 && <span>Settled total: <strong className="text-foreground">{formatNPR(total)}</strong></span>}
        </div>
      </section>
    </>
  )
}
