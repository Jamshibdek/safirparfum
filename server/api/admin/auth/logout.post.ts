export default defineEventHandler(async event => {
  await (await staffSession(event)).clear()
  return { ok: true }
})
