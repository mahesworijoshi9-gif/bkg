import 'server-only'
import { headers } from 'next/headers'
import QRCode from 'qrcode'

/**
 * Base URL encoded into printed QR codes. Set APP_URL in production so codes
 * always point at your real domain, not a preview deployment.
 */
export async function appBaseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '')
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  const h = await headers()
  // Some reverse-proxies (or Vercel's edge layer) append the request path to
  // x-forwarded-host. Strip everything from the first '/' onward so we get only
  // the host:port and never produce URLs like "domain.com/login/t/token".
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
