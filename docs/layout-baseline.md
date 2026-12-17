# Marketplace and generated-page layouts

## Recorded SKU views (November 5, 2026)

- John approved a centered view count inside the bottom of each product image box. Reserve its footer even at zero so counts do not move the image, specifications, or purchase area or change existing card/image-box heights.
- Show actual rolling seven-day recorded views, including one; hide zero and unavailable totals. Follow the selected purchase SKU, including kit/factory choices. Local tests and builder previews never record live views. Preserve the distinct shopping and generated-page controls described below.

## Battery package contents alignment (November 2, 2026)

- Every battery equipment price tag shows a contents line below the charger choices, including one-battery packages and bare tools. Counts follow the selected configuration; absent components say Batteries sold separately, Charger sold separately, or Batteries and chargers sold separately.
- Reserve the same 30px contents area on battery tags so purchase actions remain aligned. Retain required-item notices. Fixed stock and kit-only products use their published package contents; missing kit data refers to product details rather than inventing counts.
- Marketplace, Shop by Product and Shop by Brand share this behavior. Non-battery equipment and generated-page controls retain their existing layouts.

## Compact tractors sold only as configured packages (November 1, 2026)

- Compact tractors without a published bare-tractor SKU, including SA223 KURO, use the same compact package box as other tractors: Package MSRP above horizontal Factory Installed and Tires rows, with Guide beside Tires.
- Every compact tag has the same red Base Price bar and green Package MSRP box. If no bare SKU exists, Base Price is the supplied tractor configuration including its factory equipment; it uses that exact SKU and price. Keep included equipment selected; only published alternate SKUs can change factory options or tires. Preserve MSRP, inventory and purchase actions.
- Factory Installed always shows Loader, Backhoe, Mower and Cab when offered on a single line without scrolling. Use the available package-box width and let button widths fit their labels.\n- Reserve equal header and package-box heights and use the same option-button sizes even when a model has only one choice. Images, prices, purchase actions and finance areas align across the compact tags.
- Apply the same financing typography to compact package boxes with or without a bare-tractor price box on all three shopping routes.

John requested that approved layouts be preserved across later changes (October 25, 2026).

## Marketplace, Shop by Product, Shop by Brand

- Keep the search box, Clear button, and main navigation. On shopping pages, Dealer Portal sits at the far right of the shopping header; pages without that search box retain the standalone dealer entry.
- Keep compact spacing above and below main navigation in both normal and brand modes. Do not add a divider or extra top padding between navigation and Models / Series.
- Keep the filter pills and results/comparison bar compact (12px desktop control text). Preserve their actions while reducing padding.
- Keep the model/series, promotion, package, power, and workbook specification buttons. Show Use in the category toolbar whenever the scoped products have values in their dedicated Use column.
- Keep the left filter panel on desktop: Brand, Availability, Online Purchase, and applicable workbook F fields. On the three shopping routes, category pages show Series as its own section with one checkbox and label per row, using the same design as Brand.
- On mobile, use the Filters button to open that panel as a drawer, including the compact button controls.
- Keep the results count, Compare Selected, and Compare All in View. Comparison uses the currently filtered products.
- Keep the responsive equipment-card grid. The three shopping routes use `universal/marketplace-card.js` for card markup.
- Keep card headings on one line inside the header; fit long descriptions to the available width.
- Keep the image on the left and specifications on the right, aligned at the top and bottom. Specifications show four stacked rows, with additional rows available by scrolling. Purchase boxes span the full card width below that row. Battery cards show Base Price and Package Price boxes (combined MSRP/current price, battery row, charger row) with a shared inventory popup and compact Run Times action. Battery and charger names are single-choice toggle rows (click again to remove); quantity options use × 2. The lowest-priced complete promotional kit is selected by default when available; otherwise the lowest-priced complete listed kit is selected; tools without a kit select the recommended battery and charger. Prices use the exact kit SKU when contents match, otherwise the individual components. Add to Cart preserves distinct configurations; Cart → Build & Buy opens the combined quote. Compact tractors retain their workbook-backed factory and tire selectors.
- The purchase area follows the image/specification row. Base Price appears above the factory equipment and tire rows, with Package Price below. Warranty text appears directly below the image/specification row when supplied; a valid HTTP(S) WarrantyURL makes it a manufacturer statement link.
- Image banners contain only rebate/save amounts and `Expires Oct. 31, 2026` style dates; financing remains in its payment area.
- Do not replace these controls with the generated-page dropdown toolbar.

