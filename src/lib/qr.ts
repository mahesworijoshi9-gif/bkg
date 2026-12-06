import 'server-only'
import { headers } from 'next/headers'
import QRCode from 'qrcode'

/**
 * Base URL encoded into printed QR codes.
 * Priority: APP_URL env var → VERCEL_URL (auto-set by Vercel) → request headers.
 * Set APP_URL in Vercel project settings to lock QR codes to your custom domain.
 */
export async function appBaseUrl() {
  // Explicit override — use this in Vercel project settings for your custom domain.
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '')
  // Vercel sets VERCEL_URL automatically on every deployment (no trailing slash, no protocol).
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  // Legacy/alternative Vercel env var.
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  // Local dev fallback: derive from the incoming request headers.
  // Strip any path that a reverse-proxy might have appended to the host header.
  const h = await headers()
  const rawHost = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const host = rawHost.split('/')[0]
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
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
