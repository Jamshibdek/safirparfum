// Sefir Parfum — baza sxemasi (PostgreSQL, Drizzle).
// Reja: docs/crm-reja.md (3-bo'lim). [T#] — docs/mijoz-talablari.md dagi band raqami.
import { sql } from 'drizzle-orm'
import {
  pgTable, serial, integer, text, varchar, boolean, timestamp, jsonb, pgEnum, uniqueIndex, index, primaryKey
} from 'drizzle-orm/pg-core'

const ts = (name: string) => timestamp(name, { withTimezone: true })
const created = () => ts('created_at').notNull().defaultNow()
const updated = () => ts('updated_at').notNull().defaultNow()
type Loc = { uz: string; ru?: string }

// ---------- xodimlar ----------
export const staffRole = pgEnum('staff_role', ['admin', 'operator'])

export const staff = pgTable('staff', {
  id: serial('id').primaryKey(),
  login: varchar('login', { length: 64 }).notNull().unique(),
  name: text('name').notNull(),
  phone: varchar('phone', { length: 20 }),
  role: staffRole('role').notNull().default('operator'),
  passwordHash: text('password_hash').notNull(),
  telegramChatId: varchar('telegram_chat_id', { length: 32 }), // eslatmalar uchun [T4]
  // komissiya qoidasi [T6] — hali aniqlanmagan, shuning uchun moslashuvchan: { type: 'percent'|'fixed', value }
  commission: jsonb('commission').$type<{ type: 'percent' | 'fixed'; value: number } | null>(),
  active: boolean('active').notNull().default(true),
  createdAt: created()
})

// ---------- sozlamalar (kalit → qiymat) ----------
// masalan: mask_phone_for_operators [T5, ochiq savol], telegram_group_id, delivery_prices
export const settings = pgTable('settings', {
  key: varchar('key', { length: 64 }).primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: updated()
})

// ---------- katalog ----------
export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 160 }).notNull().unique(),
  name: text('name').notNull(),
  brand: varchar('brand', { length: 64 }).notNull(),
  gender: varchar('gender', { length: 16 }).notNull(), // men | women | unisex [T19]
  family: varchar('family', { length: 32 }),
  inspiredBy: text('inspired_by'),
  notes: jsonb('notes').$type<{ top: string[]; heart: string[]; base: string[] }>(),
  description: jsonb('description').$type<Loc>(),
  images: jsonb('images').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  videos: jsonb('videos').$type<string[]>().notNull().default(sql`'[]'::jsonb`), // [T20]
  attrs: jsonb('attrs').$type<Record<string, unknown>>(), // fasl, vaqt, turg'unlik va h.k.
  active: boolean('active').notNull().default(true),
  sort: integer('sort').notNull().default(0),
  createdAt: created(),
  updatedAt: updated()
})

// atir × hajm: 10/20/30/50/100 ml [T18]
export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  ml: integer('ml').notNull(),
  price: integer('price').notNull(), // so'm
  oldPrice: integer('old_price'),
  stock: integer('stock').notNull().default(0),
  active: boolean('active').notNull().default(true)
}, t => [uniqueIndex('variant_product_ml').on(t.productId, t.ml)])

// naborlar [T17]: tarkibi qat'iy (items) yoki tanlov qoidasi (rule)
export const bundles = pgTable('bundles', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 160 }).notNull().unique(),
  name: jsonb('name').$type<Loc>().notNull(),
  price: integer('price').notNull(),
  oldPrice: integer('old_price'),
  rule: jsonb('rule').$type<{ count: number; ml: number } | null>(), // "istalgan 3 ta 20 ml"
  image: text('image'),
  active: boolean('active').notNull().default(true),
  createdAt: created()
})
export const bundleItems = pgTable('bundle_items', {
  bundleId: integer('bundle_id').notNull().references(() => bundles.id, { onDelete: 'cascade' }),
  variantId: integer('variant_id').notNull().references(() => productVariants.id),
  qty: integer('qty').notNull().default(1)
}, t => [primaryKey({ columns: [t.bundleId, t.variantId] })])

// aksiyalar [T10]
export const promotions = pgTable('promotions', {
  id: serial('id').primaryKey(),
  title: jsonb('title').$type<Loc>().notNull(),
  target: jsonb('target').$type<{ kind: 'product' | 'bundle' | 'collection' | 'all'; ids?: number[]; slug?: string }>().notNull(),
  discountType: varchar('discount_type', { length: 8 }).notNull(), // percent | amount
  discountValue: integer('discount_value').notNull(),
  startsAt: ts('starts_at'),
  endsAt: ts('ends_at'),
  active: boolean('active').notNull().default(true),
  createdAt: created()
})

// promokodlar [T9]: bitta raqamga bir marta (promo_redemptions unique)
export const promoCodes = pgTable('promo_codes', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 32 }).notNull().unique(),
  type: varchar('type', { length: 8 }).notNull(), // percent | amount
  value: integer('value').notNull(),
  minTotal: integer('min_total').notNull().default(0),
  startsAt: ts('starts_at'),
  endsAt: ts('ends_at'),
  maxUses: integer('max_uses'),
  active: boolean('active').notNull().default(true),
  createdAt: created()
})

// ---------- mijozlar [T8] ----------
export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  phone: varchar('phone', { length: 20 }).notNull().unique(), // +998XXXXXXXXX
  name: text('name'),
  city: text('city'),
  source: varchar('source', { length: 32 }),
  note: text('note'),
  createdAt: created()
})

