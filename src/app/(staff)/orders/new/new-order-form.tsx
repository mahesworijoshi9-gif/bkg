'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Search, ShoppingBag, Utensils, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createOrder } from '@/lib/actions/orders'
import { orderCode } from '@/lib/money'
import { cn } from '@/lib/utils'

type T = { id: number; name: string; seats: number; area: string; openOrderId: number | null }
const field = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm font-normal'

export function NewOrderForm({ tables, defaultTable }: { tables: T[]; defaultTable?: number }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [type, setType] = useState<'dine_in' | 'takeaway'>('dine_in')
  const [tableId, setTableId] = useState<number | null>(defaultTable ?? null)
  const [tableQ, setTableQ] = useState('')

  const filteredTables = tableQ
    ? tables.filter((t) => `${t.name} ${t.area}`.toLowerCase().includes(tableQ.toLowerCase()))
    : tables

  function submit(form: FormData) {
    const common = { customerName: String(form.get('customerName') ?? ''), guestCount: Number(form.get('guestCount') || 1), notes: String(form.get('notes') ?? '') }
    start(async () => {
      if (type === 'dine_in' && !tableId) return void toast.error('Choose a table first')
      const res = type === 'dine_in' ? await createOrder({ type, tableId: tableId!, ...common }) : await createOrder({ type, ...common })
      if (!res.ok) return void toast.error(res.error)
      router.push(`/orders/${res.data.id}`)
    })
  }

  return (
    <form action={submit} className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-panel border border-border bg-card p-5">
        <div className="grid grid-cols-2 gap-3">
          {([['dine_in', 'Dine-in', Utensils], ['takeaway', 'Takeaway', ShoppingBag]] as const).map(([key, label, Icon]) => (
            <button key={key} type="button" onClick={() => setType(key)} aria-pressed={type === key}
              className={cn('flex min-h-16 items-center justify-center gap-2 rounded-panel border-2 font-semibold', type === key ? 'border-primary bg-primary/5 text-primary' : 'border-border text-muted-foreground hover:border-primary/40')}>
              <Icon size={20} /> {label}
            </button>
          ))}
        </div>
        {type === 'dine_in' && (
          <fieldset className="mt-6">
            <legend className="text-sm font-semibold">Table</legend>
            <div className="mt-2 flex items-center gap-2 rounded-md border border-input bg-background px-3 h-11">
              <Search size={15} className="shrink-0 text-muted-foreground" />
              <input value={tableQ} onChange={(e) => setTableQ(e.target.value)} placeholder="Find a table…" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
              {tableQ && <button type="button" onClick={() => setTableQ('')} className="text-muted-foreground hover:text-foreground"><X size={14} /></button>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {filteredTables.map((t) => {
                const busy = t.openOrderId !== null
                return (
                  <button key={t.id} type="button" aria-pressed={tableId === t.id}
                    onClick={() => busy ? router.push(`/orders/${t.openOrderId}`) : setTableId(t.id)}
                    className={cn('rounded-panel border-2 p-3 text-left', tableId === t.id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40', busy && 'bg-secondary/60')}>
                    <span className="block font-semibold">{t.name}</span>
                    <span className="block text-xs text-muted-foreground">{busy ? `Occupied · open ${orderCode(t.openOrderId!)}` : `${t.seats} seats${t.area ? ' · ' + t.area : ''}`}</span>
                  </button>
                )
              })}
            </div>
            {tables.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No tables yet. Add them on the Tables page.</p>}
            {tables.length > 0 && filteredTables.length === 0 && tableQ && <p className="mt-3 text-sm text-muted-foreground">No tables match &ldquo;{tableQ}&rdquo;.</p>}
          </fieldset>
        )}
      </section>
      <section className="h-fit space-y-4 rounded-panel border border-border bg-card p-5">
        <label className="block text-sm font-semibold">Guest name <span className="font-normal text-muted-foreground">(optional)</span><input name="customerName" maxLength={60} className={field} /></label>
        <label className="block text-sm font-semibold">Guests<input name="guestCount" type="number" min={1} max={50} defaultValue={type === 'takeaway' ? 1 : 2} className={field} /></label>
        <label className="block text-sm font-semibold">Notes <span className="font-normal text-muted-foreground">(optional)</span><textarea name="notes" maxLength={240} rows={2} placeholder="Allergies, pickup time…" className={`${field} py-2`} /></label>
        <Button type="submit" disabled={pending || (type === 'dine_in' && !tableId)} className="h-12 w-full rounded-full text-base">Start order</Button>
      </section>
    </form>
  )
}
