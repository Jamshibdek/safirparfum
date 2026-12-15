export default defineEventHandler(async event => {
  const me = await requireStaff(event, 'admin')
  const res = resParam(event)
  const db = await useDb()
  const row = await createRes(db, res, await readBody(event))
  await logActivity(db, { entity: 'catalog', entityId: row.id, staffId: me.id, kind: `${res}_created` })
  invalidateCatalog()
  return row
})
