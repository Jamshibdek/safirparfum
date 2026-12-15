import { desc, eq, ilike, or, sql } from 'drizzle-orm'

// Mijozlar bazasi [T8]: buyurtmalar soni va jami xarid bilan.
export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const q = getQuery(event)
  const db = await useDb()
  const st = await getSettings(db)
  const C = schema.customers
  const s = String(q.q ?? '').trim()
  const rows = await db.select({
    id: C.id, name: C.name, phone: C.phone, city: C.city, source: C.source, createdAt: C.createdAt,
    orders: sql<number>`count(${schema.orders.id})::int`,
    spent: sql<number>`coalesce(sum(case when ${schema.orders.status} = 'closed' then ${schema.orders.total} end), 0)::int`
  }).from(C).leftJoin(schema.orders, eq(schema.orders.customerId, C.id))
    .where(s ? or(ilike(C.name, `%${s}%`), ilike(C.phone, `%${s.replace(/\D/g, '') || s}%`)) : undefined)
    .groupBy(C.id).orderBy(desc(C.createdAt)).limit(100)
  return rows.map(r => ({ ...r, phone: phoneFor(r.phone, me, st) }))
})
