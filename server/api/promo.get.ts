// Checkout'da promokodni tekshirish [T9]. Kodlar ro'yxati saytga ochilmaydi — faqat kiritilgan kod tekshiriladi.
export default defineEventHandler(async event => {
  const code = String(getQuery(event).code ?? '').slice(0, 32)
  const p = await findPromoCode(await useDb(), code)
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Promo not found' })
  return { code: p.code, type: p.type, value: p.value, min: p.minTotal }
})