## Generated builder pages (shared shopping layout, November 5, 2026)

- John requested that saved builder pages reuse the actual Marketplace shopping shell, cards, navigation and pricing/availability footer. This supersedes the separate generated-card toolbar and sidebar template for customer pages and previews.
- The Marketplace header/nav/footer markup is canonical. `universal/shopping-shell.js` applies it to Shop by Product and Shop by Brand, with common presentation in `universal/shopping-shell.css`. Builder pages load this same shell server-side and use the same `universal/marketplace.js` and equipment modules.
- Keep permanent page URLs, server-rendered product metadata and no-script product links. Put each page title/introduction below the shopping results. Preview notices stay private and tracking stays excluded.
- Prefiltered mower pages use `universal/compact-filters.js`: centered Residential and Commercial buttons first, followed by Series, Deck Size and Power Type. All five top controls remain visible even when a combination has no matches; hide only unavailable options in the opened second row. Center the opened options row as well, and wrap centered controls on phones. Order Series choices by each series' earliest numeric master-workbook SortOrder; generated-page display ordering must preserve that original value for this purpose. Open exactly one options row at a time; retain all selected options and hide choices that do not match the other selections. Keep selected choices visible so customers can clear them. On phones these controls remain available in the filter drawer.
- Clear restores a saved page's base selection. Category pages keep the saved brand/use as their starting selection and may explore other brands and uses within the same category/subcategory. Explicit-SKU, stock-only and clearance pages retain their server scope. Unselected choices with no matching products stay hidden; selected choices remain available to clear. Carry only public cart fields when customers follow links between our website origins; never place customer data in a cart handoff.

## Shared files and validation

`universal/catalog-cards.css` styles both kinds of page. Marketplace rules must stay scoped to `#market-app`; generated-page toolbar rules use `.wep-catalog-toolbar`.

`universal/brand-navigation.css` owns navigation spacing, including the normal menu in `#we-shared-nav`.

`universal/marketplace.js` and the inline copies in the shop pages must retain these respective layouts. When changing shared filtering behavior, check Marketplace, Shop by Product, and Shop by Brand explicitly.

Before publishing layout changes, check the Yanmar Compact Tractors results on all three routes at desktop and phone widths: sidebar location, series and specification filters, visible product count, comparison, mobile drawer, navigation spacing, and no horizontal page overflow. Also check a generated mower page to confirm its compact toolbar remains intact.

Change a baseline only when John requests or approves that layout change.

## Package and warranty data

- Keep factory tractor P flags unchanged. Battery/charger kit contents come from public Packages rows: ParentSKU, BatterySKU1 / BatteryQty1, ChargerSKU1 / ChargerQty1, and additional numbered slots. ParentSKU resolves to the product row that owns kit MSRP and sale pricing.
- Battery and charger names, compatibility and recommendations come from their existing public tables and compatibility-runtime. Component buttons never display raw SKUs. Kit-only products without a published bare-tool SKU retain their fixed kit purchase option.
- WarrantyResidentialUse and WarrantyCommercialUse supply the compact warranty line. WarrantyURL (also WarrantyStatementURL / ManufacturerWarrantyURL) supplies the optional manufacturer statement link. Missing warranty text retains an empty reserved warranty slot.

## Price-tag actions (October 26, 2026)

- Bare-tool heading, SKU and image stay fixed while battery/charger packages change. The image opens ProductURL, falling back to the internal product page.
- Battery-tool action rows contain Price Tag, Compare, Run Times, and cart icon + Add. Price Tag opens a printable US Letter showroom sheet. Gas-tool action rows also use Price Tag. The gas tag prints in US Letter landscape and shows a single unit price, a larger equipment photo, specs, and the quote service’s cash, credit card, and financing amounts for one unit at pickup. Other equipment retains the lower Inventory action. The upper-right inventory or availability action remains available on all cards.
- View All Promotions and Out-the-Door Price sit side by side below any financing offer. Both open the same builder with identical selections/payment options; View All Promotions opens the top, Out-the-Door Price jumps to the itemized quote. No separate View Details or Build & Buy card button.
- Component options wrap when necessary; do not hide choices in a horizontal scroller.

