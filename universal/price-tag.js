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
 const money = value => value > 0 ? format.format(value) : 'Confirm price';
 const catalogPrice = row => ({amount: Kit.current(row), msrp: Kit.amount(row.MSRP), onSale: Kit.activeSale(row) !== null});
 const isKit = row => /kit|package/i.test(clean(row?.ProductType));
 const isBattery = row => /battery/i.test(clean(row?.PowerType));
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

 function configuration(product, selected, versions, catalog) {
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
  if (published) {
   return {tool, ctx, parts: published.parts || [], packagePrice: catalogPrice(published.row), packageNote: published.parts?.length ? '' : 'See store for package contents.'};
  }

  const battery = recommendation(ctx.records, 'Battery', catalog.batteries);
  const charger = recommendation(ctx.records, 'Charger', catalog.chargers);
  if (!battery || !charger) {
   return {tool, ctx, parts: [], packagePrice: null,
    packageNote: 'Ask us for the recommended battery and charger.'};
  }

  const parts = [battery, charger];
  let verified = true;
  try {
   parts.push(...Kit.required(source, [battery], catalog.requirements, catalog).map(part => ({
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

 function priceBox(label, price, notes, cssClass = '') {
  const sale = price?.onSale && price.amount > 0;
  const msrp = sale && price.msrp > price.amount
   ? '<span class="price-msrp">MSRP <del>' + money(price.msrp) + '</del></span>'
   : '';
  return '<section class="price ' + cssClass + '"><h2>' + esc(label) + '</h2><div class="price-values' +
   (sale ? ' on-sale' : '') + '"><strong>' + money(price?.amount) + '</strong>' + msrp + '</div>' +
   notes.filter(Boolean).map(note => '<p>' + esc(note) + '</p>').join('') + '</section>';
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

 function renderTag(product, selected, versions, catalog) {
  const configured = configuration(product, selected, versions, catalog);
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

 async function init() {
  const app = document.getElementById('showroom-tag');
  const print = document.getElementById('print-tag');
  try {
   const params = new URLSearchParams(location.search);
   const brand = window.WESTEND_BRANDS[key(params.get('brand'))];
   if (!brand) throw Error('Choose a unit in the marketplace to open its price tag.');
   const products = (await loadTable(brand.dataRoot, 'products', true)).filter(Kit.active);
   const product = products.find(row => key(row.SKU) === key(params.get('sku')));
   if (!product) throw Error('This unit is unavailable in the published catalog.');
   if (!isBattery(product)) throw Error('Showroom price tags are available for battery tools.');
   const versions = tools.versions(products, product);
   const selected = versions.find(row => key(row.SKU) === key(params.get('selected'))) || product;
   const names = {packages: 'packages', runtime: 'compatibility-runtime', requirements: 'battery-requirements',
    ...Object.fromEntries(Object.values(kitFields).map(table => [table, table]))};
   const catalog = Object.fromEntries(await Promise.all(Object.entries(names).map(async ([field, name]) =>
    [field, await loadTable(brand.dataRoot, name)])));
   for (const field of Object.values(kitFields)) catalog[field] = catalog[field].filter(row => Kit.visible(row));
   app.dataset.brand = brand.id;
   app.innerHTML = renderTag(product, selected, versions, catalog);
   const photo = app.querySelector('img');
   if (photo?.complete && !photo.naturalWidth) photo.remove();
   else photo?.addEventListener('error', event => event.currentTarget.remove(), {once: true});
   document.title = (clean(product.Model) || product.SKU) + ' | Showroom Price Tag';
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
