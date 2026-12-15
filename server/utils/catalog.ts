// Katalog bazada [2-bosqich]: atirlar, 10–100 ml variantlar [T18], naborlar [T17], aksiyalar [T10], promokodlar [T9].
// Baza bo'sh bo'lsa data/*.json dan bir marta ko'chiriladi. Sayt shu yerdan o'qiydi; server narxni ham shu yerdan oladi.
import { asc, count, eq } from 'drizzle-orm'
import productsJson from '../../data/products.json'
import settingsJson from '../../data/settings.json'

type Loc = { uz: string; ru: string }
export type SiteSize = { ml: number; price: number; oldPrice: number | null; stock: number }
export type SiteProduct = Record<string, any> & { id: number; slug: string; name: string; brand: string; sizes: SiteSize[]; discount: number }
export type SiteBundle = { id: number; slug: string; name: Loc; price: number; oldPrice: number | null; image: string | null; rule: { count: number; ml: number } | null; items: { slug: string; ml: number; qty: number }[] }
export type Catalog = { products: SiteProduct[]; hidden: SiteProduct[]; bundles: SiteBundle[] }

export const SIZES = [10, 20, 30, 50, 100]
export const shopSettings = settingsJson as { delivery: { tashkent: number; regions: number; freeFrom: number } }
export const baseProducts = productsJson as unknown as SiteProduct[]

// products ustunlariga sig'maganlar attrs ga yoziladi
const OWN = ['slug', 'name', 'brand', 'gender', 'notes', 'description', 'images', 'videos', 'sizes']
export function splitProduct(p: Record<string, any>) {
  const attrs: Record<string, any> = {}
  for (const [k, v] of Object.entries(p)) if (!OWN.includes(k)) attrs[k] = v
  return {
    row: { slug: p.slug, name: p.name, brand: p.brand, gender: p.gender, family: p.families?.[0] ?? null, notes: p.notes, description: p.description, images: p.images ?? [], videos: p.videos ?? [] },
    attrs
  }
}

export async function ensureCatalogSeed(db: DB) {
  const [{ n }] = await db.select({ n: count() }).from(schema.products)
  if (n === 0) {
    for (const [i, p] of baseProducts.entries()) {
      const { row, attrs } = splitProduct(p)
      const [ins] = await db.insert(schema.products).values({ ...row, attrs, sort: i }).returning({ id: schema.products.id })
      await db.insert(schema.productVariants).values(p.sizes.map((s: SiteSize) => ({ productId: ins.id, ml: s.ml, price: s.price, oldPrice: s.oldPrice, stock: s.stock })))
    }
  }
  const [{ c }] = await db.select({ c: count() }).from(schema.promoCodes)
  if (c === 0) {
    // boshlang'ich promokodlar (keyin admin paneldan boshqariladi)
    await db.insert(schema.promoCodes).values([
      { code: 'SEFIR10', type: 'percent', value: 10, minTotal: 0 },
      { code: 'YANGI50', type: 'amount', value: 50000, minTotal: 500000 }
    ])
  }
}

const round1000 = (n: number) => Math.round(n / 1000) * 1000
export function promoDiscount(p: { type: string; value: number }, subtotal: number) {
  return p.type === 'percent' ? round1000(subtotal * p.value / 100) : Math.min(subtotal, p.value)
}

type Promo = typeof schema.promotions.$inferSelect
function promoFor(p: SiteProduct, list: Promo[], collectionMatch: (p: SiteProduct, slug: string) => boolean) {
  let best: Promo | null = null
  for (const a of list) {
    const t = a.target
    const hit = t.kind === 'all' || (t.kind === 'product' && t.ids?.includes(p._rowId)) || (t.kind === 'collection' && !!t.slug && collectionMatch(p, t.slug))
    if (hit && (!best || a.discountValue > best.discountValue)) best = a
  }
  return best
}
const COLLECTION_RULES: Record<string, (p: SiteProduct) => boolean> = {
  men: p => p.gender === 'men', women: p => p.gender === 'women', unisex: p => p.gender === 'unisex',
  new: p => !!p.isNew, top: p => p.badge === 'top', summer: p => p.seasons?.includes('summer'), evening: p => p.time === 'evening'
}
export const PROMO_COLLECTIONS = Object.keys(COLLECTION_RULES)

let cache: { at: number; data: Catalog } | null = null
export function invalidateCatalog() { cache = null }

