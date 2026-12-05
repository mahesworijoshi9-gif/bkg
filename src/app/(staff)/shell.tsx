'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ClipboardList, CookingPot, LayoutDashboard, LogOut, Menu, Plus, Settings2, Soup, Table2, UserRound, X } from 'lucide-react'
import Brand from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ThemeToggle } from '@/components/theme-toggle'
import { StaffNotifier } from '@/components/staff-notifier'
import { logout } from '@/app/login/actions'
import { cn } from '@/lib/utils'

const nav = [
  { href: '/dashboard', name: 'Overview', icon: LayoutDashboard },
  { href: '/orders', name: 'Orders', icon: ClipboardList },
  { href: '/kitchen', name: 'Kitchen', icon: Soup },
  { href: '/tables', name: 'Tables', icon: Table2 },
  { href: '/menu', name: 'Menu', icon: CookingPot },
  { href: '/settings', name: 'Settings', icon: Settings2 },
]

export function StaffShell({ children, user, restaurantName }: { children: React.ReactNode; user: string; restaurantName: string }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const current = nav.find((n) => pathname === n.href || pathname.startsWith(n.href + '/'))

  return (
    <div className="min-h-dvh bg-secondary/60 lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className={cn('fixed inset-y-0 left-0 z-40 w-64 border-r border-border bg-card lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-auto', open ? 'block' : 'hidden')}>
        <div className="flex min-h-16 items-center justify-between border-b border-border px-5">
          <Brand name={restaurantName} />
          <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-secondary lg:hidden" aria-label="Close navigation" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <div className="px-4 py-5">
          <Button asChild className="mb-5 h-11 w-full rounded-full"><Link href="/orders/new" onClick={() => setOpen(false)}><Plus /> New order</Link></Button>
          <p className="px-3 pb-3 font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Workspace</p>
          <nav aria-label="Workspace navigation" className="space-y-1">
            {nav.map(({ href, name, icon: Icon }) => {
              const active = current?.href === href
              return (
                <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
                  className={cn('flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors',
                    active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}>
                  <Icon size={18} strokeWidth={2} aria-hidden="true" />{name}
                </Link>
              )
            })}
          </nav>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-20 flex min-h-16 items-center justify-between border-b border-border bg-card/95 px-gutter backdrop-blur">
          <div className="flex items-center gap-3">
            <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-secondary lg:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu size={20} /></button>
            <div className="text-sm text-muted-foreground">Workspace <span className="mx-2">/</span><span className="font-semibold text-foreground">{current?.name ?? 'Overview'}</span></div>
          </div>
          <div className="flex items-center gap-1">
            <StaffNotifier />
            <div className="hidden items-center gap-2 sm:flex">
              <span className="grid size-9 place-items-center rounded-full bg-secondary text-primary"><UserRound size={17} aria-hidden="true" /></span>
              <span className="text-sm font-medium">{user}</span>
            </div>
            <ThemeToggle />
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" className="min-h-11 gap-2 px-3 text-sm"><LogOut size={16} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span></Button>
              </DialogTrigger>
              <DialogContent showCloseButton={false} className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>Sign out?</DialogTitle>
                  <DialogDescription>You will be returned to the login page.</DialogDescription>
                </DialogHeader>
                <DialogFooter showCloseButton>
                  <form action={logout} className="contents">
                    <Button type="submit" variant="destructive">Sign out</Button>
                  </form>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-gutter py-7 md:py-9">{children}</main>
      </div>
    </div>
  )
}
