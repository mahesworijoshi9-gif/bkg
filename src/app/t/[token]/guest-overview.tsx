'use client'

import { useState, useTransition } from 'react'
import { ArrowLeft, CheckCircle2, Clipboard, ClipboardCheck, Eye, EyeOff, Star, UtensilsCrossed, Wifi, BellRing, CreditCard } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StatusPill } from '@/components/status'
import { callWaiter, requestBill } from '@/lib/actions/guest-requests'
import { ITEM_STATUS_LABEL, PAYMENT_LABEL } from '@/lib/format'
import { formatNPR } from '@/lib/money'
import { GuestMenu } from './guest-menu'
import type { ItemStatus, PaymentMethod } from '@/lib/db/schema'

type Variant = { id: number; name: string; isVeg: boolean; price: number; discountPercent: number; isAvailable: boolean }
type Cat = { id: number; name: string; items: { id: number; name: string; description: string; price: number; isVeg: boolean; isAvailable: boolean; discountPercent: number; variants: Variant[] }[] }
type Current = { id: number; name: string; quantity: number; status: ItemStatus; unitPrice: number }

type Props = {
  token: string
  tableName: string
  canOrder: boolean
  menu: Cat[]
  current: Current[]
  wifiSsid: string
  wifiPassword: string
  wifiQr: string | null
  reviewUrl: string
}

type View = 'home' | 'menu' | 'wifi' | 'waiter' | 'bill'

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card / POS' },
  { value: 'fonepay', label: 'Fonepay QR' },
  { value: 'esewa', label: 'eSewa' },
  { value: 'khalti', label: 'Khalti' },
]

