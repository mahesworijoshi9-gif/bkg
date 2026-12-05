'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, BellRing, CheckCheck, CreditCard, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { listGuestRequests, resolveRequest } from '@/lib/actions/requests'
import { PAYMENT_LABEL } from '@/lib/format'
import type { GuestRequest } from '@/lib/db/schema'

// ── Audio (AudioContext approach — same as kitchen-notifier) ───────────────────
let _ctx: AudioContext | null = null
let _buffer: AudioBuffer | null = null

async function setupAlert2(): Promise<void> {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!_ctx) _ctx = new Ctx()
    if (_ctx.state === 'suspended') await _ctx.resume()
    if (!_buffer) {
      const res = await fetch('/alert%202.mp3')
      const raw = await res.arrayBuffer()
      _buffer = await _ctx.decodeAudioData(raw)
    }
  } catch (err) {
    console.warn('[StaffNotifier] Audio setup failed:', err)
  }
}

function playAlert2(): void {
  if (!_ctx || !_buffer) return
  const play = () => {
    try {
      const src = _ctx!.createBufferSource()
      src.buffer = _buffer!
      src.connect(_ctx!.destination)
      src.start(0)
    } catch {}
  }
  if (_ctx.state === 'running') play()
  else _ctx.resume().then(play).catch(() => {})
}

// ─── Component ────────────────────────────────────────────────────────────────

export function StaffNotifier() {
  const [requests, setRequests] = useState<GuestRequest[]>([])
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const prevCount = useRef(0)
  const panelRef = useRef<HTMLDivElement>(null)

  async function refresh() {
    const res = await listGuestRequests()
    if (!res.ok) return
    const next = res.data
    if (next.length > prevCount.current) {
      playAlert2()
      if (!open) toast.info(`${next.length - prevCount.current} new guest request${next.length - prevCount.current > 1 ? 's' : ''}`, { duration: 4000 })
    }
    prevCount.current = next.length
    setRequests(next)
  }

  useEffect(() => {
    // Unlock audio on first interaction
    const unlock = () => setupAlert2()
    document.addEventListener('click', unlock, { once: true, passive: true })
    document.addEventListener('touchstart', unlock, { once: true, passive: true })

    refresh()
    const id = setInterval(refresh, 6000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Close panel on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  async function resolve(id: number) {
    setPending(true)
    const res = await resolveRequest(id)
    setPending(false)
    if (!res.ok) return void toast.error(res.error)
    setRequests((prev) => prev.filter((r) => r.id !== id))
    prevCount.current = Math.max(0, prevCount.current - 1)
  }

  const count = requests.length

  return (
    <div className="relative" ref={panelRef}>
      <button type="button" aria-label={`Guest requests${count > 0 ? ` (${count})` : ''}`}
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-11 place-items-center rounded-md hover:bg-secondary">
        {count > 0 ? <BellRing size={18} className="text-primary" /> : <Bell size={18} />}
        {count > 0 && (
          <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-panel border border-border bg-card shadow-raised">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="font-semibold text-sm">Guest Requests</h3>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-secondary"><X size={14} /></button>
          </div>

          {requests.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
              <CheckCheck size={24} />
              <p>No pending requests</p>
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto">
              {requests.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                  <div className={`mt-0.5 shrink-0 rounded-full p-1.5 ${r.type === 'waiter_call' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                    {r.type === 'waiter_call' ? <BellRing size={14} /> : <CreditCard size={14} />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">{r.tableName}</p>
                    <p className="text-muted-foreground">
                      {r.type === 'waiter_call'
                        ? 'Calling a waiter'
                        : `Wants to pay · ${r.paymentMethod ? PAYMENT_LABEL[r.paymentMethod] : 'Method not specified'}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    {r.type === 'bill_request' && r.orderId && (
                      <Button asChild size="sm" className="h-7 px-2 text-xs"
                        onClick={() => { resolve(r.id); setOpen(false) }}>
                        <Link href={`/orders/${r.orderId}?settle=1${r.paymentMethod ? `&method=${r.paymentMethod}` : ''}`}>
                          Settle
                        </Link>
                      </Button>
                    )}
                    <Button size="sm" variant="outline" disabled={pending} className="h-7 px-2 text-xs"
                      onClick={() => resolve(r.id)}>
                      {r.type === 'waiter_call' ? 'Dismiss' : 'Done'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
