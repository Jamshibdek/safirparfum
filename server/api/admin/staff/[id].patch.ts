import { eq } from 'drizzle-orm'

export default defineEventHandler(async event => {
  const me = await requireStaff(event, 'admin')
  const id = Number(getRouterParam(event, 'id'))
  const b = await readBody<{ name?: string; role?: 'admin' | 'operator'; active?: boolean; password?: string; phone?: string; commission?: { type: 'percent' | 'fixed'; value: number } | null }>(event)
  if (id === me.id && (b.active === false || b.role === 'operator')) {
    throw createError({ statusCode: 400, statusMessage: 'Cannot demote or disable yourself' })
  }
  const set: Record<string, unknown> = {}
  if (b.name) set.name = b.name.trim()
  if (b.role) set.role = b.role === 'admin' ? 'admin' : 'operator'
  if (typeof b.active === 'boolean') set.active = b.active
  if (b.phone !== undefined) set.phone = b.phone || null
  if (b.commission !== undefined) set.commission = b.commission
  if (b.password) {
    if (b.password.length < 8) throw createError({ statusCode: 400, statusMessage: 'password 8+' })
    set.passwordHash = await hashPassword(b.password)
  }
  const db = await useDb()
  const [u] = await db.update(schema.staff).set(set).where(eq(schema.staff.id, id)).returning()
  if (!u) throw createError({ statusCode: 404 })
  const { passwordHash, ...rest } = u
  return rest
})
