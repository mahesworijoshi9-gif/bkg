import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-gutter text-center">
      <div>
        <p className="font-label text-xs uppercase tracking-[0.16em] text-muted-foreground">404</p>
        <h1 className="mt-3 text-3xl md:text-4xl">This page does not exist</h1>
        <p className="mx-auto mt-3 max-w-prose text-muted-foreground">The address may be mistyped, or the record may have been removed.</p>
        <Button asChild className="mt-8"><Link href="/dashboard">Back to workspace</Link></Button>
      </div>
    </main>
  )
}
