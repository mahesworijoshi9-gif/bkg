import 'server-only'
import { createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession, type Session } from './session'

function digest(value: string) {
  return createHash('sha256').update(value, 'utf8').digest()
}

/** Constant-time comparison against the credentials in the environment. */
export function checkCredentials(username: string, password: string) {
  const expectedUser = process.env.ADMIN_USERNAME
  const expectedPass = process.env.ADMIN_PASSWORD
  if (!expectedUser || !expectedPass) {
    throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD must be set in the environment.')
  }
  const userOk = timingSafeEqual(digest(username.trim()), digest(expectedUser))
  const passOk = timingSafeEqual(digest(password), digest(expectedPass))
  return userOk && passOk
}

export async function createSession(username: string) {
  const token = await signSession({ sub: username, role: 'admin' })
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export async function destroySession() {
  const jar = await cookies()
  jar.delete(SESSION_COOKIE)
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies()
  return verifySession(jar.get(SESSION_COOKIE)?.value)
}

/** For pages: redirect to login when signed out. */
export async function requireSession() {
  const session = await getSession()
  if (!session) redirect('/login')
  return session
}

/** For server actions: throw instead of redirecting so the caller sees an error. */
export async function assertSession() {
  const session = await getSession()
  if (!session) throw new Error('Your session has expired. Please sign in again.')
  return session
}