## Package price simplification (October 26, 2026)

- Use Base Price and Package Price without MSRP labels or a separate package-savings line. Compare the sum of bare-tool and selected-component MSRP with the current matching kit price (including active advertised promotions), or current separate-component total when no kit matches. Show one amount when equal; only cross out a higher, fully known combined MSRP.
- Center option rows with equal left/right insets and a subtle selected box border. Keep choices visible by wrapping.
- Default to the lowest-priced complete package with an active promotion when available; otherwise select the lowest-priced complete package or recommended battery/charger combination. A promotional default is selected immediately so its image banner, pricing and purchase actions agree.

## Battery series and kit itemization (October 26, 2026)

- Center bold series headings beside equally sized option text: AP / AR Series, PRO AP Series, 82BD Series, CORE Series and Chargers. One battery selection spans all battery rows. Empty rows are hidden; wrapping keeps all options visible.
- Button labels omit shared series prefixes only in the named row. A short Includes line describes multi-battery/charger quantities or required connection items.
- Package component quantities are locked to the package SKU. Itemized builder, cart and quote displays retain full names/SKUs. The package total stays authoritative and component splits never introduce additional charges. See battery-series-and-kit-lines.md for allocation and workbook fields.

## Centered price and option rows (October 26, 2026)

- Center Base Unit Price: and Package Price: beside their amounts with matching label/amount font sizes; retain room for a crossed-out regular price when discounted.
- Center bold battery/charger row headings, use the same 12px size for option names, and let buttons expand when fewer options are present.
- Keep equal responsive outside insets (up to 48px, approximately half an inch) and wrap larger option groups without hiding choices.

## Base-price emphasis and action colors (October 26, 2026)

- Enlarge the centered Base Unit Price label and amount together, targeting roughly two-thirds or more of the box width at typical card sizes. Scale text with its box width and allow sale comparisons to wrap.
- Use dark grey backgrounds with white text for View All Promotions and Out-the-Door Price; match the Save banner red gradient with white text for the cart Add action. Selected battery and charger buttons use light grey with a darker grey selected border. Keep the shared scope on shopping cards.

- Keep Base Unit Price vertical padding compact: 2px at each box edge and no additional button padding, retaining the enlarged centered text.

## Manufacturer base-price labels (October 26, 2026)

- Label base prices with the manufacturer name, such as STIHL Base Price: and YANMAR Base Price:, without MSRP terminology.
- Give the base price a solid manufacturer color: STIHL orange with dark text; Yanmar/Toro/Honda/RedMax red with white text; Greenworks green with dark text. Use a neutral pale background for unconfigured brands. The price uses the same contrasting text color as its label.
- Keep the same neutral unselected border and green selected border as the package box. Background color never indicates selection. Preserve compact padding and centered large text on tool/package cards.

- Use 2px borders on both tool and package boxes, retaining the green selected treatment. Package Price label and amounts use 16px text, below the responsive 20px–36px manufacturer Base Price.

## Equipment defaults (October 26, 2026)

- Battery equipment starts with a complete kit selected (active promotional kit preferred), or the recommended battery and charger when no kit exists. Customers can remove/change components; preserve their choices after initialization.
- Compact tractors start with loader only and R-4 tires where available. Explicit catalog filters still constrain defaults. Other equipment starts with the base unit; bags, mulch kits and other accessories are customer choices.
- Keep the bare/base price visible while the package or attachments change. Use a 55%/45% split for image/specs so the image gains about 24px on a typical desktop card, retaining aligned top/bottom edges.

## Compact tractor box parity (October 26, 2026)

