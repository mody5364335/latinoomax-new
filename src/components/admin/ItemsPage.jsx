import React, { useMemo, useState } from "react";
import { arNum, money, norm } from "../../lib/format.js";
import { sectionOf, sectionTitle, categoryRank, catKey } from "../../lib/sections.js";
import { Photo } from "../Photo.jsx";
import { ItemEditor } from "./ItemEditor.jsx";

const SECTIONS = ["main", "sweets", "drinks"];

export function ItemsPage({ data, update, setErr }) {
  const [cat, setCat] = useState("");
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  const items = data.items;

  const groups = useMemo(() => {
    const map = new Map();
    for (const i of items) {
      const key = catKey(i);
      if (!map.has(key)) map.set(key, { key, name: key, section: sectionOf(i), count: 0, rank: categoryRank(key) });
      map.get(key).count++;
    }
    return [...map.values()].sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || a.rank - b.rank || a.name.localeCompare(b.name, "ar"));
  }, [items]);

  const categories = groups.map((g) => g.name);
  const q = norm(query).trim();
  const list = useMemo(() => {
    let out = items;
    if (q) out = out.filter((i) => norm(i.name + " " + i.category + " " + (i.description || "")).includes(q));
    else if (cat) out = out.filter((i) => catKey(i) === cat);
    // نفس ترتيب المنيو: الركن، بعدين القسم، بعدين الأولوية
    const rank = (i) => SECTIONS.indexOf(sectionOf(i)) * 1000 + categoryRank(catKey(i));
    return [...out].sort((a, b) => rank(a) - rank(b) || a.priority - b.priority);
  }, [items, cat, q]);

  function save(obj) {
    setErr("");
    const next = items.some((i) => i.id === obj.id) ? items.map((i) => (i.id === obj.id ? obj : i)) : [...items, obj];
    if (update({ ...data, items: next })) setEdit(null);
  }

  function remove(item) {
    if (!confirm("تحذف " + item.name + " من المنيو؟")) return;
    const next = items
      .filter((i) => i.id !== item.id)
      .map((i) => ({ ...i, addonIds: (i.addonIds || []).filter((id) => id !== item.id) }));
    if (!next.length) {
      setErr("لا يمكن حذف آخر صنف في المنيو");
      return;
    }
    if (update({ ...data, items: next })) setEdit(null);
  }

  function toggle(item, key) {
    update({ ...data, items: items.map((i) => (i.id === item.id ? { ...i, [key]: !i[key] } : i)) });
  }

  const active = q ? "" : cat;
  return (
    <div className="page">
      <div className="page-head row">
        <div>
          <p className="eyebrow">المنيو</p>
          <h1>{q ? "نتايج البحث" : cat || "كل الأصناف"}</h1>
          <p className="lead">{q ? arNum(list.length) + " نتيجة" : arNum(list.length) + " صنف"}</p>
        </div>
        <button
          className="accent"
          onClick={() =>
            setEdit({
              name: "",
              category: cat || "",
              description: "",
              variant: "",
              price: "",
              priority: 0,
              available: true,
              offer: false,
              featured: false,
              addonIds: [],
              image: "",
            })
          }
        >
          + صنف جديد
        </button>
      </div>

      <div className="items-layout">
        <aside className="cats">
          <label className="search-field">
            <input placeholder="ابحث بالاسم أو الوصف" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث" />
            {query && (
              <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label="مسح">
                ×
              </button>
            )}
          </label>
          <button className={"cat" + (!active ? " active" : "")} onClick={() => { setCat(""); setQuery(""); }}>
            كل الأصناف <b>{arNum(items.length)}</b>
          </button>
          {SECTIONS.map((s) => {
            const g = groups.filter((x) => x.section === s);
            if (!g.length) return null;
            return (
              <div key={s} className="cat-group">
                <span>{sectionTitle(s)}</span>
                {g.map((x) => (
                  <button
                    key={x.key}
                    className={"cat" + (active === x.name ? " active" : "")}
                    onClick={() => { setCat(x.name); setQuery(""); }}
                  >
                    {x.name} <b>{arNum(x.count)}</b>
                  </button>
                ))}
              </div>
            );
          })}
        </aside>

        <section className="list">
          {list.map((i) => (
            <article className={"item-row" + (i.available ? "" : " off")} key={i.id}>
              <div className="thumb">
                <Photo item={i} />
              </div>
              <div className="item-main" onClick={() => setEdit(i)} role="button" tabIndex={0}
                   onKeyDown={(e) => (e.key === "Enter" ? setEdit(i) : null)}>
                <b>{i.name}</b>
                <small>
                  {i.category}
                  {i.variant ? " · " + i.variant : ""}
                </small>
              </div>
              <div className="item-tags">
                {!i.available && <span className="tag muted">مخفي</span>}
                {i.offer && <span className="tag">عرض</span>}
                {(i.featured ?? i.offer) && <span className="tag">واجهة</span>}
              </div>
              <b className="price">{money(i.price)}</b>
              <div className="item-actions">
                <button className="ghost" onClick={() => toggle(i, "available")}>
                  {i.available ? "إخفاء" : "إظهار"}
                </button>
                <button className="ghost strong" onClick={() => setEdit(i)}>
                  تعديل
                </button>
              </div>
            </article>
          ))}
          {!list.length && <p className="empty-row">مفيش أصناف بالاسم ده.</p>}
        </section>
      </div>

      {edit && (
        <ItemEditor
          item={edit}
          items={items}
          categories={categories}
          onSave={save}
          onDelete={() => remove(edit)}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}
