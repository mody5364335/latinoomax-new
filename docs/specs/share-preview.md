# Spec: share preview (link card) for the Latino Max menu site

Status: approved for build (branch `share-preview`)
Item: parked on the backlog since Dec 3, 2026 ("SEO + link-preview image").
Owner of deploy: Mohamed's side. Nothing in this change goes live on its own.

## The problem

Paste the menu link into a WhatsApp group, a Facebook post or a Story today and you get a
bare URL: no photo, no name, no line of text. The site has a `<title>` and nothing else.
Every share is a link nobody recognises, and the restaurant's own customers are the ones
sharing it.

## What the customer should see

A card with the restaurant's photo/logo, the name "لاتينو ماكس", one line saying what the
page is, and the site address under it. The same card on WhatsApp, Facebook, Telegram and
X. No change at all to the page a visitor lands on.

## Facts the card must state (sources in brackets)

- Name: لاتينو ماكس / LATINOO MAX [items.json settings.brand, site header]
- What it is: منيو المطعم وأسعاره [site]
- Where: فاقوس، شارع العدوي [site contact section]
- Ordering: order becomes a WhatsApp message [llms.txt, site flow]
- Hours: تيك أوي وتوصيل ١١ص–٣ص، داخل المطعم لحد ٢ص، الجمعة من ١:٣٠م [restaurant hours given by Mohamed, Nov 25]
- Arabic is the default language of the site [v15/v17]

## Requirements

R1. `src/app.html` carries: `description`, `og:type`, `og:site_name`, `og:title`,
    `og:description`, `og:url`, `og:locale`, `og:image`, `og:image:width`,
    `og:image:height`, `og:image:alt`, `twitter:card`, `twitter:image`.
R2. `og:url` and `og:image` are absolute `https://` URLs on the current GitHub Pages host.
    (When latinoomax.com is bought, both change once, in one place.)
R3. The image is a real file in the repo at 1200x630 px, PNG or JPEG, under 500 KB,
    and its URL points at the file that exists.
R4. The built `index.html` contains the same tags, because it is generated from `src/app.html`
    (`npm run build`); `index.html` is never hand-edited.
R5. The visible page does not change: same `<title>`, same CSP, no new network host,
    no new dependency.
R6. `node scripts/check.mjs` still reports the committed build matches a fresh build.

## Out of scope (deliberately, YAGNI)

- JSON-LD / Restaurant structured data. Worth doing, separate change, needs its own check.
- Per-item share images, sitemap, canonical/`hreflang`.
- Any design change to the site itself.

## How it is verified

1. `node --test tests/share-preview.test.mjs` fails before the change and passes after.
2. `npm run build` then `node scripts/check.mjs` passes.
3. The 1200x630 image is looked at, not just asserted on.
4. The real card is confirmed by sending the link in WhatsApp after Mohamed deploys it.
   Only that last step proves WhatsApp's own renderer is happy; the tests prove our side.