- Compact tractor description and product image keep the bare-tractor identity (SA325BI for this family), while the SKU follows selected factory options and tires. Loader-only plus R-4 is the initial purchase selection where offered.
- Show separate Base Price and Package Price boxes using the approved battery card spacing, font sizes, manufacturer base background and selection borders. Package Price is above Factory Installed and Tires rows; the rows use bold left labels, equal insets, expanding buttons and grey selected choices. Preserve the tire guide and stock-unit locks.
- Clicking the tractor base box removes factory attachments by selecting the exact bare SKU. Option/tire changes and cart/builder links continue using exact selected catalog SKUs. Battery equipment markup, rules and module remain unchanged.

## Tractor correction details (October 26, 2026)

- SA325 starts with Loader and R-4 selected. Its description stays Yanmar SA325BI Compact Tractor; its SKU starts at SA325BI-L. The rebate, inventory and builder/cart links follow the selected configuration.
- Center the manufacturer Base Price text vertically. Use Factory Installed as the row heading. Tractor Inventory lists only the exact selected configuration, preserving store-level availability and locked stock selections. Battery inventory behavior remains unchanged.
- Use matching 18px tractor APR/term and monthly-payment text. Show (In lieu of customer rebate) after the expiration date only when the selected program's rebateCompatible flag is false.

- Place an underlined blue Guide disclosure immediately beside the Tires label, preserving the tire information popup.

## Tractor MSRP labeling (October 26, 2026)

- Keep the bare-tractor Base Price visible. Label the configured tractor reference amount Package MSRP: and show manufacturer MSRP before rebates or purchase discounts. Actual purchase/payment pricing remains in Out-the-Door Price and promotions.
- Preserve the fixed description as customers change options or tires; update the header SKU to the exact selected catalog configuration. Battery cards retain Package Price: and their approved behavior and layout.

- Do not show attachment-change messages such as Loader removed. Selection highlights, SKU and prices communicate configuration changes.

## RZ142 attachment package trial (October 26, 2026)

- STIHL RZ142 uses separate manufacturer Base Price and Package MSRP boxes, Attach and Access row labels, and a base-only default. Keep both option areas empty for now, even when compatible workbook rows exist. Options will be restored after the workbook labels are ready. Other equipment, battery and tractor layouts are unchanged.
- Match compatibility by explicit SKU/model before group flags, respecting explicit exclusions. Use current workbook MSRP for package reference totals; selling prices, required parts and quantity-linked cart rows continue to the builder and quote. No invented kit SKU is assigned.
- Requirements match their RequiredModel/SKU mapping, so the RZ142 bagger includes its mower boot kit once, rather than the other mower's blower. Required rows are included in totals and full cart/builder details. Catalog SortOrder and added/removed compatible rows drive the choices.
- The current exports classify mulch kit, LED lights, bagger and armrests as attachments, with no RZ142 accessories. Keep the workbook classification. Stock-unit selections retain their existing fixed-unit card flow.
- Use the existing RZ142.jpg photo for the known RZ14.jpg export typo. Module changes are scoped to this model; no manufacturer workbook bytes are modified.

## MS 362 C-M bar selection trial (October 26, 2026)

- Keep the approved purchase-box format and two option rows. For this model, replace Attach/Access with Std. Bar and Light Bar. Show only published active sizes, once per size in each row; leave absent choices empty. No safety/arborist chain selector yet.
- For duplicate sizes within a bar type, use the first active exact SKU by workbook SortOrder. Never merge SKU prices. Selected size updates the exact SKU, description, price, inventory, promotions, financing and builder/cart links. Fixed stock selections retain their existing flow.
- Preserve the battery and Yanmar compact modules, grid and card sizing. Missing data must retain its allotted space; no global rollout is included in this trial.

- Bar-size buttons stay only slightly wider than their labels (8px horizontal padding). Center each whole label/options line within the package box; additional choices stay compact and centered, wrapping centrally only when needed.

## Four rules across the shopping catalog (October 26, 2026)

