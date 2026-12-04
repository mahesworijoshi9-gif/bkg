// Optional starter data: the five sample dishes and five tables from the original mockup.
// Safe to run more than once — it only fills empty tables.
import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import postgres from 'postgres'

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} })
const token = () => randomBytes(12).toString('base64url')

try {
  await sql`insert into settings (id) values (1) on conflict (id) do nothing`

  const [{ count: catCount }] = await sql`select count(*)::int as count from menu_categories`
  if (catCount === 0) {
    const menu = [
      ['Momo', [
        ['Steamed chicken momo', 'Ten pieces with tomato-sesame achar', 22000, false],
        ['Jhol momo', 'Ten pieces in warm spiced soup', 25000, false],
      ]],
      ['Khaja & meals', [
        ['Dal bhat set', 'Rice, dal, tarkari, saag and achar', 32000, true],
        ['Veg chowmein', 'Stir-fried noodles with seasonal vegetables', 18000, true],
      ]],
      ['Drinks', [
        ['Masala tea', 'Milk tea with cardamom and ginger', 6000, true],
      ]],
    ]
    for (const [i, [name, items]] of menu.entries()) {
      const [cat] = await sql`insert into menu_categories (name, sort_order) values (${name}, ${i}) returning id`
      for (const [j, [itemName, desc, price, veg]] of items.entries()) {
        await sql`insert into menu_items (category_id, name, description, price, is_veg, sort_order)
                  values (${cat.id}, ${itemName}, ${desc}, ${price}, ${veg}, ${j})`
      }
    }
    console.log('✓ Seeded menu')
  } else console.log('• Menu already has data — skipped')

  const [{ count: tableCount }] = await sql`select count(*)::int as count from dining_tables`
  if (tableCount === 0) {
    const tables = [['Table 01', 2], ['Table 02', 4], ['Table 03', 2], ['Table 04', 4], ['Table 05', 6]]
    for (const [name, seats] of tables) {
      await sql`insert into dining_tables (name, seats, area, qr_token) values (${name}, ${seats}, 'Main hall', ${token()})`
    }
    console.log('✓ Seeded tables')
  } else console.log('• Tables already exist — skipped')
} finally {
  await sql.end()
}
