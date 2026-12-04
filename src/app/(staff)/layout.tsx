import { requireSession } from '@/lib/auth'
import { getSettings } from '@/lib/queries'
import { StaffShell } from './shell'

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession()
  const settings = await getSettings()
  return <StaffShell user={session.sub} restaurantName={settings.restaurantName}>{children}</StaffShell>
}
