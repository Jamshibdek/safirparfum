import { asc, eq } from 'drizzle-orm'

export default defineEventHandler(async event => {
  await requireStaff(event, 'admin')
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  const [p] = await db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1)
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const variants = await db.select().from(schema.productVariants).where(eq(schema.productVariants.productId, id)).orderBy(asc(schema.productVariants.ml))
  return { ...p, variants }
})
