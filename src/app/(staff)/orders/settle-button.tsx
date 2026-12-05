'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { settleOrder } from '@/lib/actions/orders'
import { computeBill, formatNPR, toRupees } from '@/lib/money'
import type { PaymentMethod } from '@/lib/db/schema'
import { cn } from '@/lib/utils'
import { PAYMENT_LABEL } from '@/lib/format'
import { PaymentQr } from './payment-qr'

const METHODS: PaymentMethod[] = ['cash', 'card', 'fonepay', 'esewa', 'khalti', 'bank']
const field = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm font-normal'

export function SettleButton({ orderId, subtotal, rates }: {
  orderId: number
  subtotal: number
  rates: { vat: number; service: number }
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount')
  const [discountValue, setDiscountValue] = useState('')
  const [discountNote, setDiscountNote] = useState('')
  const [applyServiceCharge, setSvc] = useState(rates.service > 0)
  const [applyVat, setVat] = useState(rates.vat > 0)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [received, setReceived] = useState('')

  const bill = computeBill({
    subtotal,
    discountType,
    discountValue: Number(discountValue) || 0,
    serviceChargeRate: applyServiceCharge ? rates.service : 0,
    vatRate: applyVat ? rates.vat : 0,
  })
  const receivedPaisa = received === '' ? bill.total : Math.round(Number(received) * 100)
  const change = receivedPaisa - bill.total
  const short = method === 'cash' && change < 0

  function handleOpen(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    setOpen(true)
  }

  function submit() {
    start(async () => {
      const res = await settleOrder(orderId, {
        discountType, discountValue: Number(discountValue) || 0, discountNote,
        applyServiceCharge, applyVat, paymentMethod: method,
        amountReceived: method === 'cash' && received !== '' ? Number(received) : undefined,
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success('Bill settled')
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <>
      <Button size="sm" className="h-7 rounded-full px-3 text-xs" onClick={handleOpen}>
        <Receipt size={12} /> Settle
      </Button>

      <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
        <DialogContent className="sm:max-w-lg" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Settle bill</DialogTitle>
            <DialogDescription>Totals are re-checked on the server before the order is closed.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[55dvh] space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <label className="block text-sm font-semibold">Discount
                <input type="number" min={0} step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" className={field} />
              </label>
              <div className="mt-[26px] flex rounded-md border border-input">
                {(['amount', 'percent'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setDiscountType(t)} className={cn('min-h-11 px-3 text-sm font-semibold', discountType === t ? 'bg-primary text-primary-foreground' : '')}>
                    {t === 'amount' ? 'Rs' : '%'}
                  </button>
                ))}
              </div>
            </div>
            {Number(discountValue) > 0 && (
              <input value={discountNote} onChange={(e) => setDiscountNote(e.target.value)} maxLength={120} placeholder="Reason for discount (optional)" className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
            )}
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={applyServiceCharge} onChange={(e) => setSvc(e.target.checked)} disabled={rates.service <= 0} className="size-4 accent-[var(--primary)]" /> Service charge ({rates.service}%)</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={applyVat} onChange={(e) => setVat(e.target.checked)} disabled={rates.vat <= 0} className="size-4 accent-[var(--primary)]" /> VAT ({rates.vat}%)</label>
            </div>
            <dl className="space-y-1.5 rounded-panel bg-secondary/60 p-4 text-sm">
              <BillRow label="Subtotal" value={formatNPR(bill.subtotal)} />
              {bill.discount > 0 && <BillRow label="Discount" value={`− ${formatNPR(bill.discount)}`} />}
              {bill.serviceCharge > 0 && <BillRow label={`Service charge ${rates.service}%`} value={formatNPR(bill.serviceCharge)} />}
              {bill.vat > 0 && <BillRow label={`VAT ${rates.vat}%`} value={formatNPR(bill.vat)} />}
              <BillRow label="Total" value={formatNPR(bill.total)} strong />
            </dl>
            <fieldset>
              <legend className="text-sm font-semibold">Payment method</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {METHODS.map((m) => (
                  <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)}
                    className={cn('min-h-11 rounded-md border text-sm font-semibold', method === m ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary/40')}>
                    {PAYMENT_LABEL[m]}
                  </button>
                ))}
              </div>
            </fieldset>
            <PaymentQr method={method} />
            {method === 'cash' && (
              <div className="grid grid-cols-2 items-end gap-3">
                <label className="block text-sm font-semibold">Cash received (Rs)
                  <input type="number" min={0} step="0.01" value={received} onChange={(e) => setReceived(e.target.value)} placeholder={toRupees(bill.total)} className={field} />
                </label>
                <p className={cn('pb-2 text-right text-sm', short ? 'text-destructive' : '')}>
                  {short ? `Short by ${formatNPR(-change)}` : <>Change <strong className="font-display text-xl">{formatNPR(change)}</strong></>}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Back</Button>
            <Button disabled={pending || short} onClick={submit}>Confirm payment · {formatNPR(bill.total)}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function BillRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-3', strong && 'border-t border-border pt-2 font-display text-lg font-semibold')}>
      <dt className={cn(!strong && 'text-muted-foreground')}>{label}</dt>
      <dd className={cn(!strong && 'font-medium')}>{value}</dd>
    </div>
  )
}
