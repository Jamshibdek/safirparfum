import { and, eq, inArray } from 'drizzle-orm'

// Saytdagi "Qo'ng'iroq buyurtma" formasi va boshqa manbalar [T2].
// Bitta raqamdan ochiq so'rov bo'lsa, yangisi ochilmaydi — mavjudiga izoh qo'shiladi.
export default defineEventHandler(async event => {
  const b = await readBody<{ name?: string; phone?: string; source?: string; note?: string; payload?: Record<string, unknown> }>(event)
  const phone = normalizePhone(b?.phone)
  if (!phone) throw createError({ statusCode: 400, statusMessage: 'Invalid phone' })
  const name = String(b.name ?? '').trim().slice(0, 80) || null
  const source = ['site_callback', 'ads', 'quiz'].includes(String(b.source)) ? String(b.source) : 'site_callback'
  const db = await useDb()
  const customer = await upsertCustomer(db, { phone, name, source })
  const open = await db.select({ id: schema.leads.id }).from(schema.leads)
    .where(and(eq(schema.leads.customerId, customer.id), inArray(schema.leads.status, ['new', 'no_answer', 'callback']))).limit(1)
  if (open[0]) {
    await logActivity(db, { entity: 'lead', entityId: open[0].id, kind: 'repeat', data: { source, note: b.note ?? null } })
    return { ok: true, id: open[0].id, repeat: true }
  }
  const [lead] = await db.insert(schema.leads).values({
    customerId: customer.id, source, note: b.note?.slice(0, 500) || null, payload: b.payload ?? null
  }).returning({ id: schema.leads.id })
  await logActivity(db, { entity: 'lead', entityId: lead.id, kind: 'created', data: { source } })
  return { ok: true, id: lead.id }
})
