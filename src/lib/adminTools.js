import { siteBase } from "./load.js";

export async function hash(p, s) {
  let k = await crypto.subtle.importKey("raw", new TextEncoder().encode(p), "PBKDF2", false, ["deriveBits"]);
  let b = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: Uint8Array.from(s),
      iterations: 150000,
      hash: "SHA-256",
    },
    k,
    256
  );
  return Array.from(new Uint8Array(b))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
export function download(name, body, type = "application/json") {
  let u = URL.createObjectURL(new Blob([body], { type }));
  let a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 3000);
}

const GH_REPO = "mody5364335/latinoomax-new";
const GH_TOKEN = "latino-gh-token-v1";
// التوكن بيتحفظ في sessionStorage: التاب ده بس، وبيتمسح أول ما التاب يتقفل.
// مش في localStorage لأن أوريجن github.io مشترك بين كل مشاريع الحساب.
const jar = () => (typeof sessionStorage !== "undefined" ? sessionStorage : localStorage);
export function forgetToken() {
  try {
    jar().removeItem(GH_TOKEN);
  } catch {}
  try {
    localStorage.removeItem(GH_TOKEN);
  } catch {}
}
// Publishes items.json straight to the repo (GitHub Pages then serves it).
// The token is typed once per browser tab and kept only in that tab.
// Git blob sha1 of the items.json the site serves right now. It is the same id GitHub reports for the file,
// so a draft can remember which published version it started from.
export async function fetchSha(path) {
  let r = await fetch(siteBase() + path, { cache: "no-store" });
  if (!r.ok) throw Error("تعذر قراءة الملف المنشور");
  let bytes = new Uint8Array(await r.arrayBuffer());
  let head = new TextEncoder().encode("blob " + bytes.length + "\0");
  let all = new Uint8Array(head.length + bytes.length);
  all.set(head, 0);
  all.set(bytes, head.length);
  let d = await crypto.subtle.digest("SHA-1", all);
  return Array.from(new Uint8Array(d))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}

export const fetchPublishedSha = () => fetchSha("items.json");

export function hasToken() {
  try {
    return !!jar().getItem(GH_TOKEN);
  } catch {
    return false;
  }
}

export function setToken(token) {
  const t = String(token || "").trim();
  if (!t) throw Error("اكتب التوكن");
  try {
    jar().setItem(GH_TOKEN, t);
  } catch {}
  return t;
}

// يقرأ أي ملف من الريبو بتوكن النشر: بيرجّع المحتوى الحالي و sha بتاعه.
// ده اللي النشر بيدمج عليه، عشان أي حاجة اللوحة مش شايفاها تفضل زي ما هي.
export async function readRepoFile(path) {
  let token = jar().getItem(GH_TOKEN);
  if (!token) {
    const e = Error("NEED_TOKEN");
    e.needsToken = true;
    throw e;
  }
  const api = `https://api.github.com/repos/${GH_REPO}/contents/${path}`;
  let r = await fetch(api, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403 || r.status === 404) {
    forgetToken();
    throw Error("التوكن مش شغال أو معندوش صلاحية الكتابة على الريبو");
  }
  if (!r.ok) throw Error("تعذر قراءة الملف الحالي من GitHub");
  let body = await r.json();
  let text = "";
  if (body.content && body.encoding === "base64") {
    let bin = atob(String(body.content).replace(/\s/g, ""));
    text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  return { sha: body.sha, text, data: text ? JSON.parse(text) : null };
}

// ينشر أي ملف في الريبو (items.json أو zones.json). نفس حماية المسودة القديمة:
// لو الملف اتغير على GitHub بعد ما المسودة بدأت، النشر بيترفض بدل ما يمسح تعديل أحدث.
export async function publishFile(path, body, baseSha) {
  let token = jar().getItem(GH_TOKEN);
  if (!token) {
    // مش بنفتح prompt من المتصفح: اللوحة بتعرض نافذة توكن مفهومة، وبعدها بتعيد النشر.
    const e = Error("NEED_TOKEN");
    e.needsToken = true;
    throw e;
  }
  const api = `https://api.github.com/repos/${GH_REPO}/contents/${path}`;
  const h = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
  let r = await fetch(api, { headers: h, cache: "no-store" });
  if (r.status === 401 || r.status === 403 || r.status === 404) {
    forgetToken();
    throw Error("التوكن مش شغال أو معندوش صلاحية الكتابة على الريبو");
  }
  if (!r.ok) throw Error("تعذر قراءة الملف الحالي من GitHub");
  let sha = (await r.json()).sha;
  if (baseSha && baseSha !== sha) {
    throw Error(
      "الموقع اتعدل بعد ما بدأت المسودة دي، والنشر هيمسح التعديل الأحدث. صدّر المسودة، بعدين اضغط استرجاع المنشور وأعد تعديلاتك."
    );
  }
  if (
    !baseSha &&
    path === "zones.json" &&
    !confirm("المسودة دي قديمة ومش قادر أتأكد إن الموقع ماتعدلش بعدها. النشر ممكن يمسح تعديل أحدث. تكمل؟")
  ) {
    throw Error("اتلغى النشر");
  }
  let bytes = new TextEncoder().encode(body),
    bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  r = await fetch(api, {
    method: "PUT",
    headers: { ...h, "Content-Type": "application/json" },
    body: JSON.stringify({ message: messageFor(path), content: btoa(bin), sha }),
  });
  if (!r.ok) throw Error("فشل النشر (" + r.status + ")");
  return (await r.json()).content.sha;
}

const messageFor = (path) => (path === "zones.json" ? "Delivery zones update from admin" : "Menu update from admin");

export const publish = (body, baseSha) => publishFile("items.json", body, baseSha);
