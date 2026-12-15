export default defineEventHandler(async event => {
  const me = await requireStaff(event, 'admin')
  const res = resParam(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = await useDb()
  await updateRes(db, res, id, await readBody(event))
  await logActivity(db, { entity: 'catalog', entityId: id, staffId: me.id, kind: `${res}_updated` })
  invalidateCatalog()
  return { ok: true }
})