- Apply the shared tags to all brands on Marketplace, Shop by Product, Shop by Brand and their filtered URLs. Battery power takes precedence, including battery chainsaws. STIHL battery chainsaws with multiple published bar sizes use four package dropdowns labeled AP Series, AllPro, Chargers, and Bar Size. The battery dropdowns share one selection. Changing the bar selects the exact tool SKU and retains compatible battery and charger choices. If compatibility is not published, retain empty Batteries/Chargers slots without inventing components.
- Only Yanmar Compact Tractors use the existing factory-installed/tire layout. Other non-battery chainsaws use centered Std. Bar / Light Bar sizes, once per row, selecting the first active workbook SKU per size/type. All remaining equipment uses Base Price / Package MSRP and empty Attach / Access rows.
- Preserve selected stock SKUs, stock identifiers, included equipment and checkout pricing. Stock chainsaw bar choices are locked. Generic cart actions retain the established item-type and stock handling.
- Use three columns on desktop above 1100px, two on smaller landscape/tablet screens, one at 850px and below. Preserve blank specification, warranty and financing spaces so absent data does not collapse a tag. Battery and Yanmar selection mechanics are unchanged.
- Earlier trial-only scope notes are superseded by this rollout. Generated SEO catalog pages retain their separate toolbar/template until migrated; filtered shopping URLs already use these four rules.

## Compact energy rows and optional finance (October 26, 2026)

- Outside the STIHL battery chainsaw dropdown layout, battery family buttons (AP Series / Pro AP Series, or 82BD / CORE as available) appear above one visible battery-model row. Family clicks only change the displayed choices; existing selected package contents remain until a model is clicked. Single-family tools use a heading or the available series button. Chargers heading sits above its single model row.
- Never wrap option rows or headings. Use compact button padding, retaining all choices; allow horizontal overflow only when a narrow card cannot fit the complete row.
- No eligible financing means no finance panel or reserved financing space; retain View All Promotions / Out-the-Door Price. This supersedes the previous reserved empty financing-window rule.

## Recommended battery series defaults (October 26, 2026)

- Initialize the visible series from the default kit battery or recommended battery. Preserve customer series browsing and component deselections after initialization.
- Greenworks selector labels are 82BD Series and Core Series, using published compatible batteries only. Series metadata and battery model prefixes resolve to the same families.
- The unit inventory feed may omit component SKUs. Only an explicit component inventory record overrides published component stock fields for sell-remaining eligibility; a missing record is not an explicit zero. Explicit zero stock still hides a sell-remaining-only battery.


## Equipment options in separate build tabs (October 29, 2026)

- Standard equipment price tags show Attachments (N Available) and Accessories (N Available) in the existing package box. These supersede the earlier blank Attach/Access rows. Empty groups show zero and are disabled. Battery, Yanmar compact, chainsaw bar, and fixed inventory configurations retain their established layouts.
- Each View button opens product-options.html (Build & Buy) directly in a new tab with noopener, preserving the marketplace tab. The requested Attachments or Accessories section opens and scrolls into view. There is no intermediate picker step.
- Customers select options directly on Build & Buy. Transfer item identities and quantities only; current rows and the quote service provide prices. Required companion items are included once and recalculate after edits.
- Numbered equipment-specific headings use SKU-Req1 / SKU-Qty1, continuing as needed. Compact SKUReq1 / SKUQty1 headings are accepted too. Equipment-specific slots take precedence over legacy RequiredSKU slots for that equipment; an explicit blank slot does not inherit an unrelated requirement.
- Builds launched through this picker use a tab-local cart and carry their configuration ID through builder, implements and checkout links. They do not replace the original marketplace cart or another unit's configuration. Existing ordinary cart and dealer-edit flows retain their storage behavior.
- Keep all three shopping entry routes on the same shared equipment module and card styles. The picker does not change browse filters, navigation, card column counts or the generated-page toolbar.

## Build & Buy attachment and accessory rows (October 30, 2026)

- Across every manufacturer, Attachments and Accessories each use one horizontal scrolling row with previous/next arrows, keyboard scrolling and touch scrolling. They do not expand into a multirow View All grid. Implements retain their existing category and View All controls.
- Opening a price-tag View link preserves the requested Attachments or Accessories panel during compact-layout enhancement.


## Build & Buy chainsaw bars (November 2, 2026)

