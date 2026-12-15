// drizzle-kit: `npm run db:generate` sxemadan SQL migratsiya yaratadi (server/assets/migrations).
import { defineConfig } from 'drizzle-kit'
export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './server/assets/migrations',
  dbCredentials: { url: process.env.DATABASE_URL || 'postgres://localhost/sefir' }
})
