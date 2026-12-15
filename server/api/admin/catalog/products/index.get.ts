import { asc } from 'drizzle-orm'

// Admin: atirlar ro'yxati (faol va nofaol), variantlar qisqacha
export default defineEventHandler(async event => {
  await requireStaff(event, 'admin')
  const db = await useDb()
  const [rows, vars] = await Promise.all([
    db.select({ id: schema.products.id, slug: schema.products.slug, name: schema.products.name, brand: schema.products.brand, gender: schema.products.gender, active: schema.products.active, images: schema.products.images, attrs: schema.products.attrs, sort: schema.products.sort })
      .from(schema.products).orderBy(asc(schema.products.sort), asc(schema.products.id)),
    db.select().from(schema.productVariants).orderBy(asc(schema.productVariants.ml))
  ])
  return rows.map(r => ({
    id: r.id, slug: r.slug, name: r.name, brand: r.brand, gender: r.gender, active: r.active, image: r.images[0] ?? null,
    badge: (r.attrs as any)?.badge ?? null,
    variants: vars.filter(v => v.productId === r.id).map(v => ({ ml: v.ml, price: v.price, stock: v.stock, active: v.active }))
  }))
})
