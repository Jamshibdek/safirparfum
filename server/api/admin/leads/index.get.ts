import { and, desc, eq, ilike, or, sql } from 'drizzle-orm'

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const q = getQuery(event)
  const db = await useDb()
  const st = await getSettings(db)
  const L = schema.leads
  const conds = []
  if (q.status && q.status !== 'all') conds.push(eq(L.status, String(q.status) as any))
  if (q.q) {
    const s = `%${String(q.q).trim()}%`
    conds.push(or(ilike(schema.customers.name, s), ilike(schema.customers.phone, `%${String(q.q).replace(/\D/g, '')}%`)))
  }
  const page = Math.max(1, Number(q.page) || 1)
  const rows = await db.select({
    id: L.id, status: L.status, source: L.source, callbackAt: L.callbackAt, rejectReason: L.rejectReason, attempts: L.attempts,
    createdAt: L.createdAt, updatedAt: L.updatedAt, name: schema.customers.name, phone: schema.customers.phone,
    operator: schema.staff.name, orderNumber: schema.orders.number
  }).from(L)
    .innerJoin(schema.customers, eq(schema.customers.id, L.customerId))
    .leftJoin(schema.staff, eq(schema.staff.id, L.operatorId))
    .leftJoin(schema.orders, eq(schema.orders.id, L.orderId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(L.createdAt)).limit(50).offset((page - 1) * 50)
  const counts = await db.select({ status: L.status, n: sql<number>`count(*)::int` }).from(L).groupBy(L.status)
  return { items: rows.map(r => ({ ...r, phone: phoneFor(r.phone, me, st) })), counts: Object.fromEntries(counts.map(c => [c.status, c.n])), page }
})
