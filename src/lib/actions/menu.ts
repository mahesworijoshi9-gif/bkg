'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, inArray, not, sql } from 'drizzle-orm'
import { z } from 'zod'
import { assertSession } from '@/lib/auth'
import { db } from '@/lib/db'
import { menuCategories, menuItemVariants, menuItems } from '@/lib/db/schema'
import { toPaisa } from '@/lib/money'
import { run, UserError } from './result'

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
})

const variantSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Variant name is required').max(60),
  isVeg: z.boolean().default(false),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(1_000_000),
  discountPercent: z.coerce.number().int().min(0).max(100).default(0),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
})

const itemSchema = z.object({
  categoryId: z.coerce.number().int().positive('Choose a category'),
  name: z.string().trim().min(1, 'Item name is required').max(80),
  description: z.string().trim().max(240).default(''),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  variants: z.array(variantSchema).min(1, 'At least one variant is required'),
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
    const first = data.variants[0]
    const [row] = await db.insert(menuItems).values({
      categoryId: data.categoryId,
      name: data.name,
      description: data.description,
      price: toPaisa(first.price),
      isVeg: first.isVeg,
      discountPercent: first.discountPercent,
      isAvailable: data.isAvailable,
      sortOrder: data.sortOrder,
    }).returning()
    await db.insert(menuItemVariants).values(
      data.variants.map((v, i) => ({
        menuItemId: row.id,
        name: v.name,
        isVeg: v.isVeg,
        price: toPaisa(v.price),
        discountPercent: v.discountPercent,
        isAvailable: v.isAvailable,
        sortOrder: v.sortOrder ?? i,
      }))
    )
    done()
    return row
  })
}

export async function updateMenuItem(id: number, input: z.input<typeof itemSchema>) {
  return run(async () => {
    await assertSession()
    const data = itemSchema.parse(input)
    const first = data.variants[0]

    await db.update(menuItems).set({
      categoryId: data.categoryId,
      name: data.name,
      description: data.description,
      price: toPaisa(first.price),
      isVeg: first.isVeg,
      discountPercent: first.discountPercent,
      isAvailable: data.isAvailable,
      sortOrder: data.sortOrder,
      updatedAt: new Date(),
    }).where(eq(menuItems.id, id))

    const keepIds = data.variants.flatMap((v) => v.id ? [v.id] : [])
    await db.delete(menuItemVariants).where(
      keepIds.length > 0
        ? and(eq(menuItemVariants.menuItemId, id), not(inArray(menuItemVariants.id, keepIds)))
        : eq(menuItemVariants.menuItemId, id)
    )
    for (const v of data.variants.filter((v) => v.id)) {
      await db.update(menuItemVariants).set({
        name: v.name, isVeg: v.isVeg, price: toPaisa(v.price),
        discountPercent: v.discountPercent, isAvailable: v.isAvailable, sortOrder: v.sortOrder,
      }).where(and(eq(menuItemVariants.id, v.id!), eq(menuItemVariants.menuItemId, id)))
    }
    const toInsert = data.variants.filter((v) => !v.id)
    if (toInsert.length) {
      await db.insert(menuItemVariants).values(
        toInsert.map((v) => ({
          menuItemId: id, name: v.name, isVeg: v.isVeg, price: toPaisa(v.price),
          discountPercent: v.discountPercent, isAvailable: v.isAvailable, sortOrder: v.sortOrder,
        }))
      )
    }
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
    await db.delete(menuItems).where(eq(menuItems.id, id))
    done()
  })
}
