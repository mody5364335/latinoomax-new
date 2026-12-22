import React, { useCallback, useEffect, useMemo, useState } from "react";
import { money } from "../../lib/format.js";
import { siteBase } from "../../lib/load.js";
import { MapCanvas } from "./MapCanvas.jsx";
import { MoneyInput, toArabicDigits, toLatinDigits } from "./MoneyInput.jsx";
import { zoneColors, zonesCenter } from "../../lib/zones.js";
import {
  buildings,
  centroids,
  distM,
  extendCandidates,
  loadStreetData,
  segmentById,
  segmentNear,
  segments,
  segmentsToPolygon,
} from "../../lib/streetZones.js";

// محرر مناطق التوصيل: الوحدة هي قطعة الشارع بين تقاطعين، مش الشكل.
// المنطقة = مجموعة شوارع. الشكل اللي بيتعرض على الخريطة وفي السلة مشتق من الشوارع،
// ومحدش بيعدّل فيه. كل تعديل: ضيف شارع أو شيل شارع، وبعدين احفظ أو الغِ.

export function StreetZones({ zones, updateZones, setErr }) {
  const list = zones.zones || [];
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState("");
  const [draft, setDraft] = useState(null);
  const [tool, setTool] = useState("add");
  const [history, setHistory] = useState([]);
  const [card, setCard] = useState(null);
  const [hint, setHint] = useState("");
  const [focus, setFocus] = useState(null);
  const [redraw, setRedraw] = useState(0);
  const [fitKey, setFitKey] = useState(0);
  const [viewKey, setViewKey] = useState(0);

  useEffect(() => {
    let alive = true;
    loadStreetData(siteBase())
      .then(() => alive && (setReady(true), setLoading(false)))
      .catch(() => alive && (setLoading(false), setHint("تعذر تحميل بيانات الشوارع. تحقق من الاتصال ثم أعد المحاولة.")));
    return () => {
      alive = false;
    };
  }, []);

  // شكل المنطقة المشتق من شوارعها
  const polyOf = useCallback((ids) => segmentsToPolygon(ids), []);

  const draftPoly = useMemo(() => {
    if (!draft || !draft.streetIds.length) return null;
    return polyOf(draft.streetIds);
  }, [draft, polyOf]);

  const handles = useMemo(() => (draft ? extendCandidates(draft.streetIds) : []), [draft]);

  const draftCount = draft ? draft.streetIds.length : 0;
  const dirty =
    !!draft &&
    (draft.id === "" ||
      draft.name !== (list.find((z) => z.id === draft.id)?.name || "") ||
      draft.price !== (list.find((z) => z.id === draft.id)?.price ?? "") ||
      draft.streetIds.join(",") !== ((list.find((z) => z.id === draft.id)?.streetIds) || []).join(",") ||
      draft.transfers.length > 0);

  function startNew() {
    setOpenId("new");
    setDraft({ id: "", name: "", price: "", streetIds: [], transfers: [] });
    setHistory([]);
    setCard(null);
    setHint("");
    setTool("add");
    setViewKey((n) => n + 1);
  }

  function openZone(z) {
    setOpenId(z.id);
    setDraft({
      id: z.id,
      name: z.name,
      price: z.price,
      streetIds: [...(z.streetIds || [])],
      transfers: [],
    });
    setHistory([]);
    setCard(null);
    setHint("");
    setTool("add");
    setFocus(null);
    setFitKey((n) => n + 1);
  }

  function closeEditor() {
    setOpenId("");
    setDraft(null);
    setHistory([]);
    setHint("");
    setCard(null);
  }

  function pushHistory(ids) {
    setHistory((h) => [...h.slice(-29), ids]);
  }

  function addSegment(sg) {
    if (!draft) return;
    if (draft.streetIds.includes(sg.id)) return;
    // الشارع في منطقة تانية؟ بنسأله قبل ما ننقله
    const owner = list.find((z) => z.id !== draft.id && (z.streetIds || []).includes(sg.id));
    if (owner) {
      const rest = (owner.streetIds || []).filter((x) => x !== sg.id);
      if (!rest.length) {
        setHint(`«${sg.name}» آخر شارع في منطقة «${owner.name}». ضيف شارع تاني للمنطقة دي الأول.`);
        return;
      }
      if (!confirm(`«${sg.name}» في منطقة «${owner.name}» (${owner.price} ج.م). تنقله للمنطقة دي؟`)) return;
      setDraft((d) => ({
        ...d,
        streetIds: [...d.streetIds, sg.id],
        transfers: [...d.transfers, { zoneId: owner.id, segId: sg.id }],
      }));
      setHint(`هيتنقل من «${owner.name}» لما تحفظ.`);
      return;
    }
    setDraft((d) => ({ ...d, streetIds: [...d.streetIds, sg.id] }));
  }

  function removeSegment(sg) {
    if (!draft) return;
    if (!draft.streetIds.includes(sg.id)) return;
    if (draft.streetIds.length === 1) {
      setHint("المنطقة لازم يبقى فيها شارع واحد على الأقل.");
      return;
    }
    setDraft((d) => ({ ...d, streetIds: d.streetIds.filter((x) => x !== sg.id) }));
  }

  function tap(point) {
    setHint("");
    if (draft && tool === "add") {
      const h = handles.find((x) => distM(point, x.at) <= 22);
      if (h) {
        pushHistory(draft.streetIds);
        addSegment(segmentById(h.to));
        return;
      }
    }
    const sg = segmentNear(point[0], point[1], 35);
    if (!sg) {
      setHint("مفيش شارع جنب النقطة دي. قرّب الخريطة واختار الشارع نفسه.");
      return;
    }
    if (!draft) {
      setCard(sg);
      return;
    }
    setCard(null);
    pushHistory(draft.streetIds);
    if (tool === "add") addSegment(sg);
    else removeSegment(sg);
  }

  // السحب على الخريطة: كل شارع بيعدي عليه الصباع بيتضاف أو بيتشال
  function paintAt(point) {
    if (!draft) return;
    const sg = segmentNear(point[0], point[1], 22);
    if (!sg) return;
    if (tool === "add") addSegment(sg);
    else removeSegment(sg);
  }

  function undo() {
    if (!history.length || !draft) return;
    const last = history[history.length - 1];
    setDraft((d) => ({ ...d, streetIds: last, transfers: d.transfers }));
    setHistory((h) => h.slice(0, -1));
    setRedraw((n) => n + 1);
  }

  function save() {
    setErr("");
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) return setErr("اكتب اسم المنطقة");
    if (list.some((z) => z.id !== draft.id && z.name === name)) return setErr("يوجد منطقة بنفس الاسم");
    if (!draft.streetIds.length) return setErr("اختار شارع واحد على الأقل");
    const polygon = polyOf(draft.streetIds);
    if (!polygon) return setErr("تعذر تكوين شكل المنطقة من الشوارع المختارة");
    const price = Math.max(0, Number(draft.price) || 0);
    const id = draft.id || "z" + Date.now().toString(36);
    const next = list.map((z) => {
      if (z.id === id) return z;
      const drop = draft.transfers.filter((t) => t.zoneId === z.id).map((t) => t.segId);
      if (!drop.length) return z;
      const ids = (z.streetIds || []).filter((x) => !drop.includes(x));
      return { ...z, streetIds: ids, polygon: polyOf(ids) || z.polygon };
    });
    const zone = {
      id,
      name,
      price,
      color: list.find((z) => z.id === id)?.color || zoneColors[list.length % zoneColors.length],
      streetIds: draft.streetIds,
      polygon,
    };
    const exists = next.some((z) => z.id === id);
    updateZones({ ...zones, zones: exists ? next.map((z) => (z.id === id ? zone : z)) : [...next, zone] });
    closeEditor();
    setFitKey((n) => n + 1);
  }

  function removeZone(z) {
    if (!confirm("حذف منطقة " + z.name + "؟")) return;
    updateZones({ ...zones, zones: list.filter((x) => x.id !== z.id) });
    if (openId === z.id) closeEditor();
  }

  const center = focus || zonesCenter(list, zones.shop);

  const polys = list
    .filter((z) => z.id !== openId)
    .map((z, n) => ({ ...z, color: z.color || zoneColors[n % zoneColors.length], active: false, dim: !!draft }));
  if (draftPoly) polys.push({ id: "draft", polygon: draftPoly, color: "#e8b04a", active: true });

  // رسم الشوارع فوق الخريطة: شوارع المنطقة المفتوحة واضحة، والباقي باهت
  const draw = useCallback(
    (ctx, api) => {
      if (!ready) return;
      const { px, zoom } = api;
      if (zoom >= 15) {
        const all = buildings();
        ctx.fillStyle = "#241811";
        ctx.strokeStyle = "#4a3728";
        ctx.lineWidth = 0.5;
        for (const poly of all) {
          ctx.beginPath();
          for (let k = 0; k < poly.length; k++) {
            const [x, y] = px(poly[k][0], poly[k][1]);
            k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      const segs = segments();
      const draftIds = draft ? new Set(draft.streetIds) : null;
      ctx.lineCap = "round";
      for (const z of list) {
        if (draft && z.id === openId) continue;
        ctx.strokeStyle = (z.color || "#e8b04a") + (draft ? "55" : "cc");
        ctx.lineWidth = draft ? 2 : 4;
        for (const id of z.streetIds || []) {
          const sg = segs[id];
          if (!sg) continue;
          ctx.beginPath();
          sg.pts.forEach((q, i) => {
            const [x, y] = px(q[0], q[1]);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          });
          ctx.stroke();
        }
      }
      if (draftIds) {
        ctx.strokeStyle = "#e8b04a";
        ctx.lineWidth = 5;
        for (const id of draftIds) {
          const sg = segs[id];
          if (!sg) continue;
          ctx.beginPath();
          sg.pts.forEach((q, i) => {
            const [x, y] = px(q[0], q[1]);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          });
          ctx.stroke();
        }
      }
      if (draft && tool === "add") {
        for (const h of handles) {
          const [x, y] = px(h.at[0], h.at[1]);
          ctx.beginPath();
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.fillStyle = "#e8b04a";
          ctx.fill();
          ctx.strokeStyle = "#1d1410";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x - 4, y);
          ctx.lineTo(x + 4, y);
          ctx.moveTo(x, y - 4);
          ctx.lineTo(x, y + 4);
          ctx.strokeStyle = "#1d1410";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      if (card) {
        ctx.strokeStyle = "#f6ead6";
        ctx.lineWidth = 6;
        ctx.beginPath();
        card.pts.forEach((q, i) => {
          const [x, y] = px(q[0], q[1]);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.stroke();
      }
    },
    [ready, list, draft, openId, card, redraw, handles, tool]
  );

  const savedZoneOfSegment = (id) => list.find((z) => (z.streetIds || []).includes(id));

  return (
    <div className="zones-layout">
      <div className="map-wrap">
        <div className="draw-bar">
          {draft ? (
            <>
              <div className="seg">
                <button className={tool === "add" ? "on" : ""} onClick={() => setTool("add")}>إضافة</button>
                <button className={tool === "remove" ? "on" : ""} onClick={() => setTool("remove")}>إزالة</button>
              </div>
              <span className="muted">
                {tool === "add"
                  ? "دوس على شارع يضاف، أو اسحب على كذا شارع مرة واحدة، أو دوس على + في آخر الشارع عشان تطوّله."
                  : "دوس على شارع ملوّن يتشال من المنطقة، أو اسحب عليه."}
              </span>
              <button className="ghost" onClick={undo} disabled={!history.length}>تراجع</button>
              <button className="ghost" onClick={closeEditor}>إلغاء</button>
            </>
          ) : (
            <span className="muted">
              {card
                ? "الشارع اتحدد. ضيفه لمنطقة أو ابدأ منطقة جديدة منه."
                : "دوس على أي شارع في الخريطة تختاره. كل منطقة بتبقى مجموعة شوارع."}
            </span>
          )}
          <button className="ghost" onClick={() => setFitKey((n) => n + 1)}>عرض الكل</button>
        </div>

        <MapCanvas
          center={center}
          zoom={draft ? 16 : 15}
          polygons={polys}
          markers={[{ lat: zones.shop.lat, lng: zones.shop.lng, kind: "shop", label: "الفرع" }]}
          onPick={tap}
          paint={!!draft}
          onPaint={paintAt}
          draw={draw}
          drawKey={redraw}
          fitKey={fitKey}
          resetKey={viewKey}
          height={470}
          drawing
        />

        {card && !draft && (
          <div className="seg-card">
            <b>{card.name || "شارع بدون اسم"}</b>
            <small className="muted">
              {savedZoneOfSegment(card.id) ? `داخل منطقة «${savedZoneOfSegment(card.id).name}»` : "مش في أي منطقة"}
            </small>
            <div className="seg-card-actions">
              <button
                className="primary small"
                onClick={() => {
                  setOpenId("new");
                  setDraft({ id: "", name: card.name || "", price: "", streetIds: [card.id], transfers: [] });
                  setHistory([]);
                  setCard(null);
                  setViewKey((n) => n + 1);
                }}
              >
                منطقة جديدة من هنا
              </button>
              <select
                value=""
                onChange={(e) => {
                  const z = list.find((x) => x.id === e.target.value);
                  if (!z) return;
                  openZone(z);
                  setDraft((d) => ({ ...d, streetIds: [...d.streetIds, card.id] }));
                  setCard(null);
                }}
              >
                <option value="">ضيفه لمنطقة…</option>
                {list.map((z) => (
                  <option key={z.id} value={z.id}>{z.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="map-tools">
          <span className="muted">موقع الفرع: <span dir="ltr">{zones.shop.lat.toFixed(4)}, {zones.shop.lng.toFixed(4)}</span></span>
        </div>
      </div>

      <aside className="zone-list">
        {draft ? (
          <form className="zone-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <b>{draft.id ? "تعديل منطقة" : "منطقة جديدة"}</b>
            <p className="muted">
              المنطقة بتبقى مجموعة شوارع. ضيف أو شيل شوارع من الخريطة، والشكل والسعر بيتغيروا قدامك قبل الحفظ.
            </p>
            <label className="field">
              اسم المنطقة
              <input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} placeholder="مثال: الديدامون" />
            </label>
            <label className="field">
              سعر التوصيل (ج.م)
              <MoneyInput value={draft.price} onChange={(v) => setDraft((d) => ({ ...d, price: v }))} placeholder="١٥" />
            </label>
            <p className="muted">{draftCount ? `${toArabicDigits(draftCount)} شارع مختار` : "لسه مفيش شوارع مختارة"}</p>
            {hint && <p className="warn">{hint}</p>}
            <div className="sheet-actions">
              <button className="primary small" disabled={!dirty || !draft.streetIds.length}>حفظ المنطقة</button>
              <button type="button" className="ghost" onClick={closeEditor}>إلغاء</button>
            </div>
          </form>
        ) : (
          <div className="zone-form">
            <b>مناطق التوصيل</b>
            <p className="muted">دوس على منطقة تعدّلها، أو ابدأ منطقة جديدة.</p>
            <button className="primary small" onClick={startNew}>+ منطقة جديدة</button>
          </div>
        )}

        {list.map((z, n) => (
          <div className={"zone-row" + (z.id === openId ? " active" : "")} key={z.id}>
            <button className="zone-main" onClick={() => (openId === z.id ? closeEditor() : openZone(z))}>
              <i style={{ background: z.color || zoneColors[n % zoneColors.length] }} />
              <span>{z.name}</span>
              <b>{money(z.price)}</b>
            </button>
            <small className="muted">{toArabicDigits((z.streetIds || []).length)} شارع</small>
            {openId === z.id && (
              <button className="ghost" onClick={() => removeZone(z)}>حذف المنطقة</button>
            )}
          </div>
        ))}

        <p className="zone-note">
          الشكل اللي على الخريطة وفي السلة بيتحسب من الشوارع المختارة، فحدود أي منطقة بتبقى شارع حقيقي.
        </p>
      </aside>
    </div>
  );
}
