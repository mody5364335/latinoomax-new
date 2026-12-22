import React, { useState } from "react";
import { money, url } from "../../lib/format.js";
import { sectionOf } from "../../lib/sections.js";
import { Photo } from "../Photo.jsx";

// محرر الصنف: شيت من جنب، الحاجات الأساسية الأول والخيارات المتقدمة مطوية.
export function ItemEditor({ item, items, categories, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState({ ...item });
  const [err, setErr] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  function submit(e) {
    e.preventDefault();
    try {
      const obj = {
        ...draft,
        name: String(draft.name || "").trim(),
        category: String(draft.category || "").trim(),
        price: +draft.price,
        priority: +draft.priority || 0,
        featuredPriority: +draft.featuredPriority || 0,
        id: draft.id || crypto.randomUUID(),
      };
      if (!obj.name) throw Error("اكتب اسم الصنف");
      if (!obj.category) throw Error("اكتب القسم");
      if (!Number.isFinite(obj.price) || obj.price < 0) throw Error("السعر مش مظبوط");
      if (obj.image && !url(obj.image)) throw Error("رابط الصورة غير صالح");
      onSave(obj);
    } catch (e) {
      setErr(e.message);
    }
  }

  function upload(e) {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 500000 || !["image/png", "image/jpeg", "image/webp"].includes(f.type)) {
      setErr("اختار صورة JPG أو PNG أو WebP أقل من 500KB");
      return;
    }
    const r = new FileReader();
    r.onload = () => set("image", r.result);
    r.readAsDataURL(f);
  }

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={item.id ? "تعديل صنف" : "صنف جديد"}>
      <div className="sheet-head">
        <h2>{item.id ? "تعديل الصنف" : "صنف جديد"}</h2>
        <button className="icon" onClick={onClose} aria-label="إغلاق">
          ✕
        </button>
      </div>
      <form onSubmit={submit} className="sheet-body">
        <div className="preview">
          <Photo item={draft} />
          <div>
            <small>{draft.category || "القسم"}</small>
            <b>{draft.name || "اسم الصنف"}</b>
            <span>{money(+draft.price || 0)}</span>
          </div>
        </div>

        <label className="field">
          اسم الصنف
          <input value={draft.name || ""} onChange={(e) => set("name", e.target.value)} required />
        </label>

        <div className="pair">
          <label className="field">
            السعر
            <input
              type="number"
              min="0"
              step="0.01"
              value={draft.price ?? ""}
              onChange={(e) => set("price", e.target.value)}
              required
            />
          </label>
          <label className="field">
            القسم
            <input
              list="admin-categories"
              value={draft.category || ""}
              onChange={(e) => set("category", e.target.value)}
              required
            />
            <datalist id="admin-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        </div>

        <label className="field">
          الركن في المنيو
          <select value={sectionOf(draft)} onChange={(e) => set("section", e.target.value)}>
            <option value="main">المنيو الأساسي</option>
            <option value="sweets">ركن الحلو</option>
            <option value="drinks">ركن المشروبات</option>
          </select>
        </label>

        <label className="field">
          الوصف
          <textarea value={draft.description || ""} onChange={(e) => set("description", e.target.value)} />
        </label>

        <div className="photo-field">
          <label className="field">
            رابط الصورة
            <input value={draft.image || ""} onChange={(e) => set("image", e.target.value)} placeholder="photos/web/....webp" />
          </label>
          <label className="secondary file">
            أو ارفع صورة
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} />
          </label>
        </div>

        <div className="switches">
          {[
            ["available", "متاح للعملاء", "مخفي معناه مش ظاهر في المنيو"],
            ["offer", "عرض", "يظهر في قسم العروض"],
            ["featured", "في الواجهة", "بطاقة أعلى المنيو"],
          ].map(([key, label, hint]) => (
            <label className="switch" key={key}>
              <input type="checkbox" checked={!!draft[key]} onChange={(e) => set(key, e.target.checked)} />
              <span>
                <b>{label}</b>
                <small>{hint}</small>
              </span>
            </label>
          ))}
        </div>

        <button type="button" className="link more" onClick={() => setAdvanced((v) => !v)}>
          {advanced ? "اقفل الخيارات المتقدمة" : "خيارات متقدمة (الأحجام، الترتيب، الإضافات)"}
        </button>

        {advanced && (
          <div className="advanced">
            <div className="pair">
              <label className="field">
                الحجم / الوصف المختصر
                <input value={draft.variant || ""} onChange={(e) => set("variant", e.target.value)} />
              </label>
              <label className="field">
                ترتيب داخل القسم
                <input type="number" value={draft.priority ?? 0} onChange={(e) => set("priority", e.target.value)} />
              </label>
            </div>
            <div className="pair">
              <label className="field">
                اسم المجموعة (لدمج أحجام نفس الصنف)
                <input value={draft.group || ""} onChange={(e) => set("group", e.target.value)} />
              </label>
              <label className="field">
                الحجم داخل المجموعة
                <input value={draft.size || ""} onChange={(e) => set("size", e.target.value)} />
              </label>
            </div>
            <div className="pair">
              <label className="field">
                عنوان بطاقة الواجهة
                <input value={draft.featuredTitle || ""} onChange={(e) => set("featuredTitle", e.target.value)} />
              </label>
              <label className="field">
                شارة بطاقة الواجهة
                <input value={draft.featuredBadge || ""} onChange={(e) => set("featuredBadge", e.target.value)} />
              </label>
            </div>
            <label className="field">
              الإضافات المقترحة
              <select
                multiple
                size="6"
                value={draft.addonIds || []}
                onChange={(e) => set("addonIds", [...e.target.selectedOptions].map((o) => o.value))}
              >
                {items
                  .filter((i) => i.id !== draft.id)
                  .map((i) => (
                    <option value={i.id} key={i.id}>
                      {i.category} / {i.name} · {money(i.price)}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        )}

        {err && <p className="error">{err}</p>}
        <div className="sheet-actions">
          <button className="primary">حفظ الصنف</button>
          {item.id && (
            <button type="button" className="danger" onClick={onDelete}>
              حذف الصنف
            </button>
          )}
        </div>
        </form>
      </div>
    </>
  );
}
