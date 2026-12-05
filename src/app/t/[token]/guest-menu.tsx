'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Leaf, Minus, Plus, Search, ShoppingBag, X } from 'lucide-react'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { placeGuestOrder } from '@/lib/actions/guest'
import { ITEM_STATUS_LABEL } from '@/lib/format'
import { formatNPR } from '@/lib/money'
import type { ItemStatus } from '@/lib/db/schema'

type Variant = { id: number; name: string; isVeg: boolean; price: number; discountPercent: number; isAvailable: boolean }
type Cat = { id: number; name: string; items: { id: number; name: string; description: string; price: number; isVeg: boolean; isAvailable: boolean; discountPercent: number; variants: Variant[] }[] }
type Current = { id: number; name: string; quantity: number; status: ItemStatus; unitPrice: number }

const ep = (price: number, disc: number) => disc > 0 ? Math.round(price * (1 - disc / 100)) : price
const bKey = (itemId: number, variantId?: number) => variantId != null ? `${itemId}-${variantId}` : String(itemId)

export function GuestMenu({ token, menu, current, canOrder }: { token: string; menu: Cat[]; current: Current[]; canOrder: boolean }) {
  const [pending, start] = useTransition()
  const [basket, setBasket] = useState<Record<string, number>>({})
  const [review, setReview] = useState(false)
  const [placed, setPlaced] = useState(false)
  const [itemQ, setItemQ] = useState('')
  const all = menu.flatMap((c) => c.items)
  const searchResults = itemQ
    ? all.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(itemQ.toLowerCase()))
    : null

  const change = (itemId: number, variantId: number | undefined, d: number) => {
    const k = bKey(itemId, variantId)
    setBasket((b) => ({ ...b, [k]: Math.max(0, Math.min(20, (b[k] ?? 0) + d)) }))
  }

  const lines = Object.entries(basket)
    .filter(([, q]) => q > 0)
    .map(([key, q]) => {
      const [itemIdStr, variantIdStr] = key.split('-')
      const item = all.find((i) => i.id === Number(itemIdStr))
      const variant = variantIdStr ? item?.variants.find((v) => v.id === Number(variantIdStr)) ?? null : null
      return { item, variant: variant ?? null, q }
    })
    .filter((l): l is { item: Cat['items'][number]; variant: Variant | null; q: number } => l.item != null)

  const count = lines.reduce((s, l) => s + l.q, 0)
  const lineEp = (item: Cat['items'][number], variant: Variant | null) =>
    variant ? ep(variant.price, variant.discountPercent) : ep(item.price, item.discountPercent)
  const total = lines.reduce((s, l) => s + l.q * lineEp(l.item, l.variant), 0)

  function submit(f: FormData) {
    start(async () => {
      const res = await placeGuestOrder({
        token, customerName: String(f.get('name') ?? ''), notes: String(f.get('notes') ?? ''),
        lines: lines.map((l) => ({ menuItemId: l.item.id, ...(l.variant ? { variantId: l.variant.id } : {}), quantity: l.q, note: '' })),
      })
      if (!res.ok) return void toast.error(res.error)
      setBasket({}); setReview(false); setPlaced(true)
    })
  }

  function renderItem(i: Cat['items'][number]) {
    const multiVariant = i.variants.length > 1
    const singleVariant = i.variants.length === 1 ? i.variants[0] : null
    const noVariants = i.variants.length === 0
    return (
      <li key={i.id} className="relative rounded-panel border border-border bg-card p-4">
        {!multiVariant && (
          <span title={i.isAvailable ? 'Available' : 'Not available'} className={cn('absolute right-3 top-3 size-3 rounded-full', i.isAvailable ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(34,197,94,0.25),0_0_8px_rgba(34,197,94,0.5)]' : 'bg-red-500 shadow-[0_0_0_3px_rgba(239,68,68,0.25),0_0_8px_rgba(239,68,68,0.5)]')} />
        )}
        <div className={multiVariant ? '' : 'flex items-center gap-3'}>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold">
              {(noVariants ? i.isVeg : i.variants.every((v) => v.isVeg)) && <Leaf size={14} className="text-emerald-700" aria-label="Vegetarian" />}
              {i.name}
            </p>
            {i.description && <p className="mt-0.5 text-sm text-muted-foreground">{i.description}</p>}
            {noVariants && (i.discountPercent > 0 ? (
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">{i.discountPercent}% OFF</span>
                <span className="text-sm text-muted-foreground line-through">{formatNPR(i.price)}</span>
                <span className="text-sm font-semibold">{formatNPR(ep(i.price, i.discountPercent))}</span>
              </div>
            ) : <p className="mt-1 text-sm font-semibold">{formatNPR(i.price)}</p>)}
            {singleVariant && (singleVariant.discountPercent > 0 ? (
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">{singleVariant.discountPercent}% OFF</span>
                <span className="text-sm text-muted-foreground line-through">{formatNPR(singleVariant.price)}</span>
                <span className="text-sm font-semibold">{formatNPR(ep(singleVariant.price, singleVariant.discountPercent))}</span>
              </div>
            ) : <p className="mt-1 text-sm font-semibold">{formatNPR(singleVariant.price)}</p>)}
            {multiVariant && (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Choose option</p>
                <div className="space-y-2">
                  {i.variants.map((v) => {
                    const qty = basket[bKey(i.id, v.id)] ?? 0
                    const vp = ep(v.price, v.discountPercent)
                    return (
                      <div
                        key={v.id}
                        onClick={canOrder && qty === 0 && v.isAvailable ? () => change(i.id, v.id, 1) : undefined}
                        className={cn(
                          'flex items-center gap-3 rounded-lg border-2 px-3 py-2.5 transition-colors',
                          qty > 0
                            ? 'border-primary bg-primary/5'
                            : 'border-border bg-secondary/50',
                          canOrder && qty === 0 && v.isAvailable && 'cursor-pointer hover:border-primary hover:bg-primary/5 active:bg-primary/10',
                          !v.isAvailable && 'opacity-60',
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span title={v.isAvailable ? 'Available' : 'Not available'} className={cn('shrink-0 size-2.5 rounded-full', v.isAvailable ? 'bg-emerald-500 shadow-[0_0_0_2px_rgba(34,197,94,0.25),0_0_6px_rgba(34,197,94,0.5)]' : 'bg-red-500 shadow-[0_0_0_2px_rgba(239,68,68,0.25),0_0_6px_rgba(239,68,68,0.5)]')} />
                            {v.isVeg && <Leaf size={12} className="text-emerald-700" />}
                            <span className="text-sm font-semibold">{v.name}</span>
                          </div>
                          {v.discountPercent > 0 ? (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-xs font-bold text-rose-700">{v.discountPercent}% OFF</span>
                              <span className="text-xs text-muted-foreground line-through">{formatNPR(v.price)}</span>
                              <span className="text-sm font-bold">{formatNPR(vp)}</span>
                            </div>
                          ) : <p className="text-sm font-bold">{formatNPR(vp)}</p>}
                        </div>
                        {canOrder && v.isAvailable && (qty === 0
                          ? <div className="shrink-0 flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground pointer-events-none">
                              <Plus size={12} /> Add
                            </div>
                          : <div className="shrink-0 flex items-center rounded-full border-2 border-primary" onClick={(e) => e.stopPropagation()}>
                              <button type="button" className="grid size-8 place-items-center" onClick={() => change(i.id, v.id, -1)} aria-label="Remove one"><Minus size={14} /></button>
                              <span className="w-6 text-center text-sm font-semibold">{qty}</span>
                              <button type="button" className="grid size-8 place-items-center" onClick={() => change(i.id, v.id, 1)} aria-label="Add one"><Plus size={14} /></button>
                            </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
          {canOrder && !multiVariant && i.isAvailable && (() => {
            const variantId = singleVariant?.id
            const qty = basket[bKey(i.id, variantId)] ?? 0
            return qty === 0
              ? <Button size="sm" variant="outline" onClick={() => change(i.id, variantId, 1)} aria-label={`Add ${i.name}`}><Plus /> Add</Button>
              : <div className="flex items-center rounded-full border border-primary">
                  <button type="button" className="grid size-9 place-items-center" onClick={() => change(i.id, variantId, -1)}><Minus size={15} /></button>
                  <span className="w-6 text-center font-semibold">{qty}</span>
                  <button type="button" className="grid size-9 place-items-center" onClick={() => change(i.id, variantId, 1)}><Plus size={15} /></button>
                </div>
          })()}
        </div>
      </li>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4">
      {placed && (
        <div role="status" className="mt-5 flex items-start gap-3 rounded-panel bg-emerald-600/10 p-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 shrink-0" />
          <div><p className="font-semibold">Order received — the kitchen has it.</p><p className="text-sm">You can add more any time. Pay at the counter when you're done.</p></div>
        </div>
      )}
      {current.length > 0 && (
        <section className="mt-5 rounded-panel border border-border bg-card p-4">
          <h2 className="font-display text-lg font-semibold">Your table's order</h2>
          <ul className="mt-2 divide-y divide-border">
            {current.map((c) => <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span>{c.quantity}× {c.name}</span><StatusPill tone={c.status}>{ITEM_STATUS_LABEL[c.status]}</StatusPill></li>)}
          </ul>
          <p className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold"><span>So far (before charges)</span><span>{formatNPR(current.reduce((s, c) => s + c.quantity * c.unitPrice, 0))}</span></p>
        </section>
      )}
      {!canOrder && <p className="mt-5 rounded-panel bg-accent/20 p-4 text-sm">Ordering from the table is paused right now. Please tell our staff what you'd like.</p>}

      <nav className="sticky top-0 z-10 -mx-4 mt-5 bg-secondary/95 px-4 pb-2 pt-3 backdrop-blur" aria-label="Menu sections">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {menu.map((c) => <a key={c.id} href={`#cat-${c.id}`} className="whitespace-nowrap rounded-full bg-card px-4 py-2 text-sm font-medium shadow-raised">{c.name}</a>)}
        </div>
        <div className="mt-2 flex items-center gap-2 rounded-md border border-input bg-background px-3">
          <Search size={15} className="shrink-0 text-muted-foreground" />
          <input value={itemQ} onChange={(e) => setItemQ(e.target.value)} placeholder="Search dishes…" className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" />
          {itemQ && <button type="button" onClick={() => setItemQ('')} className="text-muted-foreground hover:text-foreground"><X size={14} /></button>}
        </div>
      </nav>

      {searchResults ? (
        searchResults.length > 0
          ? <ul className="mt-4 space-y-2">{searchResults.map((i) => renderItem(i))}</ul>
          : <p className="mt-8 text-center text-muted-foreground">No dishes match &ldquo;{itemQ}&rdquo;.</p>
      ) : menu.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-16 pt-4">
          <h2 className="font-display text-xl font-semibold">{c.name}</h2>
          <ul className="mt-3 space-y-2">{c.items.map((i) => renderItem(i))}</ul>
        </section>
      ))}
      {menu.length === 0 && <p className="mt-8 text-center text-muted-foreground">The menu is being updated. Please ask our staff.</p>}

      {canOrder && count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card p-4">
          <Button onClick={() => setReview(true)} className="mx-auto flex h-13 w-full max-w-2xl justify-between rounded-full px-6 text-base">
            <span className="flex items-center gap-2"><ShoppingBag /> Review order · {count}</span><span>{formatNPR(total)}</span>
          </Button>
        </div>
      )}

      <Dialog open={review} onOpenChange={setReview}>
        <DialogContent>
          <DialogHeader><DialogTitle>Your order</DialogTitle><DialogDescription>Sent straight to the kitchen. Charges are added when you pay.</DialogDescription></DialogHeader>
          <ul className="divide-y divide-border text-sm">
            {lines.map((l) => {
              const lp = lineEp(l.item, l.variant)
              return (
                <li key={`${l.item.id}-${l.variant?.id ?? ''}`} className="flex justify-between py-2">
                  <span>{l.q}× {l.item.name}{l.variant && <span className="text-muted-foreground"> ({l.variant.name})</span>}</span>
                  <span className="flex items-center gap-2">
                    {l.variant && l.variant.discountPercent > 0 && <span className="text-xs text-muted-foreground line-through">{formatNPR(l.q * l.variant.price)}</span>}
                    {!l.variant && l.item.discountPercent > 0 && <span className="text-xs text-muted-foreground line-through">{formatNPR(l.q * l.item.price)}</span>}
                    {formatNPR(l.q * lp)}
                  </span>
                </li>
              )
            })}
            <li className="flex justify-between py-2 font-semibold"><span>Total</span><span>{formatNPR(total)}</span></li>
          </ul>
          <form action={submit} className="space-y-3">
            <input name="name" maxLength={60} placeholder="Your name (optional)" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" />
            <textarea name="notes" maxLength={240} rows={2} placeholder="Anything the kitchen should know? (optional)" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <DialogFooter><Button type="button" variant="outline" onClick={() => setReview(false)}>Keep browsing</Button><Button type="submit" disabled={pending}>Place order</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
