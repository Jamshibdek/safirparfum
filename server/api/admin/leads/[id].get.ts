import { and, desc, eq, ne } from 'drizzle-orm'

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  const st = await getSettings(db)
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, id)).limit(1)
  if (!lead) throw createError({ statusCode: 404 })
  const [c] = await db.select().from(schema.customers).where(eq(schema.customers.id, lead.customerId)).limit(1)
  const order = lead.orderId ? (await db.select().from(schema.orders).where(eq(schema.orders.id, lead.orderId)).limit(1))[0] ?? null : null
  const items = order ? await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id)) : []
  const history = await db.select({ id: schema.activities.id, kind: schema.activities.kind, data: schema.activities.data, createdAt: schema.activities.createdAt, staff: schema.staff.name })
    .from(schema.activities).leftJoin(schema.staff, eq(schema.staff.id, schema.activities.staffId))
    .where(and(eq(schema.activities.entity, 'lead'), eq(schema.activities.entityId, id))).orderBy(desc(schema.activities.createdAt))
  const pastOrders = await db.select({ number: schema.orders.number, total: schema.orders.total, status: schema.orders.status, createdAt: schema.orders.createdAt })
    .from(schema.orders).where(and(eq(schema.orders.customerId, c.id), order ? ne(schema.orders.id, order.id) : undefined)).orderBy(desc(schema.orders.createdAt)).limit(10)
  const masked = me.role === 'operator' && st.mask_phone_for_operators
  return {
    lead, order, items, history, pastOrders,
    customer: { ...c, phone: phoneFor(c.phone, me, st), tel: masked ? null : c.phone }
  }
})
