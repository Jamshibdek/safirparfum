import { eq } from 'drizzle-orm'

export default defineEventHandler(async event => {
  const { login, password } = await readBody<{ login?: string; password?: string }>(event)
  if (!login || !password) throw createError({ statusCode: 400, statusMessage: 'login and password required' })
  const db = await useDb()
  const [u] = await db.select().from(schema.staff).where(eq(schema.staff.login, login.trim().toLowerCase())).limit(1)
  if (!u || !u.active || !(await verifyPassword(password, u.passwordHash))) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid credentials' })
  }
  const s = await staffSession(event)
  await s.update({ staff: { id: u.id, role: u.role, name: u.name } })
  return { id: u.id, role: u.role, name: u.name }
})
