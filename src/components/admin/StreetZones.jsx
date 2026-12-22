import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { arNum, money } from "../../lib/format.js";
import { siteBase } from "../../lib/load.js";
import { MapCanvas } from "./MapCanvas.jsx";
import { MoneyInput, toArabicDigits, toLatinDigits } from "./MoneyInput.jsx";
import { zoneColors, zonesCenter } from "../../lib/zones.js";
import {
  buildings,
  buildingsForPicks,
  centroids,
  loadStreetData,
  pickStreet,
  pointInRing,
  ringFromPicks,
  searchStreets,
} from "../../lib/streetZones.js";

// محرر مناطق التوصيل بالشوارع: تدوس على الشارع، بياخد الشارع وبيوته، وتقدر توسّع أو تصغّر،
// تضيف شوارع تانية، والاسم والسعر في اللوحة الجانبية من الأول، والحفظ بيبني الشكل النهائي.
export function StreetZones({ zones, updateZones, setErr }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("street");
  const [picks, setPicks] = useState([]);
  const [history, setHistory] = useState([]);
  const [radius, setRadius] = useState(220);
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

  const picked = useMemo(() => (ready && picks.length ? buildingsForPicks(picks, taken) : []), [ready, picks, taken]);

  // الشكل المتوقع للمنطقة، بيتحدث مع كل تعديل عشان يشوفه قبل ما يحفظ
  const preview = useMemo(() => {
    if (!ready || !picks.length) return null;
    const res = ringFromPicks(picks, taken);
    return res.ring || null;
  }, [ready, picks, taken]);

  const insideZone = useMemo(() => {
    if (!picks.length) return null;
    for (const p of picks) {
      for (const z of list) {
        if (pointInRing(p.tap[0], p.tap[1], z.polygon)) return z.name;
      }
    }
    return null;
  }, [picks, list]);

  const pushHistory = () => setHistory((h) => [...h.slice(-19), picks]);

  const addPick = useCallback(
    (point) => {
      setErr("");
      setHint("");
      const pick = pickStreet(point, radius);
      if (!pick) {
        setHint("لا يوجد شارع قريب من هذه النقطة. قرّب الخريطة وحاول مرة أخرى.");
        return;
      }
      pushHistory();
      setPicks((prev) => {
        const same = prev.findIndex((p) => p.name && p.name === pick.name);
        if (same >= 0) {
          const next = prev.slice();
          next[same] = { ...next[same], segs: mergeSegs(next[same].segs, pick.segs), ways: unionWays(next[same].ways, pick.ways) };
          return next;
        }
        return [...prev, pick];
      });
      setRedraw((n) => n + 1);
    },
    [radius, setErr, picks]
  );

  function mergeSegs(a, b) {
    const key = (s) => s.map((p) => p[0].toFixed(6) + "," + p[1].toFixed(6)).join("|");
    const seen = new Set(a.map(key));
    return a.concat(b.filter((s) => !seen.has(key(s))));
  }
  function unionWays(a, b) {
    const out = new Set(a);
    for (const w of b) out.add(w);
    return out;
  }

  function undo() {
    if (!history.length) return;
    setPicks(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setRedraw((n) => n + 1);
  }

  function adjust(delta) {
    const next = Math.min(900, Math.max(75, radius + delta));
    if (next === radius) return;
    setRadius(next);
    setPicks((prev) => {
      if (!prev.length) return prev;
      const last = prev[prev.length - 1];
      const again = pickStreet(last.tap, next);
      if (!again) return prev;
      const copy = prev.slice();
      copy[copy.length - 1] = { ...again, name: last.name || again.name };
      return copy;
    });
  }

  const canSave = picks.length > 0 && name.trim().length > 0 && price !== "" && !loading;

  function save(e) {
    e.preventDefault();
    setErr("");
    setHint("");
    if (!picks.length) return setHint("اختر شارعاً أولاً.");
    const res = ringFromPicks(picks, taken);
    if (res.empty) return setHint("الشوارع المختارة لا تضيف بيوتاً جديدة (قد تكون داخل منطقة محفوظة).");
    if (res.failed) return setHint("تعذر تكوين شكل المنطقة. وسّع الشارع قليلاً ثم حاول.");
    if (res.hole) return setHint("التحديد يلتف حول منطقة محفوظة. افصله عنها.");
    if (list.some((z) => z.name === name.trim())) return setErr("يوجد منطقة بنفس الاسم");
    const zone = {
      id: "z" + Date.now().toString(36),
      name: name.trim(),
      price: Math.max(0, Number(price) || 0),
      polygon: res.ring,
      color: zoneColors[list.length % zoneColors.length],
    };
    updateZones({ ...zones, zones: [...list, zone] });
    setSelected(zone.id);
    setPicks([]);
    setHistory([]);
    setName("");
    setPrice("");
    setFitKey((n) => n + 1);
  }

  function removeZone(z) {
    if (!confirm("حذف منطقة " + z.name + "؟")) return;
    updateZones({ ...zones, zones: list.filter((x) => x.id !== z.id) });
    setSelected("");
  }
  function saveZone(z) {
    updateZones({ ...zones, zones: list.map((x) => (x.id === z.id ? z : x)) });
  }

  const results = useMemo(() => (ready ? searchStreets(search, 6) : []), [ready, search]);

  const draw = useCallback(
    (ctx, api) => {
      if (!ready) return;
      const { px, zoom, bbox } = api;
      const pts = centroids();
      if (zoom >= 15) {
        const all = buildings();
        ctx.fillStyle = "#241811";
        ctx.strokeStyle = "#4a3728";
        ctx.lineWidth = 0.5;
        let drawn = 0;
        for (let i = 0; i < pts.length && drawn < 1400; i++) {
          const c = pts[i];
          if (c[0] < bbox.s || c[0] > bbox.n || c[1] < bbox.w || c[1] > bbox.e) continue;
          drawn++;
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
      ctx.fillStyle = "#c2410c";
      ctx.strokeStyle = "#f3cf7a";
      ctx.lineWidth = 0.8;
      for (const poly of picked) {
        ctx.beginPath();
        for (let i = 0; i < poly.length; i++) {
          const [x, y] = px(poly[i][0], poly[i][1]);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = "#e8b04a";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      for (const p of picks) {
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
    [ready, picked, picks]
  );

  const center = focus || zonesCenter(list, zones.shop);
  const polys = list.map((z, n) => ({ ...z, color: z.color || zoneColors[n % zoneColors.length], active: z.id === selected }));
  if (preview) polys.push({ id: "preview", polygon: preview, color: "#f6ead6", active: true });

  return (
    <div className="zones-layout">
      <div className="map-wrap">
        <div className="draw-bar">
          {loading ? (
            <span>جارٍ تحميل بيانات الشوارع والبيوت…</span>
          ) : mode === "shop" ? (
            <>
              <b>حدد موقع الفرع</b>
              <span>اضغط على مكان المطعم بدقة</span>
              <button className="ghost" onClick={() => setMode("street")}>إلغاء</button>
            </>
          ) : (
            <>
              <div className="street-search">
                <input
                  placeholder="ابحث عن شارع بالاسم"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="بحث عن شارع"
                />
                {results.length > 0 && (
                  <ul>
                    {results.map((r) => (
                      <li key={r.name}>
                        <button
                          onClick={() => {
                            setFocus([r.lat, r.lng]);
                            setSearch("");
                            addPick([r.lat, r.lng]);
                          }}
                        >
                          {r.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="radius">
                <button className="ghost" onClick={() => adjust(-60)} aria-label="تصغير">−</button>
                <span dir="ltr">{radius} م</span>
                <button className="ghost" onClick={() => adjust(60)} aria-label="توسيع">+</button>
              </div>
              <button className="ghost" onClick={undo} disabled={!history.length}>تراجع</button>
              <button className="ghost" onClick={() => { setPicks([]); setHistory([]); setHint(""); setRedraw((n) => n + 1); }} disabled={!picks.length}>
                مسح التحديد
              </button>
            </>
          )}
        </div>

        <MapCanvas
          center={center}
          zoom={15}
          polygons={polys}
          markers={[{ lat: zones.shop.lat, lng: zones.shop.lng, kind: "shop", label: "الفرع" }]}
          onPick={(p) => {
            if (mode === "shop") {
              updateZones({ ...zones, shop: { ...zones.shop, lat: p[0], lng: p[1] } });
              setMode("street");
              return;
            }
            addPick(p);
          }}
          draw={draw}
          drawKey={redraw}
          fitKey={fitKey}
          height={470}
        />

        <div className="map-tools">
          <button className="ghost" onClick={() => setFitKey((n) => n + 1)}>عرض الكل</button>
          <button className={"ghost" + (mode === "shop" ? " active" : "")} onClick={() => setMode(mode === "shop" ? "street" : "shop")}>
            تحديد موقع الفرع
          </button>
          <span className="muted">موقع الفرع: <span dir="ltr">{zones.shop.lat.toFixed(4)}, {zones.shop.lng.toFixed(4)}</span></span>
        </div>
      </div>

      <aside className="zone-list">
        <form className="zone-form" onSubmit={save}>
          <b>منطقة جديدة</b>
          <label className="field">
            اسم المنطقة
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: الديدامون" />
          </label>
          <label className="field">
            سعر التوصيل (ج.م)
            <MoneyInput value={price} onChange={setPrice} placeholder="١٥" />
          </label>
          <p className="muted">
            {picks.length
              ? `${arNum(picked.length)} بيت داخل التحديد · ${arNum(picks.length)} شارع`
              : "اضغط على شارع في الخريطة للبدء"}
          </p>
          {insideZone && (
            <p className="warn">الشارع المختار داخل منطقة «{insideZone}» بالفعل. الجزء المتداخل سيُستبعد من المنطقة الجديدة.</p>
          )}
          {hint && <p className="warn">{hint}</p>}
          <div className="sheet-actions">
            <button className="primary small" disabled={!canSave}>حفظ المنطقة</button>
            {picks.length > 0 && (
              <button type="button" className="ghost" onClick={() => { setPicks([]); setHistory([]); }}>
                إلغاء التحديد
              </button>
            )}
          </div>
        </form>

        {picks.length > 0 && (
          <div className="picks">
            <b>الشوارع المختارة</b>
            {picks.map((p, i) => (
              <div className="pick-row" key={i}>
                <span>{p.name || "شارع بدون اسم"}</span>
                <button
                  className="ghost"
                  aria-label="إزالة الشارع"
                  onClick={() => { pushHistory(); setPicks((prev) => prev.filter((_, n) => n !== i)); setRedraw((n) => n + 1); }}
                >
                  ✕
                </button>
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
                  <input
                    type="text"
                    inputMode="decimal"
                    defaultValue={toArabicDigits(z.price)}
                    onBlur={(e) => {
                      const v = Math.max(0, Number(toLatinDigits(e.target.value)) || 0);
                      if (v !== z.price) saveZone({ ...z, price: v });
                    }}
                  />
                </label>
                <div className="sheet-actions">
                  <button className="danger" onClick={() => removeZone(z)}>حذف المنطقة</button>
                </div>
              </div>
            )}
          </div>
        ))}

        <p className="foot-note">
          المنطقة تُحفظ في <code>zones.json</code>. العميل يحدد موقعه في السلة، فتظهر له رسوم منطقته وتُضاف إلى رسالة
          واتساب.
        </p>
      </aside>
    </div>
  );
}
