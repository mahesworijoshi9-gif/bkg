import Link from 'next/link'
import { connection } from 'next/server'
import { ArrowRight, ClipboardList, CookingPot, Plus, Soup, Table2, Wallet } from 'lucide-react'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { dashboardStats, listOrders } from '@/lib/queries'
import { formatNPR, orderCode } from '@/lib/money'
import { elapsedLabel, PAYMENT_LABEL } from '@/lib/format'

export const metadata = { title: 'Overview' }

export default async function DashboardPage() {
  await connection()
  const [stats, open] = await Promise.all([dashboardStats(), listOrders({ status: 'open' })])
  const now = Date.now()
  const cards = [
    { label: "Today's sales", value: formatNPR(stats.revenue), detail: `${stats.settledCount} bills settled`, icon: Wallet, href: '/orders?status=settled&today=1' },
    { label: 'Open orders', value: stats.openOrders, detail: 'Being served now', icon: ClipboardList, href: '/orders' },
    { label: 'In the kitchen', value: stats.kitchen.new + stats.kitchen.preparing, detail: `${stats.kitchen.new} new · ${stats.kitchen.preparing} cooking`, icon: CookingPot, href: '/kitchen' },
    { label: 'Ready to serve', value: stats.kitchen.ready, detail: 'Waiting to go out', icon: Soup, href: '/kitchen' },
    { label: 'Tables occupied', value: `${stats.tablesOccupied}/${stats.tablesTotal}`, detail: 'Dine-in right now', icon: Table2, href: '/tables' },
  ]

  return (
    <>
      <AutoRefresh ms={10000} />
      <PageHeader title="Overview" description="Today’s service at a glance. Figures refresh automatically."
        actions={<Button asChild className="h-11 rounded-full"><Link href="/orders/new"><Plus /> New order</Link></Button>} />

      <section aria-label="Summary" className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-panel border border-border/70 bg-card p-4 transition-colors hover:border-primary/40 sm:p-5">
            <div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">{c.label}</p><c.icon className="text-primary" size={18} aria-hidden="true" /></div>
            <p className="mt-3 font-display text-3xl font-semibold">{c.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.detail}</p>
          </Link>
        ))}
      </section>

      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="overflow-hidden rounded-panel border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="font-display text-xl font-semibold">Open orders</h2>
            <Link href="/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">All orders <ArrowRight size={15} /></Link>
          </div>
          {open.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted-foreground">No open orders. Start one with “New order”.</p>
          ) : (
            <ul className="divide-y divide-border">
              {open.slice(0, 10).map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-secondary/40">
                    <span className="w-20 font-semibold">{orderCode(o.id)}</span>
                    <span className="w-32 text-sm">{o.type === 'takeaway' ? 'Takeaway' : o.tableName}{o.customerName && <span className="block text-xs text-muted-foreground">{o.customerName}</span>}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{o.summary || 'No items yet'}</span>
                    <span className="flex gap-1.5">
                      {o.pendingCount > 0 && <StatusPill tone="preparing">{o.pendingCount} cooking</StatusPill>}
                      {o.readyCount > 0 && <StatusPill tone="ready">{o.readyCount} ready</StatusPill>}
                    </span>
                    <span className="w-16 text-right text-xs text-muted-foreground">{elapsedLabel(o.createdAt, now)}</span>
                    <span className="w-24 text-right font-semibold">{formatNPR(o.runningSubtotal)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className="rounded-panel border border-border bg-card p-5">
            <h2 className="font-display text-lg font-semibold">Payments today</h2>
            {stats.byMethod.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No bills settled yet today.</p> : (
              <dl className="mt-3 space-y-2 text-sm">
                {stats.byMethod.map((m) => (
                  <div key={m.method ?? 'x'} className="flex justify-between"><dt className="text-muted-foreground">{m.method ? PAYMENT_LABEL[m.method] : '—'} · {m.count}</dt><dd className="font-semibold">{formatNPR(m.total)}</dd></div>
                ))}
              </dl>
            )}
          </section>
          <section className="rounded-panel border border-border bg-card p-5">
            <h2 className="font-display text-lg font-semibold">Most ordered today</h2>
            {stats.topItems.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nothing ordered yet today.</p> : (
              <ol className="mt-3 space-y-2 text-sm">
                {stats.topItems.map((t, i) => <li key={t.name} className="flex justify-between"><span><span className="mr-2 text-muted-foreground">{i + 1}.</span>{t.name}</span><span className="font-semibold">{t.qty}</span></li>)}
              </ol>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
