// Admin: naborlar [T17], aksiyalar [T10], promokodlar [T9] — bitta umumiy CRUD (server/api/admin/catalog/[res]).
import { and, asc, count, desc, eq, inArray, ne } from 'drizzle-orm'

type Loc = { uz: string; ru: string }
const loc = (v: any): Loc => ({ uz: String(v?.uz ?? '').trim().slice(0, 200), ru: String(v?.ru ?? '').trim().slice(0, 200) })
const int = (v: any) => Math.max(0, Math.round(Number(v) || 0))
const date = (v: any) => (v ? (Number.isNaN(new Date(v).getTime()) ? null : new Date(v)) : null)
const bad = (m: string) => createError({ statusCode: 400, statusMessage: m })
const isDup = (e: any) => e?.code === '23505' || e?.cause?.code === '23505' || /unique|duplicate/i.test(String(e?.cause?.message ?? ''))

export const CATALOG_RES = ['bundles', 'promotions', 'promocodes'] as const
export type CatalogRes = typeof CATALOG_RES[number]
export function resParam(event: any): CatalogRes {
  const r = getRouterParam(event, 'res') as CatalogRes
  if (!CATALOG_RES.includes(r)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return r
}

export async function listRes(db: DB, res: CatalogRes) {
  if (res === 'bundles') {
    const rows = await db.select().from(schema.bundles).orderBy(desc(schema.bundles.id))
    const items = rows.length ? await db.select({ bundleId: schema.bundleItems.bundleId, qty: schema.bundleItems.qty, ml: schema.productVariants.ml, productId: schema.productVariants.productId, name: schema.products.name })
      .from(schema.bundleItems).innerJoin(schema.productVariants, eq(schema.productVariants.id, schema.bundleItems.variantId))
      .innerJoin(schema.products, eq(schema.products.id, schema.productVariants.productId))
      .where(inArray(schema.bundleItems.bundleId, rows.map(r => r.id))) : []
    return rows.map(r => ({ ...r, items: items.filter(i => i.bundleId === r.id) }))
  }
  if (res === 'promotions') return db.select().from(schema.promotions).orderBy(desc(schema.promotions.id))
  const [rows, uses] = await Promise.all([
    db.select().from(schema.promoCodes).orderBy(asc(schema.promoCodes.code)),
    db.select({ code: schema.orders.promoCode, n: count() }).from(schema.orders).where(ne(schema.orders.status, 'cancelled')).groupBy(schema.orders.promoCode)
  ])
  return rows.map(r => ({ ...r, uses: uses.find(u => u.code === r.code)?.n ?? 0 }))
}

async function bundleItems(db: DB, bundleId: number, items: any) {
  if (!Array.isArray(items)) return
  await db.delete(schema.bundleItems).where(eq(schema.bundleItems.bundleId, bundleId))
  const rows: { bundleId: number; variantId: number; qty: number }[] = []
  for (const it of items.slice(0, 12)) {
    const [v] = await db.select({ id: schema.productVariants.id }).from(schema.productVariants)
      .where(and(eq(schema.productVariants.productId, int(it.productId)), eq(schema.productVariants.ml, int(it.ml)))).limit(1)
    if (!v) throw bad(`variant ${it.productId}/${it.ml}`)
    const ex = rows.find(r => r.variantId === v.id)
    if (ex) ex.qty += Math.max(1, int(it.qty)); else rows.push({ bundleId, variantId: v.id, qty: Math.max(1, int(it.qty) || 1) })
  }
  if (rows.length) await db.insert(schema.bundleItems).values(rows)
}

/** body → jadval qiymatlari (partial=true: faqat kelgan maydonlar) */
function values(res: CatalogRes, b: any, partial: boolean) {
  const v: Record<string, unknown> = {}
  const has = (k: string) => b[k] !== undefined
  if (typeof b.active === 'boolean') v.active = b.active
  if (res === 'bundles') {
    if (has('name') || !partial) { v.name = loc(b.name); if (!(v.name as Loc).uz) throw bad('name required') }
    if (has('price') || !partial) { v.price = int(b.price); if (!v.price) throw bad('price required') }
    if (has('oldPrice')) v.oldPrice = int(b.oldPrice) || null
    if (has('image')) v.image = b.image ? String(b.image).slice(0, 300) : null
    if (has('rule')) v.rule = b.rule && int(b.rule.count) && [10, 20, 30, 50, 100].includes(int(b.rule.ml)) ? { count: int(b.rule.count), ml: int(b.rule.ml) } : null
  } else if (res === 'promotions') {
    if (has('title') || !partial) { v.title = loc(b.title); if (!(v.title as Loc).uz) throw bad('title required') }
    if (has('target') || !partial) {
      const t = b.target ?? {}
      const kind = ['product', 'collection', 'all'].includes(t.kind) ? t.kind : 'all'
      v.target = kind === 'product' ? { kind, ids: (Array.isArray(t.ids) ? t.ids : []).map(int).filter(Boolean).slice(0, 200) } : kind === 'collection' ? { kind, slug: String(t.slug || '') } : { kind }
    }
    if (has('discountType') || !partial) v.discountType = b.discountType === 'amount' ? 'amount' : 'percent'
    if (has('discountValue') || !partial) {
      v.discountValue = int(b.discountValue)
      if (!v.discountValue || (v.discountType === 'percent' && (v.discountValue as number) > 90)) throw bad('discount 1-90%')
    }
    if (has('startsAt')) v.startsAt = date(b.startsAt)
    if (has('endsAt')) v.endsAt = date(b.endsAt)
  } else {
    if (has('code') || !partial) { v.code = String(b.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32); if ((v.code as string).length < 3) throw bad('code 3+') }
    if (has('type') || !partial) v.type = b.type === 'amount' ? 'amount' : 'percent'
    if (has('value') || !partial) {
      v.value = int(b.value)
      if (!v.value || (v.type === 'percent' && (v.value as number) > 90)) throw bad('value 1-90%')
    }
    if (has('minTotal')) v.minTotal = int(b.minTotal)
    if (has('maxUses')) v.maxUses = int(b.maxUses) || null
    if (has('startsAt')) v.startsAt = date(b.startsAt)
    if (has('endsAt')) v.endsAt = date(b.endsAt)
  }
  return v
}

const table = (res: CatalogRes) => res === 'bundles' ? schema.bundles : res === 'promotions' ? schema.promotions : schema.promoCodes

export async function createRes(db: DB, res: CatalogRes, b: any) {
  const v = values(res, b ?? {}, false)
  if (res === 'bundles') v.slug = `${slugify((v.name as Loc).uz)}-${Date.now().toString(36).slice(-4)}`
  try {
    const [row] = await db.insert(table(res) as any).values(v).returning({ id: (table(res) as any).id })
    if (res === 'bundles') await bundleItems(db, row.id, b.items)
    return row
  } catch (e: any) {
    if (isDup(e)) throw createError({ statusCode: 409, statusMessage: 'Duplicate' })
    throw e
  }
}

export async function updateRes(db: DB, res: CatalogRes, id: number, b: any) {
  const v = values(res, b ?? {}, true)
  const t = table(res) as any
  if (Object.keys(v).length) {
    try { await db.update(t).set(v).where(eq(t.id, id)) } catch (e: any) {
      if (isDup(e)) throw createError({ statusCode: 409, statusMessage: 'Duplicate' })
      throw e
    }
  }
  if (res === 'bundles' && b.items) await bundleItems(db, id, b.items)
}

export async function deleteRes(db: DB, res: CatalogRes, id: number) {
  const t = table(res) as any
  await db.delete(t).where(eq(t.id, id))
}
