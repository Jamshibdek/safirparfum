import { eq, sql } from 'drizzle-orm'

// Admin: yangi atir (nomi, brendi, jinsi) — qolgani tahrirlash sahifasida
export default defineEventHandler(async event => {
  const me = await requireStaff(event, 'admin')
  const b = await readBody<{ name?: string; brand?: string; gender?: string }>(event)
  const name = String(b?.name ?? '').trim().slice(0, 120)
  if (name.length < 2) throw createError({ statusCode: 400, statusMessage: 'name required' })
  const brand = String(b.brand || 'safir').slice(0, 64)
  const gender = ['men', 'women', 'unisex'].includes(String(b.gender)) ? String(b.gender) : 'unisex'
  const db = await useDb()
  let slug = slugify(`${brand === 'safir' ? 'sefir-parfum' : brand} ${name}`)
  const [taken] = await db.select({ id: schema.products.id }).from(schema.products).where(eq(schema.products.slug, slug)).limit(1)
  if (taken) slug = `${slug}-${Date.now().toString(36).slice(-4)}`
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${schema.products.sort}), 0)` }).from(schema.products)
  const [row] = await db.insert(schema.products).values({
    slug, name, brand, gender, active: false, sort: Number(max) + 1,
    attrs: { isNew: true, createdAt: new Date().toISOString().slice(0, 10) }
  }).returning({ id: schema.products.id })
  await db.insert(schema.productVariants).values(SIZES.map(ml => ({ productId: row.id, ml, price: 0, stock: 0, active: false })))
  await logActivity(db, { entity: 'product', entityId: row.id, staffId: me.id, kind: 'created', data: { name } })
  invalidateCatalog()
  return { id: row.id }
})
