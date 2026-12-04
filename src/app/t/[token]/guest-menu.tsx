'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Leaf, Minus, Plus, ShoppingBag } from 'lucide-react'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { placeGuestOrder } from '@/lib/actions/guest'
import { ITEM_STATUS_LABEL } from '@/lib/format'
import { formatNPR } from '@/lib/money'
import type { ItemStatus } from '@/lib/db/schema'

type Cat = { id: number; name: string; items: { id: number; name: string; description: string; price: number; isVeg: boolean }[] }
type Current = { id: number; name: string; quantity: number; status: ItemStatus; unitPrice: number }

export function GuestMenu({ token, menu, current, canOrder }: { token: string; menu: Cat[]; current: Current[]; canOrder: boolean }) {
  const [pending, start] = useTransition()
  const [basket, setBasket] = useState<Record<number, number>>({})
  const [review, setReview] = useState(false)
  const [placed, setPlaced] = useState(false)
  const all = menu.flatMap((c) => c.items)
  const lines = Object.entries(basket).filter(([, q]) => q > 0).map(([id, q]) => ({ item: all.find((i) => i.id === Number(id))!, q })).filter((l) => l.item)
  const count = lines.reduce((s, l) => s + l.q, 0)
  const total = lines.reduce((s, l) => s + l.q * l.item.price, 0)
  const change = (id: number, d: number) => setBasket((b) => ({ ...b, [id]: Math.max(0, Math.min(20, (b[id] ?? 0) + d)) }))

  function submit(f: FormData) {
    start(async () => {
      const res = await placeGuestOrder({
        token, customerName: String(f.get('name') ?? ''), notes: String(f.get('notes') ?? ''),
        lines: lines.map((l) => ({ menuItemId: l.item.id, quantity: l.q, note: '' })),
      })
      if (!res.ok) return void toast.error(res.error)
      setBasket({}); setReview(false); setPlaced(true)
    })
  }

  return (
    <div className="mx-auto max-w-2xl px-4">
      {placed && (
        <div role="status" className="mt-5 flex items-start gap-3 rounded-panel bg-emerald-600/10 p-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 shrink-0" />
          <div><p className="font-semibold">Order received — the kitchen has it.</p><p className="text-sm">You can add more any time. Pay at the counter when you’re done.</p></div>
        </div>
      )}
      {current.length > 0 && (
        <section className="mt-5 rounded-panel border border-border bg-card p-4">
          <h2 className="font-display text-lg font-semibold">Your table’s order</h2>
          <ul className="mt-2 divide-y divide-border">
            {current.map((c) => <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span>{c.quantity}× {c.name}</span><StatusPill tone={c.status}>{ITEM_STATUS_LABEL[c.status]}</StatusPill></li>)}
          </ul>
          <p className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold"><span>So far (before charges)</span><span>{formatNPR(current.reduce((s, c) => s + c.quantity * c.unitPrice, 0))}</span></p>
        </section>
      )}
      {!canOrder && <p className="mt-5 rounded-panel bg-accent/20 p-4 text-sm">Ordering from the table is paused right now. Please tell our staff what you’d like.</p>}

      <nav className="sticky top-0 z-10 -mx-4 mt-5 flex gap-2 overflow-x-auto bg-secondary/95 px-4 py-3 backdrop-blur" aria-label="Menu sections">
        {menu.map((c) => <a key={c.id} href={`#cat-${c.id}`} className="whitespace-nowrap rounded-full bg-card px-4 py-2 text-sm font-medium shadow-raised">{c.name}</a>)}
      </nav>

      {menu.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-16 pt-4">
          <h2 className="font-display text-xl font-semibold">{c.name}</h2>
          <ul className="mt-3 space-y-2">
            {c.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 rounded-panel border border-border bg-card p-4">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold">{i.isVeg && <Leaf size={14} className="text-emerald-700" aria-label="Vegetarian" />}{i.name}</p>
                  {i.description && <p className="mt-0.5 text-sm text-muted-foreground">{i.description}</p>}
                  <p className="mt-1 text-sm font-semibold">{formatNPR(i.price)}</p>
                </div>
                {canOrder && ((basket[i.id] ?? 0) === 0
                  ? <Button size="sm" variant="outline" onClick={() => change(i.id, 1)} aria-label={`Add ${i.name}`}><Plus /> Add</Button>
                  : <div className="flex items-center rounded-full border border-primary">
                      <button type="button" className="grid size-9 place-items-center" onClick={() => change(i.id, -1)} aria-label={`One less ${i.name}`}><Minus size={15} /></button>
                      <span className="w-6 text-center font-semibold">{basket[i.id]}</span>
                      <button type="button" className="grid size-9 place-items-center" onClick={() => change(i.id, 1)} aria-label={`One more ${i.name}`}><Plus size={15} /></button>
                    </div>)}
              </li>
            ))}
          </ul>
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
            {lines.map((l) => <li key={l.item.id} className="flex justify-between py-2"><span>{l.q}× {l.item.name}</span><span>{formatNPR(l.q * l.item.price)}</span></li>)}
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
