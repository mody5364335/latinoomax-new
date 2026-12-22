import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

// خريطة خفيفة من غير أي مكتبة خارجية: صور مربعات OpenStreetMap بتتحرك بالسحب
// وبتتكبر بالزرار أو بالعجلة أو بإصبعين، وفوقها SVG بيرسم المناطق والنقاط.
const TILE = 256;
export const MAX_Z = 19;

export function project(lat, lng, z) {
  const scale = TILE * Math.pow(2, z);
  const x = ((lng + 180) / 360) * scale;
  const s = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale;
  return [x, y];
}

export function unproject(x, y, z) {
  const scale = TILE * Math.pow(2, z);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - 2 * Math.PI * (y / scale);
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [lat, lng];
}

// أعلى تكبير يخلي كل النقط داخل الإطار.
export function fitZoom(points, w, h, pad = 40) {
  if (!points.length) return 14;
  let n = -90, s = 90, e = -180, ww = 180;
  for (const [lat, lng] of points) {
    n = Math.max(n, lat);
    s = Math.min(s, lat);
    e = Math.max(e, lng);
    ww = Math.min(ww, lng);
  }
  for (let z = MAX_Z; z >= 3; z--) {
    const [x1, y1] = project(n, ww, z), [x2, y2] = project(s, e, z);
    if (Math.abs(x2 - x1) <= w - pad * 2 && Math.abs(y2 - y1) <= h - pad * 2) return z;
  }
  return 3;
}