- Non-battery chainsaws show Std. Bar and Light Bar rows under the equipment price, using active published family SKUs and the same first-by-SortOrder size choices as the shopping tags. The incoming exact SKU stays selected. STIHL battery chainsaws with multiple published sizes use one Bar Size row and carry compatible battery and charger selections to the next SKU.
- A bar change transfers quantity, delivery, payment preferences and compatible extras through the existing configuration migration, then reloads pricing for the selected SKU. Other cart packages remain intact. In-stock bar choices stay locked until Build to Order is selected.



## In-stock and orderable card alignment (November 4, 2026)

- Reserve the same 90px card header and 32px SKU/inventory row on every shopping tag, so View In-Stock does not move the image or price below adjacent cards.
- Stretch card bodies, purchase sections and price areas within each responsive grid row. Share the price and action tracks within each grid row so Price Tag, Compare, Run Times, and Add align when package options or financing differ. Show financing below the action row when available. Preserve compact option sizing and natural content growth.
- Keep this behavior scoped to #market-app and use the same stylesheet version on Marketplace, Shop by Product and Shop by Brand. Generated-page layouts outside #market-app remain unchanged.


## UTV equipment options (November 4, 2026)

- UTV and Utility Vehicle categories use Attach/Access equipment options regardless of PowerType, including battery-powered vehicles. Do not show handheld battery/charger selectors, sold-separately contents or Run Times on these tags. Preserve the published power type and stock identity.
- Match category/subcategory metadata rather than fixed models or SKUs; retain compatible option links and aligned card sections across all three shopping routes.


## Product use filters (November 5, 2026)

- John requested a dedicated products-only Use field, leaving Series and System intact. Show compact All Uses / Residential / Commercial pills beneath Subcategories where matching workbook values exist, on all three shopping routes and in the mobile controls.
- Filter exact SKU variants before choosing displayed pricing or comparison data. Preserve the Use selection as `use` in shared URLs and saved builder pages. Blank Use values stay visible under All Uses.

## Equipment image fit (November 6, 2026)

- John requested larger visible equipment inside the existing image boxes. Fit the image to the available area, reserving banner space only when present and retaining the view-count footer.
- Same-origin card images remove unused white/transparent outer margins for display, with a safety margin around the equipment. Keep the source files, full equipment proportions, card heights, specifications, and purchase layout intact. Preserve full-frame photos and external images.
- Apply the shared display fitting to Marketplace, Shop by Product, and Shop by Brand, including cards updated after selection changes.

## Published brand menu contrast (November 6, 2026)

- Published brand dropdowns use dark green links on their white panel, overriding the shared dark-menu white-link rule. Keep the top-level brand names white on green and preserve all menu destinations, page ordering, and keyboard behavior.

## Generated-page URL cleanup (November 6, 2026)

- Cart handoff cleanup and Clear must resolve history URLs against the actual page origin, even when the shared shopping template has a Marketplace base URL. Preserve the cart, saved page path, filters and optional anchor; remove only the transfer payload.

## Standard builder filter format (November 6, 2026)

- All generated equipment pages use centered top filter buttons with exactly one centered options row open at a time. Opening another group preserves selected filters; selected values remain available to clear even when combinations have no matches.
- Non-mower pages show controls backed by their published products: model, series, power, use, deck size, workbook B specifications and P package filters where applicable. Category/type controls appear only when the saved scope has multiple choices. All Models clears only model and series; Promos preserves other choices. Do not add mower-specific Residential/Commercial or deck controls to blowers without published values.
- Preserve the existing five-button mower row and normal Marketplace/Shop browse controls. Use the same builder behavior on Marketplace, Shop by Product and Shop by Brand templates; mobile puts these controls in the Filters drawer.

## Stock filter and header actions (November 7, 2026)

- Normally In Stock matches relevant exact SKU variants with positive QtyDanbury or QtyNewMilford, and units confirmed in stock by the inventory feed. Available to Order is the complementary group. Keep checkbox labels separate from descriptive inventory status text.
- Every price tag has a header stock action in the reserved SKU row: Check Stock opens the existing tool/package inventory window when no selectable serialized units exist; In-Stock (N) opens the serialized-unit chooser and always includes one. A selected unit keeps Build / Order to return to its orderable configuration. Keep the lower Inventory action and all existing selection/pricing safeguards.
- Apply identically to Marketplace, Shop by Product, Shop by Brand and generated pages using the shared template.