/** Saytga ko'rinadigan katalog (20 soniya keshlanadi; admin o'zgartirsa darhol yangilanadi). */
export async function loadCatalog(): Promise<Catalog> {
  if (cache && Date.now() - cache.at < 20_000) return cache.data
  const db = await useDb()
  const [rows, vars, promos, bRows, bItems] = await Promise.all([
    db.select().from(schema.products).orderBy(asc(schema.products.sort), asc(schema.products.id)),
    db.select().from(schema.productVariants).orderBy(asc(schema.productVariants.ml)),
    db.select().from(schema.promotions).where(eq(schema.promotions.active, true)),
    db.select().from(schema.bundles).where(eq(schema.bundles.active, true)).orderBy(asc(schema.bundles.id)),
    db.select({ bundleId: schema.bundleItems.bundleId, qty: schema.bundleItems.qty, ml: schema.productVariants.ml, productId: schema.productVariants.productId })
      .from(schema.bundleItems).innerJoin(schema.productVariants, eq(schema.productVariants.id, schema.bundleItems.variantId))
  ])
  const now = Date.now()
  const live = promos.filter(a => (!a.startsAt || a.startsAt.getTime() <= now) && (!a.endsAt || a.endsAt.getTime() > now))
  const products: SiteProduct[] = []
  const hidden: SiteProduct[] = []
  const slugById = new Map<number, string>()
  for (const r of rows) {
    slugById.set(r.id, r.slug)
    const a = (r.attrs ?? {}) as Record<string, any>
    const sizes = vars.filter(v => v.productId === r.id && v.active).map(v => ({ ml: v.ml, price: v.price, oldPrice: v.oldPrice, stock: v.stock }))
    const p: SiteProduct = {
      families: r.family ? [r.family] : [], seasons: [], time: 'any', longevity: 3, sillage: 3, concentration: 'EDP',
      tagline: { uz: '', ru: '' }, art: { shape: 'round', liquid: '#E9D8B4', cap: 'gold' }, badge: null, featured: false, isNew: false,
      rating: 0, reviews: 0, popularity: 0, createdAt: r.createdAt.toISOString().slice(0, 10), photoFit: null,
      ...a,
      id: a.id ?? 5000 + r.id, slug: r.slug, name: r.name, brand: r.brand, gender: r.gender,
      notes: r.notes ?? { top: [], heart: [], base: [] }, description: r.description ?? { uz: '', ru: '' },
      images: r.images, videos: r.videos, real: a.real ?? r.images.length > 0, sizes, discount: a.discount ?? 0, _rowId: r.id
    }
    const promo = promoFor(p, live, (x, slug) => COLLECTION_RULES[slug]?.(x) ?? false)
    if (promo) {
      p.sizes = sizes.map(s => {
        const off = promo.discountType === 'percent' ? s.price * promo.discountValue / 100 : promo.discountValue
        const price = Math.max(1000, round1000(s.price - off))
        return { ...s, price, oldPrice: Math.max(s.oldPrice ?? 0, s.price) }
      })
      p.discount = promo.discountType === 'percent' ? promo.discountValue : Math.round(promo.discountValue / (sizes[0]?.price || 1) * 100)
      p.badge = p.badge ?? 'sale'
    }
    delete p._rowId
    if (r.active && p.sizes.length) products.push(p)
    else hidden.push({ ...p, sizes: p.sizes.length ? p.sizes.map(s => ({ ...s, stock: 0 })) : [{ ml: 50, price: 0, oldPrice: null, stock: 0 }] })
  }
  const bundles: SiteBundle[] = bRows.map(b => ({
    id: b.id, slug: b.slug, name: b.name, price: b.price, oldPrice: b.oldPrice, image: b.image, rule: b.rule ?? null,
    items: bItems.filter(i => i.bundleId === b.id).map(i => ({ slug: slugById.get(i.productId) ?? '', ml: i.ml, qty: i.qty }))
  }))
  const data = { products, hidden, bundles }
  cache = { at: Date.now(), data }
  return data
}

/** Buyurtma narxi uchun: faqat sotuvdagi atir va variant. */
export async function catalogVariant(slug: string, ml: number) {
  const { products } = await loadCatalog()
  const p = products.find(x => x.slug === slug)
  const s = p?.sizes.find(x => x.ml === ml)
  return p && s ? { product: p, size: s } : null
}

export async function findPromoCode(db: DB, code: string) {
  const c = code.trim().toUpperCase()
  if (!c) return null
  const [p] = await db.select().from(schema.promoCodes).where(eq(schema.promoCodes.code, c)).limit(1)
  const now = Date.now()
  if (!p || !p.active || (p.startsAt && p.startsAt.getTime() > now) || (p.endsAt && p.endsAt.getTime() <= now)) return null
  return p
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/[ʻʼ'’`]/g, '').replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 120) || `atir-${Date.now().toString(36)}`
}
