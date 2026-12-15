// CRM uchun umumiy yordamchilar: telefon formati, sozlamalar, tarix yozuvi.
import { eq } from 'drizzle-orm'
import type { DB } from './db'
import { schema } from './db'

/** Telefonni +998XXXXXXXXX ko'rinishiga keltiradi; noto'g'ri bo'lsa null. */
export function normalizePhone(raw: unknown): string | null {
  const d = String(raw ?? '').replace(/\D/g, '')
  const n = d.length === 9 ? '998' + d : d
  return /^998\d{9}$/.test(n) ? '+' + n : null
}

/** +998901234567 → +998 90 123 45 67 */
export function formatPhone(p: string) {
  const m = p.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/)
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p
}

/** [T5] ochiq savol: sozlama yoqilsa operatorga raqam yashirin ko'rinadi. */
export function maskPhone(p: string) {
  const m = p.match(/^\+998(\d{2})\d{5}(\d{2})$/)
  return m ? `+998 ${m[1]} *** ** ${m[2]}` : '***'
}

export const SETTING_DEFAULTS = {
  mask_phone_for_operators: false, // [T5] — mijoz qarori kelguncha o'chiq
  no_answer_retry_minutes: 60, // "ko'tarmadi" bo'lsa qayta navbatga qaytish vaqti
  telegram_group_id: '' as string // yangi buyurtma xabarlari uchun (bot tokeni env'da)
}
export type Settings = typeof SETTING_DEFAULTS

export async function getSettings(db: DB): Promise<Settings> {
  const rows = await db.select().from(schema.settings)
  const out: any = { ...SETTING_DEFAULTS }
  for (const r of rows) if (r.key in out) out[r.key] = r.value
  return out
}

export async function setSetting(db: DB, key: keyof Settings, value: unknown) {
  await db.insert(schema.settings).values({ key, value: value as any })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: value as any, updatedAt: new Date() } })
}

export async function logActivity(db: DB, a: { entity: 'lead' | 'order' | 'customer' | 'product' | 'catalog'; entityId: number; staffId?: number | null; kind: string; data?: Record<string, unknown> }) {
  await db.insert(schema.activities).values({ ...a, staffId: a.staffId ?? null })
}

/** Telefon bo'yicha mijozni topadi yoki yaratadi. */
export async function upsertCustomer(db: DB, c: { phone: string; name?: string | null; city?: string | null; source?: string }) {
  const [found] = await db.select().from(schema.customers).where(eq(schema.customers.phone, c.phone)).limit(1)
  if (found) {
    if (c.name && !found.name) await db.update(schema.customers).set({ name: c.name }).where(eq(schema.customers.id, found.id))
    return found
  }
  const [row] = await db.insert(schema.customers).values({ phone: c.phone, name: c.name || null, city: c.city || null, source: c.source }).returning()
  return row
}

/** Mijoz raqamini xodim roliga qarab ko'rsatadi ([T5] sozlamasi). */
export function phoneFor(phone: string, viewer: { role: string }, s: Settings) {
  return viewer.role === 'operator' && s.mask_phone_for_operators ? maskPhone(phone) : formatPhone(phone)
}

export const REJECT_REASONS = ['expensive', 'not_needed', 'bought_elsewhere', 'just_asking', 'no_delivery', 'other'] as const

export const ORDER_FLOW: Record<string, string[]> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['packing', 'shipped', 'courier', 'ready_pickup', 'cancelled'],
  packing: ['shipped', 'courier', 'ready_pickup', 'cancelled'],
  shipped: ['delivered', 'returned'],
  courier: ['delivered', 'returned'],
  ready_pickup: ['delivered', 'cancelled'],
  delivered: ['closed', 'returned'],
  closed: [],
  cancelled: ['new'],
  returned: []
}

/** Yetkazilgan va to'liq to'langan buyurtmani yopadi, operatorga komissiya yozadi [T6]. */
export async function maybeCloseOrder(db: DB, orderId: number, staffId?: number | null) {
  const { eq } = await import('drizzle-orm')
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1)
  if (!o || o.status !== 'delivered' || o.paid < o.total) return false
  await db.update(schema.orders).set({ status: 'closed', updatedAt: new Date() }).where(eq(schema.orders.id, orderId))
  await logActivity(db, { entity: 'order', entityId: orderId, staffId, kind: 'status', data: { from: 'delivered', to: 'closed', auto: true } })
  if (o.operatorId) {
    const [op] = await db.select().from(schema.staff).where(eq(schema.staff.id, o.operatorId)).limit(1)
    const rule = op?.commission
    if (rule && rule.value > 0) {
      const base = o.total - o.deliveryPrice
      const amount = rule.type === 'percent' ? Math.round(base * rule.value / 100) : rule.value
      const month = new Date().toISOString().slice(0, 7)
      await db.insert(schema.commissions).values({ staffId: op.id, orderId, amount, month }).onConflictDoNothing()
    }
  }
  return true
}