- Brand is the first sidebar section and Availability is second; both are non-collapsible and always show their choices, including in the mobile drawer. Online Purchase and workbook specification sections keep their existing expandable behavior.

## Selected stock and component browsing (November 7, 2026)

- Check Stock and Inventory show the current tool and selected battery/charger quantities only. Bare-tool selection omits battery/charger columns. One name line sits above a compact location table, with one text link per store. Keep the exact selected package/stock identity and existing text-confirmation workflow. Do not list all compatible alternatives in this dialog.
- Battery and Charger browse buttons are separate from the equipment Power Type filter. They switch to standalone component products, with the relevant series row immediately underneath, and Tools returns to the previous equipment filters. Preserve component browse mode and series in shared URLs. Multi-system chargers can appear under each published compatible system.
- Tool Series follows workbook Series; battery tools without Series use their published System field. Choosing Battery power opens those tool series without switching to component shopping. Component sources come from all published brands, and standalone cart entries retain battery/charger item types. Missing series or component data is not invented.
- Runtime sidebar initialization upgrades older template details into the always-open Brand/Availability sections. This also covers generated pages temporarily using an older cached shopping template.

## Stock confirmation contacts (November 7, 2026)

- Check Stock/Inventory uses one selected tool–battery–charger heading, including selected component quantities, followed by compact store rows. Each row offers Text to Confirm and Email to Confirm using the published location contacts. Both drafts identify that store and include only the current selection’s names, SKUs and quantities. Do not send messages automatically or list all compatible alternatives. The former per-component status matrix is removed from this popup; serialized inventory selection remains unchanged.

## Stock availability labels (November 7, 2026)

- Preserve In-Stock (N), including one, for selectable serialized Inventory-tab units and Build / Order for returning from a selected stock unit. Without serialized units, the selected displayed tool/configuration shows Stocked when QtyDanbury or QtyNewMilford is positive; otherwise show Check Availability. Do not infer tool stock from a different family variant or a selected battery/charger.
- The compact confirmation window repeats Stocked or Check Availability as its heading, with a short explanatory sentence and the selected equipment names. Keep both store confirmation rows and prefilled text/email drafts.
## Identical manufacturer and category-heading controls (November 7, 2026)

- A selected category uses the same centered controls from Marketplace, Shop by Product category headings, Shop by Brand and generated manufacturer pages. On non-mower category pages, replace generic Type/Model menus with direct published subcategory buttons beside All Models, followed by applicable Series, Power Type and other workbook controls. All Models clears subcategory/model/series while retaining other selections. Open only one options row below the main buttons.
- Mower category pages retain the approved Residential, Commercial, Series, Deck Size and Power Type controls, with applicable direct subcategory buttons and All Models. Category scope and brand filters constrain every choice. The unfiltered category/brand browse home remains intact.
- Equipment pages have one Batteries & Chargers entry. It opens the existing component shopping view, whose first row has Batteries, Chargers and Return to Tools; the selected component type has its own series row underneath. Preserve the previous tool category and filters on return.

## Compact shopping help and category controls (November 7, 2026)

- Above Filter Products, show a compact Need help choosing? button instead of the full-width help row. Its dialog asks about property, use, budget and priorities, lets the visitor select a published store and text/email, and opens a prefilled draft with the question and a clean filtered equipment URL. Keep a jump to the current comparison when one exists. No messages are sent by the website.
- Availability has one Stocked checkbox combining positive QtyDanbury/QtyNewMilford and in-stock inventory data. Unchecked shows all. Accept old Normally In Stock links as Stocked; old Available to Order links no longer restrict results. Price-tag labels retain the detailed distinctions.
- After selecting a main category, every route/generated page uses All Models, actual subcategory names as individual buttons, Power Type, Series, Batteries & Chargers, then Promos. There is no Type, Subcategories or Model group. Open group options in one second row, retaining other selections and workbook series order. Keep applicable Use, Deck and workbook specification/package filters so existing choices remain usable. Mower pages follow this same category format.

