// Haqiqiy bazaga (Supabase/Neon) migratsiyalarni qo'llaydi:
//   DATABASE_URL=postgres://... npm run db:migrate
// Supabase'da "direct connection" (5432-port) URL'ini ishlating, pooler emas.
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'

const url = process.env.DATABASE_URL
if (!url) { console.error('DATABASE_URL kerak'); process.exit(1) }
const client = postgres(url, { max: 1 })
await migrate(drizzle(client), { migrationsFolder: 'server/assets/migrations' })
await client.end()
console.log('Migratsiyalar qo\'llandi')
