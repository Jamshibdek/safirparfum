import { and, eq } from 'drizzle-orm'

type Loc = { uz: string; ru: string }
type Body = {
  name?: string; brand?: string; gender?: string; active?: boolean; sort?: number
  description?: Loc; notes?: { top: string[]; heart: string[]; base: string[] }; images?: string[]; videos?: string[]
  attrs?: { tagline?: Loc; families?: string[]; seasons?: string[]; time?: string; badge?: string | null; featured?: boolean; isNew?: boolean; concentration?: string; longevity?: number; sillage?: number; photoFit?: string | null }
  variants?: { ml: number; price: number; oldPrice?: number | null; stock: number; active: boolean }[]
}
const loc = (v: any): Loc => ({ uz: String(v?.uz ?? '').slice(0, 4000), ru: String(v?.ru ?? '').slice(0, 4000) })
const strs = (v: any, n = 30) => (Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean).slice(0, n) : [])
const int = (v: any) => Math.max(0, Math.round(Number(v) || 0))

// Admin: atirni tahrirlash — matnlar, notalar, rasmlar, 10–100 ml variantlar [T18]
export default defineEventHandler(async event => {
  const me = await requireStaff(event, 'admin')
  const id = Number(getRouterParam(event, 'id'))
  const b = await readBody<Body>(event)
  const db = await useDb()
  const [cur] = await db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1)
  if (!cur) throw createError({ statusCode: 404, statusMessage: 'Not found' })

  const set: Record<string, unknown> = { updatedAt: new Date() }
  if (b.name !== undefined) { const n = String(b.name).trim().slice(0, 120); if (n.length < 2) throw createError({ statusCode: 400, statusMessage: 'name required' }); set.name = n }
  if (b.brand) set.brand = String(b.brand).slice(0, 64)
  if (b.gender && ['men', 'women', 'unisex'].includes(b.gender)) set.gender = b.gender
  if (typeof b.active === 'boolean') set.active = b.active
  if (Number.isFinite(b.sort)) set.sort = Math.round(b.sort!)
  if (b.description) set.description = loc(b.description)
  if (b.notes) set.notes = { top: strs(b.notes.top), heart: strs(b.notes.heart), base: strs(b.notes.base) }
  if (b.images) set.images = strs(b.images, 20)
  if (b.videos) set.videos = strs(b.videos, 10)
  if (b.attrs) {
    const a = { ...(cur.attrs ?? {}) } as Record<string, any>
    const x = b.attrs
    if (x.tagline) a.tagline = loc(x.tagline)
    if (x.families) { a.families = strs(x.families, 6); set.family = a.families[0] ?? null }
    if (x.seasons) a.seasons = strs(x.seasons, 4)
    if (x.time && ['day', 'evening', 'any'].includes(x.time)) a.time = x.time
    if (x.badge !== undefined) a.badge = ['top', 'new', 'sale'].includes(String(x.badge)) ? x.badge : null
    if (typeof x.featured === 'boolean') a.featured = x.featured
    if (typeof x.isNew === 'boolean') a.isNew = x.isNew
    if (x.concentration !== undefined) a.concentration = String(x.concentration).slice(0, 20)
    if (x.longevity !== undefined) a.longevity = Math.min(5, Math.max(1, Math.round(Number(x.longevity) || 3)))
    if (x.sillage !== undefined) a.sillage = Math.min(5, Math.max(1, Math.round(Number(x.sillage) || 3)))
    if (x.photoFit !== undefined) a.photoFit = x.photoFit === 'contain' || x.photoFit === 'cover' ? x.photoFit : null
    set.attrs = a
  }
  if (b.variants) {
    for (const v of b.variants) {
      if (!SIZES.includes(Number(v.ml))) continue
      const price = int(v.price)
      const active = !!v.active && price > 0
      const vals = { price, oldPrice: v.oldPrice ? int(v.oldPrice) || null : null, stock: int(v.stock), active }
      const [ex] = await db.select({ id: schema.productVariants.id }).from(schema.productVariants)
        .where(and(eq(schema.productVariants.productId, id), eq(schema.productVariants.ml, Number(v.ml)))).limit(1)
      if (ex) await db.update(schema.productVariants).set(vals).where(eq(schema.productVariants.id, ex.id))
      else await db.insert(schema.productVariants).values({ productId: id, ml: Number(v.ml), ...vals })
    }
  }
  await db.update(schema.products).set(set).where(eq(schema.products.id, id))
  await logActivity(db, { entity: 'product', entityId: id, staffId: me.id, kind: 'updated', data: { fields: Object.keys(b) } })
  invalidateCatalog()
  return { ok: true }
})
