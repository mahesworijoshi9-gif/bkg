// Applies SQL migrations in ./drizzle. Runs automatically on Vercel via `vercel-build`.
import 'dotenv/config'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set — cannot run migrations.')
  process.exit(1)
}
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} })
try {
  await migrate(drizzle(sql), { migrationsFolder: './drizzle' })
  // Make sure the single settings row exists.
  await sql`insert into settings (id) values (1) on conflict (id) do nothing`
  console.log('✓ Database migrations applied')
} catch (err) {
  console.error('Migration failed:', err)
  process.exitCode = 1
} finally {
  await sql.end()
}
