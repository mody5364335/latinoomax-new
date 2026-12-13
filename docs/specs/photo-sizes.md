# Spec: smaller photo files for phone cards

Status: built, waiting on the before/after numbers.
Item: "صور المنتجات بتحمّل ببطء" (Yousef, Dec 13, 2026).
Owner of deploy: Yousef's account pushes; Mohamed is informed (his standing decision, Dec 4).

## The problem

Every card downloads one 640 px wide photo. On a 390 px phone the card box is 172 px wide,
so a 2x phone shows 344 px and a 3x phone shows 516 px. The menu has 171 photos, so opening
and scrolling the menu pulls about 6.5 MB of pictures.

Measured on the live site (Chrome, 390x844 at 3x, 4G profile, fresh cache):
first screen 631 KB with 427 KB of it images, LCP 3.3 s; one category scrolled top to bottom
1.27 MB and 13.7 s until the last image landed.

## What changes

Only which file a given screen downloads.

- `photos/web/m344/` and `photos/web/m516/`: every phone copy in `photos/web/m/` re-encoded at
  344 and 516 px wide, same framing, same crop, WebP quality 78.
- `Photo` gives phones a `srcSet` of 344w, 516w and the existing 640w, with `sizes` set by the
  place the photo is used: 44vw for menu cards, 190px for offer cards, `calc(100vw - 40px)` for
  the item sheet. The sheet therefore keeps the 640 px file, and so does desktop.
- `scripts/small-photos.mjs` makes the copies; the build fails if any phone copy has no small
  copy, the same guard `mobile-photos.mjs` gives the phone crop.

## What must not change

Design, layout, wording, prices, menu data, behaviour. Same pixels, fewer bytes.

## Acceptance

Same 390x844 at 3x, 4G, fresh cache: first-screen images and one category measurably lighter,
the grid screenshot unchanged apart from the resolution of the photos themselves, and the item
sheet still showing the 640 px copy.
