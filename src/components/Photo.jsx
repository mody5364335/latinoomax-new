import React from "react";
import { url } from "../lib/format.js";
import { mobilePhotos } from "../lib/mobilePhotos.js";
import { PHOTO_VERSION } from "../lib/version.js";

// mobile = true: on phones (max-width 700px) card and dialog photos use the tighter-framed copy in photos/web/m/.
// The copy is picked in JS (matchMedia) instead of <picture><source>, because iOS Safari loaded the desktop
// source in some cases and showed blank photos.
const phone = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(max-width:700px)").matches;

// cache-buster so iOS picks up the new file after a deploy
const bust = (src) =>
  src.includes("photos/web/") ? src + (src.includes("?") ? "&" : "?") + "v=" + PHOTO_VERSION : src;

// Phone srcset: the same phone crop at 344 and 516 px wide plus the 640 px copy, so a card
// downloads the width the screen actually shows instead of the full copy. sizes must describe the
// slot, otherwise the browser falls back to 100vw and picks the largest file.
const SMALL_WIDTHS = [344, 516];
const phoneSrcSet = (image, full) => {
  if (!full) return null;
  const entries = SMALL_WIDTHS.filter((w) => w < full[0]).map(
    (w) => `${bust(url(image.replace("photos/web/", `photos/web/m${w}/`)))} ${w}w`
  );
  entries.push(`${bust(url(image.replace("photos/web/", "photos/web/m/")))} ${full[0]}w`);
  return entries.join(", ");
};

export function Photo({ item, mobile, eager, lowPriority, sizes, ...props }) {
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
  const srcSet = useMobile ? phoneSrcSet(item.image, size) : null;
  return (
    <img
      src={bust(url(useMobile ? m : item.image))}
      {...(srcSet ? { srcSet, sizes: sizes || "(max-width:700px) 44vw, 260px" } : {})}
      alt={item.name}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      fetchpriority={eager ? "high" : lowPriority ? "low" : undefined}
      {...(size ? { width: size[0], height: size[1] } : {})}
      onError={(e) => {
        if (useMobile && !e.currentTarget.dataset.fellBack) {
          e.currentTarget.dataset.fellBack = "1";
          e.currentTarget.removeAttribute("srcset");
          e.currentTarget.removeAttribute("sizes");
          e.currentTarget.src = bust(url(item.image));
        }
      }}
      {...props}
    />
  );
}
