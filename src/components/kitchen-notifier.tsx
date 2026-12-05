'use client'

import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

// ─── Module-level audio cache ──────────────────────────────────────────────────
// Lives outside React so it survives router.refresh() cycles and re-mounts.

let _audio: HTMLAudioElement | null = null
let _loading = false
let _ready = false

async function ensureAlertReady(): Promise<void> {
  if (_ready || _loading) return
  _loading = true
  try {
    const res = await fetch('/alert.mp3')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    const audio = new Audio(blobUrl)
    audio.preload = 'auto'
    await new Promise<void>((resolve, reject) => {
      audio.addEventListener('canplaythrough', () => resolve(), { once: true })
      audio.addEventListener('error', (e) => reject(e), { once: true })
      audio.load()
    })
    _audio = audio
    _ready = true
  } catch (err) {
    _loading = false
    console.warn('[KitchenNotifier] Could not cache alert sound:', err)
  }
}

function playAlert() {
  if (_audio && _ready) {
    _audio.currentTime = 0
    _audio.play().catch(() => {})
  } else {
    new Audio('/alert.mp3').play().catch(() => {})
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function KitchenNotifier({ latestItemId }: { latestItemId: number }) {
  const [mounted, setMounted] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission>('default')

  // Monotonic watermark — initialised to the current max ID on first render.
  // We NEVER decrease this, so processing old items can never reset the baseline
  // and cause duplicate/missed notifications.
  const highWaterMark = useRef(latestItemId)

  useEffect(() => {
    setMounted(true)
    if ('Notification' in window) {
      const perm = Notification.permission
      setPermission(perm)
      if (perm === 'granted') ensureAlertReady()
    }
  }, [])

  useEffect(() => {
    if (!mounted) return

    // Only act when new items have arrived (ID strictly higher than any seen before)
    if (latestItemId <= highWaterMark.current) return

    // Advance the watermark — never let it go backwards
    highWaterMark.current = latestItemId

    // ── 1. Sound — fires regardless of focus or permission ────────────────
    playAlert()

    if (permission !== 'granted') return

    // ── 2a. Page focused → in-page toast (browser suppresses popups when focused)
    if (document.hasFocus()) {
      toast.info('New kitchen order', {
        description: 'New items are waiting to be prepared.',
        duration: 5000,
      })
      return
    }

    // ── 2b. Page blurred → browser popup notification ─────────────────────
    try {
      const n = new Notification('New kitchen order', {
        body: 'New order items are waiting to be prepared.',
        icon: '/favicon.ico',
        tag: 'kitchen-order',
        // @ts-expect-error renotify valid but absent from some TS lib versions
        renotify: true,
      })
      n.onclick = () => { window.focus(); n.close() }
    } catch {}
  }, [latestItemId, permission, mounted])

  async function requestPermission() {
    if (!('Notification' in window)) return
    ensureAlertReady()
    const result = await Notification.requestPermission()
    setPermission(result)
  }

  if (!mounted || !('Notification' in window)) return null
  if (permission === 'denied') return null

  if (permission === 'granted') {
    return (
      <div className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <Bell size={13} /> Notifications on
      </div>
    )
  }

  return (
    <div className="mb-5 flex items-center justify-between gap-3 rounded-panel border border-border bg-card px-4 py-3">
      <div className="flex items-center gap-2 text-sm">
        <Bell size={16} className="shrink-0 text-muted-foreground" />
        <span>Enable notifications to get alerted when new orders arrive.</span>
      </div>
      <Button size="sm" onClick={requestPermission} className="shrink-0">Enable</Button>
    </div>
  )
}
