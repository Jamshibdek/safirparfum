export default defineEventHandler(async event => {
  await requireStaff(event, 'admin')
  const db = await useDb()
  const rows = await db.select().from(schema.staff).orderBy(schema.staff.id)
  return rows.map(({ passwordHash, ...r }) => r)
})
