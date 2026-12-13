# Plan: smaller photo files for phone cards

1. Generate `photos/web/m344/` and `photos/web/m516/` from `photos/web/m/` (sharp, quality 78).
   Commit them like the existing phone copies.
2. `src/components/Photo.jsx`: add the phone `srcSet` plus a `sizes` prop; drop the srcset on
   the existing fallback so an error still lands on the desktop file.
3. `src/components/Menu.jsx`: `sizes="190px"` on offer cards, `sizes="calc(100vw - 40px)"` on
   the item sheet. Menu cards use the default 44vw.
4. `scripts/build.mjs`: `checkSmallPhotos()` next to `buildMobilePhotos()`.
5. Rebuild `index.html`/`admin.html`, run `npm run check`, measure before/after on the same
   Chrome profile, compare screenshots, then push.

Not in this change: the hero banner (120 KB, one file, cropped differently on desktop and
phone, so a smaller file would change its framing), long-lived caching (GitHub Pages fixes
`max-age=600`; Cloudflare Pages is where that gets solved), and the compressed originals
Mohamed prefers.
