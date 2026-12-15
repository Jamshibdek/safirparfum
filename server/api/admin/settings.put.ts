export default defineEventHandler(async event => {
  await requireStaff(event, 'admin')
  const b = await readBody<Partial<Settings>>(event)
  const db = await useDb()
  for (const k of Object.keys(SETTING_DEFAULTS) as (keyof Settings)[]) {
    if (b[k] !== undefined) await setSetting(db, k, b[k])
  }
  return getSettings(db)
})
