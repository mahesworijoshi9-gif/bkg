import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { KitchenNotifier } from '@/components/kitchen-notifier'
import { PageHeader } from '@/components/page-header'
import { kitchenTickets } from '@/lib/queries'
import { KitchenBoard } from './kitchen-board'

export const metadata = { title: 'Kitchen' }

export default async function KitchenPage() {
  await connection()
  const tickets = await kitchenTickets()
  // Use the highest order-item ID seen across ALL active tickets (new/preparing/ready).
  // Auto-increment IDs strictly increase, so this value only goes up when new orders arrive —
  // regardless of whether the kitchen has processed previous items.
  const latestItemId = tickets
    .flatMap((t) => t.items.map((i) => i.id))
    .reduce((max, id) => Math.max(max, id), 0)
  return (
    <>
      <AutoRefresh ms={5000} />
      <KitchenNotifier latestItemId={latestItemId} />
      <PageHeader title="Kitchen" description="Live tickets. Tap to move dishes from new to cooking to ready. Refreshes every few seconds." />
      <KitchenBoard tickets={tickets.map((t) => ({ ...t, since: t.since.toISOString() }))} />
    </>
  )
}
