// DEMO rejim uchun namunaviy CRM ma'lumotlari (haqiqiy baza ulanmagan paytda).
// Faqat bo'sh bazaga, faqat DATABASE_URL yo'q bo'lganda yoziladi.
import { count, eq } from 'drizzle-orm'
import productsJson from '../../data/products.json'
import type { DB } from './db'
import { schema, isDemo } from './db'

export const DEMO_LOGINS = [
  { login: 'admin', password: 'demo1234', role: 'admin' as const, name: 'Bosh admin' },
  { login: 'dilnoza', password: 'demo1234', role: 'operator' as const, name: 'Dilnoza (operator)' },
  { login: 'jasur', password: 'demo1234', role: 'operator' as const, name: 'Jasur (operator)' }
]

const NAMES = ['Aziz', 'Madina', 'Sherzod', 'Nilufar', 'Bekzod', 'Gulnora', 'Otabek', 'Shahnoza', 'Jahongir', 'Dildora', 'Rustam', 'Kamola', 'Sanjar', 'Zarina', 'Farrux', 'Malika', 'Ulugbek', 'Sevara']
const CITIES = ['Toshkent', 'Toshkent', 'Toshkent', 'Samarqand', 'Buxoro', 'Andijon', "Farg'ona", 'Xorazm', 'Namangan']

