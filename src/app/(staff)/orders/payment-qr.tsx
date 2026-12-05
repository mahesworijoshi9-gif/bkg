'use client'

const QR_METHODS = ['khalti', 'fonepay', 'esewa'] as const
type QrMethod = (typeof QR_METHODS)[number]

const CONFIG: Record<QrMethod, { label: string; file: string; accent: string; bg: string }> = {
  esewa:   { label: 'eSewa',   file: '/qr-esewa.png',   accent: '#60bb46', bg: '#f0faf0' },
  khalti:  { label: 'Khalti',  file: '/qr-khalti.png',  accent: '#5c2d91', bg: '#f5f0fb' },
  fonepay: { label: 'Fonepay', file: '/qr-fonepay.png', accent: '#e2231a', bg: '#fdf2f2' },
}

export function PaymentQr({ method }: { method: string }) {
  if (!(QR_METHODS as readonly string[]).includes(method)) return null

  const { label, file, accent, bg } = CONFIG[method as QrMethod]

  return (
    <div
      className="flex flex-col items-center gap-3 rounded-panel border py-5"
      style={{ borderColor: accent, backgroundColor: bg }}
    >
      <p className="text-sm font-bold" style={{ color: accent }}>{label}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={file}
        alt={`${label} merchant QR`}
        width={200}
        height={200}
        className="rounded-lg shadow-sm"
      />
      <p className="text-xs text-muted-foreground">Show this to the customer to scan and pay</p>
    </div>
  )
}
