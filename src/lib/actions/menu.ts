'use server'

import { revalidatePath } from 'next/cache'
import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { assertSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { menuCategories, menuItems } from '@/lib/db/schema'
import { toPaisa } from '@/lib/money'
import { run, UserError } from './result'

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
})

const itemSchema = z.object({
  categoryId: z.coerce.number().int().positive('Choose a category'),
  name: z.string().trim().min(1, 'Item name is required').max(80),
  description: z.string().trim().max(240).default(''),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(1_000_000),
  isVeg: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
})

const done = () => revalidatePath('/', 'layout')

export async function createCategory(input: z.input<typeof categorySchema>) {
  return run(async () => {
    await assertSession()
    const [row] = await db.insert(menuCategories).values(categorySchema.parse(input)).returning()
    done()
    return row
  })
}

export async function updateCategory(id: number, input: z.input<typeof categorySchema>) {
  return run(async () => {
    await assertSession()
    await db.update(menuCategories).set(categorySchema.parse(input)).where(eq(menuCategories.id, id))
    done()
  })
}

export async function deleteCategory(id: number) {
  return run(async () => {
    await assertSession()
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(menuItems).where(eq(menuItems.categoryId, id))
    if (count > 0) throw new UserError('Move or delete the items in this category first.')
    await db.delete(menuCategories).where(eq(menuCategories.id, id))
    done()
  })
}

export async function createMenuItem(input: z.input<typeof itemSchema>) {
  return run(async () => {
    await assertSession()
    const data = itemSchema.parse(input)
    const [row] = await db.insert(menuItems).values({ ...data, price: toPaisa(data.price) }).returning()
    done()
    return row
  })
}

export async function updateMenuItem(id: number, input: z.input<typeof itemSchema>) {
  return run(async () => {
    await assertSession()
    const data = itemSchema.parse(input)
    await db.update(menuItems).set({ ...data, price: toPaisa(data.price), updatedAt: new Date() }).where(eq(menuItems.id, id))
    done()
  })
}

export async function setMenuItemAvailability(id: number, isAvailable: boolean) {
  return run(async () => {
    await assertSession()
    await db.update(menuItems).set({ isAvailable, updatedAt: new Date() }).where(eq(menuItems.id, id))
    done()
  })
}

export async function deleteMenuItem(id: number) {
  return run(async () => {
    await assertSession()
    // Past orders keep their own copy of the item name and price.
    await db.delete(menuItems).where(eq(menuItems.id, id))
    done()
  })
}
