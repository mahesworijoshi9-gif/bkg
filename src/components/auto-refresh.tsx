'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Re-fetches server data on an interval while the tab is visible, so screens stay live without websockets. */
export function AutoRefresh({ ms = 5000 }: { ms?: number }) {
  const router = useRouter()
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') router.refresh() }
    const id = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [router, ms])
  return null
}