export function GuestOverview({ token, tableName, canOrder, menu, current, wifiSsid, wifiPassword, wifiQr, reviewUrl }: Props) {
  const [view, setView] = useState<View>('home')
  const [pending, start] = useTransition()
  const [waiterDone, setWaiterDone] = useState(false)
  const [billDone, setBillDone] = useState(false)
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod | null>(null)
  const [copied, setCopied] = useState<'ssid' | 'pass' | null>(null)
  const [showPass, setShowPass] = useState(false)

  const hasOrder = current.length > 0

  function copy(text: string, which: 'ssid' | 'pass') {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(which)
      setTimeout(() => setCopied(null), 2000)
    }).catch(() => toast.error('Could not copy'))
  }

  function handleCallWaiter() {
    start(async () => {
      const res = await callWaiter(token)
      if (!res.ok) return void toast.error(res.error)
      setWaiterDone(true)
    })
  }

  function handleRequestBill() {
    if (!selectedPayment) return
    start(async () => {
      const res = await requestBill(token, selectedPayment)
      if (!res.ok) return void toast.error(res.error)
      setBillDone(true)
    })
  }

  // ── Menu view ─────────────────────────────────────────────────────────────
  if (view === 'menu') {
    return (
      <div>
        <div className="sticky top-0 z-10 border-b border-border bg-card/95 px-4 py-2 backdrop-blur print:hidden">
          <div className="mx-auto max-w-2xl">
            <button type="button" onClick={() => setView('home')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft size={15} /> Back to table
            </button>
          </div>
        </div>
        <GuestMenu token={token} menu={menu} current={current} canOrder={canOrder} />
      </div>
    )
  }

  // ── WiFi view ─────────────────────────────────────────────────────────────
  if (view === 'wifi') {
    function revealAndCopy() {
      setShowPass(true)
      copy(wifiPassword, 'pass')
    }

    return (
      <div className="mx-auto max-w-md px-4 py-6 space-y-5">
        <button type="button" onClick={() => { setView('home'); setShowPass(false) }}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={15} /> Back
        </button>

        <div className="rounded-panel border border-border bg-card p-5 space-y-5">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            <Wifi size={20} /> WiFi
          </h2>

          {/* Network name */}
          <div className="rounded-md bg-secondary/60 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Network</p>
            <p className="mt-0.5 font-semibold">{wifiSsid}</p>
          </div>

          {/* QR — scan to connect automatically */}
          {wifiQr && (
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm font-medium">Scan to connect</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wifiQr} alt="WiFi QR code"
                className="size-52 rounded-xl border border-border bg-white p-3 shadow-sm" />
              <p className="text-xs text-muted-foreground text-center">
                Point your phone camera at the QR code — it connects automatically.
              </p>
            </div>
          )}

          {/* Divider */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex-1 border-t border-border" />
            or enter the password manually
            <span className="flex-1 border-t border-border" />
          </div>

          {/* Hidden password row */}
          <div className="flex items-center justify-between gap-3 rounded-md bg-secondary/60 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Password</p>
              <p className="mt-0.5 font-semibold tracking-widest">
                {showPass ? wifiPassword : '●●●●●●●●●●'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {/* Eye toggle — revealing auto-copies */}
              <button type="button" aria-label={showPass ? 'Hide password' : 'Show and copy password'}
                onClick={showPass ? () => setShowPass(false) : revealAndCopy}
                className="rounded-md p-2 hover:bg-secondary">
                {showPass ? <EyeOff size={18} className="text-muted-foreground" /> : <Eye size={18} className="text-primary" />}
              </button>
              {/* Manual copy button — only visible once revealed */}
              {showPass && (
                <button type="button" onClick={() => copy(wifiPassword, 'pass')} aria-label="Copy password"
                  className="rounded-md p-2 hover:bg-secondary">
                  {copied === 'pass'
                    ? <ClipboardCheck size={18} className="text-primary" />
                    : <Clipboard size={18} className="text-muted-foreground" />}
                </button>
              )}
            </div>
          </div>
          {copied === 'pass' && (
            <p className="text-center text-xs text-primary font-medium">Password copied to clipboard!</p>
          )}
        </div>
      </div>
    )
  }

  // ── Waiter view ───────────────────────────────────────────────────────────
  if (view === 'waiter') {
    return (
      <div className="mx-auto max-w-md px-4 py-6 space-y-5">
        <button type="button" onClick={() => setView('home')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={15} /> Back
        </button>
        <div className="rounded-panel border border-border bg-card p-6 text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
            <BellRing size={28} />
          </div>
          <h2 className="font-display text-2xl font-semibold">Call a Waiter</h2>
          {waiterDone ? (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-center gap-2 text-emerald-600">
                <CheckCircle2 size={20} />
                <p className="font-semibold">Request sent!</p>
              </div>
              <p className="text-sm text-muted-foreground">Someone will be with you shortly. Thank you for your patience.</p>
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted-foreground">Need help? Tap the button below and a staff member will come to your table.</p>
              <Button className="mt-5 h-12 w-full rounded-full text-base" disabled={pending} onClick={handleCallWaiter}>
                <BellRing /> Call Waiter
              </Button>
            </>
          )}
        </div>
      </div>
    )
  }

  // ── Bill view ─────────────────────────────────────────────────────────────
  if (view === 'bill') {
    return (
      <div className="mx-auto max-w-md px-4 py-6 space-y-5">
        <button type="button" onClick={() => setView('home')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={15} /> Back
        </button>
        <div className="rounded-panel border border-border bg-card p-6">
          <div className="mb-4 flex justify-center">
            <div className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
              <CreditCard size={28} />
            </div>
          </div>
          <h2 className="font-display text-center text-2xl font-semibold">Pay Your Bill</h2>
          {billDone ? (
            <div className="mt-5 space-y-3 text-center">
              <div className="flex items-center justify-center gap-2 text-emerald-600">
                <CheckCircle2 size={20} />
                <p className="font-semibold">Request sent!</p>
              </div>
              <p className="text-sm text-muted-foreground">
                You chose <strong>{selectedPayment ? PAYMENT_LABEL[selectedPayment] : ''}</strong>.
                Someone will come to settle your bill shortly.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-2 text-center text-sm text-muted-foreground">How would you like to pay?</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <button key={m.value} type="button"
                    onClick={() => setSelectedPayment(m.value)}
                    className={`rounded-panel border-2 px-4 py-3 text-sm font-semibold transition-colors ${selectedPayment === m.value ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:border-primary/50'}`}>
                    {m.label}
                  </button>
                ))}
              </div>
              <Button className="mt-4 h-12 w-full rounded-full text-base" disabled={pending || !selectedPayment} onClick={handleRequestBill}>
                Request Bill
              </Button>
            </>
          )}
        </div>
      </div>
    )
  }

  // ── Home view ─────────────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-md px-4 py-6 space-y-5">
      {/* Order progress */}
      {hasOrder && (
        <section className="rounded-panel border border-border bg-card p-4">
          <h2 className="font-display text-lg font-semibold">Your order progress</h2>
          <ul className="mt-2 divide-y divide-border">
            {current.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>{c.quantity}× {c.name}</span>
                <StatusPill tone={c.status}>{ITEM_STATUS_LABEL[c.status]}</StatusPill>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold">
            <span>So far (before charges)</span>
            <span>{formatNPR(current.reduce((s, c) => s + c.quantity * c.unitPrice, 0))}</span>
          </p>
        </section>
      )}

      {/* Action tiles */}
      <div className="grid grid-cols-2 gap-3">
        <Tile icon={<UtensilsCrossed size={24} />} label="Order Food" onClick={() => setView('menu')} highlight />
        {hasOrder && (
          <Tile icon={<CreditCard size={24} />} label="Pay Bill" onClick={() => setView('bill')} />
        )}
        <Tile icon={<BellRing size={24} />} label="Call Waiter" onClick={() => setView('waiter')} />
        {wifiSsid && (
          <Tile icon={<Wifi size={24} />} label="WiFi" onClick={() => { setShowPass(false); setView('wifi') }} />
        )}
        <a href={reviewUrl || 'https://search.google.com/local/writereview?placeid=ChIJgc1GgKwd6zkRRaZCsxsAG2k'}
          target="_blank" rel="noreferrer"
          className="flex flex-col items-center justify-center gap-2 rounded-panel border border-border bg-card p-5 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary">
          <Star size={24} />
          Write a Review
        </a>
      </div>

      {!canOrder && (
        <p className="rounded-panel bg-accent/20 p-4 text-sm">Ordering from the table is paused. Please ask our staff.</p>
      )}
    </div>
  )
}

function Tile({ icon, label, onClick, highlight }: { icon: React.ReactNode; label: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex flex-col items-center justify-center gap-2 rounded-panel border-2 p-5 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary ${highlight ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card'}`}>
      {icon}
      {label}
    </button>
  )
}
