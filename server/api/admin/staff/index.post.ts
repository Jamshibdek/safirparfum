export default defineEventHandler(async event => {
  await requireStaff(event, 'admin')
  const b = await readBody<{ login?: string; name?: string; password?: string; role?: 'admin' | 'operator'; phone?: string }>(event)
  if (!b.login || !b.name || !b.password || b.password.length < 8) {
    throw createError({ statusCode: 400, statusMessage: 'name, login and password (8+) required' })
  }
  const db = await useDb()
  try {
    const [u] = await db.insert(schema.staff).values({
      login: b.login.trim().toLowerCase(), name: b.name.trim(), role: b.role === 'admin' ? 'admin' : 'operator',
      phone: b.phone || null, passwordHash: await hashPassword(b.password)
    }).returning()
    const { passwordHash, ...rest } = u
    return rest
  } catch (e: any) {
    if (String(e?.cause?.code ?? e?.code) === '23505') throw createError({ statusCode: 409, statusMessage: 'Login taken' })
    throw e
  }
})
