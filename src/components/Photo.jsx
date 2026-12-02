import React from "react";
import { url } from "../lib/format.js";
import { mobilePhotos } from "../lib/mobilePhotos.js";

// mobile = true: on phones (max-width 700px) card and dialog photos use the tighter-framed copy in photos/web/m/.
// Desktop keeps the original photo. Images not listed in mobilePhotos (e.g. new admin uploads) are used as they are.
export function Photo({ item, mobile, ...props }) {
  if (!(item?.image && url(item.image))) {
    return (
      <div className="placeholder">
        L<span>✳</span>
      </div>
    );
  }
  const size = mobile && mobilePhotos[item.image];
  const img = (
    <img
      src={url(item.image)}
      alt={item.name}
      loading="lazy"
      decoding="async"
      {...(size ? { width: size[0], height: size[1] } : {})}
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
      {...props}
    />
  );
  if (!size) return img;
  const m = item.image.replace("photos/web/", "photos/web/m/");
  return (
    <picture>
      <source media="(max-width:700px)" srcSet={url(m)} />
      {img}
    </picture>
  );
}
