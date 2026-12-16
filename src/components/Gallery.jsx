import React, { useEffect, useMemo, useRef, useState } from "react";
import { bullMark } from "../assets/bullMark.js";
import { qodraLockup } from "../assets/qodraLockup.js";
import { galleryPhotos } from "../lib/galleryPhotos.js";
import { MusicPlayer } from "./MusicPlayer.jsx";

// نصوص زر الموسيقى، نفس اللي في المنيو.
const T = { musicPlay: "تشغيل الموسيقى", musicPause: "إيقاف الموسيقى" };
const t = (k) => T[k] || k;

// مولّد أرقام ثابت: نفس التوزيع في كل مرة، فالصفحة متتغيرش كل ما تفتح.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// الصور بتتوزع على أعمدة بارتفاعات مختلفة، وكل صورة بحجم وميل وكدولة عشوائيين — فتبان عائمة مش شبكة.
function layout(photos, width) {
  const cols = width < 520 ? 2 : width < 900 ? 3 : 4;
  const gap = width < 520 ? 10 : 20;
  const colW = (width - gap * (cols - 1)) / cols;
  const rnd = seeded(20261216);
  const order = photos.map((p) => ({ p, k: rnd() })).sort((a, b) => a.k - b.k);
  // كل عمود بيبدأ على ارتفاع مختلف، فالصفوف مش متطابقة وتبان عائمة.
  const colH = new Array(cols).fill(0).map((_, i) => (i % 2 ? (width < 520 ? 30 : 64) : 0));
  const tiles = order.map(({ p }, i) => {
    const col = i % cols;
    const w = colW * (0.6 + rnd() * 0.56);
    const h = w * (p.h / p.w);
    const jitter = (rnd() - 0.5) * (colW - w + 18);
    const x = Math.min(Math.max(col * (colW + gap) + (colW - w) / 2 + jitter, -8), width - w + 8);
    const y = colH[col] + 4 + rnd() * (width < 520 ? 46 : 86);
    colH[col] = y + h;
    return { ...p, x, y, w, h, rot: (rnd() - 0.5) * 15, dur: 7 + rnd() * 5, delay: -rnd() * 9 };
  });
  return { tiles, height: Math.max(...colH) + 34 };
}

function PhotoView({ photos, index, from, onClose, onStep }) {
  const photo = photos[index];
  const [phase, setPhase] = useState("enter");
  const [target, setTarget] = useState(null);
  const [swap, setSwap] = useState(0);

  useEffect(() => {
    const vw = window.innerWidth,
      vh = window.innerHeight;
    const maxH = Math.max(200, Math.min(vh - 72 - 330, 620)),
      maxW = Math.min(vw * 0.88, 520);
    const ar = photo.w / photo.h;
    let h = maxH,
      w = h * ar;
    if (w > maxW) {
      w = maxW;
      h = w / ar;
    }
    setTarget({ left: (vw - w) / 2, top: 64 + Math.max(0, (maxH - h) / 2), width: w, height: h });
    const id = requestAnimationFrame(() => setPhase("idle"));
    return () => cancelAnimationFrame(id);
  }, [index, photo, swap]);

  const close = () => {
    setPhase("leave");
    setTimeout(onClose, 300);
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
      <button className="gv-step prev" type="button" onClick={() => onStep(-1)} aria-label="الصورة اللي قبلها">
        <span aria-hidden="true">›</span>
      </button>
      <button className="gv-step next" type="button" onClick={() => onStep(1)} aria-label="الصورة اللي بعدها">
        <span aria-hidden="true">‹</span>
      </button>
      <div className={"gv-info" + (phase === "idle" ? " in" : "")}>
        <p className="gv-eyebrow">من مطبخ لاتينو ماكس</p>
        <h2>{photo.name}</h2>
        {photo.desc && <p className="gv-desc">{photo.desc}</p>}
        <div className="gv-place">
          <b>لاتينو ماكس</b>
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
  const wrap = useRef(null);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { tiles, height } = useMemo(() => (width ? layout(galleryPhotos, width) : { tiles: [], height: 0 }), [width]);

  // الصفحة متتحركش تحت الصورة المفتوحة.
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
    <div className="gallery-page">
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
        <h1>الجاليري</h1>
        <p>صور من مطبخ لاتينو ماكس</p>
      </div>
      <div className="gallery-wall" ref={wrap} style={{ height: height || undefined }}>
        {tiles.map((tile, i) => (
          <div
            key={tile.small + i}
            className="tile-float"
            style={{
              left: tile.x,
              top: tile.y,
              width: tile.w,
              height: tile.h,
              "--rot": tile.rot + "deg",
              "--dur": tile.dur + "s",
              "--delay": tile.delay + "s",
            }}
          >
            <button className="tile" type="button" onClick={(e) => openAt(i, e.currentTarget)} aria-label={tile.name}>
              <img src={tile.small} alt={tile.name} loading="lazy" decoding="async" />
            </button>
          </div>
        ))}
      </div>
      <div className="gallery-foot">
        <a className="landing-btn primary" href="./menu.html">
          شوف المنيو
        </a>
        <p dir="ltr">LatinooMax Restaurant &amp; Cafe. All Rights Reserved 2026 - 2027</p>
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
