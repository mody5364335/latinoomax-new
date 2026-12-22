# LATINOO MAX, React + Vite

Arabic RTL restaurant menu, built with React 18 and Vite. The menu lives in `items.json` (470 items). Product photos are WebP files in `photos/web/`, with a phone copy of each in `photos/web/m/`.

## Project structure

```
index.html, menu.html, gallery.html   Generated production files (served by GitHub Pages from main/root). Do not edit by hand.
admin/index.html         The admin panel, generated, on its own URL (/admin/). admin.html at the root is only a redirect.
items.json               Published menu data, fetched at runtime. Edit or replace this file to change the menu.
zones.json               Published delivery zones (name, price, polygon) and the shop pin. Read by the menu cart and the admin.
src/
  app.html               Development entry page
  main.jsx               App entry point
  App.jsx                Chooses between the menu and the admin
  components/            Menu, Admin, Settings, Modal, Photo, Icon, Greeting
  lib/                   Helpers: storage, formatting, data validation, sections, order text, suggestions, defaults, admin tools
  assets/                Brand logo
  styles/style.css       All styles
scripts/build.mjs          Vite build (menu and admin separately); also regenerates src/lib/mobilePhotos.js
scripts/package-build.mjs  Turns the build into the single-file index.html, menu.html, gallery.html and admin.html with their CSP hashes
scripts/check.mjs          One-shot repo check (npm run check)
```

index.html, menu.html, gallery.html, admin.html and items.json stay in the repository root because GitHub Pages serves main/root.

## Development and build

Requires Node 22.12+.

```sh
npm ci
npm run dev
```

Open `/src/app.html` during development, or `/src/app.html?preview=1` to preview a local draft. For the admin during development use the production admin.html, or serve the packaged output as below.

```sh
npm run release
python3 -m http.server 8080
```

`npm run release` runs the Vite build and then `scripts/package-build.mjs`, which generates root `index.html` (landing page), `menu.html` (the menu), `gallery.html` and `admin.html` with React, styles and JavaScript bundled inside. GitHub Pages currently serves these committed production files from main/root, so no additional paid service is needed. After source changes, rebuild, package and commit both generated HTML files. Menu/settings changes need only `items.json`, no build.

## Menu and checkout

- Search, categories, product details and optional suggested add-ons.
- Cart quantities, removal, totals and local reload persistence.
- Delivery enabled; dine-in disabled by default.
- Name, address and contact phone are required by default; notes are optional.
- WhatsApp draft includes order type, customer details, item names, quantities, base prices, separately priced add-ons, unit totals and line totals, the order total, notes and a final delivery-fee disclaimer.
- Current WhatsApp order destination: `201040580225`.
- On a valid order-button click the cart clears immediately, even when WhatsApp fails to open. WhatsApp does not confirm sending or receipt. Customers still need to press Send in WhatsApp.
- Customer details are not stored or sent to a backend; only the current cart is stored locally. The visitor must press Send in WhatsApp.

## Admin panel (/admin/)

Open `admin/` (or the redirect at `admin.html`). It is not linked from the menu or the landing page. On first use choose a local username and unique password of at least 10 characters. Existing local editor credentials and drafts use the same storage keys as the preceding version. No default password, token or shared account is committed.

This gate is only a local convenience, not server-side authentication. It does not protect public data or grant publishing rights. Only repository collaborators can publish changes. Do not store customer records or secrets in the editor.

**Dashboard:** today's and total menu visits and WhatsApp opens (a public counter service, no customer data), a 7-day chart, menu and delivery summaries. The counters count page opens and checkout clicks, not confirmed orders.

**Menu:** categories on the side with their item counts, search, and a side sheet to add, edit, hide or delete an item.

