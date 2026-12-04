'use client'

import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Leaf, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  createCategory, createMenuItem, deleteCategory, deleteMenuItem, setMenuItemAvailability, updateCategory, updateMenuItem,
} from '@/lib/actions/menu'
import { formatNPR, toRupees } from '@/lib/money'
import { cn } from '@/lib/utils'

type Item = { id: number; categoryId: number; name: string; description: string; price: number; isVeg: boolean; isAvailable: boolean; sortOrder: number }
type Category = { id: number; name: string; sortOrder: number; items: Item[] }

const field = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm font-normal'

export function MenuManager({ categories }: { categories: Category[] }) {
  const [pending, start] = useTransition()
  const [active, setActive] = useState<number | 'all'>('all')
  const [q, setQ] = useState('')
  const [catDialog, setCatDialog] = useState<Category | 'new' | null>(null)
  const [itemDialog, setItemDialog] = useState<Item | 'new' | null>(null)

  const items = useMemo(() => {
    const all = categories.flatMap((c) => c.items.map((i) => ({ ...i, categoryName: c.name })))
    return all.filter((i) => (active === 'all' || i.categoryId === active) && (!q || `${i.name} ${i.description}`.toLowerCase().includes(q.toLowerCase())))
  }, [categories, active, q])

  const editCat = catDialog && catDialog !== 'new' ? catDialog : null
  const editItem = itemDialog && itemDialog !== 'new' ? itemDialog : null

  function saveCategory(form: FormData) {
    const input = { name: String(form.get('name')), sortOrder: Number(form.get('sortOrder') || 0) }
    start(async () => {
      const res = editCat ? await updateCategory(editCat.id, input) : await createCategory(input)
      if (!res.ok) return void toast.error(res.error)
      toast.success(editCat ? 'Category updated' : 'Category added')
      setCatDialog(null)
    })
  }

  function removeCategory(c: Category) {
    if (!confirm(`Delete the category “${c.name}”?`)) return
    start(async () => {
      const res = await deleteCategory(c.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success('Category deleted')
      if (active === c.id) setActive('all')
    })
  }

  function saveItem(form: FormData) {
    const input = {
      categoryId: Number(form.get('categoryId')),
      name: String(form.get('name')),
      description: String(form.get('description') ?? ''),
      price: Number(form.get('price')),
      isVeg: form.get('isVeg') === 'on',
      isAvailable: form.get('isAvailable') === 'on',
      sortOrder: Number(form.get('sortOrder') || 0),
    }
    start(async () => {
      const res = editItem ? await updateMenuItem(editItem.id, input) : await createMenuItem(input)
      if (!res.ok) return void toast.error(res.error)
      toast.success(editItem ? 'Item updated' : 'Item added')
      setItemDialog(null)
    })
  }

  function toggle(i: Item) {
    start(async () => {
      const res = await setMenuItemAvailability(i.id, !i.isAvailable)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`${i.name} is now ${i.isAvailable ? 'unavailable' : 'available'}`)
    })
  }

  function removeItem(i: Item) {
    if (!confirm(`Delete “${i.name}” from the menu? Past bills keep it.`)) return
    start(async () => {
      const res = await deleteMenuItem(i.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success('Item deleted')
    })
  }

  return (
    <div className="mt-7 grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="h-fit rounded-panel border border-border bg-card p-3">
        <div className="flex items-center justify-between px-2 pb-2">
          <h2 className="font-display text-lg font-semibold">Categories</h2>
          <Button size="sm" variant="ghost" onClick={() => setCatDialog('new')} aria-label="Add category"><Plus /></Button>
        </div>
        <ul className="space-y-1">
          <li><button type="button" onClick={() => setActive('all')} className={cn('flex min-h-10 w-full items-center justify-between rounded-md px-3 text-sm font-medium', active === 'all' ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary')}>All items <span className="text-xs opacity-80">{categories.reduce((s, c) => s + c.items.length, 0)}</span></button></li>
          {categories.map((c) => (
            <li key={c.id} className="group flex items-center gap-1">
              <button type="button" onClick={() => setActive(c.id)} className={cn('flex min-h-10 flex-1 items-center justify-between rounded-md px-3 text-left text-sm font-medium', active === c.id ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary')}>
                {c.name}<span className="text-xs opacity-80">{c.items.length}</span>
              </button>
              <button type="button" onClick={() => setCatDialog(c)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-secondary" aria-label={`Edit ${c.name}`}><Pencil size={14} /></button>
              <button type="button" onClick={() => removeCategory(c)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-destructive" aria-label={`Delete ${c.name}`}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
        {categories.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">Add a category such as “Momo” to start your menu.</p>}
      </aside>

      <section className="overflow-hidden rounded-panel border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
          <label className="flex min-h-11 w-full items-center gap-2 rounded-md border border-input bg-background px-3 sm:w-72">
            <Search size={16} className="text-muted-foreground" aria-hidden="true" /><span className="sr-only">Search menu</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <Button onClick={() => setItemDialog('new')} disabled={categories.length === 0} className="h-11 rounded-full"><Plus /> Add item</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-5 py-3">Item</th><th className="px-5 py-3">Category</th><th className="px-5 py-3 text-right">Price</th><th className="px-5 py-3">Available</th><th className="px-5 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((i) => (
                <tr key={i.id} className={cn(!i.isAvailable && 'text-muted-foreground')}>
                  <td className="px-5 py-3">
                    <p className="flex items-center gap-1.5 font-semibold">{i.isVeg && <Leaf size={14} className="text-emerald-700" aria-label="Vegetarian" />}{i.name}</p>
                    {i.description && <p className="mt-0.5 text-xs text-muted-foreground">{i.description}</p>}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{i.categoryName}</td>
                  <td className="px-5 py-3 text-right font-semibold">{formatNPR(i.price)}</td>
                  <td className="px-5 py-3">
                    <button type="button" role="switch" aria-checked={i.isAvailable} aria-label={`${i.name} available`} disabled={pending} onClick={() => toggle(i)}
                      className={cn('relative h-6 w-11 rounded-full transition-colors', i.isAvailable ? 'bg-primary' : 'bg-border')}>
                      <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', i.isAvailable ? 'left-[22px]' : 'left-0.5')} />
                    </button>
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setItemDialog(i)} aria-label={`Edit ${i.name}`}><Pencil /></Button>
                    <Button size="sm" variant="ghost" onClick={() => removeItem(i)} aria-label={`Delete ${i.name}`}><Trash2 /></Button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">No dishes here yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={catDialog !== null} onOpenChange={(o) => !o && setCatDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editCat ? 'Edit category' : 'Add category'}</DialogTitle><DialogDescription>Categories group dishes on the order screen and the guest menu.</DialogDescription></DialogHeader>
          <form action={saveCategory} className="space-y-4" key={editCat?.id ?? 'new'}>
            <label className="block text-sm font-semibold">Name<input name="name" required maxLength={60} defaultValue={editCat?.name} className={field} /></label>
            <label className="block text-sm font-semibold">Display order <span className="font-normal text-muted-foreground">(lower shows first)</span><input name="sortOrder" type="number" min={0} max={999} defaultValue={editCat?.sortOrder ?? categories.length} className={field} /></label>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setCatDialog(null)}>Cancel</Button><Button type="submit" disabled={pending}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={itemDialog !== null} onOpenChange={(o) => !o && setItemDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editItem ? `Edit ${editItem.name}` : 'Add menu item'}</DialogTitle><DialogDescription>Price changes apply to new orders only.</DialogDescription></DialogHeader>
          <form action={saveItem} className="space-y-4" key={editItem?.id ?? 'new'}>
            <label className="block text-sm font-semibold">Name<input name="name" required maxLength={80} defaultValue={editItem?.name} className={field} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-semibold">Category
                <select name="categoryId" required defaultValue={editItem?.categoryId ?? (active === 'all' ? categories[0]?.id : active)} className={field}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">Price (Rs)<input name="price" type="number" step="0.01" min={0} required defaultValue={editItem ? toRupees(editItem.price) : ''} className={field} /></label>
            </div>
            <label className="block text-sm font-semibold">Description <span className="font-normal text-muted-foreground">(optional)</span><textarea name="description" maxLength={240} rows={2} defaultValue={editItem?.description} className={`${field} py-2`} /></label>
            <div className="flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isVeg" defaultChecked={editItem?.isVeg} className="size-4 accent-[var(--primary)]" /> Vegetarian</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isAvailable" defaultChecked={editItem?.isAvailable ?? true} className="size-4 accent-[var(--primary)]" /> Available</label>
              <label className="flex items-center gap-2 text-sm">Order<input name="sortOrder" type="number" min={0} max={999} defaultValue={editItem?.sortOrder ?? 0} className="min-h-9 w-20 rounded-md border border-input bg-background px-2" /></label>
            </div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setItemDialog(null)}>Cancel</Button><Button type="submit" disabled={pending}>Save item</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
