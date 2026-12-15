export default defineEventHandler(async event => {
  await requireStaff(event, 'admin')
  return listRes(await useDb(), resParam(event))
})
