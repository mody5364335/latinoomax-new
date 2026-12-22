import React, { useState } from "react";
import { money } from "../../lib/format.js";
import { MapCanvas } from "./MapCanvas.jsx";
import { inPolygon, zoneColors, zonesCenter, nextColor, bounds, centroid } from "../../lib/zones.js";

// رسم مناطق التوصيل على الخريطة: تدوس على الخريطة تحدد حدود المنطقة، تسميها وتحط سعرها.
// السعر ده اللي الموقع بيحسبه للعميل أوتوماتيك في السلة.
export function ZonesPage({ zones, updateZones, setErr }) {
  const [mode, setMode] = useState("view");
  const [draft, setDraft] = useState([]);
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(null);
  const [fitKey, setFitKey] = useState(0);
  const [editName, setEditName] = useState(null);

  const list = zones.zones;
  const current = list.find((z) => z.id === selected) || null;
  const center = zonesCenter(list, zones.shop);

  function save(z) {
    setErr("");
    const exists = list.some((x) => x.id === z.id);
    updateZones({ ...zones, zones: exists ? list.map((x) => (x.id === z.id ? z : x)) : [...list, z] });
    setFitKey((n) => n + 1);
  }

  function pick(point) {
    if (mode === "draw") {
      setDraft((d) => [...d, point]);
      return;
    }
    if (mode === "shop") {
      updateZones({ ...zones, shop: { ...zones.shop, lat: point[0], lng: point[1] } });
      setMode("view");
      return;
    }
    const hit = list.find((z) => inPolygon(point, z.polygon));
    setSelected(hit ? hit.id : "");
  }

  function finishDraw() {
    if (draft.length < 3) return;
    const poly = draft;
    const overlaps = list.filter(
      (z) => poly.some((p) => inPolygon(p, z.polygon)) || inPolygon(centroid(poly), z.polygon) || z.polygon.some((p) => inPolygon(p, poly))
    );
    setPending({ name: "", price: "", overlaps: overlaps.map((z) => z.name), polygon: poly });
    setMode("view");
  }

  function commitPending(e) {
    e.preventDefault();
    const name = pending.name.trim();
    if (!name) return setErr("اكتب اسم المنطقة");
    const price = Math.max(0, Number(pending.price) || 0);
    if (list.some((z) => z.name === name)) return setErr("فيه منطقة بنفس الاسم");
    const z = { id: "z" + Date.now().toString(36), name, price, polygon: pending.polygon, color: nextColor(list) };
    save(z);
    setSelected(z.id);
    setPending(null);
    setDraft([]);
  }

  const polys = list.map((z, n) => ({
    ...z,
    color: z.color || zoneColors[n % zoneColors.length],
    active: z.id === selected,
  }));

  return (
    <div className="page">
      <div className="page-head row">
        <div>
          <p className="eyebrow">التوصيل</p>
          <h1>مناطق التوصيل</h1>
          <p className="lead">
            {list.length ? list.length + " منطقة · الرسوم بتتحسب للعميل على الخريطة" : "لسه مفيش مناطق — ابدأ برسم أول منطقة"}
          </p>
        </div>
        <div className="head-actions">
          <label className="switch inline">
            <input
              type="checkbox"
              checked={zones.enabled !== false}
              onChange={(e) => updateZones({ ...zones, enabled: e.target.checked })}
            />
            <span>
              <b>حساب الرسوم على الموقع</b>
              <small>{zones.enabled !== false ? "شغال" : "متوقف — العميل بيشوف العنوان بس"}</small>
            </span>
          </label>
          <button className="accent" onClick={() => { setMode("draw"); setDraft([]); setPending(null); setSelected(""); }}>
            + منطقة جديدة
          </button>
        </div>
      </div>

      <div className="zones-layout">
        <div className="map-wrap">
          {mode === "draw" && (
            <div className="draw-bar">
              <b>ارسم حدود المنطقة</b>
              <span>دوس على الخريطة عند كل ركن ({draft.length} نقطة)</span>
              <button className="ghost" onClick={() => setDraft((d) => d.slice(0, -1))} disabled={!draft.length}>
                تراجع
              </button>
              <button className="ghost" onClick={() => { setDraft([]); setMode("view"); }}>
                إلغاء
              </button>
              <button className="primary small" onClick={finishDraw} disabled={draft.length < 3}>
                خلص المنطقة
              </button>
            </div>
          )}
          {mode === "shop" && (
            <div className="draw-bar">
              <b>حدد مكان الفرع</b>
              <span>دوس على مكان المطعم بالظبط</span>
              <button className="ghost" onClick={() => setMode("view")}>إلغاء</button>
            </div>
          )}
          <MapCanvas
            center={center}
            zoom={13}
            polygons={polys}
            draft={draft}
            drawing={mode === "draw"}
            onPick={pick}
            fitKey={fitKey}
            height={460}
            markers={[
              { lat: zones.shop.lat, lng: zones.shop.lng, kind: "shop", label: "الفرع" },
              ...list.map((z) => {
                const [lat, lng] = centroid(z.polygon);
                return { lat, lng, kind: "zone", label: z.name + " · " + money(z.price) };
              }),
            ]}
          />
          <div className="map-tools">
            <button className="ghost" onClick={() => setFitKey((n) => n + 1)}>عرض الكل</button>
            <button className={"ghost" + (mode === "shop" ? " active" : "")} onClick={() => setMode(mode === "shop" ? "view" : "shop")}>
              تحديد موقع الفرع
            </button>
            <span className="muted">
              موقع الفرع: <span dir="ltr">{zones.shop.lat.toFixed(4)}, {zones.shop.lng.toFixed(4)}</span>
            </span>
          </div>
        </div>

        <aside className="zone-list">
          {pending && (
            <form className="zone-form" onSubmit={commitPending}>
              <b>منطقة جديدة</b>
              {pending.overlaps.length > 0 && (
                <p className="warn">المنطقة دي بتتقاطع مع: {pending.overlaps.join("، ")}. الأفضل تفصلهم.</p>
              )}
              <label className="field">
                اسم المنطقة
                <input autoFocus value={pending.name} onChange={(e) => setPending({ ...pending, name: e.target.value })} placeholder="مثال: الديدامون" />
              </label>
              <label className="field">
                سعر التوصيل (ج.م)
                <input type="number" min="0" step="1" value={pending.price} onChange={(e) => setPending({ ...pending, price: e.target.value })} placeholder="15" />
              </label>
              <div className="sheet-actions">
                <button className="primary small">حفظ المنطقة</button>
                <button type="button" className="ghost" onClick={() => { setPending(null); setDraft([]); }}>
                  إلغاء
                </button>
              </div>
            </form>
          )}

          {list.map((z, n) => (
            <div className={"zone-row" + (z.id === selected ? " active" : "")} key={z.id}>
              <button className="zone-main" onClick={() => setSelected(z.id === selected ? "" : z.id)}>
                <i style={{ background: z.color || zoneColors[n % zoneColors.length] }} />
                <span>{z.name}</span>
                <b>{money(z.price)}</b>
              </button>
              {z.id === selected && (
                <div className="zone-edit">
                  {editName === z.id && (
                    <label className="field">
                      اسم المنطقة
                      <input
                        defaultValue={z.name}
                        onBlur={(e) => {
                          const name = e.target.value.trim();
                          if (!name || name === z.name) return;
                          if (list.some((x) => x.id !== z.id && x.name === name)) {
                            setErr("فيه منطقة بنفس الاسم");
                            e.target.value = z.name;
                            return;
                          }
                          save({ ...z, name });
                        }}
                      />
                    </label>
                  )}
                  <label className="field">
                    سعر التوصيل (ج.م)
                    <input
                      type="number"
                      min="0"
                      defaultValue={z.price}
                      onBlur={(e) => {
                        const price = Math.max(0, Number(e.target.value) || 0);
                        if (price !== z.price) save({ ...z, price });
                      }}
                    />
                  </label>
                  <div className="sheet-actions">
                    <button className="ghost" onClick={() => setEditName(editName === z.id ? null : z.id)}>
                      {editName === z.id ? "تم" : "تغيير الاسم"}
                    </button>
                    <button
                      className="danger"
                      onClick={() => {
                        if (!confirm("تحذف منطقة " + z.name + "؟")) return;
                        updateZones({ ...zones, zones: list.filter((x) => x.id !== z.id) });
                        setSelected("");
                      }}
                    >
                      حذف
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {!list.length && !pending && (
            <p className="empty-row">
              اضغط "منطقة جديدة" وبعدين دوس على الخريطة عند حدود المنطقة. أول ركن، تاني ركن، تالت ركن… ولما تقفل
              الشكل اكتب الاسم والسعر.
            </p>
          )}

          <p className="foot-note">
            المنطقة اللي العميل بيدوس جواها في السلة بيظهرله سعرها، والسعر بيدخل في رسالة الطلب على واتساب. لو كتب اسم
            المنطقة في العنوان من غير ما يدوس على الخريطة، بنطابق الاسم.
          </p>
        </aside>
      </div>
    </div>
  );
}
