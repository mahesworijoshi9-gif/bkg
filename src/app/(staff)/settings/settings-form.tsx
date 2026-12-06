'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { saveSettings } from '@/lib/actions/settings'

type S = { restaurantName: string; address: string; phone: string; panNumber: string; taxNumberType: string; vatRate: number; serviceChargeRate: number; qrOrderingEnabled: boolean; receiptFooter: string; wifiSsid: string; wifiPassword: string; reviewUrl: string; facebookUrl: string; instagramUrl: string; tiktokUrl: string }
const field = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm font-normal'

export function SettingsForm({ initial }: { initial: S }) {
  const [pending, start] = useTransition()
  const [taxType, setTaxType] = useState<'pan' | 'vat'>((initial.taxNumberType as 'pan' | 'vat') || 'pan')

  function submit(f: FormData) {
    start(async () => {
      const res = await saveSettings({
        restaurantName: String(f.get('restaurantName')), address: String(f.get('address')), phone: String(f.get('phone')),
        panNumber: String(f.get('panNumber')), taxNumberType: taxType,
        vatRate: Number(f.get('vatRate')), serviceChargeRate: Number(f.get('serviceChargeRate')),
        qrOrderingEnabled: f.get('qrOrderingEnabled') === 'on', receiptFooter: String(f.get('receiptFooter')),
        wifiSsid: String(f.get('wifiSsid') ?? ''), wifiPassword: String(f.get('wifiPassword') ?? ''),
        reviewUrl: String(f.get('reviewUrl') ?? ''),
        facebookUrl: String(f.get('facebookUrl') ?? ''), instagramUrl: String(f.get('instagramUrl') ?? ''),
        tiktokUrl: String(f.get('tiktokUrl') ?? ''),
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success('Settings saved')
    })
  }
  return (
    <form action={submit} className="mt-7 grid max-w-3xl gap-5">
      <section className="grid gap-4 rounded-panel border border-border bg-card p-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Restaurant & receipt</h2>
        <label className="block text-sm font-semibold sm:col-span-2">Restaurant name<input name="restaurantName" required maxLength={80} defaultValue={initial.restaurantName} className={field} /></label>
        <label className="block text-sm font-semibold sm:col-span-2">Address<input name="address" maxLength={160} defaultValue={initial.address} className={field} /></label>
        <label className="block text-sm font-semibold">Phone<input name="phone" maxLength={40} defaultValue={initial.phone} className={field} /></label>
        <div className="block">
          <p className="text-sm font-semibold">Tax number</p>
          <div className="mt-1.5 flex gap-2">
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as 'pan' | 'vat')}
              className="min-h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
              aria-label="Tax number type"
            >
              <option value="pan">PAN</option>
              <option value="vat">VAT</option>
            </select>
            <input name="panNumber" maxLength={20} defaultValue={initial.panNumber} placeholder={taxType === 'pan' ? 'PAN number' : 'VAT number'} className={`${field} mt-0 flex-1`} />
          </div>
        </div>
        <label className="block text-sm font-semibold sm:col-span-2">Receipt footer<input name="receiptFooter" maxLength={200} defaultValue={initial.receiptFooter} className={field} /></label>
      </section>
      <section className="grid gap-4 rounded-panel border border-border bg-card p-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Charges</h2>
        <label className="block text-sm font-semibold">VAT (%)<input name="vatRate" type="number" step="0.01" min={0} max={100} required defaultValue={initial.vatRate} className={field} /></label>
        <label className="block text-sm font-semibold">Service charge (%)<input name="serviceChargeRate" type="number" step="0.01" min={0} max={100} required defaultValue={initial.serviceChargeRate} className={field} /></label>
        <p className="text-xs text-muted-foreground sm:col-span-2">Set a rate to 0 to turn it off. Both can also be switched off per bill when settling.</p>
      </section>
      <section className="rounded-panel border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Guest QR ordering</h2>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" name="qrOrderingEnabled" defaultChecked={initial.qrOrderingEnabled} className="size-4 accent-[var(--primary)]" /> Let guests order from the table QR code</label>
        <p className="mt-2 text-xs text-muted-foreground">When off, the QR page still shows the menu but asks guests to order with staff.</p>
      </section>
      <section className="grid gap-4 rounded-panel border border-border bg-card p-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Guest WiFi</h2>
        <label className="block text-sm font-semibold">Network name (SSID)<input name="wifiSsid" maxLength={64} defaultValue={initial.wifiSsid} placeholder="e.g. BajeKhajaGhar_Guest" className={`${field} mt-1.5 font-normal`} /></label>
        <label className="block text-sm font-semibold">Password<input name="wifiPassword" maxLength={64} defaultValue={initial.wifiPassword} placeholder="Leave blank to hide WiFi section" className={`${field} mt-1.5 font-normal`} /></label>
        <p className="text-xs text-muted-foreground sm:col-span-2">Shown to guests on the QR page with a copy button and scannable QR code. Leave both blank to hide the WiFi section.</p>
      </section>
      <section className="rounded-panel border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Google review link</h2>
        <label className="mt-3 block text-sm font-semibold">Review URL<input name="reviewUrl" maxLength={500} defaultValue={initial.reviewUrl} placeholder="https://search.google.com/local/writereview?placeid=…" className={`${field} mt-1.5 font-normal`} /></label>
        <p className="mt-2 text-xs text-muted-foreground">Shown as a &ldquo;Write a review&rdquo; button on the guest QR page. Leave blank to hide it.</p>
      </section>
      <section className="grid gap-4 rounded-panel border border-border bg-card p-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Social handles</h2>
        <label className="block text-sm font-semibold">Facebook URL<input name="facebookUrl" maxLength={500} defaultValue={initial.facebookUrl} placeholder="https://facebook.com/yourpage" className={`${field} mt-1.5 font-normal`} /></label>
        <label className="block text-sm font-semibold">Instagram URL<input name="instagramUrl" maxLength={500} defaultValue={initial.instagramUrl} placeholder="https://instagram.com/yourhandle" className={`${field} mt-1.5 font-normal`} /></label>
        <label className="block text-sm font-semibold">TikTok URL<input name="tiktokUrl" maxLength={500} defaultValue={initial.tiktokUrl} placeholder="https://tiktok.com/@yourhandle" className={`${field} mt-1.5 font-normal`} /></label>
        <p className="text-xs text-muted-foreground sm:col-span-2">Shown as a &ldquo;Follow Us&rdquo; section on the guest QR page. Leave blank to hide any platform.</p>
      </section>
      <div><Button type="submit" disabled={pending} className="h-11 rounded-full px-6">Save settings</Button></div>
    </form>
  )
}
