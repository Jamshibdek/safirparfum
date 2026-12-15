import { count } from 'drizzle-orm'

// Birinchi admin: faqat xodimlar jadvali bo'sh bo'lganda ishlaydi.
export default defineEventHandler(async event => {
  const { login, password, name } = await readBody<{ login?: string; password?: string; name?: string }>(event)
  if (!login || !name || !password || password.length < 8) {
    throw createError({ statusCode: 400, statusMessage: 'name, login and password (8+) required' })
  }
  const db = await useDb()
  const [{ n }] = await db.select({ n: count() }).from(schema.staff)
  if (n > 0) throw createError({ statusCode: 409, statusMessage: 'Already set up' })
  const [u] = await db.insert(schema.staff).values({
    login: login.trim().toLowerCase(), name: name.trim(), role: 'admin', passwordHash: await hashPassword(password)
  }).returning()
  await (await staffSession(event)).update({ staff: { id: u.id, role: u.role, name: u.name } })
  return { id: u.id, role: u.role, name: u.name }
})
