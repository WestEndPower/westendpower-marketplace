'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const rules = require('../universal/implement-finder-rules.js');
const csv = require('../scripts/marketplace-sync.cjs');
const rows = csv.parse(fs.readFileSync('brands/yanmar/data/attachments.csv', 'utf8')).rows;
const item = sku => rows.find(row => row.SKU === sku);

test('the exact workbook spec drives engine filtering even when the legacy column differs', () => {
  const boxBlade = item('YBB104');
  assert.equal(boxBlade.RequiredEngineHPMax, '28');
  assert.equal(rules.evaluate(boxBlade, {engineHp: '23'}).excludes, true);
  assert.equal(rules.evaluate(boxBlade, {engineHp: '16'}).excludes, false);
});

test('missing specs stay visible and a PTO-only rating is independent of engine HP', () => {
  const kit = item('YLRWK');
  assert.equal(rules.isImplement(kit), true);
  const fit = rules.evaluate(kit, {engineHp: '23'});
  assert.equal(fit.excludes, false);
  assert.ok(fit.checks.includes('The workbook has no Engine HP requirement.'));
  const tiller = item('YRT104');
  assert.equal(rules.evaluate(tiller, {engineHp: '50', ptoHp: '20', hitch: 'Limited Category 1'}).excludes, false);
  assert.deepEqual(rules.evaluate(tiller, {ptoHp: '20', hitch: 'Limited Category 1'}).checks, []);
  assert.equal(rules.evaluate(tiller, {ptoHp: '36'}).excludes, true);
});

test('width is an optional filter and lift remains a rotary cutter fit check', () => {
  const cutter = item('YRC104R');
  const tractor = {ptoHp: '23', hitch: 'Category 1', width: '72', lift: '1'};
  const fit = rules.evaluate(cutter, tractor);
  assert.equal(fit.clearance, -24);
  assert.equal(fit.excludes, false);
  assert.deepEqual(fit.checks, ['Verify rear lift and transport clearance for this rotary cutter.']);
  assert.equal(rules.evaluate(cutter, tractor, true).excludes, true);
  assert.equal(rules.evaluate(item('YLRWK'), tractor, true).excludes, false);
});

test('workbook shorthand supports minimum-only HP and multiple hitch categories', () => {
  const row = {SpecLabel1: 'Required Engine HP', SpecValue1: '20 and Up', SpecLabel2: 'Hitch Type', SpecValue2: 'Category 1 & 2'};
  assert.equal(rules.evaluate(row, {engineHp: '19', hitch: 'Category 2'}).excludes, true);
  assert.deepEqual(rules.evaluate(row, {engineHp: '25', hitch: 'Category 2'}), {excludes: false, checks: [], clearance: null});
});

test('standalone purchase adds an attachment line with its own SKU and no tractor', () => {
  const row = rules.cartRow(item('YRT104'), 2, true, 3170);
  assert.deepEqual([row.type, row.sku, row.quantity, row.setupSelected, Object.hasOwn(row, 'equipmentSku')],
    ['attachment', 'YRT104', 2, true, false]);
  assert.throws(() => rules.cartRow(item('YRT104'), 1, false, 0), /price/);
});

test('active catalog models fill only verified ratings and accept exact SKUs', () => {
  const catalog = [
    {Active: 'T', Category: 'Compact Tractors', BrandID: 'YANMAR', Model: 'YT235', SKU: 'YT235-R4',
      SpecLabel1: 'Engine Hp', SpecValue1: '34.2 Hp', SpecLabel2: 'PTO Hp', SpecValue2: '27.0 Hp',
      SpecLabel3: '3-Point Hitch', SpecValue3: 'Category 1',
      SpecLabel4: '3-Pt. Lift Capacity', SpecValue4: '1,764 lb (548 kg)',
      SpecLabel5: 'Overall Width', SpecValue5: '58.3 in (w/R-4 Tires)'},
    {Active: 'F', Category: 'Compact Tractors', BrandID: 'YANMAR', Model: 'YT235', SKU: 'OLD',
      SpecLabel1: 'Engine Hp', SpecValue1: '999 hp'}
  ];
  assert.deepEqual(rules.findCatalogTractor(catalog, '', 'yt-235').specs, {engineHp: 34.2, ptoHp: 27, hitch: 'Category 1'});
  assert.deepEqual(rules.findCatalogTractor(catalog, 'yanmar', 'YT235-R4').specs, {engineHp: 34.2, ptoHp: 27, hitch: 'Category 1'});
  assert.equal(rules.findCatalogTractor(catalog, '', 'YT23'), null);
  assert.equal(rules.findCatalogTractor(catalog, '', 'OLD'), null);
  assert.equal(rules.findCatalogTractor(catalog, 'Other', 'YT235'), null);
});

test('catalog lookup leaves conflicting model ratings blank and uses checked dimensions', () => {
  const first = {Active: 'T', Category: 'Compact Tractors', BrandID: 'YANMAR', Model: 'SA223', SKU: 'SA223BI',
    SpecLabel1: 'Gross Engine Power', SpecValue1: '21.5 hp (16.0 kW)',
    SpecLabel2: '3-Point Lift Capacity at 24 in.', SpecValue2: '1,200 lb',
    SpecLabel3: 'Rear Tire Width (Outside to Outside)', SpecValue3: '46.5 in',
    SpecLabel4: '3-Point Hitch', SpecValue4: 'Limited Cat. 1'};
  const second = {...first, SKU: 'SA223BT', SpecValue1: '21.9 hp', SpecValue3: '49 in'};
  const result = rules.findCatalogTractor([first, second], 'yanmar', 'SA223');
  assert.deepEqual(result.specs, {hitch: 'Limited Category 1', lift: 1200});
  assert.deepEqual(result.conflicts, ['engineHp', 'width']);
  assert.deepEqual(rules.findCatalogTractor([first, second], 'yanmar', 'SA223BI').specs,
    {engineHp: 21.5, hitch: 'Limited Category 1', lift: 1200, width: 46.5});
  assert.deepEqual(rules.findCatalogTractor([first, {...second, BrandID: 'OTHER'}], '', 'SA223'), {ambiguous: true});
});
