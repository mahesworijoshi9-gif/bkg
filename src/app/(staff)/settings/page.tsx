import { connection } from 'next/server'
import { PageHeader } from '@/components/page-header'
import { getSettings } from '@/lib/queries'
import { SettingsForm } from './settings-form'

export const metadata = { title: 'Settings' }

export default async function SettingsPage() {
  await connection()
  const { updatedAt: _u, id: _i, ...s } = await getSettings()
  return (
    <>
      <PageHeader title="Settings" description="Receipt details, tax and service charge, and guest QR ordering." />
      <SettingsForm initial={{ ...s, vatRate: Number(s.vatRate), serviceChargeRate: Number(s.serviceChargeRate), wifiSsid: s.wifiSsid ?? '', wifiPassword: s.wifiPassword ?? '', reviewUrl: s.reviewUrl ?? '' }} />
    </>
  )
}
