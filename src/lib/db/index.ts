import 'server-only'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.')

// One client per server instance; reused across hot reloads in dev and across
// invocations of a warm serverless function on Vercel.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> }

const client = globalForDb.pgClient ?? postgres(url, {
  max: process.env.NODE_ENV === 'production' ? 5 : 10,
  // Pooled endpoints (Neon / Supabase / Vercel Postgres via PgBouncer) do not support prepared statements.
  prepare: false,
  idle_timeout: 20,
  ssl: /sslmode=require|neon\.tech|supabase|vercel-storage/.test(url) ? 'require' : undefined,
})
if (process.env.NODE_ENV !== 'production') globalForDb.pgClient = client

export const db = drizzle(client, { schema })
export { schema }
