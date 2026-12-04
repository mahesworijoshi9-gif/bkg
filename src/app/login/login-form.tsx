'use client'

import { useActionState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { login, type LoginState } from './actions'

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {})
  return (
    <form action={action} className="mt-7 space-y-5">
      <input type="hidden" name="next" value={next ?? ''} />
      <div>
        <label htmlFor="username" className="mb-2 block text-sm font-semibold">Username</label>
        <input id="username" name="username" key={state.username ?? ''} defaultValue={state.username} autoComplete="username" required autoFocus
          className="min-h-12 w-full rounded-md border border-input bg-background px-3" />
      </div>
      <div>
        <label htmlFor="password" className="mb-2 block text-sm font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          className="min-h-12 w-full rounded-md border border-input bg-background px-3" />
      </div>
      {state.error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending} className="h-12 w-full rounded-full text-base">
        {pending && <Loader2 className="animate-spin" />} Sign in
      </Button>
    </form>
  )
}
