// Baza ulanishi.
// - DATABASE_URL bo'lsa (Supabase/Neon): postgres.js orqali. Migratsiya: `npm run db:migrate`.
// - Bo'lmasa, faqat dev'da: .data/pglite dagi o'rnatilgan Postgres (PGlite), migratsiya avtomatik.
// - Production'da DATABASE_URL yo'q bo'lsa: 503 — sayt eski (localStorage) rejimida ishlayveradi.
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import postgres from 'postgres'
import * as schema from '../db/schema'

export type DB = PgDatabase<any, typeof schema>
let dbPromise: Promise<DB> | null = null

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL
  if (url) {
    // Supabase pooler (transaction mode) prepared statement'larni qo'llamaydi
    const client = postgres(url, { prepare: false, max: 3 })
    return drizzlePg(client, { schema }) as unknown as DB
  }
  if (import.meta.dev) {
    // faqat dev: production bundle'ga PGlite kirmaydi
    const { PGlite } = await import('@electric-sql/pglite')
    const { drizzle } = await import('drizzle-orm/pglite')
    const { migrate } = await import('drizzle-orm/pglite/migrator')
    const dir = process.env.PGLITE_DIR || '.data/pglite'
    const { mkdirSync } = await import('node:fs')
    mkdirSync(dir, { recursive: true })
    const client = new PGlite(dir)
    const db = drizzle(client, { schema })
    await migrate(db, { migrationsFolder: 'server/db/migrations' })
    return db as unknown as DB
  }
  throw createError({ statusCode: 503, statusMessage: 'Database not configured' })
}

export function useDb(): Promise<DB> {
  if (!dbPromise) dbPromise = connect().catch(e => { dbPromise = null; throw e })
  return dbPromise
}

export function dbConfigured() {
  return !!(process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL) || import.meta.dev
}

export { schema }
