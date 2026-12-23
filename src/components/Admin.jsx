import React, { useEffect, useState } from "react";
import { DRAFT, DRAFT_BASE, DRAFT_BACKUP, DRAFT_SNAPSHOT, LOCK, read, store } from "../lib/storage.js";
import { defaults } from "../lib/defaults.js";
import { sectionOf } from "../lib/sections.js";
import { valid } from "../lib/data.js";
import { arNum } from "../lib/format.js";
import { download, hash, publishFile, readRepoFile, fetchSha, hasToken, setToken } from "../lib/adminTools.js";
import { mergeMenu } from "../lib/merge.js";
import { normalizeSettings } from "../lib/settings.js";
import { siteBase } from "../lib/load.js";
import { ZONES_DRAFT, ZONES_BASE, emptyZones, validZones, loadZones } from "../lib/zones.js";
import { Settings } from "./Settings.jsx";
import { Shell } from "./admin/Shell.jsx";
import { Dashboard } from "./admin/Dashboard.jsx";
import { ItemsPage } from "./admin/ItemsPage.jsx";
import { ZonesPage } from "./admin/ZonesPage.jsx";
import { ToolsPage } from "./admin/ToolsPage.jsx";

const DIRTY = "latino-admin-dirty-v1";

// أسماء خانات المنيو اللي بتظهر في ملخص النشر.
const FIELD_LABELS = {
  price: "سعر",
  available: "إظهار/إخفاء",
  name: "اسم",
  description: "وصف",
  image: "صورة",
  category: "قسم",
  section: "ركن",
  variant: "حجم/وصف",
  group: "مجموعة أحجام",
  size: "حجم",
  priority: "ترتيب",
  offer: "عرض",
  featured: "بطاقة واجهة",
  featuredTitle: "عنوان بطاقة",
  featuredBadge: "شارة بطاقة",
  featuredPriority: "ترتيب بطاقة",
  addonIds: "إضافات",
  currency: "عملة",
};

// ملخص عربي للي اتنشر فعلًا، عشان يبان إن النشر مسّ حاجات معينة بس.
function summaryText(s) {
  if (!s.total) return "مفيش تعديلات جديدة عن النسخة المنشورة.";
  let parts = Object.entries(s.fields).map(([k, n]) => (FIELD_LABELS[k] || k) + ": " + arNum(n));
  if (s.settings) parts.push("إعدادات: " + arNum(s.settings));
  if (s.added) parts.push("أصناف جديدة: " + arNum(s.added));
  if (s.removed) parts.push("أصناف محذوفة: " + arNum(s.removed));
  if (s.skipped.length) parts.push("أصناف سيبتها زي ما هي: " + arNum(s.skipped.length));
  return "اللي اتنشر: " + parts.join("، ") + ".";
}

