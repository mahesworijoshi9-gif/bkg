'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Download, Pencil, Plus, QrCode, RefreshCw, Trash2, Users } from 'lucide-react'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { createOrder } from '@/lib/actions/orders'
import { createTable, deleteTable, getTableQr, regenerateTableQr, updateTable } from '@/lib/actions/tables'
import { elapsedLabel } from '@/lib/format'
import { formatNPR, orderCode } from '@/lib/money'

type Row = {
  id: number; name: string; seats: number; area: string; isActive: boolean
  openOrder: { id: number; subtotal: number; items: number; ready: number; pending: number; createdAt: string; guestCount: number } | null
}
type Qr = { id: number; name: string; url: string; qr: string }

const field = 'min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm'

export function TablesBoard({ tables }: { tables: Row[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [qr, setQr] = useState<Qr | null>(null)
  const [justCreated, setJustCreated] = useState(false)
  const [toDelete, setToDelete] = useState<Row | null>(null)

  function save(form: FormData) {
    const input = { name: String(form.get('name')), seats: Number(form.get('seats')), area: String(form.get('area') ?? '') }
    start(async () => {
      if (editing === 'new') {
        const res = await createTable(input)
        if (!res.ok) return void toast.error(res.error)
        toast.success(`${res.data.name} added — its QR code is ready`)
        setEditing(null)
        setJustCreated(true)
        setQr(res.data)
      } else if (editing) {
        const res = await updateTable(editing.id, { ...input, isActive: form.get('isActive') === 'on' })
        if (!res.ok) return void toast.error(res.error)
        toast.success('Table updated')
        setEditing(null)
      }
    })
  }

  function showQr(id: number) {
    start(async () => {
      const res = await getTableQr(id)
      if (!res.ok) return void toast.error(res.error)
      setJustCreated(false)
      setQr(res.data)
    })
  }

  function regenerate(id: number) {
    if (!confirm('Create a new QR code? Printed copies of the old code will stop working.')) return
    start(async () => {
      const res = await regenerateTableQr(id)
      if (!res.ok) return void toast.error(res.error)
      toast.success('New QR code generated')
      setQr(res.data)
    })
  }

  function remove() {
    if (!toDelete) return
    start(async () => {
      const res = await deleteTable(toDelete.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`${toDelete.name} removed`)
      setToDelete(null)
    })
  }

  function seat(t: Row) {
    start(async () => {
      const res = await createOrder({ type: 'dine_in', tableId: t.id, guestCount: Math.min(t.seats, 2) })
      if (!res.ok) return void toast.error(res.error)
      router.push(`/orders/${res.data.id}`)
    })
  }

  const edit = editing && editing !== 'new' ? editing : null

  return (
    <>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {tables.map((t) => (
          <article key={t.id} className="flex flex-col rounded-panel border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold">{t.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Users size={14} /> {t.seats} seats{t.area && ` · ${t.area}`}</p>
              </div>
              {!t.isActive ? <StatusPill tone="inactive">Inactive</StatusPill> : t.openOrder ? <StatusPill tone="occupied">Occupied</StatusPill> : <StatusPill tone="free">Free</StatusPill>}
            </div>
            <div className="mt-4 flex-1 rounded-md bg-secondary/60 p-3 text-sm">
              {t.openOrder ? (
                <Link href={`/orders/${t.openOrder.id}`} className="block">
                  <div className="flex justify-between font-semibold"><span>{orderCode(t.openOrder.id)}</span><span>{formatNPR(t.openOrder.subtotal)}</span></div>
                  <p className="mt-1 text-muted-foreground">{t.openOrder.items} items · {elapsedLabel(t.openOrder.createdAt)}</p>
                  <div className="mt-2 flex gap-1.5">
                    {t.openOrder.pending > 0 && <StatusPill tone="preparing">{t.openOrder.pending} cooking</StatusPill>}
                    {t.openOrder.ready > 0 && <StatusPill tone="ready">{t.openOrder.ready} ready</StatusPill>}
                  </div>
                </Link>
              ) : <p className="text-muted-foreground">No open order.</p>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {t.openOrder
                ? <Button asChild size="sm" className="flex-1"><Link href={`/orders/${t.openOrder.id}`}>Open order</Link></Button>
                : <Button size="sm" className="flex-1" disabled={!t.isActive || pending} onClick={() => seat(t)}>Seat guests</Button>}
              <Button size="sm" variant="outline" onClick={() => showQr(t.id)} disabled={pending} aria-label={`QR code for ${t.name}`}><QrCode /></Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil /></Button>
              <Button size="sm" variant="outline" onClick={() => setToDelete(t)} aria-label={`Delete ${t.name}`}><Trash2 /></Button>
            </div>
          </article>
        ))}
        <button type="button" onClick={() => setEditing('new')}
          className="grid min-h-52 place-items-center rounded-panel border-2 border-dashed border-border bg-card/50 p-5 text-muted-foreground transition-colors hover:border-primary hover:text-primary">
          <span className="flex flex-col items-center gap-2 font-semibold"><Plus size={24} /> Add table</span>
        </button>
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit ? `Edit ${edit.name}` : 'Add a table'}</DialogTitle>
            <DialogDescription>{edit ? 'Changes apply straight away.' : 'A QR code for guest ordering is created with the table.'}</DialogDescription>
          </DialogHeader>
          <form action={save} className="space-y-4" key={edit?.id ?? 'new'}>
            <label className="block text-sm font-semibold">Name<input name="name" required maxLength={40} defaultValue={edit?.name ?? `Table ${String(tables.length + 1).padStart(2, '0')}`} className={`${field} mt-1.5 font-normal`} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-semibold">Seats<input name="seats" type="number" min={1} max={50} required defaultValue={edit?.seats ?? 4} className={`${field} mt-1.5 font-normal`} /></label>
              <label className="block text-sm font-semibold">Area <span className="font-normal text-muted-foreground">(optional)</span><input name="area" maxLength={40} defaultValue={edit?.area ?? ''} placeholder="Main hall, Terrace…" className={`${field} mt-1.5 font-normal`} /></label>
            </div>
            {edit && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={edit.isActive} className="size-4 accent-[var(--primary)]" /> Active (accepts orders and QR scans)</label>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={pending}>{edit ? 'Save changes' : 'Add table & create QR'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={qr !== null} onOpenChange={(o) => !o && setQr(null)}>
        <DialogContent className="sm:max-w-md">
          {qr && <>
            <DialogHeader>
              <DialogTitle>{justCreated ? `${qr.name} is ready` : `${qr.name} QR code`}</DialogTitle>
              <DialogDescription>Guests scan this to see the menu and order to this table.</DialogDescription>
            </DialogHeader>
            <div className="mx-auto rounded-panel border border-border bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr.qr} alt={`QR code for ${qr.name}`} width={280} height={280} />
            </div>
            <p className="break-all text-center text-xs text-muted-foreground"><a href={qr.url} target="_blank" rel="noreferrer" className="underline">{qr.url}</a></p>
            <DialogFooter className="sm:justify-between">
              <Button variant="ghost" size="sm" onClick={() => regenerate(qr.id)} disabled={pending}><RefreshCw /> New code</Button>
              <div className="flex gap-2">
                <Button asChild variant="outline"><a href={`/api/tables/${qr.id}/qr?format=svg`}>SVG</a></Button>
                <Button asChild><a href={`/api/tables/${qr.id}/qr`}><Download /> PNG</a></Button>
              </div>
            </DialogFooter>
          </>}
        </DialogContent>
      </Dialog>

      <Dialog open={toDelete !== null} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {toDelete?.name}?</DialogTitle>
            <DialogDescription>Its QR code stops working. Past bills keep the table name.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Keep it</Button>
            <Button variant="destructive" onClick={remove} disabled={pending}>Remove table</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
