// Baza ulanishi.
// - DATABASE_URL bo'lsa (Supabase/Neon): postgres.js. Migratsiya: `npm run db:migrate`.
// - Bo'lmasa — DEMO rejim: ichki Postgres (PGlite), pul sarflanmaydi.
//   dev: .data/pglite (saqlanib qoladi); Vercel: /tmp (vaqtinchalik — instansiya yangilanganda demo ma'lumot qaytadan yaratiladi).
//   Migratsiyalar server/assets/migrations dan o'qiladi, bo'sh bazaga namunaviy ma'lumot yoziladi (demo-seed.ts).
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import postgres from 'postgres'
import * as schema from '../db/schema'

export type DB = PgDatabase<any, typeof schema>
let dbPromise: Promise<DB> | null = null

export const isDemo = () => !(process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL)

/** server/assets/migrations dagi SQL fayllarni tartib bilan qo'llaydi (faqat ichki baza uchun). */
async function applyMigrations(exec: (sql: string) => Promise<unknown>, query: (sql: string) => Promise<{ rows: any[] }>) {
  const store = useStorage('assets:server')
  const journal = (await store.getItem('migrations/meta/_journal.json')) as { entries: { tag: string }[] }
  await exec('create table if not exists _sp_migrations (tag text primary key, applied_at timestamptz default now())')
  const done = new Set((await query('select tag from _sp_migrations')).rows.map(r => r.tag))
  for (const { tag } of journal.entries) {
    if (done.has(tag)) continue
    const sql = String(await store.getItem(`migrations/${tag}.sql`))
    for (const stmt of sql.split('--> statement-breakpoint')) if (stmt.trim()) await exec(stmt)
    await exec(`insert into _sp_migrations (tag) values ('${tag.replace(/'/g, "''")}')`)
  }
}

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL
  if (url) {
    // Supabase pooler (transaction mode) prepared statement'larni qo'llamaydi
    const client = postgres(url, { prepare: false, max: 3 })
    const db = drizzlePg(client, { schema }) as unknown as DB
    await ensureCatalogSeed(db)
    return db
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const { drizzle } = await import('drizzle-orm/pglite')
  const dir = process.env.PGLITE_DIR || (import.meta.dev ? '.data/pglite' : '/tmp/sp-pglite')
  const { mkdirSync } = await import('node:fs')
  mkdirSync(dir, { recursive: true })
  const client = new PGlite(dir)
  await applyMigrations(s => client.exec(s), s => client.query(s))
  const db = drizzle(client, { schema }) as unknown as DB
  await ensureCatalogSeed(db)
  await seedDemo(db)
  return db
}

export function useDb(): Promise<DB> {
  if (!dbPromise) dbPromise = connect().catch(e => { dbPromise = null; throw e })
  return dbPromise
}

export { schema }
