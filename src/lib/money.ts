/** Money is stored in paisa. These helpers keep conversion in one place. */
export function formatNPR(paisa: number) {
  const rupees = paisa / 100
  return 'Rs ' + rupees.toLocaleString('en-IN', { minimumFractionDigits: rupees % 1 ? 2 : 0, maximumFractionDigits: 2 })
}

export function toPaisa(rupees: number | string) {
  const n = typeof rupees === 'string' ? Number(rupees) : rupees
  return Math.round((Number.isFinite(n) ? n : 0) * 100)
}

export function toRupees(paisa: number) {
  return (paisa / 100).toFixed(2).replace(/\.00$/, '')
}

export type BillInput = {
  subtotal: number
  discountType: 'amount' | 'percent'
  discountValue: number // rupees when amount, percent when percent
  serviceChargeRate: number // percent, 0 to skip
  vatRate: number // percent, 0 to skip
}

/** Nepal convention: service charge on the discounted amount, VAT on (discounted + service charge). */
export function computeBill({ subtotal, discountType, discountValue, serviceChargeRate, vatRate }: BillInput) {
  const rawDiscount = discountType === 'percent'
    ? Math.round(subtotal * Math.min(Math.max(discountValue, 0), 100) / 100)
    : toPaisa(Math.max(discountValue, 0))
  const discount = Math.min(rawDiscount, subtotal)
  const taxable = subtotal - discount
  const serviceCharge = Math.round(taxable * Math.max(serviceChargeRate, 0) / 100)
  const vat = Math.round((taxable + serviceCharge) * Math.max(vatRate, 0) / 100)
  const total = taxable + serviceCharge + vat
  return { subtotal, discount, serviceCharge, vat, total }
}

export function orderCode(id: number) {
  return `BK-${String(id + 1000).padStart(4, '0')}`
}
