import { and, eq, gte, isNull, lte, or, sql } from 'drizzle-orm'

// Bosh sahifa raqamlari: bugungi so'rov/buyurtmalar, navbat, olinmagan to'lovlar.
export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const db = await useDb()
  const day = new Date(); day.setHours(0, 0, 0, 0)
  const L = schema.leads, O = schema.orders
  const [[leadsToday], [ordersToday], [queue], [unpaid]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(L).where(gte(L.createdAt, day)),
    db.select({ n: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(${O.total}),0)::int` }).from(O).where(gte(O.createdAt, day)),
    db.select({ n: sql<number>`count(*)::int` }).from(L).where(and(or(isNull(L.operatorId), eq(L.operatorId, me.id)), or(eq(L.status, 'new'), and(eq(L.status, 'callback'), lte(L.callbackAt, new Date()))))),
    db.select({ n: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(${O.total} - ${O.paid}),0)::int` }).from(O).where(sql`${O.status} in ('shipped','courier','ready_pickup','delivered') and ${O.paid} < ${O.total}`)
  ])
  return { leadsToday: leadsToday.n, ordersToday: ordersToday.n, revenueToday: ordersToday.sum, queue: queue.n, unpaidOrders: unpaid.n, unpaidSum: unpaid.sum }
})
