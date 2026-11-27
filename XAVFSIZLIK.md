# Xavfsizlik yangilanishi — o'rnatish va ortga qaytarish

## Nima o'zgardi

| Muammo (oldin) | Yechim (hozir) |
|---|---|
| Telegram bot tokeni saytning JS kodida ochiq turardi | Token Cloudflare Worker ichida maxfiy saqlanadi ([worker/notify-worker.js](worker/notify-worker.js)) |
| Admin kirishi faqat brauzerda tekshirilardi (chetlab o'tish oson edi) | Adminlar Google akkaunt bilan kiradi (Firebase Auth) |
| Baza qoidalari ochiq edi: istalgan odam o'qiy va yoza olardi | [database.rules.json](database.rules.json): mehmonlar faqat ommaviy bo'limlarni o'qiy oladi hamda duo va obuna yubora oladi. O'zgartirish huquqi faqat adminlarda |
| Admin panelda obuna ma'lumotlari ekranlanmagan edi (XSS) | Barcha foydalanuvchi ma'lumotlari `esc()` orqali ekranlanadi |

Qoidalar lokal Firebase emulyatorida 58 ta test bilan tekshirildi.

---

## O'rnatish tartibi (ketma-ketlik muhim!)

### 0. Zaxira
- Kod zaxirasi: git'da `backup-before-security-2026-11-27` tegi.
- **Baza qoidalari zaxirasi:** Firebase Console → Realtime Database → **Rules** bo'limini oching. U yerdagi matnni nusxalab, kompyuteringizga saqlab qo'ying (masalan, `eski-qoidalar.json`). Ortga qaytish kerak bo'lsa, shu matn kerak bo'ladi.

### 1. Cloudflare Worker (Telegram xabarlari uchun)
1. https://dash.cloudflare.com da bepul akkaunt oching.
2. **Workers & Pages → Create → Create Worker** ni bosing. Nomini masalan `masjid-notify` qo'yib, **Deploy** ni bosing.
3. **Edit code** ni bosing. Hamma kodni o'chirib, `worker/notify-worker.js` faylining mazmunini joylang va **Deploy** ni bosing.
4. **Settings → Variables and Secrets** bo'limiga quyidagilarni qo'shing:
   - `BOT_TOKEN`: turi **Secret**. Hozircha eski tokenni yozing (7-qadamda yangisiga almashtiriladi).
   - `CHAT_IDS`: turi **Secret**, qiymati `822033965,290803300,8246384946`
5. Worker manzilini nusxalab oling, masalan: `https://masjid-notify.XXXX.workers.dev`

### 2. Firebase Auth (Google bilan kirish)
1. Firebase Console → **Authentication → Get started → Sign-in method** bo'limida **Google** ni yoqing.
2. **Authentication → Settings → Authorized domains** ga `goyibyoronlar.uz` va `www.goyibyoronlar.uz` ni qo'shing.

### 3. Adminlar ro'yxati (bazada)
Firebase Console → Realtime Database → **Data** bo'limida ildizga `admins` nomli bo'lim qo'shing.
Kalit sifatida email olinadi, undagi **har bir nuqta vergulga almashtiriladi**, harflar kichik bo'lishi kerak:

```json
"admins": {
  "azizbek,misol@gmail,com": { "email": "azizbek.misol@gmail.com", "name": "Azizbek", "super": true }
}
```
`super: true` bo'lgan admin boshqa adminlarni panelning o'zidan qo'sha oladi va o'chira oladi.
Kamida bitta asosiy admin qo'shilgan bo'lishi shart. Aks holda yangi qoidalardan keyin hech kim panelga kira olmaydi.

### 4. Saytni yangilash
1. [firebase-config.js](firebase-config.js) faylida `NOTIFY_URL` ga 1-qadamdagi Worker manzilini yozing.
2. `security-hardening` branchini `main` ga birlashtirib, GitHub'ga push qiling.
3. **Tekshiring:**
   - sayt ochiladi, namoz vaqtlari ko'rinadi;
   - duo yuborilsa, Telegram'ga xabar keladi;
   - `admin.html` da "Google bilan kirish" ishlaydi va o'zgarishlar saqlanadi.

> Bu bosqichda eski qoidalar hali amalda, shuning uchun sayt avvalgidek ishlayveradi.

### 5. Yangi baza qoidalari
1. Firebase Console → Realtime Database → **Rules** bo'limiga [database.rules.json](database.rules.json) mazmunini joylab, **Publish** ni bosing.
2. 4-qadamdagi tekshiruvlarni qayta bajaring.

### 6. Eski bot tokenini bekor qilish
1. Telegram'da @BotFather ga kiring: `/mybots` → bot → **API Token → Revoke current token**.
2. Yangi tokenni Cloudflare'dagi `BOT_TOKEN` ga yozing. Shunda git tarixida qolgan eski token ishlamay qoladi.
3. Duo yuborib, Telegram xabari kelishini tekshiring.

### 7. (Ixtiyoriy, keyinroq) tozalash
Hammasi bir necha kun muammosiz ishlagach, bazadagi eski `admin_users` va `duas` bo'limlarini o'chirsa bo'ladi.

---

## Ortga qaytarish (biror narsa buzilsa)

| Nima buzildi | Qanday qaytariladi |
|---|---|
| Baza qoidalaridan keyin sayt yoki admin ishlamayapti | Firebase Console → Rules ga 0-qadamda saqlangan eski matnni joylab, **Publish** ni bosing. Bir zumda eski holatga qaytadi |
| Yangi kod ishlamayapti | `git revert -m 1 <merge-commit>` qilib push qiling. Yoki to'liq qaytarish uchun: `git reset --hard backup-before-security-2026-11-27` va `git push --force` |
| Telegram xabarlari kelmayapti | Cloudflare'da `BOT_TOKEN` va `CHAT_IDS` ni, `firebase-config.js` da `NOTIFY_URL` ni tekshiring. Bu nosozlik saytning qolgan qismiga ta'sir qilmaydi |

**Muhim:** eski kodga qaytsangiz, avval baza qoidalarini ham eskisiga qaytaring, chunki eski admin panel Google kirishisiz ishlaydi. Eski bot tokeni bekor qilingan bo'lsa, eski koddagi Telegram xabarlari ishlamaydi.
