'use server'

import { redirect } from 'next/navigation'
import { checkCredentials, createSession, destroySession } from '@/lib/auth'

export type LoginState = { error?: string; username?: string }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get('username') ?? '')
  const password = String(formData.get('password') ?? '')
  const next = String(formData.get('next') ?? '')

  if (!username || !password) return { error: 'Enter your username and password.', username }

  let ok = false
  try {
    ok = checkCredentials(username, password)
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Sign-in is not configured.', username }
  }
  if (!ok) {
    await new Promise((r) => setTimeout(r, 600)) // slow down guessing
    return { error: 'That username and password do not match.', username }
  }

  await createSession(username.trim())
  // Only allow same-site relative redirects.
  redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard')
}

export async function logout() {
  await destroySession()
  redirect('/login')
}