export function MapCanvas({
  center,
  zoom = 14,
  polygons = [],
  markers = [],
  draft = [],
  drawing = false,
  onPick,
  height = 420,
  className = "",
  fitKey,
  draw,
  drawKey,
  resetKey = 0,
  freehand = false,
  onStroke,
  paint = false,
  onPaint,
}) {
  const box = useRef(null);
  const canvas = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ lat: center[0], lng: center[1], z: zoom });
  const [stroke, setStroke] = useState([]);
  const strokeRef = useRef(null);
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const frame = useRef(0);
  const pinch = useRef(1);

  useLayoutEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(() => {
      const r = box.current.getBoundingClientRect();
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // لما الصفحة تفتح على منطقة معينة (أو المستخدم يضغط "عرض الكل") بنظبط التكبير على المقاس.
  useEffect(() => {
    if (!size.w || !size.h) return;
    const pts = polygons.flatMap((p) => p.polygon || []);
    if (!pts.length) return;
    const z = fitZoom(pts, size.w, size.h);
    setView((v) => ({ ...v, z: Math.min(z, 16) }));
  }, [fitKey, size.w, size.h]);

  useEffect(() => {
    setView((v) => (v.lat === center[0] && v.lng === center[1] ? v : { ...v, lat: center[0], lng: center[1] }));
  }, [center[0], center[1]]);

  // رجوع لزوم البداية (بيستخدم عند تبديل وضع التحديد)
  useEffect(() => {
    if (!resetKey) return;
    setView({ lat: center[0], lng: center[1], z: zoom });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const clampZ = (z) => Math.min(MAX_Z, Math.max(3, z));

  const onWheel = useCallback(
    (e) => {
      e.preventDefault();
      const r = box.current.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      setView((v) => {
        const z2 = clampZ(v.z + (e.deltaY < 0 ? 1 : -1));
        if (z2 === v.z) return v;
        const [cx, cy] = project(v.lat, v.lng, v.z);
        const [lat, lng] = unproject(cx + mx - size.w / 2, cy + my - size.h / 2, v.z);
        const [cx2, cy2] = project(lat, lng, z2);
        const [lat2, lng2] = unproject(cx2 - mx + size.w / 2, cy2 - my + size.h / 2, z2);
        return { lat: lat2, lng: lng2, z: z2 };
      });
    },
    [size.w, size.h]
  );

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  function toLatLng(e) {
    const r = box.current.getBoundingClientRect();
    const [cx, cy] = project(view.lat, view.lng, view.z);
    return unproject(cx + (e.clientX - r.left) - size.w / 2, cy + (e.clientY - r.top) - size.h / 2, view.z);
  }

  function pointerDown(e) {
    if (e.button && e.button !== 0) return;
    if (freehand || paint) {
      const p = toLatLng(e);
      strokeRef.current = [p];
      if (paint) {
        if (onPaint) onPaint(p);
        return;
      }
      setStroke([p]);
      return;
    }
    box.current?.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, moved: 0 };
    if (pointers.current.size === 2) {
      drag.current = null;
      pinch.current = pinchDistance();
    }
  }

  function pinchDistance() {
    const p = [...pointers.current.values()];
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
  }

  function pointerMove(e) {
    if (freehand || paint) {
      if (!strokeRef.current) return;
      const p = toLatLng(e);
      const last = strokeRef.current[strokeRef.current.length - 1];
      if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 0.00004) return;
      strokeRef.current.push(p);
      if (paint) {
        if (onPaint) onPaint(p);
        return;
      }
      setStroke(strokeRef.current.slice());
      return;
    }
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) {
      // إصبعين: كل ما المسافة بينهم تزيد/تقل بشكل واضح بنكبر/بنصغر خطوة
      const d = pinchDistance();
      const step = d > pinch.current * 1.3 ? 1 : d < pinch.current * 0.75 ? -1 : 0;
      if (step) {
        pinch.current = d;
        setView((v) => ({ ...v, z: clampZ(v.z + step) }));
      }
      return;
    }
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x,
      dy = e.clientY - drag.current.y;
    drag.current.moved += Math.abs(dx) + Math.abs(dy);
    drag.current.x = e.clientX;
    drag.current.y = e.clientY;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      setView((v) => {
        const [cx, cy] = project(v.lat, v.lng, v.z);
        const [lat, lng] = unproject(cx - dx, cy - dy, v.z);
        return { ...v, lat, lng };
      });
    });
  }

  function pointerUp(e) {
    if (freehand || paint) {
      const pts = strokeRef.current;
      strokeRef.current = null;
      setStroke([]);
      if (paint) {
        // دوسة من غير سحب = اختيار عادي
        if (pts && pts.length <= 1 && onPick) onPick(pts[0]);
        return;
      }
      if (pts && pts.length > 4 && onStroke) onStroke(pts);
      return;
    }
    const wasDrag = drag.current;
    pointers.current.delete(e.pointerId);
    drag.current = null;
    pinch.current = 1;
    if (!wasDrag || wasDrag.moved > 8) return;
    if (!onPick || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const [cx, cy] = project(view.lat, view.lng, view.z);
    const [lat, lng] = unproject(cx + (e.clientX - r.left) - size.w / 2, cy + (e.clientY - r.top) - size.h / 2, view.z);
    onPick([lat, lng]);
  }

  const [cx, cy] = project(view.lat, view.lng, view.z);
  const ox = cx - size.w / 2,
    oy = cy - size.h / 2;
  const tiles = [];
  if (size.w) {
    const x0 = Math.floor(ox / TILE), x1 = Math.floor((ox + size.w) / TILE);
    const y0 = Math.floor(oy / TILE), y1 = Math.floor((oy + size.h) / TILE);
    const max = Math.pow(2, view.z);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (y < 0 || y >= max) continue;
        const wx = ((x % max) + max) % max;
        tiles.push(
          <img
            key={view.z + "/" + x + "/" + y}
            src={"https://tile.openstreetmap.org/" + view.z + "/" + wx + "/" + y + ".png"}
            alt=""
            draggable={false}
            style={{ left: x * TILE - ox, top: y * TILE - oy, width: TILE, height: TILE }}
          />
        );
      }
    }
  }

  const px = (lat, lng) => {
    const [x, y] = project(lat, lng, view.z);
    return [x - ox, y - oy];
  };

  // طبقة كانفس للبيوت والشوارع: بترسم مع كل حركة أو تكبير.
  useEffect(() => {
    if (!draw || !canvas.current || !size.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = canvas.current;
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    const nw = unproject(ox, oy, view.z), se = unproject(ox + size.w, oy + size.h, view.z);
    draw(ctx, {
      px,
      zoom: view.z,
      size: { w: size.w, h: size.h },
      bbox: { n: nw[0], w: nw[1], s: se[0], e: se[1] },
    });
  }, [draw, drawKey, view.lat, view.lng, view.z, size.w, size.h, ox, oy]);

  return (
    <div
      ref={box}
      className={"map" + (drawing || freehand || paint ? " drawing" : "") + (className ? " " + className : "")}
      style={{ height }}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={pointerUp}
    >
      <div className="map-tiles">{tiles}</div>
      {draw && <canvas ref={canvas} className="map-canvas" style={{ width: size.w, height: size.h }} />}
      <svg className="map-overlay" width={size.w} height={size.h} aria-hidden="true">
        {polygons.map((poly, n) => (
          <polygon
            key={poly.id || n}
            points={poly.polygon.map((p) => px(p[0], p[1]).join(",")).join(" ")}
            fill={poly.color || "#e8b04a"}
            fillOpacity={poly.active ? 0.28 : 0.14}
            stroke={poly.color || "#e8b04a"}
            strokeWidth={poly.active ? 3 : 2}
          />
        ))}
        {stroke.length > 1 && (
          <>
            <polyline
              points={stroke.map((p) => px(p[0], p[1]).join(",")).join(" ")}
              fill="rgba(246,234,214,0.18)"
              stroke="#f6ead6"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <line
              x1={px(stroke[stroke.length - 1][0], stroke[stroke.length - 1][1])[0]}
              y1={px(stroke[stroke.length - 1][0], stroke[stroke.length - 1][1])[1]}
              x2={px(stroke[0][0], stroke[0][1])[0]}
              y2={px(stroke[0][0], stroke[0][1])[1]}
              stroke="#f6ead6"
              strokeWidth="1.5"
              strokeDasharray="6 6"
              opacity="0.7"
            />
          </>
        )}
        {draft.length > 1 && (
          <polyline
            points={draft.map((p) => px(p[0], p[1]).join(",")).join(" ")}
            fill="none"
            stroke="#f6ead6"
            strokeWidth="2"
            strokeDasharray="6 5"
          />
        )}
        {draft.map((p, n) => {
          const [x, y] = px(p[0], p[1]);
          return <circle key={n} cx={x} cy={y} r="4.5" fill="#f6ead6" stroke="#170f0a" strokeWidth="1.5" />;
        })}
      </svg>
      {markers.map((m, n) => {
        const [x, y] = px(m.lat, m.lng);
        return (
          <div key={n} className={"map-pin" + (m.kind ? " " + m.kind : "")} style={{ left: x, top: y }}>
            {m.label && <span>{m.label}</span>}
          </div>
        );
      })}
      <div className="map-zoom">
        <button type="button" aria-label="تكبير" onClick={() => setView((v) => ({ ...v, z: clampZ(v.z + 1) }))}>
          +
        </button>
        <button type="button" aria-label="تصغير" onClick={() => setView((v) => ({ ...v, z: clampZ(v.z - 1) }))}>
          −
        </button>
      </div>
      <span className="map-credit">© OpenStreetMap</span>
    </div>
  );
}
