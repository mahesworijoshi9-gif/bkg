import type { Metadata } from 'next'
import { LockKeyhole } from 'lucide-react'
import Brand from '@/components/brand'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Staff sign in' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return (
    <main className="grid min-h-dvh bg-secondary md:grid-cols-2">
      <section className="flex flex-col justify-between bg-primary px-gutter py-7 text-primary-foreground md:min-h-dvh md:px-12 md:py-10">
        <Brand inverted />
        <div className="max-w-lg py-12">
          <p className="font-label text-sm font-semibold uppercase tracking-[0.15em]">Staff area</p>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">A familiar welcome, behind the counter.</h1>
          <p className="mt-5 max-w-md text-base opacity-90">Take orders, run the kitchen board and settle bills from one workspace.</p>
        </div>
        <p className="text-sm opacity-80">Baje Khaja Ghar · Order management</p>
      </section>
      <section className="grid place-items-center px-gutter py-12">
        <div className="w-full max-w-md rounded-panel bg-card p-6 shadow-raised sm:p-9">
          <span className="grid size-12 place-items-center rounded-full bg-secondary text-primary"><LockKeyhole size={22} aria-hidden="true" /></span>
          <h2 className="mt-6 font-display text-3xl font-semibold">Staff sign in</h2>
          <p className="mt-2 text-sm text-muted-foreground">Use the staff account set by the owner.</p>
          <LoginForm next={next} />
        </div>
      </section>
    </main>
  )
}
