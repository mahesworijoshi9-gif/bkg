import { cn } from '@/lib/utils'

const tones = {
  new: 'bg-accent/25 text-foreground [&>i]:bg-accent',
  preparing: 'bg-primary/12 text-primary [&>i]:bg-primary',
  ready: 'bg-emerald-600/12 text-emerald-800 [&>i]:bg-emerald-600',
  served: 'bg-secondary text-muted-foreground [&>i]:bg-muted-foreground',
  cancelled: 'bg-destructive/10 text-destructive line-through [&>i]:bg-destructive',
  open: 'bg-primary/12 text-primary [&>i]:bg-primary',
  settled: 'bg-emerald-600/12 text-emerald-800 [&>i]:bg-emerald-600',
  free: 'bg-emerald-600/12 text-emerald-800 [&>i]:bg-emerald-600',
  occupied: 'bg-primary/12 text-primary [&>i]:bg-primary',
  inactive: 'bg-secondary text-muted-foreground [&>i]:bg-muted-foreground',
  qr: 'bg-accent/25 text-foreground [&>i]:bg-accent',
} as const

export type Tone = keyof typeof tones

export function StatusPill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold', tones[tone], className)}>
      <i className="size-1.5 rounded-full" aria-hidden="true" />{children}
    </span>
  )
}
