import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { kitchenTickets } from '@/lib/queries'
import { KitchenBoard } from './kitchen-board'

export const metadata = { title: 'Kitchen' }

export default async function KitchenPage() {
  await connection()
  const tickets = await kitchenTickets()
  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title="Kitchen" description="Live tickets. Tap to move dishes from new to cooking to ready. Refreshes every few seconds." />
      <KitchenBoard tickets={tickets.map((t) => ({ ...t, since: t.since.toISOString() }))} />
    </>
  )
}
