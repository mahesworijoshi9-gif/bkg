'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Ban, CheckCheck, Leaf, Minus, MoveRight, Pencil, Plus, Printer, Receipt, Search, Send, Trash2, X } from 'lucide-react'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  addOrderItems, cancelOrder, cancelOrderItem, moveOrderToTable, setItemsStatus, settleOrder, updateItemQuantity, updateOrderDetails,
} from '@/lib/actions/orders'
import { elapsedLabel, formatDateTime, ITEM_STATUS_LABEL, PAYMENT_LABEL } from '@/lib/format'
import { PaymentQr } from '../payment-qr'
import { computeBill, formatNPR, orderCode, toRupees } from '@/lib/money'
import type { ItemStatus, Order, PaymentMethod } from '@/lib/db/schema'
import { cn } from '@/lib/utils'

type Line = { id: number; name: string; variantName: string; unitPrice: number; originalUnitPrice: number; discountPercent: number; quantity: number; note: string; status: ItemStatus; createdAt: string }
type OrderView = Omit<Order, 'createdAt' | 'settledAt'> & { createdAt: string; settledAt: string | null; items: Line[]; runningSubtotal: number }
type MenuVariant = { id: number; name: string; isVeg: boolean; price: number; discountPercent: number; isAvailable: boolean }
type MenuCat = { id: number; name: string; items: { id: number; name: string; price: number; isVeg: boolean; isAvailable: boolean; variants: MenuVariant[] }[] }
type CartLine = { key: string; menuItemId: number; variantId: number | null; variantName: string; name: string; price: number; originalPrice: number; discountPercent: number; quantity: number; note: string }

const field = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm font-normal'
const METHODS: PaymentMethod[] = ['cash', 'card', 'fonepay', 'esewa', 'khalti', 'bank']