**Delivery zones (street based):** tap a street on the map and it takes the street with the houses on it, using the bundled Faqous data (`assets/faqus-buildings.json`, `assets/faqus-streets.json`, loaded only when this tab opens). Expand or shrink the radius, add more streets to the same zone, then name it and set the price; the outline is traced around the selected houses and never overlaps a saved zone. This is the street-and-houses selection from the Minos zones tool, rebuilt inside this admin on our own map instead of Leaflet. The cart asks the customer for an address and lets them drop a pin; the fee comes from the zone the pin lands in, or from the zone name typed in the address. A spot outside every zone leaves the fee unquoted instead of guessing.

- Add, edit, remove, hide and reorder products.
- Edit category, name, variant, description, price, image URL or a small uploaded image.
- Select suggested add-ons. Empty selections use automatic suggestions.
- Mark an item as an offer independently from featuring it above the hero.
- Feature any menu item, customize its card title, badge and priority. Existing offer flags are featured until explicitly changed.
- Configure the featured section, hero copy and brand.
- Configure delivery and dine-in availability and labels, field labels and requiredness, notes visibility, WhatsApp title/number, final delivery disclaimer, and cart-clear behavior.
- JSON and Excel import/export, draft preview and restore published data. Excel export includes `Menu` and `Settings` sheets. JSON preserves the full data structure.

Changes are drafts in that browser only. "نشر التعديلات" publishes `items.json` and `zones.json` straight to the repo with a GitHub token typed once per browser tab (kept in sessionStorage, never committed). Preview uses `?preview=1`, which only shows the local draft on that browser. Normal visitors always see the published JSON. A real shared admin and automatic publishing still require a backend.

## External dependencies

React is bundled, not fetched at runtime. Photos depend on the existing Foodics image host. Cairo font loads from Google Fonts with local fallback fonts. Excel tools load SheetJS from jsDelivr on demand; JSON import/export works without SheetJS.

## Contact section and brand

The header uses the supplied cropped logo. Featured offers support horizontal swipe, arrow controls and card interactions. Search covers the entire menu while text is entered; clearing it returns to the chosen section and category.

The contact section has one editable branch with three phone rows with the supplied place name, address and repeated phone number. Edit, add, remove or hide entries from interface settings. JSON and Excel Settings exports preserve branch data. Contact buttons open a phone call or WhatsApp chat; they do not send a message.

## Two main menu sections (branch preview)

The menu now starts with المنيو الأساسي and الحلو. Existing categories remain as horizontally scrollable type filters under the sticky section toggle. Category order follows the JSON; no unverified popularity ranking is implied. Search covers both sections; category and offer filters apply when search is empty. All 494 items, original categories, prices, IDs, images and add-on links are retained.

Each item in `items.json` has `section: "main"` or `section: "sweets"`. The local admin item editor and Excel `Section` column also support this field. Older JSON without the field remains compatible: the five dessert categories الحلو، الوافل، الكعك والبسكويت، الايس كريم، ايس كريم تارتات default to sweets; other categories default to main. Drinks and shared bar add-ons stay in main. The crepes currently listed are savory, so remain in main. Explicit item section values override these defaults.

This branch does not change the live GitHub Pages site until it is reviewed and merged. To preview, download this branch and serve its root with `python3 -m http.server 8080`.

### Arabic search and screen checks

Global search matches item names, categories and descriptions. It ignores Arabic vowel marks and tatweel, normalizes alef/hamza, ta marbuta/ha and ya/alef maqsura, and accepts عصير/عصائر/عصاير and فطير/فطائر/فطاير word variants. Multiple words must all match. No products are invented: the current catalog has no feteer items, so searching فطير correctly returns no results until matching products are added.

## Three corners and local greeting

The section buttons are now المنيو الأساسي, ركن الحلو and ركن المشروبات. Whole-menu Arabic search remains global. Dessert categories stay in sweets; milkshakes, juices, coffee, tea/matcha, smoothies, yogurt drinks and beverage add-on categories are in drinks. Food add-ons, delivery entries and the existing savory offers remain under main. Shared bar toppings are kept together with the beverage-bar category rather than duplicated; existing add-on links are unchanged and may still be selected on dessert items. Ice cream and ice cream cakes remain sweets, not drinks.

