'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Leaf, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  createCategory, createMenuItem, deleteCategory, deleteMenuItem, setMenuItemAvailability, updateCategory, updateMenuItem,
} from '@/lib/actions/menu'
import { formatNPR, toRupees } from '@/lib/money'
import { cn } from '@/lib/utils'
import { DeleteConfirmDialog } from '@/components/delete-confirm-dialog'

type Variant = { id: number; name: string; isVeg: boolean; price: number; discountPercent: number; isAvailable: boolean; sortOrder: number }
type Item = { id: number; categoryId: number; name: string; description: string; price: number; isVeg: boolean; isAvailable: boolean; discountPercent: number; sortOrder: number; variants: Variant[] }
type Category = { id: number; name: string; sortOrder: number; items: Item[] }
type VariantDraft = { _key: string; id?: number; name: string; isVeg: boolean; price: string; discountPercent: number; isAvailable: boolean; sortOrder: number }

const field = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm font-normal'
const ep = (price: number, disc: number) => disc > 0 ? Math.round(price * (1 - disc / 100)) : price

export function MenuManager({ categories }: { categories: Category[] }) {
  const [pending, start] = useTransition()
  const [active, setActive] = useState<number | 'all'>('all')
  const [q, setQ] = useState('')
  const [catDialog, setCatDialog] = useState<Category | 'new' | null>(null)
  const [itemDialog, setItemDialog] = useState<Item | 'new' | null>(null)
  const [variants, setVariants] = useState<VariantDraft[]>([])
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'category'; data: Category } | { type: 'item'; data: Item } | null>(null)

  const items = useMemo(() => {
    const all = categories.flatMap((c) => c.items.map((i) => ({ ...i, categoryName: c.name })))
    return all.filter((i) => (active === 'all' || i.categoryId === active) && (!q || `${i.name} ${i.description}`.toLowerCase().includes(q.toLowerCase())))
  }, [categories, active, q])

  const editCat = catDialog && catDialog !== 'new' ? catDialog : null
  const editItem = itemDialog && itemDialog !== 'new' ? itemDialog : null

  useEffect(() => {
    if (!itemDialog) return
    if (itemDialog === 'new') {
      setVariants([{ _key: `v-${Date.now()}`, name: 'Non-veg', isVeg: false, price: '', discountPercent: 0, isAvailable: true, sortOrder: 0 }])
    } else {
      const item = itemDialog
      if (item.variants.length > 0) {
        setVariants(item.variants.map((v) => ({
          _key: String(v.id), id: v.id, name: v.name, isVeg: v.isVeg,
          price: toRupees(v.price).toString(), discountPercent: v.discountPercent,
          isAvailable: v.isAvailable, sortOrder: v.sortOrder,
        })))
      } else {
        setVariants([{ _key: 'v-legacy', name: item.isVeg ? 'Veg' : 'Non-veg', isVeg: item.isVeg, price: toRupees(item.price).toString(), discountPercent: item.discountPercent, isAvailable: true, sortOrder: 0 }])
      }
    }
  }, [itemDialog])

  function addVariant() {
    setVariants((vs) => [...vs, { _key: `v-${Date.now()}`, name: '', isVeg: false, price: '', discountPercent: 0, isAvailable: true, sortOrder: vs.length }])
  }
  function removeVariant(key: string) { setVariants((vs) => vs.filter((v) => v._key !== key)) }
  function patchVariant(key: string, patch: Partial<VariantDraft>) { setVariants((vs) => vs.map((v) => v._key === key ? { ...v, ...patch } : v)) }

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
    setDeleteTarget({ type: 'category', data: c })
  }

  function saveItem(form: FormData) {
    if (variants.length === 0) return void toast.error('Add at least one variant')
    const input = {
      categoryId: Number(form.get('categoryId')),
      name: String(form.get('name')),
      description: String(form.get('description') ?? ''),
      isAvailable: form.get('isAvailable') === 'on',
      sortOrder: Number(form.get('sortOrder') || 0),
      variants: variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        name: v.name, isVeg: v.isVeg, price: Number(v.price) || 0,
        discountPercent: v.discountPercent, isAvailable: v.isAvailable, sortOrder: v.sortOrder,
      })),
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
    setDeleteTarget({ type: 'item', data: i })
  }

  function confirmDelete() {
    if (!deleteTarget) return
    start(async () => {
      if (deleteTarget.type === 'category') {
        const res = await deleteCategory(deleteTarget.data.id)
        if (!res.ok) return void toast.error(res.error)
        toast.success('Category deleted')
        if (active === deleteTarget.data.id) setActive('all')
      } else {
        const res = await deleteMenuItem(deleteTarget.data.id)
        if (!res.ok) return void toast.error(res.error)
        toast.success('Item deleted')
      }
      setDeleteTarget(null)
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
        {categories.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">Add a category such as "Momo" to start your menu.</p>}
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
              <tr><th className="px-5 py-3">Item</th><th className="px-5 py-3">Category</th><th className="px-5 py-3 text-right">Variants / Price</th><th className="px-5 py-3">Available</th><th className="px-5 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((i) => (
                <tr key={i.id} className={cn(!i.isAvailable && 'text-muted-foreground')}>
                  <td className="px-5 py-3">
                    <p className="flex items-center gap-1.5 font-semibold">
                      {(i.variants.length > 0 ? i.variants.every((v) => v.isVeg) : i.isVeg) && <Leaf size={14} className="text-emerald-700" aria-label="Vegetarian" />}
                      {i.name}
                    </p>
                    {i.description && <p className="mt-0.5 text-xs text-muted-foreground">{i.description}</p>}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{i.categoryName}</td>
                  <td className="px-5 py-3 text-right">
                    {i.variants.length > 0 ? (
                      <div className="flex flex-col items-end gap-0.5">
                        {i.variants.map((v) => (
                          <div key={v.id} className="flex items-center gap-1.5 text-xs">
                            {v.isVeg && <Leaf size={10} className="text-emerald-700" />}
                            <span className="text-muted-foreground">{v.name}</span>
                            {v.discountPercent > 0
                              ? <><span className="line-through text-muted-foreground">{formatNPR(v.price)}</span><span className="font-semibold">{formatNPR(ep(v.price, v.discountPercent))}</span></>
                              : <span className="font-semibold">{formatNPR(v.price)}</span>}
                          </div>
                        ))}
                      </div>
                    ) : i.discountPercent > 0 ? (
                      <div className="flex flex-col items-end gap-0.5">
                        <span className="text-xs text-muted-foreground line-through">{formatNPR(i.price)}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">{i.discountPercent}% off</span>
                          <span className="font-semibold">{formatNPR(ep(i.price, i.discountPercent))}</span>
                        </div>
                      </div>
                    ) : <span className="font-semibold">{formatNPR(i.price)}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <button type="button" role="switch" aria-checked={i.isAvailable} aria-label={`${i.name} available`} disabled={pending} onClick={() => toggle(i)}
                      className={cn('relative h-6 w-11 rounded-full transition-colors', i.isAvailable ? 'bg-primary' : 'bg-border')}>
                      <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', i.isAvailable ? 'left-[22px]' : 'left-0.5')} />
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editItem ? `Edit ${editItem.name}` : 'Add menu item'}</DialogTitle>
            <DialogDescription>Price changes apply to new orders only.</DialogDescription>
          </DialogHeader>
          <form action={saveItem} className="space-y-4" key={editItem?.id ?? 'new'}>
            {/* scroll only the fields — footer stays pinned */}
            <div className="max-h-[55dvh] space-y-4 overflow-y-auto pr-1">
            <label className="block text-sm font-semibold">Name<input name="name" required maxLength={80} defaultValue={editItem?.name} className={field} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-semibold">Category
                <select name="categoryId" required defaultValue={editItem?.categoryId ?? (active === 'all' ? categories[0]?.id : active)} className={field}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold mt-6">
                <input type="checkbox" name="isAvailable" defaultChecked={editItem?.isAvailable ?? true} className="size-4 accent-[var(--primary)]" /> Available
              </label>
            </div>
            <label className="block text-sm font-semibold">Description <span className="font-normal text-muted-foreground">(optional)</span><textarea name="description" maxLength={240} rows={2} defaultValue={editItem?.description} className={`${field} py-2`} /></label>
            <label className="flex items-center gap-2 text-sm">Order<input name="sortOrder" type="number" min={0} max={999} defaultValue={editItem?.sortOrder ?? 0} className="min-h-9 w-20 rounded-md border border-input bg-background px-2" /></label>

            {/* Variants */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Variants <span className="font-normal text-muted-foreground">(at least one required)</span></p>
                <Button type="button" size="sm" variant="outline" onClick={addVariant}><Plus /> Add variant</Button>
              </div>
              <div className="mt-2 space-y-3">
                {variants.map((v) => (
                  <div key={v._key} className="rounded-md border border-border bg-secondary/40 p-3 space-y-2">
                    <div className="flex items-start gap-2">
                      <label className="flex-1 block text-sm font-semibold">
                        Name
                        <input value={v.name} onChange={(e) => patchVariant(v._key, { name: e.target.value })} required maxLength={60} placeholder="e.g. Veg, Non-veg, Small…" className={field} />
                      </label>
                      <label className="mt-7 flex items-center gap-1.5 text-sm whitespace-nowrap">
                        <input type="checkbox" checked={v.isVeg} onChange={(e) => patchVariant(v._key, { isVeg: e.target.checked })} className="size-4 accent-[var(--primary)]" />
                        <Leaf size={13} className="text-emerald-700" /> Veg
                      </label>
                      <button type="button" disabled={variants.length <= 1} onClick={() => removeVariant(v._key)}
                        className="mt-6 grid size-9 place-items-center rounded-md text-muted-foreground hover:text-destructive disabled:opacity-30" aria-label="Remove variant">
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-sm font-semibold">Price (Rs)<input type="number" step="0.01" min={0} required value={v.price} onChange={(e) => patchVariant(v._key, { price: e.target.value })} className={field} /></label>
                      <label className="block text-sm font-semibold">Discount (%) <span className="font-normal text-muted-foreground">0 = none</span><input type="number" min={0} max={100} step={1} value={v.discountPercent} onChange={(e) => patchVariant(v._key, { discountPercent: Number(e.target.value) || 0 })} className={field} /></label>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={v.isAvailable} onChange={(e) => patchVariant(v._key, { isAvailable: e.target.checked })} className="size-4 accent-[var(--primary)]" /> Available
                    </label>
                  </div>
                ))}
                {variants.length === 0 && <p className="rounded-md border border-dashed border-border py-4 text-center text-xs text-muted-foreground">No variants yet — add at least one.</p>}
              </div>
            </div>

            </div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setItemDialog(null)}>Cancel</Button><Button type="submit" disabled={pending}>Save item</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget?.type === 'category' ? `Delete category "${deleteTarget.data.name}"?` : `Delete "${deleteTarget?.data.name}"?`}
        description={deleteTarget?.type === 'category' ? 'All items in this category must be moved or deleted first.' : 'This cannot be undone. Past bills keep the item name.'}
        pending={pending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