// ---------- so'rovlar (lead) [T2, T3, T4] ----------
export const leadStatus = pgEnum('lead_status', ['new', 'no_answer', 'callback', 'converted', 'rejected', 'trash'])

export const leads = pgTable('leads', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id').notNull().references(() => customers.id),
  source: varchar('source', { length: 32 }).notNull(), // site_callback | site_checkout | ads | manual | not_picked_up
  status: leadStatus('status').notNull().default('new'),
  operatorId: integer('operator_id').references(() => staff.id),
  callbackAt: ts('callback_at'), // qayta qo'ng'iroq vaqti [T4]
  remindedAt: ts('reminded_at'), // signal yuborilgan vaqt
  rejectReason: varchar('reject_reason', { length: 32 }), // [T3] majburiy (rejected bo'lsa)
  attempts: integer('attempts').notNull().default(0),
  note: text('note'),
  payload: jsonb('payload').$type<Record<string, unknown>>(), // formadan kelgan qo'shimcha ma'lumot
  orderId: integer('order_id'),
  createdAt: created(),
  updatedAt: updated()
}, t => [index('leads_status_cb').on(t.status, t.callbackAt), index('leads_customer').on(t.customerId)])

// ---------- buyurtmalar [T15, T16] ----------
export const orderStatus = pgEnum('order_status', [
  'new', 'confirmed', 'packing', 'shipped', 'courier', 'ready_pickup', 'delivered', 'closed', 'cancelled', 'returned'
])

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  number: varchar('number', { length: 16 }).notNull().unique(), // mijozga ko'rinadigan raqam
  customerId: integer('customer_id').notNull().references(() => customers.id),
  operatorId: integer('operator_id').references(() => staff.id),
  status: orderStatus('status').notNull().default('new'),
  delivery: varchar('delivery', { length: 16 }).notNull(), // bts | courier | store | branch [T15]
  address: jsonb('address').$type<{ city?: string; region?: string; street?: string; branch?: string; note?: string }>(),
  paymentPlan: varchar('payment_plan', { length: 16 }).notNull().default('cash'), // cash | card | click | payme | uzum | uzum_nasiya
  subtotal: integer('subtotal').notNull(),
  discount: integer('discount').notNull().default(0),
  deliveryPrice: integer('delivery_price').notNull().default(0),
  total: integer('total').notNull(),
  paid: integer('paid').notNull().default(0), // payments yig'indisi (kesh)
  promoCode: varchar('promo_code', { length: 32 }),
  cancelReason: text('cancel_reason'),
  note: text('note'),
  createdAt: created(),
  updatedAt: updated()
}, t => [index('orders_status').on(t.status)])

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 8 }).notNull().default('variant'), // variant | bundle
  refId: integer('ref_id'), // variant yoki bundle id (katalog bazaga ko'chguncha null bo'lishi mumkin)
  slug: varchar('slug', { length: 160 }).notNull(),
  title: text('title').notNull(),
  ml: integer('ml'),
  qty: integer('qty').notNull(),
  price: integer('price').notNull()
})

// to'lovlar [T11, T13]: bir buyurtmaga bir nechta qisman to'lov
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(),
  method: varchar('method', { length: 16 }).notNull(), // cash | courier_card | click | payme | uzum | uzum_nasiya
  externalId: varchar('external_id', { length: 64 }),
  staffId: integer('staff_id').references(() => staff.id), // qo'lda kiritgan xodim
  note: text('note'),
  createdAt: created()
})

export const promoRedemptions = pgTable('promo_redemptions', {
  id: serial('id').primaryKey(),
  promoId: integer('promo_id').notNull().references(() => promoCodes.id),
  phone: varchar('phone', { length: 20 }).notNull(),
  orderId: integer('order_id').references(() => orders.id),
  createdAt: created()
}, t => [uniqueIndex('promo_once_per_phone').on(t.promoId, t.phone)])

// jo'natmalar (BTS) [T14]
export const shipments = pgTable('shipments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  carrier: varchar('carrier', { length: 16 }).notNull().default('bts'),
  tracking: varchar('tracking', { length: 64 }),
  status: varchar('status', { length: 32 }).notNull().default('created'), // created | in_transit | arrived | picked_up | not_picked_up | returned
  history: jsonb('history').$type<{ at: string; status: string; text?: string }[]>().notNull().default(sql`'[]'::jsonb`),
  createdAt: created(),
  updatedAt: updated()
})

// ---------- tarix (har bir lead va buyurtma bo'yicha) ----------
export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  entity: varchar('entity', { length: 8 }).notNull(), // lead | order | customer
  entityId: integer('entity_id').notNull(),
  staffId: integer('staff_id').references(() => staff.id),
  kind: varchar('kind', { length: 24 }).notNull(), // created | status | call | note | payment | ...
  data: jsonb('data').$type<Record<string, unknown>>(),
  createdAt: created()
}, t => [index('activities_entity').on(t.entity, t.entityId)])

// operator komissiyalari [T6]
export const commissions = pgTable('commissions', {
  id: serial('id').primaryKey(),
  staffId: integer('staff_id').notNull().references(() => staff.id),
  orderId: integer('order_id').notNull().references(() => orders.id),
  amount: integer('amount').notNull(),
  month: varchar('month', { length: 7 }).notNull(), // 2026-12
  createdAt: created()
}, t => [uniqueIndex('commission_once').on(t.staffId, t.orderId)])
