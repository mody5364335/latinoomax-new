import React from "react";
import { url } from "../lib/format.js";
import { siteBase } from "../lib/load.js";
import { mobilePhotos } from "../lib/mobilePhotos.js";
import { PHOTO_VERSION } from "../lib/version.js";

// mobile = true: on phones (max-width 700px) card and dialog photos use the tighter-framed copy in photos/web/m/.
// The copy is picked in JS (matchMedia) instead of <picture><source>, because iOS Safari loaded the desktop
// source in some cases and showed blank photos.
const phone = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(max-width:700px)").matches;

// الصور في جذر الموقع، ولوحة التحكم على /admin/، فالمسار النسبي بيتظبط من siteBase().
const abs = (s) => (/^(https?:|data:)/.test(s) ? s : new URL(siteBase() + s.replace(/^\.\//, ""), location.href).href);
// cache-buster so iOS picks up the new file after a deploy
const bust = (src) =>
  src.includes("photos/web/") ? src + (src.includes("?") ? "&" : "?") + "v=" + PHOTO_VERSION : src;

export function Photo({ item, mobile, eager, lowPriority, ...props }) {
  if (!(item?.image && url(item.image))) {
    return (
      <div className="placeholder">
        L<span>✳</span>
      </div>
    );
  }
  const size = mobile && mobilePhotos[item.image];
  const m = size ? item.image.replace("photos/web/", "photos/web/m/") : null;
  const useMobile = m && phone();
  return (
    <img
      src={bust(abs(useMobile ? m : item.image))}
      alt={item.name}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      fetchpriority={eager ? "high" : lowPriority ? "low" : undefined}
      {...(size ? { width: size[0], height: size[1] } : {})}
      onError={(e) => {
        if (useMobile && !e.currentTarget.dataset.fellBack) {
          e.currentTarget.dataset.fellBack = "1";
          e.currentTarget.src = bust(abs(item.image));
        }
      }}
      {...props}
    />
  );
}
