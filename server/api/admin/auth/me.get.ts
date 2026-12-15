import { count } from 'drizzle-orm'

// Joriy xodim; xodim umuman yo'q bo'lsa needsSetup: true (birinchi admin yaratiladi).
export default defineEventHandler(async event => {
  if (!dbConfigured()) return { staff: null, needsSetup: false, dbReady: false }
  const db = await useDb()
  const [{ n }] = await db.select({ n: count() }).from(schema.staff)
  return { staff: await getStaff(event), needsSetup: n === 0, dbReady: true }
})
