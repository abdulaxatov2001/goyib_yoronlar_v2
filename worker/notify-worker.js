/**
 * G'oyib Yoronlar masjidi — Telegram xabarnoma Worker'i (Cloudflare Workers)
 *
 * Sayt (main.js) duo so'rovi yoki obuna kelganda shu Worker'ga POST yuboradi.
 * Worker bot tokenini maxfiy saqlaydi va xabarni adminlarga Telegram orqali jo'natadi.
 *
 * Kerakli sozlamalar (Cloudflare → Worker → Settings → Variables and Secrets):
 *   BOT_TOKEN        (Secret)  — @BotFather bergan token
 *   CHAT_IDS         (Secret)  — vergul bilan: 822033965,290803300,8246384946
 *   DUA_CHAT_IDS     (Text, ixtiyoriy) — duo so'rovlari shu chat(lar)ga ketadi, masalan guruh: -1004404503947
 *                    Berilmasa, duolar ham CHAT_IDS ga ketadi. Obunalar doim CHAT_IDS ga ketadi.
 *   ALLOWED_ORIGINS  (Text, ixtiyoriy) — vergul bilan. Standart: goyibyoronlar.uz manzillari
 *
 * So'rov formati: POST { "type": "dua" | "subscription", "data": {...} }
 */

const DEFAULT_ORIGINS = [
  'https://goyibyoronlar.uz',
  'https://www.goyibyoronlar.uz',
];

const MAX_BODY_BYTES = 10 * 1024;
const RATE_LIMIT = 5;                 // bitta IP dan...
const RATE_WINDOW_MS = 10 * 60 * 1000; // ...10 daqiqada 5 ta so'rov
const hits = new Map();               // best-effort (har bir Worker nusxasi uchun alohida)

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS
      ? env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
      : DEFAULT_ORIGINS);
    const originOk = allowed.includes(origin);

    const cors = {
      'Access-Control-Allow-Origin': originOk ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, cors);
    if (!originOk) return json({ ok: false, error: 'origin' }, 403, cors);
    if (!env.BOT_TOKEN || !env.CHAT_IDS) return json({ ok: false, error: 'not_configured' }, 500, cors);

    // Oddiy rate-limit
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (isRateLimited(ip)) return json({ ok: false, error: 'rate_limited' }, 429, cors);

    // Body
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ ok: false, error: 'too_large' }, 413, cors);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad_json' }, 400, cors); }

    let text;
    let chatList = env.CHAT_IDS;
    try {
      if (body && body.type === 'dua') {
        text = formatDua(body.data);
        if (env.DUA_CHAT_IDS) chatList = env.DUA_CHAT_IDS;
      }
      else if (body && body.type === 'subscription') text = formatSubscription(body.data);
      else return json({ ok: false, error: 'bad_type' }, 400, cors);
    } catch (e) {
      return json({ ok: false, error: String(e.message || e) }, 400, cors);
    }

    const chatIds = chatList.split(',').map(s => s.trim()).filter(Boolean);
    const results = await Promise.allSettled(chatIds.map(chatId =>
      fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      })
    ));
    const sent = results.filter(r => r.status === 'fulfilled' && r.value.ok).length;
    return json({ ok: sent > 0, sent }, sent > 0 ? 200 : 502, cors);
  },
};

// ---------- Formatlash ----------

function str(v, max, field, required = true) {
  const s = (v == null ? '' : String(v)).trim();
  if (required && !s) throw new Error(`${field} bo'sh`);
  if (s.length > max) throw new Error(`${field} juda uzun`);
  return s;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Toshkent vaqti (UTC+5, yozgi vaqt yo'q)
function tashkentNow() {
  return new Date(Date.now() + 5 * 60 * 60 * 1000); // getUTC* metodlari bilan o'qiladi
}
const p2 = n => String(n).padStart(2, '0');

function formatDua(d) {
  d = d || {};
  const name = str(d.name, 100, 'Ism', false) || 'Yashirin';
  const message = str(d.message, 3000, 'Matn');

  const now = tashkentNow();
  const time = `${p2(now.getUTCDate())}.${p2(now.getUTCMonth() + 1)}.${now.getUTCFullYear()} ${p2(now.getUTCHours())}:${p2(now.getUTCMinutes())}`;

  // Keyingi juma (juma kuni 13:00 dan keyin — keyingi hafta jumasi)
  const day = now.getUTCDay();
  let daysUntilFriday = (5 - day + 7) % 7;
  if (day === 5 && (now.getUTCHours() > 13 || (now.getUTCHours() === 13 && now.getUTCMinutes() > 0))) daysUntilFriday = 7;
  const fri = new Date(now.getTime() + daysUntilFriday * 86400000);
  const hashtag = `#Juma_${p2(fri.getUTCDate())}_${p2(fri.getUTCMonth() + 1)}_${fri.getUTCFullYear()}`;

  return `🤲 Yangi duo so'rovi:\n\n👤 Ism: ${esc(name)}\n📝 Matn: ${esc(message)}\n\n🕒 Vaqt: ${time}\n🔖 Xeshteg: ${hashtag}`;
}

function formatSubscription(d) {
  d = d || {};
  const name = str(d.name, 100, 'Ism');
  const phone = str(d.phone, 30, 'Telefon');
  const pubs = Array.isArray(d.publications) ? d.publications.slice(0, 20).map(p => str(p, 200, 'Nashr')) : [];
  if (!pubs.length) throw new Error('Nashr tanlanmagan');
  const total = Number(d.total_price);
  if (!Number.isFinite(total) || total < 0 || total > 100000000) throw new Error('Summa noto\'g\'ri');
  const delivery = str(d.delivery_method, 200, 'Yetkazish', false) || '-';
  const address = str(d.address, 500, 'Manzil', false) || '-';

  const now = tashkentNow();
  const time = `${p2(now.getUTCDate())}.${p2(now.getUTCMonth() + 1)}.${now.getUTCFullYear()} ${p2(now.getUTCHours())}:${p2(now.getUTCMinutes())}`;

  return `📖 <b>#YANGI_DINIY_MATBUOT_OBUNA</b>\n\n` +
    `👤 <b>Ism:</b> ${esc(name)}\n` +
    `📞 <b>Telefon:</b> ${esc(phone)}\n` +
    `📚 <b>Nashrlar:</b> ${pubs.map(esc).join(', ')}\n` +
    `💰 <b>Umumiy summa:</b> ${total.toLocaleString('ru-RU')} so'm\n` +
    `🚚 <b>Yetkazish:</b> ${esc(delivery)}\n` +
    `📍 <b>Manzil:</b> ${esc(address)}\n` +
    `⏱ <b>Vaqt:</b> ${time}`;
}

// ---------- Yordamchilar ----------

function isRateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT) { hits.set(ip, list); return true; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
