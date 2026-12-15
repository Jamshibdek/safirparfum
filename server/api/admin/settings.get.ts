export default defineEventHandler(async event => {
  await requireStaff(event)
  return getSettings(await useDb())
})
