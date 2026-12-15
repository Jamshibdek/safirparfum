import { count } from 'drizzle-orm'

// Joriy xodim; xodim umuman yo'q bo'lsa needsSetup: true (birinchi admin yaratiladi).
// demo: haqiqiy baza ulanmagan — ichki namunaviy baza ishlayapti.
export default defineEventHandler(async event => {
  const db = await useDb()
  const [{ n }] = await db.select({ n: count() }).from(schema.staff)
  return { staff: await getStaff(event), needsSetup: n === 0, dbReady: true, demo: isDemo() }
})
