import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { requireSession } from '@/lib/auth'
import { formatDateTime, PAYMENT_LABEL } from '@/lib/format'
import { computeBill, formatNPR, orderCode } from '@/lib/money'
import { getOrder, getSettings } from '@/lib/queries'
import { PrintButton } from '../../print-button'

export const metadata = { title: 'Receipt' }

export default async function ReceiptPage({ params }: PageProps<'/print/receipt/[id]'>) {
  await connection()
  await requireSession()
  const order = await getOrder(Number((await params).id))
  if (!order) notFound()
  const s = await getSettings()
  const lines = order.items.filter((i) => i.status !== 'cancelled')
  const settled = order.status === 'settled'
  // An open order prints as a pre-bill with the default charges applied.
  const bill = settled ? order : computeBill({
    subtotal: order.runningSubtotal, discountType: 'amount', discountValue: 0,
    serviceChargeRate: Number(s.serviceChargeRate), vatRate: Number(s.vatRate),
  })

  return (
    <main className="min-h-dvh bg-secondary/60 py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex w-[80mm] justify-end"><PrintButton label={settled ? 'Print receipt' : 'Print pre-bill'} /></div>
      <article className="mx-auto w-[80mm] bg-white p-4 font-mono text-[12px] leading-snug text-black shadow-raised print:shadow-none">
        <header className="text-center">
          <p className="font-sans text-base font-bold">{s.restaurantName}</p>
          {s.address && <p>{s.address}</p>}
          {s.phone && <p>Tel: {s.phone}</p>}
          {s.panNumber && <p>{s.taxNumberType === 'vat' ? 'VAT' : 'PAN'}: {s.panNumber}</p>}
          <p className="mt-2 font-bold">{settled ? 'INVOICE' : order.status === 'cancelled' ? 'CANCELLED' : 'PRE-BILL (not a tax invoice)'}</p>
        </header>
        <div className="my-2 border-y border-dashed border-black py-1.5">
          <p className="flex justify-between"><span>Bill: {orderCode(order.id)}</span><span>{order.type === 'takeaway' ? 'Takeaway' : order.tableName}</span></p>
          <p>Date: {formatDateTime(order.settledAt ?? new Date())}</p>
          {order.customerName && <p>Guest: {order.customerName}</p>}
        </div>
        <table className="w-full">
          <thead><tr className="border-b border-dashed border-black"><th className="text-left font-normal">Item</th><th className="text-right font-normal">Qty</th><th className="text-right font-normal">Amount</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="pr-1">
                  {l.name}{l.variantName ? ` (${l.variantName})` : ''}
                  {l.discountPercent > 0 ? (
                    <span className="block text-[10px]">
                      <span className="line-through opacity-60">@ {formatNPR(l.originalUnitPrice)}</span>
                      {' '}<span>@ {formatNPR(l.unitPrice)} ({l.discountPercent}% off)</span>
                    </span>
                  ) : (
                    <span className="block text-[10px]">@ {formatNPR(l.unitPrice)}</span>
                  )}
                </td>
                <td className="text-right align-top">{l.quantity}</td>
                <td className="text-right align-top">{formatNPR(l.quantity * l.unitPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-2 space-y-0.5 border-t border-dashed border-black pt-1.5">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNPR(bill.subtotal)}</dd></div>
          {bill.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>− {formatNPR(bill.discount)}</dd></div>}
          {bill.serviceCharge > 0 && <div className="flex justify-between"><dt>Service charge</dt><dd>{formatNPR(bill.serviceCharge)}</dd></div>}
          {bill.vat > 0 && <div className="flex justify-between"><dt>VAT</dt><dd>{formatNPR(bill.vat)}</dd></div>}
          <div className="flex justify-between border-t border-black pt-1 text-sm font-bold"><dt>TOTAL</dt><dd>{formatNPR(bill.total)}</dd></div>
          {settled && <>
            <div className="flex justify-between"><dt>Paid ({order.paymentMethod ? PAYMENT_LABEL[order.paymentMethod] : '-'})</dt><dd>{formatNPR(order.amountReceived ?? order.total)}</dd></div>
            {!!order.changeDue && <div className="flex justify-between"><dt>Change</dt><dd>{formatNPR(order.changeDue)}</dd></div>}
          </>}
        </dl>
        {s.receiptFooter && <p className="mt-3 border-t border-dashed border-black pt-2 text-center">{s.receiptFooter}</p>}
      </article>
    </main>
  )
}
