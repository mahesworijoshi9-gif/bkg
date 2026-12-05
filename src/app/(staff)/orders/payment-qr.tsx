'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

const QR_METHODS = ['khalti', 'fonepay', 'esewa'] as const
type QrMethod = (typeof QR_METHODS)[number]

const LABEL: Record<QrMethod, string> = { khalti: 'Khalti', fonepay: 'Fonepay', esewa: 'eSewa' }

export function PaymentQr({ method }: { method: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const isQrMethod = (QR_METHODS as readonly string[]).includes(method)

  useEffect(() => {
    if (!isQrMethod) { setDataUrl(null); return }
    QRCode.toDataURL(`Pay via ${LABEL[method as QrMethod]}`, {
      errorCorrectionLevel: 'M', margin: 2,
      color: { dark: '#3b2414', light: '#ffffff' }, width: 220,
    }).then(setDataUrl)
  }, [method, isQrMethod])

  if (!isQrMethod || !dataUrl) return null

  return (
    <div className="flex flex-col items-center gap-2 rounded-panel border border-border bg-secondary/40 py-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dataUrl} alt={`${LABEL[method as QrMethod]} payment QR`} width={220} height={220} className="rounded" />
      <p className="text-sm font-semibold">{LABEL[method as QrMethod]}</p>
      <p className="text-xs text-muted-foreground">Show this to the customer to scan and pay</p>
    </div>
  )
}
