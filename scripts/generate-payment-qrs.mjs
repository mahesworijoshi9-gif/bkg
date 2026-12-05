/**
 * Generates placeholder merchant QR images for eSewa, Khalti, and Fonepay.
 * Replace the placeholder URLs with your real merchant payment URLs when ready.
 * Run once: node scripts/generate-payment-qrs.mjs
 */
import QRCode from 'qrcode'

const OPTS = {
  errorCorrectionLevel: 'M',
  margin: 3,
  width: 400,
  color: { dark: '#000000', light: '#ffffff' },
}

const payments = [
  { file: 'public/qr-esewa.png',   text: 'https://esewa.com.np/merchant/PLACEHOLDER_ID'  },
  { file: 'public/qr-khalti.png',  text: 'https://khalti.com/merchant/PLACEHOLDER_ID'    },
  { file: 'public/qr-fonepay.png', text: 'https://fonepay.com/pay/PLACEHOLDER_ID'        },
]

for (const { file, text } of payments) {
  await QRCode.toFile(file, text, OPTS)
  console.log(`✓  ${file}`)
}
console.log('\nDone. Replace PLACEHOLDER_ID values with your real merchant credentials.')
