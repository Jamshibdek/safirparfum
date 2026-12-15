import { and, eq, isNull, lte, or } from 'drizzle-orm'

// Qayta qo'ng'iroq signali [T4]: admin panel har 30 soniyada so'raydi; vaqti kelganlar bir marta qaytariladi.
export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const db = await useDb()
  const L = schema.leads
  const due = await db.select({ id: L.id, callbackAt: L.callbackAt, name: schema.customers.name, note: L.note })
    .from(L).innerJoin(schema.customers, eq(schema.customers.id, L.customerId))
    .where(and(eq(L.status, 'callback'), lte(L.callbackAt, new Date()), isNull(L.remindedAt), or(isNull(L.operatorId), eq(L.operatorId, me.id))))
    .limit(20)
  for (const d of due) await db.update(L).set({ remindedAt: new Date() }).where(eq(L.id, d.id))
  return due
})
