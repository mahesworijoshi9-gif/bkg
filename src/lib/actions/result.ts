import { ZodError } from 'zod'

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

export class UserError extends Error {}

export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() }
  } catch (err) {
    if (err instanceof ZodError) return { ok: false, error: err.issues[0]?.message ?? 'Invalid input' }
    if (err instanceof UserError) return { ok: false, error: err.message }
    const pg = err as { code?: string; cause?: { code?: string } }
    const code = pg.code ?? pg.cause?.code
    if (code === '23505') return { ok: false, error: 'That name is already in use.' }
    if (code === '23503') return { ok: false, error: 'This record is still in use and cannot be removed.' }
    if (err instanceof Error && /session has expired/.test(err.message)) return { ok: false, error: err.message }
    console.error(err)
    return { ok: false, error: 'Something went wrong. Please try again.' }
  }
}