export function OrderWorkspace({ order, menu, rates, freeTables, defaultSettleOpen, defaultSettleMethod }: {
  order: OrderView; menu: MenuCat[]; rates: { vat: number; service: number }; freeTables: { id: number; name: string }[]
  defaultSettleOpen?: boolean; defaultSettleMethod?: PaymentMethod
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [cart, setCart] = useState<CartLine[]>([])
  const [cat, setCat] = useState<number | 'all'>('all')
  const [q, setQ] = useState('')
  const [dialog, setDialog] = useState<'settle' | 'cancel' | 'details' | 'move' | null>(
    defaultSettleOpen && order.status === 'open' ? 'settle' : null
  )
  const isOpen = order.status === 'open'
  const live = order.items.filter((i) => i.status !== 'cancelled')
  const inKitchen = live.filter((i) => i.status === 'new' || i.status === 'preparing').length
  const ready = live.filter((i) => i.status === 'ready')

  const visible = useMemo(() => menu.flatMap((c) => (cat === 'all' || c.id === cat) ? c.items : [])
    .filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase())), [menu, cat, q])

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string, after?: () => void) => start(async () => {
    const res = await fn()
    if (!res.ok) return void toast.error(res.error)
    if (success) toast.success(success)
    after?.()
  })

  const ep = (price: number, disc: number) => disc > 0 ? Math.round(price * (1 - disc / 100)) : price

  function addToCart(item: MenuCat['items'][number], variant: MenuVariant | null) {
    const price = variant ? ep(variant.price, variant.discountPercent) : item.price
    const key = variant ? `${item.id}-${variant.id}` : String(item.id)
    setCart((c) => {
      const existing = c.find((l) => l.key === key && !l.note)
      if (existing) return c.map((l) => l === existing ? { ...l, quantity: Math.min(99, l.quantity + 1) } : l)
      return [...c, { key, menuItemId: item.id, variantId: variant?.id ?? null, variantName: variant?.name ?? '', name: item.name, price, originalPrice: variant?.price ?? item.price, discountPercent: variant?.discountPercent ?? 0, quantity: 1, note: '' }]
    })
  }
  const cartTotal = cart.reduce((s, l) => s + l.price * l.quantity, 0)

  function sendToKitchen() {
    act(() => addOrderItems(order.id, cart.map(({ menuItemId, variantId, quantity, note }) => ({ menuItemId, ...(variantId != null ? { variantId } : {}), quantity, note }))),
      `${cart.reduce((s, l) => s + l.quantity, 0)} item(s) sent to the kitchen`, () => setCart([]))
  }

  const where = order.type === 'takeaway' ? 'Takeaway' : order.tableName ?? 'Table'

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={15} /> Orders</Link>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 font-display text-3xl font-semibold sm:text-4xl">
            {orderCode(order.id)} <span className="text-muted-foreground">·</span> {where}
            <StatusPill tone={order.status}>{order.status === 'open' ? 'Open' : order.status === 'settled' ? 'Settled' : 'Cancelled'}</StatusPill>
            {order.source === 'qr' && <StatusPill tone="qr">Ordered via QR</StatusPill>}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {order.customerName && <>{order.customerName} · </>}{order.guestCount} guest{order.guestCount > 1 && 's'} · opened {formatDateTime(order.createdAt)}
            {order.notes && <span className="mt-1 block text-foreground">Note: {order.notes}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOpen && <>
            <Button variant="outline" onClick={() => setDialog('details')}><Pencil /> Details</Button>
            <Button variant="outline" onClick={() => setDialog('move')}><MoveRight /> {order.type === 'takeaway' ? 'Seat at table' : 'Move table'}</Button>
            <Button variant="outline" onClick={() => setDialog('cancel')} className="text-destructive"><Ban /> Cancel order</Button>
          </>}
          {order.status === 'settled' && <Button asChild><Link href={`/print/receipt/${order.id}`} target="_blank"><Printer /> Print receipt</Link></Button>}
          {isOpen && live.length > 0 && <Button asChild variant="outline"><Link href={`/print/receipt/${order.id}`} target="_blank"><Receipt /> Pre-bill</Link></Button>}
        </div>
      </div>

      <div className={cn('mt-7 grid gap-5', isOpen && 'xl:grid-cols-[minmax(0,1fr)_420px]')}>
        {isOpen && (
          <section className="min-w-0 rounded-panel border border-border bg-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
              <button type="button" onClick={() => setCat('all')} className={cn('min-h-10 rounded-full px-4 text-sm font-medium', cat === 'all' ? 'bg-primary text-primary-foreground' : 'bg-secondary')}>All</button>
              {menu.map((c) => <button key={c.id} type="button" onClick={() => setCat(c.id)} className={cn('min-h-10 rounded-full px-4 text-sm font-medium', cat === c.id ? 'bg-primary text-primary-foreground' : 'bg-secondary')}>{c.name}</button>)}
              <label className="ml-auto flex min-h-10 w-full items-center gap-2 rounded-md border border-input bg-background px-3 sm:w-56">
                <Search size={15} className="text-muted-foreground" /><span className="sr-only">Search dishes</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a dish" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3 2xl:grid-cols-4">
              {visible.map((i) => {
                const inCart = cart.filter((l) => l.menuItemId === i.id).reduce((s, l) => s + l.quantity, 0)
                const isVegItem = i.variants.length > 0 ? i.variants.every((v) => v.isVeg) : i.isVeg
                if (i.variants.length > 1) {
                  return (
                    <div key={i.id} className={cn('relative flex min-h-24 flex-col rounded-panel border p-3 gap-1.5', inCart ? 'border-primary bg-primary/5' : 'border-border')}>
                      <span className="flex items-start gap-1 text-sm font-semibold leading-snug">{isVegItem && <Leaf size={13} className="mt-0.5 shrink-0 text-emerald-700" />}{i.name}</span>
                      <div className="flex flex-col gap-1">
                        {i.variants.map((v) => {
                          const vInCart = cart.filter((l) => l.menuItemId === i.id && l.variantId === v.id).reduce((s, l) => s + l.quantity, 0)
                          return (
                            <button key={v.id} type="button" onClick={() => addToCart(i, v)} disabled={!v.isAvailable}
                              className={cn('flex items-center justify-between rounded-md px-2 py-1 text-left text-xs transition-colors', v.isAvailable ? 'hover:bg-secondary' : 'cursor-not-allowed opacity-50', vInCart > 0 ? 'bg-primary/10 font-semibold' : '')}>
                              <span className="flex items-center gap-1.5">
                                <span className={cn('shrink-0 size-2.5 rounded-full', v.isAvailable ? 'bg-emerald-500 shadow-[0_0_0_2px_rgba(34,197,94,0.25),0_0_6px_rgba(34,197,94,0.5)]' : 'bg-red-500 shadow-[0_0_0_2px_rgba(239,68,68,0.25),0_0_6px_rgba(239,68,68,0.5)]')} />
                                {v.isVeg && <Leaf size={11} className="text-emerald-700" />}
                                {v.name}
                              </span>
                              <span className="flex items-center gap-1 ml-1">
                                {v.discountPercent > 0 && <span className="line-through opacity-50">{formatNPR(v.price)}</span>}
                                <span>{formatNPR(ep(v.price, v.discountPercent))}</span>
                                {vInCart > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{vInCart}</span>}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      {inCart > 0 && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{inCart}</span>}
                    </div>
                  )
                }
                const v = i.variants[0] ?? null
                const displayPrice = v ? ep(v.price, v.discountPercent) : i.price
                return (
                  <button key={i.id} type="button" onClick={() => addToCart(i, v)}
                    className={cn('relative flex min-h-24 flex-col justify-between rounded-panel border p-3 text-left transition-colors hover:border-primary', inCart ? 'border-primary bg-primary/5' : 'border-border', !(v ? v.isAvailable : i.isAvailable) && 'opacity-60')}>
                    <span className="flex items-start gap-1 text-sm font-semibold leading-snug">{(v ? v.isVeg : i.isVeg) && <Leaf size={13} className="mt-0.5 shrink-0 text-emerald-700" />}{i.name}{v && <span className="font-normal text-muted-foreground"> · {v.name}</span>}</span>
                    <span className="mt-2 text-sm text-muted-foreground">{formatNPR(displayPrice)}</span>
                    {inCart > 0
                      ? <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{inCart}</span>
                      : <span className={cn('absolute right-2 top-2 size-3 rounded-full', (v ? v.isAvailable : i.isAvailable) ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(34,197,94,0.25),0_0_8px_rgba(34,197,94,0.5)]' : 'bg-red-500 shadow-[0_0_0_3px_rgba(239,68,68,0.25),0_0_8px_rgba(239,68,68,0.5)]')} />
                    }
                  </button>
                )
              })}
              {visible.length === 0 && <p className="col-span-full py-10 text-center text-sm text-muted-foreground">No available dishes match. Check the Menu page.</p>}
            </div>
          </section>
        )}

        <div className="space-y-5">
          {isOpen && (
            <section className="rounded-panel border-2 border-primary/30 bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="font-display text-lg font-semibold">New items</h2>
                {cart.length > 0 && <button type="button" onClick={() => setCart([])} className="text-xs font-semibold text-muted-foreground hover:text-destructive">Clear</button>}
              </div>
              {cart.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">Tap dishes to add them here, then send to the kitchen.</p> : (
                <ul className="divide-y divide-border">
                  {cart.map((l) => (
                    <li key={l.key} className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 text-sm font-semibold">{l.name}{l.variantName && <span className="font-normal text-muted-foreground"> ({l.variantName})</span>}</span>
                        <div className="flex items-center rounded-full border border-border">
                          <button type="button" aria-label={`One less ${l.name}`} className="grid size-8 place-items-center" onClick={() => setCart((c) => c.flatMap((x) => x.key !== l.key ? [x] : x.quantity > 1 ? [{ ...x, quantity: x.quantity - 1 }] : []))}><Minus size={14} /></button>
                          <span className="w-6 text-center text-sm font-semibold">{l.quantity}</span>
                          <button type="button" aria-label={`One more ${l.name}`} className="grid size-8 place-items-center" onClick={() => setCart((c) => c.map((x) => x.key === l.key ? { ...x, quantity: Math.min(99, x.quantity + 1) } : x))}><Plus size={14} /></button>
                        </div>
                        <span className="w-20 text-right text-sm">{formatNPR(l.price * l.quantity)}</span>
                      </div>
                      <input value={l.note} onChange={(e) => setCart((c) => c.map((x) => x.key === l.key ? { ...x, note: e.target.value.slice(0, 120) } : x))}
                        placeholder="Note for kitchen (e.g. less spicy)" className="mt-2 min-h-9 w-full rounded-md border border-input bg-background px-2 text-xs" />
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-border p-4">
                <Button onClick={sendToKitchen} disabled={pending || cart.length === 0} className="h-12 w-full rounded-full text-base"><Send /> Send to kitchen {cart.length > 0 && `· ${formatNPR(cartTotal)}`}</Button>
              </div>
            </section>
          )}

          <section className="rounded-panel border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-display text-lg font-semibold">Ticket</h2>
              {isOpen && ready.length > 0 && <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => setItemsStatus(ready.map((i) => i.id), 'served'), 'Marked as served')}><CheckCheck /> Serve all ready</Button>}
            </div>
            {order.items.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">No items on this order yet.</p> : (
              <ul className="divide-y divide-border">
                {order.items.map((i) => (
                  <li key={i.id} className={cn('px-4 py-3', i.status === 'cancelled' && 'opacity-60')}>
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-sm font-semibold', i.status === 'cancelled' && 'line-through')}>{i.quantity}× {i.name}{i.variantName && <span className="font-normal text-muted-foreground"> ({i.variantName})</span>}</p>
                        {i.discountPercent > 0 ? (
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-muted-foreground line-through">{formatNPR(i.originalUnitPrice)}</span>
                            <span className="rounded bg-rose-100 px-1 py-0.5 font-semibold text-rose-700">{i.discountPercent}% off</span>
                            <span className="text-muted-foreground">{formatNPR(i.unitPrice)} / item</span>
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-muted-foreground">{formatNPR(i.unitPrice)} / item</p>
                        )}
                        {i.note && <p className="text-xs text-muted-foreground">"{i.note}"</p>}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <StatusPill tone={i.status}>{ITEM_STATUS_LABEL[i.status]}</StatusPill>
                          {isOpen && i.status !== 'cancelled' && i.status !== 'served' && <span className="text-xs text-muted-foreground">{elapsedLabel(i.createdAt)}</span>}
                        </div>
                      </div>
                      <span className="text-sm font-semibold">{formatNPR(i.unitPrice * i.quantity)}</span>
                    </div>
                    {isOpen && i.status !== 'cancelled' && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {i.status === 'new' && <>
                          <Button size="sm" variant="outline" className="h-8" disabled={pending || i.quantity <= 1} onClick={() => act(() => updateItemQuantity(i.id, i.quantity - 1))} aria-label="Decrease quantity"><Minus /></Button>
                          <Button size="sm" variant="outline" className="h-8" disabled={pending || i.quantity >= 99} onClick={() => act(() => updateItemQuantity(i.id, i.quantity + 1))} aria-label="Increase quantity"><Plus /></Button>
                        </>}
                        {i.status === 'ready' && <Button size="sm" className="h-8" disabled={pending} onClick={() => act(() => setItemsStatus([i.id], 'served'), `${i.name} served`)}>Mark served</Button>}
                        <Button size="sm" variant="ghost" className="h-8 text-destructive" disabled={pending}
                          onClick={() => confirm(`Cancel ${i.quantity}× ${i.name}?`) && act(() => cancelOrderItem(i.id), 'Item cancelled')}><Trash2 /> {i.status === 'new' ? 'Remove' : 'Void'}</Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {order.status === 'settled' ? (
              <dl className="space-y-1.5 border-t border-border px-4 py-4 text-sm">
                <Row label="Subtotal" value={formatNPR(order.subtotal)} />
                {order.discount > 0 && <Row label={`Discount${order.discountNote ? ` (${order.discountNote})` : ''}`} value={`− ${formatNPR(order.discount)}`} />}
                {order.serviceCharge > 0 && <Row label="Service charge" value={formatNPR(order.serviceCharge)} />}
                {order.vat > 0 && <Row label="VAT" value={formatNPR(order.vat)} />}
                <Row label="Total paid" value={formatNPR(order.total)} strong />
                <Row label={`Paid by ${order.paymentMethod ? PAYMENT_LABEL[order.paymentMethod] : '—'}`} value={order.amountReceived != null ? formatNPR(order.amountReceived) : ''} />
                {!!order.changeDue && <Row label="Change returned" value={formatNPR(order.changeDue)} />}
                <p className="pt-2 text-xs text-muted-foreground">Settled {order.settledAt && formatDateTime(order.settledAt)}</p>
              </dl>
            ) : order.status === 'cancelled' ? (
              <p className="border-t border-border px-4 py-4 text-sm text-destructive">Cancelled{order.cancelReason && `: ${order.cancelReason}`}</p>
            ) : (
              <div className="border-t border-border p-4">
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Running total (before charges)</span><span className="font-display text-xl font-semibold">{formatNPR(order.runningSubtotal)}</span></div>
                {inKitchen > 0 && <p className="mt-2 text-xs text-muted-foreground">{inKitchen} item(s) still in the kitchen — they must be ready before settling.</p>}
                <Button onClick={() => setDialog('settle')} disabled={live.length === 0 || inKitchen > 0} className="mt-3 h-12 w-full rounded-full text-base"><Receipt /> Settle bill</Button>
              </div>
            )}
          </section>
        </div>
      </div>

      {isOpen && <>
        <SettleDialog open={dialog === 'settle'} onClose={() => setDialog(null)} subtotal={order.runningSubtotal} rates={rates} pending={pending}
          defaultMethod={defaultSettleMethod}
          onSubmit={(input) => act(() => settleOrder(order.id, input), 'Bill settled', () => { setDialog(null); router.refresh() })} />

        <Dialog open={dialog === 'cancel'} onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Cancel {orderCode(order.id)}?</DialogTitle><DialogDescription>All unserved items are cancelled and the table is freed. This cannot be undone.</DialogDescription></DialogHeader>
            <form action={(f) => act(() => cancelOrder(order.id, String(f.get('reason'))), 'Order cancelled', () => setDialog(null))} className="space-y-4">
              <label className="block text-sm font-semibold">Reason<input name="reason" required minLength={2} maxLength={200} placeholder="Guest left, duplicate order…" className={field} /></label>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Keep order</Button><Button type="submit" variant="destructive" disabled={pending}>Cancel order</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={dialog === 'details'} onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Order details</DialogTitle><DialogDescription>Shown on the kitchen board and the receipt.</DialogDescription></DialogHeader>
            <form action={(f) => act(() => updateOrderDetails(order.id, { customerName: String(f.get('customerName')), guestCount: Number(f.get('guestCount')), notes: String(f.get('notes')) }), 'Details saved', () => setDialog(null))} className="space-y-4">
              <label className="block text-sm font-semibold">Guest name<input name="customerName" maxLength={60} defaultValue={order.customerName} className={field} /></label>
              <label className="block text-sm font-semibold">Guests<input name="guestCount" type="number" min={1} max={50} defaultValue={order.guestCount} className={field} /></label>
              <label className="block text-sm font-semibold">Notes<textarea name="notes" maxLength={240} rows={2} defaultValue={order.notes} className={`${field} py-2`} /></label>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Close</Button><Button type="submit" disabled={pending}>Save</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={dialog === 'move'} onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>{order.type === 'takeaway' ? 'Seat at a table' : 'Move to another table'}</DialogTitle><DialogDescription>Only free tables are listed.</DialogDescription></DialogHeader>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {freeTables.map((t) => <Button key={t.id} variant="outline" className="h-12" disabled={pending} onClick={() => act(() => moveOrderToTable(order.id, t.id), `Moved to ${t.name}`, () => setDialog(null))}>{t.name}</Button>)}
              {freeTables.length === 0 && <p className="col-span-full text-sm text-muted-foreground">No free tables right now.</p>}
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setDialog(null)}><X /> Close</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </>}
    </>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className={cn('flex justify-between gap-3', strong && 'border-t border-border pt-2 font-display text-lg font-semibold')}><dt className={cn(!strong && 'text-muted-foreground')}>{label}</dt><dd className={cn(!strong && 'font-medium')}>{value}</dd></div>
}

type SettleInput = Parameters<typeof settleOrder>[1]

function SettleDialog({ open, onClose, subtotal, rates, pending, defaultMethod, onSubmit }: {
  open: boolean; onClose: () => void; subtotal: number; rates: { vat: number; service: number }; pending: boolean; defaultMethod?: PaymentMethod; onSubmit: (i: SettleInput) => void
}) {
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount')
  const [discountValue, setDiscountValue] = useState('')
  const [discountNote, setDiscountNote] = useState('')
  const [applyServiceCharge, setSvc] = useState(rates.service > 0)
  const [applyVat, setVat] = useState(rates.vat > 0)
  const [method, setMethod] = useState<PaymentMethod>(defaultMethod ?? 'cash')
  const [received, setReceived] = useState('')

  // Sync method whenever the dialog opens so a guest-requested method is pre-selected
  useEffect(() => { if (open) setMethod(defaultMethod ?? 'cash') }, [open, defaultMethod])

  const bill = computeBill({ subtotal, discountType, discountValue: Number(discountValue) || 0, serviceChargeRate: applyServiceCharge ? rates.service : 0, vatRate: applyVat ? rates.vat : 0 })
  const receivedPaisa = received === '' ? bill.total : Math.round(Number(received) * 100)
  const change = receivedPaisa - bill.total
  const short = method === 'cash' && change < 0

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Settle bill</DialogTitle><DialogDescription>Totals are re-checked on the server before the order is closed.</DialogDescription></DialogHeader>
        <div className="max-h-[55dvh] space-y-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <label className="block text-sm font-semibold">Discount
              <input type="number" min={0} step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" className={field} />
            </label>
            <div className="mt-[26px] flex rounded-md border border-input">
              {(['amount', 'percent'] as const).map((t) => <button key={t} type="button" onClick={() => setDiscountType(t)} className={cn('min-h-11 px-3 text-sm font-semibold', discountType === t ? 'bg-primary text-primary-foreground' : '')}>{t === 'amount' ? 'Rs' : '%'}</button>)}
            </div>
          </div>
          {Number(discountValue) > 0 && <input value={discountNote} onChange={(e) => setDiscountNote(e.target.value)} maxLength={120} placeholder="Reason for discount (optional)" className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />}
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={applyServiceCharge} onChange={(e) => setSvc(e.target.checked)} disabled={rates.service <= 0} className="size-4 accent-[var(--primary)]" /> Service charge ({rates.service}%)</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={applyVat} onChange={(e) => setVat(e.target.checked)} disabled={rates.vat <= 0} className="size-4 accent-[var(--primary)]" /> VAT ({rates.vat}%)</label>
          </div>
          <dl className="space-y-1.5 rounded-panel bg-secondary/60 p-4 text-sm">
            <Row label="Subtotal" value={formatNPR(bill.subtotal)} />
            {bill.discount > 0 && <Row label="Discount" value={`− ${formatNPR(bill.discount)}`} />}
            {bill.serviceCharge > 0 && <Row label={`Service charge ${rates.service}%`} value={formatNPR(bill.serviceCharge)} />}
            {bill.vat > 0 && <Row label={`VAT ${rates.vat}%`} value={formatNPR(bill.vat)} />}
            <Row label="Total" value={formatNPR(bill.total)} strong />
          </dl>
          <fieldset>
            <legend className="text-sm font-semibold">Payment method</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {METHODS.map((m) => <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)} className={cn('min-h-11 rounded-md border text-sm font-semibold', method === m ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40')}>{PAYMENT_LABEL[m]}</button>)}
            </div>
          </fieldset>
          <PaymentQr method={method} />
          {method === 'cash' && (
            <div className="grid grid-cols-2 items-end gap-3">
              <label className="block text-sm font-semibold">Cash received (Rs)
                <input type="number" min={0} step="0.01" value={received} onChange={(e) => setReceived(e.target.value)} placeholder={toRupees(bill.total)} className={field} />
              </label>
              <p className={cn('pb-2 text-right text-sm', short ? 'text-destructive' : '')}>{short ? `Short by ${formatNPR(-change)}` : <>Change <strong className="font-display text-xl">{formatNPR(change)}</strong></>}</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Back</Button>
          <Button disabled={pending || short} onClick={() => onSubmit({
            discountType, discountValue: Number(discountValue) || 0, discountNote, applyServiceCharge, applyVat, paymentMethod: method,
            amountReceived: method === 'cash' && received !== '' ? Number(received) : undefined,
          })}>Confirm payment · {formatNPR(bill.total)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
