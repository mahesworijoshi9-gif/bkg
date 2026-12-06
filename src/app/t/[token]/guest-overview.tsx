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
  facebookUrl: string
  instagramUrl: string
  tiktokUrl: string
}

type View = 'home' | 'menu' | 'wifi' | 'waiter' | 'bill'

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card / POS' },
  { value: 'fonepay', label: 'Fonepay QR' },
  { value: 'esewa', label: 'eSewa' },
  { value: 'khalti', label: 'Khalti' },
]

export function GuestOverview({ token, tableName, canOrder, menu, current, wifiSsid, wifiPassword, wifiQr, reviewUrl, facebookUrl, instagramUrl, tiktokUrl }: Props) {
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

      {(facebookUrl || instagramUrl || tiktokUrl) && (
        <section className="rounded-panel border border-border bg-card p-5 text-center">
          <p className="mb-3 text-sm font-semibold text-muted-foreground">Follow us on</p>
          <div className="flex items-center justify-center gap-4">
            {facebookUrl && (
              <a href={facebookUrl} target="_blank" rel="noreferrer"
                className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-medium text-muted-foreground transition-colors hover:text-[#1877F2]"
                aria-label="Facebook">
                <FacebookIcon className="size-8" />
                Facebook
              </a>
            )}
            {instagramUrl && (
              <a href={instagramUrl} target="_blank" rel="noreferrer"
                className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-medium text-muted-foreground transition-colors hover:text-[#E1306C]"
                aria-label="Instagram">
                <InstagramIcon className="size-8" />
                Instagram
              </a>
            )}
            {tiktokUrl && (
              <a href={tiktokUrl} target="_blank" rel="noreferrer"
                className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                aria-label="TikTok">
                <TikTokIcon className="size-8" />
                TikTok
              </a>
            )}
          </div>
        </section>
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

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    </svg>
  )
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
    </svg>
  )
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.19 8.19 0 004.79 1.52V6.76a4.85 4.85 0 01-1.02-.07z" />
    </svg>
  )
}
