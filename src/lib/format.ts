export const TIME_ZONE = process.env.NEXT_PUBLIC_TIME_ZONE || 'Asia/Kathmandu'

export function formatTime(d: Date | string) {
  return new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE })
}

export function formatDateTime(d: Date | string) {
  return new Date(d).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE,
  })
}

export function minutesSince(d: Date | string, now = Date.now()) {
  return Math.max(0, Math.floor((now - new Date(d).getTime()) / 60000))
}

export function elapsedLabel(d: Date | string, now = Date.now()) {
  const m = minutesSince(d, now)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h} h ${m % 60} min`
}

export const ITEM_STATUS_LABEL = {
  new: 'New', preparing: 'Preparing', ready: 'Ready', served: 'Served', cancelled: 'Cancelled',
} as const

export const PAYMENT_LABEL = {
  cash: 'Cash', card: 'Card', fonepay: 'Fonepay QR', esewa: 'eSewa', khalti: 'Khalti', bank: 'Bank transfer',
} as const
