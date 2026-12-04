import { connection } from 'next/server'
import { PageHeader } from '@/components/page-header'
import { listTablesWithStatus } from '@/lib/queries'
import { NewOrderForm } from './new-order-form'

export const metadata = { title: 'New order' }

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ table?: string }> }) {
  await connection()
  const { table } = await searchParams
  const tables = await listTablesWithStatus()
  return (
    <>
      <PageHeader title="New order" description="Pick a table or takeaway, then add dishes on the next screen." />
      <NewOrderForm defaultTable={table ? Number(table) : undefined}
        tables={tables.filter((t) => t.isActive).map((t) => ({ id: t.id, name: t.name, seats: t.seats, area: t.area, openOrderId: t.openOrder?.id ?? null }))} />
    </>
  )
}
