import React, { useCallback, useEffect, useMemo, useState } from "react";
import { arNum, money } from "../../lib/format.js";
import { siteBase } from "../../lib/load.js";
import { MapCanvas } from "./MapCanvas.jsx";
import { MoneyInput, toArabicDigits, toLatinDigits } from "./MoneyInput.jsx";
import { zoneColors, zonesCenter } from "../../lib/zones.js";
import {
  autoArea,
  buildings,
  centroids,
  corridorRing,
  loadStreetData,
  pickWholeStreet,
  pointInRing,
  ringAreaM2,
  ringsOverlap,
  ringSelfIntersects,
  searchStreets,
  snapRingToStreets,
} from "../../lib/streetZones.js";

// محرر مناطق التوصيل بثلاث أوضاع:
// تلقائي: تدوس على أي حتة، يختار الكتلة المبنية اللي حواليها ويمدها لحد حدودها.
// يدوي: تدوس على الشارع، ياخد الشارع كله بالطول مع نطاق حواليه، والبيوت اللي جوه النطاق بس.
// رسم: بترسم الحدود بإيدك، والخط بيتثبت على الشارع لما يعدّي جنبه.
export function StreetZones({ zones, updateZones, setErr }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("auto");
  const [viewKey, setViewKey] = useState(0);
  const [picks, setPicks] = useState([]);
  const [history, setHistory] = useState([]);
  const [band, setBand] = useState(40);
  const [auto, setAuto] = useState(null);
  const [drawn, setDrawn] = useState(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [selected, setSelected] = useState("");
  const [hint, setHint] = useState("");
  const [focus, setFocus] = useState(null);
  const [search, setSearch] = useState("");
  const [fitKey, setFitKey] = useState(0);
  const [redraw, setRedraw] = useState(0);

  const list = zones.zones;
  const taken = useMemo(() => list.map((z) => z.polygon), [list]);

  useEffect(() => {
    let alive = true;
    loadStreetData(siteBase())
      .then(() => alive && (setReady(true), setLoading(false)))
      .catch(() => alive && (setLoading(false), setHint("تعذر تحميل بيانات الشوارع والبيوت. تحقق من الاتصال ثم أعد المحاولة.")));
    return () => {
      alive = false;
    };
  }, []);

  // الشكل المتوقع: من الشوارع المختارة (يدوي) أو من النقطة (تلقائي)
  const shape = useMemo(() => {
    if (!ready) return { ring: null, note: "" };
    if (mode === "auto") return { ring: auto?.ring || null, note: "" };
    if (mode === "draw") return { ring: drawn?.ring || null, note: drawn?.note || "" };
    if (!picks.length) return { ring: null, note: "" };
    const segs = [];
    for (const p of picks) for (const s of p.segs) segs.push(s);
    const res = corridorRing(segs, band, taken);
    if (res.ring) return { ring: res.ring, note: "" };
    return {
      ring: null,
      note: res.empty
        ? "الجزء اللي على الشارع ده داخل منطقة محفوظة بالفعل، فمفيش جزء جديد يتحدد."
        : "تعذر رسم نطاق الشارع ده. جرّب شارع تاني أو قلّل النطاق.",
    };
  }, [ready, mode, auto, drawn, picks, band, taken]);
  const preview = shape.ring;

  const insideZone = useMemo(() => {
    const pt = mode === "auto" ? auto?.tap : picks.length ? picks[picks.length - 1].tap : null;
    if (!pt) return null;
    for (const z of list) if (pointInRing(pt[0], pt[1], z.polygon)) return z.name;
    return null;
  }, [mode, auto, picks, list]);

  function tap(point) {
    setErr("");
    setHint("");
    if (mode === "auto") {
      const res = autoArea(point, taken);
      if (res.empty) return setHint("مفيش منطقة مبنية قريبة من النقطة دي.");
      if (res.failed) return setHint("تعذر تكوين المنطقة من النقطة دي. جرّب نقطة تانية.");
      setAuto({ ...res, tap: point });
      if (!name && res.label) setName(res.label);
      setFocus(point);
      return;
    }
    const pick = pickWholeStreet(point, 60);
    if (!pick) return setHint("مفيش شارع قريب من النقطة دي. قرّب الخريطة وحاول تاني.");
    setHistory((h) => [...h.slice(-19), picks]);
    setPicks((prev) => {
      if (prev.some((p) => p.name === pick.name && pick.name)) return prev;
      return [...prev, pick];
    });
    setFocus(point);
    setRedraw((n) => n + 1);
  }

  function stroke(pts) {
    setHint("");
    const ring = snapRingToStreets(pts, 20);
    if (!ring || ring.length < 3) return setHint("الرسم صغير قوي. ارسم حدود أوسع شوية.");
    if (ringSelfIntersects(ring)) return setHint("الخط بيتقاطع مع نفسه. ارسم حدود من غير ما الخط يعدّي على نفسه.");
    if (ringAreaM2(ring) < 8000) return setHint("المساحة دي صغيرة جداً للتوصيل. ارسم حدود أوسع.");
    const clash = list.find((z) => ringsOverlap(ring, z.polygon));
    setDrawn({ ring, clash: clash ? clash.name : "" });
  }

  function undo() {
    if (mode === "draw") return setDrawn(null);
    if (mode === "auto") return setAuto(null);
    if (!history.length) return;
    setPicks(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setRedraw((n) => n + 1);
  }

  const canSave = !!preview && !drawn?.clash && name.trim().length > 0 && price !== "" && !loading;

  function save(e) {
    e.preventDefault();
    setErr("");
    if (!preview) return setHint("حدد المنطقة الأول.");
    if (list.some((z) => z.name === name.trim())) return setErr("يوجد منطقة بنفس الاسم");
    const zone = {
      id: "z" + Date.now().toString(36),
      name: name.trim(),
      price: Math.max(0, Number(price) || 0),
      polygon: preview,
      color: zoneColors[list.length % zoneColors.length],
    };
    updateZones({ ...zones, zones: [...list, zone] });
    setSelected(zone.id);
    setPicks([]);
    setHistory([]);
    setAuto(null);
    setDrawn(null);
    setName("");
    setPrice("");
    setHint("");
    setFitKey((n) => n + 1);
  }

  function removeZone(z) {
    if (!confirm("حذف منطقة " + z.name + "؟")) return;
    updateZones({ ...zones, zones: list.filter((x) => x.id !== z.id) });
    setSelected("");
  }
  const saveZone = (z) => updateZones({ ...zones, zones: list.map((x) => (x.id === z.id ? z : x)) });

  const results = useMemo(() => (ready ? searchStreets(search, 6) : []), [ready, search]);

  const draw = useCallback(
    (ctx, api) => {
      if (!ready) return;
      const { px, zoom, bbox } = api;
      if (zoom >= 15) {
        const all = buildings(), pts = centroids();
        ctx.fillStyle = "#241811";
        ctx.strokeStyle = "#4a3728";
        ctx.lineWidth = 0.5;
        let n = 0;
        for (let i = 0; i < pts.length && n < 1400; i++) {
          const c = pts[i];
          if (c[0] < bbox.s || c[0] > bbox.n || c[1] < bbox.w || c[1] > bbox.e) continue;
          n++;
          const poly = all[i];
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
      if (mode === "street") {
        ctx.strokeStyle = "#e8b04a";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        for (const p of picks)
          for (const seg of p.segs) {
            ctx.beginPath();
            seg.forEach((q, i) => {
              const [x, y] = px(q[0], q[1]);
              i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            });
            ctx.stroke();
          }
      }
    },
    [ready, picks, mode]
  );

  const center = focus || zonesCenter(list, zones.shop);
  const polys = list.map((z, n) => ({ ...z, color: z.color || zoneColors[n % zoneColors.length], active: z.id === selected }));
  if (preview) polys.push({ id: "preview", polygon: preview, color: "#f6ead6", active: true });

  return (
    <div className="zones-layout">
      <div className="map-wrap">
        <div className="draw-bar">
          <div className="seg">
            <button className={mode === "auto" ? "on" : ""} onClick={() => { setMode("auto"); setPicks([]); setDrawn(null); setHint(""); setFocus(null); setViewKey((n) => n + 1); }}>
              تلقائي
            </button>
            <button className={mode === "street" ? "on" : ""} onClick={() => { setMode("street"); setAuto(null); setDrawn(null); setHint(""); setFocus(null); setViewKey((n) => n + 1); }}>
              يدوي بالشوارع
            </button>
            <button className={mode === "draw" ? "on" : ""} onClick={() => { setMode("draw"); setAuto(null); setPicks([]); setHint(""); setFocus(null); setViewKey((n) => n + 1); }}>
              رسم باليد
            </button>
          </div>
          {mode === "street" && (
            <>
              <div className="street-search">
                <input placeholder="ابحث عن شارع بالاسم" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="بحث عن شارع" />
                {results.length > 0 && (
                  <ul>
                    {results.map((r) => (
                      <li key={r.name}>
                        <button onClick={() => { setSearch(""); tap([r.lat, r.lng]); }}>{r.name}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="radius">
                <button className="ghost" onClick={() => setBand((b) => Math.max(20, b - 10))} aria-label="نطاق أضيق">−</button>
                <span dir="ltr">{toArabicDigits(band)} م</span>
                <button className="ghost" onClick={() => setBand((b) => Math.min(90, b + 10))} aria-label="نطاق أوسع">+</button>
              </div>
            </>
          )}
          <button className="ghost" onClick={undo} disabled={mode === "auto" ? !auto : mode === "draw" ? !drawn : !history.length}>تراجع</button>
          <button
            className="ghost"
            onClick={() => { setPicks([]); setHistory([]); setAuto(null); setDrawn(null); setHint(""); setRedraw((n) => n + 1); }}
            disabled={mode === "auto" ? !auto : mode === "draw" ? !drawn : !picks.length}
          >
            مسح التحديد
          </button>
        </div>

        <MapCanvas
          center={center}
          zoom={mode === "auto" ? 14 : 15}
          polygons={polys}
          markers={[{ lat: zones.shop.lat, lng: zones.shop.lng, kind: "shop", label: "الفرع" }]}
          onPick={tap}
          freehand={mode === "draw"}
          onStroke={stroke}
          draw={draw}
          drawKey={redraw}
          fitKey={fitKey}
          resetKey={viewKey}
          height={470}
          drawing
        />

        <div className="map-tools">
          <button className="ghost" onClick={() => setFitKey((n) => n + 1)}>عرض الكل</button>
          <span className="muted">موقع الفرع: <span dir="ltr">{zones.shop.lat.toFixed(4)}, {zones.shop.lng.toFixed(4)}</span></span>
        </div>
      </div>

      <aside className="zone-list">
        <form className="zone-form" onSubmit={save}>
          <b>منطقة جديدة</b>
          <p className="muted">
            {mode === "auto"
              ? "اضغط على أي مكان في الخريطة، والمنطقة بتتحدد تلقائياً مع الكتلة المبنية اللي حواليه."
              : mode === "draw"
                ? "ارسم الحدود بإيدك على الخريطة (بالماوس أو بالإصبع) وسيب لما تخلص، والشكل بيقفل لوحده. الخط بيتثبت على الشارع لما يعدّي جنبه."
                : "اضغط على الشارع، بيتحدد الشارع كله بالطول مع نطاق حواليه، والبيوت اللي جوه النطاق بس."}
          </p>
          <label className="field">
            اسم المنطقة
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: الديدامون" />
          </label>
          <label className="field">
            سعر التوصيل (ج.م)
            <MoneyInput value={price} onChange={setPrice} placeholder="١٥" />
          </label>
          {drawn?.clash && (
            <p className="warn">الحدود دي بتدخل على منطقة «{drawn.clash}». ما ينفعش منطقتين يتداخلوا، قرّب الحدود من برّه.</p>
          )}
          {insideZone && <p className="warn">النقطة المختارة داخل منطقة «{insideZone}» بالفعل، والجزء المتداخل سيُستبعد.</p>}
          {hint && <p className="warn">{hint}</p>}
          <div className="sheet-actions">
            <button className="primary small" disabled={!canSave}>حفظ المنطقة</button>
          </div>
        </form>

        {mode === "street" && picks.length > 0 && (
          <div className="picks">
            <b>الشوارع المختارة</b>
            {shape.note && <p className="warn">{shape.note}</p>}
            {picks.map((p, i) => (
              <div className="pick-row" key={i}>
                <span>{p.name || "شارع بدون اسم"}</span>
                <button className="ghost" aria-label="إزالة الشارع" onClick={() => { setHistory((h) => [...h, picks]); setPicks((prev) => prev.filter((_, n) => n !== i)); setRedraw((n) => n + 1); }}>✕</button>
              </div>
            ))}
          </div>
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
                <label className="field">
                  اسم المنطقة
                  <input defaultValue={z.name} onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (!v || v === z.name) return;
                    if (list.some((x) => x.id !== z.id && x.name === v)) { setErr("يوجد منطقة بنفس الاسم"); e.target.value = z.name; return; }
                    saveZone({ ...z, name: v });
                  }} />
                </label>
                <label className="field">
                  سعر التوصيل (ج.م)
                  <input type="text" inputMode="decimal" defaultValue={toArabicDigits(z.price)} onBlur={(e) => {
                    const v = Math.max(0, Number(toLatinDigits(e.target.value)) || 0);
                    if (v !== z.price) saveZone({ ...z, price: v });
                  }} />
                </label>
                <div className="sheet-actions">
                  <button className="danger" onClick={() => removeZone(z)}>حذف المنطقة</button>
                </div>
              </div>
            )}
          </div>
        ))}

        <p className="foot-note">
          المنطقة تُحفظ في <code>zones.json</code>. العميل يحدد موقعه في السلة فتظهر له رسوم منطقته وتُضاف إلى رسالة واتساب.
        </p>
      </aside>
    </div>
  );
}
