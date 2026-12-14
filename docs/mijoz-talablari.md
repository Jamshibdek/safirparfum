# Mijoz talablari (ovozli xabarlardan)

> Holat: **2026-12-14**. Manba: mijozning 35 ta ovozli xabari (2026-11-11 … 11-25), matnga avtomatik aylantirilgan: `docs/ovozli-xabarlar-matn.md`.
> Matn sifati past (sheva), shuning uchun quyidagilar **talqin**. **(?)** belgili bandlar foydalanuvchi yoki mijoz bilan tasdiqlanishi kerak.
> Holat ustuni: ⏳ tasdiqlanmagan · ✅ tasdiqlangan · ✏️ to'g'rilangan.

## Umumiy xulosa

Mijozga oddiy internet-do'kon emas, **do'kon + sotuv CRM** kerak: operatorlar so'rovlarga qo'ng'iroq qiladi, buyurtma pochta yoki kuryer bilan ketadi, to'lov naqd, karta yoki nasiya orqali qilinadi, operatorlarning oyligi sotuvga qarab hisoblanadi. Mijoz **avval admin panel/CRM** qilinishini xohlaydi. Asosiy shart: amoCRM va Bitrix'dan **oddiyroq va tushunarliroq** bo'lsin.

## A. CRM va admin panel

| # | Talab | Manba (xabar) | Holat |
|---|---|---|---|
| 1 | Avval admin panel/CRM. Oddiy, tushunarli, amoCRM/Bitrix kabi murakkab emas | 6, 22, 33 | ⏳ |
| 2 | So'rovlar (lead) saytdan va reklamadan CRM'ga tushadi, operator qo'ng'iroq qiladi | 6, 30 | ⏳ |
| 3 | So'rov holatlari: buyurtma berdi / rad etdi (sababi bilan) / ko'tarmadi / qayta qo'ng'iroq / **Trash** (noto'g'ri raqam) | 30 | ⏳ |
| 4 | Qayta qo'ng'iroq eslatmasi: mijoz "soat 17:00 da qo'ng'iroq qiling" desa, CRM o'sha vaqtda operatorga signal beradi | 6, 27 | ⏳ |
| 5 | Mijoz raqamini operatordan yashirish (mijozni olib ketmasligi uchun) **(?)** | 30 | ⏳ |
| 6 | Operatorlar oyligi: buyurtma yetkazilib, puli to'langandan keyin sotuvga qarab avtomatik hisoblanadi | 9, 28, 30 | ⏳ |
| 7 | Olib ketilmagan jo'natmalar ro'yxati, ularga qayta qo'ng'iroq | 30 | ⏳ |
| 8 | Mijozlar bazasi | 31 | ⏳ |
| 9 | Promokod: ishlatish oson, **bitta raqamga bir marta** | 31 | ⏳ |
| 10 | Saytni o'zlari boshqaradi: atir reklamasi, **naborlar**, **aksiyalar** qo'yish | 8 | ⏳ |

## B. To'lov va integratsiyalar

| # | Talab | Manba | Holat |
|---|---|---|---|
| 11 | To'lov: naqd, Click, Payme, Uzum; kuryerga naqd yoki karta. Kim qanday to'laganini tizim avtomatik bilsin | 9, 34 | ⏳ |
| 12 | **Nasiya** (bo'lib to'lash) hamkorlari bilan integratsiya (Alif, Uzum Nasiya va boshqalar **(?)**). Mijozning qaysi hamkorda limiti borligini avtomatik tekshirish | 34 | ⏳ |
| 13 | Ba'zi mijozlar oldindan 50% to'laydi, qolganini yetib borganda **(?)** | 28 | ⏳ |
| 14 | Pochta bilan integratsiya: jo'natma holati (yo'lda, yetib bordi, olib ketilmadi). Ikki xil pochta xizmati **(?)** | 6, 9, 35 | ⏳ |

## C. Buyurtma va yetkazish

| # | Talab | Manba | Holat |
|---|---|---|---|
| 15 | Yetkazish usullari: pochta, uyga yetkazish, do'kondan olish, filialdan olish | 35 | ⏳ |
| 16 | Oqim: mijoz buyurtma beradi va naqd yoki nasiyani tanlaydi → operator tasdiqlaydi → jo'natiladi. Tasdiqlanmasa, operator qayta qo'ng'iroq qiladi | 35 | ⏳ |

## D. Sayt va katalog

| # | Talab | Manba | Holat |
|---|---|---|---|
| 17 | **Naborlar**: 10/20/30 ml lik atirlar to'plami, masalan 3 tali standart nabor 350 000, boshqasi 550 000 so'm. Arzon variantlar ko'proq | 17, 18, 35 | ⏳ |
| 18 | Hajmlar: 10, 20, 30, 50, 100 ml **(?)**. Hozir saytda faqat 30/50/100 | 17, 18 | ⏳ |
| 19 | Asosan **erkaklar** atiri sotiladi. Kategoriyalar: erkaklar va ayollar | 20, 21 | ⏳ |
| 20 | Har bir atirga video: sepib ko'rsatilgani | 23, 24 | ⏳ |
| 21 | Matnlar qisqa va tushunarli | 8, 22 | ⏳ |
| 22 | Maqsadli auditoriya: Toshkentdagi universitet talabalari **(?)** | 13, 14 | ⏳ |

## Keyingi qadamlar

1. Foydalanuvchi yoki mijoz yuqoridagi bandlarni tasdiqlaydi yoki to'g'rilaydi (Holat ustuni).
2. CRM va backend rejasi: ma'lumotlar bazasi sxemasi, rollar (admin, operator), bosqichlar. Har bir integratsiya uchun mijozdan nima kerakligi: shartnoma, API kalit (Click/Payme/Uzum, nasiya hamkorlari, pochta).
3. Saytga o'zgarishlar: naborlar, yangi hajmlar, har bir atirga video.
4. `docs/mijoz-savollari.md` dagi savollarning javobi topilganlarini shu yerdan o'sha faylga ko'chirish.
