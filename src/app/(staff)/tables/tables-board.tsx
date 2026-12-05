'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Download, Pencil, Plus, QrCode, RefreshCw, Search, Trash2, Users, X } from 'lucide-react'
import { StatusPill } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { createOrder } from '@/lib/actions/orders'
import { createTable, createTablesBulk, deleteTable, getTableQr, regenerateTableQr, updateTable } from '@/lib/actions/tables'
import { elapsedLabel } from '@/lib/format'
import { formatNPR, orderCode } from '@/lib/money'
import { cn } from '@/lib/utils'
import { DeleteConfirmDialog } from '@/components/delete-confirm-dialog'

type Row = {
  id: number; name: string; seats: number; area: string; isActive: boolean
  openOrder: { id: number; subtotal: number; items: number; ready: number; pending: number; createdAt: string; guestCount: number } | null
}
type Qr = { id: number; name: string; url: string; qr: string }

const field = 'min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm'

function nextStartFor(prefix: string, tables: Row[]): number {
  const escaped = prefix.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`^${escaped} (\\d+)$`)
  const nums = tables.flatMap((t) => { const m = t.name.match(pattern); return m ? [parseInt(m[1], 10)] : [] })
  return nums.length ? Math.max(...nums) + 1 : 1
}

export function TablesBoard({ tables }: { tables: Row[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [qr, setQr] = useState<Qr | null>(null)
  const [justCreated, setJustCreated] = useState(false)
  const [toDelete, setToDelete] = useState<Row | null>(null)
  const [newQty, setNewQty] = useState(1)
  const [livePrefix, setLivePrefix] = useState('')
  const [tableQ, setTableQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'free' | 'occupied' | 'inactive'>('all')

  const filteredTables = tables.filter((t) => {
    if (tableQ && !`${t.name} ${t.area}`.toLowerCase().includes(tableQ.toLowerCase())) return false
    if (statusFilter === 'free') return t.isActive && !t.openOrder
    if (statusFilter === 'occupied') return t.isActive && !!t.openOrder
    if (statusFilter === 'inactive') return !t.isActive
    return true
  })

  useEffect(() => {
    if (editing === 'new') {
      const defaultName = tables.length === 0 ? 'Table' : `Table`
      setNewQty(1)
      setLivePrefix(defaultName)
    }
  }, [editing]) // tables.length intentionally excluded — only reset on open

  const autoStart = nextStartFor(livePrefix, tables)

  function save(form: FormData) {
    const name = String(form.get('name'))
    const seats = Number(form.get('seats'))
    const area = String(form.get('area') ?? '')
    start(async () => {
      if (editing === 'new') {
        if (newQty > 1) {
          const startingNumber = Number(form.get('startingNumber') ?? autoStart)
          const res = await createTablesBulk({ namePrefix: name, quantity: newQty, startingNumber, seats, area })
          if (!res.ok) return void toast.error(res.error)
          toast.success(`${res.data} tables added — print their QR codes from the button above`)
          setEditing(null)
        } else {
          const res = await createTable({ name, seats, area })
          if (!res.ok) return void toast.error(res.error)
          toast.success(`${res.data.name} added — its QR code is ready`)
          setEditing(null)
          setJustCreated(true)
          setQr(res.data)
        }
      } else if (editing) {
        const res = await updateTable(editing.id, { name, seats, area, isActive: form.get('isActive') === 'on' })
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
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 h-11 max-w-xs flex-1 sm:flex-none sm:w-64">
          <Search size={15} className="shrink-0 text-muted-foreground" />
          <input value={tableQ} onChange={(e) => setTableQ(e.target.value)} placeholder="Search tables…" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          {tableQ && <button type="button" onClick={() => setTableQ('')} className="text-muted-foreground hover:text-foreground"><X size={14} /></button>}
        </div>
        <nav className="flex gap-1" aria-label="Table status filter">
          {(['all', 'free', 'occupied', 'inactive'] as const).map((f) => (
            <button key={f} type="button" onClick={() => setStatusFilter(f)}
              className={cn('min-h-9 rounded-md px-3 text-sm font-medium capitalize', statusFilter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary')}>
              {f}
            </button>
          ))}
        </nav>
      </div>
      {filteredTables.length === 0 && (tableQ || statusFilter !== 'all') && (
        <p className="mt-4 text-sm text-muted-foreground">No tables match the current filter.</p>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {filteredTables.map((t) => (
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
        {!tableQ && (
          <button type="button" onClick={() => setEditing('new')}
            className="grid min-h-52 place-items-center rounded-panel border-2 border-dashed border-border bg-card/50 p-5 text-muted-foreground transition-colors hover:border-primary hover:text-primary">
            <span className="flex flex-col items-center gap-2 font-semibold"><Plus size={24} /> Add table</span>
          </button>
        )}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit ? `Edit ${edit.name}` : 'Add tables'}</DialogTitle>
            <DialogDescription>
              {edit ? 'Changes apply straight away.' : 'Set a quantity greater than 1 to add multiple tables at once — each gets its own QR code.'}
            </DialogDescription>
          </DialogHeader>
          <form action={save} className="space-y-4" key={edit?.id ?? 'new'}>
            {edit ? (
              <>
                <label className="block text-sm font-semibold">Name<input name="name" required maxLength={40} defaultValue={edit.name} className={`${field} mt-1.5 font-normal`} /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-semibold">Seats<input name="seats" type="number" min={1} max={50} required defaultValue={edit.seats} className={`${field} mt-1.5 font-normal`} /></label>
                  <label className="block text-sm font-semibold">Area <span className="font-normal text-muted-foreground">(optional)</span><input name="area" maxLength={40} defaultValue={edit.area} placeholder="Main hall, Terrace…" className={`${field} mt-1.5 font-normal`} /></label>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={edit.isActive} className="size-4 accent-[var(--primary)]" /> Active (accepts orders and QR scans)</label>
              </>
            ) : (
              <>
                <label className="block text-sm font-semibold">
                  {newQty > 1 ? 'Name prefix' : 'Name'}
                  <input name="name" required maxLength={38} value={livePrefix} onChange={(e) => setLivePrefix(e.target.value)} className={`${field} mt-1.5 font-normal`} />
                  {newQty > 1 && <span className="mt-1 block text-xs font-normal text-muted-foreground">Tables will be named &ldquo;{livePrefix || '…'} 1&rdquo;, &ldquo;{livePrefix || '…'} 2&rdquo;, etc.</span>}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-semibold">
                    Quantity
                    <input name="quantity" type="number" min={1} max={50} required value={newQty} onChange={(e) => setNewQty(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className={`${field} mt-1.5 font-normal`} />
                  </label>
                  {newQty > 1 && (
                    <label className="block text-sm font-semibold">
                      Starting from
                      <input name="startingNumber" type="number" min={1} required defaultValue={autoStart} key={`${livePrefix}-${autoStart}`} className={`${field} mt-1.5 font-normal`} />
                    </label>
                  )}
                </div>
                {newQty > 1 && (
                  <p className="rounded-md bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
                    Creates <strong className="text-foreground">{newQty}</strong> tables: <strong className="text-foreground">{livePrefix || '…'} {autoStart}</strong> → <strong className="text-foreground">{livePrefix || '…'} {autoStart + newQty - 1}</strong>
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-semibold">Seats<input name="seats" type="number" min={1} max={50} required defaultValue={4} className={`${field} mt-1.5 font-normal`} /></label>
                  <label className="block text-sm font-semibold">Area <span className="font-normal text-muted-foreground">(optional)</span><input name="area" maxLength={40} defaultValue="" placeholder="Main hall, Terrace…" className={`${field} mt-1.5 font-normal`} /></label>
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={pending}>
                {edit ? 'Save changes' : newQty > 1 ? `Add ${newQty} tables & create QRs` : 'Add table & create QR'}
              </Button>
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

      <DeleteConfirmDialog
        open={toDelete !== null}
        title={`Remove ${toDelete?.name}?`}
        description="Its QR code stops working. Past bills keep the table name."
        pending={pending}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
      />
    </>
  )
}