## Separate help card and subcategory power choices (November 7, 2026)

- Need help choosing? is a separate card immediately above Filter Products, with a visible gap and its own rounded border. Keep the desktop filter column sticky and the help card above the mobile filter drawer.
- Category pages do not have a top-level Power Type button. Selecting a named subcategory opens its available power choices below the main row. Clicking that subcategory again reopens power choices; All Models clears subcategory, series/model and power and shows all power choices. Other chosen filters remain. Battery power can lead into series choices.
- Label the series group Battery Series when its published values are battery System choices; keep Series for equipment/model series such as Toro and Yanmar. Retain exact workbook values and ordering.

## First-result image priority (November 7, 2026)

- The first current result image loads eagerly with high fetch priority; other product-card images remain lazy. All card images use asynchronous decoding. Recompute the first result after filtering without changing source images, crop/fit behavior, card dimensions, pricing or stock controls. This is a loading-policy improvement, not a measured Core Web Vitals result.

## Shopping startup work (November 7, 2026)

- Reuse scope analysis and group definitions only within a compact-filter render; recompute on each render after state/row changes. Do not rebuild unchanged filter markup. Preserve selection, option order, one open row and all three entry routes.
- Navigation and shopping share one in-flight version of the same public catalog URL and its JSON decode. Keep active-brand filtering, published-page links, standalone fallbacks and failure retry. This reduces duplicate startup work without changing catalog data or analytics.

## First card paint (November 7, 2026)

- Start inventory loading alongside independent finance/component startup work, but retain the stock-readiness gate before interactive cards. Preserve all-brand inventory coverage and stock authority.
- Render equipment cards in batches of six, yielding between batches. Keep exact order, selections and the stale-render cancellation guard. Counts and comparison reflect the full filtered result, even while later cards are being appended.

## Responsive card images and logo space (November 7, 2026)

- Reserve the embedded 200 × 61 dealer logo’s intrinsic dimensions in all shopping headers. Keep its existing CSS constraints and appearance.
- The four PageSpeed-flagged STIHL blower pictures use generated WebP card copies at 320 and up to 640 pixels, with srcset/sizes. Keep originals and product/detail links unchanged; unlisted images use their existing source. Trim only white/transparent outer margins using the existing card-fit rule and a safety border; preserve equipment proportions, image priority, margin fitting and original-image fallback.
- Run `python scripts/build-responsive-images.py` with Pillow installed after updating any source listed in `data/responsive-image-sources.json`; commit the updated runtime manifest and copies together. Add more source paths there to extend coverage. Source hashes keep copy URLs immutable.
- Use `scripts/Trace-Webpage-Performance.ps1` on Windows with Chrome and Node installed to record a local Lighthouse report plus trace. That report is diagnostic and is not the Google-hosted score.

## Trace-driven startup (November 7, 2026)

- Show static header/navigation during loading, keeping interactive controls gated. Place the loading notice below navigation in the shell. Generated no-JavaScript information stays readable.
- Resolve unversioned catalog requests to the same-origin, same-path preload version. Explicit versions and other URLs stay distinct.
- Defer offscreen generated-page information layout with content-visibility:auto; keep all server text, comparison anchors and structured data.

## Stable header during startup (November 7, 2026)

- Render the Dealer Portal link and its desktop/mobile positioning before scripts execute. The standalone installer remains a fallback for other pages. Shared-shell replacement retains one portal node.
- Include the approved compact navigation spacing in the initial styles; its asynchronous enhancement stylesheet must not change navigation geometry. Reserve the scrollbar gutter so results appearing cannot change line wrapping on browsers with classic scrollbars.

## Mobile card startup (November 7, 2026)

- Begin all configured brand stock requests before waiting for the combined catalog or location rows. Keep the inventory readiness gate and existing failure handling before interactive cards appear.
- At widths up to 760px render one card initially, then append remaining cards in batches of six with the existing yield and stale-render guard. Full counts and comparison scope are unchanged. Keep aria-busy true until all batches finish, including result sets smaller than six.
