import { eq } from 'drizzle-orm'

// Operator amallari [T3, T4]: ko'tarmadi / qayta qo'ng'iroq (vaqt) / rad etdi (sabab) / trash / buyurtma berdi / izoh / o'ziga olish
type Body = { action: 'no_answer' | 'callback' | 'reject' | 'trash' | 'convert' | 'note' | 'take' | 'reopen'; at?: string; reason?: string; note?: string }

export default defineEventHandler(async event => {
  const me = await requireStaff(event)
  const id = Number(getRouterParam(event, 'id'))
  const b = await readBody<Body>(event)
  const db = await useDb()
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, id)).limit(1)
  if (!lead) throw createError({ statusCode: 404 })
  if (lead.operatorId && lead.operatorId !== me.id && me.role !== 'admin') throw createError({ statusCode: 403, statusMessage: 'Assigned to another operator' })

  const set: Partial<typeof schema.leads.$inferInsert> = { updatedAt: new Date(), operatorId: lead.operatorId ?? me.id }
  const note = b.note?.trim().slice(0, 1000) || undefined
  switch (b.action) {
    case 'take': break
    case 'note': if (!note) throw createError({ statusCode: 400, statusMessage: 'note required' }); break
    case 'no_answer': set.status = 'no_answer'; set.attempts = lead.attempts + 1; break
    case 'callback': {
      const at = b.at ? new Date(b.at) : null
      if (!at || Number.isNaN(at.getTime())) throw createError({ statusCode: 400, statusMessage: 'at required' })
      set.status = 'callback'; set.callbackAt = at; set.remindedAt = null; set.attempts = lead.attempts + 1
      break
    }
    case 'reject':
      if (!REJECT_REASONS.includes(b.reason as any)) throw createError({ statusCode: 400, statusMessage: 'reason required' })
      if (b.reason === 'other' && !note) throw createError({ statusCode: 400, statusMessage: 'note required for other' })
      set.status = 'rejected'; set.rejectReason = b.reason!
      break
    case 'trash': set.status = 'trash'; break
    case 'convert': set.status = 'converted'; break
    case 'reopen': set.status = 'new'; set.callbackAt = null; set.rejectReason = null; break
    default: throw createError({ statusCode: 400, statusMessage: 'unknown action' })
  }
  if (note) set.note = note
  const [updated] = await db.update(schema.leads).set(set).where(eq(schema.leads.id, id)).returning()
  await logActivity(db, { entity: 'lead', entityId: id, staffId: me.id, kind: b.action, data: { from: lead.status, to: updated.status, at: b.at ?? null, reason: b.reason ?? null, note: note ?? null } })

  // saytdan kelgan buyurtma leadi: "buyurtma berdi" = operator buyurtmani tasdiqladi; rad/trash = bekor
  if (lead.orderId && (b.action === 'convert' || b.action === 'reject' || b.action === 'trash')) {
    const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, lead.orderId)).limit(1)
    if (o?.status === 'new') {
      const to = b.action === 'convert' ? 'confirmed' : 'cancelled'
      await db.update(schema.orders).set({ status: to, operatorId: o.operatorId ?? me.id, cancelReason: to === 'cancelled' ? (b.reason ?? b.action) : null, updatedAt: new Date() }).where(eq(schema.orders.id, o.id))
      await logActivity(db, { entity: 'order', entityId: o.id, staffId: me.id, kind: 'status', data: { from: 'new', to, via: 'lead' } })
    }
  }
  return updated
})
