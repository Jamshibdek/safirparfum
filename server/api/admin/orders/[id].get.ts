import { and, desc, eq } from 'drizzle-orm'

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  const st = await getSettings(db)
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1)
  if (!o) throw createError({ statusCode: 404 })
  const [c] = await db.select().from(schema.customers).where(eq(schema.customers.id, o.customerId)).limit(1)
  const [items, pays, ships, history] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id)),
    db.select({ id: schema.payments.id, amount: schema.payments.amount, method: schema.payments.method, note: schema.payments.note, createdAt: schema.payments.createdAt, staff: schema.staff.name })
      .from(schema.payments).leftJoin(schema.staff, eq(schema.staff.id, schema.payments.staffId)).where(eq(schema.payments.orderId, id)).orderBy(desc(schema.payments.createdAt)),
    db.select().from(schema.shipments).where(eq(schema.shipments.orderId, id)),
    db.select({ id: schema.activities.id, kind: schema.activities.kind, data: schema.activities.data, createdAt: schema.activities.createdAt, staff: schema.staff.name })
      .from(schema.activities).leftJoin(schema.staff, eq(schema.staff.id, schema.activities.staffId))
      .where(and(eq(schema.activities.entity, 'order'), eq(schema.activities.entityId, id))).orderBy(desc(schema.activities.createdAt))
  ])
  const operator = o.operatorId ? (await db.select({ name: schema.staff.name }).from(schema.staff).where(eq(schema.staff.id, o.operatorId)))[0]?.name ?? null : null
  const masked = me.role === 'operator' && st.mask_phone_for_operators
  return {
    order: o, operator, items, payments: pays, shipments: ships, history,
    next: ORDER_FLOW[o.status] ?? [],
    customer: { ...c, phone: phoneFor(c.phone, me, st), tel: masked ? null : c.phone }
  }
})
