import { eq, sql } from 'drizzle-orm'

// Qisman yoki to'liq to'lov [T11, T13]: istalgan summa, bir nechta marta.
export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const id = Number(getRouterParam(event, 'id'))
  const b = await readBody<{ amount?: number; method?: string; note?: string }>(event)
  const amount = Math.round(Number(b.amount))
  if (!Number.isFinite(amount) || amount === 0) throw createError({ statusCode: 400, statusMessage: 'amount required' })
  if (amount < 0 && me.role !== 'admin') throw createError({ statusCode: 403, statusMessage: 'Refunds: admin only' })
  const methods = ['cash', 'courier_card', 'click', 'payme', 'uzum', 'uzum_nasiya', 'transfer']
  if (!methods.includes(String(b.method))) throw createError({ statusCode: 400, statusMessage: 'method required' })
  const db = await useDb()
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1)
  if (!o) throw createError({ statusCode: 404 })
  await db.insert(schema.payments).values({ orderId: id, amount, method: String(b.method), staffId: me.id, note: b.note || null })
  const [{ paid }] = await db.select({ paid: sql<number>`coalesce(sum(${schema.payments.amount}), 0)::int` }).from(schema.payments).where(eq(schema.payments.orderId, id))
  await db.update(schema.orders).set({ paid, updatedAt: new Date() }).where(eq(schema.orders.id, id))
  await logActivity(db, { entity: 'order', entityId: id, staffId: me.id, kind: 'payment', data: { amount, method: b.method, paid, total: o.total } })
  await maybeCloseOrder(db, id, me.id)
  return { paid, total: o.total, left: Math.max(0, o.total - paid) }
})
