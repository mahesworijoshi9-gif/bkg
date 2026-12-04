import Link from 'next/link'
import { connection } from 'next/server'
import { Printer } from 'lucide-react'
import { AutoRefresh } from '@/components/auto-refresh'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { listTablesWithStatus } from '@/lib/queries'
import { TablesBoard } from './tables-board'

export const metadata = { title: 'Tables' }

export default async function TablesPage() {
  await connection()
  const tables = await listTablesWithStatus()
  return (
    <>
      <AutoRefresh ms={10000} />
      <PageHeader title="Tables" description="Add tables, print their QR codes and see who is seated."
        actions={<Button asChild variant="outline" className="h-11 rounded-full"><Link href="/print/tables" target="_blank"><Printer /> Print all QR codes</Link></Button>} />
      <TablesBoard tables={tables.map((t) => ({
        id: t.id, name: t.name, seats: t.seats, area: t.area, isActive: t.isActive,
        openOrder: t.openOrder && { id: t.openOrder.id, subtotal: t.openOrder.subtotal, items: t.openOrder.items, ready: t.openOrder.ready, pending: t.openOrder.pending, createdAt: t.openOrder.createdAt.toISOString(), guestCount: t.openOrder.guestCount },
      }))} />
    </>
  )
}
