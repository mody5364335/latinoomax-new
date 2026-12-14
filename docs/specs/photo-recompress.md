# Spec: lighter photos at the same URLs

Status: prepared on branch `photo-recompress`, not deployed.
Item: images slow on a phone (Yousef, Dec 13 to 14, 2026).
Context: the 344/516 srcset attempt (branch `photo-sizes`) was reverted on Dec 13 because new
URLs made every phone download a fresh set; that felt slower than the cached originals.

## What changes

The same files, at the same paths, re-encoded smaller: `photos/web/*.webp` and
`photos/web/m/*.webp` go from 640 px wide to 576 px, quality 72 with smart subsampling.
Nothing new is created, so no device ever sees a URL it does not already have, and no card can
break while a cache turns over.

576 is chosen against the phone: a card is 172 CSS px, so a 3x phone draws 516 device px and a
576 px file is still sharper than the screen. The item sheet (~330 CSS px) is the one place that
gets softer, from a 1.55x to a 1.7x upscale.

`src/lib/mobilePhotos.js`, `index.html` and `admin.html` change only in the intrinsic width and
height numbers of each photo (same aspect ratio), which the build regenerates.

## Cache behaviour, stated honestly

GitHub Pages serves every photo with `cache-control: max-age=600`.

- Cold visitor: downloads 45% fewer bytes on the first screen and 37% fewer across a category.
- Returning visitor within 10 minutes: downloads no photos at all, same as today.
- Returning visitor after 10 minutes: the browser revalidates each photo. Unchanged files answer
  304 with no bytes; these files changed, so each one comes down once at the smaller size and is
  then cached again. No broken images at any point, and no new URL to miss.

## Acceptance

Same Chrome profile (390x844 at 3x, 4G), cold and warm, before and after: first-screen and
one-category weight measured, a card crop and a sheet crop compared side by side.
