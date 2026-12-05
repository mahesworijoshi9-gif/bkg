'use client'

import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

// ─── AudioContext-based audio (survives re-mounts) ────────────────────────────
// HTMLAudioElement.play() from an effect is blocked by mobile autoplay policy.
// AudioContext stays unlocked for the whole session after one user gesture.

let _ctx: AudioContext | null = null
let _buffer: AudioBuffer | null = null

async function setupAudio(): Promise<void> {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!_ctx) _ctx = new Ctx()
    if (_ctx.state === 'suspended') await _ctx.resume()
    if (!_buffer) {
      const res = await fetch('/alert.mp3')
      const raw = await res.arrayBuffer()
      _buffer = await _ctx.decodeAudioData(raw)
    }
  } catch (err) {
    console.warn('[KitchenNotifier] Audio setup failed:', err)
  }
}

function playAlert(): void {
  if (!_ctx || !_buffer) return
  const play = () => {
    try {
      const src = _ctx!.createBufferSource()
      src.buffer = _buffer!
      src.connect(_ctx!.destination)
      src.start(0)
    } catch {}
  }
  if (_ctx.state === 'running') {
    play()
  } else {
    // Last-ditch resume attempt — succeeds if the context was merely suspended,
    // fails silently if the browser demands a fresh gesture.
    _ctx.resume().then(play).catch(() => {})
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'kitchen-alerts-enabled'

export function KitchenNotifier({ latestItemId }: { latestItemId: number }) {
  const [mounted, setMounted] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const highWaterMark = useRef(latestItemId)

  const hasNotifAPI = typeof window !== 'undefined' && 'Notification' in window

  useEffect(() => {
    setMounted(true)
    const stored = localStorage.getItem(STORAGE_KEY) === 'true'
    setEnabled(stored)
    if (hasNotifAPI) setPermission(Notification.permission)

    if (stored) {
      // Unlock audio on the very first interaction after page load so that
      // programmatic play() calls work without a fresh gesture each time.
      const unlock = () => { setupAudio() }
      document.addEventListener('click', unlock, { once: true, passive: true })
      document.addEventListener('touchstart', unlock, { once: true, passive: true })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mounted || !enabled) return
    if (latestItemId <= highWaterMark.current) return
    highWaterMark.current = latestItemId

    // Sound — works on mobile once the AudioContext is unlocked
    playAlert()

    // Always show an in-app toast so something is visible even when
    // browser notifications are unsupported or the page is in focus.
    toast.info('New order arrived', {
      description: 'New items are waiting to be prepared.',
      duration: 6000,
    })

    // Browser popup — only when the API exists, permission granted, and page is blurred
    if (hasNotifAPI && permission === 'granted' && !document.hasFocus()) {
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
    }
  }, [latestItemId, enabled, permission, mounted]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleEnable() {
    // Called during a user gesture — the ideal moment to unlock AudioContext.
    await setupAudio()
    localStorage.setItem(STORAGE_KEY, 'true')
    setEnabled(true)

    if (hasNotifAPI && Notification.permission !== 'denied') {
      const result = await Notification.requestPermission()
      setPermission(result)
    }
  }

  if (!mounted) return null

  if (enabled) {
    return (
      <div className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
        <Bell size={13} /> Alerts on
      </div>
    )
  }

  return (
    <div className="mb-5 flex items-center justify-between gap-3 rounded-panel border border-border bg-card px-4 py-3">
      <div className="flex items-center gap-2 text-sm">
        <Bell size={16} className="shrink-0 text-muted-foreground" />
        <span>Enable sound alerts for new orders.</span>
      </div>
      <Button size="sm" onClick={handleEnable} className="shrink-0">Enable</Button>
    </div>
  )
}
