import { connection } from 'next/server'
import { PageHeader } from '@/components/page-header'
import { listMenu } from '@/lib/queries'
import { MenuManager } from './menu-manager'

export const metadata = { title: 'Menu' }

export default async function MenuPage() {
  await connection()
  const menu = await listMenu()
  return (
    <>
      <PageHeader title="Menu" description="Categories, dishes and prices. Mark an item unavailable to hide it from guests for the day." />
      <MenuManager categories={menu.map(({ createdAt: _c, items, ...c }) => ({ ...c, items: items.map(({ createdAt: _a, updatedAt: _b, ...i }) => i) }))} />
    </>
  )
}
