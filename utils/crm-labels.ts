// CRM yorliqlari (admin panel faqat o'zbekcha).
export const LEAD_STATUS: Record<string, { t: string; c: string }> = {
  new: { t: 'Yangi', c: 'blue' },
  no_answer: { t: "Ko'tarmadi", c: 'amber' },
  callback: { t: "Qayta qo'ng'iroq", c: 'violet' },
  converted: { t: 'Buyurtma berdi', c: 'green' },
  rejected: { t: 'Rad etdi', c: 'red' },
  trash: { t: 'Trash', c: 'gray' }
}
export const LEAD_SOURCE: Record<string, string> = {
  site_callback: "Saytdan qo'ng'iroq so'rovi", site_checkout: 'Saytdan buyurtma', ads: 'Reklama', quiz: 'AI test',
  manual: "Qo'lda", not_picked_up: 'Olib ketilmagan jo\'natma'
}
export const REJECT_REASON: Record<string, string> = {
  expensive: 'Qimmat', not_needed: 'Kerak emas', bought_elsewhere: 'Boshqa joydan oldi', just_asking: "Shunchaki so'radi",
  no_delivery: "Yetkazish to'g'ri kelmadi", other: 'Boshqa (izohda)'
}
export const ORDER_STATUS: Record<string, { t: string; c: string }> = {
  new: { t: 'Yangi', c: 'blue' }, confirmed: { t: 'Tasdiqlandi', c: 'violet' }, packing: { t: "Yig'ilmoqda", c: 'amber' },
  shipped: { t: "BTS'ga jo'natildi", c: 'amber' }, courier: { t: 'Kuryerda', c: 'amber' }, ready_pickup: { t: 'Olib ketishga tayyor', c: 'amber' },
  delivered: { t: 'Yetkazildi', c: 'green' }, closed: { t: 'Yopildi', c: 'gray' }, cancelled: { t: 'Bekor qilindi', c: 'red' }, returned: { t: 'Qaytdi', c: 'red' }
}
export const DELIVERY: Record<string, string> = { bts: 'BTS pochta', courier: 'Kuryer (uyga)', store: "Do'kondan olish", branch: 'Filialdan olish' }
export const PAY_PLAN: Record<string, string> = { cash: 'Naqd', card: 'Karta', click: 'Click', payme: 'Payme', uzum: 'Uzum', uzum_nasiya: 'Uzum Nasiya' }
export const PAY_METHOD: Record<string, string> = { cash: 'Naqd', courier_card: 'Kuryerga karta', click: 'Click', payme: 'Payme', uzum: 'Uzum', uzum_nasiya: 'Uzum Nasiya', transfer: "O'tkazma" }
export const ACT_KIND: Record<string, string> = {
  created: 'Yaratildi', repeat: "Qayta so'rov yubordi", take: "O'ziga oldi", note: 'Izoh', no_answer: "Ko'tarmadi", callback: "Qayta qo'ng'iroq belgilandi",
  reject: 'Rad etdi', trash: 'Trash', convert: 'Buyurtma berdi', reopen: 'Qayta ochildi', status: 'Holat', payment: "To'lov", edit: "O'zgartirildi"
}

export const sum = (n: number | null | undefined) => (n ?? 0).toLocaleString('ru-RU').replace(/,/g, ' ') + " so'm"
export function dt(s: string | Date | null | undefined) {
  if (!s) return ''
  const d = new Date(s)
  const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1)
  const hm = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === today.toDateString()) return `bugun ${hm}`
  if (d.toDateString() === y.toDateString()) return `kecha ${hm}`
  return `${d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })} ${hm}`
}
