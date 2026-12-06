import 'server-only'
import { headers } from 'next/headers'
import QRCode from 'qrcode'

/**
 * Base URL encoded into QR codes. Always returns just the origin (no path).
 * Priority: APP_URL → VERCEL_URL → VERCEL_PROJECT_PRODUCTION_URL → request headers.
 *
 * Fix for Vercel: set APP_URL=https://yourdomain.com in Vercel project env vars.
 */
export async function appBaseUrl(): Promise<string> {
  // Try env vars in priority order. Use new URL().origin to strip any accidental
  // path that might have been stored in the env var (e.g. APP_URL ending in /login).
  const candidates = [
    process.env.APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
  ]
  for (const c of candidates) {
    if (!c) continue
    try { return new URL(c).origin } catch { /* invalid — keep trying */ }
  }
  // Local dev fallback: read the incoming request host header.
  // Split on '/' to discard any path a reverse-proxy might have appended.
  const h = await headers()
  const rawHost = (h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000').split('/')[0]
  const proto = h.get('x-forwarded-proto') ?? (rawHost.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${rawHost}`
}

export async function tableUrl(token: string) {
  return `${await appBaseUrl()}/t/${token}`
}

const QR_OPTS = { errorCorrectionLevel: 'M' as const, margin: 2, color: { dark: '#3b2414', light: '#ffffff' } }

export function qrDataUrl(text: string, width = 320) {
  return QRCode.toDataURL(text, { ...QR_OPTS, width })
}

export function qrSvg(text: string) {
  return QRCode.toString(text, { ...QR_OPTS, type: 'svg' })
}

export function qrPng(text: string, width = 800) {
  return QRCode.toBuffer(text, { ...QR_OPTS, width })
}
