// عدادات الموقع: خدمة عد عامة (abacus) بتزيد رقم لكل مفتاح وبتقراه من غير تسجيل.
// الزيارات بتتعد لما المنيو يفتح، والطلبات لما العميل يدوس إرسال الطلب.
// العدد تقريبي: نفس الزائر لو فتح الصفحة تاني بيتحسب تاني، والطلب بيتحسب لما واتساب يفتح
// (واتساب نفسه مش بيرجع تأكيد إن الرسالة اتبعتت).
const BASE = "https://abacus.jasoncameron.dev";
const NS = "latinoomax";

export function dayStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

export function dayLabel(d) {
  return d.toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
}

async function call(path, ms = 6000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(BASE + path, { signal: c.signal, cache: "no-store" });
    // 404 معناه المفتاح لسه مالوش عدّ (أول زيارة) — يعني صفر، مش خطأ.
    if (r.status === 404) return { value: 0 };
    if (!r.ok) throw Error("counter " + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

const key = (kind, suffix) => (kind === "order" ? "o-" : "v-") + suffix;

// fire-and-forget: لو الخدمة وقعت، الموقع يكمل عادي ومفيش أي أثر على العميل.
export function bump(kind) {
  const day = dayStamp();
  Promise.allSettled([call("/hit/" + NS + "/" + key(kind, day)), call("/hit/" + NS + "/" + key(kind, "all"))]);
}

export async function readCount(kind, suffix) {
  try {
    const j = await call("/get/" + NS + "/" + key(kind, suffix));
    return Number(j.value) || 0;
  } catch {
    return null;
  }
}

// آخر n يوم (النهاردة آخر واحد) لرسم بسيط في اللوحة.
export async function readDays(kind, n = 7) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ day: dayStamp(d), label: dayLabel(d), date: d });
  }
  // بالترتيب وبفاصل بسيط: الخدمة بترفض الطلبات الكتير في نفس اللحظة (429).
  const out = [];
  for (const d of days) {
    out.push({ ...d, value: await readCount(kind, d.day) });
    await new Promise((r) => setTimeout(r, 120));
  }
  return out;
}
