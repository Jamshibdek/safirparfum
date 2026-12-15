import { and, asc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm'

// Operator ekrani: "hozir kimga qo'ng'iroq qilish kerak" [T1–T4].
// Tartib: vaqti kelgan qayta qo'ng'iroqlar → yangilar → ko'tarmaganlar (retry vaqti o'tgan).
export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const db = await useDb()
  const st = await getSettings(db)
  const now = new Date()
  const retry = new Date(now.getTime() - st.no_answer_retry_minutes * 60_000)
  const L = schema.leads
  const rows = await db.select({
    id: L.id, status: L.status, source: L.source, callbackAt: L.callbackAt, attempts: L.attempts, note: L.note,
    createdAt: L.createdAt, updatedAt: L.updatedAt, orderId: L.orderId, operatorId: L.operatorId,
    customerId: schema.customers.id, name: schema.customers.name, phone: schema.customers.phone,
    orderNumber: schema.orders.number, orderTotal: schema.orders.total
  }).from(L)
    .innerJoin(schema.customers, eq(schema.customers.id, L.customerId))
    .leftJoin(schema.orders, eq(schema.orders.id, L.orderId))
    .where(and(
      or(isNull(L.operatorId), eq(L.operatorId, me.id)),
      or(
        eq(L.status, 'new'),
        and(eq(L.status, 'callback'), lte(L.callbackAt, now)),
        and(eq(L.status, 'no_answer'), lte(L.updatedAt, retry))
      )
    ))
    .orderBy(
      sql`case ${L.status} when 'callback' then 0 when 'new' then 1 else 2 end`,
      asc(sql`coalesce(${L.callbackAt}, ${L.createdAt})`)
    ).limit(100)
  const upcoming = await db.select({ id: L.id, callbackAt: L.callbackAt, name: schema.customers.name })
    .from(L).innerJoin(schema.customers, eq(schema.customers.id, L.customerId))
    .where(and(eq(L.status, 'callback'), sql`${L.callbackAt} > ${now}`, or(isNull(L.operatorId), eq(L.operatorId, me.id))))
    .orderBy(asc(L.callbackAt)).limit(20)
  return {
    now: now.toISOString(),
    items: rows.map(r => ({ ...r, phone: phoneFor(r.phone, me, st), tel: me.role === 'operator' && st.mask_phone_for_operators ? null : r.phone })),
    upcoming
  }
})
