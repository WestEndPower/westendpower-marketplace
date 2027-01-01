(() => {
 'use strict';

 const Kit = window.WEPKitComponents;
 const tools = window.WEPBuildBuy;
 const clean = value => String(value ?? '').trim();
 const esc = value => clean(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
 })[char]);
 const key = Kit.key;
 const format = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
 const electricityRate = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 4});
 const efficiency = new Intl.NumberFormat('en-US', {style: 'percent', maximumFractionDigits: 2});
 const money = value => value > 0 ? format.format(value) : 'Confirm price';
 const catalogPrice = row => ({amount: Kit.current(row), msrp: Kit.amount(row.MSRP), onSale: Kit.activeSale(row) !== null});
 const isKit = row => /kit|package/i.test(clean(row?.ProductType));
 const isBattery = row => /battery/i.test(clean(row?.PowerType));
 const isGas = row => /\b(?:gas|gasoline|petrol)\b/i.test(clean(row?.PowerType));
 const componentName = row => clean(row.Model || row.BatteryID || row.ChargerID || row.ChargerName || row.Description);
 const kitFields = {Battery: 'batteries', Charger: 'chargers', Attachment: 'attachments', Accessory: 'accessories', Part: 'parts'};
 const enabled = row => !clean(row.Active) || /^(T|TRUE|YES|Y|1|X)$/i.test(clean(row.Active));

 async function loadTable(root, name, required = false) {
  const response = await fetch(root + name + '.csv', {cache: 'no-cache'});
  if (response.status === 404 && !required) return [];
  if (!response.ok) throw Error('Catalog data could not be loaded. Refresh to try again.');
  return tools.parseCSV(await response.text());
 }

 function packageParts(definition, catalog) {
  const parts = [];
  for (const [type, table] of Object.entries(kitFields)) {
   for (const field of Object.keys(definition)) {
    const slot = field.match(new RegExp('^' + type + 'SKU(\\d+)$'))?.[1];
    if (!slot || !clean(definition[field])) continue;
    const row = catalog[table].find(item => key(item.SKU) === key(definition[field]));
    const qty = Number(clean(definition[type + 'Qty' + slot]) || 1);
    if (!row || !Number.isInteger(qty) || qty < 1) return null;
    parts.push({type, row, qty});
   }
  }
  return parts;
 }

 function recommendation(records, type, rows) {
  const normalize = type === 'Battery' ? tools.batteryKey : key;
  const record = records.find(row => clean(row['Recommended' + type + 'ID1']));
  if (!record) return null;
  const id = normalize(record['Recommended' + type + 'ID1']);
  const row = rows.find(item => [item[type + 'ID'], item.Model, item.SKU].some(value => normalize(value) === id));
  const qty = Number(clean(record['Recommended' + type + 'Qty1']) || 1);
  return row && Number.isInteger(qty) && qty > 0 ? {type, row, qty} : null;
 }

 function selectedEnergy(value, ctx) {
  const parts = [];
  try {
   for (const option of JSON.parse(value)) {
    const type = option.type === 'battery' ? 'Battery' : option.type === 'charger' ? 'Charger' : '';
    if (!type) continue;
    const row = (type === 'Battery' ? ctx.batteries : ctx.chargers).find(item => key(item.SKU) === key(option.sku));
    if (!row || !Number.isInteger(option.quantity) || option.quantity < 1 || option.quantity > 99 ||
     parts.some(part => part.type === type && key(part.row.SKU) === key(option.sku))) return null;
    parts.push({type, row, qty: option.quantity});
   }
  } catch {
   return null;
  }
  return parts.length ? parts : null;
 }

 function configuration(product, selected, versions, catalog, cardOptions) {
  const tool = !isKit(product) ? product : versions.find(row => !isKit(row));
  const kits = versions.filter(row => isKit(row)).map(row => {
   const definition = catalog.packages.find(item => enabled(item) && key(item.ParentSKU) === key(row.SKU));
   return {row, parts: definition ? packageParts(definition, catalog) : null};
  });
  const complete = kits.filter(kit => ['Battery', 'Charger'].every(type => kit.parts?.some(part => part.type === type)));
  complete.sort((a, b) => {
   const promo = kit => Number(Kit.current(kit.row) > 0 && Kit.current(kit.row) < Kit.amount(kit.row.MSRP));
   return promo(b) - promo(a) || (Kit.current(a.row) || Infinity) - (Kit.current(b.row) || Infinity);
  });
  const published = kits.find(kit => key(kit.row.SKU) === key(selected.SKU)) || complete[0] || kits[0];
  const source = tool || product;
  let ctx = tools.context(source, catalog.runtime, catalog.batteries, catalog.chargers);
  if (!ctx.records.length && published && key(published.row.SKU) !== key(source.SKU)) {
   ctx = tools.context(published.row, catalog.runtime, catalog.batteries, catalog.chargers);
  }
  if (published && !cardOptions) {
   return {tool, ctx, parts: published.parts || [], packagePrice: catalogPrice(published.row), packageNote: published.parts?.length ? '' : 'See store for package contents.'};
  }

  const energy = cardOptions ? selectedEnergy(cardOptions, ctx) : [
   recommendation(ctx.records, 'Battery', catalog.batteries),
   recommendation(ctx.records, 'Charger', catalog.chargers)
  ];
  if (!energy || !energy.every(Boolean)) {
   return {tool, ctx, parts: [], packagePrice: null,
    packageNote: cardOptions ? 'Confirm the selected battery and charger with the store.' : 'Ask us for the recommended battery and charger.'};
  }

  const parts = [...energy];
  let verified = true;
  try {
   parts.push(...Kit.required(source, energy.filter(part => part.type === 'Battery'), catalog.requirements, catalog).map(part => ({
    ...part, type: part.type[0].toUpperCase() + part.type.slice(1)
   })));
  } catch {
   verified = false;
  }
  const items = [{row: source, qty: 1}, ...parts].map(({row, qty}) => ({...catalogPrice(row), qty}));
  const sum = field => items.every(item => item[field] > 0)
   ? items.reduce((total, item) => total + Math.round(item[field] * item.qty * 100), 0) / 100
   : null;
  const packagePrice = verified
   ? {amount: sum('amount'), msrp: sum('msrp'), onSale: items.some(item => item.onSale)}
   : null;
  return {tool, ctx, parts, packagePrice,
   packageNote: verified ? '' : 'Ask us to confirm the required connection equipment.'};
 }

 function distinctComponents(options, included) {
  return [...new Map([...options, ...included].map(row => [key(row.SKU), row])).values()];
 }

 function optionsMarkup(ctx, parts) {
  const included = new Set(parts.map(part => key(part.row.SKU)));
  const batteries = distinctComponents(ctx.batteries, parts.filter(part => part.type === 'Battery').map(part => part.row));
  const minimums = new Map(batteries.map(row => [row, tools.runtimeRange(ctx, row).min ?? Infinity]));
  batteries.sort((a, b) => minimums.get(a) - minimums.get(b) || componentName(a).localeCompare(componentName(b)));
  const chargers = distinctComponents(ctx.chargers, parts.filter(part => part.type === 'Charger').map(part => part.row));
  if (!batteries.length && !chargers.length) return '';
  const isIncluded = row => included.has(key(row.SKU));
  const runtime = row => tools.runtimeText(ctx, row).replace(/ min$/, '') || '—';
  const assumptions = new Set();
  const cost = row => {
   const estimate = tools.estimate(row);
   if (!estimate) return '—';
   assumptions.add(format.format(estimate.rate) + '/kWh and ' + Math.round(estimate.efficiency * 100) + '% charging efficiency');
   return estimate.cost < .01 ? '&lt;$0.01' : format.format(estimate.cost);
  };

  const chargerHeaders = chargers.map(row => '<th scope="col">' +
   esc(componentName(row)) + '<small>' + money(Kit.current(row)) + '</small></th>').join('');
  const rows = batteries.map(row => '<tr' + (isIncluded(row) ? ' class="included"' : '') + '><th scope="row">' +
   esc(componentName(row)) + '</th><td>' + runtime(row) + '</td>' +
   chargers.map(charger => '<td' + (isIncluded(charger) ? ' class="included"' : '') +
    '>' + (tools.chargeTime(row, charger)?.b || '—') + '</td>').join('') + '<td>' + cost(row) +
   '</td><td class="battery-price">' + money(Kit.current(row)) + '</td></tr>').join('');
  const note = assumptions.size === 1 ? ' Cost to charge uses ' + [...assumptions][0] + '.' :
   assumptions.size > 1 ? ' Charging costs use the catalog electricity rate and efficiency for each battery.' : '';
  const hasShading = batteries.some(isIncluded) || chargers.some(isIncluded);
  const density = batteries.length > 10 || chargers.length > 5 ? ' options-compact' : '';
  return '<section class="options' + density + '"><h2>Battery &amp; charger options</h2>' +
   '<p>Estimated run and full-charge times in minutes.' + (hasShading ? ' Gray shows the package components.' : '') + '</p>' +
   '<div class="table-wrap"><table><thead><tr><th scope="col">Battery</th><th scope="col">Run time<small>per battery</small></th>' +
   chargerHeaders + '<th scope="col">Cost to<small>charge</small></th><th scope="col">Price</th></tr></thead><tbody>' +
   rows + '</tbody></table></div><p class="notes">Prices and charging costs are per item. — = no published figure.' +
   (note ? ' ' + esc(note) : '') + '</p></section>';
 }

 function priceBox(label, price, notes, cssClass = '', action = '', included = '') {
  const sale = price?.onSale && price.amount > 0;
  const showSaleMsrp = sale && price.msrp > price.amount;
  const msrpAmount = money(price?.msrp);
  let msrp = '';
  if (showSaleMsrp) msrp = '<span class="price-msrp">MSRP <del>' + msrpAmount + '</del></span>';
  else if (price?.showMsrp && price.msrp > 0) {
   msrp = '<span class="price-msrp">MSRP' + (price.amount === price.msrp ? '' : ' ' + msrpAmount) + '</span>';
  }
  const copy = '<h2>' + esc(label) + '</h2><div class="price-values' +
   (sale ? ' on-sale' : '') + '"><strong>' + (price?.contactUrl ? '<a href="' + esc(price.contactUrl) + '">Contact Us</a>' : money(price?.amount)) + '</strong>' + msrp + '</div>' +
   (included ? '<p class="included-equipment">' + esc(included) + '</p>' : '') +
   notes.filter(Boolean).map(note => '<p>' + esc(note) + '</p>').join('');
  return '<section class="price ' + cssClass + '">' +
   (action ? '<div>' + copy + '</div>' + action : copy) + '</section>';
 }

 function safeImage(value) {
  if (!clean(value)) return '';
  try {
   const url = new URL(value, location.href);
   return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch {
   return '';
  }
 }

 function renderTag(product, selected, versions, catalog, cardOptions) {
  const configured = configuration(product, selected, versions, catalog, cardOptions);
  const identity = configured.tool || product;
  const label = clean(identity.Model || identity.Description) || identity.SKU;
  const description = clean(identity.Description);
  const specs = Array.from({length: 20}, (_, i) => i + 1)
   .filter(i => clean(identity['SpecLabel' + i]) && clean(identity['SpecValue' + i]))
   .slice(0, 4).map(i => clean(identity['SpecValue' + i]));
  const image = safeImage(identity.ImageURL);
  const standalone = configured.tool
   ? priceBox('Tool only', catalogPrice(configured.tool), ['Battery and charger sold separately']) : '';
  const secondary = priceBox('Package', configured.packagePrice, [
   configured.tool && configured.parts.length ? 'Includes the tool' : '',
   configured.parts.map(part => part.qty + ' × ' + componentName(part.row)).join(' · '),
   configured.packageNote
  ], 'package');
  return '<header class="store"><span>WEST END POWER EQUIPMENT</span><small>NEW MILFORD / DANBURY</small></header>' +
   '<section class="product"><div><span class="brand">' + esc(identity.BrandID) + '</span><h1>' + esc(label) + '</h1>' +
   (description && description !== label ? '<p class="description">' + esc(description) + '</p>' : '') +
   (specs.length ? '<p>' + esc(specs.join(' / ')) + '</p>' : '') +
   '<p>SKU ' + esc(identity.SKU) + '</p></div>' + (image ? '<img alt="' + esc(label) + '" src="' + esc(image) + '">' : '') +
   '</section><div class="price-grid">' + standalone + secondary + '</div>' +
   optionsMarkup(configured.ctx, configured.parts) +
   '<footer><span>Prices before tax</span><span>westendpower.com</span></footer>';
 }

 function modelQr(product, profile, makeQr, offers) {
  const url = new URL('https://westendpower.github.io/westendpower-marketplace/product-options.html');
  const returnUrl = new URL('shop-by-product.html', url);
  if (clean(product.Category)) returnUrl.searchParams.set('category', clean(product.Category));
  returnUrl.searchParams.set('brand', profile.id);
  url.search = new URLSearchParams({brand: profile.id, sku: product.SKU, return: returnUrl.pathname + returnUrl.search});
  if (offers.unitRef) url.searchParams.set('unit', offers.unitRef);
  else if (offers.inventoryId) url.searchParams.set('inventoryId', offers.inventoryId);
  else if (offers.orderable) url.searchParams.set('stockChoice', 'orderable');
  let svg = '';
  if (makeQr) {
   const qr = makeQr(0, 'M');
   qr.addData(offers.implementUrl || url.href);
   qr.make();
   svg = qr.createSvgTag({cellSize: 1, margin: 4, scalable: true});
  }
  const label = 'Buy & Build ' + (clean(product.Model) || product.SKU);
  return '<a class="gas-model-qr" href="' + esc(offers.implementUrl || url.href) + '" target="_blank" rel="noopener" aria-label="' + esc(label) + '">' +
   (svg || 'Buy &amp; Build') + '</a>';
 }

 function unitChooser(app, product, choices) {
  const choiceLink = (name, detail, param, value) => {
   const url = new URL(location.href);
   for (const field of ['unit', 'inventoryId', 'stockChoice']) url.searchParams.delete(field);
   url.searchParams.set(param, value);
   return '<a href="' + esc(url.href) + '"><strong>' + esc(name) + '</strong>' +
    (detail ? '<small>' + esc(detail) + '</small>' : '') + '</a>';
  };
  const stockLinks = choices.map((unit, index) => {
   const name = 'In-stock unit' + (choices.length > 1 ? ' ' + (index + 1) : '');
   const suffix = unit.serialized ? clean(unit.selectionId).slice(-4) : '';
   const detail = [clean(unit.store), suffix ? 'Unit ending ' + suffix : ''].filter(Boolean).join(' · ');
   return choiceLink(name, detail, unit.unitRef ? 'unit' : 'inventoryId', unit.unitRef || unit.selectionId);
  });
  const title = 'Choose a unit to print';
  app.innerHTML = '<button type="button" class="unit-chooser-reopen">' + title + '</button>' +
   '<dialog class="unit-chooser" aria-labelledby="unit-chooser-title"><h1 id="unit-chooser-title">' + title + '</h1>' +
   '<p>' + esc(clean(product.Description) || clean(product.Model) || product.SKU) + '</p>' +
   '<div class="unit-chooser-options">' + stockLinks.join('') + choiceLink('Order a unit', '', 'stockChoice', 'orderable') + '</div>' +
   '<form method="dialog"><button type="submit">Cancel</button></form></dialog>';
  const dialog = app.querySelector('dialog');
  app.querySelector('.unit-chooser-reopen').addEventListener('click', () => dialog.showModal());
  dialog.showModal();
 }

 function fitGasTitle(title) {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return;
  context.font = 'bold 56px Arial';
  const width = context.measureText(title.textContent).width;
  if (width > 0) title.style.setProperty('--gas-title-fit', (99.5 * 56 / width) + 'cqi');
 }

 function equipmentBatteryDetails(product, specs) {
  if (!isBattery(product)) return {};
  const energy = specs.find(({label, value}) => /^battery energy\b/i.test(label) && /kwh\b/i.test(label + ' ' + value));
  const recharge = specs.find(({label}) => /^recharge\b/i.test(label));
  const charge = energy && tools.estimate({
   SpecLabel1: energy.label, SpecValue1: energy.value,
   ElectricityRatePerKWh: product.ElectricityRatePerKWh, ChargingEfficiency: product.ChargingEfficiency
  });
  const builtIn = key(product.BrandID) === 'STIHL' && /^(?:AZA|RZA)\s*\d/i.test(clean(product.Model));
  const included = charge && recharge ? charge.kwh + ' kWh ' + (builtIn ? 'built-in ' : '') + 'battery and charger included' : '';
  return {charge, recharge, included};
 }

 function hasRuntime(selected, versions, runtime) {
  const base = isKit(selected) ? versions.find(row => !isKit(row)) : null;
  return [selected, base].filter(Boolean).some(row => tools.context(row, runtime, [], []).records.length > 0);
 }

 function equipmentTag(product, profile, makeQr, offers) {
  const description = clean(product.Description) || clean(product.Model) || product.SKU;
  const prefix = [profile.name, profile.id].find(brand => description.toUpperCase().startsWith(brand.toUpperCase() + ' '));
  const title = prefix ? description.slice(prefix.length).trim() : description;
  const image = safeImage(product.ImageURL);
  const sale = Kit.activeSale(product), msrp = Kit.amount(product.MSRP);
  const msrpOnly = offers.dealerSpecial === true ||
   (Boolean(offers.inventoryId || offers.unitRef) && offers.dealerSpecial !== false);
  const amount = msrpOnly ? msrp : (sale ?? msrp);
  const sourceLabel = offers.implementUrl ? '' : offers.error && !offers.orderable ? '' : offers.inventoryId ? 'In Stock' : 'Special Order';
  const stockLabel = [sourceLabel, offers.store].filter(Boolean).join(' · ');
  const specs = Array.from({length: 20}, (_, i) => i + 1).flatMap(i => {
   const label = clean(product['SpecLabel' + i]), value = clean(product['SpecValue' + i]);
   return label && value ? [{label, value}] : [];
  });
  const {charge, recharge, included} = equipmentBatteryDetails(product, specs);
  const displayedSpecs = specs.filter(spec => spec !== recharge).slice(0, 6);
  if (recharge) displayedSpecs.push(recharge);
  if (charge) displayedSpecs.push({label: 'Estimated Cost to Charge', value: format.format(charge.cost) + ' per full charge'});
  const specMarkup = displayedSpecs.map(({label, value}) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join('');
  const chargeNote = charge ? '<p class="charge-estimate-note">' + esc(charge.kwh + ' kWh ÷ ' +
   efficiency.format(charge.efficiency) + ' charging efficiency × ' + electricityRate.format(charge.rate) +
   '/kWh. Actual cost varies.') + '</p>' : '';
  return '<header class="store"><span>WEST END POWER EQUIPMENT</span><small>NEW MILFORD / DANBURY</small></header>' +
   '<section class="product gas-product"><div><span class="brand">' + esc(profile.name) + '</span><h1>' + esc(title) +
   '</h1><p>SKU ' + esc(product.SKU) + (stockLabel ? ' · <strong>' + esc(stockLabel) + '</strong>' : '') + '</p></div></section>' +
   '<div class="gas-details"><div class="gas-photo">' +
   (image ? '<img alt="' + esc(title) + '" src="' + esc(image) + '">' : '') +
   (offers.photoNote ? '<span>' + esc(offers.photoNote) + '</span>' : '') +
   '<span class="gas-no-photo" hidden>Product photo unavailable</span></div><div class="gas-specs">' +
   priceBox(msrpOnly ? 'MSRP' : 'Unit price', {amount, msrp, onSale: !msrpOnly && sale !== null && amount < msrp, showMsrp: !msrpOnly, contactUrl: offers.contactUrl},
    ['Before tax and any applicable setup or freight'], 'gas-unit-price', modelQr(product, profile, makeQr, offers), included) +
   (specMarkup ? '<dl aria-label="Equipment specifications">' + specMarkup + '</dl>' : '') + chargeNote + '</div></div>' +
   '<section class="gas-payments" aria-live="polite">' + paymentMarkup(product, profile.id, offers) + '</section>' +
   '<footer><span>West End Power Equipment</span><span>westendpower.com</span></footer>';
 }

 function paymentMarkup(product, brand, offers) {
  if (offers.contactUrl) return '<h2>Payment options</h2><p><a href="' + esc(offers.contactUrl) + '">Contact Us</a></p>';
  const url = new URL('product-options.html', location.href);
  url.search = new URLSearchParams({brand, sku: product.SKU, quantity: '1'});
  if (offers.unitRef) url.searchParams.set('unit', offers.unitRef);
  else if (offers.inventoryId) url.searchParams.set('inventoryId', offers.inventoryId);
  else if (offers.inventoryId === '') url.searchParams.set('stockChoice', 'orderable');
  url.hash = 'wep-open-payment-options';
  const stockPricing = Boolean(offers.inventoryId || offers.unitRef || offers.dealerSpecial);
  const {cash, credit, finance} = stockPricing ? {} : offers;
  const complete = '<span class="gas-payment-caption">Out-the-door price</span>';
  const card = (method, label, value, details) => '<a class="gas-payment-card gas-payment-' + method + '" href="' + esc(offers.implementUrl || url.href) +
   '" target="_blank" rel="noopener"><h3>' + esc(label) + '</h3>' +
   (value ? '<strong>' + value + '</strong>' : '') + details +
   '<span class="gas-payment-link" aria-hidden="true">Open Build &amp; Buy ↗</span></a>';
  const cardTotal = quote => quote ? format.format(quote.total) : '';
  const retry = '<span class="gas-payment-caption">' +
   (stockPricing || offers.implementUrl ? 'See price in Build &amp; Buy' : 'Confirm with store') + '</span>';
  const methodCards = card('cash', 'Cash / Bank Check', cardTotal(cash), cash ? complete : retry) +
   card('credit', 'Credit Card', cardTotal(credit), credit ? complete : retry);
  let financeCard = card('finance', 'Financing', '', offers.financeUnavailable
   ? '<span class="gas-payment-caption">No eligible offer currently listed</span>' : retry);
  let financingTerms = '';
  if (finance) {
   const {quote, plan, freightPending} = finance, program = plan.program;
   const expiration = window.WestEndPayments.programExpirationLabel(program).replace(/^Expires /, 'Ends ');
   financeCard = '<a class="gas-payment-card gas-payment-finance" href="' + esc(offers.implementUrl || url.href) +
    '" target="_blank" rel="noopener" title="Review financing in Build &amp; Buy"><h3>' +
    Number(program.APR).toFixed(2) + '% APR · ' + Number(program.TermMonths) + ' months<sup>*</sup></h3><strong>' +
    format.format(plan.monthlyPayment) + '<small> / month est.</small></strong>' +
    (expiration ? '<span>' + esc(expiration) + '</span>' : '') + '</a>';
   const lender = clean(program.Lender);
   const amounts = [freightPending ? 'Excludes factory freight pending confirmation' :
    'Financing out the door ' + format.format(quote.total), format.format(plan.requiredDown) + ' down'];
   if (plan.applicationFee) amounts.push(format.format(plan.applicationFee) + ' fee financed');
   const terms = [program.Disclaimer, program.Disclosure, program.Requirements, program.Terms].map(clean).filter(Boolean);
   financingTerms = '<p class="gas-payment-note">* ' + esc([amounts.join(' · ') + '.', lender ? lender.replace(/\.$/, '') + '.' : '', 'Subject to credit approval.',
    /^(F|FALSE|NO|N|0)$/i.test(clean(program.RebateCompatible)) ? 'Financing is in lieu of customer rebates.' : '', ...new Set(terms)].filter(Boolean).join(' ')) + '</p>';
  }
  return '<h2>Payment options</h2><p>One unit · Pickup in New Milford</p>' +
   (offers.error ? '<p>' + esc(offers.error) + '</p>' : '') +
   '<div class="gas-payment-grid">' + methodCards + financeCard + '</div>' + financingTerms;
 }

 async function init() {
  const app = document.getElementById('showroom-tag');
  const print = document.getElementById('print-tag');
  try {
   const params = new URLSearchParams(location.search);
   const brand = window.WESTEND_BRANDS[key(params.get('brand'))];
   if (!brand) throw Error('Choose a unit in the marketplace to open its price tag.');
   const implement = brand.id === 'YANMAR' && params.get('implement') === '1';
   if (implement) await import('./implement-finder-rules.js');
   const products = (await loadTable(brand.dataRoot, implement ? 'attachments' : 'products', true))
    .filter(implement ? window.WEPImplementFinder.isImplement : Kit.active);
   const product = products.find(row => key(row.SKU) === key(params.get('sku')));
   if (!product) throw Error('This unit is unavailable in the published catalog.');
   const dealerSpecial=params.get('dealerSpecial')==='1';
   const battery = isBattery(product);
   if (!implement && !dealerSpecial && !battery && !isGas(product)) throw Error('Showroom price tags are available for battery and gas tools.');
   const versions = battery && !dealerSpecial ? tools.versions(products, product) : [];
   const selected = versions.find(row => key(row.SKU) === key(params.get('selected'))) || product;
   const runtime = battery && !dealerSpecial ? await loadTable(brand.dataRoot, 'compatibility-runtime') : [];
   app.dataset.brand = brand.id;
   document.title = (clean(selected.Model) || selected.SKU) + ' | Showroom Price Tag';
   if (implement) {
    const finder = new URL('implements.html', location.href);
    const values = new URLSearchParams(params.get('return') || '');
    const rules = window.WEPImplementFinder;
    for (const field of [...Object.keys(rules.labels), 'category', 'fullWidth']) {
     const value = values.get(field);
     if (value) finder.searchParams.set(field, value);
    }
    finder.searchParams.set('sku', product.SKU);
    finder.hash = 'implement-' + product.SKU;
    const photo = rules.photo(product) || rules.categoryImage(product);
    const payable = (Kit.activeSale(product) ?? Kit.amount(product.MSRP)) > 0;
    const contact = new URL(finder);
    contact.searchParams.set('contact', '1');
    const qr = await import('./vendor/qrcode-generator.js').catch(() => null);
    const paymentOptions = payable ? await window.WEPShowroomPayments.load(product, params, AbortSignal.timeout(12000), {implement: true, orderable: true}) : {};
    app.classList.add('gas-sheet');
    app.innerHTML = equipmentTag({...product, ImageURL:photo}, brand, qr?.default, {
     ...paymentOptions,
     implementUrl: payable ? finder.href : contact.href,
     contactUrl: payable ? '' : contact.href,
     photoNote: !rules.photo(product) && photo ? 'Category photo' : ''
    });
    const title = app.querySelector('.gas-product h1');
    if (title) fitGasTitle(title);
   } else if (dealerSpecial || !battery || !hasRuntime(selected, versions, runtime)) {
    app.classList.add('gas-sheet');
    const signal = AbortSignal.timeout(25000);
    const timedOut = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), {once: true}));
    const payments = window.WEPShowroomPayments;
    const pricing = payments.source(selected, params).then(selection =>
     selection.choices ? selection : dealerSpecial ? {dealerSpecial, inventoryId:selection.stock?.selectionId ?? '', unitRef:selection.stock?.unitRef, store:selection.stock?.store, orderable:selection.orderable} : payments.load(selected, params, signal, selection));
    const [qr, offers] = await Promise.all([
     import('./vendor/qrcode-generator.js').catch(() => null),
     Promise.race([pricing, timedOut]).catch(error => ({
      dealerSpecial,
      unitRef: params.get('unit'),
      inventoryId: params.get('inventoryId') || undefined,
      orderable: params.get('stockChoice') === 'orderable',
      error: error.name === 'TimeoutError' ? 'Current pricing took too long to confirm.' : error.message
     }))
    ]);
    if (offers.choices) {
     unitChooser(app, selected, offers.choices);
     return;
    }
    app.innerHTML = equipmentTag(selected, brand, qr?.default, offers);
    const title = app.querySelector('.gas-product h1');
    if (title) fitGasTitle(title);
   } else {
    const names = {packages: 'packages', requirements: 'battery-requirements',
     ...Object.fromEntries(Object.values(kitFields).map(table => [table, table]))};
    const catalog = Object.fromEntries(await Promise.all(Object.entries(names).map(async ([field, name]) =>
     [field, await loadTable(brand.dataRoot, name)])));
    catalog.runtime = runtime;
    for (const field of Object.values(kitFields)) catalog[field] = catalog[field].filter(row => Kit.visible(row));
    const cardOptions = brand.id === 'STIHL' && /^chainsaws?$/i.test(clean(product.Category)) && key(selected.SKU) === key(product.SKU)
     ? params.get('cardOptions') : null;
    app.innerHTML = renderTag(product, selected, versions, catalog, cardOptions);
   }
   const photo = app.querySelector('img');
   const photoMissing = () => {
    photo?.remove();
    const placeholder = app.querySelector('.gas-no-photo');
    if (placeholder) placeholder.hidden = false;
   };
   if (!photo || (photo.complete && !photo.naturalWidth)) photoMissing();
   else photo.addEventListener('error', photoMissing, {once: true});
   print.disabled = false;
   print.addEventListener('click', async () => {
    const image = app.querySelector('img');
    if (image) await image.decode().catch(() => {});
    window.print();
   });
  } catch (error) {
   app.textContent = error.message;
  }
 }

 init();
})();
