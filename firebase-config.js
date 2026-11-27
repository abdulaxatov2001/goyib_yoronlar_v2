// ============================================================
//  FIREBASE KONFIGURATSIYASI
//  Bu sozlamalarni https://console.firebase.google.com dan oling
//  Loyiha sozlamalari > Umumiy > "Veb ilovangiz" bo'limidan
// ============================================================
const firebaseConfig = {
    apiKey: "AIzaSyDjU4_Bt8gzbYTwYvdFz37LSOJ6rAnYxhA",
    authDomain: "goyib-yoronlar-masjidi.firebaseapp.com",
    databaseURL: "https://goyib-yoronlar-masjidi-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "goyib-yoronlar-masjidi",
    storageBucket: "goyib-yoronlar-masjidi.firebasestorage.app",
    messagingSenderId: "607943091616",
    appId: "1:607943091616:web:1aa14cb0c530cd78b270c5",
    measurementId: "G-S4HY09VZSJ"
};

// ============================================================
//  TELEGRAM XABARNOMA MANZILI (Cloudflare Worker)
//  Bot tokeni shu Worker ichida maxfiy saqlanadi, saytda emas.
//  Worker joylangach, uning manzilini shu yerga yozing, masalan:
//  "https://masjid-notify.<sizning-nomingiz>.workers.dev"
//  Bo'sh qolsa — sayt ishlayveradi, faqat Telegram xabarlari ketmaydi.
// ============================================================
const NOTIFY_URL = "https://masjid-notify.lazizoazizo8.workers.dev/";
