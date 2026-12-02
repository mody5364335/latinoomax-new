import React from "react";
import { url } from "../lib/format.js";
import { mobilePhotos, detailMobilePhotos, PHOTO_VERSION } from "../lib/mobilePhotos.js";

// mobile = true: on phones (max-width 700px) card and dialog photos use the tighter-framed copy in photos/web/m/.
// Desktop keeps the original photo. Images not listed in mobilePhotos (e.g. new admin uploads) are used as they are.
//
// v33: iOS Safari often never loads loading="lazy" images that sit inside <picture>/<source media>,
// which left every mobile card photo blank on iPhones. The mobile copy is now picked directly as the
// <img> src (no <picture> wrapper), which lazy-loads correctly in Safari.
// Photo URLs also carry a ?v= version so a cached response (or a cached mid-deploy error) never
// survives a photo update, and a failed mobile copy falls back to the original photo instead of hiding.

const isMobileWidth = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(max-width:700px)").matches;

const versioned = (u) =>
  u.includes("photos/web/")
    ? u + (u.includes("?") ? "&" : "?") + "v=" + PHOTO_VERSION
    : u;

// detail = item sheet (popup). The sheet uses the trimmed mobile copy only for photos that
// already had one before v32 (detailMobilePhotos); photos trimmed in v32 show the full original
// photo in the sheet again, like the old design, while cards keep the trimmed copy everywhere.
//
// v34: even without <picture>, photos still went blank on a real iPhone while the same URLs
// opened fine directly. iOS Safari can leave lazy/async-decoded images inside
// content-visibility:auto cards blank, so at mobile width photos now load eagerly with
// default decoding: no lazy observer and no async decode in the paint path. The
// content-visibility rule on .card was removed with this change.
export function Photo({ item, mobile, detail, ...props }) {
  if (!(item?.image && url(item.image))) {
    return (
      <div className="placeholder">
        L<span>✳</span>
      </div>
    );
  }
  const map = detail ? detailMobilePhotos : mobilePhotos;
  const inMap = detail ? map.has(item.image) : Boolean(map[item.image]);
  const size = mobile && inMap && mobilePhotos[item.image];
  const useMobileCopy = Boolean(size) && isMobileWidth();
  const eager = Boolean(mobile) && isMobileWidth();
  const desktopSrc = url(item.image);
  const src = useMobileCopy
    ? url(item.image.replace("photos/web/", "photos/web/m/"))
    : desktopSrc;
  return (
    <img
      src={versioned(src)}
      alt={item.name}
      loading={eager ? "eager" : "lazy"}
      {...(eager ? {} : { decoding: "async" })}
      {...(size ? { width: size[0], height: size[1] } : {})}
      onError={(e) => {
        const t = e.currentTarget;
        if (useMobileCopy && !t.dataset.fellBack) {
          // Mobile copy failed for any reason: fall back to the original photo instead of a blank card.
          t.dataset.fellBack = "1";
          t.src = versioned(desktopSrc);
        } else if (!t.dataset.retried) {
          // iOS can fail an image decode under memory pressure and fire error. Retry once after
          // a short pause instead of hiding the photo, and never hide the element: an empty
          // frame is worse than a delayed one.
          t.dataset.retried = "1";
          setTimeout(() => {
            t.src = t.src + (t.src.includes("?") ? "&" : "?") + "r=1";
          }, 2000);
        }
      }}
      {...props}
    />
  );
}
