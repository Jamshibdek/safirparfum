import { eq } from 'drizzle-orm'

// Holat o'zgarishi (ORDER_FLOW bo'yicha), yetkazish ma'lumotlari, izoh, BTS trek raqami.
type Body = { status?: string; cancelReason?: string; note?: string; delivery?: string; address?: Record<string, string>; paymentPlan?: string; tracking?: string }

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const id = Number(getRouterParam(event, 'id'))
  const b = await readBody<Body>(event)
  const db = await useDb()
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1)
  if (!o) throw createError({ statusCode: 404 })
  const set: Partial<typeof schema.orders.$inferInsert> = { updatedAt: new Date() }
  if (b.status && b.status !== o.status) {
    if (!(ORDER_FLOW[o.status] ?? []).includes(b.status) && me.role !== 'admin') {
      throw createError({ statusCode: 400, statusMessage: `Cannot go ${o.status} → ${b.status}` })
    }
    if (b.status === 'cancelled' && !b.cancelReason?.trim()) throw createError({ statusCode: 400, statusMessage: 'cancelReason required' })
    set.status = b.status as any
    if (b.status === 'cancelled') set.cancelReason = b.cancelReason!.trim()
    if (!o.operatorId) set.operatorId = me.id
  }
  if (b.note !== undefined) set.note = b.note || null
  if (b.delivery && ['bts', 'courier', 'store', 'branch'].includes(b.delivery)) set.delivery = b.delivery
  if (b.address) set.address = b.address
  if (b.paymentPlan) set.paymentPlan = b.paymentPlan
  const [u] = await db.update(schema.orders).set(set).where(eq(schema.orders.id, id)).returning()
  if (set.status) await logActivity(db, { entity: 'order', entityId: id, staffId: me.id, kind: 'status', data: { from: o.status, to: set.status, reason: set.cancelReason ?? null } })
  else await logActivity(db, { entity: 'order', entityId: id, staffId: me.id, kind: 'edit', data: { fields: Object.keys(b) } })

  if (b.tracking?.trim()) {
    const [sh] = await db.select().from(schema.shipments).where(eq(schema.shipments.orderId, id)).limit(1)
    if (sh) await db.update(schema.shipments).set({ tracking: b.tracking.trim(), updatedAt: new Date() }).where(eq(schema.shipments.id, sh.id))
    else await db.insert(schema.shipments).values({ orderId: id, carrier: 'bts', tracking: b.tracking.trim() })
  }
  // jo'natilmagan va olib ketilmagan buyurtma → operatorga qayta qo'ng'iroq leadi [T7]
  if (set.status === 'returned') {
    await db.insert(schema.leads).values({ customerId: o.customerId, source: 'not_picked_up', orderId: null, operatorId: o.operatorId, note: `Buyurtma #${o.number} olib ketilmadi / qaytdi` })
  }
  if (set.status === 'delivered') await maybeCloseOrder(db, id, me.id)
  return u
})
