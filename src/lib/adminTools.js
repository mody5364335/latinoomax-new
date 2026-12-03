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
export async function fetchPublishedSha() {
  let r = await fetch("./items.json", { cache: "no-store" });
  if (!r.ok) throw Error("تعذر قراءة المنيو المنشور");
  let bytes = new Uint8Array(await r.arrayBuffer());
  let head = new TextEncoder().encode("blob " + bytes.length + "\0");
  let all = new Uint8Array(head.length + bytes.length);
  all.set(head);
  all.set(bytes, head.length);
  let d = await crypto.subtle.digest("SHA-1", all);
  return Array.from(new Uint8Array(d))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
// baseSha: the published version the draft started from. If the repo file has moved since, publishing is
// refused (it would overwrite newer edits). Without a baseSha (old draft) the user must confirm explicitly.
// Returns the sha of the newly published file.
export async function publish(body, baseSha) {
  let token = jar().getItem(GH_TOKEN);
  if (!token) {
    token = (prompt("GitHub token (بيتحفظ في التاب ده بس)") || "").trim();
    if (!token) throw Error("اتلغى النشر");
  }
  const api = `https://api.github.com/repos/${GH_REPO}/contents/items.json`;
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
      "الموقع اتعدل بعد ما بدأت المسودة دي، والنشر هيمسح التعديل الأحدث. صدّر المسودة (تصدير items.json)، بعدين اضغط استرجاع المنشور وأعد تعديلاتك."
    );
  }
  if (
    !baseSha &&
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
    body: JSON.stringify({ message: "Menu update from admin", content: btoa(bin), sha }),
  });
  if (!r.ok) throw Error("فشل النشر (" + r.status + ")");
  try {
    jar().setItem(GH_TOKEN, token);
  } catch {}
  return (await r.json()).content.sha;
}
