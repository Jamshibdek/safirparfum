import { and, desc, eq, ilike, or, sql } from 'drizzle-orm'

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const q = getQuery(event)
  const db = await useDb()
  const st = await getSettings(db)
  const O = schema.orders
  const conds = []
  if (q.status && q.status !== 'all') conds.push(eq(O.status, String(q.status) as any))
  if (q.mine) conds.push(eq(O.operatorId, me.id))
  if (q.q) {
    const s = String(q.q).trim()
    conds.push(or(eq(O.number, s), ilike(schema.customers.name, `%${s}%`), ilike(schema.customers.phone, `%${s.replace(/\D/g, '') || s}%`)))
  }
  const page = Math.max(1, Number(q.page) || 1)
  const rows = await db.select({
    id: O.id, number: O.number, status: O.status, total: O.total, paid: O.paid, delivery: O.delivery, paymentPlan: O.paymentPlan,
    createdAt: O.createdAt, name: schema.customers.name, phone: schema.customers.phone, operator: schema.staff.name
  }).from(O)
    .innerJoin(schema.customers, eq(schema.customers.id, O.customerId))
    .leftJoin(schema.staff, eq(schema.staff.id, O.operatorId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(O.createdAt)).limit(50).offset((page - 1) * 50)
  const counts = await db.select({ status: O.status, n: sql<number>`count(*)::int` }).from(O).groupBy(O.status)
  return { items: rows.map(r => ({ ...r, phone: phoneFor(r.phone, me, st) })), counts: Object.fromEntries(counts.map(c => [c.status, c.n])), page }
})
