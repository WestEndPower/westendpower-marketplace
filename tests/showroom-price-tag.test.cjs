'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const vm = require('node:vm');
const kit = require('../universal/package-components.js');

async function render(sku, selected, files, brand = 'STIHL', offers = {}) {
 const params = new URLSearchParams({brand, sku});
 if (selected) params.set('selected', selected);
 let complete;
 const ready = new Promise(resolve => {complete = resolve;});
 const app = {
  dataset: {},
  classList: {add() {}},
  querySelector: () => null,
  set textContent(value) {complete(value);}
 };
 const button = {addEventListener() {complete(app.innerHTML);}};
 const sandbox = {
  document: {addEventListener() {}, getElementById: id => id === 'print-tag' ? button : app},
  location: new URL('https://market.example/price-tag.html?' + params),
  URL, URLSearchParams, AbortSignal, WEPKitComponents: kit,
  WESTEND_BRANDS: {[brand]: {id: brand, name: brand, dataRoot: 'brands/' + brand.toLowerCase() + '/data/'}},
  WEPShowroomPayments: {source: async () => ({}), load: async () => offers},
  fetch: async path => {
   const csv = files[path.split('/').pop()];
   return csv === undefined ? {ok: false, status: 404} : {ok: true, text: async () => csv};
  }
 };
 sandbox.window = sandbox;
 for (const file of ['build-buy-tools', 'price-tag']) {
  const filename = resolve('universal', file + '.js');
  vm.runInNewContext(readFileSync(filename, 'utf8'), sandbox, {
   filename, importModuleDynamically: vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER
  });
 }
 return ready;
}

