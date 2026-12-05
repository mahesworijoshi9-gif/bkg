'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ChefHat, CheckCircle2, Clock3, ConciergeBell, ScanSearch, Undo2 } from 'lucide-react'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { setItemsStatus } from '@/lib/actions/orders'
import { elapsedLabel, minutesSince } from '@/lib/format'
import { orderCode } from '@/lib/money'
import { cn } from '@/lib/utils'

type Ticket = {
  key: string; orderId: number; status: 'new' | 'preparing' | 'ready'; label: string; type: 'dine_in' | 'takeaway'
  source: 'staff' | 'qr'; orderNotes: string; since: string; items: { id: number; name: string; variantName: string; quantity: number; note: string }[]
}

const LANES = [
  { status: 'new', title: 'New', next: 'preparing', action: 'Start cooking', icon: ChefHat, back: null },
  { status: 'preparing', title: 'Cooking', next: 'ready', action: 'Mark ready', icon: CheckCircle2, back: 'new' },
  { status: 'ready', title: 'Ready to serve', next: 'served', action: 'Served', icon: ConciergeBell, back: 'preparing' },
] as const

export function KitchenBoard({ tickets }: { tickets: Ticket[] }) {
  const [pending, start] = useTransition()
  const [now, setNow] = useState(() => Date.now())
  const [detail, setDetail] = useState<Ticket | null>(null)
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id) }, [])

  const detailLane = detail ? LANES.find((l) => l.status === detail.status)! : null
  const detailLate = detail ? detail.status !== 'ready' && minutesSince(detail.since, now) >= 20 : false
  const DetailIcon = detailLane?.icon ?? null

  const move = (ids: number[], status: 'new' | 'preparing' | 'ready' | 'served', msg: string) => start(async () => {
    const res = await setItemsStatus(ids, status)
    if (!res.ok) return void toast.error(res.error)
    toast.success(msg)
  })

  return (
    <>
    <div className="mt-7 grid gap-4 lg:grid-cols-3">
      {LANES.map((lane) => {
        const list = tickets.filter((t) => t.status === lane.status)
        const LaneIcon = lane.icon
        return (
          <section key={lane.status} className="rounded-panel bg-secondary/70 p-3" aria-label={lane.title}>
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="font-display text-lg font-semibold">{lane.title}</h2>
              <span className="rounded-full bg-card px-2.5 py-0.5 text-sm font-semibold">{list.length}</span>
            </div>
            <div className="space-y-3">
              {list.map((t) => {
                const late = lane.status !== 'ready' && minutesSince(t.since, now) >= 20
                return (
                  <article key={t.key} className={cn('rounded-panel border bg-card p-4', late ? 'border-destructive/60' : 'border-border')}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-lg font-semibold">{t.label}</p>
                        <Link href={`/orders/${t.orderId}`} className="text-xs text-muted-foreground hover:text-primary">{orderCode(t.orderId)}</Link>
                        {t.source === 'qr' && <StatusPill tone="qr" className="ml-2">QR</StatusPill>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn('inline-flex items-center gap-1 text-xs', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}><Clock3 size={13} /> {elapsedLabel(t.since, now)}</span>
                        <button type="button" aria-label="View order details" onClick={() => setDetail(t)}
                          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground">
                          <ScanSearch size={16} />
                        </button>
                      </div>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {t.items.map((i) => (
                        <li key={i.id} className="flex items-start justify-between gap-2 text-sm">
                          <span><strong className="mr-1.5 text-base">{i.quantity}×</strong>{i.name}{i.variantName && <span className="text-muted-foreground"> ({i.variantName})</span>}{i.note && <span className="block text-xs font-semibold text-primary">↳ {i.note}</span>}</span>
                          {t.items.length > 1 && (
                            <button type="button" disabled={pending} onClick={() => move([i.id], lane.next, `${i.name}: ${lane.action.toLowerCase()}`)}
                              className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-secondary">{lane.action}</button>
                          )}
                        </li>
                      ))}
                    </ul>
                    {t.orderNotes && <p className="mt-2 rounded-md bg-accent/20 px-2 py-1 text-xs">Order note: {t.orderNotes}</p>}
                    <div className="mt-3 flex gap-2">
                      {lane.back && <Button variant="outline" size="icon" disabled={pending} aria-label="Move back" onClick={() => move(t.items.map((i) => i.id), lane.back!, 'Moved back')}><Undo2 /></Button>}
                      <Button className="h-11 flex-1" disabled={pending} onClick={() => move(t.items.map((i) => i.id), lane.next, `${t.label}: ${lane.action.toLowerCase()}`)}>
                        <LaneIcon /> {lane.action}{t.items.length > 1 && ' (all)'}
                      </Button>
                    </div>
                  </article>
                )
              })}
              {list.length === 0 && <p className="rounded-panel border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Nothing here.</p>}
            </div>
          </section>
        )
      })}
    </div>

    <Dialog open={detail !== null} onOpenChange={(o) => !o && setDetail(null)}>
      <DialogContent className="sm:max-w-md">
        {detail && detailLane && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {detail.label}
                {detail.source === 'qr' && <StatusPill tone="qr">QR</StatusPill>}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <Link href={`/orders/${detail.orderId}`} onClick={() => setDetail(null)}
                  className="font-mono text-muted-foreground hover:text-primary">
                  {orderCode(detail.orderId)}
                </Link>
                <span className={cn('inline-flex items-center gap-1 text-xs', detailLate ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                  <Clock3 size={13} /> {elapsedLabel(detail.since, now)}
                </span>
              </div>
              <div className="rounded-md border border-border">
                <ul className="divide-y divide-border">
                  {detail.items.map((i) => (
                    <li key={i.id} className="flex items-start gap-3 px-4 py-3">
                      <span className="font-display text-lg font-bold leading-none text-primary">{i.quantity}×</span>
                      <div className="flex-1 text-sm">
                        <p className="font-semibold">{i.name}</p>
                        {i.variantName && <p className="text-muted-foreground">{i.variantName}</p>}
                        {i.note && <p className="mt-0.5 text-xs font-semibold text-primary">↳ {i.note}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              {detail.orderNotes && (
                <p className="rounded-md bg-accent/20 px-3 py-2 text-sm">
                  <span className="font-semibold">Note: </span>{detail.orderNotes}
                </p>
              )}
              <div className="flex gap-2 pt-1">
                {detailLane.back && (
                  <Button variant="outline" size="icon" disabled={pending} aria-label="Move back"
                    onClick={() => { move(detail.items.map((i) => i.id), detailLane.back!, 'Moved back'); setDetail(null) }}>
                    <Undo2 />
                  </Button>
                )}
                <Button className="flex-1" disabled={pending}
                  onClick={() => { move(detail.items.map((i) => i.id), detailLane.next, `${detail.label}: ${detailLane.action.toLowerCase()}`); setDetail(null) }}>
                  {DetailIcon && <DetailIcon />} {detailLane.action}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
    </>
  )
}
