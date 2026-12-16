import React, { useEffect, useMemo, useRef, useState } from "react";
import { bullMark } from "../assets/bullMark.js";
import { qodraLockup } from "../assets/qodraLockup.js";
import { galleryPhotos } from "../lib/galleryPhotos.js";
import { MusicPlayer } from "./MusicPlayer.jsx";

// نصوص زر الموسيقى، نفس اللي في المنيو.
const T = { musicPlay: "تشغيل الموسيقى", musicPause: "إيقاف الموسيقى" };
const t = (k) => T[k] || k;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const overlaps = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// الصور عايمة في الظلمة، كل واحدة على بعد مختلف: القريبة أكبر وأوضح وبتتحرك أكتر،
// والبعيدة أصغر وأهدى. مفيش إطار ولا حدود ولا شبكة، الظل بس هو اللي بيقعدها في المكان.
function buildField(photos, width) {
  const rnd = seeded(20261216);
  const phone = width < 520;
  const items = photos.map((p, pi) => {
    const depth = rnd();
    const w = (phone ? 104 + depth * 150 : 150 + depth * 190) * (0.95 + rnd() * 0.1);
    return {
      ...p,
      index: pi,
      depth,
      w,
      h: w * (p.h / p.w),
      amp: 5 + depth * 21,
      dur: 34 + rnd() * 34,
      delay: -rnd() * 60,
      op: 0.78 + depth * 0.22,
      z: 5 + Math.round(depth * 90),
      pk: (depth - 0.45) * 0.03,
      shadow: depth,
    };
  });
  // الارتفاع بيتحدد قبل التوزيع، ولو مفيش مكان فاضي بيقعد في أقل مكان متراكب
  const height = phone ? 4000 : 2000;
  const placed = [];
  for (const it of items) {
    let best = null;
    let bestCost = Infinity;
    for (let tries = 0; tries < 500; tries++) {
      const x = 4 + rnd() * Math.max(1, width - it.w - 8);
      const y = rnd() * Math.max(1, height - it.h);
      const r = { x, y, w: it.w, h: it.h };
      let cost = 0;
      for (const o of placed) cost += overlaps(r, o) / Math.min(r.w * r.h, o.w * o.h);
      if (cost < bestCost) {
        bestCost = cost;
        best = r;
      }
      if (cost < 0.09) break;
    }
    placed.push({ ...it, ...best });
  }
  placed.sort((a, b) => a.depth - b.depth);
  const bottom = Math.max(...placed.map((p) => p.y + p.h));
  return { tiles: placed, height: Math.min(height, bottom + 120) };
}

// مسار مقفول لكل صورة، بطيء وهادي وبيرجع لنفس النقطة.
function driftCss(tiles) {
  return tiles
    .map((t, i) => {
      const a = t.amp;
      const d = (v) => v.toFixed(1);
      return `@keyframes gvD${i}{0%{transform:translate3d(0,0,0)}25%{transform:translate3d(${d(a * 0.6)}px,${d(-a * 0.85)}px,0)}50%{transform:translate3d(${d(-a * 0.75)}px,${d(a * 0.35)}px,0)}75%{transform:translate3d(${d(a * 0.3)}px,${d(a * 0.8)}px,0)}100%{transform:translate3d(0,0,0)}}`;
    })
    .join("\n");
}

