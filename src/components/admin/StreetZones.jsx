import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { money } from "../../lib/format.js";
import { siteBase } from "../../lib/load.js";
import { MapCanvas } from "./MapCanvas.jsx";
import { zoneColors, zonesCenter, centroid } from "../../lib/zones.js";
import { buildings, buildingsForPicks, centroids, loadStreetData, pickStreet, ringFromPicks } from "../../lib/streetZones.js";

// محرر مناطق التوصيل بالشوارع: تدوس على الشارع، بياخد الشارع وبيوته،
// وتقدر توسّع أو تصغّر، تضيف شوارع تانية، وبعدين تسمي المنطقة وتحط سعرها.
export function StreetZones({ zones, updateZones, setErr }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("street"); // street | shop
  const [picks, setPicks] = useState([]);
  const [radius, setRadius] = useState(220);
  const [pending, setPending] = useState(null);
  const [selected, setSelected] = useState("");
  const [hint, setHint] = useState("");
  const [fitKey, setFitKey] = useState(0);
  const [redraw, setRedraw] = useState(0);

  const list = zones.zones;
  const taken = useMemo(() => list.map((z) => z.polygon), [list]);
  const current = list.find((z) => z.id === selected) || null;

  useEffect(() => {
    let alive = true;
    loadStreetData(siteBase())
      .then(() => alive && (setReady(true), setLoading(false)))
      .catch(() => alive && (setLoading(false), setHint("تعذر تحميل بيانات الشوارع والبيوت. اتأكد من الاتصال وحاول تاني.")));
    return () => {
      alive = false;
    };
  }, []);

  // البيوت المختارة للعرض، والحدود المتوقعة للمنطقة
  const picked = useMemo(() => (ready && picks.length ? buildingsForPicks(picks, taken) : []), [ready, picks, taken]);

  const addPick = useCallback(
    (point) => {
      setErr("");
      setHint("");
      const pick = pickStreet(point, radius);
      if (!pick) {
        setHint("مفيش شارع قريب من النقطة دي. كبّر الخريطة وجرب تاني.");
        return;
      }
      setPicks((prev) => {
        const same = prev.findIndex((p) => p.name && p.name === pick.name);
        if (same >= 0) {
          const next = prev.slice();
          next[same] = { ...next[same], segs: mergeSegs(next[same].segs, pick.segs), ways: unionWays(next[same].ways, pick.ways) };
          return next;
        }
        return [...prev, pick];
      });
      setPending(null);
      setRedraw((n) => n + 1);
    },
    [radius, setErr]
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

  function adjust(delta) {
    const next = Math.min(900, Math.max(75, radius + delta));
    if (next === radius) return;
    setRadius(next);
    // نعيد حساب آخر شارع مختار بالنصف قطر الجديد
    setPicks((prev) => {
      if (!prev.length) return prev;
      const last = prev[prev.length - 1];
      const again = pickStreet(last.tap, next);
      if (!again) return prev;
      const copy = prev.slice();
      copy[copy.length - 1] = { ...again, name: last.name || again.name };
      return copy;
    });
    setPending(null);
  }

  function buildZone() {
    setErr("");
    if (!picks.length) return setHint("اختار شارع الأول.");
    const res = ringFromPicks(picks, taken);
    if (res.empty) return setHint("الشوارع دي ملهاش بيوت جديدة (ممكن تكون جوه مناطق محفوظة).");
    if (res.failed) return setHint("مش قادر أكوّن شكل المنطقة من التحديد ده. جرب توسّع الشارع شوية.");
    if (res.hole) return setHint("التحديد بيلف حوالين منطقة محفوظة. افصلهم عن بعض.");
    setPending({ ring: res.ring, name: "", price: "", buildings: res.buildings.length });
    setHint("");
  }

  function savePending(e) {
    e.preventDefault();
    const name = pending.name.trim();
    if (!name) return setErr("اكتب اسم المنطقة");
    if (list.some((z) => z.name === name)) return setErr("فيه منطقة بنفس الاسم");
    const zone = {
      id: "z" + Date.now().toString(36),
      name,
      price: Math.max(0, Number(pending.price) || 0),
      polygon: pending.ring,
      color: zoneColors[list.length % zoneColors.length],
    };
    updateZones({ ...zones, zones: [...list, zone] });
    setSelected(zone.id);
    setPending(null);
    setPicks([]);
    setFitKey((n) => n + 1);
  }

  function removeZone(z) {
    if (!confirm("تحذف منطقة " + z.name + "؟")) return;
    updateZones({ ...zones, zones: list.filter((x) => x.id !== z.id) });
    setSelected("");
  }

  function saveZone(z) {
    updateZones({ ...zones, zones: list.map((x) => (x.id === z.id ? z : x)) });
  }

  // رسم البيوت والشوارع المختارة على الكانفس
  const draw = useCallback(
    (ctx, api) => {
      if (!ready) return;
      const { px, zoom, bbox } = api;
      const pts = centroids();
      // البيوت: بتبان لما نقرّب، بلون هادي، عشان يبان الشارع وبيوته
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
      // البيوت المختارة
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
      // الشوارع المختارة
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

  const center = zonesCenter(list, zones.shop);
  const polys = list.map((z, n) => ({ ...z, color: z.color || zoneColors[n % zoneColors.length], active: z.id === selected }));
  const preview = pending ? [{ id: "preview", polygon: pending.ring, color: "#f6ead6", active: true }] : [];

  return (
    <div className="zones-layout">
      <div className="map-wrap">
        <div className="draw-bar">
          {loading ? (
            <span>بنجهز بيانات الشوارع والبيوت…</span>
          ) : mode === "shop" ? (
            <>
              <b>حدد مكان الفرع</b>
              <span>دوس على مكان المطعم بالظبط</span>
              <button className="ghost" onClick={() => setMode("street")}>إلغاء</button>
            </>
          ) : (
            <>
              <b>{picks.length ? "ضيف شارع تاني" : "دوس على الشارع"}</b>
              <span>الشارع بياخد معاه البيوت اللي عليه، وتقدر توسّع أو تصغّر</span>
              <div className="radius">
                <button className="ghost" onClick={() => adjust(-60)} aria-label="تصغير">−</button>
                <span dir="ltr">{radius} م</span>
                <button className="ghost" onClick={() => adjust(60)} aria-label="توسيع">+</button>
              </div>
              <button className="ghost" onClick={() => { setPicks([]); setPending(null); setHint(""); }} disabled={!picks.length}>
                مسح التحديد
              </button>
              <button className="primary small" onClick={buildZone} disabled={!picks.length}>
                اعمل المنطقة
              </button>
            </>
          )}
        </div>

        <MapCanvas
          center={center}
          zoom={15}
          polygons={[...polys, ...preview]}
          markers={[{ lat: zones.shop.lat, lng: zones.shop.lng, kind: "shop", label: "الفرع" }]}
          onPick={(p) => {
            if (mode === "shop") {
              updateZones({ ...zones, shop: { ...zones.shop, lat: p[0], lng: p[1] } });
              setMode("street");
              return;
            }
            if (pending) return;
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
        {hint && <p className="warn">{hint}</p>}

        {pending && (
          <form className="zone-form" onSubmit={savePending}>
            <b>منطقة جديدة · {pending.buildings} بيت</b>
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
              <button type="button" className="ghost" onClick={() => setPending(null)}>رجوع للتحديد</button>
            </div>
          </form>
        )}

        {picks.length > 0 && !pending && (
          <div className="picks">
            <b>الشوارع المختارة</b>
            {picks.map((p, i) => (
              <div className="pick-row" key={i}>
                <span>{p.name || "شارع بدون اسم"}</span>
                <button
                  className="ghost"
                  aria-label="شيل الشارع"
                  onClick={() => { setPicks((prev) => prev.filter((_, n) => n !== i)); setRedraw((n) => n + 1); }}
                >
                  ✕
                </button>
              </div>
            ))}
            <p className="muted">{picked.length} بيت داخل التحديد</p>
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
                    const name = e.target.value.trim();
                    if (!name || name === z.name) return;
                    if (list.some((x) => x.id !== z.id && x.name === name)) { setErr("فيه منطقة بنفس الاسم"); e.target.value = z.name; return; }
                    saveZone({ ...z, name });
                  }} />
                </label>
                <label className="field">
                  سعر التوصيل (ج.م)
                  <input type="number" min="0" defaultValue={z.price} onBlur={(e) => {
                    const price = Math.max(0, Number(e.target.value) || 0);
                    if (price !== z.price) saveZone({ ...z, price });
                  }} />
                </label>
                <div className="sheet-actions">
                  <button className="danger" onClick={() => removeZone(z)}>حذف المنطقة</button>
                </div>
              </div>
            )}
          </div>
        ))}

        {!list.length && !pending && !picks.length && (
          <p className="empty-row">
            دوس على الشارع في الخريطة. الشارع هيتحدد مع البيوت اللي عليه، وتقدر توسّع أو تصغّر، وتضيف شوارع تانية
            لنفس المنطقة، وبعدين تسميها وتحط سعرها.
          </p>
        )}

        <p className="foot-note">
          المنطقة بتتحول لشكل بيتحفظ في <code>zones.json</code>. العميل بيدوس على الخريطة في السلة، ورسوم منطقته
          بتظهرله وبتدخل في رسالة واتساب.
        </p>
      </aside>
    </div>
  );
}