The subtle header greeting uses the visitor device's local clock and updates once per minute: morning from 06:00 to 15:59, evening from 16:00 to 05:59. The unspecified 06:00-07:00 gap is treated as morning. No location permission is needed.

### Category mapping

- main (250 items): التاكو, توصيل, سندوتش اللحوم, الباستا, اضافات فود, وجبات الدجاج, الكريب, وجبات اللحوم, البرجر, سلاطات, مقبلات, سندوتش سي فوود, الشوربة, سندوتش الدجاج, بيتزا وسط, بيتزا كبير, اطباق لاتينو المشتعله, لاتينو جريل, وجبات الرمضانيه, السحور, لاتينو فراي تشيكن, البيتزا, الكومبو, عرض 11/11
- sweets (68 items): الكعك والبسكويت, الحلو, الوافل, الايس كريم, ايس كريم تارتات
- drinks (176 items): ميلك شيك, اضافات فلفر, سموزى, عصائر رمضان, مشروبات غازية, المشروبات الساخنه, القهوه المثلجه, الزبادي, ميكسات سموزي, فراابيه, العصائر, الكوكتيلات, ميكسات زبادي, اضافات بار, هوت ماتشا, ايس ماتشا

### Short item descriptions

Every JSON item now has a short Arabic description, shown under the card title and in its detail popup and included in global search. Wording is limited to the existing item name/category, with no unverified ingredient, allergen, preparation, freshness or portion claims. Ambiguous signature names stay generic; delivery records describe delivery fees. The mixed offer category is classified per item: molten cake is sweets, cola is drinks, other offers are main; the offer flags and featured offers strip are unchanged.

### Ingredient-style draft descriptions, recipe review required

Descriptions are now ingredient-style drafts rather than name restatements. Typical-recipe assumptions were used for pizza base/sauce/cheese, sandwich breads and garlic sauce on chicken shawarma, creamy/pesto/bolognese pasta sauces, milkshake milk/ice cream, coffee/milk drinks, cheesecake biscuit/cream-cheese layers, molten chocolate centers, cinnamon rolls and other familiar desserts. They are not verified restaurant recipes. Signature names remain generic. Owner/restaurant review is required before merging or showing these as confirmed ingredients to customers; these descriptions are not allergen guidance.

## Before committing

```sh
npm run release   # build + package: rewrites index.html, menu.html, gallery.html and admin.html. Never edit those by hand (the CSP hash would break).
npm run check     # items.json valid, every photo has a phone copy, committed build equals a fresh build
npm run lint      # prettier
```

`src/lib/mobilePhotos.js` is generated from `items.json` and `photos/web/m/`. The build fails if an item photo has no phone copy. The photo cache-buster is `PHOTO_VERSION` in `src/lib/version.js`; bump it when photo files change under the same name.

## Excel library (admin page)

The admin page loads SheetJS 0.20.3 from `vendor/xlsx.full.min.js` (downloaded from cdn.sheetjs.com, which is where SheetJS publishes; the old npm copy 0.18.5 has known vulnerabilities). It is served from the site itself and pinned with an SRI hash in `src/components/Admin.jsx`, so the admin CSP allows only `'self'` plus the page hash for scripts. To update: replace the file, put the new `sha384` in `Admin.jsx`, run `npm run release`. `npm run check` fails if the two disagree.

## Publishing from the admin page

A draft remembers the published `items.json` it started from. If the site has changed since, publishing is refused instead of overwriting the newer edits: export the draft, press "restore published", and redo the edits.

## Tests

`npm test` runs browser tests (admin login, Excel import, publish and the stale-draft refusal, CSP clean on both pages). Set `CHROME_PATH` to use an installed Chrome instead of `npx playwright install chromium`.
