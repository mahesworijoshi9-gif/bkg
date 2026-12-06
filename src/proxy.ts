import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE, verifySession } from '@/lib/session'

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value)

  if (pathname === '/login' && session) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }
  if (session) return NextResponse.next()

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const login = new URL('/login', request.url)
  if (pathname !== '/') login.searchParams.set('next', pathname + search)
  return NextResponse.redirect(login)
}

export default proxy

export const config = {
  // The middleware only runs on staff routes. Guest QR pages (/t/*), login, and
  // static assets are excluded so they are NEVER touched by auth logic —
  // regardless of Edge Runtime differences between local dev and Vercel.
  matcher: ['/((?!t/|login|_next/static|_next/image|favicon\\.ico|icon\\.svg|robots\\.txt).*)'],
}

