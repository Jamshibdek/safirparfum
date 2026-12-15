import { and, count, eq, ne } from 'drizzle-orm'
import { shopSettings } from '../utils/catalog'

// Saytdagi checkout [T16]. Narx va chegirma serverda qayta hisoblanadi (mijozdan kelgan narxga ishonilmaydi).
// Buyurtma "new" holatida tushadi va unga lead ochiladi — operator qo'ng'iroq qilib tasdiqlaydi.
type Body = {
  name?: string; phone?: string; phone2?: string
  lines?: { slug: string; ml: number; qty: number }[]
  method?: 'delivery' | 'pickup'; city?: string; street?: string; note?: string; branch?: string
  payment?: string; promo?: string
}

export default defineEventHandler(async event => {
  const b = await readBody<Body>(event)
  const phone = normalizePhone(b?.phone)
  if (!phone) throw createError({ statusCode: 400, statusMessage: 'Invalid phone' })
  const name = String(b.name ?? '').trim().slice(0, 80)
  if (name.length < 2) throw createError({ statusCode: 400, statusMessage: 'Invalid name' })
  if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 50) throw createError({ statusCode: 400, statusMessage: 'Empty cart' })

  const items = await Promise.all(b.lines.map(async l => {
    const v = await catalogVariant(String(l.slug), Number(l.ml))
    const qty = Math.min(20, Math.max(1, Math.floor(Number(l.qty) || 1)))
    if (!v) throw createError({ statusCode: 400, statusMessage: `Unknown item ${l.slug} ${l.ml}` })
    return { slug: v.product.slug, title: v.product.name, ml: v.size.ml, qty, price: v.size.price }
  }))
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
  const delivery = b.method === 'pickup' ? 'store' : (b.city === 'Toshkent' ? 'courier' : 'bts')
  const db = await useDb()

  // promokod: bitta raqamga bir marta [T9]
  let discount = 0
  let promoCode: string | null = null
  const promo = b.promo ? await findPromoCode(db, String(b.promo)) : null
  const usedTotal = promo?.maxUses ? (await db.select({ n: count() }).from(schema.orders).where(and(eq(schema.orders.promoCode, promo.code), ne(schema.orders.status, 'cancelled'))))[0].n : 0
  if (promo && subtotal >= promo.minTotal && (!promo.maxUses || usedTotal < promo.maxUses)) {
    const used = await db.select({ id: schema.orders.id }).from(schema.orders)
      .innerJoin(schema.customers, eq(schema.customers.id, schema.orders.customerId))
      .where(and(eq(schema.customers.phone, phone), eq(schema.orders.promoCode, promo.code), ne(schema.orders.status, 'cancelled'))).limit(1)
    if (!used[0]) {
      discount = promoDiscount(promo, subtotal)
      promoCode = promo.code
    }
  }
  const d = shopSettings.delivery
  const deliveryPrice = delivery === 'store' || subtotal - discount >= d.freeFrom ? 0 : (delivery === 'courier' ? d.tashkent : d.regions)
  const total = subtotal - discount + deliveryPrice
  const paymentPlan = ['cash', 'card', 'click', 'payme', 'uzum', 'uzum_nasiya'].includes(String(b.payment)) ? String(b.payment) : 'cash'

  const customer = await upsertCustomer(db, { phone, name, city: b.city ?? null, source: 'site_checkout' })
  // raqam id'dan olinadi (1000 + id): avval vaqtinchalik qiymat bilan yoziladi — poyga holati bo'lmaydi
  const [row] = await db.insert(schema.orders).values({
    number: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, customerId: customer.id, delivery, paymentPlan, subtotal, discount, deliveryPrice, total, promoCode,
    address: b.method === 'pickup' ? { branch: b.branch } : { city: b.city, street: String(b.street ?? '').slice(0, 200), note: b.note?.slice(0, 300) },
    note: b.phone2 ? `2-raqam: ${normalizePhone(b.phone2) ?? b.phone2}` : null
  }).returning()
  const [order] = await db.update(schema.orders).set({ number: String(1000 + row.id) }).where(eq(schema.orders.id, row.id)).returning()
  await db.insert(schema.orderItems).values(items.map(i => ({ ...i, orderId: order.id })))
  const [lead] = await db.insert(schema.leads).values({ customerId: customer.id, source: 'site_checkout', orderId: order.id }).returning({ id: schema.leads.id })
  await logActivity(db, { entity: 'order', entityId: order.id, kind: 'created', data: { source: 'site', leadId: lead.id } })
  return { id: order.number, subtotal, discount, delivery: deliveryPrice, total, promoApplied: !!promoCode }
})
