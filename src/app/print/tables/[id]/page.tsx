import { redirect } from 'next/navigation'

export default async function ({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/print/tables?id=${id}`)
}
