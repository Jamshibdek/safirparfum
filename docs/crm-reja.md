# Sefir Parfum — CRM va backend rejasi

> Holat: **2026-12-15**. **0 va 1-bosqich kodi yozildi** (mahalliy bazada sinovdan o'tdi; prod baza hali ulanmagan). Manba: `docs/mijoz-talablari.md` (22 band, 2026-12-15 da tasdiqlangan).
> Bandlarga havola: **[T5]** = talablar faylidagi 5-band.
> Bu reja **qurishdan oldin** foydalanuvchi bilan kelishiladi. Pastdagi "Ochiq savollar" bo'limiga qarang.

---

## 1. Maqsad

Bitta tizim, ikki tomoni bor:

1. **Sayt** (hozirgi Nuxt frontend). Mock JSON o'rniga ma'lumotni bazadan oladi. Buyurtma va so'rovlar bazaga tushadi.
2. **CRM / admin panel** (`/admin`). Operatorlar so'rovlarga qo'ng'iroq qiladi, buyurtmalarni tasdiqlaydi va jo'natadi, to'lovni kuzatadi. Admin katalog, aksiya va promokodlarni boshqaradi, operatorlar oyligini ko'radi.

Asosiy mezon **[T1]**: amoCRM va Bitrix'dan oddiyroq. Operatorga bitta ekran: "kimga qo'ng'iroq qilish kerak" ro'yxati va katta tugmalar. Telefonda ham ishlaydi.

## 2. Texnik yo'nalish (taklif)

| Qism | Tanlov | Nega |
|---|---|---|
| Server | Hozirgi Nuxt loyihasi ichida `server/api/*` (Nitro), Vercel'da | Alohida server kerak emas, bitta repo va bitta deploy. Frontend komponentlari o'zgarmaydi |
| Baza | **PostgreSQL**: Supabase yoki Neon | Bepul boshlanadi, zaxira nusxa va boshqaruv paneli bor |
| ORM | Drizzle (TypeScript) | Yengil, Vercel serverless'ga mos |
| Kirish | Xodimlar uchun login + parol (sessiya cookie). Rollar: **admin**, **operator** | Saytdagi mijoz kabineti keyin, SMS bilan |
| Rejali ishlar | Har daqiqada ishlaydigan cron (Supabase `pg_cron` yoki Vercel Cron) | Qayta qo'ng'iroq eslatmalari [T4], BTS holatini yangilash [T14] |
| Xabarlar | Telegram bot: guruhga yangi buyurtma, operatorga eslatma | Mijoz Telegram'da ishlaydi |
| Media | Rasm va videolar uchun Supabase Storage yoki Vercel Blob | Admin'dan yuklash [T10], [T20] |

## 3. Ma'lumotlar modeli (asosiy jadvallar)

- **products**: atir. Nomi, slug, jins, oila, notalar, tavsif (uz/ru), rasmlar, video, holati.
- **product_variants**: atir × hajm (**10/20/30/50/100 ml** [T18]). Narx, eski narx, qoldiq, faol/nofaol.
- **bundles**: naborlar [T17]. Nomi, narxi; tarkibi `bundle_items` jadvalida (variant + soni). Yoki "istalgan 3 ta 20 ml" kabi tanlov qoidasi.
- **promotions**: aksiyalar [T10]. Kim uchun (atir, nabor yoki kolleksiya), chegirma, boshlanish va tugash sanasi.
- **promo_codes** [T9]: kod, turi (foiz yoki summa), minimal summa, muddat. Ishlatilishi `promo_redemptions` jadvalida, **telefon raqami bo'yicha unique** (bir raqamga bir marta).
- **customers** [T8]: telefon (unique), ism, shahar, manba, izohlar, jami xaridlar.
- **leads**: so'rovlar [T2]. Manba (sayt formasi, qo'ng'iroq buyurtma, reklama, qo'lda kiritilgan), mijoz, operator, holat, `callback_at` [T4], rad etish sababi [T3].
- **orders**: mijoz, operator, tarkibi (`order_items`), summa, promokod, yetkazish usuli [T15], manzil, holat (6-bo'lim), to'lov holati.
- **payments** [T11, T13]: buyurtma, summa, usul (naqd, kuryerga karta, Click, Payme, Uzum, Uzum Nasiya), vaqt, kim kiritgani yoki qaysi tizimdan kelgani. **Qisman to'lov istalgan summada**: buyurtmaga bir nechta to'lov yoziladi, qoldiq avtomatik hisoblanadi.
- **shipments** [T14]: BTS trek raqami, holatlar tarixi.
- **activities**: har bir lead va buyurtma tarixi: qo'ng'iroq, izoh, holat o'zgarishi, kim va qachon.
- **staff**: xodimlar, rol, komissiya qoidasi.
- **commissions** [T6]: operator, buyurtma, summa, hisoblangan sana, oy.

## 4. Lead (so'rov) oqimi [T2, T3, T4]

```
Yangi → Qo'ng'iroq qilindi ─┬─ Buyurtma berdi → (buyurtmaga aylanadi)
                            ├─ Ko'tarmadi → (N daqiqadan keyin qayta navbatga)
                            ├─ Qayta qo'ng'iroq (vaqt tanlanadi) → o'sha vaqtda signal
                            ├─ Rad etdi (sabab majburiy: qimmat / kerak emas / boshqa joydan oldi / …)
                            └─ Trash (noto'g'ri yoki begona raqam)
```

- Operator ekrani: "Hozir qo'ng'iroq qilish kerak" ro'yxati. Avval muddati kelgan qayta qo'ng'iroqlar, keyin yangilar.
- Signal [T4]: CRM ochiq bo'lsa ovoz va bildirishnoma, qo'shimcha ravishda operatorga Telegram xabari.
- Bitta raqamdan takroriy so'rov kelsa, yangi lead ochilmaydi: mavjud mijozga bog'lanadi.

## 5. Buyurtma oqimi [T15, T16]

```
Yangi (saytdan yoki operator kiritdi)
 → Tasdiqlandi (operator qo'ng'iroq qilib, to'lov usulini aniqladi: naqd / qisman oldindan / Uzum Nasiya)
 → Yig'ilmoqda
 → Jo'natildi (BTS trek raqami bilan) / Kuryerda / Olib ketishga tayyor (do'kon yoki filial)
 → Yetkazildi
 → Yopildi (to'lov to'liq tushdi → operatorga komissiya hisoblanadi [T6])

Yon holatlar: Bekor qilindi (sababi bilan) · Olib ketilmadi / Qaytdi [T7] → avtomatik qayta qo'ng'iroq leadi
```

- Tasdiqlanmagan buyurtma jo'natilmaydi. Operator qo'ng'iroq qilmaguncha buyurtma "Yangi" ro'yxatida qoladi [T16].
- Nasiya buyurtmasi Uzum Nasiya tasdig'idan keyingina jo'natiladi.

## 6. Integratsiyalar va mijozdan nima kerak

| Integratsiya | Vazifa | Mijozdan kerak |
|---|---|---|
| **BTS** [T14] | Jo'natma yaratish, trek raqami, holatlarni avtomatik olish | BTS bilan shartnoma, API kirish ma'lumotlari va hujjatlari |
| **Uzum Nasiya** [T12] | Limitni tekshirish, nasiya arizasi, tasdiq holati | Uzum Nasiya hamkorlik shartnomasi (merchant), API kalitlari |
| **Click** / **Payme** / **Uzum** to'lov [T11] | Onlayn to'lov, to'lov kelganini avtomatik belgilash | Har biri bilan merchant shartnomasi, service ID va kalitlar |
| **Telegram bot** | Yangi buyurtma guruhga, operatorga eslatmalar | Bot yaratish (BotFather), guruh |
| Kuryerga karta / naqd [T11] | Avtomatik emas: kuryer yoki operator CRM'da "to'landi" deb belgilaydi | — |

Integratsiyalarning hech biri birinchi bosqichni to'xtatmaydi: to'lov va jo'natma avval **qo'lda** belgilanadi, API kalitlari kelganda avtomatlashtiriladi.

## 7. Bosqichlar

| # | Bosqich | Ichida | Natija |
|---|---|---|---|
| 0 | Poydevor | Baza, xodimlar logini, rollar, `/admin` karkasi, Telegram bot | Admin kira oladi |
| 1 | **CRM MVP** | Leadlar [T2–T4], buyurtmalar [T16], mijozlar bazasi [T8], operator ekrani, qayta qo'ng'iroq signali, saytdagi formalar va checkout bazaga ulanadi | Operatorlar haqiqiy ish boshlaydi |
| 2 | Katalog boshqaruvi ✅ (fayl yuklash va saytdagi naborlar qoldi) | Atirlar, 10–100 ml variantlar [T18], naborlar [T17], aksiyalar va bannerlar [T10], promokodlar [T9], rasm va video yuklash [T20]; sayt bazadan o'qiydi | Mijoz saytni o'zi boshqaradi |
| 3 | To'lovlar | Qisman to'lov [T13], to'lov tarixi; Click/Payme/Uzum; Uzum Nasiya [T12] | Kim qanday to'lagani avtomatik ko'rinadi [T11] |
| 4 | Yetkazish | BTS integratsiyasi [T14], olib ketilmaganlar ro'yxati [T7], kuryer va olib ketish | Jo'natmalar avtomatik kuzatiladi |
| 5 | Operator oyligi | Komissiya qoidalari, oylik hisobot [T6] | Oylik avtomatik hisoblanadi |
| 6 | Hisobotlar | Dashboard: bugungi so'rov va buyurtmalar, konversiya, operatorlar reytingi, Excel eksport | — |

1-bosqich eng muhimi: mijoz aynan shuni "birinchi" deb so'ragan [T1].

## 8. Ochiq savollar (qurishdan oldin)

1. **[T5]** Mijoz raqamini operatordan yashiramizmi? (ochiq) Yashirilsa, qo'ng'iroq faqat CRM ichidagi IP-telefoniya orqali bo'ladi (alohida xizmat va xarajat). Hozircha taklif: raqam ko'rinadi, lekin raqamlar ro'yxatini eksport qilish faqat adminda.
2. **Komissiya qoidasi [T6]:** operator har sotuvdan foiz oladimi yoki belgilangan summa? Oylik oklad ham bormi?
3. Nechta operator ishlaydi? Leadlar avtomatik taqsimlanadimi (navbat bilan) yoki o'zlari oladimi?
4. Operatorlar qo'ng'iroqni o'z telefonidan qiladimi?
5. Reklamadan keladigan leadlar qayerdan tushadi: Instagram/Facebook lead formasi, Telegram bot yoki faqat sayt formasi?
6. Baza qaysi akkauntda ochiladi (Supabase yoki Neon)? Mijoz nomiga ochilishi kerak.
7. Naborda tarkib qat'iymi, yoki mijoz o'zi tanlaydimi ("istalgan 3 ta 20 ml")?