export function Admin({ published }) {
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState("home");
  const [data, setData] = useState(() => {
    try {
      return valid(read(DRAFT, published));
    } catch {
      return published;
    }
  });
  const [zones, setZones] = useState(null);
  const [dirty, setDirty] = useState(() => read(DIRTY, { items: !!read(DRAFT, null), zones: !!read(ZONES_DRAFT, null) }));
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [settings, setSettings] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");

  const s = { ...defaults, ...data.settings };
  const exists = !!read(LOCK, null);

  useEffect(() => {
    let alive = true;
    loadZones().then((fresh) => {
      if (!alive) return;
      const draft = read(ZONES_DRAFT, null);
      setZones(validZones(draft || fresh));
    });
    return () => {
      alive = false;
    };
  }, []);

  // اللقطة اللي المسودة بدأت منها = المنيو المنشور وقت ما المسودة اتفتحت.
  // النشر بيدمج تعديلاتك عليها، فمش بيمسح حاجة اللوحة ما شايفهاش.
  function captureBase() {
    try {
      store(DRAFT_SNAPSHOT, published);
    } catch {}
    fetchSha("items.json")
      .then((sha) => store(DRAFT_BASE, { sha, at: new Date().toISOString() }))
      .catch(() => {});
  }

  function update(next, opts = {}) {
    try {
      const fresh = localStorage.getItem(DRAFT) === null || opts.rebase;
      store(DRAFT, next);
      if (fresh) captureBase();
      setData(next);
      setDirty((d) => {
        const v = { ...d, items: true };
        store(DIRTY, v);
        return v;
      });
      setMsg("");
      return true;
    } catch {
      setErr("تعذر الحفظ، التخزين المحلي ممتلئ. صدّر نسخة من شغلك.");
      return false;
    }
  }

  function updateZones(next) {
    const clean = validZones(next);
    try {
      const fresh = localStorage.getItem(ZONES_DRAFT) === null;
      store(ZONES_DRAFT, clean);
      if (fresh && !read(ZONES_BASE, null))
        fetchSha("zones.json")
          .then((sha) => store(ZONES_BASE, { sha }))
          .catch(() => {});
      setZones(clean);
      setDirty((d) => {
        const v = { ...d, zones: true };
        store(DIRTY, v);
        return v;
      });
      return true;
    } catch {
      setErr("تعذر الحفظ، التخزين المحلي ممتلئ.");
      return false;
    }
  }

  async function publishAll() {
    setErr("");
    setMsg("");
    const items = !!dirty.items,
      zonesJob = !!(dirty.zones && zones);
    if (!items && !zonesJob) return;
    setBusy("جاري النشر…");
    let note = "";
    let itemsDone = false;
    try {
      if (items) {
        // مش بننشر المسودة زي ما هي. بنقرا المنيو المنشور دلوقتي من الريبو،
        // ونحط عليه الفرق اللي إنت عملته في اللوحة بس.
        const base = read(DRAFT_SNAPSHOT, null);
        if (!base)
          throw Error(
            "المسودة اللي على الجهاز ده قديمة ومبنية على نسخة من الموقع من قبل التحديث الأخير، فمش هينفع تنشر منها. " +
              "مفيش حاجة هتضيع: مسودتك بتتحفظ في نسخة احتياطية على الجهاز أول ما تضغط «استرجاع النسخة المنشورة»، " +
              "وتقدر تصدّرها من تاب الإعدادات في أي وقت. اضغط «استرجاع النسخة المنشورة» عشان اللوحة تفتح على المنيو الحالي، " +
              "وبعدها اعمل التعديل اللي كنت عايزه عادي."
          );
        const baseSha = read(DRAFT_BASE, null)?.sha || "";
        const remote = await readRepoFile("items.json");
        const { merged, summary } = mergeMenu(base, data, remote.data);
        if (summary.total === 0) {
          store(DRAFT, merged);
          store(DRAFT_SNAPSHOT, merged);
          store(DRAFT_BASE, { sha: remote.sha, at: new Date().toISOString() });
          setData(merged);
          note = "مفيش تعديلات جديدة عن النسخة المنشورة.";
        } else {
          const sha = await publishFile("items.json", JSON.stringify(merged, null, 2), remote.sha);
          store(DRAFT, merged);
          store(DRAFT_SNAPSHOT, merged);
          store(DRAFT_BASE, { sha, at: new Date().toISOString() });
          setData(merged);
          note = summaryText(summary);
          if (baseSha && baseSha !== remote.sha)
            note = "الموقع كان اتعدل بعد ما بدأت المسودة، فتعديلاتك اتحسبت على النسخة الأحدث. " + note;
        }
        itemsDone = true;
      }
      if (zonesJob) {
        const sha = await publishFile(
          "zones.json",
          JSON.stringify({ ...zones, updated: new Date().toISOString() }, null, 2),
          read(ZONES_BASE, null)?.sha || ""
        );
        store(ZONES_BASE, { sha });
      }
      const clean = { items: false, zones: false };
      store(DIRTY, clean);
      setDirty(clean);
      setMsg("اتنشر. التعديل بيظهر على الموقع خلال دقيقة تقريباً. " + note);
    } catch (e) {
      if (itemsDone) {
        const clean = { items: false, zones: !!dirty.zones };
        store(DIRTY, clean);
        setDirty(clean);
      }
      if (e.needsToken) setTokenOpen(true);
      else setErr(e.message);
    } finally {
      setBusy("");
    }
  }

  async function login(e) {
    e.preventDefault();
    const form = e.currentTarget,
      u = form.username.value.trim(),
      p = form.password.value;
    try {
      const lock = read(LOCK, null);
      if (!u) throw Error("اكتب اسم مستخدم");
      if (lock) {
        if (u !== lock.username || (await hash(p, lock.salt)) !== lock.hash) throw Error("الاسم أو كلمة المرور غير صحيحين");
      } else {
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
        store(LOCK, { username: u, salt, hash: await hash(p, salt) });
      }
      form.reset();
      setUnlocked(true);
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  }

  async function excel() {
    if (!window.XLSX) {
      await new Promise((res, rej) => {
        const sc = document.createElement("script");
        // SheetJS 0.20.3 (vendor/xlsx.full.min.js). Served from the site itself with an SRI hash.
        sc.src = siteBase() + "vendor/xlsx.full.min.js";
        sc.integrity = "sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT";
        sc.onload = res;
        sc.onerror = () => rej(Error("تعذر تحميل أدوات Excel. استخدم JSON أو حاول لاحقاً."));
        document.head.append(sc);
      });
    }
    return window.XLSX;
  }

  async function exportExcel() {
    try {
      const X = await excel(),
        wb = X.utils.book_new();
      X.utils.book_append_sheet(
        wb,
        X.utils.json_to_sheet(
          data.items.map((i) => ({
            Section: sectionOf(i),
            Category: i.category,
            Item: i.name,
            Description: i.description,
            "Size/Variant": i.variant,
            Group: i.group || "",
            Size: i.size || "",
            Price: i.price,
            Currency: "EGP",
            ID: i.id,
            Image: i.image,
            Priority: i.priority,
            Available: i.available,
            Offer: i.offer,
            Featured: i.featured ?? i.offer,
            "Featured Title": i.featuredTitle || "",
            "Featured Badge": i.featuredBadge || "",
            "Featured Priority": i.featuredPriority ?? i.priority,
            "Addon IDs": i.addonIds.join(","),
          }))
        ),
        "Menu"
      );
      X.utils.book_append_sheet(
        wb,
        X.utils.json_to_sheet(
          Object.entries(s).map(([Key, Value]) => ({ Key, Value: Array.isArray(Value) ? JSON.stringify(Value) : Value }))
        ),
        "Settings"
      );
      X.writeFile(wb, "latinoo-menu.xlsx");
    } catch (e) {
      setErr(e.message);
    }
  }

  async function imp(e) {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 25000000) throw Error("الحد الأقصى 25MB");
      let d;
      if (/\.json$/i.test(f.name)) d = valid(JSON.parse(await f.text()));
      else {
        const X = await excel(),
          wb = X.read(await f.arrayBuffer()),
          rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" }),
          old = new Map(data.items.map((i) => [i.id, i]));
        const bool = (v, fb) => (v === "" || v === undefined ? fb : !["false", "0", "no"].includes(String(v).toLowerCase()));
        d = {
          ...data,
          items: rows.map((r) => {
            const prev = old.get(String(r.ID)) || {};
            return {
              ...prev,
              id: String(r.ID || crypto.randomUUID()),
              name: String(r.Item || ""),
              category: String(r.Category || ""),
              section: r.Section || (r.Category === prev.category ? prev.section : undefined),
              price: +r.Price,
              description: r.Description || "",
              variant: r["Size/Variant"] || "",
              group: r.Group ?? prev.group ?? "",
              size: r.Size ?? prev.size ?? "",
              currency: "EGP",
              image: r.Image || "",
              priority: +r.Priority || 0,
              available: bool(r.Available, true),
              offer: bool(r.Offer, false),
              featured: bool(r.Featured, prev.featured),
              featuredTitle: r["Featured Title"] ?? prev.featuredTitle,
              featuredBadge: r["Featured Badge"] ?? prev.featuredBadge,
              featuredPriority: +r["Featured Priority"] || 0,
              addonIds: String(r["Addon IDs"] || "")
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
            };
          }),
        };
        if (wb.Sheets.Settings) {
          const rs = X.utils.sheet_to_json(wb.Sheets.Settings);
          d.settings = {
            ...d.settings,
            ...Object.fromEntries(
              rs
                .filter((r) => r.Key in defaults)
                .map((r) => [
                  r.Key,
                  r.Key === "branches"
                    ? JSON.parse(r.Value || "[]")
                    : typeof defaults[r.Key] === "boolean"
                      ? bool(r.Value, defaults[r.Key])
                      : String(r.Value),
                ])
            ),
          };
        }
        valid(d);
      }
      if (confirm("استبدال المسودة بـ " + d.items.length + " صنف؟ النشر بعد كده بيحط الملف ده مكان المنيو المنشور بالكامل، بالصور والأوصاف اللي فيه. صدّر نسخة احتياطية أولاً."))
        update(d, { rebase: true });
    } catch (e) {
      setErr(e.message);
    }
    e.target.value = "";
  }

  function saveToken(e) {
    e.preventDefault();
    try {
      setToken(tokenDraft);
      setTokenDraft("");
      setTokenOpen(false);
      publishAll();
    } catch (err) {
      setErr(err.message);
    }
  }

  function resetLock() {
    if (!confirm("هيتم مسح قفل اللوحة من المتصفح ده، وتقدر تحط اسم وكلمة مرور جداد. المسودات اللي على الجهاز هتفضل زي ما هي. نكمل؟")) return;
    localStorage.removeItem(LOCK);
    location.reload();
  }

  function restore() {
    if (!confirm("استرجاع النسخة المنشورة؟ مسودتك الحالية بتتحفظ في نسخة احتياطية على الجهاز قبل ما تتشال.")) return;
    // بنحفظ المسودة القديمة الأول: مفيش شغل يضيع، ومش بنطلب منه يمسح حاجة.
    const old = read(DRAFT, null);
    if (old) {
      try {
        store(DRAFT_BACKUP, { at: new Date().toISOString(), base: read(DRAFT_BASE, null), data: old });
      } catch {}
    }
    localStorage.removeItem(DRAFT);
    localStorage.removeItem(DRAFT_BASE);
    localStorage.removeItem(DRAFT_SNAPSHOT);
    localStorage.removeItem(ZONES_DRAFT);
    localStorage.removeItem(ZONES_BASE);
    const clean = { items: false, zones: false };
    store(DIRTY, clean);
    setDirty(clean);
    setData(structuredClone(published));
    loadZones().then((z) => setZones(z));
    setMsg(old ? "رجعت للنسخة المنشورة. مسودتك القديمة محفوظة في نسخة احتياطية على الجهاز." : "رجعت للنسخة المنشورة.");
  }

  if (!unlocked)
    return (
      <div className="gate">
        <div className="gate-card">
          <div className="nav-brand">
            <span className="logo">L✳</span>
            <div>
              <b>لاتينو ماكس</b>
              <small>لوحة التحكم</small>
            </div>
          </div>
          <h1>{exists ? "افتح اللوحة" : "إعداد اللوحة على الجهاز ده"}</h1>
          <p className="muted">
            القفل ده محلي على المتصفح ده بس، مش حساب سيرفر. اختار اسم وكلمة مرور من عندك (١٠ حروف على الأقل).
          </p>
          {err && <p className="error">{err}</p>}
          <form onSubmit={login}>
            <label className="field">
              اسم المستخدم
              <input name="username" required autoComplete="username" />
            </label>
            <label className="field">
              كلمة المرور
              <input name="password" type="password" minLength={10} required autoComplete={exists ? "current-password" : "new-password"} />
            </label>
            <button className="primary full">{exists ? "فتح اللوحة" : "إنشاء القفل والدخول"}</button>
          </form>
          <p className="muted tiny">
            {hasToken() ? "توكن GitHub محفوظ في التاب ده." : "مش محتاج توكن عشان تدخل، بس محتاجه عشان تنشر."}
          </p>
          {exists && (
            <button type="button" className="link" onClick={resetLock}>
              نسيت كلمة المرور؟
            </button>
          )}
        </div>
      </div>
    );

  return (
    <Shell
      tab={tab}
      setTab={setTab}
      dirty={dirty}
      onPublish={publishAll}
      busy={busy}
      onLock={() => {
        setUnlocked(false);
        setSettings(false);
      }}
    >
      {(err || msg) && (
        <div className={"flash" + (err ? " bad" : "")} role="status">
          {err || msg}
          <button onClick={() => { setErr(""); setMsg(""); }} aria-label="إغلاق">✕</button>
        </div>
      )}
      {tab === "home" && <Dashboard items={data.items} zones={zones || emptyZones()} onGo={setTab} />}
      {tab === "items" && <ItemsPage data={data} update={update} setErr={setErr} />}
      {tab === "zones" && zones && <ZonesPage zones={zones} updateZones={updateZones} setErr={setErr} />}
      {tab === "tools" && (
        <ToolsPage
          s={s}
          onSettings={() => setSettings(true)}
          onExport={exportExcel}
          onImport={imp}
          onRestore={restore}
          msg={msg}
          err={err}
          dirty={dirty}
          onPublish={publishAll}
          busy={busy}
          draftAt={(() => {
            const at = read(DRAFT_BASE, null)?.at;
            if (!at) return "";
            try {
              return new Date(at).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
            } catch {
              return "";
            }
          })()}
          backupAt={(() => {
            const at = read(DRAFT_BACKUP, null)?.at;
            if (!at) return "";
            try {
              return new Date(at).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
            } catch {
              return "";
            }
          })()}
          onExportBackup={() => {
            const b = read(DRAFT_BACKUP, null);
            if (b?.data) download("latinoo-draft-backup.json", JSON.stringify(b.data, null, 2));
          }}
        />
      )}
      {tokenOpen && (
        <div className="sheet-backdrop" onClick={() => setTokenOpen(false)} />
      )}
      {tokenOpen && (
        <div className="token-card" role="dialog" aria-label="توكن GitHub">
          <h2>نشر التعديلات على الموقع</h2>
          <p className="muted">
            النشر بيحصل من حسابك على GitHub، فمحتاج توكن لمرة واحدة في التاب ده. اعمل توكن من
            <a href="https://github.com/settings/tokens?type=beta" target="_blank" rel="noopener"> صفحة التوكنات </a>
            واختار الريبو <code>latinoomax-new</code> وصلاحية <code>Contents: Read and write</code>. التوكن بيتحفظ في
            التاب ده بس وبيتمسح لما تقفله، ومش بيتخزن في الموقع.
          </p>
          <form onSubmit={saveToken}>
            <label className="field">
              التوكن
              <input
                autoFocus
                type="password"
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                placeholder="github_pat_..."
                dir="ltr"
              />
            </label>
            <div className="sheet-actions">
              <button className="primary">حفظ ومتابعة النشر</button>
              <button type="button" className="ghost" onClick={() => setTokenOpen(false)}>إلغاء</button>
            </div>
          </form>
        </div>
      )}
      {settings && (
        <Settings
          s={s}
          onClose={() => setSettings(false)}
          onSave={(v) => {
            if (update({ ...data, settings: normalizeSettings(v) })) setSettings(false);
          }}
        />
      )}
    </Shell>
  );
}
