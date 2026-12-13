# Plan: share preview for the Latino Max menu site

Spec: `docs/specs/share-preview.md`. One task at a time; each ends with a verification
command whose output decides whether the task is done.

## T1 — Test the card before building it (RED)
Files: `tests/share-preview.test.mjs` (new)
Write `node:test` assertions for R1-R5 against the built `index.html` and `src/app.html`,
plus a PNG header read for R3 (1200x630, < 500 KB).
Verify: `node --test tests/share-preview.test.mjs` -> fails, every requirement listed as missing.

## T2 — Draw the 1200x630 card
Files: `photos/share/og-latino.png` (new), `scripts/make-og-image.mjs` (new)
Dark green `#123f35` ground, gold `#e8b04a` rule, the real brand logo (`src/assets/brandLogo.js`),
"لاتينو ماكس", "منيو المطعم · فاقوس، شارع العدوي", "تيك أوي وتوصيل ١١ص–٣ص · الجمعة من ١:٣٠م".
Rendered at exactly 1200x630 with the system Noto Sans Arabic, not a screenshot of the site.
Verify: `node scripts/make-og-image.mjs` prints the PNG size; the file is opened and looked at.

## T3 — Add the tags to the source page
Files: `src/app.html`
Add the meta tags from R1 with the values in the spec. No CSP change, no `<title>` change.
Verify: `grep -c 'og:' src/app.html` -> 9.

## T4 — Build, do not hand-edit
Files: `index.html`, `admin.html` (regenerated)
Verify: `npm run build && node --test tests/share-preview.test.mjs` -> all green;
`node scripts/check.mjs` -> "check ok", proving the committed build matches a fresh build.

## T5 — Look at the result
Serve the repo root, load the page in headless Chrome, confirm the page a visitor sees is
identical and read the meta tags out of the live DOM (not the file). Render the card as
WhatsApp would show it from those tags.
Verify: screenshots of the page and of the card.

## T6 — Hand it over
Nothing pushed, nothing deployed. The branch `share-preview` and this plan go to Yousef;
deploying is Mohamed's side, and the card is confirmed by sending the link in WhatsApp
after it is live.
