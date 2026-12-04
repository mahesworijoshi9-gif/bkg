import Link from 'next/link'
import { Soup } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function Brand({ compact = false, inverted = false, href = '/dashboard', name = 'Baje Khaja Ghar' }: {
  compact?: boolean; inverted?: boolean; href?: string; name?: string
}) {
  return (
    <Link href={href} className={cn('inline-flex min-h-11 items-center gap-3 rounded-md', inverted ? 'text-primary-foreground' : 'text-foreground')} aria-label={`${name} home`}>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', inverted ? 'bg-primary-foreground text-primary' : 'bg-primary text-primary-foreground')}>
        <Soup size={21} strokeWidth={2} aria-hidden="true" />
      </span>
      {!compact && <span className="font-display text-lg font-semibold leading-tight tracking-tight">{name}</span>}
    </Link>
  )
}
