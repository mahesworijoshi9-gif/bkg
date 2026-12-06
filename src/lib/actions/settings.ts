'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { z } from 'zod'
import { assertSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { settings } from '@/lib/db/schema'
import { run } from './result'

const schema = z.object({
  restaurantName: z.string().trim().min(1, 'Restaurant name is required').max(80),
  address: z.string().trim().max(160).default(''),
  phone: z.string().trim().max(40).default(''),
  panNumber: z.string().trim().max(20).default(''),
  taxNumberType: z.enum(['pan', 'vat']).default('pan'),
  vatRate: z.coerce.number().min(0).max(100),
  serviceChargeRate: z.coerce.number().min(0).max(100),
  qrOrderingEnabled: z.boolean(),
  receiptFooter: z.string().trim().max(200).default(''),
  wifiSsid: z.string().trim().max(64).default(''),
  wifiPassword: z.string().trim().max(64).default(''),
  reviewUrl: z.string().trim().max(500).default(''),
  facebookUrl: z.string().trim().max(500).default(''),
  instagramUrl: z.string().trim().max(500).default(''),
  tiktokUrl: z.string().trim().max(500).default(''),
})

export async function saveSettings(input: z.input<typeof schema>) {
  return run(async () => {
    await assertSession()
    const d = schema.parse(input)
    await db.insert(settings).values({ id: 1, ...d, vatRate: String(d.vatRate), serviceChargeRate: String(d.serviceChargeRate) })
      .onConflictDoUpdate({ target: settings.id, set: { ...d, vatRate: String(d.vatRate), serviceChargeRate: String(d.serviceChargeRate), updatedAt: new Date() } })
    revalidateTag('settings', { expire: 0 })
    revalidatePath('/', 'layout')
  })
}