export async function seedDemo(db: DB) {
  if (!isDemo()) return
  const [{ n }] = await db.select({ n: count() }).from(schema.staff)
  if (n > 0) return

  const H = 3600_000
  const now = Date.now()
  const ago = (h: number) => new Date(now - h * H)
  const products = (productsJson as { slug: string; name: string; sizes: { ml: number; price: number }[] }[]).slice(0, 14)
  const pick = (i: number) => products[i % products.length]

  const staffRows = []
  for (const s of DEMO_LOGINS) {
    const [row] = await db.insert(schema.staff).values({
      login: s.login, name: s.name, role: s.role, passwordHash: await hashPassword(s.password),
      commission: s.role === 'operator' ? { type: 'percent', value: s.login === 'dilnoza' ? 5 : 4 } : null
    }).returning()
    staffRows.push(row)
  }
  const [, op1, op2] = staffRows

  const customers = []
  for (let i = 0; i < NAMES.length; i++) {
    const phone = `+99890${String(1234500 + i * 7919).slice(-7)}`
    const [c] = await db.insert(schema.customers).values({ phone, name: NAMES[i], city: CITIES[i % CITIES.length], source: i % 3 ? 'site_checkout' : 'site_callback', createdAt: ago(240 - i * 12) }).returning()
    customers.push(c)
  }

  // ---- buyurtmalar: turli holatlarda ----
  type O = { c: number; op?: typeof op1; status: any; delivery: string; plan: string; items: [number, number, number][]; paid?: [number, string][]; h: number; tracking?: string; cancel?: string }
  const orderDefs: O[] = [
    { c: 0, op: op1, status: 'closed', delivery: 'courier', plan: 'cash', items: [[0, 50, 1]], paid: [[1, 'cash']], h: 200 },
    { c: 1, op: op1, status: 'closed', delivery: 'bts', plan: 'click', items: [[1, 100, 1], [2, 30, 1]], paid: [[1, 'click']], h: 170, tracking: 'BTS24871933' },
    { c: 2, op: op2, status: 'closed', delivery: 'store', plan: 'cash', items: [[3, 30, 2]], paid: [[1, 'cash']], h: 150 },
    { c: 3, op: op1, status: 'delivered', delivery: 'bts', plan: 'cash', items: [[4, 50, 1]], paid: [[0.5, 'click']], h: 96, tracking: 'BTS24903318' },
    { c: 4, op: op2, status: 'shipped', delivery: 'bts', plan: 'uzum_nasiya', items: [[5, 100, 1]], paid: [[1, 'uzum_nasiya']], h: 50, tracking: 'BTS24955102' },
    { c: 5, op: op1, status: 'courier', delivery: 'courier', plan: 'cash', items: [[6, 50, 1], [7, 30, 1]], h: 20 },
    { c: 6, op: op2, status: 'confirmed', delivery: 'bts', plan: 'cash', items: [[8, 30, 1]], paid: [[0.3, 'payme']], h: 8 },
    { c: 7, status: 'new', delivery: 'courier', plan: 'cash', items: [[9, 50, 1]], h: 1.5 },
    { c: 8, status: 'new', delivery: 'bts', plan: 'cash', items: [[10, 30, 2]], h: 0.4 },
    { c: 9, op: op2, status: 'cancelled', delivery: 'courier', plan: 'cash', items: [[11, 100, 1]], h: 120, cancel: 'Qimmat' },
    { c: 10, op: op1, status: 'returned', delivery: 'bts', plan: 'cash', items: [[12, 50, 1]], h: 140, tracking: 'BTS24790054' }
  ]
  for (const d of orderDefs) {
    const items = d.items.map(([pi, ml, qty]) => {
      const p = pick(pi); const s = p.sizes.find(x => x.ml === ml) ?? p.sizes[0]
      return { slug: p.slug, title: p.name, ml: s.ml, qty, price: s.price }
    })
    const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0)
    const deliveryPrice = d.delivery === 'store' || subtotal >= 500000 ? 0 : d.delivery === 'courier' ? 30000 : 45000
    const total = subtotal + deliveryPrice
    const c = customers[d.c]
    const [row] = await db.insert(schema.orders).values({
      number: `tmp${d.c}`, customerId: c.id, operatorId: d.op?.id ?? null, status: d.status, delivery: d.delivery, paymentPlan: d.plan,
      subtotal, discount: 0, deliveryPrice, total, cancelReason: d.cancel ?? null, createdAt: ago(d.h), updatedAt: ago(Math.max(0, d.h - 2)),
      address: d.delivery === 'store' ? { branch: 'markaz' } : { city: c.city ?? 'Toshkent', street: `${['Yunusobod', 'Chilonzor', 'Mirzo Ulug\'bek', 'Markaz'][d.c % 4]} ${d.c + 3}-uy` }
    }).returning()
    await db.update(schema.orders).set({ number: String(1000 + row.id) }).where(eqId(row.id))
    await db.insert(schema.orderItems).values(items.map(i => ({ ...i, orderId: row.id })))
    let paid = 0
    for (const [share, method] of d.paid ?? []) {
      const amount = Math.round(total * share / 1000) * 1000
      paid += amount
      await db.insert(schema.payments).values({ orderId: row.id, amount, method, staffId: d.op?.id ?? null, createdAt: ago(Math.max(0, d.h - 3)) })
    }
    if (paid) await db.update(schema.orders).set({ paid }).where(eqId(row.id))
    if (d.tracking) await db.insert(schema.shipments).values({ orderId: row.id, tracking: d.tracking, status: d.status === 'returned' ? 'returned' : d.status === 'shipped' ? 'in_transit' : 'picked_up' })
    if (d.status === 'closed' && d.op?.commission) {
      await db.insert(schema.commissions).values({ staffId: d.op.id, orderId: row.id, amount: Math.round((total - deliveryPrice) * d.op.commission.value / 100), month: new Date().toISOString().slice(0, 7) })
    }
    await db.insert(schema.activities).values({ entity: 'order', entityId: row.id, kind: 'created', data: { source: 'site' }, createdAt: ago(d.h) })
    if (d.status !== 'new') await db.insert(schema.activities).values({ entity: 'order', entityId: row.id, staffId: d.op?.id ?? null, kind: 'status', data: { from: 'new', to: d.status }, createdAt: ago(Math.max(0, d.h - 1)) })
    // har bir saytdagi buyurtmaga lead
    await db.insert(schema.leads).values({
      customerId: c.id, source: 'site_checkout', orderId: row.id, operatorId: d.op?.id ?? null,
      status: d.status === 'new' ? 'new' : d.status === 'cancelled' ? 'rejected' : 'converted', rejectReason: d.status === 'cancelled' ? 'expensive' : null,
      createdAt: ago(d.h), updatedAt: ago(Math.max(0, d.h - 1))
    })
    if (d.status === 'returned') {
      await db.insert(schema.leads).values({ customerId: c.id, source: 'not_picked_up', operatorId: d.op?.id ?? null, note: `Buyurtma #${1000 + row.id} olib ketilmadi / qaytdi`, createdAt: ago(10) })
    }
  }

  // ---- qo'ng'iroq so'rovlari (buyurtmasiz) ----
  const leadDefs: { c: number; status: any; h: number; op?: typeof op1; cbIn?: number; reason?: string; note?: string; attempts?: number }[] = [
    { c: 11, status: 'new', h: 0.2 },
    { c: 12, status: 'new', h: 2 },
    { c: 13, status: 'callback', h: 26, op: op1, cbIn: -0.2, note: 'Kechqurun 17:00 dan keyin qo\'ng\'iroq qiling dedi', attempts: 1 },
    { c: 14, status: 'callback', h: 5, op: op1, cbIn: 3, note: 'Ishda, kechroq', attempts: 1 },
    { c: 15, status: 'no_answer', h: 30, op: op2, attempts: 2 },
    { c: 16, status: 'rejected', h: 60, op: op2, reason: 'bought_elsewhere', attempts: 1 },
    { c: 17, status: 'trash', h: 80, op: op1, note: 'Noto\'g\'ri raqam' }
  ]
  for (const l of leadDefs) {
    const [row] = await db.insert(schema.leads).values({
      customerId: customers[l.c].id, source: l.c % 2 ? 'site_callback' : 'ads', status: l.status, operatorId: l.op?.id ?? null,
      callbackAt: l.cbIn !== undefined ? new Date(now + l.cbIn * H) : null, rejectReason: l.reason ?? null, note: l.note ?? null,
      attempts: l.attempts ?? 0, createdAt: ago(l.h), updatedAt: ago(l.status === 'no_answer' ? 3 : Math.max(0, l.h - 1))
    }).returning()
    await db.insert(schema.activities).values({ entity: 'lead', entityId: row.id, kind: 'created', data: { source: 'site' }, createdAt: ago(l.h) })
    if (l.op) await db.insert(schema.activities).values({ entity: 'lead', entityId: row.id, staffId: l.op.id, kind: l.status === 'rejected' ? 'reject' : l.status, data: { reason: l.reason ?? null, note: l.note ?? null }, createdAt: ago(Math.max(0, l.h - 1)) })
  }
  // ---- katalog namunalari: naborlar va (o'chiq) aksiya ----
  const vars = await db.select({ id: schema.productVariants.id, ml: schema.productVariants.ml, productId: schema.productVariants.productId, price: schema.productVariants.price })
    .from(schema.productVariants).where(eq(schema.productVariants.active, true))
  const firstIds = [...new Set(vars.map(v => v.productId))].slice(0, 3)
  const fixed = firstIds.map(pid => vars.filter(v => v.productId === pid).sort((a, b) => a.ml - b.ml)[0]).filter(Boolean)
  if (fixed.length === 3) {
    const full = fixed.reduce((a, v) => a + v.price, 0)
    const [b1] = await db.insert(schema.bundles).values({ slug: 'sovga-uchligi', name: { uz: "Sovg'a uchligi", ru: 'Подарочное трио' }, price: Math.round(full * 0.85 / 1000) * 1000, oldPrice: full }).returning({ id: schema.bundles.id })
    await db.insert(schema.bundleItems).values(fixed.map(v => ({ bundleId: b1.id, variantId: v.id, qty: 1 })))
  }
  await db.insert(schema.bundles).values({ slug: 'istalgan-3-ta-30-ml', name: { uz: 'Istalgan 3 ta 30 ml', ru: 'Любые 3 по 30 мл' }, price: 790000, oldPrice: null, rule: { count: 3, ml: 30 } })
  await db.insert(schema.promotions).values({ title: { uz: "Navro'z chegirmasi", ru: 'Скидка на Навруз' }, target: { kind: 'collection', slug: 'women' }, discountType: 'percent', discountValue: 15, startsAt: new Date('2027-03-15'), endsAt: new Date('2027-03-25T23:59:59'), active: false })
}

const eqId = (id: number) => eq(schema.orders.id, id)