function PhotoView({ photos, index, from, onClose, onStep }) {
  const photo = photos[index];
  const [phase, setPhase] = useState("enter");
  const [target, setTarget] = useState(null);
  const info = useRef(null);
  const [infoTop, setInfoTop] = useState(null);
  const [stepTop, setStepTop] = useState(null);

  // الصورة بعرض الشاشة، والكلام تحتها على الظلمة، وبينهم خط ذهبي رفيع ومساحة فاضية.
  useEffect(() => {
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const infoH = info.current ? info.current.offsetHeight : 300;
      const ar = photo.w / photo.h;
      // الصورة بعرض الشاشة بالكامل زي مشهد سينما، والكلام تحتها على الظلمة
      const maxH = Math.min(vh * 0.62, vh - infoH - 40);
      const w = vw;
      let h = w / ar;
      if (h > maxH) h = maxH;
      const totalH = h + 26 + infoH;
      const top = Math.max(0, Math.round((vh - totalH) / 2));
      setTarget({ left: 0, top, width: Math.round(w), height: Math.round(h) });
      setStepTop(Math.round(top + h / 2 - 22));
      setInfoTop(top + Math.round(h) + 26);
    };
    measure();
    const id = requestAnimationFrame(() => setPhase("idle"));
    const ro = info.current ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(info.current);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(id);
      if (ro) ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [index, photo]);

  const close = () => {
    setPhase("leave");
    setTimeout(onClose, 320);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") onStep(1);
      if (e.key === "ArrowRight") onStep(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const box = phase === "idle" && target ? target : from;
  return (
    <div className="gv" role="dialog" aria-modal="true" aria-label={photo.name}>
      <div className={"gv-backdrop" + (phase === "idle" ? " in" : "")} onClick={close} />
      <div className="gv-shot" style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
        <img key={index} src={photo.src} alt={photo.name} />
      </div>
      <button className="gv-close" type="button" onClick={close} aria-label="اقفل">
        <span aria-hidden="true">×</span>
      </button>
      <button
        className="gv-step prev"
        type="button"
        onClick={() => onStep(-1)}
        aria-label="الصورة اللي قبلها"
        style={{ top: stepTop == null ? undefined : stepTop }}
      >
        <span aria-hidden="true">‹</span>
      </button>
      <button
        className="gv-step next"
        type="button"
        onClick={() => onStep(1)}
        aria-label="الصورة اللي بعدها"
        style={{ top: stepTop == null ? undefined : stepTop }}
      >
        <span aria-hidden="true">›</span>
      </button>
      <div
        className={"gv-info" + (phase === "idle" ? " in" : "")}
        ref={info}
        style={{ top: infoTop == null ? undefined : infoTop }}
      >
        <p className="gv-eyebrow">Latinoo Max</p>
        <h2>{photo.name}</h2>
        <div className="gv-rule" />
        {photo.desc && <p className="gv-desc">{photo.desc}</p>}
        <div className="gv-place">
          <span>فاقوس · شارع العدوي</span>
          <span>يوميًا من ١١ الصبح لـ ٣ الفجر · الجمعة من ١:٣٠</span>
        </div>
        <a className="gv-cta" href="./menu.html">
          شوف المنيو
        </a>
      </div>
    </div>
  );
}

export function Gallery() {
  const wall = useRef(null);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const el = wall.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // عمق خفيف مع السكرول: القريبة بتزحف أكتر من البعيدة.
  useEffect(() => {
    const el = wall.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = el.getBoundingClientRect();
        const sy = Math.max(-1400, Math.min(1400, window.innerHeight / 2 - r.top));
        el.style.setProperty("--sy", String(Math.round(sy)));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const { tiles, height } = useMemo(
    () => (width ? buildField(galleryPhotos, width) : { tiles: [], height: 0 }),
    [width]
  );
  const css = useMemo(() => driftCss(tiles), [tiles]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const openAt = (index, el) => {
    const r = el.getBoundingClientRect();
    setOpen({ index, from: { left: r.left, top: r.top, width: r.width, height: r.height } });
  };
  const step = (d) =>
    setOpen((o) => (o ? { ...o, index: (o.index + d + galleryPhotos.length) % galleryPhotos.length } : o));

  return (
    <div className={"gallery-page" + (open ? " is-open" : "")}>
      {css && <style>{css}</style>}
      <header className="gallery-head">
        <a className="gallery-back" href="./">
          <span aria-hidden="true">›</span> الرئيسية
        </a>
        <a className="gallery-brand" href="./">
          <img src={bullMark} alt="" aria-hidden="true" />
          <span>لاتينو ماكس</span>
        </a>
        <a className="gallery-menu-link" href="./menu.html">
          المنيو
        </a>
      </header>
      <div className="gallery-intro">
        <h1>Gallery</h1>
        <p>صور من مطبخ لاتينو ماكس</p>
      </div>
      <div className="gallery-wall" ref={wall} style={{ height: height || undefined }}>
        {tiles.map((tile, i) => (
          <div
            key={tile.src}
            className="slide"
            style={{ left: tile.x, top: tile.y, width: tile.w, height: tile.h, zIndex: tile.z, "--pk": tile.pk }}
          >
            <div
              className="slide-in"
              style={{
                animationName: `gvD${i}`,
                animationDuration: tile.dur.toFixed(1) + "s",
                animationDelay: tile.delay.toFixed(1) + "s",
              }}
            >
              <button
                className="shot"
                type="button"
                style={{
                  opacity: tile.op,
                  boxShadow: `0 ${18 + tile.shadow * 34}px ${34 + tile.shadow * 54}px -${12 + tile.shadow * 10}px #000000e6`,
                }}
                onClick={(e) => openAt(tile.index, e.currentTarget)}
                aria-label={tile.name}
              >
                <img
                  src={tile.src}
                  alt={tile.name}
                  width={tile.w}
                  height={tile.h}
                  onLoad={(e) => e.currentTarget.classList.add("is-loaded")}
                />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="gallery-foot">
        <a className="gallery-cta" href="./menu.html">
          شوف المنيو
        </a>
        <p dir="ltr" className="gallery-legal">
          LatinooMax Restaurant &amp; Cafe. All Rights Reserved 2026 - 2027
        </p>
        <p className="landing-dev">
          <span>تطوير</span>
          <img src={qodraLockup} alt="Qodra | قدرة" />
        </p>
        <p className="landing-music">
          موسيقى الخلفية: <span dir="ltr">La Vie Élégante · Jakob Welik</span>
          <br />
          <span dir="ltr">
            Duet Musette · Kevin MacLeod (
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
              CC BY 4.0
            </a>
            )
          </span>
        </p>
      </div>
      {open && (
        <PhotoView
          photos={galleryPhotos}
          index={open.index}
          from={open.from}
          onClose={() => setOpen(null)}
          onStep={step}
        />
      )}
      <MusicPlayer t={t} />
    </div>
  );
}
