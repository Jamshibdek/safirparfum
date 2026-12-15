import { eq } from 'drizzle-orm'

// Operator qo'lda buyurtma yaratadi (masalan, qo'ng'iroq formasidan kelgan leaddan) [T16].
type Body = {
  leadId?: number; phone?: string; name?: string
  items: { slug: string; ml: number; qty: number; price?: number }[]
  delivery: 'bts' | 'courier' | 'store' | 'branch'; address?: Record<string, string>
  paymentPlan?: string; deliveryPrice?: number; discount?: number; note?: string
}

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const b = await readBody<Body>(event)
  const db = await useDb()
  let customerId: number
  let lead: typeof schema.leads.$inferSelect | undefined
  if (b.leadId) {
    ;[lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, b.leadId)).limit(1)
    if (!lead) throw createError({ statusCode: 404, statusMessage: 'lead not found' })
    if (lead.orderId) throw createError({ statusCode: 409, statusMessage: 'lead already has order' })
    customerId = lead.customerId
  } else {
    const phone = normalizePhone(b.phone)
    if (!phone) throw createError({ statusCode: 400, statusMessage: 'Invalid phone' })
    customerId = (await upsertCustomer(db, { phone, name: b.name ?? null, source: 'manual' })).id
  }
  if (b.name && b.leadId) await db.update(schema.customers).set({ name: b.name }).where(eq(schema.customers.id, customerId))
  if (!Array.isArray(b.items) || !b.items.length) throw createError({ statusCode: 400, statusMessage: 'items required' })
  if (!['bts', 'courier', 'store', 'branch'].includes(b.delivery)) throw createError({ statusCode: 400, statusMessage: 'delivery required' })

  // narx katalogdan; admin narxni qo'lda o'zgartira oladi (masalan, kelishilgan chegirma)
  const items = await Promise.all(b.items.map(async l => {
    const v = await catalogVariant(l.slug, Number(l.ml))
    if (!v) throw createError({ statusCode: 400, statusMessage: `Unknown item ${l.slug} ${l.ml}` })
    const price = me.role === 'admin' && Number.isFinite(l.price) ? Math.max(0, Math.round(l.price!)) : v.size.price
    return { slug: v.product.slug, title: v.product.name, ml: v.size.ml, qty: Math.max(1, Math.floor(l.qty || 1)), price }
  }))
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
  const discount = Math.min(subtotal, Math.max(0, Math.round(b.discount || 0)))
  const deliveryPrice = Math.max(0, Math.round(b.deliveryPrice || 0))
  const [row] = await db.insert(schema.orders).values({
    number: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, customerId, operatorId: me.id, status: 'confirmed',
    delivery: b.delivery, address: b.address ?? null, paymentPlan: b.paymentPlan || 'cash',
    subtotal, discount, deliveryPrice, total: subtotal - discount + deliveryPrice, note: b.note || null
  }).returning()
  const [order] = await db.update(schema.orders).set({ number: String(1000 + row.id) }).where(eq(schema.orders.id, row.id)).returning()
  await db.insert(schema.orderItems).values(items.map(i => ({ ...i, orderId: order.id })))
  await logActivity(db, { entity: 'order', entityId: order.id, staffId: me.id, kind: 'created', data: { source: 'manual', leadId: lead?.id ?? null } })
  if (lead) {
    await db.update(schema.leads).set({ status: 'converted', orderId: order.id, operatorId: lead.operatorId ?? me.id, updatedAt: new Date() }).where(eq(schema.leads.id, lead.id))
    await logActivity(db, { entity: 'lead', entityId: lead.id, staffId: me.id, kind: 'convert', data: { from: lead.status, to: 'converted', order: order.number } })
  }
  return order
})