test('BRA 280 uses the published two-battery kit and marks its exact battery and charger pair', async () => {
 const tables = ['products', 'packages', 'batteries', 'chargers', 'compatibility-runtime'];
 const files = Object.fromEntries(tables.map(name => [name + '.csv', readFileSync('brands/stihl/data/' + name + '.csv', 'utf8')]));
 const html = await render('BA11 011 5921 US', 'BA110115951US', files);
 assert.match(html, /Tool only<\/h2><div class="price-values"><strong>\$649\.99/);
 assert.match(html, /Package<\/h2><div class="price-values"><strong>\$999\.99/);
 assert.match(html, /2 × AP 300 S · 1 × AL301/);
 assert.match(html, /<th scope="col">Battery<\/th><th scope="col">Run time<small>per battery<\/small><\/th>[^]*?AL301<small>[^]*?AL501<small>[^]*?AL301-4<small>[^]*?AL1602<small>[^]*?Cost to<small>charge<\/small><\/th><th scope="col">Price/);
 assert.doesNotMatch(html.match(/<thead>[^]*?<\/thead>/)[0], /class="included"|Charg(?:e|er) #/);
 assert.match(html, /<tr><th scope="row">AP 300 S<\/th><td>10–25<\/td><td class="battery-charge-pair">80<sup>\*<\/sup><\/td>[^]*?\$0\.12/);
 const rows = [...html.matchAll(/<th scope="row">[^<]+<\/th><td>(\d+)/g)].map(match => Number(match[1]));
 assert.deepEqual(rows, [7, 8, 10, 10, 11, 13, 13, 13]);
 assert.equal((html.match(/class="battery-charge-pair"/g)||[]).length, 1);
 assert.match(html, /class="notes">\* Included battery and charger\./);
 assert.doesNotMatch(html, /class="included"|Gray shows|IN PACKAGE/);
});

test('no-kit tools use the latest recommendation and quantity, even after slot 10', async () => {
 const files = {
  'products.csv': 'SKU,Model,BrandID,PowerType,ProductType,MSRP,Active\nTOOL,Test,STIHL,Battery,Tool,300,T',
  'compatibility-runtime.csv': 'ToolSKU,RecommendedBatteryID1,RecommendedBatteryQty1,RecommendedChargerID1,BatteryID11,RunTimeMin11,RunTimeMax11,ChargerID1\nTOOL,AP 300.0 P,2,AL 301,AP 300.0 P,13,33,AL301',
  'batteries.csv': 'SKU,BatteryID,Model,MSRP,Wh,Active,ChargerID1,Charger1 100%\nB,AP300P,AP 300.0 P,100,300,T,AL301,90\nOLD,AP 300.0 P,Old Battery,1,20,F,AL301,20',
  'chargers.csv': 'SKU,ChargerID,MSRP,Active\nC,AL301,50,T'
 };
 const html = await render('TOOL', 'TOOL', files);
 assert.match(html, /Package<\/h2><div class="price-values"><strong>\$550\.00/);
 assert.match(html, /2 × AP 300\.0 P · 1 × AL301/);
 assert.match(html, /13–33<\/td><td class="battery-charge-pair">90<sup>\*<\/sup><\/td><td>\$0\.12/);
 assert.doesNotMatch(html, /Old Battery/);
 assert.match(html, /class="notes">\* Recommended battery and charger\./);
 assert.equal((html.match(/class="battery-charge-pair"/g)||[]).length, 1);

 files['batteries.csv'] = 'SKU,BatteryID,Model,MSRP,Wh,Active,SalePrice\nB,AP300P,AP 300.0 P,100,300,T,90';
 const sale = await render('TOOL', 'TOOL', files);
 assert.match(sale, /<h2>Package<\/h2><div class="price-values on-sale"><strong>\$530\.00<\/strong><span class="price-msrp">MSRP <del>\$550\.00<\/del>/);

 files['chargers.csv'] = 'SKU,ChargerID,MSRP,Active\nC,AL501,50,T';
 const incomplete = await render('TOOL', 'TOOL', files);
 assert.match(incomplete, /Package<\/h2><div class="price-values"><strong>Confirm price/);
 assert.doesNotMatch(incomplete, /class="battery-charge-pair"|\* Recommended battery and charger/);
});

test('direct tag links for diesel stay outside the showroom rollout', async () => {
 const products = 'SKU,Model,BrandID,PowerType,ProductType,MSRP,Active\nDIESEL,Diesel Tool,STIHL,Diesel,Tool,489.99,T';
 assert.equal(await render('DIESEL', null, {'products.csv': products}), 'Showroom price tags are available for battery and gas tools.');
});

test('gas price boxes show a QR to Buy & Build for their exact model', async () => {
 const products = readFileSync('brands/honda/data/products.csv', 'utf8');
 for (const sku of ['667540', '667530']) {
  const html = await render(sku, sku, {'products.csv': products}, 'HONDA');
  const priceBox = html.match(/<section class="price gas-unit-price">[^]*?<\/section>/)?.[0];
  assert.ok(priceBox);
  assert.match(priceBox, /<h2>Unit price<\/h2>[^]*?Before tax and any applicable setup or freight/);
  const qr = priceBox.match(/<a class="gas-model-qr" href="([^"]+)"[^>]*><svg /);
  assert.ok(qr);
  assert.equal(qr[1].replaceAll('&amp;', '&'),
   'https://westendpower.github.io/westendpower-marketplace/product-options.html?brand=HONDA&sku=' + sku +
   '&return=%2Fwestendpower-marketplace%2Fshop-by-product.html%3Fcategory%3DSnow%2BBlowers%26brand%3DHONDA');
 }
});

