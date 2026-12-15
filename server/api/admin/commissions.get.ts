import { and, eq, sql } from 'drizzle-orm'

// Operator oyligi (komissiya) [T6]: oy bo'yicha. Operator faqat o'zinikini ko'radi.
export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const month = String(getQuery(event).month || new Date().toISOString().slice(0, 7))
  const db = await useDb()
  const C = schema.commissions
  return db.select({ staffId: C.staffId, name: schema.staff.name, orders: sql<number>`count(*)::int`, amount: sql<number>`sum(${C.amount})::int` })
    .from(C).innerJoin(schema.staff, eq(schema.staff.id, C.staffId))
    .where(and(eq(C.month, month), me.role === 'admin' ? undefined : eq(C.staffId, me.id)))
    .groupBy(C.staffId, schema.staff.name)
})