test('stock tags show MSRP only and keep the exact stock unit in the QR', async () => {
 const files = {'products.csv': readFileSync('brands/toro/data/products.csv', 'utf8')};
 const stock = {inventoryId: 'stock-74054', unitRef: 'opaque-stock-ref', cash: {total: 11165.69, lines: [{baseUnitPrice: 12499, unitPrice: 10499}]}};
 const html = await render('74054', null, files, 'TORO', stock);
 const priceBox = html.match(/<section class="price gas-unit-price">[^]*?<\/section>/)?.[0];
 assert.match(priceBox, /<h2>MSRP<\/h2><div class="price-values"><strong>\$13,888\.00<\/strong>/);
 assert.doesNotMatch(priceBox, /Cash \/ Bank Check/);
 assert.match(priceBox, /class="gas-model-qr"[^>]*&amp;unit=opaque-stock-ref/);
 assert.match(html, /<strong>In Stock<\/strong>/);
 assert.doesNotMatch(html, /\$11,165\.69|\$12,499\.00|\$10,499\.00/); assert.match(html,/See price in Build &amp; Buy/);
 const unconfirmed = await render('74054', null, files, 'TORO', {...stock, cash: null});
 assert.match(unconfirmed, /<strong>\$13,888\.00<\/strong>/);
 assert.doesNotMatch(unconfirmed, /\$12,499\.00/);
 const order = await render('74054', null, files, 'TORO', {inventoryId: '', orderable: true, cash: {lines: [{baseUnitPrice: 13888, unitPrice: 11129}], total: 11835.69}});
 assert.match(order, /<strong>Special Order<\/strong>/);
 assert.match(order, /<h2>Unit price<\/h2>/);
 assert.doesNotMatch(order, /\$11,129\.00/);
 assert.match(order, /class="gas-model-qr"[^>]*&amp;stockChoice=orderable/);
 const ordinaryStock = await render('74054', null, files, 'TORO', {...stock, dealerSpecial: false});
 assert.match(ordinaryStock, /<h2>Unit price<\/h2>/);
 assert.doesNotMatch(ordinaryStock, /\$11,165\.69|\$10,499\.00/);
});

test('active sales show red-price markup with MSRP and expired or rebate-only offers omit it', async () => {
 const headings = 'SKU,Model,BrandID,PowerType,ProductType,MSRP,Active,SalePrice,SaleStartDate,SaleEndDate,RebateToCustomer';
 const row = 'TOOL,Test,STIHL,Battery,Tool,489.99,T';
 const active = await render('TOOL', null, {'products.csv': headings + '\n' + row + ',449.99,2020-01-01,2099-01-01,50'});
 assert.match(active, /class="price-values on-sale"><strong>\$449\.99<\/strong><span class="price-msrp">MSRP <del>\$489\.99<\/del>/);
 const expired = await render('TOOL', null, {'products.csv': headings + '\n' + row + ',449.99,2000-01-01,2000-12-31,'});
 assert.match(expired, /class="price-values"><strong>\$489\.99/);
 const rebate = await render('TOOL', null, {'products.csv': headings + '\n' + row + ',,,,10'});
 assert.match(rebate, /class="price-values"><strong>\$479\.99/);
 for (const html of [expired, rebate]) assert.doesNotMatch(html, /on-sale|<del>/);
});

test('gas tags apply payment discounts only to out-the-door prices', async () => {
 const headings = 'SKU,Model,BrandID,PowerType,ProductType,MSRP,Active,SalePrice,SaleStartDate,SaleEndDate';
 const row = '4244 011 1634 US,BR450,STIHL,Gas,Tool,549.99,T';
 const offers = {cash: {lines: [{baseUnitPrice: 549.99, unitPrice: 539.99}], total: 574.28}, credit: {total: 584.91}};
 for (const sale of [',0,,', ',529.99,2000-01-01,2000-12-31']) {
  const html = await render('4244 011 1634 US', null, {'products.csv': headings + '\n' + row + sale}, 'STIHL', offers);
  assert.match(html, /class="price-values"><strong>\$549\.99<\/strong>/);
  assert.doesNotMatch(html, /on-sale|<del>/);
  assert.match(html, /\$574\.28/);
  assert.match(html, /\$584\.91/);
 }

 const toro = await render('37807', null, {
  'products.csv': readFileSync('brands/toro/data/products.csv', 'utf8')
 }, 'TORO', {
  inventoryId: 'stock-37807',
  cash: {lines: [{baseUnitPrice: 1349, unitPrice: 1309}], total: 1392.12},
  credit: {lines: [{baseUnitPrice: 1349, unitPrice: 1349}], total: 1434.66}
 });
 const priceBox = toro.match(/<section class="price gas-unit-price">[^]*?<\/section>/)?.[0];
 assert.match(priceBox, /<h2>MSRP<\/h2><div class="price-values"><strong>\$1,449\.00<\/strong>/);
 assert.doesNotMatch(priceBox, /Cash \/ Bank Check|\$1,309\.00/);
 assert.match(toro, /<h3>Cash \/ Bank Check<\/h3>/);
 assert.match(toro, /<h3>Credit Card<\/h3>/);
 assert.doesNotMatch(toro, /\$1,392\.12|\$1,434\.66/);
});
